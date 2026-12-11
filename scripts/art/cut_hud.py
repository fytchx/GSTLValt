#!/usr/bin/env python3
"""
Cut, key, measure 9-slice insets, and export Dreadspire IN-RUN HUD pack (Pillow only, no numpy).

Inputs (art/hud/):
  - hud_bars.jpg    (1x6, magenta)
  - hud_frames.jpg  (3x2, magenta)
  - hud_buttons.jpg (4x2, magenta)
  - hud_icons.jpg   (6x1, magenta)
  - hud_glow.jpg    (3x1, black)

Outputs (public/assets/hud/):
  - <name>.png for all 29 pieces
  - hud_manifest.json
  - preview.png (all pieces on dark grey, plus 9-slice frames stretched 3x wide)
"""

import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'hud'
OUT = ROOT / 'public' / 'assets' / 'hud'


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


def slice_horizontal_bands(path: Path, expected: int) -> list[Image.Image]:
    """Split a stacked vertical sheet by detecting magenta row gaps between pieces."""
    im = Image.open(path).convert('RGB')
    w, h = im.size
    px = im.load()

    bands: list[tuple[int, int]] = []
    in_band = False
    start = 0
    for y in range(h):
        non_mag = 0
        for x in range(w):
            r, g, b = px[x, y]
            mag = (r if r < b else b) - g
            if not (mag > 45 and r > 100 and b > 100 and abs(r - b) < 85):
                non_mag += 1
        if non_mag > 10 and not in_band:
            in_band = True
            start = y
        elif non_mag <= 10 and in_band:
            in_band = False
            bands.append((start, y))
    if in_band:
        bands.append((start, h))

    if len(bands) != expected:
        return slice_grid(path, 1, expected)

    cells: list[Image.Image] = []
    for idx, (y0, y1) in enumerate(bands):
        prev_end = bands[idx - 1][1] if idx > 0 else 0
        next_start = bands[idx + 1][0] if idx + 1 < len(bands) else h
        top = max((prev_end + y0) // 2 if idx > 0 else 0, y0 - 15)
        bot = min((y1 + next_start) // 2 if idx + 1 < len(bands) else h, y1 + 15)
        cells.append(im.crop((0, top, w, bot)))
    return cells


def key_magenta(cell: Image.Image) -> Image.Image:
    """
    Key out #FF00FF magenta using magenta strength -> alpha, unmix (255, 0, 255)
    from soft edges, and strip residual pink spill.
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
            if rb_diff < 85:
                est_bg = min(1.0, mag_strength / 170.0)
            else:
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

            if rb_diff < 45 and fg_c > max(fr_c, fb_c):
                neutral = max(fr_c, fb_c, fg_c * 0.85)
                fr_c = neutral
                fg_c = neutral
                fb_c = neutral

            spill = max(0.0, min(fr_c, fb_c) - fg_c * 1.04)
            if rb_diff < 85:
                fr_c = max(0, min(255, round(fr_c - spill)))
                fg_c = max(0, min(255, round(fg_c)))
                fb_c = max(0, min(255, round(fb_c - spill)))
            else:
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


def scale_to_height(im: Image.Image, target_h: int) -> Image.Image:
    w, h = im.size
    if h == 0:
        return im
    s = target_h / float(h)
    return im.resize((max(1, round(w * s)), target_h), Image.Resampling.LANCZOS)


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


def measure_slice(im: Image.Image, name: str) -> list[int]:
    """
    Measure 9-slice insets [top, right, bottom, left] per piece based on its
    corner filigree / end-cap geometry and border rail thickness.
    """
    w, h = im.size
    px = im.load()

    if name in ('bar_hp_fill', 'bar_xp_fill', 'bar_res_fill'):
        cap = min(14, max(6, round(h * 0.25)))
        v = min(6, max(2, round(h * 0.14)))
        return [v, cap, v, cap]

    if name in ('bar_hp_frame', 'bar_xp_frame', 'bar_res_frame'):
        mx = w // 2
        top_rail = 0
        for y in range(h // 2):
            if px[mx, y][3] > 180:
                top_rail = y + 1
            elif top_rail > 0:
                break
        bot_rail = 0
        for y in range(h - 1, h // 2, -1):
            if px[mx, y][3] > 180:
                bot_rail = h - y
            elif bot_rail > 0:
                break

        mid_col = [px[mx, y] for y in range(h)]
        diffs = [
            sum(
                abs(px[x, y][0] - mid_col[y][0])
                + abs(px[x, y][1] - mid_col[y][1])
                + abs(px[x, y][2] - mid_col[y][2])
                + abs(px[x, y][3] - mid_col[y][3])
                for y in range(h)
            )
            / h
            for x in range(w)
        ]

        left_cap = round(w * 0.16)
        for x in range(w // 2):
            if all(diffs[x + k] < 22 for k in range(12)):
                left_cap = x + 4
                break

        right_cap = round(w * 0.16)
        for x in range(w - 1, w // 2, -1):
            if all(diffs[x - k] < 22 for k in range(12)):
                right_cap = (w - 1 - x) + 4
                break

        return [max(10, top_rail + 2), max(40, right_cap), max(10, bot_rail + 2), max(40, left_cap)]

    if name == 'plate_stat':
        return [round(h * 0.28), round(w * 0.14), round(h * 0.28), round(w * 0.14)]
    if name == 'band_top':
        return [round(h * 0.34), round(w * 0.12), round(h * 0.22), round(w * 0.12)]
    if name == 'frame_boss':
        return [round(h * 0.26), round(w * 0.12), round(h * 0.26), round(w * 0.12)]
    if name == 'frame_panel':
        return [round(h * 0.22), round(w * 0.18), round(h * 0.22), round(w * 0.18)]
    if name == 'frame_card':
        return [round(h * 0.22), round(w * 0.22), round(h * 0.18), round(w * 0.22)]

    return [16, 16, 16, 16]


def render_9slice(im: Image.Image, sl: list[int], target_w: int, target_h: int) -> Image.Image:
    """Render a 9-sliced image stretched to (target_w, target_h)."""
    top, right, bottom, left = sl
    sw, sh = im.size
    left = min(left, sw // 2 - 1)
    right = min(right, sw // 2 - 1)
    top = min(top, sh // 2 - 1)
    bottom = min(bottom, sh // 2 - 1)

    mid_dw = max(1, target_w - left - right)
    mid_dh = max(1, target_h - top - bottom)

    out = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))

    # Corners
    out.paste(im.crop((0, 0, left, top)), (0, 0))
    out.paste(im.crop((sw - right, 0, sw, top)), (target_w - right, 0))
    out.paste(im.crop((0, sh - bottom, left, sh)), (0, target_h - bottom))
    out.paste(im.crop((sw - right, sh - bottom, sw, sh)), (target_w - right, target_h - bottom))

    # Edges
    if mid_dw > 0:
        t_edge = im.crop((left, 0, sw - right, top)).resize((mid_dw, top), Image.Resampling.BILINEAR)
        b_edge = im.crop((left, sh - bottom, sw - right, sh)).resize((mid_dw, bottom), Image.Resampling.BILINEAR)
        out.paste(t_edge, (left, 0))
        out.paste(b_edge, (left, target_h - bottom))
    if mid_dh > 0:
        l_edge = im.crop((0, top, left, sh - bottom)).resize((left, mid_dh), Image.Resampling.BILINEAR)
        r_edge = im.crop((sw - right, top, sw, sh - bottom)).resize((right, mid_dh), Image.Resampling.BILINEAR)
        out.paste(l_edge, (0, top))
        out.paste(r_edge, (target_w - right, top))

    # Center
    if mid_dw > 0 and mid_dh > 0:
        center = im.crop((left, top, sw - right, sh - bottom)).resize((mid_dw, mid_dh), Image.Resampling.BILINEAR)
        out.paste(center, (left, top))

    return out


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, dict] = {}
    pieces: dict[str, Image.Image] = {}

    frame_order = [
        'bar_hp_frame', 'bar_hp_fill', 'bar_xp_frame', 'bar_xp_fill',
        'bar_res_frame', 'bar_res_fill', 'plate_stat', 'band_top',
        'frame_boss', 'frame_panel', 'frame_card',
    ]
    frame_set = set(frame_order)

    # 1. Bars (1x6 via magenta band detection) & Frames (3x2) & Buttons (4x2)
    bar_names = ['bar_hp_frame', 'bar_hp_fill', 'bar_xp_frame', 'bar_xp_fill', 'bar_res_frame', 'bar_res_fill']
    for cell, name in zip(slice_horizontal_bands(SRC / 'hud_bars.jpg', 6), bar_names):
        cut = trim_and_pad(key_magenta(cell), pad=2)
        cut.save(OUT / f'{name}.png', optimize=True)
        pieces[name] = cut
        manifest[name] = {'w': cut.width, 'h': cut.height, 'slice': measure_slice(cut, name)}

    sheets = [
        ('hud_frames.jpg', 3, 2, ['plate_stat', 'band_top', 'frame_boss', 'boss_skull', 'frame_panel', 'frame_card']),
        ('hud_buttons.jpg', 4, 2, ['btn_pause', 'btn_pause_down', 'ring_slot', 'ring_slot_hi', 'ring_satchel', 'badge_level', 'stick_base', 'stick_knob']),
    ]
    for fname, cols, rows, names in sheets:
        for cell, name in zip(slice_grid(SRC / fname, cols, rows), names):
            cut = trim_and_pad(key_magenta(cell), pad=2)
            cut.save(OUT / f'{name}.png', optimize=True)
            pieces[name] = cut
            entry: dict = {'w': cut.width, 'h': cut.height}
            if name in frame_set:
                entry['slice'] = measure_slice(cut, name)
            manifest[name] = entry

    # 2. Icons (6x1) — scale to 32 px tall
    icon_names = ['ic_kills', 'ic_gold', 'ic_gem', 'ic_chest', 'ic_timer', 'ic_skull']
    for cell, name in zip(slice_grid(SRC / 'hud_icons.jpg', 6, 1), icon_names):
        cut = scale_to_height(trim_and_pad(key_magenta(cell), pad=1), 32)
        cut.save(OUT / f'{name}.png', optimize=True)
        pieces[name] = cut
        manifest[name] = {'w': cut.width, 'h': cut.height}

    # 3. Glows (3x1 on black) — crop to non-black bounds, max 256 px
    glow_names = ['glow_shine', 'glow_lowhp', 'glow_levelup']
    for cell, name in zip(slice_grid(SRC / 'hud_glow.jpg', 3, 1), glow_names):
        bbox = non_black_bbox(cell)
        cropped = cell.crop(bbox) if bbox else cell
        scaled = scale_max(cropped, 256)
        scaled.save(OUT / f'{name}.png', optimize=True)
        pieces[name] = scaled.convert('RGBA')
        manifest[name] = {'w': scaled.width, 'h': scaled.height}

    with open(OUT / 'hud_manifest.json', 'w') as f:
        json.dump(manifest, f, indent=2)
    print(f'Saved {len(manifest)} HUD assets and hud_manifest.json')

    # 4. Build preview.png: all pieces + 3x-stretched 9-slice checks on dark grey
    preview_w = 1800
    pad = 24
    y = pad
    x = pad
    row_h = 0
    natural_pos: list[tuple[str, int, int, Image.Image]] = []
    for name, im in pieces.items():
        disp = im.resize((im.width * 2, im.height * 2), Image.Resampling.NEAREST) if name.startswith('ic_') else im
        if x + disp.width + pad > preview_w:
            x = pad
            y += row_h + pad
            row_h = 0
        natural_pos.append((name, x, y, disp))
        x += disp.width + pad
        row_h = max(row_h, disp.height)
    y += row_h + pad * 2

    stretched_pos: list[tuple[str, int, int, Image.Image]] = []
    for name in frame_order:
        im = pieces[name]
        sl = manifest[name]['slice']
        tw = min(preview_w - pad * 2, im.width * 3)
        stretched = render_9slice(im, sl, tw, im.height)
        stretched_pos.append((f'{name} (3x)', pad, y, stretched))
        y += stretched.height + pad

    preview = Image.new('RGB', (preview_w, y), (34, 36, 42))
    draw = ImageDraw.Draw(preview)
    for name, px, py, disp in natural_pos:
        preview.paste(disp, (px, py), disp if disp.mode == 'RGBA' else None)
        draw.text((px, py - 14), name, fill=(180, 185, 195))
    for label, px, py, disp in stretched_pos:
        preview.paste(disp, (px, py), disp)
        draw.text((px, py - 14), label, fill=(220, 195, 130))

    preview.save(OUT / 'preview.png', optimize=True)
    print(f'Saved preview.png ({preview.size})')


if __name__ == '__main__':
    main()
