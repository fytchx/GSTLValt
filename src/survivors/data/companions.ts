// Data-driven companion definitions (zero hardcoding in sim.ts or UI).
// Add a new companion entry here and reference its id from ClassDefinition.defaultCompanions
// (or SimOptions.companionIds) to support any class/spec pet automatically.

export type CompanionId = 'wolf' | 'bear';

export interface CompanionDef {
  id: CompanionId;
  name: string;
  /** Atlas sprite key in src/survivors/canvas/art/atlasData.ts */
  spriteKey: string;
  /** Target render height in world px before pet.scale. */
  height: number;
  /** Hit/collision radius in world px before pet.scale. */
  radius: number;
  /** Multiplier on hero move speed. */
  speedMul: number;
  /** Multiplier on inherited attack damage. */
  damageMul: number;
  /** Multiplier on inherited max HP. */
  hpMul: number;
  /** Multiplier on attack cooldown (< 1 = faster). */
  attackCdMul: number;
  color: string;
  description: string;
}

export const COMPANIONS: Record<CompanionId, CompanionDef> = {
  wolf: {
    id: 'wolf',
    name: 'Timber Wolf',
    spriteKey: 'wolf',
    height: 44,
    radius: 14,
    speedMul: 1.24,
    damageMul: 1.0,
    hpMul: 1.0,
    attackCdMul: 0.9,
    color: '#7ee695',
    description: 'Agile pack striker that closes fast and bites relentlessly.',
  },
  bear: {
    id: 'bear',
    name: 'War Bear',
    spriteKey: 'bear',
    height: 58,
    radius: 18,
    speedMul: 1.02,
    damageMul: 1.25,
    hpMul: 1.45,
    attackCdMul: 1.2,
    color: '#c9a36a',
    description: 'Armored bruiser with heavy paw slams and deep vitality.',
  },
};

export function companionDef(id?: string): CompanionDef {
  if (id && id in COMPANIONS) return COMPANIONS[id as CompanionId];
  return COMPANIONS.wolf;
}
