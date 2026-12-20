// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {createReader,readPdf,inspectDocument,auditDocuments,catalog} from './src/index.mjs';
const preview=document.querySelector('canvas'),output=document.querySelector('output');
const sample=document.querySelector('#sample'),file=document.querySelector('#file');
import {annualForms} from './src/annual.mjs';
const names={...Object.fromEntries(Object.entries(annualForms).map(([k,f])=>[k,f.title])),medical:'진료비계산서',prior:'원천징수영수증',education:'교육비납입증명서',declaration:'공제신고서',donation:'기부금영수증'};
const clear=document.querySelector('#clear'),caption=document.querySelector('#caption');
const empty=document.querySelector('#empty');
let reader;
function clearPreview(){
  preview.width=0;preview.height=0;
  preview.hidden=true;empty.hidden=false;caption.textContent='';
}
function showPreview(text){
  preview.hidden=false;empty.hidden=true;
  preview.setAttribute('aria-label',text);
  caption.textContent=text;
}
const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('[data-mode]')];
let mode=0, cached;
function state(label,info,match='판독 전'){
  $('status').textContent=label;output.textContent=info;output.classList.toggle('amount',mode>=0&&match.includes('일치'));$('match').textContent=match;
  $('summary').hidden=mode===-1;
  $('condition').textContent=tabs[mode]?.textContent||'';
  for(const t of tabs)t.setAttribute('aria-pressed',Number(t.dataset.mode)===mode);
}
function lock(on){
  for(const control of [...tabs,file,clear,sample])control.disabled=on;
  document.querySelector('.workspace').setAttribute('aria-busy',on);
}
function example(){

  const page=document.createElement('canvas');
  page.width=2499;page.height=3531;
  const ctx=page.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,page.width,page.height);
  ctx.scale(3,3);ctx.strokeStyle='#555';ctx.lineWidth=.6;
  ctx.strokeRect(546,384,221,18);ctx.strokeRect(665,384,102,18);
  ctx.font='500 12px Pretendard';ctx.fillStyle='#161616';
  ctx.fillText('가상 납부액',558,397);ctx.fillText('123,456',690,397);
  ctx.font='700 15px Pretendard';ctx.fillText('의료비 납부 내역',546,343);
  ctx.font='500 9px Pretendard';ctx.fillStyle='#595959';
  ctx.fillText('예시 자료   /   2025년 귀속',546,361);ctx.fillText('단위  원',738,361);
  ctx.fillRect(546,369,221,1);
  ctx.fillText('본 내역은 판독 체험을 위한 가상 자료입니다.',546,427);
  if(mode===1){
    const low=document.createElement('canvas');low.width=1249;low.height=1765;
    low.getContext('2d').drawImage(page,0,0,low.width,low.height);
    ctx.imageSmoothingEnabled=false;ctx.drawImage(low,0,0,833,1177);
  }else if(mode===2){
    ctx.save();ctx.translate(644,390);ctx.rotate(-.32);
    for(let i=-23;i<=25;i++){
      ctx.fillStyle='rgba(0,0,0,'+((i<0?.18:.09)*(1-Math.abs(i)/26))+')';
      ctx.fillRect(i,-120,1,240);
    }
    ctx.restore();
  }
  preview.width=780;preview.height=420;
  preview.getContext('2d').drawImage(page,526*3,310*3,780,420,0,0,780,420);
  showPreview('가상 금액표 · '+tabs[mode].textContent+' · 금액 위치 고정');
  state('실행 대기','예시 금액 읽기를 눌러 주세요.');
  details.replaceChildren();audit.textContent='';
  cached=page;
}
const audit=document.querySelector('#audit'),details=document.querySelector('#details');
document.querySelector('#catalog').textContent=Object.values(catalog).join(' · ');
const getReader=async()=>reader??=await createReader();
async function scan(image){
  if(!image){
    const canvas=cached;
    const result=await (await getReader()).read(canvas,{alignedKind:'medical'});
    return [{title:'가상 금액표 · 고정 위치',values:result?.values??[null]}];
  }
  clearPreview();
  const pdf=image.type==='application/pdf';
  if(image.size>(pdf?24:12)*1024*1024)throw Error('파일 크기 초과');
  const data=await image.arrayBuffer();
  const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).join('.');
  let rows;
  if(pdf)rows=await readPdf(new Uint8Array(data),{getReader,preview,onPage:p=>{output.textContent=p.page+'쪽 확인 중…'}});
  else {
    if(!['image/jpeg','image/png'].includes(image.type))throw Error('PDF, JPG 또는 PNG를 선택하세요.');
    const bitmap=await createImageBitmap(image);
    const scale=Math.min(1,3500/Math.max(bitmap.width,bitmap.height));
    // Keep repeated reads of the UI preview out of the recognition path.
    const page=document.createElement('canvas');
    page.width=Math.round(bitmap.width*scale);page.height=Math.round(bitmap.height*scale);
    const ctx=page.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,page.width,page.height);
    ctx.drawImage(bitmap,0,0,page.width,page.height);bitmap.close();
    const result=await inspectDocument(page,{getReader});
    preview.width=page.width;preview.height=page.height;
    preview.getContext('2d').drawImage(page,0,0);
    rows=[result||{reason:'지원 서식을 확인할 수 없습니다. 제목과 문서 전체가 보이는 사진을 선택하세요.'}];
  }
  if(preview.width&&preview.height)
    showPreview(pdf?'마지막으로 선택한 PDF의 첫 쪽입니다.':'마지막으로 선택한 사진입니다.');
  return rows.map(r=>({...r,fingerprint}));
}
function show(row,multi){
  const label=row.title||names[row.kind]||'미확인';
  const amounts=(row.values??[row.total]).map(v=>v==null?'':v.toLocaleString('ko-KR')+'원').join(' ');
  const id=[multi?row.file+'번':'',row.page?row.page+'쪽':''].filter(Boolean).join(' ');
  const entries=row.entries??Object.entries(row.fields||{}).map(([name,value])=>({name,value,type:'amount'}));
  if(entries.length){
    const group=document.createElement('details'),head=document.createElement('summary');
    head.textContent=id+' '+label+' · '+entries.length+'개 항목';
    group.append(head);
    for(const {name,type,value} of entries){
      const p=document.createElement('p');
      p.textContent=name+' · '+(type==='amount'?value.toLocaleString('ko-KR')+'원':value);
      group.append(p);
    }
    details.append(group);
  }
  return [id,row.year?row.year+'년':'',label,amounts,row.reason||(row.status==='review'?'원본 확인':'')].filter(Boolean).join(' · ');
}
async function run(files){
  lock(true);
  if(files[0]){mode=-1;cached=null}
  else if(!cached){mode=0;example()}
  state('판독 중','모델을 준비하고 있습니다.');
  details.replaceChildren();audit.textContent='';
  const rows=[];
  try{
    for(const [i,file] of files.entries()){
      output.textContent=(i+1)+' / '+files.length+' 확인 중…';
      try{for(const r of await scan(file))rows.push({...r,file:i+1})}
      catch(e){rows.push({file:i+1,reason:'판독 실패 · '+e.message})}
    }
    const message=rows.map(r=>show(r,files.length>1)).join('\n');
    if(mode>=0){
      const value=rows[0]?.values?.[0];
      state(value==null?'확인 필요':'판독 완료',value==null?(rows[0].reason||'판독 보류'):value.toLocaleString('ko-KR')+'원',
        value==null?'확인 필요':value===123456?'123,456원과 일치':'불일치 · 원본 확인');
    }else state(rows.some(r=>r.reason||r.status==='review')?'확인 필요':'판독 완료',message);
    const flags=auditDocuments(rows).filter(x=>/동일 파일|중복 가능성|금액 차이|서류 간/.test(x));
    if(flags.length)audit.textContent=flags.join('\n');
  }finally{lock(false);file.value=''}
}
clear.onclick=()=>{
  clearPreview();
  audit.textContent='';details.replaceChildren();file.value='';
  cached=null;mode=-1;state('실행 대기','예시를 실행하거나 가상 서류를 선택하세요.');
};
sample.onclick=()=>run([null]);
file.onchange=()=>{if(file.files.length)run([...file.files])};
for(const tab of tabs)tab.onclick=()=>{mode=Number(tab.dataset.mode);example()};
lock(true);
try{
  await Promise.all([500,700].map(weight=>document.fonts.load(weight+' 36px Pretendard')));
  example();
}finally{lock(false)}
