"""Pack art/frames/*.png + art/frames2/*.png + floor tiles into one atlas for the game.
Pillow-only (no numpy). Writes src/survivors/canvas/art/atlas.png and atlasData.ts.

Usage: python3 scripts/art/pack.py
"""
import json
import os
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FR = os.path.join(ROOT, 'art', 'frames')
OUT = os.path.join(ROOT, 'src', 'survivors', 'canvas', 'art')

# animation names -> frame indices in each sheet (reading order)
# Pickups still include the v1 sheet entries (gem, gold, scrap).
ANIMS = {
    'pickups': {'gem': [0], 'gold': [1], 'scrap': [2]},
}
# characters, floor, props and the new pickups: master asset pack + recovered hunter/wolf/bear
FR2 = os.path.join(ROOT, 'art', 'frames2')
V2 = json.load(open(os.path.join(FR2, 'pack.json')))
# white effect shapes (tinted at runtime) go in their own small atlas
FX = {'slash': [0, 1, 2], 'nova': [3, 4, 5], 'axe': [6, 7, 8], 'ball': [9], 'fireball': [10], 'ring': [11], 'arrow': [12], 'streak': [13], 'star': [14]}

TILE = 64
# 1 px dark outline around every sprite so characters pop off the dark floor.
OUTLINE = 1
OUTLINE_RGBA = (14, 10, 18, 255)


def outline(im):
    """Pad by OUTLINE and paint a dark ring (8-neighbour) under the sprite. Pillow-only."""
    if OUTLINE <= 0:
        return im
    im = im.convert('RGBA')
    w, h = im.size
    o = OUTLINE
    # Threshold alpha > 96 to binary mask
    alpha = im.split()[3].point(lambda p: 255 if p > 96 else 0)
    padded_w, padded_h = w + 2 * o, h + 2 * o
    dilated = Image.new('L', (padded_w, padded_h), 0)
    for dy in range(-o, o + 1):
        for dx in range(-o, o + 1):
            layer = Image.new('L', (padded_w, padded_h), 0)
            layer.paste(alpha, (o + dx, o + dy))
            dilated = ImageChops.lighter(dilated, layer)
    out = Image.new('RGBA', (padded_w, padded_h), (0, 0, 0, 0))
    ring = Image.new('RGBA', (padded_w, padded_h), OUTLINE_RGBA)
    out.paste(ring, (0, 0), dilated)
    # Composite inner sprite where alpha > 96 with full opacity
    inner = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    inner.paste(im, (0, 0))
    inner.putalpha(alpha)
    out.paste(inner, (o, o), inner)
    return out


def pad_to_cell(im, cw, ch):
    """Center horizontally and bottom-align into a fixed cw x ch canvas."""
    im = im.convert('RGBA')
    if im.size == (cw, ch):
        return im
    canvas = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    dx = (cw - im.width) // 2
    dy = ch - im.height
    canvas.paste(im, (dx, dy))
    return canvas


def floor_tiles():
    # pack tiles are 32 px; the floor draws 64 px cells, so double them (nearest)
    return [Image.open(os.path.join(FR2, f)).convert('RGBA').resize((TILE, TILE), Image.NEAREST) for f in V2['floor']]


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
    cells = {}  # sheet -> [w, h] (including OUTLINE)
    pivots = {}  # sheet -> [px, py] (bottom-center feet in cell coords)

    # Pickups: v1 + v2 combined into one fixed cell
    pickup_raw = []
    for sheet, anims in ANIMS.items():
        for anim, idxs in anims.items():
            for k, i in enumerate(idxs):
                pickup_raw.append((f'{sheet}.{anim}.{k}', Image.open(os.path.join(FR, f'{sheet}_{i}.png')).convert('RGBA')))
    for name, f in V2['pickups'].items():
        pickup_raw.append((f'pickups.{name}.0', Image.open(os.path.join(FR2, f)).convert('RGBA')))
    pw = max(im.width for _, im in pickup_raw)
    ph = max(im.height for _, im in pickup_raw)
    if pw % 2 == 1:
        pw += 1
    if ph % 2 == 1:
        ph += 1
    for key, im in pickup_raw:
        items.append((key, outline(pad_to_cell(im, pw, ph))))
    cells['pickups'] = [pw + 2 * OUTLINE, ph + 2 * OUTLINE]
    pivots['pickups'] = [pw // 2 + OUTLINE, ph + OUTLINE]

    # Characters, enemies, elites, NPCs, landmarks (fixed cells per sheet)
    for char, anims in V2['anims'].items():
        all_files = [f for files in anims.values() for f in files]
        raw_imgs = {f: Image.open(os.path.join(FR2, f)).convert('RGBA') for f in all_files}
        cw = max(im.width for im in raw_imgs.values())
        ch = max(im.height for im in raw_imgs.values())
        if cw % 2 == 1:
            cw += 1
        if ch % 2 == 1:
            ch += 1
        cells[char] = [cw + 2 * OUTLINE, ch + 2 * OUTLINE]
        pivots[char] = [cw // 2 + OUTLINE, ch + OUTLINE]
        for anim, files in anims.items():
            for k, f in enumerate(files):
                items.append((f'{char}.{anim}.{k}', outline(pad_to_cell(raw_imgs[f], cw, ch))))

    for i, f in enumerate(V2['props']):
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
    data['ref'] = V2['ref']
    data['cells'] = cells
    data['pivots'] = pivots
    for sheet, a in anims.items():
        data['sprites'][sheet] = {anim: [list(r) for _, r in sorted(frames)] for anim, frames in a.items()}
    ts = (
        '// GENERATED by scripts/art/pack.py. Do not edit by hand.\n'
        '// Frame rects are [x, y, w, h] in atlas.png. Sprites face RIGHT.\n'
        'export type Rect = [number, number, number, number];\n'
        'export interface AtlasData {\n'
        '  w: number; h: number;\n'
        '  floor: Rect[]; props: Rect[];\n'
        '  ref: Record<string, number>;\n'
        '  cells?: Record<string, [number, number]>;\n'
        '  pivots?: Record<string, [number, number]>;\n'
        '  sprites: Record<string, Record<string, Rect[]>>;\n'
        '}\n'
        f'/** Dark outline padding (px) baked around every sprite frame. */\nexport const OUTLINE = {OUTLINE};\n'
        f'export const ATLAS: AtlasData = {json.dumps(data)};\n'
        '/** White FX shapes in fx.png, tinted at runtime. Shapes point RIGHT. */\n'
        f'export const FX_ATLAS: Record<string, Rect[]> = {json.dumps(fx_data)};\n'
    )
    open(os.path.join(OUT, 'atlasData.ts'), 'w').write(ts)
    print('atlas', W, 'x', H, os.path.getsize(os.path.join(OUT, 'atlas.png')), 'bytes')


if __name__ == '__main__':
    main()
