export const W = 760, H = 390, tau = Math.PI * 2;
export const mono = 'Menlo, Consolas, monospace';
export const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = value => { const t = clamp(value); return t*t*(3-2*t); };
export const basename = path => path.split('/').at(-1);

export function stroke(ctx, points, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function polygon(ctx, points, color) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function circle(ctx, x, y, radius, fill, edge, weight = 1) {
  ctx.beginPath();
  ctx.arc(x,y,radius,0,tau);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = weight; ctx.stroke(); }
}

export function text(ctx, content, x, y, size, color, family = mono, weight = 500) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.fillText(content,x,y);
}

export function cross(ctx, x, y, color) {
  stroke(ctx,[[x-5,y],[x+5,y]],color);
  stroke(ctx,[[x,y-5],[x,y+5]],color);
  circle(ctx,x,y,2.2,null,color,.7);
}

export function surface(w, h, density = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w*density);
  canvas.height = Math.round(h*density);
  const ctx = canvas.getContext('2d');
  ctx.scale(density,density);
  return {canvas,ctx};
}
