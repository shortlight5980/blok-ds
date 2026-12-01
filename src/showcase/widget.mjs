import { counterPrompt, ideas } from './widget-ideas.mjs';
import { matchExample } from './widget-examples.mjs';

export function mountWidget(bench, reduce) {
  const find = (selector) => bench.querySelector(selector);
  const all = (selector) => [...bench.querySelectorAll(selector)];
  const clock = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const input = find('#qw-prompt');
  const feedback = find('#qw-feedback');
  const idleHint = feedback.textContent;
  const frame = find('iframe');
  const code = find('.code-pane code');
  const htmlPane = find('.code-pane');
  const stage = find('.qw-main');
  const copyStatus = find('[data-copy-status]');
  const editDialog = find('[data-session-dialog]');
  const settings = find('[data-settings-dialog]');
  const sessionList = find('[data-sessions]');
  const records = find('[data-records]');
  const mobileBar = find('[data-library-toggle]');
  const smallScreen = matchMedia('(max-width: 700px)');
  const clone = (selector) => find(selector).content.firstElementChild.cloneNode(true);
  const newSession = () => ({
    name: '新会话', created: Date.now(), turns: [], draft: '', pending: null,
    selected: 0, view: 'preview', device: find('[data-default-device]').value,
  });
  let active = newSession();
  const sessions = [active];
  let rendered = null;
  let editing = null;

  function setDrawer(open) {
    bench.dataset.libraryOpen = String(open);
    mobileBar.setAttribute('aria-expanded', String(open));
  }
  function renderSessions() {
    const rows = sessions.map((session) => {
      const row = clone('#qw-session-row');
      const link = row.querySelector('[data-select-session]');
      const current = session === active;
      row.dataset.current = String(current);
      link.setAttribute('aria-pressed', String(current));
      link.querySelector('b').textContent = session.name;
      const count = session.turns.length * 2 + Number(Boolean(session.pending));
      link.querySelector('small').textContent = `${count} 条记录 · ${clock.format(session.created)}`;
      link.addEventListener('click', () => selectSession(session));
      row.querySelector('[data-session-edit]').addEventListener('click', () => editSession(session, 'rename'));
      row.querySelector('[data-session-delete]').addEventListener('click', () => editSession(session, 'delete'));
      return row;
    });
    sessionList.replaceChildren(...rows);
    find('[data-mobile-name]').textContent = active.name;
  }
  function record(author, text, time, version) {
    const row = clone('#qw-record');
    row.querySelector('.qw-avatar').textContent = author === 'QuickWidget' ? 'Q' : '你';
    row.querySelector('b').textContent = author;
    row.querySelector('p').textContent = text;
    row.querySelector('time').textContent = clock.format(time);
    row.querySelector('time').dateTime = new Date(time).toISOString();
    if (version) {
      const revision = row.querySelector('.qw-revision');
      revision.hidden = false;
      revision.textContent = `版本 ${version}`;
      revision.title = `预览版本 ${version}`;
      revision.addEventListener('click', () => {
        active.selected = version;
        active.view = 'preview';
        setDrawer(false);
        renderOutput();
        renderComposer();
      });
    }
    return row;
  }
  function renderRecords() {
    const rows = active.turns.flatMap((turn, index) => [
      record('你的描述', turn.prompt, turn.time),
      record('QuickWidget', '组件已生成', turn.time, index + 1),
    ]);
    if (active.pending) rows.push(record('你的描述', active.pending.prompt, active.pending.time));
    records.replaceChildren(...rows);
    find('[data-record-count]').textContent = String(rows.length).padStart(2, '0');
    find('[data-history-empty]').hidden = rows.length !== 0;
  }
  function renderComposer() {
    if (input.value !== active.draft) input.value = active.draft;
    find('[data-char-count]').textContent = String(Array.from(active.draft).length);
    find('[data-version-note]').textContent = `v${active.selected}`;
    const generate = find('[data-generate]');
    generate.disabled = Boolean(active.pending) || !active.draft.trim();
    generate.querySelector('span').textContent = active.pending ? '生成中' : '生成组件';
  }
  function renderOutput() {
    const turn = active.turns[active.selected - 1] || null;
    const isCode = active.view === 'code' && Boolean(turn);
    const empty = find('[data-empty]');
    empty.hidden = Boolean(turn);
    frame.hidden = !turn;
    if (turn !== rendered) {
      if (turn) {
        frame.title = `模拟示例：${turn.example.title}`;
        frame.srcdoc = turn.example.source;
      } else {
        frame.removeAttribute('srcdoc');
      }
      code.textContent = turn?.example.source || '';
      rendered = turn;
    }
    find('[data-output-view="preview"]').hidden = isCode;
    htmlPane.hidden = !isCode;
    find('[data-copy]').hidden = !isCode;
    find('.devices').hidden = isCode;
    find('[data-view="code"]').disabled = !turn;
    for (const el of all('[data-view]')) {
      el.setAttribute('aria-pressed', String(el.dataset.view === active.view));
    }
    for (const el of all('[data-device]')) {
      el.setAttribute('aria-pressed', String(el.dataset.device === active.device));
    }
    find('.preview-shell').dataset.deviceMode = active.device;
    copyStatus.textContent = '';
    find('[data-copy] span').textContent = '复制代码';
  }
  function selectSession(session) {
    active = session;
    feedback.textContent = idleHint;
    setDrawer(false);
    renderSessions();
    renderRecords();
    renderComposer();
    renderOutput();
  }

  function seed(text) {
    active.draft = text;
    feedback.textContent = idleHint;
    setDrawer(false);
    renderComposer();
    input.focus({ preventScroll: true });
    input.setSelectionRange(text.length, text.length);
  }
  input.addEventListener('input', () => {
    active.draft = input.value;
    feedback.textContent = idleHint;
    renderComposer();
  });
  for (const idea of ideas) find(`[data-idea="${idea.id}"]`).addEventListener('click', () => seed(idea.prompt));
  find('[data-counter-idea]').addEventListener('click', () => seed(counterPrompt));
  const form = find('[data-compose]');
  input.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const session = active;
    const prompt = session.draft.trim();
    if (!prompt || session.pending) return;
    const example = matchExample(prompt);
    if (!example) {
      feedback.textContent = '本地有四个灵感示例，也可以试试计数器。';
      input.focus({ preventScroll: true });
      return;
    }
    const turn = { prompt, example: { ...example, source: '' }, time: Date.now() };
    session.pending = turn;
    session.draft = '';
    feedback.textContent = '正在生成组件…';
    renderComposer();
    renderRecords();
    renderSessions();
    try {
      const response = await fetch(`${bench.dataset.examples}${example.id}.html`);
      if (!response.ok) throw new Error(`Example unavailable: ${response.status}`);
      turn.example.source = await response.text();
      if (!turn.example.source.trimStart().toLowerCase().startsWith('<!doctype html>')) {
        throw new Error('Expected a standalone HTML example');
      }
      if (!sessions.includes(session)) return;
      session.turns.push(turn);
      session.pending = null;
      session.selected = session.turns.length;
      session.view = 'preview';
      renderSessions();
      if (active !== session) return;
      renderComposer();
      renderRecords();
      renderOutput();
      feedback.textContent = `已生成${example.title} · v${session.selected}`;
      const library = find('.qw-library');
      library.scrollTop = library.scrollHeight;
      if (!reduce.matches) {
        find('.qw-viewport').animate([{ opacity: .55, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
      }
    } catch {
      session.pending = null;
      session.draft ||= prompt;
      if (session === active) {
        renderComposer();
        renderRecords();
        feedback.textContent = '示例加载失败，可再次生成。';
      }
      renderSessions();
    }
  });
  for (const el of all('[data-view]')) el.addEventListener('click', () => {
    active.view = el.dataset.view;
    renderOutput();
  });
  for (const el of all('[data-device]')) el.addEventListener('click', () => {
    active.device = el.dataset.device;
    renderOutput();
  });
  find('[data-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      find('[data-copy] span').textContent = '已复制';
      copyStatus.textContent = 'HTML 已复制';
    } catch {
      const selection = getSelection();
      const range = document.createRange();
      range.selectNodeContents(code);
      selection.removeAllRanges();
      selection.addRange(range);
      copyStatus.textContent = 'HTML 已选中，可手动复制。';
    }
  });

  for (const button of all('[data-new-session]')) button.addEventListener('click', () => {
    const session = newSession();
    sessions.unshift(session);
    selectSession(session);
    sessionList.scrollTop = 0;
    input.focus({ preventScroll: true });
  });
  function editSession(session, action) {
    editing = { session, action };
    const remove = action === 'delete';
    const name = editDialog.querySelector('input');
    find('#qw-session-title').textContent = remove ? '删除会话？' : '重命名会话';
    find('[data-name-label]').hidden = remove;
    find('[data-remove-note]').hidden = !remove;
    find('[data-accept-edit]').textContent = remove ? '删除' : '保存';
    name.disabled = remove;
    name.value = session.name;
    editDialog.showModal();
    if (!remove) name.select();
  }
  find('[data-cancel-edit]').addEventListener('click', () => editDialog.close());
  find('[data-edit-form]').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editing) return;
    const { action, session } = editing;
    if (action === 'rename') {
      const name = editDialog.querySelector('input').value.trim();
      if (!name) return;
      session.name = name;
      renderSessions();
    } else {
      sessions.splice(sessions.indexOf(session), 1);
      if (!sessions.length) sessions.push(newSession());
      selectSession(sessions[0]);
    }
    editDialog.close();
  });
  editDialog.addEventListener('close', () => {
    editing = null;
    const desktopTrigger = find('.qw-session[data-current=true] [data-select-session]');
    (smallScreen.matches ? mobileBar : desktopTrigger)?.focus({ preventScroll: true });
  });
  find('[data-settings-open]').addEventListener('click', () => settings.showModal());
  mobileBar.addEventListener('click', () => setDrawer(bench.dataset.libraryOpen !== 'true'));
  find('[data-close-library]').addEventListener('click', () => {
    setDrawer(false);
    mobileBar.focus({ preventScroll: true });
  });
  smallScreen.addEventListener('change', () => setDrawer(false));

  const expand = find('[data-expand]');
  function renderExpansion() {
    const expanded = document.fullscreenElement === stage || bench.dataset.focus === 'true';
    const label = expanded ? '还原画布' : '放大画布';
    expand.setAttribute('aria-pressed', String(expanded));
    expand.setAttribute('aria-label', label);
    expand.title = label;
  }
  expand.addEventListener('click', async () => {
    if (document.fullscreenElement === stage) await document.exitFullscreen();
    else if (bench.dataset.focus === 'true') bench.dataset.focus = 'false';
    else {
      try {
        await stage.requestFullscreen();
      } catch {
        bench.dataset.focus = 'true';
      }
    }
    renderExpansion();
  });
  document.addEventListener('fullscreenchange', renderExpansion);
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || editDialog.open || settings.open) return;
    if (bench.dataset.libraryOpen === 'true') {
      setDrawer(false);
      mobileBar.focus({ preventScroll: true });
    }
    if (bench.dataset.focus === 'true') {
      bench.dataset.focus = 'false';
      renderExpansion();
    }
  });
  selectSession(active);
}
