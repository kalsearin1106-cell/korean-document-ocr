// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// Estimate the slope of long rules on a thumbnail, independent of the text.
export function shadowTilt(source){
  const c=document.createElement('canvas');
  c.width=32;c.height=40;
  const ctx=c.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,0,0,c.width,c.height);
  const data=ctx.getImageData(0,0,c.width,c.height).data;
  let dark=0;
  for(let i=1;i<data.length;i+=4)if(data[i]<210)dark++;
  return dark>c.width*c.height*.1&&slopeOf(source)!==0;
}
function slopeOf(source){
  const c=document.createElement('canvas');
  c.width=480;c.height=680;
  const ctx=c.getContext('2d');
  ctx.drawImage(source,0,0,480,680);
  const pixels=ctx.getImageData(0,0,480,680).data;
  const points=[];
  for(let y=15;y<665;y++)for(let x=25;x<455;x+=2){
    const i=4*(y*480+x)+1;
    if(pixels[i-1920]-pixels[i]>32)points.push(x-240,y);
  }
  if(points.length<500)return 0;
  const hist=new Uint16Array(800);
  let best=0,angle=0,flat=0;
  for(let step=-40;step<=40;step++){
    const a=step*Math.PI/900;
    const slope=Math.tan(a)*source.width/source.height*680/480;
    hist.fill(0);
    let score=0;
    for(let i=0;i<points.length;i+=2){
      const bin=Math.round(points[i+1]+50-slope*points[i]);
      const count=hist[bin]++;
      score+=count*count;
    }
    if(!step)flat=score;
    if(score>best){best=score;angle=a}
  }
  return best>flat*1.4&&Math.abs(angle)>.006?angle:0;
}
export function correctCapture(source){
  const scale=Math.min(2.5,Math.max(1,1450/source.width));
  const angle=slopeOf(source);
  const canvas=document.createElement('canvas');
  const w=canvas.width=Math.round(source.width*scale);
  const h=canvas.height=Math.round(source.height*scale);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  ctx.translate(w/2,h/2);ctx.rotate(-angle);
  ctx.imageSmoothingQuality='high';ctx.drawImage(source,-w/2,-h/2,w,h);
  // Interpolate local paper brightness between tile centres to avoid hard seams.
  const data=ctx.getImageData(0,0,w,h),p=data.data;
  const step=Math.max(24,Math.round(w/36)),nx=Math.ceil(w/step),ny=Math.ceil(h/step);
  const tiles=new Uint8Array(nx*ny).fill(60);
  for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3){
    const k=Math.floor(y/step)*nx+Math.floor(x/step);
    tiles[k]=Math.max(tiles[k],p[4*(y*w+x)+1]);
  }
  for(let y=0;y<h;y++){
    const v=Math.max(0,y/step-.5),t=Math.floor(v),b=Math.min(ny-1,t+1),dy=v-t;
    for(let x=0;x<w;x++){
      const u=Math.max(0,x/step-.5),l=Math.floor(u),r=Math.min(nx-1,l+1),dx=u-l;
      const paper=(1-dy)*((1-dx)*tiles[t*nx+l]+dx*tiles[t*nx+r])+
        dy*((1-dx)*tiles[b*nx+l]+dx*tiles[b*nx+r]);
      const i=4*(y*w+x);
      p[i]=p[i+1]=p[i+2]=255-(paper-p[i+1])*315/paper;
    }
  }
  ctx.putImageData(data,0,0);
  function originalPoint(x,y){
    const a=(x/833-.5)*w,d=(y/1177-.5)*h;
    return [833*(.5+(a*Math.cos(angle)-d*Math.sin(angle))/w),
            1177*(.5+(d*Math.cos(angle)+a*Math.sin(angle))/h)];
  }
  function originalBox([l,t,r,b]){
    const points=[l,r].flatMap(x=>[t,b].map(y=>{
      const a=(x-5000)*w,d=(y-5000)*h;
      return [5000+(a*Math.cos(angle)-d*Math.sin(angle))/w,5000+(d*Math.cos(angle)+a*Math.sin(angle))/h];
    }));
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
      .map(v=>Math.max(0,Math.min(10000,Math.round(v))));
  }
  return {canvas,angle,originalBox,originalPoint};
}
