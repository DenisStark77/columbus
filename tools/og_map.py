#!/usr/bin/env python3
"""The lot map as a picture for link previews (images/og/map.jpg, 1200x630).

Every lot outline from data/lots_geometry_public.geojson, filled with the colour of its check from
data/map_public.json (the same four colours as js/map.js), the entrance in the neutral grey, no text,
no basemap: the picture says the same in every language, the words come from the link's title.

    python3 tools/og_map.py [out.jpg]

Needs Pillow. Run again when the snapshot changes.
"""
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
COLORS = {'green': '#4c8a5f', 'yellow': '#e8d44a', 'orange': '#dd7622', 'red': '#c1272d'}
NEUTRAL = '#d6d2c9'
BG = '#f5efe4'
EDGE = '#faf6ee'
W, H, PAD, SS = 1200, 630, 36, 3


def main(out):
    geo = json.loads((ROOT / 'data/lots_geometry_public.geojson').read_text())
    lots = json.loads((ROOT / 'data/map_public.json').read_text())['lots']
    status = {str(l['lot']): l.get('status') for l in lots}
    rings = []
    for f in geo['features']:
        g, p = f['geometry'], f['properties']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        fill = NEUTRAL if p.get('kind') == 'common' else COLORS.get(status.get(str(p['lot'])), NEUTRAL)
        for poly in polys:
            rings.append((fill, poly[0]))
    lat0 = sum(y for _, r in rings for _, y in r) / sum(len(r) for _, r in rings)
    k = math.cos(math.radians(lat0))
    xs = [x * k for _, r in rings for x, _ in r]
    ys = [y for _, r in rings for _, y in r]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    s = min((W - 2 * PAD) / (x1 - x0), (H - 2 * PAD) / (y1 - y0)) * SS
    ox = (W * SS - (x1 - x0) * s) / 2
    oy = (H * SS - (y1 - y0) * s) / 2
    img = Image.new('RGB', (W * SS, H * SS), BG)
    d = ImageDraw.Draw(img)
    for fill, ring in sorted(rings, key=lambda t: t[0] != NEUTRAL):
        pts = [(ox + (x * k - x0) * s, oy + (y1 - y) * s) for x, y in ring]
        d.polygon(pts, fill=fill, outline=EDGE, width=2 * SS if fill != NEUTRAL else 0)
    img = img.resize((W, H), Image.LANCZOS)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, 'JPEG', quality=82, optimize=True, progressive=True)
    print(f'og_map: wrote {out.relative_to(ROOT) if out.is_relative_to(ROOT) else out} ({out.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main(Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / 'images/og/map.jpg')
