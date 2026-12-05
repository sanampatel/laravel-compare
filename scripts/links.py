# Check every https URL in data/*.js; print the ones that fail. Usage: python3 scripts/links.py
import re, glob, sys, concurrent.futures as cf, urllib.request, ssl
urls = sorted({u for f in glob.glob('data/*.js') for u in re.findall(r"""u:\s*['"](https://[^'"]+)['"]""", open(f).read())})
ctx = ssl.create_default_context()
def check(u):
    for method in ('HEAD', 'GET'):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u.split('#')[0], method=method, headers={'User-Agent': 'Mozilla/5.0 (link-check)'}), timeout=20, context=ctx)
            return r.status, u
        except urllib.error.HTTPError as e:
            if method == 'GET': return e.code, u
        except Exception as e:
            if method == 'GET': return str(e)[:40], u
with cf.ThreadPoolExecutor(16) as ex:
    res = list(ex.map(check, urls))
limited = [u for c, u in res if c == 429]  # rate limited: not a broken link
bad = [(c, u) for c, u in res if not (isinstance(c, int) and (c < 400 or c == 429))]
for c, u in bad: print(c, u)
print(f'checked {len(urls)} urls, {len(bad)} failing' + (f', {len(limited)} rate-limited (re-run later)' if limited else ''))
