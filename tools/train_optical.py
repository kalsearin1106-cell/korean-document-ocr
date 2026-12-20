# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Fine-tune a separate CNN + BiLSTM on small, photographed synthetic print."""
import argparse, base64, io, json, random, time
from pathlib import Path
from open_fonts import open_fonts
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import torch
from torch import nn
from train_line import ALPHABET, network, export
from train_context import Context, export as export_context

def camera(paths, count, seed, *, use_geometry=False):
    rng=random.Random(seed)
    noise=np.random.default_rng(seed)
    fonts=[ImageFont.truetype(str(path),size) for path in paths for size in range(15,29)]
    images=np.zeros((count,16,112),dtype=np.uint8)
    labels=[]
    for i in range(count):
        length=rng.choice([4,5,5,6,6,6,7,7,8,9])
        n=rng.randrange(10**(length-1),10**length)
        s=f'{n:,}' if rng.random()<.92 else str(n)
        if rng.random()<.07:s=rng.choice(['-','?'])+s
        if rng.random()<.04:s=s.replace(',','.')
        if rng.random()<.02:s=''
        labels.append(s)
        if not s:continue
        im=Image.new('L',(256,56),244)
        ImageDraw.Draw(im).text((128,28),s,anchor='mm',font=rng.choice(fonts),fill=12)
        if rng.random()<.38:
            x=np.arange(256)-rng.randint(87,169)
            ridge=np.exp(-np.square(x/rng.uniform(9,38)))
            y=np.arange(56)[:,None]+np.rint(ridge*rng.uniform(-3,3)).astype(int)
            im=Image.fromarray(np.asarray(im)[y.clip(0,55),np.arange(256)])
        fac=rng.uniform(.39,.77)
        im=im.resize((round(256*fac),round(56*fac)),Image.Resampling.LANCZOS)
        angle=rng.uniform(-3.2,3.2)
        im=im.rotate(angle,Image.Resampling.BICUBIC,fillcolor=244)
        level=rng.uniform(.64,1.)
        arr=np.asarray(im)*level+noise.normal(0,3,(im.height,im.width))
        im=Image.fromarray(arr.clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(rng.uniform(.24,.63)))
        buf=io.BytesIO()
        im.save(buf,format='JPEG',quality=rng.randint(63,92))
        im=Image.open(buf).convert('L').rotate(-angle+rng.uniform(-.75,.75),Image.Resampling.BILINEAR,fillcolor=int(244*level))
        im=im.resize((im.width*3,im.height*3),Image.Resampling.BICUBIC)
        a=np.asarray(im,dtype=np.float32)
        inv=np.maximum(0,np.median(a)-a)
        sharp=inv-(np.roll(inv,3,0)+np.roll(inv,-3,0)+np.roll(inv,3,1)+np.roll(inv,-3,1))/4
        norm=np.clip((inv+rng.uniform(.2,1.25)*sharp)*255/max(40,inv.max()),0,255)
        y,x=np.where(norm>rng.uniform(92,154))
        if not x.size:raise ValueError('empty line')
        crop=Image.fromarray(norm.astype('uint8')).crop((x.min(),y.min(),x.max()+1,y.max()+1))
        h=rng.randint(12,14)
        # Vary character spacing in training. Size the separate export
        # test from detected geometry alone, as in the browser.
        if use_geometry:
            w=min(106,max(30,round(rng.uniform(14,17)*crop.width/crop.height)))
        else:
            w=min(106,max(24,round(len(s)*rng.uniform(7.5,10.5))))
        off=(112-w)//2+rng.randint(-1,1)
        top=(16-h)//2
        images[i,top:top+h,off:off+w]=np.asarray(crop.resize((w,h),Image.Resampling.BOX))
    return torch.from_numpy(images[:,None]),labels

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--epochs',type=int,default=10)
    p.add_argument('--check',action='store_true',help='Rebuild the parity test using saved weights')
    args=p.parse_args()
    root=Path('scratch/deep')
    paths=[Path(f'node_modules/pretendard/dist/public/static/Pretendard-{w}.otf') for w in ('Regular','Bold','Medium')]
    paths.extend(open_fonts().values())
    torch.manual_seed(71589)
    torch.set_num_threads(4)
    start=time.time()
    cnn=network().to(memory_format=torch.channels_last)
    seq=Context()
    for model,name in [(cnn,'line-weights.pt'),(seq,'context.pt')]:
        model.load_state_dict(torch.load(root/name,map_location='cpu',weights_only=True))
    def forward(x):
        feats=cnn[:-1](x.to(dtype=torch.float32,memory_format=torch.channels_last)/255)
        return cnn[-1](feats).squeeze(2).transpose(1,2),seq(feats.squeeze(2).transpose(1,2))
    def decode(row):
        return ''.join(ALPHABET[c] for j,c in enumerate(row) if c and (not j or row[j-1]!=c))
    def validate(images,truth,save=False):
        with torch.no_grad():
            pairs=[(decode(a),decode(b)) for batch in images.split(128)
                   for a,b in zip(*(k.argmax(2).tolist() for k in forward(batch)))]
        if save:
            data=[[base64.b64encode(im.numpy().tobytes()).decode(),s,a,b]
                  for im,s,(a,b) in zip(images,truth,pairs)]
            (root/'optical-check.json').write_text(json.dumps(data),encoding='utf8')
        return [sum(s==pair[j] for s,pair in zip(truth,pairs)) for j in (0,1)]
    def check():
        for m,state in zip((cnn,seq),torch.load(root/'optical.pt',map_location='cpu',weights_only=True)):
            m.load_state_dict(state)
            m.eval()
        print('test',validate(*camera(paths,512,2587128,use_geometry=True),save=True),flush=True)
    if args.check:
        check()
        return
    x,labels=camera(paths,16384,826061)
    v,truth=camera(paths,1024,872613)
    cnn.eval();seq.eval()
    print('initial',validate(v,truth),round(time.time()-start),flush=True)
    target=torch.zeros((len(x),14),dtype=torch.long)
    for i,s in enumerate(labels):
        if s:target[i,:len(s)]=torch.tensor([ALPHABET.index(c) for c in s])
    lengths=torch.tensor(list(map(len,labels)))
    params=list(cnn.parameters())+list(seq.parameters())
    opt=torch.optim.AdamW(params,lr=.00085)
    sched=torch.optim.lr_scheduler.CosineAnnealingLR(opt,args.epochs,eta_min=.00008)
    ctc=nn.CTCLoss(zero_infinity=True)
    best=-1
    for epoch in range(args.epochs):
        cnn.train();seq.train()
        for ix in torch.randperm(len(x)).split(128):
            loss=sum(ctc(z.transpose(0,1).log_softmax(2),target[ix],torch.full((len(ix),),28),lengths[ix])
                     for z in forward(x[ix]))
            opt.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(params,4)
            opt.step()
        sched.step()
        cnn.eval();seq.eval()
        scores=validate(v,truth)
        print(epoch+1,round(loss.item(),4),scores,round(time.time()-start),flush=True)
        if sum(scores)>best:
            best=sum(scores)
            export(cnn,root/'optical-weights.mjs')
            export_context(seq,root/'optical-context.mjs')
            torch.save((cnn.state_dict(),seq.state_dict()),root/'optical.pt')
    check()
if __name__=='__main__':main()
