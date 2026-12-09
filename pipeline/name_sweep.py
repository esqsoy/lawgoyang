#!/usr/bin/env python3
"""새로 받은 판결 원문에서 사람 이름을 찾아 가리고, 가림 검사 표시(names_checked)를 단다(26.12.09 가이 팀).

어느 팀이든 `fetch_api.py --full`로 원문을 받으면 올리기 전에 이 순서를 따른다. 검사 13(check_ledgers.py)이 표시를 본다.
  1. python3 -I pipeline/name_sweep.py --candidates 사건번호…  > <저장소 밖>/candidates.jsonl
     후보: 머리 당사자 칸의 3자 낱말, 역할어(원고·피고·소외·증인…) 뒤 낱말, 성씨로 시작하는 3자 낱말 가운데 원문 폴더 전체에서
     이 판결에만 나오는 것. 기계는 후보만 낸다. 사람 이름인지와 역할은 사람(또는 판단 담당)이 문맥을 보고 정한다.
  2. 판정 파일(저장소 밖)에 가릴 이름만 적는다: {"no": 사건번호, "name": 이름, "person": 1}
     기준(26.11.30부터): 당사자·소외인·증인·관계인은 가린다. 법관과 소송대리인, 단체·지명은 둔다.
  3. python3 -I pipeline/name_sweep.py --apply <판정 파일>      사람마다 다른 표지(○○○1, ○○○2 …)로 본문과 요지 칸을 가린다
  4. python3 -I pipeline/name_sweep.py --stamp 사건번호… --by 벤   훑기를 마친 원문에 names_checked를 단다(가릴 이름이 없어도). 팀 이름은 꼭 적는다
판정 파일에는 실명이 들어가므로 저장소 안 경로는 받지 않는다.
"""
import argparse
import collections
import datetime
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PREC = ROOT / 'sources/api/prec'
TAIL = '은|는|이|가|을|를|의|에게|에|도|만|으로|로|과|와|이나|나|이며|이고|이다|에서|측|씨'
SUR = set('김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심노하곽성차주우구민류나진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예경봉사부가복태목형피두감음빈동온호좌팽승간상시갈단견당')
ROLE = r'(?:원고|피고|신청인|피신청인|채무자|채권자|소외|망|상고인|피상고인|참가인|청구인|재항고인|증인|사법서사|부인|남편|아들|딸|부친|모친)'
TOK = re.compile(r'(?<![가-힣])([가-힣]{3})(?=(?:' + TAIL + r')?(?![가-힣]))')
HEAD_PARTY = re.compile(r'【[^】]*(?:원고|피고|신청인|청구인|상고인|항소인|참가인|채권자|채무자)[^】]*】\s*([가-힣]{3})(?![가-힣])')
STOP = {'주식회사', '대한민국', '신청인', '상고인', '채무자', '채권자', '청구인', '참가인', '항소인'}


def text_of(d):
    hn = d.get('headnote')
    return d['body'] + ('\n' + '\n'.join(str(v) for v in hn.values()) if isinstance(hn, dict) else '')


def snip(t, w, k=30):
    i = t.find(w)
    return t[max(0, i - k):i + len(w) + 12].replace('\n', ' ')


def candidates(nos):
    docs = {p.stem: json.loads(p.read_text(encoding='utf-8')) for p in PREC.glob('*.json')}
    df = collections.Counter(t for d in docs.values() for t in {m.group(1) for m in TOK.finditer(text_of(d))})
    for no in nos:
        t = text_of(docs[no])
        found = {}
        for m in HEAD_PARTY.finditer(docs[no]['body'][:800]):
            found.setdefault(m.group(1), '머리 당사자 칸')
        for m in re.finditer(ROLE + r'\s+([가-힣]{3})(?=(?:' + TAIL + r')?(?![가-힣]))', t):
            found.setdefault(m.group(1), '역할어 뒤')
        for w in {m.group(1) for m in TOK.finditer(t)}:
            if df[w] == 1:
                found.setdefault(w, '이 판결에만 나오는 낱말')
        for w, why in sorted(found.items()):
            if w[0] in SUR and w not in STOP and '○' not in w:
                print(json.dumps({'no': no, 'name': w, 'why': why, 'context': snip(t, w)}, ensure_ascii=False))


def pattern(name):
    n = re.escape(name)
    return re.compile(n if len(name) >= 3 else r'(?<![가-힣])' + n + r'(?=(?:' + TAIL + r')?(?![가-힣]))')


def apply(path):
    p = Path(path).resolve()
    if ROOT in p.parents:
        sys.exit('판정 파일에는 실명이 들어간다. 저장소 밖에 둔다.')
    by = collections.defaultdict(list)
    for line in p.read_text(encoding='utf-8').splitlines():
        if line.strip():
            x = json.loads(line)
            by[x['no']].append((x['name'], int(x['person'])))
    today = datetime.date.today().strftime('%y.%m.%d')
    for no, names in sorted(by.items()):
        f = PREC / f'{no}.json'
        rec = json.loads(f.read_text(encoding='utf-8'))
        n = 0
        for name, person in sorted(names, key=lambda t: -len(t[0])):
            rx, label = pattern(name), f'○○○{person}'
            rec['body'], k = rx.subn(label, rec['body'])
            n += k
            for key, v in (rec.get('headnote') or {}).items():
                if isinstance(v, str):
                    rec['headnote'][key], k = rx.subn(label, v)
                    n += k
            if name in json.dumps(rec, ensure_ascii=False):
                sys.exit(f'{no}: {name}이 아직 남아 있다(꼴이 다른 자리). 손으로 본다.')
        people = len({q for _, q in names})
        rec.setdefault('redacted', []).append(f'개인 이름 {n}곳을 사람마다 다른 표지(○○○1~○○○{max(q for _, q in names)})로 가림({people}명, {today})')
        f.write_text(json.dumps(rec, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(f'{no}: {people}명 {n}곳')


def stamp(nos, who):
    for no in nos:
        f = PREC / f'{no}.json'
        rec = json.loads(f.read_text(encoding='utf-8'))
        rec['names_checked'] = (f'{datetime.date.today().isoformat()} {who}: name_sweep.py 후보를 문맥으로 판정. '
                                '당사자·소외인·증인은 가리고 법관·소송대리인은 둠')
        f.write_text(json.dumps(rec, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(f'{no}: 표시함')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--candidates', nargs='+', metavar='사건번호')
    ap.add_argument('--apply', metavar='판정 파일')
    ap.add_argument('--stamp', nargs='+', metavar='사건번호')
    # 기본값을 두지 않는다. 26.12.09 벤이 기본값 그대로 찍어 벤의 판정에 '가이 팀'이 남았다.
    ap.add_argument('--by', choices=['가이 팀', '벤'], help='표시에 적을 팀. --stamp에는 꼭 적는다')
    a = ap.parse_args()
    if a.stamp and not a.by:
        ap.error('--stamp에는 --by(가이 팀 또는 벤)를 적는다')
    if a.candidates:
        candidates(a.candidates)
    if a.apply:
        apply(a.apply)
    if a.stamp:
        stamp(a.stamp, a.by)


if __name__ == '__main__':
    main()
