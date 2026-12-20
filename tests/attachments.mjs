// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {once} from 'node:events';
import {serve} from '../server.mjs';
import assert from 'node:assert/strict';
const server=serve(0);await once(server,'listening');
const b=await chromium.launch({channel:'chrome'});
try{
 const p=await b.newPage();
 await p.goto('http://127.0.0.1:'+server.address().port);
 const cases=JSON.parse(await readFile('scratch/attachments.json'));
 const actual=await p.evaluate(async data=>{
   const {readPdf}=await import('/src/index.mjs');
   const rows=await readPdf(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
   return rows.map(r=>[r.kind,...(r.values?.length?r.values:[null])]);
 },(await readFile('scratch/attachments.pdf')).toString('base64'));
 assert.equal(cases.length,18);
 assert.deepEqual(actual,cases);
 for(const [i,expected] of cases.entries()){
   const data=(await readFile('scratch/attachment-'+i+'.jpg')).toString('base64');
   const scan=await p.evaluate(async data=>{
     const {inspectDocument,createReader}=await import('/src/index.mjs');
     const img=new Image();img.src='data:image/jpeg;base64,'+data;await img.decode();
     const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
     canvas.getContext('2d').drawImage(img,0,0);
     const r=await inspectDocument(canvas,{getReader:async()=>window.reader??=await createReader()});
     return [r?.kind,...(r?.values?.length?r.values:[null])];
   },data);
   assert.deepEqual(scan,expected);
 }
 await p.evaluate(()=>window.reader.close());
 console.log('PDF and raster each passed 12 amount fields and 6 empty pages');
}finally{await b.close();server.close()}
