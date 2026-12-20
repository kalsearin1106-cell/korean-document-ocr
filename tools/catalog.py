# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""Fetch pinned law.go.kr editions. Never overwrite a cache with changed content."""
import argparse, hashlib, json, time, threading
lock=threading.Lock()
from pathlib import Path
from urllib.request import urlopen
from concurrent.futures import ThreadPoolExecutor
import pypdfium2 as pdf

catalog=json.loads(Path('tools/catalog.json').read_text(encoding='utf8'))
cache=Path('scratch/forms')
def path(kind):
    return cache/(catalog[kind].get('source',kind)+'.pdf')
def url(f):
    return 'https://www.law.go.kr/LSW/flDownload.do?flSeq='+str(f['seq'])
def verify(kind,data):
    entry=catalog[kind]
    if hashlib.sha256(data).hexdigest()!=entry['digest']:
        raise ValueError('edition differs from catalog')
    if not data.startswith(b'%PDF'):raise ValueError('not PDF')
    with lock, pdf.PdfDocument(data) as d:
        if not 1<=entry['page']<=len(d):raise ValueError('page missing')

def fetch(kind,refresh):
    target=path(kind)
    if target.exists() and not refresh:
        verify(kind,target.read_bytes())
        return 'cached'
    for attempt in range(3):
        try:
            with urlopen(url(catalog[kind]),timeout=20) as r:
                data=r.read(32*1024*1024+1)
            verify(kind,data)
            tmp=target.with_suffix('.part')
            tmp.write_bytes(data)
            tmp.replace(target)
            return 'verified'
        except ValueError:raise
        except OSError:
            if attempt==2:raise
            time.sleep(2**attempt)

def collect(refresh=False):
    cache.mkdir(parents=True,exist_ok=True)
    with ThreadPoolExecutor(max_workers=2) as pool:
        jobs={k:pool.submit(fetch,k,refresh) for k,f in catalog.items() if 'source' not in f}
        errors=[]
        for k,job in jobs.items():
            try:print(k,job.result(),flush=True)
            except Exception as exc:errors.append((k,str(exc)))
    if errors:raise RuntimeError(errors)
    for k in catalog:verify(k,path(k).read_bytes())

def generate(dst):
    import numpy as np
    from PIL import Image
    out={}
    for kind,entry in catalog.items():
        data=path(kind).read_bytes()
        verify(kind,data)
        with pdf.PdfDocument(data) as doc:
            page=doc[entry['page']-1]
            wide=page.get_width()>page.get_height()
            w,h=(368,260) if wide else (260,368)
            image=page.render(scale=2).to_pil().convert('L').resize((w,h),Image.Resampling.LANCZOS)
            a=np.array(image,dtype='int16')
        # Pair dark printed marks with nearby paper in a spatially balanced grid.
        marks=[]
        for y in range(7,h-12,12):
            for x in range(7,w-12,12):
                tile=a[y:y+12,x:x+12]
                dy,dx=np.unravel_index(tile.argmin(),tile.shape)
                i,j=x+int(dx),y+int(dy)
                opts=[(int(a[v,u]-a[j,i]),u,v) for u,v in
                    [(i+4,j),(i-4,j),(i,j-4),(i,j+4)] if 0<=u<w and 0<=v<h]
                contrast,u,v=max(opts)
                if contrast>=50:marks.append([i,j,u,v])
        if len(marks)<40:raise ValueError(kind)
        out[kind]=dict(title=entry['title'],wide=wide,marks=marks)
    dst.parent.mkdir(parents=True,exist_ok=True)
    dst.write_text('// Generated from pinned blank editions with tools/catalog.py.\nexport const layouts='+
                   json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
    print(len(out),'layouts built')
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--refresh',action='store_true')
    p.add_argument('--build',type=Path)
    args=p.parse_args()
    collect(args.refresh)
    if args.build:generate(args.build)
