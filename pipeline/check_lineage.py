"""공식 원문, 직접 인용, 카드, 항변 연결을 대조한다. 의미 판정은 별도다."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((ROOT / path).read_text())


def check(d):
    def source(no):
        return read(f'sources/api/prec/{no}.json')
    target = source(d['target'])
    assert (target['date'], target['serial']) == (d['date'], d['serial'])
    nodes = {n['id']: n['basis'] for n in read('data/frames/'+d['frame']+'.json')['nodes']}
    for e in d['citations']:
        s = source(e['source'])
        assert s['no'] == e['source'] and s['date'] == e['date'] < d['date']
        assert s['serial'] == e['serial'] and e['source_text'] in s['body']
        assert e['shared'] and all(e['shared'] in e[k] for k in ('source_text', 'target_text'))
        assert e['target_text'] + '(대법원 ' in target['body']
        citation = target['body'].split(e['target_text']+'(대법원 ', 1)[1].split(')', 1)[0]
        assert e['source']+' 판결' in citation
        card = read('data/precedents/'+e['card'].replace('#','-')+'.json')
        assert card['case']['no'] == d['target'] and card['id'] == e['card']
        assert any(t['frame'] == d['frame'] and e['card'] in nodes[t['node']] for t in card['slots'])
        assert e['reason_section'] in target['body'].split(e['target_text'])[0]
        assert e['link'] in ('카드 문언','전제')
        match = any(e['target_text'] in p['quote'] or p['quote'] in e['target_text'] for p in card['rule_parts'])
        assert match == (e['link'] == '카드 문언'), e['source']


if __name__ == '__main__':
    for path in sorted((ROOT/'data/lineages').glob('*.json')):
        data = read(path)
        check(data)
        print(data['target'], len(data['citations']))
