// Every icon in ./icons/*.png, found at build time. Drop a new <id>.png in
// that folder (or add it to scripts/art/cut_icons.py) and iconFor('<id>')
// picks it up with no code change.
//
// Spell icons (abilities, synergies, movement) are 96 px full-bleed squares
// (or 96 px ornate circular medallions for spec movement/utility skills).
// Small icons (stats, currencies, gear slots, menus) are 64 px symbols on a
// transparent background.

const FILES = import.meta.glob('./icons/*.{png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<
  string,
  string
>;

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(FILES)) {
  URLS.set(path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')), url);
}

/** Old names and ids that point at a differently named icon. */
const ALIAS: Record<string, string> = {
  // passives / stats
  greed: 'pull',
  essencePull: 'pull',
  damage: 'fury',
  heal: 'potion',
  // currencies
  rerollTokens: 'rerollToken',
  chainFrost: 'frostNova',
  soulHarvest: 'bloodLeech',
  spireBolt: 'judgment',
  cinderRing: 'purgingFlame',
  vampiricTouch: 'bloodLeech',
  leyPrism: 'arcaneOrb',
  echoingStrikes: 'thunderClap',
  rimeGlass: 'iceLance',
  bloodthirst: 'fury',
  ironVow: 'defense',
  quickening: 'haste',
  precision: 'crit',
  leyGems: 'leyEmber',
  // older UiGlyph names (public/assets/ui-icons, removed)
  heart_plus: 'maxHp',
  fireDamage: 'fire',
  frostDamage: 'frost',
  arcaneDamage: 'arcane',
  radiantDamage: 'radiant',
  poisonDamage: 'bloodLeech',
  poison: 'bloodLeech',
  companionHound: 'furyEnrage',
  aimedShot: 'crit',
  snareTrap: 'leySnare',
  multiShot: 'boneVolley',
  serpentSting: 'rend',
  explosiveShot: 'fireball',
  disengage: 'blink',
  packRush: 'moveSpeed',
  trapRoll: 'charge',
  spec_beastmaster: 'furyEnrage',
  spec_marksman: 'crit',
  spec_trapwright: 'leySnare',
  venomousVolley: 'boneVolley',
  explosiveSnare: 'fireball',
  alphaPredator: 'crit',
  armor_shield: 'defense',
  crit_star: 'crit',
  lightning: 'haste',
  crossed_swords: 'attackSpeed',
  crystal: 'talentEssence',
  droplet: 'bloodLeech',
  flame: 'fury',
  flame_fist: 'fury',
  fist: 'fury',
  feather: 'swiftness',
  starburst: 'mastery',
  nav_character: 'slot_helm',
  nav_inventory: 'armory',
  nav_powers: 'altar',
  nav_settings: 'settings',
  nav_skilltree: 'skillTree',
  slot_sword: 'slot_weapon',
  slot_chest: 'slot_armor',
  slot_amulet: 'slot_relic',
  slot_trinket: 'slot_relic',
  winged_boot: 'slot_boots',
  gear: 'chest',
};

/** URL of the icon for an id (ability, stat, currency, slot, menu), or null to fall back to a glyph. */
const PUBLIC_ICONS: Record<string, string> = {
  armor: '/assets/ui-pixel/icons/stats/stat_armor.png',
  armorPct: '/assets/ui-pixel/icons/stats/stat_armor.png',
  weaponPower: '/assets/ui-pixel/icons/stats/stat_weapon_power.png',
  thorns: '/assets/ui-pixel/icons/stats/stat_thorns.png',
  critChance: '/assets/ui-pixel/icons/stats/stat_crit_chance.png',
  critDamage: '/assets/ui-pixel/icons/stats/stat_crit_damage.png',
  aoeRange: '/assets/ui-pixel/icons/stats/stat_aoe_range.png',
  lifeOnKill: '/assets/ui-pixel/icons/stats/stat_life_on_kill.png',
  resist: '/assets/ui-pixel/icons/stats/stat_resist.png',
  elementDamage: '/assets/ui-pixel/icons/stats/stat_element_damage.png',
  forgeSalvage: '/assets/ui-pixel/icons/forge/forge_salvage.png',
  forgeRerollValues: '/assets/ui-pixel/icons/forge/forge_reroll_values.png',
  forgeRerollAffix: '/assets/ui-pixel/icons/forge/forge_reroll_affix.png',
  forgeEnhance: '/assets/ui-pixel/icons/forge/forge_enhance.png',
  forgeAttune: '/assets/ui-pixel/icons/forge/forge_attune.png',
};

export function iconFor(id: string): string | null {
  return PUBLIC_ICONS[id] ?? URLS.get(id) ?? URLS.get(ALIAS[id] ?? '') ?? null;
}

/** True for the full-bleed square spell icons (they get a frame, not a drop shadow). */
const SPELL_IDS = new Set([
  'heroicStrike', 'cleave', 'thunderClap', 'throwingAxe', 'battleShout', 'rend', 'charge',
  'sweepingStrikes', 'colossusSmash', 'fireball', 'frostNova', 'arcaneOrb', 'chainLightning',
  'pyreTrail', 'iceLance', 'blink', 'thermalShock', 'glacialSingularity', 'boneVolley', 'ironAegis',
  'bloodLeech', 'leySnare', 'seismicShatter', 'thunderAxes', 'arcaneMeteor', 'slotEmpty', 'slotLocked',
  'zealotStrike', 'hallowedGround', 'judgment', 'brandOfFaith', 'blessedBanner', 'purgingFlame',
  'sanctifiedShield', 'martyrsVow', 'wrathOfTheSpire',
]);
export const isSpellIcon = (id: string) => SPELL_IDS.has(id);

/** True for circular ornate spec-ability medallions (rendered without a square box border). */
const MEDALLION_IDS = new Set([
  'vindicationSprint', 'sentinelBarrier', 'inquisitionBlind',
  'pyromancyToggle', 'arcanistBlink', 'cryomancyIceBlock',
  'armsCharge', 'furyEnrage', 'protectionBulwark',
]);
export const isMedallionIcon = (id: string) => MEDALLION_IDS.has(id);

/** CSS background for a class's nameplate banner (art/pack ui banners), or none. */
export function classBanner(classId: string): string {
  const url = iconFor(`banner${classId.charAt(0).toUpperCase()}${classId.slice(1)}`);
  return url ? `url(${url})` : 'none';
}

/** Ability tag -> damage-tag icon id (art/pack ui damage_tags). */
export const TAG_ICON: Record<string, string> = {
  physical: 'tag_sword', melee: 'tag_blunt_fist', projectile: 'tag_pierce_arrow', aoe: 'tag_shockwave',
  arcane: 'tag_arcane_orb', radiant: 'tag_radiant_sun', fire: 'tag_fire', frost: 'tag_ice',
  dot: 'tag_poison_droplet', bleed: 'tag_bleed', shadow: 'tag_shadow_skull', shield: 'tag_ward_shield',
};
