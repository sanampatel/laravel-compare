# Review notes

Facts checked against official sources while working through `docs/SITE-AUDIT.md`.

| Item | Claim | Checked against | Result |
|---|---|---|---|
| P1-01 | Laravel for Rust v0.2 date | crates.io API `laravel-rust`: 0.1.3 on 2026-12-01, 0.2.0 on 2026-12-04 | v0.2 is December 2026 |
| P1-01 | Laravel for Go v0.2 date | proxy.golang.org `go.laravel.com`: v0.1.0 on 2026-12-02, v0.2.0 on 2026-12-04 | December 2026 (already correct) |
| P3-08 | Laravel for Rust minimum Rust | `laravel-rust-0.2.0/Cargo.toml`: `rust-version = "1.99"`, `edition = "2024"` | Rust 1.99+ |
| P3-08 | Laravel for Go minimum Go | `go.laravel.com@v0.2.0/go.mod`: `go 1.27` | Go 1.27+ |
| P3-09 | Age of the betas | the dates above: first releases 1 and 2 December 2026 | days old at the 5 December review |
| P2-03 | Which Languages snippets run in a playground | ran every PHP snippet that had a 3v4l button with local `php` 8.5; ran every Rust snippet with `fn main` on play.rust-lang.org (stable, 2024) | No button now on 12 PHP snippets (need Amp, Guzzle/Laravel helpers, a DB, files, undefined classes or a server) and 4 Rust snippets (`mod` files, a local file, `chrono_tz` and `axum` are not on the playground). `tokio_util` and `reqwest` are available and those snippets run. |
| Bench | What "errors" means in the oha output | raw oha JSON for both runs: `errorDistribution` holds "aborted due to deadline" (at most one per connection, cut off when the 20 s ended) and "Can't assign requested address (os error 49)" (client out of ephemeral ports) | Deadline cutoffs are not failures and are now a separate "cut off at end" column. Real failures: classic PHP 500s on chart (446, re-run 192) and options (1,862, re-run 181); Octane client port errors on chart (625) and options (763) in the main run |
| Bench | Headline after switching to successful (2xx) req/s on the four endpoints with no failed requests (status, quotes, news, events; search is left out because the database sets its speed) | recomputed from `data/bench.js` | Go 15× to 155×, Rust 31× to 195×, Octane 2.5× to 10× classic PHP |
| P2-13 | Light-mode comment contrast | WCAG relative luminance: `#686868` on `#f7f7f5` | 5.2:1 (was 4.2:1 with `#767676`) |
| P2-05 | Official product names | laravel.com/blog/introducing-laravel-for-go (h1 "Introducing Laravel Go"; "Laravel Go" 24 times, "Laravel for Go" 0) and /introducing-laravel-for-rust (h1 "Introducing Laravel Rust"; "Laravel Rust" 22 times, "Laravel for Rust" 0), fetched 2026-12-05 | Renamed to Laravel Go and Laravel Rust; the long forms stay in one /frameworks sentence and as search aliases |
| P3-29 | "No analytics, cookies or third-party requests" | headless Chrome over DevTools on all five pages and the 404 page (local build): 0 cookies, empty `document.cookie`, no `Set-Cookie`, no requests to other hosts; `curl -D -` on production: no `Set-Cookie` on any page or asset; `app.js` never touches `document.cookie` | True; footer line added |
