// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classify,summarize} from './outcomes.mjs';
import {completeScan, readFormCells, appendFormCells} from '../src/index.mjs';
import {checkCrease} from '../src/photo-crease.mjs';

test('weak alignment does not start OCR',async()=>{
  assert.equal(await readFormCells(null,null,null,{hits:7}),null);
});
test('missing pixels do not create an amount',async()=>{
  assert.equal(await checkCrease({},null,assert.fail),null);
});
const scan=n=>({kind:'medical',values:[n],reads:[n===null?null:{first:n,second:n,box:[1,2,3,4]}]});
test('two agreeing passes recover a missing field',async()=>{
  const result=await completeScan(scan(null),{heading:true},async()=>scan(58000));
  assert.deepEqual(result.values,[58000]);
});
test('conflicting passes leave the field unresolved',async()=>{
  const result=await completeScan(scan(null),{heading:true},async size=>scan(size));
  assert.deepEqual(result.values,[null]);
});
test('unrelated heading blocks text enrichment',()=>{
  assert.equal(appendFormCells('급여대장',[],scan(45000)),'급여대장');
});
test('single print match cannot be appended as independent verification',()=>{
  const item=scan(12345);
  item.reads[0].second=null;
  const detail=[];
  assert.equal(appendFormCells('진료비계산서',detail,item),'진료비계산서');
  assert.deepEqual(detail,[]);
});
test('include abstentions, empty controls and mismatched forms in evaluation',()=>{
  const rows=[
    {found:true,fields:classify([7800,1234,null],true,[7800,null,null])},
    {found:true,fields:classify([7500,null],true,[7600,1234])},
    {found:false,fields:classify(789,false,[789])}
  ];
  assert.deepEqual(summarize(rows),{pages:3,identified:2,exact:1,miss:1,wrong:2,held:1,falseAmount:1});
  assert.deepEqual(classify(1234,false,undefined),['miss']);
});

test('additional layouts label only the designated field',async()=>{
  const {annualForms}=await import('../src/annual.mjs');
  assert.equal(Object.keys(annualForms).length,8);
  for(const [kind,form] of Object.entries(annualForms)){
    assert.ok(form.anchors.length>=15);
    assert.ok(form.heading.length>=7);
    const fields={...scan(58000),kind};
    const detail=[];
    const text=appendFormCells(form.title,detail,fields,{kind,heading:true});
    assert.equal(detail.length,1);
    assert.equal(detail[0].photo_field,form.label);
    assert.ok(text.endsWith(form.label+': 58000'));
    assert.equal(appendFormCells('급여대장',[],fields,{kind,heading:true}),'급여대장');
  }
});
test('crossing ink triggers review, a printed divider alone does not',async()=>{
  const {crossesDivider}=await import('../src/form-photo.mjs');
  const w=150,h=100,pad=21,edge=w-pad;
  const pixels=new Uint8Array(w*h).fill(255);
  const region={w,h,pad,pixels};
  for(let y=0;y<h;y++)pixels[y*w+edge]=0;
  assert.equal(crossesDivider(region),false);
  for(let y=40;y<60;y++)pixels.fill(0,y*w+edge-12,y*w+edge-6);
  assert.equal(crossesDivider(region),false);
  for(let y=40;y<60;y++)pixels.fill(0,y*w+edge+6,y*w+edge+12);
  assert.equal(crossesDivider(region),true);
});
