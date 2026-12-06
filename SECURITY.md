# Security policy

Polyglot Artisan is a static site: there are no accounts, no forms that send data, no cookies and no
server-side code. Your learning progress is kept in your own browser's `localStorage`.

Security problems are still possible, for example a script-injection bug in the client-side search or
rendering, a weak security header, or a snippet that teaches an unsafe pattern.

## Reporting a vulnerability

Please report it privately, not in a public issue:

- [Open a private security advisory](https://github.com/sanampatel/laravel-compare/security/advisories/new) on GitHub, or
- send a direct message to the maintainer on [X](https://x.com/patelsanam) or [LinkedIn](https://linkedin.com/in/sanampatel).

Include the page address, the steps to reproduce and what an attacker could do. You will get a reply
within a week, and credit in the fix if you would like it.

Only the current version of the site (the `main` branch, deployed to compare.laravelfanboy.com) is supported.

An unsafe pattern in a code snippet isn't a vulnerability in the site: report it as a
[content correction](https://github.com/sanampatel/laravel-compare/issues/new?template=correction.yml).
