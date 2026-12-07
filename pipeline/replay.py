"""연도별 시험과 분기별 판결을 대조한다. 사후 복원과 독립 평가의 결과를 분리한다."""
import json
import sys
from pathlib import Path
from datetime import date
from calendar import monthrange

START = 2016
END = date(2026, 12, 5)
EXAMS = ('법행', '법무사')
# (방향, 한계) 비율은 백분율. 기출 전부 정답과 판결 결과 일치는 별도 목표다.
UNIT = {'놓침': ('<=', 2), '가름놓침': ('<=', 1), '근거득점': ('>=', 85),
        '결론오류': ('<=', 0), '쟁점': ('>=', 90), '가름쟁점': ('>=', 95)}
GOALS = {'판단': {'판단요소전부': ('>=', 100), '묶음완결': ('>=', 100)}, '시험': {'전문항정답': ('>=', 100)}, '단원': UNIT,
         '판결': {'결과일치': ('>=', 100), '이유까지일치': ('>=', 100)}}


def periods(kind, start=START):
    # 2015년 말 주 실험과 2016년 말 비교 실험을 별도 시계열로 둔다.
    if kind not in GOALS or type(start) is not int or start not in (START, START + 1):
        raise ValueError('평가 종류와 첫 평가연도 확인 필요')
    for y in range(start, END.year + 1):
        if kind == '판결':
            for q in range(1, 5):
                if date(y, q * 3, monthrange(y, q * 3)[1]) <= END:
                    yield f'{y}Q{q}'
        else:
            yield str(y)


def evaluate(kind, values):
    if set(values) != set(GOALS[kind]):
        raise ValueError('필수 지표 누락 또는 미등록 지표')
    state = {}
    for k, (sign, limit) in GOALS[kind].items():
        if not isinstance(values[k], (list, tuple)) or len(values[k]) != 2:
            raise ValueError(k)
        n, d = values[k]
        if not all(type(v) is int for v in (n, d)) or not 0 <= n <= d:
            raise ValueError(k)
        state[k] = None if not d else (n <= limit if sign == '<=' else n * 100 >= limit * d)
    if kind == '판결':
        a, b = values['결과일치'], values['이유까지일치']
        if a[1] != b[1] or a[0] < b[0]:
            raise ValueError('같은 판결 집단의 부분집합이어야 함')
    if kind == '판단':
        hits, total = values['판단요소전부']
        passed, groups = values['묶음완결']
        # 한 묶음은 하나 이상의 판단을 담으며, 틀린 판단은 한 묶음에만 속한다.
        if (bool(groups) != bool(total) or groups > total or passed > hits
                or groups - passed > total - hits
                or (passed == groups) != (hits == total)):
            raise ValueError('판단 수와 배점 묶음의 완결 수가 양립하지 않음')
    if kind == '단원':
        for sub, total in [('가름놓침', '놓침'), ('가름쟁점', '쟁점')]:
            a, b = values[sub], values[total]
            if any(x > y for x, y in zip(a, b)) or a[1]-a[0] > b[1]-b[0]:
                raise ValueError(sub)
    state['동시충족'] = False if False in state.values() else (None if None in state.values() else True)
    return state


def history(seq):
    first = None
    previous = None
    streaks, falls, unknown = [], [], []
    for period, hit in seq:
        if hit is True:
            if first is None:
                first = period
            if previous is True:
                streaks[-1][1] = period
                streaks[-1][2] += 1
            else:
                streaks.append([period, period, 1])
        elif hit is None:
            unknown.append(period)
        elif first is not None:
            falls.append(period)
        previous = hit
    return dict(최초관측=first, 충족구간=streaks, 도달후미달=falls, 미측정=unknown,
                최초관측전공백=[p for p in unknown if first is not None and p < first])


def _evidence(row, key):
    return isinstance(row.get(key), str) and bool(row[key].strip())


def report(kind, rows, start=START):
    """전수 확인은 등록된 분모와 대조한다. 실제 전수 여부와 사전 동결은 사람이 확인한다."""
    ps = list(periods(kind, start))
    by_period = {}
    for row in rows:
        p = row['기간']
        if p not in ps or p in by_period:
            raise ValueError('기간 중복 또는 미종료 기간')
        if (row.get('구분') != '독립초회' or not _evidence(row, '근거')
                or not _evidence(row, '동결본')):
            raise ValueError('별도 진단 기록으로 분리')
        values = row['값']
        result = evaluate(kind, values)
        population = row.get('모집단')
        if kind in ('판단', '시험', '판결'):
            if row.get('전수확인') is not True:
                raise ValueError('전수 대조 필요')
            if kind == '판단':
                if (not isinstance(population, dict) or
                        not all(type(n) is int for n in population.values()) or
                        population != {k: v[1] for k, v in values.items()}):
                    raise ValueError('판단 요소와 배점 묶음의 전체 모집단 대조 필요')
            elif type(population) is not int or any(population != v[1] for v in values.values()):
                raise ValueError('모집단과 지표의 분모가 다름')
        by_period[p] = result
    return {k: history((p, by_period.get(p, {}).get(k)) for p in ps)
            for k in [*GOALS[kind], '동시충족']}


def retrospective(kind, rows, start=START):
    """후속 자료에서 출발해도 된다. 판단별 근거의 시점을 세고 예측 성적은 내지 않는다."""
    categories = ('당시기록', '사후복원', '후속변경', '미해결')
    ps = list(periods(kind, start))
    counts, seen = {}, set()
    for row in rows:
        p, key, status = row['기간'], row['판단'], row['분류']
        if (p not in ps or row.get('구분') != '과거대조' or status not in categories
                or not _evidence(row, '판단') or not _evidence(row, '근거')
                or not _evidence(row, '발견경로') or (p, key) in seen):
            raise ValueError('기간·판단 식별자·근거·발견 경로·분류 대조 필요')
        seen.add((p, key))
        counts.setdefault(p, dict.fromkeys(categories, 0))[status] += 1
    return {'구분': '과거대조', '기간별': {p: counts[p] for p in ps if p in counts},
            '미기록': [p for p in ps if p not in counts]}


def series(s):
    mode = s.get('구분', '독립초회')
    if mode not in ('독립초회', '과거대조'):
        raise ValueError('미등록 시계열 구분')
    fn = retrospective if mode == '과거대조' else report
    return fn(s['유형'], s['기록'], s.get('첫평가연도', START))


def main():
    # 시계열마다 시험·과목·단원·기준판·자료 노출 조건을 고정한다.
    data = json.loads(Path(sys.argv[1]).read_text())
    print(json.dumps({name: series(s) for name, s in data.items()}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
