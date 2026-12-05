"""연도별 시험과 분기별 판결의 첫 평가 이력. 원문과 채점 근거는 비공개로 둔다."""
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
GOALS = {'시험': {'전문항정답': ('>=', 100)}, '단원': UNIT,
         '판결': {'결과일치': ('>=', 100), '이유까지일치': ('>=', 100)}}


def periods(kind):
    for y in range(START, END.year + 1):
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
        n, d = values[k]
        if not all(type(v) is int for v in (n, d)) or not 0 <= n <= d:
            raise ValueError(k)
        state[k] = None if not d else (n <= limit if sign == '<=' else n * 100 >= limit * d)
    if kind == '판결':
        a, b = values['결과일치'], values['이유까지일치']
        if a[1] != b[1] or a[0] < b[0]:
            raise ValueError('같은 판결 집단의 부분집합이어야 함')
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
    return dict(최초관측=first, 충족구간=streaks, 도달후미달=falls, 미측정=unknown)


def report(kind, rows):
    ps = list(periods(kind))
    by_period = {}
    for row in rows:
        p = row['기간']
        if p not in ps or p in by_period:
            raise ValueError('기간 중복 또는 미종료 기간')
        if row['구분'] != '독립초회' or not row['근거'] or not row['동결본']:
            raise ValueError('별도 진단 기록으로 분리')
        if kind == '시험' and (not row['전수확인'] or row['모집단'] != row['값']['전문항정답'][1]):
            raise ValueError('전 문항 대조 필요')
        by_period[p] = evaluate(kind, row['값'])
    return {k: history((p, by_period.get(p, {}).get(k)) for p in ps)
            for k in [*GOALS[kind], '동시충족']}


if __name__ == '__main__':
    # 파일 하나에 같은 시험·과목·단원·기준판의 한 시계열만 넣는다.
    data = json.loads(Path(sys.argv[1]).read_text())
    print(json.dumps({name: report(s['유형'], s['기록']) for name, s in data.items()},
                     ensure_ascii=False, indent=2))
