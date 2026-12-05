// Usage: node scripts/validate.js   — loads every data file and checks the schema.
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'data');
const ctx = { window: {} }; ctx.PG = undefined; vm.createContext(ctx);
const files = ['_core.js', ...fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== '_core.js').sort()];
let errors = 0;
const err = (m) => { errors++; console.error('ERROR', m); };
for (const f of files) {
  try { vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8') + (f === '_core.js' ? '\nPG = window.PG;' : ''), ctx, { filename: f }); }
  catch (e) { err(`${f}: ${e.message}`); }
}
const PG = ctx.window.PG;
const COLS = { lang: ['php', 'go', 'rust'], fw: ['laravel', 'lgo', 'lrust'] };
const ids = new Set();
for (const [page, levels] of Object.entries(PG.pages)) {
  if (!COLS[page]) err(`unknown page ${page}`);
  for (const l of levels) {
    if (!l.id || !l.title || typeof l.order !== 'number') err(`${page}: level missing id/title/order`);
    for (const t of l.topics || []) {
      const key = page + ':' + t.id;
      if (ids.has(key)) err(`duplicate topic id ${key}`); ids.add(key);
      if (!t.title || !t.why) err(`${key}: missing title/why`);
      for (const c of COLS[page]) {
        if (typeof t.code?.[c] !== 'string' || !t.code[c].trim()) err(`${key}: missing code.${c}`);
        else if (/^\s*(use|namespace)\s+[^;]*\\\\/m.test(t.code[c])) err(`${key}.${c}: doubled backslash in a PHP namespace (inside C\`\` write one backslash)`);
        else if (t.code[c].split('\n').length > 40) console.warn(`WARN ${key}.${c}: ${t.code[c].split('\n').length} lines`);
      }
      for (const d of t.docs || []) if (!/^https:\/\//.test(d.u || '')) err(`${key}: bad doc url ${d.u}`);
    }
    console.log(`${page}/${l.id}: ${(l.topics || []).length} topics`);
  }
}
console.log('packages categories:', PG.packages.length, ' ecosystem rows:', PG.ecosystem.length, ' tools keys:', Object.keys(PG.tools).join(','));
console.log(errors ? `${errors} error(s)` : 'OK');
process.exit(errors ? 1 : 0);
