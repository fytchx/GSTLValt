// Every icon in ./icons/*.png, found at build time. Drop a new <id>.png in
// that folder (or add it to scripts/art/cut_icons.py) and iconFor('<id>')
// picks it up with no code change.
//
// Spell icons (abilities, synergies, movement) are 96 px full-bleed squares
// (or 96 px ornate circular medallions for spec movement/utility skills).
// Small icons (stats, currencies, gear slots, menus) are 64 px symbols on a
// transparent background.

const FILES = import.meta.glob('./icons/*.png', { eager: true, query: '?url', import: 'default' }) as Record<
  string,
  string
>;

const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(FILES)) {
  URLS.set(path.slice(path.lastIndexOf('/') + 1, -4), url);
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
  // older UiGlyph names (public/assets/ui-icons, removed)
  heart_plus: 'maxHp',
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
export function iconFor(id: string): string | null {
  return URLS.get(id) ?? URLS.get(ALIAS[id] ?? '') ?? null;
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
