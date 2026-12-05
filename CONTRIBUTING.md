# Contributing

Pull requests are welcome: fixes to a snippet, a better note, a broken link, a missing package,
or a whole new topic. If you are planning something big (a new page, a new column), open an issue
first so we can agree on the shape.

## Ground rules

- **Same task in every column.** A topic shows one task done in PHP, Go and Rust (or Laravel,
  Laravel for Go and Laravel for Rust). Keep the three snippets doing the same thing.
- **Written for PHP developers.** The `why` text and notes explain Go and Rust in terms of what a
  PHP or Laravel developer already knows.
- **Accurate for the stated versions.** Snippets target the versions in `data/targets.js`
  (PHP 8.4, Go 1.24, Rust 1.85 / 2024 edition, Laravel 13, Laravel for Go 0.2, Laravel for Rust 0.2).
  If a snippet needs something newer, add `since: { go: '1.25' }` to the topic. New-version features
  go in a short "New in …" tip, with a link to the official release notes.
- **Link the docs.** Every topic links the exact official docs page for each column.
- **No build step, no npm.** The site is plain HTML, CSS and JS; keep it that way.

## Before you open a PR

    node scripts/validate.js                  # schema check, must print OK
    node scripts/check-snippets.mjs           # php -l and gofmt/go build on the snippets
    node scripts/check-snippets.mjs --rust    # optional: compiles runnable Rust on play.rust-lang.org
    python3 scripts/links.py                  # every docs link answers

The content format is described in `data/SCHEMA.md`. Run the site locally with
`python3 -m http.server 4321` and check your change at phone width too.

## Licence

By contributing you agree that your contribution is licensed under the MIT licence in `LICENSE`.
