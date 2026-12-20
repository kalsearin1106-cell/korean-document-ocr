// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {once} from 'node:events';
import {chromium} from 'playwright-core';
import {serve} from '../server.mjs';
const folder=process.argv[2]||'scratch/dev';
const cases=JSON.parse(await readFile(join(folder,'cases.json'),'utf8'));
const server=serve(0);
await once(server,'listening');
let browser;
try {
  browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.evaluate(async()=>{
    const {createReader}=await import('/src/index.mjs');
    window.reader=await createReader();
  });
  const stats={};
  for(const {file,amount,kind,variant} of cases){
    const data=(await readFile(join(folder,file))).toString('base64');
    const result=await page.evaluate(async data=>{
      const img=new Image();
      img.src='data:image/jpeg;base64,'+data;
      await img.decode();
      const canvas=document.createElement('canvas');
      canvas.width=img.width;canvas.height=img.height;
      canvas.getContext('2d').drawImage(img,0,0);
      return window.reader.read(canvas);
    },data);
    const stat=stats[kind]??={pages:0,identified:0,exact:0,wrong:0,miss:0,controls:0,falseAmount:0};
    stat.pages++;
    if(result?.kind===kind)stat.identified++;
    const values=result?.values??[];
    const observed=values[0]??null;
    if(amount===null){
      stat.controls++;
      if(values.some(v=>v!==null))stat.falseAmount++;
    }else if(observed===null)stat.miss++;
    else if(result.kind===kind && observed===amount)stat.exact++;
    else stat.wrong++;
    if(observed!==amount||result?.kind!==kind)console.log(file,variant,result?.kind,observed,amount);
  }
  console.table(stats);
  if(!cases.length || Object.values(stats).some(s=>s.wrong||s.falseAmount||s.identified<s.pages||s.miss))process.exitCode=1;
}finally{await browser?.close();server.close()}
