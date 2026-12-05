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
