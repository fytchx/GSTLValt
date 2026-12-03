import type { ItemInstance, LootSlot, OverrideStore, SavePayloadV1 } from '../types/game';
import { cloneOverrides, createEmptyOverrides } from './registry';

const SAVE_STORAGE_KEY = 'dstlv_save_v1';

export function createDefaultSave(): SavePayloadV1 {
  return {
    save_version: 1,
    specId: 'guardian',
    gearTier: 1,
    gold: 0,
    equipped: {},
    bag: [],
    customLoadouts: {},
    overrides: createEmptyOverrides(),
  };
}

export function loadSaveState(): SavePayloadV1 {
  const base = createDefaultSave();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage?.getItem(SAVE_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<SavePayloadV1>;
    if (!parsed || parsed.save_version !== 1) return base;
    return {
      save_version: 1,
      specId: typeof parsed.specId === 'string' ? parsed.specId : 'guardian',
      gearTier: typeof parsed.gearTier === 'number' ? Math.max(1, Math.min(3, Math.round(parsed.gearTier))) : 1,
      gold: typeof parsed.gold === 'number' && Number.isFinite(parsed.gold) ? Math.max(0, Math.round(parsed.gold)) : 0,
      equipped: (parsed.equipped ?? {}) as Partial<Record<LootSlot, ItemInstance>>,
      bag: Array.isArray(parsed.bag) ? (parsed.bag as ItemInstance[]) : [],
      customLoadouts:
        parsed.customLoadouts && typeof parsed.customLoadouts === 'object'
          ? (parsed.customLoadouts as Record<string, string[]>)
          : {},
      overrides: cloneOverrides(parsed.overrides as Partial<OverrideStore>),
    };
  } catch {
    return base;
  }
}

export function persistSaveState(payload: SavePayloadV1): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore sandbox storage errors
  }
}

export function clearSaveState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore sandbox storage errors
  }
}
