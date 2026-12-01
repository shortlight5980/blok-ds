export const sources = {
  filter: { file: 'src/lib/posts.ts', start: 6, end: 10, highlights: [7, 8], name: '草稿过滤' },
  feed: { file: 'src/pages/rss.xml.js', start: 9, end: 13, highlights: [11], name: '订阅入口' },
  fields: { file: 'src/pages/rss.xml.js', start: 17, end: 22, highlights: [18, 20], name: '条目映射' },
  schema: { file: 'src/content.config.ts', start: 6, end: 8, highlights: [7, 8], name: '文章字段' },
};

export const examples = {
  drafts: {
    question: '为什么发布后的 RSS 里没有草稿？',
    terms: ['draft', 'getPosts', 'rss'],
    answers: {
      filter: ['生产构建时，getPosts() 会过滤标记为草稿的', '文章。'],
      feed: ['RSS 直接使用这份列表，因此订阅里也看不到', '草稿。'],
    },
    notes: { filter: '开发环境放行草稿，生产环境检查 draft 标记。', feed: '订阅入口复用文章列表的筛选规则。' },
  },
  dates: {
    question: 'RSS 条目的标题和发布日期取自哪里？',
    terms: ['title', 'pubDate', 'date', 'items'],
    answers: {
      fields: ['生成订阅条目时，title 取文章标题，pubDate 取文章', '日期。'],
      schema: ['这两个值来自文章元数据，集合定义会把 date 转为', '日期。'],
    },
    notes: { fields: '映射条目时分别读取 post.data.title 和 post.data.date。', schema: '集合要求标题为字符串，并将文章日期转换为 Date。' },
  },
};

export const modes = { A: '检索地形', B: '纸本校样', C: '光束分选' };
export const sceneDescriptions = {
  A: '四座地形峰对应四个源码片段，峰高随命中词数变化。拖动可旋转，点峰标查看源码。',
  B: '镜组版画与源码印在同一张校样上。移动放大镜可查阅纸面，点图可看该片段。',
  C: '四条输入光路经过棱镜，命中的两条光束通向各自的引用。点光束末端可看源码。',
};
export const stages = ['分块索引', '检索片段', '组装上下文', '生成与引用'];
const keys = Object.keys(sources);
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const shortFile = file => file.split('/').at(-1);
const two = value => String(value).padStart(2, '0');

export function retrieve(files, example) {
  const query = examples[example];
  const matches = keys.map(key => {
    const {file, start, end} = sources[key];
    const content = files[file].slice(start - 1, end).join('\n').toLowerCase();
    return { key, terms: query.terms.filter(term => content.includes(term.toLowerCase())) };
  }).filter(hit => hit.terms.length).sort((a,b) => b.terms.length - a.terms.length);
  return { ...query, hits: matches.slice(0, 2) };
}

function reference(key, label) {
  const {file, highlights} = sources[key];
  return `<button class="rg-ref" type="button" data-rag-source="${key}" aria-label="查看 ${file} 第 ${highlights.join('、')} 行">${label}</button>`;
}

function location(key) {
  const {file, start, end} = sources[key];
  return `${shortFile(file)} <span>L${start}–${end}</span>`;
}

export function codeLines(lines, first, highlights) {
  return lines.map((line, index) => {
    const number = first + index;
    return `<div class="rg-code-line"${highlights.includes(number) ? ' data-highlight' : ''}><span aria-hidden="true">${two(number)}</span><code>${escape(line.trimEnd()) || ' '}</code></div>`;
  }).join('');
}

function contextPassages(files, run) {
  return `<ol class="rg-context">${run.hits.map(({key}, index) => {
    const {file, highlights} = sources[key];
    return `<li><div class="rg-context-source"><span>[${index + 1}]</span>${reference(key, location(key))}</div>
      ${highlights.map(line => codeLines([files[file][line - 1]], line, highlights)).join('')}</li>`;
  }).join('')}</ol>`;
}

function answer(run) {
  return run.hits.map(({key}, i) => {
    const [sentence, ending] = run.answers[key];
    return `${escape(sentence)}<span class="rg-cited">${escape(ending)}<sup>${reference(key, `[${i+1}]`)}</sup></span>`;
  }).join('');
}

function snapshot(run, stage) {
  const labels = [
    ['索引范围', '把源码按职责切成四段，每段保留文件路径和起止行号。'],
    ['命中的片段', `用 ${run.terms.join('、')} 匹配源码，按命中词数选出前两段。`],
    ['送入生成的上下文', '把问题和两个代码片段放在一起，给每段附上独立的来源编号。'],
    ['示例回答', answer(run)],
  ];
  return labels[stage];
}

function sourceList(run, stage, margin = false) {
  const items = stage === 0 ? keys.map(key => ({key})) : run.hits;
  return `<ol class="rg-sources">${items.map(({key, terms}, i) => `<li>
    <span class="rg-note-no">${stage ? `[${i+1}]` : two(i+1)}</span>
    <div>${reference(key, location(key))}${margin && stage === 3 ? `<p>${run.notes[key]}</p>` : `<small>${terms && stage === 1 ? terms.join(' · ') : sources[key].name}</small>`}</div>
  </li>`).join('')}</ol>`;
}

export function panel(files, mode, run, stage) {
  const [title, body] = snapshot(run, stage);
  return `<h3 class="rg-caption"><i></i>${title}</h3><p class="rg-prose">${body}</p>
    ${stage === 2 ? contextPassages(files, run) : sourceList(run, stage, mode === 'B')}`;
}

function figure(icon) {
  const button = (glyph, label, attr) => `<button type="button" ${attr} title="${label}" aria-label="${label}">${icon(glyph)}</button>`;
  return `<figure class="rg-figure">
    <div class="rg-drawing"><canvas data-rag-art role="img" aria-label="${sceneDescriptions.B}"></canvas></div>
    <figcaption><span class="rg-file-tools">
      ${button('arrow-left', '上一处来源', 'data-art-prev')}
      ${button('arrow-right', '下一处来源', 'data-art-next')}
      <button class="rg-file" type="button" data-art-file data-rag-source="filter"><span>posts.ts · L7, L8</span>${icon('arrow-up-right')}</button></span>
      <button type="button" data-art-motion aria-label="暂停图形动效" title="暂停图形动效">${icon('pause')}${icon('play')}</button>
    </figcaption></figure>`;
}

export function ragSection(files, icon, standalone, studyPath) {
  const heading = standalone ? 'h1' : 'h2';
  const questionSelect = `<span class="rg-select"><select id="rg-case">${Object.entries(examples).map(([id, item]) => `<option value="${id}">${item.question}</option>`).join('')}</select>${icon('chevron-down')}</span>`;
  const repository = `<span class="rg-repo">${icon('folder-code')}<span>blok-ds</span></span>`;
  const question = standalone
    ? `<div class="rg-query"><div class="rg-query-label">${icon('search')}<label for="rg-case">示例问题</label></div>${questionSelect}${repository}</div>`
    : `<div class="rg-home-question"><label class="sr" for="rg-case">示例问题</label>${questionSelect}
        <div class="rg-query-meta">${repository}<span class="rg-terms">检索词 <code data-rag-terms>${examples.drafts.terms.join(' · ')}</code></span></div></div>`;
  return `<section id="rag" class="rag" data-rag data-mode="B" aria-labelledby="rg-title"><div class="wrap">
    <div class="rg-heading${standalone ? '' : ' rg-heading-home'}"><div class="rg-identity"><p class="rg-byline">CodeMind <span>/</span> 检索增强生成</p>
      <${heading} id="rg-title">RAG <span data-rag-title>${modes.B}</span></${heading}></div>
      ${standalone ? '' : question}
      <div class="rg-switch"><div class="rg-tabs" role="tablist" aria-label="RAG 三种呈现">${Object.entries(modes).map(([letter, name]) =>
        `<button type="button" role="tab" data-rag-mode="${letter}" id="rg-tab-${letter}" aria-controls="rg-panel" aria-selected="${letter==='B'}" tabindex="${letter==='B' ? 0 : -1}"><b>${letter}</b><span>${name}</span></button>`).join('')}</div>
      ${standalone ? '' : `<a class="rg-detach" data-rag-open href="${studyPath}" aria-label="单独打开 RAG 方案" title="单独打开 RAG 方案">${icon('arrow-up-right')}</a>`}</div></div>
    ${standalone ? question : ''}
    <div class="rg-transport"><button class="rg-play" type="button" data-rag-play title="重播流程" aria-label="重播流程" data-playback="ended">${icon('play')}${icon('pause')}${icon('rotate-ccw')}${icon('arrow-right')}</button>
    <div class="rg-stages" role="group" aria-label="RAG 处理阶段">${stages.map((name, i) => `<button type="button" data-rag-stage="${i}" aria-pressed="${i===3}"><i></i><span>${name}</span></button>`).join('')}</div></div>
    <div class="rg-panel" id="rg-panel" role="tabpanel" aria-labelledby="rg-tab-B" tabindex="0">
      ${figure(icon)}<div class="rg-reading" data-rag-reading>${panel(files, 'B', retrieve(files, 'drafts'), 3)}</div></div>
    <p class="sr" data-rag-status role="status"></p>
    <dialog class="rg-dialog" aria-labelledby="rg-source-title"><header><div><span>来源代码 · blok-ds</span><h3 id="rg-source-title"></h3></div><button type="button" class="icon-btn" data-rag-close aria-label="关闭源码" title="关闭">${icon('x')}</button></header><div class="rg-source-body"></div></dialog>
    <script type="application/json" data-rag-files>${JSON.stringify(files).replaceAll('<', '\\u003c')}</script>
  </div></section>`;
}
