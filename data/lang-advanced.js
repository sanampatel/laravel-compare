{ const C = PG.C;
PG.level('lang', {
  id: 'advanced', order: 3, title: 'Advanced',
  blurb: 'Memory, concurrency, the network and the build. This is where Go and Rust stop looking like "PHP with types" and work in a different way, because both run as long-lived processes rather than a fresh process per request.',
  docs: [
    { k: 'php', t: 'Fibers', u: 'https://www.php.net/manual/en/language.fibers.php' },
    { k: 'php', t: 'OPcache', u: 'https://www.php.net/manual/en/book.opcache.php' },
    { k: 'php', t: 'FFI', u: 'https://www.php.net/manual/en/book.ffi.php' },
    { k: 'go', t: 'Effective Go', u: 'https://go.dev/doc/effective_go' },
    { k: 'go', t: 'The Go memory model', u: 'https://go.dev/ref/mem' },
    { k: 'go', t: 'Diagnostics', u: 'https://go.dev/doc/diagnostics' },
    { k: 'rust', t: 'Tokio tutorial', u: 'https://tokio.rs/tokio/tutorial' },
    { k: 'rust', t: 'The Rustonomicon', u: 'https://doc.rust-lang.org/nomicon/' },
    { k: 'rust', t: 'Async book', u: 'https://rust-lang.github.io/async-book/' },
  ],
  topics: [
    {
      id: 'memory',
      title: 'Memory model',
      why: 'PHP counts references and throws everything away at the end of the request. Go uses a tracing garbage collector in a long-lived process. Rust has no collector: every value has one owner and is freed when that owner goes out of scope.',
      code: {
        php: C`
          <?php
          function build(): array {
              $user = new User("Ada");   // refcount = 1
              $copy = $user;             // same object, refcount = 2
              unset($copy);              // refcount = 1
              $rows = range(1, 1_000_000);
              return $rows;              // $user freed here (refcount 0)
          }

          // Cycles ($a->b = $b; $b->a = $a) need the cycle collector:
          gc_collect_cycles();
          echo memory_get_peak_usage(true);
          // End of request: PHP-FPM throws everything away anyway.
        `,
        go: C`
          type User struct{ Name string }

          func newUser(name string) *User {
          	u := User{Name: name} // escapes to the heap: pointer outlives the call
          	return &u
          }

          func sum() int {
          	nums := [3]int{1, 2, 3} // stays on the stack, no GC work
          	return nums[0] + nums[1] + nums[2]
          }

          // go build -gcflags=-m      prints escape-analysis decisions
          // GOGC=200 GOMEMLIMIT=512MiB tune the collector at runtime
        `,
        rust: C`
          struct User { name: String }

          impl Drop for User {                 // like __destruct, but deterministic
              fn drop(&mut self) { println!("freeing {}", self.name); }
          }

          fn main() {
              let a = User { name: "Ada".into() };
              let b = a;                       // ownership MOVES to b
              // println!("{}", a.name);       // compile error: value moved
              {
                  let _tmp = User { name: "Tmp".into() };
              }                                // "freeing Tmp": end of scope
              println!("{}", b.name);
          }                                    // "freeing Ada": no GC, no refcount
        `,
      },
      notes: [
        { k: 'php', t: 'Memory leaks rarely hurt in PHP-FPM because each request starts clean. They matter in **Octane**, queue workers and long-running daemons, which behave like Go and Rust processes.' },
        { k: 'go', t: 'Returning a pointer to a local variable is fine in Go: the compiler moves it to the heap. Fewer heap allocations means less GC work, so `-benchmem` allocation counts are worth watching.' },
        { k: 'rust', t: 'Assignment **moves** heap data such as `String` and `Vec`. Types that are `Copy` (integers, `bool`, `char`) are copied instead. Use `.clone()` when you really want a second copy.' },
        { k: 'tip', t: 'New in Go 1.26: the **Green Tea** garbage collector (an experiment in 1.25) is on by default, cutting GC overhead for programs that allocate many small objects.' },
      ],
      docs: [
        { k: 'php', t: 'Garbage collection', u: 'https://www.php.net/manual/en/features.gc.php' },
        { k: 'go', t: 'A guide to the Go GC', u: 'https://go.dev/doc/gc-guide' },
        { k: 'rust', t: 'Book 4.1: ownership', u: 'https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html' },
      ],
      tags: ['gc', 'garbage collector', 'ownership', 'move', 'drop', 'heap', 'stack', 'escape analysis', 'refcount'],
    },
    {
      id: 'borrowing', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'References, pointers & borrowing',
      why: 'PHP passes arrays by value (copy-on-write) and objects by handle, with `&` as an escape hatch. Go makes you choose between a value and a pointer. Rust lends values out as `&` (shared, read-only) or `&mut` (exclusive) borrows, and the compiler checks every one.',
      code: {
        php: C`
          <?php
          function addTag(array $tags): array { $tags[] = "new"; return $tags; } // copy-on-write
          function addTagRef(array &$tags): void { $tags[] = "new"; }            // by reference

          $tags = ["php"];
          $copy = addTag($tags);    // $tags unchanged
          addTagRef($tags);         // $tags mutated in place

          function renameUser(User $u): void { $u->name = "Grace"; }
          $user = new User("Ada");
          renameUser($user);        // objects are handles: caller sees "Grace"
        `,
        go: C`
          type User struct{ Name string }

          func renameCopy(u User) { u.Name = "Copy" }  // value: mutates a copy
          func rename(u *User)    { u.Name = "Grace" } // pointer: mutates caller's

          // Pointer receiver: the method can change the struct
          func (u *User) SetName(n string) { u.Name = n }

          func main() {
          	u := User{Name: "Ada"}
          	renameCopy(u)      // u.Name is still "Ada"
          	rename(&u)         // u.Name is now "Grace"
          	u.SetName("Linus") // Go takes &u for you
          	fmt.Println(u.Name)
          }
        `,
        rust: C`
          fn len(s: &String) -> usize { s.len() }   // shared borrow: read-only
          fn shout(s: &mut String) { s.push('!'); } // exclusive borrow: may mutate

          // Lifetime 'a: the returned &str may not outlive either input
          fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
              if a.len() >= b.len() { a } else { b }
          }

          fn main() {
              let mut name = String::from("Ada");
              let n = len(&name);     // any number of & borrows at once...
              shout(&mut name);       // ...or exactly one &mut, never both
              println!("{name} {n} {}", longest("php", "rust"));
          }
        `,
      },
      notes: [
        { k: 'go', t: 'Rule of thumb: use a **pointer receiver** if the method mutates the struct or the struct is large. Keep all methods on one type consistent.' },
        { k: 'rust', t: 'The borrow rule in one line: **many readers or one writer**, never both at the same time. It is what rules out data races at compile time.' },
        { k: 'rust', t: 'You rarely write lifetimes. The compiler infers them; you annotate when a function returns a reference and has several reference inputs (and no `&self`), or when a struct holds a reference.' },
        { k: 'tip', t: 'In function signatures, accept `&str` instead of `&String` and `&[T]` instead of `&Vec<T>`. They take strictly more inputs.' },
      ],
      docs: [
        { k: 'php', t: 'References explained', u: 'https://www.php.net/manual/en/language.references.php' },
        { k: 'go', t: 'Tour: pointers', u: 'https://go.dev/tour/moretypes/1' },
        { k: 'rust', t: 'Book 4.2: references & borrowing', u: 'https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html' },
        { k: 'rust', t: 'Book 10.3: lifetimes', u: 'https://doc.rust-lang.org/book/ch10-03-lifetime-syntax.html' },
      ],
      tags: ['&', '&mut', 'pointer', '*', 'lifetime', "'a", 'borrow checker', 'by reference', 'copy-on-write'],
    },
    {
      id: 'smart-pointers', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'Shared data & smart pointers',
      why: 'In PHP every object variable is already a shared handle. In Go, pointers and slices share data and the GC cleans up. Rust makes sharing explicit with wrapper types: `Box` (heap), `Rc`/`Arc` (shared ownership) and `RefCell`/`Mutex` (mutation through a shared handle).',
      code: {
        php: C`
          <?php
          $a = new Cart();
          $b = $a;               // same object (handle copy), like Rc
          $c = clone $a;         // explicit shallow copy
          $b->add('book');       // $a sees it too

          // Weak reference: cache without keeping the object alive
          $totals = new WeakMap();
          $totals[$a] = $a->total();
          unset($a, $b);         // entry disappears from $totals
          echo count($totals);   // 0
        `,
        go: C`
          type Node struct {
          	Val  int
          	Next *Node // pointer: optional, shared, recursive
          }

          func main() {
          	list := &Node{1, &Node{2, nil}}
          	shared := list  // both point at the same Node
          	shared.Val = 10 // list.Val is 10 too; GC frees it later

          	nums := []int{1, 2, 3, 4}
          	head := nums[:2] // shares the backing array with nums
          	head[0] = 99     // nums[0] is now 99
          	fmt.Println(list.Val, nums[0])
          }
        `,
        rust: C`
          use std::cell::RefCell;
          use std::rc::Rc;
          use std::sync::{Arc, Mutex};

          #[derive(Debug)]
          enum List { Cons(i32, Box<List>), Nil } // Box: heap + recursive type

          fn main() {
              let list = List::Cons(1, Box::new(List::Cons(2, Box::new(List::Nil))));

              let cart = Rc::new(RefCell::new(vec![10, 20])); // shared, one thread
              let alias = Rc::clone(&cart);                   // refcount 2
              alias.borrow_mut().push(30);                    // checked at runtime
              println!("{:?} rc={}", cart.borrow(), Rc::strong_count(&cart));

              let hits = Arc::new(Mutex::new(0));             // shared across threads
              *hits.lock().unwrap() += 1;
              println!("{list:?} {}", hits.lock().unwrap());
          }
        `,
      },
      notes: [
        { k: 'rust', t: 'Pick by need: `Box<T>` for one owner on the heap, `Rc<T>` for many owners on one thread, `Arc<T>` for many owners across threads. Add `RefCell` or `Mutex` inside only if you must mutate.' },
        { k: 'warn', t: '`Rc` cycles leak: Rust has no cycle collector like the one behind PHP’s `gc_collect_cycles()`. Use `Weak<T>` for back-references such as parent pointers, similar to PHP `WeakReference`.' },
        { k: 'go', t: 'Sub-slices alias the original array until `append` grows past capacity and copies. Use `slices.Clone` when you need an independent copy.' },
      ],
      docs: [
        { k: 'php', t: 'WeakMap', u: 'https://www.php.net/manual/en/class.weakmap.php' },
        { k: 'go', t: 'Go slices: usage and internals', u: 'https://go.dev/blog/slices-intro' },
        { k: 'rust', t: 'Book 15: smart pointers', u: 'https://doc.rust-lang.org/book/ch15-00-smart-pointers.html' },
      ],
      tags: ['Box', 'Rc', 'Arc', 'RefCell', 'Weak', 'WeakMap', 'clone', 'slice aliasing'],
    },
    {
      id: 'concurrency', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'Concurrency: processes, goroutines, threads',
      why: 'PHP gets parallelism from many processes: FPM workers, `pcntl_fork` or queue workers. Go starts thousands of cheap goroutines that talk over channels. Rust uses OS threads with channels, and the compiler refuses to build code that has a data race.',
      code: {
        php: C`
          <?php
          // PHP shares nothing between processes. Fork for parallel work...
          $pids = [];
          foreach (['a.csv', 'b.csv', 'c.csv'] as $file) {
              $pid = pcntl_fork();
              if ($pid === 0) { importCsv($file); exit(0); } // child
              $pids[] = $pid;
          }
          foreach ($pids as $pid) {
              pcntl_waitpid($pid, $status);
          }

          // ...or, far more common in Laravel, fan out to queue workers:
          // Bus::batch(array_map(fn ($f) => new ImportCsv($f), $files))->dispatch();
        `,
        go: C`
          func main() {
          	files := []string{"a.csv", "b.csv", "c.csv"}
          	results := make(chan string, len(files))
          	var wg sync.WaitGroup

          	for _, f := range files {
          		wg.Add(1)
          		go func() { // goroutine: starts with a ~2 KB stack
          			defer wg.Done()
          			results <- importCSV(f) // send on the channel
          		}()
          	}
          	wg.Wait()
          	close(results)
          	for r := range results { // receive until closed
          		fmt.Println(r)
          	}
          }
        `,
        rust: C`
          use std::sync::mpsc;
          use std::thread;

          fn main() {
              let files = ["a.csv", "b.csv", "c.csv"];
              let (tx, rx) = mpsc::channel();

              thread::scope(|s| {                // scoped threads may borrow \`files\`
                  for f in &files {
                      let tx = tx.clone();
                      s.spawn(move || tx.send(format!("imported {f}")).unwrap());
                  }
              });                                // every thread is joined here
              drop(tx);                          // close the channel

              for msg in rx {
                  println!("{msg}");
              }
          }
        `,
      },
      notes: [
        { k: 'go', t: '"Do not communicate by sharing memory; share memory by communicating." Channels carry ownership of data between goroutines. Run tests with `go test -race` to catch the races they do not cover.' },
        { k: 'go', t: 'Since Go 1.22 each loop iteration has its own `f`, so capturing it in a goroutine is safe. Go 1.25 also added `wg.Go(func(){...})`, which does the `Add`/`Done` for you.' },
        { k: 'rust', t: 'The `Send` and `Sync` marker traits decide what may cross threads. Trying to move an `Rc` into `thread::spawn` is a **compile error**, not a production bug.' },
        { k: 'tip', t: 'For CPU-bound parallel loops in Rust, the `rayon` crate turns `.iter()` into `.par_iter()` with no other changes.' },
      ],
      docs: [
        { k: 'php', t: 'PCNTL', u: 'https://www.php.net/manual/en/book.pcntl.php' },
        { k: 'go', t: 'Tour: concurrency', u: 'https://go.dev/tour/concurrency/1' },
        { k: 'rust', t: 'Book 16: fearless concurrency', u: 'https://doc.rust-lang.org/book/ch16-00-concurrency.html' },
      ],
      tags: ['goroutine', 'go func', 'channel', 'chan', 'WaitGroup', 'thread', 'spawn', 'mpsc', 'pcntl_fork', 'parallel', 'Send', 'Sync'],
    },
    {
      id: 'async', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'Async I/O',
      why: 'PHP 8.1 Fibers let libraries such as Amp and ReactPHP run many I/O calls on one thread. Go has no async/await: goroutines block cheaply and the runtime handles the waiting. Rust has `async`/`await` built into the language, but you choose a runtime such as Tokio to run it.',
      code: {
        php: C`
          <?php
          // composer require amphp/http-client (Fibers under the hood)
          use Amp\Http\Client\{HttpClientBuilder, Request};
          use function Amp\async;
          use function Amp\Future\await;

          $http = HttpClientBuilder::buildDefault();
          $urls = ['https://a.test', 'https://b.test'];

          $futures = array_map(
              fn ($url) => async(fn () => $http->request(new Request($url))->getBody()->buffer()),
              $urls,
          );
          $bodies = await($futures);   // both requests run concurrently

          // Laravel: Http::pool(fn (Pool $p) => [$p->get($urls[0]), $p->get($urls[1])]);
        `,
        go: C`
          // No async/await: block inside goroutines; the runtime parks them.
          func fetchAll(urls []string) []string {
          	bodies := make([]string, len(urls))
          	var wg sync.WaitGroup
          	for i, url := range urls {
          		wg.Add(1)
          		go func() {
          			defer wg.Done()
          			resp, err := http.Get(url)
          			if err != nil {
          				return
          			}
          			defer resp.Body.Close()
          			b, _ := io.ReadAll(resp.Body)
          			bodies[i] = string(b) // each goroutine owns one index
          		}()
          	}
          	wg.Wait()
          	return bodies
          }
        `,
        rust: C`
          // tokio = { version = "1", features = ["full"] }, reqwest = "0.12"
          async fn fetch(url: &str) -> reqwest::Result<String> {
              reqwest::get(url).await?.text().await
          }

          #[tokio::main]
          async fn main() {
              // join!: run both futures concurrently and wait for both
              let (a, b) = tokio::join!(fetch("https://a.test"), fetch("https://b.test"));
              println!("{} {}", a.is_ok(), b.is_ok());

              // spawn: a background task, like \`go func()\`
              let task = tokio::spawn(async { fetch("https://c.test").await.map(|s| s.len()) });
              let len = task.await.unwrap(); // JoinHandle -> Result
              println!("{len:?}");
          }
        `,
      },
      notes: [
        { k: 'rust', t: 'Futures are **lazy**: nothing happens until you `.await`, `join!` or `spawn` them. Calling an async fn on its own does nothing, which surprises people coming from JavaScript.' },
        { k: 'warn', t: 'Never block inside async Rust (`std::thread::sleep`, heavy CPU loops, sync file I/O). It stalls the whole worker thread. Use `tokio::time::sleep` or `tokio::task::spawn_blocking`.' },
        { k: 'go', t: 'Go avoids "function colouring": any function can do I/O, and any call can be made concurrent with `go`. The cost is that cancellation has to be passed by hand through `context.Context` (see next topic).' },
        { k: 'laravel', t: '`Http::pool()` and `Concurrency::run()` (Laravel 11+) cover most fan-out needs without leaving Laravel.' },
      ],
      docs: [
        { k: 'php', t: 'Fibers', u: 'https://www.php.net/manual/en/language.fibers.php' },
        { k: 'go', t: 'Go by Example: goroutines', u: 'https://gobyexample.com/goroutines' },
        { k: 'rust', t: 'Tokio tutorial', u: 'https://tokio.rs/tokio/tutorial' },
      ],
      tags: ['async', 'await', 'tokio', 'future', 'join!', 'Fiber', 'Amp', 'ReactPHP', 'Http::pool', 'non-blocking'],
    },
    {
      id: 'sync-state',
      title: 'Shared state, locks & atomics',
      why: 'PHP requests share no memory, so locks live in Redis or on disk. Go protects shared memory with `sync.Mutex`, `sync.Once` and `sync/atomic`. Rust wraps the data itself in `Mutex<T>` inside an `Arc`, so you cannot reach the data without taking the lock.',
      code: {
        php: C`
          <?php
          use Illuminate\Support\Facades\Cache;

          // Distributed lock (Redis/DB): one worker at a time across servers
          Cache::lock('invoice:42', 10)->block(5, function () {
              Invoice::find(42)->finalize();
          });

          // Plain PHP: an exclusive file lock on one machine
          $fp = fopen('/tmp/report.lock', 'c');
          if (flock($fp, LOCK_EX | LOCK_NB)) {
              buildReport();
              flock($fp, LOCK_UN);
          }
        `,
        go: C`
          type Counter struct {
          	mu   sync.Mutex
          	hits map[string]int
          }

          func (c *Counter) Inc(key string) {
          	c.mu.Lock()
          	defer c.mu.Unlock()
          	c.hits[key]++
          }

          var (
          	once  sync.Once
          	cfg   *Config
          	total atomic.Int64 // lock-free counter
          )

          func GetConfig() *Config {
          	once.Do(func() { cfg = loadConfig() }) // runs exactly once
          	total.Add(1)
          	return cfg
          }
        `,
        rust: C`
          use std::collections::HashMap;
          use std::sync::atomic::{AtomicU64, Ordering};
          use std::sync::{Arc, Mutex, OnceLock};
          use std::thread;

          static TOTAL: AtomicU64 = AtomicU64::new(0);
          static CONFIG: OnceLock<String> = OnceLock::new();

          fn main() {
              let hits = Arc::new(Mutex::new(HashMap::<String, u32>::new()));
              let handles: Vec<_> = (0..4).map(|_| {
                  let hits = Arc::clone(&hits);
                  thread::spawn(move || {
                      *hits.lock().unwrap().entry("home".into()).or_default() += 1;
                      TOTAL.fetch_add(1, Ordering::Relaxed);
                  })
              }).collect();
              for h in handles { h.join().unwrap(); }

              let cfg = CONFIG.get_or_init(|| "loaded once".to_string());
              println!("{:?} {} {cfg}", hits.lock().unwrap(), TOTAL.load(Ordering::Relaxed));
          }
        `,
      },
      notes: [
        { k: 'go', t: 'A plain Go `map` is **not** safe for concurrent writes; the runtime crashes with "concurrent map writes". Guard it with a mutex, or use `sync.Map` for read-heavy caches.' },
        { k: 'rust', t: 'The lock is released when the `MutexGuard` is dropped, usually at the end of the statement or block. There is no `Unlock()` to forget.' },
        { k: 'tip', t: 'Your Go or Rust service still needs Redis locks when it runs on several servers. In-process mutexes only protect one process, just as `flock` only protects one machine.' },
      ],
      docs: [
        { k: 'php', t: 'Laravel: atomic locks', u: 'https://laravel.com/php/docs/cache#atomic-locks' },
        { k: 'go', t: 'package sync', u: 'https://pkg.go.dev/sync' },
        { k: 'rust', t: 'Book 16.3: shared state', u: 'https://doc.rust-lang.org/book/ch16-03-shared-state.html' },
      ],
      tags: ['mutex', 'lock', 'RwLock', 'atomic', 'sync.Once', 'OnceLock', 'flock', 'Cache::lock', 'race condition'],
    },
    {
      id: 'cancellation', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'Timeouts & cancellation',
      why: 'PHP has a script-wide `set_time_limit` and per-call client timeouts. Go passes a `context.Context` down every call chain so work can be cancelled or given a deadline. In Rust, dropping a future cancels it, and `tokio::time::timeout`, `select!` and `CancellationToken` give you control over when.',
      code: {
        php: C`
          <?php
          set_time_limit(30);                    // whole script dies after 30 s

          $rates = Http::timeout(5)              // Laravel HTTP client
              ->connectTimeout(2)
              ->retry(3, 200)                    // 3 tries, 200 ms apart
              ->get('https://api.example.com/rates')
              ->json();

          // Guzzle directly
          $client = new GuzzleHttp\Client(['timeout' => 5.0]);

          // Cancelling work running elsewhere = a flag the job checks:
          // if (Cache::get("import:{$id}:cancelled")) return;
        `,
        go: C`
          func handler(w http.ResponseWriter, r *http.Request) {
          	// r.Context() is cancelled if the client disconnects
          	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
          	defer cancel()

          	req, _ := http.NewRequestWithContext(ctx, "GET", "https://api.example.com/rates", nil)
          	resp, err := http.DefaultClient.Do(req)
          	if errors.Is(err, context.DeadlineExceeded) {
          		http.Error(w, "upstream too slow", http.StatusGatewayTimeout)
          		return
          	}
          	if err != nil {
          		http.Error(w, err.Error(), http.StatusBadGateway)
          		return
          	}
          	defer resp.Body.Close()
          	io.Copy(w, resp.Body)
          }

          // Workers watch ctx.Done() in a select:
          // select { case <-ctx.Done(): return ctx.Err(); case job := <-jobs: ... }
        `,
        rust: C`
          use std::time::Duration;
          use tokio::time::{sleep, timeout};
          use tokio_util::sync::CancellationToken;

          async fn slow_call() -> u32 { sleep(Duration::from_secs(5)).await; 42 }

          #[tokio::main]
          async fn main() {
              match timeout(Duration::from_secs(2), slow_call()).await {
                  Ok(v) => println!("got {v}"),
                  Err(_) => println!("timed out"),  // the future is dropped = cancelled
              }

              let token = CancellationToken::new();
              let child = token.clone();
              let worker = tokio::spawn(async move {
                  tokio::select! {
                      _ = child.cancelled() => "stopped",
                      _ = sleep(Duration::from_secs(60)) => "finished",
                  }
              });
              token.cancel();
              println!("{}", worker.await.unwrap()); // "stopped"
          }
        `,
      },
      notes: [
        { k: 'go', t: 'Convention: `ctx context.Context` is the **first parameter** of any function that does I/O. Always `defer cancel()` to release the timer.' },
        { k: 'rust', t: 'Cancellation happens at `.await` points: a dropped future simply never resumes. Make sure state stays consistent if your code stops between two awaits.' },
        { k: 'tip', t: 'Set a timeout on every outbound HTTP call in all three languages. Go’s `http.DefaultClient` and Rust’s `reqwest::get` have **no** overall timeout by default.' },
      ],
      docs: [
        { k: 'php', t: 'Laravel HTTP client: timeouts', u: 'https://laravel.com/php/docs/http-client#timeout' },
        { k: 'go', t: 'package context', u: 'https://pkg.go.dev/context' },
        { k: 'rust', t: 'tokio::time::timeout', u: 'https://docs.rs/tokio/latest/tokio/time/fn.timeout.html' },
      ],
      tags: ['timeout', 'context', 'WithTimeout', 'cancel', 'deadline', 'select!', 'CancellationToken', 'set_time_limit'],
    },
    {
      id: 'http-server', norun: ['php', 'rust'], // needs packages, files, a database or a server: no playground button
      title: 'HTTP server from scratch',
      why: 'In PHP the web server (FPM, FrankenPHP or `php -S`) starts your script once per request. In Go and Rust your program is the server: it binds a port and lives for days. Go’s standard library has had method and path-parameter routing since 1.22. In Rust, `axum` is the usual choice.',
      code: {
        php: C`
          <?php
          // public/index.php — run: php -S localhost:8000 public/index.php
          $method = $_SERVER['REQUEST_METHOD'];
          $path   = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
          header('Content-Type: application/json');

          if ($method === 'GET' && preg_match('#^/users/(\d+)$#', $path, $m)) {
              echo json_encode(['id' => (int) $m[1], 'name' => 'Ada']);
              return;
          }

          http_response_code(404);
          echo json_encode(['error' => 'Not found']);
        `,
        go: C`
          func main() {
          	mux := http.NewServeMux()
          	mux.HandleFunc("GET /users/{id}", func(w http.ResponseWriter, r *http.Request) {
          		id, err := strconv.Atoi(r.PathValue("id"))
          		if err != nil {
          			http.Error(w, "bad id", http.StatusBadRequest)
          			return
          		}
          		w.Header().Set("Content-Type", "application/json")
          		json.NewEncoder(w).Encode(map[string]any{"id": id, "name": "Ada"})
          	})
          	log.Println("listening on :8000")
          	log.Fatal(http.ListenAndServe(":8000", mux)) // one long-running process
          }
        `,
        rust: C`
          // axum = "0.8", tokio = { version = "1", features = ["full"] }, serde_json = "1"
          use axum::{Json, Router, extract::Path, routing::get};
          use serde_json::{Value, json};

          async fn show_user(Path(id): Path<u64>) -> Json<Value> {
              Json(json!({ "id": id, "name": "Ada" }))  // bad id -> automatic 400
          }

          #[tokio::main]
          async fn main() {
              let app = Router::new().route("/users/{id}", get(show_user));
              let listener = tokio::net::TcpListener::bind("0.0.0.0:8000").await.unwrap();
              axum::serve(listener, app).await.unwrap();
          }
        `,
      },
      notes: [
        { k: 'go', t: 'Every request runs in its own goroutine. Anything global (maps, caches, counters) is **shared between requests**, which never happens in PHP-FPM.' },
        { k: 'rust', t: 'Axum handlers are plain async functions whose arguments are **extractors** (`Path`, `Query`, `Json`, `State`). If extraction fails, axum returns the 4xx for you.' },
        { k: 'tip', t: 'The PHP version is what Laravel’s router, middleware and request objects replace. Compare this topic with Routing and Request on the Frameworks page.' },
      ],
      docs: [
        { k: 'php', t: 'Built-in web server', u: 'https://www.php.net/manual/en/features.commandline.webserver.php' },
        { k: 'go', t: 'Routing enhancements (Go 1.22)', u: 'https://go.dev/blog/routing-enhancements' },
        { k: 'rust', t: 'axum docs', u: 'https://docs.rs/axum/latest/axum/' },
      ],
      tags: ['net/http', 'ServeMux', 'axum', 'router', 'php -S', 'ListenAndServe', 'PathValue', 'web server'],
    },
    {
      id: 'database', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'Talking to a database',
      why: 'PDO, `database/sql` and `sqlx` all play the same part: one connection API, prepared statements and transactions. The difference is how rows come back. PHP gives you arrays, Go makes you `Scan` columns into variables, and Rust maps rows onto a struct, optionally checking the SQL at compile time.',
      code: {
        php: C`
          <?php
          $pdo = new PDO('pgsql:host=localhost;dbname=app', 'app', 'secret', [
              PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
          ]);

          $stmt = $pdo->prepare('SELECT id, name, email FROM users WHERE id = :id');
          $stmt->execute(['id' => 42]);
          $user = $stmt->fetch(PDO::FETCH_ASSOC);   // array|false

          $pdo->beginTransaction();
          $pdo->prepare('UPDATE accounts SET balance = balance - ? WHERE id = ?')
              ->execute([100, 1]);
          $pdo->commit();
        `,
        go: C`
          import (
          	"database/sql"
          	_ "github.com/jackc/pgx/v5/stdlib" // registers the "pgx" driver
          )

          type User struct {
          	ID    int64
          	Name  string
          	Email string
          }

          func findUser(ctx context.Context, db *sql.DB, id int64) (User, error) {
          	var u User
          	err := db.QueryRowContext(ctx,
          		"SELECT id, name, email FROM users WHERE id = $1", id,
          	).Scan(&u.ID, &u.Name, &u.Email) // columns by position
          	if errors.Is(err, sql.ErrNoRows) {
          		return u, fmt.Errorf("user %d not found", id)
          	}
          	return u, err
          }
          // db, err := sql.Open("pgx", os.Getenv("DATABASE_URL")) — open ONCE, share it
        `,
        rust: C`
          // sqlx = { version = "0.8", features = ["runtime-tokio", "postgres"] }
          use sqlx::{FromRow, PgPool};

          #[derive(Debug, FromRow)]
          struct User { id: i64, name: String, email: String }

          async fn find_user(pool: &PgPool, id: i64) -> Result<Option<User>, sqlx::Error> {
              sqlx::query_as::<_, User>("SELECT id, name, email FROM users WHERE id = $1")
                  .bind(id)
                  .fetch_optional(pool)    // Ok(None) instead of an error
                  .await
          }

          // query_as! checks the SQL against a real database at compile time:
          // let u = sqlx::query_as!(User, "SELECT id, name, email FROM users WHERE id = $1", id)
          //     .fetch_one(&pool).await?;
        `,
      },
      notes: [
        { k: 'go', t: '`*sql.DB` is a **connection pool**, safe for concurrent use. Create it once at startup and pass it around. Never open a connection per request as you would in PHP.' },
        { k: 'go', t: 'Prefer struct-scanning helpers over hand-written `Scan` calls: `sqlc` generates typed code from SQL, and `sqlx` (Go) or `pgx.CollectRows` map columns by name.' },
        { k: 'rust', t: '`query_as!` needs `DATABASE_URL` at build time, or `cargo sqlx prepare` to save query metadata for offline builds in CI.' },
        { k: 'tip', t: 'Postgres placeholders are `$1, $2` in Go and Rust, not PDO’s `?` or `:name`. MySQL drivers use `?`.' },
      ],
      docs: [
        { k: 'php', t: 'PDO', u: 'https://www.php.net/manual/en/book.pdo.php' },
        { k: 'go', t: 'Querying for data', u: 'https://go.dev/doc/database/querying' },
        { k: 'rust', t: 'sqlx docs', u: 'https://docs.rs/sqlx/latest/sqlx/' },
      ],
      tags: ['PDO', 'database/sql', 'pgx', 'sqlx', 'prepared statement', 'transaction', 'Scan', 'FromRow', 'SQL'],
    },
    {
      id: 'metaprogramming',
      title: 'Attributes, reflection & macros',
      why: 'PHP reads attributes through Reflection at runtime. Go has struct tags, the `reflect` package and code generation before the build (`go generate`). Rust does it at compile time: `#[derive]` and other macros write code for you, so there is no runtime cost.',
      code: {
        php: C`
          <?php
          #[Attribute(Attribute::TARGET_PROPERTY)]
          final class Column {
              public function __construct(public string $name) {}
          }

          final class User {
              #[Column('user_name')]
              public string $name = 'Ada';
          }

          foreach ((new ReflectionClass(User::class))->getProperties() as $prop) {
              foreach ($prop->getAttributes(Column::class) as $attr) {
                  echo $prop->getName(), ' -> ', $attr->newInstance()->name, PHP_EOL;
              }
          }
          // name -> user_name   (resolved at runtime)
        `,
        go: C`
          type User struct {
          	Name string \`json:"name" db:"user_name"\`
          }

          func columns(v any) {
          	t := reflect.TypeOf(v)
          	for i := range t.NumField() {
          		f := t.Field(i)
          		fmt.Println(f.Name, "->", f.Tag.Get("db")) // Name -> user_name
          	}
          }

          // Code generation: \`go generate\` runs this before you build

          //go:generate stringer -type=Status
          type Status int

          const (
          	Draft Status = iota
          	Published
          )
        `,
        rust: C`
          // serde = { version = "1", features = ["derive"] }
          #[derive(Debug, Clone, PartialEq, serde::Serialize)] // impls written for you
          struct User {
              #[serde(rename = "user_name")]   // read by the derive macro
              name: String,
          }

          // macro_rules!: pattern-matching on syntax
          macro_rules! hashmap {
              ($($k:expr => $v:expr),* $(,)?) => {{
                  let mut m = std::collections::HashMap::new();
                  $( m.insert($k, $v); )*
                  m
              }};
          }

          fn main() {
              let roles = hashmap! { "ada" => "admin", "grace" => "editor" };
              println!("{:?} {roles:?}", User { name: "Ada".into() });
          }
        `,
      },
      notes: [
        { k: 'go', t: 'Struct tags are plain strings: a typo such as `jsn:"name"` compiles silently. `go vet` catches malformed tags, but not misspelled keys.' },
        { k: 'rust', t: 'Procedural macros (`#[derive(Serialize)]`, `#[tokio::main]`, `sqlx::query!`) are small compiler plugins published as crates. Run `cargo expand` to see the code they generate.' },
        { k: 'tip', t: 'Laravel’s magic (Eloquent attributes, facades, `__call`) is all runtime reflection. Go replaces it with explicit code or generators; Rust replaces it with macros and traits.' },
        { k: 'tip', t: 'New in Go 1.26: `reflect.Type.Fields()` returns an iterator, so the loop above can be `for f := range t.Fields()`.' },
      ],
      docs: [
        { k: 'php', t: 'Attributes', u: 'https://www.php.net/manual/en/language.attributes.php' },
        { k: 'go', t: 'package reflect', u: 'https://pkg.go.dev/reflect' },
        { k: 'rust', t: 'Rust by Example: macros', u: 'https://doc.rust-lang.org/rust-by-example/macros.html' },
      ],
      tags: ['attribute', 'reflection', 'struct tag', 'reflect', 'go generate', 'macro', 'derive', 'proc macro', 'serde'],
    },
    {
      id: 'standard-traits',
      title: 'Conversions & standard interfaces',
      why: 'PHP hooks into the language through magic methods and built-in interfaces (`__toString`, `Stringable`, `JsonSerializable`, `ArrayAccess`). Go uses small standard interfaces you satisfy implicitly (`fmt.Stringer`, `error`, `io.Reader`). Rust uses standard traits (`Display`, `From`, `TryFrom`, `Iterator`).',
      code: {
        php: C`
          <?php
          final class Money implements Stringable, JsonSerializable {
              public function __construct(private int $cents, private string $cur = 'USD') {}

              public function __toString(): string {             // echo $m, (string) $m
                  return sprintf('%s %.2f', $this->cur, $this->cents / 100);
              }

              public function jsonSerialize(): mixed { return ['cents' => $this->cents]; }

              public static function fromFloat(float $v): self { // named constructor ≈ From
                  return new self((int) round($v * 100));
              }
          }

          echo Money::fromFloat(9.99);   // USD 9.99
        `,
        go: C`
          type Money struct {
          	Cents int64
          	Cur   string
          }

          // fmt.Stringer: used by Println, %v and %s
          func (m Money) String() string {
          	return fmt.Sprintf("%s %.2f", m.Cur, float64(m.Cents)/100)
          }

          // error is just an interface: any type with Error() string
          type InsufficientFunds struct{ Need Money }

          func (e InsufficientFunds) Error() string { return "need " + e.Need.String() }

          // io.Writer: files, sockets, buffers, http.ResponseWriter...
          func report(w io.Writer, m Money) { fmt.Fprintln(w, m) }
          // report(os.Stdout, m); report(&bytes.Buffer{}, m)
        `,
        rust: C`
          use std::fmt;

          struct Money { cents: i64 }

          impl fmt::Display for Money {             // enables {} and .to_string()
              fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
                  write!(f, "USD {:.2}", self.cents as f64 / 100.0)
              }
          }

          impl From<i64> for Money {                // Money::from(999) and .into()
              fn from(cents: i64) -> Self { Money { cents } }
          }

          impl TryFrom<&str> for Money {            // fallible conversion
              type Error = std::num::ParseFloatError;
              fn try_from(s: &str) -> Result<Self, Self::Error> {
                  Ok(Money { cents: (s.parse::<f64>()? * 100.0).round() as i64 })
              }
          }

          fn main() {
              let a: Money = 999.into();
              let b = Money::try_from("12.50").unwrap();
              println!("{a} {b}");                  // USD 9.99 USD 12.50
          }
        `,
      },
      notes: [
        { k: 'go', t: 'Learn `io.Reader` and `io.Writer` first. Files, HTTP bodies, gzip streams and buffers all implement them, so one function works with all of them.' },
        { k: 'rust', t: 'Implement `From<A> for B` and you get `Into<B> for A` for free. The `?` operator uses `From` to convert error types, which is why it is everywhere.' },
        { k: 'tip', t: 'There is no `__get`/`__call` magic in Go or Rust. Dynamic property access becomes a method or a `map`, and that is deliberate.' },
      ],
      docs: [
        { k: 'php', t: 'Magic methods', u: 'https://www.php.net/manual/en/language.oop5.magic.php' },
        { k: 'go', t: 'fmt.Stringer', u: 'https://pkg.go.dev/fmt#Stringer' },
        { k: 'rust', t: 'std::convert::From', u: 'https://doc.rust-lang.org/std/convert/trait.From.html' },
      ],
      tags: ['__toString', 'Stringable', 'JsonSerializable', 'Stringer', 'io.Reader', 'io.Writer', 'Display', 'From', 'Into', 'TryFrom', 'magic methods'],
    },
    {
      id: 'performance', norun: ['php'], // needs packages, files, a database or a server: no playground button
      title: 'Benchmarking & profiling',
      why: 'For PHP, performance mostly means OPcache, fewer queries and a profiler such as Blackfire or SPX. Go has benchmarks and `pprof` built into its toolchain. Rust is fast only when built with `--release`, and it is measured with `criterion` and flamegraphs.',
      code: {
        php: C`
          <?php
          // 1. Measure first
          $start = hrtime(true);
          $total = array_sum(array_map(fn ($o) => $o->total, $orders));
          printf("%.2f ms\n", (hrtime(true) - $start) / 1e6);

          // 2. Profile: XDEBUG_MODE=profile, Blackfire (blackfire run php app.php) or SPX

          // 3. Production php.ini
          //    opcache.enable=1
          //    opcache.validate_timestamps=0  ; no file stat per request
          //    opcache.jit=tracing            ; helps CPU-bound code, rarely typical web I/O
        `,
        go: C`
          // sum_test.go — run: go test -bench=. -benchmem -cpuprofile=cpu.out
          func BenchmarkSum(b *testing.B) {
          	orders := make([]Order, 10_000)
          	for b.Loop() { // Go 1.24+; older code: for i := 0; i < b.N; i++
          		Sum(orders)
          	}
          }

          // Inspect:   go tool pprof -http=:8080 cpu.out
          // Live server: import _ "net/http/pprof" and open /debug/pprof/
        `,
        rust: C`
          // benches/sum.rs — [dev-dependencies] criterion = "0.5"
          //                  [[bench]] name = "sum", harness = false
          use criterion::{Criterion, criterion_group, criterion_main};
          use std::hint::black_box;

          fn bench_sum(c: &mut Criterion) {
              let orders: Vec<u64> = (0..10_000).collect();
              c.bench_function("sum", |b| b.iter(|| black_box(&orders).iter().sum::<u64>()));
          }

          criterion_group!(benches, bench_sum);
          criterion_main!(benches);

          // cargo bench
          // cargo build --release         (debug builds are far slower)
          // cargo flamegraph --bin app    (cargo install flamegraph)
        `,
      },
      notes: [
        { k: 'php', t: 'In most Laravel apps the bottleneck is I/O: N+1 queries, missing indexes, slow APIs. Fix those (Telescope, Debugbar, `Model::preventLazyLoading()`) before you consider rewriting in another language.' },
        { k: 'go', t: '`-benchmem` reports allocations per operation. Cutting allocations (pre-sizing slices with `make([]T, 0, n)`, reusing buffers) is the usual Go speed-up.' },
        { k: 'rust', t: 'Never benchmark a debug build. `cargo run --release` can be an order of magnitude faster than `cargo run`.' },
      ],
      docs: [
        { k: 'php', t: 'OPcache configuration', u: 'https://www.php.net/manual/en/opcache.configuration.php' },
        { k: 'go', t: 'testing: benchmarks', u: 'https://pkg.go.dev/testing#hdr-Benchmarks' },
        { k: 'rust', t: 'criterion docs', u: 'https://docs.rs/criterion/latest/criterion/' },
      ],
      tags: ['benchmark', 'profiling', 'pprof', 'criterion', 'flamegraph', 'OPcache', 'JIT', 'Blackfire', 'Xdebug', 'release build'],
    },
    {
      id: 'unsafe-ffi',
      title: 'Unsafe code & FFI',
      why: 'All three can call C libraries. PHP does it through the FFI extension at runtime, Go through `cgo`, and Rust through `extern` blocks. Go and Rust also let you step outside the type system (`unsafe.Pointer`, `unsafe { }`), but they make it visible and opt-in.',
      code: {
        php: C`
          <?php
          // ffi.enable: "preload" by default (allowed in CLI); call C directly
          $ffi = FFI::cdef(
              'size_t strlen(const char *s); int abs(int j);',
              'libc.so.6' // Linux; on macOS use 'libSystem.dylib'
          );

          echo $ffi->strlen('artisan'), PHP_EOL; // 7
          echo $ffi->abs(-42), PHP_EOL;          // 42
        `,
        go: C`
          package main

          /*
          #include <stdlib.h>
          #include <string.h>
          */
          import "C"

          import (
          	"fmt"
          	"unsafe"
          )

          func main() {
          	cs := C.CString("gopher") // allocated in C memory: free it yourself
          	defer C.free(unsafe.Pointer(cs))
          	fmt.Println(C.strlen(cs)) // 6

          	n := 42
          	p := unsafe.Pointer(&n) // bypasses the type system
          	fmt.Println(*(*int)(p))
          }
        `,
        rust: C`
          use std::ffi::{CString, c_char};

          unsafe extern "C" {                  // 2024 edition: \`unsafe extern\`
              fn strlen(s: *const c_char) -> usize;
              safe fn abs(j: i32) -> i32;      // declared safe to call
          }

          fn main() {
              let s = CString::new("ferris").unwrap();
              let n = unsafe { strlen(s.as_ptr()) }; // you vouch the pointer is valid
              println!("{n} {}", abs(-42));

              let x = 7;
              let p = &x as *const i32;             // creating raw pointers is safe...
              println!("{}", unsafe { *p });        // ...dereferencing them is not
          }
        `,
      },
      notes: [
        { k: 'go', t: 'cgo is not free: it slows builds, breaks easy cross-compiling, and each call costs far more than a Go call (Go 1.26 cut the base overhead by about 30%). Many teams set `CGO_ENABLED=0` and use pure-Go libraries such as `modernc.org/sqlite`.' },
        { k: 'rust', t: '`unsafe` does not turn off the borrow checker. It unlocks five extra powers, such as dereferencing raw pointers and calling unsafe functions. Wrap them in a small, safe API.' },
        { k: 'tip', t: 'Going the other way, you can write PHP extensions in Rust (`ext-php-rs`) or ship a Go/Rust binary that PHP calls over HTTP, a queue or `proc_open`. That is a gentle way to bring either language into a Laravel shop.' },
      ],
      docs: [
        { k: 'php', t: 'FFI', u: 'https://www.php.net/manual/en/book.ffi.php' },
        { k: 'go', t: 'cmd/cgo', u: 'https://pkg.go.dev/cmd/cgo' },
        { k: 'rust', t: 'Nomicon: FFI', u: 'https://doc.rust-lang.org/nomicon/ffi.html' },
      ],
      tags: ['FFI', 'cgo', 'unsafe', 'extern', 'C library', 'raw pointer', 'ext-php-rs'],
    },
    {
      id: 'build-deploy',
      title: 'Building & deploying',
      why: 'A PHP deploy ships source code, `vendor/` and a runtime (PHP-FPM with nginx, or FrankenPHP). Go and Rust ship one compiled binary. Go cross-compiles with two environment variables. Rust needs a target installed, and `musl` gives a fully static binary.',
      code: {
        php: C`
          # Dockerfile — FrankenPHP: PHP + Caddy in one image
          FROM dunglas/frankenphp:1-php8.4
          RUN install-php-extensions pdo_pgsql redis opcache intl
          WORKDIR /app
          COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
          COPY . .
          RUN composer install --no-dev --optimize-autoloader
          ENV SERVER_NAME=:80

          # On boot: php artisan optimize && php artisan migrate --force
          # Classic setup: nginx + php-fpm. You ship source + vendor/.
        `,
        go: C`
          # Dockerfile — one static binary, no runtime needed
          FROM golang:1 AS build
          WORKDIR /src
          COPY go.mod go.sum ./
          RUN go mod download
          COPY . .
          RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /app ./cmd/server

          FROM gcr.io/distroless/static-debian13
          COPY --from=build /app /app
          ENTRYPOINT ["/app"]

          # Cross-compile on your Mac, no Docker needed:
          #   GOOS=linux GOARCH=arm64 go build -o app-linux-arm64 ./cmd/server
        `,
        rust: C`
          # Dockerfile — multi-stage, release build
          FROM rust:1-trixie AS build
          WORKDIR /src
          COPY . .
          RUN cargo build --release --locked

          # Same Debian release as the build stage, or the binary fails on glibc
          FROM debian:trixie-slim
          COPY --from=build /src/target/release/app /usr/local/bin/app
          CMD ["app"]

          # Fully static binary (no glibc):
          #   rustup target add x86_64-unknown-linux-musl
          #   cargo build --release --target x86_64-unknown-linux-musl
          # Smaller/faster: [profile.release] lto = true, codegen-units = 1, strip = true
        `,
      },
      notes: [
        { k: 'go', t: 'A typical Go API image is 10–30 MB on distroless with no shell, compared with several hundred MB for a PHP image. It starts in milliseconds, which suits scale-to-zero platforms.' },
        { k: 'rust', t: 'Rust release builds are slow, often minutes. Cache `~/.cargo/registry` and `target/` in CI, or use `cargo-chef` in Docker to cache the dependency layer.' },
        { k: 'warn', t: 'Do not run `php artisan config:cache` while building the image unless the build has the real environment. It bakes in whatever `.env` values it sees at build time.' },
        { k: 'tip', t: 'New in Go 1.25: on Linux, `GOMAXPROCS` defaults to the container’s CPU limit (cgroup), so Go in Docker or Kubernetes no longer needs `automaxprocs`.' },
      ],
      docs: [
        { k: 'php', t: 'FrankenPHP: Docker', u: 'https://frankenphp.dev/docs/docker/' },
        { k: 'go', t: 'go command: build', u: 'https://pkg.go.dev/cmd/go#hdr-Compile_packages_and_dependencies' },
        { k: 'rust', t: 'Cargo profiles', u: 'https://doc.rust-lang.org/cargo/reference/profiles.html' },
      ],
      tags: ['deploy', 'docker', 'Dockerfile', 'binary', 'cross-compile', 'GOOS', 'GOARCH', 'musl', 'release', 'FrankenPHP', 'php-fpm', 'distroless'],
    },
  ],
});
}
