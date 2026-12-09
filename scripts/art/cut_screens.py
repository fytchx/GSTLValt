#!/usr/bin/env python3
"""Cut the Flow screen sheets (art/screens/*.jpg) for the Hero, Armory and
Talent screens.

- Magenta sheets: pieces found as connected blobs, read row by row, named below.
  Output: src/survivors/ui/kit/screens/<name>.png (alpha).
- Talent icons: 9 per class -> src/survivors/ui/icons/tal_<class>_<node>.png
  (96 px, full bleed), so iconFor() finds them with no code change.
- Backdrops + splashes (no magenta): resized JPEGs in ui/kit/screens/.

Run: pip install numpy pillow scipy && python3 scripts/art/cut_screens.py
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'art', 'screens')
OUT = os.path.join(ROOT, 'src', 'survivors', 'ui', 'kit', 'screens')
ICONS = os.path.join(ROOT, 'src', 'survivors', 'ui', 'icons')
os.makedirs(OUT, exist_ok=True)

NAMES = {
    'crests': ['crest_warrior', 'crest_mage', 'crest_paladin', 'crest_warrior_dim', 'crest_mage_dim', 'crest_paladin_dim'],
    'doll': ['doll'],
    'slots': ['slotS', 'slotM', 'slotL', 'sil_weapon', 'sil_offhand', 'sil_helm', 'sil_armor',
              'sil_gloves', 'sil_boots', 'sil_ring', 'sil_relic'],
    'bag': ['bagCell', None, None, None, 'bagBack', 'tooltip'],
    'stats': ['statPlaque', 'cmpUp', 'cmpDown', 'cmpEq'],
    'nodes': ['nodeMinor', 'nodeNotable', 'nodeKeystone', 'diaMinor', 'diaNotable', 'diaKeystone',
              'linkGroove', 'linkChain'],
}
# per sheet: max output width of a piece (px). Keeps the bundle small.
MAXW = {'doll': 520, 'bagBack': 520, 'statPlaque': 520, 'tooltip': 300}
DEFAULT_MAXW = 200
# pieces made of two parts (pair of gloves, pair of boots) need a wider merge
CLOSE = {'slots': 14}

# talent icon sheets: grid position (reading order 0..8) for each node id
TALENT_ICON_ORDER = {
    'warrior': {'might': 0, 'skin': 1, 'mastery': 2, 'stride': 3, 'pull': 4, 'tempo': 5, 'vigor': 6, 'dash': 7, 'keystone': 8},
    'mage': {'might': 0, 'skin': 1, 'stride': 2, 'tempo': 3, 'pull': 4, 'vigor': 5, 'mastery': 6, 'dash': 7, 'keystone': 8},
    'paladin': {'mastery': 0, 'might': 1, 'skin': 2, 'pull': 3, 'stride': 4, 'tempo': 5, 'dash': 6, 'vigor': 7, 'keystone': 8},
}


def keyed(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    hard = (r > 150) & (b > 150) & (g < 110)
    fringe = (r > 110) & (b > 110) & (g < 95) & (np.abs(r - b) < 80)
    return hard | fringe


def blobs(a, min_area=900, close=2):
    m = keyed(a)
    fg = nd.binary_opening(nd.binary_closing(~m, iterations=close), iterations=2)
    lab, _ = nd.label(fg)
    objs = [s for s in nd.find_objects(lab) if (s[0].stop - s[0].start) * (s[1].stop - s[1].start) > min_area]
    # group into rows by vertical centre
    objs.sort(key=lambda s: (s[0].start + s[0].stop) / 2)
    rows, cur, cy = [], [], None
    for s in objs:
        c = (s[0].start + s[0].stop) / 2
        h = s[0].stop - s[0].start
        if cur and abs(c - cy) > h * 0.5:
            rows.append(cur)
            cur = []
        cur.append(s)
        cy = c if len(cur) == 1 else cy
    if cur:
        rows.append(cur)
    out = []
    for r in rows:
        out += sorted(r, key=lambda s: s[1].start)
    return out, m


def crop_rgba(a, m, s, pad=0):
    y0, y1, x0, x1 = s[0].start, s[0].stop, s[1].start, s[1].stop
    rgba = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
    rgba[..., :3] = a[y0:y1, x0:x1]
    alpha = (~m[y0:y1, x0:x1]).astype(np.uint8) * 255
    alpha = (nd.binary_opening(alpha > 0, iterations=1) * 255).astype(np.uint8)
    # despill magenta fringe
    sub = rgba[..., :3].astype(int)
    spill = np.minimum(sub[..., 0], sub[..., 2]) - sub[..., 1]
    edge = spill > 40
    sub[edge, 0] = np.minimum(sub[edge, 0], sub[edge, 1] + 40)
    sub[edge, 2] = np.minimum(sub[edge, 2], sub[edge, 1] + 40)
    rgba[..., :3] = sub
    rgba[..., 3] = alpha
    return Image.fromarray(rgba, 'RGBA')


def fit(im, maxw):
    if im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    return im


def main():
    for sheet, names in NAMES.items():
        a = np.asarray(Image.open(os.path.join(SRC, sheet + '.jpg')).convert('RGB'))
        objs, m = blobs(a, close=CLOSE.get(sheet, 2))
        if sheet == 'doll':
            objs = [max(objs, key=lambda s: (s[0].stop - s[0].start) * (s[1].stop - s[1].start))]
        if len(objs) < len([n for n in names]):
            print(f'WARN {sheet}: {len(objs)} pieces for {len(names)} names')
        for s, nm in zip(objs, names):
            if not nm:
                continue
            im = fit(crop_rgba(a, m, s), MAXW.get(nm, DEFAULT_MAXW))
            im.save(os.path.join(OUT, nm + '.png'), optimize=True)
            print(sheet, nm, im.size)

    for cls, order in TALENT_ICON_ORDER.items():
        a = np.asarray(Image.open(os.path.join(SRC, f'icons_{cls}.jpg')).convert('RGB'))
        objs, m = blobs(a)
        objs = sorted(objs, key=lambda s: -(s[0].stop - s[0].start) * (s[1].stop - s[1].start))[:9]
        objs, _ = (sorted(objs, key=lambda s: (round((s[0].start + s[0].stop) / 2 / 80), s[1].start)), None)
        assert len(objs) == 9, (cls, len(objs))
        for node, idx in order.items():
            s = objs[idx]
            y0, y1, x0, x1 = s[0].start, s[0].stop, s[1].start, s[1].stop
            # trim the sheet's own small frame a touch so our iconFrame sits on top cleanly
            iw, ih = x1 - x0, y1 - y0
            im = Image.fromarray(a[y0 + ih // 14:y1 - ih // 14, x0 + iw // 14:x1 - iw // 14]).resize((96, 96), Image.LANCZOS)
            im.save(os.path.join(ICONS, f'tal_{cls}_{node}.png'), optimize=True)
        print('talent icons', cls)

    for nm in ['tree_warrior', 'tree_mage', 'tree_paladin', 'splash_warrior', 'splash_mage', 'splash_paladin']:
        im = Image.open(os.path.join(SRC, nm + '.jpg')).convert('RGB')
        im = im.resize((480, round(im.height * 480 / im.width)), Image.LANCZOS)
        im.save(os.path.join(OUT, nm + '.jpg'), quality=80, optimize=True, progressive=True)
        print(nm, im.size)


if __name__ == '__main__':
    main()
