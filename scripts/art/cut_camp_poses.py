#!/usr/bin/env python3
"""
Cut, key, scale/pad, and export Dreadspire campfire hero poses + spec button art (Pillow only, no numpy).

Inputs (art/camp/):
  - warrior_src.png, mage_src.png, paladin_src.png
  - spec_sheet.png (3x3 grid on #FF00FF)

Outputs:
  - public/assets/heroes/{warrior,mage,paladin}_camp.webp (lossless webp, 900px tall, feet 30px from bottom)
  - src/survivors/ui/icons/specart_<name>.webp (quality 90, 360x150)
  - art/camp/preview.png (heroes side by side + 3x3 spec panels on dark grey)
"""

from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'camp'
OUT_HEROES = ROOT / 'public' / 'assets' / 'heroes'
OUT_ICONS = ROOT / 'src' / 'survivors' / 'ui' / 'icons'


def is_magenta(r: int, g: int, b: int) -> bool:
    mag = (r if r < b else b) - g
    return mag > 60 and r > 140 and b > 140 and abs(r - b) < 65


def find_bands(im: Image.Image, axis: int = 0, min_px: int = 8) -> list[tuple[int, int]]:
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


def slice_grid_bands(path: Path, row_layout: list[list[str]]) -> list[tuple[str, Image.Image]]:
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


def key_magenta(cell: Image.Image, flood_only: bool = False) -> Image.Image:
    """
    Key out #FF00FF magenta (tolerance ~60) using connected-component flood fill
    from the borders (plus large >=25px enclosed holes when flood_only=False)
    and 2px edge decontamination so interior violet highlights stay intact.
    """
    w, h = cell.size
    px = cell.load()

    cand = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if is_magenta(r, g, b):
                cand[y][x] = True

    bg = [[False] * w for _ in range(h)]
    visited = [[False] * w for _ in range(h)]

    def bfs(sx: int, sy: int) -> list[tuple[int, int]]:
        q = deque([(sx, sy)])
        visited[sy][sx] = True
        comp: list[tuple[int, int]] = []
        touches_border = False
        while q:
            cx, cy = q.popleft()
            comp.append((cx, cy))
            if cx == 0 or cy == 0 or cx == w - 1 or cy == h - 1:
                touches_border = True
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx] and cand[ny][nx]:
                    visited[ny][nx] = True
                    q.append((nx, ny))
        if touches_border or (not flood_only and len(comp) >= 25):
            for cx, cy in comp:
                bg[cy][cx] = True
        return comp

    for y in range(h):
        for x in range(w):
            if cand[y][x] and not visited[y][x]:
                if not flood_only or x == 0 or y == 0 or x == w - 1 or y == h - 1:
                    bfs(x, y)

    # Mark pixels within 2px of bg as edge fringe
    edge = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if bg[y][x]:
                continue
            found = False
            for dy in range(-4, 5):
                ny = y + dy
                if 0 <= ny < h:
                    for dx in range(-4, 5):
                        nx = x + dx
                        if 0 <= nx < w and bg[ny][nx]:
                            found = True
                            break
                if found:
                    break
            edge[y][x] = found

    out: list[tuple[int, int, int, int]] = []
    for y in range(h):
        for x in range(w):
            if bg[y][x]:
                out.append((0, 0, 0, 0))
                continue
            r, g, b = px[x, y]
            if not edge[y][x]:
                out.append((r, g, b, 255))
                continue

            min_rb = r if r < b else b
            mag_strength = min_rb - g
            rb_diff = abs(r - b)

            if (mag_strength > 10 and r > g + 8 and b > g + 8 and rb_diff < 80) or (r > 180 and b > g + 25 and b > 100):
                est_bg = min(1.0, (mag_strength / 170.0) if rb_diff < 80 else ((b - g * 0.4) / 210.0))
                alpha_f = 1.0 - est_bg
                if alpha_f < 0.04:
                    out.append((0, 0, 0, 0))
                    continue
                inv_a = 1.0 - alpha_f
                fr = max(0.0, min(255.0, (r - 255.0 * inv_a) / alpha_f))
                fg = max(0.0, min(255.0, g / alpha_f))
                fb = max(0.0, min(255.0, (b - 255.0 * inv_a) / alpha_f))

                spill = max(0.0, min(fr, fb) - fg * 1.05)
                fr_i = max(0, min(255, round(fr - spill)))
                fg_i = max(0, min(255, round(fg)))
                fb_i = max(0, min(255, round(fb - spill)))
                a_i = max(1, min(255, round(alpha_f * 255.0)))
                out.append((fr_i, fg_i, fb_i, a_i))
            else:
                out.append((r, g, b, 255))

    rgba = Image.new('RGBA', (w, h))
    rgba.putdata(out)
    return rgba


def clean_warm_magenta_sparks(rgba: Image.Image) -> Image.Image:
    px = rgba.load()
    w, h = rgba.size
    out = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 170 and b > g + 20 and b > 95:
                est_bg = min(1.0, (b - g * 0.35) / 215.0)
                alpha_f = (a / 255.0) * (1.0 - est_bg)
                if alpha_f < 0.05:
                    out.append((0, 0, 0, 0))
                    continue
                inv = 1.0 - (1.0 - est_bg)
                fr = max(0, min(255, round((r - 255.0 * est_bg) / max(0.05, inv))))
                fg = max(0, min(255, round(g / max(0.05, inv))))
                fb = max(0, min(round(fg * 0.45), round((b - 255.0 * est_bg) / max(0.05, inv))))
                out.append((fr, fg, fb, max(1, min(255, round(alpha_f * 255.0)))))
            else:
                out.append((r, g, b, a))
    res = Image.new('RGBA', (w, h))
    res.putdata(out)
    return res


def process_hero(name: str) -> Image.Image:
    im = Image.open(SRC / f'{name}_src.png').convert('RGB')
    rgba = key_magenta(im, flood_only=False)
    if name == 'paladin':
        rgba = clean_warm_magenta_sparks(rgba)
    bbox = rgba.getbbox()
    if not bbox:
        raise RuntimeError(f'{name}_src.png has empty alpha bbox')
    cropped = rgba.crop(bbox)

    target_h = 900
    scaled_w = max(1, round(cropped.width * (target_h / float(cropped.height))))
    scaled = cropped.resize((scaled_w, target_h), Image.Resampling.NEAREST)

    canvas_w = max(720, scaled_w)
    canvas_h = 960
    canvas = Image.new('RGBA', (canvas_w, canvas_h), (0, 0, 0, 0))
    paste_x = (canvas_w - scaled_w) // 2
    paste_y = canvas_h - 30 - target_h  # feet 30px above bottom edge
    canvas.paste(scaled, (paste_x, paste_y))

    out_path = OUT_HEROES / f'{name}_camp.webp'
    canvas.save(out_path, format='WEBP', lossless=True)
    print(f'Saved {out_path.relative_to(ROOT)}: {canvas.size}')
    return canvas


def main() -> None:
    OUT_HEROES.mkdir(parents=True, exist_ok=True)
    OUT_ICONS.mkdir(parents=True, exist_ok=True)

    heroes: dict[str, Image.Image] = {}
    for hero in ['warrior', 'mage', 'paladin']:
        heroes[hero] = process_hero(hero)

    spec_layout = [
        ['specart_arms', 'specart_fury', 'specart_protection'],
        ['specart_pyromancy', 'specart_cryomancy', 'specart_arcanist'],
        ['specart_vindication', 'specart_sentinel', 'specart_inquisition'],
    ]
    panels: list[tuple[str, Image.Image]] = []
    for name, cell in slice_grid_bands(SRC / 'spec_sheet.png', spec_layout):
        rgba = key_magenta(cell, flood_only=True)
        bbox = rgba.getbbox()
        cropped = rgba.crop(bbox) if bbox else rgba
        resized = cropped.resize((360, 150), Image.Resampling.LANCZOS)
        out_path = OUT_ICONS / f'{name}.webp'
        resized.save(out_path, format='WEBP', quality=90)
        panels.append((name, resized))
    print(f'Saved {len(panels)} spec panels to {OUT_ICONS.relative_to(ROOT)}')

    # Build art/camp/preview.png: 3 heroes side by side + 3x3 spec panels on dark grey
    pad = 24
    heroes_w = sum(h.width for h in heroes.values()) + pad * 4
    grid_w = 3 * 360 + pad * 4
    prev_w = max(heroes_w, grid_w)
    heroes_h = max(h.height for h in heroes.values())
    grid_h = 3 * (150 + pad) + pad
    prev_h = pad + 20 + heroes_h + pad * 2 + grid_h

    preview = Image.new('RGB', (prev_w, prev_h), (34, 36, 42))
    draw = ImageDraw.Draw(preview)

    hx = (prev_w - (sum(h.width for h in heroes.values()) + pad * 2)) // 2
    hy = pad + 20
    for name, him in heroes.items():
        preview.paste(him, (hx, hy), him)
        draw.text((hx + 8, hy - 16), f'{name}_camp ({him.width}x{him.height})', fill=(200, 205, 215))
        hx += him.width + pad

    gx0 = (prev_w - (3 * 360 + pad * 2)) // 2
    gy0 = hy + heroes_h + pad * 2
    for idx, (name, pim) in enumerate(panels):
        r, c = divmod(idx, 3)
        px = gx0 + c * (360 + pad)
        py = gy0 + r * (150 + pad)
        preview.paste(pim, (px, py), pim)
        draw.text((px, py - 15), name, fill=(220, 195, 130))

    preview.save(SRC / 'preview.png', optimize=True)
    print(f'Saved art/camp/preview.png ({preview.size})')


if __name__ == '__main__':
    main()
