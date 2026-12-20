# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Build printed references only from pinned blank PDFs, never from case images."""
import argparse
import hashlib
import json
import random
from pathlib import Path
from urllib.request import urlopen

import pypdfium2 as pdf
from PIL import Image, ImageDraw, ImageFont, ImageFilter

# Points in the original blank page, in PDF points measured from top left.
FORMS = {
    'rent_paid': (167495805,'8db62da635623b9036641a773b03e9c01ccddd7c8688df7b599f24a2556909d7',
        [257,193,359,224],[308,177],[236,85,360],
        [(76,60),(104,124),(104,141),(206,116),(409,110),(401,125),(399,147),(106,194),(200,179),
         (401,179),(198,209),(383,209),(109,248),(205,249),(321,249),(423,249),(106,267),(214,266),
         (138,363),(188,434),(189,457),(249,490),(330,490),(429,490),(497,490),(89,534),(183,533),
         (211,551),(306,551),(467,551),(242,568),(108,613),(251,612),(404,613),(226,631)]),
    'lease_loan': (164463445,'d912c65e71945ac62cc8ddef323280e6dcea32bbd6a45cf8b239d2d195238719',
        [216,326,277,342],[247,350],[178,63,389],
        [(78,43),(148,43),(60,82),(376,82),(64,136),(374,114),(368,143),(332,129),(70,175),(306,175),
         (249,194),(351,194),(49,217),(145,217),(209,217),(331,212),(406,217),(469,217),(65,335),
         (363,341),(489,341),(104,365),(214,365),(393,365),(128,387),(151,439),(228,469),(267,493),
         (113,529),(260,540),(394,550),(231,600),(101,670),(276,680),(481,737)]),
    'retire': (164463191,'ada0942e395313f51ac3023c8e6e72fb1560490059422f01091efebe18d908ff',
        [148,500,533,522],[324,485],[46,204,257],
        [(66,65),(172,65),(277,89),(53,117),(133,112),(289,112),(431,112),(122,133),(276,133),
         (60,155),(259,154),(275,175),(422,175),(86,204),(179,204),(105,219),(128,243),(271,251),
         (422,247),(80,407),(167,407),(67,426),(206,426),(322,426),(110,485),(86,510),(146,540),
         (255,541),(351,541),(94,595),(215,595),(266,625),(297,646),(105,671),(410,741)]),
    'card': (168817823,'1a57b12d58fa266cdf63af6459c59405ca91c638a07d142a7219e765f4373ac2',
        [395,573,430,599],[411,538],[165,84,424],
        [(93,64),(215,64),(131,105),(92,142),(128,127),(369,127),(136,201),(210,193),(332,209),
         (452,208),(222,231),(330,231),(465,231),(141,254),(181,270),(241,272),(325,271),(424,274),
         (477,272),(76,373),(80,406),(136,412),(131,537),(133,563),(139,590),(118,635),(235,635),
         (127,655),(245,655),(339,655),(483,655),(143,700),(267,700),(287,786)]),
    'insurance': (164463411, '556d579436b03919a40eddf3b9a3fca98d41a5872b675fe051ae2f642b2c0e64',
        [140,461,218,481], [179,453], [238,98,355],
        [(65,66),(173,66),(199,115),(320,115),(401,115),(72,162),(131,143),(323,157),(499,204),
         (73,243),(110,228),(374,257),(89,285),(423,284),(353,332),(278,332),(103,354),(268,354),
         (362,353),(446,353),(84,471),(332,470),(455,470),(90,502),(252,502),(453,502),(268,553),
         (96,618),(245,619),(295,695),(112,733),(428,751)]),
    'savings': (168816623, 'afdb8b12df700debdaf673901826bb32e83e734fe0ce66dbefefb9409efc3a69',
        [176,328,296,370], [215,318], [197,89,398],
        [(103,59),(211,59),(79,114),(346,113),(83,158),(362,157),(277,185),(374,185),
         (78,204),(144,204),(210,204),(331,204),(394,204),(454,204),(113,348),(355,348),(482,348),
         (115,383),(210,383),(308,383),(435,383),(516,383),(125,400),(240,400),(351,400),
         (96,469),(138,469),(379,504),(285,681),(95,700),(195,718),(331,752),(490,752)]),
    'smallbiz': (168823947, '5cfe8167adfc53dffa3be2d54de1ab87db484560d8a77dfa2eb09f0aa1ecc6c6',
        [163,494,284,531], [200,481], [217,92,350],
        [(81,60),(213,60),(135,116),(74,153),(149,138),(344,138),(124,207),(279,205),(446,206),
         (285,237),(425,245),(304,294),(68,324),(127,324),(201,324),(312,324),(362,324),(442,324),
         (73,512),(315,512),(410,512),(476,512),(98,554),(204,554),(303,554),(445,553),(92,571),
         (317,601),(118,618),(186,665),(310,665),(430,698)]),
    'mortgage': (164463451, 'b538df93a009ddc2a928fb53c3727aab7376abc584087fb623fa468829d22891',
        [209,510,293,524], [251,531], [173,64,417],
        [(81,39),(214,39),(66,84),(347,84),(84,118),(342,117),(460,122),(91,236),(142,236),
         (234,139),(306,176),(444,166),(212,267),(313,305),(411,269),(77,362),(268,362),(431,362),
         (255,406),(379,406),(135,422),(251,422),(421,422),(72,517),(353,522),(488,522),(123,544),
         (271,554),(400,581),(69,624),(231,636),(339,658),(312,714),(490,758)])}


def references(image, points):
    gray=image.resize((833,1177),Image.Resampling.LANCZOS)
    result=[]
    for u,v in points:
        x,y=round(u*1.4),round(v*1.4)
        dark,light=[],[]
        for dx in range(-12,13,5):
            for dy in range(-7,8,5):
                samples=sorted((gray.getpixel((x+i,y+j)),833*j+i)
                               for i in range(dx,dx+5) for j in range(dy,dy+5))
                dark.extend(p for value,p in samples[:2] if value<160)
                light.extend(p for value,p in samples[-2:] if value>235)
        if len(dark)>=13 and len(light)>=10:
            result.append([x,y,dark,light])
    return result


def build(args):
    args.output.mkdir(exist_ok=True,parents=True)
    definitions={}
    cases=[]
    for kind,(seq,digest,box,adjacent,(a,y,b),points) in FORMS.items():
        path=args.forms/(kind+'.pdf')
        if not path.exists() and args.download:
            args.forms.mkdir(exist_ok=True,parents=True)
            url=f'https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq={seq}&gubun='
            with urlopen(url,timeout=30) as response:
                data=response.read()
            if hashlib.sha256(data).hexdigest()!=digest:
                raise ValueError('Source edition changed: '+kind)
            path.write_bytes(data)
        data=path.read_bytes()
        if hashlib.sha256(data).hexdigest()!=digest:
            raise ValueError('Wrong edition: '+kind)
        with pdf.PdfDocument(data) as doc:
            image=doc[0].render(scale=3).to_pil().convert('L')
        labels=references(image,points)
        heading=references(image,[(a+(b-a)*i/8,y) for i in range(9)])
        if len(labels)<16 or len(heading)<5:
            raise ValueError('Insufficient print: '+kind)
        print(kind,len(labels),len(heading))
        definitions[kind]=dict(anchors=labels,heading=heading,cell=[round(v*1.4) for v in box])
        if not args.font:
            continue
        rng=random.Random(args.seed)
        l,t,r,b=box
        for i in range(args.count):
            page=image.copy()
            draw=ImageDraw.Draw(page)
            variant=['clean','tilt','blur','blank','neighbor'][i%5]
            amount=rng.randrange(1000,95000)*100 if i%5<3 else None
            font=ImageFont.truetype(str(args.font),rng.choice([24,26,28]))
            if kind=='card':
                font=ImageFont.truetype(str(args.font),17)
                if amount is not None:
                    amount=rng.randrange(1000,9000)*100
            if amount is not None:
                draw.text(((l+r)*1.5+rng.randint(-6,6),(t+b)*1.5),f'{amount:,}',anchor='mm',fill=18,font=font)
            if args.crossing and kind=='insurance' and variant=='blank':
                draw.text((r*3,(t+b)*1.5),'307800',anchor='mm',fill=15,font=font)
                variant='crossing'
            if variant!='blank':
                draw.text(tuple(3*n for n in adjacent),'431,200',anchor='mm',fill=15,font=font)
            if variant=='tilt':
                page=page.rotate(rng.choice([-1.2,1.2]),Image.Resampling.BICUBIC,fillcolor=255)
            if variant=='blur':
                page=page.filter(ImageFilter.GaussianBlur(1.1))
            name=f'{kind}-{i}.jpg'
            page.save(args.output/name,quality=86)
            cases.append(dict(kind=kind,file=name,amount=amount,variant=variant))
    if args.write:
        Path('src/annual-anchors.mjs').write_text(
            '// Generated from blank official forms by tests/build_forms.py. See THIRD_PARTY_NOTICES.md.\n'
            'export const annual='+json.dumps(definitions,separators=(',',':'))+';\n',encoding='utf8')
    if cases:
        (args.output/'cases.json').write_text(json.dumps(cases),encoding='utf8')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--forms',type=Path,default=Path('scratch/forms'))
    parser.add_argument('--download',action='store_true')
    parser.add_argument('--font',type=Path)
    parser.add_argument('--output',type=Path,default=Path('scratch/dev'))
    parser.add_argument('--count',type=int,default=5)
    parser.add_argument('--seed',type=int,default=135)
    parser.add_argument('--crossing',action='store_true')
    parser.add_argument('--write',action='store_true')
    build(parser.parse_args())
