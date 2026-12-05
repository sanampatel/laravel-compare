#!/usr/bin/env node
// Mechanical checks for every code snippet on the site.
//
//   node scripts/check-snippets.mjs                 # PHP lint + Go parse/build
//   node scripts/check-snippets.mjs --rust          # also compile runnable Rust snippets on play.rust-lang.org
//   node scripts/check-snippets.mjs --only fw:routing
//
// PHP/Laravel: `php -l` (syntax). Go: `gofmt -e` (syntax); complete `package main` programs that import only
// the standard library are also built with `go build`. Rust: snippets with `fn main` are compiled on the official
// Rust Playground (stable, 2024 edition); fragments are skipped. Shell, config and template snippets are skipped.
// Needs php and go on PATH. Exit 1 if anything fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['_core.js', ...fs.readdirSync(path.join(ROOT, 'data')).filter(f => /^(lang|fw)-.*\.js$/.test(f)).sort()])
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8') + (f === '_core.js' ? '\nPG = window.PG;' : ''), ctx, { filename: f });
const PG = ctx.window.PG;
const HL = { php: 'php', laravel: 'php', go: 'go', lgo: 'go', rust: 'rust', lrust: 'rust' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pa-snip-'));
const results = { ok: 0, skip: 0, fail: [] };
const run = (cmd, a, opts = {}) => { try { execFileSync(cmd, a, { stdio: 'pipe', timeout: 60000, ...opts }); return null; } catch (e) { const out = [e.stderr, e.stdout].map(b => (b || '').toString().trim()).filter(Boolean).join('\n') || e.message || 'failed'; return out.split('\n').slice(0, 4).join(' | '); } };
const isShellish = c => { const first = (c.split('\n').find(l => l.trim() && !/^\s*(#|\/\/)/.test(l)) || '').trim(); return /^(\$ |composer |php artisan|php -S|go (run|build|mod|get|test|install|vet|tool)\b|cargo |laravel |loco |docker |npm |npx |brew |curl |rustup |GOOS=|CGO_ENABLED|FROM |\{|\[[\w.-]+\]$|module \S|[\w.-]+:(\s|$)|<!DOCTYPE|<html|<div|@extends|\{\{|\{%)/i.test(first); };

const php = (id, code) => {
  if (/@(extends|section|foreach|if|yield)\b|\{\{/.test(code) && !/^<\?php/.test(code)) return 'skip';
  if (/^[\w.-]+\/\s/m.test(code) && !/[;{]\s*$/m.test(code)) return null; // a file tree, not code
  // Multi-file snippets ("// app/Models/Post.php" headers): lint each part. A part may be a class body
  // excerpt (methods only) or a fluent chain fragment (->withMiddleware(...)): wrap those before linting.
  const parts = code.replace(/^\s*<\?php\s*/, '').split(/\n(?=\/\/ ?[\w./-]+\.php\b)/)
    .map(p => p.replace(/^\s*\/\/ ?[\w./-]+\.(json|env|ya?ml)\b[\s\S]*$/m, '').replace(/^\{\{--[\s\S]*$/m, '')).filter(p => p.trim());
  // Retry a failing part section by section (sections start after a blank line with a // comment),
  // with `use` imports hoisted, so mixed excerpts (a method, then loose calls) can still be linted.
  const lintPart = (i, part, depth = 0) => {
    const uses = (part.match(/^use [^;]+;$/gm) || []).join('\n'); const body = part.replace(/^use [^;]+;$/gm, '');
    const tries = [part, `${uses}\nclass __Snippet {\n${body}\n}`, `${uses}\n$app${body.trim().replace(/^\/\/.*\n/, '\n')};`, `${uses}\nfunction __snippet() {\n${body}\n}`];
    let err = null;
    for (const t of tries) {
      const f = path.join(tmp, `${id.replace(/\W/g, '_')}_${i}.php`); fs.writeFileSync(f, '<?php\n' + t);
      err = run('php', ['-l', f]); if (!err) return null;
    }
    const secs = body.split(/(?<=\n\})\n\s*\n|\n\s*\n(?=\/\/)/).filter(x => x.trim());
    if (depth === 0 && secs.length > 1) { for (const [j, sec] of secs.entries()) { const e = lintPart(`${i}_${j}`, `${uses}\n${sec}`, 1); if (e) return e; } return null; }
    return err;
  };
  for (const [i, part] of parts.entries()) { const e = lintPart(i, part); if (e) return e; }
  return null;
};
const goCheck = (id, code) => {
  const dir = path.join(tmp, id.replace(/\W/g, '_')); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, 'main.go');
  // Snippets can hold several files ("// file.go" headers, more than one package clause): check each part.
  const parts = code.split(/\n(?=\/\/ ?[\w./-]+\.go\b)/).filter(p => p.trim());
  if (parts.length > 1) { for (const [i, p] of parts.entries()) { const e = goCheck(`${id}~${i}`, p); if (e) return e; } return null; }
  if (/^\s*[<{]{1,2}[\w%!-]|^\s*[├└│]/m.test(code)) return null; // embedded template or a file tree
  // Hoist imports, keep top-level declarations, put loose statements in a function body.
  const lines = code.split('\n'); const imps = [], decls = [], body = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^(func|type|var|const|import)\b/.test(l)) {
      const blk = [l]; let depth = (l.match(/[{(]/g) || []).length - (l.match(/[})]/g) || []).length;
      while (depth > 0 && i + 1 < lines.length) { const n = lines[++i]; blk.push(n); depth += (n.match(/[{(]/g) || []).length - (n.match(/[})]/g) || []).length; }
      (l.startsWith('import') ? imps : decls).push(blk.join('\n'));
    } else body.push(l);
  }
  const mixed = `package main\n\n${imps.join('\n')}\n\n${decls.join('\n\n')}\n\nfunc _() {\n${body.join('\n')}\n}\n`;
  const tries = /^package /m.test(code) ? [code] : [`package main\n\n${code}\n`, `package main\n\nfunc _() {\n${code}\n}\n`, mixed];
  let err = null;
  for (const t of tries) { fs.writeFileSync(f, t); err = run('gofmt', ['-e', '-l', f]); if (!err) break; }
  if (err) return err;
  // Build complete stdlib-only programs.
  const imports = [...code.matchAll(/"([^"\s]+)"/g)].map(m => m[1]);
  const importBlock = (code.match(/import\s*\(([\s\S]*?)\)/) || [, ''])[1] + ' ' + (code.match(/^import\s+"[^"]+"/m) || [''])[0];
  const stdlibOnly = ![...importBlock.matchAll(/"([^"]+)"/g)].some(m => m[1].includes('.'));
  if (/^package main/m.test(code) && /func main\(/.test(code) && stdlibOnly) {
    fs.writeFileSync(path.join(dir, 'go.mod'), 'module snip\n\ngo 1.26\n');
    return run('go', ['build', '-o', os.devNull, '.'], { cwd: dir, env: { ...process.env, GOFLAGS: '-mod=mod', GOTOOLCHAIN: 'local' } });
  }
  return null;
};
const rustQueue = [];
const rust = (id, code) => { if (!args.includes('--rust') || !/fn main\s*\(/.test(code)) return 'skip'; rustQueue.push([id, code]); return 'queued'; };

for (const [page, levels] of Object.entries(PG.pages)) for (const l of levels) for (const t of l.topics || []) for (const [col, code] of Object.entries(t.code || {})) {
  const id = `${page}:${t.id}.${col}`;
  if (only && !id.startsWith(only)) continue;
  const kind = HL[col];
  if (!kind || isShellish(code) || (t.excerpt || []).includes(col)) { results.skip++; continue; }
  const r = kind === 'php' ? php(id, code) : kind === 'go' ? goCheck(id, code) : rust(id, code);
  if (r === 'skip') results.skip++;
  else if (r === 'queued') {}
  else if (r) results.fail.push(`${id}: ${r.replaceAll(tmp, '')}`);
  else results.ok++;
}
for (const [id, code] of rustQueue) {
  try {
    const res = await fetch('https://play.rust-lang.org/execute', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'polyglot-artisan-snippet-check' },
      body: JSON.stringify({ channel: 'stable', mode: 'debug', edition: '2024', crateType: 'bin', tests: false, code, backtrace: false }) });
    const j = await res.json();
    const errLines = (j.stderr || '').split('\n').filter(l => /^error(\[|:)/.test(l));
    const real = errLines.filter(l => !/E0433|E0432|E0583|could not compile/.test(l)); // missing crate / multi-file: not checkable on the playground
    if (real.length) results.fail.push(`${id}: ${real.slice(0, 3).join(' | ')}`);
    else if (errLines.length) { results.skip++; console.log(`SKIP ${id}: needs a crate or files the playground does not have`); }
    else results.ok++;
  } catch (e) { results.fail.push(`${id}: playground request failed (${e.message})`); }
  await new Promise(r => setTimeout(r, 1500));
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`checked ${results.ok + results.fail.length}, skipped ${results.skip} (shell/config/templates/fragments), failed ${results.fail.length}`);
results.fail.forEach(f => console.log('FAIL ' + f));
process.exit(results.fail.length ? 1 : 0);
