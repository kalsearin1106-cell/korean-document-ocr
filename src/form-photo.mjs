// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {locateForm} from './photo-registration.mjs';
import {checkCrease,flatten} from './photo-crease.mjs';

// Edges of printed cells in the blank forms, measured at 833 x 1177.
import {annualForms} from './annual.mjs';
const cells={
  ...Object.fromEntries(Object.entries(annualForms).map(([k,f])=>[k,[f.cell]])),
  prior:[[240,576,332,598],[351,861,466,883],[466,861,592,883]],
  medical:[[665,384,751,402]],education:[[620,571,754,601]],
  donation:[[690,675,781,703]],declaration:[[484,128,573,153]]
};
function sheet(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;return el;
}
function straighten(canvas,registration,[l,t,r,b],raw){
  const map=registration.near((l+r)/2,(t+b)/2);
  if(!map)return null;
  const sx=canvas.width/833,sy=canvas.height/1177;
  const [x,y]=map(l,t),[u,v]=map(l+1,t),[p,q]=map(l,t+1);
  const a=u-x,c=p-x,d=q-y,f=v-y,scale=3/(a*d-c*f),pad=21;
  const w=(r-l)*3+2*pad,h=(b-t)*3+2*pad;
  const rect=sheet(w,h),ctx=rect.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  ctx.setTransform(scale*d/sx,-scale*f/sx,-scale*c/sy,scale*a/sy,
    pad-scale*(d*x-c*y),pad+scale*(f*x-a*y));
  ctx.drawImage(canvas,0,0);
  const data=ctx.getImageData(0,0,w,h).data;
  const grey=new Uint8Array(w*h);
  for(let i=0;i<grey.length;i++)grey[i]=data[i*4+1];
  Object.assign(raw,{pixels:grey,w,h,pad,map,l,t});
  function edge(start,horizontal){
    let best=22,pos=start;
    for(let n=start-16;n<=start+16;n++){
      let score=0,size=horizontal?w:h;
      for(let j=pad+9;j<size-pad-9;j++){
        const i=horizontal?n*w+j:j*w+n,k=horizontal?w:1;
        score+=Math.max(0,(grey[i-5*k]+grey[i+5*k])/2-grey[i]);
      }
      score=score/(size-2*pad-18)-.7*Math.abs(n-start);
      if(score>best){pos=n;best=score}
    }
    return pos;
  }
  const left=edge(pad,false)+5,right=edge(w-pad,false)-5;
  const top=edge(pad,true)+4,bottom=edge(h-pad,true)-4;
  if(right-left<90||bottom-top<28)return null;
  const hist=new Uint32Array(256);
  for(let j=top;j<bottom;j++)for(let i=left;i<right;i++)hist[grey[j*w+i]]++;
  function quantile(n){
    let sum=0;
    for(let i=0;i<256;i++)if((sum+=hist[i])>=n*(bottom-top)*(right-left))return i;
    return 255;
  }
  const black=quantile(registration.kind==='retire' ? .006 : .025),white=quantile(.82);
  if(white-black<36)return null;
  const corners=[[left,top],[left,bottom],[right,top],[right,bottom]].map(
    ([i,j])=>map(l+(i-pad)/3,t+(j-pad)/3));
  const xs=corners.map(c=>c[0]/833),ys=corners.map(c=>c[1]/1177);
  const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].map(n=>Math.round(n*10000));
  if(box.some(n=>n<0||n>10000))return null;
  // Check against ink geometry independently of the language model. A missing
  // leading digit can give two identical but incorrect Tesseract results.
  const bg=[];
  for(let i=left;i<right;i++){
    const column=[];
    for(let j=top;j<bottom;j++)column.push(grey[j*w+i]);
    column.sort((a,b)=>a-b);
    bg[i]=column[Math.floor(column.length*.87)];
  }
  function segment(level){
    const runs=[];
    let active=false;
    for(let i=left;i<right;i++){
      let start=bottom,end=0,count=0;
      for(let j=top;j<bottom;j++){
        if(grey[j*w+i]<bg[i]*level){
          start=Math.min(start,j);end=j;count++;
        }
      }
      if(count>=3){
        if(!active)runs.push({l:i,r:i,t:start,b:end});
        const run=runs.at(-1);
        run.r=i;run.t=Math.min(run.t,start);run.b=Math.max(run.b,end);
        active=true;
      }else active=false;
    }
    const marks=runs.filter(g=>g.r-g.l>=2&&g.b-g.t>=5);
    const heights=marks.map(m=>m.b-m.t+1).sort((a,b)=>a-b);
    const size=heights[Math.floor(heights.length*.65)]||0;
    const digits=marks.filter(g=>g.b-g.t+1>size*.60);
    const widths=digits.map(g=>g.r-g.l+1);
    const ratio=widths.map(n=>Math.round(n/size*100));
    const height=digits.map(g=>g.b-g.t+1);
    if(!digits.length||digits.length>9||size<13||Math.min(...ratio)<26||Math.max(...ratio)>100||
        Math.max(...height)>1.4*Math.min(...height))return null;
    // Do not strip a possible minus sign or a clipped leading digit.
    if(runs.some(g=>g.r-g.l+1>size*.45&&g.b-g.t+1<size*.40)||
       digits[0].l<=left+1||digits.at(-1).r>=right-1)return null;
    return {digits,size};
  }
  const ink=segment(.67)||segment(.55)||segment(.78)||segment(.45);
  if(!ink)return null;
  const {digits,size}=ink;
  function crop(retry){
    const inset=retry===1?2:0,W=right-left-2*inset,H=bottom-top-2*inset;
    const el=sheet(W,H),cx=el.getContext('2d'),image=cx.createImageData(W,H);
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const offset=4*(j*W+i);
      const x=i+left+inset,pixel=grey[(j+top+inset)*w+x];
      const value=retry===2?1-(bg[x]-pixel)/Math.max(25,bg[x]*.69):(pixel-black)/(white-black);
      image.data.fill(retry?350*value-48:255*value,offset,offset+3);
      image.data[offset+3]=255;
    }
    cx.putImageData(image,0,0);
    const z=retry===1?1.35:1,out=sheet(Math.round(W*z)+24,Math.round(H*z)+24),o=out.getContext('2d');
    o.fillStyle='#fff';o.fillRect(0,0,out.width,out.height);
    if(retry>=2){
      const l=digits[0].l-left,r=digits.at(-1).r-left;
      const t=Math.min(...digits.map(g=>g.t))-top,b=Math.max(...digits.map(g=>g.b))-top;
      const w=r-l+1,h=Math.min(H-t,b-t+1+Math.round(size*.23));
      const scale=retry===2?1.6:1.15;
      out.width=Math.ceil(w*scale)+32;out.height=Math.ceil(h*scale)+32;
      o.fillStyle='#fff';o.fillRect(0,0,out.width,out.height);
      o.drawImage(el,l,t,w,h,16,16,w*scale,h*scale);
    }else o.drawImage(el,12,12,out.width-24,out.height-24);
    return out;
  }
  return {crop,box,count:digits.length};
}
// A number straddling a rule can leave a perfectly legible prefix in the
// amount column. Check vertical contrast on both sides of the divider.
// Ignore the solid vertical rule itself and the top/bottom horizontal rules.
export function crossesDivider({pixels,w,h,pad}){
  if(!pixels)return false;
  function ink(x){
    let min=255,max=0;
    for(let y=pad+7;y<h-pad-7;y++){
      const v=pixels[y*w+x];
      min=Math.min(min,v);max=Math.max(max,v);
    }
    return max-min>65;
  }
  const edge=w-pad;
  const columns=(a,b)=>Array.from({length:b-a},(_,i)=>ink(edge+a+i)).filter(Boolean).length;
  return columns(-15,-3)>=3 && columns(4,16)>=3;
}

// Use the same registered boundaries as the legacy reader. No OCR values
// or template-specific reference amounts enter the line model.
export function lineRegion(canvas,form){
  if(!form?.heading||form.hits<12||!annualForms[form.kind])return null;
  const raw={};
  straighten(canvas,form,cells[form.kind][0],raw);
  if(!raw.pixels||form.kind==='insurance'&&crossesDivider(raw))return null;
  const {pad,map,l,t,w,h}=raw;
  const points=[pad,w-pad].flatMap(x=>[pad,h-pad].map(y=>map(l+(x-pad)/3,t+(y-pad)/3)));
  const xs=points.map(p=>p[0]/833),ys=points.map(p=>p[1]/1177);
  const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].map(v=>Math.round(v*10000));
  if(box.some(v=>!Number.isFinite(v)||v<0||v>10000))return null;
  return {...flatten(raw),box};
}

export async function readFormCells(canvas,worker,T,form=locateForm(canvas)){
  // Weak registration can silently lose the first digit at the edge of the cell.
  if(!form||form.hits<8)return null;
  return readAligned(canvas,worker,T,form);
}

// For trusted fixed-layout inputs only. No automatic identification here.
export async function readAligned(canvas,worker,T,form){
  const reads=[],values=[];
  let conflict=false;
  async function read(el){
    const data=(await worker.recognize(el)).data;
    const s=data.text.trim();
    return /^(?:0|[1-9]\d{0,8}|[1-9]\d{0,2}(?:,\d{3}){1,2})$/.test(s)?+s.replaceAll(',',''):null;
  }
  try{
    await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_LINE,tessedit_char_whitelist:'0123456789,'});
    async function originalRead(region){
      if(!region)return null;
      const attempts=[];
      for(const variant of [0,2,1,3]){
        const n=await read(region.crop(variant));
        if(n!==null){
          if(String(n).length!==region.count||attempts.some(v=>v!==n))return null;
          attempts.push(n);
        }
        if(variant===1&&attempts.length!==1)break;
      }
      if(attempts.length<2)return null;
      return attempts[0];
    }
    async function inspect(coords){
      const raw={};
      const region=straighten(canvas,form,coords,raw);
      if(form.kind==='insurance'&&crossesDivider(raw))return null;
      const original=await originalRead(region);
      const value=await checkCrease(raw,original,read);
      if(value===null)return null;
      const result={first:value,second:value,box:original===value?region.box:raw.box};
      if(raw.recovered)result.recovered=true;
      if(form.kind==='prior'){
        const [,t,,b]=coords, map=form.near(400,t);
        if(map){
          const span=(top,bottom)=>{
            const points=[41,713].flatMap(x=>[top,bottom].map(y=>map(x,y)));
            const xs=points.map(p=>p[0]/833),ys=points.map(p=>p[1]/1177);
            return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
              .map(n=>Math.round(10000*Math.max(0,Math.min(1,n))));
          };
          result.context_box=span(t-3,b+2);
          result.heading_box=t<800?span(312,339):span(837,862);
        }
      }
      return result;
    }
    for(const coords of cells[form.kind]){
      const result=await inspect(coords);
      reads.push(result);
      values.push(result?.first??null);
    }
    if(form.kind==='prior'&&reads[0]){
      // An aggregate that conflicts with the employer column needs review.
      const total=await inspect([622,576,714,598]);
      if(total&&total.first!==values[0]){
        conflict=true;
        values[0]=reads[0]=null;
      }
    }
    if(form.kind==='declaration'&&reads[0]){
      // The total includes other public pensions. Verify both national pension
      // rows separately before offering a national pension amount.
      const previous=await inspect([484,60,573,78]);
      const current=await inspect([484,78,573,95]);
      if(previous&&current&&previous.first+current.first===values[0]){
        reads[0].national=[previous,current];
      }
    }
  }finally{
    await worker.setParameters({tessedit_pageseg_mode:T.PSM.SINGLE_BLOCK,tessedit_char_whitelist:''});
  }
  const review=reads.some(item=>item?.recovered||item?.national?.some(row=>row.recovered));
  return {kind:form.kind,hits:form.hits,values,reads,conflict,review};
}

// Optional second pass for scanned pages. Each scale must independently
// identify the heading, agree on visible fields and locate the same cell.
export async function completeScan(primary,layout,atResolution){
  if(!primary||primary.conflict||!layout.heading||!primary.reads.includes(null))return primary;
  if(primary.kind==='prior'&&!layout.revision)return primary;
  const pending=primary.reads.map((item,i)=>item===null?i:-1).filter(i=>i>=0);
  let first;
  for(const size of [1684,2048]){
    const result=await atResolution(size);
    if(!result||result.conflict||result.kind!==primary.kind||
       result.values.some((v,i)=>v!==null&&primary.values[i]!==null&&v!==primary.values[i]))return primary;
    if(!first){
      if(!pending.some(i=>result.reads[i]))return primary;
      first=result;
      continue;
    }
    if(result.values.some((v,i)=>v!==null&&first.values[i]!==null&&v!==first.values[i]))return primary;
    for(const i of pending){
      const a=first.reads[i],b=result.reads[i];
      if(!a||!b||a.first!==a.second||a.first!==b.first||a.first!==b.second)continue;
      if(a.box.some((v,j)=>Math.abs(v-b.box[j])>40))continue;
      if(Boolean(a.national)!==Boolean(b.national)||
         a.national?.some((row,j)=>row.first!==b.national[j]?.first))continue;
      if(a.recovered||b.recovered)primary.review=true;
      primary.reads[i]=b;
      primary.values[i]=b.first;
    }
  }
  return primary;
}
// Preserve the extracted lines for the existing identity, year and duplicate
// checks. Registration alone cannot establish who submitted a receipt.
const titles={
  ...Object.fromEntries(Object.entries(annualForms).map(([k,f])=>[k,f.title.replaceAll(' ','')])),
  prior:'원천징수영수증',declaration:'공제신고서',donation:'기부금영수증',
  medical:'진료비계산서',education:'교육비납입'
};
export function appendFormCells(text,detail,form,layout=null,page=1){
  if(!form||detail.length>60)return text;
  const {kind,reads}=form;
  const compact=text.replace(/\s+/g,'');
  const printed=layout?.kind===kind&&layout.heading;
  if(!printed&&!compact.includes(titles[kind]))return text;
  const lines=text.split('\n');
  const head=lines.slice(0,12).join('').replace(/\s+/g,'');
  if(Object.entries(titles).some(([k,title])=>k!==kind&&head.includes(title))||/급여대장|임금대장/.test(head))return text;
  // Use a verified printed heading or an unambiguous title from the transcript.
  if(!lines.slice(0,8).join('').replace(/\s+/g,'').includes(titles[kind])){
    if(!printed&&kind!=='prior'&&kind!=='declaration')return text;
    lines.unshift(({prior:'근로소득 원천징수영수증',education:'교육비납입증명서'})[kind]||titles[kind]);
    for(const item of detail)if(item.page===page)item.line++;
  }
  function add(label,read,extra={}){
    if(!read)return;
    // Single-source review candidates cannot be appended as corroborated text.
    if(read.second==null)return;
    const {first,second,box}=read;
    const key=label+': ';
    // Keep a previous grid result, including its obstruction flags. A conflict
    // must be resolved by the caller.
    if(detail.some(d=>d.page===page&&d.heading_box&&d.second.startsWith(key)&&
       (d.obstructed||[key+first,key].includes(lines[d.line-1]?.replaceAll(',','')))))return;
    lines.push(key+first);
    detail.push({page,line:lines.length,box,second:key+second,photo_field:label,context_box:read.context_box,heading_box:read.heading_box,...extra});
  }
  if(kind==='prior'){
    if(!compact.includes('종전근무지')||(!(printed&&layout.revision)&&
        !(compact.includes('제24호서식(1)')&&compact.includes('2026.3.20'))))return lines.join('\n');
    ['총급여','결정소득세','결정지방소득세'].forEach((label,i)=>add(label,reads[i]));
  }else if(annualForms[kind])add(annualForms[kind].label,reads[0]);
  else if(kind==='medical')add('환자납부액',reads[0]);
  else if(kind==='donation')add('기부금첫행금액',reads[0]);
  else if(kind==='education')add('교육비공제대상합계',reads[0]);
  else if(kind==='declaration'&&reads[0]){
    const rows=reads[0].national;
    if(rows){
      const [a,b]=rows.map(r=>r.box);
      add('국민연금보험료',reads[0],{context_box:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),
        Math.max(a[2],b[2]),Math.max(a[3],b[3])]});
    }else add('연금보험료계',reads[0]);
  }
  return lines.join('\n');
}
