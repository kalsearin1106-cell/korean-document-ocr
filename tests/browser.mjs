// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {serve} from '../server.mjs';
const server=serve(0);
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try {
  browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const external=[];
  page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url())});
  page.on('pageerror',console.error);
  page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text())});
  await page.goto(origin);
  await page.click('#sample');
  await page.waitForFunction(()=>!document.querySelector('#sample').disabled);
  const result=await page.textContent('output');
  console.log(result);
  assert.match(result,/123,456원/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const recovery=await page.evaluate(async()=>{
    const {rescue}=await import('/src/photo-crease.mjs');
    const w=240,h=62,c=document.createElement('canvas');
    c.width=w;c.height=h;
    const ctx=c.getContext('2d');
    ctx.font='500 34px Pretendard';
    function render(text){
      ctx.clearRect(0,0,w,h);
      ctx.fillText(text,22,41);
      const p=ctx.getImageData(0,0,w,h).data;
      const ink=Uint8Array.from({length:w*h},(_,i)=>p[4*i+3]);
      return {w,h,ink};
    }
    const sample=render('123,456');
    const run=(flat,items)=>rescue(flat,async()=>items.shift()??null);
    return [
      await run(sample,[123456,123456]),
      await run(sample,[123456,123458,123456]),
      await run(sample,[null,null,123456]),
      await run(render('-123,456'),[123456,123456]),
      await run(render('12,3456'),[123456,123456]),
      await run(render('123456'),[123456,123456]),
      await run(render(''),[123456,123456])
    ];
  });
  assert.deepEqual(recovery,[123456,null,null,null,null,null,null]);
  const blank=await page.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=833;c.height=1177;
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,833,1177);
    return c.toDataURL().split(',')[1];
  });
  await page.setInputFiles('#file',{name:'blank.png',mimeType:'image/png',buffer:Buffer.from(blank,'base64')});
  await page.waitForFunction(()=>!document.querySelector('#file').disabled);
  assert.match(await page.textContent('output'),/지원 서식을 확인할 수 없습니다/);
  const copy=name=>({name,mimeType:'image/png',buffer:Buffer.from(blank,'base64')});
  await page.setInputFiles('#file',[copy('a.png'),copy('b.png')]);
  await page.waitForFunction(()=>!document.querySelector('#file').disabled);
  assert.match(await page.textContent('#audit'),/동일 파일/);
  assert.deepEqual(external,[]);
  console.log('Blank rejected, no external HTTP requests.');
}finally{await browser?.close();server.close()}
