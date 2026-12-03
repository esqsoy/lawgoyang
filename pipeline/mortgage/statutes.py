"""Refresh the reader's statutory extracts from the effective-text service."""
from pathlib import Path
import json, sys
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'pipeline'))
import fetch_api as api

def get(name, keep):
    cur=api.find_current(name)
    data=api.shape_law(api.fetch_full(cur,Path.home()/'.cache/lawgoyang-api'))
    assert data['law']==name and cur['ef']==data['efYd']
    data['mst']=cur['mst']
    if keep:
        data['articles']={str(n):data['articles'][str(n)] for n in sorted(keep)}
    return data

if __name__=='__main__':
    laws=[get('민법',set(range(356,373))|{186,203,213,214,279,303,320,321,323,324,331,333,334,339,340,341,342,343,350,355,481,482}),get('가등기담보 등에 관한 법률',None)]
    for d in laws: print(d['header'],list(d['articles']))
    (ROOT/'data/lessons/mortgage/laws.json').write_text(json.dumps(laws,ensure_ascii=False,indent=2)+'\n')
