{ const C = PG.C;
PG.level('fw', {
  id: 'basics', order: 1, title: 'Framework basics',
  blurb: "Getting a project running and handling one request, from install to Artisan commands. Laravel for Go and Laravel for Rust keep the names you know (routes, middleware, `.env`, `laravel migrate`), but your app is a compiled, long-running binary: Go passes the request around as a `context.Context`, and Rust builds each handler argument with a typed extractor.",
  docs: [
    { k: 'laravel', t: 'Laravel 13 installation', u: 'https://laravel.com/php/docs/installation' },
    { k: 'laravel', t: 'Request lifecycle', u: 'https://laravel.com/php/docs/lifecycle' },
    { k: 'lgo', t: 'Laravel for Go docs', u: 'https://laravel.com/go/docs/installation' },
    { k: 'lgo', t: 'API reference (go.laravel.com)', u: 'https://pkg.go.dev/go.laravel.com' },
    { k: 'lgo', t: 'Source on GitHub', u: 'https://github.com/laravel/go-framework' },
    { k: 'lrust', t: 'Laravel for Rust docs', u: 'https://laravel.com/rust/docs/installation' },
    { k: 'lrust', t: 'API reference (laravel-rust)', u: 'https://docs.rs/laravel-rust' },
    { k: 'lrust', t: 'Source on GitHub', u: 'https://github.com/laravel/rust-framework' },
  ],
  topics: [
    {
      id: 'install',
      title: 'Create a project & run it',
      why: "All three start with `laravel new`. The Go and Rust ports use the new Laravel CLI, which asks for a language, and `laravel dev` rebuilds and restarts a compiled server on save instead of PHP re-reading your files on every request.",
      code: {
        laravel: C`
          # needs PHP, Composer and Node
          composer global require laravel/installer
          laravel new blog          # starter kit, database, tests...
          cd blog
          php artisan migrate

          composer run dev          # server + queue + logs + Vite
          # or just the web server:
          php artisan serve         # http://127.0.0.1:8000

          # production: Nginx + PHP-FPM serve public/index.php
          # (no compile step, deploy the source)
        `,
        lgo: C`
          # needs Go 1.27+, Node and Git
          curl -fsSL https://laravel.com/install.sh | sh
          laravel new blog --go     # module is always named "app"
          cd blog
          laravel migrate           # PostgreSQL by default (DATABASE_URL)

          laravel dev               # server + queue worker + Vite
          # http://127.0.0.1:8000, rebuilds on every .go / .env save

          # production: one binary (+ public/ and storage/ beside it)
          npm run build
          go build -o app .
          ./app                     # no args = serve
        `,
        lrust: C`
          # needs Rust 1.99+ (rustup), Node and Git
          curl -fsSL https://laravel.com/install.sh | sh
          laravel new blog --rust   # library crate is always named "app"
          cd blog
          laravel migrate           # PostgreSQL by default (DATABASE_URL)

          laravel dev               # server + queue worker + Vite
          # http://127.0.0.1:8000, rebuilds on every src/ / .env save

          # production: an optimised release build
          npm run build
          cargo run --release
        `,
      },
      notes: [
        { k: 'tip', t: "Same as Laravel: `.env` is created and `APP_KEY` generated for you, `laravel migrate` creates the users, sessions and queue tables. New apps ship with Inertia + React + TypeScript + Tailwind, like Laravel's React starter kit (there is no starter-kit choice)." },
        { k: 'lgo', t: "Different: the new CLI is a standalone binary (`~/.laravel/bin/laravel`). If Herd or the Composer installer is earlier on your `PATH`, `laravel --version` will not start with `Laravel CLI`; fix the `PATH` order." },
        { k: 'lrust', t: "The first `laravel dev` compiles the whole dependency tree (framework, Tokio, Axum, database driver), so expect minutes, not seconds. New apps share one Cargo build cache across projects to save disk." },
        { k: 'warn', t: "Both ports are **beta** (v0.2). Releases before 1.0 may break APIs and configuration, so pin the version (`go.mod` / `Cargo.toml`) and read the upgrade guide before bumping." },
      ],
      docs: [
        { k: 'laravel', t: 'Installation', u: 'https://laravel.com/php/docs/installation' },
        { k: 'lgo', t: 'Installation', u: 'https://laravel.com/go/docs/installation' },
        { k: 'lrust', t: 'Installation', u: 'https://laravel.com/rust/docs/installation' },
      ],
      tags: ['laravel new', 'laravel dev', 'composer run dev', 'artisan serve', 'go build', 'cargo run', 'installer'],
    },
    {
      id: 'structure', excerpt: ['lgo'], // file tree / config excerpts: skipped by scripts/check-snippets.mjs
      title: 'Directory structure',
      why: "The folders look familiar: `routes/`, `database/migrations/`, `resources/views/`, `storage/`, `public/`. The big change is that the Go and Rust apps have no `app/` namespace and almost no `config/` files, and nothing is auto-discovered by scanning folders the way Laravel scans `app/`.",
      code: {
        laravel: C`
          app/
            Http/Controllers/   PostController.php
            Http/Middleware/
            Models/             Post.php, User.php
            Providers/          AppServiceProvider.php
          bootstrap/app.php     routing, middleware, exceptions
          config/               app.php, database.php, ...
          database/             migrations/ seeders/ factories/
          resources/views/      Blade templates
          resources/js/         Inertia pages (starter kits)
          routes/               web.php, console.php (api.php: install:api)
          storage/  public/  tests/
          artisan  composer.json  .env
        `,
        lgo: C`
          main.go               laravel.Run(bootstrap.Options())
          bootstrap/app.go      Options: routes, middleware, drivers...
          routes/               web.go, api.go, channels.go
          handlers/posts/       one package per resource (= controllers)
          models/               post.go, user.go
          services/services.go  your shared services (~ providers)
          commands/             commands.go (All), schedule.go
          events/  listeners/  jobs/   each listed in an All slice
          database/             migrations/ seeders/ factories/
          resources/views/      html/template views
          resources/js/pages/   Inertia pages
          resources/resources.go  embeds views into the binary
          storage/  public/  tests/feature/
          go.mod (module app)  .env        no config/ folder
        `,
        lrust: C`
          Cargo.toml            [lib] name = "app", feature flags
          src/main.rs           app::configure().run()
          src/app.rs            Application::configure() builder
          src/lib.rs            declares every module (pub mod ...)
          src/routes/           web.rs, api.rs, channels.rs
          src/http/handlers/    posts.rs, ... (= controllers)
          src/http/middleware/
          src/models/           post.rs, user.rs
          src/config/           database.rs, cors.rs, services.rs
          src/console/mod.rs    commands + schedule
          src/events/  src/listeners/
          database/             migrations/ seeders/
          resources/views/      Jinja-syntax templates
          storage/  public/  tests/  build.rs  .env
        `,
      },
      notes: [
        { k: 'lgo', t: "Each folder is a Go package imported by path (`app/models`, `app/handlers/posts`). Jobs, listeners and commands must be **listed** (`jobs.All`, `listeners.All`, `commands.All`); a listener you forget to list is never called and nothing warns you." },
        { k: 'lgo', t: "There is no `middleware/` package on purpose: it would clash with Laravel's own `middleware` package. Put each middleware in the feature package it belongs to (`billing.Subscribed`)." },
        { k: 'lrust', t: "Commands, listeners, jobs, services and config sections are discovered by their attributes, but only in modules Rust compiles. Forget the `mod` line in `src/lib.rs` or a `mod.rs` and the file is silently skipped." },
        { k: 'laravel', t: "Mapping: `app/Http/Controllers` -> `handlers/` or `src/http/handlers`, `app/Providers` -> `services/` or `src/app.rs` hooks, `config/*.php` -> mostly `.env` plus `Configure` (Go) or `src/config/*.rs` (Rust)." },
      ],
      docs: [
        { k: 'laravel', t: 'Directory structure', u: 'https://laravel.com/php/docs/structure' },
        { k: 'lgo', t: 'Directory structure', u: 'https://laravel.com/go/docs/structure' },
        { k: 'lrust', t: 'Directory structure', u: 'https://laravel.com/rust/docs/structure' },
      ],
      tags: ['folders', 'app directory', 'bootstrap', 'main.go', 'main.rs', 'lib.rs', 'mod', 'package'],
    },
    {
      id: 'configuration',
      title: 'Configuration & .env',
      why: "All three read `.env` and let real environment variables win. Laravel copies values into `config/*.php` arrays you read with `config('a.b')`; the ports give you **typed** config instead, so a misspelled key fails to compile and a bad value (like `APP_DEBUG=maybe`) stops the app at startup.",
      code: {
        laravel: C`
          // .env: APP_NAME="My Blog"  POSTS_PER_PAGE=15

          // config/blog.php: only call env() inside config files
          return [
              'per_page' => (int) env('POSTS_PER_PAGE', 15),
          ];

          // app/Http/Controllers/PostController.php
          public function index()
          {
              if (app()->environment('local')) {
                  // local-only behaviour
              }

              $perPage = config('blog.per_page');      // string keys

              return sprintf('%s shows %d posts per page', config('app.name'), $perPage);
          }
        `,
        lgo: C`
          // .env: APP_NAME="My Blog"  POSTS_PER_PAGE=15

          // services/services.go: your own settings live on Services
          type Services struct {
              PostsPerPage int
          }

          func New(env *config.Env, app *laravel.App) Services {
              return Services{PostsPerPage: env.Int("POSTS_PER_PAGE", 15)}
          }

          // handlers/posts/posts.go
          func Index(r *web.Request) *web.Response {
              cfg := config.From(r) // typed: cfg.App.Name, cfg.Mail.Mailer...
              if cfg.App.Env == config.Local {
                  // local-only behaviour
              }

              perPage := services.From(r).PostsPerPage
              return web.Text(fmt.Sprintf("%s shows %d posts per page", cfg.App.Name, perPage))
          }
        `,
        lrust: C`
          // .env: APP_NAME="My Blog"  POSTS_PER_PAGE=15

          // src/config/services.rs: a typed section, read at startup
          use laravel::config::Section;

          #[derive(Clone, Section)]
          pub struct Blog {
              #[env("POSTS_PER_PAGE", default = 15)]
              pub per_page: u32,
          }

          // src/http/handlers/posts.rs
          use crate::config::services::Blog;

          pub async fn index(blog: Section<Blog>) -> String {
              let config = laravel::config(); // typed: config.app.name ...
              if config.app.env.is_local() {
                  // local-only behaviour
              }

              format!("{} shows {} posts per page", config.app.name, blog.per_page)
          }
        `,
      },
      notes: [
        { k: 'lgo', t: "`config.From(ctx)` reads the framework config from any context (a request, a job, a command). New apps have **no config files**: settings an env var cannot express go in a `Configure(cfg *config.Config, env *config.Env)` function in `bootstrap/app.go`." },
        { k: 'lgo', t: "`env.Require(\"STRIPE_KEY\")` refuses to start without the variable, but the docs advise an empty fallback for secrets instead, because `services.New` runs for every command, including `key:generate` on a fresh clone." },
        { k: 'lrust', t: "A `#[derive(Section)]` struct is your `config/blog.php`: each field names its variable with `#[env(..)]` (`required`, `default = ..`, `seconds`, `separator = \",\"`). It needs no registration; read it as a `Section<T>` handler argument or `laravel::config().section::<T>()`." },
        { k: 'warn', t: "Unlike PHP-FPM, the config is built once and shared by every request, so treat it as read-only. There is no `config:cache`, and no `config(['key' => 'value'])` at runtime." },
      ],
      docs: [
        { k: 'laravel', t: 'Configuration', u: 'https://laravel.com/php/docs/configuration' },
        { k: 'lgo', t: 'Configuration', u: 'https://laravel.com/go/docs/configuration' },
        { k: 'lrust', t: 'Configuration', u: 'https://laravel.com/rust/docs/configuration' },
      ],
      tags: ['.env', 'env()', 'config()', 'APP_ENV', 'APP_DEBUG', 'Section', 'config.From', 'settings'],
    },
    {
      id: 'lifecycle',
      title: 'Request lifecycle',
      why: "Under PHP-FPM, Laravel boots the whole framework for every request and then forgets everything. The Go and Rust apps boot **once**: `main` builds the application, then the same process serves every request concurrently, so anything you keep in memory is shared by all of them.",
      code: {
        laravel: C`
          // public/index.php: runs on EVERY request under PHP-FPM
          require __DIR__.'/../vendor/autoload.php';

          $app = require_once __DIR__.'/../bootstrap/app.php'; // boot
          $app->handleRequest(Request::capture());
          // kernel -> global middleware -> router -> web/api group
          //        -> controller -> response; then the process resets

          // bootstrap/app.php
          return Application::configure(basePath: dirname(__DIR__))
              ->withRouting(
                  web: __DIR__.'/../routes/web.php',
                  api: __DIR__.'/../routes/api.php',
                  health: '/up',
              )
              ->withMiddleware(function (Middleware $middleware): void {
                  //
              })
              ->create();
        `,
        lgo: C`
          // main.go: runs ONCE, then serves every request
          func main() {
              laravel.Run(bootstrap.Options()) // no args: serve; "migrate": run it
          }

          // bootstrap/app.go
          func Options() laravel.Options {
              return laravel.Options{
                  Routes: laravel.Routes{
                      Web:    routes.Web,
                      API:    routes.API,
                      Health: "/up",
                  },
                  Services: laravel.BuildServices(services.New), // built once
              }
          }

          // per request (one goroutine each): kernel -> global middleware
          //   -> router -> web/api group -> route middleware -> handler
          func Show(r *web.Request) *web.Response {
              r.OnFinish(func() { /* runs after the response is sent */ })
              return web.Text("Hello")
          }
        `,
        lrust: C`
          // src/main.rs: runs ONCE, then Tokio serves every request
          use std::process::ExitCode;

          fn main() -> ExitCode {
              app::configure().run() // no args: serve; "migrate": run it
          }

          // src/app.rs
          use laravel::Application;
          use laravel::foundation::ApplicationBuilder;

          use crate::routes;

          pub fn configure() -> ApplicationBuilder {
              Application::configure()
                  .with_routing(|routing, _| {
                      routing
                          .web(routes::web::routes)
                          .api(routes::api::routes)
                          .health("/up");
                  })
          }
          // per request (async task): kernel -> global middleware
          //   -> router -> web/api group -> route middleware -> handler
        `,
      },
      notes: [
        { k: 'tip', t: "Same as Laravel: the stages (kernel, global middleware, router, `web`/`api` group, route middleware, handler, response back out in reverse) and the `/up` health route are deliberately identical." },
        { k: 'lgo', t: "Startup checks run before the first request: an invalid env variable or two routes answering the same request make `laravel.Run` print every problem and exit. On `SIGTERM` the server drains requests for up to `SERVER_SHUTDOWN_TIMEOUT` (20 s)." },
        { k: 'lrust', t: "Registration and boot run once: package providers first, then your `with_*` callbacks, then the `booted` callbacks in `src/app.rs`. Services are not built at boot: each `#[singleton]` is created on first use and then shared." },
        { k: 'warn', t: "A long-running process changes the rules PHP let you ignore: static or global state leaks between requests, and shared services must be safe to use from many goroutines or tasks at once. Pass per-request values (the user) as arguments, never as fields on a service." },
      ],
      docs: [
        { k: 'laravel', t: 'Request lifecycle', u: 'https://laravel.com/php/docs/lifecycle' },
        { k: 'lgo', t: 'Request lifecycle', u: 'https://laravel.com/go/docs/lifecycle' },
        { k: 'lrust', t: 'Request lifecycle', u: 'https://laravel.com/rust/docs/lifecycle' },
      ],
      tags: ['php-fpm', 'boot', 'kernel', 'long-running', 'octane', 'goroutine', 'tokio', 'main', 'shutdown'],
    },
    {
      id: 'routing',
      title: 'Routing',
      why: "The router API is almost a transliteration: verbs, `{params}`, prefixes, groups and middleware. The differences are in names and constraints: Go keeps named routes and `Where`, while Rust has **no route names** (you link to the handler function itself) and uses the parameter's type as its constraint.",
      code: {
        laravel: C`
          // routes/web.php
          use App\Http\Controllers\{AdminPostController, PostController};
          use Illuminate\Support\Facades\Route;

          Route::get('/posts', [PostController::class, 'index'])->name('posts.index');
          Route::get('/posts/{post}', [PostController::class, 'show'])
              ->whereNumber('post')
              ->name('posts.show');
          Route::post('/posts', [PostController::class, 'store'])->middleware('auth');

          Route::prefix('admin')->name('admin.')
              ->middleware(['auth', 'verified'])
              ->group(function () {
                  Route::get('/posts', [AdminPostController::class, 'index'])->name('posts.index');
                  Route::delete('/posts/{post}', [AdminPostController::class, 'destroy']);
              });

          // elsewhere:
          $url = route('posts.show', ['post' => 42]); // http://localhost/posts/42
        `,
        lgo: C`
          // routes/web.go
          func Web(route *routing.Router, cfg *config.Config) {
              route.Get("/posts", posts.Index).Name("posts.index")
              route.Get("/posts/{post}", posts.Show).
                  Where("post", routing.Number).
                  Name("posts.show")
              route.Post("/posts", posts.Store).Middleware(auth.Authenticate{})

              route.Prefix("/admin").Name("admin.").
                  Middleware(auth.Authenticate{}, auth.RequireVerifiedEmail{}).
                  Group(func(route *routing.Router) {
                      route.Get("/posts", adminposts.Index).Name("posts.index")
                      route.Delete("/posts/{post}", adminposts.Destroy)
                  })
          }

          // in a handler or middleware:
          // link, err := urls.Route(r, "posts.show", "post", 42)
        `,
        lrust: C`
          // src/routes/web.rs
          use laravel::auth::{Authenticate, RequireVerifiedEmail};
          use laravel::prelude::*;

          use crate::http::handlers::{admin, posts};

          pub fn routes(route: &mut Router) {
              route.get("/posts", posts::index);
              route.get("/posts/{post}", posts::show); // show(post: Post) or Params<u64>
              route.post("/posts", posts::store).middleware(Authenticate);

              route
                  .prefix("/admin")
                  .middleware((Authenticate, RequireVerifiedEmail))
                  .group(|route| {
                      route.get("/posts", admin::posts::index);
                      route.delete("/posts/{post}", admin::posts::destroy);
                  });
          }

          // no route names: link to the handler itself
          // let url = route!(posts::show, 42)?;
        `,
      },
      notes: [
        { k: 'lgo', t: "Route files are plain functions that receive the router and the typed config, so `if cfg.App.Env == config.Local { ... }` can register local-only routes. Middleware are values (`auth.Authenticate{}`), not string aliases like `'auth'`." },
        { k: 'lrust', t: "`route!(posts::show, &post)?` and `redirect!(...)` take the handler path, so renaming a handler breaks the build instead of a link. A param that does not parse into its type (`Params<u64>` with `/posts/abc`) is a `404`, which replaces `whereNumber`." },
        { k: 'tip', t: "All three have `laravel route:list` (`php artisan route:list` in PHP), resource routes (`route.Resource(\"photos\", routing.Resource{...})` in Go, `resource!(photos)` in Rust), redirect routes and view routes." },
        { k: 'laravel', t: "Wildcards differ: Laravel uses `{path}` with `->where('path', '.*')`, Go writes `{path...}` and Rust writes `{*path}`. Optional `{year?}` works in all three." },
      ],
      docs: [
        { k: 'laravel', t: 'Routing', u: 'https://laravel.com/php/docs/routing' },
        { k: 'lgo', t: 'Routing', u: 'https://laravel.com/go/docs/routing' },
        { k: 'lrust', t: 'Routing', u: 'https://laravel.com/rust/docs/routing' },
      ],
      tags: ['Route::get', 'named routes', 'route()', 'prefix', 'group', 'where', 'Params', 'route!'],
    },
    {
      id: 'handlers',
      title: 'Controllers vs handlers',
      why: "There are no controller classes in the ports. A Go handler is a plain function `func(r *web.Request) *web.Response`; a Rust handler is an `async fn` whose arguments are **extractors** that Laravel builds before calling it, so route-model binding and FormRequest-style validation happen in the signature.",
      code: {
        laravel: C`
          namespace App\Http\Controllers;

          use App\Models\Post;
          use Illuminate\Http\Request;

          class PostController extends Controller
          {
              public function show(Post $post) // route-model binding, 404 if missing
              {
                  return view('posts.show', ['post' => $post]);
              }

              public function store(Request $request)
              {
                  $data = $request->validate([
                      'title' => ['required', 'max:255'],
                      'body' => ['required'],
                  ]);

                  $post = Post::create($data);

                  return redirect()->route('posts.show', $post);
              }
          }
        `,
        lgo: C`
          type NewPost struct { // handlers/posts/posts.go
              Title string \`json:"title"\`
              Body  string \`json:"body"\`
          }

          func (f *NewPost) Rules() validation.Rules {
              return validation.For(f, rule.Field(&f.Title, rule.Required, rule.Max(255)), rule.Field(&f.Body, rule.Required))
          }

          func Show(r *web.Request) *web.Response {
              post, err := model.FromRoute[models.Post](r, "post")
              if err != nil {
                  return web.Fail(err) // 404 when the post does not exist
              }
              return web.View("posts.show", post)
          }

          func Store(r *web.Request) *web.Response {
              form, err := r.Validate[NewPost]()
              if err != nil {
                  return web.Fail(err) // back with errors, or 422 JSON
              }
              post := models.Post{Title: form.Title, Body: form.Body}
              if err := model.Create(r, &post); err != nil {
                  return web.Fail(err)
              }
              return web.RedirectRoute("posts.show", "post", &post)
          }
        `,
        lrust: C`
          // src/http/handlers/posts.rs
          use laravel::model::create;
          use laravel::prelude::*;
          use laravel::view::View;

          use crate::models::Post;

          #[laravel::input(fills = Post)]
          #[validate(authenticated)] // who may submit, like FormRequest::authorize
          pub struct NewPost {
              #[validate(required, max_length(255))]
              pub title: String,
              #[validate(required)]
              pub body: String,
          }

          pub async fn show(post: Post) -> View { // 404 before show() runs
              view("posts.show", data! { post })
          }

          pub async fn store(Valid(input): Valid<NewPost>) -> laravel::Result<Redirect> {
              let post = create!(Post { ..input }).await?;
              Ok(redirect!(show, &post))
          }
        `,
      },
      notes: [
        { k: 'lgo', t: "Errors are values: every fallible call returns `err`, and `return web.Fail(err)` lets Laravel render it (404 for a missing model, redirect-back or 422 for invalid input, 500 otherwise). The `*web.Request` is also a `context.Context`, so pass `r` to every query." },
        { k: 'lgo', t: "Group handlers by resource in one package (`handlers/posts`), so routes read `posts.Index`, `posts.Store`. Shared dependencies come from `services.From(r)`, not constructor injection." },
        { k: 'lrust', t: "`Valid<T>` and `Request` read the body, so only one of them is allowed and it must be the **last** argument (a wrong order fails with `this function can't handle requests`; add `#[debug_handler]` to see why). Every `#[laravel::input]` struct must say who may submit it (`anyone`, `authenticated` or an `authorize` function), or the handler does not compile." },
        { k: 'tip', t: "New in Go 1.27: a method may declare its own type parameters, which is what makes `r.Validate[NewPost]()` and `r.Bind[T]()` possible. It is one reason Laravel for Go needs Go 1.27; on older Go you would write a generic function instead." },
      ],
      docs: [
        { k: 'laravel', t: 'Controllers', u: 'https://laravel.com/php/docs/controllers' },
        { k: 'lgo', t: 'Handlers', u: 'https://laravel.com/go/docs/handlers' },
        { k: 'lrust', t: 'Handlers', u: 'https://laravel.com/rust/docs/handlers' },
      ],
      tags: ['controller', 'handler', 'extractor', 'route model binding', 'FormRequest', 'Valid', 'web.Fail'],
    },
    {
      id: 'requests',
      title: 'Reading the request',
      why: "Laravel merges query, body and route values behind `$request->input()`. The ports keep them apart on purpose: route params, query string and body each have their own typed reader, so a query parameter can never sneak into your form data.",
      code: {
        laravel: C`
          // GET /posts/{post}/comments?sort=new
          public function index(Request $request, int $post)
          {
              $sort = $request->query('sort', 'new');
              $agent = $request->header('User-Agent');
              $token = $request->bearerToken();  // null when missing

              return ['post' => $post, 'sort' => $sort, 'agent' => $agent, 'auth' => $token !== null];
          }

          // POST /posts/{post}/comments (multipart form)
          public function store(Request $request, int $post)
          {
              $request->validate([
                  'body' => ['required', 'max:1000'],
                  'image' => ['nullable', 'image', 'max:2048'],
              ]);

              $request->file('image')?->store('comments', 'public');

              return back();
          }
        `,
        lgo: C`
          // GET /posts/{post}/comments?sort=new
          func Index(r *web.Request) *web.Response {
              post, err := r.PathInt("post") // "abc" -> 404
              if err != nil {
                  return web.Fail(err)
              }
              sort := cmp.Or(r.URL.Query().Get("sort"), "new") // or r.Query[T]()
              agent := r.Header.Get("User-Agent")              // embedded *http.Request
              token := r.BearerToken()                         // "" when missing
              return web.JSON(map[string]any{"post": post, "sort": sort, "agent": agent, "auth": token != ""})
          }

          type NewComment struct {
              Body  string      \`json:"body"\`
              Image *web.Upload \`json:"image"\` // nil when no file
          }

          // POST /posts/{post}/comments (multipart form)
          func Store(r *web.Request) *web.Response {
              form, err := r.Bind[NewComment]() // r.Validate[T]() adds Rules()
              if err == nil && form.Image != nil {
                  _, err = form.Image.Store(r, storage.Use("public"), "comments")
              }
              if err != nil {
                  return web.Fail(err)
              }
              return web.Back()
          }
        `,
        lrust: C`
          use laravel::http::UploadedFile;
          use laravel::prelude::*;

          #[laravel::query]
          pub struct CommentFilters { sort: Option<String> } // bad/blank -> None

          // GET /posts/{post}/comments?sort=new ("abc" -> 404, Request goes last)
          pub async fn index(Params(post): Params<u64>, Query(f): Query<CommentFilters>, request: Request) -> String {
              let sort = f.sort.unwrap_or_else(|| "new".to_owned());
              let agent = request.header("user-agent").unwrap_or("unknown");
              format!("post {post}, sort {sort}, agent {agent}, auth {}", request.bearer_token().is_some())
          }

          #[laravel::input]
          #[validate(authenticated)]
          pub struct NewComment {
              #[validate(required, max_length(1000))]
              body: String,
              #[validate(image, max_kilobytes(2048))]
              image: Option<UploadedFile>,
          }

          pub async fn store(Valid(form): Valid<NewComment>) -> laravel::Result<Redirect> {
              if let Some(image) = form.image {
                  image.store("comments").disk("public").await?; // -> stored path
              }
              Ok(Redirect::back()) // POST /posts/{post}/comments
          }
        `,
      },
      notes: [
        { k: 'lgo', t: "`web.Request` embeds Go's `*http.Request`, so `r.Header`, `r.URL`, `r.Method` and `r.PathValue` are the standard library ones. For typed filters, `r.Query[T]()` / `r.QueryInto(&f)` parse the query string into a struct and quietly drop bad optional values." },
        { k: 'lrust', t: "Headers come back as `Option<&str>` and must be unwrapped. Prefer Laravel's `Query<T>` and `Valid<T>` over Axum's own `Query`/`Form` extractors: the Axum ones answer bad input with plain text and skip your error handling." },
        { k: 'tip', t: "Same as Laravel: `TrimStrings` and `ConvertEmptyStringsToNull` run by default, uploads are checked by their bytes (not the client file name), and a failed parse or validation redirects browsers back and returns `422` JSON to API clients." },
        { k: 'laravel', t: "There is no `$request->all()` or `$request->input('x')` for ad-hoc reads. You describe the fields as a struct; for the raw body use `io.ReadAll(r.Body)` (Go) or `request.content()` (Rust), for example to verify a webhook signature." },
      ],
      docs: [
        { k: 'laravel', t: 'HTTP requests', u: 'https://laravel.com/php/docs/requests' },
        { k: 'lgo', t: 'Requests', u: 'https://laravel.com/go/docs/requests' },
        { k: 'lrust', t: 'Requests', u: 'https://laravel.com/rust/docs/requests' },
      ],
      tags: ['$request', 'query', 'input', 'header', 'bearerToken', 'file upload', 'PathInt', 'Params', 'Query'],
    },
    {
      id: 'responses',
      title: 'Responses',
      why: "Every Go handler returns one type, `*web.Response`, built with `web.JSON`, `web.View`, `web.Redirect...` and changed with `WithStatus`/`WithHeader`. Rust handlers return anything that implements `IntoResponse`, so the return type documents what the route sends.",
      code: {
        laravel: C`
          public function show(Post $post)
          {
              return response()->json($post)->header('Cache-Control', 'no-store');
          }

          public function publish(Post $post)
          {
              $post->update(['published_at' => now()]);

              return redirect()->route('posts.show', $post)->with('status', 'Published!');
          }

          public function destroy(Post $post)
          {
              $post->delete();

              return response()->noContent(); // 204
          }

          public function report()
          {
              return response()->download(storage_path('reports/q3.pdf'), 'Q3 Report.pdf');
          }
          // status: response()->json($data, 202), errors: abort(403)
        `,
        lgo: C`
          func Show(r *web.Request) *web.Response {
              post, err := model.FromRoute[models.Post](r, "post")
              if err != nil {
                  return web.Fail(err)
              }
              return web.JSON(post).WithHeader("Cache-Control", "no-store")
          }

          func Publish(r *web.Request) *web.Response { // ...publish the post
              return web.RedirectRoute("posts.show", "post", r.PathValue("post")).
                  With("status", "Published!") // flash to the session
          }

          func Destroy(r *web.Request) *web.Response {
              post, err := model.FromRoute[models.Post](r, "post")
              if err == nil {
                  err = model.Delete(r, &post)
              }
              if err != nil {
                  return web.Fail(err)
              }
              return web.NoContent() // 204
          }

          func Report(r *web.Request) *web.Response {
              return web.Download("storage/reports/q3.pdf", "Q3 Report.pdf")
          }
          // status: web.JSON(x).WithStatus(http.StatusAccepted), errors: web.Abort(http.StatusForbidden)
        `,
        lrust: C`
          use laravel::http::{File, NoContent};
          use laravel::prelude::*;

          use crate::models::Post;

          pub async fn show(post: Post) -> Response {
              Json(post).with_header("cache-control", "no-store")
          }

          pub async fn publish(post: Post) -> Redirect {
              // ...publish the post
              redirect!(show, &post).with("status", "Published!") // flash
          }

          pub async fn destroy(post: Post) -> laravel::Result<NoContent> {
              post.delete().await?;
              Ok(NoContent) // 204
          }

          pub async fn report() -> File {
              File::download("storage/reports/q3.pdf").name("Q3 Report.pdf")
          }
          // status: (StatusCode::ACCEPTED, "Queued.") or .with_status(202)
          // errors: laravel::abort!(403)
        `,
      },
      notes: [
        { k: 'lgo', t: "Structs become JSON through their `json` tags, and a field tagged `json:\"-\"` is hidden (the generated `User` hides its password this way), which replaces Eloquent's `$hidden`. Need two values for one header? Use `res.Header.Add`, the standard `http.Header`." },
        { k: 'lrust', t: "When branches return different kinds of response, Rust needs one return type: return `Response` and call `.into_response()` on each branch. `Json`, `Created`, `NoContent`, `Redirect`, `View`, `File` and plain strings all work as return types." },
        { k: 'tip', t: "Same helpers you know: `web.Created` / `Created(post)` for 201, `web.Back()` / `Redirect::back()`, `WithCookie` / `with_cookie`, streamed responses, and downloads of generated content (`web.Attachment`, `Download::new`)." },
      ],
      docs: [
        { k: 'laravel', t: 'HTTP responses', u: 'https://laravel.com/php/docs/responses' },
        { k: 'lgo', t: 'Responses', u: 'https://laravel.com/go/docs/responses' },
        { k: 'lrust', t: 'Responses', u: 'https://laravel.com/rust/docs/responses' },
      ],
      tags: ['response()->json', 'redirect', 'with', 'download', 'noContent', 'status', 'header', 'IntoResponse'],
    },
    {
      id: 'views',
      title: 'Views & templates',
      why: "Blade compiles to PHP; the ports use their language's template engines. Go views are Go's `html/template` (`{{.Title}}`, `{{range}}`, `{{template}}` + `{{define}}`), while Rust views use Jinja syntax (`{% extends %}`, `{% block %}`, `{% for %}`), which reads much more like Blade.",
      code: {
        laravel: C`
          {{-- resources/views/layouts/app.blade.php --}}
          <html>
          <head><title>@yield('title') - {{ config('app.name') }}</title>
              @vite('resources/css/app.css')</head>
          <body>@yield('content')</body>
          </html>

          {{-- resources/views/posts/index.blade.php --}}
          @extends('layouts.app')
          @section('title', 'Posts')
          @section('content')
              @forelse ($posts as $post)
                  <a href="{{ route('posts.show', $post) }}">{{ $post->title }}</a>
              @empty
                  <p>No posts yet.</p>
              @endforelse
              <form method="POST" action="{{ route('posts.store') }}">
                  @csrf
              </form>
          @endsection

          {{-- controller: return view('posts.index', ['posts' => $posts]); --}}
        `,
        lgo: C`
          <!-- resources/views/layout.html -->
          <html>
          <head>{{head}} {{vite "resources/css/app.css"}}</head>
          <body>{{block "content" .}}{{end}}</body>
          </html>

          <!-- resources/views/posts/index.html -->
          {{template "layout" .}}
          {{define "content"}}
              {{range .Posts}}
                  <a href="{{route "posts.show" "post" .ID}}">{{.Title}}</a>
              {{else}}
                  <p>No posts yet.</p>
              {{end}}
              <form method="POST" action="{{route "posts.store"}}">
                  {{csrfField}}
              </form>
          {{end}}

          <!-- handler:
               type IndexPage struct{ Posts []models.Post }
               return web.View("posts.index", IndexPage{Posts: posts}) -->
        `,
        lrust: C`
          <!-- resources/views/layouts/app.html -->
          <html>
          <head><title>{% block title %}{% endblock %} - {{ app_name }}</title>
              {{ vite("resources/css/app.css") }}</head>
          <body>{% block content %}{% endblock %}</body>
          </html>

          <!-- resources/views/posts/index.html -->
          {% extends "layouts.app" %}
          {% block title %}Posts{% endblock %}
          {% block content %}
              {% for post in posts %}
                  <a href="{{ route("posts::show", post) }}">{{ post.title }}</a>
              {% else %}
                  <p>No posts yet.</p>
              {% endfor %}
              <form method="POST" action="{{ route("posts::store") }}">
                  {{ csrf_field() }}
              </form>
          {% endblock %}

          <!-- handler: Ok(view("posts.index", data! { posts })) -->
        `,
      },
      notes: [
        { k: 'tip', t: "Same as Laravel: views live in `resources/views`, dot names map to folders (`admin.profile`), every value is escaped by default, and `route`, `vite`, CSRF and old-input helpers exist. New apps still default to Inertia + React; views serve server-rendered pages, the Inertia root view and emails." },
        { k: 'lgo', t: "`html/template` has no operators: write `eq .Status \"paid\"`, `and`, `len .Orders`, and pipes like `{{.Name | upper}}`. A view gets one value called `.`; pass a struct so the compiler checks the fields. Views are embedded in the binary (`resources/resources.go`), so you deploy one file." },
        { k: 'lrust', t: "Pass data with `data! { posts, title => \"Posts\" }` or any `Serialize` struct. `route(\"posts::show\", post)` names the **handler**, and template strings are not checked by the compiler, so cover views with HTTP tests." },
        { k: 'laravel', t: "No Blade components or `@props` slots in either port. Go components are `template` calls with `dict`, Rust uses Jinja `include` and macros. Read the templates guide before porting a large Blade UI." },
      ],
      docs: [
        { k: 'laravel', t: 'Blade templates', u: 'https://laravel.com/php/docs/blade' },
        { k: 'lgo', t: 'Templates', u: 'https://laravel.com/go/docs/templates' },
        { k: 'lrust', t: 'Templates', u: 'https://laravel.com/rust/docs/templates' },
      ],
      tags: ['blade', 'view()', 'html/template', 'jinja', 'layout', 'extends', 'csrf', 'template'],
    },
    {
      id: 'middleware', excerpt: ['lgo'], // file tree / config excerpts: skipped by scripts/check-snippets.mjs
      title: 'Middleware',
      why: "The onion is identical: code before `next` runs before the handler, code after it can change the response. In Go a middleware is any type with a `Handle(r, next)` method; in Rust it is an `async fn` marked `#[middleware]`. Both are registered as values, with no string aliases.",
      code: {
        laravel: C`
          // app/Http/Middleware/RequireApiToken.php
          class RequireApiToken
          {
              public function handle(Request $request, Closure $next): Response
              {
                  if ($request->header('X-Api-Token') !== 'my-secret-token') {
                      abort(403);
                  }

                  $start = microtime(true);
                  $response = $next($request);
                  $response->headers->set('Server-Timing', 'app;dur='.round((microtime(true) - $start) * 1000));

                  return $response;
              }
          }

          // bootstrap/app.php: the whole api group
          ->withMiddleware(function (Middleware $middleware): void {
              $middleware->api(append: [RequireApiToken::class]);
          })

          // routes/web.php: one route
          Route::post('/posts', [PostController::class, 'store'])->middleware(RequireApiToken::class);
        `,
        lgo: C`
          // apitokens/apitokens.go
          type Required struct{}

          func (Required) Handle(r *web.Request, next web.Next) *web.Response {
              if r.Header.Get("X-Api-Token") != "my-secret-token" {
                  return web.Abort(http.StatusForbidden) // stop: handler never runs
              }

              start := time.Now()
              res := next(r)
              res.Header.Set("Server-Timing", fmt.Sprintf("app;dur=%d", time.Since(start).Milliseconds()))
              return res
          }

          // bootstrap/app.go: the whole api group
          Middleware: func(m *laravel.Middleware, cfg *config.Config) {
              m.API.Append(apitokens.Required{})
          },

          // routes/web.go: one route
          route.Post("/posts", posts.Store).Middleware(apitokens.Required{})
        `,
        lrust: C`
          // src/http/middleware/api_token.rs
          use std::time::Instant;
          use laravel::http::{Next, Request, Response, middleware};

          #[middleware]
          pub async fn require_api_token(request: Request, next: Next) -> laravel::Result<Response> {
              if request.header("x-api-token") != Some("my-secret-token") {
                  laravel::abort!(403); // stop: handler never runs
              }

              let started = Instant::now();
              let response = next.run(request).await;
              Ok(response.with_header("server-timing", format!("app;dur={}", started.elapsed().as_millis())))
          }

          // src/app.rs: the whole api group
          .with_middleware(|middleware, _| {
              middleware.api(|api| {
                  api.append(require_api_token);
              });
          })

          // src/routes/web.rs: one route
          route.post("/posts", posts::store).middleware(require_api_token);
        `,
      },
      notes: [
        { k: 'lgo', t: "Short middleware can be plain functions wrapped with `web.MiddlewareFunc(fn)`. Settings go in struct fields (`billing.Plan{Name: \"team\"}`), which replaces Laravel's `'role:admin'` parameter strings. `next` always returns a response, even when the handler failed." },
        { k: 'lrust', t: "A middleware may take extractors before `request` (`Auth<User>`, `Section<T>`, `Inject<T>`) and its own parameters after `next`, called like `ensure_role(Role::Admin)` on the route. Parameter types must implement `Clone`." },
        { k: 'tip', t: "Same ordering as Laravel: global, then the `web`/`api` group, then group middleware, then route middleware. Exclude one with `.Without(x{})` in Go or `.without_middleware::<T>()` in Rust, the equivalent of `withoutMiddleware()`." },
        { k: 'warn', t: "Global middleware run before the session starts, so they cannot see the session or the logged-in user. Put anything that needs `auth` on the route or in the `web` group." },
      ],
      docs: [
        { k: 'laravel', t: 'Middleware', u: 'https://laravel.com/php/docs/middleware' },
        { k: 'lgo', t: 'Middleware', u: 'https://laravel.com/go/docs/middleware' },
        { k: 'lrust', t: 'Middleware', u: 'https://laravel.com/rust/docs/middleware' },
      ],
      tags: ['handle', '$next', 'withMiddleware', 'alias', 'group', 'web.Next', '#[middleware]', 'Without'],
    },
    {
      id: 'console',
      title: 'Artisan & console commands',
      why: "There is no `artisan` file: the compiled app **is** the console. `laravel route:list` builds the binary and runs it with arguments, and in production you run `./app migrate --force`. Go commands are types with `Name`/`Run` and std `flag` options; Rust commands are `#[command]` functions whose parameters are parsed by clap.",
      code: {
        laravel: C`
          // php artisan make:command PublishPosts
          // app/Console/Commands/PublishPosts.php (auto-discovered)
          class PublishPosts extends Command
          {
              protected $signature = 'posts:publish {ids* : The IDs of the posts} {--force}';

              protected $description = 'Publish draft posts';

              public function handle(): int
              {
                  $count = Post::whereIn('id', $this->argument('ids'))
                      ->when(! $this->option('force'), fn ($q) => $q->whereNull('published_at'))
                      ->update(['published_at' => now()]);

                  $this->info("Published {$count} posts.");

                  return self::SUCCESS;
              }
          }

          // php artisan posts:publish 3 7 12 --force
        `,
        lgo: C`
          // laravel make:command posts:publish (also adds it to commands.All)
          type PublishPosts struct{ force bool }

          func (*PublishPosts) Name() string        { return "posts:publish" }
          func (*PublishPosts) Description() string { return "Publish draft posts" }

          func (p *PublishPosts) Flags(flags *flag.FlagSet) {
              flags.BoolVar(&p.force, "force", false, "Publish already published posts again")
          }

          func (*PublishPosts) Arguments() []laravel.Argument {
              return []laravel.Argument{{Name: "ID", Description: "The IDs of the posts", Required: true, Many: true}}
          }

          func (p *PublishPosts) Run(ctx context.Context, c *console.Console) error {
              posts := db.Table("posts").WhereIn("id", c.Args)
              if !p.force {
                  posts = posts.WhereNull("published_at")
              }
              count, err := posts.Update(ctx, db.Values{"published_at": date.Now(ctx)})
              if err != nil {
                  return err // printed, reported, exit status 1
              }
              c.Successf("Published %d posts.", count)
              return nil
          }
          // laravel posts:publish 3 7 12 --force
        `,
        lrust: C`
          // No make:command in v0.2: create src/console/publish_posts.rs
          // and add mod publish_posts; to src/console/mod.rs
          use laravel::console::{Console, command};
          use laravel::model::update;
          use crate::models::Post;

          /// Publish draft posts.
          #[command("posts:publish")]
          pub async fn publish_posts(
              /// The IDs of the posts to publish.
              #[arg(required = true)]
              ids: Vec<i64>,
              /// Publish already published posts again.
              #[arg(long)]
              force: bool,
              console: &mut Console,
          ) -> laravel::Result<()> {
              for id in ids {
                  let mut post = Post::find_or_fail(id).await?;
                  if post.published_at.is_none() || force {
                      update!(post { published_at: laravel::now() }).await?;
                      console.success(format!("Post \`{id}\` published."));
                  }
              }
              Ok(())
          }
          // laravel posts:publish 3 7 12 --force
        `,
      },
      notes: [
        { k: 'lgo', t: "The `ctx` passed to `Run` carries the app like `r` does in a handler, so `db`, `config.From(ctx)` and `services.From(ctx)` all work. Generators in v0.2: `make:command`, `make:job` and `make:migration`. Commands you write by hand must be added to `commands.All`." },
        { k: 'lrust', t: "Doc comments become the `list` and `--help` text, and the Rust type decides parsing (`Option<T>` optional, `Vec<T>` repeated, `bool` + `#[arg(long)]` a switch). Commands are discovered by attribute, so there is no list to update, only the `mod` line." },
        { k: 'warn', t: "Laravel for Rust v0.2 documents only one generator, `make:migration`. There is no `make:command`, `make:model` or `make:controller`; create the file by hand and declare its module." },
        { k: 'tip', t: "Same as Artisan: `laravel list`, `laravel help <cmd>`, `-q`/`-v` verbosity, prompts, progress bars and a scheduler. Without the CLI, run `go run . route:list` or `cargo run -- route:list`." },
      ],
      docs: [
        { k: 'laravel', t: 'Artisan console', u: 'https://laravel.com/php/docs/artisan' },
        { k: 'lgo', t: 'Console', u: 'https://laravel.com/go/docs/console' },
        { k: 'lrust', t: 'Console', u: 'https://laravel.com/rust/docs/console' },
      ],
      tags: ['artisan', 'make:command', 'signature', 'handle', 'flag', 'clap', '#[command]', 'route:list'],
    },
  ],
});
}
