#!/usr/bin/env python3
"""Tells Bing and Yandex (IndexNow) that the pages in sitemap.xml changed (decision of 2026-12-11).

Run after a deploy that changes text:   python3 tools/indexnow.py
The key is the name and the content of the one <32 hex>.txt file in the root of the site; it must be live first.
No account is needed. Google does not take IndexNow: it reads the sitemap (Search Console).
"""
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOST = 'columbusheights.estate'

keys = [p.stem for p in ROOT.glob('*.txt') if re.fullmatch(r'[0-9a-f]{32}', p.stem)]
if len(keys) != 1:
    sys.exit('indexnow: expected exactly one <32 hex>.txt key file in the root')
key = keys[0]
urls = re.findall(r'<loc>([^<]+)</loc>', (ROOT / 'sitemap.xml').read_text(encoding='utf-8'))
body = json.dumps({'host': HOST, 'key': key, 'keyLocation': f'https://{HOST}/{key}.txt', 'urlList': urls}).encode()
req = urllib.request.Request('https://api.indexnow.org/indexnow', data=body,
                             headers={'Content-Type': 'application/json; charset=utf-8'}, method='POST')
try:
    with urllib.request.urlopen(req, timeout=30) as r:
        print(f'indexnow: {r.status} for {len(urls)} addresses')
except urllib.error.HTTPError as e:
    sys.exit(f'indexnow: {e.code} {e.read()[:200]!r}')
