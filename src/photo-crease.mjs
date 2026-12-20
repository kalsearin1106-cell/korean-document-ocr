// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// Read only the observed pixels of a creased cell. A fitted line is used for
// sampling coordinates, never as a substitute for missing strokes.
import {candidate,lineImage} from './recovery.mjs';
import {weights} from './digit-weights.mjs';
import {glyphs} from './photo-digits.mjs';
const refs=glyphs.map(s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)));

function trace(pixels,w,h,pad,vertical){
  const length=vertical?h:w,across=vertical?w:h;
  const value=(x,y)=>pixels[vertical?x*w+y:y*w+x];
  const radius=pad-6,span=radius*2+1;
  const path=new Int8Array(span*length);
  let score=new Float32Array(span),next=new Float32Array(span);
  for(let x=0;x<length;x++){
    for(let d=0;d<span;d++){
      const off=d-radius;
      let gain=0;
      for(const y of [pad+off,across-pad+off]){
        const dark=value(x,y);
        const contrast=(value(x,y-5)+value(x,y+5))/2-dark;
        gain+=Math.min(105,Math.max(0,contrast));
      }
      let best=score[d],step=0;
      if(d>0&&score[d-1]-34>best){best=score[d-1]-34;step=-1}
      if(d+1<span&&score[d+1]-34>best){best=score[d+1]-34;step=1}
      next[d]=best+gain-1.8*Math.abs(off);
      path[x*span+d]=step;
    }
    [score,next]=[next,score];
  }
  const raw=new Float32Array(length);
  let pos=score.indexOf(Math.max(...score));
  for(let i=length-1;i>=0;i--){
    raw[i]=pos-radius;
    pos+=path[i*span+pos];
  }
  const smooth=new Float32Array(length);
  for(let i=0;i<length;i++){
    let s=0,n=0;
    for(let j=Math.max(0,i-4);j<=Math.min(length-1,i+4);j++){s+=raw[j];n++}
    smooth[i]=s/n;
  }
  return smooth;
}

// Estimate the paper level near each pixel with a local maximum. Subtract
// smooth lighting differences but retain light-on-dark ambiguity for review.
function background(p,w,h){
  const temp=new Uint8Array(w*h),bg=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let top=0;
    for(let j=Math.max(0,x-7);j<=Math.min(w-1,x+7);j++)top=Math.max(top,p[y*w+j]);
    temp[y*w+x]=top;
  }
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){
    let top=0;
    for(let j=Math.max(0,y-7);j<=Math.min(h-1,y+7);j++)top=Math.max(top,temp[j*w+x]);
    bg[y*w+x]=top;
  }
  return bg;
}

export function flatten({pixels,w,h,pad}){
  const dy=trace(pixels,w,h,pad,false),dx=trace(pixels,w,h,pad,true);
  const W=w-2*pad-10,H=h-2*pad-10,flat=new Uint8Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const u=x+pad+5,v=y+pad+5;
    const a=u+dx[v],b=v+dy[u],i=Math.floor(a),j=Math.floor(b);
    const l=a-i,t=b-j,k=j*w+i;
    flat[y*W+x]=Math.round((1-t)*(pixels[k]*(1-l)+pixels[k+1]*l)+
      t*(pixels[k+w]*(1-l)+pixels[k+w+1]*l));
  }
  const bg=background(flat,W,H),ink=new Uint8Array(W*H);
  for(let i=0;i<ink.length;i++)ink[i]=Math.max(0,Math.min(255,Math.round(280*(bg[i]-flat[i])/Math.max(70,bg[i]))));
  // Exclude residual printed rules only when they are attached to a cell
  // boundary. A stroke in the interior, including a possible sign, stays.
  const seen=new Uint8Array(ink.length);
  for(let start=0;start<ink.length;start++){
    const x=start%W,y=Math.floor(start/W);
    if((x>=4&&x<W-4&&y>=3&&y<H-3)||seen[start]||ink[start]<58)continue;
    const queue=[start];seen[start]=1;
    let l=x,r=x,t=y,b=y;
    for(let n=0;n<queue.length;n++){
      const k=queue[n],u=k%W,v=Math.floor(k/W);
      l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
      for(const next of [k-W,k+W,k-1,k+1]){
        if(ink[next]>=58&&!seen[next]&&Math.abs(next%W-u)<=1){
          seen[next]=1;queue.push(next);
        }
      }
    }
    if((b-t>H*.8&&(r<13||l>W-14))||(r-l>W*.25&&(b<11||t>H-12))){
      for(const k of queue)ink[k]=0;
    }
  }
  return {ink,w:W,h:H,dx,dy};
}

function similarity(ink,w,mark){
  const size=mark.bottom-mark.top+1;
  const width=mark.r-mark.l+1;
  const pixels=new Uint8Array(216);
  for(let y=0;y<18;y++)for(let x=0;x<12;x++){
    const row=mark.top+Math.floor((y+.5)*size/18);
    const col=mark.l+Math.floor((x+.5)*width/12);
    pixels[y*12+x]=Math.min(255,ink[row*w+col]*1.25);
  }
  const scores=new Array(10).fill(0);
  for(let n=0;n<refs.length;n++){
    const ref=refs[n];
    let a=0,b=0,c=0;
    for(let i=0;i<216;i++){
      a+=ref[i]*pixels[i];b+=ref[i]*ref[i];c+=pixels[i]*pixels[i];
    }
    scores[n%10]=Math.max(scores[n%10],a/Math.sqrt(Math.max(1,b*c)));
  }
  // Separate classifier trained on perturbed digits. Preserve cosine scores
  // for the original geometric cutoffs and never synthesize a number.
  let norm=0;
  for(const p of pixels)norm+=p*p;
  const logits=weights.map(row=>{
    let dot=0;
    for(let j=0;j<216;j++)dot+=row[j]*pixels[j];
    return dot/Math.sqrt(Math.max(1,norm));
  });
  const best=Math.max(...logits),winner=logits.indexOf(best);
  const margin=best-Math.max(...logits.filter((_,i)=>i!==winner));
  scores.verifier={winner,margin};
  return scores;
}
function segment({ink,w,h},threshold,allowEdge=false){
  const marks=[];
  let active=false;
  for(let x=0;x<w;x++){
    let top=h,bottom=0,count=0;
    for(let y=0;y<h;y++){
      if(ink[y*w+x]>=threshold){top=Math.min(top,y);bottom=y;count++}
    }
    if(count<3){active=false;continue}
    if(!active)marks.push({l:x,r:x,top,bottom});
    const mark=marks.at(-1);
    mark.top=Math.min(mark.top,top);mark.bottom=Math.max(mark.bottom,bottom);mark.r=x;
    active=true;
  }
  const parts=marks.filter(m=>m.r-m.l>=2&&m.bottom-m.top>=4);
  const heights=parts.map(m=>m.bottom-m.top+1).sort((a,b)=>a-b);
  const size=heights[Math.floor(heights.length*.65)];
  if(!size||size<14||size>h*.88)return null;
  const digits=parts.filter(m=>m.bottom-m.top+1>size*.60);
  if(!digits.length||digits.length>9)return null;
  for(const m of digits){
    const ratio=(m.r-m.l+1)/size,relative=(m.bottom-m.top+1)/size;
    if(ratio<.24||ratio>1.04||relative<.72||relative>1.28)return null;
    if(!allowEdge&&(m.l<=1||m.r>=w-2))return null;
  }
  if(marks.some(m=>m.r-m.l+1>.46*size&&m.bottom-m.top+1<.42*size))return null;
  const commas=parts.filter(m=>!digits.includes(m));
  if(commas.length!==Math.floor((digits.length-1)/3))return null;
  for(const c of commas){
    const right=digits.filter(d=>d.l>c.r);
    if(!right.length||right.length%3||c.bottom<right[0].bottom-size*.24)return null;
  }
  const scores=digits.map(d=>similarity(ink,w,d));
  return {digits,scores,size,parts};
}

function raster({ink,w},seg,compact){
  const {parts,digits,size}=seg,scale=compact?1.45:1;
  const margin=10,height=Math.ceil(size*1.55),width=parts.at(-1).r-parts[0].l+1;
  const canvas=document.createElement('canvas');
  canvas.width=width+margin*2;canvas.height=height+margin*2;
  const ctx=canvas.getContext('2d'),im=ctx.createImageData(canvas.width,canvas.height);
  im.data.fill(255);
  for(const part of parts){
    const digit=digits.includes(part);
    const base=digit?part.bottom:part.bottom-Math.round(size*.19);
    for(let x=part.l;x<=part.r;x++)for(let y=part.top;y<=part.bottom;y++){
      const dx=x-parts[0].l+margin,dy=Math.round(size*1.17)+y-base+margin;
      const offset=(dy*canvas.width+dx)*4;
      im.data.fill(255-(ink[y*w+x]-(compact?24:8))*(compact?1.55:1.18),offset,offset+3);
    }
  }
  ctx.putImageData(im,0,0);
  if(!compact)return canvas;
  const out=document.createElement('canvas');
  out.width=Math.ceil(canvas.width*scale);out.height=Math.ceil(canvas.height*scale);
  out.getContext('2d').drawImage(canvas,0,0,out.width,out.height);
  return out;
}

// Check the unthresholded image on either side of the proposed number. Glare
// can erase a thousands separator together with several much fainter digits.
function extraInk({ink,w,h},{digits,size}){
  const left=digits[0].l,right=digits.at(-1).r;
  const top=Math.max(1,Math.min(...digits.map(d=>d.top))-2);
  const bottom=Math.min(h-2,Math.max(...digits.map(d=>d.bottom))+2);
  let consecutive=0;
  for(let x=2;x<w-2;x++){
    if(x>=left-3&&x<=right+3){consecutive=0;continue}
    let strokes=0;
    for(let y=top;y<=bottom;y++)if(ink[y*w+x]>32)strokes++;
    if(strokes>=Math.max(4,size*.16))consecutive++;
    else consecutive=0;
    if(consecutive>=4)return true;
  }
  return false;
}

export async function checkCrease(raw,original,read){
  if(!raw.pixels)return original;
  const flat=flatten(raw);
  const primary=await readPrimary(raw,original,read,flat);
  if(primary!==null||original!==null)return primary;
  const recovered=await rescue(flat,read);
  if(recovered===null)return null;
  raw.recovered=true;
  return locateRead(raw,flat,recovered);
}

export async function rescue(flat,read){
  const seg=candidate(flat);
  if(!seg)return null;
  // Only use independent pixel renderings. Missing responses do not
  // count as evidence and a conflicting numeric read vetoes recovery.
  const variants=[
    ()=>lineImage(flat,seg,0),
    ()=>lineImage(seg.flat,seg,1),
    ()=>raster(flat,seg,false),
    ()=>raster(seg.flat,seg,true)
  ];
  let matches=0;
  for(let i=0;i<variants.length;i++){
    if(matches+variants.length-i<2)return null;
    const value=await read(variants[i]());
    if(value===null)continue;
    if(String(value)!==seg.text)return null;
    if(++matches===2)return value;
  }
  return null;
}
async function readPrimary(raw,original,read,flat){
  let seg=null;
  for(const level of [98,128,75,155,59,46,176]){
    seg=segment(flat,level);
    if(seg)break;
  }
  if(!seg){
    // A narrow leading digit may touch the grid. Edge evidence can veto a
    // truncated read, but must never create a replacement amount.
    if(original!==null){
      for(const level of [98,128,75]){
        const edge=segment(flat,level,true);
        if(!edge||edge.digits.length<=String(original).length)continue;
        const visible=edge.scores.map(row=>row.indexOf(Math.max(...row))).join('');
        if(edge.scores.every(row=>Math.max(...row)>=.8)&&
            (visible.endsWith(String(original))||visible.startsWith(String(original))))return null;
      }
    }
    return original;
  }
  const shape=seg.scores.map(row=>row.indexOf(Math.max(...row))).join('');
  const quality=Math.min(...seg.scores.map(row=>Math.max(...row)));
  // High-confidence disagreements are review-only. Two matching OCR
  // passes are still mandatory for any recovery.
  const disagrees=seg.scores.some((r,i)=>r.verifier.margin>.12&&r.verifier.winner!==Number(shape[i]));
  if(disagrees&&original!==null&&String(original)===shape)return null;
  if(original!==null){
    if(String(original)===shape)return original;
    if(quality<.79)return original;
    // Competing readings of the same length must be reviewed. A clipped
    // portion may be recovered only when all three fresh readings agree.
    if(shape.length===String(original).length){
      // A threshold can close a loop or remove part of a stroke. Keep the
      // two matching OCR reads only if a clean segmentation corroborates them.
      for(const level of [110,75,46,155]){
        const alt=segment(flat,level);
        if(!alt||extraInk(flat,alt)||alt.digits.length!==shape.length)continue;
        if(alt.scores.every((row,i)=>Math.max(...row)>=.82&&
            row.indexOf(Math.max(...row))===Number(String(original)[i])))return original;
      }
      return null;
    }
    if(shape.length<String(original).length)return original;
  }
  // A highlight may leave only a few strokes. Recovery requires an actual
  // grouping separator as an independent check of the order of magnitude.
  // Ordinary ungrouped amounts remain supported by the primary reader.
  if(disagrees||quality<.80||seg.parts.length===seg.digits.length||extraInk(flat,seg))return null;
  for(const level of [64,46,35]){
    const faint=segment(flat,level);
    if(faint&&faint.digits.length>seg.digits.length)return null;
  }
  const first=await read(raster(flat,seg,false));
  if(first===null||String(first)!==shape)return null;
  const second=await read(raster(flat,seg,true));
  if(first!==second)return null;
  return locateRead(raw,flat,first);
}
function locateRead(raw,flat,first){
  const {pad,map,l,t,w,h}=raw;
  const corners=[[pad,pad],[w-pad,pad],[pad,h-pad],[w-pad,h-pad]].map(
    ([x,y])=>map(l+(x-pad+flat.dx[y])/3,t+(y-pad+flat.dy[x])/3));
  const xs=corners.map(c=>c[0]/833),ys=corners.map(c=>c[1]/1177);
  raw.box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].map(v=>Math.round(v*10000));
  return raw.box.some(n=>n<0||n>10000)?null:first;
}
