#!/usr/bin/env python3
"""Cut pixel-art UI frames, buttons, and tab icons into public/assets/ui-pixel/ (Pillow only)."""

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'ui_pixel'
OUT = ROOT / 'public' / 'assets' / 'ui-pixel'


def is_magenta(r: int, g: int, b: int) -> bool:
    return r > 170 and b > 170 and g < 120 and (r - g) > 75 and (b - g) > 75


def key_magenta(im: Image.Image) -> Image.Image:
    im = im.convert('RGBA')
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if is_magenta(r, g, b):
                px[x, y] = (0, 0, 0, 0)
            elif r > 120 and b > 120 and g < min(r, b) - 35:
                # Despill purple/magenta halo on edge pixels
                cap = g + 20
                px[x, y] = (min(r, cap), g, min(b, cap), a)
    return im


def trim_alpha(im: Image.Image) -> Image.Image:
    bbox = im.getbbox()
    return im.crop(bbox) if bbox else im


def downscale_nearest(im: Image.Image, target_w: int, target_h: int) -> Image.Image:
    return im.resize((target_w, target_h), Image.NEAREST)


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
    frames_im = Image.open(SRC / 'ui_frames_sheet.jpg').convert('RGBA')
    fw, fh = frames_im.size

    frame_crops = {
        'topbar_frame': (0, 0, fw, fh // 2, (240, 54), [14, 24, 14, 24]),
        'btn_tab_off': (0, fh // 2, fw // 2, fh, (110, 54), [14, 18, 14, 18]),
        'btn_tab_on': (fw // 2, fh // 2, fw, fh, (110, 54), [14, 18, 14, 18]),
    }

    manifest: dict[str, dict] = {}
    for name, (x0, y0, x1, y1, (tw, th), sl) in frame_crops.items():
        piece = trim_alpha(key_magenta(frames_im.crop((x0, y0, x1, y1))))
        piece = downscale_nearest(piece, tw, th)
        out_path = OUT / f'{name}.png'
        piece.save(out_path, 'PNG', optimize=True)
        manifest[name] = {
            'file': f'{name}.png',
            'size': [tw, th],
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

    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print(f'Wrote {len(manifest)} assets + manifest.json to {OUT}')


if __name__ == '__main__':
    main()
