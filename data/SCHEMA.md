# Data schema (authoring guide)

Site: **Polyglot Artisan**, a side-by-side phrasebook for PHP/Laravel developers learning Go and Rust.
Readers already know PHP and Laravel well. Every explanation starts from "in PHP/Laravel you do X" and maps it across.

## Topic files (`data/lang-*.js`, `data/fw-*.js`)

```js
{ const C = PG.C;
PG.level('lang', {            // page key: 'lang' (columns php, go, rust) or 'fw' (columns laravel, lgo, lrust)
  id: 'basics', order: 1, title: 'Basics',
  blurb: 'Two short sentences on what this level covers and what a PHP dev should expect.',
  docs: [ { k: 'php', t: 'Language reference', u: 'https://www.php.net/manual/en/langref.php' }, ... ],  // 2-3 per column
  topics: [
    {
      id: 'variables',                     // unique, kebab-case
      title: 'Variables & constants',      // sentence case, short
      why: 'One or two plain sentences: what this is and the single biggest difference across the three.',
      code: {
        php: C`
          <?php
          $name = "Ada";            // dynamic, mutable
          const MAX = 10;
        `,
        go: C`
          name := "Ada" // inferred, mutable
          const Max = 10
        `,
        rust: C`
          let name = "Ada";       // immutable by default
          let mut count = 0;      // opt in to mutation
          const MAX: u32 = 10;
        `,
      },
      notes: [                             // 2-4 notes; k = php|go|rust|laravel|lgo|lrust|tip|warn
        { k: 'go', t: 'Unused variables are a **compile error** in Go; use `_` to discard.' },
        { k: 'rust', t: 'Shadowing (`let x = x + 1;`) is idiomatic and different from `mut`.' },
      ],
      docs: [                              // 1 per column, deep links to the exact page
        { k: 'php', t: 'Variables', u: 'https://www.php.net/manual/en/language.variables.php' },
        { k: 'go', t: 'Tour: variables', u: 'https://go.dev/tour/basics/8' },
        { k: 'rust', t: 'Book 3.1', u: 'https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html' },
      ],
      tags: ['let', 'mut', 'const', ':='],   // extra search words (optional)
      since: { go: '1.22' },               // optional: minimum version a snippet needs, when newer than the page baseline
      norun: ['php'],                       // optional: columns whose snippet cannot run in the online playground (needs packages, files, a DB or a server)
      excerpt: ['lgo'],                    // optional: columns that are deliberate excerpts (file trees, config fragments); the snippet checker skips them
    },
  ],
});
}
```

### Code rules
- Inside C\`...\`: write a backtick as \\\` (Go struct tags!) and a `${` as `\${`. Backslashes are kept literally, so write `"\n"` normally.
- Prose strings (`why`, `notes[].t`, `blurb`) use normal '...' or "..." quotes. Inline code in prose uses `backticks`, **bold** allowed. No HTML.
- Snippets: 6–28 lines each, idiomatic, compile-correct, current versions: PHP 8.4/8.5, Go 1.24+ (generics, `for i := range 10`, `net/http` method patterns), Rust 2024 edition; Laravel 13 (PHP), Laravel for Go (`go.laravel.com` v0.2), Laravel for Rust (`laravel-rust` crate 0.2, Axum underneath). Check `data/versions.js` for the exact versions last reviewed.
- The three snippets in a topic do **the same task** so they can be read row by row. Use a small shared domain (users, posts, orders).
- Go snippets may omit `package main`/imports only when obvious; show imports when they teach something. Rust likewise.
- Put the key comparison in short trailing comments, not long comment blocks.
- If a framework has no built-in equivalent, show the idiomatic alternative and say so in a comment on line 1 (e.g. `// Loco has no event bus: use a background worker`).
- Never invent APIs. If unsure of an exact method name in Goravel or Loco, use the form you are most confident of and add a `warn` note: "Check the current docs for the exact signature."

### Docs URL rules
Use only URLs you are highly confident exist. Prefer:
- PHP: `https://www.php.net/manual/en/...`
- Go: `https://go.dev/tour/...`, `https://go.dev/doc/...`, `https://pkg.go.dev/<pkg>`, `https://gobyexample.com/<topic>`
- Rust: `https://doc.rust-lang.org/book/chNN-NN-....html`, `https://doc.rust-lang.org/std/...`, `https://doc.rust-lang.org/rust-by-example/...`
- Laravel: `https://laravel.com/docs/<page>` (no version, redirects to current)
- Laravel (PHP): `https://laravel.com/php/docs/<page>` (the old `/docs/<page>` redirects here)
- Laravel for Go: `https://laravel.com/go/docs/<page>`, API reference `https://pkg.go.dev/go.laravel.com`
- Laravel for Rust: `https://laravel.com/rust/docs/<page>`, API reference `https://docs.rs/laravel-rust`
All links are HEAD-checked afterwards; broken ones get replaced with section index pages.

Run `node scripts/validate.js` from the project root when done; it must print OK.
