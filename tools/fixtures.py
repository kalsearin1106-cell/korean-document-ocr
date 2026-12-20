# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
import argparse,json,random
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import pypdfium2 as pdf
from catalog import catalog,path,verify

def generate(test):
    rng=random.Random(917315 if test else 419025)
    dst=Path('scratch')/('independent' if test else 'development')
    dst.mkdir(parents=True,exist_ok=True)
    rows=[]
    for kind,f in catalog.items():
        data=path(kind).read_bytes()
        verify(kind,data)
        with pdf.PdfDocument(data) as d:
            base=d[f['page']-1].render(scale=2).to_pil().convert('L')
        for i in range(6 if test else 3):
            page=base.copy()
            draw=ImageDraw.Draw(page)
            font=ImageFont.truetype('node_modules/pretendard/dist/public/static/Pretendard-'+('Bold' if test else 'Medium')+'.otf',17)
            draw.text((20,8),'가상 서식 · 발급 및 제출 불가',fill=60,font=font)
            for j in range(5):
                draw.text((rng.randint(80,page.width-240),rng.randint(140,page.height-160)),
                          f'{rng.randrange(30000,990000):,}',font=font,fill=30)
            if i in (1,3,5):page=page.rotate(rng.uniform(-1.9,1.9),Image.Resampling.BICUBIC,fillcolor=255)
            if i in (2,4):page=page.filter(ImageFilter.GaussianBlur(.75))
            if i>=3:page.thumbnail((840,840))
            name=f'page-{len(rows)}.jpg'
            page.save(dst/name,quality=rng.randrange(68,95))
            rows.append(dict(file=name,kind=kind))
    for i in range(12):
        page=Image.new('L',(755,1067),255)
        draw=ImageDraw.Draw(page)
        if i:
            for y in range(40,1000,30+i*3):draw.line((34,y,721,y),fill=0,width=2)
            for x in range(34,722,60+i*2):draw.line((x,40,x,995),fill=30)
        name=f'page-{len(rows)}.jpg'
        page.save(dst/name)
        rows.append(dict(file=name,kind=None))
    (dst/'cases.json').write_text(json.dumps(rows),encoding='utf8')
    print(dst,len(rows))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--test',action='store_true')
    generate(p.parse_args().test)
