// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// Locate a single ink run inside a previously registered amount cell.
// Keep punctuation. A detached sign or second line invalidates the crop.
export function bounds({ink,w,h},level){
  const histogram=new Uint32Array(256);
  for(const v of ink)histogram[v]++;
  let peak=255,count=0;
  while(peak>0&&(count+=histogram[peak])<Math.max(18,Math.floor(w*h*.002)))peak--;
  if(peak<82)return null;
  const cutoff=Math.max(46,peak*level);
  const rows=new Int32Array(h),cols=new Int32Array(w);
  const rule=new Uint8Array(w);
  for(let x=0;x<w;x++){
    let count=0;
    for(let y=2;y<h-2;y++)if(ink[y*w+x]>cutoff*.7)count++;
    if(count>h*.8)rule[x]=1;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(y<3||y>=h-3||rule[x]||ink[y*w+x]<cutoff)continue;
    rows[y]++;cols[x]++;
  }
  let t=0,b=h-1,l=0,r=w-1;
  while(t<h&&rows[t]<3)t++;
  while(b>t&&rows[b]<3)b--;
  while(l<w&&cols[l]<3)l++;
  while(r>l&&cols[r]<3)r--;
  const height=b-t+1,width=r-l+1;
  if(t<4||l<3||b>=h-4||r>=w-3||height<12||width<2*height||width>9*height)return null;
  let gap=0;
  for(let x=l;x<=r;x++){
    gap=cols[x]<2?gap+1:0;
    if(gap>height*.65)return null;
  }
  for(let y=t;y<=b;y++)if(rows[y]>.99*width||!rows[y])return null;
  return {l,t,width,height,peak};
}

export function lineTensor({ink,w},box,tw,th){
  const {l,t,width,height,peak}=box;
  const input=new Float32Array(112*16);
  const start=((16-th)>>1)*112+((112-tw)>>1);
  const scaleX=width/tw,scaleY=height/th;
  for(let j=0;j<th;j++)for(let i=0;i<tw;i++){
    const x0=i*scaleX,y0=j*scaleY,x1=(i+1)*scaleX,y1=(j+1)*scaleY;
    let value=0;
    for(let y=Math.floor(y0);y<Math.min(height,y1);y++){
      const dy=Math.min(y1,y+1)-Math.max(y0,y);
      for(let x=Math.floor(x0);x<Math.min(width,x1);x++){
        const dx=Math.min(x1,x+1)-Math.max(x0,x);
        value+=ink[(t+y)*w+l+x]*dx*dy;
      }
    }
    input[start+j*112+i]=Math.min(1,value/(scaleX*scaleY*peak));
  }
  return input;
}
export function predictLine(region,predict,level,scale,height){
  if(!region)return null;
  const box=bounds(region,level);
  if(!box)return null;
  const width=Math.max(30,Math.min(106,Math.round(scale*box.width/box.height)));
  return predict(lineTensor(region,box,width,height));
}
