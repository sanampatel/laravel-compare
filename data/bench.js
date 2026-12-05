// Written by scripts/import-bench.py: measured numbers only. Page text lives in benchmarks.html.
{
PG.bench = PG.bench || {};
PG.bench.runs = [
 {
  "id": "local-c50",
  "date": "2026-12-04",
  "title": "Laptop, 50 connections",
  "where": "Apple M1 Pro laptop (10 cores, 32 GB); app, Postgres, Redis and load generator on one machine",
  "conns": 50,
  "secs": 20,
  "note": "",
  "results": {
   "chart": {
    "go": {
     "ok_rps": 10466,
     "rps": 10468,
     "p50": 4.1,
     "p95": 10.4,
     "p99": 14.9,
     "max": 39.6,
     "ok": 209341,
     "bad": 0,
     "err": 0,
     "aborted": 48,
     "rss": 72.2
    },
    "octane": {
     "ok_rps": 1125,
     "rps": 1158,
     "p50": 36.3,
     "p95": 96.6,
     "p99": 158.1,
     "max": 293.3,
     "ok": 22495,
     "bad": 0,
     "err": 625,
     "aborted": 50,
     "rss": 262.1
    },
    "php": {
     "ok_rps": 313,
     "rps": 338,
     "p50": 145.1,
     "p95": 190.7,
     "p99": 220.1,
     "max": 299.0,
     "ok": 6269,
     "bad": 446,
     "err": 0,
     "aborted": 50,
     "rss": 242.9
    },
    "rust": {
     "ok_rps": 17836,
     "rps": 17838,
     "p50": 2.7,
     "p95": 4.0,
     "p99": 5.2,
     "max": 28.1,
     "ok": 356773,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 62.3
    }
   },
   "events": {
    "go": {
     "ok_rps": 9451,
     "rps": 9453,
     "p50": 4.9,
     "p95": 9.4,
     "p99": 12.0,
     "max": 33.1,
     "ok": 189030,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 60.7
    },
    "octane": {
     "ok_rps": 2245,
     "rps": 2247,
     "p50": 18.7,
     "p95": 40.8,
     "p99": 92.0,
     "max": 212.2,
     "ok": 44904,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 226.5
    },
    "php": {
     "ok_rps": 316,
     "rps": 319,
     "p50": 143.5,
     "p95": 240.5,
     "p99": 273.1,
     "max": 367.8,
     "ok": 6325,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 201.4
    },
    "rust": {
     "ok_rps": 9920,
     "rps": 9922,
     "p50": 4.9,
     "p95": 6.5,
     "p99": 7.9,
     "max": 18.6,
     "ok": 198412,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 52.2
    }
   },
   "news": {
    "go": {
     "ok_rps": 7582,
     "rps": 7584,
     "p50": 5.9,
     "p95": 12.7,
     "p99": 17.4,
     "max": 47.6,
     "ok": 151651,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 84.4
    },
    "octane": {
     "ok_rps": 1282,
     "rps": 1284,
     "p50": 30.0,
     "p95": 106.5,
     "p99": 183.1,
     "max": 378.8,
     "ok": 25633,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 268.5
    },
    "php": {
     "ok_rps": 274,
     "rps": 276,
     "p50": 171.8,
     "p95": 239.8,
     "p99": 418.8,
     "max": 773.7,
     "ok": 5481,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 246.9
    },
    "rust": {
     "ok_rps": 11588,
     "rps": 11590,
     "p50": 4.2,
     "p95": 5.6,
     "p99": 7.0,
     "max": 81.4,
     "ok": 231788,
     "bad": 0,
     "err": 0,
     "aborted": 48,
     "rss": 61.8
    }
   },
   "options": {
    "go": {
     "ok_rps": 9377,
     "rps": 9379,
     "p50": 4.8,
     "p95": 9.9,
     "p99": 14.4,
     "max": 63.9,
     "ok": 187592,
     "bad": 0,
     "err": 0,
     "aborted": 47,
     "rss": 81.1
    },
    "octane": {
     "ok_rps": 2044,
     "rps": 2084,
     "p50": 18.9,
     "p95": 41.8,
     "p99": 145.1,
     "max": 462.4,
     "ok": 40881,
     "bad": 0,
     "err": 763,
     "aborted": 50,
     "rss": 272.4
    },
    "php": {
     "ok_rps": 305,
     "rps": 401,
     "p50": 126.5,
     "p95": 155.8,
     "p99": 175.5,
     "max": 225.9,
     "ok": 6111,
     "bad": 1862,
     "err": 0,
     "aborted": 50,
     "rss": 217.4
    },
    "rust": {
     "ok_rps": 20209,
     "rps": 20211,
     "p50": 2.3,
     "p95": 3.3,
     "p99": 4.8,
     "max": 42.7,
     "ok": 404246,
     "bad": 0,
     "err": 0,
     "aborted": 48,
     "rss": 39.5
    }
   },
   "quotes": {
    "go": {
     "ok_rps": 5933,
     "rps": 5935,
     "p50": 6.9,
     "p95": 19.9,
     "p99": 28.2,
     "max": 72.9,
     "ok": 118681,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 104.8
    },
    "octane": {
     "ok_rps": 994,
     "rps": 997,
     "p50": 41.2,
     "p95": 109.0,
     "p99": 167.3,
     "max": 301.7,
     "ok": 19893,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 306.1
    },
    "php": {
     "ok_rps": 402,
     "rps": 405,
     "p50": 108.4,
     "p95": 214.2,
     "p99": 252.4,
     "max": 334.2,
     "ok": 8051,
     "bad": 0,
     "err": 0,
     "aborted": 48,
     "rss": 275.5
    },
    "rust": {
     "ok_rps": 12770,
     "rps": 12773,
     "p50": 3.6,
     "p95": 6.6,
     "p99": 10.6,
     "max": 44.3,
     "ok": 255433,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 66.6
    }
   },
   "search": {
    "go": {
     "ok_rps": 99,
     "rps": 102,
     "p50": 431.1,
     "p95": 1039.6,
     "p99": 1433.4,
     "max": 2399.1,
     "ok": 1983,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 57.5
    },
    "octane": {
     "ok_rps": 89,
     "rps": 92,
     "p50": 545.6,
     "p95": 703.6,
     "p99": 833.2,
     "max": 953.9,
     "ok": 1781,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 225.0
    },
    "php": {
     "ok_rps": 77,
     "rps": 79,
     "p50": 614.5,
     "p95": 902.1,
     "p99": 1049.6,
     "max": 1272.7,
     "ok": 1536,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 246.7
    },
    "rust": {
     "ok_rps": 107,
     "rps": 110,
     "p50": 459.9,
     "p95": 519.1,
     "p99": 562.8,
     "max": 630.1,
     "ok": 2141,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 47.4
    }
   },
   "status": {
    "go": {
     "ok_rps": 81932,
     "rps": 81935,
     "p50": 0.5,
     "p95": 1.6,
     "p99": 2.4,
     "max": 10.9,
     "ok": 1639002,
     "bad": 0,
     "err": 0,
     "aborted": 47,
     "rss": 49.2
    },
    "octane": {
     "ok_rps": 5467,
     "rps": 5470,
     "p50": 7.2,
     "p95": 15.0,
     "p99": 57.2,
     "max": 230.2,
     "ok": 109357,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 312.6
    },
    "php": {
     "ok_rps": 528,
     "rps": 530,
     "p50": 91.0,
     "p95": 133.1,
     "p99": 162.5,
     "max": 258.4,
     "ok": 10558,
     "bad": 0,
     "err": 0,
     "aborted": 48,
     "rss": 171.6
    },
    "rust": {
     "ok_rps": 102816,
     "rps": 102818,
     "p50": 0.5,
     "p95": 0.6,
     "p99": 0.7,
     "max": 12.0,
     "ok": 2056716,
     "bad": 0,
     "err": 0,
     "aborted": 45,
     "rss": 30.5
    }
   }
  }
 },
 {
  "id": "local-c50-php-rerun",
  "date": "2026-12-04",
  "title": "PHP re-run of chart and options",
  "where": "Same laptop, six minutes later",
  "conns": 50,
  "secs": 20,
  "note": "Re-ran the two scenarios where PHP returned errors in the main run.",
  "results": {
   "chart": {
    "octane": {
     "ok_rps": 1231,
     "rps": 1233,
     "p50": 33.8,
     "p95": 91.3,
     "p99": 154.7,
     "max": 255.2,
     "ok": 24622,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 226.1
    },
    "php": {
     "ok_rps": 321,
     "rps": 333,
     "p50": 148.7,
     "p95": 180.9,
     "p99": 200.1,
     "max": 260.2,
     "ok": 6430,
     "bad": 192,
     "err": 0,
     "aborted": 50,
     "rss": 220.5
    }
   },
   "options": {
    "octane": {
     "ok_rps": 2170,
     "rps": 2173,
     "p50": 18.4,
     "p95": 37.8,
     "p99": 143.2,
     "max": 270.7,
     "ok": 43414,
     "bad": 0,
     "err": 0,
     "aborted": 50,
     "rss": 235.5
    },
    "php": {
     "ok_rps": 316,
     "rps": 328,
     "p50": 150.2,
     "p95": 190.1,
     "p99": 215.9,
     "max": 267.7,
     "ok": 6329,
     "bad": 181,
     "err": 0,
     "aborted": 50,
     "rss": 215.0
    }
   }
  }
 }
];
}
