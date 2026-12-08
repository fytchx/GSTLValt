"""Cut AI sprite sheets (art/source/*.jpg, solid magenta/green background)
into clean frames: key out the background, split by connected blobs,
downscale to in-game size, hard alpha, small palette (kills JPEG noise).
Writes art/frames/<sheet>_<n>.png and a preview contact sheet.

Usage: python3 scripts/art/extract.py
Needs: pillow numpy scipy
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'art', 'source')
OUT = os.path.join(ROOT, 'art', 'frames')

# sheet -> (key colour, target height in world px for the tallest frame)
SHEETS = {
    'warrior': ((255, 0, 255), 44),
    'mage': ((255, 0, 255), 44),
    'thrall': ((255, 0, 255), 36),
    'stalker': ((255, 0, 255), 26),
    'hexer': ((255, 0, 255), 36),
    'warden': ((255, 0, 255), 84),
    'pickups': ((255, 0, 255), None),  # sized per item below
    'fx': ((0, 255, 0), 'fx'),  # white effect shapes, tinted in game
}


def key_mask(a, key):
    d = np.sqrt(((a - np.array(key, float)) ** 2).sum(-1))
    # magenta-ish hues (high R and B, low G) are background even when JPEG shifts them
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if key == (255, 0, 255):
        bgish = (r > 150) & (b > 150) & (g < 110) & (np.abs(r - b) < 90)
    else:
        bgish = (g > 150) & (r < 120) & (b < 120)
    return (d > 150) & ~bgish


def despill(a, key):
    a = a.copy()
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    if key == (255, 0, 255):
        lim = g + 40
        a[..., 0] = np.minimum(r, np.maximum(lim, r * 0.0 + np.minimum(r, b + 40)))
        a[..., 2] = np.minimum(b, np.maximum(lim, np.minimum(b, r + 40)))
    return a


def blobs(mask, min_area, grow=10):
    # merge nearby specks (sparks, weapon tips) into their sprite
    grown = ndimage.binary_dilation(mask, iterations=grow)
    lab, n = ndimage.label(grown)
    boxes = ndimage.find_objects(lab)
    out = []
    for i, sl in enumerate(boxes):
        if sl is None:
            continue
        sub = mask[sl] & (lab[sl] == i + 1)
        if sub.sum() < min_area:
            continue
        out.append(sl)
    # reading order: rows (by centre y bands), then x
    out.sort(key=lambda s: (round(((s[0].start + s[0].stop) / 2) / 120), s[1].start))
    return out


def shrink(rgb, alpha, scale):
    h, w = alpha.shape
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    im = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')
    # premultiply-ish: box filter on colour where alpha, then hard alpha
    small = im.resize((nw, nh), Image.BOX)
    arr = np.asarray(small).astype(float)
    al = arr[..., 3] > 110
    col = arr[..., :3]
    q = Image.fromarray(col.astype(np.uint8), 'RGB').quantize(colors=20, method=Image.Quantize.MEDIANCUT).convert('RGB')
    col = np.asarray(q)
    return np.dstack([col, al * 255]).astype(np.uint8)


def main():
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    previews = []
    for name, (key, target_h) in SHEETS.items():
        a = np.asarray(Image.open(os.path.join(SRC, name + '.jpg')).convert('RGB')).astype(float)
        mask = key_mask(a, key)
        mask = ndimage.binary_opening(mask, iterations=1)
        a = despill(a, key)
        if target_h == 'fx':
            # fixed 3 x 5 layout (fragmented shapes confuse blob finding)
            xs = [(150, 480), (480, 900), (900, 1300)]
            ys = [(0, 175), (175, 355), (355, 490), (490, 620), (620, 768)]
            sls = []
            for (y0, y1) in ys:
                for (x0, x1) in xs:
                    yy, xx = np.nonzero(mask[y0:y1, x0:x1])
                    sls.append((slice(int(y0 + yy.min()), int(y0 + yy.max() + 1)), slice(int(x0 + xx.min()), int(x0 + xx.max() + 1))))
        else:
            sls = blobs(mask, 1500)
        if not sls:
            print('no sprites in', name)
            continue
        # one scale per sheet so frames match (tallest frame -> target)
        tallest = max(s[0].stop - s[0].start for s in sls[:4]) if target_h != 'fx' else 1
        frames = []
        for idx, sl in enumerate(sls):
            # shave 2 source px of edge: that rim is JPEG magenta bleed
            sub_mask = mask[sl] if target_h == 'fx' else ndimage.binary_erosion(mask[sl], iterations=1)
            sub = a[sl]
            if target_h == 'fx':
                scale = 0.4
            elif target_h is None:
                th = 22 if idx < 4 else 0  # pickups: small row only
                if th == 0:
                    continue
                scale = th / (sl[0].stop - sl[0].start) * 0.9
            else:
                scale = target_h / tallest
            if target_h == 'fx':
                # pure white shapes: just alpha, no palette work
                im = Image.fromarray((sub_mask * 255).astype(np.uint8), 'L')
                al = np.asarray(im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.BOX)) > 100
                px = np.dstack([np.full(al.shape + (3,), 255, np.uint8), (al * 255).astype(np.uint8)])
            else:
                px = shrink(sub, sub_mask.astype(float), scale)
            fn = f'{name}_{idx}.png'
            Image.fromarray(px, 'RGBA').save(os.path.join(OUT, fn))
            frames.append({'file': fn, 'w': px.shape[1], 'h': px.shape[0], 'src': [sl[1].start, sl[0].start, sl[1].stop - sl[1].start, sl[0].stop - sl[0].start]})
            previews.append(px)
        meta[name] = frames
        print(name, len(frames), [f"{f['w']}x{f['h']}" for f in frames])
    json.dump(meta, open(os.path.join(OUT, 'frames.json'), 'w'), indent=1)
    # contact sheet at 4x for eyeballing
    W = sum(p.shape[1] + 4 for p in previews)
    H = max(p.shape[0] for p in previews)
    sheet = Image.new('RGBA', (W, H), (40, 60, 70, 255))
    x = 0
    for p in previews:
        sheet.alpha_composite(Image.fromarray(p, 'RGBA'), (x, H - p.shape[0]))
        x += p.shape[1] + 4
    sheet.resize((W * 4, H * 4), Image.NEAREST).save(os.path.join(OUT, '_preview.png'))


if __name__ == '__main__':
    main()
