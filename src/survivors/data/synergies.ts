// Level-5 + Level-5 synergy pairs. Behaviour is implemented in engine/sim.ts,
// keyed by id. Mastery scales every synergy's bonus damage.

import type { ClassId } from './classes';

export interface SynergyDef {
  id: string;
  name: string;
  /** Both abilities must reach MAX_ABILITY_LEVEL. */
  pair: [string, string];
  classId: ClassId;
  color: string;
  description: string;
}

export const SYNERGIES: SynergyDef[] = [
  // Warrior core (one per starter pair)
  {
    id: 'sweepingStrikes', name: 'Sweeping Strikes', pair: ['heroicStrike', 'cleave'], classId: 'warrior', color: '#ff4d4d',
    description: 'Heroic Strike unleashes a crimson crescent wave with long reach, strikes 25% faster and deals double damage to foes under 30% health.',
  },
  {
    id: 'seismicShatter', name: 'Seismic Shatter', pair: ['cleave', 'thunderClap'], classId: 'warrior', color: '#c9a36a',
    description: 'Cleave detonates Slowed foes, sending earth shockwaves through the pack.',
  },
  {
    id: 'colossusSmash', name: 'Colossus Smash', pair: ['heroicStrike', 'thunderClap'], classId: 'warrior', color: '#ffe08a',
    description: 'Heroic Strike becomes a thunderous slam: stuns in a wide radius and fractures armor (+25% damage taken).',
  },
  // Warrior bonus cross-draft
  {
    id: 'thunderAxes', name: 'Thunderstruck Axes', pair: ['thunderClap', 'throwingAxe'], classId: 'warrior', color: '#9fdcff',
    description: 'Axes burst into a small Thunder Clap on every hit.',
  },
  // Mage core
  {
    id: 'thermalShock', name: 'Thermal Shock', pair: ['fireball', 'frostNova'], classId: 'mage', color: '#ff9ee0',
    description: 'Fireballs hitting Chilled or Frozen foes trigger a wide frostfire shatter.',
  },
  {
    id: 'arcaneMeteor', name: 'Arcane Meteor', pair: ['fireball', 'arcaneOrb'], classId: 'mage', color: '#ff7a33',
    description: 'Arcane Orbs call down blazing meteors on foes near their path.',
  },
  {
    id: 'glacialSingularity', name: 'Glacial Singularity', pair: ['frostNova', 'arcaneOrb'], classId: 'mage', color: '#8fe3ff',
    description: 'Arcane Orbs drag Chilled foes inward, then detonate in a freezing nova.',
  },
  // Paladin core
  {
    id: 'sanctifiedShield', name: 'Sanctified Shield', pair: ['zealotStrike', 'purgingFlame'], classId: 'paladin', color: '#ffe6a8',
    description: "Zealot's Strike bursts with holy light: extra damage around the target and 2 HP healed per foe hit (up to 16 per swing).",
  },
  {
    id: 'martyrsVow', name: "Martyr's Vow", pair: ['purgingFlame', 'judgment'], classId: 'paladin', color: '#ff5a4a',
    description: 'Your zeal burns: +15% damage, rising to +35% while below half health.',
  },
  {
    id: 'wrathOfTheSpire', name: 'Wrath of the Spire', pair: ['zealotStrike', 'judgment'], classId: 'paladin', color: '#fff2c2',
    description: "Zealot's Strike calls down a pillar of holy light that smites and stuns everything around the target.",
  },
  // Cross-tag Vault synergies (class + neutral)
  {
    id: 'ironTempest', name: 'Iron Tempest', pair: ['cleave', 'ironAegis'], classId: 'warrior', color: '#b8c8e0',
    description: 'Iron Aegis pulses 35% faster and Cleave deals +25% damage to stunned or knocked foes.',
  },
  {
    id: 'bloodHarvest', name: 'Blood Harvest', pair: ['rend', 'soulHarvest'], classId: 'warrior', color: '#e05368',
    description: 'Soul Harvest applies Rend bleeds and restores +2 extra HP when hitting bleeding foes.',
  },
  {
    id: 'permafrostArc', name: 'Permafrost Arc', pair: ['chainLightning', 'chainFrost'], classId: 'mage', color: '#8fe3ff',
    description: 'Chain Lightning chills every jumped target and Chain Frost jumps +2 extra times.',
  },
  {
    id: 'voidSingularity', name: 'Void Singularity', pair: ['leySnare', 'arcaneOrb'], classId: 'mage', color: '#b37dff',
    description: 'Ley-Snare deals +45% damage and Arcane Orbs deal +25% bonus zap damage.',
  },
  {
    id: 'solarJudgment', name: 'Solar Judgment', pair: ['judgment', 'spireBolt'], classId: 'paladin', color: '#ffe6a8',
    description: 'Spire Bolt pierces +3 extra foes and crits call down a mini Judgment.',
  },
  {
    id: 'hallowedPyre', name: 'Hallowed Pyre', pair: ['hallowedGround', 'cinderRing'], classId: 'paladin', color: '#ff9e4a',
    description: 'Cinder Ring burns 40% harder and drops Hallowed flames around you.',
  },
  {
    id: 'packAmbush', name: 'Pack Ambush', pair: ['companionHound', 'snareTrap'], classId: 'hunter', color: '#7ee695',
    description: 'Snare Traps deal +30% damage and your Hound deals +25% damage to slowed or stunned foes.',
  },
  {
    id: 'pinnedPrey', name: 'Pinned Prey', pair: ['aimedShot', 'snareTrap'], classId: 'hunter', color: '#e6b84c',
    description: 'Aimed Shot and Snare Trap deal +30% damage to slowed or stunned foes.',
  },
  {
    id: 'venomousVolley', name: 'Venomous Volley', pair: ['multiShot', 'serpentSting'], classId: 'hunter', color: '#64e66c',
    description: 'Multi-Shot arrows apply Serpent Sting poison and deal +25% damage to poisoned foes.',
  },
  {
    id: 'explosiveSnare', name: 'Explosive Snare', pair: ['snareTrap', 'explosiveShot'], classId: 'hunter', color: '#ff9e4a',
    description: 'Snare Traps detonate with Explosive Shot blasts and Explosive Shot ignites stunned foes.',
  },
  {
    id: 'alphaPredator', name: 'Alpha Predator', pair: ['companionHound', 'aimedShot'], classId: 'hunter', color: '#7ee695',
    description: 'Aimed Shot marks prey for +30% Hound bite damage and Hound crits fire a free Aimed Shot.',
  },
];

/** The core synergy a pair of starters leads to (any order), if any. */
export function synergyForPair(a: string, b: string): SynergyDef | undefined {
  return SYNERGIES.find((s) => (s.pair[0] === a && s.pair[1] === b) || (s.pair[0] === b && s.pair[1] === a));
}
