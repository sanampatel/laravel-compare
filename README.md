# Polyglot Artisan

A side-by-side phrasebook for PHP and Laravel developers learning Go and Rust.

- `index.html`: PHP vs Go vs Rust, from basics to advanced (40 topics)
- `frameworks.html`: Laravel vs the official Laravel Go and Laravel Rust, from install to deployment
- `packages.html`: the most-used packages per need, with live version badges, plus the Laravel ecosystem mapped to Go and Rust
- `benchmarks.html`: one real Laravel API ported to Laravel Go and Laravel Rust and load-tested (anonymised)
- `toolkit.html`: Rosetta tables, a Laravel → Laravel Go → Laravel Rust command map, a CLI command map, gotchas, a roadmap, a stack chooser and resources

Plain static HTML, CSS and JS. No build step, no npm.

## Run locally

    python3 -m http.server 4321    # the source, as is: http://127.0.0.1:4321

The deployed site is built into `dist/` by `node scripts/build.mjs` (plain Node, no npm install). It prerenders
every page so the content is in the HTML without JavaScript, switches to clean URLs and adds cache-busting
hashes. Vercel and Netlify run it on deploy. To preview the build exactly as it deploys:

    node scripts/build.mjs && python3 scripts/serve.py    # http://127.0.0.1:4322

## Edit content

Content lives in `data/*.js`, one file per level. See `data/SCHEMA.md` for the format.
After editing:

    node scripts/validate.js   # schema check, must print OK
    python3 scripts/links.py   # checks every docs link
    node scripts/check-snippets.mjs [--rust]   # lints/compiles the code snippets

## Benchmarks

`data/bench.js` holds numbers only. To add a run (for example the Laravel Cloud run), point the importer at a folder of
oha JSON results:

    python3 -I scripts/import-bench.py path/to/results --id cloud-c50 --date 2026-12-20 \
        --title "Laravel Cloud, 50 connections" --where "Four identical Laravel Cloud environments"

The page text is in `benchmarks.html`. The page reads the run with id `local-c50`; change that id in
`renderBench()` in `assets/app.js` to feature another run. Every imported run appears in the full table.

## Keeping it current

See `docs/MAINTAINING.md`. In short: `node scripts/freshness.mjs --links` reports new PHP/Go/Rust/Laravel
releases, package major bumps and dead links. A GitHub Action runs it monthly and opens an issue.

## Contributing

This is an open-source project and contributions are welcome.

- **Found a mistake?** Use **Suggest an edit** under any topic on the site, or open a [content correction](https://github.com/sanampatel/laravel-compare/issues/new?template=correction.yml).
- **Something broken?** Open a [site bug](https://github.com/sanampatel/laravel-compare/issues/new?template=bug.yml).
- **Have an idea?** Open a [suggestion](https://github.com/sanampatel/laravel-compare/issues/new?template=suggestion.yml).
- **Want to fix it yourself?** Read [CONTRIBUTING.md](CONTRIBUTING.md) for the local setup, the checks to run, the commit format and how pull requests are reviewed.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md), and report security problems privately as described in [SECURITY.md](SECURITY.md).

## Deploy

The live site, compare.laravelfanboy.com, is hosted on **Netlify** (site `polyglot-artisan`). Every push to
`main` deploys, and pull requests get a deploy preview. Netlify builds with `node scripts/build.mjs` (no npm
install) and serves `dist/`. The cache rules, security headers and redirects are in `netlify.toml`.
polyglot.laravelfanboy.com redirects to the main address.

`vercel.json` holds the same settings for Vercel, which hosted the site until December 2026. It's kept as a
fallback host, and `scripts/serve.py` reads its headers for local previews.

## Licence

MIT, see `LICENSE`. The fonts in `assets/fonts/` (Inter, JetBrains Mono, Space Grotesk) are under the SIL Open Font License 1.1.
