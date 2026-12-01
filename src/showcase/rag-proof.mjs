import { basename, clamp, circle, cross, lerp, polygon, stroke, surface, tau, text } from './rag-paint.mjs';

const width=584, height=268;
const paper='#faf4de', ink='#1c4037', rust='#b3452b';

function proofSheet(s) {
  const {ctx:c,canvas}=surface(width,height,1.7);
  const meta=s.sources[s.source], doc=s.files[meta.file];
  c.fillStyle=paper; c.fillRect(0,0,width,height);
  c.strokeStyle='#a3a98d'; c.lineWidth=.75; c.strokeRect(12,12,width-24,height-24);
  for (const x of [17,width-17]) for (const y of [17,height-17]) cross(c,x,y,'#81937b');
  const ordinal=s.keys.indexOf(s.source)+1;
  text(c,`FIG. 0${ordinal}   /   OPTICAL SECTION`,27,39,10,ink);
  if(s.optics.naturalWidth){
    c.save(); c.globalCompositeOperation='multiply'; c.drawImage(s.optics,25,43,210,195); c.restore();
  }
  stroke(c,[[251,29],[251,238]],'#9b9f83',.9);
  text(c,meta.file.slice(0,meta.file.lastIndexOf('/')+1),267,45,11,'#69745e');
  text(c,basename(meta.file),264,85,39,ink,'Specimen, Georgia, serif');
  stroke(c,[[268,97],[552,97]],ink,1);
  const rank=s.run.hits.findIndex(hit=>hit.key===s.source);
  const marker=s.stage===0 || rank<0 ? `#0${ordinal}`:`[${rank+1}]`;
  c.fillStyle=rust; c.fillRect(width-23,22,23,43);
  text(c,marker,width-21,48,10,'#fff8e9');
  let y=121;
  const codeX=294, maxWidth=251, fontSize=12;
  const lines=Array.from({length:meta.end-meta.start+1},(_,i)=>i+meta.start);
  for (const n of lines) {
    const raw=doc[n-1].trim(), marked=meta.highlights.includes(n)&&s.stage>0;
    if (!raw || y>216) continue;
    c.font=`${marked?650:450} ${fontSize}px Menlo, monospace`;
    const chunks=[];
    let remaining=raw;
    while(remaining.length){
      let end=remaining.length;
      while(end>1 && c.measureText(remaining.slice(0,end)).width>maxWidth) end--;
      if(end<remaining.length){
        const space=remaining.lastIndexOf(' ',end);
        if(space>end*.55) end=space;
      }
      chunks.push(remaining.slice(0,end)); remaining=remaining.slice(end).trimStart();
    }
    text(c,String(n).padStart(2,'0'),268,y,10,marked?rust:'#777e68');
    for(const fragment of chunks){
      if(y>228) break;
      if(marked) {
        c.fillStyle='#e6dfad';
        c.fillRect(codeX-2,y-11,Math.min(maxWidth+4,fragment.length*7.3+3),14);
      }
      text(c,fragment,codeX,y,fontSize,marked?ink:'#637366',undefined,marked?650:450);
      y+=16;
    }
  }
  stroke(c,[[28,239],[551,239]],'#8e9d84',.85);
  text(c,'CODEMIND',28,254,9,ink);
  text(c,`L${meta.start} - L${meta.end}`,477,254,9,ink);
  if(s.stage===3 && rank>=0){
    c.save(); c.translate(241,188); c.rotate(-.19);
    stroke(c,[[-12,1],[-5,9],[11,-13]],rust,3.5); c.restore();
  }
  return canvas;
}

export function proofIllustration() {
  let key, sheet;
  return function draw(c,s) {
    const next=[s.source,s.stage,s.run.question,s.optics.naturalWidth,s.fontReady].join('/');
    if(key!==next){ sheet=proofSheet(s); key=next; }
    // The loupe samples the same proof texture, in its own local coordinates.
    const tilt=-.066+s.hoverX*.011+s.turn*.055;
    const shear=-.075;
    const cx=352+9*s.turn, cy=195-9*s.turn;
    const mount=(offX,offY,angle) => {
      c.translate(cx+offX,cy+offY); c.rotate(angle);
      c.transform(1,0,shear,.94,0,0); c.translate(-width/2,-height/2);
    };
    const back=(dx,dy,angle,fill,edge,n) => {
      c.save(); mount(dx,dy,angle);
      c.shadowColor='rgba(19,41,30,.20)'; c.shadowBlur=12; c.shadowOffsetY=5;
      c.fillStyle=fill; c.fillRect(0,0,width,height); c.shadowColor='transparent';
      c.strokeStyle=edge; c.lineWidth=1; c.strokeRect(.5,.5,width-1,height-1);
      for(let i=0;i<5;i++) stroke(c,[[17,height-13-i*3.5],[width-18,height-13-i*3.5]],edge,.6);
      for(let i=0;i<50;i++) c.fillRect(16+i*2.7,15,1+i%2,13);
      text(c,n,width-66,27,12,edge); c.restore();
    };
    const fan=s.phase*.018+s.turn*.048;
    back(-2,12,.051+fan,'#235446','#83a68b','INDEX');
    back(12,8,.015+fan*.56,'#c9caa9','#8c987c','CODE');
    back(4,5,tilt+.027,'#e4d9b6','#b4a78b','L.');
    c.save(); mount(0,0,tilt);
    c.shadowColor='rgba(21,44,30,.22)'; c.shadowBlur=10; c.shadowOffsetY=5;
    c.drawImage(sheet,0,0,width,height); c.shadowColor='transparent';
    c.strokeStyle='#879880'; c.lineWidth=1; c.strokeRect(0,0,width,height);
    c.restore();

    const world=(x,y)=>{
      const dx=x-width/2+shear*(y-height/2), dy=(y-height/2)*.94;
      return [cx+dx*Math.cos(tilt)-dy*Math.sin(tilt),cy+dx*Math.sin(tilt)+dy*Math.cos(tilt)];
    };
    const idleX=385+Math.sin(s.time*.00054)*13, idleY=154+Math.sin(s.time*.0007)*4+(s.phase-2)*5;
    const focus=world(idleX,idleY);
    const mx=lerp(focus[0],s.pointX,s.hover), my=lerp(focus[1],s.pointY,s.hover);
    const dx=mx-cx,dy=my-cy;
    const localY=(-dx*Math.sin(tilt)+dy*Math.cos(tilt))/.94+height/2;
    const localX=dx*Math.cos(tilt)+dy*Math.sin(tilt)-shear*(localY-height/2)+width/2;
    const sx=clamp(localX,33,width-33),sy=clamp(localY,33,height-33);
    const [x,y]=world(sx,sy), radius=48;
    c.save(); c.translate(x,y);
    c.save(); c.rotate(.89);
    c.shadowColor='rgba(29,38,24,.30)'; c.shadowBlur=6; c.shadowOffsetY=5;
    polygon(c,[[43,-5],[69,-5],[72,-8],[116,-8],[120,-5],[120,5],[116,8],[72,8],[69,5],[43,5]],'#315344');
    c.shadowColor='transparent';
    for(let i=74;i<116;i+=3) stroke(c,[[i,-6],[i-2,6]],'#839077',1);
    c.fillStyle='#bc8052'; c.fillRect(64,-6,7,12);
    c.restore();
    c.shadowColor='rgba(46,40,22,.33)'; c.shadowBlur=9; c.shadowOffsetY=5;
    circle(c,0,0,radius+6,'#243c31'); c.shadowColor='transparent';
    c.save(); c.beginPath(); c.arc(0,0,radius,0,tau); c.clip();
    c.scale(1.78,1.78); c.rotate(tilt); c.transform(1,0,shear,.94,0,0);
    c.drawImage(sheet,-sx,-sy,width,height); c.restore();
    const brass=c.createLinearGradient(-42,-38,42,44);
    for(const [t,col] of [[0,'#e2c69d'],[.22,'#798776'],[.51,'#364e41'],[.7,'#b3a180'],[1,'#edd0a0']]) brass.addColorStop(t,col);
    circle(c,0,0,radius+2,null,brass,5);
    circle(c,0,0,radius-1,null,'#253c32',1);
    c.beginPath(); c.arc(0,0,radius-6,3.46,4.65); c.strokeStyle='rgba(255,255,253,.82)'; c.lineWidth=2.2; c.stroke();
    c.restore();
    const corners=[[0,0],[width,0],[width,height],[0,height]].map(([x,y])=>world(x,y));
    return [{key:s.source,x,y,r:radius+8,polygon:corners}];
  };
}
