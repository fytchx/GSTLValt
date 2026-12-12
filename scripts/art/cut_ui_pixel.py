#!/usr/bin/env python3
"""Cut obsidian-iron & cyan Ley-crystal UI frames, tab icons, and Campfire sanctum background into public/assets/ui-pixel/ (Pillow only)."""

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'ui_pixel'
OUT = ROOT / 'public' / 'assets' / 'ui-pixel'


def is_magenta(r: int, g: int, b: int) -> bool:
    return r > 165 and b > 165 and g < 125 and (r - g) > 70 and (b - g) > 70


def key_magenta(im: Image.Image) -> Image.Image:
    im = im.convert('RGBA')
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if is_magenta(r, g, b):
                px[x, y] = (0, 0, 0, 0)
            elif r > 115 and b > 115 and g < min(r, b) - 30:
                cap = g + 18
                px[x, y] = (min(r, cap), g, min(b, cap), a)
    return im


def trim_alpha(im: Image.Image) -> Image.Image:
    bbox = im.getbbox()
    return im.crop(bbox) if bbox else im


def find_horizontal_bands(im: Image.Image) -> list[tuple[int, int]]:
    px = im.load()
    w, h = im.size
    bands: list[tuple[int, int]] = []
    in_band = False
    start = 0
    for y in range(h):
        has_fg = any(not is_magenta(*px[x, y][:3]) for x in range(0, w, 4))
        if has_fg and not in_band:
            in_band = True
            start = y
        elif not has_fg and in_band:
            in_band = False
            if y - start > 24:
                bands.append((start, y))
    if in_band and h - start > 24:
        bands.append((start, h))
    return bands


def resize_width(im: Image.Image, target_w: int) -> Image.Image:
    w, h = im.size
    if w <= target_w:
        return im
    target_h = max(1, round(h * (target_w / w)))
    return im.resize((target_w, target_h), Image.LANCZOS)


def fit_square(im: Image.Image, size: int) -> Image.Image:
    w, h = im.size
    scale = min(size / w, size / h)
    nw = max(1, round(w * scale))
    nh = max(1, round(h * scale))
    resized = im.resize((nw, nh), Image.NEAREST)
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2))
    return canvas


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    frames_im = Image.open(SRC / 'obsidian_frames_sheet.jpg').convert('RGBA')
    fw, _ = frames_im.size
    bands = find_horizontal_bands(frames_im)
    assert len(bands) == 4, f'Expected 4 UI frame bands, found {len(bands)}: {bands}'

    specs = [
        ('topbar_frame', 480, [26, 44, 26, 44]),
        ('panel_frame', 520, [56, 56, 56, 56]),
        ('btn_tab_off', 360, [26, 42, 26, 42]),
        ('btn_tab_on', 360, [26, 42, 26, 42]),
    ]

    manifest: dict[str, dict] = {}
    for (name, target_w, sl), (y0, y1) in zip(specs, bands):
        piece = trim_alpha(key_magenta(frames_im.crop((0, max(0, y0 - 2), fw, y1 + 2))))
        piece = resize_width(piece, target_w)
        out_path = OUT / f'{name}.png'
        piece.save(out_path, 'PNG', optimize=True)
        manifest[name] = {
            'file': f'{name}.png',
            'size': list(piece.size),
            'slice': sl,
        }

    icons_im = Image.open(SRC / 'tab_icons_sheet.jpg').convert('RGBA')
    iw, ih = icons_im.size
    icon_crops = {
        'icon_gear': (0, 0, iw // 2, ih // 2),
        'icon_forge': (iw // 2, 0, iw, ih // 2),
        'icon_talents': (0, ih // 2, iw // 2, ih),
        'icon_seals': (iw // 2, ih // 2, iw, ih),
    }
    for name, box in icon_crops.items():
        piece = trim_alpha(key_magenta(icons_im.crop(box)))
        piece = fit_square(piece, 32)
        out_path = OUT / f'{name}.png'
        piece.save(out_path, 'PNG', optimize=True)
        manifest[name] = {
            'file': f'{name}.png',
            'size': [32, 32],
        }

    bg = Image.open(SRC / 'campfire_sanctum_raw.jpg').convert('RGB')
    bg.save(OUT / 'campfire_bg.webp', 'WEBP', quality=92, method=6)
    manifest['campfire_bg'] = {
        'file': 'campfire_bg.webp',
        'size': list(bg.size),
    }

    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print(f'Wrote {len(manifest)} assets + manifest.json to {OUT}')
    for k, v in manifest.items():
        print(' ', k, v['size'], v.get('slice', ''))


if __name__ == '__main__':
    main()
