#!/usr/bin/env python3
"""
Cut, colour-decontaminate, resize, and pack Dreadspire arena floor assets.

Inputs (in art/floor/):
  - floor_base_earth.jpg, floor_base_stone.png, floor_base_ash.png -> 1024x1024 .webp
  - sheet_decals.jpg (4x3 grid: keeps moss_1..3, crack_2, puddle_1, rubble_1)
  - sheet_decals_redo.jpg (3x2 grid: damp_1, damp_2, crack_1, scorch_1, blood_1)
  - decal_ley_1.jpg (black bg -> additive alpha)
  - sheet_islands.jpg (3x2 grid: keeps road_1, grate)
  - sheet_islands_redo.jpg (2x2 grid: flagstones_1..3, ritual_circle)
  - sheet_props.jpg (6x3 grid: 18 scatter props)
  - sheet_atmosphere.jpg (3x2 fixed grid cells: fog_blob_1..3, shadow_blob_1, ley_glow_1)

Outputs (in public/assets/arena/floor/):
  - floor_base_earth.webp, floor_base_stone.webp, floor_base_ash.webp
  - floor_atlas.png + floor_atlas.json (decals, islands, props)
  - fog_blob_1.png, fog_blob_2.png, fog_blob_3.png, shadow_blob_1.png, ley_glow_1.png
"""

import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'art' / 'floor'
OUT = ROOT / 'public' / 'assets' / 'arena' / 'floor'
CUT_DEBUG = SRC / 'cut'


def key_and_decontaminate_magenta(cell_rgb: np.ndarray) -> Image.Image:
    """
    Key out #FF00FF magenta (including enclosed interior holes like chain links
    and crack webs) and colour-decontaminate soft/powdery edges so dirt, scorch,
    and moss fringes fade cleanly without pink halos.
    """
    rgb = cell_rgb.astype(np.float32) / 255.0
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    # Magenta excess: both R and B strongly exceed G, and R & B are reasonably balanced
    mag_excess = np.minimum(r, b) - g
    rb_balance = np.abs(r - b)

    # Solid/near-magenta background (catches both outer bg and enclosed holes)
    bg_mask = (mag_excess > 0.22) & (r > 0.42) & (b > 0.42) & (rb_balance < 0.30)

    # Expand search zone around any background pixel to catch powdery dirt/scorch fringes
    fringe_zone = binary_dilation(bg_mask, iterations=22)

    alpha = np.ones_like(g, dtype=np.float32)
    alpha[bg_mask] = 0.0

    # Soft/powdery edge pixels: magenta-tinted pixels in the fringe zone
    soft_mask = (
        fringe_zone
        & (~bg_mask)
        & (mag_excess > 0.025)
        & (r > g + 0.025)
        & (b > g + 0.025)
        & (rb_balance < 0.30)
    )
    est_bg = np.clip(mag_excess / 0.55, 0.0, 1.0)
    alpha[soft_mask] = np.clip(1.0 - est_bg[soft_mask], 0.0, 1.0)

    # Clean tiny alpha noise
    alpha[alpha < 0.03] = 0.0
    alpha[alpha > 0.98] = 1.0

    # Colour decontamination: unmix (1, 0, 1) * (1 - alpha) from RGB
    out_rgb = rgb.copy()
    decontam = (alpha > 0.0) & (alpha < 1.0) & fringe_zone
    a_safe = np.maximum(alpha[decontam], 0.05)
    inv_a = 1.0 - alpha[decontam]

    out_rgb[decontam, 0] = np.clip((rgb[decontam, 0] - inv_a) / a_safe, 0.0, 1.0)
    out_rgb[decontam, 1] = np.clip(rgb[decontam, 1] / a_safe, 0.0, 1.0)
    out_rgb[decontam, 2] = np.clip((rgb[decontam, 2] - inv_a) / a_safe, 0.0, 1.0)

    # Despill any remaining simultaneous R & B magenta cast in the fringe zone
    despill = (alpha > 0.0) & fringe_zone & (rb_balance < 0.30)
    er, eg, eb = out_rgb[despill, 0], out_rgb[despill, 1], out_rgb[despill, 2]
    spill = np.maximum(0.0, np.minimum(er, eb) - eg * 1.02)
    # Apply full despill on translucent pixels, gentle despill on opaque fringe pixels
    w_spill = np.where(alpha[despill] < 0.95, 1.0, 0.75)
    out_rgb[despill, 0] = np.clip(er - spill * w_spill, 0.0, 1.0)
    out_rgb[despill, 2] = np.clip(eb - spill * w_spill, 0.0, 1.0)

    rgba = np.zeros((rgb.shape[0], rgb.shape[1], 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(out_rgb * 255.0 + 0.5, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0 + 0.5, 0, 255).astype(np.uint8)
    return Image.fromarray(rgba, mode='RGBA')


def black_to_alpha(cell_rgb: np.ndarray, fade_edge_px: int = 0) -> Image.Image:
    """
    Convert black-background additive/glow/shadow artwork to RGBA using max-channel brightness
    as alpha, unmultiplying RGB and optionally fading to 0 at cell borders.
    """
    rgb = cell_rgb.astype(np.float32) / 255.0
    rgb = np.clip((rgb - 0.015) / 0.985, 0.0, 1.0)
    alpha = np.max(rgb, axis=2)

    if fade_edge_px > 0:
        h, w = alpha.shape
        yy = np.minimum(np.arange(h), h - 1 - np.arange(h))[:, None]
        xx = np.minimum(np.arange(w), w - 1 - np.arange(w))[None, :]
        dist = np.minimum(yy, xx).astype(np.float32)
        edge_fade = np.clip(dist / float(fade_edge_px), 0.0, 1.0)
        edge_fade = edge_fade * edge_fade * (3.0 - 2.0 * edge_fade)
        alpha = alpha * edge_fade

    alpha[alpha < 0.01] = 0.0
    out_rgb = np.zeros_like(rgb)
    nz = alpha > 0.0
    out_rgb[nz] = np.clip(rgb[nz] / alpha[nz, None], 0.0, 1.0)

    rgba = np.zeros((rgb.shape[0], rgb.shape[1], 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(out_rgb * 255.0 + 0.5, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0 + 0.5, 0, 255).astype(np.uint8)
    return Image.fromarray(rgba, mode='RGBA')


def trim_alpha(im: Image.Image, pad: int = 2) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    x0 = max(0, bbox[0] - pad)
    y0 = max(0, bbox[1] - pad)
    x1 = min(im.width, bbox[2] + pad)
    y1 = min(im.height, bbox[3] + pad)
    return im.crop((x0, y0, x1, y1))


def resize_to_max(im: Image.Image, max_dim: int) -> Image.Image:
    w, h = im.size
    m = max(w, h)
    if m <= max_dim:
        return im
    scale = max_dim / float(m)
    nw = max(1, int(round(w * scale)))
    nh = max(1, int(round(h * scale)))
    return im.resize((nw, nh), Image.Resampling.LANCZOS)


def slice_grid(path: Path, cols: int, rows: int) -> list[np.ndarray]:
    im = Image.open(path).convert('RGB')
    arr = np.array(im)
    h, w, _ = arr.shape
    cells = []
    for r in range(rows):
        y0 = int(round(r * h / rows))
        y1 = int(round((r + 1) * h / rows))
        for c in range(cols):
            x0 = int(round(c * w / cols))
            x1 = int(round((c + 1) * w / cols))
            cells.append(arr[y0:y1, x0:x1])
    return cells


def pack_atlas(items: dict[str, Image.Image], pad: int = 4) -> tuple[Image.Image, dict]:
    """Shelf-pack RGBA images into a compact atlas."""
    sorted_items = sorted(items.items(), key=lambda kv: (-kv[1].height, -kv[1].width, kv[0]))
    max_w = 2048
    x, y, row_h = pad, pad, 0
    placements = {}
    used_w = 0
    for name, im in sorted_items:
        w, h = im.size
        if x + w + pad > max_w:
            x = pad
            y += row_h + pad
            row_h = 0
        placements[name] = (x, y, w, h)
        x += w + pad
        used_w = max(used_w, x)
        row_h = max(row_h, h)
    total_h = y + row_h + pad
    atlas_w = min(max_w, max(512, used_w))
    atlas = Image.new('RGBA', (atlas_w, total_h), (0, 0, 0, 0))
    frames = {}
    for name, (px, py, pw, ph) in placements.items():
        atlas.paste(items[name], (px, py))
        frames[name] = {'x': px, 'y': py, 'w': pw, 'h': ph}
    return atlas, {'w': atlas_w, 'h': total_h, 'frames': frames}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    CUT_DEBUG.mkdir(parents=True, exist_ok=True)

    # 1. Base textures -> 1024x1024 .webp
    bases = {
        'floor_base_earth': SRC / 'floor_base_earth.jpg',
        'floor_base_stone': SRC / 'floor_base_stone.png',
        'floor_base_ash': SRC / 'floor_base_ash.png',
    }
    for name, src_path in bases.items():
        im = Image.open(src_path).convert('RGB')
        if im.size != (1024, 1024):
            im = im.resize((1024, 1024), Image.Resampling.LANCZOS)
        im.save(OUT / f'{name}.webp', format='WEBP', quality=90, method=6)
        print(f'Saved {name}.webp ({im.size})')

    atlas_items: dict[str, Image.Image] = {}

    # 2. Decals (128..384 px)
    decals_orig = slice_grid(SRC / 'sheet_decals.jpg', 4, 3)
    orig_keep = {
        0: 'decal_moss_1',
        1: 'decal_moss_2',
        2: 'decal_moss_3',
        6: 'decal_crack_2',
        10: 'decal_puddle_1',
        11: 'decal_rubble_1',
    }
    for idx, name in orig_keep.items():
        cut = resize_to_max(trim_alpha(key_and_decontaminate_magenta(decals_orig[idx])), 256)
        atlas_items[name] = cut
        cut.save(CUT_DEBUG / f'{name}.png')

    decals_redo = slice_grid(SRC / 'sheet_decals_redo.jpg', 3, 2)
    redo_keep = {
        0: 'decal_damp_1',
        1: 'decal_damp_2',
        2: 'decal_crack_1',
        3: 'decal_scorch_1',
        4: 'decal_blood_1',
    }
    for idx, name in redo_keep.items():
        cut = resize_to_max(trim_alpha(key_and_decontaminate_magenta(decals_redo[idx])), 256)
        atlas_items[name] = cut
        cut.save(CUT_DEBUG / f'{name}.png')

    # decal_ley_1 on black -> alpha from brightness, trimmed & sized
    ley_arr = np.array(Image.open(SRC / 'decal_ley_1.jpg').convert('RGB'))
    ley_cut = resize_to_max(trim_alpha(black_to_alpha(ley_arr)), 288)
    atlas_items['decal_ley_1'] = ley_cut
    ley_cut.save(CUT_DEBUG / 'decal_ley_1.png')

    # 3. Stone Islands (256..512 px)
    islands_orig = slice_grid(SRC / 'sheet_islands.jpg', 3, 2)
    for idx, name in [(4, 'island_road_1'), (5, 'island_grate')]:
        cut = resize_to_max(trim_alpha(key_and_decontaminate_magenta(islands_orig[idx])), 384)
        atlas_items[name] = cut
        cut.save(CUT_DEBUG / f'{name}.png')

    islands_redo = slice_grid(SRC / 'sheet_islands_redo.jpg', 2, 2)
    for idx, name in [
        (0, 'island_flagstones_1'),
        (1, 'island_flagstones_2'),
        (2, 'island_flagstones_3'),
        (3, 'island_ritual_circle'),
    ]:
        cut = resize_to_max(trim_alpha(key_and_decontaminate_magenta(islands_redo[idx])), 420)
        atlas_items[name] = cut
        cut.save(CUT_DEBUG / f'{name}.png')

    # 4. Scatter Props (32..64 px)
    props_cells = slice_grid(SRC / 'sheet_props.jpg', 6, 3)
    prop_names = [
        'prop_pebbles_1', 'prop_pebbles_2', 'prop_pebbles_3',
        'prop_bones_1', 'prop_bones_2', 'prop_skull_1',
        'prop_roots_1', 'prop_roots_2', 'prop_grass_tuft_1',
        'prop_grass_tuft_2', 'prop_fungus_1', 'prop_fungus_2',
        'prop_chain_1', 'prop_candle_stub_1', 'prop_pottery_shard_1',
        'prop_pottery_shard_2', 'prop_rusted_shackle_1', 'prop_scroll_scrap_1',
    ]
    for idx, name in enumerate(prop_names):
        cut = resize_to_max(trim_alpha(key_and_decontaminate_magenta(props_cells[idx])), 56)
        atlas_items[name] = cut
        cut.save(CUT_DEBUG / f'{name}.png')

    # Pack decals + islands + props into floor_atlas.png + floor_atlas.json
    atlas_img, atlas_meta = pack_atlas(atlas_items, pad=4)
    atlas_img.save(OUT / 'floor_atlas.png', optimize=True)
    with open(OUT / 'floor_atlas.json', 'w') as f:
        json.dump(atlas_meta, f, indent=2)
    print(f'Packed {len(atlas_items)} sprites into floor_atlas.png ({atlas_img.size})')

    # 5. Atmosphere (fixed 3x2 grid cells, no tight trim, brightness->alpha, edge fade)
    atmo_cells = slice_grid(SRC / 'sheet_atmosphere.jpg', 3, 2)
    atmo_names = {
        0: 'fog_blob_1',
        1: 'fog_blob_2',
        2: 'fog_blob_3',
        3: 'shadow_blob_1',
        4: 'ley_glow_1',
    }
    for idx, name in atmo_names.items():
        cut = black_to_alpha(atmo_cells[idx], fade_edge_px=28)
        cut = resize_to_max(cut, 384)
        cut.save(OUT / f'{name}.png', optimize=True)
        cut.save(CUT_DEBUG / f'{name}.png')
        print(f'Saved {name}.png ({cut.size})')


if __name__ == '__main__':
    main()
