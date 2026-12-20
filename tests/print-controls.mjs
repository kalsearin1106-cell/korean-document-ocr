// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {verifyPrint,verifyFold}=await import('../src/print-read.mjs');
const rows=JSON.parse(await readFile('scratch/print-controls.json'));
let held=0,exact=0,foldHeld=0,foldExact=0;
for(const {text,sample,expected,fold} of rows){
  const value=(fold?verifyFold(sample):verifyPrint(sample))?.value??null;
  if(expected===null){
    assert.equal(value,null,'unexpected amount for '+text);
    if(fold)foldHeld++;else held++;
  }else if(value!==null){
    assert.equal(value,expected);
    if(fold)foldExact++;else exact++;
  }
}
console.log({held,exact,foldHeld,foldExact});
assert.equal(foldHeld,21);
assert.ok(foldExact>0);
assert.equal(held,63);
assert.ok(exact>=20);
