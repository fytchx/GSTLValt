#!/usr/bin/env python3
"""
Cut the Step 1 discovery art (Gemini sheets in art/discovery/) into one atlas.

Inputs (art/discovery/):
  landmarks_a.jpg   3x2 magenta: bloodShrine, cursedAnvil, shatteredReliquary, leyCrystalVein, soulBrazier, forgottenArmory
  landmarks_b.jpg   2x2 magenta: ossuaryTotem, siphonObelisk, penitentScale, abyssalFont
  setpiece_props.jpg 4x2 magenta: brazier_unlit, brazier_lit, gallows, whipping_post, bench_broken, chain_post, guard_table, cage_open
  breakables.jpg    4x3 magenta: crate / crate_ornate / barrel rows; columns intact, cracked, broken, alt
  tells_glow.jpg    3x1 black (additive): tell_streak, tell_ring, tell_aura

Outputs (public/assets/arena/discovery/):
  discovery_atlas.webp + discovery_atlas.json   (keyed sprites, max side MAX_SIDE)
  tell_streak.png, tell_ring.png, tell_aura.png (black-backed, drawn with 'lighter')

PIL only (no numpy).
"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'discovery'
OUT = ROOT / 'public' / 'assets' / 'arena' / 'discovery'
MAX_SIDE = 200

SHEETS = [
    ('landmarks_a.jpg', 3, 2, ['lm_bloodShrine', 'lm_cursedAnvil', 'lm_shatteredReliquary', 'lm_leyCrystalVein', 'lm_soulBrazier', 'lm_forgottenArmory']),
    ('landmarks_b.jpg', 2, 2, ['lm_ossuaryTotem', 'lm_siphonObelisk', 'lm_penitentScale', 'lm_abyssalFont']),
    ('setpiece_props.jpg', 4, 2, ['prop_brazier_unlit', 'prop_brazier_lit', 'prop_gallows', 'prop_whipping_post', 'prop_bench_broken', 'prop_chain_post', 'prop_guard_table', 'prop_cage_open']),
    ('breakables.jpg', 4, 3, [
        'crate_0', 'crate_1', 'crate_2', 'crate_alt',
        'crateOrnate_0', 'crateOrnate_1', 'crateOrnate_2', 'crateOrnate_alt',
        'barrel_0', 'barrel_1', 'barrel_2', 'barrel_alt',
    ]),
]
GLOWS = ('tells_glow.jpg', 3, 1, ['tell_streak', 'tell_ring', 'tell_aura'])


def key_magenta(cell: Image.Image) -> Image.Image:
    """Alpha from distance to #FF00FF; strip pink spill from soft edges."""
    src = cell.convert('RGB')
    out = []
    for r, g, b in src.getdata():
        m = min(r, b) - g  # magenta strength
        if m <= 30:
            a = 255
        elif m >= 150:
            a = 0
        else:
            a = int(255 * (1 - (m - 30) / 120))
        if a and m > 0:
            # remove the spill: pull r and b toward g by the magenta share
            k = min(1.0, m / 150)
            r = int(r - (r - g) * k * 0.85)
            b = int(b - (b - g) * k * 0.85)
        out.append((r, g, b, a))
    im = Image.new('RGBA', src.size)
    im.putdata(out)
    return im


def trim(im: Image.Image, pad: int = 2) -> Image.Image:
    alpha = im.getchannel('A').point(lambda v: 255 if v > 24 else 0)
    bb = alpha.getbbox()
    if not bb:
        return im
    x0, y0, x1, y1 = bb
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(im.width, x1 + pad), min(im.height, y1 + pad)))


def fit(im: Image.Image, side: int) -> Image.Image:
    s = side / max(im.width, im.height)
    if s >= 1:
        return im
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


def cells(path: Path, cols: int, rows: int):
    sheet = Image.open(path).convert('RGB')
    w, h = sheet.size
    cw, ch = w / cols, h / rows
    for j in range(rows):
        for i in range(cols):
            yield sheet.crop((round(i * cw), round(j * ch), round((i + 1) * cw), round((j + 1) * ch)))


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    sprites = {}
    for file, cols, rows, names in SHEETS:
        for name, cell in zip(names, cells(SRC / file, cols, rows)):
            sprites[name] = fit(trim(key_magenta(cell)), MAX_SIDE)
    # shelf pack
    W = 1024
    x = y = shelf = 0
    pos = {}
    for name, im in sorted(sprites.items(), key=lambda kv: -kv[1].height):
        if x + im.width > W:
            x, y, shelf = 0, y + shelf + 2, 0
        pos[name] = (x, y)
        x += im.width + 2
        shelf = max(shelf, im.height)
    H = y + shelf
    atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    frames = {}
    for name, im in sprites.items():
        px, py = pos[name]
        atlas.paste(im, (px, py))
        frames[name] = {'x': px, 'y': py, 'w': im.width, 'h': im.height}
    atlas.save(OUT / 'discovery_atlas.webp', quality=88, method=6)
    (OUT / 'discovery_atlas.json').write_text(json.dumps({'w': W, 'h': H, 'frames': frames}, indent=1))
    file, cols, rows, names = GLOWS
    for name, cell in zip(names, cells(SRC / file, cols, rows)):
        g = cell.convert('L').point(lambda v: 255 if v > 10 else 0).getbbox() or (0, 0, cell.width, cell.height)
        fit(cell.crop(g), 256).save(OUT / f'{name}.png', optimize=True)
    print(f'atlas {W}x{H}, {len(frames)} sprites')


if __name__ == '__main__':
    main()
