// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {identify,align,catalog} from './structure.mjs';
import {zones,labeled,nativeCells,parseValue} from './rules.mjs';
import {annualForms} from './annual.mjs';
import {statement} from './statement.mjs';

const legacy=new Set([...Object.keys(annualForms),'prior','declaration','medical','donation','education']);
// Search around the expected cell for continuous printed dividers.
function crop(page,[,x,y,w,h],scale){
 const sx=page.width/596,sy=page.height/842;
 const width=Math.ceil(w*sx*1.35),height=Math.ceil(h*sy*1.45);
 const left=Math.round(x*sx-width/2),top=Math.round(y*sy-height/2);
 const data=page.getContext('2d').getImageData(left,top,width,height).data;
 function edge(vertical,sign,fallback){
   const n=vertical?width:height,m=vertical?height:width;
   for(let j=Math.floor(n*.19);j<n/2;j++){
     const index=Math.floor(n/2)+j*sign;
     let hits=0;
     for(let i=Math.floor(m*.22);i<m*.78;i++)
       if(data[4*(vertical?i*width+index:index*width+i)]<160)hits++;
     if(hits>m*.49)return Math.max(2,j-2);
   }
   return fallback;
 }
 const l=edge(true,-1,w*sx/2),r=edge(true,1,w*sx/2),t=edge(false,-1,h*sy/2),b=edge(false,1,h*sy/2);
 const c=document.createElement('canvas');
 c.width=Math.ceil((l+r)*scale)+16;c.height=Math.ceil((t+b)*scale)+16;
 const ctx=c.getContext('2d');
 ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
 ctx.drawImage(page,x*sx-l,y*sy-t,l+r,t+b,8,8,c.width-16,c.height-16);
 return c;
}
async function cells(reader,page,kind,metadataOnly=false){
 const fields=[];
 for(const zone of zones[kind]||[]){
   const [name,,,,,type='amount']=zone;
   if(metadataOnly&&type==='amount')continue;
   const first=(await reader.text(crop(page,zone,2))).trim();
   if(type==='amount'&&!/^[1-9]\d{0,2}(,\d{3}){1,3}$/.test(first))continue;
   const value=parseValue(first,type);
   if(value!==null&&first===(await reader.text(crop(page,zone,3))).trim())
     fields.push({name,type,value,source:'scan'});
 }
 return fields;
}
export async function inspectDocument(canvas,{getReader,reader,text='',tokens=[],tryStatement=false}={}){
 const match=identify(canvas);
 const native=match&&tokens.length&&text.trim().length>25;
 const kind=match?.kind;
 const issues=[];
 let photo=null,entries=[];
 if(native)entries=nativeCells(kind,tokens);
 if(!native||!entries.length&&legacy.has(kind)){
   reader??=await getReader();
   if(!match||legacy.has(kind))photo=await reader.read(canvas);
   if(photo&&kind&&photo.kind!==kind)return {kind,title:match.title,values:[],status:'review',reason:'서식 판별 불일치'};
   if(!photo&&!match){
     if(!tryStatement)return null;
     const result=statement(await reader.text(canvas));
     if(result&&result.status==='read')Object.assign(result,{status:'review',reason:'스캔 원본 대조'});
     return result;
   }
   if(photo){
     const names=zones[photo.kind]?.filter(z=>!z[5])||[];
     photo.values.forEach((value,i)=>{
       if(value!=null)entries.push({name:names[i]?.[0]||'금액 '+(i+1),type:'amount',value,source:photo.reads?.[i]?.method||'photo'});
     });
     if(photo.conflict)issues.push('금액 불일치');
     if(photo.review||photo.values.includes(null))issues.push('원본 확인');
   }
   if(match&&!native){
     const aligned=align(canvas,match);
     entries.push(...await cells(reader,aligned,kind,legacy.has(kind)));
     // A single full-page OCR pass must never fill an empty monetary cell.
     if(!legacy.has(kind)&&!zones[kind]?.some(z=>!z[5]))text=await reader.text(aligned);
   }
 }
 const tags=labeled(text);
 issues.push(...tags.issues);
 const hasTableAmount=entries.some(e=>e.type==='amount');
 for(const item of tags.fields){
   const other=entries.find(e=>e.name===item.name);
   if(other&&other.value!==item.value)issues.push(item.name+' 판독 불일치');
   else if(!other&&!((!native||legacy.has(kind)||hasTableAmount)&&item.type==='amount'))entries.push(item);
 }
 const actual=kind||photo.kind;
 const values=photo?.values??entries.filter(e=>e.type==='amount').map(e=>e.value);
 if(actual==='title')issues.push('구서식 확인');
 if(!legacy.has(actual)||native||!photo)issues.push(entries.length?'추출 후보 · 원본 확인':'서식만 확인');
 return {kind:actual,title:catalog[actual],year:tags.year,entries,values,issues,
   status:issues.length?'review':'read',reason:issues.join(' · '),source:native?'text':'image'};
}
