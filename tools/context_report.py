# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Compare two camera runs on the same files, including abstentions."""
import json
from pathlib import Path

ROOT=Path('scratch')
COHORTS={'camera-check':144,'camera-blind':144,'phone-fonts':288}
def load(path):
    return json.loads(path.read_text(encoding='utf8'))

def rows(name):
    folder=ROOT/name
    before,after=[load(folder/(p+'outcomes.json')) for p in ('control-','')]
    cases=load(folder/'cases.json')
    if not len(before)==len(after)==len(cases)==COHORTS[name]:
        raise ValueError('Wrong page count in '+name)
    old={r['file']:r for r in before}
    new={r['file']:r for r in after}
    if len(old)!=len(before) or set(old)!=set(new) or len({c['file'] for c in cases})!=len(cases):
        raise ValueError('Unpaired input files in '+name)
    for case in cases:
        a,b=old[case['file']],new[case['file']]
        if any(a[k]!=b[k] or b[k]!=case[k] for k in ('variant','kind','font')):
            raise ValueError('Unpaired conditions')
        if a.get('context') or a['found']!=b['found']:
            raise ValueError('Invalid control or registration difference')
        for r in (a,b):
            if case['amount'] is None:
                if r['fields']!=['held']:raise ValueError('False positive on blank')
            elif r['fields'] not in (['exact'],['miss']):raise ValueError('Wrong amount')
        gain=a['fields']==['miss'] and b['fields']==['exact']
        if gain!=b['context'] or (not gain and a['fields']!=b['fields']):
            raise ValueError('Regression or unexplained change')
        yield dict(case=case,old=a,new=b,gain=gain)

def summarize(rows):
    s={'pages':len(rows),'identified':sum(r['new']['found'] for r in rows),
       'amounts':sum(r['case']['amount'] is not None for r in rows),
       'controlExact':sum(r['old']['fields']==['exact'] for r in rows),
       'exact':sum(r['new']['fields']==['exact'] for r in rows),
       'newlyRecovered':sum(r['gain'] for r in rows),
       'unread':sum(r['new']['fields']==['miss'] for r in rows),
       'blankHeld':sum(r['new']['fields']==['held'] for r in rows),
       'wrong':sum('wrong' in r['new']['fields'] for r in rows),
       'falseAmount':sum('falseAmount' in r['new']['fields'] for r in rows)}
    return s

def compare():
    cohorts={k:list(rows(k)) for k in COHORTS}
    cam=[r for cohort in cohorts.values() for r in cohort if r['case']['variant'].startswith('phone')]
    result={'setup':'Synthetic full-page images, internal paired comparison, default vs context=false',
            'conditions':'Phone-like blur and distortion, folds, blank cells next to printed amounts',
            'development':'phone-fonts','distinctPerFont':'camera-blind',
            'camera':summarize(cam),'cohorts':{}}
    if result['camera']['amounts']!=288 or result['camera']['blankHeld']!=144:
        raise ValueError('Missing controls')
    for key in ('kind','font','variant'):
        result['by_'+key]={k:summarize([r for r in cam if r['case'][key]==k])
                           for k in sorted({r['case'][key] for r in cam})}
    for name,items in cohorts.items():
        result['cohorts'][name]={v:summarize([r for r in items if r['case']['variant']==v])
                                 for v in sorted({r['case']['variant'] for r in items})}
    return result

if __name__=='__main__':
    report=compare()
    print(json.dumps(report['camera']))
    print({name:[s['controlExact'],s['exact'],s['amounts']] for name,s in report['by_kind'].items()})
    (ROOT/'context.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8',newline='\n')
