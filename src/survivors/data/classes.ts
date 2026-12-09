// Playable classes ("legends"). Every class: 1 manual movement ability,
// 3 starters (player picks 2 before the run; the 3rd joins the draft pool),
// extra draft abilities, and 3 core Lv5 synergies (see synergies.ts).

import type { MovementKind } from './abilities';

export type ClassId = 'warrior' | 'mage' | 'paladin';

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  flavor: string;
  maxHp: number;
  /** Fraction of incoming damage removed (0.18 = 18%). */
  defense: number;
  speed: number;
  movement: MovementKind;
  starters: [string, string, string];
  extras: string[];
  color: string;
  resourceColor: string;
}

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    title: 'Iron & Blood',
    flavor: 'Plate, axes and fury. Wades into the swarm and stays there.',
    maxHp: 240,
    defense: 0.18,
    speed: 135,
    movement: 'charge',
    starters: ['heroicStrike', 'cleave', 'thunderClap'],
    extras: ['throwingAxe', 'battleShout', 'rend'],
    color: '#c8a46a',
    resourceColor: '#d45238',
  },
  mage: {
    id: 'mage',
    name: 'Mage',
    title: 'Arcane, Fire & Frost',
    flavor: 'Fragile, fast and devastating at range. Blink out of trouble.',
    maxHp: 180,
    defense: 0.08,
    speed: 142,
    movement: 'blink',
    starters: ['fireball', 'frostNova', 'arcaneOrb'],
    extras: ['chainLightning', 'pyreTrail', 'iceLance'],
    color: '#7f9cff',
    resourceColor: '#3c78de',
  },
  paladin: {
    id: 'paladin',
    name: 'Paladin',
    title: 'Flame & Faith',
    flavor: 'A crimson zealot of the white spire. Hammer, banner and holy fire.',
    maxHp: 260,
    defense: 0.2,
    speed: 128,
    movement: 'charge',
    starters: ['zealotStrike', 'purgingFlame', 'judgment'],
    extras: ['hallowedGround', 'blessedBanner', 'brandOfFaith'],
    color: '#d8433a',
    resourceColor: '#f0d27a',
  },
};

export const CLASS_ORDER: ClassId[] = ['warrior', 'mage', 'paladin'];

/** Abilities unlocked on Run 1 before awakening secrets at the Blood Altar. */
export const INITIAL_CLASS_ABILITIES: Record<ClassId, string[]> = {
  warrior: ['heroicStrike', 'cleave', 'throwingAxe'],
  mage: ['fireball', 'frostNova', 'chainLightning'],
  // no Blood Altar secrets for the Paladin yet: whole kit open from the start
  paladin: ['zealotStrike', 'purgingFlame', 'judgment', 'hallowedGround', 'blessedBanner', 'brandOfFaith'],
};
