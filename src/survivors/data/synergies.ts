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
];

/** The core synergy a pair of starters leads to (any order), if any. */
export function synergyForPair(a: string, b: string): SynergyDef | undefined {
  return SYNERGIES.find((s) => (s.pair[0] === a && s.pair[1] === b) || (s.pair[0] === b && s.pair[1] === a));
}
