#!/usr/bin/env python3
"""Preview cards for our short links (decision of 2026-12-12): the road photo, the lot map laid over it,
a headline. Each card is an HTML page drawn in the site's own fonts and colours and photographed by headless
Chrome at 1200x630, so the words can be changed here and the cards drawn again in a second.

    python3 tools/og_cards.py                    # every card in CARDS, every language -> images/og/<card>-<lang>.jpg
    python3 tools/og_cards.py all rumours        # only these cards
    python3 tools/og_cards.py --out DIR ...      # draw somewhere else (to look before publishing)

A card's name is its utm_content in tools/golinks.json ("image": "/images/og/all-ru.jpg" -> content "all-ru").
RU headlines are Denis's or approved site texts; EN and ES are shown to him. Needs Google Chrome and Pillow.
"""
import html
import json
import math
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
COLORS = {'green': '#4c8a5f', 'yellow': '#e8d44a', 'orange': '#dd7622', 'red': '#c1272d'}
NEUTRAL = '#d6d2c9'
W, H = 1200, 630
PLATE_FILL = .6   # the lots on the plate are see-through: the land shows through the map (Denis, 2026-12-12)
PLATE_W, PLATE_H = 700, 540   # the plate before the perspective (see .plate in CSS); a card in 'reach' is wider
REACH_GAP = 20                # px between the headline's right edge and the near left corner of a widened plate
M_PER_DEG = 110600                                       # metres in a degree of latitude at 9.6° N


def plate_boxes(pw):
    """For a plate pw px wide: its inner rectangle, its padding box (inside the 2 px border) and its content
    box (inside the padding: where the lots are drawn)."""
    pad = (pw - 4, PLATE_H - 4)
    return (pw - 52, PLATE_H - 44), pad, (pad[0] - 52, pad[1] - 44)

EYEBROW = {
    'en': 'Quebrada Amarilla · Jacó · Costa Rica',
    'es': 'Quebrada Amarilla · Jacó · Costa Rica',
    'ru': 'Quebrada Amarilla · Jacó · Коста-Рика',
}

# name -> layout, headline per language, if not 62 the headline's size in px, and in 'reach' the languages whose
# plate is widened until its near left corner comes to the headline's right edge (a headline of three lines would
# otherwise give a narrow plate, see plate_width). "|" ends a line: every headline
# is set by hand on four lines (burn-en on three: "with your eyes open" on one line, Denis 2026-12-13), the long lines first, because the plate's near corner comes closer to the text
# towards the bottom (<em> = gold italic, as on the site)
CARDS = {
    # Denis's headline (2026-12-12), the map on a clear plate lying on the fields: the working card
    'all': {'layout': 'plate', 'title': {
        'ru': 'Всё, что нужно знать|перед покупкой|участка в|<em>Columbus Heights</em>',
        'en': 'Everything to know|before you buy|a lot at|<em>Columbus Heights</em>',
        'es': 'Todo lo que hay que|saber antes de|comprar un lote en|<em>Columbus Heights</em>',
    }},
    # the site's own first title (intro.title)
    'burn': {'layout': 'plate', 'title': {
        'ru': 'Как не обжечься|<em>при покупке|участка в|Columbus Heights</em>',
        'en': 'Buying a lot at|Columbus Heights|<em>with your eyes open</em>',
        'es': 'Cómo comprar un lote|en Columbus Heights|<em>sin llevarse|sorpresas</em>',
    }, 'reach': ['en']},
    # the story of the home page (story.p2), shortened
    'rumours': {'layout': 'plate', 'size': 56, 'title': {
        'ru': 'Слухи говорят про|весь посёлок, а|документы — <em>про|конкретные участки</em>',
        'en': 'Rumours speak about|the whole community,|documents <em>about|specific lots</em>',
        'es': 'Los rumores hablan|de toda la comunidad;|los documentos,|<em>de lotes concretos</em>',
    }},
}

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400;1,500&family=Inter:wght@400;500&display=block');
*{box-sizing:border-box}
html,body{margin:0;width:%(w)dpx;height:%(h)dpx;overflow:hidden;background:#142821}
.card{position:relative;width:%(w)dpx;height:%(h)dpx;background:url('%(photo)s') center 42%%/cover no-repeat}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,40,33,.94) 0%%,rgba(20,40,33,.86) 36%%,rgba(20,40,33,.35) 60%%,rgba(20,40,33,.05) 82%%)}
.text{position:absolute;left:64px;top:56px;bottom:56px;width:560px;display:flex;flex-direction:column;justify-content:center;color:#faf6ee}
.eyebrow{font:500 15px/1 'Inter',sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#e5c896;margin-bottom:26px}
h1{font:500 62px/1.06 'Cormorant Garamond',serif;margin:0;letter-spacing:-.005em;white-space:nowrap}
h1 em{font-style:italic;color:#e5c896}
.mk{display:inline-block;width:0;height:0;vertical-align:baseline}
.url{position:absolute;left:64px;bottom:44px;font:500 16px/1 'Inter',sans-serif;letter-spacing:.06em;color:rgba(250,246,238,.78)}
.map{position:absolute;right:52px;top:50%%;transform:translateY(-50%%);width:500px;height:440px;padding:20px}
.map svg{width:100%%;height:100%%;display:block;overflow:visible}
.glass{background:rgba(20,40,33,.42);-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px);border:1px solid rgba(250,246,238,.32);border-radius:16px}
.paper{background:#f5efe4;border-radius:8px;box-shadow:0 22px 50px rgba(0,0,0,.42)}
.bare svg{filter:drop-shadow(0 6px 14px rgba(0,0,0,.45))}
.ground{right:-10px;top:auto;bottom:-6px;transform:none;width:640px;height:470px;perspective:1000px}
.ground svg{transform:rotateX(52deg) rotateZ(-14deg);transform-origin:50%% 70%%;filter:drop-shadow(0 10px 12px rgba(0,0,0,.5))}
.slab{width:100%%;height:100%%;position:relative}
.slab .furniture{position:absolute;inset:0;width:100%%;height:100%%}
.slab .lots{position:relative}
.slab .grid{position:absolute;inset:0;width:100%%;height:100%%;z-index:2}
.plate{right:40px;top:auto;bottom:178px;transform:none;width:700px;height:540px;padding:0;perspective:560px}
.plate .slab{padding:22px 26px;transform:rotateX(63deg);transform-origin:50%% 100%%;
  background:rgba(250,246,238,.10);-webkit-backdrop-filter:blur(1.5px);backdrop-filter:blur(1.5px);
  border:2px solid rgba(250,246,238,.8);border-radius:10px;box-shadow:0 22px 36px rgba(0,0,0,.28)}
"""


# The plate's far edge level with the top of the capitals of the headline's first line, its near edge on the
# baseline of the last line, its near right corner 40 px from the right edge (Denis, 2026-12-12). The scale the
# headline gives the plate and the headline's right edge are left in body[data-measure] for plate_width.
ALIGN = """<script>
document.fonts.ready.then(function () {
  var h = document.querySelector('h1'), mk = h.querySelectorAll('.mk'), cs = getComputedStyle(h);
  var ctx = document.createElement('canvas').getContext('2d');
  ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
  var cap = ctx.measureText('H').actualBoundingBoxAscent;
  var top = mk[0].getBoundingClientRect().top - cap, bottom = mk[1].getBoundingClientRect().top;
  var plate = document.querySelector('.plate'), slab = plate.querySelector('.slab');
  var p = plate.getBoundingClientRect(), r = slab.getBoundingClientRect();
  var s = (bottom - top) / r.height;
  var dy = top - (p.top + (r.top - p.top) * s), dx = (%(w)d - 40) - (p.left + (r.right - p.left) * s);
  plate.style.transformOrigin = '0 0';
  plate.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')';
  var rg = document.createRange(), right = 0;
  rg.selectNodeContents(h);
  [].forEach.call(rg.getClientRects(), function (q) { right = Math.max(right, q.right); });
  document.body.setAttribute('data-measure', JSON.stringify({s: s, right: right}));
});
</script>""" % {'w': W}


def map_svg(layout, pw=PLATE_W):
    plate_in, _, plate_box = plate_boxes(pw)
    geo = json.loads((ROOT / 'data/lots_geometry_public.geojson').read_text())
    lots = json.loads((ROOT / 'data/map_public.json').read_text())['lots']
    status = {str(l['lot']): l.get('status') for l in lots}
    rings = []
    for f in geo['features']:
        g, p = f['geometry'], f['properties']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        common = p.get('kind') == 'common'
        fill = NEUTRAL if common else COLORS.get(status.get(str(p['lot'])), NEUTRAL)
        for poly in polys:
            rings.append((common, fill, poly[0]))
    lat0 = sum(y for *_, r in rings for _, y in r) / sum(len(r) for *_, r in rings)
    k = math.cos(math.radians(lat0))
    flat = [[(x * k, -y) for x, y in r] for *_, r in rings]   # metres-like plane, y down
    turn = 0.0
    if layout == 'plate':
        # turn the map inside the plate so it fills the plate's rectangle as much as it can (Denis, 2026-12-12)
        pts = [q for r in flat for q in r]
        best = None
        for deg in range(-90, 91):
            a = math.radians(deg)
            c, sn = math.cos(a), math.sin(a)
            rx = [x * c - y * sn for x, y in pts]
            ry = [x * sn + y * c for x, y in pts]
            bw, bh = max(rx) - min(rx), max(ry) - min(ry)
            fit = min(plate_in[0] / bw, plate_in[1] / bh)
            if best is None or fit > best[0]:
                best = (fit, deg)
        turn = math.radians(best[1])
    c, sn = math.cos(turn), math.sin(turn)
    flat = [[(x * c - y * sn, x * sn + y * c) for x, y in r] for r in flat]
    xs = [x for r in flat for x, _ in r]
    ys = [y for r in flat for _, y in r]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    s = 1000 / max(x1 - x0, y1 - y0)
    vw, vh = (x1 - x0) * s, (y1 - y0) * s
    edge = '#faf6ee' if layout != 'paper' else '#faf6ee'
    op = {'glass': .92, 'paper': 1, 'bare': .88, 'ground': .86, 'plate': PLATE_FILL}[layout]
    out = [f'<svg class="lots" viewBox="0 0 {vw:.1f} {vh:.1f}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">']
    for (common, fill, _), ring in sorted(zip(rings, flat), key=lambda t: not t[0][0]):
        d = 'M' + 'L'.join(f'{(x - x0) * s:.1f},{(y - y0) * s:.1f}' for x, y in ring) + 'Z'
        stroke = '' if common else f' stroke="{edge}" stroke-width="1.6" stroke-linejoin="round" vector-effect="non-scaling-stroke"'
        out.append(f'<path d="{d}" fill="{fill}" fill-opacity="{op if not common else .7}"{stroke}/>')
    out.append('</svg>')
    svg = ''.join(out)
    if layout != 'plate':
        return svg
    under, over = furniture(turn, min(plate_box[0] / vw, plate_box[1] / vh) * s / M_PER_DEG, pw)
    return under + svg + over


def furniture(turn, px_per_m, pw=PLATE_W):
    """What makes the clear plate read as a map (Denis, 2026-12-12): a double frame, a dashed grid with
    letters and numbers of the squares, a north arrow pointing where north is on the turned map, a scale bar
    in metres at the map's true scale. Drawn in the slab's padding box, under the lots."""
    W0, H0 = plate_boxes(pw)[1]
    ink, faint = 'rgba(250,246,238,.85)', 'rgba(250,246,238,.62)'
    f = 'font-family="Inter,sans-serif" font-weight="500"'
    m = 16                                   # the inner frame
    x0, y0, x1, y1 = m, m, W0 - m, H0 - m
    out = [f'<svg class="furniture" viewBox="0 0 {W0} {H0}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">',
           f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="none" stroke="{ink}" stroke-width="1"/>']
    # cells two thirds of the first grid (Denis, 2026-12-12): 9 x 6 on the usual plate, a wider plate gets more
    # columns of the same cells
    rows = 6
    cols = max(9, round(9 * (W0 - 2 * m) / (plate_boxes(PLATE_W)[1][0] - 2 * m)))
    grid = [f'<svg class="grid" viewBox="0 0 {W0} {H0}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">']
    for i in range(1, cols):
        x = x0 + (x1 - x0) * i / cols
        grid.append(f'<line x1="{x:.1f}" y1="{y0}" x2="{x:.1f}" y2="{y1}" stroke="{faint}" stroke-width="2" stroke-dasharray="9 7"/>')
    for j in range(1, rows):
        y = y0 + (y1 - y0) * j / rows
        grid.append(f'<line x1="{x0}" y1="{y:.1f}" x2="{x1}" y2="{y:.1f}" stroke="{faint}" stroke-width="2" stroke-dasharray="9 7"/>')
    grid.append('</svg>')
    for i in range(cols):                    # letters along the near (bottom) edge, numbers along the left
        x = x0 + (x1 - x0) * (i + .5) / cols
        out.append(f'<text x="{x:.1f}" y="{H0 - 3}" text-anchor="middle" font-size="11" {f} fill="{ink}">{"ABCDEFGHIJKLMNOP"[i]}</text>')
    for j in range(rows):
        y = y0 + (y1 - y0) * (j + .5) / rows
        out.append(f'<text x="8" y="{y + 4:.1f}" text-anchor="middle" font-size="11" {f} fill="{ink}">{j + 1}</text>')
    # north arrow, top left: north on the turned map is (sin t, -cos t)
    cx, cy, L = x0 + 70, y0 + 78, 46
    ux, uy = math.sin(turn), -math.cos(turn)
    px, py = -uy, ux
    tip = (cx + ux * L, cy + uy * L)
    tail = (cx - ux * L * .7, cy - uy * L * .7)
    left = (cx + px * 14, cy + py * 14)
    right = (cx - px * 14, cy - py * 14)
    pt = lambda q: f'{q[0]:.1f},{q[1]:.1f}'
    out += [f'<polygon points="{pt(tip)} {pt(left)} {pt((cx, cy))}" fill="{ink}"/>',
            f'<polygon points="{pt(tip)} {pt(right)} {pt((cx, cy))}" fill="none" stroke="{ink}" stroke-width="1.2"/>',
            f'<line x1="{cx:.1f}" y1="{cy:.1f}" x2="{tail[0]:.1f}" y2="{tail[1]:.1f}" stroke="{ink}" stroke-width="1.2"/>',
            f'<text x="{cx + ux * (L + 20):.1f}" y="{cy + uy * (L + 20) + 8:.1f}" text-anchor="middle" font-size="24" {f} fill="{ink}">N</text>']
    # scale bar, bottom right
    metres = next(d for d in (100, 200, 250, 500, 1000) if d * px_per_m >= 90)
    bar = metres * px_per_m
    bx1, by = x1 - 26, y1 - 26
    bx0 = bx1 - bar
    for i in range(4):
        out.append(f'<rect x="{bx0 + bar * i / 4:.1f}" y="{by}" width="{bar / 4:.1f}" height="6" '
                   f'fill="{ink if i % 2 == 0 else "none"}" stroke="{ink}" stroke-width="1"/>')
    out += [f'<text x="{bx0:.1f}" y="{by - 7}" text-anchor="middle" font-size="12" {f} fill="{ink}">0</text>',
            f'<text x="{bx1:.1f}" y="{by - 7}" text-anchor="middle" font-size="12" {f} fill="{ink}">{metres} m</text>',
            '</svg>']
    return ''.join(out), ''.join(grid)


def page(card, lang, pw=PLATE_W):
    c = CARDS[card]
    photo = (ROOT / 'images/hero.jpg').as_uri()
    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8">
<style>{CSS % {'w': W, 'h': H, 'photo': photo}}</style></head><body>
<div class="card"><div class="shade"></div>
<div class="text"><div class="eyebrow">{html.escape(EYEBROW[lang])}</div><h1 style="font-size:{c.get('size', 62)}px"><span class="mk"></span>{c['title'][lang].replace('|', '<br>')}<span class="mk"></span></h1></div>
<div class="url">columbusheights.estate</div>
<div class="map {c['layout']}"{f' style="width:{pw}px"' if pw != PLATE_W else ''}><div class="slab">{map_svg(c['layout'], pw)}</div></div>
</div>{ALIGN if c['layout'] == 'plate' else ''}</body></html>"""


def plate_width(card, lang):
    """The plate's height is fixed by the headline (the cap line of its first line to the baseline of its last), so
    a headline of three lines gives a narrower plate than one of four. For the languages in a card's 'reach' the
    plate is widened, at the same height, until its near left corner comes REACH_GAP px short of the headline's
    right edge (Denis, 2026-12-13). The near edge lies in the picture plane, so its width is the plate's CSS width
    times the scale: both the scale and the right edge are measured in the page."""
    if lang not in CARDS[card].get('reach', ()):
        return PLATE_W
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / 'card.html'
        f.write_text(page(card, lang), encoding='utf-8')
        dom = subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--allow-file-access-from-files',
                              f'--window-size={W},{H}', '--virtual-time-budget=8000', '--dump-dom', f.as_uri()],
                             check=True, capture_output=True, text=True).stdout
    m = json.loads(html.unescape(re.search(r'data-measure="([^"]*)"', dom).group(1)))
    return max(PLATE_W, round((W - 40 - m['right'] - REACH_GAP) / m['s']))


def shoot(src_html, out):
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / 'card.html'
        f.write_text(src_html, encoding='utf-8')
        png = Path(tmp) / 'card.png'
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
                        '--force-device-scale-factor=2', f'--window-size={W},{H}', '--virtual-time-budget=8000',
                        f'--screenshot={png}', f.as_uri()], check=True, capture_output=True)
        Image.open(png).convert('RGB').resize((W, H), Image.LANCZOS).save(out, 'JPEG', quality=84, optimize=True,
                                                                           progressive=True)


def main(argv):
    out_dir = ROOT / 'images/og'
    if '--out' in argv:
        i = argv.index('--out')
        out_dir = Path(argv[i + 1]).resolve()
        argv = argv[:i] + argv[i + 2:]
    names = argv or list(CARDS)
    out_dir.mkdir(parents=True, exist_ok=True)
    for name in names:
        for lang in CARDS[name]['title']:
            out = out_dir / f'{name}-{lang}.jpg'
            pw = plate_width(name, lang)
            shoot(page(name, lang, pw), out)
            print(f'og_cards: {out} ({out.stat().st_size // 1024} KB' + (f', plate {pw} px)' if pw != PLATE_W else ')'))


if __name__ == '__main__':
    main(sys.argv[1:])
