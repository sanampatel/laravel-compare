/* Polyglot Artisan — shared data registry.
   Every data file is wrapped in a block `{ const C = PG.C; ... }` and calls PG.level(...) or sets PG.packages / PG.tools.

   C`...` is a tagged template for code. It keeps backslashes literally (so "\n" stays "\n"),
   strips the first newline and common indentation, and un-escapes \` -> ` and \${ -> ${.
   Inside C`...`: write a backtick as \`  and a dollar-brace as \${ . Nothing else needs escaping. */
window.PG = {
  pages: {},
  packages: [],
  ecosystem: [],
  tools: {},
  C(s) {
    let t = s.raw.join('').replace(/\\`/g, '`').replace(/\\\$\{/g, '${');
    t = t.replace(/^\n/, '').replace(/\s+$/, '');
    const lines = t.split('\n');
    const ind = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
    return lines.map(l => l.slice(ind)).join('\n');
  },
  level(page, lvl) {
    (this.pages[page] ||= []).push(lvl);
    this.pages[page].sort((a, b) => a.order - b.order);
  }
};
