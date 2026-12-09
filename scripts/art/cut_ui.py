#!/usr/bin/env python3
"""Cut the Flow UI kit sheets (art/ui/*.jpg, magenta background) into
src/survivors/ui/kit/<name>.png with alpha, at SCALE of the sheet size.

Pieces are found as connected non-magenta blobs, read top-to-bottom,
left-to-right, and named from the lists below (None = skip).
Portraits (art/ui/portrait_*.jpg) are cropped square around the face.

Run: pip install numpy pillow scipy && python3 scripts/art/cut_ui.py
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'art', 'ui')
OUT = os.path.join(ROOT, 'src', 'survivors', 'ui', 'kit')
SCALE = 0.5

NAMES = {
    'frames': ['panel', 'plate', 'plaque', 'divider'],
    'ornaments': ['crest', 'gargoyle', 'chain', 'corner', 'portraitFrame', 'iconFrame'],
    'controls': [None, None, None, 'hpFrame', 'xpFrame', 'fillRed', 'fillBlue', 'fillGold', 'tabs',
                 'slotCommon', 'slotRare', 'slotEpicGold', 'slotLegendary', 'close', 'toggleOff', 'toggleOn',
                 'slider'],
    'buttons': ['btnGold', 'btnDark', 'btnGrey', 'wingFrame', 'wingFrameThin', 'wingFillRed', 'wingFillBlue',
                'wingFillGold', 'slotGrey', 'slotBlue', 'slotGreen', 'slotGold', 'slotOrange', 'slotCopper',
                'tabOn', 'tabOff', None, None, None, None],
}

# Portrait crops: (file, box as fractions x0, y0, x1, y1 of the image)
PORTRAITS = {
    'portrait_warrior': (0.0, 0.0, 1.0, 1.0),
    'portrait_mage': (0.29, 0.06, 0.77, 0.94),
    'portrait_paladin': (0.08, 0.0, 0.92, 0.84),
}


def keyed(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    hard = (r > 150) & (b > 150) & (g < 110)
    fringe = (r > 110) & (b > 110) & (g < 95) & (np.abs(r - b) < 80)
    return hard | fringe


def cut_sheet(name):
    img = Image.open(os.path.join(SRC, name + '.jpg')).convert('RGB')
    a = np.asarray(img)
    m = keyed(a)
    fg = nd.binary_opening(nd.binary_closing(~m, iterations=2), iterations=2)
    lab, _ = nd.label(fg)
    objs = [s for s in nd.find_objects(lab) if (s[0].stop - s[0].start) * (s[1].stop - s[1].start) > 600]
    objs.sort(key=lambda s: (s[0].start // 40, s[1].start))
    for s, nm in zip(objs, NAMES[name]):
        if not nm:
            continue
        y0, y1, x0, x1 = s[0].start, s[0].stop, s[1].start, s[1].stop
        rgba = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
        rgba[..., :3] = a[y0:y1, x0:x1]
        alpha = nd.binary_erosion(~m[y0:y1, x0:x1], iterations=2).astype(np.uint8) * 255
        rgba[..., 3] = alpha
        piece = Image.fromarray(rgba, 'RGBA')
        w, h = max(1, round(piece.width * SCALE)), max(1, round(piece.height * SCALE))
        # premultiply so the keyed edge doesn't bleed magenta, then hard alpha
        pm = np.asarray(piece).astype(float)
        pm[..., :3] *= pm[..., 3:4] / 255
        small = np.asarray(Image.fromarray(pm.astype(np.uint8), 'RGBA').resize((w, h), Image.LANCZOS)).astype(float)
        al = small[..., 3:4]
        rgb = np.where(al > 0, small[..., :3] * 255 / np.maximum(al, 1), 0)
        out = np.concatenate([np.clip(rgb, 0, 255), np.where(al > 100, 255, 0)], axis=2).astype(np.uint8)
        Image.fromarray(out, 'RGBA').save(os.path.join(OUT, nm + '.png'), optimize=True)
        print(f'{nm:16s} {w}x{h}')


def cut_portraits():
    for nm, (fx0, fy0, fx1, fy1) in PORTRAITS.items():
        p = os.path.join(SRC, nm + '.jpg')
        if not os.path.exists(p):
            continue
        img = Image.open(p).convert('RGB')
        W, H = img.size
        box = [int(fx0 * W), int(fy0 * H), int(fx1 * W), int(fy1 * H)]
        s = min(box[2] - box[0], box[3] - box[1])
        cx = (box[0] + box[2]) // 2
        box = (cx - s // 2, box[1], cx - s // 2 + s, box[1] + s)
        a = np.asarray(img.crop(box).resize((192, 192), Image.LANCZOS))
        rgba = np.dstack([a, np.where(keyed(a), 0, 255).astype(np.uint8)])
        Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, nm + '.png'), optimize=True)
        print(f'{nm:16s} 192x192')


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n in NAMES:
        cut_sheet(n)
    cut_portraits()
