{
const PG = window.PG || { pages: {}, packages: [], ecosystem: [], tools: {} };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
const store = {
  get(k, d) { try { const v = localStorage.getItem('pa:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('pa:' + k, JSON.stringify(v)); } catch {} }
};
const REPO = 'https://github.com/sanampatel/laravel-compare';
const editLink = (page, l, t) => {
  const file = `data/${page}-${['basics', 'intermediate', 'advanced'][(l.order || 1) - 1]}.js`;
  const where = `https://compare.laravelfanboy.com/${page === 'fw' ? 'frameworks' : ''}#t-${t.id}`;
  // Opens the "Content correction" issue form (.github/ISSUE_TEMPLATE/correction.yml) with its fields filled in.
  return `${REPO}/issues/new?${new URLSearchParams({ template: 'correction.yml', title: `Correction: ${t.title} (${page === 'fw' ? 'Frameworks' : 'Languages'})`, page: where, topic: `${t.title} (\`${t.id}\` in \`${file}\`)` })}`;
};
// Search words: lower case, and the longer product names ("Laravel for Go") find the official ones ("Laravel Go").
const searchWords = s => String(s).toLowerCase().replace(/\blaravel for (go|rust)\b/g, 'laravel $1').split(/\s+/).filter(Boolean);
const NAMES = { php: 'PHP', go: 'Go', rust: 'Rust', laravel: 'Laravel', lgo: 'Laravel Go', lrust: 'Laravel Rust', goravel: 'Goravel', loco: 'Loco', tip: 'Tip', warn: 'Watch out', both: 'Go + Rust', all: 'All three' };
const COLS = {
  lang: [{ k: 'php', hl: 'php' }, { k: 'go', hl: 'go' }, { k: 'rust', hl: 'rust' }],
  fw: [{ k: 'laravel', hl: 'php' }, { k: 'lgo', hl: 'go' }, { k: 'lrust', hl: 'rust' }]
};
// The build (scripts/build.mjs) marks deployed pages with data-clean: link to /frameworks, not frameworks.html.
const CLEAN = document.body.hasAttribute?.('data-clean') ?? false;
const href = f => CLEAN ? (f === 'index.html' ? '/' : '/' + f.replace(/\.html$/, '')) : f;
const PAGEFILE = { lang: href('index.html'), fw: href('frameworks.html') };
const dot = k => `<i class="dot" style="--c:var(--${['tip', 'warn', 'all', 'both'].includes(k) ? 'ink' : k})"></i>`;
const toastEl = Object.assign(document.createElement('div'), { className: 'toast' });
document.body.append(toastEl);
let toastT;
const toast = m => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 1600); };
const copy = (text, msg = 'Copied') => {
  const ok = () => toast(msg);
  try { navigator.clipboard.writeText(text).then(ok, () => fallbackCopy(text) && ok()); } catch { fallbackCopy(text) && ok(); }
};
const fallbackCopy = t => { const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.append(a); a.select(); let r = false; try { r = document.execCommand('copy'); } catch {} a.remove(); return r; };

/* ---------- syntax highlighting (small, dependency-free) ---------- */
const words = s => new Set(s.split(' '));
const KW = {
  php: words('abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty enum extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield from true false null self parent'),
  go: words('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var true false nil iota'),
  rust: words('as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while'),
  sh: words('composer php go cargo laravel loco docker npm npx git curl brew rustup cd mkdir export sudo air rustc gofmt herd sail make cp mv ls cat echo apt-get RUN FROM COPY WORKDIR CMD ENV EXPOSE ENTRYPOINT ARG'),
  conf: words('true false null')
};
const TY = {
  php: words('int float string bool void never mixed iterable object array callable'),
  go: words('int int8 int16 int32 int64 uint uint8 uint16 uint32 uint64 uintptr float32 float64 string bool byte rune error any complex64 complex128'),
  rust: words('i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Option Result Box Rc Arc'),
  sh: new Set(), conf: new Set()
};
const STR = `"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\\\n])*'`;
const NUM = `\\b(?:0x[\\da-fA-F_]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?)[a-z]*\\d*\\b`;
const WORD = `\\b[A-Za-z_]\\w*\\b`;
const NONE = '(?!)';
const RX = {
  php: [`//[^\\n]*|#(?!\\[)[^\\n]*|/\\*[\\s\\S]*?\\*/`, STR, `#\\[[^\\]\\n]*\\]`, `\\$\\w+`, NUM, NONE, WORD],
  go: [`//[^\\n]*|/\\*[\\s\\S]*?\\*/`, `"(?:\\\\.|[^"\\\\])*"|\`[^\`]*\`|'(?:\\\\.|[^'\\\\])+'`, NONE, NONE, NUM, NONE, WORD],
  rust: [`//[^\\n]*|/\\*[\\s\\S]*?\\*/`, `r#+"[\\s\\S]*?"#+|r"[^"]*"|b?"(?:\\\\.|[^"\\\\])*"|b?'(?:\\\\.|[^'\\\\])'`, `#!?\\[[^\\]\\n]*\\]|'[A-Za-z_]\\w*`, NONE, NUM, `\\b[a-z_]\\w*!`, WORD],
  sh: [`(?:^|(?<=\\s))#[^\\n]*`, STR, NONE, `\\$\\{?\\w+\\}?`, NUM, NONE, WORD],
  conf: [`(?:^|(?<=\\s))(?:#|//)[^\\n]*`, STR, NONE, `^[ \\t]*[\\w.\\-]+(?=[ \\t]*[:=])`, NUM, NONE, WORD]
};
const RE = Object.fromEntries(Object.entries(RX).map(([k, parts]) => [k, new RegExp(parts.map(p => `(${p})`).join('|'), 'gm')]));
const detect = (code, base) => {
  const first = (code.split('\n').find(l => l.trim() && !/^\s*(#|\/\/)/.test(l)) || '').trim();
  if (/^(\$ |composer |php artisan|php -S|go (run|build|mod|get|test|install|vet|tool)\b|cargo |laravel |loco |docker |npm |npx |brew |curl |rustup |air\b|GOOS=|CGO_ENABLED|herd )/.test(first)) return 'sh';
  if (/^(FROM |\{|\[[\w.-]+\]$|module \S|[\w.-]+:(\s|$))/.test(first)) return /^FROM /.test(first) ? 'sh' : 'conf';
  return base;
};
const hl = (code, base) => {
  const lang = detect(code, base);
  const re = RE[lang]; re.lastIndex = 0;
  let out = '', i = 0, m;
  while ((m = re.exec(code))) {
    if (!m[0]) { re.lastIndex++; continue; }
    out += esc(code.slice(i, m.index));
    const t = m[0];
    let cls = '';
    if (m[1]) cls = 'c'; else if (m[2]) cls = 's'; else if (m[3]) cls = 'm'; else if (m[4]) cls = 'v'; else if (m[5]) cls = 'n'; else if (m[6]) cls = 'f';
    else if (KW[lang].has(t)) cls = lang === 'sh' ? 'f' : 'k';
    else if (TY[lang].has(t) || (lang !== 'sh' && lang !== 'conf' && /^[A-Z][a-z]/.test(t))) cls = 't';
    else if (code[re.lastIndex] === '(' && lang !== 'conf') cls = 'f';
    out += cls ? `<span class="${cls}">${esc(t)}</span>` : esc(t);
    i = re.lastIndex;
  }
  return out + esc(code.slice(i));
};
// Framework snippets need the framework installed, so they never get a playground button.
const runLink = (code, hlLang, page) => {
  if (page === 'fw') return null;
  if (hlLang === 'rust' && /fn main\s*\(/.test(code)) return { u: 'https://play.rust-lang.org/?version=stable&mode=debug&edition=2024&code=' + encodeURIComponent(code), t: 'Run ↗', pre: false };
  if (hlLang === 'go' && /func main\s*\(/.test(code) && /^package main/m.test(code)) return { u: 'https://go.dev/play/', t: 'Copy + play ↗', pre: true };
  if (hlLang === 'php' && /^<\?php/.test(code) && !/Illuminate|Route::|artisan/.test(code)) return { u: 'https://3v4l.org/', t: 'Copy + 3v4l ↗', pre: true };
  return null;
};


/* ---------- versions covered ---------- */
const clean = v => String(v || '').replace(/^go|^v/, '');
const fmtDate = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
function versionsHTML(keys, title = 'Versions covered') {
  const T = (PG.targets || []).filter(t => keys.includes(t.k)); if (!T.length) return '';
  const L = PG.versions?.latest || {}, when = fmtDate(PG.versions?.reviewed);
  return `<section class="vers" aria-label="${esc(title)}"><h2>${esc(title)}</h2>
    <p class="vlede">Code is written for the versions below and works on anything newer unless a snippet carries a version tag such as <span class="since">Go 1.27+</span>.${when ? ` Latest releases checked ${esc(when)}.` : ''}</p>
    <div class="vgrid">${T.map(t => `<div class="vcard"><h3>${dot(t.k)}${esc(t.name)}</h3>
      <dl><div><dt>Written for</dt><dd>${esc(t.written)}</dd></div><div><dt>Latest release</dt><dd>${L[t.k] ? esc(clean(L[t.k])) : '–'}</dd></div><div class="w"><dt>Works on</dt><dd>${esc(t.runs)}</dd></div></dl>
      <p>${md(t.note)} <a href="${esc(t.docs)}" target="_blank" rel="noopener">Release notes</a></p></div>`).join('')}</div></section>`;
}

/* ---------- reference pages (languages / frameworks) ---------- */
const codeStore = new Map();
function renderRef(page) {
  const main = $('#ref'); if (!main) return;
  const cols = COLS[page];
  const levels = PG.pages[page] || [];
  const all = cols.map(c => c.k);
  const savedCols = store.get('cols:' + page, all);
  let vis = savedCols.filter(k => all.includes(k)); if (!vis.length || vis.length !== savedCols.length) vis = all; // reset when saved columns no longer exist
  let active = store.get('tab:' + page, vis[0]); if (!all.includes(active)) active = vis[0];
  const qs = new URLSearchParams(location.search || '');
  if (qs.get('show')) { const want = qs.get('show').split(',').filter(k => all.includes(k)); if (want.length) vis = want; }
  let lvl = levels.some(l => l.id === qs.get('level')) ? qs.get('level') : 'all', q = qs.get('q') || '', hideDone = store.get('hideDone', false), wrapCode = store.get('wrap', true);
  const done = new Set(store.get('done', []));

  const topicHTML = (l, t) => {
    const key = `${page}:${t.id}`;
    const cells = cols.map(c => {
      const code = t.code?.[c.k] || '';
      codeStore.set(`${key}:${c.k}`, code);
      const run = (t.norun || []).includes(c.k) ? null : runLink(code, c.hl, page);
      const since = t.since?.[c.k] ? `<span class="since" title="Needs ${esc(NAMES[c.k])} ${esc(t.since[c.k])} or newer">${esc(NAMES[c.k].replace('Laravel ', ''))} ${esc(t.since[c.k])}+</span>` : '';
      return `<section class="cell${c.k === active ? ' on' : ''}" data-col="${c.k}"><div class="ch"><span class="nm">${dot(c.k)}${NAMES[c.k]}${since}</span>`
        + `<button class="ibtn" type="button" data-copy="${key}:${c.k}">Copy</button>`
        + (run ? `<a class="ibtn" href="${esc(run.u)}" target="_blank" rel="noopener"${run.pre ? ` data-precopy="${key}:${c.k}"` : ''}>${run.t}</a>` : '')
        + `</div><pre tabindex="0" role="group" aria-label="${esc(NAMES[c.k])} code: ${esc(t.title)}"><code>${hl(code, c.hl)}</code></pre></section>`;
    }).join('');
    const notes = (t.notes || []).map(n => `<li data-k="${esc(n.k)}" style="--c:var(--${all.includes(n.k) ? n.k : n.k === 'warn' ? 'laravel' : 'ink'})"><b class="k-l">${esc(NAMES[n.k] || n.k)}.</b> ${md(n.t)}</li>`).join('');
    const docs = (t.docs || []).map(d => `<a href="${esc(d.u)}" target="_blank" rel="noopener" data-k="${esc(d.k)}">${dot(d.k)}${esc(d.t)}</a>`).join('');
    const hay = [t.title, t.why, ...(t.tags || []), ...(t.notes || []).map(n => n.t)].join(' ').toLowerCase();
    return `<article class="topic" id="t-${esc(t.id)}" data-level="${esc(l.id)}" data-key="${key}" data-hay="${esc(hay)}">
      <div class="th"><h3><a href="#t-${esc(t.id)}">${esc(t.title)}</a></h3><label class="learn"><input type="checkbox" data-done="${key}"${done.has(key) ? ' checked' : ''}> Learned</label></div>
      <p class="why">${md(t.why)}</p>
      <div class="tabs">${cols.map(c => `<button type="button" class="chip" data-tab="${c.k}" aria-pressed="${c.k === active}">${dot(c.k)}${NAMES[c.k]}</button>`).join('')}</div>
      <div class="cols">${cells}</div>
      ${notes ? `<ul class="notes">${notes}</ul>` : ''}
      ${docs ? `<div class="docs"><span>Docs:</span>${docs}</div>` : ''}
      <p class="suggest"><a href="${esc(editLink(page, l, t))}" target="_blank" rel="noopener">Suggest an edit to this topic</a></p>
    </article>`;
  };

  main.innerHTML = `<div class="bar" role="toolbar" aria-label="Filters">
      <div class="seg" id="lvls"><span class="lbl">Level</span><button type="button" class="chip" data-lvl="all">All</button>${levels.map(l => `<button type="button" class="chip" data-lvl="${esc(l.id)}">${esc(l.title.replace(/^Framework /, '').replace(/^./, c => c.toUpperCase()))}</button>`).join('')}</div>
      <div class="seg" id="colsel"><span class="lbl">Show</span>${cols.map(c => `<button type="button" class="chip" data-col="${c.k}">${dot(c.k)}${NAMES[c.k]}</button>`).join('')}</div>
      <div class="seg tools"><input class="filter" id="q" type="search" placeholder="Filter topics…" autocomplete="off" aria-label="Filter topics">
      <button type="button" class="chip" id="hd">Hide learned</button>
      <button type="button" class="chip" id="wr">Wrap code</button></div>
    </div>
    ${versionsHTML(all)}
    ${levels.length ? levels.map(l => `<section class="level" id="${esc(l.id)}" data-level="${esc(l.id)}">
      <header><h2>${esc(l.title)}</h2><p>${md(l.blurb || '')}</p>
      <div class="ldocs">${(l.docs || []).map(d => `<a href="${esc(d.u)}" target="_blank" rel="noopener">${dot(d.k)}${esc(d.t)}</a>`).join('')}</div></header>
      ${(l.topics || []).map(t => topicHTML(l, t)).join('')}
    </section>`).join('') : '<p class="empty">Content is loading or missing. Check that the data/ files are deployed.</p>'}
    <p class="empty" id="none" hidden>No topics match. Clear the filter or show learned topics.</p>`;

  const rail = $('#rail');
  const drawRail = () => {
    rail.innerHTML = `<details ${matchMedia('(min-width:1101px)').matches ? 'open' : ''}><summary>Contents <span class="meter-l">${done.size ? 'progress saved' : ''}</span></summary><div class="in">` + levels.map(l => {
      const ts = l.topics || [];
      const d = ts.filter(t => done.has(`${page}:${t.id}`)).length;
      return `<div class="rgrp"><p class="rh"><a href="#${esc(l.id)}" style="text-decoration:none">${esc(l.title)}</a><span class="cnt" title="${d} of ${ts.length} topics marked as learned">${d ? `${d}/${ts.length} learned` : `${ts.length} topics`}</span></p>${d ? `<div class="meter" role="progressbar" aria-valuenow="${d}" aria-valuemax="${ts.length}" aria-label="${esc(l.title)} learned"><i style="width:${d / ts.length * 100}%"></i></div>` : ''}
        <ol>${ts.map(t => `<li><a href="#t-${esc(t.id)}" data-for="t-${esc(t.id)}" class="${done.has(`${page}:${t.id}`) ? 'done' : ''}">${esc(t.title)}</a></li>`).join('')}</ol></div>`;
    }).join('') + `<p class="rprog"><button type="button" class="linkbtn" data-prog="export">Export progress</button> · <button type="button" class="linkbtn" data-prog="import">Import</button><input type="file" accept="application/json,.json" hidden data-prog-file></p>` + '</div></details>';
  };
  drawRail();
  rail.addEventListener('click', e => {
    const b = e.target.closest('[data-prog]'); if (!b) return;
    if (b.dataset.prog === 'import') return $('[data-prog-file]', rail).click();
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('pa:')) data[k] = JSON.parse(localStorage.getItem(k)); }
    const url = URL.createObjectURL(new Blob([JSON.stringify({ site: 'polyglot-artisan', exported: new Date().toISOString(), data }, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'polyglot-artisan-progress.json' });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  rail.addEventListener('change', async e => {
    const f = e.target.matches('[data-prog-file]') && e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j?.site !== 'polyglot-artisan' || typeof j.data !== 'object') throw new Error('not a progress file');
      const prev = new Set(store.get('done', []));
      for (const [k, v] of Object.entries(j.data)) {
        if (!k.startsWith('pa:')) continue;
        // Learned topics merge with what is already saved here; other settings take the imported value.
        localStorage.setItem(k, JSON.stringify(k === 'pa:done' && Array.isArray(v) ? [...new Set([...prev, ...v])] : v));
      }
      location.reload();
    } catch { toast('That file is not a Polyglot Artisan progress export.'); }
  });

  const apply = () => {
    $$('#lvls .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.lvl === lvl));
    $$('#colsel .chip').forEach(b => b.setAttribute('aria-pressed', vis.includes(b.dataset.col)));
    $('#hd').setAttribute('aria-pressed', hideDone);
    $('#wr').setAttribute('aria-pressed', wrapCode); document.body.classList.toggle('nowrap', !wrapCode);
    if (!vis.includes(active)) active = vis[0];
    const words = searchWords(q);
    let shown = 0;
    $$('.topic', main).forEach(a => {
      const ok = (lvl === 'all' || a.dataset.level === lvl) && words.every(w => a.dataset.hay.includes(w) || a.textContent.toLowerCase().includes(w)) && !(hideDone && done.has(a.dataset.key));
      a.hidden = !ok; if (ok) shown++;
      $('.cols', a).style.setProperty('--n', vis.length);
      $$('.cell', a).forEach(c => { c.hidden = !vis.includes(c.dataset.col); c.classList.toggle('on', c.dataset.col === active); });
      $$('.tabs .chip', a).forEach(b => { b.hidden = !vis.includes(b.dataset.tab); b.setAttribute('aria-pressed', b.dataset.tab === active); });
      $$('.notes li, .docs a', a).forEach(n => { n.hidden = all.includes(n.dataset.k) && !vis.includes(n.dataset.k); });
    });
    $$('.level', main).forEach(s => { s.hidden = !$$('.topic', s).some(a => !a.hidden); });
    $('#none').hidden = shown > 0 || !levels.length;
    // The contents rail lists only what the main column shows.
    $$('a[data-for]', rail).forEach(a => { const t = document.getElementById(a.dataset.for); a.parentElement.hidden = !t || t.hidden; });
    $$('.rgrp', rail).forEach(g => {
      const lis = $$('li', g), on = lis.filter(li => !li.hidden).length, c = $('.cnt', g);
      g.hidden = !on;
      if (c) { c.dataset.base ??= c.textContent; c.textContent = on < lis.length ? `${on} of ${lis.length} shown` : c.dataset.base; }
    });
    // Mirror the view in the URL so it can be shared (the topic stays in the #hash).
    const u = new URLSearchParams();
    if (lvl !== 'all') u.set('level', lvl);
    if (vis.length !== all.length) u.set('show', vis.join(','));
    if (q.trim()) u.set('q', q.trim());
    const next = location.pathname + (u.toString() ? '?' + u : '') + location.hash;
    if (next !== location.pathname + location.search + location.hash) history.replaceState(null, '', next);
  };
  // A link to a topic the filters hide (#t-memory while "Basics" is on) clears the filters first.
  window.PA_reveal = id => {
    const t = document.getElementById(id); if (!t || !t.classList.contains('topic') || !t.hidden) return;
    lvl = 'all'; q = ''; hideDone = false; $('#q').value = ''; store.set('hideDone', false); apply();
  };
  apply();

  main.addEventListener('click', e => {
    const b = e.target.closest('button, a[data-precopy]'); if (!b) return;
    if (b.dataset.lvl) { lvl = b.dataset.lvl; apply(); }
    else if (b.dataset.col) {
      const k = b.dataset.col;
      vis = vis.includes(k) ? (vis.length > 1 ? vis.filter(x => x !== k) : vis) : all.filter(x => vis.includes(x) || x === k);
      store.set('cols:' + page, vis); apply();
    }
    else if (b.dataset.tab) { active = b.dataset.tab; store.set('tab:' + page, active); apply(); }
    else if (b.id === 'wr') { wrapCode = !wrapCode; store.set('wrap', wrapCode); apply(); }
    else if (b.id === 'hd') { hideDone = !hideDone; store.set('hideDone', hideDone); apply(); }
    else if (b.dataset.copy) copy(codeStore.get(b.dataset.copy));
    else if (b.dataset.precopy) copy(codeStore.get(b.dataset.precopy), 'Copied. Paste it into the playground.');
  });
  main.addEventListener('change', e => {
    const k = e.target.dataset.done; if (!k) return;
    e.target.checked ? done.add(k) : done.delete(k);
    store.set('done', [...done]); drawRail(); apply();
  });
  $('#q').value = q;
  $('#q').addEventListener('input', e => { q = e.target.value; apply(); });

  const io = new IntersectionObserver(es => {
    for (const en of es) if (en.isIntersecting) {
      $$('.rail a.on').forEach(a => a.classList.remove('on'));
      const a = $(`.rail a[data-for="${en.target.id}"]`); if (a) a.classList.add('on');
    }
  }, { rootMargin: '-30% 0px -60% 0px' });
  $$('.topic', main).forEach(t => io.observe(t));
}

/* ---------- packages ---------- */
const REG = {
  packagist: n => `https://packagist.org/packages/${n}`,
  go: n => `https://pkg.go.dev/${n}`,
  crates: n => `https://crates.io/crates/${n}`
};
// Latest version as recorded by scripts/freshness.mjs at the last review (no third-party image requests).
// Go modules without tagged releases resolve to a pseudo-version (v0.0.0-<date>-<hash>): show no number for those.
const latest = p => { const v = PG.versions?.packages?.[p.n]; return v && !/^v?0\.0\.0-/.test(v) ? String(v).replace(/^v(?=\d)/, '') : ''; };
const pkgHTML = list => (list || []).map(p => {
  const reg = REG[p.reg] || REG.go, v = latest(p);
  return `<span class="pk"><a href="${esc(reg(p.n))}" target="_blank" rel="noopener">${esc(p.n)}</a><span class="d">${md(p.d || '')}</span>`
    + `<span class="ver">${v ? `<span class="v" title="Latest release at the last review">${esc(v)}</span>` : ''}${p.line ? `<span class="line" title="Major release line">${esc(p.line)}</span>` : ''}</span></span>`;
}).join('') || '<span class="pk"><span class="d">No common package</span></span>';
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function renderPackages() {
  const main = $('#pkgs'); if (!main) return;
  const cats = PG.packages || [];
  main.innerHTML = `<div class="bar static"><div class="seg scroll">${cats.map(c => `<a class="chip" href="#c-${slug(c.cat)}" style="text-decoration:none">${esc(c.cat)}</a>`).join('')}<a class="chip" href="#laravel-map" style="text-decoration:none">Laravel ecosystem map</a></div>
    <input class="filter" id="pq" type="search" placeholder="Filter packages…" aria-label="Filter packages"></div>`
    + cats.map(c => `<section class="cat" id="c-${slug(c.cat)}"><h2>${esc(c.cat)}</h2>${c.note ? `<p>${md(c.note)}</p>` : ''}
      <div class="scroll"><table class="tbl stack"><thead><tr><th>Need</th><th>${dot('php')}PHP</th><th>${dot('go')}Go</th><th>${dot('rust')}Rust</th></tr></thead><tbody>
      ${(c.rows || []).map(r => `<tr><th>${md(r.need)}</th><td data-l="PHP">${pkgHTML(r.php)}</td><td data-l="Go">${pkgHTML(r.go)}</td><td data-l="Rust">${pkgHTML(r.rust)}</td></tr>`).join('')}
      </tbody></table></div></section>`).join('')
    + `<section class="cat" id="laravel-map"><h2>Laravel ecosystem, mapped</h2><p>The closest built-in or library for each first-party Laravel product.</p>
      <div class="scroll"><table class="tbl stack"><thead><tr><th>${dot('laravel')}Laravel</th><th>${dot('lgo')}Laravel Go</th><th>${dot('lrust')}Laravel Rust</th></tr></thead><tbody>
      ${(PG.ecosystem || []).map(r => `<tr><th>${esc(r.laravel)}<span class="pk"><span class="d">${md(r.d || '')}</span></span></th><td data-l="Laravel Go">${md(r.lgo || '')}${r.go ? `<span class="pk"><span class="d">Library: ${md(r.go)}</span></span>` : ''}</td><td data-l="Laravel Rust">${md(r.lrust || '')}${r.rust ? `<span class="pk"><span class="d">Crate: ${md(r.rust)}</span></span>` : ''}</td></tr>`).join('')}
      </tbody></table></div></section>
      <p class="empty" id="pnone" hidden>No packages match that filter.</p>`;
  $('#pq').addEventListener('input', e => {
    const w = searchWords(e.target.value); let any = 0;
    $$('tbody tr', main).forEach(tr => { const ok = w.every(x => tr.textContent.toLowerCase().includes(x)); tr.hidden = !ok; any += ok; });
    $$('.cat', main).forEach(s => { s.hidden = !$$('tbody tr', s).some(r => !r.hidden); });
    $('#pnone').hidden = any > 0;
  });
}

/* ---------- toolkit ---------- */
function renderTools() {
  const main = $('#tools'); if (!main) return;
  const T = PG.tools || {};
  const table = (heads, keys, rows, first = 'c') => `<div class="scroll"><table class="tbl stack"><thead><tr><th>${heads[0]}</th>${keys.map((k, i) => `<th>${dot(k)}${heads[i + 1]}</th>`).join('')}</tr></thead><tbody>
    ${(rows || []).map(r => `<tr><th>${md(r[first])}</th>${keys.map((k, i) => `<td data-l="${heads[i + 1]}">${md(r[k] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const sec = (id, title, lede, body) => `<section class="sec" id="${id}"><header><h2>${title}</h2><p>${lede}</p></header>${body}</section>`;
  const kinds = [...new Set((T.resources || []).map(r => r.k))];
  main.innerHTML = `<div class="bar static"><div class="seg scroll">
      ${[['versions', 'Versions'], ['rosetta', 'Rosetta map'], ['framework-map', 'Framework map'], ['commands', 'CLI commands'], ['gotchas', 'Gotchas'], ['roadmap', 'Roadmap'], ['choose', 'Which one?'], ['resources', 'Resources']].map(([i, t]) => `<a class="chip" href="#${i}" style="text-decoration:none">${t}</a>`).join('')}</div></div>`
    + `<div id="versions" class="sec">${versionsHTML(['php', 'go', 'rust', 'laravel', 'lgo', 'lrust'], 'Versions this site covers')}</div>`
    + sec('rosetta', 'Rosetta map', 'The same idea in each language, one row per concept.', (T.rosetta || []).map(g => `<h3 style="margin:22px 0 4px">${esc(g.group)}</h3>` + table(['Concept', 'PHP', 'Go', 'Rust'], ['php', 'go', 'rust'], g.rows)).join(''))
    + sec('framework-map', 'Laravel ↔ Laravel Go ↔ Laravel Rust', 'Where each Laravel habit lives in the other two frameworks.', (T.fwmap || []).map(g => `<h3 style="margin:22px 0 4px">${esc(g.group)}</h3>` + table(['Task', 'Laravel', 'Laravel Go', 'Laravel Rust'], ['laravel', 'lgo', 'lrust'], g.rows)).join(''))
    + sec('commands', 'CLI command map', 'Composer and PHP commands next to their Go and Cargo equivalents.', table(['Task', 'PHP', 'Go', 'Rust'], ['php', 'go', 'rust'], T.cli, 'task'))
    + sec('gotchas', 'Gotchas for PHP developers', 'The mistakes almost every PHP developer makes in the first month.', ['go', 'rust'].map(k => `<h3 style="margin:18px 0 10px">${dot(k)}${NAMES[k]}</h3><div class="grid2">${(T.gotchas || []).filter(g => g.k === k).map(g => `<div class="card"><h4>${md(g.t)}</h4><p>${md(g.d)}</p></div>`).join('')}</div>`).join(''))
    + sec('roadmap', 'Roadmap from Laravel to Go and Rust', 'A paced path from zero to shipping a Laravel Go or Laravel Rust app, a few hours a week.', `<ol class="road">${(T.roadmap || []).map(r => `<li><div class="w">${esc(r.weeks)}</div><div><h3>${dot(r.k === 'both' ? 'all' : r.k)}${esc(r.title)}</h3><ul>${(r.items || []).map(i => `<li>${md(i)}</li>`).join('')}</ul>${r.build ? `<p class="b"><b>Build:</b> ${md(r.build)}</p>` : ''}</div></li>`).join('')}</ol>`)
    + sec('choose', 'Which one should I reach for?', 'Rules of thumb, not laws. Stay in Laravel unless a need pushes you out.', `<div class="scroll"><table class="tbl stack"><thead><tr><th>Need</th><th>Pick</th><th>Why</th></tr></thead><tbody>${(T.decide || []).map(d => `<tr><th>${md(d.need)}</th><td data-l="Pick"><span class="pick">${dot(d.pick)}${esc(NAMES[d.pick] || d.pick)}</span></td><td data-l="Why">${md(d.why)}</td></tr>`).join('')}</tbody></table></div>`)
    + sec('resources', 'Resources', 'Official docs, books, courses and playgrounds worth your time.', `<div class="seg" id="rk" style="margin-bottom:14px"><button type="button" class="chip" data-rk="all" aria-pressed="true">All</button>${kinds.map(k => `<button type="button" class="chip" data-rk="${esc(k)}" aria-pressed="false">${dot(k)}${esc(NAMES[k] || k)}</button>`).join('')}</div>
      <div class="grid2 res">${(T.resources || []).map(r => `<div class="card" data-k="${esc(r.k)}"><h3>${dot(r.k)}<a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.t)}</a></h3><p><span class="meter-l">${esc(r.kind)}.</span> ${md(r.d || '')}</p></div>`).join('')}</div>`);
  $('#rk')?.addEventListener('click', e => {
    const b = e.target.closest('[data-rk]'); if (!b) return;
    $$('#rk .chip').forEach(x => x.setAttribute('aria-pressed', x === b));
    $$('.res .card').forEach(c => { c.hidden = b.dataset.rk !== 'all' && c.dataset.k !== b.dataset.rk; });
  });
}


/* ---------- benchmarks ---------- */
function renderBench() {
  const main = $('#bench'); const runs = PG.bench?.runs; if (!main || !runs?.length) return;
  const run = runs.find(r => r.id === 'local-c50') || runs[0];
  const T = [{ k: 'php', n: 'Laravel classic', c: 'php' }, { k: 'octane', n: 'Laravel Octane', c: 'octane' }, { k: 'go', n: 'Laravel Go', c: 'go' }, { k: 'rust', n: 'Laravel Rust', c: 'rust' }];
  const ORDER = ['status', 'options', 'quotes', 'chart', 'news', 'events', 'search'];
  const scen = ORDER.filter(s => run.results[s]).concat(Object.keys(run.results).filter(s => !ORDER.includes(s)));
  const R = run.results;
  const okr = v => v.ok_rps ?? v.rps;
  const ratio = (t, s) => R[s]?.[t] && R[s]?.php ? okr(R[s][t]) / okr(R[s].php) : null;
  // An endpoint where any runtime returned non-2xx responses or hit client errors is shown, flagged,
  // but left out of the headline ranges. Requests cancelled when the clock ran out are not failures.
  const clean = s => Object.values(R[s]).every(v => !v.bad && !v.err);
  const okPct = v => { const n = v.ok + v.bad + v.err; return n ? v.ok / n * 100 : 100; };
  const cpu = scen.filter(s => s !== 'search' && clean(s));
  const flagged = scen.filter(s => !clean(s));
  const range = t => { const v = cpu.map(s => ratio(t, s)).filter(Boolean); return [Math.min(...v), Math.max(...v)]; };
  const fx = x => x >= 10 ? Math.round(x) : Math.round(x * 10) / 10;
  const [gmin] = range('go'), [, rmax] = range('rust');
  if (isFinite(gmin) && isFinite(rmax)) $('#bh').textContent = `One Laravel API, rebuilt in Go and Rust: ${fx(gmin)}× to ${fx(rmax)}× the successful throughput of classic PHP`;
  const memR = t => { const v = scen.map(s => R[s][t]?.rss).filter(x => x != null); return `${Math.round(Math.min(...v))}–${Math.round(Math.max(...v))} MB`; };
  $('#bstats').innerHTML = [['rust', 'Laravel Rust'], ['go', 'Laravel Go'], ['octane', 'Laravel Octane']].map(([t, n]) => { const [a, b] = range(t); return `<div class="stat"><b>${fx(a)}–${fx(b)}×</b><span>${dot(t)}${n} vs classic Laravel, successful requests per second on ${cpu.length} clean endpoints</span></div>`; }).join('')
    + `<div class="stat"><b>${memR('rust')}</b><span>${dot('rust')}Rust memory, against ${memR('php')} for classic PHP</span></div>`;
  $('#legend').innerHTML = T.map(t => `<span class="chip" style="cursor:default">${dot(t.c)}${t.n}</span>`).join('');
  const val = (v, m) => v == null ? null : m === 'rps' ? okr(v) : v[m];
  const fmt = (m, v) => v == null ? '–' : m === 'rps' ? Math.round(v).toLocaleString('en') : m === 'rss' ? `${Math.round(v)} MB` : `${v < 10 ? v.toFixed(1) : Math.round(v)} ms`;
  const draw = m => {
    $('#rl').textContent = m === 'rps' ? `Successful (2xx) responses per second. Longer is better. Endpoints marked ⚠ had failed requests and are left out of the headline.` : m === 'p95' ? '95th percentile latency at 50 connections. Shorter is better.' : 'Server memory (RSS) right after each run. Shorter is better.';
    $('#multi').innerHTML = scen.map(s => {
      const max = Math.max(...T.map(t => val(R[s][t.k], m) || 0));
      const wide = s === 'search' && scen.length % 3 === 1;
      const bad = !clean(s);
      const why = bad ? T.filter(t => R[s][t.k] && (R[s][t.k].bad || R[s][t.k].err)).map(t => { const v = R[s][t.k];
        return `${t.n}: ${okPct(v).toFixed(1)}% succeeded (${[v.bad ? `${v.bad.toLocaleString('en')} HTTP errors` : '', v.err ? `${v.err.toLocaleString('en')} client connection errors` : ''].filter(Boolean).join(', ')})`; }).join('; ') : '';
      return `<div class="panel${wide ? ' wide' : ''}${bad ? ' flag' : ''}"><h3>${esc(s)}${bad ? ' <span class="warnmark" title="Some requests failed">⚠</span>' : ''}</h3>${wide ? '<div class="wcols"><div>' : ''}${T.map(t => { const raw = R[s][t.k]; const v = val(raw, m); const x = ratio(t.k, s);
        return `<div class="brow"><span class="bn">${t.n}</span><span class="bt"><i style="width:${v ? Math.max(v / max * 100, 0.8) : 0}%;background:var(--${t.c})"></i></span><span class="bv">${fmt(m, v)}${m === 'rps' && t.k !== 'php' && x ? `<small>${fx(x)}×</small>` : ''}</span></div>`; }).join('')}${bad ? `<p class="pnote">⚠ Left out of the headline. ${esc(why)}. See “Errors in the PHP runs” below.</p>` : ''}${wide ? `</div><p>Postgres full-text search is the bottleneck here, so every runtime lands within ${fx(Math.max(...T.map(t => ratio(t.k, s) || 1)))}× of classic PHP. When the database is the limit, a faster language barely helps: add the right index or a search engine first.</p></div>` : ''}</div>`;
    }).join('');
  };
  draw('rps');
  // P3-28: every number on the page as JSON or CSV, built in the browser from data/bench.js.
  $('#bench').addEventListener('click', e => {
    const a = e.target.closest('[data-dl]'); if (!a) return;
    e.preventDefault();
    const cols = ['run', 'date', 'where', 'scenario', 'runtime', 'ok_rps', 'rps', 'p50', 'p95', 'p99', 'max', 'ok', 'bad', 'err', 'aborted', 'rss'];
    const rows = runs.flatMap(r => Object.entries(r.results).flatMap(([sc, ts]) => Object.entries(ts).map(([rt, v]) => ({ run: r.id, date: r.date, where: r.where, scenario: sc, runtime: rt, ...v }))));
    const csv = [cols.join(','), ...rows.map(o => cols.map(c => { const x = o[c] ?? ''; return /[",\n]/.test(String(x)) ? `"${String(x).replace(/"/g, '""')}"` : x; }).join(','))].join('\n');
    const body = a.dataset.dl === 'csv' ? csv : JSON.stringify({ units: { ok_rps: '2xx responses per second', rps: 'requests sent per second', p50: 'ms', rss: 'MB', aborted: 'cut off when the run ended' }, runs }, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: a.dataset.dl === 'csv' ? 'text/csv' : 'application/json' }));
    const dl = Object.assign(document.createElement('a'), { href: url, download: `laravel-benchmark.${a.dataset.dl}` });
    document.body.append(dl); dl.click(); dl.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('#metric').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; $$('#metric .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(b.dataset.m); });
  $('#full').innerHTML = runs.map(r => `<h3 style="margin:18px 0 4px">${esc(r.title)}</h3><p class="meter-l">${esc(r.date)} · ${esc(r.where)} · ${r.conns} connections, ${r.secs} s per run${r.note ? ' · ' + esc(r.note) : ''}</p>
    <div class="scroll"><table class="tbl num"><thead><tr><th>Scenario</th><th>Runtime</th><th>2xx/s</th><th>sent/s</th><th>p50 ms</th><th>p95 ms</th><th>p99 ms</th><th>max ms</th><th>2xx</th><th>non-2xx</th><th>client errors</th><th>cut off at end</th><th>RSS MB</th></tr></thead><tbody>
    ${ORDER.filter(s => r.results[s]).flatMap(s => T.filter(t => r.results[s][t.k]).map((t, i) => { const v = r.results[s][t.k];
      return `<tr><th>${i ? '' : esc(s)}</th><td>${dot(t.c)}${t.n}</td>${['ok_rps', 'rps', 'p50', 'p95', 'p99', 'max', 'ok', 'bad', 'err', 'aborted', 'rss'].map(k => `<td>${v[k] == null ? '–' : ['ok_rps', 'rps', 'ok', 'bad', 'err', 'aborted'].includes(k) ? Number(v[k]).toLocaleString('en') : v[k]}</td>`).join('')}</tr>`; })).join('')}
    </tbody></table></div>`).join('');
}

/* ---------- command palette (search everything) ---------- */
const index = [];
for (const [page, levels] of Object.entries(PG.pages)) for (const l of levels) for (const t of l.topics || [])
  index.push({ t: t.title, s: `${page === 'lang' ? 'Languages' : 'Frameworks'} · ${l.title}`, u: `${PAGEFILE[page]}#t-${t.id}`, h: [t.title, t.why, ...(t.tags || [])].join(' ').toLowerCase() });
for (const c of PG.packages || []) for (const r of c.rows || []) {
  const names = ['php', 'go', 'rust'].flatMap(k => (r[k] || []).map(p => p.n));
  index.push({ t: r.need, s: `Packages · ${c.cat} · ${names.slice(0, 4).join(', ')}`, u: `${href('packages.html')}#c-${slug(c.cat)}`, h: [r.need, c.cat, ...names].join(' ').toLowerCase() });
}
for (const r of PG.ecosystem || []) index.push({ t: `${r.laravel} equivalents`, s: 'Packages · Laravel ecosystem map', u: `${href('packages.html')}#laravel-map`, h: [r.laravel, r.d, r.lgo, r.go, r.lrust, r.rust].join(' ').toLowerCase() });
for (const g of PG.tools?.rosetta || []) for (const r of g.rows || []) index.push({ t: r.c, s: `Toolkit · Rosetta · ${g.group}`, u: `${href('toolkit.html')}#rosetta`, h: [r.c, r.php, r.go, r.rust].join(' ').toLowerCase() });
for (const r of PG.tools?.cli || []) index.push({ t: r.task, s: 'Toolkit · CLI commands', u: `${href('toolkit.html')}#commands`, h: [r.task, r.php, r.go, r.rust].join(' ').toLowerCase() });
for (const g of PG.tools?.fwmap || []) for (const r of g.rows || []) index.push({ t: r.c, s: 'Toolkit · Framework map', u: `${href('toolkit.html')}#framework-map`, h: [r.c, r.laravel, r.lgo, r.lrust].join(' ').toLowerCase() });

const pal = document.createElement('div');
pal.className = 'pal'; pal.setAttribute('role', 'dialog'); pal.setAttribute('aria-modal', 'true'); pal.setAttribute('aria-label', 'Search');
pal.innerHTML = '<div><input id="palq" type="search" placeholder="Search topics, packages, commands…" autocomplete="off" aria-label="Search everything" role="combobox" aria-expanded="false" aria-controls="palr" aria-autocomplete="list"><ul id="palr" role="listbox" aria-label="Results"></ul><div class="hint" aria-hidden="true">↑ ↓ to move · Enter to open · Esc to close</div><div class="sr" id="palc" aria-live="polite"></div></div>';
document.body.append(pal);
let sel = 0, hits = [], lastFocus = null;
const drawPal = () => {
  const w = searchWords($('#palq').value);
  hits = (w.length ? index.filter(x => w.every(y => x.h.includes(y))) : index.slice(0, 0))
    .sort((a, b) => (b.t.toLowerCase().includes(w[0]) ? 1 : 0) - (a.t.toLowerCase().includes(w[0]) ? 1 : 0)).slice(0, 40);
  sel = Math.min(sel, Math.max(hits.length - 1, 0));
  $('#palr').innerHTML = hits.length ? hits.map((x, i) => `<li role="presentation"><a href="${esc(x.u)}" id="pal-o${i}" role="option" tabindex="-1" aria-selected="${i === sel}" class="${i === sel ? 'sel' : ''}">${esc(x.t)}<small>${esc(x.s)}</small></a></li>`).join('')
    : `<li role="presentation" style="padding:14px 12px;color:var(--muted)">${w.length ? 'Nothing found. Try "struct", "queue", "serde" or "migration".' : 'Type to search ' + index.length + ' topics, packages and commands.'}</li>`;
  const q = $('#palq');
  q.setAttribute('aria-expanded', hits.length > 0);
  if (hits.length) q.setAttribute('aria-activedescendant', 'pal-o' + sel); else q.removeAttribute('aria-activedescendant');
  $('#palc').textContent = w.length ? `${hits.length === 40 ? '40 or more' : hits.length} result${hits.length === 1 ? '' : 's'}` : '';
  $('#palr .sel')?.scrollIntoView({ block: 'nearest' });
};
// While the dialog is open the page behind it is inert, so focus cannot leave it.
const behind = () => $$('body > :not(.pal):not(.toast)');
const openPal = () => {
  lastFocus = document.activeElement;
  behind().forEach(el => { el.inert = true; });
  pal.classList.add('open'); $('#palq').value = ''; sel = 0; drawPal(); $('#palq').focus();
};
const closePal = () => {
  if (!pal.classList.contains('open')) return;
  pal.classList.toggle('open', false); behind().forEach(el => { el.inert = false; });
  if (lastFocus && lastFocus.focus) lastFocus.focus();
};
$('#palq').addEventListener('input', () => { sel = 0; drawPal(); });
pal.addEventListener('click', e => { if (e.target === pal) closePal(); if (e.target.closest('a')) closePal(); });
$('#palq').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, hits.length - 1); drawPal(); e.preventDefault(); }
  if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); drawPal(); e.preventDefault(); }
  if (e.key === 'Tab') e.preventDefault(); // the input is the only stop: the arrow keys move through results
  if (e.key === 'Enter' && hits[sel]) { closePal(); location.href = hits[sel].u; }
});
$$('[data-open-search]').forEach(b => b.addEventListener('click', openPal));
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (e.key === 'Escape') closePal();
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); openPal(); return; }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'j' || e.key === 'k') {
    const ts = $$('.topic').filter(t => !t.hidden); if (!ts.length) return;
    const y = 130, i = ts.findIndex(t => t.getBoundingClientRect().top > y + 4);
    const tgt = e.key === 'j' ? ts[i < 0 ? ts.length - 1 : i] : ts[Math.max((i < 0 ? ts.length : i) - 2, 0)];
    tgt.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
});

/* ---------- boot ---------- */
// Phones: the nav scrolls sideways. Bring the current page's tab into view and move the edge fade
// to whichever side has more tabs.
const nav = $('.nav'), cur = $('.nav a[aria-current]');
if (nav && cur && nav.scrollWidth > nav.clientWidth) {
  nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2;
  const edge = () => nav.classList.toggle('end', nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 4);
  edge(); nav.addEventListener('scroll', edge, { passive: true });
}
const V = PG.versions;
if (V?.reviewed) {
  const nm = { php: 'PHP', go: 'Go', rust: 'Rust', laravel: 'Laravel', lgo: 'Laravel Go', lrust: 'Laravel Rust' };
  const list = Object.entries(V.latest || V.stack || {}).filter(([, v]) => v).map(([k, v]) => `${nm[k] || k} ${String(v).replace(/^go|^v/, '')}`).join(', ');
  const d = new Date(V.reviewed + 'T12:00:00');
  $$('[data-reviewed]').forEach(el => { el.textContent = `Last reviewed ${d.toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' })}. Latest releases at that time: ${list}.`; });
}
const page = document.body.dataset.page;
if (page === 'lang' || page === 'fw') renderRef(page);
if (page === 'packages') renderPackages();
if (page === 'tools') renderTools();
if (page === 'bench') renderBench();
$$('.stats [data-count]').forEach(el => {
  const k = el.dataset.count;
  el.textContent = k === 'packages' ? (PG.packages || []).reduce((n, c) => n + (c.rows || []).reduce((m, r) => m + ['php', 'go', 'rust'].reduce((s, x) => s + (r[x] || []).length, 0), 0), 0)
    : (PG.pages[k] || []).reduce((n, l) => n + (l.topics || []).length, 0);
});
const goHash = () => {
  const id = decodeURIComponent(location.hash.slice(1)); if (!id) return;
  const el = document.getElementById(id); if (!el) return;
  if (el.hidden || el.closest('[hidden]')) {
    if (window.PA_reveal) window.PA_reveal(id);
    $$('[hidden]').forEach(x => { if (x.contains(el)) x.hidden = false; });
  }
  el.scrollIntoView();
  if (el.classList.contains('topic')) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
};
addEventListener('hashchange', goHash);
requestAnimationFrame(goHash);
}
