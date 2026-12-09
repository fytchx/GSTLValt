// Versioned localStorage save. Everything persistent lives in SaveData;
// in-run state (Essence, levels, drafted abilities) never touches it.

import { CLASSES, type ClassId } from '../data/classes';
import { INITIAL_SHARED_ABILITIES } from '../data/abilities';
import { ALTAR_SEALS, type AltarSeal } from '../data/altar';
import { GEAR_SLOTS, SHOP } from '../data/gear';
import { TALENT_TREES, TIER_GATE, type TalentNode } from '../data/talentTrees';
import type { GearItem } from './lootAndCraft';
import type { Equipped } from './statCalc';

export const SAVE_KEY = 'dreadspire.survivors.save';
export const SAVE_VERSION = 1;

export interface SoulEchoSnapshot {
  classId: ClassId;
  level: number;
  damageMul: number;
  label: string;
}

export interface SaveMilestones {
  kragSlain: boolean;
  vexSlain: boolean;
  vaneSlain: boolean;
  mimicSlain: boolean;
  wardenSlain: boolean;
  maxRunLevel: number;
}

export interface SaveData {
  version: number;
  gold: number;
  talentEssence: number;
  scrap: number;
  rerollTokens: number;
  inventory: GearItem[];
  equipped: Record<ClassId, Equipped>;
  talents: Record<ClassId, Record<string, number>>;
  nextItemId: number;
  record: { runs: number; wins: number; bestTime: number };
  /** Chunk 8: hidden class mastery XP, unlocked kits, and Blood Altar progress. */
  classXp: Record<ClassId, number>;
  unlockedAbilities: Record<ClassId, string[]>;
  unlockedShared: string[];
  awakenedSeals: string[];
  milestones: SaveMilestones;
  lastEcho?: SoulEchoSnapshot;
}

function emptyEquipped(): Equipped {
  return { weapon: null, helm: null, armor: null, boots: null, relic: null, ring: null };
}

export function newSave(): SaveData {
  const classes = Object.keys(CLASSES) as ClassId[];
  return {
    version: SAVE_VERSION,
    gold: 0,
    talentEssence: 0,
    scrap: 0,
    rerollTokens: 0,
    inventory: [],
    equipped: Object.fromEntries(classes.map((c) => [c, emptyEquipped()])) as Record<ClassId, Equipped>,
    talents: Object.fromEntries(classes.map((c) => [c, {}])) as Record<ClassId, Record<string, number>>,
    nextItemId: 1,
    record: { runs: 0, wins: 0, bestTime: 0 },
    classXp: Object.fromEntries(classes.map((c) => [c, 0])) as Record<ClassId, number>,
    unlockedAbilities: Object.fromEntries(classes.map((c) => [c, [...CLASSES[c].initialUnlocks]])) as Record<ClassId, string[]>,
    unlockedShared: [...INITIAL_SHARED_ABILITIES],
    awakenedSeals: [],
    milestones: { kragSlain: false, vexSlain: false, vaneSlain: false, mimicSlain: false, wardenSlain: false, maxRunLevel: 1 },
  };
}

/** Fill gaps and drop junk so older or hand-edited saves still load. */
export function migrate(raw: unknown): SaveData {
  const base = newSave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<SaveData>;
  const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : d);
  const s: SaveData = {
    ...base,
    gold: num(r.gold, 0),
    talentEssence: num(r.talentEssence, 0),
    scrap: num(r.scrap, 0),
    rerollTokens: Math.min(SHOP.maxRerollTokens, num(r.rerollTokens, 0)),
    inventory: Array.isArray(r.inventory) ? r.inventory.filter((i) => i && typeof i.id === 'string' && Array.isArray(i.stats)) : [],
    nextItemId: num(r.nextItemId, 1),
    record: { ...base.record, ...(r.record ?? {}) },
    lastEcho: r.lastEcho && typeof r.lastEcho.label === 'string' ? r.lastEcho : undefined,
  };
  const ids = new Set(s.inventory.map((i) => i.id));
  for (const c of Object.keys(base.equipped) as ClassId[]) {
    const eq = r.equipped?.[c];
    for (const slot of GEAR_SLOTS) {
      const id = eq?.[slot];
      s.equipped[c][slot] = typeof id === 'string' && ids.has(id) ? id : null;
    }
    const t = r.talents?.[c];
    if (t && typeof t === 'object') s.talents[c] = { ...t };
    s.classXp[c] = num(r.classXp?.[c], 0);
    const ua = r.unlockedAbilities?.[c];
    if (Array.isArray(ua) && ua.length) {
      s.unlockedAbilities[c] = Array.from(new Set([...CLASSES[c].initialUnlocks, ...ua.filter((x) => typeof x === 'string')]));
    }
  }
  if (Array.isArray(r.unlockedShared)) {
    s.unlockedShared = Array.from(new Set([...INITIAL_SHARED_ABILITIES, ...r.unlockedShared.filter((x) => typeof x === 'string')]));
  }
  if (Array.isArray(r.awakenedSeals)) {
    s.awakenedSeals = Array.from(new Set(r.awakenedSeals.filter((x) => typeof x === 'string')));
  }
  if (r.milestones && typeof r.milestones === 'object') {
    s.milestones = {
      kragSlain: !!r.milestones.kragSlain,
      vexSlain: !!r.milestones.vexSlain,
      vaneSlain: !!r.milestones.vaneSlain,
      mimicSlain: !!r.milestones.mimicSlain,
      wardenSlain: !!r.milestones.wardenSlain,
      maxRunLevel: Math.max(1, num(r.milestones.maxRunLevel, 1)),
    };
  }
  return s;
}

/** Apply a newly awakened Altar seal to `save` in place. */
export function applyAltarSeal(save: SaveData, seal: AltarSeal): void {
  if (!save.awakenedSeals.includes(seal.id)) save.awakenedSeals.push(seal.id);
  if (seal.kind === 'ability' && seal.classId && seal.targetId) {
    const list = save.unlockedAbilities[seal.classId];
    if (!list.includes(seal.targetId)) list.push(seal.targetId);
  } else if (seal.kind === 'shared' && seal.targetId) {
    if (!save.unlockedShared.includes(seal.targetId)) save.unlockedShared.push(seal.targetId);
  }
  if (seal.bonusTokens) {
    save.rerollTokens = Math.min(SHOP.maxRerollTokens, save.rerollTokens + seal.bonusTokens);
  }
}

/** Check hidden class-level & milestone secrets; returns newly awakened seals. */
export function checkAltarDiscoveries(save: SaveData): AltarSeal[] {
  const ctx = {
    classXp: save.classXp,
    runs: save.record.runs,
    wins: save.record.wins,
    bestTime: save.record.bestTime,
    ...save.milestones,
  };
  const found: AltarSeal[] = [];
  for (const seal of ALTAR_SEALS) {
    if (save.awakenedSeals.includes(seal.id)) continue;
    if (seal.secretCheck(ctx)) {
      applyAltarSeal(save, seal);
      found.push(seal);
    }
  }
  return found;
}

/** Spend Gold / Scrap / Talent Essence to awaken a seal at the Blood Altar. */
export function offerAtAltar(save: SaveData, sealId: string): AltarSeal | null {
  if (save.awakenedSeals.includes(sealId)) return null;
  const seal = ALTAR_SEALS.find((x) => x.id === sealId);
  if (!seal) return null;
  const g = seal.cost.gold ?? 0;
  const sc = seal.cost.scrap ?? 0;
  const te = seal.cost.talentEssence ?? 0;
  if (save.gold < g || save.scrap < sc || save.talentEssence < te) return null;
  save.gold -= g;
  save.scrap -= sc;
  save.talentEssence -= te;
  applyAltarSeal(save, seal);
  return seal;
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

function defaultStore(): KV | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadSave(store: KV | null = defaultStore()): SaveData {
  try {
    const raw = store?.getItem(SAVE_KEY);
    return raw ? migrate(JSON.parse(raw)) : newSave();
  } catch {
    return newSave();
  }
}

export function writeSave(data: SaveData, store: KV | null = defaultStore()): void {
  try {
    store?.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: keep playing */
  }
}

export function equippedItems(save: SaveData, classId: ClassId): (GearItem | null)[] {
  return GEAR_SLOTS.map((slot) => {
    const id = save.equipped[classId][slot];
    return id ? save.inventory.find((i) => i.id === id) ?? null : null;
  });
}

export function itemId(save: SaveData): string {
  return `g${save.nextItemId++}`;
}

// ---- Skill Tree rules

export function pointsSpent(ranks: Record<string, number>, classId: ClassId, belowTier: number): number {
  let n = 0;
  for (const node of TALENT_TREES[classId]) if (node.tier < belowTier) n += ranks[node.id] ?? 0;
  return n;
}

/** Can this node take another rank right now? */
export function canRankUp(save: SaveData, classId: ClassId, node: TalentNode): boolean {
  const ranks = save.talents[classId];
  const r = ranks[node.id] ?? 0;
  if (r >= node.maxRank) return false;
  if (save.talentEssence < node.cost) return false;
  return pointsSpent(ranks, classId, node.tier) >= TIER_GATE[node.tier];
}

