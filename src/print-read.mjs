// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {bank} from './print-bank.mjs';
export function sampleCell(canvas,form,[l,t,r,b]){
 const map=form.near((l+r)/2,(t+b)/2);
 if(!map||canvas.width<420||canvas.width>850)return null;
 const X=canvas.width/833,Y=canvas.height/1177;
 const [a,c]=map(l,t),[d,e]=map(r,b);
 const left=Math.round(a*X)+1,top=Math.round(c*Y)+1;
 const w=Math.round(d*X)-1-left,h=Math.round(e*Y)-1-top;
 if(w<15||h<7||w>600||h>60||left<0||top<0||left+w>canvas.width||top+h>canvas.height)return null;
 const rgba=canvas.getContext('2d').getImageData(left,top,w,h).data;
 const ink=Array.from({length:w*h},(_,i)=>255-rgba[4*i+1]);
 return {ink,w,h,left,top,sx:canvas.width/(595*3),sy:canvas.height/(841*3)};
}

// Project print samples onto the original sensor grid. Do not sharpen,
// threshold or interpolate the observed digits before comparing them.
const fonts=bank.map(([size,items,foldOnly=false])=>{
 const glyphs=items.map(([w,t,s])=>({w,t,p:Uint8Array.from(atob(s),c=>c.charCodeAt(0))}));
 const mean=new Float32Array(40);
 let width=0;
 for(const [i,{w,t,p}] of glyphs.entries()){
   const count=i===10?2:1;
   width+=w*count;
   for(let j=0;j<p.length;j++)mean[20+t+Math.floor(j/w)]+=p[j]*count;
 }
 return {foldOnly,size,glyphs,mean:mean.map(x=>x/width)};
});
function kernel(scale,n){
 const x=Math.PI*n;
 return Math.abs(n)>=3?0:scale*(Math.abs(x)<1e-6?1:Math.sin(x)*Math.sin(x/3)*3/(x*x));
}
function prepare({ink,w,h,sx,sy,left,top}){
 // Suppress only continuous rules on the outermost row or column.
 ink=ink.slice();
 for(const y of [0,h-1]){
   let n=0;
   for(let x=0;x<w;x++)if(ink[y*w+x]>25)n++;
   if(n>.88*w)ink.fill(0,y*w,(y+1)*w);
 }
 for(const x of [0,w-1]){
   let n=0;
   for(let y=0;y<h;y++)if(ink[y*w+x]>25)n++;
   if(n>.88*h)for(let y=0;y<h;y++)ink[y*w+x]=0;
 }
 const pixels=new Float32Array(w*h);
 let l=w,r=-1,t=h,b=-1;
 for(let x=0;x<w;x++){
   let low=255;
   for(let y=0;y<h;y++)low=Math.min(low,ink[y*w+x]);
   if(low>55&&x>=2&&x<w-2)return null;
   for(let y=0;y<h;y++){
     const v=pixels[y*w+x]=Math.max(0,ink[y*w+x]-low);
     if(v>42){
       l=Math.min(x,l);r=Math.max(x,r);
       t=Math.min(y,t);b=Math.max(y,b);
     }
   }
 }
 if(l<1||r>=w-1||r-l<10||b-t<2||b-t>16||t<1||b>=h-1)return null;
 const X=Math.max(0,l-2),Y=Math.max(0,t-2);
 const W=Math.min(w,r+3)-X,H=Math.min(h,b+3)-Y;
 const obs=new Float32Array(W*H),rows=new Float32Array(H);
 let energy=0;
 for(let x=0;x<W;x++)for(let y=0;y<H;y++){
   const v=obs[x*H+y]=pixels[(y+Y)*w+x+X];
   rows[y]+=v/(r-l+1);energy+=v*v;
 }
 if(energy<35000)return null;
 return {obs,rows,energy,W,H,sx,sy,X:X+left,Y:Y+top,l:l-X,r:r-X,t:t-Y,b:b-Y};
}
function rankingVertical({cy},{sy,Y},j){
 return Float32Array.from({length:40},(_,i)=>kernel(sy,(cy+i-19.5)*sy-Y-j-.5));
}
function rankLines({H,sy,Y,t,b,rows,l,r,sx},fold=false){
 const options=[];
 const mid=Math.round((Y+(t+b+1)/2)/sy);
 for(let cy=mid-7;cy<=mid+5;cy++){
   const vertical=Array.from({length:H},(_,j)=>Float32Array.from({length:40},(_,i)=>kernel(sy,(cy+i-19.5)*sy-Y-j-.5)));
   for(const font of fonts){
     if(font.foldOnly&&!fold)continue;
     if(Math.abs(font.size*sy*.8-(b-t+1))>3)continue;
     if(fold&&font.glyphs.slice(0,10).every(g=>g.w===font.glyphs[0].w)){
       const digit=font.glyphs[0].w*sx,comma=font.glyphs[10].w*sx;
       if(![4,5,6,7,8,9].some(n=>{
         const diff=n*digit+Math.floor((n-1)/3)*comma-(r-l+1);
         return diff>=-1.5&&diff<=3.5;
       }))continue;
     }
     let cost=0;
     for(let j=0;j<H;j++){
       let value=0;
       for(let k=0;k<40;k++)value+=font.mean[k]*vertical[j][k];
       cost+=(Math.max(0,value)*.96-rows[j])**2;
     }
     options.push({font,vertical,cost,cy});
   }
 }
 return options.sort((a,b)=>a.cost-b.cost).slice(0,fold&&fonts.length>45?85:12);
}
function decode(cell,{font,vertical},results){
 const {obs,W,H,l,r,sx,X,energy}=cell;
 const fixed=cell.fold&&font.glyphs.slice(0,10).every(g=>g.w===font.glyphs[0].w);
 const shapes=Array.from({length:cell.displacement?5:1},(_,offset)=>font.glyphs.map(({w,t,p})=>{
   const col=new Float32Array(w*H);
   for(let i=0;i<p.length;i++)for(let j=0;j<H;j++)
     col[i%w*H+j]+=(vertical[j][t+20+Math.floor(i/w)-offset]||0)*p[i];
   return {w,col};
 }));
 const cache=new Map();
 function project(pos,d){
   const key=pos*11+d;
   if(cache.has(key))return cache.get(key);
   const {w}=shapes[0][d],start=pos*sx-X,end=(pos+w)*sx-X;
   const a=Math.max(0,Math.floor(start)-2),b=Math.min(W,Math.ceil(end)+2);
   const v=new Float32Array((b-a)*H);
   for(let x=a;x<b;x++){
     for(let u=0;u<w;u++){
       const k=kernel(sx,start+(u+.5)*sx-x-.5);
       const delta=cell.displacement?.[pos+u-cell.origin]??0;
       const {col}=shapes[delta][d];
       if(k)for(let j=0;j<H;j++)v[(x-a)*H+j]+=col[u*H+j]*k;
     }
   }
   const item={a,b,v,end,next:pos+w};
   cache.set(key,item);return item;
 }
 let beam=[];
 for(let x=Math.round((l+X-(fixed?3:1.6))/sx);x<=(l+X+(fixed?2:1))/sx;x++)
   beam.push({pos:x,text:'',sum:new Float32Array(W*H),err:0,until:0});
 for(let step=0;step<11&&beam.length;step++){
   const moves=[];
   for(const state of beam){
     const comma=state.text.indexOf(',');
     const need=comma>=0&&(step-comma)%4===0;
     const last=step?10:9;
     for(let d=need||step===3&&comma<0?10:step?0:1;d<=last;d++){
       const ch=d===10?',':String(d);
       if(d===10&&(!step||comma<0&&step>3||comma>=0&&!need))continue;
       const g=project(state.pos,d);
       if(g.end>r+(fixed?4:2.4))continue;
       if(need&&g.end>r-4)continue;
       const finish=comma>=0&&(step-comma)%4===3&&g.end>=r-(fixed?1.4:.3);
       if(!finish&&g.end>=r-.3)continue;
       const until=finish?W:Math.max(0,Math.floor(g.end-.15));
       let err=state.err;
       for(let i=state.until*H;i<until*H;i++){
         const v=state.sum[i]+(g.v[i-g.a*H]||0);
         err+=(obs[i]-Math.max(0,v*.955))**2;
       }
       if(err>energy*(fixed ? .21 : .15))continue;
       moves.push({g,prev:state,until,err,text:state.text+ch,finish,score:err/(until+1)});
     }
   }
   moves.sort((a,b)=>a.score-b.score);
   beam=[];
   for(const m of moves){
     if(!m.finish&&beam.length>=(fixed?18:8))continue;
     const {prev,g,text}=m;
     const sum=prev.sum.slice();
     for(let i=0;i<g.v.length;i++)sum[i+g.a*H]+=g.v[i];
     if(!m.finish){beam.push({pos:g.next,text,err:m.err,until:m.until,sum});continue}
     if(!/^[1-9]\d{0,2}(,\d{3}){1,2}$/.test(text))continue;
     let dot=0,norm=0;
     for(let i=0;i<sum.length;i++){
       const v=Math.max(0,sum[i]);
       dot+=v*obs[i];norm+=v*v;
     }
     const gain=dot/norm;
     if(gain<.78||gain>1.12)continue;
     const loss=1-dot*dot/(norm*energy);
     if(loss<(results.get(text)??1))results.set(text,loss);
   }
 }
}
// Fit the whole cell including grouping marks. An isolated best match
// with excessive residual energy is still a rejection.
export function verifyFold(sample){
 // Bracket the initial curvature estimate. A readable but conflicting
 // alternative vetoes recovery. No predictions are averaged or filled in.
 const views=[];
 for(const bend of [4,3.6,4.4]){
   const corrected=unfoldCell(sample,bend);
   if(!corrected)continue;
   const [a,b]=fitPrint(corrected);
   if(!a||a[1]>.11)continue;
   const gap=b?b[1]-a[1]:Infinity;
   if(gap<.004)continue;
   if(views.some(v=>v.text!==a[0]))return null;
   const item={text:a[0],loss:a[1],gap,eligible:false};
   views.push(item);
   // One isolated mark before the comma can be a damaged symbol.
   if(a[0].indexOf(',')===1)return null;
   if(a[1]>.085||gap<.01)continue;
   const [other,next]=fitPrint(corrected.reference);
   if(!other||other[1]>.09)continue;
   if(other[0]!==a[0])return null;
   const margin=next?next[1]-other[1]:Infinity;
   if(margin<.006)continue;
   const needsSupport=a[1]>.075||other[1]>.085||margin<.009||
     (a[1]>.045||other[1]>.075)&&(!b||!next||gap<.014||margin<.012);
   item.eligible=!needsSupport||(!!b&&!!next&&gap+margin>=.02);
   item.needsSupport=needsSupport;
   if(item.eligible&&!needsSupport&&bend===4)break;
 }
 const best=views.filter(v=>v.eligible&&(!v.needsSupport||views.length>=2))
   .sort((a,b)=>a.loss-b.loss)[0];
 if(!best)return null;
 return {value:Number(best.text.replaceAll(',','')),loss:best.loss,
   gap:Number.isFinite(best.gap)?best.gap:null,method:'fold'};
}
export function verifyPrint(sample){
 const [best,next]=fitPrint(sample);
 if(!best||best[1]>.02)return null;
 if(next&&next[1]-best[1]<Math.max(.003,best[1]*.25))return null;
 return {value:Number(best[0].replaceAll(',','')),loss:best[1],gap:next?next[1]-best[1]:null};
}
export function fitPrint(sample){
 const cell=prepare(sample);
 if(!cell)return [];
 const results=new Map();
 cell.fold=!!sample.reference||!!sample.restored;
 const ranking=sample.reference?prepare(sample.reference):cell;
 if(!ranking)return [];
 if(sample.displacement){
   cell.displacement=sample.displacement;
   cell.origin=sample.origin;
 }
 for(const option of rankLines(ranking,!!sample.reference||!!sample.restored)){
   if(sample.reference){
     const dy=cell.Y-ranking.Y;
     option.vertical=Array.from({length:cell.H},(_,j)=>rankingVertical(option,ranking,j+dy));
   }
   decode(cell,option,results);
 }
 return [...results].sort((a,b)=>a[1]-b[1]).slice(0,2);
}


// Estimate continuous vertical shading from the light paper around the text.
// Refuse cells with too little exposed paper or a weak/narrow shadow.
export function unfoldCell(sample,bend=4){
 const {ink,w,h,sy}=sample;
 if(h<13||w<30)return null;
 const paper=Array.from({length:w},(_,x)=>{
   const col=Array.from({length:h},(_,y)=>ink[y*w+x]).sort((a,b)=>a-b);
   return col[Math.floor(h*.17)];
 });
 const shade=paper.map((_,x)=>{
   const nearby=paper.slice(Math.max(0,x-2),x+3).sort((a,b)=>a-b);
   return nearby[nearby.length>>1];
 });
 // A thin vertical rule continues through the paper margins and must not
 // influence bend estimation or the detected extent of the digit run.
 const rules=[];
 for(let x=1;x<w-1;x++){
   let min=255,max=0;
   for(let y=1;y<h-1;y++){
     min=Math.min(min,ink[y*w+x]);max=Math.max(max,ink[y*w+x]);
   }
   if(min>30&&max-min<45&&min>shade[x]+25)rules.push(x);
 }
 const peak=Math.max(...shade),floor=Math.min(...shade);
 if(peak-floor<48||peak>150||shade.filter(v=>v>floor+(peak-floor)*.65).length<6)return null;
 const out=new Float32Array(w*h);
 for(let x=0;x<w;x++){
   const bg=shade[x];
   const shift=sy*bend*(bg-floor)/(peak-floor);
   for(let y=0;y<h;y++){
     const v=y-shift;
     if(v<0)continue;
     const j=Math.floor(v),f=v-j;
     const p=ink[j*w+x]*(1-f)+ink[Math.min(j+1,h-1)*w+x]*f;
     out[y*w+x]=Math.max(0,(p-bg)*255/(255-bg));
   }
 }
 // At this scale the outermost rows can contain a broken rule. Require
 // whitespace between the glyphs and the border after trimming.
 function border(a){
   for(let y=0;y<h;y++){
     a[y*w]=0;a[y*w+w-1]=0;
     for(const x of rules)a[y*w+x]=0;
   }
   a.fill(0,0,w);
   a.fill(0,(h-1)*w);
   for(let i=w+1;i<a.length-w-1;i++){
     if(a[i]<85&&a[i-1]<35&&a[i+1]<35&&a[i-w]<35&&a[i+w]<35)a[i]=0;
   }
 }
 border(out);
 // After straightening, exclude the rows occupied by the lower grid rule.
 // Require a clear paper gap separating that rule from the amount.
 for(let y=h-2;y>=h-Math.max(5,Math.round(h*.25));y--){
   let high=0;
   for(let x=0;x<w;x++)if(out[y*w+x]>48)high++;
   if(high===0){out.fill(0,(y+1)*w);break}
 }
 const origin=Math.floor(sample.left/sample.sx);
 const displacement=Array.from({length:Math.ceil(w/sample.sx)+2},(_,u)=>{
   const x=Math.min(w-1,Math.max(0,(origin+u+.5)*sample.sx-sample.left-.5));
   const a=Math.floor(x),b=Math.ceil(x);
   const shadow=shade[a]+(shade[b]-shade[a])*(x-a);
   return Math.round(bend*(shadow-floor)/(peak-floor));
 });
 const direct=ink.map((p,i)=>Math.max(0,(p-shade[i%w])*255/(255-shade[i%w])));
 border(direct);
 // A bent horizontal rule can leave ink along the bottom of the cell.
 // Only compare the original scan inside the visible line's vertical span.
 const bounds=prepare({...sample,ink:out});
 if(!bounds)return null;
 const lo=bounds.Y-sample.top-Math.ceil(4*sy);
 const hi=bounds.Y-sample.top+bounds.b;
 for(let y=0;y<h;y++)if(y<lo||y>hi)direct.fill(0,y*w,(y+1)*w);
 return {...sample,ink:direct,displacement,origin,reference:{...sample,ink:out,restored:true}};
}
