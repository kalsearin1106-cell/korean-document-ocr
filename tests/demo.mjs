import {serve} from '../server.mjs';
import {chromium} from 'playwright-core';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const server=serve(0);await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
const live=process.argv[2]?.startsWith('https://')?process.argv[2]:null;
const url=live||'http://127.0.0.1:'+server.address().port+'/';
try{
const page=await browser.newPage({viewport:{width:1190,height:950}});
page.on('pageerror',e=>console.log(e.message));page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
const bad=[];
page.on('request',r=>{if(r.url().startsWith('http')&&(!r.url().startsWith(new URL(".",url).href)||r.method()!=='GET'||r.postDataBuffer()))bad.push(r.method())});
page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
await page.goto(url,{timeout:60000});
const wait=()=>page.waitForSelector('#sample:enabled',{timeout:90000});
await wait();
assert.ok(await page.locator('.paper #official').isVisible());
assert.ok(await page.locator('#official').evaluate(img=>img.naturalWidth===1785));
if(process.argv.includes('--capture'))await page.screenshot({path:'scratch/official.png'});
await page.click('#zoom');
assert.equal(await page.locator('#full').evaluate(c=>c.width),1785);
await page.click('#close');
await page.click('#switch');
assert.ok(await page.locator('.paper canvas').isVisible());
await page.click('#switch');
assert.ok(await page.locator('.paper #official').isVisible());
const messages=await page.evaluate(()=>{
  document.querySelector('#sample').click();
  return ['#status','#match','#sample'].map(s=>document.querySelector(s).textContent)
    .concat(!document.querySelector('#progress').hidden);
});
assert.deepEqual(messages,['판독 중','판독 중','판독 중',true]);
await wait();
assert.ok(await page.locator('#progress').isHidden());
assert.equal(await page.textContent('#sample'),'예시 금액 읽기');
assert.equal(await page.textContent('output'),'123,456원');
for(let i=0;i<3;i++){
await page.click('[data-mode="'+i+'"]');
const snap=n=>!process.argv.includes('--capture')?null:page.screenshot({path:'scratch/frame'+(3*i+n)+'.png'});
await page.click('#zoom');
assert.ok(await page.locator('dialog').isVisible());
assert.ok(await page.locator('#full').evaluate(c=>c.height>c.width&&c.width>=960));
await page.click('#close');
await snap(0);await page.click('#sample');await snap(1);await wait();await snap(2);assert.equal(await page.textContent('#status'),'판독 완료');assert.equal(await page.textContent('#match'),'123,456원과 일치');
console.log(i,await page.textContent('output'));assert.match(await page.textContent('output'),/123,456원/);
}
for(const width of [320,390,768,960,1280]){
await page.setViewportSize({width,height:844});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
if(width===390&&process.argv.includes('--capture'))await page.screenshot({path:'scratch/mobile.png',fullPage:true});
}
assert.deepEqual(bad,[]);console.log('OK',url);
}finally{await browser.close();server.close()}
