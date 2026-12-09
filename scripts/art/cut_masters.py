#!/usr/bin/env python3
"""Cut the hero master paintings (art/masters/master_<id>.png, magenta bg) into menu art.

-> public/assets/heroes/<id>_full.webp  (trimmed full body, RGBA, height 640)
-> public/assets/heroes/<id>_bust.webp  (square head-and-shoulders crop, 160x160)
Magenta is keyed out with a soft edge and the pink fringe is despilled.
Bust crops are per-hero (fractions of the trimmed figure) in BUST below.
"""
import os
from PIL import Image
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'art/masters')
OUT = os.path.join(ROOT, 'public/assets/heroes')
os.makedirs(OUT, exist_ok=True)

# (cx, top, size) as fractions of trimmed width/height/height
BUST = {
    'mage': (0.37, 0.03, 0.32),
    'warrior': (0.42, 0.0, 0.32),
    'paladin': (0.46, 0.0, 0.30),
}


def key(im: Image.Image) -> Image.Image:
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # magenta-ness: high r and b, low g
    m = np.clip((np.minimum(r, b) - g - 40) / 90.0, 0, 1)
    alpha = 1.0 - m
    # despill: pull r/b down toward g where pink tint remains
    spill = np.clip(np.minimum(r, b) - g, 0, None) * (1 - alpha) + np.clip(np.minimum(r, b) - g - 30, 0, None) * alpha * 0.6
    r2 = np.clip(r - spill, 0, 255)
    b2 = np.clip(b - spill, 0, 255)
    out = np.dstack([r2, g, b2, alpha * 255]).astype(np.uint8)
    o = Image.fromarray(out, 'RGBA')
    # drop specks
    A = np.asarray(o.getchannel('A'))
    A = np.where(A < 40, 0, A).astype(np.uint8)
    o.putalpha(Image.fromarray(A))
    return o


for hid in ('mage', 'warrior', 'paladin'):
    im = key(Image.open(os.path.join(SRC, f'master_{hid}.png')))
    bbox = im.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()
    im = im.crop(bbox)
    w, h = im.size
    full = im.resize((round(w * 640 / h), 640), Image.LANCZOS)
    full.save(os.path.join(OUT, f'{hid}_full.webp'), 'WEBP', quality=90, method=6)
    cx, top, sz = BUST[hid]
    s = sz * h
    x0 = max(0, cx * w - s / 2)
    bust = im.crop((round(x0), round(top * h), round(x0 + s), round(top * h + s))).resize((160, 160), Image.LANCZOS)
    bust.save(os.path.join(OUT, f'{hid}_bust.webp'), 'WEBP', quality=90, method=6)
    print(hid, im.size, '->', full.size)
