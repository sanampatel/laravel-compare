#!/usr/bin/env node
// Builds the deployable site into dist/. No dependencies: plain Node.
//
//   node scripts/build.mjs
//
// 1. Prerenders every page: runs assets/app.js against a stub DOM in Node, captures the HTML it
//    would write into #ref, #rail, #pkgs, #tools and the benchmark elements, and puts that HTML
//    into the page. Readers without JavaScript, crawlers and link-preview bots get the full content;
//    in the browser app.js renders the same markup again and adds the filters, search and progress.
// 2. Rewrites internal links to clean URLs (/frameworks instead of frameworks.html).
// 3. Adds ?v=<content hash> to every local CSS and JS URL so they can be cached for a year.
// 4. Fills in dateModified in the JSON-LD from data/versions.js.
// The source files stay as they are, so the site still runs straight from the folder for local work.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');
const PAGES = { 'index.html': '/', 'frameworks.html': '/frameworks', 'packages.html': '/packages', 'benchmarks.html': '/benchmarks', 'toolkit.html': '/toolkit', '404.html': null };
const COPY = ['assets', 'data', 'robots.txt', 'sitemap.xml', 'favicon.ico', 'apple-touch-icon.png', 'icon-512.png', 'og.png', 'site.webmanifest'];

// ---------- a stub DOM that records what app.js writes ----------
function prerender(html) {
  const page = (html.match(/<body[^>]*data-page="([^"]+)"/) || [])[1];
  const captured = {};
  const noop = () => {};
  const stub = sel => new Proxy(function () {}, {
    get(_, k) {
      if (k === 'querySelectorAll') return () => [];
      if (k === 'querySelector') return s => stub(s);
      if (k === 'dataset') return {};
      if (k === 'value') return '';
      if (k === 'hidden' || k === 'checked') return false;
      if (k === Symbol.iterator) return undefined;
      if (k === Symbol.toPrimitive) return () => '';
      if ((k === 'innerHTML' || k === 'textContent') && captured[sel]) return captured[sel].v;
      return stub(null);
    },
    set(_, k, v) { if (sel && (k === 'innerHTML' || k === 'textContent')) captured[sel] = { k, v }; return true; },
    apply() { return stub(null); },
  });
  const body = { dataset: { page }, hasAttribute: a => a === 'data-clean', append: noop, classList: { add: noop, toggle: noop, remove: noop } };
  const document = { body, querySelector: s => stub(s), querySelectorAll: () => [], createElement: () => stub(null), addEventListener: noop, getElementById: () => null, documentElement: stub(null) };
  const ctx = {
    window: {}, document, location: { hash: '', pathname: '/', protocol: 'https:' }, navigator: {},
    matchMedia: () => ({ matches: false }), requestAnimationFrame: noop, addEventListener: noop, setTimeout: noop, clearTimeout: noop,
    IntersectionObserver: class { observe() {} }, history: { replaceState: noop }, URLSearchParams, console,
  };
  vm.createContext(ctx);
  const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1].split('?')[0]).filter(s => !/^https?:/.test(s)); // skip third-party scripts such as analytics
  for (const s of scripts) vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8') + (s.endsWith('_core.js') ? '\nPG = window.PG;' : ''), ctx, { filename: s });
  for (const [sel, { k, v }] of Object.entries(captured)) {
    if (!sel.startsWith('#')) continue;
    const content = k === 'textContent' ? v.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) : v;
    html = replaceInner(html, sel.slice(1), content);
  }
  return html;
}

// Replace the contents of the element with this id, matching its closing tag by nesting depth.
function replaceInner(html, id, content) {
  const open = new RegExp(`<([a-z0-9]+)\\b[^>]*\\sid="${id}"[^>]*>`, 'i').exec(html);
  if (!open) return html;
  const tag = open[1].toLowerCase(), start = open.index + open[0].length;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi'); re.lastIndex = start;
  let depth = 1, m;
  while ((m = re.exec(html))) { depth += m[1] ? -1 : 1; if (!depth) return html.slice(0, start) + content + html.slice(m.index); }
  return html;
}

// ---------- build ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const c of COPY) if (fs.existsSync(path.join(ROOT, c))) fs.cpSync(path.join(ROOT, c), path.join(OUT, c), { recursive: true });

const hash = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 10);
const reviewed = (fs.readFileSync(path.join(ROOT, 'data/versions.js'), 'utf8').match(/"reviewed":\s*"([^"]+)"/) || [])[1] || new Date().toISOString().slice(0, 10);

for (const [file] of Object.entries(PAGES)) {
  if (!fs.existsSync(path.join(ROOT, file))) continue;
  let html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  if (/data-page="(lang|fw|packages|tools|bench)"/.test(html)) html = prerender(html);
  html = html
    .replace(/(href)="(favicon\.ico|apple-touch-icon\.png|site\.webmanifest)"/g, (_, a, u) => `${a}="/${u}"`)
    .replace(/(href|src)="((?:assets|data)\/[^"?#]+)"/g, (_, a, u) => `${a}="/${u}?v=${hash(u)}"`)
    .replace(/href="index\.html(#[^"]*)?"/g, (_, h) => `href="/${h || ''}"`)
    .replace(/href="(frameworks|packages|benchmarks|toolkit)\.html(#[^"]*)?"/g, (_, p, h) => `href="/${p}${h || ''}"`)
    .replace('<body ', '<body data-clean ')
    .replaceAll('__REVIEWED__', reviewed);
  fs.writeFileSync(path.join(OUT, file), html);
  const kb = Math.round(Buffer.byteLength(html) / 1024);
  console.log(`${file.padEnd(16)} ${String(kb).padStart(4)} KB, ${(html.match(/<article/g) || []).length} topics`);
}
console.log(`built dist/ (reviewed ${reviewed})`);
