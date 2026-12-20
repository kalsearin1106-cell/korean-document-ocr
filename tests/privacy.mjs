// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// Observe only the test browser's application traffic during synthetic reads.
// No request payloads, document names or recognized text go into the report.
import {chromium} from 'playwright-core';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {serve} from '../server.mjs';

const full=process.argv.includes('--full');
const allowed=new Set(['/assets/insurance.png','/', '/demo.mjs', '/style.css',
  ...['medium.woff2','bold.woff2','tesseract-core-lstm.wasm.js','pdf.min.mjs',
      'pdf.worker.min.mjs','eng.traineddata.gz','kor.traineddata.gz',
      'worker.min.js','tesseract.esm.min.js'].map(f=>'/assets/'+f),
  ...['index','layouts','structure','rules','inspect','capture','recovery',
      'recovery-weights','print-read','print-bank','text-region','region-reader',
      'context','context-weights','optical-weights','line-input','line-network',
      'line-reader','line-weights','digit-weights','statement','pdf','annual',
      'annual-anchors','form-photo','form-text','photo-crease','photo-digits',
      'photo-registration','photo-signatures'].map(f=>'/src/'+f+'.mjs')
]);

async function inputs(){
  const items=[{kind:'sample',expected:[123456]}];
  if(!full)return items;
  const dir='scratch/camera-check/';
  const load=async f=>JSON.parse(await readFile(dir+f+'.json','utf8'));
  const outcomes=await load('outcomes'), cases=await load('cases');
  const correct=outcomes.filter(o=>o.neural&&o.fields[0]==='exact');
  const row=correct.find(o=>o.context)??correct[0];
  assert.ok(row,'Run the synthetic camera-check evaluation with neural recovery first');
  const jpg=cases.find(c=>c.file===row.file);
  assert.ok(jpg&&/^case-\d+\.jpg$/.test(jpg.file)&&Number.isSafeInteger(jpg.amount));
  items.push({kind:'jpeg',path:dir+jpg.file,expected:[jpg.amount],
    model:row.context?'crnn-ctc':'cnn-ctc'});
  if(existsSync('scratch/scans.pdf')){
    items.push({kind:'scan-pdf',path:'scratch/scans.pdf',expected:[8875700,8875700,8875700,612300]});
  }else{
    assert.ok(existsSync('scratch/attachments.pdf'),'Generate synthetic attachments first');
    items.push({kind:'attachment-pdf',path:'scratch/attachments.pdf',
      expected:Array.from({length:6},()=>[47800,195300,null]).flat()});
  }
  return items;
}

const modelFiles=['digit','recovery','line','optical','context'].map(name=>'src/'+name+'-weights.mjs');
async function modelDigests(){
  return Promise.all(modelFiles.map(async f=>createHash('sha256').update(await readFile(f)).digest('hex')));
}

async function check(browser,origin,{kind,path,expected,model}){
  const context=await browser.newContext({serviceWorkers:'block'});
  const requests=new Set();
  const counts={localStaticGets:0,externalHttp:0,uploadOrNonGet:0,
    unexpectedLocal:0,webSockets:0,cspViolations:0};
  try{
    // Use a separate context per file. Routing disables the browser HTTP cache.
    await context.route('**/*',async route=>{
      const req=route.request(), url=new URL(req.url());
      if(['data:','blob:','about:'].includes(url.protocol))return route.continue();
      const external=url.origin!==origin;
      const upload=req.method()!=='GET'||req.postDataBuffer()!==null;
      const unexpected=!external&&(!allowed.has(url.pathname)||url.href!==origin+url.pathname);
      if(external)counts.externalHttp++;
      if(upload)counts.uploadOrNonGet++;
      if(unexpected)counts.unexpectedLocal++;
      if(external||upload||unexpected)return route.abort('blockedbyclient');
      counts.localStaticGets++;
      requests.add(url.pathname);
      return route.continue();
    });
    await context.routeWebSocket('**/*',socket=>{
      counts.webSockets++;
      return socket.close({code:1008});
    });
    // CSP may block a request before it reaches Playwright routing.
    await context.exposeBinding('recordPolicyViolation',()=>{counts.cspViolations++});
    await context.addInitScript(()=>{
      addEventListener('securitypolicyviolation',()=>window.recordPolicyViolation());
    });
    const page=await context.newPage();
    await page.goto(origin);
    await page.waitForFunction(()=>typeof document.querySelector('#file').onchange==='function');
    if(path)await page.setInputFiles('#file',path);
    else await page.click('#sample');
    await page.waitForFunction(()=>!document.querySelector('#file').disabled&&
      !document.querySelector('#sample').disabled,null,{timeout:180000});
    const lines=(await page.textContent('output')).trim().split('\n');
    assert.equal(lines.length,expected.length,'Unexpected result count');
    for(const [i,line] of lines.entries()){
      const matches=Array.from(line.matchAll(/([\d,]+)원/g),m=>Number(m[1].replaceAll(',','')));
      assert.ok(!line.includes('판독 실패')&&
        (expected[i]===null?matches.length===0:matches.length===1&&matches[0]===expected[i]),
        'Unexpected result on synthetic '+kind+' page '+(i+1));
    }
    assert.ok(requests.has('/')&&requests.has('/demo.mjs'),'Application requests missing');
    if(model)assert.ok(requests.has('/src/line-weights.mjs'));
    if(model==='crnn-ctc')assert.ok(requests.has('/src/context-weights.mjs')&&
      requests.has('/src/optical-weights.mjs'));
    if(kind.endsWith('-pdf'))assert.ok(requests.has('/assets/pdf.min.mjs'));
    await page.click('#clear');
    assert.ok(await page.locator('.paper canvas').isHidden());
    assert.equal(await page.locator('#details').textContent(),'');
    assert.equal(await page.locator('#audit').textContent(),'');
    assert.ok(!(await page.locator('output').textContent()).includes('원'));
    await page.close();
  }finally{
    await context.close();
  }
  for(const [key,count] of Object.entries(counts)){
    if(key!=='localStaticGets')assert.equal(count,0,kind+' '+key);
  }
  return {kind,pages:expected.length,amountsChecked:expected.filter(n=>n!==null).length,
    blanksChecked:expected.filter(n=>n===null).length,model,...counts};
}

const items=await inputs();
const server=serve(0);
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
  const executable=process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'};
  browser=await chromium.launch({...executable,args:['--disable-background-networking']});
  const before=await modelDigests();
  const checks=[];
  for(const item of items)checks.push(await check(browser,origin,item));
  const after=await modelDigests();
  assert.deepEqual(after,before,'Local model changed during synthetic reads');
  const report={modelFilesChecked:modelFiles,modelBytesUnchanged:true,previewCleared:true,scope:'Synthetic reads in isolated browser contexts, application requests only',
    browser:browser.version(),serviceWorkers:'blocked',checks};
  const json=JSON.stringify(report,null,2)+'\n';
  if(full)await writeFile('scratch/privacy.json',json,'utf8');
  console.log(json);
}finally{
  await browser?.close();
  server.close();
}
