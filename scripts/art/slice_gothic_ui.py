#!/usr/bin/env python3
"""Slice magenta-keyed gothic UI sheets and pixel-art icon grids into game assets."""

import os
from collections import deque
import numpy as np
from PIL import Image

UPLOADED = "/working_dir/c_219c13cb40967754/user_uploaded_files/ttl=63d/user_uploaded"
REPO = "/working_dir/c_219c13cb40967754/dreadspire"

ICONS_DIR = os.path.join(REPO, "src/survivors/ui/icons")
GEAR_PX_DIR = os.path.join(REPO, "public/assets/gear-px")
UI_GOTHIC_DIR = os.path.join(REPO, "public/assets/ui-gothic")

os.makedirs(ICONS_DIR, exist_ok=True)
os.makedirs(GEAR_PX_DIR, exist_ok=True)
os.makedirs(UI_GOTHIC_DIR, exist_ok=True)


def is_magenta_mask(arr: np.ndarray) -> np.ndarray:
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    return (r > 155) & (b > 155) & (g < 105) & ((r - g) > 85) & ((b - g) > 85)


def key_magenta_rgba(im: Image.Image, global_mag: bool = False) -> Image.Image:
    """Flood-fill magenta from image borders so interior purple/pink magic stays intact."""
    rgb = np.array(im.convert("RGB"))
    h, w, _ = rgb.shape
    mag = is_magenta_mask(rgb)
    bg = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if mag[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if mag[h - 1, x] and not bg[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if mag[y, 0] and not bg[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if mag[y, w - 1] and not bg[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and mag[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    # Also catch isolated enclosed magenta holes (e.g. inside circular rings)
    # by checking pure bright magenta (r>210, b>210, g<45)
    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    pure_mag = (r > 210) & (b > 210) & (g < 50)
    bg = (bg | mag) if global_mag else (bg | pure_mag)

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[:, :, :3] = rgb
    rgba[:, :, 3] = np.where(bg, 0, 255)

    # 2-pass defringe & magenta spill suppression around transparent pixels
    for _ in range(2):
        bg_curr = rgba[:, :, 3] == 0
        nbr = np.roll(bg_curr, 1, 0) | np.roll(bg_curr, -1, 0) | np.roll(bg_curr, 1, 1) | np.roll(bg_curr, -1, 1)
        edge = (~bg_curr) & nbr
        r_e = rgba[:, :, 0].astype(np.int16)
        g_e = rgba[:, :, 1].astype(np.int16)
        b_e = rgba[:, :, 2].astype(np.int16)
        strong_mag = edge & ((r_e - g_e) > 35) & ((b_e - g_e) > 35)
        rgba[strong_mag, 3] = 0
        # Desaturate mild magenta spill on remaining edge pixels
        mild_mag = edge & (~strong_mag) & ((r_e - g_e) > 16) & ((b_e - g_e) > 16)
        avg = ((r_e + g_e + b_e) // 3).clip(0, 255).astype(np.uint8)
        rgba[mild_mag, 0] = avg[mild_mag]
        rgba[mild_mag, 1] = avg[mild_mag]
        rgba[mild_mag, 2] = avg[mild_mag]

    return Image.fromarray(rgba, mode="RGBA")


def find_boxes(im: Image.Image, min_area: int = 500):
    arr = np.array(im.convert("RGB"))
    fg = ~is_magenta_mask(arr)
    fg2 = fg[::2, ::2]
    h2, w2 = fg2.shape
    vis = np.zeros((h2, w2), dtype=bool)
    boxes = []
    for y in range(h2):
        for x in range(w2):
            if fg2[y, x] and not vis[y, x]:
                q = deque([(y, x)])
                vis[y, x] = True
                miny = maxy = y
                minx = maxx = x
                cnt = 0
                while q:
                    cy, cx = q.popleft()
                    cnt += 1
                    if cy < miny: miny = cy
                    if cy > maxy: maxy = cy
                    if cx < minx: minx = cx
                    if cx > maxx: maxx = cx
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h2 and 0 <= nx < w2 and fg2[ny, nx] and not vis[ny, nx]:
                            vis[ny, nx] = True
                            q.append((ny, nx))
                if cnt * 4 >= min_area:
                    boxes.append((max(0, minx * 2 - 2), max(0, miny * 2 - 2), min(arr.shape[1], maxx * 2 + 4), min(arr.shape[0], maxy * 2 + 4)))
    boxes.sort(key=lambda b: (b[1] // 60, b[0]))
    return boxes


def crop_box(rgba: Image.Image, box, pad=0) -> Image.Image:
    x0, y0, x1, y1 = box
    w, h = rgba.size
    return rgba.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))


def save_icon(rgba: Image.Image, box, out_path: str, size: int = 64):
    c = crop_box(rgba, box)
    c = c.resize((size, size), Image.Resampling.NEAREST)
    c.save(out_path)


def main():
    sheets = {}
    for name in [
        "1000078428.jpg", "1000078429.jpg", "1000078430.jpg",
        "1000078431.jpg", "1000078432.jpg", "1000078433.jpg",
        "1000078434.jpg", "1000078436.jpg", "1000078437.jpg",
    ]:
        im = Image.open(os.path.join(UPLOADED, name))
        boxes = find_boxes(im, min_area=500)
        is_ui = name in ("1000078431.jpg", "1000078432.jpg", "1000078433.jpg")
        rgba = key_magenta_rgba(im, global_mag=is_ui)
        sheets[name] = (rgba, boxes)
        print(f"Loaded {name}: {len(boxes)} boxes")

    # 1. Ability & Stat Icons -> src/survivors/ui/icons/
    s429, b429 = sheets["1000078429.jpg"]
    s430, b430 = sheets["1000078430.jpg"]
    s428, b428 = sheets["1000078428.jpg"]
    s436, b436 = sheets["1000078436.jpg"]
    s437, b437 = sheets["1000078437.jpg"]
    s434, b434 = sheets["1000078434.jpg"]

    ability_map = {
        # Warrior
        "battleShout": (s429, b429[0]),
        "heroicStrike": (s429, b429[2]),
        "cleave": (s429, b429[3]),
        "thunderClap": (s429, b429[6]),
        "charge": (s429, b429[8]),
        "rend": (s429, b429[9]),
        "throwingAxe": (s429, b429[20]),
        # Mage
        "fireball": (s430, b430[0]),
        "pyreTrail": (s430, b430[2]),
        "arcaneOrb": (s430, b430[5]),
        "leySnare": (s430, b430[8]),
        "blink": (s430, b430[9]),
        "iceLance": (s430, b430[10]),
        "frostNova": (s430, b430[11]),
        "chainLightning": (s436, b436[17]),
        # Shared Vault
        "boneVolley": (s428, b428[7]),
        "ironAegis": (s429, b429[21]),
        "bloodLeech": (s428, b428[21]),
        # Utility
        "heal": (s430, b430[24]),
        "gear": (s428, b428[18]),
    }
    for aid, (s, box) in ability_map.items():
        save_icon(s, box, os.path.join(ICONS_DIR, f"{aid}.png"), 64)

    # 2. Pixel-Art Gear Icons -> public/assets/gear-px/
    gear_map = {
        "helm": [
            (s437, b437[0]), (s437, b437[1]), (s437, b437[2]), (s437, b437[3]),
            (s437, b437[4]), (s437, b437[5]), (s436, b436[2]), (s434, b434[4]),
        ],
        "weapon": [
            (s437, b437[21]), (s437, b437[22]), (s437, b437[23]), (s437, b437[25]),
            (s437, b437[27]), (s436, b436[15]), (s436, b436[18]), (s434, b434[15]),
        ],
        "armor": [
            (s428, b428[16]), (s437, b437[28]), (s437, b437[29]), (s437, b437[33]),
            (s434, b434[20]), (s434, b434[21]), (s434, b434[22]), (s436, b436[20]),
        ],
        "boots": [
            (s428, b428[23]), (s429, b429[6]), (s437, b437[14]), (s437, b437[19]),
        ],
        "relic": [
            (s437, b437[7]), (s437, b437[8]), (s437, b437[9]), (s437, b437[30]),
            (s437, b437[31]), (s436, b436[23]), (s436, b436[24]), (s434, b434[7]),
        ],
        "ring": [
            (s437, b437[10]), (s437, b437[11]), (s437, b437[12]), (s437, b437[13]),
            (s436, b436[8]), (s436, b436[9]), (s436, b436[10]), (s434, b434[8]),
        ],
    }
    for slot, items in gear_map.items():
        for idx, (s, box) in enumerate(items):
            save_icon(s, box, os.path.join(GEAR_PX_DIR, f"{slot}_{idx}.png"), 64)

    # 3. Gothic UI Frames & Elements -> public/assets/ui-gothic/
    s431, b431 = sheets["1000078431.jpg"]
    crop_box(s431, b431[0]).save(os.path.join(UI_GOTHIC_DIR, "armory-frame.png"))
    crop_box(s431, b431[1]).save(os.path.join(UI_GOTHIC_DIR, "dragon-bar.png"))
    crop_box(s431, b431[2]).save(os.path.join(UI_GOTHIC_DIR, "rune-stone.png"))
    crop_box(s431, b431[3]).save(os.path.join(UI_GOTHIC_DIR, "gothic-arch.png"))
    crop_box(s431, b431[4]).save(os.path.join(UI_GOTHIC_DIR, "gold-frame.png"))
    crop_box(s431, b431[5]).save(os.path.join(UI_GOTHIC_DIR, "skull-ring.png"))

    s433, b433 = sheets["1000078433.jpg"]
    crop_box(s433, b433[0]).save(os.path.join(UI_GOTHIC_DIR, "medallion-ring.png"))
    crop_box(s433, b433[7]).save(os.path.join(UI_GOTHIC_DIR, "plaque-ruby.png"))
    crop_box(s433, b433[13]).save(os.path.join(UI_GOTHIC_DIR, "divider-gothic.png"))

    # Synthesize a symmetric crisp 9-slice panel frame from 1000078433 corners + edges!
    tl = crop_box(s433, b433[1])  # ornate top-left corner
    bl = crop_box(s433, b433[16]) # ornate bottom-left corner
    # Mirror horizontally for guaranteed symmetric right corners
    tr = tl.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    br = bl.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    bar_h = crop_box(s433, b433[19]) # clean straight iron bar
    bar_v = crop_box(s433, b433[10]) # clean straight vertical iron bar

    cs = 64
    panel = Image.new("RGBA", (240, 240), (14, 15, 20, 248))
    tl_s = tl.resize((cs, cs), Image.Resampling.NEAREST)
    tl_arr = np.array(tl_s)
    tl_arr[38:, 38:, 3] = 0
    tl_s = Image.fromarray(tl_arr, "RGBA")
    tr_s = tr.resize((cs, cs), Image.Resampling.NEAREST)
    bl_s = bl.resize((cs, cs), Image.Resampling.NEAREST)
    bl_arr = np.array(bl_s)
    bl_arr[:26, 38:, 3] = 0
    bl_s = Image.fromarray(bl_arr, "RGBA")
    br_s = br.resize((cs, cs), Image.Resampling.NEAREST)

    mid = 240 - cs * 2 + 24
    tb_s = bar_h.resize((mid, 14), Image.Resampling.NEAREST)
    bb_s = bar_h.transpose(Image.Transpose.FLIP_TOP_BOTTOM).resize((mid, 14), Image.Resampling.NEAREST)
    lb_s = bar_v.resize((14, mid), Image.Resampling.NEAREST)
    rb_s = bar_v.transpose(Image.Transpose.FLIP_LEFT_RIGHT).resize((14, mid), Image.Resampling.NEAREST)

    panel.alpha_composite(tb_s, (cs - 12, 4))
    panel.alpha_composite(bb_s, (cs - 12, 240 - 18))
    panel.alpha_composite(lb_s, (4, cs - 12))
    panel.alpha_composite(rb_s, (240 - 18, cs - 12))
    panel.alpha_composite(tl_s, (0, 0))
    panel.alpha_composite(tr_s, (240 - cs, 0))
    panel.alpha_composite(bl_s, (0, 240 - cs))
    panel.alpha_composite(br_s, (240 - cs, 240 - cs))
    panel.save(os.path.join(UI_GOTHIC_DIR, "panel-9slice.png"))

    s432, b432 = sheets["1000078432.jpg"]
    crop_box(s432, b432[0]).save(os.path.join(UI_GOTHIC_DIR, "slot-square.png"))
    crop_box(s432, b432[6]).save(os.path.join(UI_GOTHIC_DIR, "slot-spiked.png"))
    crop_box(s432, b432[10]).save(os.path.join(UI_GOTHIC_DIR, "slot-locked.png"))
    crop_box(s432, b432[9]).save(os.path.join(UI_GOTHIC_DIR, "banner-ruby.png"))
    crop_box(s432, b432[20]).save(os.path.join(UI_GOTHIC_DIR, "banner-parchment.png"))

    print("Done slicing all gothic UI & icon assets!")


if __name__ == "__main__":
    main()
