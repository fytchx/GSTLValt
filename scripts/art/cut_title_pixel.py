#!/usr/bin/env python3
"""Cut pixel-art title screen background, logo, and Play button into public/assets/title-pixel/ (Pillow only)."""

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'title_pixel'
OUT = ROOT / 'public' / 'assets' / 'title-pixel'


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
                cap = g + 20
                px[x, y] = (min(r, cap), g, min(b, cap), a)
    return im


def trim_alpha(im: Image.Image) -> Image.Image:
    bbox = im.getbbox()
    return im.crop(bbox) if bbox else im


def downscale_width(im: Image.Image, target_w: int) -> Image.Image:
    w, h = im.size
    target_h = max(1, round(h * (target_w / w)))
    return im.resize((target_w, target_h), Image.NEAREST)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    bg = Image.open(SRC / 'bg_spire_raw.jpg').convert('RGB')
    bg_px = downscale_width(bg, 378)
    bg_px.save(OUT / 'bg_spire.webp', 'WEBP', lossless=True)
    old_bg = OUT / 'bg_dungeon.webp'
    if old_bg.exists():
        old_bg.unlink()

    sheet = Image.open(SRC / 'logo_play_sheet.jpg').convert('RGBA')
    sw, sh = sheet.size
    px = sheet.load()
    best_y, best_cnt = sh // 2, -1
    for y in range(int(sh * 0.42), int(sh * 0.65)):
        cnt = sum(1 for x in range(0, sw, 4) if is_magenta(*px[x, y][:3]))
        if cnt > best_cnt:
            best_cnt = cnt
            best_y = y

    logo = trim_alpha(key_magenta(sheet.crop((0, 0, sw, best_y))))
    logo = downscale_width(logo, 320)
    logo.save(OUT / 'logo.png', 'PNG', optimize=True)

    btn = trim_alpha(key_magenta(sheet.crop((0, best_y, sw, sh))))
    btn = downscale_width(btn, 240)
    btn.save(OUT / 'btn_play.png', 'PNG', optimize=True)

    print('Saved:', bg_px.size, logo.size, btn.size, 'to', OUT)


if __name__ == '__main__':
    main()
