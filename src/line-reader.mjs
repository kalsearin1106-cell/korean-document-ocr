// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {predictLine} from './line-input.mjs';
import {compileLineModel} from './line-network.mjs';

let model;
const grouped=/^[1-9]\d{0,2}(?:,\d{3}){1,2}$/;
// Logit gaps are evidence for rejection, not calibrated probabilities.
// Refuse conflicts, including strong reads that dropped a separator.
export function agree(predictions){
  const votes=predictions.filter(p=>p&&p.margin>=1);
  if(votes.length<3||!votes.some(p=>p.source==='raw')||!votes.some(p=>p.source==='corrected'))return null;
  const text=votes[0].text;
  if(!grouped.test(text)||votes.some(p=>p.text!==text))return null;
  if(predictions.some(p=>p&&p.margin>=.45&&p.text.replaceAll(',','')!==text.replaceAll(',','')))return null;
  if(votes.filter(p=>p.margin>=2).length<2)return null;
  return {value:Number(text.replaceAll(',','')),votes:votes.length,method:'cnn-ctc'};
}
export async function readLine(raw,corrected,context=true){
  if(!raw||!corrected)return null;
  model??=compileLineModel(await import('./line-weights.mjs'));
  const views=[[raw,.36,15,13],[corrected,.38,16,14],[raw,.48,14,12],
    [corrected,.48,14,13],[raw,.55,16,14],[corrected,.55,15,13]];
  const previous=views.map(([region,level,scale,h])=>{
    const result=predictLine(region,model,level,scale,h);
    return result&&{...result,source:region===raw?'raw':'corrected'};
  });
  const sure=agree(previous);
  if(sure||!context)return sure;
  const {recoverRegion}=await import('./region-reader.mjs');
  return recoverRegion(raw,corrected,previous);
}
