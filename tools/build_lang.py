#!/usr/bin/env python3
"""Static Spanish and Russian copies of the five pages (decision of 2026-12-11).

The site keeps English in the markup and fills ES/RU from i18n/<lang>.json in the browser (js/i18n.js).
Search engines index the address, not the button, so each language also lives at its own address:
/es/<page>.html and /ru/<page>.html, with the dictionary text already in the markup, its own <title>,
description, canonical and og tags, and the hreflang block that every version shares.

Run after any change to the five pages or to the dictionaries, before committing:

    python3 tools/build_lang.py          # writes es/ and ru/
    python3 tools/build_lang.py --check  # exit 1 if a copy is out of date

No dependencies. The copies are generated: never edit them by hand.
"""
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = 'https://columbusheights.estate/'
PAGES = ['index', 'market', 'how-we-count', 'how-we-earn', 'terms']
LOCALE = {'es': 'es_CR', 'ru': 'ru_RU'}
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic']


class Ranges(HTMLParser):
    """Finds the inner range of every element with data-i18n / data-i18n-html, as character offsets."""

    def __init__(self, src):
        super().__init__(convert_charrefs=False)
        self.lines = [0] + [m.end() for m in re.finditer('\n', src)]
        self.stack, self.found = [], []

    def _off(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        if tag in VOID:
            return
        a = dict(attrs)
        key = ('text', a['data-i18n']) if 'data-i18n' in a else ('html', a['data-i18n-html']) if 'data-i18n-html' in a else None
        self.stack.append((tag, self._off() + len(self.get_starttag_text()), key))

    def handle_startendtag(self, tag, attrs):
        pass

    def handle_endtag(self, tag):
        end = self._off()
        while self.stack:
            t, start, key = self.stack.pop()
            if t == tag:
                if key:
                    self.found.append((start, end, key))
                return


def prices():
    m = re.search(r'window\.PRICES\s*=\s*\{([^}]*)\}', (ROOT / 'js/site.js').read_text(encoding='utf-8'))
    return {k: v for k, v in re.findall(r'(\w+)\s*:\s*(\d+)', m.group(1))}


def fmt_date(iso, lang):
    y, mo, d = iso.split('-')
    return f'{d}.{mo}.{y}' if lang == 'ru' else f'{int(d)} {MONTHS_ES[int(mo) - 1]} {y}'


def one(pattern, repl, s, what):
    s2, n = re.subn(pattern, repl, s, count=1)
    if n != 1:
        sys.exit(f'build_lang: {what} not found')
    return s2


def build(page, lang, dict_, P):
    src = (ROOT / f'{page}.html').read_text(encoding='utf-8')
    p = Ranges(src)
    p.feed(src)
    p.close()

    # the outermost element wins, as in the browser: its new content replaces everything inside it
    out, pos, missing = [], 0, []
    for start, end, (kind, key) in sorted(p.found, key=lambda r: (r[0], -r[1])):
        if start < pos:
            continue
        val = dict_.get(key)
        if val is None:
            missing.append(key)
            continue
        val = val.replace('{price}', '$' + P['report1'])
        out += [src[pos:start], html.escape(val, quote=False) if kind == 'text' else val]
        pos = end
    s = ''.join(out) + src[pos:]

    # what the scripts would fill on load: prices and dates
    s = re.sub(r'(<span data-p="(\w+)">)[^<]*(</span>)', lambda m: m.group(1) + P.get(m.group(2), '') + m.group(3), s)
    s = re.sub(r'(<time data-date="([\d-]+)"[^>]*>)[^<]*(</time>)', lambda m: m.group(1) + fmt_date(m.group(2), lang) + m.group(3), s)

    # the head: language, title, description, addresses
    title = dict_.get(f'meta.{page}.title')
    desc = dict_.get(f'meta.{page}.desc')
    if not title or not desc:
        sys.exit(f'build_lang: meta.{page}.title / .desc missing in i18n/{lang}.json')
    t, d = html.escape(title, quote=True), html.escape(desc, quote=True)
    url = SITE + lang + '/' + ('' if page == 'index' else page + '.html')
    s = one(r'<html lang="en">', f'<html lang="{lang}">', s, 'html lang')
    s = one(r'<title>[^<]*</title>', f'<title>{t}</title>', s, 'title')
    s = one(r'(<meta name="description" content=")[^"]*(")', rf'\g<1>{d}\g<2>', s, 'description')
    s = one(r'(<link rel="canonical" href=")[^"]*(")', rf'\g<1>{url}\g<2>', s, 'canonical')
    s = one(r'(<meta property="og:url" content=")[^"]*(")', rf'\g<1>{url}\g<2>', s, 'og:url')
    s = one(r'(<meta property="og:title" content=")[^"]*(")', rf'\g<1>{t}\g<2>', s, 'og:title')
    s = one(r'(<meta property="og:description" content=")[^"]*(")', rf'\g<1>{d}\g<2>', s, 'og:description')
    s = re.sub(r'(<meta property="og:locale" content=")[^"]*(")', rf'\g<1>{LOCALE[lang]}\g<2>', s)
    s = re.sub(r'(<meta name="twitter:title" content=")[^"]*(")', rf'\g<1>{t}\g<2>', s)
    s = re.sub(r'(<meta name="twitter:description" content=")[^"]*(")', rf'\g<1>{d}\g<2>', s)
    s = s.replace('<!doctype html>\n', f'<!doctype html>\n<!-- Generated by tools/build_lang.py from /{page}.html and i18n/{lang}.json. '
                  'Do not edit: change the source and run the script. -->\n', 1)
    return s, missing


def main():
    check = '--check' in sys.argv
    P = prices()
    stale = []
    for lang in LOCALE:
        dict_ = json.loads((ROOT / f'i18n/{lang}.json').read_text(encoding='utf-8'))
        (ROOT / lang).mkdir(exist_ok=True)
        for page in PAGES:
            s, missing = build(page, lang, dict_, P)
            dest = ROOT / lang / f'{page}.html'
            if missing:
                print(f'{lang}/{page}.html: no translation, English kept: {", ".join(sorted(set(missing)))}')
            if check:
                if not dest.exists() or dest.read_text(encoding='utf-8') != s:
                    stale.append(str(dest.relative_to(ROOT)))
            else:
                dest.write_text(s, encoding='utf-8')
    if check:
        if stale:
            sys.exit('build_lang: out of date, run python3 tools/build_lang.py: ' + ', '.join(stale))
        print('build_lang: copies are up to date')
    else:
        print('build_lang: wrote ' + ', '.join(f'{l}/{p}.html' for l in LOCALE for p in PAGES))


if __name__ == '__main__':
    main()
