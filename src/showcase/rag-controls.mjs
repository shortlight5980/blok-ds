import { codeLines, examples, modes, panel, retrieve, sceneDescriptions, sources, stages } from './rag.mjs';
import { mountRagArt } from './rag-art.mjs';

const root = document.querySelector('[data-rag]');
const get = selector => root.querySelector(selector);
const tabs = [...root.querySelectorAll('[data-rag-mode]')];
const buttons = [...root.querySelectorAll('[data-rag-stage]')];
const files = JSON.parse(get('[data-rag-files]').textContent);
const standalone = document.body.hasAttribute('data-rag-standalone');
const contextLink = standalone ? document.querySelector('[data-rag-home]') : get('[data-rag-open]');
const contextPath = new URL(contextLink.href).pathname;
const params = new URLSearchParams(standalone ? location.hash.slice(1) : history.state?.rag ?? location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const play = get('[data-rag-play]');
const exampleSelect = get('#rg-case');
const queryTerms = get('[data-rag-terms]');
const view = get('#rg-panel');
const dialog = get('.rg-dialog');
const artFile=get('[data-art-file]');
const artButton=get('[data-art-motion]');
let motion=true, selectedSource, available=[];
function readState(params) {
  return {
    mode: Object.hasOwn(modes, params.get('view')) ? params.get('view') : 'B',
    example: Object.hasOwn(examples, params.get('case')) ? params.get('case') : 'drafts',
    stage: /^[0-3]$/.test(params.get('step') ?? '') ? Number(params.get('step')) : 3,
  };
}
let {mode, example, stage}=readState(params);
let timer = 0;
let playing = false;
let opener;
const art=mountRagArt(get('[data-rag-art]'),root,files,sources,reduced,key=>openSource(key,artFile));

function syncMotion() {
  const on=motion&&!reduced.matches;
  artButton.disabled=reduced.matches;
  artButton.setAttribute('aria-pressed', String(!on));
  artButton.title=reduced.matches?'已启用减少动态效果':on?'暂停图形动效':'播放图形动效';
  artButton.setAttribute('aria-label',artButton.title);
  art.motion(on);
}

function selectSource(key,run) {
  selectedSource=key;
  const source=sources[key];
  artFile.dataset.ragSource=key;
  artFile.querySelector('span').textContent=`${source.file.split('/').at(-1)} · ${source.highlights.map(n=>`L${n}`).join(', ')}`;
  artFile.title=`查看 ${source.file} 源码`;
  art.update(mode,run,stage,key);
}
for(const [selector,offset] of [['[data-art-prev]',-1],['[data-art-next]',1]]){
  get(selector).addEventListener('click',()=>{
    pause();
    const index=(available.indexOf(selectedSource)+offset+available.length)%available.length;
    selectSource(available[index],retrieve(files,example));
  });
}
artButton.addEventListener('click',()=>{motion=!motion;syncMotion();});

function updatePlay() {
  let state = stage === 3 ? 'ended' : 'paused';
  if (playing) state = 'playing';
  else if (reduced.matches) state = stage === 3 ? 'restart' : 'step';
  const labels = { playing: '暂停流程', ended: '重播流程', paused: '继续流程', restart: '从分块索引开始', step: '查看下一阶段' };
  play.dataset.playback = state;
  play.setAttribute('aria-label', labels[state]);
  play.title = labels[state];
}

function pause() {
  clearTimeout(timer);
  playing = false;
  updatePlay();
}

function render(announce = true) {
  root.dataset.mode = mode;
  get('[data-rag-title]').textContent=modes[mode];
  exampleSelect.value = example;
  for (const tab of tabs) {
    const active = tab.dataset.ragMode === mode;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === stage)));
  view.setAttribute('aria-labelledby', `rg-tab-${mode}`);
  const run=retrieve(files,example);
  if (queryTerms) queryTerms.textContent = run.terms.join(' · ');
  available=stage===0?Object.keys(sources):run.hits.map(hit=>hit.key);
  get('[data-rag-reading]').innerHTML = panel(files, mode, run, stage);
  get('[data-rag-art]').setAttribute('aria-label',sceneDescriptions[mode]);
  selectSource(available.includes(selectedSource)?selectedSource:available[0],run);
  const state = new URLSearchParams({view: mode, case: example, step: String(stage)});
  if (standalone) {
    contextLink.href = `${contextPath}?${state}#rag`;
    if (announce) history.replaceState(history.state, '', `#${state}`);
  } else {
    contextLink.href = `${contextPath}#${state}`;
    if (announce) history.replaceState({...history.state, rag: state.toString()}, '');
  }
  if (announce) get('[data-rag-status]').textContent = `${modes[mode]}，${stages[stage]}。${examples[example].question}`;
  updatePlay();
}

function advance() {
  stage++;
  if (stage === 3) pause();
  render();
  if (playing) timer = setTimeout(advance, 2200);
}

play.addEventListener('click', () => {
  if (playing) { pause(); return; }
  if (reduced.matches) {
    stage = (stage + 1) % stages.length;
    render();
    return;
  }
  if (stage === 3) stage = 0;
  playing = true;
  render();
  timer = setTimeout(advance, 2200);
});
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => {
    if (mode === tab.dataset.ragMode) return;
    mode = tab.dataset.ragMode;
    render();
  });
  tab.addEventListener('keydown', event => {
    const next = {ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  });
});
buttons.forEach((button, index) => button.addEventListener('click', () => {
  pause();
  stage = index;
  render();
}));
exampleSelect.addEventListener('change', () => {
  pause();
  example = exampleSelect.value;
  render();
});
view.addEventListener('click', event => {
  const link = event.target.closest('[data-rag-source]');
  if (!link) return;
  openSource(link.dataset.ragSource, link);
});
function openSource(key, link) {
  pause();
  const {file, highlights} = sources[key];
  if(available.includes(key)) selectSource(key,retrieve(files,example));
  opener = link;
  get('#rg-source-title').textContent = `${file} · ${highlights.map(line => `L${line}`).join(', ')}`;
  get('.rg-source-body').innerHTML = codeLines(files[file], 1, highlights);
  dialog.showModal();
  art.cover(true);
  get('[data-rag-close]').focus();
  dialog.querySelector('[data-highlight]').scrollIntoView({block: 'nearest', behavior: 'instant'});
}
get('[data-rag-close]').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {art.cover(false);opener?.focus({preventScroll: true});});
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && playing) pause(); }).observe(root);
reduced.addEventListener('change', () => {pause();syncMotion();});
if(standalone) window.addEventListener('hashchange',()=>{
  const next=new URLSearchParams(location.hash.slice(1));
  if(!['view','case','step'].some(key=>next.has(key))) return;
  pause();
  if(dialog.open) dialog.close();
  ({mode,example,stage}=readState(next));
  render();
});
render(false);
syncMotion();
