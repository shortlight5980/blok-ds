import { OrthographicCamera, Vector3 } from 'three';
import { W, H, basename, clamp, circle, lerp, polygon, stroke, surface, text } from './rag-paint.mjs';

const locations = [[-106,-48],[90,28],[91,-60],[-112,61]];
const peakWidths = [62,71,59,65];
const cols = 59, rows = 37, floor = -13;
const xAt = i => -224 + 448*i/(cols-1);
const zAt = i => -124 + 248*i/(rows-1);
const inkRamp = [[18,40,107],[29,72,163],[40,113,204],[33,161,204],[68,189,184],[145,221,172],[230,238,167]];
const colorRamp = Array.from({length:129},(_,i) => {
  const position = i/128*(inkRamp.length-1), start = Math.min(inkRamp.length-2, Math.floor(position));
  return inkRamp[start].map((c,k) => lerp(c,inkRamp[start+1][k],position-start));
});

function basis(x,z) {
  return locations.map(([cx,cz],i) => {
    const dx=x-cx, dz=z-cz;
    const ridge=dx*.89+dz*(i%2 ? -.42 : .42);
    return Math.exp(-((ridge/peakWidths[i])**2 + (dz/47)**2)*.76);
  });
}

const grid = Array.from({length:cols*rows},(_,i) => {
  const x=xAt(i%cols), z=zAt(Math.floor(i/cols));
  return {x,z,weights:basis(x,z),base:5+2.7*Math.sin(x*.036+z*.03)*Math.cos(z*.045)};
});
const relief = (point, levels) => point.base + point.weights.reduce((sum,w,k) => sum+w*levels[k],0);

export function terrainIllustration() {
  const camera = new OrthographicCamera(-305,305,157,-157,.1,2200);
  const v = new Vector3();
  let base, signature, peaks, positions;
  function project(yaw) {
    camera.position.set(760*Math.sin(yaw),545,760*Math.cos(yaw));
    camera.lookAt(0,36,0);
    camera.updateMatrixWorld();
    const screen = (x,y,z) => {
      v.set(x,y,z).project(camera);
      return [379+v.x*357,192-v.y*151];
    };
    const o=screen(0,0,0), x=screen(1,0,0), y=screen(0,1,0), z=screen(0,0,1);
    return (a,b,c) => [o[0]+a*(x[0]-o[0])+b*(y[0]-o[0])+c*(z[0]-o[0]),
      o[1]+a*(x[1]-o[1])+b*(y[1]-o[1])+c*(z[1]-o[1])];
  }

  function paintBase(s) {
    const p=project(s.yaw), c=base.ctx;
    c.clearRect(0,0,W,H);
    const guide=s.dark?'#405b67':'#aebec2', fine=s.dark?'#2c444c':'#cfdbdb';
    for (let x=-255;x<=255;x+=30) stroke(c,[p(x,floor,-146),p(x,floor,146)],fine,.7);
    for (let z=-145;z<=145;z+=25) stroke(c,[p(-250,floor,z),p(250,floor,z)],fine,.7);
    const vertices=grid.map(point=>{
      const h=relief(point,s.levels);
      return {h,xy:p(point.x,h,point.z)};
    });
    // Draw the exposed cut edges first, then the opaque terrain from back to front.
    for(const edge of [
      Array.from({length:cols},(_,i)=>(rows-1)*cols+i),
      Array.from({length:rows},(_,i)=>i*cols+(s.yaw<0?0:cols-1)),
    ]) {
      const top=edge.map(i=>vertices[i].xy), bottom=edge.map(i=>p(grid[i].x,floor,grid[i].z));
      polygon(c,[...top,...bottom.slice().reverse()],'#24496e');
      for(let j=1;j<=4;j++) stroke(c,bottom.map(([x,y],i)=>[lerp(x,top[i][0],j*.17),lerp(y,top[i][1],j*.17)]),j===2?'#b2cfb1':'#557d95',.8);
    }
    const cuts=Array.from({length:24},()=>new Path2D());
    for(let row=0;row<rows-1;row++) for(let order=0;order<cols-1;order++) {
      const col=s.yaw<0 ? cols-2-order:order, i=row*cols+col;
      const quad=[vertices[i],vertices[i+1],vertices[i+cols+1],vertices[i+cols]];
      const hs=quad.map(a=>a.h), avg=(hs[0]+hs[1]+hs[2]+hs[3])*.25;
      const tint=colorRamp[Math.min(128,Math.round(avg))];
      const light=clamp(.93+(hs[0]-hs[2])*.021,.72,1.22);
      const fill=`rgb(${tint.map(ch=>Math.round(ch*light)).join(',')})`;
      const pts=quad.map(a=>a.xy);
      polygon(c,pts,fill);
      c.lineWidth=.65; c.strokeStyle=fill; c.stroke();
      for(let level=Math.max(1,Math.ceil(Math.min(...hs)/6));level<=Math.min(cuts.length-1,Math.floor(Math.max(...hs)/6));level++) {
        const h=level*6, intersections=[];
        for(let j=0;j<4;j++){
          const k=(j+1)%4;
          if ((hs[j]>h)===(hs[k]>h)) continue;
          const f=(h-hs[j])/(hs[k]-hs[j]);
          intersections.push([lerp(pts[j][0],pts[k][0],f),lerp(pts[j][1],pts[k][1],f)]);
        }
        for(let j=0;j+1<intersections.length;j+=2){
          cuts[level].moveTo(...intersections[j]); cuts[level].lineTo(...intersections[j+1]);
        }
      }
    }
    cuts.forEach((path,i)=>{
      c.strokeStyle=i%4===0?'rgba(6,48,78,.68)':'rgba(231,254,230,.62)';
      c.lineWidth=i%4===0?1.3:.83; c.stroke(path);
    });
    peaks=locations.map(([x,z])=>p(x,relief({base:5,weights:basis(x,z)},s.levels),z));
    positions=peaks.map(([x,y],i)=>[x,y-(i===0||i===2?26:18)]);
    const a=p(-225,floor,151), b=p(225,floor,151);
    stroke(c,[a,b],guide,.85);
    for(let i=0;i<=32;i++) {
      const x=lerp(a[0],b[0],i/32),y=lerp(a[1],b[1],i/32);
      stroke(c,[[x,y],[x-2,y+(i%4?2:5)]],guide,.7);
    }
  }

  return function draw(c,s) {
    const density=s.density;
    if(!base || base.density!==density){ base=surface(W,H,density); base.density=density; signature=''; }
    const next=[s.dark,s.yaw.toFixed(3),...s.levels.map(h=>Math.round(h*2))].join('/');
    if(next!==signature){ paintBase(s); signature=next; }
    c.drawImage(base.canvas,0,0,W,H);
    const label=s.dark?'#c5e9f1':'#264958';
    const active=s.run.hits.map(hit=>s.keys.indexOf(hit.key));
    if(s.phase>1.05){
      const [a,b]=active.map(i=>positions[i]);
      const strength=clamp(s.phase-1);
      const curve=t=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)-Math.sin(t*Math.PI)*33];
      const track=Array.from({length:53},(_,i)=>curve(i/52*strength));
      stroke(c,track,'#e37a42',2.5);
      const t=(s.time*.00021)%1*strength;
      circle(c,...curve(t),4.3,'#fff5d7','#bf582d',1.5);
    }
    const targets=peaks.map(([x,y],i)=>{
      const key=s.keys[i], rank=active.indexOf(i), selected=key===s.source;
      const hot=rank>=0&&s.phase>.5, strong=hot||selected;
      const color=strong?(s.dark?'#ffab6d':'#ae4628'):label;
      const [px,py]=positions[i];
      stroke(c,[[x,y],[px,py]],color,strong?1.8:1);
      circle(c,x,y,strong?4:2.5,strong?'#fff2bf':color,color,1.3);
      circle(c,px,py,selected?5:3.3,hot?'#ef8350':color);
      if(selected) circle(c,px,py,8+1.1*Math.sin(s.time*.002),null,color,.85);
      const number=hot && s.stage===3?`[${rank+1}]`:`0${i+1}`;
      return {key,x:px,y:py,r:16,strong,color,name:strong?`${number} ${basename(s.sources[key].file)}`:number};
    });
    const occupied=targets.map(({x,y})=>[x-5,y-5,10,10]);
    const fs=Math.max(12,9/s.scale);
    c.font=`600 ${fs}px Menlo, monospace`;
    const overlaps=([x,y,w,h],[a,b,width,height])=>x<a+width+3&&x+w>a-3&&y<b+height+2&&y+h>b-2;
    for(const target of targets.sort((a,b)=>Number(b.strong)-Number(a.strong))){
      const {x,y,name,color}=target, width=c.measureText(name).width;
      const sides=x<W/2?[-width-12,12]:[12,-width-12];
      const candidates=[0,-fs-6,fs+7].flatMap(dy=>sides.map(dx=>[
        clamp(x+dx,7,W-width-10),clamp(y+dy-fs,5,H-fs-10),width+6,fs+5,
      ]));
      const fitted=candidates.find(rect=>!occupied.some(other=>overlaps(rect,other)));
      if(!fitted && !target.strong) continue;
      const box=fitted||candidates[0], [left,top]=box;
      if(Math.abs(top+fs-y)>4) stroke(c,[[x,y],[left<x?left+width:left,top+fs-4]],color,.8);
      c.fillStyle=s.dark?'#213340':'#edf3f2';
      c.fillRect(...box);
      text(c,name,left+3,top+fs,fs,color,undefined,600);
      target.label=box; occupied.push(box);
    }
    return targets;
  };
}
