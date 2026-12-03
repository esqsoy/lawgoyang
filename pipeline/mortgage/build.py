"""Build the offline reader with the land chapter embedded, using standard Python."""
from pathlib import Path
import json, hashlib
from urllib.parse import urlparse

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
DATA=ROOT/'data/lessons/mortgage'
ORDER=['first','execution','joint','special']
def load(name):
    return json.loads((DATA/(name+'.json')).read_text(encoding='utf8'))

def build():
    for name, digest in json.loads((HERE/'reviewed.json').read_text()).items():
        if hashlib.sha256((ROOT/name).read_bytes()).hexdigest()!=digest:
            raise ValueError(name+' 변경. 원문과 결론·금액·권리자·예외를 재검토하고 해당 해시를 갱신하세요.')
    laws=load('laws')
    covered=[set(),set()]
    groups=[]
    for key in ORDER:
        pack=load(key)
        for c in pack:
            for k in ['title','story','question','answer','variant','solution','pitfall']:
                assert isinstance(c[k],str) and c[k].strip(),(key,k)
            assert isinstance(c['body'],list) and len(c['body'])>=2
            number=int(key=='special')
            for n in c['articles']:
                assert str(n) in laws[number]['articles'],(key,n)
                covered[number].add(int(n))
            for r in c['refs']:
                u=urlparse(r['url'])
                assert u.scheme=='https' and u.hostname and r['name'], r
        groups.append(pack)
    for n,required in enumerate([range(356,373),range(1,19)]):
        assert set(required)<=covered[n],set(required)-covered[n]
    exam=load('exam')
    assert all(len(e['criteria'])==len(e['review'])==3 for e in exam)
    payload=json.dumps(dict(groups=groups,laws=laws,exam=exam,land=(ROOT/'land.html').read_text(encoding='utf8')),ensure_ascii=False).replace('<',r'\u003c')
    return (HERE/'reader.html').read_text(encoding='utf8').replace('@@BOOK@@',payload)

if __name__=='__main__':
    (ROOT/'mortgage.html').write_text(build(),encoding='utf8')
