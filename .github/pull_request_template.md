<!--
Thanks for contributing! Please keep one change per pull request, and use a Conventional Commits title,
for example "fix(go): errors topic uses errors.AsType" or "feat(packages): add a queue mapping".
See CONTRIBUTING.md for the full guide.
-->

## What changes

<!-- One or two sentences. Link the issue it closes, e.g. "Closes #12". -->

## Why

<!-- What was wrong or missing, and who it helps. -->

## Type of change

- [ ] Content correction (snippet, note, version, link)
- [ ] New content (topic, package mapping, toolkit entry)
- [ ] Site fix (layout, search, filters, accessibility)
- [ ] New site feature
- [ ] Docs, scripts or CI

## Sources

<!-- Required for content changes: the official docs page, release notes or changelog for every fact you changed,
     and the version it applies to. -->

## Checklist

- [ ] `node scripts/validate.js` prints OK
- [ ] `node scripts/check-snippets.mjs` reports 0 failed (add `--rust` if you changed a runnable Rust snippet)
- [ ] `node scripts/build.mjs` builds without errors
- [ ] For a topic: every column does the same task, and each links the exact official docs page
- [ ] Snippets work on the baseline versions in `data/targets.js`, or carry a `since` tag
- [ ] Checked the change at phone width (375 px) and desktop width, in light and dark mode
- [ ] No new third-party requests, cookies, trackers or npm dependencies

## Screenshots

<!-- For visual changes: before and after, phone and desktop. -->
