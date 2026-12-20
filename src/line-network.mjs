// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// CPU inference for the fused CNN exported by tools/train_line.py. No eval,
// third-party inference runtime, storage or external model host.
export function floats(s){
  const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const view=new DataView(bytes.buffer);
  return Float32Array.from({length:bytes.length/4},(_,i)=>view.getFloat32(i*4,true));
}
export function compileLineModel({alphabet,layers}){
  const network=layers.map(([[out,channels,kh,kw],encoded,bias],index)=>{
    const src=floats(encoded),weights=new Float32Array(src.length);
    if(src.length!==out*channels*kh*kw)throw Error('Invalid line weights');
    for(let o=0;o<out;o++)for(let i=0;i<channels;i++)for(let k=0;k<kh*kw;k++)
      weights[((o*kh*kw+k)*channels)+i]=src[(o*channels+i)*kh*kw+k];
    return {out,channels,kh,kw,weights,bias:floats(bias),pw:index<2?2:1,ph:index<4?2:1};
  });
  return (input,withFeatures=false)=>{
    let features;
    let w=112,h=16,a=input;
    for(const {out,channels,kh,kw,weights,bias,pw,ph} of network){
      if(withFeatures&&kw===1)features=a;
      if(a.length!==w*h*channels)throw Error('Invalid line tensor');
      const stride=(w+kw-1)*channels,row=w*channels;
      const padded=new Float32Array(stride*(h+kh-1));
      for(let y=0;y<h;y++)padded.set(a.subarray(y*row,(y+1)*row),
        (y+(kh>>1))*stride+(kw>>1)*channels);
      const b=new Float32Array(w*h*out/(ph*pw)),span=kw*channels;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const start=y*stride+x*channels,base=(Math.floor(y/ph)*(w/pw)+Math.floor(x/pw))*out;
        for(let o=0;o<out;o++){
          let sum=bias[o],k=o*kh*span;
          for(let v=0;v<kh;v++){
            let j=start+v*stride;
            const end=j+span;
            while(j<end)sum+=padded[j++]*weights[k++];
          }
          // Only the output layer uses signed logits.
          if(kw===1||sum>b[base+o])b[base+o]=sum;
        }
      }
      w/=pw;h/=ph;a=b;
    }
    const result=decode(a,alphabet);
    return withFeatures?{...result,features}:result;
  };
}
export function decode(logits,alphabet){
  const n=alphabet.length;
  let text='',previous=0;
  const margins=[];
  for(let t=0;t<logits.length;t+=n){
    let top=-Infinity,next=-Infinity,idx=0;
    for(let j=0;j<n;j++){
      const v=logits[t+j];
      if(v>top){next=top;top=v;idx=j}
      else if(v>next)next=v;
    }
    if(idx){
      if(previous!==idx){text+=alphabet[idx];margins.push(top-next)}
      else margins[margins.length-1]=Math.max(margins.at(-1),top-next);
    }
    previous=idx;
  }
  return {text,margin:text?Math.min(...margins):0};
}
