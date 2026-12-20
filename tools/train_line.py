# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Train a compact convolutional CTC recognizer on generated amount lines only."""
import argparse,base64,json,random,time
from pathlib import Path
from open_fonts import open_fonts
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import torch
from torch import nn

ALPHABET='_0123456789,-.?'
W,H=112,16

def generate(paths,count,seed):
    rng=random.Random(seed)
    noise=np.random.default_rng(seed)
    fonts=[ImageFont.truetype(str(path),size) for path in paths for size in range(16,34)]
    data=np.zeros((count,H,W),dtype=np.uint8)
    labels=[]
    for i in range(count):
        digits=rng.choice([4,5,5,6,6,6,7,7,8,9])
        num=rng.randrange(10**(digits-1),10**digits)
        text=f'{num:,}' if rng.random()<.89 else str(num)
        if rng.random()<.09:text=rng.choice(['-','?'])+text
        if rng.random()<.025:text=text.replace(',','.')
        if rng.random()<.025:text=''
        labels.append(text)
        if not text:continue
        sheet=Image.new('L',(320,64))
        ImageDraw.Draw(sheet).text((160,32),text,anchor='mm',font=rng.choice(fonts),fill=255)
        sheet=sheet.crop(sheet.getbbox())
        w,h=sheet.size
        pad=6
        im=Image.new('L',(w+pad*2,h+pad*2))
        im.paste(sheet,(pad,pad))
        if rng.random()<.55:
            x=np.arange(im.width)-rng.randrange(im.width)
            ridge=np.exp(-np.square(x/rng.uniform(12,45)))
            y=np.arange(im.height)[:,None]+np.rint(ridge*rng.uniform(-4,4)).astype(int)
            arr=np.asarray(im)[y.clip(0,im.height-1),np.arange(im.width)]
            im=Image.fromarray((arr*(1-ridge*rng.uniform(.0,.45))).astype('uint8'))
        im=im.rotate(rng.uniform(-1.3,1.3),Image.Resampling.BILINEAR)
        scale=rng.uniform(.33,1.15)
        im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
        im=im.filter(ImageFilter.GaussianBlur(rng.uniform(0,.65)))
        pix=np.asarray(im,dtype=np.float32)
        pix+=noise.normal(0,rng.uniform(0,8),pix.shape)
        peak=max(40,pix.max())
        pix=np.clip(pix*255/peak,0,255)
        y,x=np.where(pix>rng.uniform(58,138))
        if not x.size:raise ValueError('empty rendering')
        crop=Image.fromarray(pix.astype('uint8')).crop((x.min(),y.min(),x.max()+1,y.max()+1))
        th=rng.randint(11,15)
        tw=min(106,max(14,round(len(text)*rng.uniform(7.4,10.5))))
        a=np.asarray(crop.resize((tw,th),Image.Resampling.BILINEAR))
        left=(W-tw)//2+rng.randint(-2,2)
        top=rng.randint(0,H-th)
        data[i,top:top+th,left:left+tw]=a
    return torch.from_numpy(data[:,None]),labels

def network():
    modules=[]
    for inp,out,kernel,pool in [(1,16,3,(2,2)),(16,32,3,(2,2)),(32,48,3,(2,1)),(48,64,3,(2,1)),(64,64,(1,3),None)]:
        modules.extend([nn.Conv2d(inp,out,kernel,padding=(0,1) if pool is None else 1,bias=False),
                        nn.BatchNorm2d(out),nn.ReLU()])
        if pool:modules.append(nn.MaxPool2d(pool))
    modules.append(nn.Conv2d(64,len(ALPHABET),1))
    return nn.Sequential(*modules)

def export(net,dst):
    layers=[]
    for i,m in enumerate(net):
        if not isinstance(m,nn.Conv2d):continue
        if m.bias is None:m=torch.nn.utils.fusion.fuse_conv_bn_eval(m,net[i+1])
        def encode(t):return base64.b64encode(t.detach().cpu().numpy().astype('<f4').tobytes()).decode()
        layers.append([list(m.weight.shape),encode(m.weight),encode(m.bias)])
    dst.write_text('// Synthetic CNN parameters exported by tools/train_line.py. See NOTICE and THIRD_PARTY_NOTICES.md.\nexport const alphabet='+
        json.dumps(ALPHABET)+';\nexport const layers='+json.dumps(layers,separators=(',',':'))+';\n',encoding='utf8')

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--epochs',type=int,default=18)
    ap.add_argument('--out',type=Path,default=Path('scratch/deep/line-weights.mjs'))
    args=ap.parse_args()
    args.out.parent.mkdir(parents=True,exist_ok=True)
    paths=[Path(f'node_modules/pretendard/dist/public/static/Pretendard-{w}.otf') for w in ('Medium','Bold','Regular')]
    paths.extend(open_fonts().values())
    torch.manual_seed(61031)
    torch.set_num_threads(4)
    start=time.time()
    train,labels=generate(paths,20480,312170)
    val,expected=generate(paths,1024,602381)
    print('data ready',round(time.time()-start),flush=True)
    device='cuda' if torch.cuda.is_available() else 'cpu'
    model=network().to(device,memory_format=torch.channels_last)
    optim=torch.optim.AdamW(model.parameters(),lr=.003)
    schedule=torch.optim.lr_scheduler.OneCycleLR(optim,.0035,epochs=args.epochs,steps_per_epoch=len(train)//128,pct_start=.15)
    targets=torch.zeros((len(train),14),dtype=torch.long)
    for i,s in enumerate(labels):targets[i,:len(s)]=torch.tensor([ALPHABET.index(c) for c in s],dtype=torch.long)
    lens=torch.tensor(list(map(len,labels)))
    loss_fn=nn.CTCLoss(zero_infinity=True)
    best=-1
    def forward(x):
        v=x.to(device,dtype=torch.float32,memory_format=torch.channels_last)/255
        return model(v).squeeze(2).permute(2,0,1)
    def decode(row):return ''.join(ALPHABET[c] for j,c in enumerate(row) if c and (not j or row[j-1]!=c))
    for epoch in range(args.epochs):
        model.train()
        for ix in torch.randperm(len(train)).split(128):
            scores=forward(train[ix]).log_softmax(2)
            loss=loss_fn(scores,targets[ix],torch.full((len(ix),),scores.size(0)),lens[ix])
            optim.zero_grad(set_to_none=True)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(),5)
            optim.step()
            schedule.step()
        model.eval()
        with torch.no_grad():
            pred=[decode(r) for chunk in val.split(128) for r in forward(chunk).argmax(-1).T.tolist()]
        correct=sum(a==b for a,b in zip(expected,pred))
        print(epoch+1,round(loss.item(),4),correct,len(val),round(time.time()-start),flush=True)
        if correct>best:
            best=correct
            export(model,args.out)
            torch.save(model.state_dict(),args.out.with_suffix('.pt'))
if __name__=='__main__':main()
