# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Evaluate an isolated copy. Do not modify the supplied reader or its model."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('version',help='new directory name such as v1.0.0-check')
    parser.add_argument('--train',action='store_true',help='train five models from synthetic inputs')
    args=parser.parse_args()
    if not re.fullmatch(r'v[0-9][0-9a-z.-]{0,48}[0-9a-z]',args.version):
        parser.error('Expected a version such as v1.0.0-check')
    root=Path('scratch/models')/args.version
    root.mkdir(parents=True,exist_ok=False)
    patterns=['src/*.mjs','tools/*.py','tools/catalog.json','tests/*.py','tests/*.mjs',
              'demo/index.html','demo/style.css','demo/demo.mjs','package.json','package-lock.json',
              'server.mjs','LICENSE','NOTICE','THIRD_PARTY_NOTICES.md','notices/*-OFL.txt']
    files=[p for pattern in patterns for p in Path('.').glob(pattern) if not p.name.startswith('.')]
    for p in files:
        (root/p).parent.mkdir(exist_ok=True)
        shutil.copyfile(p,root/p)
    (root/'scratch').mkdir()
    def run(*cmd):
        subprocess.run(cmd,cwd=root,check=True)
    def py(*cmd):
        run(sys.executable,'-B','-X','utf8',*cmd)
    def test(name,*cmd):
        run('node','tests/'+name+'.mjs',*cmd)
    npm=shutil.which('npm.cmd') or shutil.which('npm')
    report={'version':args.version,'trained':args.train,'passed':False}
    try:
        run(npm,'ci','--prefer-offline','--ignore-scripts','--no-audit','--no-fund')
        py('tools/open_fonts.py')
        py('tools/catalog.py','--build','src/layouts.mjs')
        py('tools/print_bank.py')
        if args.train:
            py('tests/train_digits.py')
            py('tests/train_recovery.py')
            for step in ('line','context','optical'):
                py('tools/train_'+step+'.py')
                if step=='line':
                    shutil.copyfile(root/'scratch/deep/line-weights.mjs',root/'src/line-weights.mjs')
                    py('tools/check_line.py')
                if step=='optical':
                    shutil.copyfile(root/'scratch/deep/optical-weights.mjs',root/'src/optical-weights.mjs')
                    shutil.copyfile(root/'scratch/deep/optical-context.mjs',root/'src/context-weights.mjs')
                test(step+'-check')
        report['sha256']={p.as_posix():digest(root/p) for p in files}
        py('tests/train_digits.py','--test')
        py('tools/fixtures.py','--test')
        test('catalog','scratch/independent')
        py('tools/print_controls.py')
        test('print-controls')
        for folder,flag in [('camera-check','--camera'),('camera-blind','--blind'),('phone-fonts','--mixed'),
                            ('fold-check',''),('fold-reserve','--reserve'),('recovery-test','--stress'),
                            ('second-stress','--fresh')]:
            gen='tests/evaluate.py' if flag in ('--stress','--fresh') else 'tests/field.py'
            py(gen,*([flag] if flag else []))
            if folder in ('camera-check','camera-blind','phone-fonts'):
                test('measure','scratch/'+folder,'--no-context')
            test('measure','scratch/'+folder)
        test('line-browser')
        py('tools/attachments.py')
        test('attachments')
        py('tools/benchmark_summary.py')
        py('tools/benchmark_rows.py','--export')
        run(npm,'test')
        run(npm,'run','test:browser')
        test('privacy','--full')
        for name in ('rules','privacy','conditions','context'):
            path=root/('scratch/'+name+'.json')
            report[name]=json.loads(path.read_text(encoding='utf8'))
            report['sha256'][path.relative_to(root).as_posix()]=digest(path)
        report['sha256']['scratch/cases.csv']=digest(root/'scratch/cases.csv')
        if any(digest(root/p)!=report['sha256'][p.as_posix()] for p in files):
            raise RuntimeError('Snapshot changed during evaluation')
        report['passed']=True
    finally:
        (root/'manifest.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')

if __name__=='__main__':
    main()
