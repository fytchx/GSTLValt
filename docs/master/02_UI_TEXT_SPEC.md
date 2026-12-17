# 02 · UI & Text Spec: Dreadspire: The Ley-Vaults

Part of the MASTER SPEC. Written 2026-12-17 from the repo at `794c809` (read only). Covers UI pillars, layout, type, palette, the component kit, combat text, HUD, every screen, icons and UI juice.

**Status tags** (used on every screen and component):
- **Keep**: matches the look and works. Don't touch it.
- **Polish**: right structure, but the skin, sizes or a detail is wrong. Reskin or tune it in place.
- **Rebuild**: wrong structure or look. Redo it with the existing behaviour kept.
- **Missing**: doesn't exist yet.

**Owner key:** H = Hark (code), G = Gemini (art, cut and pack), Z = Zane decides. **OWNER DECIDES:** marks an open call, with my recommendation.

**Dependency:** `01_ART_BIBLE.md` (written in parallel) fixes the virtual pixel resolution and the integer scale S. Every UI rule here that says "art px" or "S" follows that doc. If the two docs disagree, the art bible wins on pixel scale and palette, and this doc wins on layout and behaviour.

---

## 0. Where the UI stands (facts that drive this spec)

| # | Finding | Evidence | Impact |
|---|---|---|---|
| F1 | **No UI asset meets the pixel rule yet.** Every UI PNG is high-res, has 400 to 30k colours and anti-aliased alpha. The closest is `ui-v2` (6 to 150 colours, hard alpha), and the 12-11 audit marks it for replacement. | PIL scan of `public/assets/*`, `ui/icons`, `ui/kit` | The Pixel UI Kit (audit R9/R10) is the critical path. |
| F2 | **The 12-11 anchor packs are mostly not wired.** HUD pack: only `ic_kills/gold/gem/chest` are used, and `ring_slot` is rendered then hidden with `display:none` in hud.css. Menu pack: only `chip_filter` and `thumb_frame` are used. `bar_hp_frame`, `frame_boss`, `boss_skull`, `badge_level`, `stick_base/knob`, `glow_lowhp`, `glow_levelup`, `card_class*`, `node_*`, `link_*`, `tab_*`, `badge_*`, `spec_btn*` and `btn_menu*` are all unused. | grep of `src` | The look we chose isn't on screen. The HUD is drawn in CSS gradients ("Gothic cockpit"). |
| F3 | **8 stylesheets are stacked** (survivors 2.9k lines, kit, screens, hud, uiPack 1.5k, uiV2.gen, uiV2, menu), with **~590 `!important`** and 4 class prefixes (`sv-`, `ui-`, `v2-`, `mn-`, plus `px-` on the title). | `SurvivorsGame.tsx` imports | This is why UI changes "don't take". One skin file is a precondition for the polish work. |
| F4 | **Fonts:** Cinzel (titles, HUD labels, banners, elite names on the canvas), Pixelify Sans → Silkscreen (numbers and labels), Plus Jakarta Sans (body and base), Georgia (some v2 copy), `system-ui` (HUD counters and the damage digits). All load from the Google CDN, so they won't load offline in the installed PWA. | `index.html`, CSS grep | §3 |
| F5 | **There are 31 distinct font sizes** (7 px to 52 px, plus half sizes such as 8.5 and 10.5). | CSS grep | Collapse to an integer-scale type ramp (§3.2). |
| F6 | **Damage numbers** are pre-rendered `system-ui bold 22px` digits (white, or gold for crits), drawn at 0.5 or 0.62 scale in world space. There is no DoT, heal, shield, miss or player-damage-taken text. | `renderer.ts:1724`, `sim.ts:1231` | §6 |
| F7 | **Canvas scale isn't an integer:** `zoom = shortSide/430`, then × DPR (1, 1.5 or 2 by quality). On the A15 at medium that's 0.89 × 1.5 ≈ 1.34. | `renderer.ts:935` | Damage text and nameplates blur. The art bible should fix this, and the UI follows it. |
| F8 | **The UI click SFX** only fires for `.sv-btn, .sv-card, .sv-nav-btn, .sv-class-tab, .sv-item`. Most current buttons (`v2-`, `mn-`, `px-`, `ui-`) are silent. | `SurvivorsGame.tsx:68` | §10 |
| F9 | **Safe areas:** 22 uses, but `.sv-modal` (level-up, pause, run end) is `inset:0` with no inset, so the status bar can overlap it (audit 12-11). | CSS | §2.2 |
| F10 | **The dev menu** is on when `import.meta.env.DEV`, or for any device that opened the game once with `?dev=1` (kept in localStorage). | `DevMenu.tsx:33-45` | §8.15: a release flag is needed. |

---

## 1. UI pillars, do and don't

**Pillars**
1. **Readable at arm's length on a Galaxy A15.** The installed PWA runs full screen, portrait, 1080×2340 device px, at about 384×832 CSS px (DPR ≈ 2.81). If it isn't readable at 30 cm in daylight, it fails.
2. **One pixel world.** UI chrome, icons, fonts and combat text share the art bible's pixel grid, integer scale and outline rules. The UI should look like the same artist drew it as the heroes.
3. **Bright on dark.** Frames are dark and low-key. Content is saturated and lit: icons, numbers, rarity and class accents. References: the Vampire Survivors level-up cards, the Halls of Torment HUD restraint, and the Emberhilt saturated pixel props.
4. **Master art sells, sprites play.** Menus show hero masters, camp poses, spec art and emblems. In-run sprites never stand in as menu art.
5. **Scale to many.** Every list (classes, specs, abilities, gear) assumes 12+ entries: carousel, pager or scroll. Never a fixed row of 4.
6. **One kit, data-driven.** Every frame, button and icon comes from one manifest and one stylesheet. A new class or item needs 0 JSX changes (`iconFor`, `CLASS_KIT.md`).

| Do | Don't |
|---|---|
| Draw at native art-px, 9-slice, scale ×S with `image-rendering: pixelated` | Stretch a 940 px painted frame down to 26 px |
| Give everything a 1 art-px dark outline (`#0b0a10`), with an optional 1 px drop shadow down-right | Use soft CSS `box-shadow`/glow as the main separator (OK only as an extra) |
| Use rarity and class colour plus a shape cue (gem, corner, badge) | Signal with colour only (colour-blind users, Hunter green = Uncommon green today) |
| Keep numbers in the number font with tabular widths | Mix Cinzel, system-ui and Pixelify on one bar |
| Put one primary action per screen, gold, in the thumb zone | Put 2 gold buttons side by side |
| Keep text 1 line where possible and leave 30% length headroom | Hard-wrap at English length |
| Respect `env(safe-area-inset-*)` on every fixed edge | Put tap targets inside the gesture bar |
| Use icons ≤16 colours, no AA, hard 1-bit alpha | Use semi-transparent fringes (the magenta halo on `ui-pixel` icons) |

---

## 2. Layout system

### 2.1 Portrait grid

Reference viewport: **384×832 CSS** (A15). Design for a minimum of **360×740** and up to 430×932. All measurements are in **art px (ap)**. **1 ap = S device px**, and S comes from 01_ART_BIBLE.

> **Proposed (for 01 to confirm):** a virtual width of **360 ap**. On the A15, 1080/360 = **S = 3** exactly. 1 ap = 3 device px = 1.067 CSS px. Size UI elements in device px (`n·S/dpr` CSS px) so pixel edges land on whole pixels. Phones where 1080 isn't divisible by S get letterbox side gutters of up to S−1 device px.

| Zone (top → bottom) | Height (ap) | Content |
|---|---|---|
| Safe top | `inset-top` | Never interactive |
| Top bar | 40 | Back · title · currencies · settings gear (menus), or the HUD cockpit (run) |
| Body | flex | Screen content; scrolls only inside the body (DECISIONS 12-09) |
| Primary action band | 56 | START, Confirm, Equip (thumb zone) |
| Dock | 56 | Station nav (Campfire only) |
| Safe bottom | `inset-bottom` | Gesture bar; nothing interactive |

- **Columns:** 4 columns, 8 ap gutter, 12 ap side margin. Card grids use 3 columns (level-up, bag 5 columns at a 64 ap cell).
- **Spacing scale (ap):** 2, 4, 8, 12, 16, 24, 32. Nothing in between.
- **Thumb zone:** the bottom 40% of the screen holds primary actions and in-run controls. The top 15% is read-only status.

### 2.2 Safe areas (PWA full screen)

| Rule | Status |
|---|---|
| `viewport-fit=cover` and `display: fullscreen` with a standalone fallback | Keep |
| Root containers pad `env(safe-area-inset-top/bottom/left/right)`. A modal's backdrop fills the whole screen, but its window sits inside the insets. | **Polish** (`.sv-modal` has no inset) |
| Every fixed edge element adds its inset: HUD top, chips, charge button, dock, sheet bottom | Mostly done; re-check the stick in `fixed` mode |
| Android pull-down status bar: no tap target in the top 24 ap of the safe area | Polish |
| Notch or punch-hole: nothing critical sits horizontally centred in the top 32 ap (the A15 has a centred punch-hole) | Polish (the timer is centred under it today, so move it ≥ inset + 8 ap) |

### 2.3 Touch targets

| Element | Min hit area | Visual |
|---|---|---|
| Any button or icon button | **44×44 CSS** (≈ 42 ap) | Can be drawn smaller; pad the hit box |
| Primary (START, Confirm) | full width − 24 ap × 52 ap | — |
| HUD manual ability | 84 CSS (keep) | ring + icon |
| Dock station | 1/n width × 52 ap | icon 32 ap + label |
| List row | 48 ap tall | — |
| Gap between targets | ≥ 8 ap | — |

Current problems: `.sv-hud-top .sv-pause` is 26×24 (**Polish → 44**), `.mn-rec-btn` and `.mn-tree-btn` are about 24 px tall (**Polish**), and the level-up Pin and Banish minis are small (**Polish**).

### 2.4 Z-layers (one token table, replacing the 17 ad-hoc values from 0 to 80)

| Token | z | Contents |
|---|---|---|
| `--z-canvas` | 0 | game canvas, floor |
| `--z-world-ui` | 10 | canvas-drawn: nameplates, damage text, edge chevrons |
| `--z-hud` | 20 | HUD cockpit, chips, charge button, stick |
| `--z-banner` | 30 | announce banners, toasts |
| `--z-screen` | 40 | full screens (Campfire, stations) |
| `--z-sheet` | 50 | bottom sheets, popovers |
| `--z-modal` | 60 | modal windows (level-up, pause, run end, trader, reliquary) |
| `--z-confirm` | 70 | confirm dialogs on top of modals |
| `--z-toast` | 80 | system toasts (save, error) |
| `--z-dev` | 90 | dev menu (dev builds only) |

### 2.5 Modal rules

1. **One modal at a time.** A confirm can stack on it, nothing else. A new request queues (for example: level-up waits for the reliquary).
2. A modal in the run **pauses the sim** (already true for level-up, trader, reliquary, pause and settings).
3. The backdrop is `#05040a` at 70%, a solid colour with no blur (blur is costly on the A15).
4. The window uses the 9-slice frame at integer S, is max 360 ap wide, has a header plaque at the top, and actions at the bottom in the thumb zone.
5. **Closing:** Android back or swipe-back closes it. The ✕ sits top-right at 44 CSS. Tapping the backdrop closes **only** non-decision modals (info, records). It never closes the level-up, a confirm or the run end.
6. **Choice modals** (level-up, reliquary) ignore input for 250 ms on open, so a thumb that was still steering doesn't make an accidental pick. **Missing**: add it.
7. Bottom sheet (`V2Sheet`) for settings and long info: it slides up and is drag-down closable. Popover (`V2Popover`) for tooltips and item detail, anchored and auto-flipped inside the safe area.

---

## 3. Typography

### 3.1 Fonts in use today (verified)

| Font | Source | Used for | Verdict |
|---|---|---|---|
| Cinzel 600-800 | Google CDN | Screen titles, HUD wave, timer, Lv, chip "Lv", banners, elite nameplates (canvas, 9 px) | **Drop from UI.** It's a vector serif, not pixel, and blurs at 8 to 11 px. |
| Pixelify Sans 400-700 | Google CDN | Numbers and labels (25 rules) | **Keep** (body or labels) |
| Silkscreen 400/700 | Google CDN | Fallback, plus a few `screens.css` labels | **Keep** (tiny labels, numbers) |
| Plus Jakarta Sans | Google CDN | `styles.css` base, some body text | **Drop** |
| Georgia | system | `.v2-trow-text`, shelf and loadout copy | **Drop** |
| system-ui | system | HUD counters, canvas damage digits, landmark labels (`bold 9-13px sans-serif`) | **Drop** (§6: bitmap digits) |

### 3.2 Target roles and ramp

All sizes are at integer multiples of the font's pixel grid, so every glyph stem is a whole number of art px. The CSS size is `n·S/dpr`, set through tokens.

| Role | Font | Size (ap) | Case | Colour | Outline / shadow | Use |
|---|---|---|---|---|---|---|
| **Wordmark** | art (logo.png) | — | — | — | baked in | Title, loading screen |
| **Title** | **OWNER DECIDES** (rec: *Jacquard 24* gothic pixel, or the Pixelify Sans 700 fallback) | 24 / 32 | Title Case | `#ffe6a8` parchment-gold | 1 ap `#0b0a10` outline + 1 ap shadow (down-right, `#3a1d10`) | Screen headers, banners, boss name |
| **Header** | Pixelify Sans 700 | 16 | UPPER | `#f4e4c1` | 1 ap outline | Panel headers, card names, tab labels |
| **Body** | **OWNER DECIDES** (rec: Pixelify Sans 400/500) | 12 (min) / 16 | Sentence | `#e6dcc8`; muted `#9a93a6` | 1 ap shadow on art backgrounds, none on flat panels | Descriptions, tooltips, settings |
| **Numbers (UI)** | Silkscreen 700, or the bitmap digit atlas | 8 / 16 | — | per meaning (§4) | 1 ap outline always | HP, timer, currencies, costs, stats |
| **Numbers (combat)** | bitmap digit atlas (art, §6) | 7-ap digit × scale 2/3/4 | — | §6 | baked 1 ap outline | Damage, heal, gold pickups |
| **Tiny label** | Silkscreen 400 | 8 | UPPER | `#c9c2d6` | 1 ap outline | Lv tags, badges ("NEW", "MAX"), stat abbreviations |

Rules:
- **The minimum on-screen text is 8 ap (≈ 8.5 CSS on the A15), only for Silkscreen tiny labels.** Body is never below 12 ap.
- Numbers use tabular widths. A changing number (timer, HP, gold) never moves the layout.
- Outline means a 1 ap dark ring. In CSS it's `text-shadow` at the 8 one-ap offsets in `#0b0a10`, or `-webkit-text-stroke` for headers. Never use blurred shadows on pixel text.
- No `letter-spacing` on pixel fonts (it breaks the grid). No faux bold or italics.
- Line height = 1.25 × size, rounded to whole ap.
- **Self-host the fonts** (`/fonts/*.woff2`, subset Latin + Latin-Ext + Cyrillic where the font has it) so the installed PWA works offline. Preload the two main faces and use `font-display: block` on the HUD to avoid a FOUT flicker. **H, P0.**

### 3.3 Localisation headroom

- Allow **+35%** string length (German and French) on buttons, tabs and card names, and **+50%** on single-word labels. Elements shrink in 2 steps (16 → 12 ap) before they ellipsize. They never wrap mid-word.
- Check glyph coverage per font before committing a language. Silkscreen is Latin only. Pixelify Sans covers Latin and, to verify, Cyrillic. CJK needs a separate pixel face (for example, a Zpix-class 12 px font).
- No text baked into art. Exceptions: the wordmark, and the decorative "START" on `btn_start*`, which should be replaced by a live label.
- All UI strings sit in data or a string table with ids (`ui.campfire.start`). Today strings are inline in the TSX and banners are inline in `sim.ts`. **H, P2:** extract them when the first language is planned.
- Numbers are formatted through one helper (`format.ts`): thousands as `1.2k` and `3.4M`, with time as `m:ss`.

---

## 4. Colour and UI palette

Final hexes are owned by the art bible's master palette. The values below are the UI roles, and the art bible quantises them to its nearest swatches.

### 4.1 Frames and surfaces

| Role | Hex | Notes |
|---|---|---|
| Outline / ink | `#0b0a10` | every frame, icon and text outline |
| Panel fill (dark) | `#16141f` | main window fill, flat with a 2-tone dither edge |
| Panel fill (raised) | `#221e2e` | cards and rows |
| Frame iron (light, mid, dark) | `#8a8699` / `#4d4a5c` / `#2a2733` | default frame |
| Frame gold (light, mid, dark) | `#ffe08a` / `#d9a441` / `#7a5220` | primary buttons, selected, legendary chrome |
| Frame blood (light, mid, dark) | `#ff6b5a` / `#c0392b` / `#5e1410` | danger, destructive, boss |
| Ley accent | `#5fe3ff` | selection glow, focus, the Ley theme |
| Text main / muted / disabled | `#f4e4c1` / `#9a93a6` / `#5a5566` | — |

### 4.2 Rarity (gear and level-up cards); current values from `data/gear.ts`

| Rarity | Current | Target | Shape cue |
|---|---|---|---|
| Common | `#c9ccd6` | `#c9ccd6` | plain iron frame |
| Uncommon | `#5cd675` | `#6cff7a` (brighter) | 1 corner gem |
| Rare | `#4f9dff` | `#4fa8ff` | 2 corner gems |
| Epic | `#b06cff` | `#c06cff` | 4 gems + inner line |
| Legendary | `#ff9a2e` | `#ffa22e` | gold frame + animated 2-frame shine |
| Mythic (reserved; `item_frame_red` exists) | — | `#ff3b5c` | blood frame + pulse |

### 4.3 Currencies (`data/currencies.ts`)

| Currency | Current | Target | Icon id |
|---|---|---|---|
| Gold | `#e0b84a` | `#ffd147` | `gold` |
| Scrap | `#a8b0c2` | `#b8c0d2` | `scrap` |
| Ley Gems | `#5fc8ff` | `#5fe3ff` | `leyEmber` (alias `leyGems`) |
| Reroll Tokens | `#6fcf97` | `#7affc0` | `rerollToken` |
| Talent Essence (in-run) | — | `#c08bff` | `talentEssence` |
| Warden Trophies | — | `#ff6b5a` | **Missing** (uses the painted `item_skull_crowned`) |

### 4.4 Status and combat

| Meaning | Hex |
|---|---|
| HP / damage taken | `#e8323a` fill, `#ff6b5a` hi |
| Heal | `#5dff6e` |
| Shield / barrier | `#9fe8ff` |
| XP | `#5fe3ff` → `#2f8fff` |
| Crit | `#ffd147` |
| Burn / Fire | `#ff8a2e` |
| Frost / Chill | `#8fdcff` |
| Poison / Nature | `#9dff3a` |
| Bleed | `#d0203a` |
| Arcane | `#c06cff` |
| Radiant | `#fff2a8` |
| Shadow | `#8a5cff` |
| Warning / telegraph | `#ff4a2e` |
| Success / done | `#6cff7a` |
| Locked | `#5a5566` + lock icon |

### 4.5 Class accent colours

| Class | Current `color` | Current resource | **Proposed accent** | Resource bar | Clash check |
|---|---|---|---|---|---|
| Warrior | `#c8a46a` tan-gold | `#d45238` Rage red | **`#e8323a` red** | Rage `#ff4a2e` | close to HP red: the Warrior's HUD accent uses the frame, never the HP bar |
| Mage | `#7f9cff` | `#3c78de` | **`#7a6cff` blue-violet** | Mana `#4f8dff` | — |
| Paladin | `#d8433a` red | `#f0d27a` | **`#ffc93c` gold** | Zeal `#fff2a8` | close to Legendary orange and Crit gold; tolerable because of different shape cues |
| Hunter | `#5cd675` | `#7ee695` | **`#4fd65c` green** | Focus `#a8ff7a` | **= Uncommon `#5cd675` today**. Shift the Hunter to `#3fbf5a` or move Uncommon to the brighter `#6cff7a` |
| Rogue (next) | — | — | **`#a64dff` purple** | Energy `#ffe14a` | near Epic `#c06cff`; keep Rogue darker and redder |

**OWNER DECIDES:** swap Warrior and Paladin to red and gold as proposed. This changes `classes.ts color`, banners and emblem tints. *Recommendation: yes.* The current mapping (red Paladin, tan Warrior) is unintuitive, and Paladin gold reads "holy". Do it in one commit with the class banner art.

---

## 5. Component kit

**All UI art follows the same pixel-scale rule as the art bible.** It's drawn at native ap, cut as a 9-slice with corner sizes in whole ap (8, 12 or 16), and shown at integer S with `image-rendering: pixelated`. `border-image-slice` and `border-image-width` are both in native px × S. One manifest (`public/assets/ui-px/manifest.json`, `{file, w, h, slice:[t,r,b,l]}`) replaces the ui-pack, ui-v2, hud, menu and ui-pixel manifests. One stylesheet (`ui.css`, prefix `ds-`) replaces the 8 files. Components live in one `ui/kit/` React module, which merges `UiPrimitives`, `V2` and `OrnateUI`.

| Component | Spec (ap, native) | States | Current asset / code | Status |
|---|---|---|---|---|
| **Panel frame** (dark, gold, blood) | 9-slice, 12 ap corners, 2 ap iron rim, 1 ap ink outline, flat fill + 1 ap inner highlight | — | `ui-pixel/panel_frame.png` (520×259, slice 56), `ui-v2/frame_window_thin`, `hud/frame_panel` (unused), `ui-pack/panels/*` | **Rebuild** (G: native 48×48 sheets) |
| **Header plaque / nameplate** | 9-slice, 8 ap ends, 24 ap tall; title text centred | — | `HeaderPlaque` → ui-pack `plaque_banner_large` (dragon border); `ui-v2/plaque_label` | **Rebuild** (replaces the dragon border) |
| **Top bar** | 40 ap strip: back (44 CSS) · title · currency pills · gear | — | `UiTopBar` + `ui-v2/topbar_strip`, `ui-pixel/topbar_frame` | **Polish** (art swap) |
| **Button: primary** (gold) | 9-slice 8 ap, ≥ 52 ap tall, label Header 16 | normal / pressed (down 1 ap, darker top) / disabled (iron, 50% label) / focus (1 ap ley outline) | `ui-v2/btn_wide_gold`, `btn_start*`, `title-pixel/btn_play` | **Rebuild** (art), **Keep** (`V2Button` API) |
| **Button: secondary** (iron) | same, iron | same | `btn_wide_dark`, `btn_small_dark` | Rebuild |
| **Button: danger** (blood) | same, blood | same | `btn_wide_red`, `btn_small_red` | Rebuild |
| **Icon button** | 32 ap square or round frame, 16 ap icon (hit 44 CSS) | normal / pressed / on / disabled | `btn_icon_round`, `ui-pixel/icons/ui/*` (back, close, pause, settings) | Rebuild |
| **Tabs** | segmented 9-slice, 28 ap tall, optional 16 ap icon | off / on (gold rim + raised) / locked | `V2Tabs` + `ui-pixel/btn_tab_on/off`, `menu/tab_btn*` (unused) | **Polish** |
| **Dock (station nav)** | 56 ap strip, 4 to 5 stations, 32 ap icon + 8 ap label | off / on (lit + 2 ap raise) / badge | `v2-dock-strip`, `dock_station_on/off` | **Polish** (icons → 32 ap pixel) |
| **Bar: HP** | frame 9-slice (4 ap caps) + fill tile, 10 ap tall in the HUD; numbers overlaid at 8 ap | normal / low (<30%: fill pulses 2 frames + `glow_lowhp` vignette) / shielded (cyan overlay segment) / damage trail (white chunk drains after 0.3 s) | CSS gradient `.sv-hp-fill`; `hud/bar_hp_frame` unused | **Rebuild** |
| **Bar: XP** | 6 ap tall, segmented every 10% | fill / level-up flash | `.sv-xp-wrap` (ui-pack `item_frame_gray_dark` as a border image) | Rebuild |
| **Bar: resource** | 6 ap, class resource colour, label in the tiny font | burst-ready (shine sweep) | `.sv-res` with an inline colour | Polish |
| **Bar: boss** | top of screen, full width − 24 ap, 12 ap tall, skull end-cap, name plate above, phase ticks | phase change flash, enrage tint | **none**: the Warden bar is 80×7 world px over its head, drawn on the canvas | **Missing** (art exists: `hud/frame_boss`, `boss_skull`) |
| **Cooldown ring** | 32 ap slot ring + radial sweep (8 or 16 steps, pixel-stepped, not smooth) + ready flash | cooling / ready / active (`sv-charge-on`) / locked | `.sv-charge-cd` is a **vertical** dark fill, not a ring; `ring_slot` is hidden | **Rebuild** |
| **Ability slot (HUD chip)** | 24 ap round frame, 16 ap icon, Lv tag in tiny font underneath | cooling (sweep) / max ("MAX" gold) / new (pop) | `.sv-chip`, spiked ring per kit.css | Polish |
| **Item slot** | 32 ap square 9-slice by rarity, 32 ap icon inside a 2 ap inset, +N enhance tag top-right, rarity gems | empty (silhouette 50%) / filled / selected (ley rim) / locked / new (dot) | `V2ItemSquare` + `ui-v2/frame_item_sq_*`; `ui-pack/item_rarity/*` (7) | Rebuild (art) |
| **Skull slot** (Altar seals) | 32 ap | empty / rarities | `V2SkullSlot`, `frame_slot_skull_*` | Polish |
| **Card: level-up** | 104×168 ap tall card, rarity frame, 32 ap icon at ×2, name Header, body 12, tags row, badge | normal / pinned / fusion-ready (gold pulse) / disabled | `frame_card_tall_{common,rare,epic,legendary}` + `.v2-draft-card` | Polish (layout, §8.12) + Rebuild (art) |
| **Card: class** (carousel) | 120×192 ap, master art window, name plate, Lv ring | normal / selected (gold + raise) / locked (silhouette + lock + "Lv N") | `menu/card_class{,_hi,_locked}`: **unused** | **Missing** (wire it) |
| **Spec button** | 96×64 ap, spec art crop + emblem + name | off / on / locked (art at 40% + lock) / info | `.sv-spec-row` (CSS); `menu/spec_btn*` unused | Polish |
| **Talent node** | small 24 ap, big 32 ap, links 2 ap | locked / available / owned / keystone | `TalentsV2` CSS; `menu/node_*`, `link_*` unused | Polish (wire the art) |
| **List row** | 48 ap 9-slice row, icon left, text, value right | normal / selected / disabled | `frame_list_row` | Rebuild |
| **Tooltip / popover** | 9-slice 8 ap with a 6 ap pointer; max 280 ap wide; title + body + stat lines | — | `V2Popover`, `frame_popover` | Polish |
| **Bottom sheet** | full width, 12 ap top corners, grab handle 24×4 ap | — | `V2Sheet`, `frame_sheet_bottom` | Polish |
| **Badge** | 8 ap tiny font in a pill 9-slice (4 ap caps) | NEW (ley) / MAX (gold) / LOCKED (grey) / count (red dot) | `UiBadge`, `menu/badge_{new,owned,locked}` unused | Polish |
| **Currency pill** | 16 ap icon + number (Silkscreen 8 or 16) in a pill | flash on gain (§10) | `v2-currency-pill`, `ui-v2/currency_pill` | Polish |
| **Toggle** | 32×16 ap, 2-frame knob | off / on / disabled | `UiToggle` + ui-pack `toggle_on/off` | Rebuild |
| **Slider** | 4 ap track 9-slice + 12 ap knob, value at right | — | `UiSlider` + `slider_handle` | Rebuild |
| **Checkbox** | 16 ap | — | ui-pack `checkbox_*` | Rebuild (or drop it for toggles) |
| **Pager dots / arrows** | 6 ap dots, 24 ap arrows (44 hit) | on / off | `V2Pager`, `page_dot_*`, `menu/arrow_*` | Polish |
| **Divider** | 1-tile repeat, 4 ap tall, gold or iron | — | `OrnateDivider`, `divider_thin`, ui-pack dividers | Rebuild |
| **Joystick** | base 48 ap ring, knob 20 ap; opacity per setting | idle / active | CSS radial gradient; `hud/stick_base/knob` unused | **Rebuild** (wire the art) |
| **Lock overlay** | 16 ap lock icon + "Lv N" tiny label | — | `locked.png`, `status_lock` | Polish |

---

## 6. Combat text

### 6.1 How it works now

| Aspect | Now (`sim.ts pushText`, `renderer.ts` ~l.1724) |
|---|---|
| Types | Enemy damage only: normal (white `#f2f2f2`) and crit (gold `#ffd147`). `showText=false` hides it for thorns, shatter, chain bursts and synergy sweeps. |
| Glyphs | Digits 0-9 drawn once from `bold 22px system-ui` with a 4 px `#120c08` stroke into an 18×26 atlas (no `-`, `+`, `k` or letters). |
| Size | ×0.5 normal (9×13 world u), ×0.62 crit, then × canvas scale (~1.34 on the A15 at medium), so about **12 to 16 device px tall: hard to read**. Not integer scaled. |
| Motion | Rises linearly at 32 u/s; life 0.6 s; alpha `min(1, life×3)` (fades over the last 0.33 s); x jitter ±5 u; no pop or scale curve. |
| Cap | Hard cap of 48 live texts; **new ones are dropped** (so the newest big hits can vanish in a horde). Pooled, no allocation. Skipped off-screen. |
| Merge | none |
| Player damage / heal / shield / miss | none (the hurt flash, sprite blink, screen shake and `buzz` give the feedback) |
| Toggle | Settings → Damage numbers (`renderer.showDamage`) |
| Pickups | no text; currency counters in the HUD update silently |
| Banners | DOM: `.sv-elite-banner` (Cinzel 28 px title + 14 px sub, sim colour, `ELITE_RULES.bannerSeconds`); `.sv-banner` for Fusion ("Fusion! name", 2.6 s pop). Source: `sim.banners` with ~30 call sites (elite, boss, events, secrets, landmarks, mutators). |
| Name plates | Elites: canvas `700 9px Cinzel` + 60×6 bar. Warden: 80×7 bar, no name. Dark Trader: a Cinzel label. Landmarks: `bold 9px sans-serif`. |

### 6.2 Target

**Glyph source:** a G-drawn **bitmap number atlas** (`ui-px/digits.png`). Glyphs `0-9 + - k M ! % ×`, plus the words MISS, IMMUNE, BLOCK, CRIT, as a 5×7 ap base face plus a heavy 7×9 ap face for crits. Each comes as a white fill on a 1 ap baked `#0b0a10` outline, tinted at runtime by drawing pre-tinted rows (build the rows once at load, per colour below; no per-frame `fillStyle` on text). **Draw in screen space** after the world pass, at integer S × size step, so numbers stay crisp and the same size at any zoom.

| Type | Colour (fill / hi) | Size step | Font | Motion | Notes |
|---|---|---|---|---|---|
| Normal hit | `#ffffff` | ×2 (5×7 base → 10×14 ap) | base | pop 0→1.2→1.0 over 80 ms, rise 24 ap with ease-out over 0.55 s, fade over the last 0.15 s | — |
| Crit | `#ffd147`, `#fff2a8` hi | ×3 heavy | heavy | pop 0→1.5→1.1 (100 ms), 2 ap shake for 60 ms, rise 28 ap, life 0.8 s | "!" suffix; a ≥ 4× avg-hit crit adds a 1-frame white flash |
| Big hit (≥ the top 5% this minute) | `#ff8a2e` | ×4 heavy | heavy | same as crit, life 1.0 s | at most 1 per 0.25 s |
| DoT tick (burn, poison, bleed) | element colour §4.4 at 85% | ×1 (5×7) | base | no pop; drift 12 ap; life 0.45 s | **always merged** (6.3) |
| Heal (player) | `#5dff6e` | ×2 | base, "+" prefix | rises from the player, 0.7 s | merged per 0.5 s |
| Shield gained / absorbed | `#9fe8ff` | ×2 | base, shield glyph | rises / sinks | merged |
| Miss / Immune / Block | `#9a93a6` / `#c06cff` / `#9fe8ff` | ×2 word | word sprites | small pop, no rise, 0.5 s | at most 1 per target per 0.5 s |
| **Player damage taken** | `#ff3b3b`, "-" prefix | ×2 | base | pops at the player, falls 8 ap + red edge flash | merged per 0.3 s; **always shown, even with numbers off**, as the HP-bar trail. The number itself follows the setting. |
| Pickup: gold | `#ffd147` "+12" + 8 ap coin glyph | ×1 | base | flies to the HUD gold counter (0.4 s ease-in), counter pops | merged per 0.5 s per currency |
| Pickup: XP | none (the bar shows it) | — | — | — | — |
| Pickup: Ley Gem, chest, key | currency colour, word + icon | ×2 | — | toast slot (6.4) | — |

### 6.3 Stacking and merging

1. **Per-target merge window 0.15 s.** A hit on a target that has a live text younger than 0.15 s of the same type adds to it. The number updates, re-pops (scale 1.15) and extends its life. That cuts horde text by roughly 60 to 80%.
2. **DoT:** one accumulating number per target per element, shown every 0.5 s.
3. **Spread:** new texts on the same target take the next slot in a 3-slot fan (−6, 0, +6 ap x; staggered 4 ap y) instead of random jitter.
4. **Priority on cap:** when full, **evict the oldest normal hit**, never a crit or a player-damage text. Today the newest is dropped.
5. **Thresholds:** a normal hit under 2% of the target's max HP is hidden when more than 60 enemies are on screen (big mobs only show crits and big hits).

### 6.4 Caps for performance (A15 budget)

| Item | Cap |
|---|---|
| Live damage texts | 40 (quality low: 24) |
| Live DoT texts | 12 |
| Pickup flyers | 8 |
| Draw cost | 1 `drawImage` per glyph from the pre-tinted atlas; 0 `fillText` per frame anywhere in the run. **Rebuild** the elite nameplates, the Trader label and the landmark labels to atlas text too (they use `fillText` + Cinzel today). |
| Settings | Damage numbers: **All / Crits only / Off** (replaces the bool). "Reduced effects" forces Crits only + no big-hit flash. |

### 6.5 Announce banners and toasts

| Kind | Position | Look | Duration | Queue |
|---|---|---|---|---|
| **Major banner** (boss awakens, act clear, secret found, Endless) | 30% from top, full width | Title font 24-32 ap in the sim colour + 1 ap outline, sub Body 12 in parchment; a 9-slice ribbon (`hud/band_top`) behind | in 150 ms scale 1.3→1 / hold 1.8 s / out 200 ms | max 1 visible; queue, merge duplicates |
| **Minor banner** (elite incoming, event, landmark, mutator) | 22% from top | Header 16 + Body 12, no ribbon | 1.6 s | collapses to a toast if a major is showing |
| **Fusion** | centre | fusion icon 32 ap ×3 + name, gold burst behind | 2.0 s | — |
| **Level-up flash** | full screen | `hud/glow_levelup` 2-frame flash + "LEVEL UP" Title 32 | 0.5 s, then the modal | — |
| **Toast** (pickup word, quest done) | above the chips, left | 16 ap icon + Body 12 in a pill | 1.4 s | stack 3, newest at the bottom |

Today: elite and Fusion banners are **Polish** (font + ribbon); the level-up flash and toasts are **Missing**.

### 6.6 Boss name plate

**Missing.** Top-screen boss bar (§5) at y = HUD bottom + 8 ap: name in Title 16 (`ENEMIES[boss].name`), the epithet underneath in tiny 8, phase ticks from `WARDEN_PATTERNS`, damage trail, and an enrage tint below 35% (the current canvas colour logic). The overhead canvas bar is removed for bosses. Elites keep a compact overhead plate: atlas text at 8 ap + a 40×4 ap bar + an affix glyph.

---

## 7. HUD (in-run)

Layout at 384×832 CSS. Right-handed default; `leftHanded` mirrors the chips, the charge button and the fixed stick.

| Element | Position | Behaviour now | Target | Status |
|---|---|---|---|---|
| Cockpit panel | top, inset + 4 ap, full width − 12 | panel_frame border image + texture; 2 rows | Pixel 9-slice, 2 rows, **≤ 64 ap total height** | Rebuild (art) |
| Wave name | row 1 left | Cinzel 10.5 px, ellipsis | Tiny 8 UPPER, muted | Polish |
| Timer | row 1 centre | Cinzel 15 px with a cyan glow; counts down from 10:00 | Numbers 16 ap; turns red with a 1 Hz pulse in the last 0:30; offset clear of the punch-hole | Polish |
| Kills / Gold / Essence / Chests | row 1 right | `hud/ic_*` 11 px icons + system-ui 10.5 px | 16 ap icons + Silkscreen 8; gold pops on gain (§10) | Polish |
| Satchel | row 1 | canvas-painted fill icon; shown when carrying | `hud/ring_satchel` + fill | Polish |
| Pause | row 1 far right | 26×24 px, ui_pause icon | 44 CSS hit, 16 ap icon | Polish |
| DEV chip | row 1 | only when DEV_MENU | stripped in release (§8.15) | Keep (dev) |
| Level badge | row 2 left | Cinzel 11.5 "Lv N" in a CSS box | `hud/badge_level` shield + Numbers 16 | Rebuild (wire the art) |
| HP bar | row 2 | CSS gradient, text "hp / max" | §5 HP bar; number shown as current HP only, 8 ap | Rebuild |
| XP bar | row 2 under HP | ui-pack border; "Lv · x/y XP (%)" text | §5; text hidden (bar only), level-up flash | Rebuild |
| Resource bar | row 2 under XP | class colour, name label | §5; label tiny 8 | Polish |
| FPS | row 2 | setting or debug | Keep | Keep |
| Boss bar | — | none | §6.6 | **Missing** |
| Ability chips | bottom-left, inset + 16 | 46 px (40 at 5 chips), vertical dark-fill cooldown, "LvN"/MAX | 24 ap ring ×S, radial pixel sweep, Lv tag tiny 8; max 5 + space for 6 | Polish |
| Manual ability | bottom-right, 84 px, inset + 18 | vertical fill; icon at 45% opacity; `-on` glow while active | 84 CSS; icon 100% with a cooldown sweep; ready = 2-frame shine + haptic tick; active = pulsing ring in the class accent | Rebuild |
| Joystick | floating / dynamic / fixed | CSS circles | `stick_base/knob` art, opacity per setting | Rebuild |
| Edge chevrons | screen edge, 22 px pad | canvas: crimson mini-boss, gold chest, violet landmark, cyan soul-echo | pixel chevron sprite (8 ap) per colour + 2-frame pulse | Polish |
| Low-HP vignette | full screen | none (hurt flash + shake only) | `hud/glow_lowhp` at < 30%, pulse at 1.2 Hz | **Missing** |
| Banners / toasts | §6.5 | — | — | Polish / Missing |
| Hurt feedback | — | sprite blink, shake, `buzz` | + HP trail + red edge flash 80 ms | Polish |

HUD rule: **the centre 60% of the screen stays clear** of permanent UI. Nothing animates at the top except on events.

---

## 8. Screen-by-screen inventory

Flow (DECISIONS 12-09/12-11): **Title → Campfire (class select hub) → [Armory | Altar | Merchant] stations → START → Act modal → Loading → Run (HUD + modals) → Run End → Campfire.** Settings is a sheet from the top-bar gear.

### 8.1 Title (`TitleScreen.tsx`, `px-` classes, `title-pixel/*`)
- **Purpose:** brand moment plus one tap to play.
- **Elements:** `bg_spire.webp` backdrop + glow, fx, vignette; `logo.png` wordmark; PLAY (`btn_play.png` + live label + sub); sub-row Settings and Records (`icon_seals`); Records popover; DEV chip.
- **Status: Polish.** The structure is right. The wordmark and play button are pixel-ish but anti-aliased and high colour.
- **Gaps:** native-res pixel wordmark (G); the PLAY label is live text (Keep); `public/assets/title` (11 files, LivingTitle painted layers) is unused, so delete it or reuse it (audit P1); a build/version string bottom-right in tiny 8; tap-to-start audio unlock.

### 8.2 Campfire / class select hub (`CampfireHub.tsx`, `ClassSelectorBar.tsx`, `CampfireScene.tsx`)
- **Purpose:** choose class, spec(s) and manual, then START. It's the hub for every station.
- **Elements now:** top bar (back, title, gold, scrap and gems, gear, DEV); START (top, with best time and wins); `CampfireShowcase` (hero camp art); `ClassSelectorBar` (‹ › arrows + a horizontal scroll of emblem buttons: **hero bust** + an SVG XP ring + Lv + name); kit window (class name, sub, Lv, XP bar; Specialization row with 3 spec buttons + info tab + locks; Synergy hint; Manual ability selector; seed reroll row); Talents button → `v2-tree-pop` (TalentsV2); Records popup; Act modal; gear quick-swap popover; dock (Hero, Armory, Altar, Merchant).
- **Status: Polish** (the structure matches DECISIONS 12-11). The class row is **Rebuild**.
- **Target, class carousel (must scale to MANY classes):**
  - A snap carousel of **class cards** (§5, `menu/card_class*`, 120×192 ap). The centre card is full size and the neighbours are at ×0.8 and 60% brightness. Swipe or the arrows step 1. Infinite wrap off.
  - Each card shows **master art** (`heroes/<id>_full` or `_camp`), never the in-run sprite or a tiny bust. Underneath: name plate in the class accent, Lv ring, and a lock state ("Unlock: …").
  - Below the carousel: a **page strip** of 16 ap class emblems (one per class, scrolls when there are more than 8) for direct jumps. Swap order: by `CLASS_ORDER`.
  - The selected class tints the campfire glow and the START frame trim with its accent.
  - Performance: lazy-load each master as it nears the viewport (±2 cards).
- **Gaps:** the spec art for the Hunter is missing (§9); spec tiles blur when small (audit G P1); the Records and Talents buttons are under 44 px; the campfire backdrop is painted (`ui-pixel/campfire_bg.webp`, `ui-v2/bg_campfire`), so it needs a pixel scene (G); START uses the painted `btn_start`.

### 8.3 Loadout (inside Campfire: spec, manual, starters, seed)
- **Purpose:** set up the run build.
- **Elements:** spec buttons (1 of 3; Synergy = the last 2 picked), info panel (bonus + starter spell), manual-ability slots (`ui-move-selector`, unlocks at Lv 5, 10, 15), seed reroll row, gear quick-swap.
- **Status: Polish.** Right content; needs the kit spec button, item slots at 32 ap and readable 12 ap body.
- **Gaps:** locked specs and manuals need the unified lock overlay with "Class Lv N" and an Altar hint; the Spec Synergy needs an icon (`syn_*` missing, §9).

### 8.4 Talents / spec trees (`TalentsV2.tsx`, popover from Campfire; Altar Talents tab per DECISIONS)
- **Purpose:** spend class points on per-spec talent nodes (tiers, keystones).
- **Elements:** tier rows, nodes (icon = `tal_<class>_<node>` → fallback `n.icon`), cost, owned state, inspect.
- **Status: Polish.** Nodes are CSS-drawn; `menu/node_*` and `link_*` exist but are unused.
- **Gaps:** wire the node and link art; **Hunter `tal_hunter_*` icons are missing** (they fall back to generic stat icons); the 3 talent `icon` ids `fireDamage`, `frostDamage` and `bleedDamage` resolve to nothing (the aliases point at non-existent `fire`/`frost`), so they show a letter; there's no Altar Tree visual yet (audit future).

### 8.5 Forge / crafting (Armory → Forge tab)
- **Purpose:** Enhance (+1..+5), Reforge stat / reroll values / reroll affix, Salvage → Scrap, Attune.
- **Elements:** item picker, action buttons with `ui-pixel/icons/forge/*` (5 icons), cost pills, result preview.
- **Status: Polish.** The icons are the right family but 128 px, anti-aliased and high colour, so G redraws them at 32 ap.
- **Gaps:** before → after stat compare in a 2-column row; a hold-to-confirm for Salvage of Epic and above; a success pop (§10); the reforge currency's name and icon is still open (DECISIONS 12-09).

### 8.6 Gear / Armory (`ArmoryOverlay.tsx`, Armory → Gear tab)
- **Purpose:** paper doll (8 slots: weapon, helm, armor, gloves | offhand, boots, ring, relic), bag, equip, compare, enhancers.
- **Elements:** class selector (compact), doll with slot frames, Power row, bonuses, bag grid (paged/scroll), item detail popover with stat deltas, Auto equip.
- **Status: Polish** (layout) / **Rebuild** (slot and item art).
- **Gaps:** empty-slot silhouettes are grey and painted (`ui/kit/screens/*` or `iconFor('slot_*')`); **`slot_gloves` and `slot_offhand` don't resolve** (the files are `slotGloves`/`slotOffhand`; ring1 and ring2 also don't resolve) and fall back to a silhouette; gear icons come from `ui-pixel/icons/{weapons,armor,offhands,jewelry}` (128 px painted-pixel); **`gear-px` (44 files) is unused**; "No gear bonuses yet" and Power 0 need styling (audit); rarity frame shape cues (§4.2); compare deltas in green and red with ▲▼ glyphs.

### 8.7 Altar (`AltarTab.tsx`; tabs Talents | Seals | Ascendance)
- **Purpose:** the account-wide progression: seals (quests that unlock), offerings, spec-rank nodes, ascendance.
- **Elements:** seal list (titles such as "The Warden Defeated"), skull slots, inspect panel with the target icon, offer button.
- **Status: Polish.** Mixed painted icons (audit G P1).
- **Gaps:** wire `altarSpecRank 1-3` and the unlock-all-manuals node (audit H P1); the Altar Tree visual; seal progress bars use the kit bar.

### 8.8 Merchant (`MerchantTab.tsx`)
- **Purpose:** Armory Cache (gear roll), Reroll Token, Daily Quests.
- **Elements:** 3 shelves with icon, title, cost pill and buy; daily quest rows with claim.
- **Status: Polish.**
- **Gaps:** the keeper scene and backdrop are painted (`bg_merchant`), so redo them as pixel (G P1); a purchase pop + coin fly (§10); a "max 5" state on tokens; the next quest refresh countdown in Numbers 8.

### 8.9 Records / stats (Campfire popup `mn-rec-card`, Title popover `px-rec-pop`)
- **Purpose:** best time, wins/runs, per-class records, lifetime stats.
- **Status: Polish.** Two implementations: merge them into one `RecordsSheet`.
- **Gaps:** per-class rows show master busts at 32 ap; Numbers font; scrolls in the sheet.

### 8.10 Settings (`SettingsModal.tsx`, a sheet from the gear)
- **Purpose:** Joystick (mode, size, dead zone, opacity, full speed, left-handed), Display (quality, effects, shake, damage numbers, FPS), Audio (SFX and music + volumes), Gameplay (auto-pause, vibration), build string.
- **Status: Polish** (kit toggles and sliders).
- **Gaps:** damage numbers becomes a 3-way (§6.4); add **Text size: Normal / Large** (Large = body 16, labels 12); add a **Colour-blind** rarity mode (shows the rarity letter in the slot corner); Language (later); Reset progress behind a typed confirm.

### 8.11 Pause (in `SurvivorsHUD.tsx`, `v2-pause-win`)
- **Purpose:** resume, build overview, settings, quit.
- **Elements:** head (time, wave), stats grid, build list (abilities + Lv, fusions), Resume / Settings / End run (with confirm).
- **Status: Polish.**
- **Gaps:** ability rows with 32 ap icons + a level pip bar (●●●○○); passive list; tap an ability → tooltip; End run in danger style.

### 8.12 Level-up (`LevelUpModal.tsx`)
- **Purpose:** pick 1 of 3 (unlock, upgrade, stat, fusion), with Reroll, Banish and Pin.
- **Elements:** title + Lv, 3 tall cards (rarity frame, glyph/icon, badge NEW/rarity/Lv→, name, pool Vault/Class, text, tag icons, fusion hint / FUSION ready), Pin / Banish (N) minis, Reroll (wide gold).
- **Status: Polish** (the audit says it's small with empty space at full height).
- **Target:** cards fill the height: **3 stacked horizontal cards** (full width − 24 × 128 ap) in portrait, a VS-style list instead of 3 thin columns. Icon 32 ap ×2 left, name Header 16, "Lv 2 → 3" in Numbers, text Body 12 (2 lines max), tags 16 ap. Fusion-ready card = gold animated frame + a fusion icon. Reroll / Banish / Pin as a bottom row of 3 icon buttons with counts. A 250 ms input guard (§2.5). The **level-up flash** precedes it (§6.5).
- **Gaps:** the 11 newer fusion synergy icons are missing (§9).

### 8.13 Results / death (`RunEndModal.tsx`)
- **Purpose:** outcome, score, rewards, class XP, loot, back to Campfire.
- **Elements:** head (Victory or Fallen), stats (time, kills, damage, level), fusions, Descent Score, class XP bar, currency pills, gear found (bag grid + detail pop), actions.
- **Status: Polish.**
- **Target:** a sequenced reveal (§10): outcome banner → stats count up (0.6 s) → score → class XP fill with a level-up ding → currencies fly in → gear cards flip by rarity (legendary last, with a shine). A tap skips to the end state. Death shows the killer's name + icon.

### 8.14 Act transition / loading (`RunLoadingScreen.tsx`, Act modal in Campfire)
- **Purpose:** choose the act (`ui-act-modal-card`), then a loading screen (wordmark + progress bar), then the run.
- **Status:** Act select **Polish**; loading **Polish**; **between-act transition: Missing** (RunState has no act-clear state; Act 2 isn't built).
- **Target:** act card = act art + name + duration + mutators. Loading = pixel progress bar (kit) + rotating tip text (Body 12). Act clear = major banner "ACT I CLEARED" → descent animation (fade through black with the next act's name in the Title font) → a short reward recap.

### 8.15 Dev menu (`DevMenu.tsx`, `RunDevMenu`)
- **Purpose:** currencies, gear gen, spawn enemies, abilities, timeskip, talents.
- **Status: Keep** for dev. Its skin is low priority.
- **Release rule (P0):** `DEV_MENU` must be **false in release builds**. Gate it by a build flag: `import.meta.env.DEV || import.meta.env.VITE_DEV_MENU === '1'`. The `?dev=1` localStorage unlock works **only** on test builds (`VITE_CHANNEL=test`). In release, tree-shake `DevMenu` and lazy-load it otherwise (audit 12-09 #4, #6). Add a test that asserts that `DEV_MENU === false` when `VITE_CHANNEL=release`.

### 8.16 In-run modals: Trader, Reliquary (`TraderModal.tsx`, `ReliquaryModal.tsx`)
- **Status: Rebuild.** Legacy `sv-plaque-h2` markup, not through the kit (audit 12-09 #2).
- **Target:** reuse the level-up card layout (Reliquary = 1 of N rewards) and the merchant shelf rows (Trader = offers with a gold cost).

### Screen summary

| Screen | Status | Biggest gap |
|---|---|---|
| Title | Polish | native pixel wordmark; delete unused `title/` |
| Campfire hub | Polish | class carousel with master art (Rebuild) |
| Loadout | Polish | spec, manual, lock UI to the kit |
| Talents | Polish | Hunter talent icons, node art |
| Forge | Polish | 32 ap forge icons, compare row |
| Armory | Polish/Rebuild | slot art, gloves/offhand ids, gear-px |
| Altar | Polish | spec-rank nodes, tree visual |
| Merchant | Polish | pixel keeper scene |
| Records | Polish | merge 2 versions |
| Settings | Polish | text size, damage numbers 3-way |
| Pause | Polish | build view |
| Level-up | Polish | full-height stacked cards |
| Results | Polish | sequenced reveal |
| Act transition | Missing | act clear flow |
| Trader / Reliquary | Rebuild | kit layout |
| Dev menu | Keep (dev) | release flag |
| HUD | Rebuild (skin) | boss bar, cooldown ring, pixel bars |

---

## 9. Icon spec

### 9.1 Format

| Family | Native size | Shown at | Colours | Notes |
|---|---|---|---|---|
| Abilities (active, fusion, movement, spec synergy) | **32×32** | ×S (HUD chip), ×2S (cards) | ≤ 16 incl. outline | Full-bleed on a dark bg tile; 1 ap ink outline; light from the top-left |
| Passives / stats | 32×32 | ×S | ≤ 16 | Symbol on transparent |
| Gear (per slot × archetype × rarity tint) | 32×32 | ×S, ×2S | ≤ 16 | Transparent; the rarity shows in the frame, not the icon |
| Currencies | 32×32 + **16×16 tiny** | pills, HUD | ≤ 12 | Tiny variants hand-drawn, not downscaled |
| Tags / damage types | **16×16** | card tag rows | ≤ 8 | — |
| Status effects | 16×16 | buff row, tooltips | ≤ 8 | — |
| Specs (emblems) | 32×32 + spec art panel 96×64 | spec buttons | ≤ 16 / ≤ 32 | Spec art is a scene crop, pixel |
| Class emblems | 16×16 and 32×32 | carousel page strip, records | ≤ 16 | — |
| UI glyphs (back, close, settings, pause, info, lock, check, plus, star, alert) | 16×16 | buttons | ≤ 6 | — |
| Stations (dock) | 32×32 | dock | ≤ 16 | Campfire, Armory, Altar, Merchant (+ future) |

Rules: no anti-aliasing, 1-bit alpha, no magenta fringe (run `defringe_pack.py --check`), palette from the art bible, same light direction. **No current icon passes** (§0 F1). The 96 px painted spell icons and 64 px symbols are all replacement targets (audit R3-R8).

### 9.2 Naming by id

- File = `<id>.png` in `src/survivors/ui/icons/`; `iconFor(id)` resolves `PUBLIC_ICONS` → file → `ALIAS`. **Keep** this system. It's the right shape.
- Ids, by family: ability `<abilityId>`; fusion synergy `<synergyId>`; spec `spec_<name>`, spec art `specart_<name>`; spec synergy `syn_<name>`; talent `tal_<class>_<node>`; stat `<statId>`; currency `<currencyKey>`; gear slot `slot_<slot>` (snake-case; rename `slotGloves` → `slot_gloves`, `slotOffhand` → `slot_offhand`, `slotEmpty`/`slotLocked` → `slot_empty`/`slot_locked`); tags `tag_<tag>`; status `st_<effect>`; enhancer `enh_<id>`; companion `comp_<id>`; power-up `pu_<id>`; class `class_<id>`; UI `ui_<name>`; stations `station_<name>`.
- Move the `PUBLIC_ICONS` paths (stats, forge) into `ui/icons/` so there's one location. Delete the ALIAS entries once ids are renamed. Keep the ALIAS for genuinely shared art (for example, the `heal` → `potion` power-up).
- Add a **test**: every id in ABILITIES, PASSIVES, MOVEMENT, SYNERGIES, SPEC_SYNERGIES, ENHANCERS, CURRENCIES, GEAR_SLOTS, GEAR_STATS, talent nodes and classes resolves through `iconFor` (extends the classKit checker, audit H P1).

### 9.3 Coverage today (scripted check via `iconFor` rules, 2026-12-17)

| Family | Total | Resolve | Via alias (shared art) | **Missing** |
|---|---|---|---|---|
| Abilities (class 4×6 + shared 8) | 32 | 32 | 4 shared (chainFrost, soulHarvest, spireBolt, cinderRing borrow other spells) | 0 (but all are painted 96 px) |
| Passives | 12 | 12 | 9 borrow ability or stat icons | 0 unique art for 9 |
| Movement / manuals | 14 | 14 | 0 | 0 |
| Specs | 12 | 12 | 0 | 0 |
| **Spec art** | 12 | 9 | — | **3: `specart_beastmaster`, `specart_marksman`, `specart_trapwright` (Hunter)** |
| **Fusion synergies** | 21 | 10 | — | **11: ironTempest, bloodHarvest, permafrostArc, voidSingularity, solarJudgment, hallowedPyre, packAmbush, pinnedPrey, venomousVolley\*, explosiveSnare\*, alphaPredator\*** (\* = an alias points them at unrelated art: boneVolley, fireball, crit) |
| **Spec synergies** | 12 | 0 | — | **12: `syn_bloodletting, syn_ironexec, syn_tempest, syn_thermal, syn_cinder, syn_prism, syn_bastion, syn_verdict, syn_pyre, syn_predatorpack, syn_huntinggrounds, syn_ambush`** |
| **Talent icons** | 4 classes × 9 | 27 | — | **9: `tal_hunter_{dash,keystone,mastery,might,pull,skin,stride,tempo,vigor}`** + node icons `fireDamage`, `frostDamage`, `bleedDamage` (the alias targets `fire`/`frost` don't exist) |
| **Enhancers** (Legendary) | 16 | 0 | — | **16: juggernautsWake, executionersOath, ironBastion, rimeblink, cinderheart, leyConduit, sanguineEdge, warlordsBanner, frostbiteCirclet, arcaneOverflow, dawnbreaker, martyrsCenser, oathkeepersPlate, beaconOfZeal, serpentFang, hawkEye** |
| **Companions** | 2 | 0 | — | **2: wolf, bear** (`companionHound` exists as an ability) |
| Power-ups | 8 | 8 (by `p.icon` → proc*, gold, leyEmber) | — | 0, but 5 share 2 icons (procHand ×2, procVial ×2) |
| Damage tags (`TAG_ICON`) | 12 | 12 | — | 0 (13th, `poison`, aliased to bloodLeech); all 16 ap redraws needed |
| Currencies | 4 (+ Warden Trophy, Essence) | 4 | 2 | **Warden Trophy** (painted ui-pack skull) |
| **Gear slots** | 9 slot keys | 5 | — | **`slot_gloves`, `slot_offhand`, `slot_ring1`, `slot_ring2`** (id mismatch; art exists for 2) |
| Gear stats | 13 | 12 | — | **`regenPct`** |
| Class emblems | 4 | 0 (busts used) | — | **4 + Rogue: `class_warrior/mage/paladin/hunter/rogue`** |
| Status effects | — | — | — | **Missing family**: burn, chill, frozen, poison, bleed, stun, slow, root, mark, shield, frenzy, enrage, kindled, blind (≈14) |
| Banners | 4 | 4 | — | `bannerRogue` for the next class |
| Stations | 4 | 4 | mixed painted | redraw at 32 ap |

**Rogue (next class, CLASS_KIT.md):** about 6 abilities, 3 to 4 movement/manuals, 3 specs + 3 spec art, 3 spec synergies, 9 talents, about 5 fusions, 1 to 2 enhancers, banner, class emblem. That's ≈ 33 icons. Budget them in the same G batch as the 32 ap redraw.

### 9.4 Icon production order (G)
1. **P0 Hunter gap:** 3 specart, 9 tal_hunter, 5 Hunter fusions, 3 Hunter spec synergies, 2 companions, `hawkEye`, `serpentFang`.
2. **P0 Kit:** UI glyphs (16), currencies (32 + 16), stations (32), class emblems.
3. **P1 Spells:** all 32 abilities + 14 movement at 32 ap (replaces the 96 px painted set).
4. **P1:** 12 spec synergies, the remaining 6 fusions, 14 remaining enhancers, status effects, tags at 16 ap.
5. **P1 Gear:** 8 slots × archetype at 32 ap (wire or redo `gear-px`, add gloves and offhand).
6. **P2:** passives get unique art; power-ups get unique art.

---

## 10. Feedback and juice (UI)

| Moment | Visual | Sound hook (`SfxKind`) | Haptic (`buzz`) | Status |
|---|---|---|---|---|
| Button press (any) | down state: art shifts 1 ap down + darker top edge, 60 ms; release springs back | `ui` (**fix the selector**: hook it on the kit `Button`/`IconButton` component, not the `.sv-*` class list) | 8 ms | Polish |
| Disabled tap | 2-frame 2 ap horizontal shake | `uiDeny` (**new**) | 20 ms | Missing |
| Tab / dock switch | lit state + 2 ap raise; content cross-fade 120 ms | `uiTab` (**new**, soft) | — | Polish |
| Currency gain (HUD/menu) | counter pops ×1.2 → 1 over 120 ms, number ticks up over 0.4 s; icon flash | `gold` | — | Missing (HUD) |
| Purchase / craft success | item pops ×1.3 with a 4-frame sparkle; cost pill flies out | `chest` / `clang` (forge) | 15 ms | Missing |
| Enhance +N | frame flashes, a "+N" stamp, rarity-coloured burst | `clang` + `power` | 25 ms | Missing |
| Level-up (run) | glow flash → modal; cards deal in with a 60 ms stagger | `levelUp` | 30 ms | Polish |
| Card pick | the chosen card scales 1.1 and flies to the HUD chip; the others drop out | `ui` + `power` | 15 ms | Missing |
| Fusion ready / made | gold pulse frame / centre burst banner | `synergy` | 40 ms | Polish |
| Rarity reveal (loot, results) | flip; Epic: 4-frame shine; Legendary: screen-edge gold flash + longer hold | `chest`; **new** `legendary` | 50 ms (Legendary) | Missing |
| Manual ability ready | ring shine 2 frames | `uiReady` (**new**, subtle) | 10 ms | Missing |
| Low HP | vignette pulse | heartbeat loop (**new**, optional) | — | Missing |
| Class swap (carousel) | card snap + accent tint sweep on the campfire | `uiSwipe` (**new**) | 8 ms | Missing |
| Lock tap | lock icon jiggle + tooltip "Unlocks at Class Lv N" | `uiDeny` | 20 ms | Missing |
| Results count-up | numbers tick; class level-up ding | `xp` ticks (rate-limited to 20/s), `levelUp` | — | Missing |

Rules:
- Motion is **stepped**: positions snap to whole ap, and scale changes use 2 to 4 discrete steps or sprite frames, not smooth sub-pixel tweens on pixel art. Opacity fades are OK.
- Every UI animation is ≤ 250 ms, except reveals. All of them are skippable by tap. "Reduced effects" turns off flashes, shakes and the sparkle frames.
- The sound hooks live in one `uiFeedback(kind)` helper that calls `playSfx` + `buzz` and checks the settings. Components call the helper, never `playSfx` directly.
- The SFX source is the Sonniss GDC 2026 pass (audit §4). The new kinds to add to `SfxKind` are `uiDeny`, `uiTab`, `uiReady`, `uiSwipe` and `legendary`.

---

## 11. Build order (UI only)

1. **H P0** Self-host the fonts. Add the type tokens and z tokens. Gate DEV_MENU on a release flag. Add safe-area insets on `.sv-modal`. Fix the UI click selector. Raise touch targets to 44.
2. **G P0** Pixel UI Kit at native ap (panels, plaque, buttons, tabs, dock, bars, ring, slots, cards, toggle, slider, badges, digit atlas). Hunter icon gap (§9.4 step 1).
3. **H P0** One stylesheet `ui.css` + a `ui/kit` module + one manifest. Migrate screen by screen (HUD → Campfire → level-up → Armory → Altar → Merchant → run end → title). Delete `kit.css`, `uiPack.css`, `uiV2.gen.*`, `survivors.css` skin blocks and the unused asset folders once nothing references them.
4. **H P1** Combat text v2 (§6), boss bar, cooldown ring, low-HP vignette, banners and toasts.
5. **H P1** Class carousel with master art (§8.2), stacked level-up cards (§8.12), results reveal (§8.13).
6. **G+H P1** 32 ap icon redraw (§9.4), `iconFor` coverage test.
7. **H P2** String table, the act transition, the Altar Tree visual.

---

## 12. OWNER DECIDES

| # | Call | Recommendation |
|---|---|---|
| 1 | **Title font** | A gothic pixel face for titles and banners (*Jacquard 24*, OFL, Google Fonts; verify the glyph set). Fallback: Pixelify Sans 700. **Drop Cinzel** from all UI. |
| 2 | **Body font** | **Pixelify Sans** 400/500 at 12 and 16 ap. Drop Plus Jakarta and Georgia. |
| 3 | Number font | **Silkscreen** for UI numbers and tiny labels, plus a **G-drawn bitmap digit atlas** for combat text. |
| 4 | Class accent swap | **Yes**: Warrior red `#e8323a`, Paladin gold `#ffc93c`, Mage `#7a6cff`, Hunter `#4fd65c`, Rogue `#a64dff`. |
| 5 | Hunter green vs Uncommon green (identical today) | Brighten Uncommon to `#6cff7a` and add gem shape cues; keep the Hunter green. |
| 6 | Virtual UI resolution | 360 ap wide, S = 3 on the A15 (to be confirmed in 01_ART_BIBLE). |
| 7 | Damage numbers default | **On, with merging**; the setting becomes All / Crits only / Off. |
| 8 | Level-up layout | **3 stacked full-width cards** (VS-style) instead of 3 thin columns. |
| 9 | Class select | **Snap carousel of master-art cards + an emblem page strip** (scales to 12+ classes). |
| 10 | Mythic rarity (art exists) | Reserve the colour; don't ship until loot design needs it. |
| 11 | `gear-px` (44 unused pixel gear icons) | Use them as the base for the 32 ap gear set, or delete them; G judges them against the anchor. |
| 12 | Unused `public/assets/title` (painted LivingTitle layers) | **Delete** (the pixel title is the direction). |
