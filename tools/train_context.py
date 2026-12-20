# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Train a bidirectional LSTM on frozen CNN features of synthetic lines."""
import argparse,base64,json,time
from pathlib import Path
from open_fonts import open_fonts
import torch
from torch import nn
from train_line import ALPHABET,generate,network

class Context(nn.Module):
    def __init__(self):
        super().__init__()
        self.rnn=nn.LSTM(64,48,bidirectional=True,batch_first=True)
        self.head=nn.Linear(96,len(ALPHABET))
    def forward(self,x):
        return self.head(self.rnn(x)[0])

def encode(t):
    return base64.b64encode(t.detach().numpy().astype('<f4').tobytes()).decode()

def export(m,dst):
    state=m.rnn.state_dict()
    dirs=[[encode(state['weight_ih_l0'+s]),encode(state['weight_hh_l0'+s]),
           encode(state['bias_ih_l0'+s]+state['bias_hh_l0'+s])] for s in ('','_reverse')]
    pack=dict(hidden=48,directions=dirs,weight=encode(m.head.weight),bias=encode(m.head.bias))
    dst.write_text('// Synthetic BiLSTM parameters exported by tools/train_context.py. See NOTICE and THIRD_PARTY_NOTICES.md.\nexport const context='+
                   json.dumps(pack,separators=(',',':'))+';\n',encoding='utf8')

def verify(model,features,images,labels,folder):
    with torch.no_grad():
        rows=model(features).argmax(2).tolist()
    strings=[''.join(ALPHABET[c] for i,c in enumerate(row) if c and (i==0 or row[i-1]!=c)) for row in rows]
    if folder:
        items=[[base64.b64encode(im.numpy().tobytes()).decode(),truth,pred]
               for im,truth,pred in zip(images,labels,strings)]
        (folder/'context-check.json').write_text(json.dumps(items),encoding='utf8')
    return sum(a==b for a,b in zip(strings,labels))

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--epochs',type=int,default=14)
    args=p.parse_args()
    root=Path('scratch/deep')
    torch.manual_seed(792143)
    torch.set_num_threads(4)
    start=time.time()
    paths=[Path(f'node_modules/pretendard/dist/public/static/Pretendard-{w}.otf') for w in ('Regular','Bold','Medium')]
    paths.extend(open_fonts().values())
    cnn=network()
    cnn.load_state_dict(torch.load(root/'line-weights.pt',map_location='cpu',weights_only=True))
    cnn=cnn[:-1].eval()
    def features(x):
        with torch.no_grad():
            return torch.cat([cnn(a.float()/255).squeeze(2).transpose(1,2) for a in x.split(128)]).contiguous()
    x,labels=generate(paths,20480,512791)
    # Include slightly blurred, low-contrast and over-sharpened observations.
    z=x[:8192].float()/255
    blur=nn.functional.avg_pool2d(z,3,1,1)
    z=z+(torch.rand(len(z),1,1,1)*1.5-.45)*(blur-z)+torch.randn_like(z)*.026
    x[:len(z)]=(z.clamp(0,1)*255).byte()
    train=features(x)
    v,expected=generate(paths,1024,712610)
    val=features(v)
    print('ready',round(time.time()-start),flush=True)
    targets=torch.zeros((len(x),14),dtype=torch.long)
    for i,s in enumerate(labels):
        if s:targets[i,:len(s)]=torch.tensor([ALPHABET.index(c) for c in s])
    lengths=torch.tensor(list(map(len,labels)))
    m=Context()
    opt=torch.optim.AdamW(m.parameters(),lr=.004)
    sched=torch.optim.lr_scheduler.CosineAnnealingLR(opt,args.epochs,eta_min=.0003)
    criterion=nn.CTCLoss(zero_infinity=True)
    best=-1
    for epoch in range(args.epochs):
        m.train()
        for ix in torch.randperm(len(x)).split(128):
            scores=m(train[ix]).transpose(0,1).log_softmax(2)
            loss=criterion(scores,targets[ix],torch.full((len(ix),),scores.size(0)),lengths[ix])
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(m.parameters(),3)
            opt.step()
        sched.step()
        m.eval()
        exact=verify(m,val,v,expected,None)
        print(epoch+1,round(loss.item(),4),exact,len(val),round(time.time()-start),flush=True)
        if exact>best:
            best=exact
            export(m,root/'context-weights.mjs')
            torch.save(m.state_dict(),root/'context.pt')
    m.load_state_dict(torch.load(root/'context.pt',map_location='cpu',weights_only=True))
    test,truth=generate(paths,512,897511)
    print('test',verify(m,features(test),test,truth,root),len(test))
if __name__=='__main__':main()
