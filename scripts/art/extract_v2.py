"""Art v2 (Flow, PoE-meets-pixel) -> clean frames.

Reads art/v2/*.jpg (one sheet per file, solid magenta background), finds
each sprite, scales every sheet of one character so its STANDING reference
frame is REF art px tall (so walk, poses and deaths line up), keys out the
background, hard alpha, small palette. Writes art/frames/<char>_<anim>_<k>.png
and art/frames/v2.json (anims + reference heights) for pack.py.

Usage: python3 scripts/art/extract_v2.py && python3 scripts/art/pack.py
Needs: pillow numpy scipy
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract import key_mask, despill, blobs, shrink  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'art', 'v2')
OUT = os.path.join(ROOT, 'art', 'frames')
KEY = (255, 0, 255)

# character -> art px height of its standing reference frame
REF = {'weapon': 34, 'warrior': 56, 'mage': 56, 'paladin': 60, 'thrall': 46, 'stalker': 30, 'hexer': 46, 'warden': 84}

# sheet file -> character, reference frame index (standing pose), optional
# fixed column split (sprites that touch), blob splits {blob: n}, anims
SHEETS = {
    # empty-handed walk (the weapon is an overlay drawn in code, see renderer WEAPON_HOLDERS)
    'warrior_walk_empty': dict(char='warrior', ref=0, cols=4, anims={'walk': [0, 1, 2, 3]}),
    # 8 weapon sprites, head up; scaled so the first (war hammer) is REF['weapon'] art px tall
    'weapons': dict(char='weapon', ref=0, anims={f'w{i}': [i] for i in range(8)}),
    'warrior_poses': dict(char='warrior', ref=2, anims={'windup': [0], 'attack': [1], 'cleave': [2, 3], 'spin': [4], 'shout': [5]}),
    'warrior_death': dict(char='warrior', ref=0, anims={'charge': [0], 'death': [1, 2]}),
    'mage_walk': dict(char='mage', ref=1, anims={'walk': [0, 1, 2, 3]}),
    'mage_poses': dict(char='mage', ref=0, anims={'windup': [0], 'attack': [1], 'cast': [2], 'hit': [3], 'death': [4, 5]}),
    'paladin_walk': dict(char='paladin', ref=1, anims={'walk': [0, 1, 2, 3]}),
    'paladin_poses': dict(char='paladin', ref=2, anims={'windup': [0], 'attack': [1], 'cleave': [2, 3], 'spin': [4], 'shout': [5]}),
    'paladin_death': dict(char='paladin', ref=0, anims={'charge': [0], 'death': [1, 2]}),
    'thrall': dict(char='thrall', ref=1, anims={'walk': [0, 1, 2, 3], 'death': [4, 5]}),
    'stalker': dict(char='stalker', ref=0, anims={'walk': [0, 1, 2, 3], 'death': [4, 5]}),
    'hexer': dict(char='hexer', ref=0, anims={'walk': [0, 1, 2, 3], 'windup': [4], 'attack': [5], 'death': [6, 7]}),
    'warden': dict(char='warden', ref=0, split={4: 3}, anims={'walk': [0, 1, 2, 3], 'windup': [4], 'attack': [5, 6], 'death': [7]}),
}

# floor tiles and props: one fixed scale (source px -> world px)
FLOOR_TILE = 64
PROP_SCALE = 0.19


def trim(mask, sl):
    yy, xx = np.nonzero(mask[sl])
    if len(yy) == 0:
        return None
    return (slice(sl[0].start + int(yy.min()), sl[0].start + int(yy.max()) + 1),
            slice(sl[1].start + int(xx.min()), sl[1].start + int(xx.max()) + 1))


def find(a, cfg):
    mask = ndimage.binary_opening(key_mask(a, KEY), iterations=1)
    H, W = mask.shape
    if cfg.get('cols'):
        n = cfg['cols']
        sls = [trim(mask, (slice(0, H), slice(W * i // n, W * (i + 1) // n))) for i in range(n)]
    else:
        sls = blobs(mask, 1500, grow=6)
        for bi, n in sorted(cfg.get('split', {}).items(), reverse=True):
            s = sls[bi]
            w = s[1].stop - s[1].start
            parts = [trim(mask, (s[0], slice(s[1].start + w * i // n, s[1].start + w * (i + 1) // n))) for i in range(n)]
            sls[bi:bi + 1] = parts
    return mask, [s for s in sls if s is not None]


def cut(a, mask, sl, scale):
    sub_mask = ndimage.binary_erosion(mask[sl], iterations=1)
    # drop specks (a neighbour's weapon tip, sparks) under 3% of the main body
    lab, n = ndimage.label(ndimage.binary_dilation(sub_mask, iterations=4))
    if n > 1:
        sizes = ndimage.sum(sub_mask, lab, range(1, n + 1))
        keep = [i + 1 for i, v in enumerate(sizes) if v >= sizes.max() * 0.03]
        sub_mask &= np.isin(lab, keep)
    return shrink(a[sl], sub_mask.astype(float), scale)


def main():
    os.makedirs(OUT, exist_ok=True)
    meta = {'anims': {}, 'ref': REF, 'props': []}
    for name, cfg in SHEETS.items():
        a = np.asarray(Image.open(os.path.join(SRC, name + '.jpg')).convert('RGB')).astype(float)
        mask, sls = find(a, cfg)
        a = despill(a, KEY)
        rs = sls[cfg['ref']]
        scale = REF[cfg['char']] / (rs[0].stop - rs[0].start)
        anims = meta['anims'].setdefault(cfg['char'], {})
        for anim, idxs in cfg['anims'].items():
            files = []
            for k, i in enumerate(idxs):
                px = cut(a, mask, sls[i], scale)
                fn = f"{cfg['char']}_{anim}_{k}.png"
                Image.fromarray(px, 'RGBA').save(os.path.join(OUT, fn))
                files.append(fn)
            anims[anim] = files
        print(name, len(sls), 'sprites, scale %.3f' % scale)
    # floor tiles (4 x 3 grid, magenta gaps)
    a = np.asarray(Image.open(os.path.join(SRC, 'floor.jpg')).convert('RGB'))
    mask, sls = find(a.astype(float), {})
    tiles = []
    for i, s in enumerate(sls[:12]):
        # inset 7 px: the rim carries the magenta frame + JPEG bleed
        t = Image.fromarray(a[s[0].start + 7:s[0].stop - 7, s[1].start + 7:s[1].stop - 7])
        t = t.resize((FLOOR_TILE, FLOOR_TILE), Image.BOX).quantize(colors=24, method=Image.Quantize.MEDIANCUT).convert('RGBA')
        fn = f'floor2_{i}.png'
        t.save(os.path.join(OUT, fn))
        tiles.append(fn)
    meta['floor'] = tiles
    # props
    a = np.asarray(Image.open(os.path.join(SRC, 'props.jpg')).convert('RGB')).astype(float)
    mask, sls = find(a, {})
    a = despill(a, KEY)
    for i, s in enumerate(sls):
        px = cut(a, mask, s, PROP_SCALE)
        if px.shape[0] < 8 or px.shape[1] < 8:
            continue
        fn = f'prop_{i}.png'
        Image.fromarray(px, 'RGBA').save(os.path.join(OUT, fn))
        meta['props'].append(fn)
    json.dump(meta, open(os.path.join(OUT, 'v2.json'), 'w'), indent=1)
    print('floor', len(tiles), 'props', len(meta['props']))


if __name__ == '__main__':
    main()
