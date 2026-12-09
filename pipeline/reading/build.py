"""카드, 원문, 기출 판단과 작성 연습을 한 문서로 조립한다."""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE.parent))
import reading_links as links
import check_lineage
import check_ledgers
sys.path.insert(0,str(HERE))
import history
import question_check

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
    blocks = [x for x in check_ledgers.run(check_ledgers.Ledger(), cutoff='2015-12-31')
              if x.level=='막음']
    require(not blocks, ('장부 사이 검사', blocks))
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
        if no=='2011다76105':
            refs.extend([('민법','165'),('상법','3')])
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
    pending = links.match_cards()[3]
    more = read(EDIT/'secondary.json')
    needed = {(c['id'],g,k) for _,c,_ in pending+links.match_cards()[2] for r in index['references']
              if r['no']==c['case']['no'] for g,keys in r['targets'].items() for k in keys} - expected
    require(len(more)==len(needed) and {(a['card'],a['group'],a['key']) for a in more}==needed,
            '사건번호만 일치한 카드와 검토 내역 불일치')
    for a in more:
        a['separate'] = True
    apps.extend(more)
    for a in apps:
        require(a['reason'] and a['status'] in ('직접','보충','구별','보류'),a)
        a['label'] = index['labels'][a['group']][a['key']]
        year = a['group'].split('-')[1]
        a['period'] = cards[a['card']]['case']['date'][:4]
        require(a['period']<=year or a['status']!='직접', a)
    edited = read(EDIT/'opinions.json') + read(EDIT/'waiver.json')
    edited.extend(read(EDIT/'limitation.json'))
    opinions = {d['no']:d for d in edited}
    require(len(opinions)==len(edited), '중복 판결 편집본')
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
    for x in read(EDIT/'comparisons.json'):
        before = links.case_document(x['source'])
        require(before['date']<='20151231' and links.case_document(x['target'])['date']>='20160101'
                and x['observation'].strip(),x['card'])
        citations.append(dict(x, serial=before['serial'],date=before['date'],link='선행 문언과 대조'))
    require(len({(x['target'],x['source'],x['card'],x['target_text']) for x in citations})==len(citations),'중복 계보')
    for e in citations:
        before, after = [links.case_document(e[k]) for k in ('source','target')]
        require(e['card'] in cards and cards[e['card']]['case']['no']==e['target'] and
                e['source_text'] in before['body'] and e['target_text'] in after['body'] and
                e['source'] in history.numbers(after['body']) and e['shared'] and
                all(e['shared'] in e[k] for k in ('source_text','target_text')) and
                e['serial']==before['serial'] and e['date']==before['date']<after['date'],e['source'])
    questions = read(EDIT/'questions.json')
    summary = question_check.check(questions,apps)
    print('배점 묶음·판단·판결 연결', *summary)
    periods, _, traces = history.audit()
    notes = {}
    for file in sorted(EDIT.glob('quarter-????.json')):
        year=file.stem[-4:]
        reviewed=read(file)
        require(set(reviewed)=={no for q,rows in periods.items() if q.startswith(year) for no,_,_ in rows},year+' 분기 대조')
        notes.update(reviewed)
    require(set(notes)=={n for rows in periods.values() for n,_,_ in rows},'분기별 판결 누락')
    quarters = []
    for y in range(2016,history.END.year+1):
        for i in range(1,5):
            key = f'{y}Q{i}'
            if key>history.quarter(history.END.strftime('%Y%m%d')): break
            items = []
            for no,old,new in periods[key]:
                doc = links.case_document(no)
                note = notes.get(no)
                if note:
                    decision=note['decision']+note['limits']
                    order=doc['body'].split('【주 문】',1)[1].split('【이 유】',1)[0]
                    for term in ('파기','기각','각하','취소','이송'):
                        require(term not in order or term in decision, (no,term))
                    require('환송' not in order or any(t in decision for t in ('돌려보','환송','돌려 보','돌아','다시 심리')),no)
                    require(all(note[k].strip() for k in ('title','prior','question','decision','limits')),no)
                    require(set(note['refs'])<=history.numbers(doc['body']+chr(10)+doc['refs_cases']),no)
                    require(note['refs']==old+new+(['2002다52657'] if no=='2016다211309' else []),no)
                if note.get('supplement'):
                    extra = note['supplement']
                    n = extra['no']
                    before = links.case_document(n)
                    require(n not in note['refs'] and n in history.numbers(doc['body'])
                            and extra['anchor'] in doc['body'] and extra['note'].strip()
                            and history.quarter(before['date'])<key and before['court']=='대법원', no)
                    sources[n] = before['serial']
                for n in old+new:
                    before = links.case_document(n)
                    require(history.quarter(before['date'])<key and (n in old)==(before['date']<'20160101'),n)
                    sources[n] = before['serial']
                items.append(dict(no=no,date=doc['date'],serial=doc['serial'],name=doc['name'],kind=doc['kind'],
                                  old=old,new=new,note=note,card=next(k for k,c in cards.items() if c['case']['no']==no)))
            quarters.append(dict(key=key,items=sorted(items,key=lambda v:v['date'])))
    sources['2002다52657']='194367'
    for n, row in traces.items():
        for m in row['mentions']:
            sources[m['no']] = m['serial']
    pairs = read(EDIT/'pairs.json')
    require(len({(x['first'],x['second']) for x in pairs})==len(pairs),'중복 비교')
    for pair in pairs:
        require(all(pair[k] in cards for k in ('first','second')) and
                cards[pair['first']]['case']['no']!=cards[pair['second']]['case']['no'] and
                all(pair[t].strip() for t in 'title question firstFact secondFact firstReason secondReason common boundary'.split()), pair)
    deposit = read(EDIT/'deposit.json')
    require(set(r for r,_ in deposit['judgment'])==set('사실관계 주장 쟁점 조문 법리 적용 주문'.split()),'공탁 사건 서술')
    require(all(all(deposit[k]==r[k] for k in ('no','date','court','serial')) for r in questions['lower']), '하급심 표제')
    keys = [k for r in questions['lower'] for k in r['targets'][deposit['group']]]
    require(sorted(keys)==sorted(n['key'] for n in questions['groups'][deposit['group']]['nodes']), '하급심 대조 범위')
    changes = read(EDIT/'law-changes.json')
    actual = {(r['code'],r['year']) for r in changes}
    expected = {(code,year) for code,versions in questions['laws'].items() for year,v in versions.items()
                if v is None or ''.join(v['text'].split())!=''.join(versions['2015']['text'].split())}
    require(actual==expected and len(actual)==len(changes),'조문 연혁 대조 누락')
    for row in changes:
        require(row['url'].startswith('https://www.law.go.kr/LSW/') and
                all(row[k].strip() for k in ('change','effect','kind')),row)
        row['groups'] = [g for g,v in questions['groups'].items() if g.split('-')[1]==row['year']
                         and any(row['code'] in n['laws'] for n in v['nodes'])]
        require(row['groups'],row['code'])
    studies = {}
    for key in ['registration','standing','wages','permit','tenant','benefit','shop','rent','delay']:
        item = read(EDIT/(key+'.json'))
        studies[key] = item
        group = questions['groups'][item['group']]
        require(set(item['laws'])<={c for n in group['nodes'] for c in n['laws']},key)
        require(set(r for r,_ in item['judgment'])==set('사실관계 주장 쟁점 조문 법리 적용 주문'.split()),key)
        require(all(t.strip() for t in item.get('rules',[])),key)
        require(len(item['memory'])==2 and all(item['memory']) and len(item['check'])>=3,key)
        refs = {r['no']:r for r in questions['cases'] if item['group'] in r['targets']}
        item['refs'] = {}
        for no,_,_ in item['chain']:
            if no in refs:
                r = refs[no]
                extracts = [x['needle'] for x in questions['cases'] if x['no']==no and item['group'] in x['targets']]
                item['refs'][no] = dict(date=r['date'],serial=r['serial'],extracts=extracts)
            elif no in questions['later']:
                later=questions['later'][no]
                require(later['date'][:4]>item['group'].split('-')[1] and later['serial'].isdigit() and later['quote'],no)
                item['refs'][no] = later
            else:
                r = links.case_document(no)
                needle = '채무자의 제3채무자에 대한 채권에 관하여 추심명령이 있더라도'
                quote = next(line for line in r['body'].splitlines() if line.startswith(needle)).split('(')[0].split(' 이러한')[0]
                require('당사자적격을 상실하지 않' in quote and
                        ('99다23888' if no=='2021다252977' else '2021다252977') in history.numbers(r['body']), no)
                item['refs'][no] = dict(date=r['date'],serial=r['serial'],quote=quote)
        require(item['no'] in item['refs'],key)
        for title,*paragraphs in item['model']:
            require(title and paragraphs and all(paragraphs),key)
            for para in paragraphs:
                for sentence in para:
                    require(len(sentence) in (2,4) and sentence[1].strip() and
                            sentence[0] in '사실관계 주장 쟁점 조문 법리 적용 주문 보론'.split(),key)
                    if len(sentence)==4:
                        require(sentence[2] in item['refs'] and sentence[3].strip(),sentence[2])
    import hashlib
    from datetime import datetime
    for key,items in read(EDIT/'event-laws.json').items():
        study=studies[key]
        year=study['group'].split('-')[1]
        dates=set()
        for v in items:
            dt=v['day']+'01' if len(v['day'])==6 else v['day']
            datetime.strptime(dt,'%Y%m%d')
            marker=(v['day'],v['code'])
            require(marker not in dates and v['ef']<=dt and str(v['mst']).isdigit(),marker)
            dates.add(marker)
            ref=questions['laws'][v['code']][year]
            require(v['code'] in study['laws'] and v['name']==ref['name'] and
                    hashlib.sha256(v['text'].encode()).hexdigest()==v['sha256'] and
                    v['same']==(''.join(v['text'].split())==''.join(ref['text'].split())),marker)
        study['events']=items
    pilot=read(EDIT/'pilot.json')
    for arm in ('closed','library'):
        sample=pilot[arm]
        spans=sample['quarters']
        require(set(spans)=={q['key'] for q in quarters if q['key'][:4] in ('2016','2017')},arm)
        for q in quarters:
            if q['key'] in spans:
                v=spans[q['key']]
                require(0<=v['reason']<=v['result']<=v['order']<=v['cases']==len(q['items'])
                        and 0<=v['why']<=v['hits']<=v['n'],q['key'])
        require(all(sum(v[k] for v in spans.values())==t for k,t in sample['total'].items()),arm)
        require(len(sample['missed'])==sample['total']['cases']-sample['total']['reason'] and set(sample['missed'])<=set(notes),arm)
        require(sample['first']==next(k for k,v in sorted(spans.items()) if v['reason']==v['cases']>0),arm)
    followup=read(EDIT/'followup.json')
    info=followup['info']
    require(len(info)==len({r['no'] for r in info.values()})==8 and
            all(r['no'] in notes and r['test'] for r in info.values()),'후속 진단 사건')
    for batch in [followup['main'],followup['less'],followup['withoutR'],*followup['single']]:
        require(len(batch)==2,'두 문제 순서')
        for trial in batch:
            ids={k for k,v in info.items() if batch is not followup['less'] or not v['known']}
            if batch is followup['withoutR']:ids.remove('R')
            require(set(trial['states'])==ids and all(v in ('00','01','10','11') for v in trial['states'].values()),'문제별 진단')
            for idx,name in enumerate(['base','lesson']):
                r=trial[name]
                require(r['n']==len(ids) and 0<=r['full']<=r['result']<=r['order']<=r['n']
                        and 0<=r['reasons']<=r['hits']<=3*r['n']
                        and r['missed']==sum(v[idx]=='0' for v in trial['states'].values()),name)
    census=read(EDIT/'census.json')
    rows=census['rows']
    post=[r for r in rows if r['date']>='2018']
    require(len(rows)==len({r['no'] for r in rows})==len({r['serial'] for r in rows})==118
            and len(post)==107 and sum(r['card'] for r in rows)==79
            and {r['no'] for r in rows if r['prior']}=={r['no'] for r in info.values()},'전수 대조 범위')
    require(rows==sorted(rows,key=lambda r:(r['date'],r['no'])),'전수 대조 선고 순서')
    titles=read(EDIT/'census-titles.json')
    focus=read(EDIT/'census-focus.json')
    require(set(focus)=={r['no'] for r in rows},'판단 항목 범위')
    require({r['no'] for r in rows if r['card']}==set(notes) and
            {r['no'] for r in rows if not r['card']}==set(titles),'전수 대조 제목')
    for r in rows:
        no=r['no']
        require(len(r['disputed'])==2 and all(type(x) is bool for x in r['disputed']),'판단별 채점 이견')
        r['focus']=focus[no]
        require(len(r['focus'])==2 and all(r['focus']),'판단 항목')
        r['title']=notes[no]['title'] if r['card'] else titles[no]
        if no=='2018다275888':
            require((r['serial'],r['date'])==('216667','20210507'),'별도 원문 대조')
        else:
            doc=read(ROOT/'sources/api/prec'/f'{no}.json')
            require(all(doc[k]==r[k] for k in ('no','serial','date')) and doc['court']=='대법원',no)
        require(len(r['scores'])==4 and r['serial'].isdigit() and r['date'].isdigit(),'사건 정보')
        for x in r['scores']:
            require(len(x)==5 and x[0] in ('-' if r['no']=='2020다225138' else '01')
                    and all(x[i:i+2] in ('00','10','11') for i in (1,3)),'전수 대조 채점')
    require(len(census['judges'])==2,'채점자 수')
    for pair in census['judges']:
        require(len(pair)==2,'채점 회차')
        for v in pair:
            require(v['n']==len(post)*2 and v['base']==v['gain']+v['both']
                    and v['lesson']==v['loss']+v['both'] and v['base']+v['loss']<=v['n'],'채점자별 집계')
    cycle2=read(EDIT/'cycle2.json')
    outcomes=cycle2['outcome']
    require(set(outcomes)=={r['no'] for r in rows},'두 번째 전수 대조 사건 범위')
    expected={(r['no'],i) for r in post for i in (1,2)
              if not r['disputed'][i-1] and all(s[i*2]=='0' for s in r['scores'])}
    audit=cycle2['audit']
    require(len(audit)==len(expected)==49 and {(a['no'],a['item']) for a in audit}==expected,'이견 없는 누락 항목')
    require(len({a['no'] for a in audit})==43 and
            [sum(a['kind']==t for a in audit) for t in ['지문','기준','답안']]==[18,13,18],'원인별 대조')
    for a in audit:
        require(a['note'].strip() and (a['accepted'] in range(5) if a['kind']=='기준'
                else a['accepted'] is None),'기존 답안 재채점')
    for no,r in outcomes.items():
        require(len(r['scores'])==4 and len(r['disputed'])==2 and
                all(type(x) is bool for x in [r['known'],*r['disputed']]),'재검수 형식')
        for x in r['scores']:
            require(len(x)==5 and x[0] in ('-' if no=='2020다225138' else '01')
                    and all(x[i:i+2] in ('00','10','11') for i in (1,3)),'재검수 판단과 근거')
    require(len(cycle2['judges'])==2,'재검수 채점자')
    for pair in cycle2['judges']:
        require(len(pair)==2,'재검수 회차')
        for i,v in enumerate(pair):
            require(v['n']==214 and v['base']==v['gain']+v['both'] and v['lesson']==v['loss']+v['both']
                    and v['base']+v['loss']<=v['n'],'재검수자별 집계')
            for t,name in enumerate(['base','lesson']):
                require(0<=v[name]<=sum(outcomes[r['no']]['scores'][2*i+t][j]=='0'
                        for r in post for j in (2,4)),'교집합보다 많은 누락')
    reasoning=read(EDIT/'reasoning.json')
    more=reasoning['outcome']
    require(set(more)==set(outcomes) and len(reasoning['lengths'])==4,'강도 비교의 범위')
    for no,r in more.items():
        require(len(r['scores'])==4 and len(r['disputed'])==2 and
                all(type(x) is bool for x in [r['known'],*r['disputed']]),'강도 비교 형식')
        for x in r['scores']:
            require(len(x)==5 and x[0] in ('-' if no=='2020다225138' else '01')
                    and all(x[i:i+2] in ('00','10','11') for i in (1,3)),'강도 비교 점수')
    repeat={(n,i) for n,i in expected if not outcomes[n]['disputed'][i-1]
            and all(x[i*2]=='0' for x in outcomes[n]['scores'])}
    lost={(r['no'],i) for r in post for i in [1,2] if all(x[2*i]=='1' for x in r['scores'])
          and all(x[2*i]=='0' for x in outcomes[r['no']]['scores'])}
    repair=read(EDIT/'repair.json')
    require(len(repeat)==18 and lost=={('2019다203811',1)} and len(repair)==19 and
            {(a['no'],a['item']) for a in repair}==repeat|lost,'반복 누락·회귀 대조')
    previous={r['no']:r for r in post}
    for a in repair:
        require(all(a[k].strip() for k in ('fact','line','limit')),'이유 보충')
        a['repeat']=(a['no'],a['item']) in repeat
        a['pastHits']=sum(x[2*a['item']-1]=='1' for d in (previous,outcomes) for x in d[a['no']]['scores'])
    require([sum(a['repeat'] and a['pastHits']==t for a in repair) for t in (0,8)]==[8,5],'반복 누락의 결론과 이유')
    reasoning['repair']=repair
    require(len(reasoning['judges'])==2,'강도 비교 검수자 수')
    for judge in reasoning['judges']:
        for k,n in [('target',18),('remaining',196),('post',214)]:
            require(len(judge[k])==2 and all(v['n']==n and v['base']==v['gain']+v['both']
                    and v['lesson']==v['loss']+v['both'] and v['base']+v['loss']<=n
                    for v in judge[k]),'강도 비교 검수자별 집계')
    return dict(reasoning=reasoning,cycle2=cycle2,census=census,followup=followup,pilot=pilot,quarters=quarters,studies=studies,changes=changes,deposit=deposit,pairs=pairs,questions=questions,traces=traces,cards=cards,opinions=opinions,articles=articles,apps=apps,sources=sources,citations=citations)


def render():
    data = assemble()
    shell = (HERE/'book.html').read_text()
    # 기출 출처 꼬리말(book.html)이 덮는 범위: 다른 시험·연도·과목을 넣으면 꼬리말 출처부터 고친다(PRINCIPLES 4, 26.12.08 가이)
    exams = {tuple(k.split('-')[:3]) for k in read(EDIT/'questions.json')['groups']}
    require(all(e in ('법무사','법행') and '2006'<=y<='2015' and s=='민법' for e,y,s in exams),'기출 출처 꼬리말 범위 밖 기출: book.html 출처부터 고칠 것')
    require('기출 출처: 법원행정처' in shell and '출제 기관과 관계없는' in shell,'기출 출처 꼬리말')
    base = (HERE.parent/'game.html').read_text()
    transfer = base.split('<!-- RECORD_TRANSFER_UI_START -->')[1].split('<!-- RECORD_TRANSFER_UI_END -->')[0].rstrip()
    require(len(transfer)<3000,'기록 옮기기 범위')
    for key, value in [('CSS',(HERE/'book.css').read_text()),('TRANSFER',transfer),
                       ('RECORDS',(HERE.parent/'record-transfer.js').read_text()),
                       ('JS',(HERE/'book.js').read_text().replace('/* ROUTES */',(HERE/'routes.js').read_text())),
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
