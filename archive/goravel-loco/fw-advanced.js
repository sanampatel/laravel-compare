{ const C = PG.C;
PG.level('fw', {
  id: 'advanced', order: 3, title: 'Framework advanced',
  blurb: 'Containers, queues, events, scheduling, caching, mail, tests, realtime and shipping to production. Goravel copies Laravel’s shapes almost one-to-one; Loco covers the same ground the Rails/Rust way, with Axum and Tokio doing the heavy lifting underneath.',
  docs: [
    { k: 'laravel', t: 'Service container', u: 'https://laravel.com/docs/container' },
    { k: 'laravel', t: 'Queues', u: 'https://laravel.com/docs/queues' },
    { k: 'laravel', t: 'Deployment', u: 'https://laravel.com/docs/deployment' },
    { k: 'goravel', t: 'Service container', u: 'https://www.goravel.dev/architecture-concepts/service-container.html' },
    { k: 'goravel', t: 'Queues', u: 'https://www.goravel.dev/digging-deeper/queues.html' },
    { k: 'goravel', t: 'Compiling', u: 'https://www.goravel.dev/getting-started/compile.html' },
    { k: 'loco', t: 'Workers', u: 'https://loco.rs/docs/how-to/add-worker/' },
    { k: 'loco', t: 'Hooks & initializers', u: 'https://loco.rs/docs/reference/hooks/' },
    { k: 'loco', t: 'Deployment', u: 'https://loco.rs/docs/how-to/deploy/' },
  ],
  topics: [
    {
      id: 'container-di',
      title: 'Service container & dependency injection',
      why: 'Laravel resolves classes from a container and injects them by type hint. Goravel keeps a container with string keys plus facades; Loco has no container at all: shared things live on `AppContext` or are attached to the Axum router as state or extensions.',
      code: {
        laravel: C`
          // app/Providers/AppServiceProvider.php
          public function register(): void
          {
              $this->app->singleton(PaymentGateway::class, fn ($app) =>
                  new StripeGateway(config('services.stripe.secret'))
              );
              $this->app->bind(Slugger::class, AsciiSlugger::class);
          }

          // Any controller: resolved by type hint
          class CheckoutController
          {
              public function __construct(private PaymentGateway $payments) {}

              public function store(Request $request)
              {
                  return $this->payments->charge($request->user(), 999);
              }
          }

          $gateway = app(PaymentGateway::class); // manual resolve
        `,
        goravel: C`
          // app/providers/payment_service_provider.go
          type PaymentServiceProvider struct{}

          func (r *PaymentServiceProvider) Register(app foundation.Application) {
              app.Singleton("payment", func(app foundation.Application) (any, error) {
                  key := app.MakeConfig().GetString("services.stripe.secret")
                  return services.NewStripeGateway(key), nil
              })
          }

          func (r *PaymentServiceProvider) Boot(app foundation.Application) {}

          // bootstrap/providers.go lists it (make:provider adds it for you)

          // In a controller: resolve by key, then type-assert
          inst, err := facades.App().Make("payment")
          if err != nil {
              return ctx.Response().Status(500).Json(http.Json{"error": err.Error()})
          }
          gateway := inst.(*services.StripeGateway)
        `,
        loco: C`
          // No container: build it once, attach it to the router
          pub struct PaymentInitializer;

          #[async_trait]
          impl Initializer for PaymentInitializer {
              fn name(&self) -> String { "payment".to_string() }

              async fn after_routes(&self, router: AxumRouter, _ctx: &AppContext) -> Result<AxumRouter> {
                  let key = std::env::var("STRIPE_SECRET").or_err("STRIPE_SECRET is not set")?;
                  let gateway = Arc::new(StripeGateway::new(key));
                  Ok(router.layer(Extension(gateway)))
              }
          }

          // src/app.rs, inside impl Hooks for App
          async fn initializers(_ctx: &AppContext) -> Result<Vec<Box<dyn Initializer>>> {
              Ok(vec![Box::new(PaymentInitializer)])
          }

          // Handler: pull it out with an extractor, like a type hint
          async fn checkout(
              State(ctx): State<AppContext>,
              Extension(pay): Extension<Arc<StripeGateway>>,
          ) -> Result<Response> {
              format::json(pay.charge(&ctx.db, 999).await?)
          }
        `,
      },
      notes: [
        { k: 'goravel', t: '`Make` returns `(any, error)`, so you **type-assert** the result. Wrap it in a small typed helper (or a facade) so controllers never see `any`.' },
        { k: 'loco', t: '`AppContext` already carries `db`, `cache`, `storage`, `mailer`, `queue_provider` and `config`: the stuff Laravel would resolve from the container. Your own services go in an `Extension`, Axum `State`, or the context’s shared store.' },
        { k: 'tip', t: 'Go and Rust lean on **explicit constructor wiring** (`NewPostService(db, cache)`) over runtime resolution. It feels verbose coming from Laravel, but a missing dependency becomes a compile error, not a runtime "unresolvable" exception.' },
        { k: 'loco', t: 'An `Initializer` has three optional hooks: `before_run`, `after_routes` and `check` (run by `cargo loco doctor`). For the shared store, call `ctx.shared_store.insert(gateway)` in `Hooks::after_context` and take `SharedStore(gw): SharedStore<MyType>` in the handler. `.or_err(...)` (prelude, 1.3+) turns a foreign error into a Loco one.' },
      ],
      docs: [
        { k: 'laravel', t: 'Service container', u: 'https://laravel.com/docs/container' },
        { k: 'goravel', t: 'Service container', u: 'https://www.goravel.dev/architecture-concepts/service-container.html' },
        { k: 'loco', t: 'AppContext & DI', u: 'https://loco.rs/docs/explanation/appcontext-and-di/' },
      ],
      tags: ['ioc', 'bind', 'singleton', 'provider', 'extension', 'state', 'appcontext', 'initializer'],
    },
    {
      id: 'queues-jobs',
      title: 'Queues & background jobs',
      why: 'Push slow work (emails, image resizing, webhooks) onto a queue and process it in a worker. All three use the same model: a job class or struct, a dispatch call, and a separate worker process.',
      code: {
        laravel: C`
          // php artisan make:job SendWelcomeEmail
          class SendWelcomeEmail implements ShouldQueue
          {
              use Queueable;

              public $tries = 3;

              public function __construct(public User $user) {}

              public function handle(): void
              {
                  Mail::to($this->user)->send(new WelcomeMail($this->user));
              }
          }

          // Dispatch from a controller
          SendWelcomeEmail::dispatch($user)
              ->onQueue('emails')
              ->delay(now()->addMinutes(5));

          // Run the worker (QUEUE_CONNECTION=redis in .env)
          // php artisan queue:work redis --queue=emails
        `,
        goravel: C`
          // go run . artisan make:job SendWelcomeEmail  (adds it to bootstrap/jobs.go)
          type SendWelcomeEmail struct{}

          func (r *SendWelcomeEmail) Signature() string { return "send_welcome_email" }

          func (r *SendWelcomeEmail) Handle(args ...any) error {
              userID := args[0].(uint)
              var user models.User
              if err := facades.Orm().Query().FindOrFail(&user, userID); err != nil {
                  return err
              }
              return mail.SendWelcome(user)
          }

          // Optional, like $tries: retry up to 3 times, 10s apart
          func (r *SendWelcomeEmail) ShouldRetry(err error, attempt int) (bool, time.Duration) {
              return attempt < 3, 10 * time.Second
          }

          // Dispatch
          err := facades.Queue().
              Job(&jobs.SendWelcomeEmail{}, []queue.Arg{{Type: "uint", Value: user.ID}}).
              OnQueue("emails").
              Delay(time.Now().Add(5 * time.Minute)).
              Dispatch()
        `,
        loco: C`
          // cargo loco generate worker welcome_email
          pub struct WelcomeEmailWorker { pub ctx: AppContext }

          #[derive(Deserialize, Serialize, Debug)]
          pub struct WelcomeArgs { pub user_id: i64 }

          #[async_trait]
          impl BackgroundWorker<WelcomeArgs> for WelcomeEmailWorker {
              fn build(ctx: &AppContext) -> Self { Self { ctx: ctx.clone() } }

              async fn perform(&self, args: WelcomeArgs) -> Result<()> {
                  let user = users::Entity::find_by_id(args.user_id).one(&self.ctx.db).await?
                      .ok_or(Error::NotFound)?;
                  AuthMailer::send_welcome(&self.ctx, &user).await
              }
          }

          // src/app.rs, inside impl Hooks for App
          async fn connect_workers(ctx: &AppContext, queue: &Queue) -> Result<()> {
              queue.register(WelcomeEmailWorker::build(ctx)).await?;
              Ok(())
          }

          // Dispatch from a controller
          let job_id = WelcomeEmailWorker::perform_later(&ctx, WelcomeArgs { user_id: user.id }).await?;
          // Worker process: cargo loco start --worker
        `,
      },
      notes: [
        { k: 'laravel', t: 'Laravel serialises the whole `User` model (via `SerializesModels`) and re-fetches it in the worker. In Go and Rust you pass **plain IDs** and load fresh data yourself.' },
        { k: 'goravel', t: 'Args go in as typed `[]queue.Arg` and arrive in `Handle` as `...any`, so you type-assert each one. There is no `queue:work`: when the default connection in `config/queue.go` is not `sync`, a queue runner starts inside the app process. Jobs are listed in `bootstrap/jobs.go`.' },
        { k: 'loco', t: 'Workers run in one of three modes set in `config/*.yaml` under `workers.mode`: `BackgroundQueue` (Redis, Postgres or SQLite queue), `BackgroundAsync` (a Tokio task in the same process) or `ForegroundBlocking` (handy in tests).' },
        { k: 'loco', t: 'Since 1.0 `perform_later` returns the job id, and `perform_later_with_priority(&ctx, args, Some(10))` jumps the queue (higher runs first). `cargo loco jobs retry` re-queues failed jobs, like `queue:retry`.' },      ],
      docs: [
        { k: 'laravel', t: 'Queues', u: 'https://laravel.com/docs/queues' },
        { k: 'goravel', t: 'Queues', u: 'https://www.goravel.dev/digging-deeper/queues.html' },
        { k: 'loco', t: 'Workers', u: 'https://loco.rs/docs/how-to/add-worker/' },
      ],
      tags: ['job', 'dispatch', 'worker', 'redis', 'sidekiq', 'shouldqueue', 'perform_later', 'horizon'],
    },
    {
      id: 'events',
      title: 'Events & listeners',
      why: 'Decouple "something happened" from "what to do about it". Goravel mirrors Laravel’s event/listener pair. Loco has no event bus, so you either call workers directly or broadcast on a Tokio channel.',
      code: {
        laravel: C`
          // php artisan make:event PostPublished
          class PostPublished
          {
              use Dispatchable, SerializesModels;
              public function __construct(public Post $post) {}
          }

          // php artisan make:listener NotifySubscribers --event=PostPublished
          class NotifySubscribers implements ShouldQueue
          {
              public function handle(PostPublished $event): void
              {
                  $event->post->author->followers
                      ->each(fn ($u) => $u->notify(new NewPost($event->post)));
              }
          }

          // Listeners are auto-discovered from app/Listeners
          PostPublished::dispatch($post);
        `,
        goravel: C`
          // go run . artisan make:event PostPublished
          type PostPublished struct{}

          func (r *PostPublished) Handle(args []event.Arg) ([]event.Arg, error) {
              return args, nil // transform args before listeners run
          }

          // go run . artisan make:listener NotifySubscribers
          type NotifySubscribers struct{}

          func (r *NotifySubscribers) Signature() string { return "notify_subscribers" }
          func (r *NotifySubscribers) Queue(args ...any) event.Queue {
              return event.Queue{Enable: true, Connection: "", Queue: ""}
          }
          func (r *NotifySubscribers) Handle(args ...any) error {
              postID := args[0].(uint)
              return notifications.NewPost(postID)
          }

          // bootstrap/app.go
          foundation.Setup().WithEvents(func() map[event.Event][]event.Listener {
              return map[event.Event][]event.Listener{
                  &events.PostPublished{}: {&listeners.NotifySubscribers{}},
              }
          })

          facades.Event().Job(&events.PostPublished{}, []event.Arg{{Type: "uint", Value: post.ID}}).Dispatch()
        `,
        loco: C`
          // Loco has no event bus: fan out with a Tokio broadcast channel
          #[derive(Clone, Debug)]
          pub enum DomainEvent { PostPublished { post_id: i64 } }

          // Built once (e.g. in an initializer) and shared via Extension
          let (tx, _) = tokio::sync::broadcast::channel::<DomainEvent>(256);

          // A "listener" is a task that subscribes
          let mut rx = tx.subscribe();
          let ctx2 = ctx.clone();
          tokio::spawn(async move {
              while let Ok(DomainEvent::PostPublished { post_id }) = rx.recv().await {
                  let _ = NotifyWorker::perform_later(&ctx2, NotifyArgs { post_id }).await;
              }
          });

          // "Dispatch"
          let _ = tx.send(DomainEvent::PostPublished { post_id: post.id });

          // Simplest option: skip events and call the worker directly
          NotifyWorker::perform_later(&ctx, NotifyArgs { post_id: post.id }).await?;
        `,
      },
      notes: [
        { k: 'laravel', t: 'Since Laravel 11, listeners are **auto-discovered** by their `handle()` type hint. No `EventServiceProvider` map needed unless you want one.' },
        { k: 'goravel', t: 'Goravel has no auto-discovery: you map events to listeners in `WithEvents` in `bootstrap/app.go` (older versions: `EventServiceProvider.listen()`). Listeners opt into the queue by returning `Enable: true` from `Queue()`.' },
        { k: 'loco', t: 'A broadcast channel lives only in memory and in one process. For durable, cross-process events, enqueue a **worker** instead (it persists in Redis or Postgres).' },
        { k: 'goravel', t: 'The event\'s `Handle` gets `[]event.Arg` (with `Type`) and may transform it; listeners get the bare values as `...any`, so `args[0].(uint)`. Returning an error from a listener stops propagation.' },
      ],
      docs: [
        { k: 'laravel', t: 'Events', u: 'https://laravel.com/docs/events' },
        { k: 'goravel', t: 'Events', u: 'https://www.goravel.dev/digging-deeper/event.html' },
        { k: 'loco', t: 'tokio broadcast', u: 'https://docs.rs/tokio/latest/tokio/sync/broadcast/index.html' },
      ],
      tags: ['event', 'listener', 'observer', 'dispatch', 'broadcast channel', 'pubsub'],
    },
    {
      id: 'scheduling',
      title: 'Task scheduling (cron)',
      why: 'Define recurring work in code instead of a pile of crontab lines. Laravel and Goravel use a fluent PHP-style API; Loco keeps its schedule in YAML config and runs it with `cargo loco scheduler`.',
      code: {
        laravel: C`
          // routes/console.php
          use Illuminate\Support\Facades\Schedule;

          Schedule::command('posts:prune --days=30')->dailyAt('02:00');

          Schedule::job(new RebuildSitemap)->hourly();

          Schedule::call(fn () => Cache::forget('posts.popular'))
              ->everyFiveMinutes()
              ->withoutOverlapping();

          // One cron entry on the server:
          // * * * * * cd /app && php artisan schedule:run >> /dev/null 2>&1
          // Local dev: php artisan schedule:work
        `,
        goravel: C`
          // bootstrap/app.go
          foundation.Setup().WithSchedule(func() []schedule.Event {
              return []schedule.Event{
                  facades.Schedule().Command("posts:prune --days=30").DailyAt("02:00"),

                  facades.Schedule().Call(func() {
                      _ = facades.Cache().Forget("posts.popular")
                  }).EveryFiveMinutes().SkipIfStillRunning(),

                  facades.Schedule().Call(rebuildSitemap).Hourly().
                      OnOneServer().Name("rebuild-sitemap"),
              }
          })

          // The schedule runner starts with the app (go run . / ./server).
          // No system cron entry needed. List: go run . artisan schedule:list
        `,
        loco: C`
          # config/production.yaml
          scheduler:
            output: stdout
            jobs:
              prune_posts:
                run: "prune_posts days:30"   # a Loco task
                schedule: "0 0 2 * * *"      # sec min hour day month weekday
              clear_popular_cache:
                run: "clear_cache"
                schedule: "every 5 minutes"
              backup_db:
                run: "pg_dump $DATABASE_URL > backup.sql"
                shell: true                  # run a shell command instead of a task
                schedule: "0 30 3 * * *"

          # cargo loco scheduler --list    # show jobs
          # cargo loco scheduler           # run the scheduler process
          # cargo loco start --all         # server + workers + scheduler
        `,
      },
      notes: [
        { k: 'goravel', t: 'A Go binary is long-running, so Goravel’s scheduler runs **in-process** as a runner. No crontab line is needed. With several replicas, add `OnOneServer()` (closures also need `.Name(...)`) and a shared cache such as Redis, or jobs run on every replica.' },
        { k: 'loco', t: 'Loco cron strings have a **seconds** field first (6 fields, or 7 with a year) and run in **UTC**. English forms such as `every 5 minutes` also work. Jobs usually point at **tasks**, so write the logic once and run it by hand or on a schedule.' },
        { k: 'laravel', t: '`withoutOverlapping()` and `onOneServer()` need a shared cache lock, as does Goravel’s `OnOneServer()`. Loco needs its own guard (a DB/Redis lock) when you run more than one instance.' },
        { k: 'loco', t: 'Per job you can also set `run_on_start`, `tags` (run a group with `cargo loco scheduler --tag`) and `output`. `cargo loco generate scheduler` writes the same schema to a separate `config/scheduler.yaml`. Since 1.3, `shell: false` jobs run without a shell, so `$VARS` and `>` only work with `shell: true`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Task scheduling', u: 'https://laravel.com/docs/scheduling' },
        { k: 'goravel', t: 'Task scheduling', u: 'https://www.goravel.dev/digging-deeper/task-scheduling.html' },
        { k: 'loco', t: 'Scheduler', u: 'https://loco.rs/docs/how-to/schedule-jobs/' },
      ],
      tags: ['cron', 'schedule', 'daily', 'hourly', 'withoutoverlapping', 'scheduler'],
    },
    {
      id: 'caching',
      title: 'Caching',
      why: 'Cache expensive queries behind a key. `remember` is the pattern you will use most, and all three support it. Drivers: Redis everywhere, plus file/database in Laravel and in-memory in Loco.',
      code: {
        laravel: C`
          use Illuminate\Support\Facades\Cache;

          $popular = Cache::remember('posts.popular', now()->addMinutes(10), fn () =>
              Post::withCount('comments')->orderByDesc('comments_count')->take(10)->get()
          );

          Cache::put('stats.visits', 1520, 3600);   // seconds
          $visits = Cache::get('stats.visits', 0);
          Cache::increment('stats.visits');
          Cache::forget('posts.popular');

          // Tags (redis/memcached only)
          Cache::tags(['posts'])->put("post.{$post->id}", $post, 600);
          Cache::tags(['posts'])->flush();

          // Atomic lock
          Cache::lock('import', 120)->get(fn () => $this->runImport());
        `,
        goravel: C`
          popular, err := facades.Cache().Remember("posts.popular", 10*time.Minute, func() (any, error) {
              var posts []models.Post
              err := facades.Orm().Query().Order("comments_count desc").Limit(10).Find(&posts)
              return posts, err
          })
          posts := popular.([]models.Post) // type-assert the cached value

          _ = facades.Cache().Put("stats.visits", 1520, time.Hour)
          visits := facades.Cache().GetInt("stats.visits", 0)
          _, _ = facades.Cache().Increment("stats.visits")
          _ = facades.Cache().Forget("posts.popular")

          // Atomic lock
          lock := facades.Cache().Lock("import", 2*time.Minute)
          if lock.Get() {
              defer lock.Release()
              runImport()
          }
        `,
        loco: C`
          // config/*.yaml -> cache: { kind: InMem } | { kind: Database }
          //                        | { kind: Redis, uri: ..., max_size: 10 }
          use std::time::Duration;

          let popular: Vec<posts::Model> = ctx.cache
              .get_or_insert("posts.popular", async {
                  posts::Entity::find()
                      .order_by_desc(posts::Column::CommentsCount)
                      .limit(10)
                      .all(&ctx.db)
                      .await
                      .map_err(Into::into)
              })
              .await?;

          ctx.cache
              .insert_with_expiry("stats.visits", &1520_u64, Duration::from_secs(3600))
              .await?;
          let visits: Option<u64> = ctx.cache.get("stats.visits").await?;
          ctx.cache.remove("posts.popular").await?;
        `,
      },
      notes: [
        { k: 'goravel', t: 'Remember returns `any`. If the store is Redis, you may get back a serialised value rather than your struct, so for complex types prefer marshaling to JSON yourself.' },
        { k: 'loco', t: 'Loco caches are **typed** (since 0.16): values are serialised with serde, so `get::<T>` gives back your struct. `get_or_insert_with_expiry` is the TTL version of `remember`.' },
        { k: 'tip', t: 'Cache tags have no direct Go/Rust equivalent. Use **key prefixes** (`posts:*`) and delete by prefix with Redis `SCAN` + `UNLINK`, never `FLUSHDB` on a shared Redis.' },
        { k: 'loco', t: 'Without a `cache:` block you get the **Null** driver: `get` always misses and writes error. `kind: Database` (1.3+) keeps entries in a `loco_cache` table, so one server needs no Redis; `kind: Redis` needs the `cache_redis` feature, and `clear()` there runs `FLUSHDB`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Cache', u: 'https://laravel.com/docs/cache' },
        { k: 'goravel', t: 'Cache', u: 'https://www.goravel.dev/digging-deeper/cache.html' },
        { k: 'loco', t: 'Cache', u: 'https://loco.rs/docs/how-to/use-cache/' },
      ],
      tags: ['cache', 'remember', 'redis', 'lock', 'tags', 'ttl', 'get_or_insert'],
    },
    {
      id: 'mail',
      title: 'Sending mail',
      why: 'Laravel has Mailable classes with Blade views. Goravel has both a fluent builder and Mailable structs with `html/template` views. Loco mailers render Tera templates from a folder (`subject.t`, `html.t`, `text.t`) and send through a background worker by default.',
      code: {
        laravel: C`
          // php artisan make:mail WelcomeMail --markdown=mail.welcome
          class WelcomeMail extends Mailable
          {
              use Queueable, SerializesModels;

              public function __construct(public User $user) {}

              public function envelope(): Envelope
              {
                  return new Envelope(subject: "Welcome, {$this->user->name}!");
              }

              public function content(): Content
              {
                  return new Content(markdown: 'mail.welcome');
              }
          }

          Mail::to($user)->send(new WelcomeMail($user));   // now
          Mail::to($user)->queue(new WelcomeMail($user));  // via queue
        `,
        goravel: C`
          // go run . artisan make:mail WelcomeMail   (app/mails/welcome_mail.go)
          import "github.com/goravel/framework/contracts/mail"

          type WelcomeMail struct{ user models.User }

          func NewWelcomeMail(u models.User) *WelcomeMail { return &WelcomeMail{user: u} }

          func (m *WelcomeMail) Envelope() *mail.Envelope {
              return &mail.Envelope{Subject: "Welcome, " + m.user.Name + "!"}
          }

          func (m *WelcomeMail) Content() *mail.Content {
              return &mail.Content{
                  HtmlView: "welcome.html", // resources/views/mail/welcome.html
                  With:     map[string]any{"Name": m.user.Name},
              }
          }

          func (m *WelcomeMail) Attachments() []string      { return nil }
          func (m *WelcomeMail) Headers() map[string]string { return nil }
          func (m *WelcomeMail) Queue() *mail.Queue         { return nil } // default queue

          err := facades.Mail().To([]string{user.Email}).Send(mails.NewWelcomeMail(user))  // now
          err = facades.Mail().To([]string{user.Email}).Queue(mails.NewWelcomeMail(user)) // queued
        `,
        loco: C`
          // cargo loco generate mailer auth
          // templates: src/mailers/auth/welcome/{subject.t, html.t, text.t}
          static WELCOME: Dir<'_> = include_dir!("src/mailers/auth/welcome");

          pub struct AuthMailer {}
          impl Mailer for AuthMailer {}

          impl AuthMailer {
              pub async fn send_welcome(ctx: &AppContext, user: &users::Model) -> Result<()> {
                  Self::mail_template(
                      ctx,
                      &WELCOME,
                      mailer::Args {
                          to: user.email.to_string(),
                          locals: json!({ "name": user.name, "domain": ctx.config.server.full_url() }),
                          ..Default::default()
                      },
                  )
                  .await?;
                  Ok(())
              }
          }

          // html.t (Tera):  <h1>Welcome, {{ name }}!</h1>
          AuthMailer::send_welcome(&ctx, &user).await?;
        `,
      },
      notes: [
        { k: 'loco', t: 'Templates are compiled **into the binary** with `include_dir!`, so a deploy is still a single file. Mail is queued through the mailer worker, so keep a worker running.' },
        { k: 'goravel', t: 'A Goravel Mailable is a struct with five methods (`Envelope`, `Content`, `Attachments`, `Headers`, `Queue`). For one-offs, skip it: `facades.Mail().To(...).Subject(...).Content(mail.Html("<h1>Hi</h1>")).Send()`.' },
        { k: 'tip', t: 'Locally, point SMTP at Mailpit or Herd’s mail catcher (`localhost:1025`) for all three, so nothing reaches real inboxes.' },
        { k: 'goravel', t: 'v1.18 split template fields: `HtmlView`/`TextView` name templates under `resources/views/mail` (set in `config/mail.go`), while `Html`/`Text` are raw bodies. Code from v1.17 that used `View:` must be renamed.' },
      ],
      docs: [
        { k: 'laravel', t: 'Mail', u: 'https://laravel.com/docs/mail' },
        { k: 'goravel', t: 'Mail', u: 'https://www.goravel.dev/digging-deeper/mail.html' },
        { k: 'loco', t: 'Mailers', u: 'https://loco.rs/docs/how-to/send-email/' },
      ],
      tags: ['email', 'mailable', 'smtp', 'mailer', 'template', 'tera'],
    },
    {
      id: 'testing',
      title: 'Feature & HTTP tests',
      why: 'Hit routes in-process, assert on status and JSON, and reset the database between tests. Goravel wraps `go test` with a testify suite; Loco boots the app per test and leans on `insta` snapshots.',
      code: {
        laravel: C`
          // tests/Feature/PostTest.php  (Pest)
          use Illuminate\Foundation\Testing\RefreshDatabase;

          uses(RefreshDatabase::class);

          it('lists posts', function () {
              Post::factory()->count(3)->create();

              $this->getJson('/api/posts')
                  ->assertOk()
                  ->assertJsonCount(3, 'data');
          });

          it('needs auth to create a post', function () {
              $this->postJson('/api/posts', ['title' => 'Hi'])
                  ->assertUnauthorized();
          });

          // php artisan test --parallel
        `,
        goravel: C`
          // tests/feature/post_test.go
          type PostTestSuite struct {
              suite.Suite
              tests.TestCase
          }

          func TestPostTestSuite(t *testing.T) {
              suite.Run(t, new(PostTestSuite))
          }

          func (s *PostTestSuite) SetupTest() {
              s.RefreshDatabase()
          }

          func (s *PostTestSuite) TestIndex() {
              s.NoError(facades.Orm().Factory().Count(3).Create(&[]models.Post{}))

              resp, err := s.Http(s.T()).Get("/api/posts")
              s.NoError(err)
              resp.AssertOk()
          }

          func (s *PostTestSuite) TestStoreNeedsAuth() {
              resp, err := s.Http(s.T()).Post("/api/posts", strings.NewReader(\`{"title":"Hi"}\`))
              s.NoError(err)
              resp.AssertUnauthorized()
          }
          // go test ./tests/...
        `,
        loco: C`
          // tests/requests/posts.rs
          use blog::app::App;
          use insta::assert_debug_snapshot;
          use loco_rs::testing::prelude::*;
          use serial_test::serial;

          #[tokio::test]
          #[serial]
          async fn can_list_posts() {
              request::<App, _, _>(|request, _ctx| async move {
                  let res = request.get("/api/posts").await;
                  assert_eq!(res.status_code(), 200);
                  assert_debug_snapshot!(res.text());
              })
              .await;
          }

          #[tokio::test]
          #[serial]
          async fn create_requires_auth() {
              request::<App, _, _>(|request, _ctx| async move {
                  let res = request.post("/api/posts").json(&serde_json::json!({ "title": "Hi" })).await;
                  assert_eq!(res.status_code(), 401);
              })
              .await;
          }
          // cargo test   then  cargo insta review
        `,
      },
      notes: [
        { k: 'loco', t: '`#[serial]` stops tests sharing one test database from running in parallel. `insta` snapshots store expected output in `snapshots/`, and `cargo insta review` accepts changes, much like Pest snapshots. `request` boots the app against the test config; use `request_with_create_db` for a fresh database, like `RefreshDatabase`.' },
        { k: 'goravel', t: 'Tests are plain `go test` plus testify’s `suite`. `tests.TestCase` boots the app and gives you `RefreshDatabase`, `Seed` and HTTP helpers.' },
        { k: 'tip', t: 'Go and Rust run tests from different packages or binaries in parallel by default. Give each test its own data or isolate it, rather than relying on run order.' },
        { k: 'goravel', t: '`s.Http(s.T())` (since v1.15) runs requests in-process and returns a response with Laravel-style asserts (`AssertOk`, `AssertUnauthorized`, `AssertJson`, `AssertFluentJson`). `facades.Testing().Docker().Database()` can spin up a throwaway DB.' },
      ],
      docs: [
        { k: 'laravel', t: 'HTTP tests', u: 'https://laravel.com/docs/http-tests' },
        { k: 'goravel', t: 'Testing', u: 'https://www.goravel.dev/testing/getting-started.html' },
        { k: 'loco', t: 'Request tests', u: 'https://loco.rs/docs/how-to/request-tests/' },
      ],
      tags: ['pest', 'phpunit', 'testify', 'insta', 'snapshot', 'refreshdatabase', 'feature test'],
    },
    {
      id: 'console-commands',
      title: 'Custom console commands',
      why: 'One-off and maintenance scripts that share the app’s config, models and DB. Laravel and Goravel call them commands; Loco calls them **tasks**, and the scheduler runs the same tasks.',
      code: {
        laravel: C`
          // php artisan make:command PrunePosts
          class PrunePosts extends Command
          {
              protected $signature = 'posts:prune {--days=30 : Age of drafts to delete}';
              protected $description = 'Delete stale draft posts';

              public function handle(): int
              {
                  $count = Post::where('status', 'draft')
                      ->where('updated_at', '<', now()->subDays((int) $this->option('days')))
                      ->delete();

                  $this->info("Deleted {$count} drafts.");
                  return self::SUCCESS;
              }
          }

          // php artisan posts:prune --days=60
        `,
        goravel: C`
          // go run . artisan make:command PrunePosts
          type PrunePosts struct{}

          func (r *PrunePosts) Signature() string   { return "posts:prune" }
          func (r *PrunePosts) Description() string { return "Delete stale draft posts" }

          func (r *PrunePosts) Extend() command.Extend {
              return command.Extend{Flags: []command.Flag{
                  &command.IntFlag{Name: "days", Value: 30, Usage: "age of drafts"},
              }}
          }

          func (r *PrunePosts) Handle(ctx console.Context) error {
              cutoff := time.Now().AddDate(0, 0, -ctx.OptionInt("days"))
              res, err := facades.Orm().Query().
                  Where("status = ? AND updated_at < ?", "draft", cutoff).
                  Delete(&models.Post{})
              if err != nil { return err }
              ctx.Info(fmt.Sprintf("Deleted %d drafts.", res.RowsAffected))
              return nil
          }
          // make:command adds it to bootstrap/commands.go; run: go run . artisan posts:prune --days=60
        `,
        loco: C`
          // cargo loco generate task prune_posts
          pub struct PrunePosts;

          #[async_trait]
          impl Task for PrunePosts {
              fn task(&self) -> TaskInfo {
                  TaskInfo { name: "prune_posts".to_string(), detail: "Delete stale draft posts".to_string() }
              }

              async fn run(&self, ctx: &AppContext, vars: &task::Vars) -> Result<()> {
                  let days: i64 = vars.cli_arg("days").ok().and_then(|d| d.parse().ok()).unwrap_or(30);
                  let cutoff = chrono::Utc::now() - chrono::Duration::days(days);

                  let res = posts::Entity::delete_many()
                      .filter(posts::Column::Status.eq("draft"))
                      .filter(posts::Column::UpdatedAt.lt(cutoff))
                      .exec(&ctx.db)
                      .await?;
                  println!("Deleted {} drafts.", res.rows_affected);
                  Ok(())
              }
          }
          // app.rs: fn register_tasks(tasks: &mut Tasks) { tasks.register(PrunePosts); }
          // cargo loco task prune_posts days:60
        `,
      },
      notes: [
        { k: 'loco', t: 'Named args are `key:value` pairs (`days:60`) read with `vars.cli_arg(...)`. Since 1.3 every raw token, `--flags` and file names included, is also in `vars.args()`, so you can feed it to `clap`. `cargo loco task` with no name lists every registered task, like `php artisan list`.' },
        { k: 'goravel', t: 'Flags are typed (`IntFlag`, `StringFlag`, `BoolFlag`) and read with `ctx.OptionInt(...)`. Positional args come from `ctx.Argument(0)`. Commands are listed in `bootstrap/commands.go` (`WithCommands`), not `app/console/kernel.go` as in versions before v1.17.' },
        { k: 'tip', t: 'In production, a Go or Rust app is just a binary: run `./app artisan posts:prune` or `./blog-cli task prune_posts` (Loco names the binary `<app>-cli`) from the same build. No `vendor/` or interpreter needed.' },
      ],
      docs: [
        { k: 'laravel', t: 'Artisan console', u: 'https://laravel.com/docs/artisan' },
        { k: 'goravel', t: 'Artisan console', u: 'https://www.goravel.dev/digging-deeper/artisan-console.html' },
        { k: 'loco', t: 'Tasks', u: 'https://loco.rs/docs/how-to/write-task/' },
      ],
      tags: ['artisan', 'command', 'task', 'cli', 'signature', 'flags'],
    },
    {
      id: 'realtime',
      title: 'Realtime & WebSockets',
      why: 'Laravel offloads sockets to Reverb (a separate server) and broadcasts events to it. Go and Rust can hold thousands of sockets **in the app process itself**, so you write the WebSocket handler directly.',
      code: {
        laravel: C`
          // php artisan install:broadcasting   (installs Reverb + Echo)
          class CommentPosted implements ShouldBroadcast
          {
              public function __construct(public Comment $comment) {}

              public function broadcastOn(): array
              {
                  return [new PrivateChannel("posts.{$this->comment->post_id}")];
              }
          }

          // routes/channels.php
          Broadcast::channel('posts.{postId}', fn (User $user, int $postId) => true);

          CommentPosted::dispatch($comment);

          // resources/js: Echo.private(\`posts.\${postId}\`).listen('CommentPosted', e => ...)
          // php artisan reverb:start
        `,
        goravel: C`
          // No first-party broadcasting: use gorilla/websocket (or coder/websocket)
          import "github.com/gorilla/websocket"

          var upgrader = websocket.Upgrader{
              CheckOrigin: func(r *nethttp.Request) bool { return true }, // tighten in prod
          }

          facades.Route().Get("/ws", func(ctx http.Context) http.Response {
              conn, err := upgrader.Upgrade(ctx.Response().Writer(), ctx.Request().Origin(), nil)
              if err != nil {
                  return nil
              }
              defer conn.Close()

              for {
                  _, msg, err := conn.ReadMessage()
                  if err != nil {
                      break
                  }
                  _ = conn.WriteMessage(websocket.TextMessage, append([]byte("echo: "), msg...))
              }
              return nil
          })
        `,
        loco: C`
          // Axum's WebSocket support (enable axum's "ws" feature)
          use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};

          async fn ws(ws: WebSocketUpgrade, State(_ctx): State<AppContext>) -> impl IntoResponse {
              ws.on_upgrade(handle_socket)
          }

          async fn handle_socket(mut socket: WebSocket) {
              while let Some(Ok(msg)) = socket.recv().await {
                  if let Message::Text(text) = msg {
                      let reply = format!("echo: {}", text.as_str());
                      if socket.send(Message::Text(reply.into())).await.is_err() {
                          break; // client went away
                      }
                  }
              }
          }

          pub fn routes() -> Routes {
              Routes::new().add("/ws", get(ws))
          }
        `,
      },
      notes: [
        { k: 'tip', t: 'To push to many clients, keep a hub: a `map[*Conn]bool` behind a mutex in Go, or a `tokio::sync::broadcast` channel each socket subscribes to in Rust. Add Redis pub/sub when you run more than one instance.' },
        { k: 'goravel', t: '`ctx.Request().Origin()` gives the underlying `*net/http.Request` and `ctx.Response().Writer()` the `ResponseWriter`. That is how any `net/http` library plugs into Goravel.' },
        { k: 'loco', t: 'Loco has no WebSocket layer of its own, so this is plain Axum (enable axum\'s `ws` feature). For Socket.IO-style rooms, `socketioxide` plugs in the same way. For one-way pushes to open pages, Loco 1.4 has Turbo Streams over SSE (`loco_rs::controller::turbo::Broadcaster`), in one process only.' },
        { k: 'warn', t: 'Goravel’s gin driver wraps every request in a global timeout middleware (`http.request_timeout`, 3s by default) that swaps in a buffered writer, which may break the WebSocket hijack and cut long-lived connections. Not verified here: test the upgrade, and raise or exclude the timeout for `/ws`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Broadcasting', u: 'https://laravel.com/docs/broadcasting' },
        { k: 'goravel', t: 'gorilla/websocket', u: 'https://pkg.go.dev/github.com/gorilla/websocket' },
        { k: 'loco', t: 'axum::extract::ws', u: 'https://docs.rs/axum/latest/axum/extract/ws/index.html' },
      ],
      tags: ['websocket', 'reverb', 'echo', 'broadcast', 'pusher', 'sse', 'socket.io'],
    },
    {
      id: 'rate-limiting',
      title: 'Rate limiting',
      why: 'Throttle requests per user or IP. Goravel copies Laravel’s named limiters almost word for word. In Loco you add a Tower middleware layer, usually `tower_governor`.',
      code: {
        laravel: C`
          // app/Providers/AppServiceProvider.php -> boot()
          use Illuminate\Cache\RateLimiting\Limit;
          use Illuminate\Support\Facades\RateLimiter;

          RateLimiter::for('api', fn (Request $request) =>
              Limit::perMinute(60)->by($request->user()?->id ?: $request->ip())
          );

          RateLimiter::for('comments', fn (Request $request) => [
              Limit::perMinute(5)->by($request->user()->id),
              Limit::perDay(200)->by($request->user()->id),
          ]);

          // routes/api.php
          Route::post('/posts/{post}/comments', [CommentController::class, 'store'])
              ->middleware(['auth:sanctum', 'throttle:comments']);
        `,
        goravel: C`
          // bootstrap/app.go
          import (
              contractshttp "github.com/goravel/framework/contracts/http"
              "github.com/goravel/framework/http/limit"
          )

          foundation.Setup().WithCallback(func() {
              facades.RateLimiter().For("api", func(ctx contractshttp.Context) contractshttp.Limit {
                  return limit.PerMinute(60).By(ctx.Request().Ip())
              })
              facades.RateLimiter().ForWithLimits("comments", func(ctx contractshttp.Context) []contractshttp.Limit {
                  return []contractshttp.Limit{limit.PerMinute(5), limit.PerDay(200)}
              })
          })

          // routes/web.go (middleware = github.com/goravel/framework/http/middleware)
          facades.Route().
              Middleware(middleware.Throttle("comments")).
              Post("/posts/{id}/comments", commentController.Store)
        `,
        loco: C`
          // Cargo.toml: tower_governor = "0.7"
          use std::sync::Arc;
          use tower_governor::{governor::GovernorConfigBuilder, GovernorLayer};

          // src/app.rs, inside impl Hooks for App
          async fn after_routes(router: AxumRouter, _ctx: &AppContext) -> Result<AxumRouter> {
              // 1 token per second refill, bursts of up to 60, keyed by peer IP
              let conf = Arc::new(
                  GovernorConfigBuilder::default()
                      .per_second(1)
                      .burst_size(60)
                      .finish()
                      .expect("valid governor config"),
              );
              Ok(router.layer(GovernorLayer { config: conf }))
          }

          // Needs the peer address: serve with
          // into_make_service_with_connect_info::<SocketAddr>(), or use a
          // SmartIpKeyExtractor behind a proxy.
        `,
      },
      notes: [
        { k: 'loco', t: '`tower_governor` uses a token bucket. `per_second(1).burst_size(60)` is roughly 60 per minute with bursts allowed. For per-user keys, write a custom `KeyExtractor` that reads the JWT subject.' },
        { k: 'laravel', t: 'Limits live in the cache store. With several app servers, point `CACHE_STORE` at Redis so they share counters. The same applies to Goravel.' },
        { k: 'tip', t: 'Behind a proxy or CDN, the client IP is in `X-Forwarded-For`. Configure trusted proxies (Laravel `trustProxies`, governor’s `SmartIpKeyExtractor`), or every user shares one limit.' },
        { k: 'warn', t: '`GovernorLayer` construction (struct literal vs `::new`) varies by version. Check the current docs for the exact signature.' },      ],
      docs: [
        { k: 'laravel', t: 'Rate limiting', u: 'https://laravel.com/docs/rate-limiting' },
        { k: 'goravel', t: 'Routing: rate limiting', u: 'https://www.goravel.dev/the-basics/routing.html' },
        { k: 'loco', t: 'tower_governor', u: 'https://docs.rs/tower_governor/latest/tower_governor/' },
      ],
      tags: ['throttle', 'ratelimiter', 'governor', 'tower', 'limit', '429'],
    },
    {
      id: 'performance',
      title: 'Performance & tuning',
      why: 'PHP rebuilds the app on every request, so Laravel speeds up with caches and persistent workers (Octane). A Go or Rust server boots once and stays in memory, so tuning shifts to DB pools, profiling and build flags.',
      code: {
        laravel: C`
          # Cache config, routes, views, events in one go
          php artisan optimize

          # Keep the app booted between requests (FrankenPHP / Swoole / RoadRunner)
          composer require laravel/octane
          php artisan octane:install --server=frankenphp
          php artisan octane:start --workers=8 --max-requests=1000

          ; php.ini: OPcache keeps compiled bytecode in memory
          opcache.enable=1
          opcache.validate_timestamps=0   ; reload on deploy
          opcache.jit=tracing

          // Code: kill N+1 queries in dev
          Model::preventLazyLoading(! app()->isProduction());
          $posts = Post::with(['author', 'tags'])->withCount('comments')->paginate(20);
        `,
        goravel: C`
          // Already long-running: no Octane needed. Tune the DB pool (config/database.go)
          "pool": map[string]any{
              "max_idle_conns":    10,
              "max_open_conns":    100,
              "conn_max_idletime": 3600,  // seconds
              "conn_max_lifetime": 3600,
          },

          // Profile a running app with pprof
          import _ "net/http/pprof"

          go func() { _ = nethttp.ListenAndServe("localhost:6060", nil) }()
          // go tool pprof http://localhost:6060/debug/pprof/profile?seconds=30

          // Eager-load to avoid N+1
          facades.Orm().Query().With("Author").With("Tags").Find(&posts)

          // Smaller binary: go build -ldflags="-s -w" -trimpath -o app .
        `,
        loco: C`
          # Cargo.toml: always benchmark --release builds
          [profile.release]
          lto = "thin"
          codegen-units = 1
          strip = true

          # config/production.yaml: DB pool
          database:
            uri: {{ get_env(name="DATABASE_URL") }}
            min_connections: 5
            max_connections: 50
            connect_timeout: 500
            idle_timeout: 500

          logger:
            level: info        # debug logging is costly under load

          # cargo build --release
          # Profile: cargo install flamegraph && cargo flamegraph --bin myapp-cli
        `,
      },
      notes: [
        { k: 'laravel', t: 'Under Octane, singletons **leak state across requests**: anything holding the request or the user must be scoped or reset. Go and Rust handlers have always lived with this rule.' },
        { k: 'tip', t: 'Debug builds of Rust can be **10–50x slower** than release builds. Never judge Loco’s speed on `cargo loco start` without `--release`.' },
        { k: 'goravel', t: 'Plain `database/sql` allows unlimited open connections; Goravel’s skeleton sets `max_open_conns: 100`. Keep it below your Postgres/MySQL `max_connections` divided by the number of replicas.' },
      ],
      docs: [
        { k: 'laravel', t: 'Octane', u: 'https://laravel.com/docs/octane' },
        { k: 'goravel', t: 'net/http/pprof', u: 'https://pkg.go.dev/net/http/pprof' },
        { k: 'loco', t: 'Cargo profiles', u: 'https://doc.rust-lang.org/cargo/reference/profiles.html' },
      ],
      tags: ['octane', 'opcache', 'frankenphp', 'pprof', 'release', 'lto', 'pool', 'n+1', 'flamegraph'],
    },
    {
      id: 'deployment',
      title: 'Deployment',
      why: 'A Laravel deploy ships source plus `vendor/` to a PHP runtime. Goravel and Loco ship **one compiled binary** (plus config and assets), which makes small Docker images and plain systemd services easy.',
      code: {
        laravel: C`
          # Typical zero-downtime deploy script (Forge, Envoyer, Laravel Cloud do this for you)
          composer install --no-dev --optimize-autoloader
          npm ci && npm run build
          php artisan migrate --force
          php artisan optimize          # config, routes, views, events
          php artisan queue:restart     # workers pick up new code
          php artisan reload            # Octane / Horizon aware (Laravel 12+)

          # Managed options:
          #  Laravel Cloud  - push to git, autoscaling, managed DB/cache
          #  Forge          - provisions and deploys to your own VPS
          #  Vapor          - serverless on AWS Lambda
        `,
        goravel: C`
          # Dockerfile: multi-stage, ends in a tiny image
          FROM golang:1.24-alpine AS build
          WORKDIR /src
          COPY go.mod go.sum ./
          RUN go mod download
          COPY . .
          RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /app/server .

          FROM alpine:3.20
          WORKDIR /app
          COPY --from=build /app/server ./server
          COPY .env ./.env
          COPY resources ./resources
          EXPOSE 3000
          CMD ["./server"]

          # Migrations from the same binary: ./server artisan migrate
          # Or cross-compile on your Mac: GOOS=linux GOARCH=amd64 go build -o server .
        `,
        loco: C`
          # Generate a Dockerfile / nginx / shuttle setup
          # cargo loco generate deployment

          FROM rust:1.85-slim AS build
          WORKDIR /usr/src
          COPY . .
          RUN cargo build --release

          FROM debian:bookworm-slim
          WORKDIR /usr/app
          COPY --from=build /usr/src/config ./config
          COPY --from=build /usr/src/assets ./assets
          COPY --from=build /usr/src/target/release/myapp-cli ./myapp-cli
          ENV LOCO_ENV=production
          ENTRYPOINT ["./myapp-cli"]
          CMD ["start"]

          # Migrations: ./myapp-cli db migrate
          # Workers and scheduler: ./myapp-cli start --all  (or run them as separate services)
        `,
      },
      notes: [
        { k: 'goravel', t: '`CGO_ENABLED=0` gives a fully static binary that runs on Alpine or even `scratch`. If you need CGO (for example SQLite via mattn), switch to a glibc base image.' },
        { k: 'loco', t: 'Rust compiles are slow in Docker. Cache dependencies with `cargo-chef` or BuildKit cache mounts, or build in CI and copy the binary in. The generated deployment files are a good starting point.' },
        { k: 'tip', t: 'Either binary can run as a systemd service on a $5 VPS behind Caddy or nginx. There is no PHP-FPM pool to size, just one process using a few dozen MB of RAM.' },
        { k: 'warn', t: 'Loco’s `generate deployment` options (docker, shuttle, nginx) and the binary name (`<app>-cli`) depend on your version and app name. Check the current docs for the exact signature.' },
      ],
      docs: [
        { k: 'laravel', t: 'Deployment', u: 'https://laravel.com/docs/deployment' },
        { k: 'goravel', t: 'Compiling', u: 'https://www.goravel.dev/getting-started/compile.html' },
        { k: 'loco', t: 'Deployment', u: 'https://loco.rs/docs/how-to/deploy/' },
      ],
      tags: ['deploy', 'docker', 'forge', 'vapor', 'laravel cloud', 'binary', 'systemd', 'shuttle', 'cross-compile'],
    },
  ],
});
}
