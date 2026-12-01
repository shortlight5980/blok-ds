import { W, basename, circle, clamp, lerp, smooth, stroke, text } from './rag-paint.mjs';

const inputY = [101,149,220,268];
const groups = [
  [[166,242,242],[70,198,240],[160,255,202]],
  [[255,190,126],[255,104,124],[247,155,181]],
];
function spectral(band,t,alpha) {
  const ends=groups[band], side=t<.5 ? 0:1, f=t<.5?t*2:(t-.5)*2;
  return `rgba(${ends[side].map((ch,j)=>Math.round(lerp(ch,ends[side+1][j],f))).join(',')},${alpha})`;
}

export function spectrumIllustration(c,s) {
  const fs=Math.max(12,9/s.scale);
  const linked=s.run.hits.map(hit=>s.keys.indexOf(hit.key));
  const collect=smooth(s.phase), assemble=smooth(s.phase-1), emit=smooth(s.phase-2);
  const tilt=s.hoverY*6;
  for(let x=35;x<W-22;x+=24) for(let y=45;y<338;y+=24) {
    c.fillStyle='#314044'; c.fillRect(x,y,1,1);
  }
  c.setLineDash([2,5]); stroke(c,[[47,186],[711,186]],'#425251',.8); c.setLineDash([]);
  const outputY=linked.map((i,r)=>(r===0?98:252)+(i-1.5)*12+tilt);
  const exitX=[393,424], exitY=[160+tilt*.25,215+tilt*.25];
  const targets=[];
  // File positions are fixed at the input. Output branches follow retrieval rank.
  inputY.forEach((y,i)=>{
    const rank=linked.indexOf(i), hit=rank>=0, lit=hit && collect>.02;
    const selected=s.source===s.keys[i], entry=hit ? [313,186+rank*15] : [308,186+i*5];
    const brightness=hit ? .55+collect*.42 : .49-collect*.30;
    for(let n=0;n<11;n++){
      const k=(n-5)/5;
      c.beginPath(); c.moveTo(61,y+k*2.3);
      c.bezierCurveTo(146,y+k*3.4,235,lerp(y,entry[1],.65)+k*2.6,...entry);
      c.strokeStyle=lit?spectral(rank,.20+n/14,brightness*.54):`rgba(143,166,176,${brightness*.6})`;
      c.lineWidth=n===5?1.5:.75; c.stroke();
    }
    circle(c,56,y,selected?4.5:3,lit?spectral(rank,.45,1):'#71817e');
    text(c,`0${i+1}`,21,y+4,fs,lit?'#ecf2e5':'#96a6a6');
    targets.push({key:s.keys[i],x:52,y,r:19});
    if(lit){
      const t=(s.time*.00026+rank*.55)%1;
      const bloomY=lerp(y,entry[1],t*t*(1.4-.4*t));
      circle(c,lerp(62,entry[0],t),bloomY,2.1,'#e9ffec');
    }
  });
  c.save(); c.globalCompositeOperation='screen';
  if(s.prism.naturalWidth) c.drawImage(s.prism,207,31,300,300);
  else stroke(c,[[219,280],[357,61],[483,280],[219,280]],'#b4ced4',1.6);
  c.restore();
  const yShift=s.hoverY*4;
  linked.forEach((index,rank)=>{
    const start=[313,186+rank*15], edge=[exitX[rank],exitY[rank]];
    const endX=665, endY=outputY[rank], color=rank?'#ffa084':'#8ef4de';
    c.save(); c.globalCompositeOperation='lighter';
    for(let n=0;n<34;n++){
      const u=n/33, offset=(u-.5)*2;
      const yy=edge[1]+offset*2;
      c.beginPath(); c.moveTo(start[0],start[1]+offset);
      c.lineTo(edge[0],yy); c.strokeStyle=spectral(rank,u,collect*(.10+.57*assemble)); c.lineWidth=.8; c.stroke();
      const length=.13*assemble+.87*emit, xx=lerp(edge[0],endX,length);
      const spread=rank===0?15:19;
      c.beginPath(); c.moveTo(edge[0],yy);
      const fringe=offset*spread+yShift;
      c.bezierCurveTo(lerp(edge[0],xx,.36),lerp(yy,endY,.36*length)+fringe*.13*length,
        lerp(edge[0],xx,.78),lerp(yy,endY,.78*length)+fringe*.75*length,xx,lerp(yy,endY+fringe,length)); c.strokeStyle=spectral(rank,u,.16+.42*emit);
      c.lineWidth=1.1; c.stroke();
    }
    if(emit>.07) {
      const progress=((s.time*.00029+rank*.42)%1)*emit;
      const pt=t=>[lerp(edge[0],endX,t),lerp(edge[1],endY+yShift,t)];
      stroke(c,[pt(Math.max(0,progress-.06)),pt(progress)],color,2.4);
      circle(c,...pt(progress),2.4,'#fff8e9');
    }
    c.restore();
    const selected=s.keys[index]===s.source, tag=`[${rank+1}] ${basename(s.sources[s.keys[index]].file)}`;
    if(emit>.05){
      c.save(); c.globalAlpha=emit;
      const top=endY+(rank===0?-24:37)+yShift;
      c.textAlign='right'; text(c,tag,704,top,fs,selected?'#fff9e9':color,undefined,600); c.restore();
      stroke(c,[[671,endY-17+yShift],[676,endY-17+yShift],[676,endY+17+yShift],[671,endY+17+yShift]],color,1.1);
      targets.unshift({key:s.keys[index],x:667,y:endY+yShift,r:25,label:[704-tag.length*fs*.61,top-fs,tag.length*fs*.61+5,fs+7]});
    }
  });
  for(let i=0;i<=60;i++) {
    const x=43+i*11.1; stroke(c,[[x,331],[x,331+(i%5===0?7:3)]],'#687b78',.8);
  }
  for(const [x,label] of [[39,'CHUNK'],[301,'CONTEXT'],[611,'CITATION']]) text(c,label,x,356,fs,'#a4b9b2');
  return targets;
}
