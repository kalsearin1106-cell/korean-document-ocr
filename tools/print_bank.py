# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Generate individual print references. No document or test-set inputs."""
from PIL import Image,ImageFont,ImageDraw
from pathlib import Path
import json,base64
from open_fonts import open_fonts
bank=[]
paths=[Path(f'node_modules/pretendard/dist/public/static/Pretendard-{weight}.otf') for weight in ('Regular','Medium','Bold')]
extra=list(open_fonts().values())
for path in paths+extra:
    for size in range(15,30):
        f=ImageFont.truetype(str(path),size)
        digits=[]
        for d in '0123456789,':
            width=round(f.getlength(d))
            im=Image.new('L',(width,40))
            ImageDraw.Draw(im).text((0,20),d,font=f,fill=255,anchor='lm')
            _,t,_,b=im.getbbox()
            pixels=im.crop((0,t,width,b)).tobytes()
            digits.append([width,t-20,base64.b64encode(pixels).decode()])
        bank.append([size,digits,path in extra])
Path('src/print-bank.mjs').write_text('// SPDX-License-Identifier: OFL-1.1\n// Printed numeral references. Copyrights and terms in notices/ and THIRD_PARTY_NOTICES.md.\nexport const bank='+json.dumps(bank,separators=(',',':'))+';\n',encoding='utf8',newline='\n')
