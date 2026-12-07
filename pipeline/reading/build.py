"""카드, 원문, 기출 판단과 작성 연습을 한 문서로 조립한다."""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE.parent))
import reading_links as links
import check_lineage

read = links.load
DATA = ROOT / 'data'
EDIT = DATA / 'reading'


def require(ok, why):
    if not ok:
        raise ValueError(why)


def files(folder):
    return [read(p) for p in sorted((DATA / folder).glob('*.json'))]


def paragraph(p):
    n = p['no']
    lines = [(chr(9311 + int(n)) if n else '') + p['text']]
    for h in p.get('ho', []):
        lines.append(f"{h['no']}. {h['text']}")
        for m in h.get('mok', []):
            lines.append(f"  {m['no']}. {m['text']}")
    return '\n'.join(lines)


def assemble():
    cards, laws, articles, sources = {}, {}, {}, {}
    originals = files('precedents')
    needed = {a['law'] for c in originals for a in c['articles']}
    for path in sorted((ROOT/'sources/api/laws').glob('*.json')):
        law = read(path)
        if law.get('law') in needed:
            require(law['law'] not in laws, '법령 판본 선택 필요')
            laws[law['law']] = law
    frames = {f['id']: {n['id']: n['element'] for n in f['nodes']} for f in files('frames')}
    for c in originals:
        no, cid = c['case']['no'], c['id']
        doc = links.case_document(no)
        require(doc['no']==no and doc['date']==c['case']['date'].replace('-',''), cid)
        require(cid not in cards and all(p['quote'] and p['quote'] in doc['body'] for p in c['rule_parts']), cid)
        sources[no] = doc['serial']
        for ref in c['same_rule']:
            other = ref.split('[')[0]
            if (ROOT/'sources/api/prec'/f'{other}.json').is_file():
                sources[other] = links.case_document(other)['serial']
        out = {k:c[k] for k in ('id','case','cue','facts','rule','rule_parts','result','same_rule','status','confidence','asked','not_decided')}
        out['open'] = c['verified']['open']
        out['slots'] = [[s['frame'][2:], frames[s['frame']][s['node']], s['status']] for s in c['slots']]
        out['articles'] = []
        refs = [(a['law'],a['jo']) for a in c['articles']]
        if no=='2000다62476':
            refs.insert(1, ('민법','440'))
        if no=='91다37553':
            refs.extend([('민법','419'),('민사소송법','415')])
        for name, jo in refs:
            law = laws[name]
            item = law['articles'].get(jo)
            if not item and (name,jo)==('민사소송법','415'):
                continue
            require(item and item['paras'], f'{name} {jo}')
            title = name+' 제'+jo.replace('의','조의')+('조' if '의' not in jo else '')
            articles[title] = dict(title=item['title'],text='\n'.join(map(paragraph,item['paras'])),ef=law['efYd'],mst=law['mst'])
            if title not in out['articles']:
                out['articles'].append(title)
        cards[cid] = out
    for c in cards.values():
        if not c['status']['current']:
            require(c['status']['overruled_by'] in cards,c['id'])
    index = read(links.INDEX)
    expected = {(c['id'],g,k) for _,c,hits in links.match_cards()[2]
                for r,_ in hits for g,keys in r['targets'].items() for k in keys}
    apps = read(EDIT/'applications.json')
    require(len(apps)==len(expected) and {(a['card'],a['group'],a['key']) for a in apps}==expected,
            '기출 판단과 검수 내역 불일치')
    for a in apps:
        require(a['reason'] and a['status'] in ('직접','보충','구별','보류'),a)
        a['label'] = index['labels'][a['group']][a['key']]
        year = a['group'].split('-')[1]
        a['period'] = cards[a['card']]['case']['date'][:4]
        require(a['period']<=year or a['status']!='직접', a)
    opinions = {d['no']:d for d in read(EDIT/'opinions.json')}
    discharge = read(EDIT/'discharge.json')
    for no, quote, focus in discharge['quotes']:
        require(no=='91다37553' and links.case_document(no)['body'].count(quote)==1 and quote.count(focus)==1, no)
    opinions['91다37553']['discharge'] = discharge
    for no, o in opinions.items():
        require(no in sources and o['notes'] and o['timeline'] and o['check'],no)
        require(len(o['notes'])==len(o['noteAt']) and o['noteAt']==sorted(o['noteAt'])
                and all(0<=i<len(o['paragraphs']) for i in o['noteAt']),no)
        require(o['writingFacts'] and set(o['memoryPivot'])=={cid for cid,c in cards.items() if c['case']['no']==no},no)
        require(set(r for r,_ in o['paragraphs'])==set('사실관계 주장 쟁점 조문 법리 적용 주문'.split()),no)
    citations = []
    for line in files('lineages'):
        check_lineage.check(line)
        for edge in line['citations']:
            citations.append(dict(edge,target=line['target']))
    if (EDIT/'extra-citations.json').exists():
        citations.extend(read(EDIT/'extra-citations.json'))
    for e in citations:
        before, after = [links.case_document(e[k]) for k in ('source','target')]
        require(e['card'] in cards and cards[e['card']]['case']['no']==e['target'] and
                e['source_text'] in before['body'] and e['target_text'] in after['body'] and
                e['source'] in after['body'] and e['shared'] and
                all(e['shared'] in e[k] for k in ('source_text','target_text')) and
                e['serial']==before['serial'] and e['date']==before['date']<after['date'],e['source'])
    return dict(cards=cards,opinions=opinions,articles=articles,apps=apps,sources=sources,citations=citations)


def render():
    data = assemble()
    shell = (HERE/'book.html').read_text()
    base = (HERE.parent/'game.html').read_text()
    transfer = base.split('<!-- RECORD_TRANSFER_UI_START -->')[1].split('<!-- RECORD_TRANSFER_UI_END -->')[0].rstrip()
    require(len(transfer)<3000,'기록 옮기기 범위')
    for key, value in [('CSS',(HERE/'book.css').read_text()),('TRANSFER',transfer),
                       ('RECORDS',(HERE.parent/'record-transfer.js').read_text()),
                       ('JS',(HERE/'book.js').read_text()),
                       ('DATA',json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/'))]:
        require(shell.count('@'+key+'@')==1,key)
        shell = shell.replace('@'+key+'@',value)
    print(len(data['cards']),'카드',len(data['articles']),'조문',len(data['apps']),'판단 연결',len(data['citations']),'선행 인용')
    return shell


if __name__=='__main__':
    target = ROOT/'index.html'
    html = render()
    if '--check' in sys.argv:
        require(target.read_text()==html,'index.html 재생성 필요')
    else:
        target.write_text(html)
