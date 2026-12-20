// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {serve} from '../server.mjs';
const groups=['camera-check','camera-blind','phone-fonts'];
const samples=[];
for(const folder of groups.map(name=>'scratch/'+name+'/')){
  const cases=JSON.parse(await readFile(folder+'cases.json','utf8'));
  const outcomes=JSON.parse(await readFile(folder+'outcomes.json','utf8'));
  for(const candidate of outcomes){
    if(!candidate.neural||candidate.fields[0]!=='exact')continue;
    const method=candidate.context?'crnn-ctc':'cnn-ctc';
    if(!candidate.context&&samples.some(s=>s.method===method))continue;
    const sample=cases.find(c=>c.file===candidate.file);
    assert.ok(sample);
    samples.push({sample,method,folder});
  }
}
assert.equal(new Set(samples.map(x=>x.method)).size,2,'Expected correct examples from both readers');
const server=serve(0);
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome'});
async function check({sample,method,folder}){
  const data=(await readFile(folder+sample.file)).toString('base64');
  const p=await browser.newPage();
  const requests=[];
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  await p.goto(origin);
  const pair=await p.evaluate(async({data,method})=>{
    const {createReader,inspectDocument}=await import('/src/index.mjs');
    const img=new Image();img.src='data:image/jpeg;base64,'+data;await img.decode();
    // Recreate the image surface for each pass, just like tests/measure.mjs.
    // Browsers may switch backing stores after repeated pixel reads.
    function freshPage(){
      const c=document.createElement('canvas');
      c.width=img.width;c.height=img.height;
      c.getContext('2d').drawImage(img,0,0);
      return c;
    }
    const reader=await createReader();
    try{
      const baseline=await reader.read(freshPage(),method==='crnn-ctc'?{context:false}:{deep:false});
      const pre=performance.getEntriesByType('resource').map(r=>r.name);
      const full=await reader.read(freshPage());
      const enhanced=await inspectDocument(freshPage(),{reader});
      return [baseline,enhanced,full,pre];
    }finally{await reader.close()}
  },{data,method});
  assert.equal(pair[0]?.values?.[0]??null,null);
  assert.equal(pair[1].kind,sample.kind);
  assert.equal(pair[1].status,'review');
  assert.equal(pair[1].entries.find(e=>e.source===method)?.value,sample.amount);
  assert.ok(requests.every(url=>url.startsWith(origin+'/')));
  assert.equal(requests.filter(url=>url.endsWith('/line-weights.mjs')).length,1);
  assert.equal(pair[2].values[0],sample.amount);
  assert.equal(pair[2].reads[0].method,method);
  assert.equal(pair[2].review,true);
  assert.equal(pair[2].reads[0].recovered,true);
  if(method==='crnn-ctc')assert.ok(pair[2].reads[0].evidence.strong>=2);
  for(const asset of ['optical-weights.mjs','context-weights.mjs']){
    assert.ok(!pair[3].some(url=>url.endsWith('/'+asset)));
    assert.equal(requests.filter(url=>url.endsWith('/'+asset)).length,Number(method==='crnn-ctc'));
  }
  console.log('Checked',folder,sample.file,method);
  await p.close();
}
try{
  for(const sample of samples)await check(sample);
  console.log('Review-only line recovery and same-origin asset loading passed');
}finally{await browser.close();server.close()}
