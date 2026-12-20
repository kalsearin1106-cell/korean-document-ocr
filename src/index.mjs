// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {annualForms} from './annual.mjs';
import {correctCapture,shadowTilt} from './capture.mjs';
import {locateForm} from './photo-registration.mjs';
import {readFormCells,readAligned,lineRegion} from './form-photo.mjs';
export {locateForm,readFormCells};
export {inspectDocument} from './inspect.mjs';
export {auditDocuments} from './rules.mjs';
export {catalog,identify} from './structure.mjs';
export {readPdf} from './pdf.mjs';
export {statement,categories} from './statement.mjs';
export {completeScan,appendFormCells} from './form-photo.mjs';
export {readFormText,recoverCodes} from './form-text.mjs';

export async function createReader(base='./assets/') {
  const assets=new URL(base,document.baseURI).href;
  if(!assets.endsWith('/') || new URL(assets).origin!==location.origin)
    throw new Error('Expected a same-origin asset directory ending in /');
  const {default:T}=await import(assets+'tesseract.esm.min.js');
  const worker=await T.createWorker('kor+eng',1,{
    workerPath:assets+'worker.min.js',corePath:assets+'tesseract-core-lstm.wasm.js',
    langPath:assets,workerBlobURL:false,cacheMethod:'none'
  });
  let busy=false,closed=false;
  return {
    async read(canvas, {alignedKind,repair=true,deep=true,context=true}={}) {
      if(closed || busy) throw new Error('Reader unavailable');
      busy=true;
      try {
        if(alignedKind) return await readAligned(canvas,worker,T,{kind:alignedKind,near:()=>((x,y)=>[x,y])});
        const layout=locateForm(canvas);
        const first=layout?.heading?await readFormCells(canvas,worker,T,layout):null;
        if(repair&&annualForms[first?.kind]&&first.values[0]!=null&&shadowTilt(canvas)){
          const check=correctCapture(canvas);
          const other=locateForm(check.canvas);
          const confirmed=other?.heading&&other.kind===first.kind
            ?await readFormCells(check.canvas,worker,T,other):null;
          if(!confirmed||confirmed.conflict||confirmed.values[0]!==first.values[0])
            return {...first,values:[null],reads:[null],review:true};
          return {...first,review:true};
        }
        if(!repair||first?.conflict||first?.values.some(v=>v!==null)||
           canvas.width<420||canvas.width/canvas.height<.57||canvas.width/canvas.height>.86)return first;
        const fixed=correctCapture(canvas);
        const retry=locateForm(fixed.canvas);
        if(!retry?.heading||retry.hits<12||(layout&&layout.kind!==retry.kind))return first;
        const result=await readFormCells(fixed.canvas,worker,T,retry);
        if(!result||result.conflict)return first;
        // Glare can erase leading digits. At native resolution use the
        // corrected page only for alignment. Require the same amount from
        // unenhanced pixels in the original coordinate system.
        const rawLayout={...retry,near(x,y){
          const map=retry.near(x,y);
          return map?((u,v)=>fixed.originalPoint(...map(u,v))):null;
        }};
        // Below this page width the two alignments can share the same
        // aliased stroke. Repeated neural reads do not resolve that ambiguity.
        const enoughPixelsForLine=canvas.width>=550;
        async function fallback(raw){
          if(!annualForms[retry.kind]||raw?.conflict)return first;
          let sample,fit;
          if(canvas.width<=850){
            const {sampleCell,verifyPrint,verifyFold}=await import('./print-read.mjs');
            sample=sampleCell(canvas,rawLayout,annualForms[retry.kind].cell);
            fit=sample&&((result.values[0]==null&&verifyPrint(sample))||verifyFold(sample));
          }
          if(!fit&&deep&&enoughPixelsForLine){
            const reference=lineRegion(canvas,rawLayout);
            const enhanced=lineRegion(fixed.canvas,retry);
            if(reference&&enhanced){
              const {readLine}=await import('./line-reader.mjs');
              const neural=await readLine(reference,enhanced,context);
              if(neural&&[result,raw].every(r=>r?.values[0]==null||r.values[0]===neural.value)){
                const item={first:neural.value,second:null,box:reference.box,recovered:true,
                  method:neural.method,votes:neural.votes};
                if(neural.evidence)item.evidence=neural.evidence;
                return {...result,reads:[item],values:[neural.value],repaired:true,review:true};
              }
            }
          }
          if([result,raw].some(r=>r?.values[0]!=null&&r.values[0]!==fit?.value))return first;
          if(fit){
            const {left,top,w,h}=sample;
            const box=[left/canvas.width,top/canvas.height,(left+w)/canvas.width,(top+h)/canvas.height]
              .map(n=>Math.round(n*10000));
            const item={first:fit.value,second:null,box,recovered:true,method:fit.method||'print',loss:fit.loss,gap:fit.gap};
            return {...result,reads:[item],values:[fit.value],repaired:true,review:true};
          }
          return first??{...result,reads:[null],values:[null],review:true};
        }
        if(result.values.every(v=>v===null)&&annualForms[retry.kind])return await fallback(null);
        if(enoughPixelsForLine){
          if(!result.values.some(v=>v!==null))return first;
          const raw=await readFormCells(canvas,worker,T,rawLayout);
          if(!raw||raw.conflict||raw.values.some((v,i)=>v!==result.values[i]))return await fallback(raw);
          return {...raw,repaired:true,review:true};
        }
        function remap(item){
          if(!item)return;
          for(const key of ['box','context_box','heading_box'])if(item[key])item[key]=fixed.originalBox(item[key]);
          item.national?.forEach(remap);
        }
        result.reads.forEach(remap);
        return {...result,repaired:true,review:true};
      } finally {busy=false}
    },
    async text(canvas){
      if(closed||busy)throw new Error('Reader unavailable');
      busy=true;
      try{return (await worker.recognize(canvas)).data.text}
      finally{busy=false}
    },
    async close(){closed=true;await worker.terminate()}
  };
}
