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
