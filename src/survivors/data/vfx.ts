// Sprite VFX per ability / movement (PVFX Foundry clips, canvas/art/vfxData.ts).
// cast: played where each cast effect lands (rotated to its aim when `rot`).
// flight: looped on the ability's projectiles, rotated to their heading.
// hit: played where a projectile or proc hits. end: Blink arrival.
// scale: world px per clip px (1 = native). For cast clips with `fit`, the
// clip is sized to the effect's radius instead. speed: playback rate.
// Pure data: add an ability here and it gets sprite VFX, no engine change.

export interface VfxUse {
  clip: string;
  scale?: number;
  fit?: number; // clip size = radius * fit
  rot?: boolean;
  speed?: number;
  add?: boolean; // additive glow (default true)
}

export interface AbilityVfx {
  cast?: VfxUse;
  flight?: VfxUse;
  hit?: VfxUse;
  end?: VfxUse;
}

export const ABILITY_VFX: Record<string, AbilityVfx> = {
  // Warrior
  heroicStrike: { cast: { clip: 'melee/axe-smear', fit: 2.2, rot: true, speed: 1.8, add: false } },
  cleave: { cast: { clip: 'melee/greatsword-sweep', fit: 2.2, rot: true, speed: 1.8, add: false } },
  thunderClap: { cast: { clip: 'lightning/thunderclap', fit: 2.1, speed: 1.4 } },
  throwingAxe: { hit: { clip: 'impacts/metal-clang', scale: 0.7, speed: 1.6, add: false } },
  battleShout: { cast: { clip: 'impacts/shockwave-ring', fit: 2, speed: 1.5 } },
  rend: { cast: { clip: 'shadow/blood-slash', fit: 2, rot: true, speed: 1.7, add: false } },
  charge: { cast: { clip: 'movement/air-dash-burst', scale: 0.9, rot: true, speed: 1.3, add: false } },
  // Mage
  fireball: { flight: { clip: 'projectiles/fireball-flight', scale: 0.7 }, hit: { clip: 'fire/fireball-impact', scale: 0.9, speed: 1.4 } },
  frostNova: { cast: { clip: 'ice/frost-nova', fit: 2.1, speed: 1.5 } },
  arcaneOrb: { flight: { clip: 'arcane/arcane-orb-projectile', scale: 0.45 }, hit: { clip: 'projectiles/arcane-bolt-impact', scale: 0.6, speed: 1.6 } },
  chainLightning: { cast: { clip: 'lightning/static-burst', scale: 0.6, speed: 1.6 } },
  pyreTrail: { cast: { clip: 'fire/ground-flames', fit: 2.2, speed: 1.4 } },
  iceLance: { flight: { clip: 'projectiles/ice-shard-flight', scale: 0.75 }, hit: { clip: 'projectiles/ice-shard-impact', scale: 0.8, speed: 1.5 } },
  blink: { cast: { clip: 'arcane/blink-out', scale: 0.8, speed: 1.6 }, end: { clip: 'arcane/teleport-in', scale: 0.9, speed: 1.6 } },
  // Paladin
  zealotStrike: { cast: { clip: 'melee/sword-combo', fit: 2.2, rot: true, speed: 1.8 } },
  purgingFlame: { cast: { clip: 'fire/fire-breath', fit: 1.4, rot: true, speed: 2 } },
  judgment: {
    flight: { clip: 'projectiles/holy-lance-flight', scale: 0.8 },
    hit: { clip: 'holy/holy-smite', scale: 0.65, speed: 1.6 },
    cast: { clip: 'explosions/holy-explosion', fit: 1.8, speed: 1.6 },
  },
  hallowedGround: { cast: { clip: 'holy/sanctuary', fit: 2.1, speed: 1.3 } },
  blessedBanner: { cast: { clip: 'holy/holy-nova', fit: 2, speed: 1.6 } },
  brandOfFaith: { cast: { clip: 'fire/fire-breath', fit: 1.3, rot: true, speed: 2.2 } },
  // Neutral
  boneVolley: { flight: { clip: 'projectiles/bone-spear-flight', scale: 0.6, add: false }, hit: { clip: 'projectiles/bone-spear-impact', scale: 0.6, speed: 1.6, add: false } },
  ironAegis: { cast: { clip: 'holy/shield-bubble', fit: 2.0, speed: 1.4 } },
  bloodLeech: { cast: { clip: 'shadow/soul-drain', scale: 0.6, speed: 1.5 } },
  leySnare: { cast: { clip: 'arcane/magic-circle', fit: 2.1, speed: 1.3 } },
  chainFrost: { cast: { clip: 'ice/frost-nova', scale: 0.65, speed: 1.6 } },
  soulHarvest: { cast: { clip: 'shadow/blood-slash', fit: 2.1, speed: 1.4 } },
  spireBolt: { flight: { clip: 'projectiles/holy-lance-flight', scale: 0.75 }, hit: { clip: 'holy/holy-smite', scale: 0.6, speed: 1.6 } },
  cinderRing: { cast: { clip: 'fire/fireball-impact', fit: 2.2, speed: 1.4 } },
  // Spec movement / utility
  vindicationSprint: { cast: { clip: 'movement/air-dash-burst', scale: 0.9, rot: true, speed: 1.4 } },
  sentinelBarrier: { cast: { clip: 'holy/shield-bubble', scale: 1.05, speed: 1.25 } },
  inquisitionBlind: { cast: { clip: 'holy/holy-nova', fit: 2.0, speed: 1.5 } },
  pyromancyToggle: { cast: { clip: 'fire/fireball-impact', scale: 0.85, speed: 1.5 } },
  arcanistBlink: { cast: { clip: 'arcane/blink-out', scale: 0.8, speed: 1.6 }, end: { clip: 'arcane/teleport-in', scale: 0.9, speed: 1.6 } },
  cryomancyIceBlock: { cast: { clip: 'ice/freeze-encase', fit: 2.1, speed: 1.2 } },
  armsCharge: { cast: { clip: 'movement/air-dash-burst', scale: 0.9, rot: true, speed: 1.3, add: false } },
  furyEnrage: { cast: { clip: 'impacts/shockwave-ring', fit: 1.8, speed: 1.5 } },
  protectionBulwark: {
    cast: { clip: 'impacts/block-guard', fit: 2.0, speed: 1.3 },
    hit: { clip: 'impacts/metal-clang', scale: 0.95, speed: 1.5 },
  },
  // Spec Synergies (data/specSynergies.ts)
  syn_bloodletting: { cast: { clip: 'shadow/blood-nova', fit: 2, speed: 1.6 } },
  syn_ironexec: { cast: { clip: 'impacts/shockwave-ring', fit: 2, speed: 1.5 } },
  syn_tempest: { cast: { clip: 'impacts/ground-slam', fit: 2, speed: 1.6 } },
  syn_thermal: { cast: { clip: 'fire/flame-ring', fit: 2, speed: 1.5 } },
  syn_cinder: { cast: { clip: 'fire/fireball-impact', fit: 2, speed: 1.5 } },
  syn_prism: { cast: { clip: 'ice/frost-nova', fit: 2, speed: 1.6 } },
  syn_bastion: { cast: { clip: 'holy/holy-nova', fit: 2, speed: 1.6 } },
  syn_verdict: { cast: { clip: 'explosions/holy-explosion', fit: 1.8, speed: 1.6 } },
  syn_pyre: { cast: { clip: 'fire/flame-ring', fit: 2, speed: 1.4 } },
  // Hunter abilities, dashes & spec synergies
  companionHound: { cast: { clip: 'shadow/blood-slash', fit: 1.6, speed: 1.4 } },
  aimedShot: { flight: { clip: 'projectiles/ice-shard-flight', scale: 0.7 }, hit: { clip: 'impacts/metal-clang', scale: 0.65, speed: 1.6 } },
  snareTrap: { cast: { clip: 'impacts/ground-slam', fit: 1.8, speed: 1.4 } },
  multiShot: { flight: { clip: 'projectiles/ice-shard-flight', scale: 0.6 }, hit: { clip: 'impacts/metal-clang', scale: 0.5, speed: 1.7 } },
  serpentSting: { flight: { clip: 'projectiles/ice-shard-flight', scale: 0.65 }, hit: { clip: 'shadow/blood-slash', scale: 0.7, speed: 1.6 } },
  explosiveShot: { flight: { clip: 'projectiles/fireball-flight', scale: 0.7 }, hit: { clip: 'fire/fireball-impact', fit: 2.0, speed: 1.4 } },
  disengage: { cast: { clip: 'movement/air-dash-burst', scale: 0.9, rot: true, speed: 1.4 } },
  packRush: { cast: { clip: 'impacts/shockwave-ring', fit: 1.8, speed: 1.5 } },
  trapRoll: { cast: { clip: 'movement/air-dash-burst', scale: 0.85, rot: true, speed: 1.5 } },
  syn_predatorpack: { cast: { clip: 'impacts/shockwave-ring', fit: 2, speed: 1.5 } },
  syn_huntinggrounds: { cast: { clip: 'impacts/ground-slam', fit: 2, speed: 1.5 } },
  syn_ambush: { cast: { clip: 'shadow/blood-nova', fit: 2, speed: 1.5 } },
};

/** Minimum seconds between two cast clips of one ability (trails, chains, multi-hits). */
export const VFX_THROTTLE = 0.12;
