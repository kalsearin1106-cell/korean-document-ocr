// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {layouts} from './layouts.mjs';
export const catalog=Object.fromEntries(Object.entries(layouts).map(([k,f])=>[k,f.title]));
function thumbnail(source,w,h){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const ctx=c.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(source,0,0,w,h);
  const data=ctx.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h);
  for(let i=0;i<gray.length;i++)gray[i]=data[4*i+1];
  return gray;
}
// Sparse light/dark pairs sampled only from printed strokes on public blanks.
// Fit translation and rotation first, then check separation from the runner-up.
export function identify(source){
  const wide=source.width>source.height;
  const [w,h]=wide?[368,260]:[260,368];
  if(Math.min(source.width,source.height)<420||Math.abs((source.width/source.height)/(w/h)-1)>.08)return null;
  const pixels=thumbnail(source,w,h);
  let lo=255;
  for(const v of pixels)lo=Math.min(v,lo);
  if(lo>220)return null;
  const options=[];
  for(const [kind,f] of Object.entries(layouts)){
    if(f.wide!==wide)continue;
    const n=f.marks.length;
    let best={kind,title:f.title,score:0};
    for(let step=-6;step<=6;step++){
      const angle=step*Math.PI/360,c=Math.cos(angle),s=Math.sin(angle);
      const points=new Int32Array(n*2);
      for(let j=0;j<n;j++){
        const [x,y,u,v]=f.marks[j];
        points[2*j]=Math.round(c*(x-w/2)-s*(y-h/2)+w/2)+w*Math.round(s*(x-w/2)+c*(y-h/2)+h/2);
        points[2*j+1]=Math.round(c*(u-w/2)-s*(v-h/2)+w/2)+w*Math.round(s*(u-w/2)+c*(v-h/2)+h/2);
      }
      for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
        const shift=dy*w+dx;
        let sum=0,hits=0;
        for(let j=0;j<points.length;j+=2){
          const delta=pixels[points[j+1]+shift]-pixels[points[j]+shift];
          if(delta>22)hits++;
          if(delta>0)sum+=Math.min(80,delta);
        }
        const score=sum/(80*n);
        if(score>best.score)best={kind,title:f.title,score,hits,n,dx,dy,angle};
      }
    }
    options.push(best);
  }
  options.sort((a,b)=>b.score-a.score);
  const [best,second]=options;
  if(!best||best.score<.30||best.hits/best.n<.44||best.score-(second?.score??0)<.12)return null;
  return {...best,w,h};
}
export function align(source,match){
  const el=document.createElement('canvas');
  el.width=source.width;el.height=source.height;
  const ctx=el.getContext('2d');
  const {width:w,height:h}=el;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  ctx.translate(w/2,h/2);ctx.rotate(-match.angle);
  ctx.drawImage(source,-w/2-match.dx*w/match.w,-h/2-match.dy*h/match.h);
  return el;
}
