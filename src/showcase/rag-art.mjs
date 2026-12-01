import { W, H, clamp, lerp } from './rag-paint.mjs';
import { terrainIllustration } from './rag-terrain.mjs';
import { proofIllustration } from './rag-proof.mjs';
import { spectrumIllustration } from './rag-spectrum.mjs';
import opticsUrl from './assets/rag-optics.jpg?url';
import prismUrl from './assets/rag-prism.jpg?url';

function contains(target, x, y) {
  if (Math.hypot(target.x-x,target.y-y) <= target.r) return true;
  if (target.label) {
    const [left,top,w,h]=target.label;
    if(x>=left && x<=left+w && y>=top && y<=top+h) return true;
  }
  if (!target.polygon) return false;
  const sides=target.polygon.map(([a,b],i,points)=>{
    const [c,d]=points[(i+1)%points.length];
    return (c-a)*(y-b)-(d-b)*(x-a);
  });
  return sides.every(n=>n>=0)||sides.every(n=>n<=0);
}

export function mountRagArt(canvas, root, files, sources, reduced, onPick) {
  const ctx=canvas.getContext('2d',{alpha:false});
  if (!ctx) {
    const image = new Image();
    image.src = opticsUrl;
    image.alt = '光学镜组版画，检索阶段和引用见下方正文。';
    canvas.after(image);
    canvas.hidden = true;
    return { update() {}, motion() {}, cover() {} };
  }
  const art={A:terrainIllustration(),B:proofIllustration(),C:spectrumIllustration};
  const state={
    files,sources,keys:Object.keys(sources),phase:3,yaw:.47,time:800,
    pointX:380,pointY:190,hover:0,hoverX:0,hoverY:0,turn:0,
    optics:new Image(),prism:new Image(),fontReady:false,levels:[55,55,55,55],
  };
  let targets=[], goalLevels=[], goalYaw=state.yaw, pointer=null, gesture=null;
  let frame=0,last=0,visible=false,ambient=true,occluded=false,dirty=true;
  let box,background,offsetX,offsetY;
  function invalidate() {
    dirty=true;
    if(visible && !occluded && !document.hidden && !frame) frame=requestAnimationFrame(draw);
  }
  state.optics.onload=state.prism.onload=invalidate;
  document.fonts.ready.then(()=>{state.fontReady=true;invalidate();});
  function palette() {
    state.dark=document.documentElement.dataset.theme==='dark';
    background=getComputedStyle(root).backgroundColor;
    invalidate();
  }
  new MutationObserver(palette).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  function resize() {
    box=canvas.getBoundingClientRect();
    if(!box.width || !box.height) return;
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(box.width*dpr); canvas.height=Math.round(box.height*dpr);
    state.scale=Math.min(box.width/W,box.height/H);
    state.density=Math.max(1,Math.min(2,state.scale*dpr));
    offsetX=(box.width-W*state.scale)/2; offsetY=(box.height-H*state.scale)/2;
    invalidate();
  }
  new ResizeObserver(resize).observe(canvas);
  function draw(now) {
    frame=0;
    if(!state.run || !box?.width || !visible || document.hidden || occluded) {last=0;return;}
    const moving=ambient&&!reduced.matches;
    const delta=last?Math.min(55,now-last):17;
    if(!dirty && moving && delta<30) {frame=requestAnimationFrame(draw);return;}
    last=now;
    const ease=moving?1-Math.exp(-delta/95):1;
    const approach=(value,to)=>Math.abs(value-to)<.004?to:lerp(value,to,ease);
    if(moving) state.time+=delta;
    state.phase=approach(state.phase,state.stage);
    state.yaw=approach(state.yaw,goalYaw);
    state.hover=approach(state.hover,Number(Boolean(pointer)));
    state.hoverX=approach(state.hoverX,pointer?pointer.x/W*2-1:0);
    state.hoverY=approach(state.hoverY,pointer?pointer.y/H*2-1:0);
    state.turn=approach(state.turn,0);
    if(pointer){ state.pointX=approach(state.pointX,pointer.x); state.pointY=approach(state.pointY,pointer.y); }
    state.levels=state.levels.map((v,i)=>approach(v,goalLevels[i]));
    const ratio=canvas.width/box.width;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.fillStyle=background; ctx.fillRect(0,0,box.width,box.height);
    ctx.translate(offsetX,offsetY); ctx.scale(state.scale,state.scale);
    ctx.save(); targets=art[state.mode](ctx,state); ctx.restore();
    dirty=false;
    if(moving) frame=requestAnimationFrame(draw);
  }
  function wake() {
    last=0;
    if(!visible || document.hidden || occluded){
      cancelAnimationFrame(frame); frame=0;
    } else invalidate();
  }
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake();}).observe(canvas);
  document.addEventListener('visibilitychange',wake);
  reduced.addEventListener('change',invalidate);
  function point(event) {
    const b=canvas.getBoundingClientRect();
    return {x:(event.clientX-b.left-offsetX)/state.scale,y:(event.clientY-b.top-offsetY)/state.scale};
  }
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0) return;
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY,yaw:goalYaw,moved:false};
    pointer=point(event); canvas.setPointerCapture(event.pointerId); invalidate();
  });
  canvas.addEventListener('pointermove',event=>{
    pointer=point(event);
    if(gesture && event.pointerId===gesture.id) {
      const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
      if(Math.hypot(dx,dy)>5) gesture.moved=true;
      if(state.mode==='A') goalYaw=clamp(gesture.yaw+dx/box.width*2.8,-.94,.98);
    }
    const hotspot=targets.find(t=>contains(t,pointer.x,pointer.y));
    canvas.style.cursor=gesture?.moved && state.mode==='A'?'grabbing':hotspot?'pointer':state.mode==='A'?'grab':'crosshair';
    invalidate();
  });
  canvas.addEventListener('pointerup',event=>{
    if(gesture?.id!==event.pointerId) return;
    const p=point(event);
    const hit=!gesture.moved&&targets.find(t=>contains(t,p.x,p.y));
    gesture=null;
    if(event.pointerType!=='mouse') pointer=null;
    if(hit) onPick(hit.key);
    invalidate();
  });
  canvas.addEventListener('pointercancel',()=>{gesture=null;pointer=null;invalidate();});
  canvas.addEventListener('pointerleave',()=>{if(!gesture) pointer=null;invalidate();});
  return {
    update(mode,run,stage,source) {
      const changed=state.run && (stage!==state.stage || source!==state.source || mode!==state.mode);
      if(mode!==state.mode){pointer=null;state.hover=0;targets=[];canvas.style.cursor=mode==='A'?'grab':'crosshair';}
      if(mode==='B'&&!state.optics.src) state.optics.src=opticsUrl;
      if(mode==='C'&&!state.prism.src) state.prism.src=prismUrl;
      goalLevels=state.keys.map(key=>{
        const hit=run.hits.find(item=>item.key===key);
        return stage===0?52:hit?68+13*hit.terms.length:24;
      });
      if(!state.run){state.phase=stage;state.levels=[...goalLevels];}
      Object.assign(state,{mode,run,stage,source});
      if(changed) state.turn=1;
      palette();
    },
    motion(on) {ambient=on;invalidate();},
    cover(on) {occluded=on;wake();},
  };
}
