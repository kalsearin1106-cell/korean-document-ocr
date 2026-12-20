// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {compileContext} from '../src/context.mjs';
import {context} from '../scratch/deep/context-weights.mjs';
import {compileLineModel} from '../src/line-network.mjs';
import * as weights from '../src/line-weights.mjs';
const predict=compileLineModel(weights);
const sequence=compileContext(context,weights.alphabet);
const rows=JSON.parse(await readFile('scratch/deep/context-check.json','utf8'));
let exact=0;
for(const [data,truth,reference] of rows){
  const x=Float32Array.from(Buffer.from(data,'base64'),v=>v/255);
  const {features}=predict(x,true);
  const {text}=sequence(features);
  assert.equal(text,reference,'BiLSTM export mismatch');
  if(text===truth)exact++;
}
console.log({samples:rows.length,exact});
assert.equal(rows.length,512);
assert.ok(exact>=480);
