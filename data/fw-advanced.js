{ const C = PG.C;
PG.level('fw', {
  id: 'advanced', order: 3, title: 'Framework advanced',
  blurb: 'Services, queues, events, realtime, caching, workflows and shipping to production. Most Laravel concepts carry over almost name for name, but Laravel for Go and Laravel for Rust run as one long-lived binary, so "per request" state, background work and deployment work differently from PHP-FPM.',
  docs: [
    { k: 'laravel', t: 'Service container', u: 'https://laravel.com/php/docs/container' },
    { k: 'laravel', t: 'Queues', u: 'https://laravel.com/php/docs/queues' },
    { k: 'laravel', t: 'Deployment', u: 'https://laravel.com/php/docs/deployment' },
    { k: 'lgo', t: 'Services', u: 'https://laravel.com/go/docs/services' },
    { k: 'lgo', t: 'Concurrency and tasks', u: 'https://laravel.com/go/docs/tasks' },
    { k: 'lgo', t: 'API reference', u: 'https://pkg.go.dev/go.laravel.com' },
    { k: 'lrust', t: 'Service container', u: 'https://laravel.com/rust/docs/container' },
    { k: 'lrust', t: 'Concurrency and tasks', u: 'https://laravel.com/rust/docs/tasks' },
    { k: 'lrust', t: 'API reference', u: 'https://docs.rs/laravel-rust' },
  ],
  topics: [
    {
      id: 'container-di',
      title: 'Service container & dependency injection',
      why: 'Laravel resolves classes from a reflection-based container that service providers fill. Laravel for Go has no container: you build one `Services` struct at startup and read it back with `services.From(ctx)`. Laravel for Rust keeps a real container, but services are registered by type and injected as `Inject<T>` handler arguments.',
      code: {
        laravel: C`
          <?php
          // app/Providers/AppServiceProvider.php
          public function register(): void
          {
              $this->app->singleton(SpamChecker::class, fn () => new SpamChecker(
                  key: config('services.spam.key'),
              ));
          }

          // Or on the class itself (Laravel 13): #[Singleton]

          // app/Http/Controllers/CommentController.php
          public function store(Request $request, Post $post, SpamChecker $spam)
          {
              // $spam is resolved and injected by the container
              abort_if($spam->isSpam($request->input('body')), 422);

              $post->comments()->create($request->only('body'));

              return back();
          }

          // Anywhere else: app(SpamChecker::class)
        `,
        lgo: C`
          // services/services.go
          type Services struct {
          	Spam *spam.Checker // your own client, built once
          }

          func New(env *config.Env, app *laravel.App) Services {
          	return Services{Spam: spam.NewChecker(env.String("SPAM_API_KEY", ""))}
          }
          func From(ctx context.Context) *Services {
          	return laravel.ServicesOf[*Services](ctx)
          } // bootstrap/app.go: Services: laravel.BuildServices(services.New)
          // handlers/comments/comments.go
          func Store(r *web.Request) *web.Response {
          	var form struct {
          		Body string \`json:"body"\`
          	}
          	if err := r.BindInto(&form); err != nil {
          		return web.Fail(err)
          	}
          	isSpam, err := services.From(r).Spam.Check(r, form.Body)
          	if err != nil {
          		return web.Fail(err)
          	}
          	if isSpam {
          		return web.Abortf(422, "Looks like spam.")
          	}
          	return web.Back() // after saving the comment
          }
        `,
        lrust: C`
          // src/services/spam.rs
          use laravel::config::Section;
          use laravel::container::singleton;

          #[derive(Clone, Section)]
          pub struct SpamConfig {
              #[env("SPAM_API_KEY", required)]
              pub key: String,
          }

          pub struct SpamChecker { key: String }

          #[singleton] // discovered automatically, built on first use
          async fn spam_checker(config: Section<SpamConfig>) -> laravel::Result<SpamChecker> {
              Ok(SpamChecker { key: config.key.clone() })
          }

          // src/http/handlers/comments.rs (with use laravel::prelude::*)
          pub async fn store(
              spam: Inject<SpamChecker>,
              Valid(form): Valid<StoreComment>, // a #[laravel::input] struct
          ) -> laravel::Result<Redirect> {
              if spam.is_spam(&form.body).await? {
                  return Err(laravel::abort_with(422, "Looks like spam."));
              }
              // Save the comment...
              Ok(Redirect::back())
          }
        `,
      },
      notes: [
        { k: 'lgo', t: 'There is no `app()` or auto-wiring. Dependencies are plain constructor arguments inside `services.New`, so the Go compiler catches a missing dependency. Laravel\'s own subsystems (DB, cache, mail, queue) are reached through their packages (`cache.Remember(r, ...)`), not through `Services`.' },
        { k: 'lrust', t: '`app.singleton(..)` and `app.bind(..)` in `src/app.rs` mirror Laravel\'s `singleton` and `bind`. `singleton_as` registers under a trait (`Inject<dyn Geocoder>`), like binding an interface to an implementation. Code without handler arguments calls `laravel::resolve::<T>().await`.' },
        { k: 'warn', t: 'In both ports a singleton lives for the whole process, like under Octane. Never keep the current user or request data in a service\'s fields; pass it to the method instead.' },
        { k: 'tip', t: 'Both docs say the same thing: stateless domain logic does not need a registered service. Write plain functions (`orders.Place(ctx, ...)` / `pub async fn place(..)`) and keep the container for clients, config and shared state.' },
      ],
      docs: [
        { k: 'laravel', t: 'Service container', u: 'https://laravel.com/php/docs/container' },
        { k: 'lgo', t: 'Services', u: 'https://laravel.com/go/docs/services' },
        { k: 'lrust', t: 'Service container', u: 'https://laravel.com/rust/docs/container' },
      ],
      tags: ['service provider', 'singleton', 'bind', 'inject', 'dependency injection', 'services.From', 'Inject', 'resolve', 'app()'],
    },
    {
      id: 'request-context',
      title: 'Request context',
      why: 'In Laravel, `Context` is a facade that adds values to every log line and to queued jobs. In Go, "context" is the standard `context.Context` that every function takes first: it carries the application, log values and cancellation. In Rust it is a Tokio task-local that helpers such as `laravel::context::get` read implicitly.',
      code: {
        laravel: C`
          <?php
          // app/Http/Middleware/IdentifyTenant.php
          public function handle(Request $request, Closure $next): Response
          {
              $tenant = Str::before($request->getHost(), '.');

              Context::add('tenant', $tenant);   // on every log line + queued job

              return $next($request);
          }

          // Later in the request, or in a job it dispatched:
          $tenant = Context::get('tenant');
          Log::info('Post published', ['post' => $post->id]); // carries tenant

          // Memoize for the rest of the request:
          $count = once(fn () => Post::count());
        `,
        lgo: C`
          func IdentifyTenant(r *web.Request, next web.Next) *web.Response {
          	tenant, _, _ := strings.Cut(r.Host, ".")

          	ctx := log.With(r, "tenant", tenant) // returns a NEW context
          	return next(r.WithContext(ctx))
          }

          // Later: any func that received ctx (handler, job, listener...)
          func Publish(ctx context.Context, post *models.Post) error {
          	if tenant, ok := log.Value(ctx, "tenant"); ok { // like Context::get
          		post.Tenant = tenant.String()
          	}
          	slog.InfoContext(ctx, "Post published.", "post", post.ID) // carries tenant
          	return nil
          }

          // Memoize per request (models/post.go):
          var PostCount = laravel.Once(func(ctx context.Context) (int, error) {
          	return model.Query[Post]().Count(ctx)
          })
        `,
        lrust: C`
          use laravel::http::{Next, middleware};
          use laravel::prelude::*;

          #[middleware]
          pub async fn identify_tenant(request: Request, next: Next) -> Response {
              let tenant = request.host().split('.').next().unwrap_or_default().to_owned();
              laravel::context::add("tenant", tenant); // on every log line + job
              next.run(request).await
          }

          // Later in the request, or in a job it dispatched:
          let tenant: Option<String> = laravel::context::get("tenant");
          tracing::info!(post.id = post.id, "Post published"); // carries tenant

          // Memoize per request:
          #[laravel::once]
          pub async fn post_count() -> laravel::Result<u64> {
              Post::query().count().await
          }
        `,
      },
      notes: [
        { k: 'lgo', t: 'Give your own functions a `ctx context.Context` first parameter, not a `*web.Request`, so they also run from jobs, commands and tests. In a handler, `r` **is** the context. Passing `context.Background()` makes Laravel helpers panic with a hint.' },
        { k: 'lgo', t: 'The Go context also carries **cancellation**: when the visitor leaves or a route timeout passes, queries and HTTP calls that received `r` stop early. PHP has no equivalent.' },
        { k: 'lrust', t: 'Task-locals do not cross `tokio::spawn`. Use `laravel::task::spawn` (or `task::background`) so the spawned work keeps the context and tracing span.' },
        { k: 'tip', t: 'Hidden values exist in all three: `Context::addHidden`, Go `log.WithHidden` / `log.Hidden[T]`, Rust `context::add_hidden` / `get_hidden`. They travel to jobs but stay out of logs.' },
      ],
      docs: [
        { k: 'laravel', t: 'Context', u: 'https://laravel.com/php/docs/context' },
        { k: 'lgo', t: 'The context', u: 'https://laravel.com/go/docs/context' },
        { k: 'lrust', t: 'The context', u: 'https://laravel.com/rust/docs/context' },
      ],
      tags: ['Context::add', 'context.Context', 'task-local', 'once', 'memoize', 'log.With', 'tenant', 'cancellation'],
    },
    {
      id: 'caching',
      title: 'Caching',
      why: 'All three share the same cache API shape: `remember`, `flexible`, `put`, `forget`, counters and locks, over memory, database or Redis stores. Go and Rust need the value type spelled out and store values as JSON; neither has cache tags in v0.2.',
      code: {
        laravel: C`
          <?php
          use Illuminate\Support\Facades\Cache;

          $popular = Cache::remember('posts:popular', now()->addMinutes(10), function () {
              return Post::whereNotNull('published_at')
                  ->orderByDesc('views')->take(10)->get();
          });

          // Fresh for 5 min, then served stale while it refreshes, up to 10 min:
          $count = Cache::flexible('posts:count', [300, 600], fn () => Post::count());

          Cache::forget('posts:popular');          // after publishing a post
          Cache::increment('posts:views:today');
        `,
        lgo: C`
          popular, err := cache.Remember(r, "posts:popular", 10*time.Minute,
          	func(ctx context.Context) ([]models.Post, error) {
          		return model.Query[models.Post]().WhereNotNull("published_at").
          			OrderByDesc("views").Limit(10).Get(ctx)
          	})
          if err != nil {
          	return web.Fail(err)
          }

          count, err := cache.Flexible(r, "posts:count", 5*time.Minute, 10*time.Minute,
          	func(ctx context.Context) (int, error) {
          		return model.Query[models.Post]().Count(ctx)
          	})

          err = cache.Forget(r, "posts:popular")
          views, err := cache.IncrementOrAdd(r, "posts:views:today", 1, 24*time.Hour)
        `,
        lrust: C`
          use laravel::cache;
          use laravel::prelude::*;

          let popular: Vec<Post> = cache::remember("posts:popular", 10.minutes(), async || {
              Post::query()
                  .filter(Post::published_at.is_not_null())
                  .order_by(Post::views.desc())
                  .limit(10)
                  .get()
                  .await
          })
          .await?;

          let count: u64 = cache::flexible("posts:count", 5.minutes(), 10.minutes(), async || {
              Post::query().count().await
          })
          .await?;

          cache::forget("posts:popular").await?;
          let views = cache::increment_or_add("posts:views:today", 1, 1.day()).await?;
        `,
      },
      notes: [
        { k: 'lgo', t: '`cache.Get[string](r, key)` needs the type in brackets, because Go cannot infer it from a key. Every function takes the context first (`r` in a handler, `ctx` in a job).' },
        { k: 'lrust', t: 'The closure returns `laravel::Result`, so `?` works inside it, and an error is never cached. The annotation on the `let` (`Vec<Post>`) picks the type to decode.' },
        { k: 'warn', t: 'No cache **tags** in either port as of v0.2: use key prefixes and `forget` each key. And the `memory` store is per process, so `cache:clear` cannot empty a running server\'s memory store.' },
        { k: 'tip', t: 'Values are JSON. If a deploy changes a struct\'s shape, `remember`/`flexible` treat the old value as a miss and recompute it, while a plain `get` returns a decode error.' },
      ],
      docs: [
        { k: 'laravel', t: 'Cache', u: 'https://laravel.com/php/docs/cache' },
        { k: 'lgo', t: 'Cache', u: 'https://laravel.com/go/docs/cache' },
        { k: 'lrust', t: 'Cache', u: 'https://laravel.com/rust/docs/cache' },
      ],
      tags: ['Cache::remember', 'flexible', 'stale while revalidate', 'redis', 'forget', 'increment', 'lock', 'memo'],
    },
    {
      id: 'queues-jobs',
      title: 'Queues & jobs',
      why: 'Same model everywhere: a job is a serializable value with a `handle` method, dispatched to a connection and queue, and run by `queue:work`. Laravel 13 configures retries with attributes; Go uses a `JobOptions` method; Rust uses options on the `#[job]` attribute.',
      code: {
        laravel: C`
          <?php
          namespace App\Jobs;

          use App\Models\Post;
          use App\Services\ImageRenderer;
          use Illuminate\Contracts\Queue\ShouldQueue;
          use Illuminate\Foundation\Queue\Queueable;
          use Illuminate\Queue\Attributes\{Backoff, Timeout, Tries};

          #[Tries(3)]
          #[Backoff([10, 60])]
          #[Timeout(120)]
          class GenerateSocialImage implements ShouldQueue
          {
              use Queueable;

              public function __construct(public Post $post) {} // stores only the id

              public function handle(ImageRenderer $renderer): void
              {
                  $renderer->render($this->post);
              }
          }

          // In a controller:
          GenerateSocialImage::dispatch($post)->onQueue('images')->delay(now()->addMinutes(5));
        `,
        lgo: C`
          // jobs/generate_social_image.go
          type GenerateSocialImage struct {
          	Post models.Post \`queue:"model"\` // stores only the ID, reloads before Handle
          }

          func (GenerateSocialImage) JobOptions() queue.Options {
          	return queue.Options{
          		Tries:   3,
          		Backoff: []time.Duration{10 * time.Second, time.Minute},
          		Timeout: 2 * time.Minute,
          	}
          }

          func (j GenerateSocialImage) Handle(ctx context.Context) error {
          	return services.From(ctx).Images.Render(ctx, j.Post)
          }

          // jobs/jobs.go: var All = []any{GenerateSocialImage{}}

          // In a handler:
          _, err := queue.OnQueue("images").
          	Delay(5*time.Minute).
          	Dispatch(r, jobs.GenerateSocialImage{Post: post})
        `,
        lrust: C`
          // src/jobs/generate_social_image.rs
          use laravel::prelude::*;
          use laravel::queue::{Queueable, job};

          #[derive(Queueable)]
          pub struct GenerateSocialImage {
              pub post: Post, // stores only the key, reloads before handle
          }

          #[job(tries = 3, backoff = [10.seconds(), 1.minutes()], timeout = 2.minutes())]
          impl GenerateSocialImage {
              async fn handle(self, images: Inject<ImageRenderer>) -> laravel::Result<()> {
                  images.render(&self.post).await
              }
          }

          // In a handler:
          GenerateSocialImage { post }
              .dispatch()
              .on_queue("images")
              .delay(5.minutes())
              .await?;
        `,
      },
      notes: [
        { k: 'lgo', t: 'Go cannot discover types by reflection over files, so every job type is listed in `jobs.All` (`laravel make:job` does it for you). A model field tagged `queue:"model"` behaves like `SerializesModels`.' },
        { k: 'lrust', t: 'Jobs are discovered automatically; nothing to register. Add `#[serde(default)]` to new fields so jobs already on the queue still deserialize.' },
        { k: 'warn', t: 'Timeouts cannot kill code from outside in either language. Go ends the job\'s `ctx`, so pass `ctx` to every query and call; Rust cancels at the next `.await`, so move CPU-heavy work to `task::spawn_blocking`.' },
        { k: 'tip', t: 'No `ShouldBeUnique` in v0.2; the closest is **debounced** jobs (`DebounceFor` / `debounce_for`), which Laravel 13 also has as `#[DebounceFor]`. Job names default to the type path, so set `JobName()` / `#[job(name = ..)]` before you move a job.' },
      ],
      docs: [
        { k: 'laravel', t: 'Queues', u: 'https://laravel.com/php/docs/queues' },
        { k: 'lgo', t: 'Queues', u: 'https://laravel.com/go/docs/queues' },
        { k: 'lrust', t: 'Queues', u: 'https://laravel.com/rust/docs/queues' },
      ],
      tags: ['dispatch', 'ShouldQueue', 'queue:work', 'tries', 'backoff', 'timeout', 'delay', 'onQueue', 'job'],
    },
    {
      id: 'events',
      title: 'Events & listeners',
      why: 'An event is a plain data type and listeners react to it, synchronously or on the queue. Laravel discovers listeners by type-hint; Go lists them in `listeners.All`; Rust discovers `#[listener]` functions at boot.',
      code: {
        laravel: C`
          <?php
          // app/Events/CommentPosted.php
          class CommentPosted
          {
              use Dispatchable;

              public function __construct(public Comment $comment) {}
          }

          // app/Listeners/NotifyPostAuthor.php (discovered from the type-hint)
          class NotifyPostAuthor implements ShouldQueue
          {
              public function handle(CommentPosted $event): void
              {
                  $event->comment->post->author->notify(new NewComment($event->comment));
              }
          }

          // Dispatch:
          CommentPosted::dispatch($comment);
        `,
        lgo: C`
          // events/comment_posted.go
          type CommentPosted struct {
          	CommentID int64
          	PostID    int64
          }

          // listeners/notify_post_author.go: a queued listener = job + builder
          type NotifyPostAuthor struct{ CommentID int64 }

          func QueueNotifyPostAuthor(e events.CommentPosted) NotifyPostAuthor {
          	return NotifyPostAuthor{CommentID: e.CommentID}
          }

          func (j NotifyPostAuthor) Handle(ctx context.Context) error {
          	// Load the comment and notify the post's author...
          	return nil
          }

          // listeners/listeners.go
          var All = []laravel.Listener{laravel.ListenQueued(QueueNotifyPostAuthor)}

          // Dispatch:
          err := event.Dispatch(r, events.CommentPosted{CommentID: c.ID, PostID: c.PostID})
        `,
        lrust: C`
          // src/events/mod.rs
          use laravel::event::{Event, listener};
          use laravel::queue::Queueable;

          #[derive(Event, Queueable)] // Queueable: needed for queued listeners
          pub struct CommentPosted {
              pub comment_id: i64,
              pub post_id: i64,
          }

          // src/listeners/mod.rs (discovered automatically)
          #[listener(queued)]
          pub async fn notify_post_author(event: Event<CommentPosted>) -> laravel::Result<()> {
              // Load event.comment_id and notify the post's author...
              Ok(())
          }

          // Dispatch:
          CommentPosted { comment_id: comment.id, post_id: comment.post_id }
              .dispatch()
              .await?;
        `,
      },
      notes: [
        { k: 'lgo', t: 'A listener of an **interface** type receives every event that implements it (one audit listener for all auditable events), and a listener of `any` receives everything. That replaces wildcard listeners.' },
        { k: 'lrust', t: 'Events own their data (`String`, not `&str`), so clone what listeners need from the request. Do not also pass a `#[listener]` function to `events.listen`, or it runs twice.' },
        { k: 'tip', t: 'Same failure rule in all three: a listener error stops the remaining listeners and bubbles up. Inside a DB transaction the ports always run listeners after commit (Laravel only does so with `ShouldDispatchAfterCommit`). For fire-and-forget, Go has `laravel.Background` and Rust has `dispatch_background()` (in memory, not retried).' },
      ],
      docs: [
        { k: 'laravel', t: 'Events', u: 'https://laravel.com/php/docs/events' },
        { k: 'lgo', t: 'Events', u: 'https://laravel.com/go/docs/events' },
        { k: 'lrust', t: 'Events', u: 'https://laravel.com/rust/docs/events' },
      ],
      tags: ['event', 'listener', 'dispatch', 'queued listener', 'ShouldQueue', 'observer', 'ListenQueued'],
    },
    {
      id: 'scheduling',
      title: 'Task scheduling',
      why: 'The scheduler API is almost identical: closures, commands and queued jobs with fluent frequencies, `withoutOverlapping` and `onOneServer`, driven by one cron entry running `schedule:run`. Go defines it in `commands/schedule.go`; Rust in a `#[schedule::tasks]` function.',
      code: {
        laravel: C`
          <?php
          // routes/console.php
          use App\Jobs\SendWeeklyDigest;
          use Illuminate\Support\Facades\DB;
          use Illuminate\Support\Facades\Schedule;

          Schedule::call(function () {
              DB::table('post_previews')->where('expires_at', '<', now())->delete();
          })->name('prune-previews')->daily()->onOneServer();

          Schedule::job(new SendWeeklyDigest)->weeklyOn(1, '8:00');

          Schedule::command('sitemap:generate')->hourly()->withoutOverlapping();

          // cron: * * * * * cd /app && php artisan schedule:run
        `,
        lgo: C`
          // commands/schedule.go
          func Schedule(ctx context.Context, s *schedule.Schedule) {
          	s.Call("prune-previews", func(ctx context.Context) error {
          		_, err := db.Table("post_previews").WherePast("expires_at").Delete(ctx)
          		return err
          	}).Daily().OnOneRunner()

          	s.Job(jobs.SendWeeklyDigest{}).WeeklyOn(time.Monday, "08:00")

          	s.Command("sitemap:generate").Hourly().WithoutOverlapping()
          }

          // bootstrap/app.go: Schedule: commands.Schedule
          // cron: * * * * * cd /app && ./app schedule:run
        `,
        lrust: C`
          // src/console/mod.rs
          use laravel::db::{self, col};
          use laravel::schedule::{self, Schedule, Weekday};

          use crate::jobs::SendWeeklyDigest;

          #[schedule::tasks]
          fn schedule(schedule: &mut Schedule) {
              schedule.call(prune_previews).name("prune-previews").daily().on_one_runner();
              schedule.job(SendWeeklyDigest).weekly_on(Weekday::Monday, "08:00");
              schedule.command("sitemap:generate").hourly().without_overlapping();
          }

          async fn prune_previews() -> laravel::Result<()> {
              db::table("post_previews").filter(col("expires_at").is_past()).delete().await?;
              Ok(())
          }

          // cron: * * * * * cd /app && ./blog schedule:run
        `,
      },
      notes: [
        { k: 'lgo', t: '`Call` takes the task name as its first argument (it keys the locks and `schedule:list`). `OnOneRunner` is the Go spelling of `onOneServer`.' },
        { k: 'lrust', t: 'Scheduled functions may take `Inject<T>` and `Section<T>` arguments like handlers. Callbacks that use `without_overlapping` must have a `.name(..)`.' },
        { k: 'warn', t: 'Both ports evaluate every schedule in **UTC**, with no per-task `timezone()`; for local times, schedule both candidate UTC hours and check the hour in `When` / `when`. Overlap and one-runner locks need a shared cache store (`database` or `redis`), not `memory`.' },
        { k: 'tip', t: 'On Laravel Cloud you skip the cron entry in all three: enable the Scheduler toggle and Cloud runs `schedule:run` every minute.' },
      ],
      docs: [
        { k: 'laravel', t: 'Task scheduling', u: 'https://laravel.com/php/docs/scheduling' },
        { k: 'lgo', t: 'Task scheduling', u: 'https://laravel.com/go/docs/scheduling' },
        { k: 'lrust', t: 'Task scheduling', u: 'https://laravel.com/rust/docs/scheduling' },
      ],
      tags: ['schedule', 'cron', 'schedule:run', 'daily', 'withoutOverlapping', 'onOneServer', 'OnOneRunner'],
    },
    {
      id: 'tasks',
      title: 'Concurrency & background tasks',
      why: 'The Go and Rust "tasks" pages cover running work concurrently inside one request, time limits, and fire-and-forget work after the response. Laravel\'s closest equivalents are `Concurrency::run`, which runs closures in extra PHP processes, and `defer()`. In Go and Rust the same work runs on goroutines or futures inside the one process.',
      code: {
        laravel: C`
          <?php
          use Illuminate\Support\Facades\{Concurrency, DB, Http};

          public function stats(int $id)
          {
              [$comments, $likes] = Concurrency::run([   // child PHP processes
                  fn () => DB::table('comments')->where('post_id', $id)->count(),
                  fn () => DB::table('likes')->where('post_id', $id)->count(),
              ]);

              defer(fn () => Http::post('https://stats.example.com/views', [
                  'post_id' => $id,
              ]));                                      // runs after the response

              return response()->json(compact('comments', 'likes'));
          }
        `,
        lgo: C`
          func Stats(r *web.Request) *web.Response {
          	id, err := r.PathInt("post")
          	if err != nil {
          		return web.Fail(err)
          	}

          	comments, likes, err := task.Both(r, // two goroutines, ctx-aware
          		func(ctx context.Context) (int, error) { return db.Table("comments").WhereEq("post_id", id).Count(ctx) },
          		func(ctx context.Context) (int, error) { return db.Table("likes").WhereEq("post_id", id).Count(ctx) },
          	)
          	if err != nil {
          		return web.Fail(err)
          	}

          	r.Background(func(ctx context.Context) error { // like defer()
          		_, err := httpclient.JSON(map[string]int64{"post_id": id}).
          			Post(ctx, "https://stats.example.com/views")
          		return err
          	})

          	return web.JSON(map[string]int{"comments": comments, "likes": likes})
          }
        `,
        lrust: C`
          use laravel::db::{self, col};
          use laravel::http::client;
          use laravel::prelude::*;
          use laravel::task;
          use serde_json::json;

          pub async fn stats(Params(id): Params<i64>) -> laravel::Result<Json<serde_json::Value>> {
              let (comments, likes) = task::try_join!(  // futures, no .await
                  db::table("comments").filter(col("post_id").eq(id)).count(),
                  db::table("likes").filter(col("post_id").eq(id)).count(),
              )?;

              task::background(async move {            // like defer()
                  client::post("https://stats.example.com/views")
                      .json(json!({ "post_id": id }))
                      .await?;
                  Ok(())
              })?;

              Ok(Json(json!({ "comments": comments, "likes": likes })))
          }
        `,
      },
      notes: [
        { k: 'lgo', t: 'Prefer `task.Run`, `task.Both`, `task.Map` (bounded concurrency) and `task.Timeout` over a bare `go` statement: they pass the app context, turn panics into errors, and cancel siblings when one fails.' },
        { k: 'lrust', t: 'Use `task::spawn`, not `tokio::spawn`, so the new task keeps the application context. `task::timeout(3.seconds(), fut).await??` unwraps the timeout and the inner result.' },
        { k: 'warn', t: 'Background work is in memory and **not retried** in any of the three. A crash loses it. Anything that must happen (charging a card, sending a receipt) belongs on the queue.' },
        { k: 'tip', t: 'Both ports also have **ticks**: a function that runs every N seconds inside each server and worker process (for example flushing buffered view counts). PHP-FPM has no equivalent because nothing lives between requests.' },
      ],
      docs: [
        { k: 'laravel', t: 'Concurrency', u: 'https://laravel.com/php/docs/concurrency' },
        { k: 'lgo', t: 'Concurrency and tasks', u: 'https://laravel.com/go/docs/tasks' },
        { k: 'lrust', t: 'Concurrency and tasks', u: 'https://laravel.com/rust/docs/tasks' },
      ],
      tags: ['Concurrency::run', 'defer', 'task.Run', 'task.Both', 'try_join', 'background', 'spawn', 'ticks', 'timeout', 'goroutine'],
    },
    {
      id: 'realtime',
      title: 'Broadcasting & WebSockets',
      why: 'All three broadcast events over the Pusher protocol to Reverb, authorize private channels with a callback at `POST /broadcasting/auth`, and use Laravel Echo in the browser. The big difference: the Go and Rust `reverb:start` server is for local development only; production uses managed Reverb on Laravel Cloud.',
      code: {
        laravel: C`
          <?php
          // app/Events/CommentPosted.php
          class CommentPosted implements ShouldBroadcast
          {
              use Dispatchable, InteractsWithSockets, SerializesModels;

              public function __construct(public Comment $comment) {}

              public function broadcastOn(): array
              {
                  return [new PrivateChannel('posts.'.$this->comment->post_id)];
              }
          }

          // routes/channels.php
          Broadcast::channel('posts.{post}', function (User $user, Post $post) {
              return $post->user_id === $user->id;
          });

          // Dispatch: CommentPosted::dispatch($comment);
          // Server: php artisan reverb:start (self-hostable in production)
        `,
        lgo: C`
          // events/comment_posted.go
          type CommentPosted struct {
          	PostID int64  \`json:"post_id"\` // json tags shape the payload
          	Body   string \`json:"body"\`
          }

          func (e CommentPosted) BroadcastOn() []broadcast.Channel {
          	return []broadcast.Channel{broadcast.Private(fmt.Sprintf("posts.%d", e.PostID))}
          }

          // routes/channels.go (Routes.Channels in bootstrap/app.go)
          func Channels(channel *routing.Channels) {
          	channel.Private("posts.{post}", func(r *web.Request, user *models.User) (bool, error) {
          		post, err := model.FromRoute[models.Post](r, "post")
          		if err != nil {
          			return false, err
          		}
          		return post.UserID == user.ID, nil
          	})
          }

          // Dispatch: event.Dispatch(r, events.CommentPosted{PostID: p.ID, Body: c.Body})
          // Local: laravel reverb:start (production: managed Reverb on Cloud)
        `,
        lrust: C`
          // src/events/mod.rs
          use laravel::event::Event;

          #[derive(Event)]
          #[event(broadcast(private = "posts.{post_id}"))]
          pub struct CommentPosted {
              pub post_id: i64,
              pub body: String,
          }

          // src/routes/channels.rs
          use laravel::broadcast::Channels;
          use laravel::prelude::*;

          pub fn routes(channel: &mut Channels) {
              channel.private("posts.{post}", can_listen);
          }

          async fn can_listen(post: Post, user: Authenticated<User>) -> bool {
              post.user_id == user.id // post is bound from {post} like a route
          }

          // Dispatch: CommentPosted { post_id, body }.dispatch().await?;
          // Local: laravel reverb:start (production: managed Reverb on Cloud)
        `,
      },
      notes: [
        { k: 'lgo', t: 'Any event with a `BroadcastOn` method broadcasts; optional `BroadcastWith`, `BroadcastAs` and `BroadcastWhen` methods match Laravel\'s `broadcastWith`, `broadcastAs` and `broadcastWhen`. A failed broadcast does not stop the listeners.' },
        { k: 'lrust', t: 'Channels are declared in `#[event(broadcast(..))]` with `{field}` placeholders. `Authenticated<User>` in a channel callback rejects guests with a `403` before your code runs.' },
        { k: 'warn', t: 'The Go/Rust `reverb:start` runs in one process with state in memory and does not scale. The docs point production at managed Reverb on Laravel Cloud; self-hosting PHP Reverb (or another Pusher-compatible server) is not covered by the port docs.' },
        { k: 'tip', t: 'The frontend is unchanged: Echo, `useEcho` and presence channels work the same, because all three speak the Pusher protocol. Broadcasts go through the queue by default, so run a worker.' },
      ],
      docs: [
        { k: 'laravel', t: 'Broadcasting', u: 'https://laravel.com/php/docs/broadcasting' },
        { k: 'lgo', t: 'Broadcasting', u: 'https://laravel.com/go/docs/broadcasting' },
        { k: 'lrust', t: 'Broadcasting', u: 'https://laravel.com/rust/docs/broadcasting' },
      ],
      tags: ['reverb', 'echo', 'websocket', 'pusher', 'ShouldBroadcast', 'private channel', 'presence', 'broadcasting/auth'],
    },
    {
      id: 'rate-limiting',
      title: 'Rate limiting',
      why: 'All three throttle routes with middleware and expose a limiter for your own code, counting per user or per IP in the cache. Laravel names limiters with `RateLimiter::for` and uses fixed windows; the ports attach a `Throttle` value directly to the route and use a **token bucket**.',
      code: {
        laravel: C`
          <?php
          // AppServiceProvider::boot()
          RateLimiter::for('comments', function (Request $request) {
              return Limit::perMinute(10)->by($request->user()?->id ?: $request->ip());
          });

          // routes/web.php
          Route::post('/posts/{post}/comments', [CommentController::class, 'store'])
              ->middleware('throttle:comments');

          // Inside your own code:
          $sent = RateLimiter::attempt('reports:'.$user->id, 5, function () use ($post) {
              // Report the post...
          }, decaySeconds: 60);
          abort_unless($sent, 429);
        `,
        lgo: C`
          // routes/web.go: per user when logged in, else per IP
          route.Post("/posts/{post}/comments", comments.Store).
          	Middleware(middleware.ThrottlePerMinute(10).WithBucket("comments"))

          // Inside your own code:
          func Report(r *web.Request) *web.Response {
          	user := r.User[models.User]()
          	key := fmt.Sprintf("reports:%d", user.ID)
          	if _, err := rate.Attempt(r, key, rate.PerMinute(5)); err != nil {
          		return web.Fail(err) // *rate.TooManyAttemptsError -> 429
          	}
          	// Report the post...
          	return web.Back()
          }
        `,
        lrust: C`
          use laravel::http::middleware::Throttle;
          use laravel::prelude::*;
          use laravel::rate_limit::{self, Limit};

          pub fn routes(route: &mut Router) {
              route
                  .post("/posts/{post}/comments", comments::store)
                  .middleware(Throttle::per_minute(10).bucket("comments"));
          }

          // Inside your own code:
          pub async fn report(user: Authenticated<User>) -> laravel::Result<Redirect> {
              let key = format!("reports:{}", user.id);
              rate_limit::attempt(&key, Limit::per_minute(5)).await??; // 429 when over
              // Report the post...
              Ok(Redirect::back())
          }
        `,
      },
      notes: [
        { k: 'warn', t: 'Different algorithm: Laravel (PHP) counts in fixed windows; the ports use a **token bucket**, so a client may burst its whole allowance and then gets one attempt back every 1/N of the window. Load tests and `X-RateLimit-Remaining` values will differ.' },
        { k: 'lgo', t: 'Routes with the same limit share a count unless you name a bucket (`WithBucket`). `WithKey` replaces "user or IP" with your own key (for example a team), and `Globally()` shares one count across all clients. Put the throttle **after** `auth.Via` so it can see the user.' },
        { k: 'lrust', t: '`attempt` returns a nested result: the outer one is a cache error, the inner one is `TooManyAttempts`, so `??` turns a throttled call into the same `429` the middleware sends. `.by(..)` and `.global()` mirror Go\'s `WithKey` and `Globally`.' },
        { k: 'tip', t: 'For per-plan limits, write a middleware that builds a throttle per request and calls its `Handle` / `handle` method: the ports\' version of returning a `Limit` from `RateLimiter::for`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Routing: rate limiting', u: 'https://laravel.com/php/docs/routing#rate-limiting' },
        { k: 'lgo', t: 'Rate limiting', u: 'https://laravel.com/go/docs/rate-limiting' },
        { k: 'lrust', t: 'Rate limiting', u: 'https://laravel.com/rust/docs/rate-limiting' },
      ],
      tags: ['throttle', 'RateLimiter', '429', 'Too Many Requests', 'token bucket', 'X-RateLimit', 'Limit::perMinute'],
    },
    {
      id: 'mail-notifications',
      title: 'Mail & notifications',
      why: 'A notification builds one message per channel and sends it to a notifiable, queued or immediately. In the ports, the mail channel reuses a mailable, and messages are built synchronously without database access, so you load data before sending. Go\'s `Messages` also gets no context, so build URLs first; Rust can call `route!` inside the channel method.',
      code: {
        laravel: C`
          <?php
          class NewComment extends Notification implements ShouldQueue
          {
              use Queueable;

              public function __construct(public Comment $comment) {}

              public function via(object $notifiable): array
              {
                  return ['mail'];              // also 'database', 'broadcast', ...
              }

              public function toMail(object $notifiable): MailMessage
              {
                  return (new MailMessage)
                      ->subject('New comment on '.$this->comment->post->title)
                      ->line($this->comment->body)
                      ->action('View post', route('posts.show', $this->comment->post));
              }
          }

          // Queued because of ShouldQueue:
          $post->author->notify(new NewComment($comment));
        `,
        lgo: C`
          // mails/new_comment.go
          type NewComment struct{ Title, Body, URL string }

          func (m NewComment) Build() mail.Message {
          	return mail.Message{Subject: "New comment on " + m.Title, View: "mails.new-comment", Data: m}
          }

          // notifications/new_comment.go
          type NewComment struct{ Title, Body, URL string }

          func (n NewComment) Messages(user *models.User) (notification.Messages, error) {
          	return notification.Messages{
          		Mail: mails.NewComment{Title: n.Title, Body: n.Body, URL: n.URL},
          	}, nil
          }

          // In the handler: build the URL first (Messages gets no ctx)
          url, err := urls.Route(r, "posts.show", "post", post.ID)
          if err != nil {
          	return web.Fail(err)
          }
          err = notification.Queue(r, notifications.NewComment{
          	Title: post.Title, Body: comment.Body, URL: url,
          }, &author) // author needs a MailAddress() method
        `,
        lrust: C`
          use laravel::mail::Mailable;
          use laravel::notification;

          #[derive(Mailable)] // renders resources/views/mail/new-comment-email.html
          #[mail(subject = "New comment on {title}")]
          pub struct NewCommentEmail { pub title: String, pub body: String, pub url: String }

          pub struct NewComment { pub comment: Comment, pub title: String }

          #[notification]
          impl NewComment {
              fn mail(&self, _user: &User) -> laravel::Result<NewCommentEmail> {
                  Ok(NewCommentEmail {
                      title: self.title.clone(),
                      body: self.comment.body.clone(),
                      url: laravel::url::route(posts::show, self.comment.post_id)?,
                  })
              }
          }

          // In the handler (User implements ReceivesMail):
          notification::to(&author)
              .queue(NewComment { comment, title: post.title.clone() })
              .await?;
        `,
      },
      notes: [
        { k: 'warn', t: 'In v0.2 the ports deliver notifications over **mail, SMS, Slack and package channels** only. There is no built-in `database` or `broadcast` notification channel: store an in-app notification row yourself or broadcast an event.' },
        { k: 'lgo', t: 'Mail views are `html/template` files; `mail::layout` gives you the Markdown-mail-style layout. The text version is generated from the HTML view. `mail.To(user).Queue(r, m)` vs `.Send(ctx, m)` matches `Mail::to()->queue()` vs `->send()`.' },
        { k: 'lrust', t: 'A notifiable implements `ReceivesMail`, `ReceivesSms` or `ReceivesSlack`. Sending a notification that builds an SMS to a type without `ReceivesSms` is a **compile error**, where Go panics at runtime.' },
        { k: 'tip', t: 'Queued mail is rendered at dispatch time and encrypted with `APP_KEY` in the ports. A delayed email shows data as of queueing, so dispatch your own job if it must reflect data at send time.' },
      ],
      docs: [
        { k: 'laravel', t: 'Notifications', u: 'https://laravel.com/php/docs/notifications' },
        { k: 'lgo', t: 'Notifications', u: 'https://laravel.com/go/docs/notifications' },
        { k: 'lrust', t: 'Notifications', u: 'https://laravel.com/rust/docs/notifications' },
      ],
      tags: ['mail', 'mailable', 'notification', 'notify', 'MailMessage', 'queue mail', 'sms', 'slack'],
    },
    {
      id: 'http-client',
      title: 'HTTP client',
      why: 'All three wrap the platform client (Guzzle, `net/http`, reqwest-style) with the same ideas: timeouts, retries, `throw`/`ensure_successful`, JSON decoding and fakes for tests. Error statuses are not errors until you ask for that.',
      code: {
        laravel: C`
          <?php
          use Illuminate\Support\Facades\Http;

          $profile = Http::timeout(3)
              ->retry(3, 100)                 // 3 attempts, 100 ms apart
              ->withToken(config('services.github.token'))
              ->get("https://api.github.com/users/{$username}")
              ->throw()                       // 4xx/5xx -> RequestException
              ->json();

          return $profile['name'];

          // In tests:
          Http::fake(['api.github.com/*' => Http::response(['name' => 'Ada'])]);
        `,
        lgo: C`
          type GitHubUser struct {
          	Login string \`json:"login"\`
          	Name  string \`json:"name"\`
          }

          func Show(r *web.Request) *web.Response {
          	user, err := httpclient.Timeout(3*time.Second).
          		Retry(3, 100*time.Millisecond).
          		Token(services.From(r).GitHubToken).
          		GetJSON[GitHubUser](r, "https://api.github.com/users/"+r.PathValue("user"))
          	if err != nil {
          		return web.Fail(err) // *StatusError on non-2xx
          	}
          	return web.Text(user.Name)
          }

          // In tests:
          // httpclienttest.New(client).Respond("api.github.com/*", httpclienttest.JSON(...))
        `,
        lrust: C`
          use laravel::http::client;
          use laravel::prelude::*;
          use serde::Deserialize;

          #[derive(Deserialize)]
          pub struct GitHubUser { pub login: String, pub name: String }

          pub async fn show(Params(username): Params<String>) -> laravel::Result<String> {
              let user: GitHubUser = client::get(format!("https://api.github.com/users/{username}"))
                  .timeout(3.seconds())
                  .retry(3, 100.milliseconds()) // non-2xx after retries -> Error::Status
                  .await?
                  .json()?;                     // body is already buffered: no .await

              Ok(user.name)
          }

          // In tests: let github = client::fake(); then assert on it
        `,
      },
      notes: [
        { k: 'lgo', t: 'Every request takes the context first (`r` or `ctx`), so it is cancelled when the visitor leaves and faked in tests. `GetJSON[T]` fails on non-2xx and decodes in one call; JSON decoding uses `encoding/json/v2`, which matches field names exactly, so add `json` tags.' },
        { k: 'lrust', t: 'Errors are an enum: `Error::Connection`, `Error::Status`, `Error::Decode`, `Error::Invalid`. Match on it instead of catching `ConnectionException` vs `RequestException`. Use `Backoff::exponential(..)` for growing delays.' },
        { k: 'tip', t: 'Default timeouts in the ports: 30 s for the response, 10 s to connect. Retries honour `Retry-After` on `429`/`503` in both; cap total time with `TotalTimeout` / `total_timeout`.' },
        { k: 'warn', t: 'The fakes only intercept the framework client. A vendor SDK with its own HTTP client is not faked; point it at a test server instead.' },
      ],
      docs: [
        { k: 'laravel', t: 'HTTP client', u: 'https://laravel.com/php/docs/http-client' },
        { k: 'lgo', t: 'HTTP client', u: 'https://laravel.com/go/docs/http-client' },
        { k: 'lrust', t: 'HTTP client', u: 'https://laravel.com/rust/docs/http-client' },
      ],
      tags: ['Http::get', 'guzzle', 'httpclient', 'retry', 'timeout', 'Http::fake', 'json', 'api'],
    },
    {
      id: 'workflows',
      title: 'Durable workflows',
      why: 'A workflow is a multi-day process written as one function: each step runs once, its result is stored, and the run survives sleeps, deploys and worker restarts. Both ports ship this on top of the queue. Laravel 13 (PHP) has no workflow feature; the closest built-in is a job chain with delays plus status checks you write by hand.',
      code: {
        laravel: C`
          <?php
          // Laravel 13 has no durable workflows: closest is a delayed job chain
          use Illuminate\Support\Facades\Bus;

          Bus::chain([
              new SendWelcomeEmail($user),
              (new SendWritingTips($user))->delay(now()->addDays(3)),
          ])->dispatch();

          class SendWritingTips implements ShouldQueue
          {
              use Queueable;

              public function __construct(public User $user) {}

              public function handle(): void
              {
                  if ($this->user->posts()->exists()) {
                      return;                   // state checked by hand, no step replay
                  }
                  Mail::to($this->user)->send(new WritingTips);
              }
          }
        `,
        lgo: C`
          // workflows/onboard_author.go
          type OnboardAuthor struct {
          	UserID int64 \`json:"user_id"\`
          }

          func (o OnboardAuthor) Handle(run *workflow.Run) error {
          	if err := run.Do("send welcome email", o.sendWelcome); err != nil {
          		return err
          	}
          	if err := run.Sleep(3 * 24 * time.Hour); err != nil { // no worker busy meanwhile
          		return err
          	}
          	posts, err := run.Step("count posts", o.countPosts) // recorded, replayed later
          	if err != nil || posts > 0 {
          		return err
          	}
          	return run.Do("send writing tips", o.sendTips)
          }

          func (o OnboardAuthor) countPosts(ctx context.Context) (int, error) {
          	return model.Query[models.Post]().WhereEq("user_id", o.UserID).Count(ctx)
          }

          // sendWelcome, sendTips: func(ctx context.Context) error
          // Register: workflows.All = []any{OnboardAuthor{}}
          // Start:    workflow.Start(r, workflows.OnboardAuthor{UserID: user.ID})
        `,
        lrust: C`
          use laravel::prelude::*;
          use laravel::queue::Queueable;
          use laravel::workflow::{Run, workflow};

          #[derive(Queueable)]
          pub struct OnboardAuthor { pub user_id: i64 }

          #[workflow(name = "authors.onboard")]
          impl OnboardAuthor {
              async fn handle(self, run: &Run) -> laravel::Result<()> {
                  run.step("send welcome email", self.send_welcome()).await?;
                  run.sleep(3.days()).await?;
                  if run.step("count posts", self.count_posts()).await? == 0 {
                      run.step("send writing tips", self.send_tips()).await?;
                  }
                  Ok(())
              }
          }

          impl OnboardAuthor {
              async fn count_posts(&self) -> laravel::Result<u64> {
                  Post::query().filter(Post::user_id.eq(self.user_id)).count().await
              }
              // send_welcome, send_tips: async fn(&self) -> laravel::Result<()>
          }

          // Start: OnboardAuthor { user_id: user.id }.start().await?;
        `,
      },
      notes: [
        { k: 'lgo', t: 'Each advance is a queued job that calls `Handle` from the top; finished steps return their stored result instead of running again. So `Handle` must be deterministic: do I/O only inside steps, never directly in `Handle`.' },
        { k: 'lrust', t: 'Pass the step\'s future **without** `.await`; Laravel awaits it only if the step has not been recorded. Give the workflow a stable `name` before production, because in-flight runs find their code by name.' },
        { k: 'warn', t: 'Workflows need a queue connection that supports delays (`database`, `redis`, `sqs`) plus the workflow tables. With the `sync` connection a run pauses at the first sleep.' },
        { k: 'tip', t: 'Beyond sleeps, both ports can **wait** for an external signal (an approval click or a webhook) through resume tokens and URLs, and you inspect runs with `workflow:show`. In PHP that usually means status columns plus a sweep command.' },
      ],
      docs: [
        { k: 'laravel', t: 'Queues: job chaining', u: 'https://laravel.com/php/docs/queues#job-chaining' },
        { k: 'lgo', t: 'Workflows', u: 'https://laravel.com/go/docs/workflows' },
        { k: 'lrust', t: 'Workflows', u: 'https://laravel.com/rust/docs/workflows' },
      ],
      tags: ['workflow', 'durable', 'saga', 'Bus::chain', 'sleep', 'step', 'long-running', 'temporal'],
    },
    {
      id: 'feature-flags',
      title: 'Feature flags',
      why: 'The ports\' feature flags are Pennant: a feature is a function that decides a scope\'s first value, which is then stored and reused. Pennant identifies features by string; Go keeps a `feature.Define` value in a variable and Rust generates a type from a `#[flag]` function, so a typo fails to compile.',
      code: {
        laravel: C`
          <?php
          // AppServiceProvider::boot()
          Feature::define('new-editor', fn (User $user) =>
              $user->is_staff || Lottery::odds(1, 100)->choose()
          );

          // In a controller (scope = the logged-in user):
          if (Feature::active('new-editor')) {
              return Inertia::render('Posts/EditV2', ['post' => $post]);
          }

          // On a route:
          Route::get('/editor', EditorController::class)
              ->middleware(EnsureFeaturesAreActive::using('new-editor'));
        `,
        lgo: C`
          // features/features.go
          var NewEditor = feature.Define("new-editor", func(ctx context.Context, user *models.User) (bool, error) {
          	return user.IsStaff || lottery.Odds(1, 100).Draw(ctx), nil
          })

          var All = []feature.Definition{NewEditor} // Options.Features in bootstrap/app.go

          // In a handler (models.User has a FeatureScope() method):
          active, err := feature.For(r.User[models.User]()).Active(r, features.NewEditor)
          if err != nil {
          	return web.Fail(err)
          }
          if active {
          	return inertia.Render("Posts/EditV2", inertia.Props{"post": post})
          }

          // On a route (400 when inactive):
          route.Middleware(middleware.RequireFeature(features.NewEditor)).Get("/editor", editor.Show)
        `,
        lrust: C`
          // src/features.rs (discovered automatically)
          use laravel::feature::flag;
          use laravel::lottery::Lottery;

          #[flag(name = "new-editor")]
          pub fn new_editor(user: &User) -> bool {
              user.is_staff || Lottery::odds(1, 100).draw()
          }

          // In a handler:
          if user.features().active(features::new_editor).await? {
              return Ok(inertia::render("Posts/EditV2", props! { post }));
          }

          // On a route (400 when inactive):
          route
              .get("/editor", editor::show)
              .middleware(RequireFeature::new(features::new_editor));
        `,
      },
      notes: [
        { k: 'lgo', t: 'Every feature must be listed in `Options.Features`; checking an unlisted one panics. The stored name is the string passed to `Define`, not the variable name, so you can rename the variable safely.' },
        { k: 'lrust', t: '`#[flag]` creates a unit struct named after the function. That is why the docs reference it as `features::new_editor`: `let new_editor = ..` would clash with the struct.' },
        { k: 'tip', t: 'Same store options as Pennant: `FEATURE_STORE=database` (a `features` table you migrate) or `memory`. Values are cached for the rest of the request, and tests pin a value with `feature.Fake(..)` / `feature::fake()`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Pennant', u: 'https://laravel.com/php/docs/pennant' },
        { k: 'lgo', t: 'Feature flags', u: 'https://laravel.com/go/docs/feature-flags' },
        { k: 'lrust', t: 'Feature flags', u: 'https://laravel.com/rust/docs/feature-flags' },
      ],
      tags: ['pennant', 'feature flag', 'Feature::active', 'rollout', 'a/b test', 'lottery', 'RequireFeature'],
    },
    {
      id: 'frontend',
      title: 'Inertia & Vite',
      why: 'New Go and Rust apps ship the same React + TypeScript + Tailwind + Inertia stack as the Laravel starter kits. Handlers render page components with props, and the root view loads Vite entry points. Only the template language of the root view changes: Blade, Go `html/template`, or Rust\'s Jinja-style views.',
      code: {
        laravel: C`
          <?php
          // app/Http/Controllers/PostController.php
          public function show(Post $post)
          {
              return Inertia::render('Posts/Show', [
                  'post' => $post,
                  'comments' => Inertia::defer(fn () => $post->comments()->latest()->get()),
              ]);
          }

          {{-- resources/views/app.blade.php --}}
          @viteReactRefresh
          @vite(['resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
          @inertiaHead
          ...
          <body>@inertia</body>
        `,
        lgo: C`
          func Show(r *web.Request) *web.Response {
          	post, err := model.FromRoute[models.Post](r, "post")
          	if err != nil {
          		return web.Fail(err)
          	}
          	comments := model.Query[models.Comment]().WhereEq("post_id", post.ID).Latest("created_at")

          	return inertia.Render("Posts/Show", inertia.Props{
          		"post":     post,
          		"comments": inertia.Defer(comments.Get), // fetched after mount
          	})
          }

          // resources/views/app.html (html/template)
          // {{viteReactRefresh}}
          // {{vite "resources/js/app.tsx" (print "resources/js/pages/" .Component ".tsx")}}
          // {{.Head}} ... <body>{{.Body}}</body>
        `,
        lrust: C`
          use laravel::inertia::{self, Page, props};

          pub async fn show(post: Post) -> Page {
              let post_id = post.id;          // owned copy for the deferred closure
              inertia::render("Posts/Show", props! {
                  post,
                  comments => inertia::defer(async move || {
                      Comment::query()
                          .filter(Comment::post_id.eq(post_id))
                          .latest(Comment::created_at)
                          .get()
                          .await
                  }),
              })
          }

          // resources/views/app.html
          // {{ vite_react_refresh() }}
          // {{ vite("resources/js/app.tsx", "resources/js/pages/" ~ page.component ~ ".tsx") }}
          // {{ inertia_head }} ... <body>{{ inertia }}</body>
        `,
      },
      notes: [
        { k: 'lgo', t: 'Prop keys are sent exactly as written (use camelCase if your components expect it), and `json:"-"` keeps fields such as the password hash out of props. Large 64-bit IDs can be sent as `BigInt` with `PreserveBigIntegers`.' },
        { k: 'lrust', t: '`props!` borrows bare variables and takes ownership of `key => value` pairs. Deferred closures run after the handler returns, so they cannot borrow locals: capture owned values with `async move`. Rust has no separate Vite page; Vite is covered in the Inertia and templates guides.' },
        { k: 'warn', t: 'Outside debug mode both ports read the Vite manifest (and Rust the root view) once at startup, so **restart the binary** after `npm run build`. PHP-FPM picks up a new manifest on the next request.' },
        { k: 'tip', t: '`laravel dev` starts the server, the queue worker and Vite together, like `composer run dev`. The React side (`<Deferred>`, `useForm`, `<Link>`) is identical, because it is the same Inertia client.' },
      ],
      docs: [
        { k: 'laravel', t: 'Frontend', u: 'https://laravel.com/php/docs/frontend' },
        { k: 'lgo', t: 'Inertia', u: 'https://laravel.com/go/docs/inertia' },
        { k: 'lrust', t: 'Inertia', u: 'https://laravel.com/rust/docs/inertia' },
      ],
      tags: ['inertia', 'vite', 'react', 'deferred props', 'root view', '@vite', 'props', 'ssr'],
    },
    {
      id: 'testing',
      title: 'HTTP feature tests',
      why: 'All three send fake requests through the full middleware and routing stack, with fluent assertions, a refreshed database and fakes for queues, mail and HTTP. Tests are plain `go test` and `cargo test`, and each test gets its own isolated application, so tests can run in parallel (by default in Rust, with `t.Parallel()` in Go).',
      code: {
        laravel: C`
          <?php
          use App\Jobs\NotifyPostAuthor;
          use App\Models\{Post, User};
          use Illuminate\Foundation\Testing\RefreshDatabase;
          use Illuminate\Support\Facades\Queue;

          uses(RefreshDatabase::class);

          it('stores a comment', function () {
              Queue::fake();
              $user = User::factory()->create();
              $post = Post::factory()->create();

              $this->actingAs($user)
                  ->postJson("/api/posts/{$post->id}/comments", ['body' => 'Nice post'])
                  ->assertCreated()
                  ->assertJsonPath('data.body', 'Nice post');

              $this->assertDatabaseHas('comments', ['post_id' => $post->id, 'body' => 'Nice post']);
              Queue::assertPushed(NotifyPostAuthor::class);
          });
        `,
        lgo: C`
          package feature_test

          import (
          	"fmt"
          	"testing"

          	"go.laravel.com/db"
          	"go.laravel.com/queuetest"

          	"app/database/factories"
          	"app/jobs"
          	"app/tests"
          )

          func TestStoresAComment(t *testing.T) {
          	client := tests.New(t) // own app + RefreshDatabase; t.Parallel() is safe
          	queued := queuetest.New(client)
          	user := client.Create(factories.User)
          	post := client.Create(factories.Post)

          	client.ActingAs(&user).
          		PostJSON(fmt.Sprintf("/api/posts/%d/comments", post.ID), map[string]any{"body": "Nice post"}).
          		AssertCreated().
          		AssertJSONPath("data.body", "Nice post")

          	client.AssertDatabaseHas("comments", db.Values{"post_id": post.ID, "body": "Nice post"})
          	queued.AssertPushed[jobs.NotifyPostAuthor]()
          }
        `,
        lrust: C`
          // tests/comments.rs
          use laravel::queue;
          use laravel::testing::prelude::*;

          #[laravel::test]
          async fn stores_a_comment(app: Application) -> laravel::Result<()> {
              let queue = queue::fake(); // guard: keep it bound until the end
              let user = User::factory().create().await?;
              let post = Post::factory().create().await?;

              app.post(format!("/api/posts/{}/comments", post.id))
                  .acting_as(&user)
                  .json(json!({ "body": "Nice post" }))
                  .await
                  .assert_created()
                  .assert_json_path("data.body", "Nice post");

              app.assert_database_has("comments", json!({ "post_id": post.id, "body": "Nice post" }))
                  .await;
              queue.assert_pushed::<NotifyPostAuthor>();
              Ok(())
          }
        `,
      },
      notes: [
        { k: 'lgo', t: 'A fake is installed per test client (`queuetest.New(client)`, `mailtest.New(client)`, `httpclienttest.New(client)`), not globally like `Queue::fake()`. That is what keeps parallel tests isolated.' },
        { k: 'lrust', t: 'A test\'s parameters decide what it gets: no parameters is a plain unit test, an `Application` parameter boots a fresh app. Each `fake()` returns a guard; `let _ = queue::fake();` drops it immediately.' },
        { k: 'tip', t: 'Both ports borrow a numbered copy of the test database per package or test (`laravel_test_1`, ...) and roll each test back in a transaction, so auto-increment IDs keep counting. Assert on returned IDs, not on `1`.' },
        { k: 'tip', t: 'Test env overrides live in code: Go `tests/tests.go` (`laraveltest.Env`) and Rust `src/testing.rs` (`with_envs`), where Laravel uses `phpunit.xml`. Queue defaults to `sync` there too.' },
      ],
      docs: [
        { k: 'laravel', t: 'HTTP tests', u: 'https://laravel.com/php/docs/http-tests' },
        { k: 'lgo', t: 'Testing', u: 'https://laravel.com/go/docs/testing' },
        { k: 'lrust', t: 'Testing', u: 'https://laravel.com/rust/docs/testing' },
      ],
      tags: ['pest', 'phpunit', 'go test', 'cargo test', 'feature test', 'actingAs', 'postJson', 'RefreshDatabase', 'Queue::fake', 'assertJson'],
    },
    {
      id: 'deployment',
      title: 'Deployment',
      why: 'A Laravel PHP deploy ships source code to PHP-FPM or Octane, with Forge, Cloud or a script running Composer, caches and migrations. A Laravel for Go or Rust deploy ships **one compiled binary** that is the web server, queue worker, scheduler and CLI in one, next to `public/` and `storage/`.',
      code: {
        laravel: C`
          # Forge / your deploy script (Cloud runs the same build + deploy steps)
          composer install --no-dev --optimize-autoloader
          npm ci && npm run build
          php artisan migrate --force
          php artisan optimize               # cache config, routes, views, events

          # Optional: keep the app in memory instead of PHP-FPM
          php artisan octane:start --server=frankenphp --port=8000

          # Long-running processes (Forge daemons / supervisor)
          php artisan queue:work --tries=3
          php artisan queue:restart          # after every deploy

          # cron: * * * * * cd /var/www/blog && php artisan schedule:run
        `,
        lgo: C`
          # Build: assets first, then one binary (views + migrations embedded)
          npm ci && npm run build
          GOOS=linux GOARCH=amd64 go build -o app .

          # Ship: app + public/ + storage/ (+ bootstrap/ssr/ if SSR)
          ./app migrate --force
          SERVER_HOST=0.0.0.0 SERVER_PORT=8000 ./app   # serve, under systemd
          ./app queue:work                             # worker, under systemd
          ./app queue:restart                          # after replacing the binary

          # cron: * * * * * cd /srv/blog && ./app schedule:run >> /dev/null 2>&1

          # Laravel Cloud build:  npm ci && npm run build && go build -o app .
          # Laravel Cloud deploy: ./app migrate --force
        `,
        lrust: C`
          # Build a release binary (target/release/<package name>)
          cargo build --release
          npm ci && npm run build

          # Ship: binary + public/ + resources/views/ + storage/
          ./blog migrate --force
          SERVER_HOST=0.0.0.0 SERVER_PORT=8000 ./blog  # serve, under systemd
          ./blog queue:work                            # restart it on every deploy
          ./blog schedule:interrupt                    # only with sub-minute tasks

          # cron: * * * * * cd /srv/blog && ./blog schedule:run >> /dev/null 2>&1

          # Laravel Cloud build:  cargo build --release && npm ci && npm run build
          # Laravel Cloud deploy: blog migrate --force
        `,
      },
      notes: [
        { k: 'lgo', t: 'Cross-compile from a Mac with `GOOS`/`GOARCH`. Views and migrations are compiled into the binary, so only `public/`, `storage/` and optional `bootstrap/ssr/` travel with it. Trust your load balancer with `m.Proxies` in `bootstrap/app.go`.' },
        { k: 'lrust', t: 'Unlike Go, the Rust binary reads `resources/views/` at runtime, so ship that directory too. Always deploy a `--release` build; debug builds are far slower.' },
        { k: 'tip', t: 'Both servers shut down gracefully on `SIGTERM` (`SERVER_SHUTDOWN_TIMEOUT`, default 20 s), answer `/up` for health checks, and listen on `127.0.0.1:8000` until you set `SERVER_HOST=0.0.0.0`. There is no Octane step: the binary already stays in memory.' },
        { k: 'warn', t: 'Forge is not mentioned in the Go or Rust deployment guides as of v0.2. The documented paths are Laravel Cloud or your own process manager (systemd, containers), and broadcasting in production expects Cloud\'s managed Reverb.' },
      ],
      docs: [
        { k: 'laravel', t: 'Deployment', u: 'https://laravel.com/php/docs/deployment' },
        { k: 'lgo', t: 'Deployment', u: 'https://laravel.com/go/docs/deployment' },
        { k: 'lrust', t: 'Deployment', u: 'https://laravel.com/rust/docs/deployment' },
      ],
      tags: ['deploy', 'forge', 'cloud', 'octane', 'binary', 'go build', 'cargo build --release', 'systemd', 'migrate --force', 'queue:restart'],
    },
  ],
});
}
