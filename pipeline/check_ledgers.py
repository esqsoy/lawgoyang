#!/usr/bin/env python3
"""장부 사이 검사. 카드 장부(data/precedents)와 판결 읽기 장부(data/reading)가 같은 사실을 같게 적는지 본다.

설계는 design/ledger-merge-20261209.md §4다. 26.12.09 1단계(가이 팀): 지금 파일을 읽기만 하고 아무것도 고치지 않는다.
벤의 조립(reading/build.py)에는 아직 막음으로 끼우지 않는다. 벤이 동의하면 끼운다.

사용:
  python3 -I pipeline/check_ledgers.py                      검사 결과 요약과 걸린 것 목록
  python3 -I pipeline/check_ledgers.py --as-of 2015-12-31   검사 9의 기준일(기본값이 2015-12-31이다)
  python3 -I pipeline/check_ledgers.py --only 2 4           몇 검사만
  python3 -I pipeline/check_ledgers.py --jsonl 파일         걸린 것을 한 줄에 하나씩 쓴다
  python3 -I pipeline/check_ledgers.py --selftest           검사마다 오류를 하나씩 심어 모두 잡는지 본다

수준: '막음'은 고쳐야 하는 것, '표시'는 사람이 볼 것이다. 막음이 하나라도 있으면 끝 코드가 1이다.
"""
import argparse
import collections
import copy
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'pipeline'))
from ledger import EXAM_V1, READING_EXAM  # 시험 코드표는 하나다(설계 §2)

PREC = ROOT / 'sources/api/prec'
LAWS = ROOT / 'sources/api/laws'
HISTORY = LAWS / 'history'
READ = ROOT / 'data/reading'
CARDS = ROOT / 'data/precedents'
SWEPT = '2026-11-30'  # 이날까지 받은 원문은 26.11.30 실명 훑기를 거쳤다(WORK_LOG 26.11.30)

STATE = {  # 설계 §5의 단계에 맞춘 켜짐 상태. '목록'은 걸린 것을 보여 주기만 한다.
    1: '켜짐', 2: '켜짐', 3: '켜짐', 4: '켜짐', 5: '목록', 6: '켜짐', 7: '켜짐',
    8: '꺼짐(5단계 상태 장부 뒤)', 9: '켜짐', 10: '켜짐', 11: '꺼짐(4단계 연결 표 뒤, 지금은 precedent_check.py)',
    12: '켜짐', 13: '켜짐',
}
NAMES = {1: '닻', 2: '판시', 3: '나무', 4: '메타', 5: '변경', 6: '조문', 7: '열쇠', 8: '상태',
         9: '기준일', 10: '선고와 출제', 11: '맞히기 구간 보호', 12: '중복 연결', 13: '실명 가림'}
CASE_NO = re.compile(r'(?<![0-9가-힣])((?:19|20)?\d{2})(다카|다|나|가합|가단|그|마|스|머|므|드|르|두|누|구합|헌[가나다라마바사아])(\d+)')
SUR = set('김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심노하곽성차주우구민류나진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예경봉사부가복태목형피두감음빈동온호좌팽승간상시갈단견당')
HEAD_PARTY = re.compile(r'【[^】]*(?:원고|피고|신청인|청구인|상고인|항소인|참가인|채권자|채무자)[^】]*】\s*([가-힣]{3})(?![가-힣])')
NOT_NAME = {'신청인', '상고인', '채무자', '채권자', '청구인', '참가인', '항소인', '신반포'}
DATE_MARK = re.compile(r'<[^>]*>|\[[^\]]*(?:개정|신설|시행일|종전|삭제|본조)[^\]]*\]')


def load(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


def sha(t):
    return hashlib.sha256(t.encode()).hexdigest()


def norm(t):
    """조문 글 대조용: 개정 표시, 띄어쓰기, 따옴표 꼴 차이를 없앤다."""
    t = DATE_MARK.sub('', t or '').translate(str.maketrans({'“': '"', '”': '"', '‘': "'", '’': "'", 'ㆍ': '·'}))
    return re.sub(r'\s+', '', t)


def spans(body, s):
    out, i = [], body.find(s)
    while s and i >= 0:
        out.append((i, i + len(s)))
        i = body.find(s, i + 1)
    return out


class Ledger:
    """검사가 보는 자료 전부. 자기 시험은 이것을 복사해 오류를 심는다."""

    def __init__(self):
        self.cards = {}
        for p in sorted(CARDS.glob('*.json')):
            c = load(p)
            self.cards[c['id']] = c
        self.q = load(READ / 'questions.json')
        self.apps = load(READ / 'applications.json')
        self.sec = load(READ / 'secondary.json')
        self.index = load(READ / 'reading-index.json')
        self.events = load(READ / 'event-laws.json')
        self.edits = {k: load(READ / f'{k}.json') for k in ('opinions', 'waiver', 'limitation', 'pairs', 'comparisons')}
        self.pages = {}
        for k in ('registration', 'standing', 'wages', 'permit', 'tenant', 'benefit', 'shop', 'rent', 'delay', 'deposit'):
            if (READ / f'{k}.json').exists():
                self.pages[k] = load(READ / f'{k}.json')
        self.prec = {p.stem: load(p) for p in sorted(PREC.glob('*.json'))}
        self.laws = {}
        for p in sorted(LAWS.glob('*.json')) + sorted(HISTORY.glob('*.json')):
            d = load(p)
            if 'law' in d and 'articles' in d:
                self.laws[(str(d['mst']), d['efYd'])] = d

    def body(self, no):
        d = self.prec.get(no)
        return d['body'] if d else None

    def links(self):
        """판결→판단 연결 줄(지금 꼴): (출처, 판결, 설문, 판단, 바늘)."""
        for src in ('cases', 'lower'):
            for r in self.q[src]:
                for g, keys in r['targets'].items():
                    for k in keys:
                        yield src, r['no'], g, k, r['needle']
        for r in self.index['references']:
            for g, keys in r['targets'].items():
                for k in keys:
                    yield 'reading-index', r['no'], g, k, r['needle']

    def card_rows(self):
        for a in self.apps:
            yield 'applications', a
        for a in self.sec:
            yield 'secondary', a


F = collections.namedtuple('F', 'check level key msg')


def exam_year(group):
    return int(group.split('-')[1])


# ---------------------------------------------------------------- 검사


def c1(L):
    """닻: 원문 구절은 원문에 있어야 하고, 위치·해시가 있으면 맞아야 한다."""
    out = []
    seen = set()
    rows = [('cases', r['no'], r['needle']) for r in L.q['cases']] + \
           [('lower', r['no'], r['needle']) for r in L.q['lower']] + \
           [('citations', r['later'], r['needle']) for r in L.q['citations']] + \
           [('later', n, r['quote']) for n, r in L.q['later'].items()]
    for src, no, needle in rows:
        key = f'{src}:{no}:{needle[:20]}'
        if (src, no, needle) in seen:
            continue
        seen.add((src, no, needle))
        body = L.body(no)
        if body is None:
            out.append(F(1, '표시', key, '원문이 저장소에 없다'))
            continue
        k = body.count(needle)
        if k == 0:
            out.append(F(1, '막음', key, '구절이 원문에 없다'))
        elif k > 1:
            out.append(F(1, '표시', key, f'구절이 원문에 {k}번 나온다. 위치(pos)를 정해야 한다'))
    for r in L.index['references']:
        body = L.body(r['no'])
        key = f"reading-index:{r['no']}:{r['position']}"
        if body is None:
            out.append(F(1, '막음', key, '원문이 저장소에 없다'))
        elif not body.startswith(r['needle'], r['position']) or sha(body) != r['sha256']:
            out.append(F(1, '막음', key, '위치나 원문 해시가 맞지 않는다'))
    for cid, c in L.cards.items():
        body = L.body(c['case']['no'])
        for i, p in enumerate(c['rule_parts']):
            key = f'card:{cid}:{i}'
            if body is None:
                out.append(F(1, '막음', key, '카드 판결의 원문이 없다'))
            elif not p.get('quote') or body.count(p['quote']) == 0:
                out.append(F(1, '막음', key, '카드 판시 quote가 원문에 없다'))
            elif body.count(p['quote']) > 1:
                out.append(F(1, '표시', key, 'quote가 원문에 여러 번 나온다'))
    return out


def anchors_for(L, no, group, key):
    """(판결, 설문, 판단)을 받치는 바늘들."""
    return sorted({nd for _, n, g, k, nd in L.links() if n == no and g == group and k == key})


def c2(L):
    """판시: '직접' 연결의 닻은 그 카드 판시의 quote 안에 있어야 한다."""
    out = []
    for src, a in L.card_rows():
        if a['status'] != '직접':
            continue
        c = L.cards.get(a['card'])
        key = f"{src}:{a['card']}:{a['group']}:{a['key']}"
        if not c:
            out.append(F(2, '막음', key, '카드가 없다'))
            continue
        body = L.body(c['case']['no'])
        needles = anchors_for(L, c['case']['no'], a['group'], a['key'])
        if body is None or not needles:
            out.append(F(2, '막음', key, '받치는 바늘이나 원문이 없다'))
            continue
        quotes = [s for p in c['rule_parts'] for s in spans(body, p['quote'])]
        inside = [nd for nd in needles for (a0, a1) in spans(body, nd) if any(q0 <= a0 and a1 <= q1 for q0, q1 in quotes)]
        if not inside:
            out.append(F(2, '막음', key, f"'직접'인데 바늘({', '.join(n[:18] for n in needles)})이 이 카드 판시 quote 밖에 있다. "
                                          '그 판시 안의 구절로 닻을 더 달거나 상태를 고친다'))
    return out


def c3(L):
    """나무: 연결이 가리키는 판단은 그 설문에 있어야 한다."""
    out = []
    nodes = {(g, n['key']) for g, v in L.q['groups'].items() for n in v['nodes']}
    for src, no, g, k, _ in L.links():
        if (g, k) not in nodes:
            out.append(F(3, '막음', f'{src}:{no}:{g}:{k}', '설문에 없는 판단을 가리킨다'))
    for src, a in L.card_rows():
        if (a['group'], a['key']) not in nodes:
            out.append(F(3, '막음', f"{src}:{a['card']}:{a['group']}:{a['key']}", '설문에 없는 판단을 가리킨다'))
    for e in L.q['relations']:
        for k in ('source', 'target'):
            if e[k] not in L.q['groups']:
                out.append(F(3, '막음', f"relations:{e['source']}>{e['target']}", '없는 설문을 가리킨다'))
    return out


def c4(L):
    """메타: 같은 사건번호의 날짜·일련번호는 원문, 카드, 판결 읽기에서 같아야 한다. 주문은 표시만."""
    out = []

    def same(where, no, date=None, serial=None):
        d = L.prec.get(no)
        if not d:
            return
        if date is not None and date.replace('-', '') != d['date']:
            out.append(F(4, '막음', f'{where}:{no}:date', f"날짜 {date} ≠ 원문 {d['date']}"))
        if serial is not None and str(serial) != str(d['serial']):
            out.append(F(4, '막음', f'{where}:{no}:serial', f"일련번호 {serial} ≠ 원문 {d['serial']}"))

    for cid, c in L.cards.items():
        same(f'card:{cid}', c['case']['no'], c['case']['date'])
        d = L.prec.get(c['case']['no'])
        disp = c['case'].get('disposition') or ''
        if d and '【주 문】' in d['body']:
            order = d['body'].split('【주 문】', 1)[1].split('【이 유】', 1)[0]
            # 파기는 양쪽이 같아야 한다. 카드가 기각·각하라고 적었으면 원문 주문에도 있어야 한다(파기자판의 각하는 원문에만 있을 수 있다).
            bad = [t for t in ('파기',) if (t in disp) != (t in order)] + [t for t in ('기각', '각하') if t in disp and t not in order]
            if bad:
                out.append(F(4, '표시', f'card:{cid}:disposition', f"카드 주문 '{disp}'과 원문 주문의 '{bad[0]}'이 엇갈린다"))
    for src in ('cases', 'lower'):
        for r in L.q[src]:
            same(src, r['no'], r['date'], r['serial'])
    for n, r in L.q['later'].items():
        same('later', n, r['date'], r['serial'])
    for k, page in L.pages.items():
        if isinstance(page, dict) and page.get('no') and page.get('date'):
            same(f'page:{k}', page['no'], page.get('date'), page.get('serial'))
    return out


def changed(L):
    return {c['case']['no']: cid for cid, c in L.cards.items() if not c['status'].get('current', True)}


def c5(L):
    """변경: 변경된 판결을 화면 글이 근거로 쓰는 자리. '변경' 칸이 달린 자리는 변경 이력을 보여 주는 것으로 본다."""
    out = []
    ch = changed(L)
    cid_changed = set(ch.values())

    def hit(where, item, no):
        if isinstance(item, dict) and item.get('변경'):
            return
        out.append(F(5, '표시', f'{where}:{no}', f'변경된 판결({ch[no]})을 근거로 쓴다. 변경 이력 자리면 \'변경\' 칸을 단다'))

    for r in L.q['cases']:
        if r['no'] in ch:
            hit('cases', r, r['no'])
    for src, a in L.card_rows():
        if a['card'] in cid_changed:
            hit(src, a, a['card'].split('#')[0])
    for k in ('opinions', 'waiver', 'limitation'):
        for o in L.edits[k]:
            if o['no'] in ch:
                hit(k, o, o['no'])
    for x in L.edits['pairs']:
        for side in ('first', 'second'):
            if x[side] in cid_changed:
                hit('pairs', x, x[side].split('#')[0])
    for x in L.edits['comparisons']:
        for side in ('source', 'target'):
            if x[side] in ch:
                hit('comparisons', x, x[side])
    for k, page in L.pages.items():
        if isinstance(page, dict):
            for row in page.get('chain') or []:
                if row and row[0] in ch:
                    hit(f'page:{k}', page, row[0])
    return out


def article_text(jo, a):
    head = f"제{jo.replace('의', '조의')}{'' if '의' in jo else '조'}({a.get('title', '')})"
    lines = [head]
    for p in a['paras']:
        n = p.get('no')
        lines.append((chr(9311 + int(n)) if n else '') + p['text'])
        for h in p.get('ho') or []:
            lines.append(f"{h['no']}. {h['text']}")
            for m in h.get('mok') or []:
                lines.append(f"{m['no']}. {m['text']}")
                for s in m.get('sub') or []:
                    lines.append(f"{s['no']}) {s['text']}")
    return '\n'.join(lines)


HEADLINE = re.compile(r'^\s*제\d+조(?:의\d+)?\s*(?:\((?:[^()]|\([^()]*\))*\))?')


def split_head(t):
    """'제3조(제목)'과 본문을 나눈다. 제목 안 괄호 한 겹까지 본다."""
    m = HEADLINE.match(t)
    return (m.group(0).strip(), t[m.end():]) if m else ('', t)


def law_entries(L):
    """(자리, 법령 이름, mst, 시행일, 조, 글, 해시)."""
    for code, years in L.q['laws'].items():
        jo = re.sub(r'^[^\d]+', '', code).replace('.', '의')
        for y, e in years.items():
            if e:
                yield f'questions.laws:{code}:{y}', e['name'], str(e['mst']), e['ef'], jo, e['text'], e['sha256']
    for k, es in L.events.items():
        for e in es:
            yield f"event-laws:{k}:{e['day']}:{e['code']}", e['name'], str(e['mst']), e['ef'], e['number'], e['text'], e['sha256']


def c6(L):
    """조문: 판결 읽기의 조문 글은 저장소 시행본 파일로 풀리고, 해시와 글이 맞아야 한다."""
    out = []
    for where, name, mst, ef, jo, text, digest in law_entries(L):
        if sha(text) != digest:
            out.append(F(6, '막음', where, '글 해시가 맞지 않는다'))
        law = L.laws.get((mst, ef))
        if not law:
            out.append(F(6, '표시', where, f'시행본 파일이 없다({mst}-{ef}). fetch_api.py --history로 받는다'))
            continue
        if jo == '0':
            got = ''.join(norm(article_text(j, a)) for j, a in law['articles'].items())
            body = norm(re.sub(r'^본문\s*', '', text))
            if norm(text) not in got and body not in got:
                out.append(F(6, '막음', where, '규정 본문이 시행본과 다르다'))
            continue
        m = re.match(r'\s*제(\d+)조(?:의(\d+))?', text)
        if m and m.group(1) + (f'의{m.group(2)}' if m.group(2) else '') != jo:
            out.append(F(6, '표시', where, f"열쇠는 제{jo}조인데 이 판본의 글은 제{m.group(1)}조다(조 번호가 바뀐 판본). "
                                            '연결 표에서는 판본마다 조 번호를 따로 적는다'))
            jo = m.group(1) + (f'의{m.group(2)}' if m.group(2) else '')
        a = law['articles'].get(jo)
        if not a:
            out.append(F(6, '막음', where, f'시행본({mst}-{ef})에 제{jo}조가 없다'))
        else:
            mine, theirs = split_head(text), split_head(article_text(jo, a))
            if norm(mine[1]) != norm(theirs[1]):
                out.append(F(6, '막음', where, f'본문이 시행본({mst}-{ef}) 제{jo}조와 다르다'))
            elif mine[0] and norm(mine[0]) != norm(theirs[0]):  # 옛 판본 제목은 한자로 올 때가 있다(對抗力등)
                out.append(F(6, '표시', where, f"제목이 시행본과 다르다: '{mine[0]}' / '{theirs[0]}'"))
    return out


def c7(L):
    """열쇠: 시험 이름은 코드표에 있어야 하고, 설문·판단 칸의 꼴이 맞아야 한다."""
    out = []
    for g in L.q['groups']:
        parts = g.split('-')
        if len(parts) != 5 or parts[0] not in READING_EXAM or not parts[1].isdigit():
            out.append(F(7, '막음', f'groups:{g}', '설문 ID 꼴이나 시험 이름이 코드표와 맞지 않는다'))
    for cid, c in L.cards.items():
        for i, h in enumerate(c.get('asked') or []):
            if h.get('exam') not in EXAM_V1 or not h.get('subject') or not str(h.get('q') or '').strip() or not h.get('year'):
                out.append(F(7, '막음', f'card:{cid}:asked{i}', '시험 코드나 칸이 비거나 코드표에 없다'))
    return out


def edition(L, cutoff):
    """기준일 판본에 들어갈 것(설계 §9): 기준일 이전 출제 설문, 그 연결, 그 연결의 판결, 그해 조문. 카드 본문은 넣지 않는다.

    고른 칸만 담는다. questions.json의 after·later와 화면 자료(data/reading의 페이지)는 담지 않는다.
    동결본을 만드는 도구도 이 함수를 그대로 쓴다. 그래야 검사 9가 본 것과 동결본이 같다(26.12.09)."""
    year = int(cutoff[:4])
    groups = {g: v for g, v in L.q['groups'].items() if exam_year(g) <= year}
    rows = [(src, r) for src in ('cases', 'lower') for r in L.q[src] if any(g in groups for g in r['targets'])]
    nos = {r['no'] for _, r in rows}
    cites = [e for e in L.q['citations'] if e['later'] in nos]
    laws = [(code, y, e) for code, ys in L.q['laws'].items() for y, e in ys.items() if e and int(y) <= year]
    rel = [e for e in L.q['relations'] if e['source'] in groups and e['target'] in groups]
    apps = [(s, a) for s, a in L.card_rows() if a['group'] in groups]
    return groups, rows, cites, laws, rel, apps


def texts_of(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for v in o.values():
            yield from texts_of(v)
    elif isinstance(o, list):
        for v in o:
            yield from texts_of(v)


def c9(L, cutoff='2015-12-31'):
    """기준일: 학습 판본에 기준일 뒤의 선고일·출제연도·시행일이 하나라도 있으면 막는다. 글 속 사건번호·연도도 본다."""
    out = []
    cut, year = cutoff.replace('-', ''), int(cutoff[:4])
    groups, rows, cites, laws, rel, apps = edition(L, cutoff)
    for src, r in rows:
        if r['date'] > cut:
            out.append(F(9, '막음', f"{src}:{r['no']}", f"선고일 {r['date']}이 기준일 뒤다"))
    for code, y, e in laws:
        if e['ef'] > cut:
            out.append(F(9, '막음', f'laws:{code}:{y}', f"시행일 {e['ef']}이 기준일 뒤다"))
    for e in cites:
        d = L.prec.get(e['earlier'])
        if d and d['date'] > cut:
            out.append(F(9, '막음', f"citations:{e['later']}>{e['earlier']}", '앞선 판결이 기준일 뒤다'))

    def scan(where, obj):
        for t in texts_of(obj):
            for m in CASE_NO.finditer(t):
                y = int(m.group(1))
                y = y + (1900 if y >= 50 else 2000) if y < 100 else y
                no = ''.join(m.groups())
                d = L.prec.get(no)
                if y > year or (d and d['date'] > cut):
                    out.append(F(9, '막음', f'{where}:{no}', f'기준일 뒤 판결({no})이 글에 나온다'))
            for m in re.finditer(r'(?<!\d)(20\d\d)\s*(?:년|\.\s*\d)', t):
                if int(m.group(1)) > year:
                    out.append(F(9, '표시', f'{where}:{m.group(1)}', f'기준일 뒤 연도({m.group(0)})가 글에 나온다'))
    for g, v in groups.items():
        scan(f'groups:{g}', v)
    for src, r in rows:
        scan(f"{src}:{r['no']}", {k: r[k] for k in r if k not in ('targets', 'needle', 'no', 'date', 'serial')})
    for e in cites + rel:
        scan(f"rel:{e.get('source') or e.get('later')}", e)
    for src, a in apps:
        scan(f"{src}:{a['card']}:{a['group']}", a.get('reason'))

    # 숫자 없이 뒤의 변화를 알리는 말(26.12.09 재검산: '2011년 당시에는 …'이 숫자 검사를 지나갔다)
    def hint(where, obj):
        for t in texts_of(obj):
            for m in HINT.finditer(t):
                out.append(F(9, '표시', f'{where}:{m.group(0)}',
                             f"뒤의 변화를 암시하는 말: …{t[max(0, m.start() - 20):m.end() + 20]}…"))
    for g, v in groups.items():
        hint(f'groups:{g}', v)
    for src, r in rows:
        hint(f"{src}:{r['no']}", {k: r[k] for k in r if k not in ('targets', 'needle', 'no', 'date', 'serial')})
    for e in cites + rel:
        d = L.prec.get(e.get('later') or '')
        if e.get('role') == '폐기' and d and d['date'] <= cut:
            continue  # 기준일 전 판결이 앞선 판결을 폐기한 관계는 학습 판본에 들어가도 된다
        hint(f"rel:{e.get('source') or e.get('later')}", e)
    for src, a in apps:
        hint(f"{src}:{a['card']}:{a['group']}", a.get('reason'))

    # 사후 칸(after): 학습 판본에서 빼는 칸이다. 판결 구절에 붙어 있어야 하고, 정말 기준일 뒤 이야기여야 한다.
    needles = {(r['no'], r['needle']) for s in ('cases', 'lower') for r in L.q[s]}
    for i, a in enumerate(L.q.get('after') or []):
        key = f"after:{a.get('no')}:{i}"
        if (a.get('no'), a.get('needle')) not in needles:
            out.append(F(9, '막음', key, '사후 칸이 붙을 판결 구절(no, needle)이 cases·lower에 없다'))
        t = a.get('text') or ''
        later_no = any((lambda d: d and d['date'] > cut)(L.prec.get(''.join(m.groups()))) or
                       int(m.group(1)) % 100 + (1900 if int(m.group(1)) % 100 >= 50 else 2000) > year
                       for m in CASE_NO.finditer(t))
        later_year = any(int(y) > year for y in re.findall(r'(?<!\d)(20\d\d)(?!\d)', t))
        if not (later_no or later_year or re.search(r'변경|폐기', t)):
            out.append(F(9, '표시', key, '사후 칸인데 기준일 뒤 판결·연도·변경 표지가 없다. 학습 판본에 넣어도 되는 글인지 본다'))
    return out


HINT = re.compile(r'(?:19|20)\d\d년\s*당시|당시에는|(?<![가-힣])이제(?![가-힣]*까지)|변경(?:했|되|된|하였|한다|하기로)|폐기'
                  r'|종전\s*(?:판례|법리|입장)')


def c10(L):
    """선고와 출제: 직접 연결의 판결은 출제 연도 이전에 선고됐어야 한다. 상태가 없는 연결은 표시만 한다."""
    out = []
    for src, a in L.card_rows():
        c = L.cards.get(a['card'])
        if c and a['status'] == '직접' and int(c['case']['date'][:4]) > exam_year(a['group']):  # 보충·구별은 뒤 판결이어도 된다
            out.append(F(10, '막음', f"{src}:{a['card']}:{a['group']}:{a['key']}",
                         f"{c['case']['date'][:4]}년 판결이 {exam_year(a['group'])}년 기출에 '{a['status']}'으로 걸렸다"))
    done = set()
    for src, r in [(s, r) for s in ('cases', 'lower') for r in L.q[s]]:
        for g in r['targets']:
            if int(r['date'][:4]) > exam_year(g) and (r['no'], g) not in done:
                done.add((r['no'], g))
                out.append(F(10, '표시', f"{src}:{r['no']}:{g}", f"{r['date'][:4]}년 판결이 {exam_year(g)}년 기출 판단에 걸렸다. "
                                                                  '상태(직접·보충·구별)가 없어 직접이면 안 되는지 볼 수 없다'))
    for cid, c in L.cards.items():
        y = int(c['case']['date'][:4])
        for i, h in enumerate(c.get('asked') or []):
            if y > int(h['year']):
                out.append(F(10, '표시', f'card:{cid}:asked{i}', f"{y}년 판결인데 {h['exam']}{h['year']} 기출에 걸렸다"))
    return out


def c12(L):
    """중복 연결: 같은 연결이 두 번 적히면 막는다. 한 연결에 바늘이 둘인 것은 표시만 한다(연결 표에서는 닻 목록이 된다)."""
    out = []
    seen = collections.Counter((r['no'], r['needle']) for r in L.q['cases'] + L.q['lower'])
    for (no, nd), k in seen.items():
        if k > 1:
            out.append(F(12, '막음', f'cases:{no}:{nd[:20]}', f'같은 판결·바늘이 {k}번 적혔다'))
    rows = collections.Counter((a['card'], a['group'], a['key']) for _, a in L.card_rows())
    for key, k in rows.items():
        if k > 1:
            out.append(F(12, '막음', 'apps:' + ':'.join(key), f'같은 카드·설문·판단이 {k}번 적혔다'))
    for cid, c in L.cards.items():
        ks = collections.Counter((h.get('exam'), h.get('subject'), h.get('year'), str(h.get('q')), str(h.get('sub') or '')) for h in c.get('asked') or [])
        for key, k in ks.items():
            if k > 1:
                out.append(F(12, '막음', f'card:{cid}:' + '-'.join(map(str, key)), f'카드 asked에 같은 기출이 {k}번 있다'))
        for i, p in enumerate(c['rule_parts']):
            ks = collections.Counter((h.get('exam'), h.get('year'), str(h.get('q')), str(h.get('sub') or '')) for h in p.get('asked') or [])
            for key, k in ks.items():
                if k > 1:
                    out.append(F(12, '막음', f'card:{cid}:part{i}:' + '-'.join(map(str, key)), f'마디 asked에 같은 기출이 {k}번 있다'))
    multi = collections.defaultdict(set)
    for src, no, g, k, nd in L.links():
        if src != 'reading-index':
            multi[(no, g, k)].add(nd)
    for key, nds in multi.items():
        if len(nds) > 1:
            out.append(F(12, '표시', 'links:' + ':'.join(key), f'한 연결을 바늘 {len(nds)}개가 받친다. 연결 표에서는 닻 목록 하나로 적는다'))
    return out


def c13(L):
    """실명 가림: 26.11.30 훑기 뒤에 받은 원문은 가림 검사 표시(names_checked)가 있어야 한다. 머리 당사자 칸도 훑는다."""
    out = []
    for no, d in L.prec.items():
        new = (d.get('fetched') or '') > SWEPT
        if new and not d.get('names_checked'):
            out.append(F(13, '막음', f'prec:{no}', '26.11.30 뒤에 받았는데 가림 검사 표시가 없다'))
        if d.get('redacted') and '○○○' not in d['body']:
            out.append(F(13, '막음', f'prec:{no}', "가렸다고 적혔는데 본문에 '○○○'이 없다"))
        for m in HEAD_PARTY.finditer(d['body'][:800]):
            t = m.group(1)
            if t[0] in SUR and t not in NOT_NAME and t[-1] not in '군시구읍면':
                out.append(F(13, '막음' if new else '표시', f'prec:{no}:{t}', f"머리 당사자 칸의 '{t}'이 사람 이름일 수 있다"))
    return out


CHECKS = {1: c1, 2: c2, 3: c3, 4: c4, 5: c5, 6: c6, 7: c7, 9: c9, 10: c10, 12: c12, 13: c13}


def run(L, only=None, cutoff='2015-12-31'):
    out = []
    for n, f in CHECKS.items():
        if only and n not in only:
            continue
        got = f(L, cutoff) if n == 9 else f(L)
        if STATE[n] == '목록':
            got = [x._replace(level='표시') for x in got]
        out.extend(got)
    return out


# ---------------------------------------------------------------- 자기 시험


def first(it):
    return next(iter(it))


def seed_cases(L):
    """원문에 한 번 나오는 바늘을 가진 cases 줄 하나."""
    return first(r for r in L.q['cases'] if L.body(r['no']) and L.body(r['no']).count(r['needle']) == 1
                 and int(r['date'][:4]) <= exam_year(first(r['targets'])))


def passing_direct(L):
    ok = {x.key for x in c2(L)}
    return first(a for s, a in L.card_rows() if a['status'] == '직접' and f"{s}:{a['card']}:{a['group']}:{a['key']}" not in ok)


def s1(L):
    r = seed_cases(L)
    r['needle'] = r['needle'][:-1] + ('가' if r['needle'][-1] != '가' else '나')
    return 1, f"cases:{r['no']}:"


def s2(L):
    a = passing_direct(L)
    c = L.cards[a['card']]
    body = L.body(c['case']['no'])
    far = body.split('【주 문】', 1)[1][:25] if '【주 문】' in body else body[:25]
    for p in c['rule_parts']:
        p['quote'] = far
    return 2, f"{a['card']}:{a['group']}:{a['key']}"


def s3(L):
    L.apps[0]['key'] = '없는판단'
    return 3, f"applications:{L.apps[0]['card']}:{L.apps[0]['group']}:없는판단"


def s4(L):
    r = seed_cases(L)
    r['date'] = r['date'][:6] + ('28' if r['date'][6:] != '28' else '27')
    return 4, f"cases:{r['no']}:date"


def s5(L):
    a = passing_direct(L)
    L.cards[a['card']]['status']['current'] = False
    return 5, a['card'].split('#')[0]


def s6(L):
    code = first(c for c, ys in L.q['laws'].items() if re.fullmatch(r'\d+', c) and ys.get('2015'))
    e = L.q['laws'][code]['2015']
    head, rest = e['text'].split('\n', 1)
    e['text'] = head + '\n' + rest.replace('의', '에', 1)
    e['sha256'] = sha(e['text'])
    return 6, f'questions.laws:{code}:2015'


def s7(L):
    cid = first(c for c, v in L.cards.items() if v.get('asked'))
    L.cards[cid]['asked'][0]['exam'] = '법행'
    return 7, f'card:{cid}:asked0'


def s9(L):
    r = first(r for r in L.q['cases'] if all(exam_year(g) <= 2015 for g in r['targets']))
    r['scope'] = r['scope'] + ' 뒤에 2017다12345 판결이 이를 확인했다.'
    return 9, '2017다12345'


def s9c(L):
    r = first(r for r in L.q['cases'] if all(exam_year(g) <= 2015 for g in r['targets']) and '당시에는' not in r['scope'])
    r['scope'] = '2010년 당시에는 ' + r['scope']
    return 9, f"cases:{r['no']}:2010년 당시"


def s9d(L):
    L.q.setdefault('after', []).append({'no': '2000다69026', 'needle': '없는 구절', 'text': '2021년 판결이 바꾸었다.'})
    return 9, f"after:2000다69026:{len(L.q['after']) - 1}"


def s9b(L):
    r = first(r for r in L.q['cases'] if all(exam_year(g) <= 2015 for g in r['targets']))
    r['date'] = '20160105'
    return 9, f"cases:{r['no']}"


def s10(L):
    a = passing_direct(L)
    c = L.cards[a['card']]
    c['case']['date'] = f"{exam_year(a['group']) + 1}-01-05"
    return 10, f"{a['card']}:{a['group']}"


def s12(L):
    L.sec.append(copy.deepcopy(L.apps[0]))
    a = L.apps[0]
    return 12, f"apps:{a['card']}:{a['group']}:{a['key']}"


def s13(L):
    no = first(n for n, d in L.prec.items() if (d.get('fetched') or '') > SWEPT)
    del L.prec[no]['names_checked']
    return 13, f'prec:{no}'


def s13b(L):
    no = first(n for n, d in L.prec.items() if (d.get('fetched') or '') > SWEPT and d['body'].startswith('【원고'))
    d = L.prec[no]
    d['body'] = re.sub(r'^(【원고[^】]*】)\s*\S+', r'\1 홍길동', d['body'], count=1)
    return 13, f'prec:{no}:홍길동'


SEEDS = [s1, s2, s3, s4, s5, s6, s7, s9, s9b, s9c, s9d, s10, s12, s13, s13b]


def selftest(base):
    clean = run(base)
    fails = 0
    for s in SEEDS:
        L = copy.deepcopy(base)
        n, frag = s(L)
        before = [x for x in clean if x.check == n and frag in x.key]
        after = [x for x in run(L, only={n}) if x.check == n and frag in x.key]
        ok = not before and bool(after)
        fails += not ok
        print(f"{'통과' if ok else '실패'}  검사 {n:>2} {NAMES[n]:<8} {s.__name__}: 심은 오류 '{frag}' "
              f"{'잡음' if after else '못 잡음'}{'' if not before else ' (심기 전에도 걸려 있었다)'}")
    print(f'자기 시험 {len(SEEDS)}개 중 실패 {fails}')
    return fails


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--as-of', default='2015-12-31')
    ap.add_argument('--only', nargs='+', type=int)
    ap.add_argument('--jsonl')
    ap.add_argument('--selftest', action='store_true')
    ap.add_argument('--all', action='store_true', help='걸린 것을 검사마다 다 보인다(기본은 검사마다 12줄까지)')
    a = ap.parse_args()
    L = Ledger()
    if a.selftest:
        sys.exit(1 if selftest(L) else 0)
    found = run(L, set(a.only) if a.only else None, a.as_of)
    by = collections.defaultdict(list)
    for x in found:
        by[x.check].append(x)
    print(f'장부 사이 검사 · 카드 {len(L.cards)}장, 설문 {len(L.q["groups"])}개, 원문 {len(L.prec)}건, 시행본 {len(L.laws)}개, 기준일 {a.as_of}')
    for n in sorted(STATE):
        xs = by.get(n, [])
        b = sum(x.level == '막음' for x in xs)
        print(f'  검사 {n:>2} {NAMES[n]:<10} {STATE[n]:<12} 막음 {b:>3}  표시 {len(xs) - b:>3}')
    for n in sorted(by):
        print(f'\n## 검사 {n} {NAMES[n]}')
        xs = sorted(by[n], key=lambda x: (x.level != '막음', x.key))
        for x in xs if a.all else xs[:12]:
            print(f'  [{x.level}] {x.key} — {x.msg}')
        if not a.all and len(xs) > 12:
            print(f'  … {len(xs) - 12}줄 더(--all)')
    if a.jsonl:
        with open(a.jsonl, 'w', encoding='utf-8') as f:
            for x in found:
                f.write(json.dumps(x._asdict(), ensure_ascii=False) + '\n')
    sys.exit(1 if any(x.level == '막음' for x in found) else 0)


if __name__ == '__main__':
    main()
