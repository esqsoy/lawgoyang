"""Generate the offline civil-law reader. Source judgments stay outside the build."""
from pathlib import Path
import hashlib
import json
import re

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ORDER = ['mortgage', 'shared', 'auction', 'rebuild', 'final-practice']


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def build():
    reviewed = read(HERE / 'reviewed.json')
    cases = []
    for name in ORDER:
        raw = (ROOT/'data/lessons/land'/(name+'.json')).read_bytes()
        if hashlib.sha256(raw).hexdigest() != reviewed[name]:
            raise ValueError(name + ' 원고 변경. 당사자·긍정과 부정·범위·시점·예외를 원문과 재대조한 뒤 reviewed.json을 갱신하세요.')
        cases.append(json.loads(raw))
    for i, case in enumerate(cases):
        for key in ['title','story','question','answer']:
            if not case[key].strip():
                raise ValueError(key)
        if i == 4:
            if len(case['criteria']) != 3:
                raise ValueError('종합 채점 기준')
            continue
        if len(case['roles']) != 4 or len(case['variants']) != 2 or not case['sources']:
            raise ValueError(case['title'])
        for source in case['sources']:
            if not re.fullmatch(r'https://www\.law\.go\.kr/LSW/precInfoP\.do\?precSeq=\d+', source['url']):
                raise ValueError(source['url'])
    laws = ROOT/'sources/api/laws'
    info = read(laws/'index.json')['민법']
    law = read(laws/info['file'])['articles']['366']['paras'][0]['text']
    payload = json.dumps(dict(cases=cases, law=law, version=info['header']), ensure_ascii=False).replace('<',r'\u003c')
    return (HERE/'reader.html').read_text(encoding='utf-8').replace('@@DATA@@',payload)


if __name__ == '__main__':
    (ROOT/'land.html').write_text(build(), encoding='utf-8')
