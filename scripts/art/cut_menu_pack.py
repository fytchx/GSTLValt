#!/usr/bin/env python3
"""
Cut, key, measure 9-slice insets, and export Dreadspire MENU PACK + Spec Emblems (Pillow only, no numpy).

Inputs (art/menu/):
  - sheet_a.png (class select: 11 pieces)
  - sheet_b.png (navigation: 7 pieces)
  - sheet_c.png (Altar tree: 8 pieces)
  - sheet_d.png (spec emblems: 9 medallions in 3x3)
  - sheet_e.png (spec buttons: 3 pieces in 1x3)

Outputs:
  - src/survivors/ui/icons/<spec_name>.png (96x96 centered medallions)
  - public/assets/menu/<name>.png (all other pieces)
  - public/assets/menu/menu_manifest.json
  - art/menu/preview.png (all pieces on dark grey + 2x-width 9-slice checks; kept out of public/)
"""

import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'menu'
OUT_MENU = ROOT / 'public' / 'assets' / 'menu'
OUT_ICONS = ROOT / 'src' / 'survivors' / 'ui' / 'icons'


def is_magenta(r: int, g: int, b: int) -> bool:
    mag = (r if r < b else b) - g
    return mag > 45 and r > 100 and b > 100 and abs(r - b) < 85


def find_bands(im: Image.Image, axis: int = 0, min_px: int = 6) -> list[tuple[int, int]]:
    """Find contiguous non-magenta bands along rows (axis=0) or columns (axis=1)."""
    w, h = im.size
    px = im.load()
    limit = h if axis == 0 else w
    other = w if axis == 0 else h
    bands: list[tuple[int, int]] = []
    in_b = False
    start = 0

    for i in range(limit):
        cnt = 0
        for j in range(other):
            r, g, b = px[j, i] if axis == 0 else px[i, j]
            if not is_magenta(r, g, b):
                cnt += 1
        if cnt >= min_px and not in_b:
            in_b = True
            start = i
        elif cnt < min_px and in_b:
            in_b = False
            bands.append((start, i))
    if in_b:
        bands.append((start, limit))
    return bands


def slice_by_bands(path: Path, row_layout: list[list[str]]) -> list[tuple[str, Image.Image]]:
    """Split a sheet into labeled cells using magenta row and column gaps."""
    im = Image.open(path).convert('RGB')
    w, h = im.size
    rbands = find_bands(im, axis=0)
    if len(rbands) != len(row_layout):
        raise RuntimeError(f'{path.name}: expected {len(row_layout)} rows, found {len(rbands)}: {rbands}')

    result: list[tuple[str, Image.Image]] = []
    for r_idx, ((y0, y1), names) in enumerate(zip(rbands, row_layout)):
        prev_y1 = rbands[r_idx - 1][1] if r_idx > 0 else 0
        next_y0 = rbands[r_idx + 1][0] if r_idx + 1 < len(rbands) else h
        ry0 = max((prev_y1 + y0) // 2 if r_idx > 0 else 0, y0 - 12)
        ry1 = min((y1 + next_y0) // 2 if r_idx + 1 < len(rbands) else h, y1 + 12)
        row_im = im.crop((0, ry0, w, ry1))

        cbands = find_bands(row_im, axis=1)
        if len(cbands) != len(names):
            raise RuntimeError(f'{path.name} row {r_idx}: expected {len(names)} cols, found {len(cbands)}: {cbands}')

        for c_idx, ((x0, x1), name) in enumerate(zip(cbands, names)):
            prev_x1 = cbands[c_idx - 1][1] if c_idx > 0 else 0
            next_x0 = cbands[c_idx + 1][0] if c_idx + 1 < len(cbands) else w
            cx0 = max((prev_x1 + x0) // 2 if c_idx > 0 else 0, x0 - 12)
            cx1 = min((x1 + next_x0) // 2 if c_idx + 1 < len(cbands) else w, x1 + 12)
            result.append((name, row_im.crop((cx0, 0, cx1, row_im.height))))

    return result


def key_magenta(cell: Image.Image) -> Image.Image:
    """
    Key out #FF00FF magenta (tolerance ~60) to transparency, unmix (255, 0, 255)
    from soft edges, and strip residual pink fringe.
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


def center_resize_square(im: Image.Image, size: int = 96) -> Image.Image:
    """Center an RGBA medallion onto a square transparent canvas and resize to size x size."""
    side = max(im.width, im.height)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    return sq.resize((size, size), Image.Resampling.LANCZOS)


def measure_end_caps(im: Image.Image, ref_x: int, threshold: float = 24.0, run: int = 10) -> tuple[int, int]:
    """Measure left and right ornament widths by comparing columns to a plain repeating column at ref_x."""
    w, h = im.size
    px = im.load()
    ref_col = [px[ref_x, y] for y in range(h)]
    diffs = [
        sum(
            abs(px[x, y][0] - ref_col[y][0])
            + abs(px[x, y][1] - ref_col[y][1])
            + abs(px[x, y][2] - ref_col[y][2])
            + abs(px[x, y][3] - ref_col[y][3])
            for y in range(h)
        )
        / h
        for x in range(w)
    ]

    left_cap = round(w * 0.16)
    for x in range(ref_x):
        if x + run <= w and all(diffs[x + k] < threshold for k in range(run)):
            left_cap = x + 4
            break

    right_cap = round(w * 0.16)
    for x in range(w - 1, ref_x, -1):
        if x - run >= 0 and all(diffs[x - k] < threshold for k in range(run)):
            right_cap = (w - 1 - x) + 4
            break

    return left_cap, right_cap


def measure_slice(im: Image.Image, name: str) -> list[int]:
    """Measure [top, right, bottom, left] 9-slice insets so corners & ornaments stay unstretched."""
    w, h = im.size

    if name in ('card_class', 'card_class_hi', 'card_class_locked'):
        return [68, 60, 96, 60]

    if name in ('chip_filter', 'chip_filter_on'):
        left_cap, right_cap = measure_end_caps(im, w // 2, threshold=22.0, run=10)
        return [round(h * 0.28), max(46, right_cap), round(h * 0.28), max(46, left_cap)]

    if name == 'tab_bar':
        return [58, 120, 30, 120]

    if name in ('btn_menu', 'btn_menu_down'):
        left_cap, right_cap = measure_end_caps(im, w // 2, threshold=24.0, run=10)
        return [round(h * 0.28), max(80, right_cap), round(h * 0.28), max(80, left_cap)]

    if name in ('spec_btn', 'spec_btn_on', 'spec_btn_locked'):
        # Plain horizontal slate middle sits around 60% across (to the right of the circular emblem)
        left_cap, right_cap = measure_end_caps(im, round(w * 0.60), threshold=24.0, run=12)
        return [42, max(64, right_cap), 42, max(210, left_cap)]

    return [16, 16, 16, 16]


def render_9slice(im: Image.Image, sl: list[int], target_w: int, target_h: int) -> Image.Image:
    top, right, bottom, left = sl
    sw, sh = im.size
    left = min(left, sw // 2 - 1)
    right = min(right, sw // 2 - 1)
    top = min(top, sh // 2 - 1)
    bottom = min(bottom, sh // 2 - 1)

    mid_dw = max(1, target_w - left - right)
    mid_dh = max(1, target_h - top - bottom)

    out = Image.new('RGBA', (target_w, target_h), (0, 0, 0, 0))

    out.paste(im.crop((0, 0, left, top)), (0, 0))
    out.paste(im.crop((sw - right, 0, sw, top)), (target_w - right, 0))
    out.paste(im.crop((0, sh - bottom, left, sh)), (0, target_h - bottom))
    out.paste(im.crop((sw - right, sh - bottom, sw, sh)), (target_w - right, target_h - bottom))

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

    if mid_dw > 0 and mid_dh > 0:
        center = im.crop((left, top, sw - right, sh - bottom)).resize((mid_dw, mid_dh), Image.Resampling.BILINEAR)
        out.paste(center, (left, top))

    return out


def main() -> None:
    OUT_MENU.mkdir(parents=True, exist_ok=True)
    OUT_ICONS.mkdir(parents=True, exist_ok=True)

    manifest: dict[str, dict] = {}
    menu_pieces: dict[str, Image.Image] = {}
    icon_pieces: dict[str, Image.Image] = {}

    nine_slice_order = [
        'card_class', 'card_class_hi', 'card_class_locked',
        'chip_filter', 'chip_filter_on',
        'tab_bar',
        'btn_menu', 'btn_menu_down',
        'spec_btn', 'spec_btn_on', 'spec_btn_locked',
    ]
    nine_slice_set = set(nine_slice_order)

    menu_layouts: list[tuple[str, list[list[str]]]] = [
        ('sheet_a.png', [
            ['card_class', 'card_class_hi', 'card_class_locked'],
            ['thumb_frame', 'thumb_frame_hi', 'thumb_frame_locked', 'arrow_left', 'arrow_right'],
            ['badge_new', 'badge_locked', 'badge_owned'],
        ]),
        ('sheet_b.png', [
            ['chip_filter', 'chip_filter_on'],
            ['tab_bar'],
            ['tab_btn', 'tab_btn_on'],
            ['btn_menu', 'btn_menu_down'],
        ]),
        ('sheet_c.png', [
            ['node_small', 'node_small_on', 'node_small_locked'],
            ['node_big', 'node_big_on', 'node_big_locked'],
            ['link_off', 'link_on'],
        ]),
        ('sheet_e.png', [
            ['spec_btn'],
            ['spec_btn_on'],
            ['spec_btn_locked'],
        ]),
    ]

    for fname, layout in menu_layouts:
        for name, cell in slice_by_bands(SRC / fname, layout):
            cut = trim_and_pad(key_magenta(cell), pad=2)
            cut.save(OUT_MENU / f'{name}.png', optimize=True)
            menu_pieces[name] = cut
            entry: dict = {'w': cut.width, 'h': cut.height}
            if name in nine_slice_set:
                entry['slice'] = measure_slice(cut, name)
            manifest[name] = entry

    spec_layout = [
        ['spec_arms', 'spec_fury', 'spec_protection'],
        ['spec_pyromancy', 'spec_cryomancy', 'spec_arcanist'],
        ['spec_vindication', 'spec_sentinel', 'spec_inquisition'],
    ]
    for name, cell in slice_by_bands(SRC / 'sheet_d.png', spec_layout):
        cut = trim_and_pad(key_magenta(cell), pad=2)
        icon = center_resize_square(cut, 96)
        icon.save(OUT_ICONS / f'{name}.png', optimize=True)
        icon_pieces[name] = icon

    with open(OUT_MENU / 'menu_manifest.json', 'w') as f:
        json.dump(manifest, f, indent=2)
    print(f'Saved {len(menu_pieces)} menu assets, {len(icon_pieces)} spec emblems, and menu_manifest.json')

    # Build art/menu/preview.png (kept out of public/)
    preview_w = 2200
    pad = 24
    y = pad
    x = pad
    row_h = 0
    natural_pos: list[tuple[str, int, int, Image.Image]] = []

    all_pieces = list(menu_pieces.items()) + list(icon_pieces.items())
    for name, im in all_pieces:
        if x + im.width + pad > preview_w:
            x = pad
            y += row_h + pad
            row_h = 0
        natural_pos.append((name, x, y, im))
        x += im.width + pad
        row_h = max(row_h, im.height)
    y += row_h + pad * 2

    stretched_pos: list[tuple[str, int, int, Image.Image]] = []
    for name in nine_slice_order:
        im = menu_pieces[name]
        sl = manifest[name]['slice']
        tw = min(preview_w - pad * 2, im.width * 2)
        stretched = render_9slice(im, sl, tw, im.height)
        stretched_pos.append((f'{name} (2x, slice={sl})', pad, y, stretched))
        y += stretched.height + pad

    preview = Image.new('RGB', (preview_w, y), (30, 32, 38))
    draw = ImageDraw.Draw(preview)
    for name, px, py, disp in natural_pos:
        preview.paste(disp, (px, py), disp)
        draw.text((px, py - 14), name, fill=(180, 185, 195))
    for label, px, py, disp in stretched_pos:
        preview.paste(disp, (px, py), disp)
        draw.text((px, py - 14), label, fill=(220, 195, 130))

    preview.save(SRC / 'preview.png', optimize=True)
    print(f'Saved art/menu/preview.png ({preview.size})')


if __name__ == '__main__':
    main()
