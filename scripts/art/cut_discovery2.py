#!/usr/bin/env python3
"""
Cut, key, and pack Step 2-3 secrets + Warden FX sheets (Pillow only, no numpy/scipy).

Inputs (art/discovery2/):
  - secrets_trail.jpg (4x2, magenta)
  - secrets_sites.jpg (3x2, magenta)
  - hud_satchel.jpg   (3x1, magenta)
  - warden_fx.jpg     (4x2, magenta)
  - warden_glow.jpg   (3x1, black)

Outputs (public/assets/arena/discovery2/):
  - discovery2_atlas.webp (1024 px wide, quality 88)
  - discovery2_atlas.json ({"w": W, "h": H, "frames": {"name": {"x": 0, "y": 0, "w": 0, "h": 0}}})
  - beam_ley.png, telegraph_wedge.png, slam_ring.png (on black, max 256 px)
"""

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'discovery2'
OUT = ROOT / 'public' / 'assets' / 'arena' / 'discovery2'


def slice_grid(path: Path, cols: int, rows: int) -> list[Image.Image]:
    im = Image.open(path).convert('RGB')
    w, h = im.size
    cells: list[Image.Image] = []
    for r in range(rows):
        y0 = round(r * h / rows)
        y1 = round((r + 1) * h / rows)
        for c in range(cols):
            x0 = round(c * w / cols)
            x1 = round((c + 1) * w / cols)
            cells.append(im.crop((x0, y0, x1, y1)))
    return cells


def key_magenta(cell: Image.Image) -> Image.Image:
    """
    Key out #FF00FF magenta using magenta strength -> alpha, unmix (255, 0, 255)
    from translucent edges without green/pink shift, and strip residual pink spill.
    """
    w, h = cell.size
    src = cell.getdata()
    out: list[tuple[int, int, int, int]] = []

    for r, g, b in src:
        min_rb = r if r < b else b
        mag_strength = min_rb - g
        rb_diff = abs(r - b)

        if mag_strength > 58 and r > 110 and b > 110 and rb_diff < 80:
            out.append((0, 0, 0, 0))
            continue

        if mag_strength > 6 and r > g + 6 and b > g + 6:
            # Estimate background magenta fraction:
            # For neutral/warm/reddish pixels over (255, 0, 255), B - G is pure magenta leak.
            # For pure grey/magenta edges, min(R, B) - G is the magenta leak.
            if rb_diff < 85:
                est_bg = min(1.0, mag_strength / 170.0)
            else:
                # e.g. dark red blood blended with magenta: R > B > G -> B - G is magenta leak
                est_bg = min(1.0, (b - g) / 180.0)

            alpha_f = 1.0 - est_bg
            if alpha_f < 0.03:
                out.append((0, 0, 0, 0))
                continue

            inv_a = 1.0 - alpha_f
            fr = (r - 255.0 * inv_a) / alpha_f
            fg = g / alpha_f
            fb = (b - 255.0 * inv_a) / alpha_f

            fr_c = max(0.0, min(255.0, fr))
            fg_c = max(0.0, min(255.0, fg))
            fb_c = max(0.0, min(255.0, fb))

            # Prevent green cast on desaturated/ash edges when R & B are subtracted
            if rb_diff < 45 and fg_c > max(fr_c, fb_c):
                neutral = max(fr_c, fb_c, fg_c * 0.85)
                fr_c = neutral
                fg_c = neutral
                fb_c = neutral

            # Strip any remaining simultaneous R & B pink spill
            spill = max(0.0, min(fr_c, fb_c) - fg_c * 1.04)
            if rb_diff < 85:
                fr_c = max(0, min(255, round(fr_c - spill)))
                fg_c = max(0, min(255, round(fg_c)))
                fb_c = max(0, min(255, round(fb_c - spill)))
            else:
                # Red/warm edge: strip B spill only so red stays rich crimson, not pink
                fr_c = max(0, min(255, round(fr_c)))
                fg_c = max(0, min(255, round(fg_c)))
                fb_c = max(0, min(255, round(min(fb_c, fg_c * 1.05))))

            a_i = max(1, min(255, round(alpha_f * 255.0)))
            out.append((fr_c, fg_c, fb_c, a_i))
        else:
            out.append((r, g, b, 255))

    rgba = Image.new('RGBA', (w, h))
    rgba.putdata(out)
    return rgba


def trim_and_pad(im: Image.Image, pad: int = 2) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    x0 = max(0, bbox[0] - pad)
    y0 = max(0, bbox[1] - pad)
    x1 = min(im.width, bbox[2] + pad)
    y1 = min(im.height, bbox[3] + pad)
    return im.crop((x0, y0, x1, y1))


def scale_max(im: Image.Image, max_side: int) -> Image.Image:
    w, h = im.size
    m = max(w, h)
    if m <= max_side:
        return im
    s = max_side / float(m)
    return im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.Resampling.LANCZOS)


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
    return (max(0, x0 - 2), max(0, y0 - 2), min(w, x1 + 3), min(h, y1 + 3))


def shelf_pack(items: dict[str, Image.Image], width: int = 1024, pad: int = 4) -> tuple[Image.Image, dict]:
    ordered = sorted(items.items(), key=lambda kv: (-kv[1].height, -kv[1].width, kv[0]))
    x, y, row_h = pad, pad, 0
    placements: dict[str, tuple[int, int, int, int]] = {}
    for name, im in ordered:
        w, h = im.size
        if x + w + pad > width:
            x = pad
            y += row_h + pad
            row_h = 0
        placements[name] = (x, y, w, h)
        x += w + pad
        if h > row_h:
            row_h = h
    total_h = y + row_h + pad
    atlas = Image.new('RGBA', (width, total_h), (0, 0, 0, 0))
    frames: dict[str, dict[str, int]] = {}
    for name, (px, py, pw, ph) in placements.items():
        atlas.paste(items[name], (px, py))
        frames[name] = {'x': px, 'y': py, 'w': pw, 'h': ph}
    return atlas, {'w': width, 'h': total_h, 'frames': frames}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    sprites: dict[str, Image.Image] = {}

    magenta_sheets = [
        (
            'secrets_trail.jpg', 4, 2, 200,
            [
                'trail_foot_1', 'trail_foot_2', 'trail_foot_3', 'trail_foot_4',
                'trail_drag_1', 'trail_drag_2', 'trail_drip', 'trail_pool',
            ],
        ),
        (
            'secrets_sites.jpg', 3, 2, 200,
            [
                'site_sacrifice_ring', 'site_sacrifice_ring_lit', 'site_grate_glow',
                'site_brazier_unlit', 'site_brazier_lit', 'site_ingredient',
            ],
        ),
        (
            'hud_satchel.jpg', 3, 1, 96,
            ['satchel_0', 'satchel_1', 'satchel_2'],
        ),
        (
            'warden_fx.jpg', 4, 2, 200,
            [
                'wfx_manacle', 'wfx_lantern', 'wfx_lantern_broken', 'wfx_fence',
                'wfx_fence_corner', 'wfx_chain_anchor', 'wfx_ash', 'wfx_rubble',
            ],
        ),
    ]

    for filename, cols, rows, max_side, names in magenta_sheets:
        cells = slice_grid(SRC / filename, cols, rows)
        for cell, name in zip(cells, names):
            cut = scale_max(trim_and_pad(key_magenta(cell), pad=2), max_side)
            sprites[name] = cut

    atlas, meta = shelf_pack(sprites, width=1024, pad=4)
    atlas.save(OUT / 'discovery2_atlas.webp', format='WEBP', quality=88, method=6)
    with open(OUT / 'discovery2_atlas.json', 'w') as f:
        json.dump(meta, f, indent=2)
    print(f'Packed {len(sprites)} sprites into discovery2_atlas.webp ({atlas.size})')

    glow_cells = slice_grid(SRC / 'warden_glow.jpg', 3, 1)
    glow_names = ['beam_ley.png', 'telegraph_wedge.png', 'slam_ring.png']
    for cell, out_name in zip(glow_cells, glow_names):
        bbox = non_black_bbox(cell)
        cropped = cell.crop(bbox) if bbox else cell
        scaled = scale_max(cropped, 256)
        scaled.save(OUT / out_name, optimize=True)
        print(f'Saved {out_name} ({scaled.size})')


if __name__ == '__main__':
    main()
