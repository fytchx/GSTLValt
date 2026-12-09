#!/usr/bin/env python3
"""Cut the Flow icon sheets in art/icons/*.jpg (3x3 grids, 1024x1024) into
src/survivors/ui/icons/<id>.png.

Two kinds of sheet:
  * spell sheets: full-bleed squares separated by thin magenta gaps.
    Each cell is found from the magenta gap lines, inset a few px, and
    scaled to SPELL px.
  * small sheets: one symbol per third on a flat magenta background.
    Magenta is keyed to alpha, the symbol is trimmed, centred on a square
    canvas and scaled to SMALL px.

Run: pip install numpy pillow && python3 scripts/art/cut_icons.py
"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'art', 'icons')
OUT = os.path.join(ROOT, 'src', 'survivors', 'ui', 'icons')
SPELL = 96
SMALL = 64

SHEETS = {
    'warrior': ('spell', ['heroicStrike', 'cleave', 'thunderClap', 'throwingAxe', 'battleShout', 'rend',
                          'charge', 'sweepingStrikes', 'colossusSmash']),
    'mage': ('spell', ['fireball', 'frostNova', 'arcaneOrb', 'chainLightning', 'pyreTrail', 'iceLance',
                       'blink', 'thermalShock', 'glacialSingularity']),
    'shared': ('spell', ['boneVolley', 'ironAegis', 'bloodLeech', 'leySnare', 'seismicShatter', 'thunderAxes',
                         'arcaneMeteor', 'slotEmpty', 'slotLocked']),
    'paladin': ('spell', ['zealotStrike', 'hallowedGround', 'judgment', 'brandOfFaith', 'blessedBanner',
                          'purgingFlame', 'sanctifiedShield', 'martyrsVow', 'wrathOfTheSpire']),
    'stats': ('small', ['haste', 'attackSpeed', 'mastery', 'crit', 'defense', 'maxHp', 'moveSpeed',
                        'multicast', 'pull']),
    'currency': ('small', ['gold', 'talentEssence', 'scrap', 'rerollToken', 'xp', 'chest', 'potion',
                           'key', 'eliteSkull']),
    'slots': ('small', ['slot_weapon', 'slot_helm', 'slot_armor', 'slot_boots', 'slot_relic', 'slot_ring',
                        'vitality', 'swiftness', 'fury']),
    'menu': ('small', ['settings', 'armory', 'skillTree', 'altar', 'pause', 'trader', 'locked',
                       'elite', 'boss']),
}


def magenta_mask(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    return (r > 150) & (b > 150) & (g < 110) & (np.abs(r - b) < 90)


def gap_bounds(frac, n):
    """Split an axis into n spans from a 'how magenta is this line' profile."""
    size = len(frac)
    cuts = [0]
    for k in range(1, n):
        c = size * k // n
        lo, hi = c - size // 12, c + size // 12
        seg = frac[lo:hi]
        idx = np.where(seg > 0.5)[0]
        if len(idx):
            cuts.append((lo + idx[0], lo + idx[-1] + 1))
        else:
            cuts.append((c, c))
    spans = []
    start = 0
    for c in cuts[1:]:
        spans.append((start, c[0]))
        start = c[1]
    spans.append((start, size))
    return spans


def cut_spell(img, names):
    a = np.asarray(img.convert('RGB'))
    m = magenta_mask(a)
    rows = gap_bounds(m.mean(axis=1), 3)
    cols = gap_bounds(m.mean(axis=0), 3)
    for i, name in enumerate(names):
        y0, y1 = rows[i // 3]
        x0, x1 = cols[i % 3]
        # trim any leftover magenta edge lines, then a small inset
        cell = m[y0:y1, x0:x1]
        while y1 - y0 > 20 and cell[0].mean() > 0.2:
            y0 += 1; cell = m[y0:y1, x0:x1]
        while y1 - y0 > 20 and cell[-1].mean() > 0.2:
            y1 -= 1; cell = m[y0:y1, x0:x1]
        while x1 - x0 > 20 and cell[:, 0].mean() > 0.2:
            x0 += 1; cell = m[y0:y1, x0:x1]
        while x1 - x0 > 20 and cell[:, -1].mean() > 0.2:
            x1 -= 1; cell = m[y0:y1, x0:x1]
        inset = 4
        x0, y0, x1, y1 = x0 + inset, y0 + inset, x1 - inset, y1 - inset
        s = min(x1 - x0, y1 - y0)
        cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
        box = (cx - s // 2, cy - s // 2, cx - s // 2 + s, cy - s // 2 + s)
        tile = img.convert('RGB').crop(box).resize((SPELL, SPELL), Image.LANCZOS)
        tile.save(os.path.join(OUT, name + '.png'), optimize=True)


def cut_small(img, names):
    a = np.asarray(img.convert('RGB'))
    h, w = a.shape[:2]
    m = magenta_mask(a)
    # widen the key a little: JPEG fringe pixels that are mostly magenta
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    fringe = (r > 120) & (b > 120) & (g < 90) & ~m
    for i, name in enumerate(names):
        y0, y1 = h * (i // 3) // 3, h * (i // 3 + 1) // 3
        x0, x1 = w * (i % 3) // 3, w * (i % 3 + 1) // 3
        fg = ~(m | fringe)[y0:y1, x0:x1]
        ys, xs = np.where(fg)
        if not len(ys):
            continue
        # drop stray specks: keep the bbox of rows/cols with a real amount of ink
        rowc, colc = fg.sum(axis=1), fg.sum(axis=0)
        yy = np.where(rowc > 2)[0]; xx = np.where(colc > 2)[0]
        by0, by1, bx0, bx1 = yy[0], yy[-1] + 1, xx[0], xx[-1] + 1
        rgba = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
        rgba[..., :3] = a[y0:y1, x0:x1]
        rgba[..., 3] = np.where(fg, 255, 0)
        crop = Image.fromarray(rgba[by0:by1, bx0:bx1], 'RGBA')
        s = int(max(crop.size) * 1.08)
        canvas = Image.new('RGBA', (s, s), (0, 0, 0, 0))
        canvas.paste(crop, ((s - crop.size[0]) // 2, (s - crop.size[1]) // 2))
        # premultiplied-ish downscale: resize colour and alpha separately
        small = canvas.resize((SMALL, SMALL), Image.LANCZOS)
        al = np.asarray(small)[..., 3]
        out = np.asarray(small).copy()
        out[..., 3] = np.where(al > 110, 255, 0)
        Image.fromarray(out, 'RGBA').save(os.path.join(OUT, name + '.png'), optimize=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    for sheet, (kind, names) in SHEETS.items():
        img = Image.open(os.path.join(SRC, sheet + '.jpg'))
        (cut_spell if kind == 'spell' else cut_small)(img, names)
        print(sheet, kind, len(names))


if __name__ == '__main__':
    main()
