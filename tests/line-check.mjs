// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {compileLineModel} from '../src/line-network.mjs';
import * as weights from '../src/line-weights.mjs';
const data=JSON.parse(await readFile('scratch/deep/line-check.json','utf8'));
const predict=compileLineModel(weights);
let exact=0;
for(const [encoded,expected,reference] of data){
  const input=Float32Array.from(Buffer.from(encoded,'base64'),v=>v/255);
  const result=predict(input);
  assert.equal(result.text,reference,'PyTorch and JavaScript output mismatch');
  if(result.text===expected)exact++;
}
console.log({samples:data.length,exact});
assert.equal(data.length,512);
assert.ok(exact>=480);
