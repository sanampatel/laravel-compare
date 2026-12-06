{ const C = PG.C;
PG.level('lang', {
  id: 'basics', order: 1, title: 'Basics',
  blurb: 'Syntax you already think in, translated: variables, strings, arrays, maps, control flow and functions. The big shift is that Go and Rust are compiled and statically typed, so the compiler catches what PHP would only find at runtime.',
  docs: [
    { k: 'php', t: 'Language reference', u: 'https://www.php.net/manual/en/langref.php' },
    { k: 'php', t: 'Function reference', u: 'https://www.php.net/manual/en/funcref.php' },
    { k: 'go', t: 'A Tour of Go', u: 'https://go.dev/tour/welcome/1' },
    { k: 'go', t: 'Go by Example', u: 'https://gobyexample.com/' },
    { k: 'go', t: 'Effective Go', u: 'https://go.dev/doc/effective_go' },
    { k: 'rust', t: 'The Rust Book', u: 'https://doc.rust-lang.org/book/' },
    { k: 'rust', t: 'Rust by Example', u: 'https://doc.rust-lang.org/rust-by-example/' },
    { k: 'rust', t: 'Rustlings exercises', u: 'https://rustlings.rust-lang.org/' },
  ],
  topics: [
    {
      id: 'hello-run',
      title: 'Hello world & running code',
      why: 'PHP is interpreted: you run the source file directly. Go and Rust compile to a native binary first, though `go run` and `cargo run` hide that step during development.',
      code: {
        php: C`
          <?php
          // hello.php
          echo "Hello, world!\n";

          // Run it:
          //   php hello.php
          // Or serve a folder:
          //   php -S localhost:8000
        `,
        go: C`
          // main.go
          package main

          import "fmt"

          func main() {
              fmt.Println("Hello, world!")
          }

          // go mod init example.com/hello
          // go run .          compile + run (temp binary)
          // go build -o hello && ./hello
        `,
        rust: C`
          // src/main.rs
          fn main() {
              println!("Hello, world!"); // ! = macro call
          }

          // cargo new hello && cd hello
          // cargo run              debug build + run
          // cargo build --release  optimised binary
          //   -> target/release/hello
        `,
      },
      notes: [
        { k: 'go', t: 'Every executable needs `package main` and a `func main()`. The output is a single (usually static) binary: no runtime to install on the server.' },
        { k: 'rust', t: '`cargo` is Composer + PHPUnit + the build tool in one. `println!` ends in `!` because it is a macro, not a function.' },
        { k: 'tip', t: 'Expect the first `cargo build` to be slow (it compiles every dependency). Later builds are incremental.' },
      ],
      docs: [
        { k: 'php', t: 'Command line usage', u: 'https://www.php.net/manual/en/features.commandline.usage.php' },
        { k: 'go', t: 'Tutorial: get started', u: 'https://go.dev/doc/tutorial/getting-started' },
        { k: 'rust', t: 'Book 1.2: Hello, World!', u: 'https://doc.rust-lang.org/book/ch01-02-hello-world.html' },
      ],
      tags: ['main', 'compile', 'cargo', 'go run', 'echo', 'println'],
    },
    {
      id: 'variables',
      title: 'Variables & constants',
      why: 'PHP variables are dynamic and always mutable. Go infers the type once and fixes it; Rust also infers it, and makes every binding immutable unless you write `mut`.',
      code: {
        php: C`
          <?php
          $name = "Ada";          // type follows the value
          $name = 42;             // allowed: now an int
          $count = 0;
          $count++;

          const MAX_USERS = 10;   // compile-time constant
          define('APP_ENV', 'local');

          [$a, $b] = [1, 2];      // destructuring
        `,
        go: C`
          var name string = "Ada" // explicit type
          city := "London"        // := declares + infers
          // city = 42             // compile error: string

          var count int           // zero value: 0
          count++

          const MaxUsers = 10

          a, b := 1, 2            // multiple assignment
          a, b = b, a             // swap
          _, _ = name, city       // unused vars won't compile
        `,
        rust: C`
          let name = "Ada";         // immutable by default
          // name = "Bob";          // compile error

          let mut count = 0;        // opt in to mutation
          count += 1;

          let total: u32 = 5;       // explicit type
          let total = total * 2;    // shadowing: new binding

          const MAX_USERS: u32 = 10; // type required

          let (a, b) = (1, 2);      // destructuring
          println!("{name} {count} {total} {a} {b}");
        `,
      },
      notes: [
        { k: 'go', t: 'Unused local variables and unused imports are **compile errors** in Go. Assign to `_` to discard a value on purpose.' },
        { k: 'go', t: '`:=` only works inside functions and needs at least one new variable on the left. At package level use `var`.' },
        { k: 'rust', t: 'Shadowing (`let x = x * 2;`) creates a new variable, and can even change its type. It is idiomatic and different from `mut`.' },
        { k: 'tip', t: 'Go has no `++` expression (`x = y++` is invalid) and Rust has no `++` at all: use `+= 1`.' },
      ],
      docs: [
        { k: 'php', t: 'Variables', u: 'https://www.php.net/manual/en/language.variables.basics.php' },
        { k: 'go', t: 'Tour: short variable declarations', u: 'https://go.dev/tour/basics/10' },
        { k: 'rust', t: 'Book 3.1: Variables and mutability', u: 'https://doc.rust-lang.org/book/ch03-01-variables-and-mutability.html' },
      ],
      tags: ['let', 'mut', 'const', ':=', 'var', 'shadowing', 'define'],
    },
    {
      id: 'types',
      title: 'Scalar types & conversion',
      why: 'PHP has one `int` and one `float` and quietly juggles types. Go and Rust have sized numeric types and never convert implicitly: you cast or parse, and parsing can fail.',
      code: {
        php: C`
          <?php
          declare(strict_types=1);

          $i = 42;          // int (64-bit)
          $f = 3.14;        // float
          $ok = true;       // bool
          $s = "7";

          $n = (int) $s;            // 7
          $n = intval("7 apples");  // 7, silently
          $x = "5" + 3;             // 8: type juggling
          var_dump(0 == "a");       // false in PHP 8

          echo gettype($f);         // "double"
        `,
        go: C`
          import "strconv"

          var i int = 42        // 64-bit on 64-bit CPUs
          var small int8 = 127  // also int16/32/64, uint...
          var f float64 = 3.14
          var ok bool = true
          var b byte = 'A'      // alias for uint8

          total := float64(i) + f   // explicit conversion
          n, err := strconv.Atoi("7")
          if err != nil { /* "7 apples" fails */ }
          s := strconv.Itoa(i)      // int -> "42"
          _, _, _, _, _ = small, ok, b, n, s
          _ = total
        `,
        rust: C`
          let i: i64 = 42;      // i8..i128, u8..u128
          let idx: usize = 3;   // used for indexes/lengths
          let f: f64 = 3.14;
          let ok: bool = true;
          let c: char = 'é';    // 4-byte Unicode scalar

          let total = i as f64 + f;  // explicit cast
          let n: i32 = "7".parse().unwrap();
          let bad = "7 apples".parse::<i32>(); // Err(..)
          let s = i.to_string();     // "42"
          let fits: u8 = u8::try_from(300).unwrap_or(255);
          println!("{idx} {ok} {c} {total} {n} {bad:?} {s} {fits}");
        `,
      },
      notes: [
        { k: 'php', t: '`declare(strict_types=1)` is the closest PHP gets: it stops scalar coercion at function boundaries, but `"5" + 3` still works.' },
        { k: 'go', t: '`int` + `int64` will not compile even though both are 64-bit. Mixing types always needs a conversion like `int64(x)`.' },
        { k: 'rust', t: '`as` casts can truncate silently (`300_i32 as u8` is `44`). Prefer `try_from` / `try_into` when a value might not fit.' },
        { k: 'warn', t: 'Integer overflow panics in Rust debug builds and wraps in release builds. Go always wraps. PHP turns big ints into floats.' },
      ],
      docs: [
        { k: 'php', t: 'Type juggling', u: 'https://www.php.net/manual/en/language.types.type-juggling.php' },
        { k: 'go', t: 'Tour: basic types', u: 'https://go.dev/tour/basics/11' },
        { k: 'rust', t: 'Book 3.2: Data types', u: 'https://doc.rust-lang.org/book/ch03-02-data-types.html' },
      ],
      tags: ['int', 'float', 'bool', 'cast', 'as', 'strconv', 'parse', 'i32', 'usize', 'juggling'],
    },
    {
      id: 'strings',
      title: 'Strings & formatting',
      why: 'All three store strings as bytes and treat UTF-8 as the norm, so "length" means bytes unless you ask for characters. Rust adds a split PHP never had: owned `String` and borrowed `&str`.',
      code: {
        php: C`
          <?php
          $name = "Zoë";
          $greet = "Hi " . $name;           // concat
          $msg = "Hello {$name}!";          // interpolation
          $line = sprintf("%-6s|%05.2f", $name, 3.14159);

          strlen($name);            // 4 (bytes)
          mb_strlen($name);         // 3 (chars)
          str_contains($msg, "lo"); // true
          strtoupper("abc");        // "ABC"
          explode(",", "a,b,c");    // ["a","b","c"]
          trim("  hi  ");           // "hi"
          str_replace("Hi", "Yo", $greet);
        `,
        go: C`
          import ("fmt"; "strings"; "unicode/utf8")

          name := "Zoë"
          greet := "Hi " + name
          msg := fmt.Sprintf("Hello %s!", name) // no interpolation
          line := fmt.Sprintf("%-6s|%05.2f", name, 3.14159)

          fmt.Println(len(name))         // 4 (bytes)
          utf8.RuneCountInString(name)   // 3 (runes)
          strings.Contains(msg, "lo")    // true
          strings.ToUpper("abc")
          strings.Split("a,b,c", ",")    // []string
          strings.TrimSpace("  hi  ")
          strings.ReplaceAll(greet, "Hi", "Yo")
          var sb strings.Builder        // fast appends
          sb.WriteString(line)
        `,
        rust: C`
          let name = "Zoë";                 // &str: borrowed slice
          let greet = format!("Hi {name}"); // String: owned
          let mut s = String::from("Hi ");
          s.push_str(name);                 // grow in place
          let line = format!("{:<6}|{:05.2}", name, 3.14159);

          name.len();                  // 4 (bytes)
          name.chars().count();        // 3 (chars)
          greet.contains("Zo");        // true
          "abc".to_uppercase();
          let parts: Vec<&str> = "a,b,c".split(',').collect();
          "  hi  ".trim();
          greet.replace("Hi", "Yo");
          println!("{line} {parts:?}");
        `,
      },
      notes: [
        { k: 'go', t: 'Go has no string interpolation: use `fmt.Sprintf` with `%s`, `%d`, `%v` (any value) and `%+v` (struct with field names).' },
        { k: 'rust', t: 'Rule of thumb: take `&str` as a function parameter, return or store `String`. `&String` converts to `&str` automatically.' },
        { k: 'rust', t: '`format!("{name}")` captures variables by name since Rust 1.58, which is close to PHP\'s `"{$name}"`.' },
        { k: 'warn', t: 'Slicing by byte index (`$s[0]`, `s[0:1]`, `&s[0..1]`) can cut a multi-byte character in half. In Rust that panics at runtime.' },
      ],
      docs: [
        { k: 'php', t: 'String functions', u: 'https://www.php.net/manual/en/ref.strings.php' },
        { k: 'go', t: 'Package strings', u: 'https://pkg.go.dev/strings' },
        { k: 'rust', t: 'Book 8.2: Strings', u: 'https://doc.rust-lang.org/book/ch08-02-strings.html' },
      ],
      tags: ['sprintf', 'format!', 'fmt', 'utf-8', 'mb_strlen', 'String', '&str', 'explode', 'split', 'interpolation'],
    },
    {
      id: 'arrays-lists',
      title: 'Lists: arrays → slices → Vec',
      why: 'A PHP array is one structure that does everything. Go splits it into fixed arrays and growable **slices**; Rust into fixed arrays and growable `Vec<T>`. Each holds one element type.',
      code: {
        php: C`
          <?php
          $nums = [3, 1, 2];
          $nums[] = 4;                 // append
          count($nums);                // 4
          $first = $nums[0];
          $part = array_slice($nums, 1, 2); // [1, 2]
          sort($nums);                 // in place
          in_array(2, $nums, true);    // true
          array_pop($nums);            // 4
          $mixed = [1, "two", 3.0];    // any types
        `,
        go: C`
          import ("slices"; "fmt")

          nums := []int{3, 1, 2}       // slice
          nums = append(nums, 4)       // returns new slice
          fmt.Println(len(nums))       // 4
          first := nums[0]
          part := nums[1:3]            // [1 2] shares memory
          slices.Sort(nums)            // Go 1.21+
          slices.Contains(nums, 2)     // true
          last := nums[len(nums)-1]
          nums = nums[:len(nums)-1]    // "pop"

          fixed := [3]int{1, 2, 3}     // array: size is part of type
          buf := make([]int, 0, 100)   // len 0, capacity 100
          fmt.Println(first, part, last, fixed, buf) // part is now [2 3]
        `,
        rust: C`
          let mut nums = vec![3, 1, 2];   // Vec<i32>
          nums.push(4);                   // append
          nums.len();                     // 4
          let first = nums[0];            // panics if out of range
          let maybe = nums.get(10);       // Option<&i32>: None
          let part = &nums[1..3];         // slice &[i32]
          println!("{first} {maybe:?} {part:?}");
          nums.sort();
          nums.contains(&2);              // true
          let last = nums.pop();          // Option<i32>

          let fixed: [i32; 3] = [1, 2, 3]; // array
          let buf: Vec<i32> = Vec::with_capacity(100);
          println!("{last:?} {fixed:?} {}", buf.len());
        `,
      },
      notes: [
        { k: 'php', t: 'PHP arrays are ordered hash maps underneath; lists and maps are the same type. In Go and Rust they are different types: lists here, maps in the next topic.' },
        { k: 'go', t: 'Always write `s = append(s, x)`. A sub-slice like `nums[1:3]` shares the same backing array, so writes through it change the original.' },
        { k: 'rust', t: '`nums[10]` panics; `nums.get(10)` returns `None`. Use `.get()` wherever an index might be missing.' },
        { k: 'tip', t: 'Mixed-type lists need an interface (`[]any`) in Go or an enum in Rust. Usually it means you want a struct instead.' },
        { k: 'tip', t: 'New in PHP 8.5: `array_first()` and `array_last()` return the first/last value or `null` when empty, close to Rust\'s `first()` / `last()` returning an `Option`.' },
      ],
      docs: [
        { k: 'php', t: 'Array functions', u: 'https://www.php.net/manual/en/ref.array.php' },
        { k: 'go', t: 'Go slices: usage and internals', u: 'https://go.dev/blog/slices-intro' },
        { k: 'rust', t: 'Book 8.1: Vectors', u: 'https://doc.rust-lang.org/book/ch08-01-vectors.html' },
      ],
      tags: ['array', 'slice', 'vec', 'append', 'push', 'array_slice', 'sort', 'count', 'len'],
    },
    {
      id: 'maps',
      title: 'Maps: associative arrays → map → HashMap',
      why: 'Key-value lookups work the same way, but PHP keeps insertion order while Go maps and Rust `HashMap` do not. A missing key gives a zero value in Go and `None` in Rust, never a warning.',
      code: {
        php: C`
          <?php
          $ages = ["ada" => 36, "linus" => 54];
          $ages["grace"] = 85;            // insert/update

          $a = $ages["bob"] ?? 0;         // default if missing
          isset($ages["ada"]);            // true
          unset($ages["linus"]);          // delete

          foreach ($ages as $name => $age) {
              echo "$name is $age\n";     // insertion order
          }
          array_keys($ages);
        `,
        go: C`
          ages := map[string]int{"ada": 36, "linus": 54}
          ages["grace"] = 85            // insert/update

          a := ages["bob"]              // 0: zero value
          age, ok := ages["ada"]        // "comma ok" idiom
          if ok { fmt.Println(age) }
          delete(ages, "linus")

          for name, age := range ages { // RANDOM order
              fmt.Printf("%s is %d\n", name, age)
          }
          keys := slices.Sorted(maps.Keys(ages)) // Go 1.23+
          _, _ = a, keys

          var m map[string]int  // nil map: reads ok,
          // m["x"] = 1         // writes panic! use make()
          m = make(map[string]int)
          m["x"] = 1            // fine now
        `,
        rust: C`
          use std::collections::HashMap;

          let mut ages = HashMap::from([("ada", 36), ("linus", 54)]);
          ages.insert("grace", 85);           // insert/update

          let a = ages.get("bob").copied().unwrap_or(0);
          if let Some(age) = ages.get("ada") {
              println!("{age}");
          }
          ages.remove("linus");
          *ages.entry("ada").or_insert(0) += 1; // upsert

          for (name, age) in &ages {          // arbitrary order
              println!("{name} is {age}");
          }
          // Need sorted keys? use BTreeMap instead.
          println!("{a}");
        `,
      },
      notes: [
        { k: 'warn', t: 'Never rely on map order in Go or Rust. Sort the keys, or in Rust use `BTreeMap` (sorted) or the `indexmap` crate (insertion order like PHP).' },
        { k: 'go', t: 'The `v, ok := m[k]` form tells "missing" apart from "present with zero value". Writing to a nil map panics, so create maps with a literal or `make`.' },
        { k: 'rust', t: 'The `entry()` API does "insert if missing, else update" in one lookup, like `$a[$k] = ($a[$k] ?? 0) + 1`.' },
      ],
      docs: [
        { k: 'php', t: 'Arrays (keys & values)', u: 'https://www.php.net/manual/en/language.types.array.php' },
        { k: 'go', t: 'Go by Example: maps', u: 'https://gobyexample.com/maps' },
        { k: 'rust', t: 'Book 8.3: Hash maps', u: 'https://doc.rust-lang.org/book/ch08-03-hash-maps.html' },
      ],
      tags: ['hashmap', 'map', 'associative', 'dictionary', 'isset', 'unset', 'delete', 'entry', 'btreemap'],
    },
    {
      id: 'conditionals',
      title: 'Conditionals & match',
      why: 'Go has no ternary and no `match`, only `if` and a `switch` that does not fall through. Rust\'s `if` and `match` are **expressions** that return values, and `match` must cover every case.',
      code: {
        php: C`
          <?php
          $score = 72;
          if ($score >= 90) {
              $grade = "A";
          } elseif ($score >= 70) {
              $grade = "B";
          } else {
              $grade = "C";
          }

          $label = $score > 50 ? "pass" : "fail";
          $nick = $user->nick ?? "guest";

          $msg = match (true) {
              $score >= 90 => "great",
              $score >= 70 => "good",
              default => "keep going",
          };
        `,
        go: C`
          score := 72
          var grade string
          if score >= 90 {
              grade = "A"
          } else if score >= 70 {
              grade = "B"
          } else {
              grade = "C"
          }

          label := "fail" // no ternary operator
          if score > 50 { label = "pass" }

          if n := len(grade); n > 0 { // init statement
              fmt.Println(n)
          }

          switch { // no fallthrough, no break needed
          case score >= 90:
              fmt.Println("great")
          case score >= 70:
              fmt.Println("good")
          default:
              fmt.Println("keep going")
          }
          _ = label
        `,
        rust: C`
          let score = 72;
          let grade = if score >= 90 {
              "A"
          } else if score >= 70 {
              "B"
          } else {
              "C"
          }; // if is an expression

          let label = if score > 50 { "pass" } else { "fail" };
          let nick = user.nick.as_deref().unwrap_or("guest");

          let msg = match score {
              90..=100 => "great",
              70..=89 => "good",
              _ => "keep going", // must be exhaustive
          };
          println!("{grade} {label} {nick} {msg}");
        `,
      },
      notes: [
        { k: 'go', t: '`if v := f(); v > 0 { }` scopes `v` to the `if`. You will see it constantly as `if err := do(); err != nil { }`.' },
        { k: 'go', t: 'Go `switch` cases stop automatically. Use `fallthrough` explicitly if you really want PHP `switch` behaviour.' },
        { k: 'rust', t: 'Conditions must be `bool` (in Go too): `if count { }` will not compile. There is no truthiness for `0`, `""` or empty arrays.' },
        { k: 'php', t: 'PHP 8 `match` is the closest relative of Rust `match`: strict comparison, returns a value, and throws `UnhandledMatchError` where Rust refuses to compile.' },
        { k: 'tip', t: 'New in Rust 1.88 (2024 edition): let chains. `if let Some(n) = user.nick.as_deref() && !n.is_empty() { }` replaces a nested `if let` + `if`.' },
      ],
      docs: [
        { k: 'php', t: 'match expression', u: 'https://www.php.net/manual/en/control-structures.match.php' },
        { k: 'go', t: 'Tour: switch', u: 'https://go.dev/tour/flowcontrol/9' },
        { k: 'rust', t: 'Book 6.2: match', u: 'https://doc.rust-lang.org/book/ch06-02-match.html' },
      ],
      tags: ['if', 'else', 'switch', 'match', 'ternary', '??', 'unwrap_or', 'expression'],
    },
    {
      id: 'loops',
      title: 'Loops',
      why: 'Go has a single loop keyword, `for`, which also covers `while` and `foreach`. Rust has `loop`, `while` and `for` over iterators, and a `loop` can `break` with a value.',
      code: {
        php: C`
          <?php
          for ($i = 0; $i < 3; $i++) { echo $i; }

          foreach (["a", "b"] as $idx => $item) {
              echo "$idx: $item\n";
          }

          $n = 10;
          while ($n > 1) { $n = intdiv($n, 2); }

          // no loop labels: count levels instead
          foreach ([1, 2] as $x) {
              foreach ([1, 2] as $y) {
                  if ($y === 2) continue 2; // next $x
                  if ($x === 2) break 2;    // leave both
              }
          }
        `,
        go: C`
          for i := 0; i < 3; i++ { fmt.Print(i) }

          for i := range 3 { fmt.Print(i) } // Go 1.22+: 0,1,2

          for idx, item := range []string{"a", "b"} {
              fmt.Printf("%d: %s\n", idx, item)
          }

          n := 10
          for n > 1 { n /= 2 } // the "while" loop

          for { break }        // infinite loop

          outer:
          for _, x := range []int{1, 2} {
              for _, y := range []int{1, 2} {
                  if y == 2 { continue outer }
                  if x == 2 { break outer }
              }
          }
        `,
        rust: C`
          for i in 0..3 { print!("{i}"); }       // 0,1,2
          for i in (0..=10).step_by(5) { print!("{i}"); }

          for (idx, item) in ["a", "b"].iter().enumerate() {
              println!("{idx}: {item}");
          }

          let mut n = 10;
          while n > 1 { n /= 2; }

          let mut tries = 0;
          let found = loop {                    // loop returns a value
              tries += 1;
              if tries == 3 { break tries * 10; }
          };

          'outer: for x in [1, 2] {
              for y in [1, 2] {
                  if y == 2 { continue 'outer; }
                  if x == 2 { break 'outer; }
              }
          }
          println!("{found}");
        `,
      },
      notes: [
        { k: 'go', t: '`range` gives index and value for slices, key and value for maps, and runes (not bytes) for strings. Use `_` to skip the index.' },
        { k: 'go', t: 'Since Go 1.22 each loop iteration gets a fresh variable, so closures capturing `i` inside a loop behave as you would expect.' },
        { k: 'rust', t: '`for x in v` moves (consumes) the vector. Write `for x in &v` to borrow it and keep using `v` afterwards.' },
        { k: 'tip', t: 'Labels replace PHP\'s `break 2`: name the outer loop and break or continue it by name.' },
      ],
      docs: [
        { k: 'php', t: 'foreach', u: 'https://www.php.net/manual/en/control-structures.foreach.php' },
        { k: 'go', t: 'Tour: for', u: 'https://go.dev/tour/flowcontrol/1' },
        { k: 'rust', t: 'Book 3.5: Control flow', u: 'https://doc.rust-lang.org/book/ch03-05-control-flow.html' },
      ],
      tags: ['for', 'foreach', 'while', 'loop', 'range', 'break', 'continue', 'label', 'enumerate'],
    },
    {
      id: 'functions',
      title: 'Functions & parameters',
      why: 'Types are mandatory on Go and Rust parameters. Neither has default values or named arguments. Go returns multiple values where PHP returns an array, Rust returns a tuple, and both use option structs or builders for "optional" arguments.',
      code: {
        php: C`
          <?php
          function greet(string $name, string $greeting = "Hello"): string
          {
              return "$greeting, $name!";
          }
          greet("Ada");
          greet(greeting: "Hi", name: "Ada");   // named args

          function divmod(int $a, int $b): array
          {
              return [intdiv($a, $b), $a % $b];
          }
          [$q, $r] = divmod(7, 2);

          function sum(int ...$nums): int { return array_sum($nums); }
          sum(1, 2, 3);
          sum(...[1, 2]);                       // spread
        `,
        go: C`
          func greet(name, greeting string) string {
              if greeting == "" { greeting = "Hello" } // "default"
              return greeting + ", " + name + "!"
          }

          func divmod(a, b int) (int, int) { // multiple returns
              return a / b, a % b
          }

          func sum(nums ...int) int {        // variadic
              total := 0
              for _, n := range nums { total += n }
              return total
          }

          func main() {
              greet("Ada", "")
              q, r := divmod(7, 2)
              sum(1, 2, 3)
              sum([]int{1, 2}...)            // spread a slice
              fmt.Println(q, r)
          }
        `,
        rust: C`
          fn greet(name: &str, greeting: Option<&str>) -> String {
              let g = greeting.unwrap_or("Hello"); // "default"
              format!("{g}, {name}!")             // no ; = return
          }

          fn divmod(a: i32, b: i32) -> (i32, i32) { // tuple
              (a / b, a % b)
          }

          fn sum(nums: &[i32]) -> i32 { // slice instead of variadic
              nums.iter().sum()
          }

          fn main() {
              greet("Ada", None);
              greet("Ada", Some("Hi"));
              let (q, r) = divmod(7, 2);
              let total = sum(&[1, 2, 3]);
              println!("{q} {r} {total}");
          }
        `,
      },
      notes: [
        { k: 'rust', t: 'The last expression without a semicolon is the return value. Adding `;` turns it into a statement and the function returns `()` (a common first compile error).' },
        { k: 'go', t: 'Returning `(value, error)` is the core Go idiom; you will see it on almost every function that can fail.' },
        { k: 'tip', t: 'For many optional settings, Go uses an options struct or "functional options" (`NewServer(WithPort(80))`); Rust uses a builder or `..Default::default()`.' },
        { k: 'rust', t: 'Rust has no variadic functions; macros like `println!` and `vec!` fill that gap. Take a slice `&[T]` instead.' },
      ],
      docs: [
        { k: 'php', t: 'Function arguments', u: 'https://www.php.net/manual/en/functions.arguments.php' },
        { k: 'go', t: 'Tour: multiple results', u: 'https://go.dev/tour/basics/6' },
        { k: 'rust', t: 'Book 3.3: Functions', u: 'https://doc.rust-lang.org/book/ch03-03-how-functions-work.html' },
      ],
      tags: ['function', 'fn', 'func', 'default', 'named arguments', 'variadic', 'return', 'tuple'],
    },
    {
      id: 'closures',
      title: 'Closures & anonymous functions',
      why: 'PHP closures copy captured variables unless you write `use (&$x)`; arrow functions capture by value automatically. Go closures always capture by reference. Rust picks borrow or move for you, and `move` forces ownership into the closure.',
      code: {
        php: C`
          <?php
          $tax = 0.2;
          $withTax = function (float $p) use ($tax): float {
              return $p * (1 + $tax);   // $tax copied in
          };
          $double = fn(int $x) => $x * 2; // auto-captures by value

          $count = 0;
          $inc = function () use (&$count) { $count++; };
          $inc(); $inc();               // $count === 2

          array_map($double, [1, 2, 3]); // [2, 4, 6]
          $fn = strlen(...);             // first-class callable
        `,
        go: C`
          tax := 0.2
          withTax := func(p float64) float64 {
              return p * (1 + tax) // captures tax by reference
          }

          count := 0
          inc := func() { count++ } // mutates outer count
          inc(); inc()              // count == 2

          // functions are values: pass and return them
          makeAdder := func(n int) func(int) int {
              return func(x int) int { return x + n }
          }
          add5 := makeAdder(5)
          fmt.Println(withTax(100), count, add5(1))
        `,
        rust: C`
          let tax = 0.2;
          let with_tax = |p: f64| p * (1.0 + tax); // borrows tax

          let mut count = 0;
          let mut inc = || count += 1;  // mutable borrow
          inc(); inc();
          println!("{count}");          // 2

          let doubled: Vec<i32> = [1, 2, 3].iter().map(|x| x * 2).collect();

          fn make_adder(n: i32) -> impl Fn(i32) -> i32 {
              move |x| x + n            // move: closure owns n
          }
          let add5 = make_adder(5);
          println!("{} {doubled:?} {}", with_tax(100.0), add5(1));
        `,
      },
      notes: [
        { k: 'go', t: 'Go closures see later changes to captured variables. That is the opposite of PHP\'s default `use ($x)`, which copies the value at creation time.' },
        { k: 'rust', t: 'Closures implement `Fn` (reads), `FnMut` (mutates) or `FnOnce` (consumes). Use `move` when the closure outlives the scope, for example when you hand it to a thread.' },
        { k: 'rust', t: 'While `inc` holds a mutable borrow of `count`, you cannot read `count`. The borrow ends after the closure\'s last use.' },
        { k: 'tip', t: 'New in PHP 8.6: partial function application. `$hasLo = str_contains(?, "lo");` returns a Closure waiting for the missing argument, like `makeAdder(5)` above.' },
      ],
      docs: [
        { k: 'php', t: 'Anonymous functions', u: 'https://www.php.net/manual/en/functions.anonymous.php' },
        { k: 'go', t: 'Tour: function closures', u: 'https://go.dev/tour/moretypes/25' },
        { k: 'rust', t: 'Book 13.1: Closures', u: 'https://doc.rust-lang.org/book/ch13-01-closures.html' },
      ],
      tags: ['closure', 'lambda', 'anonymous', 'arrow function', 'use', 'move', 'Fn', 'callable'],
    },
    {
      id: 'null',
      title: 'Null, nil & Option',
      why: 'PHP lets almost anything be `null`. Go has `nil` only for pointers, slices, maps, interfaces, channels and function values; other types get a **zero value**. Rust has no null at all: absence is `Option<T>`, and the compiler makes you handle it.',
      code: {
        php: C`
          <?php
          function findUser(int $id): ?User
          {
              return $id === 1 ? new User("Ada") : null;
          }

          $user = findUser(2);
          $name = $user?->name ?? "guest"; // nullsafe + default

          if ($user !== null) {
              echo $user->name;
          }

          $city = $user?->address?->city;  // null if any link is null
        `,
        go: C`
          type User struct {
              Name string
              Nick *string // optional field: nil when unset
          }

          func findUser(id int) *User { // pointer can be nil
              if id == 1 { return &User{Name: "Ada", Nick: new("ada")} }
              return nil
          }

          func main() {
              user := findUser(2)
              name := "guest"
              if user != nil { // no ?-> operator
                  name = user.Name
              }

              var s string // "" (zero value, not nil)
              var n int    // 0
              var u *User  // nil
              // u.Name    // runtime panic: nil pointer
              fmt.Println(name, s, n, u)
          }
        `,
        rust: C`
          struct User { name: String }

          fn find_user(id: u32) -> Option<User> {
              if id == 1 { Some(User { name: "Ada".into() }) } else { None }
          }

          let user = find_user(2);
          let name = user.as_ref().map(|u| u.name.as_str()).unwrap_or("guest");

          if let Some(u) = &user {      // handle the Some case
              println!("{}", u.name);
          }

          fn first_char(id: u32) -> Option<char> {
              let u = find_user(id)?;   // ? returns None early
              u.name.chars().next()
          }
          println!("{name} {:?}", first_char(1));
        `,
      },
      notes: [
        { k: 'go', t: 'Zero values replace most nulls: `""`, `0`, `false`, empty struct. Use a pointer (`*string`) or a `sql.Null*` type only when you must tell "unset" apart from zero.' },
        { k: 'rust', t: '`Option<T>` is an enum: `Some(value)` or `None`. Learn `map`, `unwrap_or`, `and_then`, `if let` and `?`. Avoid `.unwrap()` outside tests and prototypes.' },
        { k: 'warn', t: 'Go nil pointer dereference is a runtime panic, the equivalent of PHP\'s "Call to a member function on null". Rust rules this out at compile time.' },
        { k: 'go', t: '`new("ada")` makes a pointer to a copy of the value, so an optional pointer field fills in one step without a temporary variable.' },
      ],
      docs: [
        { k: 'php', t: 'Nullsafe operator', u: 'https://www.php.net/manual/en/language.oop5.basic.php#language.oop5.basic.nullsafe' },
        { k: 'go', t: 'Tour: zero values', u: 'https://go.dev/tour/basics/12' },
        { k: 'rust', t: 'std::option', u: 'https://doc.rust-lang.org/std/option/' },
      ],
      tags: ['null', 'nil', 'option', 'some', 'none', 'nullsafe', '?->', 'zero value', 'if let', 'new(expr)'],
    },
    {
      id: 'io-basics',
      title: 'CLI args, input, output & exit codes',
      why: 'The building blocks of a command-line tool. Go\'s `os` and `bufio` and Rust\'s `std::env` and `std::io` replace `$argv`, `fgets(STDIN)` and `exit()`.',
      code: {
        php: C`
          <?php
          // php greet.php Ada
          $name = $argv[1] ?? null;   // $argv[0] = script name
          if ($name === null) {
              fwrite(STDERR, "usage: greet.php NAME\n");
              exit(1);                // non-zero = failure
          }

          echo "Age? ";
          $age = (int) trim(fgets(STDIN));

          printf("%s is %d\n", $name, $age);
          exit(0);
        `,
        go: C`
          import ("bufio"; "fmt"; "os"; "strconv"; "strings")

          func main() {
              if len(os.Args) < 2 { // os.Args[0] = program
                  fmt.Fprintln(os.Stderr, "usage: greet NAME")
                  os.Exit(1)
              }
              name := os.Args[1]

              fmt.Print("Age? ")
              line, _ := bufio.NewReader(os.Stdin).ReadString('\n')
              age, err := strconv.Atoi(strings.TrimSpace(line))
              if err != nil {
                  fmt.Fprintln(os.Stderr, "not a number")
                  os.Exit(1)
              }
              fmt.Printf("%s is %d\n", name, age)
          }
        `,
        rust: C`
          use std::{env, io::{self, Write}, process};

          fn main() {
              let args: Vec<String> = env::args().collect();
              let Some(name) = args.get(1) else { // let-else
                  eprintln!("usage: greet NAME");
                  process::exit(1);
              };

              print!("Age? ");
              io::stdout().flush().unwrap(); // print! does not flush
              let mut line = String::new();
              io::stdin().read_line(&mut line).expect("read failed");
              let age: u32 = match line.trim().parse() {
                  Ok(n) => n,
                  Err(_) => { eprintln!("not a number"); process::exit(1) }
              };
              println!("{name} is {age}");
          }
        `,
      },
      notes: [
        { k: 'go', t: 'For real flags use the standard `flag` package, or `cobra` for subcommands (it is what Artisan-style CLIs in Go use).' },
        { k: 'rust', t: '`clap` with `#[derive(Parser)]` is the standard for argument parsing. `eprintln!` writes to stderr like `fwrite(STDERR, ...)`.' },
        { k: 'tip', t: '`os.Exit` and `process::exit` skip deferred calls and destructors. Return from `main` normally when you can; Rust\'s `main` can also return `Result`.' },
      ],
      docs: [
        { k: 'php', t: '$argv', u: 'https://www.php.net/manual/en/reserved.variables.argv.php' },
        { k: 'go', t: 'Package os', u: 'https://pkg.go.dev/os' },
        { k: 'rust', t: 'Book 12.1: Command line arguments', u: 'https://doc.rust-lang.org/book/ch12-01-accepting-command-line-arguments.html' },
      ],
      tags: ['argv', 'stdin', 'stdout', 'stderr', 'exit', 'cli', 'flag', 'clap', 'read_line', 'bufio'],
    },
  ],
});
}
