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
  form.hidden=true;$('formbar').hidden=true;
  $('evidence').hidden=true;crop.width=0;zoom.hidden=true;preview.width=0;preview.height=0;
  preview.hidden=true;empty.hidden=false;caption.textContent='';
}
function showPreview(text){
  zoom.hidden=false;preview.hidden=false;empty.hidden=true;
  preview.setAttribute('aria-label',text);
  caption.textContent=text;
}
const $=id=>document.getElementById(id), tabs=[...document.querySelectorAll('[data-mode]')];
let mode=0, cached;
function state(label,info,match='대기 중'){
  $('status').textContent=label;output.textContent=info;output.classList.toggle('amount',mode>=0&&match.includes('일치'));$('match').textContent=match;
  $('summary').hidden=mode===-1;
  $('condition').textContent=tabs[mode]?.textContent||'';
  for(const t of tabs)t.setAttribute('aria-pressed',Number(t.dataset.mode)===mode);
}
function lock(on){
  for(const control of [...tabs,file,clear,sample,zoom,$('switch')])control.disabled=on;
  document.querySelector('.tools').setAttribute('aria-busy',on);
}
const form=$('official');
function original(show){
  form.hidden=!show;preview.hidden=show;
  $('switch').textContent=show?'가상 작성본 보기':'공식 원본 보기';
  caption.textContent=show?'공식 원본 · 소득세법 시행규칙 별지 제42호서식(1)':preview.getAttribute('aria-label');
  $('evidence').hidden=show;
  if(show){
    state('공식 원본','예시 금액 읽기를 누르면 가상 작성본을 판독합니다.');
    $('condition').textContent='빈 서식';
    for(const tab of tabs)tab.setAttribute('aria-pressed','false');
  }else state('실행 대기','예시 금액 읽기를 눌러 주세요.');
}
$('switch').onclick=()=>original(form.hidden);
form.onclick=()=>zoom.click();
const crop=$('crop'),zoom=$('zoom'),viewer=$('viewer');
function example(){
  const page=document.createElement('canvas');
  page.width=form.naturalWidth;page.height=form.naturalHeight;
  const ctx=page.getContext('2d');
  ctx.drawImage(form,0,0);
  ctx.scale(page.width/820,page.height/1159);
  function put(text,x,y,size=12){
    ctx.font='500 '+size+'px Pretendard';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#202020';ctx.fillText(text,x,y);
  }
  put('가상 자료   /   제출용 아님',675,89,14);
  put('김가상',305,204);put('가상시 예시로 42',383,243);
  put('김가상',305,284);put('본인',700,284);put('김가상',305,319);
  put('보장성보험',165,422);put('DEMO-2025',391,422);
  put('2025',566,415,10);put('01',622,415,10);put('01',676,415,10);
  put('2025',566,431,10);put('12',622,431,10);put('31',676,431,10);
  put('2025',322,457);
  for(let m=1;m<=12;m++){
    const y=510+((m-1)%6)*22.85;
    put(String(m).padStart(2,'0')+'.15',m<=6?152:494,y,11);
    put('10,288',m<=6?246:595,y);
  }
  put('123,456',246,649,13);
  put('가상 자료 · 발급 효력 없음',615,906,15);
  if(mode===2){
    ctx.save();ctx.translate(212,645);ctx.rotate(-.15);
    for(let i=-30;i<30;i++){
      ctx.fillStyle='rgba(0,0,0,'+((i<0?.24:.12)*(1-Math.abs(i)/31))+')';
      ctx.fillRect(i,-820,1,1560);
    }
    ctx.restore();
  }
  const input=document.createElement('canvas');
  input.width=mode===1?960:page.width;
  input.height=Math.round(input.width*page.height/page.width);
  input.getContext('2d').drawImage(page,0,0,input.width,input.height);
  preview.width=506;preview.height=715;
  const thumb=preview.getContext('2d');
  thumb.imageSmoothingQuality='high';
  thumb.drawImage(input,0,0,506,715);
  thumb.lineWidth=4;thumb.strokeStyle='#151515';
  thumb.strokeRect(34,389,154,22);
  const k=input.width/820;
  crop.width=680;crop.height=92;
  crop.getContext('2d').drawImage(input,50*k,633*k,262*k,35*k,0,0,680,92);
  $('evidence').hidden=false;
  $('formbar').hidden=false;form.hidden=true;$('switch').textContent='공식 원본 보기';
  showPreview('보험료납입증명서 · 가상 자료 · '+input.width+'px');
  state('실행 대기','예시 금액 읽기를 눌러 주세요.');
  details.replaceChildren();audit.textContent='';
  cached=input;
}
zoom.onclick=()=>{
  const full=$('full');
  const source=form.hidden?(cached??preview):form;
  full.width=source.naturalWidth||source.width;full.height=source.naturalHeight||source.height;
  full.getContext('2d').drawImage(source,0,0);
  viewer.showModal();viewer.scrollTop=viewer.scrollLeft=0;
};
$('close').onclick=()=>viewer.close();
function magnify(on){
  viewer.classList.toggle('enlarged',on);
  $('scale').setAttribute('aria-pressed',String(on));
  $('scale').textContent=on?'전체 보기':'크게 보기';
  viewer.scrollLeft=viewer.scrollTop=0;
}
$('scale').onclick=()=>magnify(!viewer.classList.contains('enlarged'));
viewer.onclose=()=>{magnify(false);$('full').width=0};

// Keep the source and help text in their original desktop positions.
const narrow=matchMedia('(max-width:890px)');
const help=document.querySelector('.help'),tools=document.querySelector('.tools');
function arrange(){
  if(narrow.matches)document.querySelector('.workspace').append(help);
  else tools.after(help);
}
arrange();
narrow.addEventListener('change',arrange);
function revealReading(){
  if(!narrow.matches||document.hidden)return;
  const top=tools.getBoundingClientRect().top;
  const bottom=$('stage').getBoundingClientRect().top+155;
  const shift=Math.min(top-12,bottom-innerHeight);
  if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
}

const audit=document.querySelector('#audit'),details=document.querySelector('#details');
document.querySelector('#catalog').textContent=Object.values(catalog).join(' · ');
let fileLabel='';
function report(message){
  output.textContent=fileLabel+message;
}
const getReader=async()=>{
  if(!reader){
    const previous=output.textContent;
    report('판독 모델 준비 중');
    reader=await createReader();
    output.textContent=previous;
  }
  return reader;
};
function busy(active){
  $('progress').hidden=!active;
  sample.classList.toggle('reading',active);
  sample.textContent=active?'판독 중':'예시 금액 읽기';
  lock(active);
}
async function scan(image){
  if(!image){
    report('보험료납입증명서에서 연간합계액을 읽고 있습니다.');
    const canvas=cached;
    const result=await inspectDocument(canvas,{getReader});
    return [result?.kind==='insurance'?result:{reason:'서식 확인 필요'}];
  }
  clearPreview();
  const pdf=image.type==='application/pdf';
  if(image.size>(pdf?24:12)*1024*1024)throw Error('파일 크기 초과');
  const data=await image.arrayBuffer();
  const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).join('.');
  let rows;
  if(pdf)rows=await readPdf(new Uint8Array(data),{getReader,preview,onPage:p=>report('PDF '+p.page+'쪽 처리 완료')});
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
    report('사진에서 서식과 금액을 확인하고 있습니다.');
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
  if(files[0]){mode=-1;cached=null}
  else if(!cached){mode=0;example()}
  busy(true);
  state('판독 중','서류 준비 중','판독 중');
  details.replaceChildren();audit.textContent='';
  const rows=[];
  revealReading();
  try{
    // Paint feedback before synchronous canvas work starts.
    if(!document.hidden)await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
    for(const [i,file] of files.entries()){
      fileLabel=files.length>1?'파일 '+(i+1)+' / '+files.length+' · ':'';
      report(file?.type==='application/pdf'?'PDF 읽는 중':'서류 준비 중');
      try{for(const r of await scan(file))rows.push({...r,file:i+1})}
      catch(e){rows.push({file:i+1,reason:'판독 실패 · '+e.message})}
    }
    if(mode>=0)$('match').textContent='대조 중';
    const flags=auditDocuments(rows).filter(x=>/동일 파일|중복 가능성|금액 차이|서류 간/.test(x));
    const message=mode>=0?'':rows.map(r=>show(r,files.length>1)).join('\n');
    if(mode>=0){
      const value=rows[0]?.values?.[0];
      state(value==null?'확인 필요':'판독 완료',value==null?(rows[0].reason||'판독 보류'):value.toLocaleString('ko-KR')+'원',
        value==null?'확인 필요':value===123456?'123,456원과 일치':'불일치 · 원본 확인');
    }else state(rows.some(r=>r.reason||r.status==='review')?'확인 필요':'판독 완료',message);
    if(flags.length)audit.textContent=flags.join('\n');
  }catch{
    state('확인 필요','판독을 완료하지 못했습니다. 서류를 다시 선택해 주세요.','확인 필요');
  }finally{busy(false);file.value=''}
}
clear.onclick=()=>{
  clearPreview();
  audit.textContent='';details.replaceChildren();file.value='';
  cached=null;mode=-1;state('실행 대기','예시를 실행하거나 가상 서류를 선택하세요.');
};
sample.onclick=()=>{if(!form.hidden)original(false);run([null])};
file.onchange=()=>{if(file.files.length)run([...file.files])};
for(const tab of tabs)tab.onclick=()=>{mode=Number(tab.dataset.mode);example()};
lock(true);
try{
  await form.decode();
  await Promise.all([500,700].map(weight=>document.fonts.load(weight+' 36px Pretendard')));
  example();original(true);
}finally{lock(false)}
