#!/usr/bin/env python3
"""쓰는 단계의 막는 검사(오류를 없애는 방안 v2, 26.11.29). 새로 쓰거나 고친 판례 카드가 검증 A로 넘어가기 전에 돈다.

기계 층(verify_machine.py)의 검사 가운데, 전수 오류 장부(26.11.28)를 답안으로 쟀을 때 정밀도가 높은 것만 '막음'으로 쓴다.
나머지 후보 검사(낱말 차집합, 한정어, 참조조문 등)는 정밀도가 30~50%라 막지 않고 '볼 자리'로 검증 A에 넘긴다.

막음이 헛것이면(검증자가 보고 맞다고 판정) data/verify/gate-ack.json에 이유를 적어 풀어 준다.
풀어 줌은 그 칸의 해시에 묶인다. 칸 글·원문·걸린 틀 마디·ref 카드가 바뀌면 풀어 줌이 사라지고 다시 막힌다.
'원문 없음'(same_rule·글 속 사건번호)은 새 카드에서는 막고, 이미 '검증됨' 표시가 있는 카드에서는 verified.open에 적힌 것만 넘긴다.

사용:
  python3 -I pipeline/write_gate.py ID...        이 카드들만 본다(쓰는 단계)
  python3 -I pipeline/write_gate.py --all        카드 전부
  python3 -I pipeline/write_gate.py --all --attention   막음 밖의 '볼 자리'도 카드별 수로 보인다
  python3 -I pipeline/write_gate.py --all --ack-from 판정.jsonl --by 파핀   검증자가 '헛막음'으로 정한 줄을 풀어 준다
막음이 하나라도 남으면 종료 코드 1.
"""
import argparse, collections, datetime, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import verify_machine as vm  # noqa: E402

ROOT = vm.ROOT
ACK = ROOT / 'data' / 'verify' / 'gate-ack.json'

# 정밀도(전수 장부의 같은 칸에 오류가 있던 비율)와 근거는 PRINCIPLES·WORK_LOG 26.11.29 항목.
BLOCK = {
    'diff 첫머리',               # 252행 100%
    '따옴표',                   # 112행 100%
    'rule 속 주석',              # 12행 100%
    'cue 쟁점 문장',             # 13행 100%
    'same_rule 변경 표기',        # 5행 100%
    'same_rule 방향',            # 14행 79%
    '같은 마디·같은 상태 turn',    # 71행 73%(마디 상태가 같아도 청구 단위 결론이 다를 수 있어 풀어 줌이 잦다)
    'slot 자리 겹침', 'slot과 틀 basis', 'slot과 주문', '주문', 'case 칸', '닫힌 값', 'quote 자리', '글 속 카드 id',
}
NEED_SOURCE = {'same_rule 원문', '글 속 사건번호 원문'}


def ctx_for(date):
    a = argparse.Namespace(cards=str(ROOT / 'data' / 'precedents'), frames=str(ROOT / 'data' / 'frames'),
                           prec=str(ROOT / 'sources' / 'api' / 'prec'), laws=str(ROOT / 'sources' / 'api' / 'laws'),
                           ledger=str(ROOT / 'data' / 'ledger' / 'ledger-v1.json'), sets=str(ROOT / 'data' / 'sets'),
                           cache=str(Path.home() / '.cache' / 'lawgoyang-api'), no_cache=False, date=date)
    ctx = vm.Ctx(a)
    ctx.law_text = vm.load_law_text(a)
    return ctx


def tail(cid, claim):
    return claim[len(cid) + 1:] if claim and claim.startswith(cid + '/') else claim


def field_of(row):
    return re.split(r'[\[\.]', tail(row['card'], row['claim']) or '')[0] or row['field']


def open_numbers(c):
    return {re.match(r'same_rule (\S+?):', x).group(1) for x in (c.get('verified') or {}).get('open', []) if re.match(r'same_rule (\S+?):', x)}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--attention', action='store_true')
    ap.add_argument('--json', help='막음·풀어 줌·볼 자리를 이 파일에 쓴다')
    ap.add_argument('--ack-from', help='검증자 판정 jsonl(card, claim, check, verdict, reason)에서 verdict "헛막음" 줄을 풀어 줌 장부에 적는다')
    ap.add_argument('--by', default='파핀', help='--ack-from으로 적을 때 판정한 이')
    a = ap.parse_args()
    if not a.all and not a.ids:
        ap.error('카드 id를 주거나 --all')
    ctx = ctx_for(datetime.date.today().isoformat())
    only = None if a.all else set(a.ids)
    for i in a.ids:
        if i not in ctx.cards:
            sys.exit(f'{i} 카드가 없다')
    info = vm.run_checks(ctx, only)
    acks = json.loads(ACK.read_text(encoding='utf-8')) if ACK.exists() else []
    if a.ack_from:
        n = 0
        for line in Path(a.ack_from).read_text(encoding='utf-8').splitlines():
            x = json.loads(line) if line.strip() else None
            if not x or x.get('verdict') != '헛막음' or x['card'] not in info:
                continue
            fld = re.split(r'[\[\.]', x['claim'])[0]
            acks = [y for y in acks if (y['card'], y['claim'], y['check']) != (x['card'], x['claim'], x['check'])]
            acks.append({'card': x['card'], 'claim': x['claim'], 'check': x['check'], 'hash': info[x['card']]['hashes'].get(fld),
                         'reason': x['reason'], 'by': a.by, 'date': datetime.date.today().isoformat()})
            n += 1
        acks.sort(key=lambda y: (y['card'], y['claim'], y['check']))
        ACK.write_text(json.dumps(acks, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(f'풀어 줌 {n}줄을 {ACK.relative_to(ROOT)}에 적음')
    ackd = {(x['card'], x['claim'], x['check']): x for x in acks}
    blocks, waived, opened, attention, stale = [], [], [], collections.Counter(), []
    for r in ctx.rows:
        cid = r.get('card')
        if not cid or (only and cid not in only) or r['result'] == vm.OK:
            continue
        c = ctx.cards[cid]
        t = tail(cid, r['claim'])
        if r['check'] in NEED_SOURCE:
            m = vm.NO.search(r['basis'])
            if c.get('verified') and m and (m.group(1) in open_numbers(c) or r['check'] == '글 속 사건번호 원문'):
                opened.append(r)
                continue
            blocks.append(r)
            continue
        if r['check'] not in BLOCK:
            attention[cid] += 1
            continue
        k = (cid, t, r['check'])
        h = info[cid]['hashes'].get(field_of(r))
        if k in ackd:
            if ackd[k].get('hash') == h:
                waived.append(r)
                continue
            stale.append(r)
        blocks.append(r)
    for r in blocks:
        mark = ' (풀어 줌 무효: 칸이 바뀜)' if r in stale else ''
        print(f"막음 [{r['check']}] {r['claim']}{mark}: {r['basis'][:160]}")
    n = len(info)
    print(f'카드 {n}장: 막음 {len(blocks)}, 풀어 줌 {len(waived)}, 원문 받을 자리(검증됨 카드의 open) {len(opened)}, '
          f'볼 자리(막지 않음) {sum(attention.values())}')
    if a.attention:
        for cid, k in attention.most_common():
            print(f'  볼 자리 {cid}: {k}')
    if a.json:
        Path(a.json).write_text(json.dumps({'blocks': blocks, 'waived': waived, 'opened': opened, 'attention': dict(attention),
                                            'hashes': {cid: info[cid]['hashes'] for cid in info}}, ensure_ascii=False, indent=1),
                                encoding='utf-8')
    sys.exit(1 if blocks else 0)


if __name__ == '__main__':
    main()
