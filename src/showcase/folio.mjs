import { layers, steps } from './content.mjs';
import { createFolioTurn } from './folio-turn.mjs';
import { printFolio } from './folio-print.mjs';

const section = document.getElementById('codemind');
const find = selector => section.querySelector(selector);
const canvas = find('canvas');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const play = find('[data-play]');
const chapters = [...section.querySelectorAll('[data-step]')];
let current = 0;
let visible = true;
let frame = 0;
let timer = 0;
let animation;
let displayed = 0;

function showChapter(index) {
  const step = steps[index];
  const values = { 'stage-no': `0${index + 1} / 04`, chapter: step.chapter, stack: layers[step.layer].stack,
    duty: step.duty, input: step.input, output: step.output };
  for (const [key, value] of Object.entries(values)) find(`[data-${key}]`).textContent = value;
  if (displayed !== index && !reduced.matches) {
    animation?.cancel();
    animation = find('.folio-text').animate([
      { opacity: 0.68, transform: `translateX(${Math.sign(index - displayed) * 4}px)` },
      { opacity: 1, transform: 'none' },
    ], { duration: 210, easing: 'ease-out' });
  }
  displayed = index;
}
const book = ctx ? createFolioTurn(printFolio, showChapter) : null;
function invalidate() {
  if (book && visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
}
function draw(time) {
  frame = 0;
  const {width, height} = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(width * scale), h = Math.round(height * scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  book.draw(ctx, width, height, scale, document.documentElement.dataset.theme === 'dark', time);
  ctx.restore();
  find('[data-fallback]').hidden = true;
  if (book.moving) invalidate();
}
function updatePlay() {
  const last = current === steps.length - 1;
  play.dataset.mode = timer ? 'playing' : last ? 'done' : 'ready';
  const label = timer ? '暂停演示' : last ? '重新演示' : current ? '继续演示' : '连读链路';
  find('[data-play-label]').textContent = label;
  play.title = current || timer ? label : '模拟提问链路';
  play.setAttribute('aria-label', play.title);
}
function pause() { clearTimeout(timer); timer = 0; updatePlay(); }
function seek(index) {
  current = index;
  for (const [i, button] of chapters.entries()) button.setAttribute('aria-pressed', String(i === index));
  find('[data-prev]').disabled = index === 0;
  find('[data-next]').disabled = index === chapters.length - 1;
  if (book) { book.seek(index, reduced.matches || !visible || document.hidden); invalidate(); }
  else showChapter(index);
  updatePlay();
}
function select(index) { pause(); seek(index); }
function advance() {
  seek(current + 1);
  if (current === chapters.length - 1) pause();
  else timer = setTimeout(advance, 1450);
}
play.addEventListener('click', () => {
  if (timer) { pause(); return; }
  if (reduced.matches) { select((current + 1) % chapters.length); return; }
  if (current === chapters.length - 1) seek(0);
  timer = setTimeout(advance, 1100);
  updatePlay();
});
chapters.forEach((button, i) => button.addEventListener('click', () => select(i)));
find('[data-prev]').addEventListener('click', () => select(current - 1));
find('[data-next]').addEventListener('click', () => select(current + 1));
if (book) {
  canvas.hidden = false;
  canvas.addEventListener('click', event => {
    const r = canvas.getBoundingClientRect();
    select(book.hit([event.clientX - r.left, event.clientY - r.top]) ?? (current + 1) % chapters.length);
  });
  new ResizeObserver(invalidate).observe(canvas);
  new MutationObserver(invalidate).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  document.fonts.ready.then(() => { book.clearPrints(); invalidate(); });
}
function stopMotion() { pause(); book?.settle(); animation?.cancel(); }
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) invalidate(); else stopMotion();
}).observe(section);
document.addEventListener('visibilitychange', () => { if (document.hidden) stopMotion(); else invalidate(); });
reduced.addEventListener('change', () => { stopMotion(); invalidate(); });
seek(0);
