# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Printed-cell checks against independent synthetic amounts and invalid inputs."""
from PIL import Image,ImageDraw,ImageFont
import json
import numpy as np
from io import BytesIO
from pathlib import Path
rows=[]
for weight in ('Regular','Medium','Bold'):
    font=ImageFont.truetype(f'node_modules/pretendard/dist/public/static/Pretendard-{weight}.otf',24)
    for w in [473,561,695,820]:
        h=round(w*841/595)
        for text,expected in [('71,945',71945),('2,013,693',2013693),('438,072',438072),
                              ('',None),('123456',None),('-123,456',None),('12,3456',None),
                              ('12,345.75',None),('?,738',None),('01,783',None)]:
            page=Image.new('L',(1785,2523),255)
            ImageDraw.Draw(page).text((820,1110),text,font=font,anchor='mm',fill=17)
            if w==820:
                # Different curvature and exposure from the document benchmark.
                ridge=np.exp(-np.square((np.arange(page.width)-826)/51))
                indices=np.arange(page.height)[:,None]+np.rint(3.5*ridge).astype('int32')
                image=np.asarray(page)[indices.clip(0,page.height-1),np.arange(page.width)]
                page=Image.fromarray((image*(1-.33*ridge)).astype('uint8'))
            image=page.resize((w,h),Image.Resampling.LANCZOS)
            left,top=round(713*w/1785),round(1072*h/2523)
            crop=image.crop((left,top,round(927*w/1785),round(1148*h/2523)))
            s=BytesIO()
            crop.save(s,format='JPEG',quality=85)
            ink=[255-v for v in Image.open(s).get_flattened_data()]
            rows.append(dict(fold=w==820,text=text,expected=expected,sample=dict(w=crop.width,h=crop.height,ink=ink,
                             left=left,top=top,sx=w/1785,sy=h/2523)))
Path('scratch').mkdir(exist_ok=True)
Path('scratch/print-controls.json').write_text(json.dumps(rows),encoding='utf8')
