"""기존 카드만 대상으로 설문별·선고 분기별 자료의 시간 관계를 재현한다."""
import json
import re
import sys
from collections import defaultdict, Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOC = ROOT/'design'/'reference-audit-20261208.md'
NUMBER = re.compile(r'(?<![0-9])([0-9]{2,4}[가-힣]{1,6}[0-9]+)(?![0-9])')
END = date(2026, 12, 8)


def quarter(day):
    d = date.fromisoformat(day[:4]+'-'+day[4:6]+'-'+day[6:])
    return f'{d.year}Q{1+(d.month-1)//3}'


def numbers(text):
    return set(NUMBER.findall(text))


def questions(cards):
    grouped = defaultdict(list)
    for c in cards:
        for a in c['asked']:
            key = (a['year'], a['exam'], a['subject'], str(a['q']), str(a['sub'] or ''))
            grouped[key].append(c)
    return grouped


def audit(*, current=False):
    docs = {p.stem:json.loads(p.read_text()) for p in sorted((ROOT/'sources/api/prec').glob('*.json'))}
    if not current:
        scope = json.loads((ROOT/'data/reading/quarter-sources-20261208.json').read_text())['cases']
        if len(scope)!=len(set(scope)) or set(scope)-docs.keys():
            raise ValueError('분기 조사 원문 누락·중복 확인 필요')
        docs = {n:docs[n] for n in scope}
    cards = [json.loads(p.read_text()) for p in sorted((ROOT/'data/precedents').glob('*.json'))]
    nos = {c['case']['no'] for c in cards}
    # 필요한 사건번호의 완전 일치만 센다. 인용 방향, 다수의견 채택 여부는 별도 검토한다.
    mentioned = {n:numbers(d['body']) for n,d in docs.items()}
    listed = {n:numbers(d['refs_cases']) for n,d in docs.items()}
    quarters = defaultdict(list)
    for n in sorted(nos):
        d = docs[n]
        if d['court']!='대법원' or not '20160101'<=d['date']<=END.strftime('%Y%m%d'):
            continue
        q = quarter(d['date'])
        earlier = {ref for ref in mentioned[n] if ref in docs and docs[ref]['court']=='대법원'
                   and quarter(docs[ref]['date']) < q}
        old = {ref for ref in earlier if docs[ref]['date']<='20151231'}
        quarters[q].append((n, sorted(old), sorted(earlier-old)))
    missing = defaultdict(list)
    for c in cards:
        for item in c['verified']['open']:
            match = re.fullmatch(r'same_rule (.+): 원문 없음',item)
            if match:
                missing[match[1]].append(c['id'])
    trace = {}
    for n, parents in sorted(missing.items()):
        trace[n] = {'cards':parents,'mentions':[
            dict(no=k,serial=d['serial'],location='판결 본문' if n in mentioned[k] else '참조판례란')
            for k,d in docs.items() if n in mentioned[k] or n in listed[k]]}
    return quarters, questions(cards), trace


def render():
    quarters, exams, trace = audit()
    out = ['# 기출에 연결된 판결은 언제 선고됐을까', '',
           '2026년 12월 8일에 이미 편집된 판례 카드만 다시 읽었다. 시험지 원문이나 미노출 평가 자료를 쓰지 않았다. 서지상 시차를 보여 주는 사후 대조다. 선고일만으로 공개일이나 출제 근거를 확정할 수 없다.', '',
           '## 설문 단위로 다시 세기', '',
           f'카드와 설문의 연결 {sum(map(len, exams.values()))}개를 시험·연도·과목·문항·설문으로 묶으면 {len(exams)}개다. 같은 해 같은 설문에 붙은 카드를 한 번만 센다. 다른 해에 다시 물은 설문은 따로 둔다. 아래에서는 그중 법행과 법무사만 골랐다.', '',
           '시험연도 전까지 선고된 연결 판결이 하나 이상 있는 경우, 그런 판결 없이 같은 해 판결이 있는 경우, 전부 후행한 경우로 나눴다. 공란은 자료 부족이며 성적에 넣지 않는다.', '']
    for year in range(2016,END.year+1):
        groups = [rows for k,rows in exams.items() if k[0]==year and k[1] in ('법','원')]
        earliest = [min(int(c['case']['date'][:4]) for c in rows) for rows in groups]
        if not groups:
            out.append(f'- {year}년 · 수록 설문 없음')
        else:
            out.append(f'- {year}년 · {len(groups)}개 중 이전 연도 {sum(y<year for y in earliest)}, 같은 해 {earliest.count(year)}, 이후만 {sum(y>year for y in earliest)}')
    rows = [r for rs in quarters.values() for r in rs]
    out.extend(['', '## 판결을 분기 순서로 대조하기', '',
        f'2016년 이후 카드에 실린 대법원 판결·결정 {len(rows)}건의 본문을 조사했다. 소장한 대법원 판결 중 2015년 말까지 선고된 사건번호가 등장한 재판은 {sum(bool(r[1]) for r in rows)}건이다. 각 판결 직전 분기까지 대상을 넓히면 {sum(bool(r[1] or r[2]) for r in rows)}건이다. 두 수치는 누적 관계다. 판결 결과나 이유를 맞힌 횟수로 해석할 수 없다.', '',
        '괄호 안은 직전 분기까지로 범위를 넓혔을 때 추가로 찾은 사건번호다. 본문 언급에는 변경 대상, 별개의견, 절차 경과도 포함될 수 있다. 표시가 없어도 근거가 없다는 뜻은 아니다. 카드가 없는 분기는 빠뜨리지 않고 표시했다.', ''])
    for y in range(2016, END.year+1):
        for i in range(1,5):
            q = f'{y}Q{i}'
            if q>quarter(END.strftime('%Y%m%d')):
                break
            partial = ' · 진행 중' if q==quarter(END.strftime('%Y%m%d')) else ''
            out.extend([f'### {y}년 {i}분기{partial}', ''])
            if not quarters[q]:
                out.append('카드에 수록된 판결 없음.')
            for n,old,new in quarters[q]:
                out.append(f'- [{n}](../sources/api/prec/{n}.json) · '+(' · '.join(old) or '2015년까지 일치 없음')+
                           (' (추가 '+', '.join(new)+')' if new else ''))
            out.append('')
    out.extend(['## 전문을 확보하지 못한 사건의 단서', '',
        '2026년 12월 8일 국가법령정보센터에서 사건번호 검색과 일반 검색을 각각 실시했다. 사건번호가 더 긴 다른 사건은 제외했다. 기존 원문 미확보 표시를 유지한다. 다른 판결에 사건번호가 있다는 사실은 원문이나 법리 일치의 증명이 아니다.', ''])
    for n, row in trace.items():
        refs = [f"[{m['no']} {m['location']}](https://www.law.go.kr/LSW/precInfoP.do?precSeq={m['serial']})" for m in row['mentions']]
        out.append(f"- {n} · {len(row['cards'])}곳 · "+(' / '.join(refs) or '추적 단서 없음'))
    return '\n'.join(out)+'\n'


if __name__=='__main__':
    if sys.argv[1:]==['--new']:
        def refs(current):
            periods, _, _ = audit(current=current)
            return {n:set(old+new) for rows in periods.values() for n,old,new in rows}
        baseline = refs(False)
        for no, numbers_now in sorted(refs(True).items()):
            for ref in sorted(numbers_now - baseline[no]):
                print(no, ref, '기준 목록 밖')
        sys.exit(0)
    result = render()
    if sys.argv[1:]==['--write']:
        DOC.write_text(result)
    elif sys.argv[1:]!=['--check'] or DOC.read_text()!=result:
        raise SystemExit('자료를 확인한 뒤 --write로 갱신하고 --check로 재검수하세요.')
