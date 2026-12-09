"""Pack art/frames/*.png + floor tiles into one atlas for the game.
Writes src/survivors/canvas/art/atlas.png and atlasData.ts.

Usage: python3 scripts/art/extract.py && python3 scripts/art/pack.py
"""
import json, os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FR = os.path.join(ROOT, 'art', 'frames')
OUT = os.path.join(ROOT, 'src', 'survivors', 'canvas', 'art')

# animation names -> frame indices in each sheet (reading order)
# (Old art v2 / extract_v2.py retired 2026-12-09.)
# art/frames/v2.json). Pickups still come from the v1 sheet.
ANIMS = {
    'pickups': {'gem': [0], 'gold': [1], 'scrap': [2]},
}
# characters, floor, props and the new pickups: master asset pack
# (scripts/art/extract_pack.py -> art/frames2/pack.json)
FR2 = os.path.join(ROOT, 'art', 'frames2')
V2 = json.load(open(os.path.join(FR2, 'pack.json')))
# white effect shapes (tinted at runtime) go in their own small atlas
FX = {'slash': [0, 1, 2], 'nova': [3, 4, 5], 'axe': [6, 7, 8], 'ball': [9], 'fireball': [10], 'ring': [11], 'arrow': [12], 'streak': [13], 'star': [14]}

# floor sheet tile grid (x0, x1) / (y0, y1) measured from art/source/floor.jpg
FLOOR_GRID = 4
TILE = 64
# 1 px dark outline around every sprite so characters pop off the dark floor.
# The atlas grows each frame by OUTLINE px on every side; atlas.ts compensates
# so on-screen sizes stay the same.
OUTLINE = 1
OUTLINE_RGBA = (14, 10, 18, 255)


def outline(im):
    """Pad by OUTLINE and paint a dark ring (8-neighbour) under the sprite."""
    if OUTLINE <= 0:
        return im
    a = np.array(im)
    alpha = a[..., 3] > 96
    h, w = alpha.shape
    o = OUTLINE
    pad = np.zeros((h + 2 * o, w + 2 * o), bool)
    for dy in range(-o, o + 1):
        for dx in range(-o, o + 1):
            pad[o + dy:o + dy + h, o + dx:o + dx + w] |= alpha
    out = np.zeros((h + 2 * o, w + 2 * o, 4), np.uint8)
    out[pad] = OUTLINE_RGBA
    inner = out[o:o + h, o:o + w]
    keep = a[..., 3] > 96
    inner[keep] = a[keep]
    inner[keep, 3] = 255
    return Image.fromarray(out, 'RGBA')


def floor_tiles():
    # pack tiles are 32 px; the floor draws 64 px cells, so double them (nearest)
    return [Image.open(os.path.join(FR2, f)).convert('RGBA').resize((TILE, TILE), Image.NEAREST) for f in V2['floor']]


def floor_tiles_v1():
    src = Image.open(os.path.join(ROOT, 'art', 'source', 'floor.jpg')).convert('RGB')
    cw, ch = src.width // FLOOR_GRID, src.height // FLOOR_GRID
    tiles = []
    for gy in range(FLOOR_GRID):
        for gx in range(FLOOR_GRID):
            t = src.crop((gx * cw, gy * ch, (gx + 1) * cw, (gy + 1) * ch)).resize((TILE, TILE), Image.BOX)
            t = t.quantize(colors=20, method=Image.Quantize.MEDIANCUT).convert('RGBA')
            tiles.append(t)
    return tiles


def shelf(items, W):
    """Shelf pack, tallest first, 1px gutter. Returns rects, width, height."""
    order = sorted(items, key=lambda kv: -kv[1].height)
    x = y = row = 0
    rects = {}
    for key, im in order:
        if x + im.width > W:
            x = 0
            y += row + 1
            row = 0
        rects[key] = (x, y, im.width, im.height)
        x += im.width + 1
        row = max(row, im.height)
    return rects, W, y + row


def main():
    os.makedirs(OUT, exist_ok=True)
    items = []  # (key, image)
    for sheet, anims in ANIMS.items():
        for anim, idxs in anims.items():
            for k, i in enumerate(idxs):
                items.append((f'{sheet}.{anim}.{k}', outline(Image.open(os.path.join(FR, f'{sheet}_{i}.png')).convert('RGBA'))))
    for char, anims in V2['anims'].items():
        for anim, files in anims.items():
            for k, f in enumerate(files):
                items.append((f'{char}.{anim}.{k}', outline(Image.open(os.path.join(FR2, f)).convert('RGBA'))))
    for name, f in V2['pickups'].items():
        items.append((f'pickups.{name}.0', outline(Image.open(os.path.join(FR2, f)).convert('RGBA'))))
    for i, f in enumerate(V2['props']):
        # props match the doubled floor tiles
        im = Image.open(os.path.join(FR2, f)).convert('RGBA')
        items.append((f'prop.{i}', im.resize((im.width * 2, im.height * 2), Image.NEAREST)))
    fx_items = []
    for anim, idxs in FX.items():
        for k, i in enumerate(idxs):
            fx_items.append((f'{anim}.{k}', Image.open(os.path.join(FR, f'fx_{i}.png')).convert('RGBA')))
    fx_rects, FW, FH = shelf(fx_items, 256)
    fx_img = Image.new('RGBA', (FW, FH), (0, 0, 0, 0))
    for key, im in fx_items:
        fx_img.paste(im, fx_rects[key][:2])
    fx_img.save(os.path.join(OUT, 'fx.png'), optimize=True)
    fx_data = {}
    for key, r in fx_rects.items():
        anim, k = key.split('.')
        fx_data.setdefault(anim, []).append((int(k), list(r)))
    fx_data = {a: [r for _, r in sorted(v)] for a, v in fx_data.items()}
    for i, t in enumerate(floor_tiles()):
        items.append((f'floor.{i}', t))

    rects, W, H = shelf(items, 1024)
    atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for key, im in items:
        rx, ry, _, _ = rects[key]
        atlas.paste(im, (rx, ry))
    atlas.save(os.path.join(OUT, 'atlas.png'), optimize=True)

    anims = {}
    for key in rects:
        parts = key.split('.')
        if parts[0] in ('floor', 'prop'):
            continue
        sheet, anim, k = parts
        anims.setdefault(sheet, {}).setdefault(anim, []).append((int(k), rects[key]))
    data = {'w': W, 'h': H, 'sprites': {}}
    data['floor'] = [list(rects[f'floor.{i}']) for i in range(len(V2['floor']))]
    data['props'] = [list(rects[f'prop.{i}']) for i in range(len(V2['props']))]
    # art px height of each character's standing frame: every frame of a
    # character is drawn at one px scale (world height / ref) so poses line up
    data['ref'] = V2['ref']
    for sheet, a in anims.items():
        data['sprites'][sheet] = {anim: [list(r) for _, r in sorted(frames)] for anim, frames in a.items()}
    ts = (
        '// GENERATED by scripts/art/pack.py. Do not edit by hand.\n'
        '// Frame rects are [x, y, w, h] in atlas.png. Sprites face RIGHT.\n'
        'export type Rect = [number, number, number, number];\n'
        'export interface AtlasData { w: number; h: number; floor: Rect[]; props: Rect[]; ref: Record<string, number>; sprites: Record<string, Record<string, Rect[]>> }\n'
        f'/** Dark outline padding (px) baked around every sprite frame. */\nexport const OUTLINE = {OUTLINE};\n'
        f'export const ATLAS: AtlasData = {json.dumps(data)};\n'
        '/** White FX shapes in fx.png, tinted at runtime. Shapes point RIGHT. */\n'
        f'export const FX_ATLAS: Record<string, Rect[]> = {json.dumps(fx_data)};\n'
    )
    open(os.path.join(OUT, 'atlasData.ts'), 'w').write(ts)
    print('atlas', W, 'x', H, os.path.getsize(os.path.join(OUT, 'atlas.png')), 'bytes')


if __name__ == '__main__':
    main()
