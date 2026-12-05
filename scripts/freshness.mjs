#!/usr/bin/env node
// Freshness check for Polyglot Artisan.
//
//   node scripts/freshness.mjs            # report what changed since the last review
//   node scripts/freshness.mjs --links    # also re-check every docs link (slower)
//   node scripts/freshness.mjs --accept   # after you have updated the content: record today's versions as reviewed
//   node scripts/freshness.mjs --accept --languages   # also move the PHP/Go/Rust baseline (update data/targets.js too)
//   node scripts/freshness.mjs --out reports/latest.md   # also write the report to a file
//
// Compares data/versions.js (the versions the content was last reviewed against) with the latest
// releases of PHP, Go, Rust, Laravel, Goravel, Loco and every package in data/packages.js.
// Exit code 1 means something needs a human (or Claude) to review; 0 means all current.
// Node 18+ only, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = f => args.includes(f);
const outFile = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
const UA = { 'User-Agent': 'polyglot-artisan-freshness (static docs site version check)' };
const GH = process.env.GITHUB_TOKEN ? { ...UA, Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : UA;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- load site data ----------
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['_core.js', ...fs.readdirSync(path.join(ROOT, 'data')).filter(f => f.endsWith('.js') && f !== '_core.js').sort()]) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8') + (f === '_core.js' ? '\nPG = window.PG;' : ''), ctx, { filename: f });
}
const PG = ctx.window.PG;
const base = PG.versions || { reviewed: null, stack: {}, packages: {} };

// ---------- version helpers ----------
const parse = v => String(v || '').replace(/^go|^v/i, '').split(/[^\d]+/).filter(Boolean).slice(0, 3).map(Number);
const cmp = (a, b) => { const x = parse(a), y = parse(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
// Go's 1.x and Rust's 1.x bump the minor for every feature release, so "minor" there means "feature release".
const bump = (from, to) => {
  if (!from) return 'new';
  if (!to) return 'unknown';
  const a = parse(from), b = parse(to);
  if (cmp(from, to) >= 0) return 'same';
  if (b[0] !== a[0]) return 'MAJOR';
  if ((b[1] || 0) !== (a[1] || 0)) return 'minor';
  return 'patch';
};
const getJSON = async (u, h = UA) => { const r = await fetch(u, { headers: h }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const getText = async (u) => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.text(); };

// ---------- registries ----------
const latest = {
  async packagist(name) {
    let j = await getJSON(`https://repo.packagist.org/p2/${name}.json`);
    if (!(j.packages?.[name] || []).length) j = await getJSON(`https://repo.packagist.org/p2/${name}~dev.json`); // dev-only packages
    const all = (j.packages?.[name] || []).map(p => p.version);
    const vs = all.filter(v => !/dev|alpha|beta|rc/i.test(v));
    return vs.sort(cmp).pop() ?? all[0] ?? null; // some packages (e.g. roave/security-advisories) only ship dev-latest
  },
  async go(mod) {
    let cur = (await getJSON(`https://proxy.golang.org/${mod.toLowerCase().replace(/[A-Z]/g, c => '!' + c.toLowerCase())}/@latest`)).Version;
    // A new major version of a Go module lives at a new path (/v2, /v3…): probe for it.
    const m = mod.match(/^(.*?)(?:\/v(\d+))?$/);
    for (let n = Math.max(2, Number(m[2] || 1) + 1); n < 12; n++) {
      const r = await fetch(`https://proxy.golang.org/${m[1].toLowerCase()}/v${n}/@latest`, { headers: UA });
      if (!r.ok) break;
      cur = (await r.json()).Version + ` (new module path ${m[1]}/v${n})`;
    }
    return cur;
  },
  async crates(name) {
    await sleep(1100); // crates.io asks for at most 1 request per second
    const j = await getJSON(`https://crates.io/api/v1/crates/${name}`);
    return j.crate?.max_stable_version || j.crate?.max_version || null;
  }
};

// ---------- the stack this site teaches ----------
const STACK = [
  { k: 'php', name: 'PHP', get: async () => { const j = await getJSON('https://www.php.net/releases/?json'); return Object.values(j).map(x => x.version).sort(cmp).pop(); },
    notes: 'https://www.php.net/releases/', upgrade: 'https://www.php.net/manual/en/appendices.php', affects: 'Languages page, PHP column' },
  { k: 'go', name: 'Go', get: async () => (await getJSON('https://go.dev/dl/?mode=json')).find(x => x.stable).version,
    notes: 'https://go.dev/doc/devel/release', affects: 'Languages page, Go column' },
  { k: 'rust', name: 'Rust', get: async () => (await getText('https://static.rust-lang.org/dist/channel-rust-stable.toml')).match(/\[pkg\.rust\]\s*\nversion = "([\d.]+)/)?.[1],
    notes: 'https://blog.rust-lang.org/releases/', affects: 'Languages page, Rust column' },
  { k: 'laravel', name: 'Laravel', get: () => latest.packagist('laravel/framework'), gh: 'laravel/framework',
    notes: 'https://github.com/laravel/framework/releases', upgrade: 'https://laravel.com/php/docs/upgrade', affects: 'Frameworks page, Laravel column; packages table' },
  { k: 'lgo', name: 'Laravel for Go', get: () => latest.go('go.laravel.com'), gh: 'laravel/go-framework',
    notes: 'https://github.com/laravel/go-framework/releases', upgrade: 'https://laravel.com/go/docs', affects: 'Frameworks page, Laravel for Go column; Benchmarks page (consider a re-run)' },
  { k: 'lrust', name: 'Laravel for Rust', get: () => latest.crates('laravel-rust'), gh: 'laravel/rust-framework',
    notes: 'https://github.com/laravel/rust-framework/releases', upgrade: 'https://laravel.com/rust/docs', affects: 'Frameworks page, Laravel for Rust column; Benchmarks page (consider a re-run)' }
];

// Feature releases (x.y.0) between the reviewed version and now, with links, so the report says what is new.
async function releasesSince(gh, from) {
  try {
    const rs = await getJSON(`https://api.github.com/repos/${gh}/releases?per_page=60`, GH);
    return rs.filter(r => !r.prerelease && !r.draft && cmp(r.tag_name, from) > 0 && /\.0$/.test(r.tag_name.replace(/^v/, '')))
      .map(r => `[${r.tag_name}](${r.html_url})`).reverse();
  } catch { return []; }
}

// ---------- run ----------
const lines = [];
const out = s => { lines.push(s); console.log(s); };
const today = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
let needsReview = 0;
const seen = { stack: {}, packages: {} };

out(`# Freshness report, ${today}`);
out(`Content last reviewed: **${base.reviewed || 'never'}**.\n`);
out('## Languages and frameworks\n');
out('| | Reviewed against | Latest | Change | What to read |');
out('|---|---|---|---|---|');
for (const s of STACK) {
  let v = null, err = '';
  try { v = await s.get(); } catch (e) { err = e.message; }
  seen.stack[s.k] = v || base.stack?.[s.k] || null;
  const was = base.stack?.[s.k];
  const b = err ? 'error' : bump(was, v);
  if (['MAJOR', 'minor', 'new'].includes(b)) needsReview++;
  const extra = (b === 'MAJOR' || b === 'minor') && s.gh ? (await releasesSince(s.gh, was)).slice(0, 8).join(', ') : '';
  const read = b === 'same' || b === 'patch' ? '' : [`[release notes](${s.notes})`, s.upgrade ? `[upgrade guide](${s.upgrade})` : '', extra].filter(Boolean).join(' · ');
  out(`| ${s.name} | ${was || '?'} | ${v || err} | ${b === 'MAJOR' ? '**MAJOR**' : b} | ${read}${read ? ` (affects: ${s.affects})` : ''} |`);
}

out('\n## Packages\n');
const pkgs = [];
for (const c of PG.packages || []) for (const r of c.rows || []) for (const k of ['php', 'go', 'rust']) for (const p of r[k] || []) pkgs.push({ ...p, cat: c.cat });
const uniq = [...new Map(pkgs.map(p => [p.reg + ':' + p.n, p])).values()];
const rows = [];
let done = 0;
const pool = async (items, n, fn) => { const q = [...items]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };
const byReg = { packagist: [], go: [], crates: [] };
uniq.forEach(p => (byReg[p.reg] || byReg.go).push(p));
const check = async p => {
  let v = null; try { v = await latest[p.reg](p.n); } catch (e) { v = null; }
  done++; if (process.stderr.isTTY) process.stderr.write(`\r  checked ${done}/${uniq.length} packages`);
  seen.packages[p.n] = v || base.packages?.[p.n] || null;
  const was = base.packages?.[p.n];
  const lineMajor = p.line ? parse(p.line.split('/').pop())[0] : null;
  const b = bump(was, v);
  const lineStale = lineMajor != null && v && parse(v)[0] > lineMajor;
  if (b === 'MAJOR' || lineStale || !v) rows.push(`| \`${p.n}\` | ${p.cat} | ${was || '–'} | ${v || 'lookup failed'} | ${!v ? 'check the name or registry' : b === 'MAJOR' ? '**MAJOR**: review its rows and any snippet that uses it' : ''}${lineStale ? ` · \`line: '${p.line}'\` is behind, update it in data/packages.js` : ''} |`);
};
await Promise.all([pool(byReg.packagist, 6, check), pool(byReg.go, 6, check), pool(byReg.crates, 1, check)]);
if (process.stderr.isTTY) process.stderr.write('\n');
if (rows.length) {
  needsReview += rows.length;
  out('Only packages that need attention are listed.\n');
  out('| Package | Category | Reviewed | Latest | Action |'); out('|---|---|---|---|---|');
  rows.sort().forEach(r => out(r));
} else out(`All ${uniq.length} packages are on the same major version as at the last review.`);

if (flag('--links')) {
  out('\n## Docs links\n');
  const urls = [...new Set(fs.readdirSync(path.join(ROOT, 'data')).filter(f => f.endsWith('.js')).flatMap(f => [...fs.readFileSync(path.join(ROOT, 'data', f), 'utf8').matchAll(/u:\s*'(https:\/\/[^']+)'/g)].map(m => m[1])))];
  const bad = [];
  await pool(urls, 12, async u => {
    for (const method of ['HEAD', 'GET']) {
      try { const r = await fetch(u.split('#')[0], { method, headers: UA, redirect: 'follow', signal: AbortSignal.timeout(20000) }); if (r.ok || r.status === 429) return; if (method === 'GET') bad.push(`${r.status} ${u}`); }
      catch (e) { if (method === 'GET') bad.push(`error ${u}`); }
    }
  });
  needsReview += bad.length;
  out(bad.length ? bad.sort().map(b => `- ${b}`).join('\n') : `All ${urls.length} docs links respond.`);
}

out(`\n## Next steps\n`);
out(needsReview
  ? `${needsReview} item(s) need review. Follow docs/MAINTAINING.md: update the affected topics in data/*.js, run \`node scripts/validate.js\`, then \`node scripts/freshness.mjs --accept\`.`
  : 'Everything matches the last review. Nothing to do.');

if (outFile) { fs.mkdirSync(path.dirname(path.resolve(ROOT, outFile)), { recursive: true }); fs.writeFileSync(path.resolve(ROOT, outFile), lines.join('\n') + '\n'); }

if (flag('--accept')) {
  // Languages stay at their old baseline unless you pass --languages: the site is written for a fixed
  // PHP/Go/Rust version (data/targets.js), so newer language releases keep showing up until you move it.
  const stack = { ...seen.stack };
  if (!flag('--languages')) for (const k of ['php', 'go', 'rust']) if (base.stack?.[k]) stack[k] = base.stack[k];
  const v = { reviewed: today, latest: seen.stack, stack, packages: Object.fromEntries(Object.entries(seen.packages).sort()) };
  fs.writeFileSync(path.join(ROOT, 'data', 'versions.js'),
    `// Written by scripts/freshness.mjs --accept. The versions the site content was last reviewed against;\n// stack.php/go/rust only move with --accept --languages (keep them in step with data/targets.js).\n{\nPG.versions = ${JSON.stringify(v, null, 2)};\n}\n`);
  console.log(`\nRecorded today's versions in data/versions.js (reviewed ${today}).`);
  process.exit(0);
}
process.exit(needsReview ? 1 : 0);
