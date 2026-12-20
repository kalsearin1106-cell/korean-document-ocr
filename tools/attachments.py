# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Generate a local text-layer PDF challenge. Never distribute filled PDFs."""
from pathlib import Path
from io import BytesIO
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import hashlib,json
forms=json.loads(Path('tools/catalog.json').read_text(encoding='utf8'))
pdfmetrics.registerFont(TTFont('PT','node_modules/pretendard/dist/public/static/alternative/Pretendard-Bold.ttf'))
out=PdfWriter()
cases=[]
for kind,x,y,size in [('medical_list',450,455,5),('gift_list',118,421,8),('card_claim',518,519,9),
                      ('retirement_detail',396,224,6),('rent_detail',444,313,8),('birth_support',317,405,9)]:
    f=forms[kind]
    data=(Path('scratch/forms')/(f.get('source',kind)+'.pdf')).read_bytes()
    if hashlib.sha256(data).hexdigest()!=f['digest']:raise ValueError(kind)
    for n,value in enumerate([47800,195300,None]):
        page=PdfReader(BytesIO(data)).pages[f['page']-1]
        w,h=float(page.mediabox.width),float(page.mediabox.height)
        s=BytesIO()
        c=Canvas(s,pagesize=(w,h),invariant=1)
        c.setFont('PT',9)
        c.drawString(20,h-12,'판독 시험용 가상 자료 · 제출 불가')
        c.setFont('PT',size)
        if value:c.drawCentredString(x*w/596+n,h*(1-y/842)-.35*size,f'{value:,}')
        c.save()
        page.merge_page(PdfReader(s).pages[0])
        out.add_page(page)
        cases.append([kind,value])
out.write('scratch/attachments.pdf')
import pypdfium2 as pdf
with pdf.PdfDocument('scratch/attachments.pdf') as doc:
    for i in range(len(doc)):
        image=doc[i].render(scale=2).to_pil().convert('L')
        image.save(f'scratch/attachment-{i}.jpg',quality=92)
Path('scratch/attachments.json').write_text(json.dumps(cases),encoding='utf8')
