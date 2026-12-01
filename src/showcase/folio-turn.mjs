import { Vector3 } from 'three';

const width = 655, height = 311, strips = 48;
const spine = new Vector3(0, 1, 0);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function folioMap(u, v) {
  const radius = Math.abs(u);
  return [
    321 + u * (u < 0 ? 257 : 252) + v * (40 + 9 * radius) + 5 * Math.sin(v * Math.PI),
    164 + v * 197 - 44 * Math.sin(radius * Math.PI) - (u < 0 ? 24 : 35) * radius,
  ];
}

function outline(points) {
  const path = new Path2D();
  path.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) path.lineTo(...points[i]);
  path.closePath();
  return path;
}

// Integrate the changing tangent out from the sewn edge. The free corners turn
// a little ahead of the binding, and each strip keeps its length in book space.
function rim(progress, v) {
  const angle = Math.PI * progress, lift = Math.sin(angle);
  const arch = (1 - lift) ** 1.4;
  const vertex = new Vector3(), tangent = new Vector3();
  const points = [], shadow = [];
  for (let i = 0; i <= strips; i++) {
    if (i) {
      const radius = (i - 0.5) / strips;
      const localAngle = angle + lift * (1.42 * (radius - 0.43) + 0.30 * v);
      tangent.set(1, 0, 0).applyAxisAngle(spine, -localAngle);
      vertex.addScaledVector(tangent, 1 / strips);
    }
    const [x, y] = folioMap(vertex.x, v);
    const hingeY = 164 + v * 197;
    points.push([x - 10 * vertex.z, hingeY + (y - hingeY) * arch - 78 * vertex.z]);
    shadow.push(folioMap(clamp(vertex.x + 0.27 * vertex.z, -1, 1), v + 0.022 * vertex.z));
  }
  return { points, shadow };
}

function edgePath(top, bottom) {
  return outline([...top, ...bottom.slice().reverse()]);
}

// Use the middle and two tangent vectors of a strip as its texture basis.
function basis(top, bottom, i) {
  const a = top[i], b = top[i + 1], c = bottom[i], d = bottom[i + 1];
  const x = (a[0] + c[0]) / 2, y = (a[1] + c[1]) / 2;
  const ux = (b[0] + d[0]) / 2 - x, uy = (b[1] + d[1]) / 2 - y;
  const vx = (c[0] + d[0] - a[0] - b[0]) / 2, vy = (c[1] + d[1] - a[1] - b[1]) / 2;
  return { x, y, ux, uy, vx, vy, area: ux * vy - uy * vx };
}

function mapPrint(matrix, src, dst, density) {
  const a = (dst.ux * src.vy - dst.vx * src.uy) / src.area;
  const b = (dst.uy * src.vy - dst.vy * src.uy) / src.area;
  const c = (dst.vx * src.ux - dst.ux * src.vx) / src.area;
  const d = (dst.vy * src.ux - dst.uy * src.vx) / src.area;
  matrix.a = a / density; matrix.b = b / density;
  matrix.c = c / density; matrix.d = d / density;
  matrix.e = dst.x - a * src.x - c * src.y;
  matrix.f = dst.y - b * src.x - d * src.y;
}

function flatFace(sign) {
  const edge = (v) => Array.from({length: strips + 1}, (_, i) => folioMap(sign * i / strips, v));
  const top = edge(-0.5), bottom = edge(0.5);
  return {
    outline: edgePath(top, bottom),
    basis: top.slice(1).map((_, i) => basis(top, bottom, i)),
  };
}

function movingLeaf(ctx, progress, front, back, faces, matrix, density, dark) {
  const top = rim(progress, -0.5), bottom = rim(progress, 0.5);
  const lift = Math.sin(Math.PI * progress);
  ctx.save();
  ctx.clip(faces.paper);
  ctx.fillStyle = `rgba(40, 44, 26, ${0.15 * lift})`;
  ctx.shadowColor = `rgba(36, 41, 25, ${0.34 * lift})`;
  ctx.shadowBlur = (2 + 10 * lift) * ctx.getTransform().a;
  ctx.fill(edgePath(top.shadow, bottom.shadow));
  ctx.restore();

  ctx.strokeStyle = dark ? '#485849' : '#65735c';
  ctx.lineWidth = 0.85;
  for (let i = 0; i < strips; i++) {
    const dst = basis(top.points, bottom.points, i);
    if (Math.abs(dst.area) < 0.01) continue;
    const recto = dst.area > 0;
    const source = recto ? front : back;
    mapPrint(matrix, (recto ? faces.right : faces.left).basis[i], dst, density);
    source.pattern.setTransform(matrix);
    const a = top.points[i], b = top.points[i + 1], c = bottom.points[i], d = bottom.points[i + 1];
    // Overlap the preceding strip by a fraction of a pixel to avoid AA seams.
    const overlap = Math.min(0.22, 0.7 / Math.max(1, Math.hypot(dst.ux, dst.uy)));
    const strip = outline([
      [a[0] - (b[0] - a[0]) * overlap, a[1] - (b[1] - a[1]) * overlap],
      b, d, [c[0] - (d[0] - c[0]) * overlap, c[1] - (d[1] - c[1]) * overlap],
    ]);
    ctx.fillStyle = dark ? '#c3c9ab' : '#eee9d0';
    ctx.fill(strip);
    ctx.fillStyle = source.pattern;
    ctx.fill(strip);
    const fold = 1 - Math.min(1, Math.abs(dst.area) / Math.abs(faces.right.basis[i].area));
    ctx.fillStyle = recto
      ? `rgba(79, 64, 37, ${lift * (0.035 + fold * 0.21)})`
      : `rgba(255, 246, 208, ${lift * (0.07 + 0.19 * (1 - fold))})`;
    ctx.fill(strip);
    // Paint in depth order: a curled edge can cover earlier parts of either rim.
    ctx.beginPath();
    ctx.moveTo(...a); ctx.lineTo(...b);
    ctx.moveTo(...c); ctx.lineTo(...d);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(...top.points[strips]); ctx.lineTo(...bottom.points[strips]);
  ctx.stroke();
  return { top: top.points, bottom: bottom.points };
}

function bookmark(ctx, progress, leaf, dark) {
  const release = Math.min(1, progress / 0.35);
  const tension = 1 - release * release * (3 - 2 * release);
  const points = [[0.77,-0.50],[0.83,-0.50],[0.83,0.58],[0.805,0.54],[0.775,0.59]];
  const ribbon = points.map(([u, v]) => {
    const flat = folioMap(u, v);
    if (!leaf || !tension) return flat;
    const i = Math.floor(u * strips), f = u * strips - i;
    const pull = tension * (0.14 + 0.74 * (v + 0.5));
    return flat.map((value, axis) => {
      const top = leaf.top[i][axis] * (1 - f) + leaf.top[i + 1][axis] * f;
      const bottom = leaf.bottom[i][axis] * (1 - f) + leaf.bottom[i + 1][axis] * f;
      return value + (top + (bottom - top) * (v + 0.5) - value) * pull;
    });
  });
  ctx.fillStyle = dark ? '#b75339' : '#af482e';
  ctx.fill(outline(ribbon));
}

export function createFolioTurn(print, reveal) {
  const right = flatFace(1), left = flatFace(-1);
  const paper = new Path2D();
  paper.addPath(left.outline); paper.addPath(right.outline);
  const faces = { right, left, paper };
  const split = outline([
    [296, -20], ...Array.from({length: 25}, (_, i) => folioMap(0, i / 24 - 0.5)),
    [346, height], [width, height], [width, -20],
  ]);
  const matrix = new DOMMatrix(), prints = new Map();
  let density = 0, night = false, frame = null;
  let position = 0, velocity = 0, target = 0, shown = -1, motion = null;

  function plate(ctx, index) {
    if (!prints.has(index)) {
      const image = document.createElement('canvas');
      image.width = width * density; image.height = height * density;
      const ink = image.getContext('2d');
      ink.scale(density, density);
      const hits = print(ink, index, night);
      prints.set(index, {image, hits, pattern: ctx.createPattern(image, 'no-repeat')});
    }
    return prints.get(index);
  }

  function syncNote() {
    if (shown !== target && Math.abs(position - target) <= 0.5) {
      shown = target;
      reveal(shown);
    }
  }
  function settle() {
    position = target; velocity = 0; motion = null;
    syncNote();
  }
  function advance(now) {
    if (!motion) return;
    const { start, control, time, duration } = motion;
    const t = clamp((now - time) / duration, 0, 1), rest = 1 - t;
    if (t === 1) { settle(); return; }
    position = clamp(rest ** 3 * start + 3 * rest ** 2 * t * control + t * t * (3 - 2 * t) * target, 0, 3);
    velocity = (3 * rest ** 2 * (control - start) + 6 * rest * t * (target - control)) / duration;
    syncNote();
  }
  function seek(index, instant) {
    if (index === target && !instant) { syncNote(); return false; }
    const now = performance.now();
    advance(now);
    target = index;
    if (instant || Math.abs(target - position) < 0.0001) { settle(); return true; }
    const duration = 405 + 235 * Math.sqrt(Math.abs(target - position));
    // Preserve momentum on retargeting, with just a small coast on reversal.
    const coast = velocity * duration / 3;
    const control = position + clamp(coast, Math.min(-0.14, target - position), Math.max(0.14, target - position));
    motion = { start: position, control: clamp(control, 0, 3), time: now, duration };
    syncNote();
    return true;
  }

  function draw(ctx, w, h, dpr, dark, time) {
    advance(time);
    const scale = Math.min(w / width, h / height);
    const resolution = clamp(Math.ceil(dpr * scale), 1, 3);
    if (night !== dark || density !== resolution) {
      prints.clear(); night = dark; density = resolution;
    }
    frame = { scale, x: (w - width * scale) / 2, y: (h - height * scale) / 2 + 14 * scale };
    ctx.translate(frame.x, frame.y); ctx.scale(scale, scale);
    const lower = Math.floor(position), phase = position - lower;
    const front = plate(ctx, lower);
    ctx.drawImage(front.image, 0, 0, width, height);
    let leaf;
    if (phase > 0) {
      const back = plate(ctx, lower + 1);
      ctx.save(); ctx.clip(split);
      ctx.drawImage(back.image, 0, 0, width, height);
      ctx.restore();
      leaf = movingLeaf(ctx, phase, front, back, faces, matrix, density, dark);
    }
    bookmark(ctx, phase, leaf, dark);
  }

  return {
    seek, draw, settle,
    clearPrints() { prints.clear(); },
    get moving() { return motion !== null; },
    hit([px, py]) {
      if (motion || !frame) return;
      const x = (px - frame.x) / frame.scale, y = (py - frame.y) / frame.scale;
      return prints.get(target)?.hits.find(({pts: [a,,c]}) =>
        x >= a[0] && x <= c[0] && y >= a[1] && y <= c[1])?.index;
    },
  };
}
