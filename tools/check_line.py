# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Compare fresh synthetic lines with the selected PyTorch checkpoint."""
import base64,json
from pathlib import Path
from open_fonts import open_fonts
import torch
from train_line import ALPHABET,network,generate
paths=[Path(f'node_modules/pretendard/dist/public/static/Pretendard-{w}.otf') for w in ('Medium','Bold','Regular')]
paths.extend(open_fonts().values())
x,labels=generate(paths,512,639746)
torch.set_num_threads(2)
m=network()
m.load_state_dict(torch.load('scratch/deep/line-weights.pt',map_location='cpu',weights_only=True))
m.eval()
with torch.no_grad():
    rows=m(x.float()/255).squeeze(2).argmax(1).tolist()
output=[]
for a,s,row in zip(x,labels,rows):
    text=''.join(ALPHABET[c] for j,c in enumerate(row) if c and (not j or row[j-1]!=c))
    output.append([base64.b64encode(a.numpy().tobytes()).decode(),s,text])
Path('scratch/deep/line-check.json').write_text(json.dumps(output),encoding='utf8')
