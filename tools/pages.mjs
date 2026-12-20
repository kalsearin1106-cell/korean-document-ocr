// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// Generate a static, same-origin demo from the local server's allowlist.
import {routes} from '../server.mjs';
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {dirname} from 'node:path';
const out='scratch/site/';
for (const [url,file] of routes) {
  const path=out+(url==='/'?'index.html':url.slice(1));
  await mkdir(dirname(path),{recursive:true});
  if(file.endsWith('.png')||(!file.startsWith('demo/')&&!file.startsWith('src/'))){
    await copyFile(file,path);
    continue;
  }
  let text=await readFile(file,'utf8');
  if(file==='demo/index.html'){
    text=text.replace('href="/style.css"','href="./style.css?v=progress1"').replace('src="/demo.mjs"','src="./demo.mjs?v=progress1"')
      .replace('<title>',`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; connect-src 'self'; form-action 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'">
  <title>`).replace('</main>','<p class="note">GitHub Pages가 사이트와 모델을 제공합니다. 방문 시 보안 목적으로 IP 주소가 기록됩니다. <a href="./licenses.html">라이선스</a></p></main>');
  }
  if(file==='demo/demo.mjs')text=text.replaceAll("from '/src/","from './src/");
  if(file==='src/index.mjs')text=text.replace("base='/assets/'","base='./assets/'");
  if(file==='src/pdf.mjs')text=text.replace("import('/assets/","import('../assets/").replace("workerSrc='/assets/pdf.worker.min.mjs'","workerSrc=new URL('../assets/pdf.worker.min.mjs',import.meta.url).href");
  await writeFile(path,text);
}
const licenses={
 'LICENSE':'LICENSE','NOTICE':'NOTICE','Third-party.txt':'THIRD_PARTY_NOTICES.md',
 'PDF.js.txt':'node_modules/pdfjs-dist/LICENSE',
 'Tesseract.txt':'node_modules/tesseract.js/LICENSE.md',
 'Core.txt':'node_modules/tesseract.js-core/LICENSE',
 'worker.min.js.LICENSE.txt':'node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt',
 'tesseract.min.js.LICENSE.txt':'node_modules/tesseract.js/dist/tesseract.min.js.LICENSE.txt',
 'zlibjs.txt':'node_modules/zlibjs/LICENSE','regenerator.txt':'node_modules/regenerator-runtime/LICENSE'
};
for(const family of ['Pretendard','nanumgothic','nanummyeongjo','lato','carlito','caladea'])
  licenses[family+'-OFL.txt']='notices/'+family+'-OFL.txt';
let html='<!doctype html><meta charset="utf-8"><title>Licenses</title><h1>Licenses</h1><p>Static demo. Module paths adapted for GitHub Pages. See the <a href="https://github.com/kalsearin1106-cell/korean-document-ocr/blob/main/THIRD_PARTY_NOTICES.md">source inventory</a> for model provenance and component terms.</p>';
for(const [name,path] of Object.entries(licenses)){
  await copyFile(path,out+'assets/'+name);
  html+='<p><a href="./assets/'+name+'">'+name+'</a></p>';
}
await writeFile(out+'licenses.html',html);
await writeFile(out+'.nojekyll','');
await copyFile(out+'index.html',out+'insurance.html');
