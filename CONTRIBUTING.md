# Contributing

Thanks for helping. Polyglot Artisan is a side-by-side phrasebook for PHP and Laravel developers
learning Go and Rust, and it is only as good as its accuracy. Fixes, better notes, missing packages
and whole new topics are all welcome.

Everyone taking part agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to contribute

| You want to | Do this |
|---|---|
| Report a wrong snippet, note, version or link | Use **Suggest an edit** under the topic on the site, or open a [content correction](https://github.com/sanampatel/laravel-compare/issues/new?template=correction.yml). Link an official source. |
| Report something broken on the site | Open a [site bug](https://github.com/sanampatel/laravel-compare/issues/new?template=bug.yml). |
| Propose a topic, package mapping or feature | Open a [suggestion](https://github.com/sanampatel/laravel-compare/issues/new?template=suggestion.yml) first for anything large (a new page or column). |
| Fix it yourself | Open a pull request, as below. Small fixes don't need an issue first. |
| Report a security problem | Don't open an issue. See [SECURITY.md](SECURITY.md). |

## Ground rules for content

- **Same task in every column.** A topic shows one task done in PHP, Go and Rust (or Laravel,
  Laravel Go and Laravel Rust). Keep the three snippets doing the same thing.
- **Written for PHP developers.** The `why` text and notes explain Go and Rust in terms of what a
  PHP or Laravel developer already knows.
- **Accurate for the stated versions.** Snippets target the baselines in `data/targets.js`
  (PHP 8.4, Go 1.26, Rust 1.85 / 2024 edition; Laravel 13, Laravel Go 0.2 and Laravel Rust 0.2 on
  the Frameworks page). If a snippet needs something newer, add `since: { go: '1.27' }` to the topic.
  Features newer than the baseline go in a short "New in …" tip with a link to the release notes.
- **Cite official sources.** Every fact you add or change needs an official docs page, release note
  or changelog. Put the links in the pull request.
- **Link the docs.** Every topic links the exact official docs page for each column.
- **Keep it light.** Plain HTML, CSS and JS: no npm dependencies, no frameworks, no trackers, no
  cookies and no requests to other domains. The build step (`scripts/build.mjs`) is plain Node.
- **Benchmarks** come from the maintainer's own runs. A change to the numbers needs the raw `oha`
  JSON and goes through `scripts/import-bench.py`.

The content format is described in [`data/SCHEMA.md`](data/SCHEMA.md).

## Local setup

You need Node 22+ and Python 3. For the snippet check you also need `php` (8.4+) and `go` (1.26+).

    git clone https://github.com/<you>/laravel-compare.git
    cd laravel-compare
    python3 -m http.server 4321               # edit and refresh: http://127.0.0.1:4321

To see exactly what is deployed (prerendered pages, clean URLs, the 404 page and the security headers):

    node scripts/build.mjs && python3 scripts/serve.py    # http://127.0.0.1:4322

## Checks to run before a pull request

    node scripts/validate.js                  # schema check, must print OK
    node scripts/check-snippets.mjs           # php -l, gofmt and go build on the snippets: 0 failed
    node scripts/check-snippets.mjs --rust    # if you changed a runnable Rust snippet (uses play.rust-lang.org)
    node scripts/build.mjs                    # the deploy build
    python3 scripts/links.py                  # if you added or changed links

CI runs the first three and the build on every pull request. Check your change at phone width
(375 px) and desktop width, in light and dark mode.

## Pull requests

1. Fork the repository and create a branch from `main` named after the change, for example
   `fix/go-errors-astype` or `content/queue-packages`.
2. Keep one change per pull request. Several unrelated fixes are easier to review as separate PRs.
3. Write commit messages and the PR title in [Conventional Commits](https://www.conventionalcommits.org/) form:

   | Type | For |
   |---|---|
   | `fix` | a wrong snippet, note, version, link or a site bug |
   | `feat` | a new topic, package mapping, toolkit entry or site feature |
   | `docs` | README, CONTRIBUTING, `docs/` or `data/SCHEMA.md` |
   | `refactor`, `chore`, `ci` | code, scripts and CI with no visible change |

   Add a scope when it helps: `fix(go): errors topic uses errors.AsType`, `feat(packages): add a queue mapping`.
   If the change closes an issue, say so in the PR description (`Closes #12`).
4. Fill in the pull request template, including the sources for any facts.
5. CI must pass. The maintainer reviews every pull request and may ask for changes; once it is
   approved it is merged into `main`, and the site deploys automatically.

## Licence

By contributing you agree that your contribution is licensed under the MIT licence in [`LICENSE`](LICENSE).
