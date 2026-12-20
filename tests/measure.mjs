// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve,basename} from 'node:path';
import {once} from 'node:events';
import {chromium} from 'playwright-core';
import {classify,summarize} from './outcomes.mjs';
import {serve} from '../server.mjs';
const folder=process.argv[2]||'scratch/pilot';
const repair=!process.argv.includes('--raw');
const deep=!process.argv.includes("--no-deep");
const context=!process.argv.includes('--no-context');
const cases=JSON.parse(await readFile(join(folder,'cases.json'),'utf8'));
if(!cases.length)throw Error('Empty evaluation set');
const server=serve(0);
await once(server,'listening');
let browser;
try{
  browser=await chromium.launch({channel:'chrome'});
  const results=[];
  let next=0;
  await Promise.all(Array.from({length:Number(process.env.OCR_JOBS)||4},async()=>{
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port);
    await page.evaluate(async()=>{window.reader=await (await import('/src/index.mjs')).createReader()});
    while(next<cases.length){
      const {file,amount,kind,variant,font}=cases[next++];
      const data=(await readFile(resolve(folder,file))).toString('base64');
      const result=await page.evaluate(async({data,repair,deep,context})=>{
        const img=new Image();
        img.src='data:image/jpeg;base64,'+data;
        await img.decode();
        const c=document.createElement('canvas');
        c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);
        const prediction=await window.reader.read(c,{repair,deep,context});
        if(c.width<550&&prediction?.reads.some(r=>['cnn-ctc','crnn-ctc'].includes(r?.method)))
          throw new Error('Uncorroborated line on a very small page');
        return prediction;
      },{data,repair,deep,context});
      const found=result?.kind===kind;
      const fields=classify(amount,found,result?.values);
      if(fields.includes('wrong')||fields.includes('falseAmount'))console.warn('Review',basename(file),kind,variant);
      results.push({file:basename(file),kind,variant,font,found,fields,repaired:!!result?.repaired,
        context:result?.reads.some(r=>r?.method==='crnn-ctc')??false,
        neural:result?.reads.some(r=>['cnn-ctc','crnn-ctc'].includes(r?.method))??false,
        fold:result?.reads.some(r=>r?.method==="fold")??false,print:result?.reads.some(r=>r?.method==="print")??false,recovered:result?.reads.map(r=>!!r?.recovered)??[]});
      if(results.length%64===0)console.log(results.length,'/',cases.length);
    }
    await page.close();
  }));
  const group=key=>Object.fromEntries([...new Set(cases.map(r=>r[key]))].map(k=>[k,summarize(results.filter(r=>r[key]===k))]));
  results.sort((a,b)=>a.file.localeCompare(b.file));
  const metrics={total:summarize(results),byCondition:group('variant'),byForm:group('kind')};
  if(cases[0].font){
    metrics.byFont=group('font');
    metrics.matrix=Object.fromEntries(Object.keys(metrics.byFont).map(f=>[f,Object.fromEntries(
      Object.keys(metrics.byCondition).map(v=>[v,summarize(results.filter(r=>r.font===f&&r.variant===v))]))]));
  }
  metrics.neural=summarize(results.filter(r=>r.neural));
  metrics.context=summarize(results.filter(r=>r.context));
  console.table(metrics.byCondition);console.log(metrics.total);
  await writeFile(join(folder,repair?(deep?(context?'report.json':'control.json'):'baseline.json'):'raw.json'),JSON.stringify(metrics,null,2));
  await writeFile(join(folder,repair?(deep?(context?'outcomes.json':'control-outcomes.json'):'baseline-outcomes.json'):'original.json'),JSON.stringify(results));
  if(metrics.total.wrong||metrics.total.falseAmount)process.exitCode=1;
}finally{await browser?.close();server.close()}
