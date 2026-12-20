# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Join independent synthetic runs. Refuse incomplete or inconsistent reports."""
from pathlib import Path
import json
from benchmark_rows import SETS
from context_report import compare

ROOT=Path('scratch')
SIZES={'phone-fonts':(288,48),'camera-check':(144,48),'camera-blind':(144,48),
       'fold-check':(160,32),'fold-reserve':(144,48),'recovery-test':(512,128),
       'second-stress':(512,128)}

def read(name):
    return json.loads((ROOT/name).read_text(encoding='utf8'))

def save(name,obj):
    (ROOT/name).write_text(json.dumps(obj,indent=2,ensure_ascii=False)+'\n',encoding='utf8',newline='\n')

def build():
    context=compare()
    summary={'version':json.loads(Path('package.json').read_text(encoding='utf8'))['version'],
             'scope':'Local browser tests on synthetic inputs. No real documents or phone photos.',
             'cameraPaired':context['camera']}
    totals={key:0 for key in ('pages','identified','exact','miss','wrong','held','falseAmount')}
    conditions={}
    for group,key in SETS.items():
        report=read(group+'/report.json')
        totals_for_group=report['total']
        n,blanks=SIZES[group]
        if (totals_for_group['pages']!=n or totals_for_group['held']!=blanks or
            totals_for_group['exact']+totals_for_group['miss']!=n-blanks or
            totals_for_group['wrong'] or totals_for_group['falseAmount']):
            raise ValueError('Check incorrect amounts, false positives or lost pages in '+group)
        summary[key]=totals_for_group
        for field in totals:
            totals[field]+=totals_for_group[field]
        conditions[group]={field:report[field] for field in ('byCondition','byForm','byFont','neural','context') if field in report}
    summary['total']=totals
    summary['digits']=read('digits-test.json')
    summary['layouts']=read('independent/results.json')
    layout=summary['layouts']['stats']
    if (layout['pages']!=204 or layout['controls']!=12 or layout['wrong'] or layout['falseMatch']
        or layout['matched']<194):
        raise ValueError('Unexpected layout result')
    folds=[conditions[k]['byCondition']['foldLow'] for k in ('phone-fonts','fold-check','fold-reserve')]
    summary['foldLow']={key:sum(c[key] for c in folds) for key in totals}
    summary['additionalRecoveries']=sum(c['context']['exact'] for c in conditions.values())
    if context['camera']['newlyRecovered']<1:
        raise ValueError('No additional recovered amount in camera tests')
    save('rules.json',summary)
    save('conditions.json',conditions)
    save('context.json',context)
    print('All cases',totals)
    print('Camera comparison',summary['cameraPaired'])
    print('Folded and resized subset',summary['foldLow'])
    return summary

if __name__=='__main__':
    build()
