#!/usr/bin/env python3
"""Checks the site against the yes/no rules in CLAUDE.md. Changes nothing.

    python3 tools/check.py                 the checks (needs only Python)
    python3 tools/check.py --shots DIR     also opens each main page at computer and phone
                                           size, saves screenshots to DIR, and reports
                                           script errors and sideways scrolling
                                           (needs: pip install playwright, and Chrome)

FAIL  = breaks a rule; fix it.
LOOK  = might be fine; a person or reviewer should decide.
"""
import os, re, sys
from html.parser import HTMLParser
from urllib.parse import unquote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails, looks = [], []


def fail(where, what): fails.append((where, what))
def look(where, what): looks.append((where, what))


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as f:
        return f.read()


def files(*endings):
    for folder, subs, names in os.walk(ROOT):
        subs[:] = sorted(s for s in subs if not s.startswith('.') and s not in ('tools', 'node_modules'))
        for n in sorted(names):
            if n.endswith(endings):
                yield os.path.relpath(os.path.join(folder, n), ROOT)


class Page(HTMLParser):
    """Collects the tags, ids and local links of one page."""
    def __init__(self, text):
        super().__init__()
        self.tags, self.ids, self.links = [], set(), []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.append((tag, a))
        if a.get('id'):
            self.ids.add(a['id'])
        for key in ('href', 'src'):
            if a.get(key) is not None:
                self.links.append(a[key])

    def count(self, tag): return sum(t == tag for t, _ in self.tags)
    def all(self, tag): return [a for t, a in self.tags if t == tag]


def target(link, page):
    """The file a local link points to, or None if it leaves the site."""
    if re.match(r'(?:[a-z][a-z0-9+.-]*:|//)', link, re.I):
        return None
    path = unquote(link.split('#')[0].split('?')[0])
    if not path:
        return page
    full = path.lstrip('/') if path.startswith('/') else os.path.join(os.path.dirname(page), path)
    full = os.path.normpath(full)
    if path.endswith('/') or os.path.isdir(os.path.join(ROOT, full)):
        full = os.path.normpath(os.path.join(full, 'index.html'))
    return full


def exists(path): return os.path.isfile(os.path.join(ROOT, path))


# ---------------------------------------------------------------- pages
html = {p: read(p) for p in files('.html')}
pages = {p: Page(t) for p, t in html.items()}

for p, page in pages.items():
    if page.count('h1') != 1:
        fail(p, f"has {page.count('h1')} main headings (<h1>); there should be exactly 1")
    if not any(a.get('lang') for a in page.all('html')):
        fail(p, 'has no language set (<html lang="en">)')
    if not page.count('title'):
        fail(p, 'has no <title>')
    if 'main' not in page.ids:
        fail(p, 'has no <main id="main">')
    if '#main' not in page.links:
        fail(p, 'has no skip link to #main')
    for a in page.all('img'):
        if a.get('alt') is None:
            fail(p, f"image without alt text: {a.get('src')}")
    for a in page.all('nav'):
        if not a.get('aria-label'):
            fail(p, 'a <nav> has no aria-label')
    for a in page.all('script'):
        if re.match(r'(https?:)?//', a.get('src') or ''):
            fail(p, f"loads a script from another site: {a['src']}")
    for link in page.links:
        t = target(link, p)
        if t is None:
            continue
        if not exists(t):
            fail(p, f'broken link: {link}')
        elif '#' in link and link.split('#')[1] and t in pages and link.split('#')[1] not in pages[t].ids:
            fail(p, f'link to a missing section: {link}')
    if page.count('style'):
        look(p, 'has its own <style> block; styling belongs in style.css')

# links kept in the two data files
for data, page in (('teaching/courses.js', 'teaching/index.html'),
                   ('teaching/cse151b/schedule.js', 'teaching/cse151b/schedule/index.html')):
    if exists(data):
        code = re.sub(r'/\*.*?\*/', '', read(data), flags=re.S)
        for link in re.findall(r'\b(?:href|evals):\s*"([^"]+)"', code):
            t = target(link, page)
            if t and not exists(t):
                fail(data, f'broken link: {link}')


# ---------------------------------------------------------------- shared blocks
def block(name, text):
    m = re.search(rf'<!-- {name}:START.*?-->(.*?)<!-- {name}:END', text, re.S)
    return m and re.sub(r'\s*aria-current="page"', '', m[1]).strip()


def same(name, group):
    found = {p: block(name, html[p]) for p in group}
    found = {p: b for p, b in found.items() if b is not None}
    counts = list(found.values())
    if counts:
        usual = max(counts, key=counts.count)
        for p, b in found.items():
            if b != usual:
                fail(p, f'its {name} block differs from the other pages')
    return found


main_pages = same('NAV', html)
same('BANNER', [p for p in main_pages if p != 'index.html'])

for p in main_pages:                    # the current page is marked in the menu
    links = [a for a in pages[p].all('a') if target(a.get('href') or 'x:', p) == p and not a['href'].startswith('#')]
    marked = [a for a in pages[p].all('a') if a.get('aria-current') == 'page']
    if any(target(a['href'], p) != p for a in marked):
        fail(p, 'the menu marks the wrong page as current')
    elif links and not marked and p != 'index.html' or p == 'index.html' and not marked:
        fail(p, 'the menu does not mark this page as current (aria-current="page")')

course = {p: re.findall(r'>([^<]+)</a>', block('COURSE-NAV', t)) for p, t in html.items() if block('COURSE-NAV', t)}
by_course = {}
for p, labels in course.items():
    by_course.setdefault('/'.join(p.split('/')[:2]), {})[p] = labels
for group in by_course.values():
    lists = list(group.values())
    usual = max(lists, key=lists.count)
    for p, labels in group.items():
        if labels != usual:
            fail(p, f'its course menu differs from the other pages: {" · ".join(labels)}')


# ---------------------------------------------------------------- scripts
for p in files('.js'):
    code = re.sub(r'/\*.*?\*/|(?<!:)//[^\n]*', '', read(p), flags=re.S)
    if re.search(r'\bfetch\s*\(', code):
        fail(p, 'uses fetch(), so the page would not open straight from a file')


# ---------------------------------------------------------------- style.css
css = re.sub(r'/\*.*?\*/', lambda m: re.sub(r'[^\n]', ' ', m[0]), read('style.css'), flags=re.S)

for link in re.findall(r"url\(\s*['\"]?(?!data:|https?:)([^'\")]+)", css):
    if not exists(target(link, 'style.css')):
        fail('style.css', f'picture not found: {link}')

rules = re.sub(r'@import\s+url\([^)]*\)\s*;', '', css)
for family in re.findall(r'family=([^:&]+)', css):
    if family.replace('+', ' ') not in rules:
        fail('style.css', f'loads the font {family.replace("+", " ")} but never uses it')

# shadows and gradients are for the homepage board only
stack, start = [], 0
for i, ch in enumerate(css):
    if ch == '{':
        stack.append(css[start:i].strip()); start = i + 1
    elif ch == '}':
        body, selector = css[start:i], stack.pop() if stack else ''
        clean = re.sub(r'url\("data:.*?"\)', '', body, flags=re.S)
        for word, m in (('shadow', re.search(r'(?:box-shadow:\s*(?!none)|drop-shadow\()', clean)),
                        ('gradient', re.search(r'background[^;]*gradient\(', clean))):
            if m and 'body.home' not in selector:
                line = css.count('\n', 0, start + body.find(m[0])) + 1
                look('style.css', f'line {line}: a {word} outside the homepage board ({" ".join(selector.split())[:60]})')
        start = i + 1
    elif ch == ';' and not stack:
        start = i + 1


def light(c):
    c = c.lstrip('#')
    c = ''.join(x * 2 for x in c) if len(c) == 3 else c
    v = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    v = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in v]
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]


def contrast(a, b):
    a, b = sorted((light(a), light(b)), reverse=True)
    return (a + .05) / (b + .05)


def colors(selector):
    m = re.search(re.escape(selector) + r'\s*\{([^}]*)\}', css)
    return dict(re.findall(r'--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\b', m[1])) if m else {}


base = colors(':root')
for theme in (':root', 'body.home', 'body.cse151b', 'body.teaching-methods'):
    c = {**base, **colors(theme)}
    for ink in ('text', 'heading', 'accent', 'accent-dark', 'muted', 'faint'):
        for paper in ('bg', 'band'):
            if ink in c and paper in c and contrast(c[ink], c[paper]) < 4.5:
                fail('style.css', f'{theme}: --{ink} on --{paper} has contrast {contrast(c[ink], c[paper]):.1f}; needs 4.5')


# ---------------------------------------------------------------- screenshots
def screenshots(out):
    import http.server, threading, functools
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        look('screenshots', 'skipped: Playwright is not installed (pip install playwright)')
        return

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    os.makedirs(out, exist_ok=True)
    try:
        with sync_playwright() as pw:
            browser = None
            for how in ({}, {'channel': 'chrome'}):
                try:
                    browser = pw.chromium.launch(**how)
                    break
                except Exception:
                    pass
            if not browser:
                look('screenshots', 'skipped: no Chrome or Chromium found (playwright install chromium)')
                return
            for size, w, h in (('computer', 1280, 800), ('phone', 390, 844)):
                for p in main_pages:
                    tab = browser.new_page(viewport={'width': w, 'height': h})
                    errors = []
                    tab.on('pageerror', lambda e: errors.append(str(e).split('\n')[0]))
                    tab.goto(f'http://127.0.0.1:{server.server_port}/{p}', wait_until='load')
                    tab.wait_for_timeout(500)
                    for e in errors:
                        fail(p, f'script error at {size} size: {e}')
                    if tab.evaluate('document.documentElement.scrollWidth > innerWidth'):
                        fail(p, f'scrolls sideways at {size} size')
                    if tab.evaluate("[...document.querySelectorAll('h1')].filter(e => e.getClientRects().length).length") != 1:
                        fail(p, f'does not show exactly one main heading at {size} size')
                    name = (os.path.dirname(p).replace('/', '-') or 'home') + f'-{size}.png'
                    tab.screenshot(path=os.path.join(out, name))
                    tab.close()
            browser.close()
        print(f'Screenshots saved in {out}')
    finally:
        server.shutdown()


if '--shots' in sys.argv:
    i = sys.argv.index('--shots') + 1
    if i >= len(sys.argv):
        sys.exit('Say where to save them: python3 tools/check.py --shots DIR')
    screenshots(sys.argv[i])

for label, found in (('FAIL', fails), ('LOOK', looks)):
    for where, what in found:
        print(f'{label}  {where}: {what}')
print(f'\n{len(pages)} pages checked: {len(fails)} to fix, {len(looks)} to look at.')
sys.exit(1 if fails else 0)
