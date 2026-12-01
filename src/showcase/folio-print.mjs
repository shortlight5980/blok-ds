import { folioMap } from './folio-turn.mjs';
const mix = (a, b, t) => a + (b - a) * t;
const mono = 'Menlo, Consolas, monospace';
const serif = 'Specimen, Georgia, serif';
const tau = Math.PI * 2;
const path = (ctx, points, fill, stroke, width = 1, close = true) => {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  points.slice(1).forEach((p) => ctx.lineTo(...p));
  if (close) ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
};
const line = (ctx, pts, color, width = 1) => path(ctx, pts, null, color, width, false);
const rect = (ctx, x, y, w, h, fill, edge, weight = 1) => {
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = weight; ctx.strokeRect(x, y, w, h); }
};
function text(ctx, str, x, y, size, color, family = mono, weight = '400') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillText(str, x, y);
}
const cross = (ctx, x, y, color, r = 4) => {
  line(ctx, [[x-r,y],[x+r,y]], color);
  line(ctx, [[x,y-r],[x,y+r]], color);
};
const circle = (ctx, x, y, radius, fill, edge) => {
  ctx.beginPath(); ctx.arc(x, y, radius, 0, tau);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke(); }
};
function sample(count, fn) {
  return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
}

export function printFolio(ctx, index, dark) {
  const green = dark ? '#b4c69e' : '#2e5142', edge = dark ? '#263c32' : '#45654f';
  const left = dark ? '#a7b394' : '#dce3c8', right = dark ? '#cbd0b3' : '#f4efd8';
  const red = dark ? '#b75339' : '#af482e', ink = '#2d4b3b';
  const map = folioMap;
  const page = (sign) => [...sample(48,t=>map(sign*t,-.5)), ...sample(10,t=>map(sign,t-.5)), ...sample(48,t=>map(sign*(1-t),.5)), ...sample(10,t=>map(0,.5-t))];
  const leftPage = page(-1), rightPage = page(1);
  const offset = (points,dx,dy)=>points.map(([x,y])=>[x+dx,y+dy]);
  for(const pts of [leftPage,rightPage]) path(ctx,offset(pts,3,14),dark?'#15261b':'#35503c',edge,2);
  for(let row=12;row>=1;row--) {
    const c = row%3===1 ? '#849078' : '#d2d7bb';
    [leftPage,rightPage].forEach((pts)=>path(ctx,offset(pts,row*.14,row),c,edge,.62));
  }
  path(ctx,leftPage,left,edge,1.3);path(ctx,rightPage,right,edge,1.3);
  for(const sign of [-1,1]){
    for(let k=1;k<175;k++){
      const u=k/176;
      const density=sign<0 ? .45+.46*Math.abs(Math.cos(u*Math.PI*1.7)) : .56+.43*Math.cos(u*Math.PI*2.2);
      if(k%3 && density<.68)continue;
      ctx.globalAlpha=sign<0 ? .20+density*.36 : .07+density*.23;
      const points = sample(14,t=>map(sign*u,t-.49+(Math.sin(k*2.1)*.003)));
      line(ctx,points,ink,k%4===0?.85:.42);
    }
    ctx.globalAlpha=1;
    const printedRule = (v,color,weight=.8) => line(ctx,sample(38,t=>map(sign*(.08+.82*t),v)),color,weight);
    printedRule(-.37,green); printedRule(.38,green);
  }
  // Each chapter prints a different path through the same illustrated spread.
  for(let r=0;r<55;r++){
    const f=r/54;
    const pts=sample(108,t=>{
      const u=-.90+.79*t;
      const wave=Math.sin(t*Math.PI*2+.15+index*.65)*.17*Math.sin(t*Math.PI);
      const gather = [1,1-.72*Math.sin(t*Math.PI)**3,.50+.50*t,1-.63*t][index];
      const v=.035+(.51*f-.255)*gather+wave*Math.sin(f*Math.PI)-.08*Math.sin(t*Math.PI*2.9)*Math.sin(f*Math.PI);
      return map(u,v);
    });
    line(ctx,pts,ink,(r%7===0?1.7:.8));
  }
  const title = ['Question.','Session.','Retrieve.','Sources.'][index];
  const [tx,ty]=map(.12,-.13);
  ctx.save();ctx.translate(tx,ty);ctx.transform(1,-.28,.19,.96,0,0);
  text(ctx,'CODEMIND  /  FIELD NOTES',0,-22,7.5,ink,mono,'600');
  text(ctx,title,0,11,37,ink,serif);
  ctx.restore();
  for(let r=0;r<8;r++){
    const u=.13+(r%3===0?.013:0), end=[.76,.69,.71,.56,.63,.74,.5,.65][r];
    line(ctx,sample(27,t=>map(mix(u,end,t),.015+r*.033)),r<2?ink:edge,r<2?1.7:1);
  }
  const a=map(.12,.39);text(ctx,`CM    /    0${index+1}`,a[0],a[1]-4,8,ink);
  const trace=sample(70,t=>map(-.87+.72*t,.16-.10*Math.sin(t*Math.PI*2.2+index*.7)));
  line(ctx,trace,red,2.7);
  const actualNodes=[0,.50,1].map(t=>trace[Math.round(t*70)]);
  const tech=['Vue 3','Spring','FastAPI'];
  const hits=actualNodes.map(([x,y],i)=>{
    circle(ctx,x,y,3.6,red);
    const labelWidth=i===2?43:35;
    rect(ctx,x-5,y-20,labelWidth,13,right,ink,.55);
    text(ctx,tech[i],x-2,y-11,8.5,ink,mono,'600');
    return {index:i,pts:[[x-10,y-24],[x+labelWidth,y-24],[x+labelWidth,y+8],[x-10,y+8]]};
  });
  line(ctx,sample(36,t=>map(0,t-.5)),edge,2.1);
  cross(ctx,22,54,green,4);cross(ctx,633,238,green,4);
  return hits;
}
