import { load } from 'cheerio';
import { icon } from '../../../showcase/icons.mjs';
import { widgetExamples } from '../../../showcase/widget-examples.mjs';
import baseStyles from '../../../showcase/examples/base.css?raw';
import digits from '../../../showcase/assets/type/barlow-condensed-600-normal.woff2?inline';
import fontLicense from '../../../showcase/assets/type/barlow-condensed-LICENSE.txt?raw';
import iconLicense from '../../../showcase/assets/type/lucide-static-LICENSE.txt?raw';
import alpine from '../../../showcase/examples/alpine.webp?inline';
import notebook from '../../../showcase/examples/notebook.webp?inline';

const templates = import.meta.glob('../../../showcase/examples/*.html', { eager: true, query: '?raw', import: 'default' });
const images = { 'alpine.webp': alpine, 'notebook.webp': notebook };
export function getStaticPaths() {
  return widgetExamples.map(({ id }) => ({ params: { id } }));
}

export function GET({ params }) {
  const $ = load(templates[`../../../showcase/examples/${params.id}.html`]);
  $('link[href="base.css"]').replaceWith($('<style>').text(`/* ${iconLicense} */\n${baseStyles}`));
  $('[data-icon]').each((_, el) => $(el).replaceWith(icon($(el).attr('data-icon'))));
  $('img[src]').each((_, el) => $(el).attr('src', images[$(el).attr('src')]));
  if ($('html').is('[data-digits]')) {
    $('html').removeAttr('data-digits');
    $('head').append($('<style>').text(`/* ${fontLicense} */\n@font-face {font-family:"Barlow Condensed";font-weight:600;src:url("${digits}") format("woff2")}`));
  }
  return new Response($.html(), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
