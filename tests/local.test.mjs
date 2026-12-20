// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {serve} from '../server.mjs';

test('local application offers only explicit GET resources and has no upload route',async t=>{
  const server=serve(0);
  await once(server,'listening');
  t.after(()=>server.close());
  assert.equal(server.address().address,'127.0.0.1');
  const url='http://127.0.0.1:'+server.address().port;
  const response=await fetch(url);
  assert.equal(response.status,200);
  const policy=response.headers.get('content-security-policy');
  assert.ok(policy.includes("form-action 'none'")&&policy.includes("connect-src 'self'"));
  await response.text();
  for(const endpoint of ['/upload','/train','/scratch/test.json','/tools/train_line.py','/demo.mjs?query=1']){
    assert.equal((await fetch(url+endpoint)).status,404);
  }
  for(const method of ['POST','PUT','PATCH']){
    assert.equal((await fetch(url+'/demo.mjs',{method,body:'synthetic'})).status,404);
  }
});
