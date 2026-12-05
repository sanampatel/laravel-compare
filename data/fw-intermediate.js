{ const C = PG.C;
PG.level('fw', {
  id: 'intermediate', order: 2, title: 'Framework intermediate',
  blurb: "Validation, the database, models, auth and the rest of a typical CRUD app. Laravel for Go and Laravel for Rust keep Laravel's vocabulary (form requests, Eloquent-style models, policies, factories, disks) but replace magic with types: input is a struct, relationships are typed fields that never lazy-load, and migrations only run forward.",
  docs: [
    { k: 'laravel', t: 'Validation', u: 'https://laravel.com/php/docs/validation' },
    { k: 'laravel', t: 'Eloquent ORM', u: 'https://laravel.com/php/docs/eloquent' },
    { k: 'laravel', t: 'Authorization', u: 'https://laravel.com/php/docs/authorization' },
    { k: 'lgo', t: 'Models guide', u: 'https://laravel.com/go/docs/models' },
    { k: 'lgo', t: 'Validation guide', u: 'https://laravel.com/go/docs/validation' },
    { k: 'lgo', t: 'API reference (go.laravel.com)', u: 'https://pkg.go.dev/go.laravel.com' },
    { k: 'lrust', t: 'Models guide', u: 'https://laravel.com/rust/docs/models' },
    { k: 'lrust', t: 'Validation guide', u: 'https://laravel.com/rust/docs/validation' },
    { k: 'lrust', t: 'API reference (laravel-rust)', u: 'https://docs.rs/laravel-rust' },
  ],
  topics: [
    {
      id: 'validation',
      title: 'Validation & form requests',
      why: "A Laravel form request is a class with `authorize()` and `rules()`. Both ports turn it into a typed input struct: Go attaches rules with a `Rules` method that points at each field, Rust puts rules in `#[validate(...)]` attributes. Failure behaves exactly like Laravel: redirect back with errors on web routes, a `422` JSON body on API routes.",
      code: {
        laravel: C`
          <?php
          class StorePostRequest extends FormRequest
          {
              public function authorize(): bool
              {
                  return $this->user() !== null;
              }

              public function rules(): array
              {
                  return [
                      'title' => ['required', 'max:255', 'unique:posts'],
                      'body'  => ['required'],
                  ];
              }
          }

          // PostController: invalid input never reaches this method body
          public function store(StorePostRequest $request)
          {
              $post = $request->user()->posts()->create($request->validated());

              return response()->json($post, 201);
          }
        `,
        lgo: C`
          type StorePost struct {
              Title string \`json:"title"\`
              Body  string \`json:"body"\`
          }

          func (StorePost) Authorize(r *web.Request) error {
              return auth.Authenticated(r) // = authorize(): logged-in users only
          }

          // Field pointers, not strings: a typo in a field name won't compile
          func (f *StorePost) Rules() validation.Rules {
              return validation.For(f,
                  rule.Field(&f.Title, rule.Required, rule.Max(255), model.Unique[models.Post]()),
                  rule.Field(&f.Body, rule.Required),
              )
          }

          func Store(r *web.Request) *web.Response {
              form, err := r.Validate[StorePost]()
              if err != nil {
                  return web.Fail(err) // redirect back (web) or 422 JSON (api)
              }
              post := models.Post{UserID: r.User[models.User]().ID, Title: form.Title, Body: &form.Body}
              if err := model.Create(r, &post); err != nil {
                  return web.Fail(err)
              }
              return web.Created(post)
          }
        `,
        lrust: C`
          use laravel::http::Created;
          use laravel::model::create;
          use laravel::prelude::*;

          use crate::models::{Post, User};

          // fills = Post: this struct is also the "fillable" list for Post
          #[laravel::input(fills = Post)]
          #[validate(authenticated)] // = authorize(); omit it and the handler won't compile
          pub struct StorePost {
              #[validate(required, max_length(255), unique(Post::title))]
              pub title: String,
              #[validate(required)]
              pub body: String,
          }

          // Valid<T> must be the last argument: it reads the body
          pub async fn store(
              Authenticated(user): Authenticated<User>,
              Valid(input): Valid<StorePost>,
          ) -> laravel::Result<Created<Post>> {
              let post = create!(Post { user: &user, ..input }).await?;

              Ok(Created(post)) // 201 + JSON, like web.Created
          }
        `,
      },
      notes: [
        { k: 'tip', t: 'The `422` body is the same shape in all three: `{"message": "The title field is required. (and 1 more error)", "errors": {"title": [...]}}`, so existing frontends keep working.' },
        { k: 'lgo', t: 'The Go field type is a rule too: an `int` field rejects `abc` with "must be an integer" before your rules run. Use `*string` for nullable fields and `validation.Sometimes[T]` for PATCH fields that may be left out.' },
        { k: 'lrust', t: '`Option<T>` is a nullable field and `Sometimes<T>` is "may be left out". Custom messages are inline: `required.message("Please enter your :attribute.")` plus `label = "email address"`.' },
        { k: 'laravel', t: 'There is no `$request->validate([...])` array form in the ports: validated input is always a struct, which replaces both inline validation and form request classes. For a one-off form, Go accepts an inline `var form struct{...}` with `r.ValidateInto(&form, rule.Field(...))`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Validation', u: 'https://laravel.com/php/docs/validation' },
        { k: 'lgo', t: 'Validation', u: 'https://laravel.com/go/docs/validation' },
        { k: 'lrust', t: 'Validation', u: 'https://laravel.com/rust/docs/validation' },
      ],
      tags: ['form request', 'rules', 'validate', 'Valid', '422', 'errors', 'unique', 'authorize'],
    },
    {
      id: 'database',
      title: 'Connections, raw SQL & transactions',
      why: "`DB::select` and `DB::transaction` map almost one to one. Go passes a `context.Context` (the request `r` in handlers) to every query, and a transaction is just a context that queries join. Rust binds variables written in `{braces}` inside `db::query!` and gives the transaction closure a handle `tx`.",
      code: {
        laravel: C`
          <?php
          use Illuminate\Support\Facades\DB;

          // ? placeholders are bound, never interpolated
          $users = DB::select('select id, name from users where active = ?', [true]);

          // a second connection defined in config/database.php
          $total = DB::connection('reporting')->scalar('select count(*) from posts');

          // commits on return, rolls back on any exception
          DB::transaction(function () use ($postId) {
              DB::update('update posts set published_at = now() where id = ?', [$postId]);
              DB::insert(
                  'insert into activity (post_id, action) values (?, ?)',
                  [$postId, 'published'],
              );
          });
        `,
        lgo: C`
          type userRow struct {
              ID   int64
              Name string
          }

          func ActiveUsers(ctx context.Context) ([]userRow, error) {
              return db.Select[userRow](ctx, "select id, name from users where active = ?", true)
          }

          func PostCount(ctx context.Context) (int64, error) {
              // named connection = a copy of ctx whose queries run elsewhere
              reporting := db.Connection(ctx, "reporting")
              return db.SelectOne[int64](reporting, "select count(*) from posts")
          }

          func Publish(ctx context.Context, postID int64) error {
              // commits on nil, rolls back on an error or a panic
              return db.Transaction(ctx, func(ctx context.Context) error {
                  if _, err := db.Exec(ctx, "update posts set published_at = now() where id = ?", postID); err != nil {
                      return err
                  }
                  _, err := db.Exec(ctx, "insert into activity (post_id, action) values (?, ?)", postID, "published")
                  return err
              })
          }
        `,
        lrust: C`
          use laravel::db;

          #[derive(Debug, db::FromRow)]
          struct UserRow {
              id: i64,
              name: String,
          }

          let active = true;
          let users = db::query!("SELECT id, name FROM users WHERE active = {active}")
              .select_as::<UserRow>()
              .await?;

          let reporting = db::connection("reporting")?;
          let total = db::query!(reporting, "SELECT COUNT(*) FROM posts")
              .scalar::<i64>() // Option<i64>: None when there is no row
              .await?
              .unwrap_or(0);

          // commits on Ok, rolls back on Err
          let post_id = 42_i64;
          db::transaction(async |tx| {
              db::query!(tx, "UPDATE posts SET published_at = NOW() WHERE id = {post_id}")
                  .update()
                  .await?;
              db::query!(tx, "INSERT INTO activity (post_id, action) VALUES ({post_id}, 'published')")
                  .insert()
                  .await?;
              Ok(())
          })
          .await?;
        `,
      },
      notes: [
        { k: 'lgo', t: 'Configure with `DATABASE_URL` (the scheme picks the driver). Extra connections go in `cfg.Database.Connections` in your `configure` function. A missing row from `db.SelectOne` is a `*db.NotFoundError`, which `web.Fail` turns into a `404`.' },
        { k: 'lrust', t: "Drivers are Cargo features on `laravel-rust` (`database-postgres`, `database-mysql`, `database-sqlite`); extra connections are added in `src/config/database.rs`. It's built on SQLx." },
        { k: 'warn', t: "Rust's `db::query!` is **not** `sqlx::query!`: it does not check SQL against your schema at compile time, so a misspelled column fails at run time, like PHP." },
        { k: 'tip', t: 'Lists need a helper in Go: `where role in (?)` with `db.In(roles)`. A bare slice binds as one value and most drivers reject it.' },
      ],
      docs: [
        { k: 'laravel', t: 'Database: getting started', u: 'https://laravel.com/php/docs/database' },
        { k: 'lgo', t: 'Database', u: 'https://laravel.com/go/docs/database' },
        { k: 'lrust', t: 'Database', u: 'https://laravel.com/rust/docs/database' },
      ],
      tags: ['DB::select', 'transaction', 'connection', 'raw sql', 'db.Exec', 'db::query!', 'DATABASE_URL'],
    },
    {
      id: 'query-builder',
      title: 'Query builder',
      why: "`DB::table()` becomes `db.Table()` in Go and `db::table()` in Rust, with the same clause names. The differences are in how you say the row type (Go: `Get[T]`, Rust: a `FromRow` struct) and how you write conditions (Rust builds them from `col(...)` expressions joined with `&` and `|`).",
      code: {
        laravel: C`
          <?php
          $authors = DB::table('posts as p')
              ->join('users as u', 'u.id', '=', 'p.user_id')
              ->select('u.name')
              ->selectRaw('count(*) as posts')
              ->whereNotNull('p.published_at')
              ->groupBy('u.name')
              ->havingRaw('count(*) > ?', [5])
              ->orderBy('u.name')
              ->limit(10)
              ->get();

          $id = DB::table('posts')->insertGetId([
              'user_id' => 1,
              'title' => 'Hello',
          ]);

          DB::table('posts')->where('votes', '<', 0)->delete();
        `,
        lgo: C`
          type authorCount struct {
              Name  string
              Posts int64
          }

          authors, err := db.Table("posts as p").
              Join("users as u", "u.id", "=", "p.user_id").
              Select("u.name").
              SelectRaw("count(*) as posts").
              WhereNotNull("p.published_at").
              GroupBy("u.name").
              Having("count(*)", ">", 5).
              OrderBy("u.name").
              Limit(10).
              Get[authorCount](ctx) // nothing runs until a method takes ctx

          id, err := db.Table("posts").InsertGetID(ctx, db.Values{
              "user_id": 1,
              "title":   "Hello",
          })

          _, err = db.Table("posts").WhereLt("votes", 0).Delete(ctx)
        `,
        lrust: C`
          use laravel::db::{self, col, values};

          #[derive(db::FromRow, Serialize)]
          struct AuthorCount {
              name: String,
              posts: i64,
          }

          let authors: Vec<AuthorCount> = db::table("posts as p")
              .join("users as u", col("u.id").eq(col("p.user_id")))
              .select(("u.name", col("*").count().alias("posts")))
              .filter(col("p.published_at").is_not_null())
              .group_by(["u.name"])
              .having(col("*").count().gt(5))
              .order_by("u.name")
              .limit(10)
              .get()
              .await?;

          let id = db::table("posts")
              .insert_get_id(values! { user_id: 1, title: "Hello" }, "id")
              .await?;

          db::table("posts").filter(col("votes").lt(0)).delete().await?;
        `,
      },
      notes: [
        { k: 'lgo', t: 'Each clause returns a **new** query, so you may keep a base query in a variable and branch from it. `where` with an operator is split into named methods: `WhereEq`, `WhereGt`, `WhereLt`, `WhereNull`...' },
        { k: 'lrust', t: 'A query only runs when awaited, and running it only borrows it, so `q.count().await?` then `q.get().await?` works. `first`/`find` return `Option<T>`; add `.or_abort(404)?` for `firstOrFail` behaviour.' },
        { k: 'warn', t: "Column names are quoted, so `Select(\"count(*)\")` reads a column literally named `count(*)`: use `SelectRaw` (Go) or `col(\"*\").count()` (Rust) for expressions. Never pass user input as a column name without an allowlist." },
      ],
      docs: [
        { k: 'laravel', t: 'Query builder', u: 'https://laravel.com/php/docs/queries' },
        { k: 'lgo', t: 'Query builder', u: 'https://laravel.com/go/docs/queries' },
        { k: 'lrust', t: 'Query builder', u: 'https://laravel.com/rust/docs/queries' },
      ],
      tags: ['DB::table', 'join', 'groupBy', 'having', 'insertGetId', 'db.Table', 'db::table', 'col'],
    },
    {
      id: 'models',
      title: 'Models, casts & mass assignment',
      why: "An Eloquent model reads its columns from the database at run time. In both ports the model is a plain struct whose field types *are* the casts (nullable = pointer or `Option`), and mass assignment protection comes from copying only declared fields: an explicit struct literal in Go, a `fills = Post` input struct in Rust.",
      code: {
        laravel: C`
          <?php
          namespace App\Models;

          use Illuminate\Database\Eloquent\Attributes\Fillable;
          use Illuminate\Database\Eloquent\Attributes\Hidden;
          use Illuminate\Database\Eloquent\Model;

          #[Fillable(['title', 'body', 'status'])]
          #[Hidden(['internal_notes'])]
          class Post extends Model
          {
              protected function casts(): array
              {
                  return [
                      'status' => PostStatus::class,   // backed enum
                      'meta' => 'array',               // JSON column
                      'published_at' => 'datetime',
                  ];
              }
          }

          $post = Post::create($request->validated());  // only Fillable keys
          $post->update(['title' => 'New title']);
          $post = Post::findOrFail($id);                 // 404 if missing
        `,
        lgo: C`
          type Status string // a named string type is an enum column

          const (
              Draft     Status = "draft"
              Published Status = "published"
          )

          type Post struct {
              ID            int64             \`json:"id"\`
              UserID        int64             \`json:"user_id"\`
              Title         string            \`json:"title"\`
              Status        Status            \`json:"status" db:",default"\` // DB default applies when zero
              Meta          db.JSON[[]string] \`json:"meta"\`                 // 'array' cast
              PublishedAt   *time.Time        \`json:"published_at"\`         // nullable datetime
              InternalNotes *string           \`json:"-"\`                    // $hidden
              CreatedAt     time.Time         \`json:"created_at"\`
              UpdatedAt     time.Time         \`json:"updated_at"\`
          }

          // No $fillable: copy the allowed fields from a validated form yourself
          post := models.Post{UserID: user.ID, Title: form.Title}
          err := model.Create(r, &post) // fills ID, timestamps, defaults
          err = model.Update(r, &post, db.Values{"title": "New title"})
          post, err = model.Find[models.Post](r, id) // *db.NotFoundError -> 404
        `,
        lrust: C`
          #[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
          #[serde(rename_all = "snake_case")]
          pub enum Status { Draft, Published } // stored as "draft" / "published"

          #[model] // derives Clone, Debug, Serialize; table = "posts"
          pub struct Post {
              pub id: i64,
              pub user_id: i64,
              pub title: String,
              #[default]
              pub status: Status,                     // DB default when omitted
              pub meta: Option<serde_json::Value>,    // JSON column
              pub published_at: Option<Timestamp>,    // nullable datetime
              #[serde(skip)]
              pub internal_notes: Option<String>,     // $hidden
              pub created_at: Timestamp,
              pub updated_at: Timestamp,
          }

          // $fillable = a fill struct: only its fields can be written from input
          #[laravel::input(fills = Post)]
          #[validate(authenticated)]
          pub struct NewPost { #[validate(required)] pub title: String }

          let mut post = create!(Post { user_id: user.id, ..input }).await?;
          update!(post { title: "New title" }).await?;
          let post = Post::find_or_fail(id).await?; // 404 if missing
        `,
      },
      notes: [
        { k: 'laravel', t: 'Laravel 13 prefers PHP attributes (`#[Fillable]`, `#[Hidden]`, `#[Table]`) over the old `$fillable`/`$hidden` properties; `casts()` is still a method.' },
        { k: 'lgo', t: 'Table and column names follow Laravel conventions (`Post` is `posts`, `UserID` is `user_id`); override with a `TableName()` method or a `db:"is_admin"` tag. Never validate a request straight into a model struct, or a client could set `is_admin`.' },
        { k: 'lrust', t: '`#[model]` checks column names and value types at compile time: `Post::user_id.eq("x")` will not compile. Secrets like `PasswordHash` and `Encrypted<T>` refuse to compile unless marked `#[serde(skip)]`.' },
        { k: 'tip', t: 'Both ports only write what changed: `model.Update` / `update!` skip the query, hooks and events when no value differs; when something does change, `updated_at` is refreshed too.' },
      ],
      docs: [
        { k: 'laravel', t: 'Eloquent: getting started', u: 'https://laravel.com/php/docs/eloquent' },
        { k: 'lgo', t: 'Models', u: 'https://laravel.com/go/docs/models' },
        { k: 'lrust', t: 'Models', u: 'https://laravel.com/rust/docs/models' },
      ],
      tags: ['eloquent', 'model', 'casts', 'fillable', 'hidden', 'mass assignment', 'create!', 'update!', 'fill struct', 'enum'],
    },
    {
      id: 'relationships',
      title: 'Relationships & eager loading',
      why: "Eloquent relationships are methods that lazy-load on first access (hello, N+1). In both ports a relationship is a tagged struct field that is **never** lazy-loaded: you ask for it up front with `With`/`with`, or query it explicitly. Go names relationships with strings, Rust with typed descriptors like `Post::user`.",
      code: {
        laravel: C`
          <?php
          class Post extends Model
          {
              public function user(): BelongsTo
              {
                  return $this->belongsTo(User::class);
              }

              public function comments(): HasMany
              {
                  return $this->hasMany(Comment::class);
              }
          }

          // 4 queries total instead of 1 + N + N + N
          $posts = Post::with(['user', 'comments.user'])->latest()->get();

          foreach ($posts as $post) {
              echo "{$post->title} by {$post->user->name} ({$post->comments->count()})";
          }

          $post->comments()->create(['body' => 'First!', 'user_id' => $user->id]);
        `,
        lgo: C`
          type Post struct {
              ID     int64  \`json:"id"\`
              UserID int64  \`json:"user_id"\`
              Title  string \`json:"title"\`

              User     *User     \`json:"user,omitzero" model:"belongs_to"\`
              Comments []Comment \`json:"comments,omitzero" model:"has_many"\`
          }

          // relationship names are the fields in snake_case; dots nest
          posts, err := model.Query[models.Post]().
              With("user", "comments.user").
              Latest("created_at").
              Get(r)
          if err != nil {
              return web.Fail(err)
          }
          for _, post := range posts {
              fmt.Println(post.Title, "by", post.User.Name, len(post.Comments))
          }

          // sets post_id for you, like $post->comments()->create()
          comment := models.Comment{Body: "First!", UserID: user.ID}
          err = model.CreateRelated(r, &posts[0], "comments", &comment)
        `,
        lrust: C`
          use laravel::model::{BelongsTo, HasMany, create, model};

          #[model]
          pub struct Post {
              pub id: i64,
              pub user_id: i64,
              pub title: String,
              #[belongs_to]
              pub user: BelongsTo<User>,
              #[has_many]
              pub comments: HasMany<Comment>,
          }

          let posts = Post::query()
              .with((Post::user, Post::comments.with(Comment::user)))
              .order_by(Post::id.desc())
              .get()
              .await?;

          for post in &posts {
              println!("{} by {} ({})", post.title, post.user.name, post.comments.len());
          }

          let post = &posts[0];
          create!(post.comments() { body: "First!", user: &user }).await?;
        `,
      },
      notes: [
        { k: 'lgo', t: 'A misspelled name like `With("coments")` panics with the list of real relationships. Use `model.Load(r, &user, "posts")` for an already-loaded model and `model.Related[models.Post](&user, "posts")` to query one.' },
        { k: 'lrust', t: 'Use `BelongsTo<Option<User>>` / `HasOne<Option<Profile>>` when the related row may not exist; a non-optional relationship errors if it is missing. `post.user.is_loaded()` and `try_loaded()` avoid panics on unloaded fields.' },
        { k: 'tip', t: 'Counts work like `withCount`: Go `WithCount("comments")` fills a `CommentsCount` field, Rust `.with_count(Post::comments)` is read with `post.comments.count()`.' },
        { k: 'warn', t: 'Unloaded relationship fields are left out of JSON (`omitzero` in Go, automatic in Rust), so forgetting `With` gives a missing key, not a lazy query.' },
      ],
      docs: [
        { k: 'laravel', t: 'Eloquent relationships', u: 'https://laravel.com/php/docs/eloquent-relationships' },
        { k: 'lgo', t: 'Model relationships', u: 'https://laravel.com/go/docs/model-relationships' },
        { k: 'lrust', t: 'Model relationships', u: 'https://laravel.com/rust/docs/model-relationships' },
      ],
      tags: ['hasMany', 'belongsTo', 'with', 'eager loading', 'N+1', 'withCount', 'load', 'has_many', 'belongs_to'],
    },
    {
      id: 'migrations',
      title: 'Migrations & schema builder',
      why: "The Blueprint API is nearly identical (`foreignId()->constrained()` becomes `ForeignID().Constrained()` / `foreign_id().constrained()`). The big change: both ports' migrations are **forward-only** functions with no `down()` and no `migrate:rollback`, and they compile into the binary so production runs them without source files.",
      code: {
        laravel: C`
          <?php
          // php artisan make:migration create_comments_table
          return new class extends Migration
          {
              public function up(): void
              {
                  Schema::create('comments', function (Blueprint $table) {
                      $table->id();
                      $table->foreignId('post_id')->constrained()->cascadeOnDelete();
                      $table->foreignId('user_id')->constrained();
                      $table->text('body');
                      $table->boolean('approved')->default(false);
                      $table->timestamps();
                  });
              }

              public function down(): void
              {
                  Schema::dropIfExists('comments');
              }
          };

          // php artisan migrate | migrate:rollback | migrate:fresh --seed
        `,
        lgo: C`
          // laravel make:migration create_comments_table
          // database/migrations/2026_12_01_090000_create_comments_table.go
          package migrations

          import (
              "context"

              "go.laravel.com/schema"
          )

          func createCommentsTable(ctx context.Context) error {
              return schema.Create(ctx, "comments", func(table *schema.Blueprint) {
                  table.ID()
                  table.ForeignID("post_id").Constrained().CascadeOnDelete()
                  table.ForeignID("user_id").Constrained()
                  table.Text("body")
                  table.Boolean("approved").Default(false)
                  table.Timestamps()
              })
          }

          // make:migration also appends it to All in database/migrations/migrations.go:
          // {Name: "2026_12_01_090000_create_comments_table", Run: createCommentsTable},
          // laravel migrate | migrate:status | migrate:fresh --seed  (no rollback)
        `,
        lrust: C`
          // laravel make:migration create_comments_table
          // database/migrations/2026_12_01_090000_create_comments_table.rs
          use laravel::db::AnyTransaction;

          pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
              tx.schema()
                  .create("comments", |table| {
                      table.id();
                      table.foreign_id("post_id").constrained().cascade_on_delete();
                      table.foreign_id("user_id").constrained();
                      table.text("body");
                      table.boolean("approved").default(false);
                      table.timestamps();
                  })
                  .await
          }

          // src/app.rs embeds every file in the folder at compile time:
          // laravel::db::migrations!(fn migrations = "database/migrations");
          // laravel migrate | migrate:status | migrate:fresh --seed  (no rollback)
        `,
      },
      notes: [
        { k: 'warn', t: 'No `down()` in either port. To undo a change in production, write a **new** migration (for example one that drops the column). Never edit or rename a migration that has run: an edited one will not re-run and a renamed one runs twice.' },
        { k: 'lgo', t: 'Go cannot discover functions in a folder at run time, so migrations are listed in `All` (`make:migration` does it). Set `NoTransaction: true` on an entry for statements like a concurrent index build.' },
        { k: 'lrust', t: 'Take `&AnyConnection` instead of `&mut AnyTransaction` to run a migration outside a transaction. Call `tx.schema()` again for each extra statement; each one runs when awaited.' },
        { k: 'tip', t: 'Each migration plus its `migrations` row runs in one transaction, so a failure on PostgreSQL or SQLite leaves nothing half-applied (MySQL still commits on DDL).' },
      ],
      docs: [
        { k: 'laravel', t: 'Migrations', u: 'https://laravel.com/php/docs/migrations' },
        { k: 'lgo', t: 'Migrations', u: 'https://laravel.com/go/docs/migrations' },
        { k: 'lrust', t: 'Migrations', u: 'https://laravel.com/rust/docs/migrations' },
      ],
      tags: ['migration', 'schema', 'blueprint', 'make:migration', 'migrate', 'rollback', 'foreignId'],
    },
    {
      id: 'seeding-factories',
      title: 'Seeders & model factories',
      why: "Factories and seeders do the same job as in Laravel. In Go a factory is a package variable built with `factory.New` and states are plain functions; in Rust a factory is a `#[factory(Post)]` struct next to the model whose `definition` is a `create!` expression, so a new required column breaks the factory at compile time.",
      code: {
        laravel: C`
          <?php
          class PostFactory extends Factory
          {
              public function definition(): array
              {
                  return [
                      'user_id' => User::factory(),
                      'title' => fake()->sentence(),
                      'body' => fake()->paragraph(),
                  ];
              }

              public function published(): static
              {
                  return $this->state(fn () => ['published_at' => now()->subDay()]);
              }
          }

          // database/seeders/DatabaseSeeder.php
          public function run(): void
          {
              User::factory()
                  ->count(10)
                  ->has(Post::factory()->published()->count(5))
                  ->create();
          }
        `,
        lgo: C`
          // database/factories/post.go
          var Post = factory.New(func(fake *factory.Faker) models.Post {
              return models.Post{Title: fake.Sentence()}
          }).For("user", User) // each post gets its own user unless you pass one

          // a state is any func(*Faker, *Model)
          func Published(fake *factory.Faker, post *models.Post) {
              post.PublishedAt = new(fake.Now().AddDate(0, 0, -1)) // Go 1.26 new(expr)
          }

          // database/seeders/posts.go
          func posts(ctx context.Context) error {
              published := factories.Post.State(factories.Published)
              _, err := factories.User.Has("posts", 5, published).CreateMany(ctx, 10)
              return err
          }

          // database/seeders/seeders.go: listed explicitly, run in order
          var All = []laravel.Seeder{
              {Name: "posts", Run: posts},
          }

          // laravel db:seed | laravel db:seed posts
        `,
        lrust: C`
          // src/models/post.rs, right below the model
          #[factory(Post)]
          pub struct PostFactory;

          impl PostFactory {
              fn definition(fake: &mut Faker) -> impl IntoCreate<Post> {
                  create!(Post {
                      user: User::factory(),
                      title: fake.sentence(),
                      body: fake.paragraph(),
                  })
              }

              pub fn published(self) -> Self {
                  self.state(|post, _| post.published_at(laravel::now()))
              }
          }

          // database/seeders/mod.rs: #[seeder] functions are discovered
          #[seeder(default, without_events)] // = use WithoutModelEvents
          pub async fn database() -> laravel::Result<()> {
              User::factory()
                  .count(10)
                  .has(User::posts, Post::factory().published().count(5))
                  .create()
                  .await?;
              Ok(())
          }
        `,
      },
      notes: [
        { k: 'lgo', t: 'In tests use the client: `client.Create(factories.User)`, `client.CreateMany(3, factories.Post.For("user", user))`. In seeders call the factory\'s own `Create`/`CreateMany(ctx, n)`, which return an error.' },
        { k: 'lrust', t: '`has(User::posts, Comment::factory())` is a compile error because the factory type must match the relationship. Call other seeders as plain async functions: `roles().await?;`.' },
        { k: 'tip', t: 'Both ports wrap the whole `db:seed` run in one transaction, and `migrate:fresh --seed` works as in Laravel. Use `InsertMany` (Go) or `.insert()` (Rust) for thousands of rows you do not need back.' },
      ],
      docs: [
        { k: 'laravel', t: 'Eloquent factories', u: 'https://laravel.com/php/docs/eloquent-factories' },
        { k: 'lgo', t: 'Model factories', u: 'https://laravel.com/go/docs/factories' },
        { k: 'lrust', t: 'Model factories', u: 'https://laravel.com/rust/docs/factories' },
      ],
      tags: ['factory', 'seeder', 'db:seed', 'faker', 'state', 'has', 'for', 'DatabaseSeeder'],
    },
    {
      id: 'pagination',
      title: 'Pagination',
      why: "`->paginate(15)` works the same way everywhere and produces **the same JSON** (`data`, `current_page`, `last_page`, `links`, ...). Go is explicit about where the page number comes from (`r.Page(15)` reads `?page=`); Rust reads it from the current request for you.",
      code: {
        laravel: C`
          <?php
          public function index()
          {
              $posts = Post::with('user')
                  ->whereNotNull('published_at')
                  ->latest('published_at')
                  ->paginate(15); // reads ?page= from the request

              return $posts; // {"data": [...], "current_page": 1, "links": [...], ...}
          }

          // cheaper variants
          Post::latest()->simplePaginate(15);  // no count query
          Post::latest()->cursorPaginate(15);  // ?cursor=, no offset

          $posts->items();
          $posts->total();
          $posts->nextPageUrl();
        `,
        lgo: C`
          func Index(r *web.Request) *web.Response {
              posts, err := model.Query[models.Post]().
                  With("user").
                  WhereNotNull("published_at").
                  Latest("published_at").
                  Paginate(r, r.Page(15)) // r.Page reads ?page= (or ?cursor=)
              if err != nil {
                  return web.Fail(err)
              }

              return web.JSON(posts) // same keys as Laravel's paginator JSON
          }

          // cheaper variants
          // SimplePaginate(r, r.Page(15)), CursorPaginate(r, r.Page(15))

          // posts.Items(), posts.Total(), posts.NextPageURL()
          // posts.Map(func(p models.Post) PostSummary { ... }) keeps the links
        `,
        lrust: C`
          use laravel::pagination::Paginator;
          use laravel::prelude::*;

          use crate::models::Post;

          pub async fn index() -> laravel::Result<Json<Paginator<Post>>> {
              let posts = Post::query()
                  .with(Post::user)
                  .filter(Post::published_at.is_not_null())
                  .order_by(Post::published_at.desc())
                  .paginate(15) // page comes from ?page= automatically
                  .await?;

              Ok(Json(posts))
          }

          // cheaper variants: .simple_paginate(15), .cursor_paginate(15)
          // posts.items(), posts.total(), posts.next_page_url()
          // .map(|post| PostSummary { id: post.id, title: post.title })
        `,
      },
      notes: [
        { k: 'tip', t: 'Always order a paginated query so rows stay on the same page between requests. Cursor pagination needs a unique order (add `id` as a tie-breaker).' },
        { k: 'lgo', t: 'Table queries need the row type: `db.Table("subscribers").OrderBy("email").Paginate[Subscriber](r, r.Page(15))`. Model queries do not.' },
        { k: 'lrust', t: 'The handler return type names the paginator (`Json<Paginator<Post>>`), so `simple_paginate` returns a `SimplePaginator` and `cursor_paginate` a `CursorPaginator`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Pagination', u: 'https://laravel.com/php/docs/pagination' },
        { k: 'lgo', t: 'Pagination', u: 'https://laravel.com/go/docs/pagination' },
        { k: 'lrust', t: 'Pagination', u: 'https://laravel.com/rust/docs/pagination' },
      ],
      tags: ['paginate', 'simplePaginate', 'cursorPaginate', 'page', 'Paginator', 'links'],
    },
    {
      id: 'authentication',
      title: 'Authentication: login, guards & tokens',
      why: "All three ship session auth with \"remember me\", and let you write your own login form. `Auth::attempt` becomes `auth.Attempt` (Go) or `auth.attempt` on an `Auth<User>` extractor (Rust), and a wrong password comes back as a normal validation error on `email`. Neither port includes Sanctum: API tokens are a request guard you write.",
      code: {
        laravel: C`
          <?php
          // routes/web.php
          Route::post('/login', [SessionController::class, 'store'])->middleware('guest');
          Route::middleware('auth')->get('/dashboard', DashboardController::class)
              ->name('dashboard');

          // SessionController
          public function store(Request $request)
          {
              $credentials = $request->validate([
                  'email' => ['required', 'email'],
                  'password' => ['required'],
              ]);

              if (! Auth::attempt($credentials, $request->boolean('remember'))) {
                  throw ValidationException::withMessages([
                      'email' => 'These credentials do not match our records.',
                  ]);
              }

              $request->session()->regenerate();

              return redirect()->intended(route('dashboard'));
          }
          // Auth::user(), Auth::logout(); API tokens: Sanctum + auth:sanctum
        `,
        lgo: C`
          type Login struct {
              Email    string \`json:"email" transform:"lowercase"\`
              Password string \`json:"password"\`
              Remember bool   \`json:"remember"\`
          }

          func (f *Login) Rules() validation.Rules {
              return validation.For(f,
                  rule.Field(&f.Email, rule.Required, rule.Email),
                  rule.Field(&f.Password, rule.Required),
              )
          }

          func Store(r *web.Request) *web.Response {
              form, err := r.Validate[Login]()
              if err != nil {
                  return web.Fail(err)
              }
              // wrong password = 422 / redirect with an error on "email";
              // success regenerates the session ID
              if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
                  return web.Fail(err)
              }
              return auth.RedirectIntendedRoute("dashboard")
          }

          // routes: route.Middleware(auth.Authenticate{}).Group(...)
          // handlers: user := r.User[models.User]()    logout: auth.Logout(r)
        `,
        lrust: C`
          use laravel::auth::Auth;
          use laravel::hash::Password;
          use laravel::prelude::*;

          #[laravel::input]
          #[validate(anyone)]
          pub struct Login {
              #[transform(lowercase)]
              #[validate(required, email)]
              email: String,
              #[validate(required)]
              password: Password, // never Debug-printed into logs
              #[serde(default)]
              remember: bool,
          }

          pub async fn login(auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Redirect> {
              // wrong password = validation error on "email"
              auth.attempt(&form.email, &form.password).remember(form.remember).await?;

              Ok(Redirect::intended(dashboard::show, ()))
          }

          // routes: route.middleware(Authenticate).group(|route| { ... });
          // handlers: Authenticated(user): Authenticated<User>    logout: auth.logout().await?
        `,
      },
      notes: [
        { k: 'lgo', t: 'The session guard is the `auth.Session[models.User]{}` middleware appended to the `web` group in `bootstrap/app.go`. For bearer tokens write `func(r *web.Request) (*models.User, error)` and protect routes with `auth.Via(apitokens.User)`.' },
        { k: 'lrust', t: 'Your `User` derives `Authenticatable`. For bearer tokens implement `RequestGuard` on a `#[singleton]` service and use `Authenticate::via::<ApiTokens>()`; `Authenticated<User>` then works on those routes too.' },
        { k: 'warn', t: 'There is no Sanctum, Fortify or Breeze-style package in v0.2: token issuing and storage is your code. The docs recommend storing a SHA-256 hash of each token, not the token.' },
        { k: 'tip', t: 'Guest redirects need a route **named** `login` in Go; in Rust you mark the login page so `Authenticate` knows where to send guests. JSON requests get a `401` instead.' },
      ],
      docs: [
        { k: 'laravel', t: 'Authentication', u: 'https://laravel.com/php/docs/authentication' },
        { k: 'lgo', t: 'Authentication', u: 'https://laravel.com/go/docs/authentication' },
        { k: 'lrust', t: 'Authentication', u: 'https://laravel.com/rust/docs/authentication' },
      ],
      tags: ['Auth::attempt', 'login', 'logout', 'guard', 'remember me', 'token', 'bearer', 'sanctum', 'Authenticated'],
    },
    {
      id: 'authorization',
      title: 'Authorization: gates & policies',
      why: "Laravel looks up a policy method by string (`'update'`). The ports pass the ability itself, so a typo or a wrong model type is a compile error. Go abilities are functions returning `auth.Ability`; Rust policies are an `impl` block marked `#[policy]`. There is no separate `Gate::define`: an ability without a record plays that role.",
      code: {
        laravel: C`
          <?php
          class PostPolicy // auto-discovered for Post
          {
              public function update(User $user, Post $post): bool
              {
                  return $user->id === $post->user_id;
              }

              public function delete(User $user, Post $post): Response
              {
                  return $user->id === $post->user_id
                      ? Response::allow()
                      : Response::deny('You do not own this post.');
              }
          }

          // a gate: an ability with no model
          Gate::define('view-admin', fn (User $user) => $user->is_admin);

          // in a controller
          Gate::authorize('update', $post);               // 403 if denied
          $canDelete = $request->user()->can('delete', $post);
        `,
        lgo: C`
          // policies/post.go: plain functions, nothing to register
          func UpdatePost(post *models.Post) auth.Ability[models.User] {
              return func(_ context.Context, user *models.User) error {
                  return auth.Allow(user.ID == post.UserID)
              }
          }

          func DeletePost(post *models.Post) auth.Ability[models.User] {
              return func(_ context.Context, user *models.User) error {
                  if user.ID != post.UserID {
                      return auth.Deny("You do not own this post.")
                  }
                  return nil
              }
          }

          // instead of Gate::define: an ability that takes no record
          func ViewAdmin() auth.Ability[models.User] {
              return func(_ context.Context, user *models.User) error {
                  return auth.Allow(user.IsAdmin)
              }
          }

          // in a handler
          if err := auth.Authorize(r, policies.UpdatePost(&post)); err != nil {
              return web.Fail(err) // 403 with the denial message
          }
          canDelete, err := auth.Can(r, policies.DeletePost(&post))
        `,
        lrust: C`
          use laravel::auth::{Access, policy};

          pub struct PostPolicy;

          #[policy]
          impl PostPolicy {
              pub fn update(user: &User, post: &Post) -> bool {
                  user.id == post.user_id
              }

              pub fn delete(user: &User, post: &Post) -> Access {
                  if user.id == post.user_id {
                      Access::allow()
                  } else {
                      Access::deny("You do not own this post.")
                  }
              }
          }

          pub async fn edit(user: Authenticated<User>, post: Post) -> laravel::Result<Json<Post>> {
              user.authorize(PostPolicy::update, &post).await?; // 403 via ?
              let _can_delete = user.can(PostPolicy::delete, &post).await?;

              Ok(Json(post))
          }
          // no-record ability: user.authorize(PostPolicy::create, ()).await?
        `,
      },
      notes: [
        { k: 'tip', t: 'Hide existence with a 404 instead of a 403: `auth.DenyAsNotFound()` in Go, `Access::deny_as_not_found()` in Rust (like `Response::denyAsNotFound()`).' },
        { k: 'lgo', t: 'Guests are denied before an `auth.Ability` runs. Return `auth.GuestAbility[models.User]` to decide for guests yourself (the user is then `nil`). For Laravel\'s `before()`, wrap abilities in an `orAdmin(...)` helper.' },
        { k: 'lrust', t: 'Form inputs can authorize via a policy: `#[validate(authorize(PostPolicy::update, route("post")))]`, the Rust version of `FormRequest::authorize()`. Policy methods may be `async` and return `laravel::Result<Access>` when they need the database.' },
        { k: 'warn', t: 'Neither port documents a `can:` route middleware or a string-keyed `Gate` facade in v0.2: call `Authorize`/`authorize` in the handler or the input type.' },
      ],
      docs: [
        { k: 'laravel', t: 'Authorization', u: 'https://laravel.com/php/docs/authorization' },
        { k: 'lgo', t: 'Authorization', u: 'https://laravel.com/go/docs/authorization' },
        { k: 'lrust', t: 'Authorization', u: 'https://laravel.com/rust/docs/authorization' },
      ],
      tags: ['gate', 'policy', 'can', 'authorize', '403', 'Access', 'auth.Ability', 'deny'],
    },
    {
      id: 'sessions-csrf', excerpt: ['lgo'], // file tree / config excerpts: skipped by scripts/check-snippets.mjs
      title: 'Sessions, cookies & CSRF',
      why: "Same model as Laravel: the `web` group starts a session, encrypts cookies and checks CSRF tokens; the `api` group does none of that. Go reads typed values with `Value[T]`, Rust deserializes into whatever type you annotate. CSRF in all three first trusts the browser's `Sec-Fetch-Site` header, then falls back to the `_token` / `X-XSRF-TOKEN`.",
      code: {
        laravel: C`
          <?php
          public function update(Request $request)
          {
              $theme = $request->session()->get('theme', 'light');
              $request->session()->put('theme', 'dark');

              return redirect('/settings')
                  ->with('status', 'Theme saved!')                     // flash
                  ->withCookie(cookie('theme', 'dark', 60 * 24 * 30)); // minutes
          }

          $theme = $request->cookie('theme'); // decrypted on web routes

          // CSRF: PreventRequestForgery is in the web group
          // Blade: <form method="POST"> @csrf ... </form>

          // bootstrap/app.php
          ->withMiddleware(function (Middleware $middleware): void {
              $middleware->preventRequestForgery(except: ['stripe/*']);
          })
        `,
        lgo: C`
          func Show(r *web.Request) *web.Response {
              theme, ok := r.Session().Value[string]("theme") // typed read
              if !ok {
                  theme = "light"
              }
              if c, err := r.Cookie("theme"); err == nil { // decrypted on web routes
                  theme = c.Value
              }
              return web.Text("Theme: " + theme)
          }

          func Update(r *web.Request) *web.Response {
              r.Session().Put("theme", "dark")
              r.Session().Flash("status", "Theme saved!")

              return web.Redirect("/settings").
                  WithCookie(cookie.New("theme", "dark", 30*24*time.Hour))
          }

          // CSRF: ValidateCSRFToken is in the web group; templates use {{csrfField}}
          // bootstrap/app.go
          Middleware: func(m *laravel.Middleware, cfg *config.Config) {
              m.Replace(middleware.ValidateCSRFToken{Except: []string{"stripe/*"}})
          },
        `,
        lrust: C`
          use laravel::cookie::Cookie;
          use laravel::prelude::*;

          pub async fn show(request: Request) -> laravel::Result<String> {
              let session = request.session()?;
              let theme: Option<String> = request.cookie("theme") // decrypted on web routes
                  .or_else(|| session.get("theme"));
              Ok(format!("Theme: {}", theme.as_deref().unwrap_or("light")))
          }

          pub async fn update(session: Session) -> Redirect {
              session.put("theme", "dark");
              session.flash("status", "Theme saved!");

              Redirect::to("/settings")
                  .with_cookie(Cookie::new("theme", "dark").max_age(30.days()))
          }

          // CSRF: PreventRequestForgery is in the web group; templates use {{ csrf_field() }}
          // src/app.rs
          .with_middleware(|middleware, _| {
              middleware.replace(PreventRequestForgery::new().except(["stripe/*"]));
          })
        `,
      },
      notes: [
        { k: 'tip', t: 'Same env vars as Laravel: `SESSION_DRIVER` (`database`, `redis`, `file`, `cookie`, `memory`), `SESSION_LIFETIME`, `SESSION_SAME_SITE`. Axios and Inertia pick up the `XSRF-TOKEN` cookie automatically in all three.' },
        { k: 'lgo', t: 'Cookies are a standard `*http.Cookie`; `cookie.New`, `cookie.Session` and `cookie.Forever` just set the attributes. `r.Session()` panics on a route without `StartSession` (check `r.HasSession()` in shared middleware).' },
        { k: 'lrust', t: 'Taking a `Session` argument on an `api` route fails the request; use `request.session()?` when the route may not have one. To skip CSRF on one route: `.without_middleware::<PreventRequestForgery>()`.' },
        { k: 'laravel', t: 'Laravel 13 renamed `VerifyCsrfToken`/`ValidateCsrfToken` to `PreventRequestForgery`, which adds the `Sec-Fetch-Site` origin check that both ports also use.' },
      ],
      docs: [
        { k: 'laravel', t: 'CSRF protection', u: 'https://laravel.com/php/docs/csrf' },
        { k: 'lgo', t: 'Session', u: 'https://laravel.com/go/docs/session' },
        { k: 'lrust', t: 'Session', u: 'https://laravel.com/rust/docs/session' },
      ],
      tags: ['session', 'flash', 'cookie', 'csrf', 'XSRF-TOKEN', 'PreventRequestForgery', 'ValidateCSRFToken'],
    },
    {
      id: 'errors-logging',
      title: 'Errors, reporting & logging',
      why: "Laravel throws exceptions and a central handler reports and renders them. Go has no exceptions: a handler returns `web.Fail(err)`, and an error type picks its own HTTP status with a `StatusCode()` method. Rust returns `laravel::Result` and uses `?`, with `#[derive(Status)]` for the status. Logging uses each language's standard tool: `slog` in Go, `tracing` in Rust.",
      code: {
        laravel: C`
          <?php
          class PostLocked extends Exception {}

          // bootstrap/app.php
          ->withExceptions(function (Exceptions $exceptions): void {
              $exceptions->report(function (PostLocked $e) {
                  // send to your error tracker...
              });
              $exceptions->render(function (PostLocked $e, Request $request) {
                  return response()->json(['message' => $e->getMessage()], 409);
              });
          })

          // in a controller
          public function publish(Post $post)
          {
              throw_if($post->locked, new PostLocked("Post {$post->id} is locked"));
              abort_if($post->user_id !== auth()->id(), 403);

              Log::info('Post published.', ['post' => $post->id]);

              return back();
          }
        `,
        lgo: C`
          // the error type carries its status: no render() registration needed
          type PostLockedError struct{ ID int64 }

          func (e *PostLockedError) Error() string   { return fmt.Sprintf("post %d is locked", e.ID) }
          func (e *PostLockedError) StatusCode() int { return http.StatusConflict }

          func Publish(r *web.Request) *web.Response {
              post, err := model.FromRoute[models.Post](r, "post") // 404 if missing
              if err != nil {
                  return web.Fail(err)
              }
              if post.Locked { // assumes a boolean "locked" column
                  return web.Fail(&PostLockedError{ID: post.ID}) // 409
              }
              if post.UserID != r.User[models.User]().ID {
                  return web.Abort(http.StatusForbidden) // abort(403)
              }

              slog.InfoContext(r, "Post published.", "post", post.ID) // Log::info
              return web.Back()
          }

          // bootstrap/app.go: Errors: web.Errors{Report: reportError} (5xx failures only)
        `,
        lrust: C`
          use laravel::errors::Status;
          use laravel::prelude::*;

          #[derive(Debug, thiserror::Error, Status)]
          #[error("Post {0} is locked")]
          #[status(409)]
          pub struct PostLocked(i64);

          pub async fn publish(user: Authenticated<User>, post: Post) -> laravel::Result<Redirect> {
              if post.locked {
                  return Err(PostLocked(post.id).into()); // 409
              }
              if post.user_id != user.id {
                  laravel::abort!(403);
              }

              tracing::info!(post.id = post.id, "Post published");
              Ok(Redirect::back())
          }

          // src/app.rs: reporters only see 5xx failures, never a 409 like PostLocked
          Application::configure().with_errors(|errors, _| {
              errors.report_all(|error| {
                  // send to your error tracker...
              });
          })
        `,
      },
      notes: [
        { k: 'lgo', t: 'Add context with `fmt.Errorf("loading post %d: %w", id, err)`; the wrapped error keeps its status, so a wrapped `404` is still a `404`. Go errors have no stack, so Laravel logs a `location=file.go:42` field for you.' },
        { k: 'lrust', t: '`.context("...")` / `.with_context(|| ...)` from the prelude add log context without changing the status. Map a foreign error type to a status with `errors.status::<sqlx::Error>(503)` in `with_errors`.' },
        { k: 'tip', t: 'Logging is configured like Laravel: `LOG_CHANNEL=stderr,daily`, `LOG_LEVEL`, plus `LOG_FORMAT=json`. Every line is tagged with the request ID automatically; in Go only if you use the `...Context` slog functions.' },
        { k: 'warn', t: 'Unlike Laravel, the ports never report 4xx errors (a `409` is an "expected outcome"), so the report hook only sees 5xx failures. With `APP_DEBUG=false` those show "Server Error" unless raised on purpose with `web.Abortf` (Go) or `laravel::abort_with` (Rust).' },
      ],
      docs: [
        { k: 'laravel', t: 'Error handling', u: 'https://laravel.com/php/docs/errors' },
        { k: 'lgo', t: 'Error handling', u: 'https://laravel.com/go/docs/errors' },
        { k: 'lrust', t: 'Error handling', u: 'https://laravel.com/rust/docs/errors' },
      ],
      tags: ['exception', 'report', 'render', 'abort', 'web.Fail', 'thiserror', 'Status', 'slog', 'tracing', 'Log::info'],
    },
    {
      id: 'storage',
      title: 'File storage & uploads',
      why: "The `Storage` facade becomes the `storage` package/module with the same disks (`local`, `public`, `s3`) and `FILESYSTEM_DISK`. An upload is a typed field on the validated input (`*web.Upload` / `UploadedFile`) whose `Store` method saves it under a random name and returns the path, like `$file->store()`.",
      code: {
        laravel: C`
          <?php
          public function update(Request $request)
          {
              $request->validate([
                  'avatar' => ['required', 'image', 'max:2048'], // kilobytes
              ]);

              $path = $request->file('avatar')->store('avatars', 'public');
              $request->user()->update(['avatar_path' => $path]);

              return back();
          }

          Storage::put('reports/monthly.csv', $csv);        // default disk
          $csv = Storage::get('reports/monthly.csv');
          $url = Storage::disk('public')->url($path);
          return Storage::download('invoices/42.pdf', 'Invoice.pdf');
        `,
        lgo: C`
          type UpdateAvatar struct {
              Avatar *web.Upload \`json:"avatar"\`
          }

          func (f *UpdateAvatar) Rules() validation.Rules {
              return validation.For(f,
                  rule.Field(&f.Avatar, rule.Required, rule.Image, rule.Max(2048)),
              )
          }

          func Update(r *web.Request) *web.Response {
              form, err := r.Validate[UpdateAvatar]()
              if err != nil {
                  return web.Fail(err)
              }
              path, err := form.Avatar.Store(r, storage.Use("public"), "avatars")
              if err != nil {
                  return web.Fail(err)
              }
              user := r.User[models.User]()
              if err := model.Update(r, user, db.Values{"avatar_path": path}); err != nil {
                  return web.Fail(err)
              }
              return web.Back()
          }
          // storage.Put(r, path, data), storage.Get(r, path), storage.Use("public").URL(r, path)
          // return web.DiskDownload(storage.From(r), "invoices/42.pdf", "Invoice.pdf")
        `,
        lrust: C`
          use laravel::http::UploadedFile;
          use laravel::model::update;
          use laravel::prelude::*;

          #[laravel::input]
          #[validate(authenticated)]
          pub struct UpdateAvatar {
              #[validate(required, image, max_kilobytes(2048))]
              avatar: UploadedFile,
          }

          pub async fn update(
              Authenticated(mut user): Authenticated<User>,
              Valid(form): Valid<UpdateAvatar>,
          ) -> laravel::Result<Redirect> {
              let path = form.avatar.store("avatars").disk("public").await?;
              update!(user { avatar_path: path }).await?; // User must have this column

              Ok(Redirect::back())
          }

          // use laravel::storage;
          // storage::put("reports/monthly.csv", csv).await?;
          // storage::get("reports/monthly.csv").await?;
          // storage::disk("public")?.url(&path).await?;
        `,
      },
      notes: [
        { k: 'lgo', t: 'Extra disks are typed config: `cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents"}` (also `config.S3Disk`, `config.CloudDisk`). Every call takes a context (`r` or `ctx`).' },
        { k: 'lrust', t: 'Every storage call is async and returns a `Result`, so it ends in `.await?`. Omit `.disk(..)` to use the default disk; `store_as(dir, name)` picks the filename.' },
        { k: 'warn', t: '`storage.Get` / `storage::get` read the whole file and refuse files over 8 MiB by default. Use `ReadStream` / `get_with_limit` for big files, unlike PHP\'s memory-limit-bound `Storage::get`.' },
      ],
      docs: [
        { k: 'laravel', t: 'File storage', u: 'https://laravel.com/php/docs/filesystem' },
        { k: 'lgo', t: 'File storage', u: 'https://laravel.com/go/docs/filesystem' },
        { k: 'lrust', t: 'File storage', u: 'https://laravel.com/rust/docs/filesystem' },
      ],
      tags: ['Storage', 'disk', 'upload', 'file', 's3', 'public', 'store', 'UploadedFile', 'web.Upload'],
    },
  ],
});
}
