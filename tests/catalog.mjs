// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {once} from 'node:events';
import {serve} from '../server.mjs';
const folder=process.argv[2]||'scratch/development';
const rows=JSON.parse(await readFile(folder+'/cases.json','utf8'));
const server=serve(0);await once(server,'listening');
const b=await chromium.launch({channel:'chrome'});
try{
 const p=await b.newPage();
 await p.goto('http://127.0.0.1:'+server.address().port);
 const stats={pages:0,matched:0,wrong:0,unknown:0,controls:0,falseMatch:0};
 const byForm={};
 if(folder.endsWith('independent')){
   const {catalog}=await import('../src/structure.mjs');
   if(Object.keys(catalog).length!==34||Object.keys(catalog).some(k=>rows.filter(r=>r.kind===k).length!==6)
      ||new Set(rows.map(r=>r.file)).size!==216||rows.length!==216)throw Error('Incomplete independent set');
 }
 for(const {file,kind} of rows){
   const data=(await readFile(folder+'/'+file)).toString('base64');
   const found=await p.evaluate(async data=>{
     const {identify}=await import('/src/structure.mjs');
     const img=new Image();img.src='data:image/jpeg;base64,'+data;await img.decode();
     return identify(img)?.kind??null;
   },data);
   if(kind===null){stats.controls++;if(found)stats.falseMatch++;continue}
   stats.pages++;
   byForm[kind]??=0;
   if(!found)stats.unknown++;
   else if(found===kind){stats.matched++;byForm[kind]++}
   else stats.wrong++;
   if(found!==kind)console.log(file,kind,found);
 }
 console.log(stats);
 await writeFile(folder+'/results.json',JSON.stringify({stats,byForm},null,2));
 if(stats.wrong||stats.falseMatch||Object.values(byForm).some(n=>!n)||stats.matched<.95*stats.pages)process.exitCode=1;
}finally{await b.close();server.close()}
