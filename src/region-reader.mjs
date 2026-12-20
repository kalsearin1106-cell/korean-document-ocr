// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {textRegion} from './text-region.mjs';
import {lineTensor} from './line-input.mjs';
import {compileContext} from './context.mjs';
import * as optical from './optical-weights.mjs';
import {compileLineModel} from './line-network.mjs';
import {context} from './context-weights.mjs';

const sequence=compileContext(context,optical.alphabet);
const predict=compileLineModel(optical);
const grouped=/^[1-9]\d{0,2}(?:,\d{3}){1,2}$/;
const digits=s=>s.replaceAll(',','');

// The two heads share a visual backbone. Count each view at most once.
export function confirmRegion(samples,previous=[]){
  const votes=samples.filter(({line,word})=>line.margin>=1&&word.margin>=1&&line.text===word.text&&grouped.test(word.text));
  if(votes.length<3||!votes.some(p=>p.source==='raw')||!votes.some(p=>p.source==='corrected'))return null;
  const text=votes[0].word.text;
  if(votes.some(p=>p.word.text!==text))return null;
  const strong=votes.filter(({line,word})=>Math.min(line.margin,word.margin)>=2);
  if(strong.length<2)return null;
  const mismatch=p=>p&&p.margin>=.45&&p.text!==text&&p.text!==digits(text);
  if(samples.some(p=>mismatch(p.line)||mismatch(p.word)))return null;
  // Reject strong or repeated contradicting signals from the first pass.
  // An isolated weak digit alternative needs extra support on both inputs.
  const disputed=previous.filter(mismatch);
  if(disputed.length){
    if(disputed.length>1||disputed[0].margin>=2||!grouped.test(disputed[0].text))return null;
    if(strong.length<4||!['raw','corrected'].every(s=>strong.some(p=>p.source===s)))return null;
    if(previous.filter(p=>p&&p.margin>=1&&p.text===text).length<2)return null;
  }
  const best=strong.find(p=>p.source==='raw')??votes.find(p=>p.source==='raw');
  const {l,t,width,height}=best.box;
  return {value:Number(digits(text)),method:'crnn-ctc',votes:votes.length,
    evidence:{parts:best.parts,cellPixels:[l,t,width,height],strong:strong.length}};
}

export function regionViews(raw,corrected){
  const samples=[];
  for(const source of ['raw','corrected']){
    const input=source==='raw'?raw:corrected;
    for(const [level,sharpen,scale,h] of [[.38,.3,15,13],[.44,.75,17,13],[.48,.55,16,14],[.55,1,14,12]]){
      const crop=textRegion(input,level,sharpen);
      if(!crop)continue;
      const {region,box,parts}=crop;
      const w=Math.max(30,Math.min(106,Math.round(scale*box.width/box.height)));
      const {features,text,margin}=predict(lineTensor(region,box,w,h),true);
      samples.push({source,box,parts,line:{text,margin},word:sequence(features)});
    }
  }
  return samples;
}
export function recoverRegion(raw,corrected,previous){
  return confirmRegion(regionViews(raw,corrected),previous);
}
