// Hand-maintained: the versions the code on this site is written for. "latest" comes from data/versions.js
// (written by scripts/freshness.mjs). A topic that needs something newer than `written` carries a `since` tag.
{
PG.targets = [
  { k: 'php', name: 'PHP', page: 'lang', written: '8.4', runs: 'PHP 8.4 and newer', note: 'Property hooks, asymmetric visibility and `new` without brackets are used freely. Newer features such as the PHP 8.5 pipe operator and PHP 8.6 partial application appear as "New in" notes.', docs: 'https://www.php.net/releases/' },
  { k: 'go', name: 'Go', page: 'lang', written: '1.26', runs: 'Go 1.26 and newer', note: 'Generics, range-over-func iterators, `wg.Go`, `new(expr)` and `errors.AsType` are used freely. Go 1.27 additions such as generic methods and `encoding/json/v2` appear as "New in" notes.', docs: 'https://go.dev/doc/devel/release' },
  { k: 'rust', name: 'Rust', page: 'lang', written: '1.85, 2024 edition', runs: 'Rust 1.85 and newer', note: 'Every snippet uses the 2024 edition. Later additions such as let chains (1.88) appear as "New in" notes.', docs: 'https://blog.rust-lang.org/releases/' },
  { k: 'laravel', name: 'Laravel', page: 'fw', written: '13.x', runs: 'Laravel 13 on PHP 8.3+', note: 'Laravel 13 conventions: attribute-based models such as `#[Fillable]`, and `PreventRequestForgery` for CSRF. Most snippets also work on Laravel 12.', docs: 'https://laravel.com/php/docs/releases' },
  { k: 'lgo', name: 'Laravel Go', page: 'fw', written: '0.2.0', runs: 'v0.2 on Go 1.27+', note: 'Beta: the API may change before 1.0. Every snippet comes from the v0.2.0 docs.', docs: 'https://laravel.com/go/docs' },
  { k: 'lrust', name: 'Laravel Rust', page: 'fw', written: '0.2.0', runs: 'v0.2 on Rust 1.99+ (2024 edition)', note: 'Beta: the API may change before 1.0. Every snippet comes from the v0.2.0 docs.', docs: 'https://laravel.com/rust/docs' },
];
}
