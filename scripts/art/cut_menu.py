#!/usr/bin/env python3
"""Menu / brand art (art/menu/*.jpg) -> src/survivors/ui/kit/menu_*.{jpg,png}.
keyart: main-menu background (jpg). portal: black bg, drawn with screen blend.
emblem (pink bg) and wordmark (lime bg) are keyed to alpha.
Run: pip install numpy pillow scipy && python3 scripts/art/cut_menu.py
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'art', 'menu')
OUT = os.path.join(ROOT, 'src', 'survivors', 'ui', 'kit')


def key(name, test, width):
    img = Image.open(os.path.join(SRC, name + '.jpg')).convert('RGB')
    a = np.asarray(img).astype(int)
    bg = test(a[..., 0], a[..., 1], a[..., 2])
    fg = nd.binary_opening(~bg, iterations=1)
    fg = nd.binary_erosion(fg, iterations=1)
    ys, xs = np.where(fg)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([a.astype(np.uint8), (fg * 255).astype(np.uint8)])[y0:y1, x0:x1]
    im = Image.fromarray(rgba, 'RGBA')
    h = round(im.height * width / im.width)
    im = im.resize((width, h), Image.LANCZOS)
    arr = np.asarray(im).copy()
    arr[..., 3] = np.where(arr[..., 3] > 128, 255, 0)
    if name == 'wordmark':  # despill the lime: green never above the brighter of red/blue
        rb = np.maximum(arr[..., 0], arr[..., 2])
        arr[..., 1] = np.minimum(arr[..., 1], rb)
    Image.fromarray(arr, 'RGBA').save(os.path.join(OUT, f'menu_{name}.png'), optimize=True)
    print(name, width, h)


os.makedirs(OUT, exist_ok=True)
Image.open(os.path.join(SRC, 'keyart.jpg')).convert('RGB').save(os.path.join(OUT, 'menu_keyart.jpg'), quality=82, optimize=True)
Image.open(os.path.join(SRC, 'portal.jpg')).convert('RGB').resize((384, 688), Image.LANCZOS).save(
    os.path.join(OUT, 'menu_portal.jpg'), quality=82, optimize=True)
key('wordmark', lambda r, g, b: (g > 170) & (r > 120) & (b < 90) & (g - b > 110), 720)
