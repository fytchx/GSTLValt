// Versioned localStorage save. Everything persistent lives in SaveData;
// in-run state (Essence, levels, drafted abilities) never touches it.

import { LEY_GEM_SOURCES } from '../data/currencies';
import { CLASSES, CLASS_UNLOCK_MILESTONES, SPEC_SYNERGY_LEVEL, ALTAR_SPEC_RANK, type ClassId } from '../data/classes';
import { INITIAL_SHARED_ABILITIES } from '../data/abilities';
import { ALTAR_SEALS, classLevelForXp, type AltarSeal } from '../data/altar';
import { GEAR_SLOTS, RARITY, SHOP } from '../data/gear';
import { dailyQuestsFor, DAILY_QUEST_GEMS, utcDayKey, type DailyQuestDef } from '../data/dailyQuests';
import { LEGACY_TALENT_COST, SPEC_TALENT_TREES, SPEC_TREE_TIER_COSTS, TALENT_TREES, findSpecTalentNode, type SpecTalentNode, type SpecTreeTier } from '../data/talentTrees';
import { canEquipItem, type GearItem, type LootFilterConfig } from './lootAndCraft';
import type { Equipped } from './statCalc';

export const SAVE_KEY = 'dreadspire.survivors.save';
/**
 * 2: 8 gear slots (+gloves, offhand) and Ley Embers (12-09).
 * 3: Ley Gems (Ley Embers + Talent Essence 1:1), visible per-class levels with
 *    level-gated specs/manual abilities, per-class records, gear level
 *    requirements, Ascendance removed.
 */
export const SAVE_VERSION = 5;

export interface ClassRecord {
  runs: number;
  wins: number;
  bestTime: number;
  bestScore: number;
  bestEndlessTime: number;
}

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
  scrap: number;
  /** Premium currency: class tree, Legendary enchant rerolls, seals. */
  leyGems: number;
  rerollTokens: number;
  inventory: GearItem[];
  equipped: Record<ClassId, Equipped>;
  talents: Record<ClassId, Record<string, number>>;
  /** Per-spec 3-tier tree state (keyed by specId). */
  specTrees: Record<string, { boughtTiers: number[]; picks: Record<number, string> }>;
  nextItemId: number;
  record: { runs: number; wins: number; bestTime: number };
  /** Chunk 8: hidden class mastery XP, unlocked kits, and Blood Altar progress. */
  classXp: Record<ClassId, number>;
  unlockedAbilities: Record<ClassId, string[]>;
  unlockedSpecs: Record<ClassId, string[]>;
  unlockedMoves: Record<ClassId, string[]>;
  /** Spec Synergy unlocked (class Lv 25 or Altar rank 3). SAVE_VERSION 4. */
  synergyUnlocked: Record<ClassId, boolean>;
  /** Altar Tree spec rank 0..3 (account-wide): 1 = spec 2, 2 = spec 3, 3 = Synergy for every class. */
  altarSpecRank: number;
  unlockedShared: string[];
  awakenedSeals: string[];
  milestones: SaveMilestones;
  lastEcho?: SoulEchoSnapshot;
  /** Daily quests: UTC day, progress per quest id, quests already claimed. */
  daily: { day: string; progress: Record<string, number>; claimed: string[] };
  classRecords: Record<ClassId, ClassRecord>;
  /** Altar Points (account-wide Altar Tree, step 4). Earned from secrets, milestones, challenges. */
  altarPoints: number;
  /** Secrets claimed at least once (awakens their Altar Seal / lore). */
  secretsFound: string[];
  lootFilter: LootFilterConfig;
}

function emptyRecord(): ClassRecord {
  return { runs: 0, wins: 0, bestTime: 0, bestScore: 0, bestEndlessTime: 0 };
}

function emptyEquipped(): Equipped {
  return { helm: null, armor: null, gloves: null, boots: null, ring1: null, relic: null, ring2: null, weapon: null, offhand: null };
}

export function newSave(): SaveData {
  const classes = Object.keys(CLASSES) as ClassId[];
  return {
    version: SAVE_VERSION,
    daily: { day: '', progress: {}, claimed: [] },
    gold: 0,
    scrap: 0,
    leyGems: 0,
    rerollTokens: 0,
    inventory: [],
    equipped: Object.fromEntries(classes.map((c) => [c, emptyEquipped()])) as Record<ClassId, Equipped>,
    talents: Object.fromEntries(classes.map((c) => [c, {}])) as Record<ClassId, Record<string, number>>,
    specTrees: {},
    nextItemId: 1,
    record: { runs: 0, wins: 0, bestTime: 0 },
    classXp: Object.fromEntries(classes.map((c) => [c, 0])) as Record<ClassId, number>,
    unlockedAbilities: Object.fromEntries(classes.map((c) => [c, [...CLASSES[c].initialUnlocks]])) as Record<ClassId, string[]>,
    unlockedSpecs: Object.fromEntries(classes.map((c) => [c, [CLASSES[c].specs[0].id]])) as Record<ClassId, string[]>,
    unlockedMoves: Object.fromEntries(classes.map((c) => [c, [CLASSES[c].dash.id]])) as Record<ClassId, string[]>,
    synergyUnlocked: Object.fromEntries(classes.map((c) => [c, false])) as Record<ClassId, boolean>,
    altarSpecRank: 0,
    unlockedShared: [...INITIAL_SHARED_ABILITIES],
    awakenedSeals: [],
    milestones: { kragSlain: false, vexSlain: false, vaneSlain: false, mimicSlain: false, wardenSlain: false, maxRunLevel: 1 },
    classRecords: Object.fromEntries(classes.map((c) => [c, emptyRecord()])) as Record<ClassId, ClassRecord>,
    altarPoints: 0,
    secretsFound: [],
    lootFilter: { enabled: false, minRarity: 'common' },
  };
}

/** Fill gaps and drop junk so older or hand-edited saves still load. */
export function migrate(raw: unknown): SaveData {
  const base = newSave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<SaveData> & { talentEssence?: number; leyEmbers?: number };
  // Overhaul reset (SAVE_VERSION 5): drop legacy 8-slot / Defense % saves cleanly
  if (typeof r.version !== 'number' || r.version < 5) return base;
  const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : d);
  const s: SaveData = {
    ...base,
    gold: num(r.gold, 0),
    scrap: num(r.scrap, 0),
    // v2 -> v3: Ley Embers and Talent Essence both become Ley Gems (1:1)
    leyGems: num(r.leyGems, 0) + num(r.leyEmbers, 0) + num(r.talentEssence, 0),
    rerollTokens: Math.min(SHOP.maxRerollTokens, num(r.rerollTokens, 0)),
    inventory: Array.isArray(r.inventory)
      ? r.inventory
          .filter((i) => i && typeof i.id === 'string' && Array.isArray(i.stats) && RARITY[i.rarity])
          .map((i) => ({ ...i, requiredLevel: typeof i.requiredLevel === 'number' ? i.requiredLevel : RARITY[i.rarity].requiredLevel }))
      : [],
    nextItemId: num(r.nextItemId, 1),
    altarPoints: num(r.altarPoints, 0),
    altarSpecRank: Math.min(3, Math.floor(num(r.altarSpecRank, 0))),
    secretsFound: Array.isArray(r.secretsFound) ? r.secretsFound.filter((x: unknown) => typeof x === 'string') : [],
    lootFilter: r.lootFilter && typeof r.lootFilter === 'object' ? { enabled: !!r.lootFilter.enabled, minRarity: r.lootFilter.minRarity ?? 'common' } : { enabled: false, minRarity: 'common' },
    record: { ...base.record, ...(r.record ?? {}) },
    lastEcho: r.lastEcho && typeof r.lastEcho.label === 'string' ? r.lastEcho : undefined,
    daily:
      r.daily && typeof r.daily.day === 'string'
        ? {
            day: r.daily.day,
            progress: { ...(r.daily.progress ?? {}) },
            claimed: Array.isArray(r.daily.claimed) ? r.daily.claimed.filter((x: unknown) => typeof x === 'string') : [],
          }
        : { day: '', progress: {}, claimed: [] },
  };
  const ids = new Set(s.inventory.map((i) => i.id));
  for (const c of Object.keys(base.equipped) as ClassId[]) {
    const eq = r.equipped?.[c];
    for (const slot of GEAR_SLOTS) {
      const id = eq?.[slot];
      s.equipped[c][slot] = typeof id === 'string' && ids.has(id) ? id : null;
    }
    const t = r.talents?.[c];
    if (t && typeof t === 'object') {
      for (const [id, rank] of Object.entries(t)) {
        if (typeof rank === 'number' && rank > 0 && LEGACY_TALENT_COST[id]) {
          s.leyGems += LEGACY_TALENT_COST[id] * rank;
        }
      }
    }
    s.classXp[c] = num(r.classXp?.[c], 0);
    const ua = r.unlockedAbilities?.[c];
    if (Array.isArray(ua) && ua.length) {
      s.unlockedAbilities[c] = Array.from(new Set([...CLASSES[c].initialUnlocks, ...ua.filter((x) => typeof x === 'string')]));
    }
    const us = r.unlockedSpecs?.[c];
    if (Array.isArray(us) && us.length) {
      s.unlockedSpecs[c] = Array.from(new Set(us.filter((x) => typeof x === 'string')));
    }
    const um = r.unlockedMoves?.[c];
    if (Array.isArray(um) && um.length) {
      s.unlockedMoves[c] = Array.from(new Set([CLASSES[c].dash.id, ...um.filter((x) => typeof x === 'string')]));
    }
    const cr = r.classRecords?.[c];
    if (cr && typeof cr === 'object') {
      s.classRecords[c] = {
        runs: num(cr.runs, 0),
        wins: num(cr.wins, 0),
        bestTime: num(cr.bestTime, 0),
        bestScore: num(cr.bestScore, 0),
        bestEndlessTime: num(cr.bestEndlessTime, 0),
      };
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
  if (r.specTrees && typeof r.specTrees === 'object') {
    for (const [specId, st] of Object.entries(r.specTrees)) {
      const tree = SPEC_TALENT_TREES[specId];
      if (!tree || !st || typeof st !== 'object') continue;
      const boughtTiers = Array.isArray(st.boughtTiers)
        ? Array.from(new Set(st.boughtTiers.filter((x): x is number => x === 1 || x === 2 || x === 3)))
        : [];
      const picks: Record<number, string> = {};
      if (st.picks && typeof st.picks === 'object') {
        for (const tier of [1, 2, 3] as SpecTreeTier[]) {
          const nid = (st.picks as Record<string, unknown>)[String(tier)];
          if (typeof nid === 'string' && tree.some((n) => n.id === nid && n.tier === tier)) {
            picks[tier] = nid;
          }
        }
      }
      if (boughtTiers.length || Object.keys(picks).length) {
        s.specTrees[specId] = { boughtTiers, picks };
      }
    }
  }
  syncProgressionUnlocks(s);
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


/** Class level shown in menus (Level 0 at 0 XP). */
export function classLevel(save: SaveData, classId: ClassId): number {
  return classLevelForXp(save.classXp[classId] ?? 0);
}

/**
 * Level-gated unlocks (SAVE_VERSION 4, DECISIONS 2026-12-11). Spec 1 is always
 * open, spec 2 at Lv 5, spec 3 at Lv 15, Spec Synergy at Lv 25; Altar spec
 * ranks 1-3 grant the same to every class. The base dash is always a manual
 * choice; one more opens at Lv 5, 10 and 15. Recomputed from level + Altar.
 */
export function syncProgressionUnlocks(save: SaveData): void {
  const rank = save.altarSpecRank ?? 0;
  for (const c of Object.keys(CLASSES) as ClassId[]) {
    const cls = CLASSES[c];
    const lv = classLevel(save, c);
    const specs = new Set<string>();
    const moves = new Set<string>([cls.dash.id]);
    for (const m of CLASS_UNLOCK_MILESTONES) {
      const sp = cls.specs[m.index];
      if (!sp || lv < m.level) continue;
      if (m.kind === 'spec') specs.add(sp.id);
      else moves.add(sp.dashId);
    }
    if (cls.specs[0]) specs.add(cls.specs[0].id);
    if (rank >= ALTAR_SPEC_RANK.spec2 && cls.specs[1]) specs.add(cls.specs[1].id);
    if (rank >= ALTAR_SPEC_RANK.spec3 && cls.specs[2]) specs.add(cls.specs[2].id);
    save.unlockedSpecs[c] = cls.specs.map((sp) => sp.id).filter((id) => specs.has(id));
    save.unlockedMoves[c] = Array.from(moves);
    save.synergyUnlocked[c] = specs.size >= 2 && (lv >= SPEC_SYNERGY_LEVEL || rank >= ALTAR_SPEC_RANK.synergy);
  }
}

/**
 * The specs a run uses from the player's selection order (most recent last):
 * the last one, or the last two when Spec Synergy is unlocked. Locked or
 * unknown ids drop out; with nothing valid, the class's first spec.
 */
export function activeSpecIds(save: SaveData, classId: ClassId, picked: readonly string[] | undefined): string[] {
  const open = save.unlockedSpecs[classId] ?? [];
  const valid = (picked ?? []).filter((id, i, a) => open.includes(id) && a.lastIndexOf(id) === i);
  const n = save.synergyUnlocked[classId] ? 2 : 1;
  const out = valid.slice(-n);
  return out.length ? out : open.slice(0, 1).length ? open.slice(0, 1) : CLASSES[classId].specs.slice(0, 1).map((sp) => sp.id);
}

/** Equip is blocked until the class reaches the item's required level. */
export function canEquip(_save: SaveData, classId: ClassId, item: GearItem, specIds: string[] = []): boolean {
  return canEquipItem(classId, item, specIds);
}

/** Count a finished run on the class's own record. */
export function recordClassRun(save: SaveData, classId: ClassId, r: { won: boolean; time: number; score: number; endlessTime: number }): void {
  const rec = save.classRecords[classId] ?? (save.classRecords[classId] = emptyRecord());
  rec.runs++;
  if (r.won) rec.wins++;
  rec.bestTime = Math.max(rec.bestTime, r.time);
  rec.bestScore = Math.max(rec.bestScore, r.score);
  rec.bestEndlessTime = Math.max(rec.bestEndlessTime, r.endlessTime);
}

/** Check hidden class-level & milestone secrets; returns newly awakened seals. */
export function checkAltarDiscoveries(save: SaveData): AltarSeal[] {
  const ctx = {
    classXp: save.classXp,
    runs: save.record.runs,
    wins: save.record.wins,
    bestTime: save.record.bestTime,
    ...save.milestones,
    secretsFound: save.secretsFound,
  };
  const found: AltarSeal[] = [];
  for (const seal of ALTAR_SEALS) {
    if (save.awakenedSeals.includes(seal.id)) continue;
    if (seal.secretCheck(ctx)) {
      applyAltarSeal(save, seal);
      save.leyGems += LEY_GEM_SOURCES.altarDiscovery;
      found.push(seal);
    }
  }
  syncProgressionUnlocks(save);
  return found;
}

/** Spend Gold / Scrap / Talent Essence to awaken a seal at the Blood Altar. */
export function offerAtAltar(save: SaveData, sealId: string): AltarSeal | null {
  if (save.awakenedSeals.includes(sealId)) return null;
  const seal = ALTAR_SEALS.find((x) => x.id === sealId);
  if (!seal) return null;
  const g = seal.cost.gold ?? 0;
  const sc = seal.cost.scrap ?? 0;
  const lg = seal.cost.leyGems ?? 0;
  if (save.gold < g || save.scrap < sc || save.leyGems < lg) return null;
  save.gold -= g;
  save.scrap -= sc;
  save.leyGems -= lg;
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

// ---- Per-Spec Skill Tree rules (3 / 6 / 10 Ley Gems per tier, free swap inside bought tier)

export function isSpecUnlocked(save: SaveData, classId: ClassId, specId: string): boolean {
  return (save.unlockedSpecs[classId] ?? []).includes(specId);
}

export function isSpecTierBought(save: SaveData, specId: string, tier: SpecTreeTier): boolean {
  return (save.specTrees[specId]?.boughtTiers ?? []).includes(tier);
}

export function activeSpecTierPick(save: SaveData, specId: string, tier: SpecTreeTier): string | null {
  return save.specTrees[specId]?.picks?.[tier] ?? null;
}

export function canSelectSpecTalent(
  save: SaveData,
  classId: ClassId,
  node: SpecTalentNode,
): { ok: boolean; cost: number; freeSwap: boolean; lockedReason?: string } {
  if (!isSpecUnlocked(save, classId, node.specId)) {
    const cls = CLASSES[classId];
    const spIdx = cls.specs.findIndex((s) => s.id === node.specId);
    const reqLv = CLASS_UNLOCK_MILESTONES.find((m) => m.kind === 'spec' && m.index === spIdx)?.level ?? 0;
    return { ok: false, cost: SPEC_TREE_TIER_COSTS[node.tier], freeSwap: false, lockedReason: `Unlocks with ${cls.specs[spIdx]?.name ?? 'Spec'} (Class Lv ${reqLv})` };
  }
  const bought = isSpecTierBought(save, node.specId, node.tier);
  if (bought) {
    return { ok: true, cost: 0, freeSwap: true };
  }
  const cost = SPEC_TREE_TIER_COSTS[node.tier];
  return { ok: save.leyGems >= cost, cost, freeSwap: false };
}

/** Unlock tier (3/6/10 Ley Gems) or freely swap pick inside an already-bought tier. */
export function selectSpecTalent(save: SaveData, classId: ClassId, node: SpecTalentNode): boolean {
  const check = canSelectSpecTalent(save, classId, node);
  if (!check.ok) return false;
  const entry = save.specTrees[node.specId] ?? (save.specTrees[node.specId] = { boughtTiers: [], picks: {} });
  if (!check.freeSwap) {
    save.leyGems -= check.cost;
    if (!entry.boughtTiers.includes(node.tier)) entry.boughtTiers.push(node.tier);
  }
  entry.picks[node.tier] = node.id;
  return true;
}

/** Refund all bought tiers for a single spec (100% Ley Gems back). */
export function refundSpecTree(save: SaveData, specId: string): void {
  const entry = save.specTrees[specId];
  if (!entry) return;
  for (const t of entry.boughtTiers) {
    const cost = SPEC_TREE_TIER_COSTS[t as SpecTreeTier];
    if (cost) save.leyGems += cost;
  }
  delete save.specTrees[specId];
}

/** Refund all spec trees for a class (100% Ley Gems back). */
export function refundClassSpecTrees(save: SaveData, classId: ClassId): void {
  for (const sp of CLASSES[classId].specs) {
    refundSpecTree(save, sp.id);
  }
}

/** Collect all active SpecTalentNode picks for the given active spec IDs (supports Spec Synergy). */
export function activeSpecTalentNodes(save: SaveData, specIds: readonly string[]): SpecTalentNode[] {
  const out: SpecTalentNode[] = [];
  for (const specId of specIds) {
    const entry = save.specTrees[specId];
    if (!entry) continue;
    for (const tier of [1, 2, 3] as SpecTreeTier[]) {
      if (!entry.boughtTiers.includes(tier)) continue;
      const pickId = entry.picks[tier];
      if (!pickId) continue;
      const node = findSpecTalentNode(pickId, specId);
      if (node) out.push(node);
    }
  }
  return out;
}

/** @deprecated Kept for backwards compatibility with legacy callers; use selectSpecTalent. */
export function canRankUp(_save: SaveData, _classId: ClassId, _node: SpecTalentNode): boolean {
  return false;
}
/** @deprecated Kept for backwards compatibility with legacy callers; use selectSpecTalent. */
export function rankUpTalent(_save: SaveData, _classId: ClassId, _node: SpecTalentNode): boolean {
  return false;
}
/** @deprecated Kept for backwards compatibility with legacy callers; use refundClassSpecTrees. */
export function refundTalents(save: SaveData, classId: ClassId): void {
  refundClassSpecTrees(save, classId);
}

// ---- Daily quests

/** Reset progress when the UTC day changed; returns today's quests. */
export function syncDaily(save: SaveData, day: string = utcDayKey()): DailyQuestDef[] {
  if (save.daily.day !== day) save.daily = { day, progress: {}, claimed: [] };
  return dailyQuestsFor(day);
}

export interface DailyRunStats {
  kills: number;
  elites: number;
  time: number;
  won: boolean;
  gold: number;
  level: number;
}

/** Feed one finished run into today's quests. */
export function recordDailyProgress(save: SaveData, r: DailyRunStats, day: string = utcDayKey()): void {
  for (const q of syncDaily(save, day)) {
    const cur = save.daily.progress[q.id] ?? 0;
    const add: Record<string, number> = { kills: r.kills, elites: r.elites, runs: 1, wins: r.won ? 1 : 0, gold: r.gold };
    if (q.metric === 'survive') save.daily.progress[q.id] = Math.max(cur, r.time);
    else if (q.metric === 'level') save.daily.progress[q.id] = Math.max(cur, r.level);
    else save.daily.progress[q.id] = cur + (add[q.metric] ?? 0);
  }
}

/** Claim a finished quest's Gold + Ley Gems. */
export function claimDaily(save: SaveData, questId: string, day: string = utcDayKey()): boolean {
  const q = syncDaily(save, day).find((x) => x.id === questId);
  if (!q || save.daily.claimed.includes(q.id) || (save.daily.progress[q.id] ?? 0) < q.target) return false;
  save.daily.claimed.push(q.id);
  save.gold += q.gold;
  save.leyGems += DAILY_QUEST_GEMS;
  return true;
}

/** Claim a survived run's carried satchel (secrets). Call only for a survived run. */
export function claimSatchel(save: SaveData, sat: { ap: number; gold: number; leyGems: number; scrap: number; secrets: string[] }): void {
  save.altarPoints += sat.ap;
  save.gold += sat.gold;
  save.leyGems += sat.leyGems;
  save.scrap += sat.scrap;
  for (const id of sat.secrets) if (!save.secretsFound.includes(id)) save.secretsFound.push(id);
}
