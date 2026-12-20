// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// A local, deterministic region detector, not the CRAFT model. It runs only
// within a cell whose printed form has already been identified.
function quantile(hist,n){
  for(let i=0;i<256;i++)if((n-=hist[i])<=0)return i;
  return 255;
}

function components(ink,w,h,threshold){
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h),parts=[];
  for(let i=0;i<ink.length;i++){
    if(seen[i]||ink[i]<threshold)continue;
    let l=i%w,r=l,t=Math.floor(i/w),b=t,count=1;
    queue[0]=i;seen[i]=1;
    for(let k=0;k<count;k++){
      const j=queue[k],x=j%w,y=Math.floor(j/w);
      l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
      for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++)
        for(let u=Math.max(0,x-1);u<=Math.min(w-1,x+1);u++){
          const at=v*w+u;
          if(!seen[at]&&ink[at]>=threshold){seen[at]=1;queue[count++]=at}
        }
    }
    if(count<5)continue;
    const width=r-l+1,height=b-t+1;
    // Continuous printed dividers or horizontal traces on the rim only.
    if(height>=h*.78&&width<=Math.max(5,h*.09)||width>=w*.2&&height<=6&&(t<=4||b>=h-5))continue;
    if(count>=9&&width>=2&&height>=2)parts.push({l,r,t,b,count,width,height});
  }
  return parts;
}

export function textRegion(input,level=.43,sharpen=.55){
  if(!input)return null;
  const {ink,w,h}=input;
  if(ink.length!==w*h||h<12||w<26)return null;
  const hist=new Uint32Array(256);
  for(const p of ink)hist[p]++;
  const base=quantile(hist,w*h*.52),peak=quantile(hist,w*h-Math.max(15,w*h*.001));
  if(peak-base<58)return null;
  const out=new Uint8ClampedArray(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x;
    const near=(ink[y*w+Math.max(0,x-3)]+ink[y*w+Math.min(w-1,x+3)]+
      ink[Math.max(0,y-3)*w+x]+ink[Math.min(h-1,y+3)*w+x])/4;
    out[i]=255*(ink[i]-base+sharpen*(ink[i]-near))/(peak-base);
  }
  const parts=components(out,w,h,Math.round(level*255));
  if(!parts.length)return null;
  const main=parts.reduce((a,b)=>a.count>b.count?a:b);
  if(main.height<11||main.count<28)return null;
  const mid=(main.t+main.b)/2;
  // Link neighboring regions using their vertical overlap and gap. Do not
  // discard a second run, a detached sign or an uncertain leading stroke.
  const run=parts.filter(p=>p.count>=Math.max(9,main.height*.35));
  run.sort((a,b)=>a.l-b.l);
  let l=w,r=-1,t=h,b=-1;
  for(const p of run){
    if(p.b<mid-main.height*.7||p.t>mid+main.height*.74)return null;
    if(p.height<main.height*.32&&p.width>main.height*.36)return null;
    if(r>=0&&p.l-r>main.height*.65)return null;
    l=Math.min(l,p.l);r=Math.max(r,p.r);t=Math.min(t,p.t);b=Math.max(b,p.b);
  }
  const width=r-l+1,height=b-t+1;
  if(l<4||r>=w-4||t<3||b>=h-3||height<12||width<height*2||width>height*9)return null;
  if(run[0].height<height*.52||run.at(-1).height<height*.52)return null;
  // A 1-2 pixel minus can disappear during component filtering. Scan the
  // unsharpened pixels near the baseline midpoint on both sides as well.
  for(let y=t+Math.floor(height*.24);y<=t+height*.76;y++){
    for(let x=1,n=0;x<w-1;x++){
      if(x>=l&&x<=r){n=0;continue}
      n=ink[y*w+x]>=base+Math.max(23,(peak-base)*.22)?n+1:0;
      if(n>=Math.max(4,Math.ceil(height*.24)))return null;
    }
  }
  // Faint edges outside the proposed line can be a leading digit or sign.
  for(let x=1,streak=0;x<w-1;x++){
    if(x>=l-4&&x<=r+4){streak=0;continue}
    let min=255,max=0,n=0;
    for(let y=t;y<=b;y++){
      const p=ink[y*w+x];min=Math.min(min,p);max=Math.max(max,p);
      if(p>base+(peak-base)*.24)n++;
    }
    streak=max-min>40&&n>=Math.max(3,.14*height)?streak+1:0;
    if(streak>=4)return null;
  }
  return {region:{ink:out,w,h},box:{l,t,width,height,peak:255},parts:run.length};
}
