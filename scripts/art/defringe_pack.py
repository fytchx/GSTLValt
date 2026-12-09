"""Remove the magenta halo left around the UI pack cutouts.

Usage: python3 scripts/art/defringe_pack.py [--check] [root]
Default root: public/assets/ui-pack. Pixels that are visible and clearly
magenta-tinted (red and blue high, green low) are made transparent when they
sit on the alpha edge, and desaturated toward their neighbours' tone
otherwise. Safe to re-run: a clean image is left untouched.
"""
import glob
import os
import sys

import numpy as np
from PIL import Image


def pink_mask(a):
    r, g, b, al = (a[..., i].astype(int) for i in range(4))
    return (al > 0) & (r > 110) & (b > 90) & (g < 0.62 * np.minimum(r, b))


def edge_mask(al):
    t = al < 128
    e = np.zeros_like(t)
    e[1:, :] |= t[:-1, :]
    e[:-1, :] |= t[1:, :]
    e[:, 1:] |= t[:, :-1]
    e[:, :-1] |= t[:, 1:]
    return e


def clean(path):
    im = Image.open(path).convert('RGBA')
    a = np.array(im)
    total = 0
    for _ in range(3):  # peel up to three pixels of halo
        pink = pink_mask(a)
        edge = pink & edge_mask(a[..., 3])
        if not edge.any():
            break
        a[edge, 3] = 0
        total += int(edge.sum())
    # spill: the 2px band next to transparency carries a magenta cast
    band = edge_mask(a[..., 3])
    band |= edge_mask(np.where(band, 0, a[..., 3]).astype(np.uint8))
    band &= a[..., 3] > 0
    r, g, b = (a[..., i].astype(int) for i in range(3))
    spill = band & (b > g + 6) & (r > g + 6)
    if spill.any():
        a[..., 2] = np.where(spill, np.minimum(b, g + 4), b)
        a[..., 0] = np.where(spill, np.minimum(r, (g * 1.25 + 8).astype(int)), r)
        a[..., 3] = np.where(spill & (a[..., 3] < 250), (a[..., 3] * 0.7).astype(np.uint8), a[..., 3])
        total += int(spill.sum())
    if total:
        Image.fromarray(a).save(path)
    return total


def main():
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    check = '--check' in sys.argv
    root = args[0] if args else 'public/assets/ui-pack'
    bad = 0
    for p in sorted(glob.glob(os.path.join(root, '**/*.png'), recursive=True)):
        if check:
            a = np.array(Image.open(p).convert('RGBA')).astype(int)
            bd = edge_mask(a[..., 3]) & (a[..., 3] > 0)
            n = int((bd & (a[..., 2] > a[..., 1] + 6) & (a[..., 0] > a[..., 1] + 6)).sum())
        else:
            n = clean(p)
        if n:
            bad += 1
            print(f'{p}: {n} px')
    print(f'{bad} files {"tinted" if check else "cleaned"}')


if __name__ == '__main__':
    main()
