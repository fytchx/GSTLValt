#!/usr/bin/env python3
"""
Split, scale (NEAREST), crop, shelf-pack, and export Dreadspire VFX Batches 1 & 2 (Pillow only, no numpy).

Inputs (art/vfx2/<family>__<name>.png):
  40 horizontal sprite strips on pure #000000 black background.

Outputs:
  - src/survivors/canvas/art/vfx2.png (RGBA, black kept as black, max width 1024)
  - src/survivors/canvas/art/vfxData2.ts (VFX_CLIPS2 matching VfxClip interface)
"""

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'vfx2'
OUT_IMG = ROOT / 'src' / 'survivors' / 'canvas' / 'art' / 'vfx2.png'
OUT_TS = ROOT / 'src' / 'survivors' / 'canvas' / 'art' / 'vfxData2.ts'

# (key, frames, cell_size, dur_ms, loop, bottom_pivot)
SPECS: list[tuple[str, int, int, int, bool, bool]] = [
    # Batch 1 (16)
    ('melee/axe-smear', 8, 128, 70, False, False),
    ('melee/greatsword-sweep', 10, 128, 70, False, False),
    ('impacts/hit-spark', 6, 64, 70, False, False),
    ('impacts/crit-hit', 8, 96, 70, False, False),
    ('impacts/shockwave-ring', 10, 128, 70, False, False),
    ('impacts/ground-slam', 12, 128, 70, False, False),
    ('lightning/thunderclap', 9, 128, 65, False, False),
    ('projectiles/fireball-flight', 6, 72, 70, True, False),
    ('fire/fireball-impact', 10, 96, 70, False, False),
    ('fire/flame-ring', 12, 112, 70, False, False),
    ('ice/frost-nova', 12, 120, 75, False, False),
    ('arcane/arcane-orb-projectile', 8, 96, 70, True, False),
    ('projectiles/arcane-bolt-impact', 8, 66, 65, False, False),
    ('holy/holy-smite', 10, 120, 75, False, True),
    ('holy/holy-nova', 12, 128, 70, False, False),
    ('shadow/blood-nova', 10, 96, 70, False, False),
    # Batch 2 (24)
    ('movement/air-dash-burst', 8, 80, 70, False, False),
    ('melee/sword-combo', 10, 104, 70, False, False),
    ('shadow/blood-slash', 10, 80, 70, False, False),
    ('shadow/soul-drain', 12, 96, 70, False, False),
    ('impacts/block-guard', 8, 64, 70, False, False),
    ('impacts/metal-clang', 8, 60, 70, False, False),
    ('lightning/static-burst', 10, 112, 70, False, False),
    ('fire/fire-breath', 12, 160, 70, False, False),
    ('fire/ground-flames', 8, 64, 70, True, False),
    ('ice/freeze-encase', 12, 64, 70, False, False),
    ('arcane/blink-out', 10, 80, 70, False, False),
    ('arcane/teleport-in', 10, 64, 70, False, False),
    ('arcane/magic-circle', 12, 96, 70, False, False),
    ('holy/sanctuary', 12, 132, 70, True, False),
    ('holy/shield-bubble', 8, 88, 70, True, False),
    ('explosions/holy-explosion', 12, 112, 70, False, False),
    ('projectiles/bone-spear-flight', 6, 72, 70, True, False),
    ('projectiles/bone-spear-impact', 10, 72, 70, False, False),
    ('projectiles/holy-lance-flight', 6, 72, 70, True, False),
    ('projectiles/ice-shard-flight', 6, 68, 70, True, False),
    ('projectiles/ice-shard-impact', 10, 70, 70, False, False),
    ('telegraphs/aoe-circle-warn', 10, 96, 100, False, False),
    ('telegraphs/aoe-line-warn', 10, 128, 100, False, False),
    ('telegraphs/aoe-ring-donut', 10, 112, 100, False, False),
]


def split_strip(im: Image.Image, n: int) -> list[Image.Image]:
    """Split a horizontal strip into n cells, snapping cuts to lowest-brightness columns near k*w/n."""
    w, h = im.size
    px = im.load()
    col_energy = [sum(px[x, y][0] + px[x, y][1] + px[x, y][2] for y in range(h)) for x in range(w)]

    cuts = [0]
    search_r = max(12, w // (n * 5))
    for k in range(1, n):
        nom = round(k * w / n)
        lo = max(cuts[-1] + 8, nom - search_r)
        hi = min(w - 8, nom + search_r)
        best_x = min(range(lo, hi + 1), key=lambda x: col_energy[x])
        cuts.append(best_x)
    cuts.append(w)

    return [im.crop((cuts[i], 0, cuts[i + 1], h)) for i in range(n)]


def fit_square_nearest(cell: Image.Image, size: int, bottom_align: bool = False) -> Image.Image:
    """Place cell onto a square black canvas (preserving aspect ratio) and NEAREST-resize to size x size."""
    cw, ch = cell.size
    side = max(cw, ch)
    sq = Image.new('RGB', (side, side), (0, 0, 0))
    px = (side - cw) // 2
    py = (side - ch) if bottom_align else (side - ch) // 2
    sq.paste(cell, (px, py))
    return sq.resize((size, size), Image.Resampling.NEAREST)


def non_black_bbox(im: Image.Image, thresh: int = 8) -> tuple[int, int, int, int] | None:
    w, h = im.size
    px = im.load()
    x0, y0, x1, y1 = w, h, -1, -1
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if r > thresh or g > thresh or b > thresh:
                if x < x0:
                    x0 = x
                if y < y0:
                    y0 = y
                if x > x1:
                    x1 = x
                if y > y1:
                    y1 = y
    if x1 < x0 or y1 < y0:
        return None
    return (x0, y0, x1 + 1, y1 + 1)


def main() -> None:
    OUT_IMG.parent.mkdir(parents=True, exist_ok=True)

    # Extract all frames across all 40 clips
    # Each entry: (clip_key, frame_idx, crop_rgba, ox, oy)
    all_frames: list[tuple[str, int, Image.Image, int, int]] = []
    clip_meta: dict[str, dict] = {}

    for key, n_frames, size, dur, loop, bottom_pivot in SPECS:
        fname = key.replace('/', '__') + '.png'
        strip = Image.open(SRC / fname).convert('RGB')
        cells = split_strip(strip, n_frames)

        pivot_x = size // 2
        pivot_y = size if bottom_pivot else size // 2

        clip_meta[key] = {
            'f': [None] * n_frames,
            'dur': [dur] * n_frames,
            'loop': loop,
            'size': size,
        }

        for idx, raw_cell in enumerate(cells):
            sq = fit_square_nearest(raw_cell, size, bottom_align=bottom_pivot)
            bbox = non_black_bbox(sq, thresh=8)
            if bbox is None:
                crop_rgb = Image.new('RGB', (1, 1), (0, 0, 0))
                ox, oy = -pivot_x, -pivot_y
            else:
                crop_rgb = sq.crop(bbox)
                ox = bbox[0] - pivot_x
                oy = bbox[1] - pivot_y
            crop_rgba = crop_rgb.convert('RGBA')  # alpha=255, black kept as (0,0,0,255)
            all_frames.append((key, idx, crop_rgba, ox, oy))

    # Shelf-pack sorted by height descending (max width 1024, 1px gap)
    max_w = 1024
    pad = 1
    ordered = sorted(all_frames, key=lambda item: (-item[2].height, -item[2].width))

    placements: list[tuple[str, int, int, int, Image.Image, int, int]] = []
    x = 0
    y = 0
    shelf_h = 0

    for key, idx, im, ox, oy in ordered:
        fw, fh = im.size
        if x > 0 and x + fw > max_w:
            x = 0
            y += shelf_h + pad
            shelf_h = 0
        placements.append((key, idx, x, y, im, ox, oy))
        x += fw + pad
        shelf_h = max(shelf_h, fh)

    atlas_h = y + shelf_h
    atlas = Image.new('RGBA', (max_w, atlas_h), (0, 0, 0, 255))

    for key, idx, px, py, im, ox, oy in placements:
        atlas.paste(im, (px, py))
        clip_meta[key]['f'][idx] = [px, py, im.width, im.height, ox, oy]

    atlas.save(OUT_IMG, optimize=True)
    print(f'Saved {OUT_IMG.relative_to(ROOT)}: {atlas.size}, {len(all_frames)} frames')

    lines = [
        '// GENERATED by scripts/art/pack_vfx2.py. Do not edit.',
        "import type { VfxClip } from './vfxData';",
        'export const VFX_CLIPS2: Record<string, VfxClip> = ' + json.dumps(clip_meta, separators=(',', ':')) + ';',
        '',
    ]
    OUT_TS.write_text('\n'.join(lines))
    print(f'Saved {OUT_TS.relative_to(ROOT)} ({len(clip_meta)} clips)')


if __name__ == '__main__':
    main()
