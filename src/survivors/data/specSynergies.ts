// Spec Synergy (DECISIONS 2026-12-11): at class Lv 25 (or Altar rank 3) the
// last two specs the player selected are both active: both starter spells,
// both passives, and the pair's Synergy below. Design: docs/SPEC_SYNERGIES.md
// (Gemini draft, trimmed by Hark for the engine and the A15).
//
// Every synergy is data: trigger -> actions. The engine reads no synergy id.
// Not to be confused with in-run ability Fusions (data/synergies.ts).

import type { StatBonuses } from './classes';

export type SynStatus = 'chill' | 'burn' | 'bleed' | 'stun' | 'poison';

export type SynergyAction =
  /** Damage burst around the enemy that triggered it, or the hero. */
  | {
      kind: 'nova';
      at: 'enemy' | 'hero';
      radius: number;
      damage: number;
      /** Damage x (1 + Defense x this): Defense-scaled synergies. */
      defenseScale?: number;
      apply?: SynStatus;
      color: string;
    }
  /** Cast an ability at Lv1 x scale (a proc: never counts as a primary cast). */
  | { kind: 'cast'; abilityId: string; scale: number }
  /** Timed stacking stat buff. Each trigger adds a stack and refreshes the timer. */
  | { kind: 'buff'; key: string; stat: SynBuffStat; amount: number; duration: number; maxStacks: number }
  /** Cut every owned ability's cooldown by `seconds`. */
  | { kind: 'cdr'; seconds: number };

export type SynBuffStat = 'attackSpeed' | 'armorPct' | 'crit' | 'damage' | 'multicast' | 'thorns' | 'haste';

export interface SynergyRule {
  /** hit / crit / kill: an enemy was damaged / crit / killed. hurt: the hero took a hit.
   *  cast: a primary cast of `abilityId` (any if unset). nthCast: a spec's every-Nth proc fired.
   *  multicast: a Multi-Cast copy fired. */
  on: 'hit' | 'crit' | 'kill' | 'hurt' | 'cast' | 'nthCast' | 'multicast';
  /** The enemy must have every one of these statuses (hit / crit / kill). */
  needs?: SynStatus[];
  /** For on: 'kill', the enemy needs ANY of these instead. */
  needsAny?: SynStatus[];
  abilityId?: string;
  /** Seconds between triggers of this rule. */
  icd: number;
  do: SynergyAction[];
}

export interface SpecSynergyDef {
  id: string;
  name: string;
  /** The two spec ids, any order. */
  specs: [string, string];
  /** Campfire info line (<= 90 chars). */
  description: string;
  color: string;
  statBonuses?: StatBonuses;
  /** Burn and bleed ticks deal x (1 + Defense x this). */
  dotDefenseScale?: number;
  rules: SynergyRule[];
}

export const SPEC_SYNERGIES: SpecSynergyDef[] = [
  // ---------------------------------------------------------------- Warrior
  {
    id: 'syn_bloodletting', name: 'Bloodletting Volley', specs: ['spec_arms', 'spec_fury'], color: '#d8433a',
    description: 'Hits on bleeding foes burst into rending splinters and build Attack Speed.',
    rules: [
      { on: 'hit', needs: ['bleed'], icd: 0.6, do: [{ kind: 'nova', at: 'enemy', radius: 70, damage: 18, apply: 'bleed', color: '#d8433a' }] },
      { on: 'hit', needs: ['bleed'], icd: 0.3, do: [{ kind: 'buff', key: 'bloodlet', stat: 'attackSpeed', amount: 0.02, duration: 3, maxStacks: 10 }] },
    ],
  },
  {
    id: 'syn_ironexec', name: 'Iron Executioner', specs: ['spec_arms', 'spec_protection'], color: '#b8a27a',
    description: 'Thorns shockwaves Rend foes; killing a bleeding foe hardens you with an Iron Ward.',
    rules: [
      { on: 'hurt', icd: 0.8, do: [{ kind: 'nova', at: 'hero', radius: 110, damage: 10, defenseScale: 1.5, apply: 'bleed', color: '#b8a27a' }] },
      { on: 'kill', needsAny: ['bleed'], icd: 1.5, do: [{ kind: 'buff', key: 'ironWard', stat: 'armorPct', amount: 0.08, duration: 4, maxStacks: 1 }] },
    ],
  },
  {
    id: 'syn_tempest', name: 'Retaliation Tempest', specs: ['spec_fury', 'spec_protection'], color: '#f0a050',
    description: 'Taking a hit swings a free Cleave; your thrown axes also pulse a thorns wave.',
    rules: [
      // Trimmed: one-way only (hit -> Cleave). The proc Cleave never feeds Fury's axe counter.
      { on: 'hurt', icd: 1.2, do: [{ kind: 'cast', abilityId: 'cleave', scale: 0.8 }] },
      { on: 'nthCast', icd: 1, do: [{ kind: 'nova', at: 'hero', radius: 100, damage: 14, defenseScale: 2, color: '#f0a050' }] },
    ],
  },
  // ---------------------------------------------------------------- Mage
  {
    id: 'syn_thermal', name: 'Thermal Rupture', specs: ['spec_pyromancy', 'spec_cryomancy'], color: '#c9a0ff',
    description: 'Hitting a foe that is both Burning and Chilled ruptures it in a steam blast.',
    rules: [
      { on: 'hit', needs: ['burn', 'chill'], icd: 1, do: [{ kind: 'nova', at: 'enemy', radius: 110, damage: 30, color: '#c9a0ff' }] },
      { on: 'cast', abilityId: 'frostNova', icd: 2, do: [{ kind: 'nova', at: 'hero', radius: 120, damage: 8, apply: 'burn', color: '#ff9a4a' }] },
    ],
  },
  {
    id: 'syn_cinder', name: 'Cinder Echo', specs: ['spec_pyromancy', 'spec_arcanist'], color: '#ff8a5a',
    description: 'Multi-Casts scorch the ground around a foe; your crit Fireballs echo more often.',
    statBonuses: { multicast: 0.05 },
    rules: [
      { on: 'multicast', icd: 0.6, do: [{ kind: 'nova', at: 'enemy', radius: 90, damage: 14, apply: 'burn', color: '#ff8a5a' }] },
    ],
  },
  {
    id: 'syn_prism', name: 'Shattered Prism', specs: ['spec_cryomancy', 'spec_arcanist'], color: '#8fd0ff',
    description: 'Arcane hits on Chilled foes refract into frost; Multi-Casts chill everything near you.',
    rules: [
      { on: 'hit', needs: ['chill'], icd: 0.8, do: [{ kind: 'nova', at: 'enemy', radius: 80, damage: 16, apply: 'chill', color: '#8fd0ff' }] },
      { on: 'multicast', icd: 1.5, do: [{ kind: 'nova', at: 'hero', radius: 140, damage: 4, apply: 'chill', color: '#bfe8ff' }] },
    ],
  },
  // ---------------------------------------------------------------- Paladin
  {
    id: 'syn_bastion', name: 'Hammer of the Bastion', specs: ['spec_vindication', 'spec_sentinel'], color: '#ffd27a',
    description: 'Every Judgment stacks Defense and Crit, up to 6 times.',
    rules: [
      {
        on: 'cast', abilityId: 'judgment', icd: 0.2,
        do: [
          { kind: 'buff', key: 'bastionDef', stat: 'armorPct', amount: 0.03, duration: 5, maxStacks: 6 },
          { kind: 'buff', key: 'bastionCrit', stat: 'crit', amount: 0.015, duration: 5, maxStacks: 6 },
        ],
      },
      { on: 'crit', icd: 0.7, do: [{ kind: 'buff', key: 'bastionDef', stat: 'armorPct', amount: 0.03, duration: 5, maxStacks: 6 }] },
    ],
  },
  {
    id: 'syn_verdict', name: 'Searing Verdict', specs: ['spec_vindication', 'spec_inquisition'], color: '#ff9a3a',
    description: 'Crits set foes ablaze; burning or bleeding kills shave your cooldowns.',
    rules: [
      { on: 'crit', icd: 0.5, do: [{ kind: 'nova', at: 'enemy', radius: 70, damage: 10, apply: 'burn', color: '#ff9a3a' }] },
      { on: 'kill', needsAny: ['burn', 'bleed'], icd: 0.25, do: [{ kind: 'cdr', seconds: 0.25 }] },
    ],
  },
  {
    id: 'syn_pyre', name: 'Sanctified Pyre', specs: ['spec_sentinel', 'spec_inquisition'], color: '#ffc04a',
    description: 'Kills ripple holy fire around you; Defense strengthens every burn and bleed.',
    dotDefenseScale: 0.8,
    rules: [
      { on: 'kill', icd: 0.5, do: [{ kind: 'nova', at: 'hero', radius: 130, damage: 8, defenseScale: 2, apply: 'burn', color: '#ffc04a' }] },
    ],
  },
  {
    id: 'syn_predatorpack', name: 'Predator Pack', specs: ['spec_beastmaster', 'spec_marksman'], color: '#7ee695',
    description: 'Hound attacks mark targets; projectile crits trigger a frenzy burst.',
    rules: [
      { on: 'crit', icd: 0.6, do: [{ kind: 'buff', key: 'predatorFrenzy', stat: 'haste', amount: 0.08, duration: 4, maxStacks: 3 }] },
    ],
  },
  {
    id: 'syn_huntinggrounds', name: 'Hunting Grounds', specs: ['spec_beastmaster', 'spec_trapwright'], color: '#e6b84c',
    description: 'Kills near your pack cut cooldowns and pulse a toxic shockwave.',
    rules: [
      { on: 'kill', icd: 0.4, do: [{ kind: 'cdr', seconds: 0.2 }] },
    ],
  },
  {
    id: 'syn_ambush', name: 'Deadly Ambush', specs: ['spec_marksman', 'spec_trapwright'], color: '#64e66c',
    description: 'Crits on stunned foes erupt in shrapnel around the target.',
    rules: [
      { on: 'crit', needsAny: ['stun'], icd: 0.5, do: [{ kind: 'nova', at: 'enemy', radius: 75, damage: 14, color: '#64e66c' }] },
    ],
  },
];

/** The synergy for a pair of spec ids (any order), if any. */
export function specSynergyFor(a?: string, b?: string): SpecSynergyDef | undefined {
  if (!a || !b || a === b) return undefined;
  return SPEC_SYNERGIES.find((s) => (s.specs[0] === a && s.specs[1] === b) || (s.specs[0] === b && s.specs[1] === a));
}
