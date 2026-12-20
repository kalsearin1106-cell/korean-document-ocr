// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// PyTorch gate order for a single bidirectional LSTM layer: i, f, g, o.
import {floats,decode} from './line-network.mjs';
const sigmoid=x=>1/(1+Math.exp(-x));

export function compileContext({hidden,directions,weight,bias},alphabet){
  const projection=floats(weight),offset=floats(bias);
  const params=directions.map(d=>d.map(floats));
  if(hidden!==48||params.length!==2||projection.length!==2*hidden*alphabet.length||
     offset.length!==alphabet.length||params.some(([wi,wh,b])=>
       wi.length!==4*hidden*64||wh.length!==4*hidden*hidden||b.length!==4*hidden))
    throw Error('Invalid context network');
  return features=>{
    const steps=features.length/64;
    if(steps!==28)throw Error('Invalid feature length');
    const joined=new Float32Array(steps*hidden*2);
    for(const [direction,[wi,wh,b]] of params.entries()){
      const gates=new Float32Array(4*hidden);
      const h=new Float32Array(hidden),c=new Float32Array(hidden);
      for(let k=0;k<steps;k++){
        const t=direction?steps-1-k:k;
        for(let i=0;i<gates.length;i++){
          let sum=b[i];
          for(let j=0;j<64;j++)sum+=wi[i*64+j]*features[t*64+j];
          for(let j=0;j<hidden;j++)sum+=wh[i*hidden+j]*h[j];
          gates[i]=sum;
        }
        for(let j=0;j<hidden;j++){
          c[j]=sigmoid(gates[j+hidden])*c[j]+sigmoid(gates[j])*Math.tanh(gates[j+2*hidden]);
          h[j]=sigmoid(gates[j+3*hidden])*Math.tanh(c[j]);
          joined[(t*2+direction)*hidden+j]=h[j];
        }
      }
    }
    const logits=new Float32Array(steps*alphabet.length);
    for(let t=0;t<steps;t++)for(let i=0;i<alphabet.length;i++){
      let sum=offset[i];
      for(let j=0;j<hidden*2;j++)sum+=joined[t*hidden*2+j]*projection[i*hidden*2+j];
      logits[t*alphabet.length+i]=sum;
    }
    return decode(logits,alphabet);
  };
}
