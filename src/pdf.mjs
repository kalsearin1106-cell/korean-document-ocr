// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {inspectDocument} from './inspect.mjs';
import {statement} from './statement.mjs';
function linesOf(items){
  const rows=[];
  for(const i of items.filter(i=>i.str?.trim()).sort((a,b)=>b.transform[5]-a.transform[5])){
    const [,,,,x,y]=i.transform;
    if(!rows.length||Math.abs(rows.at(-1).y-y)>2)rows.push({y,items:[]});
    rows.at(-1).items.push({x,str:i.str});
  }
  return rows.map(r=>r.items.sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ')).join('\n');
}
export async function readPdf(data,{reader,getReader,onPage=()=>{},preview}={}){
  const pdf=await import('../assets/pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc=new URL('../assets/pdf.worker.min.mjs',import.meta.url).href;
  const task=pdf.getDocument({data,isEvalSupported:false,useSystemFonts:false,stopAtErrors:true});
  const pages=[];
  let owned;
  try{
    const doc=await task.promise;
    if(doc.numPages>100)throw Error('100쪽 이하의 PDF를 선택하세요.');
    for(let i=1;i<=doc.numPages;i++){
      let page;
      try{
        page=await doc.getPage(i);
        let text='',tokens=[];
        try{
          const {items}=await page.getTextContent();
          text=linesOf(items);
          const v=page.getViewport({scale:1});
          tokens=items.filter(i=>i.str?.trim()).map(i=>{
            const [x,y]=v.convertToViewportPoint(...i.transform.slice(4));
            return {text:i.str,x:(x+i.width/2)*596/v.width,y:(y-i.height*.35)*842/v.height};
          });
        }
        catch{ /* use page raster when the text stream cannot be decoded */ }
        let result=statement(text),source='text';
        if(!result||i===1&&preview){
          const base=page.getViewport({scale:1});
          const viewport=page.getViewport({scale:Math.min(3,2500/Math.max(base.width,base.height))});
          const canvas=i===1&&preview?preview:document.createElement('canvas');
          canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
          await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
          if(!result){
            source='image';
            result=await inspectDocument(canvas,{text,tokens,tryStatement:true,getReader:async()=>{
              if(!reader)reader=getReader?await getReader():owned=await (await import('./index.mjs')).createReader();
              return reader;
            }});
          }
        }
        const entry={page:i,source,...(result||{status:'review',reason:'서식 또는 텍스트 확인'})};
        pages.push(entry);
      }catch{
        pages.push({page:i,status:'review',reason:'페이지 판독 오류 · 원본 확인'});
      }finally{page?.cleanup()}
      onPage(pages.at(-1));
    }
    return pages;
  }finally{try{await owned?.close()}finally{await task.destroy()}}
}
