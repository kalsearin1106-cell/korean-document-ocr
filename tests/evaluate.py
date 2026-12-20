# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Render disjoint, deterministic camera challenges from known blank editions."""
from pathlib import Path
import argparse, hashlib, json, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import pypdfium2 as pdf
from build_forms import FORMS

def challenge(base,variant,x,y,rng):
    if variant=='tilt':
        return base.rotate(rng.choice([-1,1])*rng.uniform(3,6),Image.Resampling.BICUBIC,fillcolor=255)
    if variant=='shadow':
        w=base.width
        gain=.42+.58*np.clip((np.arange(w)-x+w*.3)/(w*.6),0,1)
        return Image.fromarray((np.asarray(base)*gain).astype('uint8'))
    if variant=='fold':
        # Vertical crease crossing the target. Displace the nearby text and rules.
        dx=np.arange(base.width)-x
        bump=np.exp(-np.square(dx/43))
        rows=np.arange(base.height,dtype='int32')[:,None]+np.rint(4*bump).astype('int32')
        src=np.asarray(base)[rows.clip(0,base.height-1),np.arange(base.width)]
        return Image.fromarray((src*(1-.39*bump)).astype('uint8'))
    if variant=='low':
        return base.resize((520,735),Image.Resampling.LANCZOS)
    if variant=='blur':
        return base.filter(ImageFilter.GaussianBlur(1.25))
    return base

def build(root,holdout,stress=False,fresh=False):
    out=Path('scratch')/('holdout' if holdout else 'pilot')
    if stress:out=Path('scratch/recovery-test')
    if fresh:out=Path('scratch/second-stress')
    out.mkdir(parents=True,exist_ok=True)
    records=[]
    variants=['clean','tilt','shadow','fold','low','blur','empty','neighbor']
    if stress:variants=['low460','low540','low720','fold','foldTilt','foldLow','foldBlank','lowNeighbor']
    for j,(kind,(_,digest,box,neighbor,*rest)) in enumerate(FORMS.items()):
        data=(root/(kind+'.pdf')).read_bytes()
        assert hashlib.sha256(data).hexdigest()==digest
        with pdf.PdfDocument(data) as doc:
            base=doc[0].render(scale=3).to_pil().convert('L')
        rng=random.Random((918237 if holdout else 4890)+j)
        if stress:rng=random.Random((913047 if fresh else 661803)+j)
        for i in range(64 if stress else 48 if holdout else 8):
            v=variants[i%8]
            sheet=base.copy()
            draw=ImageDraw.Draw(sheet)
            weight='Bold' if holdout else 'Medium'
            if stress:weight=['Bold','Regular'][i//8%2]
            size=rng.choice([16,17,18]) if kind=='card' else rng.choice([23,25,27])
            font=ImageFont.truetype('node_modules/pretendard/dist/public/static/Pretendard-'+weight+'.otf',size)
            l,t,r,b=box
            x=int(1.5*(l+r))+rng.randint(-2,2)
            y=int(1.5*(t+b))
            amount=None
            if v not in ('empty','neighbor','foldBlank','lowNeighbor'):
                # Reserve non-overlapping monetary ranges per split.
                amount=rng.randrange(5010,8800) if holdout else rng.randrange(1100,4900)
                amount=amount*100+rng.randrange(100)
                if stress:amount=rng.randrange(880001,999999) if i//8%2 else rng.randrange(10001,99899)
                if fresh:amount=rng.randrange(100000,500000) if rng.randrange(2) else rng.randrange(10000,99999)
                draw.text((x,y),f'{amount:,}',font=font,anchor='mm',fill=rng.randrange(0,25))
            if v!='empty':
                draw.text(tuple(a*3 for a in neighbor),'253,900',font=font,anchor='mm',fill=10)
            name=f'{kind}-{i}.jpg'
            if stress:
                if v.startswith('fold'):
                    sheet=challenge(sheet,'fold',x+rng.randint(-24,24),y,rng)
                if v=='foldTilt':sheet=challenge(sheet,'tilt',x,y,rng)
                width={'low460':460,'low540':540,'low720':720,'foldLow':820,'lowNeighbor':540}.get(v)
                if width:sheet=sheet.resize((width,round(width*841/595)),Image.Resampling.LANCZOS)
            (sheet if stress else challenge(sheet,v,x,y,rng)).save(out/name,quality=rng.randint(77,95))
            records.append(dict(file=name,kind=kind,amount=amount,variant=v))
    (out/'cases.json').write_text(json.dumps(records),encoding='utf8')
    print(out,len(records))

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--forms',type=Path,default=Path('scratch/forms'))
    ap.add_argument('--holdout',action='store_true')
    ap.add_argument('--stress',action='store_true')
    ap.add_argument('--fresh',action='store_true')
    args=ap.parse_args()
    build(args.forms,args.holdout,args.stress or args.fresh,args.fresh)
