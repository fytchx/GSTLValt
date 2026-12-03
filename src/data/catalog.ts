import gearSetsRaw from '../../data/gear_sets.json';
import gearTiersRaw from '../../data/gear_tiers.json';
import type {
  GearSetData,
  GearTierData,
  OverrideStore,
  SpecDefinition,
} from '../types/game';
import { AspectRegistry, buildAspectSpecDefinition } from '../engine/registry';

export const SPEC_ORDER = ['guardian', 'fire'] as const;

export function getSpecs(overrides?: OverrideStore | null): Record<string, SpecDefinition> {
  const result: Record<string, SpecDefinition> = {};
  for (const id of Object.keys(AspectRegistry)) {
    const built = buildAspectSpecDefinition(id, overrides);
    if (built) result[id] = built;
  }
  return result;
}

export function getSpec(id: string, overrides?: OverrideStore | null): SpecDefinition | null {
  return buildAspectSpecDefinition(id, overrides);
}

export function nextSpecId(current: string): string {
  const ids = [
    ...SPEC_ORDER.filter((id) => Boolean(AspectRegistry[id])),
    ...Object.keys(AspectRegistry).filter(
      (id) => !SPEC_ORDER.includes(id as 'guardian' | 'fire'),
    ),
  ];
  if (ids.length === 0) return current;
  const idx = ids.indexOf(current);
  return ids[(idx + 1) % ids.length];
}

export const GEAR_SETS: Record<string, GearSetData> = (() => {
  const out: Record<string, GearSetData> = {};
  for (const [key, val] of Object.entries(gearSetsRaw as Record<string, GearSetData>)) {
    out[key] = {
      name: val.name,
      pieces: {
        helm: val.pieces.helm.replace('res://', '/'),
        chest: val.pieces.chest.replace('res://', '/'),
        legs: val.pieces.legs.replace('res://', '/'),
        cloak: val.pieces.cloak.replace('res://', '/'),
      },
      setBonuses: val.setBonuses ? [...val.setBonuses] : [],
    };
  }
  return out;
})();

export const GEAR_TIERS: Record<string, GearTierData> =
  gearTiersRaw as unknown as Record<string, GearTierData>;
