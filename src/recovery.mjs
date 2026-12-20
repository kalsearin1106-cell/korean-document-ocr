// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {layers} from './recovery-weights.mjs';

// Never infer hidden characters. Every digit and separator must be visible.
function classify({ink,w},part){
  let a=new Float64Array(216),peak=1;
  const width=part.r-part.l+1,height=part.bottom-part.top+1;
  for(let y=0;y<18;y++)for(let x=0;x<12;x++){
    const p=ink[(part.top+Math.floor((y+.5)*height/18))*w+part.l+Math.floor((x+.5)*width/12)];
    a[y*12+x]=p;peak=Math.max(peak,p);
  }
  for(let j=0;j<a.length;j++)a[j]/=peak;
  for(const layer of layers){
    const next=Float64Array.from(layer.b);
    for(let j=0;j<next.length;j++){
      const row=layer.w[j];
      for(let k=0;k<a.length;k++)next[j]+=row[k]*a[k];
      if(next.length>10)next[j]=Math.max(0,next[j]);
    }
    a=next;
  }
  const best=Math.max(...a),digit=a.indexOf(best);
  a[digit]=-Infinity;
  return {digit,margin:best-Math.max(...a)};
}
function median(list){return list.sort((a,b)=>a-b)[list.length>>1]}
function components(flat,level){
  const {ink,w,h}=flat;
  const marks=[];
  let active=false;
  for(let x=0;x<w;x++){
    let top=h,bottom=-1,n=0;
    for(let y=0;y<h;y++){
      if(ink[y*w+x]<level)continue;
      n++;top=Math.min(top,y);bottom=y;
    }
    if(n<2){active=false;continue}
    if(!active)marks.push({l:x,r:x,top,bottom});
    const m=marks.at(-1);
    m.r=x;m.top=Math.min(top,m.top);m.bottom=Math.max(bottom,m.bottom);
    active=true;
  }
  const parts=marks.filter(p=>p.r-p.l>=1&&p.bottom-p.top>=2);
  if(parts.length<5||parts.length>11)return null;
  const size=median(parts.map(p=>p.bottom-p.top+1));
  if(size<12||size>h*.93)return null;
  const digits=parts.filter(p=>p.bottom-p.top+1>size*.63);
  if(digits.length<4||digits.length>9||digits[0].l<2||digits.at(-1).r>=w-2)return null;
  if(parts.length!==digits.length+Math.floor((digits.length-1)/3))return null;
  const baseline=median(digits.map(d=>d.bottom));
  let index=0;
  for(const p of parts){
    const width=p.r-p.l+1,height=p.bottom-p.top+1;
    if(digits.includes(p)){
      if(width<size*.20||width>size*.98||height<size*.72||height>size*1.29||
         Math.abs(p.bottom-baseline)>size*.4)return null;
      index++;
    }else{
      if(!index||index===digits.length||(digits.length-index)%3||
        width>size*.45||p.bottom<baseline-size*.12||p.top<baseline-size*.45)return null;
    }
  }
  // Reject missing digits in the interior, a detached sign, and ink
  // outside the proposed run, even when it is fainter than this threshold.
  for(let i=1;i<parts.length;i++)if(parts[i].l-parts[i-1].r>size*.65)return null;
  for(const p of marks)if(p.r-p.l>size*.4&&p.bottom-p.top<size*.4)return null;
  const top=Math.max(1,baseline-size-3),bottom=Math.min(h-2,baseline+3);
  let run=0;
  for(let x=1;x<w-1;x++){
    if(x>=digits[0].l-4&&x<=digits.at(-1).r+4){run=0;continue}
    // Uniform column shading and continuous gridlines are not glyphs.
    let n=0,min=255,max=0;
    for(let y=top;y<=bottom;y++){
      const value=ink[y*w+x];
      if(value>34)n++;
      min=Math.min(value,min);max=Math.max(value,max);
    }
    if(max-min<35)n=0;
    run=n>=Math.max(3,size*.14)?run+1:0;
    if(run>=4)return null;
  }
  return {digits,parts,size,level};
}
function enhance({ink,w,h}){
  // Local contrast at stroke scale, computed on original grey pixels.
  const out=ink.slice();
  for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
    const i=y*w+x;
    const adjacent=(ink[i-3]+ink[i+3]+ink[i-3*w]+ink[i+3*w])/4;
    out[i]=Math.max(0,Math.min(255,ink[i]+.95*(ink[i]-adjacent)));
  }
  return {ink:out,w,h};
}
// Re-space measured strokes, scaling each digit without drawing character
// templates into the OCR image. The network's prediction is not an input.
export function lineImage(flat,seg,variant){
  const target=variant?32:40;
  const gap=variant?5:6;
  const pad=16;
  const widths=seg.digits.map(d=>Math.round(Math.min(.78,Math.max(.33,
    (d.r-d.l+1)/(d.bottom-d.top+1)))*target));
  const canvas=document.createElement('canvas');
  canvas.width=2*pad+widths.reduce((a,b)=>a+b,0)+gap*(widths.length-1);
  canvas.height=target+2*pad;
  const ctx=canvas.getContext('2d'),im=ctx.createImageData(canvas.width,canvas.height);
  im.data.fill(255);
  let offset=pad;
  seg.digits.forEach((d,j)=>{
    const w=d.r-d.l+1,h=d.bottom-d.top+1;
    let peak=0;
    for(let y=d.top;y<=d.bottom;y++)for(let x=d.l;x<=d.r;x++)
      peak=Math.max(peak,flat.ink[y*flat.w+x]);
    const level=Math.max(.28,Math.min(.75,seg.level/peak));
    for(let y=0;y<target;y++)for(let x=0;x<widths[j];x++){
      const u=d.l+Math.floor((x+.5)*w/widths[j]),v=d.top+Math.floor((y+.5)*h/target);
      const p=flat.ink[v*flat.w+u]/peak;
      const color=128-(p-(variant?level:.53))*(variant?810:550);
      const i=4*((y+pad)*canvas.width+offset+x);
      im.data.fill(color,i,i+3);
    }
    offset+=widths[j]+gap;
  });
  ctx.putImageData(im,0,0);
  return canvas;
}
export function candidate(flat){
  const a=vote(flat);
  if(a===false)return null;
  if(a)return {...a,flat};
  const sharpened=enhance(flat);
  const b=vote(sharpened);
  return b?{...b,flat:sharpened}:null;
}
function vote(flat){
  const votes=[];
  for(const level of [50,62,73,85,95,105,115,125,135,141,146,151,156,161,166,171,176,181,186,191,196,201,211]){
    const seg=components(flat,level);
    if(!seg)continue;
    const labels=seg.digits.map(p=>classify(flat,p));
    const text=labels.map(p=>p.digit).join('');
    const margin=Math.min(...labels.map(p=>p.margin));
    if(margin<2)continue;
    if(text.startsWith('0')||votes.some(v=>v.text!==text))return false;
    votes.push({...seg,text,margin});
  }
  if(votes.length<2)return null;
  votes.sort((a,b)=>b.margin-a.margin);
  if(votes[0].margin<4.5)return null;
  return votes[0];
}
