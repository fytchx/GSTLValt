export const EXTRACTED_ICON_CATALOG = {
  // Mage / Arcane / Frost / Fire / Storm / Alchemy
  fireball: '/assets/icons/icon_fireball.png',
  frost_shards: '/assets/icons/icon_frost_shards.png',
  arcane_vortex: '/assets/icons/icon_arcane_vortex.png',
  lightning_bolt: '/assets/icons/icon_lightning_bolt.png',
  arcane_ward: '/assets/icons/icon_arcane_ward.png',
  void_vortex: '/assets/icons/icon_void_vortex.png',
  meteor: '/assets/icons/icon_meteor.png',
  spellbook: '/assets/icons/icon_spellbook.png',
  frost_barrier: '/assets/icons/icon_frost_barrier.png',
  cyclone: '/assets/icons/icon_cyclone.png',
  arcane_rune: '/assets/icons/icon_arcane_rune.png',
  mana_palm: '/assets/icons/icon_mana_palm.png',
  phoenix: '/assets/icons/icon_phoenix.png',
  mana_potion: '/assets/icons/icon_mana_potion.png',
  mirror_image: '/assets/icons/icon_mirror_image.png',
  hourglass: '/assets/icons/icon_hourglass.png',
  chain_lightning: '/assets/icons/icon_chain_lightning.png',
  arcane_feather: '/assets/icons/icon_arcane_feather.png',

  // Warrior / Martial / Armor / Shields
  sword_slash: '/assets/icons/icon_sword_slash.png',
  wood_shield: '/assets/icons/icon_wood_shield.png',
  battle_shout: '/assets/icons/icon_battle_shout.png',
  whirlwind_blade: '/assets/icons/icon_whirlwind_blade.png',
  berserker_rage: '/assets/icons/icon_berserker_rage.png',
  heroic_leap: '/assets/icons/icon_heroic_leap.png',
  crossed_swords: '/assets/icons/icon_crossed_swords.png',
  sunder_shield: '/assets/icons/icon_sunder_shield.png',
  iron_gauntlet: '/assets/icons/icon_iron_gauntlet.png',
  sprint_dash: '/assets/icons/icon_sprint_dash.png',
  war_banner: '/assets/icons/icon_war_banner.png',
  cleave_axe: '/assets/icons/icon_cleave_axe.png',
  bleed_blade: '/assets/icons/icon_bleed_blade.png',
  warlord_guard: '/assets/icons/icon_warlord_guard.png',
  plate_armor: '/assets/icons/icon_plate_armor.png',
  crossed_axes: '/assets/icons/icon_crossed_axes.png',
  stomp_boot: '/assets/icons/icon_stomp_boot.png',
  twin_blades: '/assets/icons/icon_twin_blades.png',
} as const;

export type ExtractedIconKey = keyof typeof EXTRACTED_ICON_CATALOG;

const SPELL_ICON_MAP: Record<string, ExtractedIconKey> = {
  // Pyromancer Mage
  spell_scorch: 'fireball',
  spell_fireball: 'meteor',
  spell_blast_wave: 'arcane_vortex',
  spell_blazing_trail: 'sprint_dash',
  spell_frost_shield: 'frost_barrier',
  spell_flamestrike: 'lightning_bolt',
  spell_combustion: 'phoenix',

  // Guardian Warrior
  spell_heroic_strike: 'sword_slash',
  spell_cleave: 'cleave_axe',
  spell_slam: 'sunder_shield',
  spell_charge: 'heroic_leap',
  spell_interrupt: 'iron_gauntlet',
  spell_iron_fortress: 'wood_shield',
  spell_battle_shout: 'battle_shout',
  spell_warrior_apotheosis: 'warlord_guard',

  // Neutral / Future Abilities
  spell_neutral_warrior_strike: 'sword_slash',
  spell_neutral_shield_slam: 'wood_shield',
  spell_neutral_rogue_strike: 'twin_blades',
  spell_neutral_shadow_slash: 'bleed_blade',
  spell_neutral_mage_cast: 'mana_palm',
  spell_neutral_firebolt: 'fireball',
};

export function resolveSpellIconPath(spellId?: string, iconKind?: string): string {
  if (spellId && SPELL_ICON_MAP[spellId]) {
    return EXTRACTED_ICON_CATALOG[SPELL_ICON_MAP[spellId]];
  }
  switch (iconKind) {
    case 'fireball':
      return EXTRACTED_ICON_CATALOG.meteor;
    case 'flame':
      return EXTRACTED_ICON_CATALOG.fireball;
    case 'blast':
      return EXTRACTED_ICON_CATALOG.arcane_vortex;
    case 'zone':
      return EXTRACTED_ICON_CATALOG.lightning_bolt;
    case 'barrier':
      return EXTRACTED_ICON_CATALOG.frost_barrier;
    case 'shield':
      return EXTRACTED_ICON_CATALOG.wood_shield;
    case 'dash':
    case 'speed':
      return EXTRACTED_ICON_CATALOG.sprint_dash;
    case 'cleave':
      return EXTRACTED_ICON_CATALOG.cleave_axe;
    case 'hammer':
      return EXTRACTED_ICON_CATALOG.sunder_shield;
    case 'interrupt':
      return EXTRACTED_ICON_CATALOG.iron_gauntlet;
    case 'shout':
      return EXTRACTED_ICON_CATALOG.battle_shout;
    case 'ult':
      return EXTRACTED_ICON_CATALOG.phoenix;
    default:
      return EXTRACTED_ICON_CATALOG.sword_slash;
  }
}

export const NAV_ICON_PATHS = {
  character: EXTRACTED_ICON_CATALOG.plate_armor,
  inventory: EXTRACTED_ICON_CATALOG.crossed_swords,
  powers: EXTRACTED_ICON_CATALOG.spellbook,
  skillTree: EXTRACTED_ICON_CATALOG.arcane_rune,
} as const;
