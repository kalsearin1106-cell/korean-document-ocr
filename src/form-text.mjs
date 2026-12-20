// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// Printed areas on the five supported forms at the same scale as form-photo.
// Keep the free-text margins, employee/issuer fields and date lines. Numeric
// table cells are handled separately with source coordinates and two readings.
import {annualForms} from './annual.mjs';
const regions={
  ...Object.fromEntries(Object.entries(annualForms).map(([k,f])=>[k,[f.header]])),
  prior:[
    [15,0,811,45],[35,47,328,67],[150,96,482,133],
    [45,174,494,210],[206,217,391,247],[176,270,393,310],[243,338,709,401],
    [354,1038,573,1080],[26,1085,807,1166]
  ],
  declaration:[
    [0,0,833,36],[28,1021,805,1166]
  ],
  donation:[
    [16,0,815,78],[290,106,600,151],[171,205,372,251],
    [171,327,371,370],[183,484,370,525],
    ...Array.from({length:6},(_,i)=>[88,678+i*28,683,699+i*28]),
    [325,909,545,945],[350,1015,541,1059],[34,1131,798,1165]
  ],
  education:[
    [16,0,815,80],[260,109,560,151],[209,153,478,231],
    [222,254,476,315],[228,322,480,350],[85,453,359,568],
    [410,932,615,964],[400,1042,650,1070],[32,1110,800,1167]
  ],
  medical:[
    [16,0,815,19],[466,37,682,68],[85,88,554,104],
    [85,123,520,138],[524,489,746,693],
    [87,772,234,801],[274,772,464,801],[30,1165,805,1177]
  ]
};

function paper(w,h){
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  const ctx=el.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  return ctx;
}

// Fit each strip locally. A single rotation for the entire page loses
// the first/last characters on a perspective-skewed photograph.
function strip(canvas,form,[left,top,right,bottom]){
  const scale=2,w=(right-left)*scale,h=(bottom-top)*scale;
  const ctx=paper(w,h),sx=canvas.width/833,sy=canvas.height/1177;
  const map=form.near((left+right)/2,(top+bottom)/2);
  if(!map)return null;
  const [x,y]=map(left,top),[u,v]=map(left+1,top),[p,q]=map(left,top+1);
  const a=u-x,c=p-x,d=q-y,b=v-y,k=scale/(a*d-b*c);
  ctx.setTransform(k*d/sx,-k*b/sx,-k*c/sy,k*a/sy,k*(c*y-d*x),k*(b*x-a*y));
  ctx.drawImage(canvas,0,0);
  const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
  const rows=new Uint16Array(h),cols=new Uint16Array(w);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    if(data[(j*w+i)*4+1]<172){rows[j]++;cols[i]++}
  }
  const bands=[];
  let last=-10;
  for(let j=0;j<h;j++){
    let hits=0;
    for(let i=0;i<w;i++){
      const at=(j*w+i)*4;
      const value=rows[j]>w*.56||cols[i]>h*.80?255:1.32*(data[at+1]-140)+140;
      data[at]=data[at+1]=data[at+2]=value;
      if(value<170)hits++;
    }
    if(hits<5)continue;
    if(j>last+4)bands.push([j,j]);
    last=j;bands.at(-1)[1]=j;
  }
  ctx.putImageData(pixels,0,0);
  return {canvas:ctx.canvas,bands:bands.filter(([t,b])=>b-t>=9)};
}
export async function readFormText(worker,T,source,form,scan=false){
  const parts=[];
  for(const [index,region] of regions[form.kind].entries()){
    // Retain the heading/revision for OCR when the visual match is uncertain.
    if(form.kind==='prior'){
      if((form.heading&&index===2)||(form.revision&&index===1))continue;
    }else if(form.kind!=='declaration'&&form.heading&&index===1)continue;
    const block=strip(source,form,region);
    if(!block)continue;
    for(const [t,b] of block.bands){
      const y=Math.max(0,t-3),end=Math.min(block.canvas.height,b+4);
      parts.push({image:block.canvas,y,h:end-y,region});
    }
  }
  if(!parts.length)return '';
  const width=Math.max(...parts.map(p=>p.image.width))+36;
  const height=parts.reduce((n,p)=>n+p.h+20,20);
  const ctx=paper(width,height);
  let offset=20;
  for(const part of parts){
    const {image,y,h}=part;
    part.start=offset;
    ctx.drawImage(image,0,y,image.width,h,18,offset,image.width,h);
    offset+=h+20;
  }
  try{
    await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_BLOCK});
    const {data}=await worker.recognize(ctx.canvas,{},{blocks:true});
    const lines=data.blocks.flatMap(b=>b.paragraphs.flatMap(p=>p.lines));
    const extra=await retryIdentity(worker,T,ctx.canvas,lines);
    const codes=await recoverCodes(worker,T,ctx.canvas,lines);
    const result=[data.text.trim(),...extra,...codes].filter(Boolean).join('\n');
    return scan?await verifyScanIdentity(worker,T,source,result,form,lines,parts):result;
  }finally{ctx.canvas.width=ctx.canvas.height=0}
}

// A PDF raster can have a perfectly legible label which is lost after
// re-sampling the form strips. Retry only a damaged year + code pair.
async function verifyScanIdentity(worker,T,source,text,form,lines,parts){
  const compact=text.replace(/[ \t]/g,'');
  const year=/귀속(?:연도)?[:：]?(20\d{2})(?!\d)/;
  const code=/(?:사번|직원번호)[:：]?([A-Za-z]+[-_](\d{3,10}))(?!\d)/;
  if(year.test(compact)&&code.test(compact))return text;
  const damaged=/(20\d{2})(?![\d./])[^\n]{1,25}[-_](\d{3,10})(?!\d)/;
  const line=lines.find(l=>damaged.test(l.text.replace(/[ \t]/g,'')));
  if(!line)return text;
  const partial=damaged.exec(line.text.replace(/[ \t]/g,''));
  if(!partial)return text;
  // Look for the same numeric tokens on a single original line. Only use
  // a printed pair of labels. Never take a prefix from the selected user.
  const previous=code.exec(compact);
  const middle=(line.bbox.y0+line.bbox.y1)/2;
  const part=parts.find(p=>middle>=p.start&&middle<=p.start+p.h);
  if(!part)return text;
  const [left,top,right]=part.region;
  const y=top+(part.y+part.h/2)/2;
  const map=form.near((left+right)/2,y);
  if(!map)return text;
  const edges=[left,right].map(x=>map(x,y)[1]*source.height/1177);
  const margin=source.height/30;
  const start=Math.max(0,Math.floor(Math.min(...edges)-margin));
  const end=Math.min(source.height,Math.ceil(Math.max(...edges)+margin));
  if(end<=start)return text;
  const crop=paper(source.width,end-start);
  crop.drawImage(source,0,-start);
  try{
    await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_BLOCK});
    const {data}=await worker.recognize(crop.canvas,{},{blocks:true});
    const pairs=[];
    for(const row of data.blocks.flatMap(b=>b.paragraphs.flatMap(p=>p.lines))){
      const raw=row.text.replace(/\s+/g,'');
      const date=year.exec(raw);
      if(!date)continue;
      let employee=code.exec(raw);
      if(!employee){
        const codes=await recoverCodes(worker,T,crop.canvas,[row],true);
        if(codes.length===1)employee=code.exec(codes[0].replace(/\s+/g,''));
      }
      if(!employee)continue;
      if(date[1]!==partial[1]||employee[2]!==partial[2]||
         (previous&&previous[1]!==employee[1]))return text;
      pairs.push([employee[0],date[0]]);
    }
    if(pairs.length!==1)return text;
    return [text,!previous&&pairs[0][0],!year.test(compact)&&pairs[0][1]].filter(Boolean).join('\n');
  }finally{crop.canvas.width=crop.canvas.height=0}
}

// A date or a form revision by itself is not a filing year. Only recover
// explicitly labelled values, and retain existing text for conflict checks.
async function retryIdentity(worker,T,sheet,lines){
  const extra=[];
  const year=/귀속(?:연도)?[:：]?(20\d{2})/;
  const code=/(?:사번|직원번호)[:：]?([A-Za-z]+[-_]\d{3,10})/;
  const todo=lines.filter(line=>{
    const s=line.text.replace(/\s+/g,'');
    return /[-_]\d{3,10}/.test(s)&&(/20\d{2}|사번|직원번호/.test(s))&&
      (!code.test(s)||(!year.test(s)&&/20\d{2}/.test(s)));
  }).slice(0,3);
  if(!todo.length)return extra;
  try{
    await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_LINE});
    for(const line of todo){
      const {x0,y0,x1,y1}=line.bbox,w=x1-x0,h=y1-y0;
      if(w<60||h<9||h>100)continue;
      const z=Math.min(2.2,42/h,2050/w);
      const crop=paper(Math.ceil(w*z)+30,Math.ceil(h*z)+30);
      crop.drawImage(sheet,x0,y0,w,h,15,15,w*z,h*z);
      const retry=(await worker.recognize(crop.canvas)).data.text.replace(/\s+/g,'');
      const original=line.text.replace(/\s+/g,'');
      let date=year.exec(retry);
      const employee=code.exec(retry);
      if(!date&&!year.test(original)&&/20\d{2}/.test(original)){
        // A fold can leave the year legible but obscure its label. Retry just
        // that line with local paper correction, never infer it from a date.
        const corrected=normalizeInk(sheet,line.bbox,1.65);
        const text=(await worker.recognize(corrected)).data.text.replace(/\s+/g,'');
        date=year.exec(text);
      }
      if(date&&original.includes(date[1])&&!year.test(original))extra.push(date[0]);
      if(employee&&original.includes(employee[1])&&!code.test(original))extra.push(employee[0]);
    }
    return extra;
  }finally{await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_BLOCK})}
}

function normalizeInk(sheet,{x0,y0,x1,y1},scale){
  const w=x1-x0,h=y1-y0,ctx=paper(w,h);
  ctx.drawImage(sheet,x0,y0,w,h,0,0,w,h);
  const image=ctx.getImageData(0,0,w,h),p=image.data,source=p.slice();
  for(let x=0;x<w;x++){
    let paperLevel=0;
    for(let u=Math.max(0,x-4);u<=Math.min(w-1,x+4);u++){
      for(let y=0;y<h;y++)paperLevel=Math.max(paperLevel,source[4*(y*w+u)+1]);
    }
    for(let y=0;y<h;y++){
      const i=4*(y*w+x);
      p[i]=p[i+1]=p[i+2]=255-350*(paperLevel-p[i+1])/Math.max(70,paperLevel);
    }
  }
  ctx.putImageData(image,0,0);
  const out=paper(Math.ceil(w*scale)+32,Math.ceil(h*scale)+32);
  out.drawImage(ctx.canvas,16,16,w*scale,h*scale);
  return out.canvas;
}

// Read a possible employee token again at two scales. Never supply a prefix
// from the active account, or silently correct another valid employee code.
export async function recoverCodes(worker,T,sheet,lines,scanRetry=false){
  const tokens=[];
  for(const line of lines){
    const compact=line.text.replace(/\s+/g,'');
    const match=/(?:사번|직원번호)[:：]?([^:\s：-]{1,6}[-_]\d{3,10})(?!\d)/.exec(compact);
    if(!match||/^[A-Za-z]+[-_]\d+$/.test(match[1]))continue;
    // The bilingual engine may split one damaged prefix into punctuation
    // and Hangul fragments. Locate it by its printed label, never by account.
    const symbols=line.words.flatMap(word=>word.symbols||[]).filter(s=>s.text.trim());
    const joined=symbols.map(s=>s.text.trim()).join('');
    const begin=joined.indexOf(match[1]);
    if(begin<0)continue;
    const span=symbols.slice(begin,begin+match[1].length);
    if(span.map(s=>s.text.trim()).join('')!==match[1])continue;
    const whole=line.words.find(w=>w.text.trim()===match[1]);
    const bbox=whole?.bbox||{
      x0:Math.min(...span.map(s=>s.bbox.x0)),x1:Math.max(...span.map(s=>s.bbox.x1)),
      y0:Math.min(...span.map(s=>s.bbox.y0)),y1:Math.max(...span.map(s=>s.bbox.y1))
    };
    tokens.push({text:match[1],bbox});
  }
  if(!tokens.length)return [];
  const recovered=[];
  await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_WORD,
    tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_'});
  try{
    for(const {bbox,text} of tokens.slice(0,4)){
      const {x0,y0,x1,y1}=bbox,w=x1-x0,h=y1-y0;
      if(!w||!h||w>480||h>120)continue;
      const values=[];
      for(const z of (scanRetry?[2,3,1.5,2.5,3.5]:[2,3])){
        const ctx=paper(w*z+24,h*z+24);
        ctx.drawImage(sheet,x0,y0,w,h,12,12,w*z,h*z);
        const result=(await worker.recognize(ctx.canvas)).data.text.trim();
        if(/^[A-Z]+[-_]\d{3,10}$/.test(result)&&result.split(/[-_]/)[1]===text.match(/[-_](\d+)/)?.[1])values.push(result);
      }
      if(values.length<2){
        await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_LINE});
        for(const scale of [1.5,2.5]){
          const result=(await worker.recognize(normalizeInk(sheet,bbox,scale))).data.text.trim();
          if(/^[A-Z]+[-_]\d{3,10}$/.test(result)&&result.split(/[-_]/)[1]===text.match(/[-_](\d+)/)?.[1])values.push(result);
        }
        await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_WORD});
      }
      if(values.length>=2&&new Set(values).size===1)recovered.push('사번: '+values[0]);
    }
    return recovered;
  }finally{
    await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_BLOCK,tessedit_char_whitelist:''});
  }
}
