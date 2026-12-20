// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// Find a form by matching printed labels, never by the file name, employee or amount.
import {signatures as initial,headings as titles} from './photo-signatures.mjs';
import {annualForms} from './annual.mjs';
const signatures={...initial},headings={...titles};
for(const [kind,form] of Object.entries(annualForms)){
  signatures[kind]=form.anchors;
  headings[kind]=form.heading;
}
const W=833,H=1177;
function grey(canvas){
  const small=document.createElement('canvas');
  small.width=W;small.height=H;
  const ctx=small.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,W,H);
  ctx.drawImage(canvas,0,0,W,H);
  const data=ctx.getImageData(0,0,W,H).data, out=new Uint8Array(W*H);
  for(let i=0;i<out.length;i++)out[i]=(data[4*i]*77+data[4*i+1]*150+data[4*i+2]*29)>>8;
  return out;
}
function search(img,[x,y,dark,light],radius){
  let top=43,px=0,py=0;
  const l=Math.max(13,x-radius),r=Math.min(W-14,x+radius);
  const t=Math.max(8,y-radius),b=Math.min(H-9,y+radius);
  const mid=dark.length>>1,last=dark.length-1;
  for(let v=t;v<=b;v++)for(let u=l,pos=v*W+l;u<=r;u++,pos++){
    if(img[pos+dark[0]]+img[pos+dark[mid]]+img[pos+dark[last]]>686)continue;
    let a=0,c=0;
    for(let i=0;i<dark.length;i++)a+=img[pos+dark[i]];
    if(a/dark.length>255-top)continue;
    for(let i=0;i<light.length;i++)c+=img[pos+light[i]];
    const score=c/light.length-a/dark.length;
    if(score>top){top=score;px=u;py=v}
  }
  return px?[x,y,px,py,top]:null;
}
// Fit the local affine map by weighted least squares. Controls near a cell have
// more influence, so mild page curl does not shift the full table.
function fit(points,x=0,y=0,local=false){
  let sum=0,sx=0,sy=0,tx=0,ty=0;
  const weights=[];
  for(const [u,v,p,q,score] of points){
    const weight=Math.min(2,score/70)/(local?1+((u-x)**2+(v-y)**2)/30000:1);
    weights.push(weight);sum+=weight;
    sx+=weight*u;sy+=weight*v;tx+=weight*p;ty+=weight*q;
  }
  sx/=sum;sy/=sum;tx/=sum;ty/=sum;
  let xx=0,xy=0,yy=0,xp=0,xq=0,yp=0,yq=0;
  points.forEach(([u,v,p,q],i)=>{
    const a=weights[i]*(u-sx),b=weights[i]*(v-sy);
    xx+=a*(u-sx);xy+=a*(v-sy);yy+=b*(v-sy);
    xp+=a*(p-tx);yp+=b*(p-tx);xq+=a*(q-ty);yq+=b*(q-ty);
  });
  const det=xx*yy-xy*xy;if(!(det>1e5))return null;
  const a=(xp*yy-yp*xy)/det,b=(xq*yy-yq*xy)/det,c=(yp*xx-xp*xy)/det,d=(yq*xx-xq*xy)/det;
  if(Math.abs(a-1)>.24||Math.abs(d-1)>.24||Math.abs(b)>.22||Math.abs(c)>.22)return null;
  return (u,v)=>[a*(u-sx)+c*(v-sy)+tx,b*(u-sx)+d*(v-sy)+ty];
}
function agree(points,map,tolerance){
  return points.filter(([u,v,p,q])=>{
    const [x,y]=map(u,v);
    return (x-p)**2+(y-q)**2<tolerance**2;
  });
}
function consensus(points,minimum=6){
  let best=[];
  for(let i=0;i<points.length-2;i++)for(let j=i+1;j<points.length-1;j++)for(let k=j+1;k<points.length;k++){
    const map=fit([points[i],points[j],points[k]]);
    if(!map)continue;
    const hits=agree(points,map,6);
    if(hits.length>best.length)best=hits;
  }
  if(best.length<minimum)return [];
  const map=fit(best);
  return map?agree(points,map,6):[];
}
// Fit a projective map only when the first pass misses a heading or an entire
// page. A perspective photograph can shift the top and bottom in opposite ways.
function project(points){
  const a=Array.from({length:8},()=>new Float64Array(9));
  for(const [x,y,p,q] of points){
    const u=x/W,v=y/H,r=p/W,s=q/H;
    for(const row of [[u,v,1,0,0,0,-u*r,-v*r,r],[0,0,0,u,v,1,-u*s,-v*s,s]]){
      for(let i=0;i<8;i++)for(let j=0;j<9;j++)a[i][j]+=row[i]*row[j];
    }
  }
  for(let i=0;i<8;i++){
    let pivot=i;
    for(let k=i+1;k<8;k++)if(Math.abs(a[k][i])>Math.abs(a[pivot][i]))pivot=k;
    [a[i],a[pivot]]=[a[pivot],a[i]];
    const scale=a[i][i];if(Math.abs(scale)<1e-7)return null;
    for(let j=i;j<9;j++)a[i][j]/=scale;
    for(let k=0;k<8;k++)if(k!==i){
      const factor=a[k][i];
      for(let j=i;j<9;j++)a[k][j]-=factor*a[i][j];
    }
  }
  const m=a.map(row=>row[8]);
  if(Math.abs(m[6])+Math.abs(m[7])>.42)return null;
  const map=(x,y)=>{
    const u=x/W,v=y/H,d=1+m[6]*u+m[7]*v;
    return [W*(m[0]*u+m[1]*v+m[2])/d,H*(m[3]*u+m[4]*v+m[5])/d];
  };
  for(const x of [0,W])for(const y of [0,H]){
    const [u,v]=map(x,y);
    if(Math.abs(x-u)>W*.15||Math.abs(y-v)>H*.15)return null;
  }
  return map;
}
function refine(img,kind,seed){
  let map=project(seed)||fit(seed),hits=[];
  if(!map)return null;
  for(const radius of [24,12,6]){
    const points=[];
    for(const [x,y,dark,light] of signatures[kind]){
      const [u,v]=map(x,y);
      const p=search(img,[Math.round(u),Math.round(v),dark,light],radius);
      if(p&&p[4]>=55)points.push([x,y,p[2],p[3],p[4]]);
    }
    const clean=agree(points,map,radius);
    if(clean.length<6)return null;
    map=project(clean);
    if(!map)return null;
    hits=agree(points,map,4);
    if(hits.length>=6)map=project(hits)||map;
  }
  if(hits.length<10||!hits.some(p=>p[1]<230)||!hits.some(p=>p[1]>510))return null;
  const near=()=>map;
  if(annualForms[kind]&&hits.length<15)return null;
  if(!checkHeading(img,headings[kind],near))return null;
  return {kind,hits:hits.length,near,heading:true,
    revision:kind==='prior'&&checkHeading(img,headings.revision,near)};
}
// When both long edges are visible, use the taper of the sheet to locate
// anchors. The returned map and all subsequent reads stay in source pixels.
function edgeSeeds(img){
  function edge(right){
    const points=[];
    for(let y=10;y<H-10;y+=12){
      const level=x=>img[y*W+(right?W-1-x:x)];
      if(level(0)>155)continue;
      let x=1;
      while(x<W*.16&&level(x)<190)x++;
      if(x<W*.16&&level(x+4)>190&&level(x+9)>190)points.push([y,x]);
    }
    if(points.length<32)return null;
    const slope=points.flatMap(([y,x],i)=>points.slice(i+1)
      .filter(([v])=>v-y>H*.15).map(([v,u])=>(u-x)/(v-y))).sort((a,b)=>a-b);
    if(!slope.length)return null;
    const m=slope[slope.length>>1];
    const offsets=points.map(([y,x])=>x-m*y).sort((a,b)=>a-b);
    const b=offsets[offsets.length>>1];
    if(offsets.filter(v=>Math.abs(v-b)<3).length<points.length*.85)return null;
    return y=>m*y+b;
  }
  const left=edge(false),right=edge(true);
  if(!left||!right)return [];
  const width=y=>W-left(y)-right(y),top=width(0),base=width(H);
  if(Math.min(top,base)<W*.65||Math.max(top,base)>W*1.15)return [];
  const srcY=y=>y*top/(base+(top-base)*y/H);
  const rect=new Uint8Array(W*H);
  for(let y=0;y<H;y++){
    const v=srcY(y),l=left(v),scale=width(v)/W,j=Math.round(v)*W;
    for(let x=0;x<W;x++){
      const u=Math.round(l+x*scale);
      rect[y*W+x]=u>=0&&u<W?img[j+u]:255;
    }
  }
  const seeds=[];
  for(const [kind,anchors] of Object.entries(signatures)){
    for(const radius of [55,85]){
      const hits=consensus(anchors.map(a=>search(rect,a,radius)).filter(Boolean),5);
      if(hits.length<5)continue;
      seeds.push({kind,hits:hits.map(([x,y,u,v,s])=>{
        const py=srcY(v);
        return [x,y,left(py)+u*width(py)/W,py,s];
      })});
    }
  }
  return seeds;
}
// Validate a separate set of printed heading patches where the table fit
// predicts them. Never infer revision, employer status or identity from shape.
function checkHeading(img,labels,near){
  let count=0;
  for(const [x,y,dark,light] of labels){
    const map=near(x,y);
    if(!map)continue;
    const [u,v]=map(x,y);
    const found=search(img,[Math.round(u),Math.round(v),dark,light],6);
    if(found&&found[4]>=68)count++;
  }
  const annualTitle=Object.values(annualForms).some(form=>form.heading===labels);
  return count>=Math.ceil(labels.length*(annualTitle ? .77 : .6));
}
export function locateForm(canvas){
  const ratio=canvas.width/canvas.height;
  if(ratio<.57||ratio>.86||canvas.width<550)return null;
  const img=grey(canvas);
  const seeds=[];
  for(const radius of [26,85,90]){
    // Recover faint printed anchors in shaded areas on a separate thumbnail.
    // Never write the enhanced pixels back into the document or money cells.
    if(radius===90){
      seeds.push(...edgeSeeds(img));
      const tile=36;
      for(let y=0;y<H;y+=tile)for(let x=0;x<W;x+=tile){
        const right=Math.min(x+tile,W),bottom=Math.min(y+tile,H);
        let paper=0;
        for(let v=y;v<bottom;v+=3)for(let u=x;u<right;u+=3)paper=Math.max(paper,img[v*W+u]);
        const gain=255/Math.max(75,paper);
        for(let v=y;v<bottom;v++)for(let u=x;u<right;u++){
          const i=v*W+u;
          img[i]=Math.max(0,Math.min(255,255-(255-img[i]*gain)*1.35));
        }
      }
    }
    const options=[];
    for(const [kind,anchors] of Object.entries(signatures)){
      const found=anchors.map(a=>search(img,a,radius)).filter(Boolean);
      const hits=consensus(found,5);
      if(hits.length>=5)seeds.push({kind,hits});
      if(hits.length<(annualForms[kind]?15:8)||!hits.some(p=>p[1]<230)||!hits.some(p=>p[1]>510))continue;
      options.push({kind,hits});
    }
    if(options.length>1){
      // Require both a verified heading and a clear lead in matching printed marks.
      const verified=options.filter(({kind,hits})=>
        checkHeading(img,headings[kind],(x,y)=>fit(hits,x,y,true)));
      verified.sort((a,b)=>b.hits.length-a.hits.length);
      if(!verified.length || (verified.length>1 &&
          verified[0].hits.length<verified[1].hits.length+5))return null;
      options.splice(0,options.length,verified[0]);
    }
    if(options.length===1){
      const {kind,hits}=options[0];
      const near=(x,y)=>fit(hits,x,y,true);
      const heading=checkHeading(img,headings[kind],near);
      if(!heading){
        const better=refine(img,kind,hits);
        if(better)return {...better,near};
      }
      return {kind,hits:hits.length,near,heading,
              revision:kind==='prior'&&checkHeading(img,headings.revision,near)};
    }
  }
  const recovered=seeds.map(({kind,hits})=>refine(img,kind,hits)).filter(Boolean);
  if(new Set(recovered.map(f=>f.kind)).size===1)return recovered.sort((a,b)=>b.hits-a.hits)[0];
  return null;
}
