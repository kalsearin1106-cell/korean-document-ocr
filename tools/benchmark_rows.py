# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Export synthetic case metadata or check the archived rows without images."""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

SETS = {'phone-fonts':'mixed', 'camera-check':'cameraCheck', 'camera-blind':'cameraBlind',
        'fold-check':'foldCheck', 'fold-reserve':'reserve',
        'recovery-test':'stress', 'second-stress':'secondStress'}
PAIRED = {'phone-fonts','camera-check','camera-blind'}
COLUMNS = ['dataset','case_id','kind','variant','font','expected_krw','control','result',
           'identified','recovery','image_sha256']
ARCHIVE = Path('benchmarks/cases.csv')

def read(path):
    return Path(path).read_text(encoding='utf8')

def index(path):
    items = json.loads(read(path))
    indexed = {item['file']:item for item in items}
    if len(indexed) != len(items):
        raise ValueError('Repeated case ID in '+str(path))
    return indexed

def export():
    for group in SETS:
        folder = Path('scratch')/group
        cases = index(folder/'cases.json')
        latest = index(folder/'outcomes.json')
        prior = index(folder/'control-outcomes.json') if group in PAIRED else {}
        if cases.keys()!=latest.keys() or (group in PAIRED and prior.keys()!=cases.keys()):
            raise ValueError('Missing or unexpected outcomes in '+group)
        for filename,c in cases.items():
            if not re.fullmatch(r'[a-z_]+-[0-9]+\.jpg',filename):
                raise ValueError('Unexpected image name')
            r = latest[filename]
            for item in ([r,prior[filename]] if prior else [r]):
                if len(item['fields'])!=1 or any(item.get(k)!=c.get(k) for k in ('kind','variant','font')):
                    raise ValueError('Case metadata mismatch')
            flags = [('context','crnn-ctc'),('neural','cnn-ctc'),('fold','fold'),('print','print')]
            method = next((name for key,name in flags if r.get(key)), '')
            image = folder/filename
            yield dict(dataset=group, case_id=image.stem, kind=c['kind'], variant=c['variant'],
                       font=c.get('font','Pretendard'), expected_krw='' if c['amount'] is None else str(c['amount']),
                       control=prior[filename]['fields'][0] if prior else '', result=r['fields'][0],
                       identified=str(int(r['found'])), recovery=method,
                       image_sha256=hashlib.sha256(image.read_bytes()).hexdigest())

def check(rows, folder=Path("benchmarks")):
    rules = json.loads(read(folder/'rules.json'))
    context = json.loads(read(folder/'context.json'))
    if len({(r['dataset'],r['case_id']) for r in rows})!=len(rows):
        raise ValueError('Duplicate case')
    for r in rows:
        if (set(r)!=set(COLUMNS) or r['dataset'] not in SETS or
            not all(re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9_-]*',v) for v in r.values() if v) or
            not re.fullmatch(r'[0-9a-f]{64}',r['image_sha256']) or r['identified'] not in ('0','1')):
            raise ValueError('Invalid record')
        amount = r['expected_krw']
        if amount and not re.fullmatch(r'[1-9][0-9]{3,8}',amount):
            raise ValueError('Invalid synthetic amount')
        valid = {'exact','miss','wrong'} if amount else {'held','falseAmount'}
        if r['result'] not in valid or r['control'] not in (valid if r['dataset'] in PAIRED else {''}):
            raise ValueError('Invalid outcome')
        if r['control'] and r['control']!=r['result'] and (r['control'],r['result'],r['recovery'])!=('miss','exact','crnn-ctc'):
            raise ValueError('Unexplained change')
    for group,key in SETS.items():
        part = [r for r in rows if r['dataset']==group]
        counts = Counter(r['result'] for r in part)
        counts.update(pages=len(part),identified=sum(int(r['identified']) for r in part))
        if any(counts[k]!=n for k,n in rules[key].items()):
            raise ValueError('Counts differ for '+group)
    def compare(part,expected):
        status = Counter(r['result'] for r in part)
        result = dict(pages=len(part),identified=sum(int(r['identified']) for r in part),
                      amounts=sum(bool(r['expected_krw']) for r in part),
                      controlExact=sum(r['control']=='exact' for r in part),
                      exact=status['exact'],newlyRecovered=sum(r['recovery']=='crnn-ctc' for r in part),
                      unread=status['miss'],blankHeld=status['held'],wrong=status['wrong'],
                      falseAmount=status['falseAmount'])
        if result!=expected:
            raise ValueError('Context report differs')
    camera = [r for r in rows if r['variant'].startswith('phone')]
    compare(camera,context['camera'])
    for attr in ('variant','kind','font'):
        for name,stats in context['by_'+attr].items():
            compare([r for r in camera if r[attr]==name],stats)
    for group,variants in context['cohorts'].items():
        for variant,stats in variants.items():
            compare([r for r in rows if r['dataset']==group and r['variant']==variant],stats)
    print(len(rows),'rows matched all seven sets and camera breakdowns',dict(Counter(r['result'] for r in rows)))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--export',action='store_true',help='Write scratch/cases.csv from existing synthetic test runs')
    args=parser.parse_args()
    if args.export:
        data=list(export())
        check(data,Path("scratch"))
        with (Path('scratch')/ARCHIVE.name).open('w',encoding='utf8',newline='') as stream:
            writer=csv.DictWriter(stream,fieldnames=COLUMNS,lineterminator='\n')
            writer.writeheader()
            writer.writerows(data)
    else:
        with ARCHIVE.open(encoding='utf8',newline='') as stream:
            check(list(csv.DictReader(stream)))
