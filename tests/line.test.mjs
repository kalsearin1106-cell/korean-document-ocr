// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {agree,readLine} from '../src/line-reader.mjs';
import {bounds} from '../src/line-input.mjs';
import {compileLineModel,decode} from '../src/line-network.mjs';
import * as weights from '../src/line-weights.mjs';

test('CTC preserves repeated digits only across a blank',()=>{
  const scores=[1,1,0,1,2,0].flatMap(n=>[0,1,2].map(i=>i===n?9:0));
  assert.deepEqual(decode(scores,'_18'),{text:'118',margin:9});
});
test('check the packaged model on blank input',()=>{
  const predict=compileLineModel(weights);
  assert.equal(predict(new Float32Array(16*112)).text,'');
  assert.throws(()=>predict(new Float32Array(32)),/tensor/);
});
test('reject a blank, clipped text and an absent second view',async()=>{
  const w=120,h=40,ink=new Uint8Array(w*h);
  assert.equal(bounds({w,h,ink},.4),null);
  for(let y=10;y<30;y++)for(let x=0;x<85;x+=4)ink[y*w+x]=255;
  assert.equal(bounds({w,h,ink},.4),null);
  assert.equal(await readLine({w,h,ink},null),null);
});
test('corroboration requires two renderings and rejects punctuation or digit conflicts',()=>{
  const raw={text:'311,882',source:'raw',margin:4};
  const other={...raw,source:'corrected'};
  assert.equal(agree([raw,other,other]).value,311882);
  assert.equal(agree([raw,raw,raw]),null);
  assert.equal(agree([raw,other]),null);
  for(const text of ['31,882','?11,882','311882','311.882','-311,882','311,8820']){
    assert.equal(agree([raw,other,other,{...raw,text}]),null);
    assert.equal(agree([raw,other,other].map(x=>({...x,text:text+'원'}))),null);
  }
  assert.equal(agree([raw,other,other].map(x=>({...x,margin:.8}))),null);
});
