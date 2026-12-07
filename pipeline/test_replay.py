import unittest
from replay import evaluate, history, periods, report


class Replay(unittest.TestCase):
    def test_calendar(self):
        self.assertEqual(len(list(periods('시험'))), 11)
        self.assertEqual(len(list(periods('판결'))), 43)

    def test_boundary(self):
        v = dict(놓침=[2, 10], 가름놓침=[1, 3], 근거득점=[85, 100],
                 결론오류=[0, 2], 쟁점=[36, 40], 가름쟁점=[19, 20])
        self.assertTrue(evaluate('단원', v)['동시충족'])
        v['가름쟁점'] = [0, 0]
        self.assertIsNone(evaluate('단원', v)['동시충족'])
        v['결론오류'] = [1, 2]
        self.assertFalse(evaluate('단원', v)['동시충족'])

    def test_partial_and_retest(self):
        row = dict(기간='2016', 구분='독립초회', 동결본='a', 근거='b', 모집단=2,
                   전수확인=True, 값=dict(전문항정답=[1, 1]))
        with self.assertRaises(ValueError):
            report('시험', [row])
        row['모집단'] = 1
        with self.assertRaises(ValueError):
            report('시험', [row, row])
        row['구분'] = '재시험'
        with self.assertRaises(ValueError):
            report('시험', [row])

    def test_gaps(self):
        h = history(enumerate([False, True, True, None, True, False, True], 2016))
        self.assertEqual(h['최초관측'], 2017)
        self.assertEqual(h['충족구간'], [[2017, 2018, 2], [2020, 2020, 1], [2022, 2022, 1]])
        self.assertEqual(h['도달후미달'], [2021])
        self.assertEqual(h['미측정'], [2019])

    def test_reasons(self):
        s = evaluate('판결', dict(결과일치=[5, 5], 이유까지일치=[4, 5]))
        self.assertTrue(s['결과일치'])
        self.assertFalse(s['동시충족'])

    def test_annual_elements(self):
        v = dict(판단요소전부=[3, 4], 묶음완결=[1, 2])
        row = dict(기간='2016', 구분='독립초회', 동결본='t', 근거='t', 전수확인=True,
                   모집단=dict(판단요소전부=4, 묶음완결=2), 값=v)
        self.assertIsNone(report('판단', [row])['동시충족']['최초관측'])
        v.update(판단요소전부=[4, 4], 묶음완결=[2, 2])
        self.assertEqual(report('판단', [row])['동시충족']['최초관측'], '2016')
        row['모집단']['묶음완결'] = 3
        with self.assertRaises(ValueError):
            report('판단', [row])

    def test_impossible_group_counts(self):
        for hits, groups in [([3, 4], [2, 2]), ([4, 4], [1, 2]),
                             ([3, 4], [0, 2]), ([1, 4], [2, 3]), ([1, 2], [1, 3]),
                             ([1, 1], [0, 0])]:
            with self.subTest(hits=hits, groups=groups), self.assertRaises(ValueError):
                evaluate('판단', dict(판단요소전부=hits, 묶음완결=groups))

    def test_quarter_rejects_partial(self):
        row = dict(기간='2016Q1', 구분='독립초회', 동결본='t', 근거='t',
                   값=dict(결과일치=[1, 1], 이유까지일치=[1, 1]))
        for change in [{}, dict(전수확인=False, 모집단=500), dict(전수확인=True, 모집단=500),
                       dict(전수확인=True, 모집단=True), dict(전수확인='아니오', 모집단=1),
                       dict(전수확인=True, 모집단=1, 동결본=' ')]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                report('판결', [dict(row, **change)])
        row.update(전수확인=True, 모집단=1)
        self.assertEqual(report('판결', [row])['동시충족']['최초관측'], '2016Q1')
        row['기간'] = '2026Q4'
        with self.assertRaises(ValueError):
            report('판결', [row])

    def test_no_observation_and_gaps(self):
        row = dict(기간='2016Q1', 구분='독립초회', 동결본='t', 근거='t',
                   전수확인=True, 모집단=0, 값=dict(결과일치=[0, 0], 이유까지일치=[0, 0]))
        self.assertIsNone(report('판결', [row])['동시충족']['최초관측'])
        later = dict(row, 기간='2016Q3', 모집단=2, 값=dict(결과일치=[2, 2], 이유까지일치=[1, 2]))
        counts = report('판결', [row, later])
        self.assertEqual(counts['결과일치']['최초관측전공백'], ['2016Q1','2016Q2'])
        self.assertIsNone(counts['동시충족']['최초관측'])

    def test_second_baseline(self):
        from replay import series
        self.assertEqual(len(list(periods('판결', 2017))), 39)
        record = series(dict(유형='판단', 첫평가연도=2017, 기록=[]))
        self.assertEqual(record['동시충족']['미측정'], [str(y) for y in range(2017, 2027)])
        with self.assertRaises(ValueError):
            list(periods('판결', 2018))

    def test_retrospective_not_prediction(self):
        from replay import series
        row = dict(기간='2016Q1', 구분='과거대조', 판단='항목1', 분류='사후복원',
                   발견경로='후속 자료가 인용한 문장', 근거='시험 자료')
        data = dict(유형='판결', 구분='과거대조', 기록=[row, dict(row, 판단='항목2', 분류='후속변경')])
        r = series(data)
        self.assertEqual(r['기간별']['2016Q1'], dict(당시기록=0, 사후복원=1, 후속변경=1, 미해결=0))
        self.assertNotIn('동시충족', r)
        with self.assertRaises(ValueError):
            report('판결', [row])
        for changed in [dict(row), dict(row, 판단='항목3', 발견경로=''), dict(row, 판단='항목3', 구분='독립초회')]:
            with self.assertRaises(ValueError):
                series(dict(data, 기록=[row, changed]))

    def test_all_small_groupings(self):
        # 묶음 경계를 전부 옮겨 실제 답안에서 나올 수 있는 집계를 독립 구성한다.
        from itertools import product
        for total in range(1, 8):
            possible = set()
            for cuts in product((0, 1), repeat=total - 1):
                edges = [0] + [i + 1 for i, cut in enumerate(cuts) if cut] + [total]
                for answers in product((0, 1), repeat=total):
                    passed = sum(all(answers[a:b]) for a, b in zip(edges, edges[1:]))
                    possible.add((sum(answers), passed, len(edges) - 1))
            for hits in range(total + 1):
                for groups in range(1, total + 1):
                    for passed in range(groups + 1):
                        values = dict(판단요소전부=[hits, total], 묶음완결=[passed, groups])
                        if (hits, passed, groups) in possible:
                            evaluate('판단', values)
                        else:
                            with self.assertRaises(ValueError):
                                evaluate('판단', values)
