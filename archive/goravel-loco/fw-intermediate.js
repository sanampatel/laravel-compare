{ const C = PG.C;
PG.level('fw', {
  id: 'intermediate', order: 2, title: 'Framework intermediate',
  blurb: 'Data, validation, auth and files: the parts of Laravel you use every day. Goravel keeps the facade style with Go structs, while Loco hands you SeaORM, serde and Axum extractors and expects types to do the work Eloquent does with magic.',
  docs: [
    { k: 'laravel', t: 'Eloquent: getting started', u: 'https://laravel.com/docs/eloquent' },
    { k: 'laravel', t: 'Validation', u: 'https://laravel.com/docs/validation' },
    { k: 'laravel', t: 'Authentication', u: 'https://laravel.com/docs/authentication' },
    { k: 'goravel', t: 'ORM: getting started', u: 'https://www.goravel.dev/orm/getting-started.html' },
    { k: 'goravel', t: 'Validation', u: 'https://www.goravel.dev/the-basics/validation.html' },
    { k: 'goravel', t: 'Authentication', u: 'https://www.goravel.dev/security/authentication.html' },
    { k: 'loco', t: 'Models', u: 'https://loco.rs/docs/how-to/add-model/' },
    { k: 'loco', t: 'Controllers', u: 'https://loco.rs/docs/how-to/add-controller/' },
    { k: 'loco', t: 'SeaORM docs', u: 'https://www.sea-ql.org/SeaORM/docs/index/' },
  ],
  topics: [
    {
      id: 'validation',
      title: 'Validation & form requests',
      why: 'Laravel validates with rule strings or a FormRequest class. Goravel copies that almost exactly, and since v1.18 even the rule names match (`required|string|max:255`). Loco validates typed structs with the `validator` crate, so bad JSON fails during deserialization, before your code runs.',
      code: {
        laravel: C`
          // php artisan make:request StorePostRequest
          class StorePostRequest extends FormRequest
          {
              public function authorize(): bool
              {
                  return $this->user() !== null;
              }

              public function rules(): array
              {
                  return [
                      'title' => ['required', 'string', 'max:255'],
                      'body'  => ['required', 'string'],
                      'tags'  => ['array', 'max:5'],
                  ];
              }
          }

          // Controller: validated before the method body runs (422 on failure)
          public function store(StorePostRequest $request)
          {
              $post = $request->user()->posts()->create($request->validated());
              return response()->json($post, 201);
          }
        `,
        goravel: C`
          // go run . artisan make:request StorePostRequest
          type StorePostRequest struct {
              Title string   \`form:"title" json:"title"\`
              Body  string   \`form:"body" json:"body"\`
              Tags  []string \`form:"tags" json:"tags"\`
          }

          func (r *StorePostRequest) Authorize(ctx http.Context) error { return nil }

          func (r *StorePostRequest) Rules(ctx http.Context) map[string]any {
              return map[string]any{ // map[string]string before v1.18
                  "title": "required|string|max:255",
                  "body":  "required|string",
                  "tags":  "array|max:5",
              }
          }

          // Controller: validation is an explicit call, not automatic
          func (r *PostController) Store(ctx http.Context) http.Response {
              var req requests.StorePostRequest
              errs, err := ctx.Request().ValidateRequest(&req)
              if err != nil { // Authorize() refused, or the body could not be read
                  return ctx.Response().Json(http.StatusForbidden, http.Json{"message": err.Error()})
              }
              if errs != nil {
                  return ctx.Response().Json(http.StatusUnprocessableEntity, http.Json{"errors": errs.All()})
              }
              // req.Title / req.Body are now filled and valid
              return ctx.Response().Json(http.StatusCreated, req)
          }
        `,
        loco: C`
          use loco_rs::prelude::*;
          use serde::Deserialize;
          use validator::Validate;

          #[derive(Debug, Deserialize, Validate)]
          pub struct PostParams {
              #[validate(length(min = 3, max = 255))]
              pub title: String,
              #[validate(length(min = 1))]
              pub body: String,
          }

          // JsonValidate deserializes AND validates; failures become a 400
          pub async fn add(
              State(ctx): State<AppContext>,
              JsonValidate(params): JsonValidate<PostParams>,
          ) -> Result<Response> {
              let item = posts::ActiveModel {
                  title: Set(params.title),
                  body: Set(params.body),
                  ..Default::default()
              }
              .insert(&ctx.db)
              .await?;
              format::json(item)
          }
        `,
      },
      notes: [
        { k: 'goravel', t: 'v1.18 rewrote validation with Laravel-style rule names (`max`, `min`, `size`, `same`, `exists`, `unique`). Older `max_len`/`min_len` still work but are deprecated. Rules are `map[string]any`: a pipe string or a `[]string`.' },
        { k: 'goravel', t: 'Unlike a Laravel FormRequest, nothing validates for you. Call `ValidateRequest` (or `ctx.Request().Validate(rules)` for one-off rules) and return the 422 yourself.' },
        { k: 'loco', t: 'The struct is the rule set. A missing or wrongly typed field is rejected by serde before `validate()` runs, which replaces Laravel\'s `required|string`.' },
        { k: 'loco', t: '`JsonValidate` answers a bare `400`. Swap in `JsonValidateWithMessage` (also in the prelude) for a field-by-field `{"errors": {...}}` body like Laravel\'s, still with status 400 rather than 422. `FormValidate` and `QueryValidate` (in `loco_rs::controller::extractor::validate`) do the same for forms and query strings.' },
      ],
      docs: [
        { k: 'laravel', t: 'Form request validation', u: 'https://laravel.com/docs/validation' },
        { k: 'goravel', t: 'Validation', u: 'https://www.goravel.dev/the-basics/validation.html' },
        { k: 'loco', t: 'Validate requests', u: 'https://loco.rs/docs/how-to/validate-requests/' },
      ],
      tags: ['FormRequest', 'rules', 'validate', '422', 'validator', 'make:request'],
    },
    {
      id: 'models',
      title: 'Models',
      why: 'An Eloquent model is a dynamic class that reads its columns from the database at runtime. Goravel models are plain Go structs that embed `orm.Model`. Loco generates a SeaORM entity from your schema and gives you a separate file for your own logic.',
      code: {
        laravel: C`
          // php artisan make:model Post -m
          class Post extends Model
          {
              use SoftDeletes;

              protected $fillable = ['title', 'body', 'published_at'];

              protected function casts(): array
              {
                  return [
                      'published_at' => 'datetime',
                      'meta' => 'array',
                  ];
              }

              public function scopePublished(Builder $q): void
              {
                  $q->whereNotNull('published_at');
              }
          }

          $post = Post::create(['title' => 'Hello', 'body' => '...']);
        `,
        goravel: C`
          // go run . artisan make:model Post
          package models

          import (
              "github.com/goravel/framework/database/orm"
              "github.com/goravel/framework/support/carbon"
          )

          type Post struct {
              orm.Model                  // ID, CreatedAt, UpdatedAt
              Title       string
              Body        string
              UserID      uint
              PublishedAt *carbon.DateTime \`json:"published_at"\`
              orm.SoftDeletes            // DeletedAt
          }

          // Optional: override the table name (default: "posts")
          func (p *Post) TableName() string { return "posts" }

          // Create
          post := models.Post{Title: "Hello", Body: "..."}
          err := facades.Orm().Query().Create(&post) // post.ID is now set
        `,
        loco: C`
          // cargo loco generate model posts title:string! body:text! user:references
          // src/models/_entities/posts.rs is generated (don't edit). Your code lives here:
          // src/models/posts.rs
          use sea_orm::entity::prelude::*;
          pub use super::_entities::posts::{ActiveModel, Entity, Model};

          #[async_trait::async_trait]
          impl ActiveModelBehavior for ActiveModel {
              // Like an Eloquent "saving" event
              async fn before_save<C>(self, _db: &C, insert: bool) -> Result<Self, DbErr>
              where
                  C: ConnectionTrait,
              {
                  let mut this = self;
                  if !insert {
                      this.updated_at = sea_orm::ActiveValue::Set(chrono::Utc::now().into());
                  }
                  Ok(this)
              }
          }

          impl Model {
              pub fn excerpt(&self) -> String { self.body.chars().take(120).collect() }
          }
        `,
      },
      notes: [
        { k: 'laravel', t: 'Eloquent hides the columns. In Go and Rust every column is a typed field, so a typo is a compile error rather than a silent `null`.' },
        { k: 'goravel', t: 'Goravel\'s ORM is built on GORM. Most GORM struct tags (`gorm:"column:..."`, `gorm:"-"`) work, and nullable columns become pointer fields (`*string`).' },
        { k: 'loco', t: 'SeaORM splits a model into `Model` (a read-only row) and `ActiveModel` (a row being changed, with each field wrapped in `Set(..)` or `NotSet`). Create and update go through `ActiveModel`.' },
        { k: 'tip', t: 'After changing a migration in Loco, run `cargo loco db entities` to regenerate `_entities/`. Never hand-edit that folder.' },
      ],
      docs: [
        { k: 'laravel', t: 'Eloquent models', u: 'https://laravel.com/docs/eloquent' },
        { k: 'goravel', t: 'ORM models', u: 'https://www.goravel.dev/orm/getting-started.html' },
        { k: 'loco', t: 'Models', u: 'https://loco.rs/docs/how-to/add-model/' },
      ],
      tags: ['Eloquent', 'fillable', 'casts', 'SoftDeletes', 'orm.Model', 'SeaORM', 'ActiveModel', 'entity', 'make:model'],
    },
    {
      id: 'migrations',
      title: 'Migrations',
      why: 'All three keep migrations as versioned code that you run with a CLI command. Goravel copies the Schema Blueprint API in Go. Loco uses SeaORM migrations in their own `migration` crate, with short helpers such as `create_table`.',
      code: {
        laravel: C`
          // php artisan make:migration create_posts_table
          return new class extends Migration {
              public function up(): void
              {
                  Schema::create('posts', function (Blueprint $table) {
                      $table->id();
                      $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                      $table->string('title');
                      $table->text('body');
                      $table->timestamp('published_at')->nullable();
                      $table->timestamps();
                  });
              }

              public function down(): void
              {
                  Schema::dropIfExists('posts');
              }
          };
          // php artisan migrate   |   migrate:rollback   |   migrate:fresh --seed
        `,
        goravel: C`
          // go run . artisan make:migration create_posts_table
          type M20250101000000CreatePostsTable struct{}

          func (r *M20250101000000CreatePostsTable) Signature() string {
              return "20250101000000_create_posts_table"
          }

          func (r *M20250101000000CreatePostsTable) Up() error {
              return facades.Schema().Create("posts", func(table schema.Blueprint) {
                  table.ID()
                  table.UnsignedBigInteger("user_id")
                  table.String("title")
                  table.Text("body")
                  table.Timestamp("published_at").Nullable()
                  table.Timestamps()
                  table.Foreign("user_id").References("id").On("users")
              })
          }

          func (r *M20250101000000CreatePostsTable) Down() error {
              return facades.Schema().DropIfExists("posts")
          }
          // make:migration adds it to bootstrap/migrations.go; then: go run . artisan migrate
        `,
        loco: C`
          // cargo loco generate migration CreatePosts title:string! body:text! published_at:tstz user:references
          // migration/src/m20250101_000001_posts.rs
          use loco_rs::schema::*;
          use sea_orm_migration::prelude::*;

          #[derive(DeriveMigrationName)]
          pub struct Migration;

          #[async_trait::async_trait]
          impl MigrationTrait for Migration {
              async fn up(&self, m: &SchemaManager) -> Result<(), DbErr> {
                  create_table(m, "posts",
                      &[
                          ("id", ColType::PkAuto),
                          ("title", ColType::String),
                          ("body", ColType::Text),
                          ("published_at", ColType::TimestampWithTimeZoneNull),
                      ],
                      &[("user", "")], // adds user_id + foreign key
                  ).await
              }

              async fn down(&self, m: &SchemaManager) -> Result<(), DbErr> {
                  drop_table(m, "posts").await
              }
          }
          // cargo loco db migrate   |   cargo loco db reset
        `,
      },
      notes: [
        { k: 'goravel', t: 'Older Goravel versions could generate raw `.up.sql`/`.down.sql` files. Current versions use Go-code migrations with `facades.Schema()`, plus `migrate:rollback`, `migrate:fresh` and `migrate:status`.' },
        { k: 'goravel', t: 'Each migration must be listed in `bootstrap/migrations.go` (passed to `WithMigrations` in `bootstrap/app.go`). `make:migration` adds it for you; a hand-written file you must add yourself. Older versions used `database/kernel.go`.' },
        { k: 'loco', t: 'Loco\'s `create_table` helper adds `created_at`/`updated_at` automatically. A `("user", "")` reference becomes `user_id` with a foreign key, much like `foreignId()->constrained()`.' },
        { k: 'loco', t: 'Since 1.0, `ColType::PkAuto` is a 64-bit `BIGINT` key (`i64` in the entity), and reference columns are `BigInteger` to match. `ColType` names follow a suffix rule: `String` (NOT NULL), `StringNull`, `StringUniq`. Roll back with `cargo loco db down` (one step) and run `cargo loco db entities` after each change.' },
      ],
      docs: [
        { k: 'laravel', t: 'Migrations', u: 'https://laravel.com/docs/migrations' },
        { k: 'goravel', t: 'Migrations', u: 'https://www.goravel.dev/database/migrations.html' },
        { k: 'loco', t: 'Schema DSL & migrations', u: 'https://loco.rs/docs/reference/schema-dsl/' },
      ],
      tags: ['Schema', 'Blueprint', 'migrate', 'rollback', 'create_table', 'ColType', 'sea-orm-migration'],
    },
    {
      id: 'queries',
      title: 'Querying data',
      why: 'Eloquent queries are chained method calls that return models. Goravel keeps the chain but scans results into a variable you pass by pointer. SeaORM queries are typed: you filter on generated `Column` enums, so a misspelled column will not compile.',
      code: {
        laravel: C`
          $posts = Post::query()
              ->where('user_id', $userId)
              ->whereNotNull('published_at')
              ->orderByDesc('created_at')
              ->limit(10)
              ->get();

          $post  = Post::where('slug', $slug)->first();   // ?Post
          $post  = Post::findOrFail($id);                  // 404 if missing
          $count = Post::where('user_id', $userId)->count();

          $page  = Post::latest()->paginate(15);           // LengthAwarePaginator
        `,
        goravel: C`
          var posts []models.Post
          err := facades.Orm().Query().
              Where("user_id", userID).
              WhereNotNull("published_at").
              OrderByDesc("created_at").
              Limit(10).
              Find(&posts)

          var post models.Post
          err = facades.Orm().Query().Where("slug", slug).First(&post)
          err = facades.Orm().Query().FindOrFail(&post, id) // error if missing

          var count int64
          count, err = facades.Orm().Query().Model(&models.Post{}).Where("user_id", userID).Count()

          var total int64
          err = facades.Orm().Query().OrderByDesc("created_at").Paginate(1, 15, &posts, &total)
        `,
        loco: C`
          use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect, PaginatorTrait};

          let posts = posts::Entity::find()
              .filter(posts::Column::UserId.eq(user_id))
              .filter(posts::Column::PublishedAt.is_not_null())
              .order_by_desc(posts::Column::CreatedAt)
              .limit(10)
              .all(&ctx.db)
              .await?;                                       // Vec<posts::Model>

          let post = posts::Entity::find()
              .filter(posts::Column::Slug.eq(slug))
              .one(&ctx.db).await?;                          // Option<Model>

          let post = posts::Entity::find_by_id(id)
              .one(&ctx.db).await?
              .ok_or_else(|| Error::NotFound)?;              // like findOrFail

          let count = posts::Entity::find()
              .filter(posts::Column::UserId.eq(user_id))
              .count(&ctx.db).await?;
        `,
      },
      notes: [
        { k: 'goravel', t: 'Results are never returned. You pass `&posts` and check `err`. A `First` with no match returns an empty struct (ID 0), so check `post.ID == 0` or use `FirstOrFail`.' },
        { k: 'goravel', t: '`Count()` returns `(int64, error)`; versions before v1.16 used `Count(&count)`. Writes return a result too: `res, err := ...Update(...)` / `Delete(...)`, with `res.RowsAffected`.' },
        { k: 'loco', t: '`.one()` returns `Option<Model>`. Rust makes you handle the not-found case, and `.ok_or_else(|| Error::NotFound)?` turns it into a 404 like `findOrFail`.' },
        { k: 'tip', t: 'For SQL that is too complex for the builder: `DB::select()` in Laravel, `facades.Orm().Query().Raw(...).Scan(&rows)` in Goravel, and `Entity::find().from_raw_sql(...)` or plain `sqlx` in Loco.' },
      ],
      docs: [
        { k: 'laravel', t: 'Query builder', u: 'https://laravel.com/docs/queries' },
        { k: 'goravel', t: 'ORM queries', u: 'https://www.goravel.dev/orm/getting-started.html' },
        { k: 'loco', t: 'SeaORM: select', u: 'https://www.sea-ql.org/SeaORM/docs/basic-crud/select/' },
      ],
      tags: ['where', 'orderBy', 'first', 'findOrFail', 'count', 'filter', 'Column', 'find_by_id', 'query builder'],
    },
    {
      id: 'relationships',
      title: 'Relationships & eager loading',
      why: 'Eloquent defines relations as methods and loads them lazily or with `with()`. Goravel defines them as struct fields and loads them with `With("Posts")`. SeaORM defines them in a `Relation` enum, and you load them explicitly as tuples with `find_with_related`.',
      code: {
        laravel: C`
          class User extends Model
          {
              public function posts(): HasMany
              {
                  return $this->hasMany(Post::class);
              }
          }

          class Post extends Model
          {
              public function user(): BelongsTo
              {
                  return $this->belongsTo(User::class);
              }
          }

          $users = User::with('posts')->get();        // 2 queries, no N+1
          foreach ($users as $u) {
              echo $u->name, ': ', $u->posts->count();
          }

          $user->posts()->create(['title' => 'Hi']);  // sets user_id
        `,
        goravel: C`
          type User struct {
              orm.Model
              Name  string
              Posts []*Post // has many (foreign key: UserID)
          }

          type Post struct {
              orm.Model
              Title  string
              UserID uint
              User   *User // belongs to
          }

          var users []models.User
          err := facades.Orm().Query().With("Posts").Find(&users) // eager load
          for _, u := range users {
              fmt.Println(u.Name, len(u.Posts))
          }

          // Lazy load onto an existing model
          err = facades.Orm().Query().Load(&user, "Posts")

          // Attach through the association
          err = facades.Orm().Query().Model(&user).Association("Posts").Append(&models.Post{Title: "Hi"})
        `,
        loco: C`
          // Generated in _entities/posts.rs from user:references
          #[derive(Copy, Clone, Debug, EnumIter, DeriveRelation)]
          pub enum Relation {
              #[sea_orm(belongs_to = "super::users::Entity",
                        from = "Column::UserId", to = "super::users::Column::Id")]
              Users,
          }
          impl Related<super::users::Entity> for Entity {
              fn to() -> RelationDef { Relation::Users.def() }
          }

          // Eager: Vec<(users::Model, Vec<posts::Model>)>
          let rows = users::Entity::find()
              .find_with_related(posts::Entity)
              .all(&ctx.db).await?;
          for (user, posts) in &rows {
              println!("{}: {}", user.name, posts.len());
          }

          // Lazy, from one model
          let posts = user.find_related(posts::Entity).all(&ctx.db).await?;
          // Belongs-to: Vec<(posts::Model, Option<users::Model>)>
          let with_author = posts::Entity::find().find_also_related(users::Entity).all(&ctx.db).await?;
        `,
      },
      notes: [
        { k: 'laravel', t: 'In Go and Rust there is no lazy loading on property access. A relation you did not load is an empty slice (Goravel) or not present at all (SeaORM), so N+1 queries are much harder to write by accident.' },
        { k: 'goravel', t: 'Relation field names must match what you pass to `With`/`Load` (`"Posts"`, `"User"`). Nested loading uses dots: `With("Posts.Comments")`.' },
        { k: 'loco', t: 'SeaORM returns tuples rather than putting `posts` on `user`. To send nested JSON, map the tuples into your own response struct (see API resources).' },
        { k: 'tip', t: 'For many-to-many, SeaORM uses a pivot entity plus `Linked`/`via()`, Goravel uses a `gorm:"many2many:post_tags"` tag, and Laravel uses `belongsToMany`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Eloquent relationships', u: 'https://laravel.com/docs/eloquent-relationships' },
        { k: 'goravel', t: 'ORM relationships', u: 'https://www.goravel.dev/orm/relationships.html' },
        { k: 'loco', t: 'SeaORM: one-to-many', u: 'https://www.sea-ql.org/SeaORM/docs/relation/one-to-many/' },
      ],
      tags: ['hasMany', 'belongsTo', 'with', 'eager loading', 'N+1', 'find_with_related', 'Related', 'Association'],
    },
    {
      id: 'seeding',
      title: 'Factories & seeders',
      why: 'Laravel combines model factories (fake data) with seeders. Goravel has both, generated by artisan and using gofakeit. Loco seeds from YAML fixture files, and you build fake data yourself with the `fake` crate if you need it.',
      code: {
        laravel: C`
          // database/factories/PostFactory.php
          class PostFactory extends Factory
          {
              public function definition(): array
              {
                  return [
                      'user_id' => User::factory(),
                      'title'   => fake()->sentence(),
                      'body'    => fake()->paragraphs(3, true),
                  ];
              }
          }

          // database/seeders/DatabaseSeeder.php
          public function run(): void
          {
              User::factory(5)->has(Post::factory(3))->create();
          }
          // php artisan db:seed   |   migrate:fresh --seed
        `,
        goravel: C`
          // go run . artisan make:factory PostFactory
          type PostFactory struct{}

          func (f *PostFactory) Definition() map[string]any {
              faker := gofakeit.New(0) // github.com/brianvoe/gofakeit/v7
              return map[string]any{
                  "Title": faker.Sentence(),
                  "Body":  faker.Paragraph(),
              }
          }

          // The model points at its factory
          func (p *Post) Factory() factory.Factory { return &factories.PostFactory{} }

          // go run . artisan make:seeder PostSeeder
          type PostSeeder struct{}

          func (s *PostSeeder) Signature() string { return "PostSeeder" }

          func (s *PostSeeder) Run() error {
              var posts []models.Post
              return facades.Orm().Factory().Count(10).Create(&posts)
          }
          // make:seeder adds it to bootstrap/seeders.go (WithSeeders); then: go run . artisan db:seed
        `,
        loco: C`
          // src/fixtures/users.yaml
          // - id: 1
          //   pid: 11111111-1111-1111-1111-111111111111
          //   email: ada@example.com
          //   password: "$argon2id$..."   # pre-hashed
          //   name: Ada
          //   api_key: lo-1111
          //   created_at: "2025-01-01T00:00:00Z"
          //   updated_at: "2025-01-01T00:00:00Z"

          // src/app.rs, in impl Hooks for App
          async fn seed(ctx: &AppContext, base: &Path) -> Result<()> {
              db::seed::<users::ActiveModel>(&ctx.db, &base.join("users.yaml").display().to_string()).await?;
              db::seed::<posts::ActiveModel>(&ctx.db, &base.join("posts.yaml").display().to_string()).await?;
              Ok(())
          }
          // cargo loco db seed            (add --reset to wipe first)
        `,
      },
      notes: [
        { k: 'loco', t: 'Fixtures are fixed rows, not generated ones. For volume testing, write a Loco task (`cargo loco generate task`) that loops and inserts rows built with the `fake` crate.' },
        { k: 'goravel', t: 'Factory keys are struct **field names** (`"Title"`), not column names, because the factory fills a Go struct.' },
        { k: 'loco', t: '`db::seed` inserts the rows and resets the table\'s auto-increment sequence. `cargo loco db seed --dump` (or `--dump-tables users,posts`) goes the other way and writes live rows back to `src/fixtures/`.' },
        { k: 'goravel', t: 'Factories live in `database/factories` and the model\'s `Factory()` method binds one. Fake data comes from `gofakeit` (v7, the version the framework depends on). Seeders are listed in `bootstrap/seeders.go`, not `database/kernel.go` as in older versions.' },
      ],
      docs: [
        { k: 'laravel', t: 'Seeding', u: 'https://laravel.com/docs/seeding' },
        { k: 'goravel', t: 'Factories', u: 'https://www.goravel.dev/orm/factories.html' },
        { k: 'loco', t: 'Seed data', u: 'https://loco.rs/docs/how-to/seed-data/' },
      ],
      tags: ['factory', 'seeder', 'db:seed', 'fake', 'faker', 'gofakeit', 'fixtures', 'yaml'],
    },
    {
      id: 'authentication',
      title: 'Authentication',
      why: 'Laravel offers session auth through starter kits and API tokens through Sanctum. Goravel\'s built-in auth is JWT-first. Loco\'s SaaS starter includes JWT auth with register, login and verify endpoints, and an `auth::JWT` extractor that guards routes.',
      code: {
        laravel: C`
          // Sanctum API tokens
          Route::post('/login', function (Request $request) {
              $creds = $request->validate(['email' => 'required|email', 'password' => 'required']);

              if (! Auth::attempt($creds)) {
                  return response()->json(['message' => 'Invalid credentials'], 401);
              }

              $token = $request->user()->createToken('api')->plainTextToken;
              return ['token' => $token];
          });

          Route::middleware('auth:sanctum')->get('/me', fn (Request $r) => $r->user());
        `,
        goravel: C`
          // go run . artisan jwt:secret   (sets JWT_SECRET)
          func (r *AuthController) Login(ctx http.Context) http.Response {
              var user models.User
              facades.Orm().Query().Where("email", ctx.Request().Input("email")).First(&user)

              if user.ID == 0 || !facades.Hash().Check(ctx.Request().Input("password"), user.Password) {
                  return ctx.Response().Json(http.StatusUnauthorized, http.Json{"message": "Invalid credentials"})
              }

              token, err := facades.Auth(ctx).Login(&user) // returns a signed JWT
              if err != nil {
                  return ctx.Response().Json(http.StatusInternalServerError, http.Json{"error": err.Error()})
              }
              return ctx.Response().Success().Json(http.Json{"token": token})
          }

          // In a protected handler (after the auth middleware parsed the token)
          func (r *AuthController) Me(ctx http.Context) http.Response {
              var user models.User
              if err := facades.Auth(ctx).User(&user); err != nil {
                  return ctx.Response().Json(http.StatusUnauthorized, http.Json{"message": "Unauthenticated"})
              }
              return ctx.Response().Success().Json(user)
          }
        `,
        loco: C`
          // Generated into every app with a database: src/controllers/auth.rs
          async fn login(State(ctx): State<AppContext>, Json(params): Json<LoginParams>) -> Result<Response> {
              let Ok(user) = users::Model::find_by_email(&ctx.db, &params.email).await else {
                  return unauthorized("Invalid credentials!");
              };
              if !user.verify_password(&params.password) {
                  return unauthorized("unauthorized!");
              }

              let jwt = ctx.config.get_jwt_config()?;
              let token = user
                  .generate_jwt(&jwt.secret, jwt.expiration)
                  .or_else(|_| unauthorized("unauthorized!"))?;

              format::json(LoginResponse::new(&user, &token))
          }

          // Any handler that takes auth::JWT requires a valid Bearer token (401 otherwise)
          async fn current(auth: auth::JWT, State(ctx): State<AppContext>) -> Result<Response> {
              let user = users::Model::find_by_pid(&ctx.db, &auth.claims.pid).await?;
              format::json(CurrentResponse::new(&user))
          }
        `,
      },
      notes: [
        { k: 'loco', t: 'In Loco a route is protected because its handler **asks** for `auth::JWT`. There is no `->middleware(\'auth\')` line; the type in the signature does the job.' },
        { k: 'goravel', t: 'Guards (`jwt` or `session` driver) are set in `config/auth.go`. For JWT there is no ready-made middleware: write one that reads `Authorization: Bearer ...` and calls `facades.Auth(ctx).Parse(token)`, or `User()` will fail.' },
        { k: 'laravel', t: 'There is no Breeze-style session scaffold in either. Both are API-first; for browser sessions use their session or cookie middleware and build login pages yourself.' },
        { k: 'tip', t: 'Passwords: `Hash::make` maps to `facades.Hash().Make()` in Goravel and `hash::hash_password` (argon2) in Loco\'s users model.' },
      ],
      docs: [
        { k: 'laravel', t: 'Sanctum', u: 'https://laravel.com/docs/sanctum' },
        { k: 'goravel', t: 'Authentication', u: 'https://www.goravel.dev/security/authentication.html' },
        { k: 'loco', t: 'JWT auth', u: 'https://loco.rs/docs/how-to/jwt-auth/' },
      ],
      tags: ['auth', 'login', 'Sanctum', 'JWT', 'token', 'Bearer', 'auth::JWT', 'Hash', 'password'],
    },
    {
      id: 'authorization',
      title: 'Authorization: gates & policies',
      why: 'Laravel answers "may this user do this?" with Gates and Policies. Goravel has the same Gate facade and policy classes. Loco has no policy layer, so you write the check yourself as a function or a custom extractor.',
      code: {
        laravel: C`
          // php artisan make:policy PostPolicy --model=Post
          class PostPolicy
          {
              public function update(User $user, Post $post): bool
              {
                  return $user->id === $post->user_id;
              }
          }

          // Controller
          public function update(UpdatePostRequest $request, Post $post)
          {
              Gate::authorize('update', $post); // 403 if denied
              $post->update($request->validated());
              return $post;
          }

          // Blade: @can('update', $post) ... @endcan
        `,
        goravel: C`
          // go run . artisan make:policy PostPolicy
          type PostPolicy struct{}

          func (r *PostPolicy) Update(ctx context.Context, arguments map[string]any) contractsaccess.Response {
              user := ctx.Value("user").(models.User)
              post := arguments["post"].(models.Post)
              if user.ID == post.UserID {
                  return access.NewAllowResponse()
              }
              return access.NewDenyResponse("You do not own this post.")
          }

          // bootstrap/app.go: foundation.Setup().WithCallback(func() { ... })
          facades.Gate().Define("update-post", (&policies.PostPolicy{}).Update)

          // Controller
          if facades.Gate().WithContext(ctx).Denies("update-post", map[string]any{"post": post}) {
              return ctx.Response().Json(http.StatusForbidden, http.Json{"message": "Forbidden"})
          }
        `,
        loco: C`
          // Loco has no Gate/Policy layer: write a plain function
          pub fn can_update(user: &users::Model, post: &posts::Model) -> bool {
              post.user_id == user.id
          }

          pub async fn update(
              auth: auth::JWT,
              Path(id): Path<i64>,
              State(ctx): State<AppContext>,
              Json(params): Json<PostParams>,
          ) -> Result<Response> {
              let user = users::Model::find_by_pid(&ctx.db, &auth.claims.pid).await?;
              let post = posts::Entity::find_by_id(id).one(&ctx.db).await?.ok_or_else(|| Error::NotFound)?;

              if !can_update(&user, &post) {    // 403, like Gate::authorize
                  let detail = ErrorDetail::new("forbidden", "not your post");
                  return Err(Error::CustomError(StatusCode::FORBIDDEN, detail));
              }

              let mut item = post.into_active_model();
              item.title = Set(params.title);
              format::json(item.update(&ctx.db).await?)
          }
        `,
      },
      notes: [
        { k: 'goravel', t: 'Arguments are a `map[string]any`, so you get them back with type assertions (`.(models.Post)`). A wrong type panics, so keep the keys and types consistent.' },
        { k: 'loco', t: 'The prelude\'s `unauthorized(msg)` responds **401**, not 403. For a 403, return `Error::CustomError(StatusCode::FORBIDDEN, ...)` as above (`ErrorDetail` lives in `loco_rs::controller`, `StatusCode` in `axum::http`).' },
        { k: 'tip', t: 'For role/permission systems (spatie/laravel-permission territory), look at `casbin` in Go and the `casbin` crate in Rust. Both are policy engines with RBAC/ABAC models.' },
        { k: 'goravel', t: '`ctx.Value("user")` only works if your auth middleware stored it first with `ctx.WithValue("user", user)`, and you pass that `ctx` through `Gate().WithContext(ctx)`. `access` is `framework/auth/access`; `contractsaccess` is `framework/contracts/auth/access`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Authorization', u: 'https://laravel.com/docs/authorization' },
        { k: 'goravel', t: 'Authorization', u: 'https://www.goravel.dev/security/authorization.html' },
        { k: 'loco', t: 'Handle errors', u: 'https://loco.rs/docs/how-to/handle-errors/' },
      ],
      tags: ['Gate', 'Policy', 'can', 'authorize', '403', 'permissions', 'RBAC', 'casbin'],
    },
    {
      id: 'api-resources',
      title: 'API resources & pagination',
      why: 'Laravel `JsonResource` classes shape JSON and add pagination meta for you. In Goravel and Loco you write a response struct, map models into it, and add pagination fields yourself. Loco keeps these structs in `src/views/`.',
      code: {
        laravel: C`
          // php artisan make:resource PostResource
          class PostResource extends JsonResource
          {
              public function toArray(Request $request): array
              {
                  return [
                      'id'      => $this->id,
                      'title'   => $this->title,
                      'excerpt' => str($this->body)->limit(120),
                      'author'  => $this->whenLoaded('user', fn () => $this->user->name),
                  ];
              }
          }

          // Adds data, links and meta (current_page, last_page, total...)
          return PostResource::collection(Post::with('user')->latest()->paginate(15));
        `,
        goravel: C`
          type PostResource struct {
              ID      uint   \`json:"id"\`
              Title   string \`json:"title"\`
              Excerpt string \`json:"excerpt"\`
          }

          func (r *PostController) Index(ctx http.Context) http.Response {
              page := ctx.Request().QueryInt("page", 1)
              var posts []models.Post
              var total int64
              facades.Orm().Query().Order("created_at desc").Paginate(page, 15, &posts, &total)

              data := make([]PostResource, 0, len(posts))
              for _, p := range posts {
                  data = append(data, PostResource{ID: p.ID, Title: p.Title, Excerpt: str.Of(p.Body).Limit(120).String()})
              }
              return ctx.Response().Success().Json(http.Json{
                  "data": data,
                  "meta": http.Json{"current_page": page, "per_page": 15, "total": total},
              })
          }
        `,
        loco: C`
          // src/dtos/posts.rs  (the scaffold puts response types here)
          #[derive(Serialize)]
          pub struct PostResponse { pub id: i64, pub title: String, pub excerpt: String }

          impl From<posts::Model> for PostResponse {
              fn from(p: posts::Model) -> Self {
                  Self { id: p.id, excerpt: p.body.chars().take(120).collect(), title: p.title }
              }
          }

          // controller: GET /api/posts?page=2&page_size=15
          pub async fn list(
              State(ctx): State<AppContext>,
              Query(pq): Query<query::PaginationQuery>,
          ) -> Result<Response> {
              let select = posts::Entity::find().order_by_desc(posts::Column::CreatedAt);
              let res = query::fetch_page(&ctx.db, select, &pq).await?;
              let items: Vec<PostResponse> = res.page.into_iter().map(Into::into).collect();
              format::json(serde_json::json!({
                  "data": items,
                  "meta": res.meta,   // page, page_size, total_pages, total_items
              }))
          }
        `,
      },
      notes: [
        { k: 'goravel', t: 'Struct tags (`json:"id"`) take the place of `toArray()`. Fields without a tag are output with their Go name (`Title`), and `json:"-"` hides a field the way `$hidden` does.' },
        { k: 'loco', t: '`#[serde(skip)]` and `#[serde(rename = "...")]` on the response struct replace `$hidden` and key renaming. `impl From<Model>` acts as the resource constructor.' },
        { k: 'loco', t: '`query::PaginationQuery` reads `?page=` (1-based) and `?page_size=` and converts to SeaORM\'s 0-based pages for you. `query::fetch_page` takes a built `Select`; `query::paginate(&db, Entity::find(), condition, &pq)` takes an optional filter instead. Both return `PageResponse { page, meta }`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Eloquent API resources', u: 'https://laravel.com/docs/eloquent-resources' },
        { k: 'goravel', t: 'ORM: paginate', u: 'https://www.goravel.dev/orm/getting-started.html' },
        { k: 'loco', t: 'Paginate results', u: 'https://loco.rs/docs/how-to/paginate/' },
      ],
      tags: ['JsonResource', 'resource', 'paginate', 'pagination', 'serde', 'Serialize', 'views', 'meta'],
    },
    {
      id: 'storage-uploads',
      title: 'File uploads & storage',
      why: 'Laravel\'s Storage facade is one API over local disks, S3 and others. Goravel copies it with `facades.Storage()` and disks set in `config/filesystems.go`. Loco has `ctx.storage` (local, S3, GCP, Azure drivers), and you read uploads with Axum\'s `Multipart` extractor.',
      code: {
        laravel: C`
          public function avatar(Request $request)
          {
              $request->validate(['avatar' => ['required', 'image', 'max:2048']]);

              $path = $request->file('avatar')->store('avatars', 's3'); // random name
              $request->user()->update(['avatar_path' => $path]);

              return ['url' => Storage::disk('s3')->url($path)];
          }

          Storage::put('reports/today.txt', 'contents');
          $text = Storage::get('reports/today.txt');
          Storage::delete('reports/today.txt');
        `,
        goravel: C`
          func (r *UserController) Avatar(ctx http.Context) http.Response {
              file, err := ctx.Request().File("avatar")
              if err != nil {
                  return ctx.Response().Json(http.StatusUnprocessableEntity, http.Json{"error": "avatar is required"})
              }

              path, err := file.Store("avatars") // default disk, random name
              if err != nil {
                  return ctx.Response().Json(http.StatusInternalServerError, http.Json{"error": err.Error()})
              }
              return ctx.Response().Success().Json(http.Json{"url": facades.Storage().Url(path)})
          }

          facades.Storage().Put("reports/today.txt", "contents")
          text, _ := facades.Storage().Get("reports/today.txt")
          facades.Storage().Disk("s3").Delete("reports/today.txt")
        `,
        loco: C`
          use std::path::{Path as FsPath, PathBuf};   // Multipart comes from the prelude

          pub async fn avatar(State(ctx): State<AppContext>, mut multipart: Multipart) -> Result<Response> {
              let mut saved = Vec::new();
              while let Some(field) = multipart.next_field().await
                  .map_err(|e| Error::BadRequest(e.to_string()))?
              {
                  // keep only the last path segment the client sent
                  let name = field.file_name().and_then(|n| FsPath::new(n).file_name())
                      .map(|n| n.to_owned()).unwrap_or_else(|| "upload.bin".into());
                  let bytes = field.bytes().await.map_err(|e| Error::BadRequest(e.to_string()))?;

                  let path = PathBuf::from("avatars").join(name);
                  ctx.storage.upload(&path, &bytes).await?;
                  saved.push(path.display().to_string());
              }
              format::json(serde_json::json!({ "saved": saved }))
          }
          // config/*.yaml -> storage: { kind: Local, path: storage/uploads } (or Aws / Gcp / Azure)
        `,
      },
      notes: [
        { k: 'loco', t: 'There is no `image|max:2048` rule. Check `field.content_type()` and `bytes.len()` yourself, and **never** trust `file_name()` as a path: sanitise it or generate a UUID.' },
        { k: 'goravel', t: 'Disks are set in `config/filesystems.go`. S3, OSS, COS and others come as separate driver packages that you register, not as built-ins.' },
        { k: 'loco', t: '`Multipart` needs the `multipart` feature on the `axum` crate. Without a `storage:` block Loco uses the **Null** driver and every upload errors. Cloud drivers need a feature such as `storage_aws_s3`, and `ctx.storage` also has `download`, `delete`, `exists`, `list` and (1.2+) `presign_get`/`presign_put`.' },
      ],
      docs: [
        { k: 'laravel', t: 'File storage', u: 'https://laravel.com/docs/filesystem' },
        { k: 'goravel', t: 'File storage', u: 'https://www.goravel.dev/digging-deeper/filesystem.html' },
        { k: 'loco', t: 'Storage', u: 'https://loco.rs/docs/how-to/configure-storage/' },
      ],
      tags: ['Storage', 'upload', 'file', 'S3', 'disk', 'multipart', 'store', 'filesystem'],
    },
    {
      id: 'logging-errors',
      title: 'Logging & error handling',
      why: 'Laravel throws exceptions and lets the handler turn them into responses. Goravel handlers return errors as values and you write the response. Loco handlers return `Result<Response>`, so `?` sends any error up, and Loco\'s `Error` type becomes the right HTTP status.',
      code: {
        laravel: C`
          use Illuminate\Support\Facades\Log;

          Log::info('Post published', ['post_id' => $post->id]);
          Log::channel('slack')->error('Payment failed', ['order' => $order->id]);

          // bootstrap/app.php: one place to shape errors
          ->withExceptions(function (Exceptions $exceptions) {
              $exceptions->render(function (PostLockedException $e, Request $request) {
                  return response()->json(['message' => $e->getMessage()], 423);
              });
              $exceptions->report(function (PaymentException $e) {
                  // send to Sentry, etc.
              });
          })

          throw new PostLockedException('Post is locked');
        `,
        goravel: C`
          facades.Log().Info("Post published")
          facades.Log().With(map[string]any{"post_id": post.ID}).Info("Post published")
          facades.Log().Channel("slack").Error("Payment failed")

          // No exceptions: errors are values you check and turn into responses
          func (r *PostController) Publish(ctx http.Context) http.Response {
              var post models.Post
              if err := facades.Orm().Query().FindOrFail(&post, ctx.Request().RouteInt("id")); err != nil {
                  return ctx.Response().Json(http.StatusNotFound, http.Json{"message": "Not found"})
              }
              if post.Locked {
                  facades.Log().Warning("publish on locked post")
                  return ctx.Response().Json(http.StatusLocked, http.Json{"message": "Post is locked"})
              }
              // ...
              return ctx.Response().Success().Json(post)
          }
        `,
        loco: C`
          // Loco logs through the tracing crate (level/format set in config/*.yaml)
          tracing::info!(post_id = post.id, "post published");
          tracing::error!(error = %err, order_id, "payment failed");

          // Handlers return Result<Response>: ? converts DbErr, serde errors, etc. into loco_rs::Error
          pub async fn publish(Path(id): Path<i64>, State(ctx): State<AppContext>) -> Result<Response> {
              let post = posts::Entity::find_by_id(id)
                  .one(&ctx.db).await?           // DB error  -> 500
                  .ok_or_else(|| Error::NotFound)?; // missing -> 404

              if post.locked {
                  return Err(Error::BadRequest("post is locked".into())); // -> 400
              }
              // ...
              format::json(post)
          }
        `,
      },
      notes: [
        { k: 'go', t: 'The Go habit to learn is `if err != nil { return ... }` at every step. Nothing bubbles up on its own, which is verbose but means every failure path is visible in the code.' },
        { k: 'rust', t: '`?` is Rust\'s answer to `throw`: it returns early with the error and converts it through `From`. Implement `From<MyError> for loco_rs::Error` and your own errors work with `?` too.' },
        { k: 'loco', t: 'Log level and format (`compact`, `pretty`, `json`) live under `logger:` in `config/development.yaml`; `logger.override_filter` takes a per-module filter such as `myapp=debug,tower_http=debug`. A `RUST_LOG` env var overrides both. Any error that leaves a handler is logged before Loco turns it into a JSON response.' },
        { k: 'tip', t: 'Sentry has SDKs for all three: `sentry/sentry-laravel`, `sentry-go`, and the `sentry` crate with `sentry-tracing`.' },
      ],
      docs: [
        { k: 'laravel', t: 'Error handling', u: 'https://laravel.com/docs/errors' },
        { k: 'goravel', t: 'Logging', u: 'https://www.goravel.dev/the-basics/logging.html' },
        { k: 'loco', t: 'Configure logging', u: 'https://loco.rs/docs/how-to/configure-logging/' },
      ],
      tags: ['Log', 'logging', 'exceptions', 'errors', 'tracing', 'Result', 'Error', 'report', 'render', 'Sentry'],
    },
  ],
});
}
