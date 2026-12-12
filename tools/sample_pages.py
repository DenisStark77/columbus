#!/usr/bin/env python3
"""Pages of the sample report as images for the viewer on the home page (#sample).

    python3 tools/sample_pages.py samples/Lot-255-sample-report.pdf en [max_width]

Renders every page with pdftoppm (poppler), fits it into max_width (default 1600 px), saves progressive JPEGs
images/sample/<lang>/page-01.jpg, page-02.jpg, ... and prints the page count (data-pages on #sample in index.html;
the three languages must have the same count). Run with the system python3 (PIL lives in the user site-packages).
"""
import glob, os, shutil, subprocess, sys, tempfile
from PIL import Image, ImageOps

pdf, lang = sys.argv[1], sys.argv[2]
max_w = int(sys.argv[3]) if len(sys.argv) > 3 else 1600
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "images", "sample", lang)
os.makedirs(out, exist_ok=True)
for old in glob.glob(os.path.join(out, "page-*.jpg")):
    os.remove(old)
tmp = tempfile.mkdtemp()
subprocess.run(["pdftoppm", "-r", "200", "-png", pdf, os.path.join(tmp, "p")], check=True)
pages = sorted(glob.glob(os.path.join(tmp, "p-*.png")))
for i, p in enumerate(pages, 1):
    im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
    im.thumbnail((max_w, max_w * 2))
    im.save(os.path.join(out, "page-%02d.jpg" % i), "JPEG", quality=70, progressive=True, optimize=True)
shutil.rmtree(tmp)
print(len(pages))
