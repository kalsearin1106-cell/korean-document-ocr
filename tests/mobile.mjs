import {serve} from '../server.mjs';
import {once} from 'node:events';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const server=serve(0);
await once(server,'listening');
const browser=await chromium.launch({channel:'chrome'});
try{
  const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/';
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await page.goto(url);
  await page.waitForSelector('#sample:enabled');
  for(const [width,height] of [[390,844],[320,568],[360,740],[430,932],[768,1024],[812,375]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.scrollTo(0,0));
    const check=await page.evaluate(()=>[document.documentElement.scrollWidth<=innerWidth,
      [...document.querySelectorAll('button,nav a,.picker')].filter(x=>x.offsetWidth).every(x=>x.offsetHeight>=44&&x.offsetWidth>=44)]);
    assert.deepEqual(check,[true,true],String(width));
    await page.tap('#zoom');
    assert.ok(await page.locator('#viewer').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.tap('#scale');
    assert.ok(await page.locator('#viewer').evaluate(el=>el.scrollWidth>el.clientWidth));
    await page.tap('#close');
    await page.tap('#sample');
    const seen=await page.evaluate(()=>['#sample','#progress','#stage'].every(id=>{
      const box=document.querySelector(id).getBoundingClientRect();
      return box.top>=0&&box.height>0&&box.bottom<=innerHeight;
    }));
    assert.ok(seen,'loading '+width);
    if(width===390&&process.env.OCR_CAPTURE)await page.screenshot({path:'scratch/mobile-reading.png'});
    await page.waitForSelector('#sample:enabled',{timeout:90000});
    assert.equal(await page.textContent('#stage'),'123,456원');
    assert.ok(await page.locator('#stage').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight),'result '+width);
    if(width===390&&process.env.OCR_CAPTURE)await page.screenshot({path:'scratch/mobile-done.png'});
    console.log(width,height,'OK');
  }
}finally{await browser.close();server.close()}
