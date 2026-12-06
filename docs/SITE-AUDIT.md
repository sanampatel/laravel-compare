# compare.laravelfanboy.com: site audit and fix list

Audit of the live site on December 5, 2026. 48 items: 3 P1, 15 P2, 30 P3. Each item says where the problem is, what is wrong, how to fix it, and how to confirm it is done.

## Instructions for Claude Code

1. Before you start, save this whole message unchanged as `docs/SITE-AUDIT.md` in this repo, so you can tick items off.
2. Fix the items in priority order: every P1, then P2, then P3.
3. For each item:
    - Reproduce it locally (or confirm it in the built output) before changing code.
    - Make the smallest fix that meets its "Done when".
    - Verify in a browser at 1440 px and 375 px widths, with no console errors.
    - Commit it on its own, with its ID in the message, e.g. `fix(P1-02): ...`.
4. For content items, check the official docs before changing any version number or fact, and log what you checked in `docs/REVIEW-NOTES.md`.
5. Do not act on items marked "Decision needed" (P2-05, P3-04, P3-11, P3-29, P3-30). List them for me at the end.
6. When done, tick each fixed item (`- [x]`) in `docs/SITE-AUDIT.md` and list anything you could not fix, with the reason.

## P1: fix first

These three issues show readers a wrong fact, send them to playground runs that cannot work, or hide most of the site from crawlers.

- [x] **P1-01 · Laravel for Rust release month is wrong on /frameworks**  
  _Status: fixed in e21097d._
    - Where: /frameworks, comparison table, Status row, Laravel for Rust column.
    - Problem: It says "Beta, v0.2 (November 2026)". Laravel published the first Laravel Rust beta on December 1, 2026 ([Laravel blog](https://laravel.com/blog/introducing-laravel-for-rust)), so v0.2 cannot date from November.
    - Fix: Change it to "Beta, v0.2 (December 2026)" and search the data files for any other November date for Laravel for Rust.
    - Done when: Both beta columns say December 2026.
- [x] **P1-02 · Playground buttons on framework snippets can't run the code**  
  _Status: fixed in 61c73e9._
    - Where: `runLink()` in assets/app.js; /frameworks.
    - Problem: 14 Laravel snippets get "Copy + 3v4l ↗" and the Laravel for Rust "lifecycle" snippet gets "Run ↗". 3v4l has no Laravel classes and the Rust Playground has no `laravel` crate, so every run fails. The check only skips code containing `Illuminate`, `Route::` or `artisan`.
    - Fix: Return no run link on framework pages (`data-page="fw"`), i.e. for the `laravel`, `lgo` and `lrust` snippet languages.
    - Done when: /frameworks shows only "Copy" buttons, and the Languages page still shows its playground links.
- [x] **P1-03 · The content only exists after JavaScript runs**  
  _Status: fixed in e05576d._
    - Where: all five pages. The HTML Vercel serves is 4 to 11 KB.
    - Problem: The served HTML holds only the header and hero. With JavaScript off, the home page shows 1,878 characters of text and none of its 40 topics, and /packages shows only its intro. Crawlers that skip JavaScript, link-preview bots and AI crawlers see almost nothing, and there is no `<noscript>` notice.
    - Fix: Prerender each page at build time (run the render code from app.js in Node over data/*.js, or move to a static site generator) and keep app.js for filters, search and progress. Add a `<noscript>` line until then.
    - Done when: `curl -s https://compare.laravelfanboy.com/ | grep -c '<article'` returns 40, every page reads correctly with JavaScript disabled, and P2-11 (layout shift) is gone.

## UI and UX

The layouts hold up: nothing overflows sideways at 390 px, and the filters, progress tracking, copy buttons and j/k keys all work. The gaps are hidden tabs on mobile and code that is cut off by default on desktop.

- [x] **P2-01 · Mobile nav hides Benchmarks and Toolkit**  
  _Status: fixed in b71ecf3._
    - Where: header `nav.nav` at widths below about 470 px.
    - Problem: At 390 px the nav scrolls sideways with no cue, so Benchmarks and Toolkit start off-screen. On /toolkit the active tab sits at x 424 to 488, outside the viewport.
    - Fix: Add an edge fade or arrow, and on load scroll `a[aria-current]` into view (`inline: 'center'`). Or wrap the nav to two rows.
    - Done when: At 390 px every page shows its own active tab and it is clear more tabs exist.
- [x] **P2-02 · Most code is cut off on desktop by default**  
  _Status: fixed in ef4001f._
    - Where: Languages and Frameworks pages, three-column layout at 1440 px.
    - Problem: Each code column is about 345 px wide and "Wrap code" starts off on desktop, so 118 of the 120 code blocks on the home page hide part of their lines behind a sideways scroll.
    - Fix: Start with wrapping on when all three columns show (mobile already does), or widen the code area. Keep the toggle and its saved choice.
    - Done when: With default settings at 1440 px, no home page code block needs sideways scrolling.
- [x] **P3-01 · "Wrap code" sits alone on a second row**  
  _Status: fixed in e41d3d7._
    - Where: filter bar (`div.bar`) on Languages and Frameworks at 1440 px.
    - Problem: The bar wraps so that only "Wrap code" lands on a second line.
    - Fix: Group "Hide learned" and "Wrap code", or narrow the filter input, so the bar fits one row from 1280 px.
    - Done when: The bar is a single row at 1280 px and 1440 px.
- [x] **P3-02 · Sidebar contents ignore the filters**  
  _Status: fixed in e41d3d7._
    - Where: `#rail` on Languages and Frameworks.
    - Problem: A filter that matches nothing still leaves all 43 sidebar links visible; level chips and "Hide learned" don't change the list either.
    - Fix: Hide or dim rail links whose topic is hidden and update the per-level counts.
    - Done when: The rail lists only the topics visible in the main column.
- [x] **P3-03 · A topic link can show a topic outside the selected level**  
  _Status: fixed in e41d3d7._
    - Where: `goHash` in app.js.
    - Problem: With "Basics" selected, opening `#t-memory` shows that Advanced topic while the Basics chip stays pressed.
    - Fix: When the hash targets a hidden topic, switch the level filter to All and update `aria-pressed`.
    - Done when: The pressed chip always matches the topics on screen.
- [x] **P3-04 · The logo looks like a menu button (Decision needed)**  
  _Status: decided 2026-12-05: keep the logo. Won't fix._
    - Where: `.brand` SVG in the header.
    - Problem: Three stacked bars read as a hamburger icon, but tapping it just reloads the home page.
    - Fix: The owner picks a new mark, or the site gains a real menu.
    - Done when: The logo can't be mistaken for a menu.
- [x] **P3-05 · The mobile search button shows only "/"**  
  _Status: fixed in 26b9dba._
    - Where: `button.kbtn` on narrow screens.
    - Problem: The only visible label is the `/` key hint, which means nothing on a touch screen.
    - Fix: Show a magnifier icon on narrow or touch screens and keep the `/` hint on desktop.
    - Done when: At 390 px the button shows a search icon and keeps its "Search everything" accessible name.
- [x] **P3-06 · Package category chips overflow without a cue**  
  _Status: fixed in bd06b7e, 1304768, b7729fb._
    - Where: the 18-chip category row on /packages.
    - Problem: The row is cut off at the right edge ("Queues, jobs & schedul") on desktop and mobile, with no sign that it scrolls.
    - Fix: Add an edge fade, or let the chips wrap on desktop.
    - Done when: The row's continuation is visible, or all chips show at 1440 px.
- [x] **P3-07 · Footer page order differs from the header**  
  _Status: fixed in 2fd6a79._
    - Where: footer "Pages" list on every page.
    - Problem: The footer lists Toolkit before Benchmarks; the header lists Benchmarks first.
    - Fix: Render both lists from one shared array in header order.
    - Done when: Both lists match.

## Content and accuracy

The content is current. The latest versions it lists (PHP 8.6.0, Go 1.27.4, Rust 1.100.1, Laravel 13.45.0, both betas at 0.2.0) match the official release announcements, and every package registry link resolves. Besides P1-01, the problems are playground buttons that cannot work, one broken badge and a few small inconsistencies.

- [x] **P2-03 · Playground buttons on Languages snippets that cannot run there**  
  _Status: fixed in b06db9f._
    - Where: Languages page; `runLink()` in app.js.
    - Problem: "Copy + 3v4l" appears on PHP snippets that need Composer packages or a database: async (amphp), cancellation (Guzzle), dates-time (Carbon), testing (PHPUnit), database (PDO to PostgreSQL) and modules (several files). "Run" appears on the Rust modules snippet (`mod billing;` lives in another file) and http-server (starts a server).
    - Fix: Add a per-snippet `run: false` flag in the data and honour it in `runLink()`. Also confirm `chrono_tz`, `tokio_util` and `axum` are on the Rust Playground's crate list.
    - Done when: Every playground button on the site opens code that runs there.
- [x] **P2-04 · A broken version badge on /packages**  
  _Status: fixed in 8ba465f._
    - Where: the `benchstat` entry, `G('golang.org/x/perf', 'golang/perf', …)` at data/packages.js line 269.
    - Problem: The badge reads GitHub tags and golang/perf has none, so it renders "no tags found".
    - Fix: Drop the version badge for this module or use a pkg.go.dev reference badge.
    - Done when: None of the 318 badges on /packages shows an error.
- [x] **P2-05 · Product names differ from Laravel's own (Decision needed)**  
  _Status: decided 2026-12-05: switch to Laravel's names. Renamed to Laravel Go and Laravel Rust everywhere visible; the longer names appear once in the /frameworks intro and still work in search. URLs, anchors and data keys unchanged. Fixed in f3a1c58, bbb0426._
    - Where: every page, including titles and meta descriptions.
    - Problem: The site says "Laravel for Go" and "Laravel for Rust". Laravel's site and blog titles say "Laravel Go" and "Laravel Rust"; "for" only appears in the blog URL slugs. People will search for the official names.
    - Fix: If the owner agrees, rename to "Laravel Go" and "Laravel Rust", mentioning the longer form once on /frameworks.
    - Done when: Naming matches laravel.com.
- [x] **P3-08 · Frameworks table omits the Rust minimum version**  
  _Status: fixed in f7603ab._
    - Where: /frameworks table, Language row.
    - Problem: The Go column says "Go 1.27+" but the Rust column only "Rust, 2024 edition", although the install snippet and data/targets.js say Rust 1.99+.
    - Fix: Change it to "Rust 1.99+, 2024 edition".
    - Done when: Both framework columns state a minimum version.
- [x] **P3-09 · "Weeks old" overstates the betas' age**  
  _Status: fixed in d5b0f05._
    - Where: /benchmarks, "Version 0.2 frameworks" card.
    - Problem: Laravel Rust launched December 1, 2026 and Laravel Go a day later, so at the December 5 review they were days old.
    - Fix: Say "days old" or give the release dates.
    - Done when: The wording matches the release dates.
- [x] **P3-10 · The footer's version note doesn't fit /frameworks**  
  _Status: fixed in 2fd6a79._
    - Where: footer "Accuracy" text, shared by every page.
    - Problem: It says snippets target Go 1.24+, but Laravel for Go snippets need Go 1.27+ and Laravel for Rust needs Rust 1.99+.
    - Fix: Show the versions for the current page, or list both sets.
    - Done when: The footer on /frameworks names the versions its snippets need.
- [x] **P3-11 · Two benchmark panels compare against PHP runs that returned errors (Decision needed)**  
  _Status: addressed through the second (ChatGPT) audit: charts now compare successful requests only, both panels are flagged ⚠ with success rates, and they are left out of the headline (adb2d46, 166411a)._
    - Where: /benchmarks, chart and options panels.
    - Problem: The page says classic PHP returned HTTP 500s on chart and options (macOS ran out of ephemeral ports). Those runs still produce the 23× to 53× multipliers shown there.
    - Fix: Footnote those cells and show error rates, or re-run classic PHP with the port problem fixed.
    - Done when: Every multiplier either comes from an error-free run or carries a visible caveat.

## SEO, performance and technical

The basics are in place: robots.txt, a five-URL sitemap, canonical tags, meta descriptions, HTTPS with HSTS, and pages that load in about one second. The main gaps are redirects on every internal link, missing preview images, and loading all the site's data on every page.

- [x] **P2-06 · Internal links point at .html URLs that redirect**  
  _Status: fixed in e05576d._
    - Where: header nav, brand link, footer, hero buttons, and the `PAGEFILE` map that search results use in app.js.
    - Problem: Links use index.html, frameworks.html and so on. Vercel answers each with a 308 to the clean URL, which the canonical tags and sitemap already use. Every page change costs an extra round trip.
    - Fix: Link to /, /frameworks, /packages, /benchmarks and /toolkit everywhere, search results included.
    - Done when: Clicking every nav link and a search result causes no 308 in DevTools.
- [x] **P2-07 · Link previews have no image**  
  _Status: fixed in b991c79._
    - Where: `<head>` on all five pages.
    - Problem: Pages set only og:title, og:description, og:type and og:url. Without og:image, og:site_name or Twitter card tags, Slack, X and LinkedIn show a bare link.
    - Fix: Add a 1200×630 og:image (one shared image is fine to start), og:site_name "Polyglot Artisan" and `twitter:card` = `summary_large_image`.
    - Done when: A link-preview checker shows an image card for each page.
- [x] **P2-08 · Page titles are inconsistent and unbranded**  
  _Status: fixed in 6a86ef2._
    - Where: `<title>` and og:title.
    - Problem: The titles are "PHP vs Go vs Rust", "Laravel vs Laravel for Go vs Rust" (which drops "Laravel for" before Rust), "PHP Go Rust packages", "Laravel PHP Go Rust benchmark" and "Polyglot toolkit". None names the site.
    - Fix: Use one pattern, e.g. "PHP vs Go vs Rust, side by side | Polyglot Artisan", under about 60 characters, with the naming chosen in P2-05.
    - Done when: All five titles follow the pattern.
- [x] **P2-09 · Missing pages show Vercel's plain-text error**  
  _Status: fixed in b7de336._
    - Where: any unknown URL, e.g. /this-page-does-not-exist.
    - Problem: It returns Vercel's 79-byte plain-text NOT_FOUND body with no navigation.
    - Fix: Add a 404.html in the site's style with links to the five pages and the search; Vercel serves it with status 404.
    - Done when: Unknown URLs return 404 with the branded page.
- [ ] **P2-10 · Every page downloads all the data**  
  _Status: skipped: about 160 KB compressed in total, cached for a year, and search needs every page's data._
    - Where: the script tags on every page.
    - Problem: All 11 data files load everywhere, about 480 KB of JavaScript (160 KB compressed), even on /benchmarks, which needs only bench.js and the small version files. Search is the reason: it indexes everything.
    - Fix: Load only each page's data. Build a small search index (title, page, anchor) at build time and fetch it when the palette first opens.
    - Done when: /benchmarks loads under 50 KB of data scripts and search still finds all 334 entries.
- [x] **P2-11 · The footer jumps on load (layout shift 0.27 on desktop)**  
  _Status: resolved by P1-03: the build prerenders every page, so nothing jumps when app.js runs._
    - Where: /packages and /toolkit at 1440 px.
    - Problem: The page first paints with an empty main area, so the footer shows in view and is then pushed down when JavaScript renders. The measured shift is 0.273, above the 0.25 "poor" threshold.
    - Fix: P1-03 removes it. Until then, give `main` a minimum height of 100vh.
    - Done when: Layout shift stays under 0.1 on both pages.
- [x] **P2-12 · /packages makes about 320 live requests to shields.io**  
  _Status: fixed in 8ba465f._
    - Where: version badges on /packages.
    - Problem: Scrolling the page requests 318 badge images from img.shields.io. One timed out with HTTP 408 during testing and silently disappeared. The images have no width or height.
    - Fix: Render versions as text pills from data/versions.js, which scripts/freshness.mjs already writes at build time. Keep shields only as a fallback, with sizes set.
    - Done when: /packages shows current versions with no third-party image requests.
- [x] **P3-12 · Trailing-slash URLs serve duplicate pages**  
  _Status: fixed in e05576d._
    - Where: e.g. /frameworks/.
    - Problem: It returns the page with status 200 instead of redirecting. The canonical tag limits the damage.
    - Fix: Set `"trailingSlash": false` in vercel.json.
    - Done when: /frameworks/ redirects to /frameworks.
- [x] **P3-13 · No structured data**  
  _Status: fixed in aac66e6._
    - Where: all pages.
    - Problem: The pages carry no JSON-LD.
    - Fix: Add `WebSite` and `BreadcrumbList` everywhere, plus `TechArticle` with `dateModified` from the review date on content pages.
    - Done when: Google's Rich Results Test reads the markup without errors.
- [x] **P3-14 · Scripts and CSS are cached without fingerprints**  
  _Status: fixed in e05576d._
    - Where: /assets/* and /data/*.js, sent with `Cache-Control: public, max-age=3600`.
    - Problem: For up to an hour after a deploy, returning visitors can run new HTML against an old app.js or old data files.
    - Fix: Add content hashes to the file names (or a `?v=<hash>` query) and serve them as immutable for a year.
    - Done when: Each deploy changes the asset URLs and assets are cached long-term.
- [x] **P3-15 · Fonts load from Google**  
  _Status: fixed in ccd7137._
    - Where: the fonts.googleapis.com stylesheet in every `<head>`.
    - Problem: Three font families load from a third party through render-blocking CSS, and each visit sends the visitor's IP address to Google.
    - Fix: Self-host Inter, JetBrains Mono and Space Grotesk as WOFF2 subsets with `font-display: swap`, and preload the heading font.
    - Done when: No requests go to Google's font hosts.
- [x] **P3-16 · Few security headers**  
  _Status: fixed in 678de45._
    - Where: response headers (vercel.json).
    - Problem: Only Strict-Transport-Security and X-Content-Type-Options are sent.
    - Fix: Add a Content-Security-Policy covering the hosts in use, `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin` and a Permissions-Policy.
    - Done when: securityheaders.com grades the site A and every feature still works.
- [x] **P3-17 · No favicon.ico, touch icon or manifest**  
  _Status: fixed in b991c79._
    - Where: site root.
    - Problem: The only icon is an inline SVG data URI. /favicon.ico, /apple-touch-icon.png and a web manifest all return 404, so iOS home-screen bookmarks and some crawlers get no icon.
    - Fix: Add favicon.ico, a 180×180 apple-touch-icon.png and a small site.webmanifest, linked from `<head>`.
    - Done when: All three return 200.
- [x] **P3-18 · Colours break in older browsers**  
  _Status: fixed in 7a1b2f1._
    - Where: app.css, which defines every colour with `light-dark()`.
    - Problem: Browsers without `light-dark()` (Safari before 17.5, Chrome before 123) drop each declaration that uses it, so the site renders without its colours.
    - Fix: Declare plain light-theme values first and the `light-dark()` versions after them, or use a `prefers-color-scheme` block.
    - Done when: The site keeps its colours in a browser without `light-dark()` support.

## Accessibility

axe-core 4.14 (WCAG 2.2 AA rules, light and dark themes, all five pages) found no critical issues. The pages declare their language, use landmarks, show a visible focus ring and name every control, and dark mode passes the contrast checks. These fixes remain.

- [x] **P2-13 · Code comments fail contrast in light mode**  
  _Status: fixed in 421dc46._
    - Where: `--cm` in app.css: `#767676` text on the `#f7f7f5` code panel.
    - Problem: Comments measure 4.23:1, below the 4.5:1 AA minimum. axe flags 412 elements on / and 347 on /frameworks, and comments carry much of each snippet's explanation.
    - Fix: Darken the light value, e.g. to `#6b6b6b` (about 5:1). The dark value already passes.
    - Done when: axe reports no color-contrast violations in light mode.
- [x] **P2-14 · Keyboard users can't scroll code blocks**  
  _Status: fixed in cb69c2c._
    - Where: `<pre>` in topic cards on Languages and Frameworks.
    - Problem: 117 code blocks on / and 120 on /frameworks scroll sideways but can't take focus, so keyboard users can't reach the hidden part of each line (axe rule scrollable-region-focusable).
    - Fix: Give scrollable `<pre>` elements `tabindex="0"`, `role="region"` and an `aria-label` such as "Go code". P2-02 reduces how many need it.
    - Done when: axe reports no scrollable-region-focusable violations.
- [x] **P2-15 · The search dialog lets focus escape and doesn't announce results**  
  _Status: fixed in 500fc35._
    - Where: the `.pal` overlay and `#palq` input in app.js.
    - Problem: The dialog has `role="dialog"` and a label but no `aria-modal`, and once Tab passes the last result, focus moves to the page behind while the dialog stays open. The input isn't a combobox and the results aren't a listbox, so screen readers don't hear the result count or which result is highlighted.
    - Fix: Trap focus in the dialog (or make the page behind it `inert`) and add `aria-modal="true"`. Use `role="combobox"` with `aria-expanded`, `aria-controls` and `aria-activedescendant` on the input, `listbox`/`option` roles on results, and a polite live region for the count. Return focus to the trigger on close.
    - Done when: Tab stays inside the open dialog, and VoiceOver or NVDA reads the count and the highlighted result.
- [x] **P3-19 · Heading levels skip**  
  _Status: fixed in d36acd9._
    - Where: sidebar level labels (`h4` right after the page `h1`) on Languages and Frameworks; `h4` cards under `h2` sections on /benchmarks and /toolkit.
    - Problem: Levels jump from H1 to H4 and from H2 to H4 (axe rule heading-order).
    - Fix: Use h2 or h3 to match the structure, or styled non-heading text for the sidebar labels.
    - Done when: axe reports no heading-order issues.
- [x] **P3-20 · Comparison tables have an empty header cell**  
  _Status: fixed in 27ea396._
    - Where: top-left `<th>` of the overview tables on / and /frameworks.
    - Problem: An empty column header gives screen readers nothing to announce.
    - Fix: Add visually hidden text such as "Aspect", or make the cell a `<td>`.
    - Done when: axe reports no empty-table-header issues.
- [x] **P3-21 · No skip link**  
  _Status: fixed in 67a4af5._
    - Where: start of `<body>` on every page.
    - Problem: The first Tab lands on the logo, so keyboard users pass through the header on every page.
    - Fix: Add a "Skip to content" link that appears on focus and targets `main`.
    - Done when: The first Tab on each page shows the skip link.
- [x] **P2-16 · Code blocks became 120 duplicate landmarks (regression from P2-14)**
  _Status: fixed in c3819a4._
    - Where: every `<pre>` in the topic cards on / and /frameworks.
    - Problem: each block was `role="region"` labelled only "PHP code", "Go code" or "Rust code", so axe reported `landmark-unique` and each page exposed 120 landmarks to screen readers.
    - Fix: `role="group"` (still `tabindex="0"`) with a label that names the topic, e.g. "Go code: Error handling".
    - Done when: axe reports no `landmark-unique` or `scrollable-region-focusable`, code blocks are not landmarks, and a code block still scrolls with the arrow keys after Tab. Verified at 1440 and 375 px.

## Missing features and elements

These additions would round the site out. They are all P3, so treat them as a backlog after the fixes above.

- [x] **P3-22 · "Suggest an edit" link on every topic**  
  _Status: fixed in 75658c9._
    - Where: topic cards, package rows and toolkit tables.
    - Problem: A reference site gets errors reported by readers, but there is no way to report one.
    - Fix: Add a small link that opens a prefilled GitHub issue (page, topic ID, language) or the data file's edit view.
    - Done when: Every topic has the link and it pre-fills the topic ID.
- [x] **P3-23 · Shareable URLs for filters and search**  
  _Status: fixed in e41d3d7._
    - Where: level, column and text filters on Languages and Frameworks; the package filter.
    - Problem: Filter state lives only in memory or localStorage, so a view like "Advanced, Go and Rust only" can't be linked.
    - Fix: Mirror state in query parameters (e.g. `?level=advanced&show=go,rust&q=json`) with `history.replaceState`, and read them on load.
    - Done when: Copying the URL and opening it in a new window restores the same view.
- [ ] **P3-24 · Most Go snippets can't be opened in a playground**  
  _Status: skipped for now: making Go snippets runnable means rewriting most of them as full programs. Worth a separate pass._
    - Where: Go snippets on the Languages page.
    - Problem: Only 2 of 40 Go snippets get "Copy + play", because the rest are fragments without `package main`. Rust gets 26 run links.
    - Fix: Add an optional runnable version per snippet in the data (full program with package and imports) and copy that version when the user opens the playground.
    - Done when: Most Go topics offer a working "Copy + play" link.
- [x] **P3-25 · The "CLI command translator" is a static table**  
  _Status: fixed in 4c9fe60._
    - Where: /toolkit.
    - Problem: The name suggests a tool you type into, but it is a fixed table.
    - Fix: Add a filter box above the table (type `migrate` or `cargo add` to narrow the rows), or rename it "CLI command map".
    - Done when: The heading matches what the section does.
- [x] **P3-26 · No print or PDF layout**  
  _Status: fixed in 6c2cc54._
    - Where: app.css has no `@media print` rules.
    - Problem: Printing a topic or the Rosetta map prints the header, filters and footer, and loses colour cues.
    - Fix: Add print styles that hide navigation and controls, wrap code, and keep language labels.
    - Done when: Print preview of /toolkit shows only the tables.
- [x] **P3-27 · Learning progress can't leave the browser**  
  _Status: fixed in 75658c9._
    - Where: the "Learned" checkboxes, stored in localStorage (`pa:done`).
    - Problem: Clearing site data or switching device loses all progress.
    - Fix: Add "Export progress" and "Import progress" buttons that save and load a small JSON file.
    - Done when: Progress exported in one browser restores in another.
- [x] **P3-28 · Raw benchmark data isn't downloadable**  
  _Status: fixed in 166411a._
    - Where: /benchmarks.
    - Problem: Readers can't check or reuse the numbers, and the planned Laravel Cloud run is only a promise in the text.
    - Fix: Offer the results from data/bench.js as JSON and CSV downloads, and link the load-test scripts if they can be published.
    - Done when: The page has working download links.
- [x] **P3-29 · No about, contact or privacy details (Decision needed)**  
  _Status: decided 2026-12-05: footer line only, no separate page. Confirmed no cookies, no `Set-Cookie` and no third-party requests, then added "No analytics, cookies or third-party requests. Your progress stays in this browser." to every footer, including the 404 page. Fixed in 7ec0ee7._
    - Where: footer and a new /about page.
    - Problem: The site doesn't say who maintains it, how to get in touch, or that it stores progress in localStorage. It doesn't link to laravelfanboy.com either.
    - Fix: The owner supplies the details; then add a short /about page and footer links.
    - Done when: The footer links to About, contact and privacy information.
- [x] **P3-30 · The newest language features are tips, not topics (Decision needed)**  
  _Status: decided 2026-12-05: raise the Languages page's Go baseline to 1.26 instead of adding topics. `wg.Go`, `new(expr)`, `errors.AsType` and `reflect.Type.Fields()` are now in the snippets; Go 1.25/1.26 "New in" notes became plain statements; Go 1.27 tips stay. Fixed in 1031cf3._
    - Where: Languages page.
    - Problem: PHP 8.5's pipe operator, PHP 8.6 partial function application, Go 1.27 generic methods and `encoding/json/v2` appear only as "New in" notes, and Rust 1.100's newly stable never type isn't covered. data/versions.js keeps these releases flagged until the content covers them.
    - Fix: The owner decides whether to raise the baseline versions or add dedicated topics.
    - Done when: The decision is made and data/targets.js reflects it.

## Reference: what was already checked

The audit ran on December 5, 2026 against the live site (last deployed 20:07 UTC that day). It used a clean headless Chrome 158 at 1440×900 and 390×844 in light and dark themes, plus a real Chrome profile.

| Check | Scope | Result |
| --- | --- | --- |
| Console errors and failed requests | 5 pages, desktop and mobile | None, apart from one shields.io badge timeout (HTTP 408) on /packages |
| Interactive features | Search (`/`, Ctrl+K, button, arrows, Enter, Esc), level, language and text filters, Learned, Hide learned, Wrap code, Copy, j/k, deep links, mobile tabs, package and resource filters, benchmark measures | All work; issues are listed above |
| External links | 656 URLs from the pages and data files | 642 returned 200. The rest are example URLs inside code, or GitHub pages this audit's network couldn't reach (Laravel's framework repos were confirmed separately) |
| Package registry links | Packagist, pkg.go.dev, crates.io | All resolve |
| Version badges | 318 shields.io badges | 317 fine, 1 error (P2-04) |
| Code snippets | 240 snippets parsed with gofmt, rustfmt and php -l | No syntax errors. Only shell, Dockerfile, template and partial-file excerpts failed to parse, as expected |
| Accessibility | axe-core 4.14, WCAG 2.2 AA and best practice, 5 pages in both themes | 4 rule types: P2-13, P2-14, P3-19, P3-20 |
| Performance | Navigation timing, transfer size, layout shift | About 1 s to load and 160 KB transferred per page; layout shift 0.27 on two pages (P2-11) |
| HTTP | Status codes, redirects, headers, 404, robots.txt, sitemap.xml | See the SEO section |
| Content spot checks | Latest versions and Laravel beta dates against official sources | Versions correct; one wrong date (P1-01) |

**Resolved (2026-12-05):** this was the redirect loop reported in the second audit. The domain now points straight at Vercel (DNS only), HTTPS returns 200 and HTTP gives one 308 to HTTPS. Original note follows.

Not confirmed: in the owner's own Chrome, the site loaded once and then every page on the domain showed a Chrome error page, even in new tabs and with a cache-busting URL. Other sites, curl and a clean headless Chrome loaded it normally, and the error code couldn't be read. The failures began a few minutes after the first load, close to the 20:07 UTC deploy. If returning visitors report the same, check Vercel's firewall and request logs for that window.

### Sources

- [Introducing Laravel Rust](https://laravel.com/blog/introducing-laravel-for-rust), Laravel blog, published December 1, 2026
- [PHP 8.6 release page](https://php.net/releases/8.6/), php.net, released November 19, 2026
- [Go 1.27.4 and Go 1.26.11 are released](https://groups.google.com/g/golang-announce/c/iY8TY0wWgbM/m/KsU1KfWgAQAJ), golang-announce, November 10, 2026
- [Rust 1.100.1 released](https://www.warp2search.net/story/rust-11001-released-patch-fixes-iterator-regression-that-broke-apple-dev-tools/), November 27, 2026
- [laravel/go-framework](https://github.com/laravel/go-framework), GitHub
