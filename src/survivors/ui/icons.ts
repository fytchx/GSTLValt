// Pixel-art ability, stat & utility icons (64x64).
const HAVE = new Set([
  'heroicStrike', 'cleave', 'thunderClap', 'throwingAxe', 'battleShout', 'rend',
  'fireball', 'frostNova', 'arcaneOrb', 'chainLightning', 'pyreTrail', 'iceLance',
  'boneVolley', 'ironAegis', 'bloodLeech', 'leySnare',
  'crit', 'haste', 'attackSpeed', 'moveSpeed', 'maxHp', 'damage', 'multicast',
  'charge', 'blink', 'heal', 'gear', 'settings',
]);

const cache = new Map<string, string>();

/** URL of the icon for an ability/choice id, or null to fall back to the glyph. */
export function iconFor(id: string): string | null {
  if (!HAVE.has(id)) return null;
  let u = cache.get(id);
  if (!u) {
    u = new URL(`./icons/${id}.png`, import.meta.url).href;
    cache.set(id, u);
  }
  return u;
}
