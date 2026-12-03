export const UI_STENCIL_ICONS = {
  // Stats & Attributes
  crossed_swords: '/assets/ui-icons/crossed_swords.png',
  lightning: '/assets/ui-icons/lightning.png',
  crit_star: '/assets/ui-icons/crit_star.png',
  winged_boot: '/assets/ui-icons/winged_boot.png',
  armor_shield: '/assets/ui-icons/armor_shield.png',
  fist: '/assets/ui-icons/fist.png',
  feather: '/assets/ui-icons/feather.png',
  eye: '/assets/ui-icons/eye.png',
  heart_plus: '/assets/ui-icons/heart_plus.png',
  droplet: '/assets/ui-icons/droplet.png',
  crystal: '/assets/ui-icons/crystal.png',
  flame_fist: '/assets/ui-icons/flame_fist.png',
  starburst: '/assets/ui-icons/starburst.png',
  potion: '/assets/ui-icons/potion.png',

  // 10 Equipment Slots
  slot_sword: '/assets/ui-icons/slot_sword.png',
  slot_shield: '/assets/ui-icons/slot_shield.png',
  slot_helm: '/assets/ui-icons/slot_helm.png',
  slot_chest: '/assets/ui-icons/slot_chest.png',
  slot_legs: '/assets/ui-icons/slot_legs.png',
  slot_cloak: '/assets/ui-icons/slot_cloak.png',
  slot_ring: '/assets/ui-icons/slot_ring.png',
  slot_amulet: '/assets/ui-icons/slot_amulet.png',
  slot_trinket: '/assets/ui-icons/slot_trinket.png',

  // Navigation & Status
  nav_character: '/assets/ui-icons/nav_character.png',
  nav_inventory: '/assets/ui-icons/nav_inventory.png',
  nav_powers: '/assets/ui-icons/nav_powers.png',
  nav_skilltree: '/assets/ui-icons/nav_skilltree.png',
  nav_settings: '/assets/ui-icons/nav_settings.png',
  snowflake: '/assets/ui-icons/snowflake.png',
  flame: '/assets/ui-icons/flame.png',
} as const;

export type StencilSheetIconKey = keyof typeof UI_STENCIL_ICONS;

export type UiIconName =
  | StencilSheetIconKey
  | 'interrupt'
  | 'daze'
  | 'salvage'
  | 'sort'
  | 'compare'
  | 'skull'
  | 'gold';

export function slotToUiIcon(slot: string): UiIconName {
  switch (slot) {
    case 'main_hand':
      return 'slot_sword';
    case 'off_hand':
      return 'slot_shield';
    case 'helm':
      return 'slot_helm';
    case 'chest':
      return 'slot_chest';
    case 'legs':
      return 'slot_legs';
    case 'cloak':
      return 'slot_cloak';
    case 'ring_1':
    case 'ring_2':
      return 'slot_ring';
    case 'amulet':
      return 'slot_amulet';
    case 'trinket':
      return 'slot_trinket';
    default:
      return 'slot_sword';
  }
}

export function statToUiIcon(statKey: string): UiIconName {
  switch (statKey) {
    case 'max_hp':
    case 'stat_max_hp':
    case 'stamina':
    case 'stat_stamina':
      return 'heart_plus';
    case 'armor':
    case 'stat_armor':
    case 'phys_res':
    case 'stat_phys_res':
      return 'armor_shield';
    case 'strength':
    case 'stat_strength':
    case 'might':
    case 'stat_might':
      return 'fist';
    case 'agility':
    case 'stat_agility':
      return 'feather';
    case 'intellect':
    case 'stat_intellect':
      return 'eye';
    case 'haste':
    case 'stat_haste':
    case 'haste_rating':
    case 'stat_haste_rating':
      return 'lightning';
    case 'crit':
    case 'crit_chance':
    case 'stat_crit':
    case 'crit_rating':
    case 'stat_crit_rating':
      return 'crit_star';
    case 'move_speed':
    case 'move_speed_pct':
    case 'stat_move_speed':
      return 'winged_boot';
    case 'weapon_power':
    case 'weapon_dps':
    case 'stat_weapon_power':
    case 'stat_weapon_dps':
      return 'crossed_swords';
    case 'spell_power':
    case 'stat_spell_power':
      return 'crystal';
    case 'fire_res':
    case 'stat_fire_res':
      return 'flame';
    default:
      return 'starburst';
  }
}
