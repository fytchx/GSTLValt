#!/usr/bin/env python3
"""Make the inside of frame sprites transparent so fills / icons / faces show
through. Clears the dark connected region(s) touching the frame's centre line.
Run after cut_ui.py: python3 scripts/art/hollow_frames.py
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

KIT = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'survivors', 'ui', 'kit')
FRAMES = ['iconFrame', 'portraitFrame', 'hpFrame', 'xpFrame', 'wingFrame', 'wingFrameThin']

for name in FRAMES:
    p = os.path.join(KIT, name + '.png')
    if not os.path.exists(p):
        continue
    a = np.asarray(Image.open(p).convert('RGBA')).copy()
    h, w = a.shape[:2]
    lum = a[..., :3].astype(int).max(axis=2)
    dark = (lum < 70) & (a[..., 3] > 0)
    lab, _ = nd.label(dark)
    seeds = set()
    cy = h // 2
    for fx in (0.5, 0.3, 0.7, 0.15, 0.85):
        v = lab[cy, int(w * fx)]
        if v:
            seeds.add(v)
    mask = np.isin(lab, list(seeds))
    # don't eat into the frame border: drop regions that touch the image edge
    keep = mask.copy()
    for v in seeds:
        m = lab == v
        if m[0].any() or m[-1].any() or m[:, 0].any() or m[:, -1].any():
            keep &= ~m
    a[keep, 3] = 0
    Image.fromarray(a, 'RGBA').save(p, optimize=True)
    print(name, w, h, int(keep.sum()), 'px cleared')
