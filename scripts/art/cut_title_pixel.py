#!/usr/bin/env python3
"""Cut high-detail pixel-art title screen background, logo, and Play button into public/assets/title-pixel/ (Pillow only)."""

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'title_pixel'
OUT = ROOT / 'public' / 'assets' / 'title-pixel'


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


def downscale_width(im: Image.Image, target_w: int) -> Image.Image:
    w, h = im.size
    if w <= target_w:
        return im
    target_h = max(1, round(h * (target_w / w)))
    return im.resize((target_w, target_h), Image.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    bg = Image.open(SRC / 'bg_spire_hq.jpg').convert('RGB')
    bg.save(OUT / 'bg_spire.webp', 'WEBP', quality=92, method=6)
    old_bg = OUT / 'bg_dungeon.webp'
    if old_bg.exists():
        old_bg.unlink()

    logo = trim_alpha(key_magenta(Image.open(SRC / 'logo_hq.jpg')))
    logo = downscale_width(logo, 720)
    logo.save(OUT / 'logo.png', 'PNG', optimize=True)

    btn = trim_alpha(key_magenta(Image.open(SRC / 'btn_play_hq.jpg')))
    btn = downscale_width(btn, 640)
    btn.save(OUT / 'btn_play.png', 'PNG', optimize=True)

    print('Saved:', bg.size, logo.size, btn.size, 'to', OUT)


if __name__ == '__main__':
    main()
