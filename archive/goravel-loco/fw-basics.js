{ const C = PG.C;
PG.level('fw', {
  id: 'basics', order: 1, title: 'Framework basics',
  blurb: 'Getting a project running and handling a request: install, folders, the CLI, config, routes, controllers, input, responses, views and middleware. Goravel will feel like Laravel with Go syntax; Loco feels like Rails on Axum, so expect explicit types and extractors where Laravel uses magic.',
  docs: [
    { k: 'laravel', t: 'Laravel docs', u: 'https://laravel.com/docs' },
    { k: 'laravel', t: 'Starter kits', u: 'https://laravel.com/docs/starter-kits' },
    { k: 'goravel', t: 'Goravel docs', u: 'https://www.goravel.dev' },
    { k: 'goravel', t: 'Goravel on GitHub', u: 'https://github.com/goravel/goravel' },
    { k: 'loco', t: 'Loco guide', u: 'https://loco.rs/docs/tutorials/your-first-app/' },
    { k: 'loco', t: 'Axum docs (what Loco runs on)', u: 'https://docs.rs/axum/latest/axum/' },
  ],
  topics: [
    {
      id: 'install',
      title: 'Create a project & run it',
      why: 'All three ship an installer that scaffolds a working app. Laravel runs through PHP-FPM or `artisan serve`, while Goravel and Loco compile to one binary that is the web server.',
      code: {
        laravel: C`
          # one-time: the installer
          composer global require laravel/installer

          laravel new blog          # prompts for starter kit, DB, Pest...
          cd blog
          composer run dev          # serve + queue + logs + vite together
          # or just: php artisan serve  -> http://127.0.0.1:8000

          # without the installer
          composer create-project laravel/laravel blog
        `,
        goravel: C`
          # one-time: the installer
          go install github.com/goravel/installer/goravel@latest
          goravel new blog
          cd blog

          # or clone the skeleton
          git clone --depth=1 https://github.com/goravel/goravel.git blog
          cd blog && rm -rf .git*
          go mod tidy               # like composer install
          cp .env.example .env
          go run . artisan key:generate

          go run .                  # -> http://127.0.0.1:3000
          air                       # hot reload (go install github.com/air-verse/air@latest)
        `,
        loco: C`
          # one-time: the CLI (+ SeaORM CLI for entities)
          cargo install loco
          cargo install sea-orm-cli

          loco new                  # prompts: name, starter (SaaS / REST API / lightweight),
                                    # database, background worker, assets
          # or skip the prompts:
          # loco new --name blog --db sqlite --bg async --assets none
          cd blog
          cargo loco start          # -> http://localhost:5150
          cargo loco start --server-and-worker   # web + jobs in one process

          # hot reload (needs: cargo install cargo-watch)
          cargo loco watch
        `,
      },
      notes: [
        { k: 'goravel', t: '`go run .` compiles and runs `main.go`. In production you ship the binary from `go build`, not the source.' },
        { k: 'loco', t: 'The first `cargo loco start` compiles every dependency, which can take minutes. Later builds are incremental and much faster.' },
        { k: 'tip', t: 'Want less framework? In Go, **Gin**, **Echo**, **Chi** or **Fiber** (or plain `net/http`) are the Slim/Lumen-sized options. In Rust, plain **Axum** or **Actix Web** are.' },
        { k: 'laravel', t: 'On a Mac with Herd, any folder in your Herd path is served at `blog.test` without `artisan serve`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Installation', u: 'https://laravel.com/docs/installation' },
        { k: 'goravel', t: 'Installation', u: 'https://www.goravel.dev/getting-started/installation.html' },
        { k: 'loco', t: 'Quick tour', u: 'https://loco.rs/docs/tutorials/the-tour/' },
      ],
      tags: ['laravel new', 'composer create-project', 'goravel new', 'loco new', 'serve', 'air', 'cargo watch', 'hot reload'],
    },
    {
      id: 'structure',
      title: 'Directory structure',
      why: 'Goravel copies Laravel almost folder for folder, but in lowercase Go packages. Loco puts everything under `src/` as Rust modules, and migrations live in their own crate.',
      code: {
        laravel: C`
          blog/
          ├── app/
          │   ├── Http/Controllers/   # controllers
          │   ├── Http/Middleware/
          │   ├── Models/             # Eloquent models
          │   └── Providers/
          ├── bootstrap/app.php       # routing, middleware, exceptions
          ├── config/*.php
          ├── database/migrations/  factories/  seeders/
          ├── resources/views/        # Blade
          ├── routes/web.php  api.php  console.php
          ├── storage/  tests/
          ├── .env
          └── composer.json
        `,
        goravel: C`
          blog/
          ├── app/
          │   ├── http/controllers/   # app/Http/Controllers
          │   ├── http/middleware/
          │   ├── http/requests/      # form requests
          │   ├── console/  jobs/  events/  listeners/
          │   ├── models/             # app/Models
          │   └── facades/            # one file per facade
          ├── bootstrap/app.go        # bootstrap/app.php (Setup()...Create())
          │   providers.go  migrations.go
          ├── config/*.go             # config/*.php
          ├── database/migrations/  seeders/  factories/
          ├── resources/views/        # html/template (.tmpl)
          ├── routes/web.go  grpc.go
          ├── storage/  tests/
          ├── .env
          ├── main.go                 # public/index.php
          └── go.mod                  # composer.json
        `,
        loco: C`
          blog/
          ├── src/
          │   ├── app.rs              # bootstrap/app.php + providers (Hooks)
          │   ├── controllers/        # app/Http/Controllers
          │   ├── models/             # app/Models (your logic)
          │   │   └── _entities/      # generated by SeaORM, don't edit
          │   ├── views/  dtos/       # JSON shapes, like API Resources
          │   ├── workers/  tasks/  mailers/  initializers/
          │   ├── fixtures/           # seed data (YAML)
          │   └── bin/main.rs
          ├── migration/src/          # database/migrations (its own crate)
          ├── assets/views/           # resources/views (Tera templates)
          ├── config/development.yaml # config/*.php + .env
          ├── tests/
          └── Cargo.toml              # composer.json
        `,
      },
      notes: [
        { k: 'goravel', t: 'Go folder names are package names, so they are lowercase (`controllers`, not `Controllers`). The **file** name doesn\'t matter to the compiler. The package does.' },
        { k: 'loco', t: '`models/_entities/*.rs` is regenerated from the database by `cargo loco db entities`. Put your own methods in `models/posts.rs`, which wraps the entity, the way you add methods to an Eloquent model.' },
        { k: 'goravel', t: 'Since v1.17 the wiring lives in `bootstrap/` (as in Laravel 11+): `app.go` registers routes, middleware, commands, schedules and migrations, and `app/facades/` is part of your app. Older tutorials show `app/http/kernel.go` and `app/console/kernel.go`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Directory structure', u: 'https://laravel.com/docs/structure' },
        { k: 'goravel', t: 'Directory structure', u: 'https://www.goravel.dev/getting-started/directory-structure.html' },
        { k: 'loco', t: 'App structure', u: 'https://loco.rs/docs/explanation/architecture/' },
      ],
      tags: ['folders', 'layout', 'app', 'src', 'tree', 'project structure'],
    },
    {
      id: 'cli',
      title: 'The CLI: artisan and friends',
      why: 'Goravel keeps the `artisan` name and most `make:*` commands. Loco\'s `cargo loco generate` is closer to Rails generators: one command can create the model, migration, controller and tests together.',
      code: {
        laravel: C`
          php artisan list
          php artisan make:controller PostController --resource
          php artisan make:model Post -mfs        # + migration, factory, seeder
          php artisan make:middleware EnsureIsAdmin
          php artisan make:request StorePostRequest
          php artisan migrate
          php artisan route:list
          php artisan tinker                      # REPL
        `,
        goravel: C`
          go run . artisan list
          go run . artisan make:controller PostController
          go run . artisan make:controller --resource PostController
          go run . artisan make:model Post
          go run . artisan make:migration create_posts_table
          go run . artisan make:middleware EnsureIsAdmin
          go run . artisan make:request StorePostRequest
          go run . artisan migrate
          go run . artisan route:list
          # no tinker: write a test or a small command instead
        `,
        loco: C`
          cargo loco --help
          cargo loco generate controller posts   # JSON API controller
          cargo loco generate model posts title:string! content:text! user:references
          # migration + model + DTOs + CRUD controller in one go:
          cargo loco generate scaffold posts title:string! content:text!
          #   (routes need a JWT by default; add --no-auth for public ones)
          cargo loco db migrate
          cargo loco db entities      # regenerate SeaORM entities from the DB
          cargo loco routes           # like route:list
          cargo loco doctor           # check DB, Redis, config
        `,
      },
      notes: [
        { k: 'goravel', t: '`go run . artisan` recompiles the app every time. For speed, `go build -o blog . && ./blog artisan migrate` works too.' },
        { k: 'loco', t: 'The `user:references` field type adds a `user_id` foreign key and the SeaORM relation, like `foreignIdFor(User::class)`. A trailing `!` makes a column `NOT NULL` (`^` = unique); with no suffix it is nullable (`Option<T>`).' },
        { k: 'loco', t: 'Since 1.0 the scaffold has no `--html`/`--htmx` kind: it always builds a JSON API (plus typed React pages if the app has a `frontend/`). `--api` is still accepted as a no-op.' },
        { k: 'tip', t: 'Neither Go nor Rust has a `tinker`. Write a quick test (`go test -run`, `cargo test name`) or a one-off task (`cargo loco task`) instead.' },
      ],
      docs: [
        { k: 'laravel', t: 'Artisan console', u: 'https://laravel.com/docs/artisan' },
        { k: 'goravel', t: 'Artisan console', u: 'https://www.goravel.dev/digging-deeper/artisan-console.html' },
        { k: 'loco', t: 'CLI reference', u: 'https://loco.rs/docs/reference/cli/' },
      ],
      tags: ['artisan', 'make:controller', 'generate', 'scaffold', 'route:list', 'tinker', 'cargo loco'],
    },
    {
      id: 'config-env',
      title: 'Config & environment',
      why: 'Laravel and Goravel read `.env` into config files you look up with dot keys. Loco uses one YAML file per environment, renders it with Tera so `get_env` can pull in environment variables, and gives you typed structs on `ctx.config`.',
      code: {
        laravel: C`
          # .env
          APP_NAME=Blog
          POSTS_PER_PAGE=15

          // config/blog.php
          return [
              'per_page' => (int) env('POSTS_PER_PAGE', 10),
          ];

          // anywhere (never call env() outside config files)
          $name    = config('app.name');
          $perPage = config('blog.per_page', 10);
        `,
        goravel: C`
          // .env  ->  APP_NAME=Blog  POSTS_PER_PAGE=15

          // config/blog.go
          func init() {
              config := facades.Config()
              config.Add("blog", map[string]any{
                  "per_page": config.Env("POSTS_PER_PAGE", 10),
              })
          }

          // anywhere: typed getters instead of mixed
          name := facades.Config().GetString("app.name")
          perPage := facades.Config().GetInt("blog.per_page", 10)
          debug := facades.Config().GetBool("app.debug")
        `,
        loco: C`
          # config/development.yaml  (test.yaml, production.yaml...)
          server:
            port: <%= get_env(name="PORT", default="5150") %>
            host: http://localhost
          database:
            uri: <%= get_env(name="DATABASE_URL", default="postgres://loco:loco@localhost:5432/blog_development") %>
          settings:                 # your own keys live here
            per_page: 15

          // in a controller: typed for built-ins, JSON for settings
          let port = ctx.config.server.port;
          let per_page = ctx.config.settings.as_ref()
              .and_then(|s| s["per_page"].as_u64())
              .unwrap_or(10);
          // choose env: LOCO_ENV=production cargo loco start
        `,
      },
      notes: [
        { k: 'goravel', t: 'Go is statically typed, so pick the getter: `GetString`, `GetInt`, `GetBool`, or `Get` for `any`. Calling the wrong one returns the zero value. It doesn\'t throw.' },
        { k: 'loco', t: 'The environment comes from `LOCO_ENV` (or `--environment`). It defaults to `development`, which loads `config/development.yaml`. This plays the role of `APP_ENV` plus several `.env` files.' },
        { k: 'tip', t: 'For many custom Loco settings, deserialize `ctx.config.settings` into your own `#[derive(Deserialize)] struct Settings` once in an initializer. Don\'t index into the JSON everywhere.' },
        { k: 'loco', t: 'Loco does **not** read a `.env` file: `get_env` reads real environment variables. For per-machine overrides, add `config/development.local.yaml`, which is deep-merged over `development.yaml`. Since 1.1 the YAML uses `<%= ... %>`; the old `{{ ... }}` still works but logs a deprecation warning.' },
      ],
      docs: [
        { k: 'laravel', t: 'Configuration', u: 'https://laravel.com/docs/configuration' },
        { k: 'goravel', t: 'Configuration', u: 'https://www.goravel.dev/getting-started/configuration.html' },
        { k: 'loco', t: 'Configuration', u: 'https://loco.rs/docs/reference/configuration/' },
      ],
      tags: ['.env', 'env()', 'config()', 'yaml', 'settings', 'APP_ENV', 'LOCO_ENV'],
    },
    {
      id: 'routing',
      title: 'Routing',
      why: 'Goravel\'s route API is nearly Laravel\'s: `facades.Route().Get(...)`, `Prefix`, `Middleware` and `Group`. Loco builds a `Routes` value per controller from Axum method routers, and you register each one in `app.rs`.',
      code: {
        laravel: C`
          // routes/web.php
          use App\Http\Controllers\PostController;

          Route::get('/', fn () => view('welcome'));
          Route::get('/posts/{post}', [PostController::class, 'show'])
              ->name('posts.show');
          Route::post('/posts', [PostController::class, 'store']);

          Route::prefix('admin')
              ->middleware('auth')
              ->group(function () {
                  Route::get('/stats', [AdminController::class, 'stats']);
              });

          Route::resource('comments', CommentController::class);
          // route('posts.show', $post)  -> /posts/1
        `,
        goravel: C`
          // routes/web.go
          func Web() {
              posts := controllers.NewPostController()

              facades.Route().Get("/", func(ctx http.Context) http.Response {
                  return ctx.Response().String(http.StatusOK, "Hello")
              })
              facades.Route().Get("/posts/{id}", posts.Show)
              facades.Route().Post("/posts", posts.Store)

              facades.Route().Prefix("admin").
                  Middleware(middleware.Auth()).
                  Group(func(router route.Router) {
                      router.Get("stats", controllers.NewAdminController().Stats)
                  })

              facades.Route().Resource("comments", controllers.NewCommentController())
          }
        `,
        loco: C`
          // src/controllers/posts.rs
          pub fn routes() -> Routes {
              Routes::new()
                  .prefix("api/posts")
                  .add("/", get(list))
                  .add("/", post(add))
                  .add("/{id}", get(get_one))
                  .add("/{id}", delete(remove))
          }

          // src/app.rs  (inside impl Hooks for App)
          fn routes(_ctx: &AppContext) -> AppRoutes {
              AppRoutes::with_default_routes()  // /_ping, /_health, /_readiness
                  .add_route(controllers::posts::routes())
                  .add_route(controllers::auth::routes())
          }
        `,
      },
      notes: [
        { k: 'goravel', t: 'Handlers are plain functions or methods with the signature `func(ctx http.Context) http.Response`. You pass `posts.Show` (a method value), not `[PostController::class, \'show\']`.' },
        { k: 'loco', t: 'Loco has no named routes and no `route()` helper. Keep paths in constants or build URLs with `format!`.' },
        { k: 'loco', t: 'Loco 1.x runs on Axum 0.8, so path params are `{id}` (and wildcards `{*rest}`). Older Loco and Axum docs show `:id`. `cargo loco routes` prints the final route tree.' },
        { k: 'goravel', t: 'Name a route with `.Name("posts.show")` and look it up with `facades.Route().Info("posts.show")`. `Resource` needs a controller with all five methods: `Index`, `Show`, `Store`, `Update`, `Destroy`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Routing', u: 'https://laravel.com/docs/routing' },
        { k: 'goravel', t: 'Routing', u: 'https://www.goravel.dev/the-basics/routing.html' },
        { k: 'loco', t: 'Controllers & routes', u: 'https://loco.rs/docs/how-to/add-controller/' },
      ],
      tags: ['Route::get', 'facades.Route()', 'Routes::new', 'prefix', 'group', 'resource', 'named routes', 'path params'],
    },
    {
      id: 'controllers',
      title: 'Controllers',
      why: 'A Goravel controller is a struct with methods. A Loco controller is a module of `async fn`s that take extractors (`State`, `Path`, `Json`) and return `Result<Response>`, so errors bubble up with `?`.',
      code: {
        laravel: C`
          class PostController extends Controller
          {
              public function index()
              {
                  return Post::latest()->get();
              }

              public function show(Post $post)   // route-model binding
              {
                  return $post;
              }

              public function store(Request $request)
              {
                  $post = Post::create($request->only('title', 'content'));
                  return response()->json($post, 201);
              }
          }
        `,
        goravel: C`
          type PostController struct{}

          func NewPostController() *PostController { return &PostController{} }

          func (r *PostController) Index(ctx http.Context) http.Response {
              var posts []models.Post
              facades.Orm().Query().Order("id desc").Find(&posts)
              return ctx.Response().Success().Json(posts)
          }

          func (r *PostController) Show(ctx http.Context) http.Response {
              var post models.Post
              if err := facades.Orm().Query().FindOrFail(&post, ctx.Request().RouteInt("id")); err != nil {
                  return ctx.Response().Json(http.StatusNotFound, http.Json{"error": "not found"})
              }
              return ctx.Response().Success().Json(post)
          }
        `,
        loco: C`
          use loco_rs::prelude::*;
          use crate::models::_entities::posts::{ActiveModel, Entity};

          pub async fn list(State(ctx): State<AppContext>) -> Result<Response> {
              format::json(Entity::find().all(&ctx.db).await?)
          }

          pub async fn get_one(Path(id): Path<i64>, State(ctx): State<AppContext>) -> Result<Response> {
              let post = Entity::find_by_id(id).one(&ctx.db).await?
                  .ok_or_else(|| Error::NotFound)?;     // 404, like findOrFail
              format::json(post)
          }

          #[derive(Deserialize)]
          pub struct Params { pub title: String, pub content: String }

          pub async fn add(State(ctx): State<AppContext>, Json(p): Json<Params>) -> Result<Response> {
              let post = ActiveModel { title: Set(p.title), content: Set(p.content), ..Default::default() };
              format::json(post.insert(&ctx.db).await?)
          }
        `,
      },
      notes: [
        { k: 'goravel', t: 'There is no route-model binding. Read the id with `ctx.Request().RouteInt("id")` and load the model yourself. `FindOrFail` returns an error, so you choose the 404 response.' },
        { k: 'loco', t: 'Argument order matters only for the body. An extractor that consumes the request body, such as `Json`, `Form` or `Multipart`, must be the **last** argument.' },
        { k: 'loco', t: '`Set(value)` marks an `ActiveModel` field as dirty. It plays the role of `$post->title = ...` before `save()`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Controllers', u: 'https://laravel.com/docs/controllers' },
        { k: 'goravel', t: 'Controllers', u: 'https://www.goravel.dev/the-basics/controllers.html' },
        { k: 'loco', t: 'Controller', u: 'https://loco.rs/docs/how-to/add-controller/' },
      ],
      tags: ['controller', 'resource', 'index', 'show', 'store', 'extractor', 'State', 'findOrFail'],
    },
    {
      id: 'request-input',
      title: 'Reading the request',
      why: 'Laravel and Goravel hand you a request object you ask for values. In Loco (Axum), you **declare** what you want as typed function arguments, and a bad value is rejected with 400 before your code runs.',
      code: {
        laravel: C`
          public function index(Request $request, string $slug)
          {
              $page   = $request->integer('page', 1);   // ?page=2
              $search = $request->query('q');
              $title  = $request->input('title');      // body (JSON or form)
              $all    = $request->all();
              $token  = $request->header('X-Api-Token');
              $file   = $request->file('avatar');
              $slug;                                   // route param /posts/{slug}
          }
        `,
        goravel: C`
          func (r *PostController) Index(ctx http.Context) http.Response {
              page := ctx.Request().QueryInt("page", 1)       // ?page=2
              search := ctx.Request().Query("q", "")
              title := ctx.Request().Input("title")           // body
              all := ctx.Request().All()
              token := ctx.Request().Header("X-Api-Token", "")
              slug := ctx.Request().Route("slug")             // /posts/{slug}
              file, err := ctx.Request().File("avatar")

              // or bind the body into a struct
              var in struct {
                  Title string \`json:"title" form:"title"\`
              }
              _ = ctx.Request().Bind(&in)
              // ...
          }
        `,
        loco: C`
          #[derive(Deserialize)]
          pub struct ListQuery { page: Option<u64>, q: Option<String> }

          #[derive(Deserialize)]
          pub struct NewPost { title: String }

          pub async fn index(
              Path(slug): Path<String>,          // /posts/{slug}
              Query(qs): Query<ListQuery>,       // ?page=2&q=rust
              headers: HeaderMap,
              Json(body): Json<NewPost>,         // body: always last
          ) -> Result<Response> {
              let page = qs.page.unwrap_or(1);
              let token = headers.get("x-api-token").and_then(|v| v.to_str().ok());
              format::json(serde_json::json!({ "slug": slug, "page": page, "title": body.title }))
          }
        `,
      },
      notes: [
        { k: 'goravel', t: 'Getters take a default value as the second argument and return typed values: `Query` returns string, `QueryInt` returns int, `InputBool` returns bool. There is no `mixed`.' },
        { k: 'loco', t: 'Use `Option<T>` for query fields that may be missing. A required field that is absent becomes a **400** response automatically.' },
        { k: 'tip', t: 'Struct tags (`json:"title"`) in Go and `#[derive(Deserialize)]` in Rust fill the role of `$request->only([...])`, with types.' },
      ],
      docs: [
        { k: 'laravel', t: 'HTTP requests', u: 'https://laravel.com/docs/requests' },
        { k: 'goravel', t: 'HTTP request', u: 'https://www.goravel.dev/the-basics/request.html' },
        { k: 'loco', t: 'Axum extractors', u: 'https://docs.rs/axum/latest/axum/extract/index.html' },
      ],
      tags: ['request', 'input', 'query', 'header', 'route param', 'Path', 'Query', 'Json', 'Bind'],
    },
    {
      id: 'responses',
      title: 'Responses: JSON, status, redirects, downloads',
      why: 'Laravel turns arrays and models into JSON for you. Goravel and Loco ask you to say "JSON" explicitly, and Loco\'s `format::*` helpers sit on top of Axum\'s `IntoResponse`.',
      code: {
        laravel: C`
          return $post;                              // model -> JSON
          return response()->json(['ok' => true], 201);
          return response()->noContent();            // 204
          return response('Plain text', 200)
              ->header('X-Blog', 'yes');
          return redirect()->route('posts.index');
          return back()->with('status', 'Saved!');
          return response()->download(storage_path('app/report.pdf'));
          abort(403, 'Not yours');
        `,
        goravel: C`
          return ctx.Response().Success().Json(post)          // 200
          return ctx.Response().Json(http.StatusCreated, http.Json{"ok": true})
          return ctx.Response().NoContent()                   // 204
          return ctx.Response().
              Header("X-Blog", "yes").
              String(http.StatusOK, "Plain text")
          return ctx.Response().Redirect(http.StatusFound, "/posts")
          ctx.Request().Session().Flash("status", "Saved!") // then redirect
          return ctx.Response().Download("./storage/app/report.pdf", "report.pdf")

          // abort-style from middleware:
          ctx.Response().Json(http.StatusForbidden, http.Json{"error": "Not yours"}).Abort()
        `,
        loco: C`
          format::json(post)                              // 200 + JSON
          format::empty()                                 // 200, empty body
          format::text("Plain text")
          format::redirect("/posts")

          // any status: plain Axum tuples work everywhere
          Ok((StatusCode::CREATED, Json(post)).into_response())
          Ok((StatusCode::NO_CONTENT).into_response())

          // download
          let bytes = tokio::fs::read("storage/report.pdf").await?;
          Ok(([(header::CONTENT_TYPE, "application/pdf"),
               (header::CONTENT_DISPOSITION, "attachment; filename=\"report.pdf\"")],
              bytes).into_response())

          // abort(403): return an error (ErrorDetail is in loco_rs::controller)
          Err(Error::CustomError(StatusCode::FORBIDDEN, ErrorDetail::new("forbidden", "Not yours")))
        `,
      },
      notes: [
        { k: 'loco', t: '`format::render()` returns a builder (status, headers, cookies, etag, view). Plain Axum tuples like `(StatusCode, Json(...))` work too and are easy to read.' },
        { k: 'loco', t: 'Loco\'s `Error` variants map to HTTP codes: `Error::NotFound` → 404, `Error::Unauthorized` → 401, `Error::BadRequest` → 400, `Error::CustomError(status, detail)` → any status. Everything else becomes a 500. Returning `Err(...)` is your `abort()`; the prelude also has `not_found()`, `unauthorized(msg)` and `bad_request(msg)`.' },
        { k: 'goravel', t: '`http.Json` is just `map[string]any`. Any struct with `json` tags serializes too, much like `$hidden`/`$visible` on a model.' },
        { k: 'warn', t: 'Flash data (`back()->with(...)`) has no direct equivalent in Loco API apps. Goravel has sessions: `ctx.Request().Session().Flash(key, value)` before the redirect.' },
      ],
      docs: [
        { k: 'laravel', t: 'HTTP responses', u: 'https://laravel.com/docs/responses' },
        { k: 'goravel', t: 'HTTP response', u: 'https://www.goravel.dev/the-basics/response.html' },
        { k: 'loco', t: 'Response formats', u: 'https://loco.rs/docs/how-to/respond-formats/' },
      ],
      tags: ['response', 'json', 'status code', 'redirect', 'download', 'abort', 'IntoResponse', 'format::json'],
    },
    {
      id: 'views',
      title: 'Views & templates',
      why: 'Blade compiles to PHP. Goravel uses Go\'s standard `html/template` (`{{ range }}`, `{{ .Field }}`), and Loco uses Tera, a Jinja/Twig-style engine with `{% extends %}` and `{% for %}`.',
      code: {
        laravel: C`
          // controller
          return view('posts.index', ['posts' => Post::latest()->get()]);

          {{-- resources/views/posts/index.blade.php --}}
          <x-layout title="Posts">
              @forelse ($posts as $post)
                  <h2>{{ $post->title }}</h2>
                  <p>{{ Str::limit($post->content, 120) }}</p>
              @empty
                  <p>No posts yet.</p>
              @endforelse
          </x-layout>
        `,
        goravel: C`
          // controller
          var posts []models.Post
          facades.Orm().Query().Order("id desc").Find(&posts)
          return ctx.Response().View().Make("posts/index.tmpl", map[string]any{
              "Posts": posts,
          })

          {{/* resources/views/posts/index.tmpl */}}
          {{ define "posts/index.tmpl" }}
          {{ template "layouts/header.tmpl" . }}
            {{ range .Posts }}
              <h2>{{ .Title }}</h2>
              <p>{{ .Content }}</p>
            {{ else }}
              <p>No posts yet.</p>
            {{ end }}
          {{ end }}
        `,
        loco: C`
          // controller
          pub async fn index(
              ViewEngine(v): ViewEngine<TeraView>,
              State(ctx): State<AppContext>,
          ) -> Result<Response> {
              let posts = Entity::find().all(&ctx.db).await?;
              format::render().view(&v, "posts/index.html", data!({ "posts": posts }))
          }

          {# assets/views/posts/index.html #}
          {% extends "base.html" %}
          {% block content %}
            {% for post in posts %}
              <h2>{{ post.title }}</h2>
              <p>{{ post.content | truncate(length=120) }}</p>
            {% else %}
              <p>No posts yet.</p>
            {% endfor %}
          {% endblock content %}
        `,
      },
      notes: [
        { k: 'goravel', t: '`html/template` auto-escapes like `{{ }}` in Blade, but it is deliberately logic-light: no `Str::limit` in the template. Pass ready-to-render data, or register template funcs.' },
        { k: 'loco', t: 'Tera will feel familiar if you know Twig: filters with `|`, `{% extends %}` and blocks. The `data!` macro builds the context the way you pass an array to `view()`.' },
        { k: 'tip', t: 'Many Go and Rust teams keep the server as a JSON API and use Inertia-style SPAs or HTMX. Loco\'s scaffold has `--htmx`. For Go, **templ** is a popular typed alternative to `html/template`.' },
        { k: 'goravel', t: 'Each template must wrap itself in `{{ define "posts/index.tmpl" }}`, named by its path under `resources/views`. Data for every view goes through `facades.View().Share(...)` in `bootstrap/app.go`\'s `WithCallback`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Blade templates', u: 'https://laravel.com/docs/blade' },
        { k: 'goravel', t: 'Views', u: 'https://www.goravel.dev/the-basics/views.html' },
        { k: 'loco', t: 'Views', u: 'https://loco.rs/docs/how-to/render-views/' },
      ],
      tags: ['blade', 'view()', 'html/template', 'tmpl', 'tera', 'templates', 'layout', 'foreach', 'range', 'htmx'],
    },
    {
      id: 'middleware',
      title: 'Middleware',
      why: 'The idea is the same everywhere: code that wraps the request before and after the controller. Laravel uses classes with `handle($request, $next)`. Goravel (v1.18+) uses a struct with `Handle(ctx)` and `Signature()` that calls `ctx.Request().Next()`. In Loco it is an Axum/Tower **layer**, often written with `middleware::from_fn`.',
      code: {
        laravel: C`
          // app/Http/Middleware/EnsureIsAdmin.php
          class EnsureIsAdmin
          {
              public function handle(Request $request, Closure $next): Response
              {
                  if (! $request->user()?->is_admin) {
                      abort(403);
                  }
                  return $next($request);
              }
          }

          // bootstrap/app.php
          ->withMiddleware(function (Middleware $middleware) {
              $middleware->alias(['admin' => EnsureIsAdmin::class]);
          })

          Route::get('/stats', ...)->middleware('admin');
        `,
        goravel: C`
          // app/http/middleware/ensure_is_admin.go (make:middleware)
          type EnsureIsAdmin struct{}

          func (m *EnsureIsAdmin) Signature() string { return "admin" }

          func (m *EnsureIsAdmin) Handle(ctx http.Context) {
              if ctx.Request().Header("X-Admin", "") != "yes" {
                  ctx.Response().Json(http.StatusForbidden,
                      http.Json{"error": "forbidden"}).Abort()
                  return
              }
              ctx.Request().Next() // = return $next($request)
          }

          // per route group
          facades.Route().Middleware(&middleware.EnsureIsAdmin{}).
              Get("/stats", admin.Stats)

          // global: bootstrap/app.go
          foundation.Setup().WithMiddleware(func(handler configuration.Middleware) {
              handler.Append(&middleware.EnsureIsAdmin{})
          })
        `,
        loco: C`
          use axum::{extract::Request, middleware::{self, Next}};

          async fn ensure_is_admin(req: Request, next: Next) -> Result<Response, StatusCode> {
              let ok = req.headers().get("x-admin").is_some_and(|v| v == "yes");
              if !ok {
                  return Err(StatusCode::FORBIDDEN);
              }
              Ok(next.run(req).await)         // = $next($request)
          }

          pub fn routes() -> Routes {
              Routes::new()
                  .prefix("api/admin")
                  .add("/stats", get(stats).layer(middleware::from_fn(ensure_is_admin)))
          }
          // global built-ins (cors, logger, timeout, limit_payload...)
          // are switched on in config/*.yaml under server.middlewares
        `,
      },
      notes: [
        { k: 'goravel', t: 'Always `return` after `.Abort()`: it stops the chain, but the rest of your own function still runs. Go has no exceptions to stop it for you. Before v1.18 middleware was a `func(ctx)`; now it is a struct whose `Signature()` lets `WithoutMiddleware` find it.' },
        { k: 'loco', t: 'For authentication, Loco prefers **extractors** such as `auth::JWT` in the handler arguments. A route that declares the user is protected without any middleware list.' },
        { k: 'tip', t: 'Tower middleware from the wider Rust ecosystem (`tower-http` CORS, compression, tracing, timeouts) plugs into any Axum or Loco router with `.layer(...)`.' },
        { k: 'loco', t: 'Global middleware has two homes: the 16 built-ins are toggled under `server.middlewares` in YAML (`cargo loco middleware --config` lists them), and your own `MiddlewareLayer` goes in the `Hooks::middlewares` hook, pushed onto `middleware::default_middleware_stack(ctx)`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Middleware', u: 'https://laravel.com/docs/middleware' },
        { k: 'goravel', t: 'Middleware', u: 'https://www.goravel.dev/the-basics/middleware.html' },
        { k: 'loco', t: 'Add middleware', u: 'https://loco.rs/docs/how-to/add-middleware/' },
      ],
      tags: ['middleware', 'handle', '$next', 'Next()', 'layer', 'from_fn', 'tower', 'cors', 'abort'],
    },
  ],
});
}
