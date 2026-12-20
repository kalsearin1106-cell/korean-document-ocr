# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Verify a candidate before local use. Never copy over an active installation."""
import argparse, json, hashlib
from pathlib import Path

def check(root,manifest):
    report=json.loads(manifest.read_text(encoding='utf8'))
    if report.get('passed') is not True:
        raise ValueError('Incomplete or rejected evaluation')
    files=report['sha256']
    required={'src/layouts.mjs','src/structure.mjs','src/inspect.mjs','src/rules.mjs',
              'src/context.mjs','src/context-weights.mjs','src/optical-weights.mjs',
              'src/text-region.mjs','src/region-reader.mjs','src/index.mjs',
              'src/line-weights.mjs','src/line-reader.mjs','src/line-network.mjs','src/line-input.mjs',
              'src/print-bank.mjs','src/print-read.mjs','src/digit-weights.mjs','src/recovery-weights.mjs','tools/catalog.json'}
    if not required.issubset(files):
        raise ValueError('Incomplete model inventory')
    for name,sha in files.items():
        item=(root/name).resolve()
        if not item.is_relative_to(root.resolve()) or hashlib.sha256(item.read_bytes()).hexdigest()!=sha:
            raise ValueError('Version mismatch: '+name)
    print(report['version'],len(files),'files verified')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path,nargs='?')
    args=p.parse_args()
    if args.folder:check(args.folder,args.folder/'manifest.json')
    else:check(Path('.'),Path('benchmarks/rules.json'))
