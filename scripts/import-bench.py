#!/usr/bin/env python3
"""Import a benchmark run (oha JSON files) into data/bench.js for the Benchmarks page.

    python3 -I scripts/import-bench.py RESULTS_DIR --id local-c50 --date 2026-12-04 \
        --title "Laptop, 50 connections" --where "Apple M1 Pro laptop (10 cores, 32 GB)"

RESULTS_DIR holds <scenario>.<target>.json (oha --output-format json) and optional
<scenario>.<target>.mem.json ({"rss_mb": N}). Runs are merged by --id, so re-importing replaces it.
Only numbers are copied: no hostnames, keys, URLs or app names leave the results folder.
"""
import argparse, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'bench.js'

ap = argparse.ArgumentParser()
ap.add_argument('results'); ap.add_argument('--id', required=True); ap.add_argument('--date', required=True)
ap.add_argument('--title', required=True); ap.add_argument('--where', required=True)
ap.add_argument('--conns', type=int, default=50); ap.add_argument('--secs', type=int, default=None)
ap.add_argument('--note', default='')
a = ap.parse_args()

res = {}
secs = []
for f in sorted(pathlib.Path(a.results).glob('*.json')):
    if f.name.endswith('.mem.json'):
        continue
    m = re.match(r'^([a-z0-9-]+)\.([a-z0-9-]+)\.json$', f.name)
    if not m:
        continue
    scen, target = m.groups()
    d = json.loads(f.read_text())
    s, p = d['summary'], d.get('latencyPercentiles', {})
    codes = d.get('statusCodeDistribution', {}) or {}
    ok = sum(v for k, v in codes.items() if str(k).startswith('2'))
    bad = sum(v for k, v in codes.items() if not str(k).startswith('2'))
    # oha cancels the requests still in flight when the run's time is up ("aborted due to deadline",
    # at most one per connection). Those are not failures, so they are kept apart from real client errors.
    edist = d.get('errorDistribution') or {}
    aborted = sum(v for k, v in edist.items() if 'deadline' in k)
    errs = sum(v for k, v in edist.items() if 'deadline' not in k)
    mem = f.with_name(f'{scen}.{target}.mem.json')
    rss = json.loads(mem.read_text()).get('rss_mb') if mem.exists() else None
    ms = lambda v: round(v * 1000, 1) if v is not None else None
    secs.append(s.get('total') or 0)
    res.setdefault(scen, {})[target] = {
        # ok_rps: successful (2xx) responses per second, the number the page compares.
        # rps: everything oha sent per second, including non-2xx responses and errors.
        'ok_rps': round(ok / s['total']) if s.get('total') else None,
        'rps': round(s['requestsPerSec']), 'p50': ms(p.get('p50')), 'p95': ms(p.get('p95')), 'p99': ms(p.get('p99')),
        'max': ms(s.get('slowest')), 'ok': ok, 'bad': bad, 'err': errs, 'aborted': aborted, 'rss': rss,
    }

if not res:
    sys.exit('no oha result files found in ' + a.results)

run = {'id': a.id, 'date': a.date, 'title': a.title, 'where': a.where, 'conns': a.conns,
       'secs': a.secs or round(max(secs)), 'note': a.note, 'results': res}

runs = []
if OUT.exists():
    m = re.search(r'PG\.bench\.runs = (\[.*\]);', OUT.read_text(), re.S)
    if m:
        runs = [r for r in json.loads(m.group(1)) if r['id'] != a.id]
runs.append(run)
runs.sort(key=lambda r: (r['date'], r['id']))
OUT.write_text('// Written by scripts/import-bench.py: measured numbers only. Page text lives in benchmarks.html.\n'
               '{\nPG.bench = PG.bench || {};\nPG.bench.runs = ' + json.dumps(runs, indent=1) + ';\n}\n')
print(f'{a.id}: {len(res)} scenarios, targets {sorted({t for s in res.values() for t in s})} -> {OUT}')
