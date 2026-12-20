// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {textRegion} from '../src/text-region.mjs';
import {confirmRegion} from '../src/region-reader.mjs';
import {compileContext} from '../src/context.mjs';
import {context} from '../src/context-weights.mjs';
import {alphabet} from '../src/line-weights.mjs';
function cell(){
  const w=168,h=66,ink=new Uint8Array(w*h);
  function rect(x,y,width,height,v=210){
    for(let j=y;j<y+height;j++)ink.fill(v,w*j+x,w*j+x+width);
  }
  return {w,h,ink,rect};
}
function line(a){
  for(let i=0;i<6;i++)a.rect(34+i*16,22,10,22);
  return a;
}
test('link neighboring marks and preserve the location inside the amount cell',()=>{
  const r=textRegion(line(cell()));
  assert.equal(r.parts,6);
  assert.deepEqual(r.box,{l:34,t:22,width:90,height:22,peak:255});
});
test('reject blank, extremely faint, signed, clipped and multiple-line candidates',()=>{
  assert.equal(textRegion(cell()),null);
  const faint=line(cell());
  faint.ink=faint.ink.map(p=>p/5);
  assert.equal(textRegion(faint),null);
  for(const box of [[18,32,12,3],[17,32,9,1],[16,30,8,2],[129,33,8,1],[2,22,28,22],[48,3,12,14],[135,30,20,4],[145,24,10,22]]){
    const c=line(cell());c.rect(...box);
    assert.equal(textRegion(c),null);
  }
});
const vote=(source='raw',text='111,222',margin=4)=>({source,line:{text,margin},word:{text,margin},
  box:{l:4,t:8,width:84,height:26},parts:7});
test('multiple scales on both inputs are needed for review-only recovery',()=>{
  const votes=[vote(),vote(),vote('corrected')];
  const value=confirmRegion(votes);
  assert.equal(value.value,111222);
  assert.equal(value.method,'crnn-ctc');
  assert.deepEqual(value.evidence.cellPixels,[4,8,84,26]);
  assert.equal(confirmRegion(votes.slice(1)),null);
  assert.equal(confirmRegion([vote(),vote(),vote()]),null);
  assert.equal(confirmRegion(votes.map(p=>vote(p.source,'111,222',1.2))),null);
});
test('veto disagreements across models, signs and malformed amount strings',()=>{
  const votes=[vote(),vote(),vote('corrected')];
  for(const text of ['-111,222','111.222','111,223','?111,222','11,222','0,111,222','11,12,22','111,,222',',111,222']){
    assert.equal(confirmRegion(votes,[{text,margin:3}]),null);
    assert.equal(confirmRegion([...votes,{...vote(),word:{text,margin:3}}]),null);
  }
  for(const text of ['111222','111,22','0','111,222,000,000','-111,222']){
    assert.equal(confirmRegion(votes.map(p=>vote(p.source,text))),null);
  }
});
test('one weak prior alternative requires strong evidence and repeated prior support',()=>{
  const strong=[vote(),vote(),vote('corrected'),vote('corrected')];
  const wrong={text:'111,223',margin:1.1};
  const right={text:'111,222',margin:2};
  assert.equal(confirmRegion(strong,[right,wrong]),null);
  assert.equal(confirmRegion(strong,[right,right,wrong,wrong]),null);
  assert.equal(confirmRegion(strong,[right,right,{...wrong,margin:2}]),null);
  assert.equal(confirmRegion(strong,[right,right,wrong]).value,111222);
  assert.equal(confirmRegion(strong,[right,right,{text:'11,12,22',margin:.7}]),null);
});
test('malformed recurrent weights and features are rejected',()=>{
  assert.throws(()=>compileContext({...context,hidden:24},alphabet),/network/);
  assert.throws(()=>compileContext(context,alphabet)(new Float32Array(100)),/feature/);
});
