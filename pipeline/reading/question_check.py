"""개별 설문, 근거 구절, 시행본의 연결을 조립 전에 검증한다."""
from hashlib import sha256


def check(data, apps):
    def require(ok, item):
        if not ok:
            raise ValueError(f'판단 원장 대조 필요 {item}')
    groups, refs = data['groups'], data['laws']
    labels = {}
    for g, group in groups.items():
        year = g.split('-')[1]
        known = set()
        for i,node in enumerate(group['nodes'],1):
            k = node['key']
            require(k not in known and set(node['parents'])<=known and node['label'], (g,k))
            known.add(k)
            labels[g,k] = f"{i}. {node['label']}"
            require(node['laws'] and all(year in refs[c] and refs[c]['2015'] for c in node['laws']), (g,k))
        require(known and group['points']>0 and group['title'],g)
    for k, years in refs.items():
        for y,a in years.items():
            if not a:
                require((k,y)==('등94','2009'),k)
                continue
            require(a['ef']<=y+'1231' and str(a['mst']).isdigit() and
                    sha256(a['text'].encode()).hexdigest()==a['sha256'], (k,y))
    by_no, phrases, targets = {}, set(), set()
    for r in data['cases']:
        n=r['no']
        require(r['serial'].isdigit() and r['scope'] and r['needle'] and
                (n,r['needle']) not in phrases and r['date']<='20151231',n)
        phrases.add((n,r['needle']))
        require(by_no.setdefault(n,(r['date'],r['serial']))==(r['date'],r['serial']),n)
        for g,keys in r['targets'].items():
            for k in keys:
                require((g,k) in labels,(n,g,k))
                targets.add((n,g,k))
    annotated = set()
    for note in data['after']:
        key = (note['no'],note['needle'])
        require(key in phrases and key not in annotated and note['text'].strip(),key)
        annotated.add(key)
    for a in apps:
        g,k=a['group'],a['key']
        require(a['label']==labels[g,k] and (a['card'].split('#')[0],g,k) in targets,a['card'])
    for e in data['citations']:
        require((e['later'], e['needle']) in phrases and by_no[e['earlier']][0]<by_no[e['later']][0],e)
    for e in data['relations']:
        require(e['source'] in groups and e['target'] in groups and e['reason'],e)
    return len(groups),len(labels),len({(g,k) for n,g,k in targets})
