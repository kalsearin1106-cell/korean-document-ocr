# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Synthetic folds and phone-like captures. No photographs or personal data."""
import argparse,random,json,hashlib
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from open_fonts import open_fonts
import numpy as np
from PIL import Image,ImageDraw,ImageFilter,ImageFont
import pypdfium2 as pdf
from build_forms import FORMS
from evaluate import challenge

def phone(page,rng):
    w=rng.choice([760,980,1260])
    h=round(w*841/595)
    page=page.resize((w,h),Image.Resampling.LANCZOS)
    # Small keystone distortion, rotation, exposure gradient, blur and sensor noise.
    a=rng.uniform(-.022,.022)
    b=rng.uniform(-.018,.018)
    page=page.transform((w,h),Image.Transform.PERSPECTIVE,
        (1+a,b,-b*h/2,-b,1-a,b*w/2,a/w,-a/h),Image.Resampling.BICUBIC,fillcolor=245)
    page=page.rotate(rng.uniform(-3,3),Image.Resampling.BICUBIC,fillcolor=245)
    x=np.linspace(-1,1,w)
    y=np.linspace(-1,1,h)[:,None]
    gain=.94-.28*np.exp(-((x+.45*y-rng.uniform(-.5,.5))/.55)**2)
    a=np.array(page)*gain+np.random.default_rng(rng.randrange(2**32)).normal(0,3,(h,w))
    page=Image.fromarray(np.clip(a,0,255).astype('uint8'))
    return page.filter(ImageFilter.GaussianBlur(rng.uniform(.25,.58)))

def build(mixed,reserve=False,camera=False,blind=False):
    target=Path('scratch')/('phone-fonts' if mixed else 'fold-check')
    if reserve:target=Path('scratch/fold-reserve')
    if camera:target=Path('scratch/camera-check')
    if blind:target=Path('scratch/camera-blind')
    target.mkdir(exist_ok=True,parents=True)
    fonts={'Pretendard':Path('node_modules/pretendard/dist/public/static/Pretendard-Medium.otf')}
    if mixed:fonts.update(open_fonts())
    rows=[]
    for j,(kind,(_,sha,box,neighbor,*_)) in enumerate(FORMS.items()):
        data=Path('scratch/forms',kind+'.pdf').read_bytes()
        if hashlib.sha256(data).hexdigest()!=sha:raise ValueError(kind)
        with pdf.PdfDocument(data) as doc:base=doc[0].render(scale=3).to_pil().convert('L')
        for family,path in fonts.items():
            rng=random.Random((781238 if mixed else 409233)+j)
            if reserve:rng=random.Random(287604+j)
            if camera:rng=random.Random(730419+j)
            if blind:rng=random.Random(7314034+100*j+list(fonts).index(family))
            for i in range(3 if reserve or camera else 6 if mixed else 20):
                variant=['clean','foldLow','foldLow','phone','phoneFold','phoneBlank'][i] if mixed else ('foldLow' if i<16 else 'foldBlank')
                if reserve:variant='foldLow' if i<2 else 'foldBlank'
                if camera:variant=['phone','phoneFold','phoneBlank'][i]
                amount=None if variant.endswith('Blank') else rng.randrange(10000,999999)
                size=rng.choice([16,17,18] if kind=='card' else [23,25,27])
                font=ImageFont.truetype(str(path),size)
                l,t,r,b=box
                x=int(1.5*(l+r))+rng.randint(-2,2)
                y=int(1.5*(t+b))
                page=base.copy()
                draw=ImageDraw.Draw(page)
                if amount:draw.text((x,y),f'{amount:,}',font=font,anchor='mm',fill=12)
                draw.text(tuple(a*3 for a in neighbor),'253,900',font=font,anchor='mm',fill=10)
                if 'fold' in variant.lower():page=challenge(page,'fold',x+rng.randint(-24,24),y,rng)
                if variant.startswith('fold'):
                    page=page.resize((820,round(820*841/595)),Image.Resampling.LANCZOS)
                if variant.startswith('phone'):page=phone(page,rng)
                file=f'case-{len(rows)}.jpg'
                page.save(target/file,quality=rng.randint(68,88) if variant.startswith('phone') else rng.randint(77,95))
                rows.append(dict(kind=kind,variant=variant,font=family,file=file,amount=amount))
    (target/'cases.json').write_text(json.dumps(rows),encoding='utf8')
    print(target,len(rows))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--mixed',action='store_true')
    p.add_argument('--reserve',action='store_true')
    p.add_argument('--camera',action='store_true')
    p.add_argument('--blind',action='store_true',help='Independent per-font camera cases')
    args=p.parse_args()
    build(args.mixed or args.reserve or args.camera or args.blind,args.reserve,args.camera or args.blind,args.blind)
