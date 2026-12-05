# Polyglot Artisan

A side-by-side phrasebook for PHP and Laravel developers learning Go and Rust.

- `index.html`: PHP vs Go vs Rust, from basics to advanced (40 topics)
- `frameworks.html`: Laravel vs the official Laravel for Go and Laravel for Rust, from install to deployment
- `packages.html`: the most-used packages per need, with live version badges, plus the Laravel ecosystem mapped to Go and Rust
- `benchmarks.html`: one real Laravel API ported to Laravel for Go and Laravel for Rust and load-tested (anonymised)
- `toolkit.html`: Rosetta tables, a Laravel → Laravel for Go → Laravel for Rust command map, a CLI command map, gotchas, a roadmap, a stack chooser and resources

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

This is an open-source project and pull requests are welcome. See `CONTRIBUTING.md`.

## Deploy

- **Netlify:** connect the repo. `netlify.toml` publishes the root folder with no build command.
- **Vercel:** import the repo with Framework Preset "Other", no build command, output directory `.`.

## Licence

MIT, see `LICENSE`. The fonts in `assets/fonts/` (Inter, JetBrains Mono, Space Grotesk) are under the SIL Open Font License 1.1.
