"""기존 법학고양 카드의 원문 위치를 기출 판단과 판결 읽기에 대조한다."""
import hashlib
import json
from functools import lru_cache
from pathlib import Path

LAW = Path(__file__).resolve().parents[1]
INDEX = LAW/'data/reading/reading-index.json'
REPORT = LAW/'data/lineages/research-links.md'


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def digest(body):
    return hashlib.sha256(body.encode()).hexdigest()


def case_document(n):
    return load(LAW/'sources/api/prec'/f'{n}.json')


@lru_cache(maxsize=1)
def match_cards():
    index = load(INDEX)
    rows = index['references']
    cases = set(index['cases'])
    covered = {r['no'] for r in rows}
    files = sorted((LAW/'data/precedents').glob('*.json'))
    if not files:
        raise FileNotFoundError('LAWGOYANG에 법학고양 저장소 위치를 지정하세요.')
    linked, pending, sources = [], [], {}
    for path in files:
        card = load(path)
        n = card['case']['no']
        if n not in cases:
            continue
        if n not in covered:
            raise ValueError(f'{n} 새 카드에 맞게 기출 근거 색인을 갱신하세요.')
        body = case_document(n)['body']
        hits = []
        for r in rows:
            if r['no'] != n:
                continue
            term, pos = r['needle'], r['position']
            if not term or not body.startswith(term, pos) or digest(body) != r['sha256']:
                raise ValueError(f'{n} 연구 구절 위치 재확인 필요')
            for part in card['rule_parts']:
                quote = part['quote']
                if not quote or body.count(quote) != 1:
                    raise ValueError(f'{path.name} 인용 위치 재확인 필요')
                start = body.index(quote)
                if start <= pos and pos+len(term) <= start+len(quote):
                    hits.append((r, part))
                    sources.setdefault((n, pos), []).append((card['id'], part['part']))
        (linked if hits else pending).append((path.name, card, hits))
    return len(files), len(cases), linked, pending, sources


def paragraph_card(row, body):
    card = load(LAW/'data/precedents/91다37553-마.json')
    parts = card['rule_parts']
    if card['id'] != '91다37553#마' or not parts or not all(
        body.count(p['quote']) == 1 and any(p['quote'] in body[a:b] for a,b in row['spans'])
        for p in parts
    ):
        raise ValueError('구상권 카드와 판결문 문단의 대응을 다시 확인하세요.')
    return card


def report():
    total, count, linked, pending, _ = match_cards()
    index = load(INDEX)
    common = {c['case']['no'] for _, c, _ in linked+pending}
    doc = index['paragraph']
    row = doc
    body = case_document(doc['no'])['body']
    if digest(body) != doc['sha256']:
        raise ValueError('판결 읽기 원문 변경')
    card = paragraph_card(row, body)
    lines = ['# 기존 카드와 기출이 같은 대목을 보고 있을까?', '',
        f"법학고양 카드 {total}장과 기출 근거 판결 {count}건을 대조했다. 카드와 기출에 공통으로 등장한 판결은 {len(common)}건이고, 이에 해당하는 카드는 {len(linked)+len(pending)}장이다.", '',
        '## 한 판결 안에서도 갈리는 두 쟁점', '',
        '[대법원 91다37553 판결](https://www.law.go.kr/LSW/precInfoP.do?precSeq=202752)에서 2006년 법무사 민법 제2문 (바)의 근거로 표시한 두 곳은 면제를 다룬다. [기존 카드 마](../precedents/91다37553-마.json)의 두 인용문은 판결 읽기에서 사전구상권과 사후구상권을 구별하는 문단에 모두 들어 있다. 이 카드는 그 문단에서 외운다. 면제의 출제 횟수에는 넣지 않는다.', '',
        '**기존 카드의 답안용 문장**', '', '> '+card['rule'], '',
        f'## 기출의 근거 구절을 포함하는 카드 {len(linked)}장', '',
        '카드의 인용문 안에 기출 근거로 삼은 구절이 온전히 들어 있는 경우다. 아래 짧은 인용은 판결문에서 찾을 위치다. 각 판단에서 당사자·요건·효과까지 일치하는지는 따로 검토한다. 같은 배점 안의 숫자는 판단 요소 번호다.', '']
    for file, c, hits in linked:
        lines.extend([f"### [{c['id']}](../precedents/{file})", ''])
        for r, part in hits:
            lines.extend([part['part']+'.', '', f"판결문에서 찾기　“{r['needle']}”", ''])
            for group, keys in r['targets'].items():
                exam, year, subject, num, sub = group.split('-')
                names = index['labels'][group]
                labels = ' / '.join(names[k] for k in keys)
                lines.append(f"- {year}년 {exam} {subject} 제{num}문 ({sub}) · {labels}")
            lines.append('')
    lines.extend([f'## 같은 사건에서 근거 구절 전체를 포함하지 않는 카드 {len(pending)}장', '',
        '[판단별 재검토](../reading/secondary.json)에서 같은 사건의 다른 대목을 실제로 적용할 수 있는지 확인했다. 아래 카드마다 판단 번호와 직접·보충·구별을 표시했다. 같은 판단이 두 검색어에 걸리면 한 번만 센다.', ''])
    secondary = load(LAW/'data/reading/secondary.json')
    mixed = [item for item in linked if any(a['card']==item[1]['id'] for a in secondary)]
    for file, c, _ in pending+mixed:
        if mixed and file==mixed[0][0]:
            lines.extend(['', '## 일부 판단만 구절이 일치하여 나머지를 따로 검토한 카드', ''])
        lines.append(f"- [{c['id']}](../precedents/{file}) · {c['rule_parts'][0]['part']}")
        for a in secondary:
            if a['card']==c['id']:
                exam, year, _, num, sub = a['group'].split('-')
                name = index['labels'][a['group']][a['key']]
                lines.append(f"  - {year}년 {exam} 제{num}문 ({sub}) · 판단 {name} · **{a['status']}** · {a['reason']}")
    lines.extend(['', '## 다시 확인하는 법', '',
        '카드의 인용문과 위 검색 구절을 같은 판결 이유에서 찾는다. 기출의 판단별 적용 여부와 수정 이유는 [공동 장부](../../WORK_LOG.md)에 남긴다. 이 목록은 법학고양에서 `python3 -I pipeline/reading_links.py --check`로 대조하고, 원장 수정 뒤 `--write`로 갱신한다.'])
    return '\n'.join(lines)+'\n'


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--write', action='store_true')
    group.add_argument('--check', action='store_true')
    if parser.parse_args().write:
        REPORT.write_text(report())
    elif REPORT.read_text() != report():
        raise SystemExit('공동 대조 기록과 원장이 다릅니다.')
