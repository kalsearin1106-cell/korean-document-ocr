# Copyright 2026 kalsearin1106-cell
# SPDX-License-Identifier: Apache-2.0
"""OFL training inputs. No system font lookup or implicit download."""
import hashlib
from pathlib import Path
from urllib.request import urlopen

REVISION='ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9'
BASE='https://raw.githubusercontent.com/google/fonts/'+REVISION+'/ofl/'
FONTS={
    "NanumGothic": [
        "nanumgothic/NanumGothic-Regular.ttf",
        "76f45ef4a6bcff344c837c95a7dcc26e017e38b5846d5ae0cdcb5b86be2e2d31"
    ],
    "Carlito": [
        "carlito/Carlito-Regular.ttf",
        "f6418f708baede9789daef5d458c0f53d2a888af9820e8062934e504fedc6595"
    ],
    "NanumMyeongjo": [
        "nanummyeongjo/NanumMyeongjo-Regular.ttf",
        "7ed9e8653a8ed04285d51dc343ffea6eb3d9c73afc27383ea8929ee4ffd03205"
    ],
    "Lato": [
        "lato/Lato-Regular.ttf",
        "d636e4683231f931eda222d588e944d082bfd3bdba02f928bee461c0f185b251"
    ],
    "Caladea": [
        "caladea/Caladea-Regular.ttf",
        "f1e899278b7b4491aba5b6a8253c4b04c050cc59b21865be5c37559a775153cd"
    ]
}
def open_fonts(download=False):
    fonts={}
    for family,(name,digest) in FONTS.items():
        path=Path('scratch/ofl')/name
        if download and not path.exists():
            with urlopen(BASE+name,timeout=60) as response:
                data=response.read(16*1024*1024)
            if hashlib.sha256(data).hexdigest()!=digest:
                raise ValueError('Unexpected font bytes for '+family)
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(data)
        if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
            raise ValueError('Missing or modified '+family+'. Run python tools/open_fonts.py')
        fonts[family]=path
    return fonts

if __name__=='__main__':
    for name,path in open_fonts(download=True).items():
        print(name,path)
