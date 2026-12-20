// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {compileContext} from '../src/context.mjs';
import {context} from '../src/context-weights.mjs';
import {compileLineModel} from '../src/line-network.mjs';
import * as weights from '../src/optical-weights.mjs';
const predict=compileLineModel(weights);
const sequence=compileContext(context,weights.alphabet);
const rows=JSON.parse(await readFile('scratch/deep/optical-check.json','utf8'));
let cnn=0,crnn=0;
for(const [data,truth,a,b] of rows){
  const x=Float32Array.from(Buffer.from(data,'base64'),v=>v/255);
  const {text,features}=predict(x,true);
  const word=sequence(features);
  assert.equal(text,a,'Optical CNN export mismatch');
  assert.equal(word.text,b,'Optical BiLSTM export mismatch');
  cnn+=Number(text===truth);
  crnn+=Number(word.text===truth);
}
console.log({samples:rows.length,cnn,crnn});
assert.equal(rows.length,512);
assert.ok(cnn>=455&&crnn>=455);
