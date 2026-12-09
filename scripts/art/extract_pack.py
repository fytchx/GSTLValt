"""Master asset pack (art/pack, keyed RGBA strips + manifest.json) -> game frames.

Each strip is cut into its manifest cells (frameWidth). Some Flow strips had a
weapon head (hammer, staff crystal) shoved into the NEXT cell when they were
packed; STRAY_FIX strips move those pieces back onto the frame they belong to,
snapped to the end of that frame's arm/shaft at the same height.

Every frame is then trimmed, hard-alpha'd and re-centred on its legs (column
centroid of the bottom 35%), so walk cycles don't wobble when a weapon swings
out to one side. Writes art/frames2/<sheet>_<anim>_<k>.png and pack.json
(anims, standing reference height per sheet, floor tiles, props, pickups) for
scripts/art/pack.py.

Usage: python3 scripts/art/extract_pack.py && python3 scripts/art/pack.py
Needs: pillow numpy scipy
"""
import json, os, shutil
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'art', 'pack')
OUT = os.path.join(ROOT, 'art', 'frames2')
MAN = json.load(open(os.path.join(SRC, 'manifest.json')))['strips']
ALPHA = 96

# sheet -> {game anim: strip path}. Game anim names are what renderer.ts asks for.
SHEETS = {
    'paladin': {
        'idle': 'heroes/paladin/paladin_idle_4f.png', 'walk': 'heroes/paladin/paladin_walk_6f.png',
        'attack': 'heroes/paladin/paladin_attack_sweep_6f.png', 'slam': 'heroes/paladin/paladin_attack_slam_6f.png',
        'overhead': 'heroes/paladin/paladin_attack_overhead_4f.png', 'cast': 'heroes/paladin/paladin_shield_cast_4f.png',
        'charge': 'heroes/paladin/paladin_charge_4f.png', 'death': 'heroes/paladin/paladin_death_5f.png',
        'rest': 'heroes/paladin/paladin_rest_campfire_4f.png',
    },
    'warrior': {
        'idle': 'heroes/warrior/warrior_idle_4f.png', 'walk': 'heroes/warrior/warrior_walk_6f.png',
        'attack': 'heroes/warrior/warrior_attack_cleave_6f.png', 'slam': 'heroes/warrior/warrior_attack_slam_4f.png',
        'whirl': 'heroes/warrior/warrior_attack_whirl_6f.png', 'cast': 'heroes/warrior/warrior_guard_4f.png',
        'charge': 'heroes/warrior/warrior_charge_4f.png', 'dash': 'heroes/warrior/warrior_dash_4f.png',
        'death': 'heroes/warrior/warrior_death_5f.png', 'march': 'heroes/warrior/warrior_march_6f.png',
    },
    'mage': {
        'idle': 'heroes/mage/mage_idle_4f.png', 'walk': 'heroes/mage/mage_walk_6f.png',
        'attack': 'heroes/mage/mage_cast_bolt_6f.png', 'orb': 'heroes/mage/mage_cast_orb_4f.png',
        'staff': 'heroes/mage/mage_cast_staff_4f.png', 'cast': 'heroes/mage/mage_cast_surge_4f.png',
        'charge': 'heroes/mage/mage_cast_surge_4f.png', 'death': 'heroes/mage/mage_death_5f.png',
        'rest': 'heroes/mage/mage_rest_6f.png',
    },
    'thrall': {'walk': 'enemies/chain_thrall/chain_thrall_walk_6f.png', 'attack': 'enemies/chain_thrall/chain_thrall_attack_4f.png',
               'hit': 'enemies/chain_thrall/chain_thrall_hit_2f.png', 'death': 'enemies/chain_thrall/chain_thrall_death_5f.png'},
    'stalker': {'walk': 'enemies/cell_stalker/cell_stalker_walk_6f.png', 'attack': 'enemies/cell_stalker/cell_stalker_lunge_4f.png',
                'hit': 'enemies/cell_stalker/cell_stalker_hit_2f.png', 'death': 'enemies/cell_stalker/cell_stalker_death_5f.png'},
    'hexer': {'walk': 'enemies/ash_hexer/ash_hexer_walk_6f.png', 'attack': 'enemies/ash_hexer/ash_hexer_cast_4f.png',
              'hit': 'enemies/ash_hexer/ash_hexer_hit_2f.png', 'death': 'enemies/ash_hexer/ash_hexer_death_5f.png'},
    'warden': {'walk': 'enemies/the_warden/the_warden_walk_6f.png', 'windup': 'enemies/the_warden/the_warden_slam_windup_4f.png',
               'attack': 'enemies/the_warden/the_warden_slam_4f.png', 'roar': 'enemies/the_warden/the_warden_roar_4f.png',
               'hit': 'enemies/the_warden/the_warden_hit_2f.png', 'death': 'enemies/the_warden/the_warden_death_6f.png'},
    'krag': {'walk': 'elites/jailer_krag/jailer_krag_walk_6f.png', 'attack': 'elites/jailer_krag/jailer_krag_heavy_iron_slam_5f.png',
             'death': 'elites/jailer_krag/jailer_krag_death_5f.png'},
    'vex': {'walk': 'elites/vex/vex_walk_6f.png', 'attack': 'elites/vex/vex_shadow_blade_flurry_5f.png', 'death': 'elites/vex/vex_death_5f.png'},
    'vane': {'walk': 'elites/vane/vane_walk_6f.png', 'attack': 'elites/vane/vane_ley_arc_cleave_5f.png', 'death': 'elites/vane/vane_death_5f.png'},
    'mimic': {'walk': 'npcs/vault_mimic/vault_mimic_walk_6f.png', 'attack': 'npcs/vault_mimic/vault_mimic_attack_4f.png',
              'hit': 'npcs/vault_mimic/vault_mimic_hit_2f.png', 'death': 'npcs/vault_mimic/vault_mimic_death_5f.png'},
    'trader': {'idle': 'npcs/dark_trader/dark_trader_idle_4f.png', 'vanish': 'npcs/dark_trader/dark_trader_vanish_4f.png'},
    'altar': {'idle': 'world/altar_shrine/altar_shrine_idle_glow_4f.png', 'awake': 'world/altar_shrine/altar_shrine_awakened_4f.png'},
    'portal': {'idle': 'world/hub_portal/hub_portal_loop_6f.png'},
}
# the standing frame whose content height is the sheet's px reference
REF_ANIM = {'trader': 'idle', 'altar': 'idle', 'portal': 'idle', 'paladin': 'idle', 'warrior': 'idle', 'mage': 'idle'}
# strips whose weapon head got pushed into the next cell
STRAY_FIX = {'heroes/paladin/paladin_walk_6f.png', 'enemies/the_warden/the_warden_walk_6f.png'}
# frames to drop (index into the strip): broken cuts with no usable body
DROP = {
    'heroes/paladin/paladin_idle_4f.png': [0, 1, 2],   # only the last frame is whole; code adds a breath bob
    'heroes/warrior/warrior_idle_4f.png': [0, 1, 2],
    'elites/vane/vane_walk_6f.png': [0, 1],            # staffs spilled between these two cells
}
# strips where a neighbour's weapon sits on one side of the body: drop pieces
# whose centre lies on that side of the biggest piece's centre
DROP_SIDE = {'elites/vane/vane_walk_6f.png': 'left'}
# per-strip speck threshold (fraction of the biggest piece) when the default 1.5% keeps junk
SPECK = {'elites/vane/vane_walk_6f.png': 0.08, 'heroes/paladin/paladin_attack_sweep_6f.png': 0.04}

FLOOR = ['world/prison_tiles/floor_01_cracked_slate.png', 'world/prison_tiles/floor_02_damp_ash.png',
         'world/prison_tiles/floor_03_worn_flagstone.png', 'world/prison_tiles/floor_04_drain_grate.png']
PROPS = ['world/prison_props/prop_bones.png', 'world/prison_props/prop_brazier.png', 'world/prison_props/prop_cell_bars.png',
         'world/prison_props/prop_chains.png', 'world/prison_props/prop_crate.png']
PICKUPS = {'chest': 'pickups/gear_chest_closed.png', 'chestOpen': 'pickups/gear_chest_open.png', 'ember': 'pickups/ley_ember.png',
           'skull': 'pickups/elite_skull.png', 'potion': 'pickups/health_potion.png', 'essence': 'pickups/talent_essence_orb.png'}


def load(rel):
    return np.array(Image.open(os.path.join(SRC, rel)).convert('RGBA'))


def comps(alpha):
    lab, n = ndimage.label(ndimage.binary_dilation(alpha, iterations=1))
    objs = ndimage.find_objects(lab)
    sizes = ndimage.sum(alpha, lab, range(1, n + 1)) if n else []
    return lab, objs, sizes


def fix_strays(a, frames, fw):
    """Move weapon pieces sitting at the LEFT of cell k (k>=1, not touching the
    body) onto frame k-1, snapped to that frame's rightmost pixel at their height."""
    al = a[..., 3] > ALPHA
    lab, objs, sizes = comps(al)
    if not len(sizes):
        return a, 0
    mx = max(sizes)
    out = a.copy()
    moved = 0
    for i, sl in enumerate(objs):
        if not (mx * 0.03 < sizes[i] < mx * 0.3):
            continue
        x0, x1 = sl[1].start, sl[1].stop
        k = ((x0 + x1) // 2) // fw
        if k == 0 or ((x0 + x1) // 2 - k * fw) > fw * 0.45:
            continue
        piece = (lab[sl] == i + 1)
        # the previous frame's rightmost body pixel within the piece's rows
        prev = al[sl[0], (k - 1) * fw:k * fw]
        cols = np.nonzero(prev.any(0))[0]
        if not len(cols):
            continue
        target = (k - 1) * fw + int(cols.max()) - 2
        nx0 = min(target, k * fw - (x1 - x0))  # keep inside frame k-1's cell
        nx0 = max(nx0, (k - 1) * fw)
        src = a[sl].copy()
        src[~piece] = 0
        out[sl][piece] = 0
        dst = out[sl[0], nx0:nx0 + (x1 - x0)]
        m = piece[:, :dst.shape[1]]
        dst[m] = src[:, :dst.shape[1]][m]
        moved += 1
    return out, moved


def cut_frames(rel):
    a = load(rel)
    v = MAN[rel]
    n, fw = v['frames'], v['frameWidth']
    moved = 0
    if rel in STRAY_FIX:
        a, moved = fix_strays(a, n, fw)
    frames = []
    for k in range(n):
        if k in DROP.get(rel, []):
            continue
        c = a[:, k * fw:(k + 1) * fw].copy()
        al = c[..., 3] > ALPHA
        # drop specks under 1.5% of the biggest piece (neighbour spill, JPEG dust)
        lab, objs, sizes = comps(al)
        if len(sizes):
            keep = [i + 1 for i, s in enumerate(sizes) if s >= max(sizes) * SPECK.get(rel, 0.015)]
            side = DROP_SIDE.get(rel)
            if side:
                big = int(np.argmax(sizes))
                bc = (objs[big][1].start + objs[big][1].stop) / 2
                bx0 = objs[big][1].start
                for i, o in enumerate(objs):
                    cc = (o[1].start + o[1].stop) / 2
                    if i != big and side == 'left' and cc < bx0 + (bc - bx0) * 0.6:
                        keep = [q for q in keep if q != i + 1]
            al &= np.isin(lab, keep)
        c[~al] = 0
        c[al, 3] = 255
        ys, xs = np.nonzero(al)
        if not len(ys):
            continue
        y0, y1 = ys.min(), ys.max() + 1
        x0, x1 = xs.min(), xs.max() + 1
        # anchor = legs: column centroid of the bottom 35% of the figure
        legs = al[int(y1 - (y1 - y0) * 0.35):y1]
        lc = np.nonzero(legs)[1]
        cx = int(round(lc.mean())) if len(lc) else (x0 + x1) // 2
        half = max(cx - x0, x1 - cx)
        L = cx - half
        pad = np.zeros((y1 - y0, 2 * half + 1, 4), np.uint8)
        sx0 = max(0, L)
        sx1 = min(fw, cx + half + 1)
        pad[:, sx0 - L:sx1 - L] = c[y0:y1, sx0:sx1]
        frames.append(pad)
    return frames, moved


def despill(px):
    """Pull magenta spill out of keyed art: pink-violet pixels where red and blue
    both sit well above green and close to each other (the key colour), on the
    2 px edge band everywhere, plus strong hot-pink anywhere (glows keyed on magenta).
    Real violets (mage robes, Vane's ley) have blue well above red and are left alone."""
    a = px.astype(np.int16)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3] > ALPHA
    edge = al & ~ndimage.binary_erosion(al, iterations=2)
    pinkish = (r > g + 40) & (b > g + 40) & (np.abs(r - b) < 70)
    hot = pinkish & (r > 170) & (b > 120)
    m = (pinkish & edge) | hot
    lo = np.minimum(r, b)
    tgt = g + (lo - g) // 3
    b2 = np.where(m, np.minimum(b, tgt + 10), b)
    r2 = np.where(m & (r - tgt > 90), r - (r - tgt) // 4, r)
    out = px.copy()
    out[..., 0] = np.clip(r2, 0, 255)
    out[..., 2] = np.clip(b2, 0, 255)
    return out


def goldify(px):
    """Paladin only: his conjured shield glow was keyed on magenta and came out
    pink. Light pink (bright red, blue above green) -> holy gold."""
    a = px.astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (a[..., 3] > ALPHA) & (r > 200) & (b > g + 10) & (b > 120)
    out = px.copy()
    out[..., 1] = np.where(m, np.clip(g + (r - g) // 3, 0, 255), g)
    out[..., 2] = np.where(m, np.clip(g // 2, 0, 255), b)
    return out


def save(px, name):
    Image.fromarray(px, 'RGBA').save(os.path.join(OUT, name))
    return name


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    meta = {'anims': {}, 'ref': {}, 'floor': [], 'props': [], 'pickups': {}}
    for sheet, anims in SHEETS.items():
        meta['anims'][sheet] = {}
        for anim, rel in anims.items():
            frames, moved = cut_frames(rel)
            meta['anims'][sheet][anim] = [save(goldify(despill(f)) if sheet == 'paladin' else despill(f), f'{sheet}_{anim}_{k}.png') for k, f in enumerate(frames)]
            if moved:
                print(f'  {rel}: moved {moved} stray pieces back')
        ra = REF_ANIM.get(sheet, 'walk')
        ref_img = np.array(Image.open(os.path.join(OUT, meta['anims'][sheet][ra][0])))
        meta['ref'][sheet] = int(ref_img.shape[0])
        print(sheet, {k: len(v) for k, v in meta['anims'][sheet].items()}, 'ref', meta['ref'][sheet])
    for i, rel in enumerate(FLOOR):
        # the keyed tiles carry a 1-2 px dark/pink rim that grids the floor: crop it, scale back to 32
        t = Image.fromarray(load(rel)).convert('RGB')
        t = t.crop((2, 2, t.width - 2, t.height - 2)).resize((32, 32), Image.NEAREST).convert('RGBA')
        meta['floor'].append(save(np.array(t), f'floor_{i}.png'))
    for i, rel in enumerate(PROPS):
        meta['props'].append(save(load(rel), f'prop_{i}.png'))
    for k, rel in PICKUPS.items():
        px = load(rel)
        px[px[..., 3] <= ALPHA] = 0
        px[px[..., 3] > ALPHA, 3] = 255
        meta['pickups'][k] = save(px, f'pickup_{k}.png')
    json.dump(meta, open(os.path.join(OUT, 'pack.json'), 'w'), indent=1)
    print('floor', len(meta['floor']), 'props', len(meta['props']), 'pickups', len(meta['pickups']))


if __name__ == '__main__':
    main()
