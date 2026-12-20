// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {chromium} from 'playwright-core';
import {serve} from '../server.mjs';
import assert from 'node:assert/strict';
import {once} from 'node:events';
const server=serve(0);
await once(server,'listening');
const b=await chromium.launch({channel:'chrome'});
try{
  const p=await b.newPage();
  const external=[];
  p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:'))external.push(r.url())});
  await p.goto('http://127.0.0.1:'+server.address().port);
  await p.setInputFiles('#file',process.argv[2]);
  await p.waitForFunction(()=>!document.querySelector('#file').disabled,null,{timeout:120000});
  const summary=await p.textContent('output');
  assert.deepEqual(external,[]);
  console.log(summary);
  if(!process.argv[3]){
    const totals=[2400000,800000,1480000,200000,1440000,1360000,324000,9700000,600000,400000,100000,240000,120000,360000];
    summary.split('\n').forEach((line,i)=>assert.ok(line.endsWith(' · '+totals[i].toLocaleString('ko-KR')+'원')));
  }
  if(process.argv[3]==='4'){
    const amounts=[8875700,8875700,8875700,612300];
    summary.split('\n').forEach((line,i)=>assert.ok(line.endsWith(' · '+amounts[i].toLocaleString('ko-KR')+'원')));
  }
  assert.equal(summary.split('\n').length,Number(process.argv[3]||14));
  assert.doesNotMatch(summary,/미확인|판독 실패|누락|불일치/);
}finally{await b.close();server.close()}
