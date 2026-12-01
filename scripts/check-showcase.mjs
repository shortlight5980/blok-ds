import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { load } from 'cheerio';
import { sources, retrieve } from '../src/showcase/rag.mjs';
import { widgetExamples } from '../src/showcase/widget-examples.mjs';

// Check the built pages, including their actual base path and serialized citations.
const root = resolve(process.argv[2] || 'dist');
const html = async path => load(await readFile(resolve(root, path), 'utf8'));
const home = await html('index.html');
const site = new URL(home('link[rel=canonical]').attr('href'));
const path = name => new URL(name, site).pathname;
assert.deepEqual(home('main > section').map((_, section) => section.attribs.id).get(), ['codemind', 'rag', 'quickwidget']);
assert.equal(home('.site-nav a').last().attr('href'), path('blog/'));
assert.equal(home('[data-rag-open]').attr('href'), path('rag/'));
assert.equal(home('[data-rag-mode][aria-selected=true]').attr('data-rag-mode'), 'B');
const study = await html('rag/index.html');
assert.equal(study('[data-rag-home]').attr('href'), `${site.pathname}#rag`);
const files = JSON.parse(home('[data-rag-files]').text());
for (const {file, highlights} of Object.values(sources)) {
  const actual = (await readFile(new URL(`../${file}`, import.meta.url), 'utf8')).trimEnd().split(/\r?\n/);
  assert.deepEqual(files[file], actual);
  for (const line of highlights) assert.ok(actual[line - 1]?.trim());
}
assert.deepEqual(retrieve(files, 'drafts').hits.map(hit => hit.key), ['filter', 'feed']);
assert.deepEqual(retrieve(files, 'dates').hits.map(hit => hit.key), ['fields', 'schema']);

const blog = await html('blog/index.html');
const articles = blog('.post-list a').map((_, a) => a.attribs.href).get();
assert.equal(blog('nav a').first().attr('href'), site.pathname);
const rss = load(await readFile(resolve(root, 'rss.xml'), 'utf8'), {xml: true});
assert.deepEqual(rss('item > link').map((_, el) => new URL(rss(el).text()).pathname).get(), articles);
for (const article of articles) {
  const page = await html(`${article.slice(site.pathname.length)}index.html`);
  assert.equal(page('.post-back a').attr('href'), path('blog/'));
}
assert.equal(home('.workbench').attr('data-examples'), path('showcase/examples/'));
assert.equal(home('.workbench iframe').attr('sandbox'), 'allow-scripts');
for (const {id} of widgetExamples) {
  const example = await html(`showcase/examples/${id}.html`);
  assert.equal(example('link[rel=stylesheet], [data-icon], script[src]').length, 0);
  for (const image of example('img[src]').toArray()) assert.match(image.attribs.src, /^data:image\/webp;base64,/);
}
console.log(`Verified ${site.pathname}, ${articles.length} posts, 2 citation cases and ${widgetExamples.length} standalone widgets.`);
