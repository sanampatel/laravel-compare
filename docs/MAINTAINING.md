# Keeping Polyglot Artisan up to date

The site teaches moving targets: PHP ships yearly, Go twice a year, Rust every six weeks, and
Laravel, Laravel for Go and Laravel for Rust release constantly. One script tells you what moved since the last review.

## 1. Check (monthly, or whenever you like)

    node scripts/freshness.mjs            # versions only, ~1 minute
    node scripts/freshness.mjs --links    # versions + every docs link

It compares `data/versions.js` (what the content was last reviewed against) with:

| What | Source |
|---|---|
| PHP | php.net releases API |
| Go | go.dev/dl JSON |
| Rust | static.rust-lang.org stable channel |
| Laravel | Packagist `laravel/framework` |
| Laravel for Go | Go module proxy `go.laravel.com` (also probes `/v2`, `/v3`…) |
| Laravel for Rust | crates.io `laravel-rust` |
| Every package on the Packages page | Packagist, Go proxy, crates.io |

The report flags:
- **MAJOR** (for example Laravel 13 → 14, Laravel for Go 0.x → 1.0, Laravel for Rust 0.x → 1.0): read the upgrade guide, check every snippet in that column, and add topics for headline features.
- **minor** (for example PHP 8.6 → 8.7, Go 1.27 → 1.28, Laravel for Go 0.2 → 0.3; while these are 0.x, treat every minor as a possible breaking change): read the release notes, add new features to the relevant topic notes, and fix anything deprecated.
- **patch**: nothing to do.
- Package major bumps, a stale `line:` fallback in `data/packages.js`, and dead docs links.

Exit code 1 means there is something to review. The GitHub Action in `.github/workflows/freshness.yml`
runs this on the 1st of each month and opens or updates an issue titled "Content freshness review".

## 2. Update the content

Content is in `data/*.js`, one file per level; `data/SCHEMA.md` describes the format.
The quickest route is Claude Code, opened in this folder:

> Run `node scripts/freshness.mjs --links`. For each flagged item, read the linked release notes and
> upgrade guide, then update the affected topics in `data/*.js`: fix changed APIs, replace deprecated
> ones, and add a note or a new topic for important new features (for a new Laravel major, add a
> "What's new in Laravel N" topic to the framework advanced level). Follow `data/SCHEMA.md`. Keep the
> Laravel, Laravel for Go and Laravel for Rust snippets doing the same task. Fix dead links. Then run
> `node scripts/validate.js` and show me the diff before accepting.

Things that usually need touching on a major release:
- `data/targets.js`: the "Versions covered" panels (what the code is written for and runs on). Bump `written`/`runs` when you move the baseline, and tag individual topics that need something newer with `since: { go: '1.25' }`
- `frameworks.html`: the "at a glance" table in the hero
- the footer line "Snippets target …" in all four HTML pages
- the level `blurb` and `docs` links in `data/fw-*.js`
- `data/tools.js`: the `fwmap` commands and the roadmap
- `benchmarks.html`: after a Laravel for Go/Rust release, consider re-running the benchmark and importing it with `scripts/import-bench.py`

Before accepting, check the snippets mechanically:

    node scripts/check-snippets.mjs           # php -l on PHP/Laravel, gofmt (+ go build for whole programs) on Go
    node scripts/check-snippets.mjs --rust    # also compiles runnable Rust snippets on play.rust-lang.org

## 3. Accept

When the content matches the new versions:

    node scripts/validate.js
    node scripts/freshness.mjs --accept

`--accept` writes today's versions into `data/versions.js`. The PHP, Go and Rust baselines only move with
`--accept --languages`; do that when you raise the targets in `data/targets.js`. The site footer shows that review date
and those versions, so readers know how current the page is.
