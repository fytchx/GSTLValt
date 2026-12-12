#!/usr/bin/env python3
"""Cut class animation strips from art/anim/<cls>/ into art/frames2/ (Pillow only, no numpy/scipy).

Usage:
  python3 scripts/art/cut_anim.py warrior
"""

import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ANIM_ROOT = ROOT / 'art' / 'anim'
FR2 = ROOT / 'art' / 'frames2'


def is_magenta(r: int, g: int, b: int) -> bool:
    return r > 170 and b > 170 and g < 120 and (r - g) > 75 and (b - g) > 75


def key_magenta_hard(im: Image.Image) -> Image.Image:
    im = im.convert('RGBA')
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if is_magenta(r, g, b):
                px[x, y] = (0, 0, 0, 0)
            else:
                if r > 120 and b > 120 and g < min(r, b) - 35:
                    cap = g + 20
                    px[x, y] = (min(r, cap), g, min(b, cap), 255)
                else:
                    px[x, y] = (r, g, b, 255)
    return im


def make_contact_sheet(cls: str, anim_frames: dict[str, list[Image.Image]], cell: int, out_path: Path) -> None:
    scale = 4
    sc = cell * scale
    label_w = 140
    max_cols = max(len(frames) for frames in anim_frames.values())
    rows = len(anim_frames)
    W = label_w + max_cols * sc
    H = rows * sc
    sheet = Image.new('RGBA', (W, H), (17, 19, 24, 255))
    draw = ImageDraw.Draw(sheet)

    for r_idx, (anim_name, frames) in enumerate(anim_frames.items()):
        y0 = r_idx * sc
        draw.line([(0, y0), (W, y0)], fill=(46, 49, 56, 255), width=1)
        draw.text((12, y0 + sc // 2 - 6), f'{anim_name} ({len(frames)})', fill=(236, 227, 207, 255))
        for c_idx, fr in enumerate(frames):
            x0 = label_w + c_idx * sc
            up = fr.resize((sc, sc), Image.NEAREST)
            sheet.paste(up, (x0, y0), up)

    sheet.save(out_path, 'PNG', optimize=True)


def cut_class(cls: str) -> None:
    cls_dir = ANIM_ROOT / cls
    manifest_path = cls_dir / 'anim.json'
    if not manifest_path.exists():
        raise FileNotFoundError(f'Missing {manifest_path}')

    spec = json.loads(manifest_path.read_text())
    cell = int(spec.get('cell', 96))
    ref = int(spec.get('ref', 64))
    anims_spec: dict[str, dict] = spec['anims']

    FR2.mkdir(parents=True, exist_ok=True)
    # Remove any stale frames for this class
    for old in FR2.glob(f'{cls}_*.png'):
        old.unlink()

    cls_anims: dict[str, list[str]] = {}
    contact_frames: dict[str, list[Image.Image]] = {}

    for anim_name, meta in anims_spec.items():
        strip_path = cls_dir / f'{anim_name}.png'
        if not strip_path.exists():
            raise FileNotFoundError(f'Missing strip {strip_path}')
        strip = Image.open(strip_path).convert('RGBA')
        n_frames = int(meta['frames'])
        files: list[str] = []
        frames_list: list[Image.Image] = []
        for k in range(n_frames):
            x0 = k * cell
            frame = strip.crop((x0, 0, x0 + cell, cell))
            keyed = key_magenta_hard(frame)
            fname = f'{cls}_{anim_name}_{k}.png'
            keyed.save(FR2 / fname, 'PNG', optimize=True)
            files.append(fname)
            frames_list.append(keyed)
        cls_anims[anim_name] = files
        contact_frames[anim_name] = frames_list

    pack_path = FR2 / 'pack.json'
    pack = json.loads(pack_path.read_text()) if pack_path.exists() else {}
    pack.setdefault('anims', {})[cls] = cls_anims
    pack.setdefault('ref', {})[cls] = ref
    pack_path.write_text(json.dumps(pack, indent=2) + '\n')

    contact_path = cls_dir / 'contact_sheet.png'
    make_contact_sheet(cls, contact_frames, cell, contact_path)
    print(f'Cut {cls}: {sum(len(v) for v in cls_anims.values())} frames -> {FR2}, contact sheet -> {contact_path}')


def main() -> None:
    targets = sys.argv[1:] or ['warrior']
    for cls in targets:
        cut_class(cls)


if __name__ == '__main__':
    main()
