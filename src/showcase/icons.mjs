import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { load } from 'cheerio';

const iconDir = join(dirname(createRequire(import.meta.url).resolve('lucide-static/package.json')), 'icons');
const cache = new Map();

// Called only at build time, from the showcase templates and widget fixtures.
export function icon(name) {
  if (!cache.has(name)) {
    if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid icon name: ${name}`);
    const $ = load(readFileSync(join(iconDir, `${name}.svg`), 'utf8'), { xmlMode: true });
    const svg = $('svg').attr('aria-hidden', 'true').attr('focusable', 'false');
    cache.set(name, $.xml(svg));
  }
  return cache.get(name);
}
