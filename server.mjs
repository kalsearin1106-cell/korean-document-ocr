// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

export const routes = new Map([
  ['/', 'demo/index.html'], ['/assets/insurance.png','demo/insurance.png'], ['/demo.mjs','demo/demo.mjs'], ['/style.css','demo/style.css'],
  ['/assets/medium.woff2','node_modules/pretendard/dist/web/static/woff2/Pretendard-Medium.woff2'],
  ['/assets/bold.woff2','node_modules/pretendard/dist/web/static/woff2/Pretendard-Bold.woff2'],
  ['/assets/tesseract-core-lstm.wasm.js','node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js']
]);
for (const file of ['pdf.min.mjs','pdf.worker.min.mjs'])
  routes.set('/assets/'+file,'node_modules/pdfjs-dist/build/'+file);
for (const lang of ['kor','eng']) routes.set('/assets/'+lang+'.traineddata.gz',
  'node_modules/@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz');
for (const file of ['worker.min.js','tesseract.esm.min.js'])
  routes.set('/assets/'+file,'node_modules/tesseract.js/dist/'+file);
for (const file of ['index','layouts','structure','rules','inspect','capture','recovery','recovery-weights','print-read','print-bank','text-region','region-reader','context','context-weights','optical-weights','line-input','line-network','line-reader','line-weights','digit-weights','statement','pdf','annual','annual-anchors','form-photo','form-text','photo-crease','photo-digits','photo-registration','photo-signatures'])
  routes.set('/src/'+file+'.mjs','src/'+file+'.mjs');
const mime = {png:'image/png',html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript',woff2:'font/woff2',gz:'application/gzip'};

export function serve(port=4173) {
  const server=createServer(async (req,res)=>{
    const file=routes.get(req.url);
    if (!file || req.method!=='GET') return res.writeHead(404).end();
    try {
      const data=await readFile(new URL(file,import.meta.url));
      res.writeHead(200,{
        'Content-Type':mime[file.split('.').pop()],
        'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; connect-src 'self'; form-action 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
        'Referrer-Policy':'no-referrer',
        'X-Content-Type-Options':'nosniff'
      }).end(data);
    } catch {res.writeHead(500).end('Run npm ci first.')}
  });
  return server.listen(port,'127.0.0.1');
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)
  serve().on('listening',()=>console.log('http://127.0.0.1:4173'));
