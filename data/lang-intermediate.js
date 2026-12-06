{ const C = PG.C;
PG.level('lang', {
  id: 'intermediate', order: 2, title: 'Intermediate',
  blurb: "Types, errors, modules and the everyday standard library. This is where the three stop looking alike: Go and Rust have no classes or exceptions, and Rust's ownership rules show up in every method signature.",
  docs: [
    { k: 'php', t: 'Classes and objects', u: 'https://www.php.net/manual/en/language.oop5.php' },
    { k: 'php', t: 'Composer basic usage', u: 'https://getcomposer.org/doc/01-basic-usage.md' },
    { k: 'php', t: 'PHPStan generics', u: 'https://phpstan.org/blog/generics-in-php-using-phpdocs' },
    { k: 'go', t: 'Effective Go', u: 'https://go.dev/doc/effective_go' },
    { k: 'go', t: 'Tour: methods and interfaces', u: 'https://go.dev/tour/methods/1' },
    { k: 'go', t: 'Go by Example', u: 'https://gobyexample.com/' },
    { k: 'rust', t: 'The Rust Book', u: 'https://doc.rust-lang.org/book/' },
    { k: 'rust', t: 'Rust by Example', u: 'https://doc.rust-lang.org/rust-by-example/' },
    { k: 'rust', t: 'The Cargo Book', u: 'https://doc.rust-lang.org/cargo/' },
  ],
  topics: [
    {
      id: 'structs-classes',
      title: 'Classes vs structs and methods',
      why: "PHP bundles data and behaviour in a class. Go and Rust declare the data (a struct) and attach methods separately, and the receiver says whether a method can change the value.",
      code: {
        php: C`
          <?php
          class Counter
          {
              private int $count = 0;

              public function increment(): void
              {
                  $this->count++;
              }

              public function value(): int
              {
                  return $this->count;
              }
          }

          $c = new Counter();
          $c->increment();
          echo $c->value(); // 1
        `,
        go: C`
          type Counter struct {
              count int // lowercase = unexported (package-private)
          }

          // Pointer receiver: can mutate the struct
          func (c *Counter) Increment() { c.count++ }

          // Value receiver: works on a copy, read-only use
          func (c Counter) Value() int { return c.count }

          func main() {
              c := Counter{}         // no "new" keyword needed
              c.Increment()          // Go takes &c for you
              fmt.Println(c.Value()) // 1
          }
        `,
        rust: C`
          struct Counter {
              count: u32,
          }

          impl Counter {
              fn increment(&mut self) { self.count += 1; } // mutable borrow
              fn value(&self) -> u32 { self.count }        // shared borrow
          }

          fn main() {
              let mut c = Counter { count: 0 }; // binding must be mut
              c.increment();
              println!("{}", c.value()); // 1
          }
        `,
      },
      notes: [
        { k: 'go', t: "No `$this`: the receiver is a named parameter (`c`). The snippet mixes both to show the difference; in real code, if any method needs a pointer receiver, make them all pointer receivers." },
        { k: 'rust', t: "`&self` is a read-only `$this`, `&mut self` a mutating one, and plain `self` consumes the value so it cannot be used afterwards." },
        { k: 'warn', t: "PHP objects are passed by handle. Go structs are **copied** on assignment and Rust structs are **moved**, so `$b = $a` thinking does not carry over." },
      ],
      docs: [
        { k: 'php', t: 'Class basics', u: 'https://www.php.net/manual/en/language.oop5.basic.php' },
        { k: 'go', t: 'Tour: methods', u: 'https://go.dev/tour/methods/1' },
        { k: 'rust', t: 'Book 5.3 Method syntax', u: 'https://doc.rust-lang.org/book/ch05-03-method-syntax.html' },
      ],
      tags: ['class', 'struct', 'impl', 'receiver', 'method', 'self', 'this'],
    },
    {
      id: 'constructors-visibility',
      title: 'Constructors and visibility',
      why: "PHP has `__construct`, `public/private` and `readonly`. Go uses a plain `NewX` function and decides visibility by the first letter of a name. Rust uses a `new()` convention, `pub`, and the `Default` trait instead of default arguments.",
      code: {
        php: C`
          <?php
          final class User
          {
              public function __construct(
                  public readonly string $email,
                  private string $role = 'member',
              ) {}

              public function isAdmin(): bool
              {
                  return $this->role === 'admin';
              }
          }

          $u = new User('ada@example.com');
          echo $u->email;     // ok
          // $u->email = 'x'; // Error: readonly property
        `,
        go: C`
          package user

          type User struct {
              Email string // Capitalised = exported (public)
              role  string // lowercase = package-private
          }

          // Constructor by convention: a function named New / NewUser
          func New(email string) *User {
              return &User{Email: email, role: "member"}
          }

          func (u *User) IsAdmin() bool { return u.role == "admin" }

          // elsewhere:
          // u := user.New("ada@example.com")
          // u.role  -> compile error outside package user
        `,
        rust: C`
          pub struct User {
              pub email: String, // public field
              role: String,      // private to this module
          }

          impl User {
              pub fn new(email: impl Into<String>) -> Self {
                  Self { email: email.into(), role: "member".into() }
              }
              pub fn is_admin(&self) -> bool { self.role == "admin" }
          }

          #[derive(Debug, Default)]
          pub struct Settings { pub per_page: u32, pub dark_mode: bool }

          fn main() {
              let u = User::new("ada@example.com");
              // "optional args": set some fields, default the rest
              let s = Settings { per_page: 20, ..Default::default() };
              println!("{} {} {:?}", u.email, u.is_admin(), s);
          }
        `,
      },
      notes: [
        { k: 'go', t: "Visibility is per **package**, not per type. Any code in the same package can touch `role`." },
        { k: 'go', t: "Zero values are valid: `User{}` compiles with empty fields. Design types so the zero value is useful, or force callers through `New`." },
        { k: 'rust', t: "Fields are immutable unless the binding is `mut`, so there is no `readonly` keyword. `Default` plus `..Default::default()` replaces optional constructor parameters." },
        { k: 'tip', t: "For many optional settings, both Go (functional options) and Rust (builder pattern) use a dedicated pattern instead of long constructors." },
      ],
      docs: [
        { k: 'php', t: 'Constructors', u: 'https://www.php.net/manual/en/language.oop5.decon.php' },
        { k: 'go', t: 'Effective Go: constructors', u: 'https://go.dev/doc/effective_go#composite_literals' },
        { k: 'rust', t: 'std Default trait', u: 'https://doc.rust-lang.org/std/default/trait.Default.html' },
      ],
      tags: ['__construct', 'new', 'pub', 'private', 'readonly', 'export', 'default'],
    },
    {
      id: 'interfaces',
      title: 'Interfaces and traits',
      why: "All three let a function accept anything with the right methods. PHP and Rust require you to declare it (`implements`, `impl Trait for`); Go interfaces are satisfied automatically.",
      code: {
        php: C`
          <?php
          interface Notifier
          {
              public function send(string $to, string $msg): void;
          }

          final class EmailNotifier implements Notifier // explicit
          {
              public function send(string $to, string $msg): void
              {
                  echo "Email to {$to}: {$msg}\n";
              }
          }

          function alert(Notifier $n): void
          {
              $n->send('ops@example.com', 'Disk almost full');
          }

          alert(new EmailNotifier());
        `,
        go: C`
          type Notifier interface {
              Send(to, msg string) error
          }

          type EmailNotifier struct{}

          // No "implements": having the method is enough
          func (EmailNotifier) Send(to, msg string) error {
              fmt.Printf("Email to %s: %s\n", to, msg)
              return nil
          }

          func Alert(n Notifier) error {
              return n.Send("ops@example.com", "Disk almost full")
          }

          var _ Notifier = EmailNotifier{} // compile-time check idiom

          func main() { _ = Alert(EmailNotifier{}) }
        `,
        rust: C`
          trait Notifier {
              fn send(&self, to: &str, msg: &str);
          }

          struct EmailNotifier;

          impl Notifier for EmailNotifier { // explicit, like implements
              fn send(&self, to: &str, msg: &str) {
                  println!("Email to {to}: {msg}");
              }
          }

          // Static dispatch: compiled once per concrete type
          fn alert(n: &impl Notifier) { n.send("ops@example.com", "Disk almost full"); }

          // Dynamic dispatch: closest to a PHP interface type hint
          fn alert_all(list: &[Box<dyn Notifier>]) {
              for n in list { n.send("ops@example.com", "Disk almost full"); }
          }

          fn main() {
              alert(&EmailNotifier);
              alert_all(&[Box::new(EmailNotifier)]);
          }
        `,
      },
      notes: [
        { k: 'go', t: "Go style: keep interfaces small (one or two methods, like `io.Reader`) and declare them where they are **used**, not next to the implementation. \"Accept interfaces, return structs.\"" },
        { k: 'rust', t: "`impl Trait` is generic and resolved at compile time; `dyn Trait` is a runtime vtable like PHP. You can also implement your trait for types you do not own, such as `String`." },
        { k: 'laravel', t: "Laravel's container binds interface to implementation for you. In Go and Rust you usually pass the implementation in explicitly through a constructor." },
      ],
      docs: [
        { k: 'php', t: 'Object interfaces', u: 'https://www.php.net/manual/en/language.oop5.interfaces.php' },
        { k: 'go', t: 'Tour: interfaces', u: 'https://go.dev/tour/methods/9' },
        { k: 'rust', t: 'Book 10.2 Traits', u: 'https://doc.rust-lang.org/book/ch10-02-traits.html' },
      ],
      tags: ['interface', 'implements', 'trait', 'dyn', 'polymorphism', 'duck typing'],
    },
    {
      id: 'composition',
      title: 'Inheritance vs composition',
      why: "PHP code leans on `extends`, abstract classes and traits. Neither Go nor Rust has class inheritance: Go embeds structs to reuse fields and methods, Rust combines composition with default trait methods.",
      code: {
        php: C`
          <?php
          trait Timestamps
          {
              public ?string $createdAt = null;
              public function touch(): void { $this->createdAt = date('c'); }
          }

          abstract class Model
          {
              abstract public function table(): string;
              public function describe(): string { return "Model on {$this->table()}"; }
          }

          final class Post extends Model
          {
              use Timestamps;
              public function table(): string { return 'posts'; }
          }

          $p = new Post();
          $p->touch();
          echo $p->describe();
        `,
        go: C`
          type Timestamps struct {
              CreatedAt time.Time
          }

          func (t *Timestamps) Touch() { t.CreatedAt = time.Now() }

          type Post struct {
              Timestamps // embedded: fields and methods are promoted
              Title string
          }

          func main() {
              p := &Post{Title: "Hello"}
              p.Touch()                // promoted from Timestamps
              fmt.Println(p.CreatedAt) // same as p.Timestamps.CreatedAt
          }

          // Embedding is not inheritance: a Post is not a Timestamps,
          // and there is no parent:: or overridable "virtual" method.
        `,
        rust: C`
          trait Model {
              fn table(&self) -> &'static str;   // required ("abstract")
              fn describe(&self) -> String {      // default method
                  format!("Model on {}", self.table())
              }
          }

          #[derive(Default)]
          struct Timestamps { created_at: Option<u64> }

          #[derive(Default)]
          struct Post { title: String, ts: Timestamps } // has-a, not is-a

          impl Model for Post {
              fn table(&self) -> &'static str { "posts" }
          }

          fn main() {
              let p = Post { title: "Hello".into(), ..Default::default() };
              println!("{} {} {:?}", p.title, p.describe(), p.ts.created_at);
          }
        `,
      },
      notes: [
        { k: 'tip', t: "Swap \"is-a\" for \"has-a\" plus interfaces/traits. Most Laravel-style base classes become a small struct you embed or hold as a field." },
        { k: 'go', t: "Embedding is the closest thing to a PHP trait: promoted methods, zero boilerplate. An embedded type's method cannot call back into the outer type." },
        { k: 'rust', t: "Default trait methods are like concrete methods on an abstract class, but traits cannot hold fields: shared data lives in a struct you compose in." },
      ],
      docs: [
        { k: 'php', t: 'Traits', u: 'https://www.php.net/manual/en/language.oop5.traits.php' },
        { k: 'go', t: 'Go by Example: embedding', u: 'https://gobyexample.com/struct-embedding' },
        { k: 'rust', t: 'Book 10.2 Default implementations', u: 'https://doc.rust-lang.org/book/ch10-02-traits.html#default-implementations' },
      ],
      tags: ['extends', 'abstract', 'trait', 'embedding', 'inheritance', 'composition'],
    },
    {
      id: 'enums',
      title: 'Enums',
      why: "PHP 8.1 enums are a fixed set of cases with methods. Go has no enum type, only typed constants with `iota`. Rust enums are far more powerful: each variant can carry its own data, and `match` must cover every one.",
      code: {
        php: C`
          <?php
          enum Status: string
          {
              case Draft = 'draft';
              case Published = 'published';
              case Archived = 'archived';

              public function label(): string
              {
                  return match ($this) {
                      Status::Draft => 'Draft',
                      Status::Published => 'Live',
                      Status::Archived => 'Archived',
                  };
              }
          }

          $s = Status::from('published');
          echo $s->label(); // Live
        `,
        go: C`
          type Status int

          const (
              Draft     Status = iota // 0
              Published               // 1
              Archived                // 2
          )

          func (s Status) String() string { // fmt.Stringer
              switch s {
              case Draft:
                  return "Draft"
              case Published:
                  return "Live"
              case Archived:
                  return "Archived"
              }
              return "Unknown"
          }

          func main() {
              fmt.Println(Published)  // Live (fmt calls String())
              fmt.Println(Status(42)) // Unknown: any int is accepted
          }
        `,
        rust: C`
          #[derive(Debug, Clone, PartialEq)]
          enum Status {
              Draft,
              Published { at: String },           // variants carry data
              Archived { reason: Option<String> },
          }

          impl Status {
              fn label(&self) -> &str {
                  match self {                     // must cover every variant
                      Status::Draft => "Draft",
                      Status::Published { .. } => "Live",
                      Status::Archived { .. } => "Archived",
                  }
              }
          }

          fn main() {
              let s = Status::Published { at: "2026-12-05".into() };
              println!("{}", s.label());
              if let Status::Published { at } = &s { println!("since {at}"); }
          }
        `,
      },
      notes: [
        { k: 'go', t: "The compiler does not check that a `switch` covers every constant, and `Status(42)` is legal. The `exhaustive` linter (in golangci-lint) closes that gap." },
        { k: 'rust', t: "`Option` and `Result` are ordinary enums. Adding a variant breaks every non-exhaustive `match`, so the compiler lists each place you need to update." },
        { k: 'php', t: "`Status::from()` / `tryFrom()` become `FromStr` / `TryFrom` impls in Rust; serde can map enum variants to strings for you." },
      ],
      docs: [
        { k: 'php', t: 'Enumerations', u: 'https://www.php.net/manual/en/language.enumerations.php' },
        { k: 'go', t: 'Go by Example: enums', u: 'https://gobyexample.com/enums' },
        { k: 'rust', t: 'Book 6.1 Defining an enum', u: 'https://doc.rust-lang.org/book/ch06-01-defining-an-enum.html' },
      ],
      tags: ['enum', 'iota', 'match', 'switch', 'variant', 'sum type'],
    },
    {
      id: 'errors',
      title: 'Error handling',
      why: "PHP throws exceptions and catches them somewhere up the stack. Go returns an `error` value as the last result and you check it immediately. Rust returns `Result<T, E>` and the `?` operator passes errors up in one character.",
      code: {
        php: C`
          <?php
          final class UserNotFound extends RuntimeException {}

          function findUser(int $id): array
          {
              $users = [1 => ['name' => 'Ada']];
              return $users[$id] ?? throw new UserNotFound("user {$id}");
          }

          try {
              $user = findUser(2);
          } catch (UserNotFound $e) {
              echo 'Not found: ' . $e->getMessage();
          } finally {
              echo "\ndone";
          }
        `,
        go: C`
          type UserNotFound struct{ ID int } // a typed error

          func (e *UserNotFound) Error() string { return fmt.Sprintf("user %d not found", e.ID) }

          func FindUser(id int) (string, error) {
              users := map[int]string{1: "Ada"}
              name, ok := users[id]
              if !ok {
                  return "", fmt.Errorf("lookup: %w", &UserNotFound{ID: id}) // wrap
              }
              return name, nil
          }

          func main() {
              name, err := FindUser(2)
              if e, ok := errors.AsType[*UserNotFound](err); ok { // catch (UserNotFound $e)
                  fmt.Println("Not found:", e.ID) // searches the wrap chain
                  return
              }
              fmt.Println(name)
          }
        `,
        rust: C`
          use std::{collections::HashMap, fmt};

          #[derive(Debug)]
          enum UserError { NotFound(u32) }

          impl fmt::Display for UserError {
              fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
                  match self { UserError::NotFound(id) => write!(f, "user {id} not found") }
              }
          }
          impl std::error::Error for UserError {}

          fn find_user(id: u32) -> Result<String, UserError> {
              let users = HashMap::from([(1, "Ada".to_string())]);
              users.get(&id).cloned().ok_or(UserError::NotFound(id))
          }

          fn run() -> Result<(), Box<dyn std::error::Error>> {
              let name = find_user(2)?; // early-return on Err
              println!("{name}");
              Ok(())
          }

          fn main() {
              if let Err(e) = run() { eprintln!("Error: {e}"); }
          }
        `,
      },
      notes: [
        { k: 'go', t: "`if err != nil { return ..., err }` is normal Go, not a smell. Wrap with `%w` to add context; `errors.AsType` pulls a typed error out of the chain. For a fixed error value, declare a sentinel (`var ErrNotFound = errors.New(\"not found\")`) and test it with `errors.Is(err, ErrNotFound)`." },
        { k: 'go', t: "`panic`/`recover` exist but are for programmer bugs, not control flow. Do not use them as exceptions." },
        { k: 'rust', t: "`?` converts and returns the error for you. `.unwrap()` and `.expect()` crash on `Err`: fine in tests and prototypes, a bug in production paths." },
        { k: 'tip', t: "Real Rust projects drop the boilerplate above: `thiserror` derives error enums for libraries, `anyhow` gives apps one catch-all error with context." },
      ],
      docs: [
        { k: 'php', t: 'Exceptions', u: 'https://www.php.net/manual/en/class.exception.php' },
        { k: 'go', t: 'Blog: working with errors', u: 'https://go.dev/blog/go1.13-errors' },
        { k: 'rust', t: 'Book 9.2 Result', u: 'https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html' },
      ],
      tags: ['exception', 'try', 'catch', 'throw', 'error', 'result', '?', 'panic', 'thiserror', 'anyhow', 'errors.AsType'],
    },
    {
      id: 'modules', norun: ['rust'], // needs packages, files, a database or a server: no playground button
      title: 'Namespaces, packages and modules',
      why: "PHP maps namespaces to folders through Composer's PSR-4 autoloader. In Go a directory **is** a package, imported by module path. In Rust you declare the module tree yourself with `mod`, and files are not loaded unless declared.",
      code: {
        php: C`
          <?php
          // src/Billing/Invoice.php   (composer.json: "App\\": "src/")
          namespace App\Billing;

          use App\Support\Money;        // import a class
          use function App\Support\format_money;

          final class Invoice
          {
              public function __construct(private Money $total) {}

              public function label(): string
              {
                  return format_money($this->total);
              }
          }

          // elsewhere:
          // use App\Billing\Invoice;
          // $i = new Invoice(new Money(1000));
        `,
        go: C`
          // go.mod:  module example.com/shop
          //
          // shop/
          //   main.go             package main
          //   billing/invoice.go  package billing
          //   internal/money/     importable only inside example.com/shop

          // billing/invoice.go
          package billing

          import "example.com/shop/internal/money"

          type Invoice struct {
              Total money.Money // exported: capital letters
          }

          func (i Invoice) Label() string { return i.Total.Format() }

          // main.go
          // import "example.com/shop/billing"
          // inv := billing.Invoice{Total: money.New(1000)}
        `,
        rust: C`
          // src/main.rs         crate root
          // src/billing/mod.rs  (or src/billing.rs)
          // src/billing/invoice.rs

          // src/main.rs
          mod billing;                     // files are not auto-loaded
          use billing::invoice::Invoice;

          fn main() {
              let i = Invoice::new(1000);
              println!("{}", i.total());
          }

          // src/billing/mod.rs
          pub mod invoice;

          // src/billing/invoice.rs
          pub struct Invoice { total: u64 }

          impl Invoice {
              pub fn new(total: u64) -> Self { Self { total } }
              pub fn total(&self) -> u64 { self.total }
              pub(crate) fn audit(&self) {} // visible inside this crate only
          }
        `,
      },
      notes: [
        { k: 'go', t: "All `.go` files in one directory share a package and see each other's unexported names. Import cycles are a compile error, which forces a clean dependency direction." },
        { k: 'go', t: "An `internal/` directory can only be imported by code under its parent: Go's version of package-private." },
        { k: 'rust', t: "A **crate** is one compilation unit (a library or a binary); modules live inside it. `pub(crate)` is the \"internal\" visibility." },
      ],
      docs: [
        { k: 'php', t: 'Namespaces', u: 'https://www.php.net/manual/en/language.namespaces.php' },
        { k: 'go', t: 'Organizing a Go module', u: 'https://go.dev/doc/modules/layout' },
        { k: 'rust', t: 'Book 7.2 Modules', u: 'https://doc.rust-lang.org/book/ch07-02-defining-modules-to-control-scope-and-privacy.html' },
      ],
      tags: ['namespace', 'use', 'import', 'package', 'mod', 'crate', 'psr-4', 'autoload', 'internal'],
    },
    {
      id: 'dependencies',
      title: 'Dependencies: Composer, Go modules, Cargo',
      why: "Each language has one standard tool that installs packages and writes a manifest plus a lock file. Composer pulls from Packagist, Go fetches modules straight from their source repos (through a proxy), and Cargo pulls from crates.io.",
      code: {
        php: C`
          // $ composer require guzzlehttp/guzzle
          // $ composer require --dev pestphp/pest
          // composer.json
          {
              "require": {
                  "php": "^8.4",
                  "guzzlehttp/guzzle": "^8.6"
              },
              "require-dev": {
                  "pestphp/pest": "^5.3"
              },
              "autoload": {
                  "psr-4": { "App\\": "src/" }
              }
          }
          // composer.lock pins exact versions: commit it for apps
        `,
        go: C`
          // $ go mod init example.com/shop
          // $ go get github.com/go-chi/chi/v5@latest
          // $ go mod tidy      # add missing, drop unused
          // go.mod
          module example.com/shop

          go 1.26

          require github.com/go-chi/chi/v5 v5.5.0

          require golang.org/x/sync v0.19.0 // indirect

          // go.sum holds checksums: commit it.
          // Modules are cached in $GOPATH/pkg/mod, no vendor/ by default.
          // Dev tools: go get -tool <pkg>, then go tool <name>
        `,
        rust: C`
          # $ cargo new shop
          # $ cargo add serde --features derive
          # $ cargo add tokio --features full
          # $ cargo add --dev pretty_assertions
          # Cargo.toml
          [package]
          name = "shop"
          version = "0.1.0"
          edition = "2024"

          [dependencies]
          serde = { version = "1", features = ["derive"] }
          tokio = { version = "1", features = ["full"] }

          [dev-dependencies]
          pretty_assertions = "1"

          # Cargo.lock pins exact versions: commit it for apps.
        `,
      },
      notes: [
        { k: 'go', t: "Go uses **minimal version selection**: it picks the oldest version that satisfies every requirement, not the newest. Major versions 2+ change the import path (`/v5`)." },
        { k: 'rust', t: "`\"1\"` in Cargo means `^1` like Composer's caret. Cargo **features** switch optional parts of a crate on, which keeps compile times and binaries small." },
        { k: 'tip', t: "`composer outdated` ≈ `go list -m -u all` ≈ `cargo update --dry-run` (or the `cargo-outdated` plugin)." },
      ],
      docs: [
        { k: 'php', t: 'Composer basic usage', u: 'https://getcomposer.org/doc/01-basic-usage.md' },
        { k: 'go', t: 'go.mod reference', u: 'https://go.dev/doc/modules/gomod-ref' },
        { k: 'rust', t: 'Cargo manifest format', u: 'https://doc.rust-lang.org/cargo/reference/manifest.html' },
      ],
      tags: ['composer', 'go mod', 'cargo', 'packagist', 'crates.io', 'lock file', 'semver'],
    },
    {
      id: 'generics', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'Generics',
      why: "PHP has generics only in docblocks, checked by PHPStan or Psalm and ignored at runtime. Go and Rust check type parameters in the compiler; Rust adds trait bounds that say what a type must be able to do.",
      code: {
        php: C`
          <?php
          /**
           * @template T
           */
          final class Collection
          {
              /** @param list<T> $items */
              public function __construct(private array $items) {}

              /** @return T|null */
              public function first(): mixed
              {
                  return $this->items[0] ?? null;
              }
          }

          /** @var Collection<User> $users */
          $users = new Collection([new User('ada@example.com')]);
          $first = $users->first(); // PHPStan knows: User|null
          // At runtime PHP does not check T at all.
        `,
        go: C`
          type Number interface {
              ~int | ~int64 | ~float64 // type-set constraint
          }

          func Sum[T Number](xs []T) T {
              var total T
              for _, x := range xs {
                  total += x
              }
              return total
          }

          type Stack[T any] struct{ items []T }

          func (s *Stack[T]) Push(v T) { s.items = append(s.items, v) }

          func (s *Stack[T]) Pop() (T, bool) {
              var zero T
              if len(s.items) == 0 {
                  return zero, false
              }
              v := s.items[len(s.items)-1]
              s.items = s.items[:len(s.items)-1]
              return v, true
          }

          // Sum([]float64{1.5, 2.5}) == 4;  s := &Stack[string]{}
        `,
        rust: C`
          use std::fmt::Display;
          use std::iter::Sum;

          fn total<T: Sum<T> + Copy>(xs: &[T]) -> T {
              xs.iter().copied().sum()
          }

          fn print_all<T>(items: &[T])
          where
              T: Display, // trait bound: T must be printable
          {
              for i in items { println!("{i}"); }
          }

          struct Stack<T> { items: Vec<T> }

          impl<T> Stack<T> {
              fn new() -> Self { Self { items: Vec::new() } }
              fn push(&mut self, v: T) { self.items.push(v); }
              fn pop(&mut self) -> Option<T> { self.items.pop() }
          }

          fn main() {
              println!("{}", total(&[1.5, 2.5])); // 4
              print_all(&["a", "b"]);
              let mut s = Stack::new();
              s.push("a");
              let _ = s.pop();
          }
        `,
      },
      notes: [
        { k: 'php', t: "Run PHPStan at level 6+ (or Larastan in Laravel) to get real value from `@template`. It is the closest PHP gets to compiler-checked generics." },
        { k: 'go', t: "Constraints are interfaces listing a type set. `any` is an alias for `interface{}`, roughly PHP's `mixed`. Interface methods cannot declare their own type parameters." },
        { k: 'tip', t: "New in Go 1.27: generic methods. A method may declare its own type parameters, e.g. `func (s *Stack[T]) Map[U any](f func(T) U) []U`; before 1.27 that had to be a package-level function." },
        { k: 'rust', t: "Generics are monomorphised (a copy per concrete type), so they cost nothing at runtime. Bounds (`T: Display`) unlock what you may call on `T`." },
      ],
      docs: [
        { k: 'php', t: 'PHPStan: generics', u: 'https://phpstan.org/blog/generics-in-php-using-phpdocs' },
        { k: 'go', t: 'Tutorial: generics', u: 'https://go.dev/doc/tutorial/generics' },
        { k: 'rust', t: 'Book 10.1 Generic types', u: 'https://doc.rust-lang.org/book/ch10-01-syntax.html' },
      ],
      tags: ['generics', 'template', 'type parameter', 'constraint', 'trait bound', 'where', 'any'],
    },
    {
      id: 'collections-fp', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'Map, filter, reduce and collections',
      why: "PHP has `array_map`/`array_filter` and Laravel's fluent `collect()`. Go prefers plain loops plus helpers from the `slices` and `maps` packages. Rust iterator chains read almost exactly like Laravel collections and compile to tight loops.",
      code: {
        php: C`
          <?php
          $orders = [
              ['id' => 1, 'total' => 120, 'paid' => true],
              ['id' => 2, 'total' => 80,  'paid' => false],
              ['id' => 3, 'total' => 200, 'paid' => true],
          ];

          $paidTotal = array_sum(array_map(
              fn ($o) => $o['total'],
              array_filter($orders, fn ($o) => $o['paid']),
          )); // 320

          // Laravel collections read left to right:
          $paidTotal = collect($orders)->where('paid', true)->sum('total');
          $ids = collect($orders)->pluck('id')->all(); // [1, 2, 3]
          $hasBig = collect($orders)->contains(fn ($o) => $o['total'] > 150);
        `,
        go: C`
          type Order struct {
              ID, Total int
              Paid      bool
          }

          orders := []Order{{1, 120, true}, {2, 80, false}, {3, 200, true}}

          // Idiomatic Go: a plain loop
          paidTotal := 0
          ids := make([]int, 0, len(orders))
          for _, o := range orders {
              if o.Paid {
                  paidTotal += o.Total
              }
              ids = append(ids, o.ID)
          }

          // Helpers from the std slices package
          hasBig := slices.ContainsFunc(orders, func(o Order) bool { return o.Total > 150 })
          firstUnpaid := slices.IndexFunc(orders, func(o Order) bool { return !o.Paid })
          fmt.Println(paidTotal, ids, hasBig, firstUnpaid) // 320 [1 2 3] true 1
        `,
        rust: C`
          struct Order { id: u32, total: u32, paid: bool }

          fn main() {
              let orders = vec![
                  Order { id: 1, total: 120, paid: true },
                  Order { id: 2, total: 80, paid: false },
                  Order { id: 3, total: 200, paid: true },
              ];

              let paid_total: u32 = orders.iter()
                  .filter(|o| o.paid)
                  .map(|o| o.total)
                  .sum(); // 320; nothing runs until .sum()

              let ids: Vec<u32> = orders.iter().map(|o| o.id).collect();
              let has_big = orders.iter().any(|o| o.total > 150);
              let (paid, unpaid): (Vec<&Order>, Vec<&Order>) =
                  orders.iter().partition(|o| o.paid);

              println!("{paid_total} {ids:?} {has_big} {} {}", paid.len(), unpaid.len());
          }
        `,
      },
      notes: [
        { k: 'rust', t: "`iter()` borrows items, `into_iter()` consumes the collection, `iter_mut()` lets you change items in place. `collect()` needs a target type, given by annotation or turbofish `::<Vec<_>>`." },
        { k: 'go', t: "No `map`/`filter` in the standard library. Since Go 1.23 range-over-func iterators exist (`slices.Collect`, `maps.Keys`), but a `for` loop is still the house style." },
        { k: 'tip', t: "New in PHP 8.5: the pipe operator `|>` chains plain functions left to right. With PHP 8.6 partial application it reads like a collection: `$orders |> array_filter(?, fn ($o) => $o['paid']) |> array_column(?, 'total') |> array_sum(...)`." },
        { k: 'warn', t: "PHP's `array_filter` keeps the original keys, so `[0 => .., 2 => ..]` surprises people. Go slices and Rust `Vec`s never have gaps." },
      ],
      docs: [
        { k: 'php', t: 'array_map', u: 'https://www.php.net/manual/en/function.array-map.php' },
        { k: 'go', t: 'slices package', u: 'https://pkg.go.dev/slices' },
        { k: 'rust', t: 'Book 13.2 Iterators', u: 'https://doc.rust-lang.org/book/ch13-02-iterators.html' },
      ],
      tags: ['array_map', 'array_filter', 'collect', 'iterator', 'slices', 'map', 'filter', 'reduce', 'sum', 'pluck'],
    },
    {
      id: 'json',
      title: 'JSON encode and decode',
      why: "PHP turns arrays and objects into JSON with `json_encode`. Go maps JSON onto structs using field tags. Rust uses `serde`, which derives the conversion code at compile time and rejects data that does not match the type.",
      code: {
        php: C`
          <?php
          final class User implements JsonSerializable
          {
              public function __construct(
                  public int $id,
                  public string $email,
                  public ?string $nickname = null,
              ) {}

              public function jsonSerialize(): array
              {
                  return array_filter(get_object_vars($this), fn ($v) => $v !== null);
              }
          }

          echo json_encode(new User(1, 'ada@example.com'));
          // {"id":1,"email":"ada@example.com"}

          $data = json_decode('{"id":2,"email":"bob@example.com"}', true, flags: JSON_THROW_ON_ERROR);
          echo $data['email'];
        `,
        go: C`
          type User struct {
              ID       int    \`json:"id"\`
              Email    string \`json:"email"\`
              Nickname string \`json:"nickname,omitempty"\` // skip if empty
              Password string \`json:"-"\`                  // never encoded
          }

          func main() {
              b, err := json.Marshal(User{ID: 1, Email: "ada@example.com"})
              if err != nil { log.Fatal(err) }
              fmt.Println(string(b)) // {"id":1,"email":"ada@example.com"}

              var u User
              err = json.Unmarshal([]byte(\`{"id":2,"email":"bob@example.com"}\`), &u)
              if err != nil { log.Fatal(err) }
              fmt.Println(u.Email)

              var m map[string]any // unknown shape, like an assoc array
              _ = json.Unmarshal(b, &m)
          }
        `,
        rust: C`
          // Cargo.toml: serde = { version = "1", features = ["derive"] }, serde_json = "1"
          use serde::{Deserialize, Serialize};

          #[derive(Serialize, Deserialize, Debug)]
          struct User {
              id: u32,
              email: String,
              #[serde(skip_serializing_if = "Option::is_none")]
              nickname: Option<String>,
              #[serde(skip)]
              password: String, // never (de)serialised
          }

          fn main() -> Result<(), serde_json::Error> {
              let u = User { id: 1, email: "ada@example.com".into(), nickname: None, password: String::new() };
              println!("{}", serde_json::to_string(&u)?); // {"id":1,"email":"ada@example.com"}

              let bob: User = serde_json::from_str(r#"{"id":2,"email":"bob@example.com"}"#)?;
              println!("{}", bob.email);

              let v: serde_json::Value = serde_json::from_str(r#"{"any":"shape"}"#)?;
              println!("{}", v["any"]); // untyped access
              Ok(())
          }
        `,
      },
      notes: [
        { k: 'go', t: "Only **exported** (Capitalised) fields are encoded. A lowercase field is silently skipped, a classic first-week bug." },
        { k: 'rust', t: "A missing required field or wrong type is an `Err`, not a silent `null`. `Option<T>` fields may be absent. Use `#[serde(rename_all = \"camelCase\")]` to match JS-style keys." },
        { k: 'php', t: "`json_decode` returns `null` on bad input unless you pass `JSON_THROW_ON_ERROR`. Laravel API Resources play the role of the explicit response structs here." },
        { k: 'tip', t: "New in Go 1.27: `encoding/json/v2` joins the standard library with stricter defaults (it rejects invalid UTF-8 and duplicate keys), and `encoding/json` now runs on the v2 engine with unchanged behaviour." },
      ],
      docs: [
        { k: 'php', t: 'json_encode', u: 'https://www.php.net/manual/en/function.json-encode.php' },
        { k: 'go', t: 'encoding/json', u: 'https://pkg.go.dev/encoding/json' },
        { k: 'rust', t: 'Serde derive', u: 'https://serde.rs/derive.html' },
      ],
      tags: ['json', 'json_encode', 'json_decode', 'marshal', 'unmarshal', 'serde', 'struct tags'],
    },
    {
      id: 'files', norun: ['php', 'rust'], // needs packages, files, a database or a server: no playground button
      title: 'Reading and writing files',
      why: "Same three moves in each language: read a whole file, append to one, and stream a big file line by line. Go cleans up with `defer`; Rust closes the file automatically when it goes out of scope.",
      code: {
        php: C`
          <?php
          // Whole file at once
          $config = file_get_contents('config.txt');
          file_put_contents('out.txt', "hello\n", FILE_APPEND);

          // Line by line (memory friendly)
          $fh = fopen('access.log', 'r');
          while (($line = fgets($fh)) !== false) {
              if (str_contains($line, 'ERROR')) {
                  echo $line;
              }
          }
          fclose($fh);

          // Laravel: Storage::disk('local')->get('config.txt');
        `,
        go: C`
          func main() {
              data, err := os.ReadFile("config.txt") // []byte
              if err != nil { log.Fatal(err) }
              fmt.Print(string(data))

              out, err := os.OpenFile("out.txt", os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
              if err != nil { log.Fatal(err) }
              defer out.Close() // runs when main returns
              out.WriteString("hello\n")

              in, err := os.Open("access.log")
              if err != nil { log.Fatal(err) }
              defer in.Close()

              sc := bufio.NewScanner(in)
              for sc.Scan() {
                  if strings.Contains(sc.Text(), "ERROR") {
                      fmt.Println(sc.Text())
                  }
              }
              if err := sc.Err(); err != nil { log.Fatal(err) }
          }
        `,
        rust: C`
          use std::fs::{self, OpenOptions};
          use std::io::{self, BufRead, BufReader, Write};

          fn main() -> io::Result<()> {
              let config = fs::read_to_string("config.txt")?;
              print!("{config}");

              let mut out = OpenOptions::new().append(true).create(true).open("out.txt")?;
              writeln!(out, "hello")?;

              let file = fs::File::open("access.log")?;
              for line in BufReader::new(file).lines() {
                  let line = line?;
                  if line.contains("ERROR") {
                      println!("{line}");
                  }
              }
              Ok(()) // files close when they go out of scope
          }
        `,
      },
      notes: [
        { k: 'go', t: "`defer` is Go's `finally` for cleanup; deferred calls run in reverse order when the function returns." },
        { k: 'rust', t: "`read_to_string` fails on invalid UTF-8; use `fs::read` for raw bytes. Cleanup happens through `Drop` (RAII), so there is no `fclose`." },
        { k: 'tip', t: "New in PHP 8.6: a stream context with `'error_mode' => StreamErrorMode::Exception` makes `file_get_contents()` and friends throw `StreamException` instead of returning `false` with a warning, closer to Go's `err` and Rust's `Result`." },
        { k: 'tip', t: "In all three, read large logs line by line with a buffered reader instead of loading the whole file into memory." },
      ],
      docs: [
        { k: 'php', t: 'file_get_contents', u: 'https://www.php.net/manual/en/function.file-get-contents.php' },
        { k: 'go', t: 'Go by Example: reading files', u: 'https://gobyexample.com/reading-files' },
        { k: 'rust', t: 'std::fs', u: 'https://doc.rust-lang.org/std/fs/index.html' },
      ],
      tags: ['file', 'fopen', 'file_get_contents', 'os.ReadFile', 'bufio', 'BufReader', 'defer', 'io'],
    },
    {
      id: 'testing', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'Unit testing',
      why: "PHP needs PHPUnit or Pest from Composer. Go and Rust ship a test runner in the toolchain: `go test` finds `_test.go` files, and `cargo test` runs `#[test]` functions that usually sit next to the code they test.",
      code: {
        php: C`
          <?php
          // tests/Unit/SlugTest.php  — run: ./vendor/bin/pest
          function slug(string $s): string
          {
              return strtolower(trim(preg_replace('/[^a-z0-9]+/i', '-', $s), '-'));
          }

          it('slugifies titles', function (string $in, string $out) {
              expect(slug($in))->toBe($out);
          })->with([
              ['Hello World', 'hello-world'],
              ['  PHP & Go!  ', 'php-go'],
          ]);

          // PHPUnit style:
          // $this->assertSame('hello-world', slug('Hello World'));
        `,
        go: C`
          // slug_test.go (same package)  — run: go test ./...
          package text

          import "testing"

          func TestSlug(t *testing.T) {
              tests := []struct {
                  name, in, want string
              }{
                  {"spaces", "Hello World", "hello-world"},
                  {"symbols", "  PHP & Go!  ", "php-go"},
              }
              for _, tt := range tests { // table-driven test
                  t.Run(tt.name, func(t *testing.T) {
                      if got := Slug(tt.in); got != tt.want {
                          t.Errorf("Slug(%q) = %q, want %q", tt.in, got, tt.want)
                      }
                  })
              }
          }
        `,
        rust: C`
          // src/text.rs  — run: cargo test
          pub fn slug(s: &str) -> String {
              s.split(|c: char| !c.is_ascii_alphanumeric())
                  .filter(|p| !p.is_empty())
                  .map(|p| p.to_lowercase())
                  .collect::<Vec<_>>()
                  .join("-")
          }

          #[cfg(test)] // compiled only for cargo test
          mod tests {
              use super::*;

              #[test]
              fn slugifies_titles() {
                  assert_eq!(slug("Hello World"), "hello-world");
                  assert_eq!(slug("  PHP & Go!  "), "php-go");
              }

              #[test]
              #[should_panic]
              fn panics_are_testable() { panic!("expected"); }
          }
        `,
      },
      notes: [
        { k: 'go', t: "There is no assertion library in std; `if got != want { t.Errorf(...) }` is idiomatic. `testify` is the popular add-on. Benchmarks are `func BenchmarkX(b *testing.B)` with a `for b.Loop() { ... }` body." },
        { k: 'rust', t: "Unit tests live in the same file; integration tests go in `tests/`; code examples in `///` doc comments run as doc tests too." },
        { k: 'tip', t: "Useful flags: `go test -race -cover ./...` and `cargo test -- --nocapture` (show `println!` output)." },
      ],
      docs: [
        { k: 'php', t: 'Pest: writing tests', u: 'https://pestphp.com/docs/writing-tests' },
        { k: 'go', t: 'testing package', u: 'https://pkg.go.dev/testing' },
        { k: 'rust', t: 'Book 11.1 Writing tests', u: 'https://doc.rust-lang.org/book/ch11-01-writing-tests.html' },
      ],
      tags: ['test', 'phpunit', 'pest', 'go test', 'cargo test', 'assert', 'table-driven', 'tdd'],
    },
    {
      id: 'dates-time', norun: ['rust'], // needs packages, files, a database or a server: no playground button
      title: 'Dates, times and durations',
      why: "PHP has `DateTimeImmutable` built in and Laravel adds Carbon. Go's `time` package formats with a reference date instead of `Y-m-d` letters. Rust's standard library only has durations and instants; calendar dates come from `chrono` or `jiff`.",
      code: {
        php: C`
          <?php
          $tz = new DateTimeZone('America/Toronto');
          $now = new DateTimeImmutable('now', $tz);

          $due = $now->modify('+14 days');
          echo $due->format('Y-m-d H:i');           // 2026-12-19 09:30

          $xmas = DateTimeImmutable::createFromFormat('Y-m-d', '2026-12-25', $tz);
          $days = $now->diff($xmas)->days;

          // Laravel / Carbon:
          // now()->addDays(14)->toDateString();
          // Carbon::parse('2026-12-25')->diffForHumans();
        `,
        go: C`
          func main() {
              loc, err := time.LoadLocation("America/Toronto")
              if err != nil { log.Fatal(err) }
              now := time.Now().In(loc)

              due := now.AddDate(0, 0, 14)
              fmt.Println(due.Format("2006-01-02 15:04")) // reference-date layout

              xmas, err := time.ParseInLocation("2006-01-02", "2026-12-25", loc)
              if err != nil { log.Fatal(err) }
              days := int(xmas.Sub(now).Hours() / 24)

              timeout := 90 * time.Second // a time.Duration
              fmt.Println(days, timeout)  // ... 1m30s
          }
        `,
        rust: C`
          // Cargo.toml: chrono = "0.4", chrono-tz = "0.10"
          use chrono::{Duration, NaiveDate, Utc};
          use chrono_tz::America::Toronto;

          fn main() {
              let now = Utc::now().with_timezone(&Toronto);

              let due = now + Duration::days(14);
              println!("{}", due.format("%Y-%m-%d %H:%M"));

              let xmas = NaiveDate::parse_from_str("2026-12-25", "%Y-%m-%d").unwrap();
              let days = (xmas - now.date_naive()).num_days();

              let timeout = std::time::Duration::from_secs(90); // std: durations only
              println!("{days} {timeout:?}"); // ... 90s
          }
        `,
      },
      notes: [
        { k: 'go', t: "Layouts are written with the reference time **Mon Jan 2 15:04:05 MST 2006** (1-2-3-4-5-6-7). `Y-m-d` becomes `2006-01-02`, `H:i` becomes `15:04`." },
        { k: 'rust', t: "`chrono` is the most used crate; `jiff` is a newer option with stronger time-zone and DST handling. Both treat dates as values, like `DateTimeImmutable`." },
        { k: 'warn', t: "Store UTC in the database and convert at the edges, in all three. Go's `time.Time` and Rust's chrono types are values, so there is no mutable-DateTime trap." },
        { k: 'tip', t: "New in PHP 8.6: a built-in `\\Time\\Duration` value (`Duration::fromSeconds(90)`), PHP's counterpart to Go's `time.Duration` and Rust's `std::time::Duration`." },
      ],
      docs: [
        { k: 'php', t: 'DateTimeImmutable', u: 'https://www.php.net/manual/en/class.datetimeimmutable.php' },
        { k: 'go', t: 'time package', u: 'https://pkg.go.dev/time' },
        { k: 'rust', t: 'chrono docs', u: 'https://docs.rs/chrono/latest/chrono/' },
      ],
      tags: ['date', 'time', 'carbon', 'datetime', 'timezone', 'duration', 'chrono', 'jiff', 'format'],
    },
  ],
});
}
