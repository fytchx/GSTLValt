// Centralized UI Asset Pack & Theme Config (public/assets/ui-pack/manifest.csv).
// Every UI frame, button, divider, ornament, control, and icon path lives here
// so future art swaps or new classes require zero JSX rewrites.

import type { Rarity } from '../data/index';
import { iconFor } from './icons';

const BASE = '/assets/ui-pack';

export const UI_PACK = {
  frames: {
    cards: {
      medium: `${BASE}/frames/cards/card_frame_medium.png`,
      ornate: `${BASE}/frames/cards/card_frame_ornate.png`,
      thin: `${BASE}/frames/cards/card_frame_thin.png`,
    },
    headers: {
      bronze: `${BASE}/frames/headers/header_frame_bronze.png`,
      goldGlow: `${BASE}/frames/headers/header_frame_gold_glow.png`,
      grayDisabled: `${BASE}/frames/headers/header_frame_gray_disabled.png`,
      redGem: `${BASE}/frames/headers/header_frame_red_gem.png`,
    },
    hudBars: {
      frames: [
        `${BASE}/frames/hud_bars/bar_frame_01.png`,
        `${BASE}/frames/hud_bars/bar_frame_02.png`,
        `${BASE}/frames/hud_bars/bar_frame_03.png`,
        `${BASE}/frames/hud_bars/bar_frame_04.png`,
      ],
      fills: {
        blue: `${BASE}/frames/hud_bars/bar_fill_blue.png`,
        gold: `${BASE}/frames/hud_bars/bar_fill_gold.png`,
        purple: `${BASE}/frames/hud_bars/bar_fill_purple.png`,
        red: `${BASE}/frames/hud_bars/bar_fill_red.png`,
      },
    },
    itemRarity: {
      empty: `${BASE}/frames/item_rarity/item_frame_gray_dark.png`,
      common: `${BASE}/frames/item_rarity/item_frame_gray_light.png`,
      uncommon: `${BASE}/frames/item_rarity/item_frame_green.png`,
      rare: `${BASE}/frames/item_rarity/item_frame_blue.png`,
      epic: `${BASE}/frames/item_rarity/item_frame_purple.png`,
      legendary: `${BASE}/frames/item_rarity/item_frame_orange.png`,
      mythic: `${BASE}/frames/item_rarity/item_frame_red.png`,
    } satisfies Record<Rarity | 'empty' | 'mythic', string>,
    panels: {
      smallSquare: `${BASE}/frames/panels/panel_frame_small_square.png`,
      tallGem: `${BASE}/frames/panels/panel_frame_tall_gem.png`,
      wideNameplate: `${BASE}/frames/panels/panel_frame_wide_nameplate.png`,
    },
    ringStates: {
      blueGlow: `${BASE}/frames/ring_states/ring_frame_blue_glow_selected.png`,
      gold: `${BASE}/frames/ring_states/ring_frame_gold.png`,
      grayDisabled: `${BASE}/frames/ring_states/ring_frame_gray_disabled.png`,
      red: `${BASE}/frames/ring_states/ring_frame_red.png`,
    },
    squareStates: {
      blueGlow: `${BASE}/frames/square_states/square_frame_blue_glow_selected.png`,
      goldGem: `${BASE}/frames/square_states/square_frame_gold_gem.png`,
      grayDisabled: `${BASE}/frames/square_states/square_frame_gray_disabled.png`,
      rustRed: `${BASE}/frames/square_states/square_frame_rust_red.png`,
    },
  },
  icons: {
    ability: {
      bell: `${BASE}/icons/ability/ability_bell.png`,
      brazier: `${BASE}/icons/ability/ability_brazier.png`,
      eye: `${BASE}/icons/ability/ability_eye.png`,
      gauntlet: `${BASE}/icons/ability/ability_gauntlet.png`,
      horn: `${BASE}/icons/ability/ability_horn.png`,
      linkNodes: `${BASE}/icons/ability/ability_link_nodes.png`,
      lyre: `${BASE}/icons/ability/ability_lyre.png`,
      serpentsCrystal: `${BASE}/icons/ability/ability_serpents_crystal.png`,
      tome: `${BASE}/icons/ability/ability_tome.png`,
    },
    items: {
      chestLocked: `${BASE}/icons/items/item_chest_locked.png`,
      crystalCluster: `${BASE}/icons/items/item_crystal_cluster.png`,
      gem: `${BASE}/icons/items/item_gem.png`,
      goldPouch: `${BASE}/icons/items/item_gold_pouch.png`,
      hourglass: `${BASE}/icons/items/item_hourglass.png`,
      keyOrnate: `${BASE}/icons/items/item_key_ornate.png`,
      runeShield: `${BASE}/icons/items/item_rune_shield.png`,
      scrapMetal: `${BASE}/icons/items/item_scrap_metal.png`,
      skullCrowned: `${BASE}/icons/items/item_skull_crowned.png`,
    },
    nav: {
      character: `${BASE}/icons/nav_emblems/nav_character.png`,
      equipment: `${BASE}/icons/nav_emblems/nav_equipment.png`,
      forge: `${BASE}/icons/nav_emblems/nav_forge.png`,
      map: `${BASE}/icons/nav_emblems/nav_map.png`,
      quests: `${BASE}/icons/nav_emblems/nav_quests.png`,
      settings: `${BASE}/icons/nav_emblems/nav_settings.png`,
      shop: `${BASE}/icons/nav_emblems/nav_shop.png`,
      skillTree: `${BASE}/icons/nav_emblems/nav_skill_tree.png`,
      spellbook: `${BASE}/icons/nav_emblems/nav_spellbook.png`,
    },
  },
  ornaments: {
    corners: {
      batWing: `${BASE}/ornaments/corners/corner_bat_wing.png`,
      ornateGoldGem: `${BASE}/ornaments/corners/corner_ornate_gold_gem.png`,
      runicIron: `${BASE}/ornaments/corners/corner_runic_iron.png`,
      spikedThorn: `${BASE}/ornaments/corners/corner_spiked_thorn.png`,
    },
    dividers: {
      chain: `${BASE}/ornaments/dividers/divider_chain.png`,
      goldGem: `${BASE}/ornaments/dividers/divider_gold_gem.png`,
      ironBar: `${BASE}/ornaments/dividers/divider_iron_bar.png`,
      ornateScroll: `${BASE}/ornaments/dividers/divider_ornate_scroll.png`,
    },
    plaques: {
      bannerLarge: `${BASE}/ornaments/plaques/plaque_banner_large.png`,
    },
    wallDecor: {
      bannerRed: `${BASE}/ornaments/wall_decor/decor_banner_red.png`,
      crystalSconce: `${BASE}/ornaments/wall_decor/decor_crystal_sconce.png`,
      torchBlueFlame: `${BASE}/ornaments/wall_decor/decor_torch_blue_flame.png`,
    },
  },
  controls: {
    checkboxChecked: `${BASE}/ui/controls/checkbox_checked.png`,
    checkboxUnchecked: `${BASE}/ui/controls/checkbox_unchecked.png`,
    inputField: `${BASE}/ui/controls/input_field.png`,
    sliderHandle: `${BASE}/ui/controls/slider_handle.png`,
    toggleOff: `${BASE}/ui/controls/toggle_off.png`,
    toggleOn: `${BASE}/ui/controls/toggle_on.png`,
  },
  panelsButtons: {
    buttonBack: `${BASE}/ui/panels_buttons/button_back.png`,
    buttonClose: `${BASE}/ui/panels_buttons/button_close.png`,
    panelDark: `${BASE}/ui/panels_buttons/panel_dark.png`,
    panelGold: `${BASE}/ui/panels_buttons/panel_gold.png`,
  },
  status: {
    alert: `${BASE}/ui/status_icons/status_alert.png`,
    check: `${BASE}/ui/status_icons/status_check.png`,
    lock: `${BASE}/ui/status_icons/status_lock.png`,
    orbRed: `${BASE}/ui/status_icons/status_orb_red.png`,
    plus: `${BASE}/ui/status_icons/status_plus.png`,
    star: `${BASE}/ui/status_icons/status_star.png`,
  },
} as const;

export type CurrencyKey = 'gold' | 'talentEssence' | 'scrap' | 'leyEmbers' | 'rerollTokens' | 'bossSkulls';

/** Single centralized mapping for currency icons so placeholder swaps take 1 line. */
export const CURRENCY_ICONS: Record<CurrencyKey, { src: string; label: string }> = {
  gold: { src: UI_PACK.icons.items.goldPouch, label: 'Gold' },
  talentEssence: { src: UI_PACK.icons.items.crystalCluster, label: 'Talent Essence' },
  scrap: { src: UI_PACK.icons.items.scrapMetal, label: 'Scrap' },
  leyEmbers: { src: iconFor('leyEmber') ?? UI_PACK.icons.items.crystalCluster, label: 'Ley Embers' },
  rerollTokens: { src: UI_PACK.icons.items.keyOrnate, label: 'Reroll Tokens' },
  bossSkulls: { src: UI_PACK.icons.items.skullCrowned, label: 'Warden Trophies' },
};

export type SubNavKey = 'armory' | 'altar' | 'merchant';

/** Campfire stations (DECISIONS 12-09). Settings lives on the top-bar gear. */
export const SUB_NAV_ITEMS: readonly { id: SubNavKey; label: string; icon: string }[] = [
  { id: 'armory', label: 'Armory', icon: iconFor('stationAnvil') ?? UI_PACK.icons.nav.forge },
  { id: 'altar', label: 'Altar', icon: UI_PACK.icons.nav.skillTree },
  { id: 'merchant', label: 'Merchant', icon: iconFor('stationMerchant') ?? UI_PACK.icons.nav.shop },
];

export function rarityFrame(rarity?: Rarity | null): string {
  if (!rarity) return UI_PACK.frames.itemRarity.empty;
  return UI_PACK.frames.itemRarity[rarity] ?? UI_PACK.frames.itemRarity.common;
}
