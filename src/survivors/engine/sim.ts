import type { SfxKind } from '../audio/sfx';
// Survivors simulation. Pure TypeScript, no DOM, no React.
// Fixed 60 Hz step. Every live entity lives in a pooled array and dead ones
// are swap-compacted back into a pool, so steady-state frames allocate
// nothing. Enemies are bucketed in a spatial hash each step.
//
// NOTE on `query()`: it reuses ONE output array. Never call query() while
// iterating a previous query() result; copy the target out first.

import {
  ABILITIES,
  ABILITY_LEVEL_EFFECTS,
  ACTS,
  AFFIXES,
  BALANCE_CONFIG,
  ELITE_RULES,
  FLOOR_MUTATOR_LIST,
  LANDMARK_KINDS,
  LANDMARKS,
  RELIQUARY_CHOICES,
  ELITE_KITS,
  WARDEN_PATTERNS,
  MIMIC_ELITE,
  TRADER_RULES,
  CLASSES,
  companionDef,
  ENEMIES,
  MAX_ABILITIES,
  MAX_ABILITY_LEVEL,
  MAX_PASSIVE_LEVEL,
  MOVEMENT,
  PASSIVES,
  RARITY,
  RUN,
  SHARED_ABILITIES,
  SYNERGIES,
  TAG_DRAFT_WEIGHT,
  signatureAbilities,
  spawnRate,
  waveAt,
  xpToNext,
  type AbilityDef,
  type ActDefinition,
  type ActEvent,
  type ActId,
  type AffixId,
  type EliteDef,
  type RandomEventKind,
  type ClassDef,
  type ClassId,
  type ClassResourceConfig,
  type AbilityMod,
  type NthCastTrigger,
  type ResourceBurstMod,
  type SpecDefinition,
  type SpecHookSet,
  type SpecTalentNode,
  type DamageTag,
  type EnemyKind,
  type FloorMutatorDef,
  type LandmarkKind,
  type MovementDef,
  type ReliquaryChoiceDef,
  VFX_THROTTLE,
} from '../data/index';
import { CRATE_RULES, POWER_UPS, type PowerUpId } from '../data/crates';
import { CRATE_DISCOVERY, DISCOVERY, LANDMARK_TIER, type DiscoveryTier } from '../data/discovery';
import { ringAt, setPiecesInRect, solidsInRect, type PlacedSetPiece, type Solid } from './worldLayout';
import { KAEL_ELITE, SECRETS, SECRET_TUNING, type SecretId } from '../data/secrets';
import { computeRunStatsForAct, specHookStatBonus, type RunStats, type StatBonus } from './statCalc';
import { createRunRng, type RunRngStreams } from './rng';
import { LEY_GEM_SOURCES } from '../data/currencies';
import type { SoulEchoSnapshot } from './persistence';
import { specSynergyFor, type SpecSynergyDef, type SynergyAction, type SynergyRule, type SynBuffStat, type SynStatus } from '../data/specSynergies';

export const STEP = 1 / 60;

export interface Enemy {
  id: number;
  kind: EnemyKind;
  boss: boolean;
  x: number;
  y: number;
  kx: number; // knockback velocity
  ky: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  contactCd: number;
  shotCd: number;
  chill: number; // seconds slowed
  freeze: number; // seconds frozen solid
  stun: number;
  armorBreak: number; // seconds of +25% damage taken
  burnDps: number;
  burn: number;
  bleedStacks: number;
  bleedDps: number; // per stack
  bleed: number;
  brandTime: number;
  brandBonus: number;
  poisonDps: number;
  poison: number;
  poisonStacks: number;
  markTime: number;
  markBonus: number;
  firstArrowHit: boolean;
  dotTick: number;
  flash: number;
  attackCd: number; // Warden / Molten
  telegraph: number;
  tx: number;
  ty: number;
  /** Chunk 7: signature elite kit / boss pattern state (independent of Molten). */
  kitCd: number;
  kitTele: number;
  kitMode: number;
  kitX: number;
  kitY: number;
  /** Chunk 2: per-archetype AI state (Stalker lunge, Hexer rune trap). */
  aiCd: number;
  aiTele: number;
  aiTime: number;
  aiX: number;
  aiY: number;
  /** Named Champion (see data/acts.ts). */
  elite: boolean;
  /** Chunk 3: asynchronous Soul-Echo ghost encounter. */
  isEcho: boolean;
  eliteId: string;
  affix: AffixId | '';
  dmgMul: number;
  /** Multipliers on incoming stun / chill duration and knockback. */
  stunMul: number;
  slowMul: number;
  kbMul: number;
  alive: boolean;
}

/** A Gear Chest lying on the floor (picked up by walking over it). */
export interface Chest {
  x: number;
  y: number;
  mimic: boolean;
  alive: boolean;
}

/** Breakable crate (data/crates.ts). */
export interface Crate {
  x: number;
  y: number;
  alive: boolean;
}

/** Interactive arena landmark (Chunk 3). */
export interface Landmark {
  kind: LandmarkKind;
  x: number;
  y: number;
  used: boolean;
  /** The hero has had it on screen (undiscovered ones show only a faint edge tell). */
  seen: boolean;
  /** Set-piece slot it sits in, if any. */
  slot?: string;
}

/** Power-up lying on the floor until grabbed. */
export interface PowerUp {
  x: number;
  y: number;
  id: PowerUpId;
  life: number;
  alive: boolean;
}

/** Chunk 6: Dark Trader NPC standing in the world until approached. */
export interface TraderNpc {
  x: number;
  y: number;
  alive: boolean;
}

export interface TraderOffer {
  id: 'heal' | 'reroll' | 'level';
  name: string;
  desc: string;
  cost: number;
  glyph: string;
  color: string;
  bought: boolean;
}

/** Something the HUD should announce (elite incoming, boss, chest). */
export interface SimBanner {
  text: string;
  sub: string;
  color: string;
}

export type RandomEventHandler = (sim: SurvivorsSim, ev: Extract<ActEvent, { type: 'random' }>) => void;

/**
 * Every field set up front, in one order, with number fields holding numbers,
 * so V8 keeps one hidden class and stores floats unboxed. A bare `{}` grown
 * to 30 fields made every position write allocate (GC hitches on phones).
 */
function newEnemy(): Enemy {
  return {
    id: 0, kind: 'thrall', boss: false, x: 0.5, y: 0.5, kx: 0.5, ky: 0.5, hp: 0.5, maxHp: 0.5, radius: 0.5, speed: 0.5,
    contactCd: 0.5, shotCd: 0.5, chill: 0.5, freeze: 0.5, stun: 0.5, armorBreak: 0.5, burnDps: 0.5, burn: 0.5,
    bleedStacks: 0, bleedDps: 0.5, bleed: 0.5, brandTime: 0, brandBonus: 0, poisonDps: 0.5, poison: 0, poisonStacks: 0, markTime: 0, markBonus: 0, firstArrowHit: false, dotTick: 0.5, flash: 0.5, attackCd: 0.5, telegraph: 0.5, tx: 0.5, ty: 0.5,
    kitCd: 0.5, kitTele: 0.5, kitMode: 0, kitX: 0.5, kitY: 0.5,
    aiCd: 0.5, aiTele: 0.5, aiTime: 0.5, aiX: 0.5, aiY: 0.5,
    elite: false, isEcho: false, eliteId: '', affix: '', dmgMul: 0.5, stunMul: 0.5, slowMul: 0.5, kbMul: 0.5, alive: false,
  };
}

export interface Pet {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  attackCd: number;
  respawnTimer: number;
  tempLife: number;
  damageInherit: number;
  hpInherit: number;
  scale: number;
  facing: number;
  alive: boolean;
  /** Data-driven companion definition id (e.g. 'wolf', 'bear'). */
  companionId?: string;
  /** Atlas sprite key for rendering animated frames. */
  spriteKey?: string;
  /** Remaining seconds to display the attack animation. */
  attackAnim?: number;
  /** Whether the pet moved this tick (walk vs idle anim). */
  moving?: boolean;
}

export interface Trap {
  x: number;
  y: number;
  armTimer: number;
  radius: number;
  damage: number;
  stunSec: number;
  slowPct: number;
  slowSec: number;
  life: number;
  armed: boolean;
  color: string;
}

export interface Gem {
  x: number;
  y: number;
  value: number;
  pulled: boolean;
  alive: boolean;
}

export type ShotKind = 'axe' | 'fireball' | 'orb' | 'lance' | 'bone' | 'hex';

export interface Shot {
  kind: ShotKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  pierce: number;
  friendly: boolean;
  windup: number; // telegraph before it moves (hexer bolts)
  radius: number; // splash / zap radius
  aux: number; // burn duration (fireball), zap timer (orb)
  aux2: number; // meteor timer (orb)
  hitMask: number;
  alive: boolean;
  /** Ability that fired it ('' for enemy shots): picks its sprite VFX. */
  src: string;
}

/** A sprite VFX cue for the renderer (data/vfx.ts says which clip). */
export interface VfxEvent {
  src: string;
  phase: 'cast' | 'hit' | 'end';
  x: number;
  y: number;
  angle: number;
  radius: number;
}

export type ZoneKind = 'pyre' | 'hallowed' | 'fissure' | 'snare';

export interface Zone {
  kind: ZoneKind;
  x: number;
  y: number;
  radius: number;
  dps: number;
  life: number;
  maxLife: number;
  tick: number;
  alive: boolean;
}

export type FxKind = 'arc' | 'nova' | 'slam' | 'ringSlam' | 'line' | 'dash' | 'synergy' | 'bolt' | 'blink' | 'shout' | 'crescent';

export interface Fx {
  kind: FxKind;
  /** Ability that made it ('' = none); a sprite clip replaces its shape. */
  src: string;
  x: number;
  y: number;
  x2: number;
  y2: number;
  angle: number;
  arc: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  alive: boolean;
}

export interface DamageText {
  x: number;
  y: number;
  value: number;
  /** Pre-built string so drawing allocates nothing. */
  label: string;
  life: number;
  crit: boolean;
  alive: boolean;
}

export interface OwnedAbility {
  def: AbilityDef;
  level: number;
  cd: number;
  damage: number;
  cooldown: number;
  range: number;
  arc: number;
  count: number;
  pierce: number;
  duration: number;
  radius: number;
  rankBonus: boolean;
}

export type StatRollRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface Choice {
  type: 'unlock' | 'upgrade' | 'passive' | 'stat' | 'heal';
  rarity?: StatRollRarity;
  value?: number;
  id: string;
  name: string;
  glyph: string;
  color: string;
  level: number; // the level it goes TO
  text: string;
  /** Set when taking this pick completes a Lv5 synergy right now. */
  completesSynergy?: string;
  /** Set when this ability is part of a synergy the player could reach. */
  synergyHint?: string;
}

export interface RunSummary {
  kills: number;
  damageDealt: number;
  time: number;
  level: number;
}

export type RunState = 'playing' | 'levelup' | 'trader' | 'reliquary' | 'dead' | 'won';

export interface SimInput {
  mx: number;
  my: number;
  /** Set true to request the movement ability (consumed next step). */
  dash: boolean;
}

export interface SimOptions {
  classId?: ClassId;
  /** 1..3 of the class's starters. Defaults to the first two (tests / golden). */
  starters?: string[];
  seed?: number | string;
  /** Gear + talent bonuses. */
  bonuses?: Partial<StatBonus>[];
  /** Active Legendary class enhancers (ids from data/gear.ts). */
  enhancers?: string[];
  /** Reroll tokens bought with Gold, added to the run's free rerolls. */
  rerollTokens?: number;
  /** Which act to run (default: Act 1, The Prison). */
  actId?: ActId;
  /** Chunk 8: unlocked ability IDs (class + shared). Defaults to all when omitted. */
  unlockedAbilities?: string[];
  /** Extra DamageTags that bias the draft (equipped gear affixes, chunk 7). */
  tagBias?: DamageTag[];
  /** Chosen specialization id (`spec_*`); none = base class. Legacy: prefer specIds. */
  specId?: string;
  /** SAVE_VERSION 4: 1 spec, or 2 with Spec Synergy. Each spec's starter spell is a starter. */
  specIds?: string[];
  specTalents?: SpecTalentNode[];
  dashId?: string;
  /** Optional override for companion roster ids (defaults to cls.defaultCompanions). */
  companionIds?: string[];
  /** Optional snapshot from the player's previous run for Soul-Echo encounters. */
  lastEcho?: SoulEchoSnapshot;
  /** Endless Descent: the Warden's death doesn't end the run; scaling continues past the act. */
  endless?: boolean;
}



const CELL = 64;
// Infinite map: the spatial grid is a 32x32 window that wraps (cell = floor
// coord & 31). Two enemies 2048 px apart share a bucket, which only costs an
// extra distance check; every query still tests real distance.
const GRID_W = 32;
const GRID_H = 32;
const GM = 31;
/** Enemies farther than this from the player get moved back to the spawn ring. */
const RECYCLE_DIST = 820;
const RECYCLE_DIST2 = RECYCLE_DIST * RECYCLE_DIST;

/** Sound played when an auto-cast fires, by ability kind (none for trails). */
/** Endless Descent tuning (first guesses). */
export const ENDLESS = { eliteEvery: 90, hpPerMinute: 0.15 };

const CAST_SFX: Partial<Record<string, SfxKind>> = {
  strike: 'swing', cone: 'swing', axe: 'swing', volley: 'swing',
  fireball: 'fire', nova: 'nova', shout: 'nova', aegis: 'nova',
  orb: 'arcane', chain: 'arcane', lance: 'arcane', leech: 'arcane', snare: 'arcane',
};

export class SurvivorsSim {
  /** Kills since the renderer last read them: (x, footY, flip) triples + kinds; the renderer clears both. */
  killPos: number[] = [];
  killKind: string[] = [];
  readonly cls: ClassDef;
  private readonly companionRoster: string[];
  readonly move: MovementDef;
  readonly base: RunStats;
  readonly endless: boolean;
  /** Endless: the act boss is dead and the run continues. */
  wardenSlain = false;
  private nextEndlessElite = 0;
  readonly rng: RunRngStreams;
  readonly seedCode: string;
  readonly rand: () => number;
  readonly starters: string[];
  readonly unlockedSet: Set<string> | null;
  readonly tagBias: DamageTag[];
  slainElites: string[] = [];

  state: RunState = 'playing';
  time = 0;
  input: SimInput = { mx: 0, my: 0, dash: false };

  // player
  px = RUN.arenaW / 2;
  py = RUN.arenaH / 2;
  pvx = 0;
  pvy = 0;
  faceX = 1;
  faceY = 0;
  hp: number;
  maxHp: number;
  speedMul = 1;
  magnetMul = 1;
  damageMul = 1;
  critBonus = 0;
  hasteBonus = 0;
  attackSpeedBonus = 0;
  multicastBonus = 0;
  hurtFlash = 0;
  dashCd = 0;
  dashTime = 0;
  sprintTime = 0;
  barrier = 0;
  barrierTime = 0;
  pyroRush = false;
  rootTime = 0;
  enrageTime = 0;
  shieldWallTime = 0;
  /** Chunk 4: micro hit-stop timer & 0.4s cooldown. */
  hitStop = 0;
  hitStopCd = 0;
  invuln = 0;
  dashDx = 0;
  dashDy = 0;
  private dashHit = new Set<number>();
  /** Battle Shout buff seconds left. */
  shoutBuff = 0;
  rerolls: number;
  rerollsUsed = 0;
  banishesLeft: number = BALANCE_CONFIG.draft.banishCharges;
  banishedIds = new Set<string>();
  pinnedChoice: Choice | null = null;
  /** Seconds left on the player's attack pose (renderer only). */
  castFlash = 0;
  /** Render-only: id of the ability behind the latest cast flash (picks the hero's pose strip). */
  castPose = '';
  /** Sprite VFX cues for the renderer; it drains this every frame. */
  vfxEvents: VfxEvent[] = [];
  private vfxLast = new Map<string, number>();
  /** Ability currently casting (tags its effects + shots with their VFX). */
  private curSrc = '';
  /** Gold picked up this run (paid out at run end). */
  goldFound = 0;
  readonly enhancers: Set<string>;
  private ironCd = 0;
  private oathCd = 8;
  private castCount = 0;

  // --- class resource (Fury / Ley-Charges / Zeal), driven by cls.resource
  resource = 0;
  /** Times the resource has filled this run (Ascendance charge source later). */
  resourceCaps = 0;
  /** Seconds left on the burst's stat bonuses. */
  burstTime = 0;
  private resourceTicks: number[] = [];
  // --- specialization (Ascendance removed 12-09, SAVE_VERSION 3)
  readonly spec: SpecDefinition | null;
  /** Active specs (1, or 2 with Spec Synergy). */
  readonly specs: SpecDefinition[];
  /** The pair's Spec Synergy, when two specs are active. */
  readonly specSynergy: SpecSynergyDef | null;
  private synCd: number[] = [];
  private synBuffs = new Map<string, { stat: SynBuffStat; amount: number; stacks: number; t: number }>();
  private inSynergy = false;
  private specHurtCd = 0;
  private critProcCd = 0;
  private hurtProcCd = 0;
  private nthCastCount = 0;
  /** True while a proc/pulse casts, so procs never chain. */
  private inProc = false;
  private pendingNextCast: NonNullable<ClassResourceConfig['burst']['nextCast']> | null = null;
  private fissureAcc = 0;
  private blasts: number[] = []; // x, y, damage triples (deferred explosions)
  private blastsSpare: number[] = [];

  level = 1;
  xp = 0;
  xpNext = xpToNext(1);
  pendingLevels = 0;
  choices: Choice[] = [];

  abilities: OwnedAbility[] = [];
  passives: Record<string, number> = {};
  synergies = new Set<string>();
  newSynergies: string[] = [];

  enemies: Enemy[] = [];
  pets: Pet[] = [];
  traps: Trap[] = [];
  petDeathBuffTime = 0;
  petDeathBuffBonus = 0;
  burstCritCharges = 0;
  burstPierceAll = false;
  private petCommandCounts: number[] = [];
  gems: Gem[] = [];
  shots: Shot[] = [];
  zones: Zone[] = [];
  fx: Fx[] = [];
  texts: DamageText[] = [];

  private enemyPool: Enemy[] = [];
  private gemPool: Gem[] = [];
  private shotPool: Shot[] = [];
  private zonePool: Zone[] = [];
  private fxPool: Fx[] = [];
  private textPool: DamageText[] = [];

  private spawnAcc = 0;
  private nextId = 1;
  private nextFormationTime = 75;
  lastFormationKind: 'breachRing' | 'stalkerPhalanx' | null = null;
  wardenSpawned = false;
  warden: Enemy | null = null;
  // act timeline
  readonly act: ActDefinition;
  private timelineIdx = 0;
  /** Elites alive right now (for nameplates / HUD). */
  elitesAlive: Enemy[] = [];
  elitesKilled = 0;
  chests: Chest[] = [];
  crates: Crate[] = [];
  landmarks: Landmark[] = [];
  reliquaryChoices: ReliquaryChoiceDef[] = [];
  readonly mutator: FloorMutatorDef | null;
  readonly echoConfig: SoulEchoSnapshot | null;
  private echoSpawned = false;
  powerUps: PowerUp[] = [];
  private crateTimer = CRATE_RULES.first;
  /** Run start: the centre of the seeded world layout (set pieces, rings). */
  readonly originX = RUN.arenaW / 2;
  readonly originY = RUN.arenaH / 2;
  /** Discovery Director state (data/discovery.ts). */
  discoveryLuck = 0;
  discoveryPity = 0;
  discoveriesSpawned = 0;
  private exploredCells = new Set<string>();
  private lastKillsForLuck = 0;
  private usedSlots = new Set<string>();
  /** Seconds of Fervor left (power-up). */
  fervor = 0;
  magnetTime = 0;
  frenzyTime = 0;
  leyStormTime = 0;
  private inCorpseBurst = false;
  /** Gear Chests picked up this run (opened at run end). */
  chestsFound = 0;
  /** Chunk 6: active Dark Trader NPC in the world. */
  trader: TraderNpc | null = null;
  traderOffers: TraderOffer[] = [];
  /** Talent Essence picked up this run (paid out at run end). */
  /** Ley Gems picked up this run (elites, mimics, crystal veins). */
  leyGemsFound = 0;
  /** Vault Mimics slain this run (Descent Score). */
  mimicsKilled = 0;
  /** Announcements for the HUD; it shifts them off. */
  banners: SimBanner[] = [];
  sfxQueue: SfxKind[] = [];
  /** Timeline events that already fired (tests, debugging). */
  firedEvents: ActEvent[] = [];
  private randomHandlers: Partial<Record<RandomEventKind, RandomEventHandler>> = {};
  readonly specTalents: SpecTalentNode[] = [];
  readonly specHooks: SpecHookSet[] = [];
  private abilityModMap: Record<string, AbilityMod> = {};
  private absorbShield = 0;
  private absorbShieldCastCd = 0;
  private deathSaveUsed = false;
  private deathSaveDamageBonus = 0;
  private deathSaveDamageTime = 0;
  private doubleThornsTime = 0;
  private stillTime = 0;
  private burstFreezeTarget: { abilityId: string; sec: number } | null = null;
  private extraNthCounts: number[] = [];
  private extraCritCds: number[] = [];
  private extraHurtCds: number[] = [];
  private echoQueue: { delay: number; ability: OwnedAbility; scale: number; stunSec?: number; armorBreakSec?: number }[] = [];
  stats: RunSummary = { kills: 0, damageDealt: 0, time: 0, level: 1 };

  private cells: Enemy[][] = Array.from({ length: GRID_W * GRID_H }, () => [] as Enemy[]);
  private usedCells = new Int32Array(GRID_W * GRID_H);
  private gridUsed = 0;
  private queryOut: Enemy[] = [];
  private scratch: Enemy[] = [];

  constructor(opts: SimOptions = {}) {
    this.cls = CLASSES[opts.classId ?? 'warrior'];
    this.companionRoster = opts.companionIds?.length ? opts.companionIds : (this.cls.defaultCompanions ?? ['wolf']);
    this.rng = createRunRng(opts.seed ?? 1);
    this.seedCode = this.rng.code;
    this.rand = this.rng.combatRng;
    const specIds = (opts.specIds && opts.specIds.length ? opts.specIds : opts.specId ? [opts.specId] : []).slice(0, 2);
    this.specs = specIds.map((id) => this.cls.specs.find((sp) => sp.id === id)).filter((sp): sp is SpecDefinition => !!sp);
    if (this.specs.length === 2 && this.specs[0].id === this.specs[1].id) this.specs.pop();
    this.spec = this.specs[0] ?? null;
    this.specSynergy = this.specs.length === 2 ? specSynergyFor(this.specs[0].id, this.specs[1].id) ?? null : null;
    this.specTalents = opts.specTalents ?? [];
    this.specHooks = [
      ...this.specs.map((sp) => sp.passiveHooks),
      ...this.specTalents.map((t) => t.hooks),
    ];
    for (const hk of this.specHooks) {
      if (!hk.abilityMods) continue;
      for (const [abId, mod] of Object.entries(hk.abilityMods)) {
        const cur = this.abilityModMap[abId] ?? (this.abilityModMap[abId] = {});
        if (mod.damageMul) cur.damageMul = (cur.damageMul ?? 0) + mod.damageMul;
        if (mod.cooldownMul) cur.cooldownMul = (cur.cooldownMul ?? 0) + mod.cooldownMul;
        if (mod.countAdd) cur.countAdd = (cur.countAdd ?? 0) + mod.countAdd;
        if (mod.radiusMul) cur.radiusMul = (cur.radiusMul ?? 0) + mod.radiusMul;
        if (mod.rangeMul) cur.rangeMul = (cur.rangeMul ?? 0) + mod.rangeMul;
        if (mod.arcMul) cur.arcMul = (cur.arcMul ?? 0) + mod.arcMul;
        if (mod.durationMul) cur.durationMul = (cur.durationMul ?? 0) + mod.durationMul;
        if (mod.zapRadiusMul) cur.zapRadiusMul = (cur.zapRadiusMul ?? 0) + mod.zapRadiusMul;
        if (mod.pierceAdd) cur.pierceAdd = (cur.pierceAdd ?? 0) + mod.pierceAdd;
        if (mod.fullCircle) cur.fullCircle = true;
        if (mod.applyBleed) cur.applyBleed = true;
        if (mod.stunSec) cur.stunSec = Math.max(cur.stunSec ?? 0, mod.stunSec);
        if (mod.echoDelay && mod.echoScale) { cur.echoDelay = mod.echoDelay; cur.echoScale = mod.echoScale; }
        if (mod.repeatDelay && mod.repeatScale) { cur.repeatDelay = mod.repeatDelay; cur.repeatScale = mod.repeatScale; }
        if (mod.reverseWave) cur.reverseWave = true;
      }
    }
    this.move = MOVEMENT[(opts.dashId as keyof typeof MOVEMENT) ?? this.spec?.dashId ?? this.cls.dash.id] ?? MOVEMENT[this.cls.dash.id];
    this.endless = !!opts.endless;
    this.base = computeRunStatsForAct(
      this.cls,
      ACTS[opts.actId ?? 'prison']?.index ?? 1,
      ...(opts.bonuses ?? []),
      ...this.specHooks.map((hk) => specHookStatBonus(hk)),
      this.specSynergy?.statBonuses ?? {},
    );
    this.mutator = opts.seed !== undefined
      ? FLOOR_MUTATOR_LIST[Math.floor(this.rng.eventRng() * FLOOR_MUTATOR_LIST.length)]
      : null;
    this.echoConfig = opts.lastEcho ?? null;
    const scalar = BALANCE_CONFIG.classScalars[this.cls.id];
    this.maxHp = this.base.maxHp * scalar.hpMul * (this.mutator?.maxHpMul ?? 1);
    this.hp = this.maxHp;
    this.damageMul = scalar.damageMul + (this.mutator?.damageBonus ?? 0);
    this.hasteBonus += this.mutator?.hasteBonus ?? 0;
    this.critBonus += this.mutator?.critBonus ?? 0;
    if (this.mutator) {
      this.banners.push({ text: this.mutator.name.toUpperCase(), sub: this.mutator.desc, color: this.mutator.color });
    }
    this.rerolls = this.base.rerolls + Math.max(0, opts.rerollTokens ?? 0);
    this.enhancers = new Set(opts.enhancers ?? []);
    this.act = ACTS[opts.actId ?? 'prison'];
    {
      const [a, b] = CRATE_DISCOVERY.first;
      this.crateTimer = a + this.rng.discoveryRng() * (b - a);
    }
    this.unlockedSet = opts.unlockedAbilities ? new Set(opts.unlockedAbilities) : null;
    this.tagBias = [...(opts.tagBias ?? [])];
    const picked = (opts.starters ?? this.cls.starters.slice(0, 2)).filter((id) => this.cls.starters.includes(id as never));
    // 1..3 starters (SAVE_VERSION 3: one slot by default, the class tree adds two)
    let chosen = picked.length >= 1 ? picked.slice(0, 3) : this.cls.starters.slice(0, 1);
    if (opts.specIds && this.specs.length) {
      // SAVE_VERSION 4: the spec IS the starter (two with Spec Synergy)
      chosen = this.specs.map((sp) => sp.startingAbilityId).filter((id) => !!ABILITIES[id]);
    } else {
      // legacy: a spec locks its starting ability into slot 1 (same slot count)
      const lock = this.spec?.startingAbilityId;
      if (lock && ABILITIES[lock] && !chosen.includes(lock)) chosen = [lock, ...chosen].slice(0, chosen.length);
    }
    this.starters = chosen;
    for (const id of this.starters) this.addAbility(id);
    this.onRandomEvent('mimic', () => this.spawnMimicChest());
    this.onRandomEvent('darkTrader', () => this.spawnDarkTrader());
    this.onRandomEvent('cursedObelisk', () => this.triggerCursedObelisk());
    this.onRandomEvent('wanderingPriest', () => this.triggerWanderingPriest());
    this.onRandomEvent('leyStormSurge', () => this.triggerLeyStormSurge());
  }

  // ------------------------------------------------------------- abilities

  private addAbility(id: string): void {
    const def = ABILITIES[id];
    const a: OwnedAbility = { def, level: 1, cd: 0.4 + this.abilities.length * 0.3, damage: 0, cooldown: 0, range: 0, arc: 0, count: 0, pierce: 0, duration: 0, radius: 0, rankBonus: false };
    this.abilities.push(a);
    this.recompute(a);
  }

  private recompute(a: OwnedAbility): void {
    const d = a.def;
    let damage = d.damage;
    let cooldown = d.cooldown;
    let range = d.range;
    let arc = d.arc ?? 0;
    let count = d.count ?? 1;
    let pierce = d.pierce ?? 0;
    let duration = d.duration ?? 0;
    let radius = d.radius ?? 0;
    let rankBonus = false;
    const effects = ABILITY_LEVEL_EFFECTS[d.id] ?? [];
    for (let i = 0; i < a.level - 1 && i < effects.length; i++) {
      const e = effects[i];
      if (e.damage) damage *= e.damage;
      if (e.cooldown) cooldown *= e.cooldown;
      if (e.range) range *= e.range;
      if (e.arc) arc *= e.arc;
      if (e.radius) radius *= e.radius;
      if (e.duration) duration *= e.duration;
      if (e.count) count += e.count;
      if (e.pierce) pierce += e.pierce;
      if (e.rankBonus) rankBonus = true;
    }
    cooldown *= BALANCE_CONFIG.classScalars[this.cls.id].cooldownMul;
    // class tree v3: per-tag damage, AoE size, burn duration (all 1x at zero, parity safe)
    let tagBonus = 0;
    for (const t of d.tags) tagBonus += this.base.tagDamage[t] ?? 0;
    if (tagBonus) damage *= 1 + tagBonus;
    if (this.base.aoeMul !== 1 && d.tags.includes('aoe')) radius *= this.base.aoeMul;
    const prismLv = this.passives.leyPrism ?? 0;
    if (prismLv > 0 && d.tags.includes('projectile')) {
      count += Math.ceil(prismLv / 2);
      damage *= 1 + 0.08 * prismLv;
    }
    const echoLv = this.passives.echoingStrikes ?? 0;
    if (echoLv > 0 && d.tags.includes('aoe')) {
      radius *= 1 + 0.12 * echoLv;
      range *= 1 + 0.08 * echoLv;
    }
    if (this.base.burnDurMul !== 1 && d.tags.includes('fire')) duration *= this.base.burnDurMul;
    if (d.id === 'heroicStrike' && this.synergies.has('sweepingStrikes')) cooldown *= 0.75;
    if (d.id === 'ironAegis' && this.synergies.has('ironTempest')) cooldown *= 0.65;
    if (d.id === 'leySnare' && this.synergies.has('voidSingularity')) damage *= 1.45;
    if (d.id === 'arcaneOrb' && this.synergies.has('voidSingularity')) damage *= 1.25;
    if (d.id === 'chainFrost' && this.synergies.has('permafrostArc')) count += 2;
    if (d.id === 'spireBolt' && this.synergies.has('solarJudgment')) pierce += 3;
    const mod = this.abilityModMap[d.id];
    if (mod) {
      if (mod.damageMul) damage *= Math.max(0.1, 1 + mod.damageMul);
      if (mod.cooldownMul) cooldown *= Math.max(0.25, 1 + mod.cooldownMul);
      if (mod.countAdd) count += mod.countAdd;
      if (mod.radiusMul) radius *= Math.max(0.2, 1 + mod.radiusMul);
      if (mod.zapRadiusMul && d.kind === 'orb') radius *= Math.max(0.2, 1 + mod.zapRadiusMul);
      if (mod.rangeMul) range *= Math.max(0.2, 1 + mod.rangeMul);
      if (mod.arcMul) arc *= Math.max(0.2, 1 + mod.arcMul);
      if (mod.fullCircle) arc = Math.PI * 2;
      if (mod.durationMul) duration *= Math.max(0.2, 1 + mod.durationMul);
      if (mod.pierceAdd) pierce += mod.pierceAdd;
    }
    a.damage = damage;
    a.cooldown = cooldown;
    a.range = range;
    a.arc = arc;
    a.count = count;
    a.pierce = pierce;
    a.duration = duration;
    a.radius = radius;
    a.rankBonus = rankBonus;
  }

  abilityLevel(id: string): number {
    for (const a of this.abilities) if (a.def.id === id) return a.level;
    return 0;
  }

  /** Stat bonus from an active resource burst (Bloodrage...). */
  burstStat(key: keyof StatBonus): number {
    let v = 0;
    if (this.burstTime > 0) v += this.cls.resource?.burst.statBonuses?.[key] ?? 0;
    if (this.sprintTime > 0 && key === 'moveSpeed') v += 0.65;
    if (this.pyroRush && key === 'moveSpeed') v += 0.45;
    if (this.enrageTime > 0) {
      if (key === 'attackSpeed') v += 0.45;
      else if (key === 'damage') v += 0.25;
      else if (key === 'moveSpeed') v += 0.2;
    }
    if (this.shieldWallTime > 0 && key === 'armorPct') v += 0.5;
    if (this.synBuffs.size) for (const b of this.synBuffs.values()) if (b.stat === key) v += b.amount * b.stacks;
    return v;
  }

  private stepProcCooldowns(dt: number): void {
    this.critProcCd = Math.max(0, this.critProcCd - dt);
    this.hurtProcCd = Math.max(0, this.hurtProcCd - dt);
    this.specHurtCd = Math.max(0, this.specHurtCd - dt);
    for (let i = 0; i < this.synCd.length; i++) if (this.synCd[i] > 0) this.synCd[i] -= dt;
    if (this.synBuffs.size) {
      for (const [k, b] of this.synBuffs) {
        b.t -= dt;
        if (b.t <= 0) this.synBuffs.delete(k);
      }
    }
  }

  get haste(): number {
    return this.burstStat('haste') + this.base.haste + this.hasteBonus + (this.shoutBuff > 0 ? 0.25 : 0) + (this.fervor > 0 ? CRATE_RULES.fervorBonus : 0);
  }

  get attackSpeed(): number {
    const btLv = this.passives.bloodthirst ?? 0;
    const btBonus = btLv > 0 ? Math.min(0.1 * btLv, Math.floor(this.stats.kills / 15) * 0.01) : 0;
    return this.burstStat('attackSpeed') + this.base.attackSpeed + this.attackSpeedBonus + btBonus + (this.shoutBuff > 0 ? 0.25 : 0) + (this.fervor > 0 ? CRATE_RULES.fervorBonus : 0);
  }

  get multicast(): number {
    return Math.min(0.85, this.base.multicast + this.multicastBonus + this.burstStat('multicast'));
  }

  get livingPetCount(): number {
    let n = 0;
    for (const pt of this.pets) if (pt.alive) n++;
    return n;
  }

  get critChance(): number {
    let perPet = 0;
    const lp = this.livingPetCount;
    if (lp > 0) for (const hk of this.specHooks) if (hk.perPetCrit) perPet += hk.perPetCrit * lp;
    return Math.min(1, this.base.crit + this.critBonus + this.burstStat('crit') + perPet);
  }

  get mastery(): number {
    return this.base.mastery;
  }

  /** Status durations (burn, chill, bleed, stun) scale with Mastery. */
  private potency(sec: number): number {
    return sec * (1 + this.base.mastery);
  }

  private checkSynergies(): void {
    for (const s of SYNERGIES) {
      if (this.synergies.has(s.id)) continue;
      if (this.abilityLevel(s.pair[0]) >= MAX_ABILITY_LEVEL && this.abilityLevel(s.pair[1]) >= MAX_ABILITY_LEVEL) {
        this.synergies.add(s.id);
        this.newSynergies.push(s.id);
        for (const a of this.abilities) this.recompute(a);
        this.pushFx('synergy', this.px, this.py, 0, 0, 160, s.color, 0.9);
      }
    }
  }

  // ------------------------------------------------------------- level up

  /** Abilities that may still be drafted: unpicked starter + class extras. */
  draftPool(): string[] {
    // Two pools: this class's locked kit, then every neutral Ley-Spell.
    const all = [...signatureAbilities(this.cls), ...SHARED_ABILITIES];
    return all.filter((id) => !this.starters.includes(id) && (!this.unlockedSet || this.unlockedSet.has(id)));
  }

  /** DamageTags of drafted abilities + any extra bias (equipped gear, chunk 7). */
  buildTags(): Set<DamageTag> {
    const out = new Set<DamageTag>(this.tagBias);
    for (const a of this.abilities) for (const t of a.def.tags) out.add(t);
    return out;
  }

  private wouldComplete(id: string, toLevel: number): string | undefined {
    if (toLevel < MAX_ABILITY_LEVEL) return undefined;
    for (const s of SYNERGIES) {
      if (this.synergies.has(s.id) || !s.pair.includes(id)) continue;
      const other = s.pair[0] === id ? s.pair[1] : s.pair[0];
      if (this.abilityLevel(other) >= MAX_ABILITY_LEVEL) return s.name;
    }
    return undefined;
  }

  private hintFor(id: string): string | undefined {
    const ownedIds = new Set(this.abilities.map((a) => a.def.id));
    for (const s of SYNERGIES) {
      if (this.synergies.has(s.id) || !s.pair.includes(id)) continue;
      const other = s.pair[0] === id ? s.pair[1] : s.pair[0];
      if (ownedIds.has(other) || this.abilities.length < MAX_ABILITIES) return `${s.name} with ${ABILITIES[other].name}`;
    }
    return undefined;
  }

  private rollStatRarity(): StatRollRarity {
    const r = this.rng.draftRng();
    if (r < 0.52) return 'common';
    if (r < 0.82) return 'rare';
    if (r < 0.95) return 'epic';
    return 'legendary';
  }

  private buildStatChoices(): Choice[] {
    const defs: {
      id: string; name: string; glyph: string;
      vals: Record<StatRollRarity, number>;
      fmt: (v: number) => string;
    }[] = [
      { id: 'crit', name: 'Crit Chance', glyph: 'CR', vals: { common: 0.03, rare: 0.05, epic: 0.08, legendary: 0.12 }, fmt: (v) => `+${Math.round(v * 100)}% Critical Strike chance` },
      { id: 'haste', name: 'Haste', glyph: 'HS', vals: { common: 0.04, rare: 0.07, epic: 0.11, legendary: 0.16 }, fmt: (v) => `+${Math.round(v * 100)}% Haste (faster spells & auras)` },
      { id: 'attackSpeed', name: 'Attack Speed', glyph: 'AS', vals: { common: 0.05, rare: 0.08, epic: 0.13, legendary: 0.18 }, fmt: (v) => `+${Math.round(v * 100)}% Attack Speed (faster strikes & shots)` },
      { id: 'moveSpeed', name: 'Move Speed', glyph: 'MS', vals: { common: 0.04, rare: 0.07, epic: 0.11, legendary: 0.15 }, fmt: (v) => `+${Math.round(v * 100)}% Movement Speed` },
      { id: 'maxHp', name: 'Vitality', glyph: 'HP', vals: { common: 15, rare: 25, epic: 40, legendary: 65 }, fmt: (v) => `+${v} Max HP (and heal ${v})` },
      { id: 'damage', name: 'Might', glyph: 'DM', vals: { common: 0.05, rare: 0.09, epic: 0.14, legendary: 0.2 }, fmt: (v) => `+${Math.round(v * 100)}% All Damage` },
      { id: 'multicast', name: 'Multi-Cast', glyph: 'MC', vals: { common: 0.06, rare: 0.1, epic: 0.16, legendary: 0.24 }, fmt: (v) => `+${Math.round(v * 100)}% Multi-Cast chance` },
    ];
    for (let i = defs.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.draftRng() * (i + 1));
      const t = defs[i];
      defs[i] = defs[j];
      defs[j] = t;
    }
    const out: Choice[] = [];
    const seen = new Set<string>();
    if (this.pinnedChoice && this.pinnedChoice.type === 'stat') {
      out.push(this.pinnedChoice);
      seen.add(this.pinnedChoice.id);
    }
    for (const d of defs) {
      if (out.length >= 3) break;
      if (seen.has(d.id)) continue;
      seen.add(d.id);
      const rarity = this.rollStatRarity();
      const value = d.vals[rarity];
      out.push({
        type: 'stat',
        id: d.id,
        name: d.name,
        glyph: d.glyph,
        color: RARITY[rarity].color,
        level: 0,
        rarity,
        value,
        text: d.fmt(value),
      });
    }
    // Offer a passive card in slot 3 when available (if not pinned)
    if (out.length === 3 && (!this.pinnedChoice || this.pinnedChoice.type !== 'stat')) {
      const pPool = Object.values(PASSIVES).filter((p) => (this.passives[p.id] ?? 0) < 5);
      if (pPool.length > 0 && this.rng.draftRng() < 0.55) {
        const p = pPool[Math.floor(this.rng.draftRng() * pPool.length)];
        const nextLv = (this.passives[p.id] ?? 0) + 1;
        out[2] = {
          type: 'passive',
          id: p.id,
          name: p.name,
          glyph: p.glyph,
          color: p.color,
          level: nextLv,
          text: p.description,
        };
      }
    }
    return out;
  }

  buildChoices(): Choice[] {
    // Lv 2 (1st level-up), Lv 6, Lv 10... = class-weighted ability draft;
    // the 3 levels between = rarity-rolled stat choices.
    const draftLevel = this.level - this.pendingLevels + 1;
    if (draftLevel % 4 !== 2) {
      return this.buildStatChoices();
    }
    const weighted: Choice[] = [];
    const ownedIds = new Set(this.abilities.map((a) => a.def.id));
    const pushWeighted = (c: Choice, w: number) => {
      for (let i = 0; i < w; i++) weighted.push(c);
    };
    // Integer weights so the deterministic shuffle stays exact:
    // class 60 / neutral 20, x TAG_DRAFT_WEIGHT when it shares a tag with the build.
    const buildTags = this.buildTags();
    const weightOf = (d: AbilityDef) => {
      const base = d.pool === 'neutral' ? 20 : 60;
      return d.tags.some((t) => buildTags.has(t)) ? Math.round(base * TAG_DRAFT_WEIGHT) : base;
    };
    for (const a of this.abilities) {
      if (a.level >= MAX_ABILITY_LEVEL || this.banishedIds.has(a.def.id)) continue;
      const to = a.level + 1;
      const c: Choice = {
        type: 'upgrade', id: a.def.id, name: a.def.name, glyph: a.def.glyph, color: a.def.color, level: to,
        text: a.def.levelText[to - 2] ?? 'Stronger',
        completesSynergy: this.wouldComplete(a.def.id, to),
        synergyHint: this.hintFor(a.def.id),
      };
      pushWeighted(c, weightOf(a.def));
    }
    if (this.abilities.length < MAX_ABILITIES) {
      for (const id of this.draftPool()) {
        if (ownedIds.has(id) || this.banishedIds.has(id)) continue;
        const d = ABILITIES[id];
        const c: Choice = { type: 'unlock', id, name: d.name, glyph: d.glyph, color: d.color, level: 1, text: d.description, synergyHint: this.hintFor(id) };
        pushWeighted(c, weightOf(d));
      }
    }
    if (weighted.length === 0) return this.buildStatChoices();
    for (let i = weighted.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.draftRng() * (i + 1));
      const t = weighted[i];
      weighted[i] = weighted[j];
      weighted[j] = t;
    }
    const picked: Choice[] = [];
    const seen = new Set<string>();
    if (this.pinnedChoice && !this.banishedIds.has(this.pinnedChoice.id)) {
      const match = weighted.find((c) => c.id === this.pinnedChoice!.id && c.type === this.pinnedChoice!.type);
      const pinCard = match ?? this.pinnedChoice;
      picked.push(pinCard);
      seen.add(pinCard.id);
    }
    const syn = weighted.find((c) => c.completesSynergy && !seen.has(c.id));
    if (syn && picked.length < 3) {
      picked.push(syn);
      seen.add(syn.id);
    }
    for (const c of weighted) {
      if (picked.length >= 3) break;
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      picked.push(c);
    }
    if (picked.length === 0) picked.push({ type: 'heal', id: 'heal', name: 'Second Wind', glyph: '+', color: '#5cd675', level: 0, text: 'Heal 40 health.' });
    return picked;
  }

  /** Spend a reroll token to redraw the current level-up cards. */
  reroll(): boolean {
    if (this.state !== 'levelup' || this.rerolls <= 0) return false;
    this.rerolls--;
    this.rerollsUsed++;
    this.choices = this.buildChoices();
    return true;
  }

  /** Permanently remove an offered ability from this run's draft pool and redraw. */
  banish(index: number): boolean {
    if (this.state !== 'levelup' || this.banishesLeft <= 0) return false;
    const c = this.choices[index];
    if (!c || (c.type !== 'unlock' && c.type !== 'upgrade')) return false;
    this.banishesLeft--;
    this.banishedIds.add(c.id);
    if (this.pinnedChoice?.id === c.id) this.pinnedChoice = null;
    this.choices = this.buildChoices();
    return true;
  }

  /** Pin or unpin an offered card in Slot 1 across rerolls. */
  togglePin(index: number): boolean {
    if (this.state !== 'levelup') return false;
    const c = this.choices[index];
    if (!c) return false;
    if (this.pinnedChoice && this.pinnedChoice.id === c.id && this.pinnedChoice.type === c.type) {
      this.pinnedChoice = null;
    } else {
      this.pinnedChoice = c;
    }
    return true;
  }

  choose(index: number): void {
    if (this.state !== 'levelup') return;
    const c = this.choices[index];
    if (!c) return;
    if (c.type === 'unlock') this.addAbility(c.id);
    else if (c.type === 'upgrade') {
      const a = this.abilities.find((x) => x.def.id === c.id);
      if (a) {
        a.level = Math.min(MAX_ABILITY_LEVEL, a.level + 1);
        this.recompute(a);
      }
    } else if (c.type === 'passive') {
      const lv = (this.passives[c.id] = (this.passives[c.id] ?? 0) + 1);
      if (c.id === 'vitality') {
        this.maxHp += 20;
        this.hp = Math.min(this.maxHp, this.hp + 20);
      } else if (c.id === 'swiftness') this.speedMul = 1 + 0.08 * lv;
      else if (c.id === 'greed') this.magnetMul = 1 + 0.35 * lv;
      else if (c.id === 'fury') this.damageMul = 1 + 0.1 * lv;
      else if (c.id === 'quickening') this.hasteBonus += 0.08;
      else if (c.id === 'precision') this.critBonus += 0.06;
      else if (c.id === 'leyPrism' || c.id === 'echoingStrikes') {
        for (const ab of this.abilities) this.recompute(ab);
      }
    } else if (c.type === 'stat') {
      const v = c.value ?? 0;
      if (c.id === 'crit') this.critBonus += v;
      else if (c.id === 'haste') this.hasteBonus += v;
      else if (c.id === 'attackSpeed') this.attackSpeedBonus += v;
      else if (c.id === 'moveSpeed') this.speedMul += v;
      else if (c.id === 'maxHp') {
        this.maxHp += v;
        this.hp = Math.min(this.maxHp, this.hp + v);
      } else if (c.id === 'damage') this.damageMul += v;
      else if (c.id === 'multicast') this.multicastBonus += v;
    } else if (c.type === 'heal') this.hp = Math.min(this.maxHp, this.hp + 40);
    this.pinnedChoice = null;
    this.checkSynergies();
    this.pendingLevels--;
    if (this.pendingLevels > 0) this.choices = this.buildChoices();
    else {
      this.choices = [];
      this.state = 'playing';
    }
  }

  /** Debug / test helper: grant one level immediately. */
  grantLevel(): void {
    this.gainXp(this.xpNext - this.xp);
  }

  /** Test helper: own `id` at `level` (adds it if missing) and re-check synergies. */
  setAbilityLevel(id: string, level: number): void {
    let a = this.abilities.find((x) => x.def.id === id);
    if (!a) {
      this.addAbility(id);
      a = this.abilities[this.abilities.length - 1];
    }
    a.level = Math.max(1, Math.min(MAX_ABILITY_LEVEL, level));
    this.recompute(a);
    this.checkSynergies();
  }

  private gainXp(v: number): void {
    this.xp += this.leyStormTime > 0 ? v * 2 : v;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.stats.level = this.level;
      this.xpNext = xpToNext(this.level);
      this.pendingLevels++;
    }
    if (this.pendingLevels > 0 && this.state === 'playing') {
      this.sfxQueue.push('levelUp');
      this.state = 'levelup';
      this.choices = this.buildChoices();
    }
  }

  // ------------------------------------------------------------- pools

  pushFx(kind: FxKind, x: number, y: number, angle: number, arc: number, radius: number, color: string, life: number, x2 = 0, y2 = 0): void {
    if (this.fx.length > 90) return;
    const f = this.fxPool.pop() ?? ({} as Fx);
    f.kind = kind; f.x = x; f.y = y; f.x2 = x2; f.y2 = y2; f.angle = angle; f.arc = arc; f.radius = radius; f.color = color; f.life = life; f.maxLife = life; f.alive = true;
    f.src = this.curSrc;
    if (this.curSrc) {
      const bolt = kind === 'bolt';
      this.emitVfx(this.curSrc, 'cast', bolt ? x2 : x, bolt ? y2 : y, angle, radius, bolt);
      if (kind === 'blink') this.emitVfx(this.curSrc, 'end', x2, y2, 0, radius, true);
    }
    // area attacks smash crates they cover (arcs/crescents count by distance only)
    if (this.crates.length && kind !== 'slam' && kind !== 'ringSlam' && kind !== 'line' && kind !== 'dash') {
      const rr = radius + CRATE_RULES.hitRadius;
      for (const c of this.crates) {
        if (c.alive && (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y) < rr * rr) this.smashCrate(c);
      }
    }
    this.fx.push(f);
  }

  /** Queue a sprite VFX cue (throttled per ability so trails/chains don't flood). */
  emitVfx(src: string, phase: VfxEvent['phase'], x: number, y: number, angle: number, radius: number, force = false): void {
    if (!src || this.vfxEvents.length > 40) return;
    if (phase === 'cast' && !force) {
      const last = this.vfxLast.get(src) ?? -1;
      if (this.time - last < VFX_THROTTLE) return;
      this.vfxLast.set(src, this.time);
    }
    this.vfxEvents.push({ src, phase, x, y, angle, radius });
  }

  private pushText(x: number, y: number, value: number, crit: boolean): void {
    if (this.texts.length > 48) return;
    const t = this.textPool.pop() ?? ({} as DamageText);
    t.x = x + (this.rand() - 0.5) * 10; t.y = y; t.value = Math.round(value); t.label = String(t.value); t.life = 0.6; t.crit = crit; t.alive = true;
    this.texts.push(t);
  }

  spawnEnemy(kind: EnemyKind, x: number, y: number): Enemy {
    const def = ENEMIES[kind];
    const e = this.enemyPool.pop() ?? newEnemy();
    let scale = def.boss ? 1 : 1 + RUN.hpScalePerMinute * (this.time / 60);
    if (this.endless && !def.boss && this.time > this.act.duration) scale *= 1 + ENDLESS.hpPerMinute * ((this.time - this.act.duration) / 60);
    e.id = this.nextId++; e.kind = kind; e.boss = !!def.boss; e.x = x; e.y = y; e.kx = 0; e.ky = 0;
    e.maxHp = def.hp * scale * (def.boss ? 1 : this.mutator?.enemyHpMul ?? 1); e.hp = e.maxHp; e.radius = def.radius; e.speed = def.speed * (this.mutator?.enemySpeedMul ?? 1);
    e.contactCd = 0; e.shotCd = (def.shotCooldown ?? 0) * (0.5 + this.rand());
    e.chill = 0; e.freeze = 0; e.stun = 0; e.armorBreak = 0;
    e.burnDps = 0; e.burn = 0; e.bleedStacks = 0; e.bleedDps = 0; e.bleed = 0; e.brandTime = 0; e.brandBonus = 0; e.dotTick = 0.5;
    e.flash = 0; e.attackCd = 3; e.telegraph = 0; e.tx = 0; e.ty = 0;
    e.kitCd = 2.2; e.kitTele = 0; e.kitMode = 0; e.kitX = 0; e.kitY = 0;
    e.aiCd = kind === 'stalker' ? 1.2 + this.rng.spawnRng() * 0.8 : 0;
    e.aiTele = 0; e.aiTime = 0; e.aiX = 0; e.aiY = 0;
    e.elite = false; e.isEcho = false; e.eliteId = ''; e.affix = ''; e.dmgMul = this.mutator?.enemyDmgMul ?? 1;
    e.stunMul = def.boss ? 0.3 : 1; e.slowMul = def.boss ? 0.5 : 1; e.kbMul = def.boss ? 0 : 1; e.alive = true;
    this.enemies.push(e);
    return e;
  }

  private dropGem(x: number, y: number, value: number): void {
    if (value <= 0) return;
    if (this.gems.length > 220) {
      this.gems[(this.rand() * this.gems.length) | 0].value += value;
      return;
    }
    const g = this.gemPool.pop() ?? ({} as Gem);
    g.x = x; g.y = y; g.value = value; g.pulled = false; g.alive = true;
    this.gems.push(g);
  }

  private fireShot(kind: ShotKind, x: number, y: number, dx: number, dy: number, speed: number, damage: number, life: number, pierce: number, friendly: boolean, windup = 0, radius = 0, aux = 0): void {
    if (this.shots.length > 180) return;
    const s = this.shotPool.pop() ?? ({} as Shot);
    s.kind = kind; s.x = x; s.y = y; s.vx = dx * speed; s.vy = dy * speed; s.damage = damage; s.life = life; s.pierce = pierce; s.friendly = friendly;
    s.windup = windup; s.radius = radius; s.aux = aux; s.aux2 = 0.6; s.hitMask = -1; s.alive = true;
    s.src = friendly ? this.curSrc : '';
    this.shots.push(s);
  }

  private addZone(kind: ZoneKind, x: number, y: number, radius: number, dps: number, life: number): void {
    if (this.zones.length > 60) return;
    const z = this.zonePool.pop() ?? ({} as Zone);
    z.kind = kind; z.x = x; z.y = y; z.radius = radius; z.dps = dps; z.life = life; z.maxLife = life; z.tick = 0; z.alive = true;
    this.zones.push(z);
  }

  // ------------------------------------------------------------- spatial

  private rebuildGrid(): void {
    for (let i = 0; i < this.gridUsed; i++) this.cells[this.usedCells[i]].length = 0;
    this.gridUsed = 0;
    for (const e of this.enemies) {
      const idx = (Math.floor(e.x / CELL) & GM) * GRID_H + (Math.floor(e.y / CELL) & GM);
      const b = this.cells[idx];
      if (b.length === 0) this.usedCells[this.gridUsed++] = idx;
      b.push(e);
    }
  }

  /** Live enemies within r (+ their radius) of x,y. Reuses one array. */
  query(x: number, y: number, r: number): Enemy[] {
    const out = this.queryOut;
    out.length = 0;
    const pad = r + 40;
    const x0 = Math.floor((x - pad) / CELL);
    const x1 = Math.min(x0 + GM, Math.floor((x + pad) / CELL));
    const y0 = Math.floor((y - pad) / CELL);
    const y1 = Math.min(y0 + GM, Math.floor((y + pad) / CELL));
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const b = this.cells[(cx & GM) * GRID_H + (cy & GM)];
        for (let i = 0; i < b.length; i++) {
          const e = b[i];
          if (!e.alive) continue;
          const dx = e.x - x;
          const dy = e.y - y;
          const rr = r + e.radius;
          if (dx * dx + dy * dy <= rr * rr) out.push(e);
        }
      }
    }
    return out;
  }

  /** Copy of a query result that survives the next query() call. */
  private queryCopy(x: number, y: number, r: number): Enemy[] {
    const src = this.query(x, y, r);
    const out = this.scratch;
    out.length = 0;
    for (const e of src) out.push(e);
    return out;
  }

  nearestEnemy(x: number, y: number, maxRange: number, exclude?: Set<number>): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxRange * maxRange;
    for (const e of this.enemies) {
      if (!e.alive || (exclude && exclude.has(e.id))) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  // ------------------------------------------------------------- damage

  /**
   * Deal damage. `synergy` applies Mastery and synergy bonuses; `forceCrit`
   * always crits (Ice Lance vs chilled).
   */
  /** Trigger a brief 25-35ms micro hit-stop (0.4s cooldown so swarm AoEs never stutter). */
  triggerHitStop(sec = 0.03): void {
    if (this.hitStopCd > 0) return;
    this.hitStop = Math.max(this.hitStop, sec);
    this.hitStopCd = 0.4;
  }

  hurtEnemy(e: Enemy, dmg: number, synergy = false, forceCrit = false, showText = true): void {
    if (!e.alive) return;
    const cc = this.critChance;
    const modCrit = !!(this.curSrc && this.abilityModMap[this.curSrc]?.alwaysCrit);
    const burstCrit = this.burstCritCharges > 0;
    if (burstCrit) this.burstCritCharges--;
    const crit = forceCrit || modCrit || burstCrit || this.rand() < cc;
    let amount = dmg * this.damageMul * this.base.damageMul * (1 + this.base.weaponPower * 0.015) * (1 + this.base.elementDamage * 0.5) * (this.shoutBuff > 0 ? 1.15 : 1);
    if (this.synergies.has('martyrsVow')) amount *= this.hp < this.maxHp * 0.5 ? 1.35 : 1.15;
    if (crit) amount *= RUN.critMultiplier + this.base.critDamage;
    const echoMastery = (this.passives.echoingStrikes ?? 0) * 0.06;
    if (synergy) amount *= (1 + this.base.mastery + echoMastery) * this.base.synergyMul;
    const vowLv = this.passives.ironVow ?? 0;
    if (vowLv > 0 && this.hp < this.maxHp * 0.6) amount *= 1 + 0.15 * vowLv;
    if (e.armorBreak > 0) amount *= 1.25;
    if (e.brandTime > 0 && e.brandBonus > 0) amount *= 1 + e.brandBonus;
    if (e.markTime > 0 && e.markBonus > 0) amount *= 1 + e.markBonus;
    if (this.petDeathBuffTime > 0 && this.petDeathBuffBonus > 0) amount *= 1 + this.petDeathBuffBonus;
    if (this.synergies.has('venomousVolley') && e.poison > 0) amount *= 1.25;
    if (this.synergies.has('explosiveSnare') && this.curSrc === 'explosiveShot' && e.stun > 0) amount *= 1.25;
    if (this.synergies.has('packAmbush') && (e.chill > 0 || e.stun > 0)) amount *= 1.25;
    if (this.synergies.has('pinnedPrey') && (e.chill > 0 || e.stun > 0)) amount *= 1.3;
    if (this.deathSaveDamageTime > 0 && this.deathSaveDamageBonus > 0) amount *= 1 + this.deathSaveDamageBonus;
    let execBelowOverride = 0;
    for (const hk of this.specHooks) {
      if (hk.executeOverride?.belowPct) execBelowOverride = Math.max(execBelowOverride, hk.executeOverride.belowPct);
    }
    for (const hk of this.specHooks) {
      if (hk.armorToDamageRatio) amount *= 1 + this.base.armorDr * hk.armorToDamageRatio;
      if (hk.execute) {
        const thr = execBelowOverride > 0 ? execBelowOverride : hk.execute.belowPct;
        if (e.hp < e.maxHp * thr) amount *= 1 + hk.execute.bonus;
      }
      if (hk.statusDamage && this.hasStatus(e, hk.statusDamage.status)) amount *= 1 + hk.statusDamage.bonus;
      if (hk.standingStillBuff?.damageBonus && this.stillTime >= hk.standingStillBuff.delay) amount *= 1 + hk.standingStillBuff.damageBonus;
      if (hk.noPetBonus?.damageBonus && this.livingPetCount === 0) {
        const srcDef = this.curSrc ? ABILITIES[this.curSrc] : undefined;
        if (!hk.noPetBonus.tag || srcDef?.tags.includes(hk.noPetBonus.tag)) amount *= 1 + hk.noPetBonus.damageBonus;
      }
      if (hk.markOnHit && (!hk.markOnHit.firstHitOnly || !e.firstArrowHit)) {
        const srcDef = this.curSrc ? ABILITIES[this.curSrc] : undefined;
        if (srcDef?.tags.includes('projectile')) {
          e.firstArrowHit = true;
          e.markTime = Math.max(e.markTime, hk.markOnHit.duration);
          e.markBonus = Math.max(e.markBonus, hk.markOnHit.bonusDamage);
        }
      }
    }
    amount *= 1 + this.burstStat('damage');
    if (this.frenzyTime > 0) amount *= 1.3;
    const en = this.enhancers;
    if (en.size) {
      if (en.has('sanguineEdge') && e.bleedStacks > 0) amount *= 1.2;
      if (en.has('warlordsBanner') && (e.elite || e.boss)) amount *= 1.25;
      if (en.has('frostbiteCirclet') && e.chill > 0) amount *= 1.2;
      if (en.has('serpentFang') && e.poison > 0) amount *= 1.2;
      if (en.has('martyrsCenser') && this.hp < this.maxHp * 0.5) amount *= 1.25;
      if (crit && en.has('arcaneOverflow')) this.dashCd = Math.max(0, this.dashCd - 0.3);
    }
    e.hp -= amount;
    e.flash = 0.1;
    this.stats.damageDealt += amount;
    this.sfxQueue.push(crit ? 'crit' : 'hit');
    if (showText) this.pushText(e.x, e.y - e.radius, amount, crit);
    if ((crit && amount >= 90) || (synergy && crit)) this.triggerHitStop(0.028);
    if (crit && this.synergies.has('solarJudgment') && !this.inProc && this.critProcCd <= 0) {
      this.critProcCd = 0.7;
      this.castProxy('judgment', 0.55);
    }
    if (crit && !this.inProc) {
      let critScaleOverride: number | undefined;
      for (const hk of this.specHooks) {
        if (hk.onCritOverride?.scale !== undefined) critScaleOverride = hk.onCritOverride.scale;
        if (hk.resourceOnCrit) this.addResourceDirect(hk.resourceOnCrit);
      }
      if (this.critProcCd <= 0) {
        for (const hk of this.specHooks) {
          if (!hk.onCritAbilityId || this.critProcCd > 0) continue;
          this.critProcCd = hk.onCritIcd ?? 0.5;
          this.castProxy(hk.onCritAbilityId, critScaleOverride ?? hk.onCritScale ?? 1);
        }
      }
      let ci = 0;
      for (const hk of this.specHooks) {
        if (!hk.extraOnCrits) continue;
        for (const oc of hk.extraOnCrits) {
          const idx = ci++;
          if ((this.extraCritCds[idx] ?? 0) <= 0) {
            this.extraCritCds[idx] = oc.icd;
            this.castProxy(oc.abilityId, oc.scale);
          }
        }
      }
    }
    if (this.specSynergy && !this.inSynergy && e.alive) {
      this.synTrigger('hit', e);
      if (crit) this.synTrigger('crit', e);
    }
    if (e.hp <= 0 && e.alive) {
      this.sfxQueue.push('kill');
      if (synergy && this.enhancers.has('executionersOath')) this.dashCd = Math.max(0, this.dashCd - 0.5);
      this.killEnemy(e);
    }
  }

  /** Dawnbreaker: radiant burst around the hero on manual ability use. */
  private dawnBurst(): void {
    for (const e of this.queryCopy(this.px, this.py, 100)) this.hurtEnemy(e, 30);
    this.pushFx('nova', this.px, this.py, 0, 0, 100, '#ffe08a', 0.35);
  }

  private chillEnemy(e: Enemy, sec: number): void {
    let durMul = 1;
    for (const hk of this.specHooks) if (hk.chillDurationMul) durMul += hk.chillDurationMul;
    e.chill = Math.max(e.chill, this.potency(sec * durMul) * e.slowMul * this.base.chillMul);
  }

  private stunEnemy(e: Enemy, sec: number): void {
    e.stun = Math.max(e.stun, this.potency(sec) * e.stunMul);
  }

  private freezeEnemy(e: Enemy, sec: number): void {
    if (e.boss || e.elite) {
      this.chillEnemy(e, sec * 2);
      return;
    }
    e.freeze = Math.max(e.freeze, this.potency(sec));
    e.chill = Math.max(e.chill, e.freeze + 1);
  }

  private poisonEnemy(e: Enemy, dps: number, sec: number): void {
    e.poisonStacks = Math.min(5, e.poisonStacks + 1);
    e.poisonDps = Math.max(e.poisonDps, dps);
    e.poison = Math.max(e.poison, this.potency(sec));
  }

  private burnEnemy(e: Enemy, dps: number, sec: number): void {
    e.burnDps = Math.max(e.burnDps, dps);
    e.burn = Math.max(e.burn, this.potency(sec));
  }

  private bleedEnemy(e: Enemy, dps: number, sec: number): void {
    let maxStacks = 5;
    let durMul = 1;
    for (const hk of this.specHooks) {
      if (hk.bleedMaxStacksAdd) maxStacks += hk.bleedMaxStacksAdd;
      if (hk.bleedDurationMul) durMul += hk.bleedDurationMul;
    }
    e.bleedStacks = Math.min(maxStacks, e.bleedStacks + 1);
    e.bleedDps = dps;
    e.bleed = this.potency(sec * durMul);
  }

  private killEnemy(e: Enemy): void {
    e.alive = false;
    if (this.killPos.length < 180) {
      this.killPos.push(e.x, e.y + e.radius * 0.9, this.px < e.x ? 1 : 0);
      // render-only: which atlas sheet the corpse uses (elites have their own bodies)
      this.killKind.push((e.eliteId && this.eliteDef(e)?.sprite) || e.kind);
    }
    this.stats.kills++;
    this.noteSecretKill(e);
    if (this.specSynergy && !this.inSynergy) this.synTrigger('kill', e);
    let killHealOverride = 0;
    for (const hk of this.specHooks) {
      if (hk.onKillHealPctOverride) killHealOverride = Math.max(killHealOverride, hk.onKillHealPctOverride);
    }
    const specKillHeal = killHealOverride > 0
      ? killHealOverride
      : this.specHooks.reduce((t, hk) => t + (hk.onKillHealPct ?? 0), 0);
    const heal = specKillHeal + this.base.killHeal + (this.passives.vampiricTouch ?? 0) * 0.004;
    if (heal && this.hp > 0) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * heal * this.base.healMul);
    for (const hk of this.specHooks) {
      const kcr = hk.killCooldownRefund;
      if (kcr && e.maxHp > 0 && (e.hp + 1) <= e.maxHp * kcr.belowPct) {
        const own = this.abilities.find((x) => x.def.id === kcr.abilityId);
        if (own && own.cd > 0) own.cd *= Math.max(0, 1 - kcr.refundFraction);
      }
      const sp = hk.spreadStatusOnDeath;
      if (sp && sp.status === 'bleed' && e.bleedStacks > 0 && !this.inCorpseBurst) {
        for (const o of this.queryCopy(e.x, e.y, sp.radius)) {
          if (o === e || !o.alive) continue;
          o.bleedStacks = Math.min(8, Math.max(o.bleedStacks, e.bleedStacks));
          o.bleedDps = Math.max(o.bleedDps, e.bleedDps);
          o.bleed = Math.max(o.bleed, e.bleed);
        }
      }
    }
    const rimeLv = this.passives.rimeGlass ?? 0;
    if (rimeLv > 0 && (e.chill > 0 || e.freeze > 0) && !e.boss && !this.inCorpseBurst) {
      this.inCorpseBurst = true;
      const shatterDmg = Math.max(8, e.maxHp * 0.25 * rimeLv);
      for (const o of this.queryCopy(e.x, e.y, 64)) if (o !== e) this.hurtEnemy(o, shatterDmg, false, false, false);
      this.pushFx('nova', e.x, e.y, 0, 0, 64, '#8fe3ff', 0.28);
      this.inCorpseBurst = false;
    }
    const burst = this.mutator?.corpseBurst;
    if (burst && !e.boss && !this.inCorpseBurst) {
      this.inCorpseBurst = true;
      for (const o of this.queryCopy(e.x, e.y, 55)) if (o !== e) this.hurtEnemy(o, burst, false, false, false);
      this.inCorpseBurst = false;
    }
    if (e.kind === 'volatile' && !this.inCorpseBurst) {
      // Blight Husk pops in a fiery shockwave on death (pushes player to kite)
      this.pushFx('nova', e.x, e.y, 0, 0, 56, '#ff7a38', 0.34);
      const d = Math.hypot(this.px - e.x, this.py - e.y);
      if (d <= 56 && this.hp > 0) this.hurtPlayer(Math.max(6, Math.round(ENEMIES[e.kind].contactDamage * 2.2)));
    }
    if (this.enhancers.has('beaconOfZeal') && this.hp > 0 && this.rng.eventRng() < 0.08) {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.03 * this.base.healMul);
    }
    if (e.kind === 'warden') {
      if (this.endless) {
        this.wardenSlain = true;
        this.warden = null;
        this.nextEndlessElite = this.time + ENDLESS.eliteEvery;
        this.banners.push({ text: 'ENDLESS DESCENT', sub: 'The Vault does not end', color: '#c084fc' });
        this.sfxQueue.push('boss');
        return;
      }
      this.state = 'won';
      this.stats.time = this.time;
      return;
    }
    if (e.isEcho) {
      this.triggerHitStop(0.035);
      this.dropGem(e.x, e.y, 40);
      this.chestsFound++;
      this.goldFound += Math.round(30 * (this.mutator?.goldMul ?? 1));
      this.sfxQueue.push('chest');
      this.pushFx('nova', e.x, e.y, 0, 0, 75, '#5ee6ff', 0.4);
      this.banners.push({ text: 'SOUL-ECHO VANQUISHED', sub: '+1 Gear Chest · +30 Gold', color: '#5ee6ff' });
      return;
    }
    if (e.elite) {
      this.triggerHitStop(0.035);
      this.killElite(e);
      return;
    }
    this.dropGem(e.x, e.y, ENEMIES[e.kind].xp);
    const gc = BALANCE_CONFIG.dropWeights.goldChance[e.kind] ?? 0;
    if (this.rng.lootRng() < gc) {
      const baseGold = 1 + (e.kind === 'hexer' || e.kind === 'brute' ? 1 : 0);
      this.goldFound += Math.max(1, Math.round(baseGold * (this.mutator?.goldMul ?? 1)));
    }
    // Cinderheart: queue (never recurse into queries mid-iteration)
    if (e.burn > 0 && this.enhancers.has('cinderheart') && this.blasts.length < 30) this.blasts.push(e.x, e.y, e.maxHp * 0.35);
  }

  private hurtPlayer(dmg: number, attacker?: Enemy): void {
    if (this.invuln > 0 || this.devGod || this.state !== 'playing') return;
    if (this.barrier > 0) {
      this.barrier = 0;
      this.barrierTime = 0;
      this.invuln = Math.max(this.invuln, 0.25);
      if (attacker && attacker.alive && !this.inProc) {
        this.inProc = true;
        this.hurtEnemy(attacker, dmg * (0.5 + this.base.thorns) + this.base.armor * 0.25, false, false, false);
        this.inProc = false;
      }
      this.onBlock();
      this.sfxQueue.push('dash');
      this.pushFx('nova', this.px, this.py, 0, 0, 56, '#fff2c2', 0.28);
      return;
    }
    // Enemy damage scaling (08 #40): flat in Act 1; x(1 + 0.06 * min past act duration) in Endless
    if (this.endless && this.time > this.act.duration && !attacker?.boss) {
      dmg *= 1 + 0.06 * ((this.time - this.act.duration) / 60);
    }
    if (this.enrageTime > 0) dmg *= 1.25;
    const effectiveThorns = Math.min(2.0, this.base.thorns * (this.doubleThornsTime > 0 ? 2 : 1));
    if (effectiveThorns > 0 && attacker && attacker.alive && !this.inProc) {
      this.inProc = true;
      this.hurtEnemy(attacker, dmg * effectiveThorns, false, false, false);
      this.inProc = false;
    }
    const vowDef = (this.passives.ironVow ?? 0) > 0 && this.hp < this.maxHp * 0.6 ? 0.04 * (this.passives.ironVow ?? 0) : 0;
    let finalDmg = dmg * (1 - Math.min(0.9, this.base.armorDr + (this.mutator?.defenseBonus ?? 0) + this.burstStat('armorPct') * 0.25 + vowDef));
    for (const hk of this.specHooks) {
      const ns = hk.nearbyStatusDr;
      if (ns) {
        const near = this.queryCopy(this.px, this.py, ns.radius);
        let cnt = 0;
        for (const ne of near) if (this.hasStatus(ne, ns.status)) cnt++;
        if (cnt >= ns.count) finalDmg *= 1 - ns.dr;
      }
      const ss = hk.standingStillBuff;
      if (ss?.dr && this.stillTime >= ss.delay) finalDmg *= 1 - ss.dr;
    }
    if (this.absorbShield > 0) {
      const absorbed = Math.min(this.absorbShield, finalDmg);
      this.absorbShield -= absorbed;
      finalDmg -= absorbed;
    }
    this.hp -= finalDmg;
    this.hurtFlash = 0.18;
    this.sfxQueue.push('hurt');
    if (this.enhancers.has('ironBastion') && this.ironCd <= 0 && this.hp > 0) {
      this.ironCd = 3;
      this.blasts.push(this.px, this.py, -20); // negative = mini Thunder Clap
    }
    if (this.hp <= 0 && !this.deathSaveUsed) {
      for (const hk of this.specHooks) {
        const ds = hk.deathSave;
        if (!ds) continue;
        this.deathSaveUsed = true;
        this.hp = Math.max(1, this.maxHp * ds.healPct);
        this.invuln = Math.max(this.invuln, 1.0);
        if (ds.burnSec) {
          for (const en of this.enemies) {
            if (en.alive) this.burnEnemy(en, Math.max(12, this.maxHp * 0.08), ds.burnSec);
          }
          this.pushFx('nova', this.px, this.py, 0, 0, 260, '#ff6a2e', 0.5);
        }
        if (ds.damageBonus && ds.damageDur) {
          this.deathSaveDamageBonus = ds.damageBonus;
          this.deathSaveDamageTime = ds.damageDur;
          this.pushFx('shout', this.px, this.py, 0, 0, 120, '#ffd27a', 0.45);
        }
        break;
      }
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'dead';
      this.stats.time = this.time;
    } else {
      this.gainResource('hurt');
      if (this.shieldWallTime > 0) {
        this.sfxQueue.push('clang');
        this.vfxEvents.push({ src: 'protectionBulwark', phase: 'hit', x: this.px, y: this.py, angle: 0, radius: 44 });
        if (!this.inProc) {
          this.inProc = true;
          const thornWave = this.base.armor * 0.35 + dmg * (0.25 + this.base.thorns);
          for (const e of this.queryCopy(this.px, this.py, 56)) {
            this.hurtEnemy(e, thornWave, false, false, false);
          }
          this.inProc = false;
        }
      }
      let hurtScaleOverride: number | undefined;
      let hurtIcdOverride: number | undefined;
      for (const hk of this.specHooks) {
        if (hk.onHurtOverride?.scale !== undefined) hurtScaleOverride = hk.onHurtOverride.scale;
        if (hk.onHurtOverride?.icd !== undefined) hurtIcdOverride = hk.onHurtOverride.icd;
      }
      let hi = 0;
      for (const hk of this.specHooks) {
        const oh = hk.onHurt;
        if (oh && this.hurtProcCd <= 0 && !this.inProc) {
          this.hurtProcCd = hurtIcdOverride ?? oh.icd;
          this.sfxQueue.push('clang');
          this.vfxEvents.push({ src: 'protectionBulwark', phase: 'hit', x: this.px, y: this.py, angle: 0, radius: 52 });
          this.castProxy(oh.abilityId, hurtScaleOverride ?? oh.scale);
        }
        const cdr = hk.onHurtCdr;
        if (cdr && this.specHurtCd <= 0) {
          this.specHurtCd = cdr.icd;
          if (cdr.abilityId === '_dash') this.dashCd = Math.max(0, this.dashCd - cdr.seconds);
          else {
            const own = this.abilities.find((x) => x.def.id === cdr.abilityId);
            if (own) own.cd = Math.max(0, own.cd - cdr.seconds);
          }
        }
        if (hk.extraOnHurts) {
          for (const eoh of hk.extraOnHurts) {
            const idx = hi++;
            if ((this.extraHurtCds[idx] ?? 0) <= 0 && !this.inProc) {
              this.extraHurtCds[idx] = eoh.icd;
              this.castProxy(eoh.abilityId, eoh.scale);
            }
          }
        }
        if (hk.extraOnHurtCdrs) {
          for (const ecdr of hk.extraOnHurtCdrs) {
            const idx = hi++;
            if ((this.extraHurtCds[idx] ?? 0) <= 0) {
              this.extraHurtCds[idx] = ecdr.icd;
              if (ecdr.abilityId === '_dash') this.dashCd = Math.max(0, this.dashCd - ecdr.seconds);
              else {
                const own = this.abilities.find((x) => x.def.id === ecdr.abilityId);
                if (own) own.cd = Math.max(0, own.cd - ecdr.seconds);
              }
            }
          }
        }
      }
      if (this.specSynergy) this.synTrigger('hurt');
    }
  }

  // ------------------------------------------------------------- class resource

  /** Directly add resource points (e.g. Zeal Surge on crit). */
  private addResourceDirect(amount: number): void {
    const r = this.cls.resource;
    if (!r || this.state !== 'playing' || amount <= 0) return;
    this.resource = Math.min(r.max, this.resource + amount);
    if (this.resource >= r.max) this.fireBurst(r);
  }

  /** Feed the class resource. `src` is the primary cast for 'cast' events. */
  gainResource(on: 'cast' | 'hurt' | 'block', src?: AbilityDef): void {
    const r = this.cls.resource;
    if (!r || this.state !== 'playing') return;
    let everyDelta = 0;
    let onCastAmtOverride: number | undefined;
    for (const hk of this.specHooks) {
      if (hk.resourceGainMod?.everyDelta) everyDelta += hk.resourceGainMod.everyDelta;
      if (hk.resourceGainMod?.onCastAmountOverride !== undefined) onCastAmtOverride = hk.resourceGainMod.onCastAmountOverride;
    }
    r.gains.forEach((g, i) => {
      if (g.on !== on) return;
      if (g.tag && !(src && src.tags.includes(g.tag))) return;
      if (g.speedType && src?.speedType !== g.speedType) return;
      const every = g.every ? Math.max(1, g.every + everyDelta) : undefined;
      if (every && every > 1) {
        this.resourceTicks[i] = (this.resourceTicks[i] ?? 0) + 1;
        if (this.resourceTicks[i] % every !== 0) return;
      }
      const amt = on === 'cast' && onCastAmtOverride !== undefined ? onCastAmtOverride : g.amount;
      this.resource = Math.min(r.max, this.resource + amt);
    });
    if (this.resource >= r.max) this.fireBurst(r);
  }

  /** Hook for blocks/absorbs (no block mechanic yet; Zeal listens). */
  onBlock(): void {
    this.gainResource('block');
  }

  private fireBurst(r: ClassResourceConfig): void {
    this.resource = 0;
    this.resourceCaps++;
    this.burstTime = r.burst.duration;
    this.pendingNextCast = r.burst.nextCast ? { ...r.burst.nextCast } : null;
    for (const hk of this.specHooks) {
      if (hk.healOnBurstPct && this.hp > 0) {
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * hk.healOnBurstPct * this.base.healMul);
      }
      const sb = hk.absorbShieldOnBurst;
      if (sb) {
        this.absorbShield = Math.max(this.absorbShield, this.maxHp * sb.pctMaxHp);
        if (sb.doubleThornsSec) this.doubleThornsTime = Math.max(this.doubleThornsTime, sb.doubleThornsSec);
      }
      if (hk.tempSummonOnBurst) {
        const ts = hk.tempSummonOnBurst;
        for (let k = 0; k < ts.count; k++) {
          const ang = (k / ts.count) * Math.PI * 2;
          this.pets.push({
            x: this.px + Math.cos(ang) * 34, y: this.py + Math.sin(ang) * 34,
            hp: this.maxHp * 0.4, maxHp: this.maxHp * 0.4, radius: 13,
            attackCd: 0.2, respawnTimer: 0, tempLife: ts.duration,
            damageInherit: ts.damageInherit, hpInherit: 0.4, scale: 0.9,
            facing: 1, alive: true,
            companionId: this.companionRoster[k % this.companionRoster.length],
            spriteKey: companionDef(this.companionRoster[k % this.companionRoster.length]).spriteKey,
            attackAnim: 0, moving: false,
          });
        }
      }
      if (hk.burstGuaranteedCrit) {
        this.burstCritCharges = Math.max(this.burstCritCharges, hk.burstGuaranteedCrit.charges);
        if (hk.burstGuaranteedCrit.pierceAll) this.burstPierceAll = true;
      }
      if (hk.trapDropOnBurst) {
        const td = hk.trapDropOnBurst;
        for (let k = 0; k < td.count; k++) {
          const ang = (k / td.count) * Math.PI * 2;
          this.placeTrap(this.px + Math.cos(ang) * td.radius, this.py + Math.sin(ang) * td.radius);
        }
      }
    }
    this.pushFx('synergy', this.px, this.py, 0, 0, 90, this.cls.resourceColor, 0.5);
    this.sfxQueue.push('power');
  }

  /** Apply a pending burst to the primary cast that just went off. */
  private applyNextCast(a: OwnedAbility): void {
    const n = this.pendingNextCast;
    if (!n) return;
    this.pendingNextCast = null;
    let extraCasts = n.extraCasts ?? 0;
    let cooldownRefund = n.cooldownRefund;
    let bonusCount = 1;
    let collapse: ResourceBurstMod['collapseExtraCastsToSingle'];
    let freezeTarget: ResourceBurstMod['abilityFreezeSec'];
    let multiHit: ResourceBurstMod['abilityMultiHit'];
    let bonusProj: ResourceBurstMod['bonusProjectiles'];
    for (const hk of this.specHooks) {
      const bm = hk.resourceBurstMod;
      if (!bm) continue;
      if (bm.extraCastsOverride !== undefined) extraCasts = bm.extraCastsOverride;
      if (bm.cooldownRefundOverride !== undefined) cooldownRefund = bm.cooldownRefundOverride;
      if (bm.bonusCount) bonusCount = bm.bonusCount;
      if (bm.collapseExtraCastsToSingle) collapse = bm.collapseExtraCastsToSingle;
      if (bm.abilityFreezeSec) freezeTarget = bm.abilityFreezeSec;
      if (bm.abilityMultiHit) multiHit = bm.abilityMultiHit;
      if (bm.bonusProjectiles) bonusProj = bm.bonusProjectiles;
    }
    if (freezeTarget && a.def.id === freezeTarget.abilityId) {
      this.burstFreezeTarget = freezeTarget;
    }
    if (collapse && a.def.id === collapse.abilityId) {
      const d0 = a.damage;
      const r0 = a.radius;
      a.damage = d0 * collapse.damageMul;
      a.radius = r0 * collapse.radiusMul;
      this.cast(a);
      a.damage = d0;
      a.radius = r0;
    } else if (multiHit && a.def.id === multiHit.abilityId) {
      const d0 = a.damage;
      a.damage = d0 * (1 + multiHit.damageBonus);
      for (let i = 0; i < multiHit.hits; i++) this.cast(a);
      a.damage = d0;
      for (const e of this.queryCopy(this.px, this.py, a.range + 40)) {
        e.armorBreak = Math.max(e.armorBreak, multiHit.armorBreakSec);
      }
    } else {
      for (let i = 0; i < extraCasts; i++) this.cast(a);
    }
    this.burstFreezeTarget = null;
    if (n.bonusAbilityId && ABILITIES[n.bonusAbilityId]) {
      for (let i = 0; i < bonusCount; i++) {
        this.castProxy(n.bonusAbilityId, n.bonusScale ?? 1);
      }
    }
    if (bonusProj && ABILITIES[bonusProj.abilityId]) {
      for (let i = 0; i < bonusProj.count; i++) {
        this.castProxy(bonusProj.abilityId, bonusProj.scale);
      }
    }
    if (n.resetCooldown) a.cd = 0;
    else if (cooldownRefund) a.cd *= 1 - cooldownRefund;
  }

  /** Cast an ability the hero may not own, at Lv1 and `scale` damage/size. */
  private castProxy(id: string, scale: number): void {
    const def = ABILITIES[id];
    if (!def) return;
    const was = this.inProc;
    this.inProc = true;
    const a: OwnedAbility = { def, level: 1, cd: 0, damage: 0, cooldown: 0, range: 0, arc: 0, count: 0, pierce: 0, duration: 0, radius: 0, rankBonus: false };
    this.recompute(a);
    a.damage *= scale;
    a.radius *= scale;
    a.range *= scale;
    // ground effects drop at the hero's feet even when standing still
    if (def.kind === 'trail') { this.addZone(def.id === 'hallowedGround' ? 'hallowed' : 'pyre', this.px, this.py, a.radius, a.damage, a.duration); this.emitVfx(def.id, 'cast', this.px, this.py, 0, a.radius); }
    else this.cast(a);
    this.inProc = was;
    if (this.specSynergy && !this.inSynergy) this.synTrigger('cast', undefined, id);
  }

  /** Burn/bleed tick multiplier from specs, spec trees, and Spec Synergy. */
  private get dotMul(): number {
    let overrideMult = 0;
    for (const hk of this.specHooks) {
      if (hk.dotTickRateMultOverride) overrideMult = Math.max(overrideMult, hk.dotTickRateMultOverride);
    }
    let m = overrideMult > 0 ? overrideMult : 1;
    if (overrideMult <= 0) {
      for (const hk of this.specHooks) m *= hk.dotTickRateMult ?? 1;
    }
    if (this.burstTime > 0) {
      for (const hk of this.specHooks) if (hk.resourceBurstMod?.burstDotTickMult) m *= hk.resourceBurstMod.burstDotTickMult;
    }
    const ds = this.specSynergy?.dotDefenseScale;
    if (ds) m *= 1 + (this.base.armor / 100) * ds;
    return m;
  }

  private hasStatus(e: Enemy, st: SynStatus | 'stun' | 'poison'): boolean {
    return st === 'chill' ? e.chill > 0 || e.freeze > 0 : st === 'burn' ? e.burn > 0 : st === 'stun' ? e.stun > 0 : st === 'poison' ? e.poison > 0 : e.bleed > 0;
  }

  /** Spec Synergy: run every rule listening for `on` (data/specSynergies.ts). */
  private synTrigger(on: SynergyRule['on'], e?: Enemy, abilityId?: string): void {
    const syn = this.specSynergy;
    if (!syn || this.inSynergy || this.state !== 'playing') return;
    syn.rules.forEach((r, i) => {
      if (r.on !== on || (this.synCd[i] ?? 0) > 0) return;
      if (r.abilityId && r.abilityId !== abilityId) return;
      if (r.needs && (!e || !r.needs.every((st) => this.hasStatus(e, st)))) return;
      if (r.needsAny && (!e || !r.needsAny.some((st) => this.hasStatus(e, st)))) return;
      this.synCd[i] = r.icd;
      this.inSynergy = true;
      for (const act of r.do) this.synAct(syn, act, e);
      this.inSynergy = false;
    });
  }

  private synAct(syn: SpecSynergyDef, act: SynergyAction, e?: Enemy): void {
    if (act.kind === 'nova') {
      const tgt = act.at === 'enemy' ? (e && e.alive ? e : e ?? this.nearestEnemy(this.px, this.py, 320)) : null;
      if (act.at === 'enemy' && !tgt) return;
      const x = tgt ? tgt.x : this.px;
      const y = tgt ? tgt.y : this.py;
      // grows with the run like an ability would (+8% per hero level)
      const dmg = act.damage * (1 + 0.08 * (this.level - 1)) * (1 + (this.base.armor / 100) * (act.defenseScale ?? 0));
      for (const o of this.queryCopy(x, y, act.radius)) {
        if (act.apply === 'burn') this.burnEnemy(o, dmg * 0.4, 2.5);
        else if (act.apply === 'chill') this.chillEnemy(o, 2.5);
        else if (act.apply === 'bleed') this.bleedEnemy(o, dmg * 0.25, 3);
        this.hurtEnemy(o, dmg, false, false, false);
      }
      const was = this.curSrc;
      this.curSrc = syn.id;
      this.pushFx('nova', x, y, 0, 0, act.radius, act.color, 0.35);
      this.curSrc = was;
    } else if (act.kind === 'cast') {
      this.castProxy(act.abilityId, act.scale);
    } else if (act.kind === 'buff') {
      const b = this.synBuffs.get(act.key);
      if (b) {
        b.stacks = Math.min(act.maxStacks, b.stacks + 1);
        b.t = act.duration;
      } else this.synBuffs.set(act.key, { stat: act.stat, amount: act.amount, stacks: 1, t: act.duration });
    } else if (act.kind === 'cdr') {
      for (const a of this.abilities) a.cd = Math.max(0, a.cd - act.seconds);
    }
  }

  /** Stacks of a Spec Synergy buff (HUD / tests). */
  synBuffStacks(key: string): number {
    return this.synBuffs.get(key)?.stacks ?? 0;
  }

  // ------------------------------------------------------------- casting

  private angleTo(e: Enemy): number {
    const ang = Math.atan2(e.y - this.py, e.x - this.px);
    this.faceX = Math.cos(ang);
    this.faceY = Math.sin(ang);
    return ang;
  }

  /** Damage every enemy within a cone. Returns how many were hit. */
  private hitCone(range: number, ang: number, arc: number, dmg: number, onHit?: (e: Enemy) => void, synergy = false): number {
    const hits = this.queryCopy(this.px, this.py, range);
    let n = 0;
    for (const e of hits) {
      const ea = Math.atan2(e.y - this.py, e.x - this.px);
      let diff = Math.abs(ea - ang);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > arc) continue;
      n++;
      if (onHit) onHit(e);
      this.hurtEnemy(e, dmg, synergy);
    }
    return n;
  }

  private cast(a: OwnedAbility): boolean {
    const prev = this.curSrc;
    this.curSrc = a.def.id;
    try {
      return this.castInner(a);
    } finally {
      this.curSrc = prev;
    }
  }

  private castInner(a: OwnedAbility): boolean {
    const d = a.def;
    switch (d.kind) {
      case 'nova': {
        const hits = this.queryCopy(this.px, this.py, a.range);
        if (hits.length === 0) return false;
        const frost = d.id === 'frostNova';
        const fire = d.tags.includes('fire');
        for (const e of hits) {
          if (fire) {
            const burnScale = this.synergies.has('hallowedPyre') ? 1.4 : 1;
            this.burnEnemy(e, a.damage * 0.45 * burnScale, a.duration || 3);
          } else {
            const mod = this.abilityModMap[d.id];
            if (this.burstFreezeTarget && this.burstFreezeTarget.abilityId === d.id) {
              this.freezeEnemy(e, this.burstFreezeTarget.sec);
            } else if (frost && a.rankBonus) {
              this.freezeEnemy(e, 0.8);
            } else {
              this.chillEnemy(e, a.duration);
            }
            if (!frost && a.rankBonus) this.stunEnemy(e, 0.3);
            if (mod?.stunSec) this.stunEnemy(e, mod.stunSec);
          }
          this.hurtEnemy(e, a.damage);
        }
        if (d.id === 'cinderRing' && this.synergies.has('hallowedPyre')) {
          this.addZone('hallowed', this.px, this.py, a.range * 0.85, a.damage * 0.5, 3);
        }
        this.pushFx('nova', this.px, this.py, 0, 0, a.range, d.color, 0.35);
        return true;
      }
      case 'shout': {
        const hits = this.queryCopy(this.px, this.py, a.range);
        if (hits.length === 0) return false;
        for (const e of hits) {
          e.armorBreak = Math.max(e.armorBreak, 3);
          this.hurtEnemy(e, a.damage);
        }
        this.shoutBuff = a.duration;
        this.pushFx('shout', this.px, this.py, 0, 0, a.range, d.color, 0.5);
        return true;
      }
      case 'trail': {
        // Drops a patch only while moving.
        if (Math.sqrt(this.input.mx * this.input.mx + this.input.my * this.input.my) < 0.2 && this.dashTime <= 0) return false;
        this.addZone(d.id === 'hallowedGround' ? 'hallowed' : 'pyre', this.px, this.py, a.radius, a.damage, a.duration);
        this.emitVfx(d.id, 'cast', this.px, this.py, 0, a.radius);
        return true;
      }
      case 'summon': {
        this.syncPets();
        return true;
      }
      case 'trap': {
        const mod = this.abilityModMap[d.id];
        const drops = Math.max(1, a.count + (mod?.trapCount ? mod.trapCount - 1 : 0));
        const near = this.nearestEnemy(this.px, this.py, a.range + 120);
        const bx = near ? this.px + (near.x - this.px) * 0.45 : this.px + this.faceX * 48;
        const by = near ? this.py + (near.y - this.py) * 0.45 : this.py + this.faceY * 48;
        for (let k = 0; k < drops; k++) {
          const off = drops > 1 ? (k - (drops - 1) / 2) * 90 : 0;
          this.placeTrap(bx + off, by, a.damage, a.radius, undefined, d.id);
        }
        this.emitVfx(d.id, 'cast', bx, by, 0, a.radius);
        return true;
      }
      default:
        break;
    }

    // Targeted abilities
    const reach = d.kind === 'strike' || d.kind === 'cone' ? a.range + 30 : 380;
    const target = this.nearestEnemy(this.px, this.py, reach);
    if (!target) return false;
    const ang = this.angleTo(target);

    switch (d.kind) {
      case 'strike': {
        const tx = target.x;
        const ty = target.y;
        if (this.synergies.has('sweepingStrikes')) {
          // crimson crescent: long cone, execute under 30%
          const reachS = a.range * 1.8;
          this.hitCone(reachS, ang, 0.9, a.damage, undefined, true);
          const low = this.queryCopy(this.px, this.py, reachS);
          for (const e of low) if (e.hp < e.maxHp * 0.3) this.hurtEnemy(e, a.damage, true, false, false);
          { const s = this.curSrc; this.curSrc = ''; this.pushFx('crescent', this.px, this.py, ang, 0.9, reachS, '#ff4d4d', 0.3); this.curSrc = s; }
        } else {
          this.hurtEnemy(target, a.damage);
          const splash = this.queryCopy(tx, ty, a.radius);
          for (const e of splash) if (e !== target) this.hurtEnemy(e, a.damage * 0.4);
          this.pushFx('arc', this.px, this.py, ang, a.arc, a.range, d.color, 0.18);
        }
        if (d.id === 'zealotStrike' && this.synergies.has('sanctifiedShield')) {
          const near = this.queryCopy(tx, ty, a.radius);
          for (const e of near) this.hurtEnemy(e, a.damage * 0.3, true, false, false);
          this.hp = Math.min(this.maxHp, this.hp + 2 * Math.min(near.length, 8));
        }
        if (d.id === 'zealotStrike' && this.synergies.has('wrathOfTheSpire')) {
          const r = 90;
          for (const e of this.queryCopy(tx, ty, r)) {
            this.stunEnemy(e, 0.6);
            this.hurtEnemy(e, a.damage * 0.7, true);
          }
          { const s = this.curSrc; this.curSrc = ''; this.pushFx('nova', tx, ty, 0, 0, r, '#fff2c2', 0.32); this.curSrc = s; }
        }
        if (this.synergies.has('colossusSmash')) {
          const r = 100;
          const slam = this.queryCopy(tx, ty, r);
          for (const e of slam) {
            e.armorBreak = Math.max(e.armorBreak, this.potency(4));
            this.stunEnemy(e, 0.8);
            this.hurtEnemy(e, a.damage * 0.6, true);
          }
          { const s = this.curSrc; this.curSrc = ''; this.pushFx('nova', tx, ty, 0, 0, r, '#ffe08a', 0.3); this.curSrc = s; }
        }
        return true;
      }
      case 'cone': {
        if (d.id === 'rend' || d.id === 'brandOfFaith') {
          const dur = a.duration;
          const dmg = a.damage;
          this.hitCone(a.range, ang, a.arc, dmg, (e) => this.bleedEnemy(e, dmg * 0.5, dur));
          this.pushFx('arc', this.px, this.py, ang, a.arc, a.range, d.color, 0.25);
          return true;
        }
        // Cleave: knockback; Seismic Shatter detonates slowed foes.
        const seismic = this.synergies.has('seismicShatter');
        const toShatter: Array<[number, number]> = [];
        const cMod = this.abilityModMap[d.id];
        const fireCone = (coneAng: number) => {
          this.hitCone(a.range, coneAng, a.arc, a.damage, (e) => {
            if (e.kbMul > 0) {
              e.kx += Math.cos(coneAng) * 160 * e.kbMul;
              e.ky += Math.sin(coneAng) * 160 * e.kbMul;
            }
            if (cMod?.applyBleed) this.bleedEnemy(e, Math.max(4, a.damage * 0.4), a.duration || 3);
          if (this.synergies.has('ironTempest') && (e.stun > 0 || Math.hypot(e.kx, e.ky) > 10)) {
            this.hurtEnemy(e, a.damage * 0.25, true, false, false);
          }
          if (seismic && e.chill > 0 && toShatter.length < 6) toShatter.push([e.x, e.y]);
        });
        };
        fireCone(ang);
        if (cMod?.reverseWave) {
          fireCone(ang + Math.PI);
          this.pushFx('arc', this.px, this.py, ang + Math.PI, a.arc, a.range, d.color, 0.22);
        }
        for (const [sx, sy] of toShatter) {
          const ring = this.queryCopy(sx, sy, 64);
          for (const e of ring) this.hurtEnemy(e, a.damage * 0.7, true);
          { const s = this.curSrc; this.curSrc = ''; this.pushFx('nova', sx, sy, 0, 0, 64, '#c9a36a', 0.25); this.curSrc = s; }
        }
        this.pushFx('arc', this.px, this.py, ang, a.arc, a.range, d.color, 0.22);
        return true;
      }
      case 'axe': {
        this.spread(a.count, ang, 0.22, (dx, dy) => this.fireShot('axe', this.px, this.py, dx, dy, d.range, a.damage, 1.1, a.pierce, true));
        return true;
      }
      case 'fireball': {
        this.spread(a.count, ang, 0.18, (dx, dy) => this.fireShot('fireball', this.px, this.py, dx, dy, d.range, a.damage, 1.4, 0, true, 0, a.radius, a.duration));
        return true;
      }
      case 'orb': {
        this.spread(a.count, ang, 0.5, (dx, dy) => this.fireShot('orb', this.px, this.py, dx, dy, d.range, a.damage, a.duration, 9999, true, 0, a.radius, 0));
        this.emitVfx(this.curSrc, 'cast', this.px, this.py, ang, a.radius);
        return true;
      }
      case 'lance': {
        let pAdd = 0;
        if (this.livingPetCount === 0) for (const hk of this.specHooks) if (hk.noPetBonus?.pierceAdd) pAdd += hk.noPetBonus.pierceAdd;
        const p = this.burstPierceAll ? 99 : a.pierce + pAdd;
        this.spread(a.count, ang, 0.12, (dx, dy) => this.fireShot('lance', this.px, this.py, dx, dy, d.range, a.damage, 0.9, p, true));
        return true;
      }
      case 'chain': {
        const hit = new Set<number>();
        let cur: Enemy | null = target;
        let fx = this.px;
        let fy = this.py;
        let jumps = a.count;
        while (cur && jumps-- > 0) {
          hit.add(cur.id);
          this.pushFx('bolt', fx, fy, 0, 0, 0, d.color, 0.16, cur.x, cur.y);
          fx = cur.x;
          fy = cur.y;
          if (d.tags.includes('frost') || (d.id === 'chainLightning' && this.synergies.has('permafrostArc'))) {
            this.chillEnemy(cur, a.duration || 2);
          }
          this.hurtEnemy(cur, a.damage);
          cur = this.nearestEnemy(fx, fy, a.radius, hit);
        }
        return true;
      }
      case 'volley': {
        let pAdd = 0;
        if (this.livingPetCount === 0) for (const hk of this.specHooks) if (hk.noPetBonus?.pierceAdd) pAdd += hk.noPetBonus.pierceAdd;
        const p = this.burstPierceAll ? 99 : a.pierce + pAdd;
        this.spread(a.count, ang, 0.22, (dx, dy) => this.fireShot('bone', this.px, this.py, dx, dy, d.range, a.damage, 1.0, p, true));
        return true;
      }
      case 'aegis': {
        const hits = this.queryCopy(this.px, this.py, a.range);
        for (const e of hits) {
          if (e.kbMul > 0) {
            const dx = e.x - this.px;
            const dy = e.y - this.py;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            e.kx += (dx / len) * 190 * e.kbMul;
            e.ky += (dy / len) * 190 * e.kbMul;
          }
          this.hurtEnemy(e, a.damage);
        }
        this.pushFx('nova', this.px, this.py, 0, 0, a.range, d.color, 0.28);
        return true;
      }
      case 'leech': {
        const hits = this.queryCopy(this.px, this.py, a.range);
        if (hits.length === 0) return false;
        let extraBleedHeal = 0;
        for (const e of hits) {
          const wounded = d.id === 'soulHarvest' && e.hp < e.maxHp * 0.25 ? 1.35 : 1;
          this.hurtEnemy(e, a.damage * wounded);
          if (this.synergies.has('bloodHarvest')) {
            this.bleedEnemy(e, a.damage * 0.4, 3);
            if (e.bleedStacks > 0) extraBleedHeal += 2;
          }
        }
        const heal = Math.min(18, hits.length * a.radius + extraBleedHeal);
        this.hp = Math.min(this.maxHp, this.hp + heal);
        this.pushFx('nova', this.px, this.py, 0, 0, a.range, d.color, 0.32);
        return true;
      }
      case 'snare': {
        this.addZone('snare', target.x, target.y, a.radius, a.damage, a.duration);
        this.pushFx('nova', target.x, target.y, 0, 0, a.radius, d.color, 0.28);
        return true;
      }
      default:
        return false;
    }
  }

  private spread(n: number, ang: number, step: number, fire: (dx: number, dy: number) => void): void {
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * step;
      fire(Math.cos(ang + off), Math.sin(ang + off));
    }
  }

  private tryDash(): void {
    if (this.dashCd > 0 || this.dashTime > 0 || this.rootTime > 0) return;
    let dx = this.input.mx;
    let dy = this.input.my;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.2) {
      dx = this.faceX;
      dy = this.faceY;
    } else {
      dx /= len;
      dy /= len;
    }
    const m = this.move;
    let dashDurMul = 1;
    for (const hk of this.specHooks) {
      if (hk.dashMod?.durationMul) dashDurMul += hk.dashMod.durationMul;
      if (hk.healOnDashPct && this.hp > 0) {
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * hk.healOnDashPct * this.base.healMul);
      }
      if (hk.dashArriveAbility) {
        this.castProxy(hk.dashArriveAbility.abilityId, hk.dashArriveAbility.scale ?? 1);
      }
    }
    this.dashCd = m.cooldown * this.base.dashCdMul;
    if (this.enhancers.has('dawnbreaker')) this.dawnBurst();
    this.sfxQueue.push('dash');
    this.invuln = Math.max(this.invuln, m.invuln);
    this.faceX = dx;
    this.faceY = dy;

    if (m.id === 'blink' || m.id === 'arcanistBlink') {
      const ox = this.px;
      const oy = this.py;
      const dist = m.distance * this.base.dashRangeMul;
      this.px = this.clampX(this.px + dx * dist);
      this.py = this.clampY(this.py + dy * dist);
      this.rebuildGrid();
      const hits = this.queryCopy(ox, oy, m.width);
      for (const e of hits) {
        this.chillEnemy(e, m.control);
        this.hurtEnemy(e, m.damage);
      }
      this.curSrc = m.id;
      this.pushFx('blink', ox, oy, 0, 0, m.width, m.color, 0.5, this.px, this.py);
      this.curSrc = '';
      if (this.enhancers.has('rimeblink')) {
        const at = this.queryCopy(this.px, this.py, 110);
        for (const e of at) {
          this.chillEnemy(e, 2);
          this.hurtEnemy(e, 20);
        }
        this.pushFx('nova', this.px, this.py, 0, 0, 110, '#9fdcff', 0.35);
      }
      return;
    }

    if (m.id === 'vindicationSprint') {
      this.sprintTime = m.duration;
      this.curSrc = m.id;
      this.pushFx('nova', this.px, this.py, 0, 0, 56, m.color, 0.3);
      this.curSrc = '';
      return;
    }

    if (m.id === 'sentinelBarrier') {
      this.barrier = 1;
      this.barrierTime = m.duration * dashDurMul;
      this.rebuildGrid();
      const pulseDmg = (18 + this.base.armor * 0.35) * (1 + this.base.thorns);
      for (const e of this.queryCopy(this.px, this.py, 84)) {
        this.hurtEnemy(e, pulseDmg);
      }
      this.curSrc = m.id;
      this.pushFx('nova', this.px, this.py, 0, 0, 84, m.color, 0.32);
      this.curSrc = '';
      return;
    }

    if (m.id === 'inquisitionBlind') {
      this.rebuildGrid();
      const hits = this.queryCopy(this.px, this.py, m.width);
      for (const e of hits) {
        if (!e.boss) this.stunEnemy(e, m.control);
        if (m.damage > 0) this.hurtEnemy(e, m.damage);
      }
      this.curSrc = m.id;
      this.pushFx('nova', this.px, this.py, 0, 0, m.width, m.color, 0.35);
      this.curSrc = '';
      return;
    }

    if (m.id === 'pyromancyToggle') {
      this.pyroRush = !this.pyroRush;
      if (this.pyroRush) {
        this.curSrc = m.id;
        this.pushFx('nova', this.px, this.py, 0, 0, 52, m.color, 0.28);
        this.curSrc = '';
      }
      return;
    }

    if (m.id === 'cryomancyIceBlock') {
      this.rootTime = m.duration;
      this.rebuildGrid();
      const hits = this.queryCopy(this.px, this.py, m.width);
      for (const e of hits) {
        this.chillEnemy(e, m.control);
        this.hurtEnemy(e, m.damage);
      }
      this.curSrc = m.id;
      this.pushFx('nova', this.px, this.py, 0, 0, m.width, m.color, 0.4);
      this.curSrc = '';
      return;
    }

    if (m.id === 'furyEnrage') {
      this.enrageTime = m.duration;
      this.curSrc = m.id;
      this.pushFx('shout', this.px, this.py, 0, 0, 88, m.color, 0.4);
      this.curSrc = '';
      return;
    }

    if (m.id === 'protectionBulwark') {
      this.shieldWallTime = m.duration * dashDurMul;
      this.sfxQueue.push('clang');
      this.rebuildGrid();
      const hits = this.queryCopy(this.px, this.py, m.width);
      for (const e of hits) {
        if (e.kbMul > 0) {
          const ex = e.x - this.px;
          const ey = e.y - this.py;
          const el = Math.sqrt(ex * ex + ey * ey) || 1;
          e.kx += (ex / el) * 210 * e.kbMul;
          e.ky += (ey / el) * 210 * e.kbMul;
        }
        const bulwarkDmg = m.damage * (1 + this.base.armor * 0.008 + this.base.thorns * 0.8);
        this.hurtEnemy(e, bulwarkDmg);
      }
      this.curSrc = m.id;
      this.pushFx('nova', this.px, this.py, 0, 0, m.width, m.color, 0.35);
      this.curSrc = '';
      return;
    }

    if (m.id === 'packRush') {
      this.sprintTime = Math.max(this.sprintTime, m.duration);
      for (const pt of this.pets) {
        if (!pt.alive) continue;
        pt.attackCd = 0;
        const target = this.nearestEnemy(pt.x, pt.y, 320);
        if (target) {
          pt.x += (target.x - pt.x) * 0.6;
          pt.y += (target.y - pt.y) * 0.6;
        }
      }
      this.curSrc = m.id;
      this.pushFx('nova', this.px, this.py, 0, 0, 72, m.color, 0.35);
      this.curSrc = '';
      return;
    }

    if (m.id === 'disengage') {
      const near = this.nearestEnemy(this.px, this.py, 260);
      let bx = -dx;
      let by = -dy;
      if (near) {
        const ex = this.px - near.x;
        const ey = this.py - near.y;
        const el = Math.hypot(ex, ey) || 1;
        bx = ex / el;
        by = ey / el;
      }
      this.dashDx = bx;
      this.dashDy = by;
      this.dashTime = m.duration;
      this.dashHit.clear();
      this.curSrc = m.id;
      this.pushFx('dash', this.px, this.py, Math.atan2(by, bx), 0, m.distance, m.color, m.duration + 0.15);
      this.curSrc = '';
      return;
    }

    if (m.id === 'trapRoll') {
      this.placeTrap(this.px, this.py);
      const destX = this.clampX(this.px + dx * m.distance);
      const destY = this.clampY(this.py + dy * m.distance);
      for (const hk of this.specHooks) {
        if (hk.dashDropsTrapAtDest) this.placeTrap(destX, destY);
      }
      this.dashDx = dx;
      this.dashDy = dy;
      this.dashTime = m.duration;
      this.dashHit.clear();
      this.curSrc = m.id;
      this.pushFx('dash', this.px, this.py, Math.atan2(dy, dx), 0, m.distance, m.color, m.duration + 0.15);
      this.curSrc = '';
      return;
    }

    // charge / armsCharge
    this.dashDx = dx;
    this.dashDy = dy;
    this.dashTime = m.duration;
    this.dashHit.clear();
    this.curSrc = m.id;
    this.pushFx('dash', this.px, this.py, Math.atan2(dy, dx), 0, m.distance, this.cls.id === 'paladin' ? '#ffd27a' : m.color, m.duration + 0.15);
    this.curSrc = '';
  }

  // infinite map: no walls, so these are identity (kept so movement code
  // has one place to add obstacles later)
  private clampX(x: number): number {
    return x;
  }

  private clampY(y: number): number {
    return y;
  }

  // ------------------------------------------------------------- spawning

  /** Weighted pick from the current wave's mix (data/acts.ts). */
  private pickKind(): EnemyKind {
    const mix = waveAt(this.act, this.time).mix;
    let total = 0;
    for (const k in mix) total += mix[k as EnemyKind] ?? 0;
    let r = this.rng.spawnRng() * total;
    for (const k in mix) {
      r -= mix[k as EnemyKind] ?? 0;
      if (r < 0) return k as EnemyKind;
    }
    return 'thrall';
  }

  // ------------------------------------------------------------- dev tools
  /** Dev menu: player takes no damage. */
  devGod = false;

  /** Dev menu: jump the run clock (timeline events up to `t` fire next step). */
  devJumpTo(t: number): void {
    this.time = Math.max(this.time, t - 0.01);
  }

  /** Dev menu: kill every non-boss enemy on the field (with drops). */
  devKillAll(): void {
    for (const e of this.enemies.slice()) if (e.alive && !e.boss) this.killEnemy(e);
  }

  devHeal(): void {
    this.hp = this.maxHp;
  }

  /** Dev menu: raise every owned ability to max level (synergies unlock). */
  devMaxAbilities(): void {
    for (const a of this.abilities.slice()) this.setAbilityLevel(a.def.id, MAX_ABILITY_LEVEL);
  }

  /** Dev menu: gain levels. Each level's pick is random (autoPick) or left to the player. */
  devAddLevels(n: number, autoPick: boolean): void {
    for (let i = 0; i < n; i++) {
      this.grantLevel();
      if (autoPick) while (this.state === 'levelup' && this.choices.length) this.choose((this.rand() * this.choices.length) | 0);
    }
  }

  /** Dev menu: apply any level-up choice directly (passives, heals, unlocks). */
  devApply(type: Choice['type'], id: string): void {
    const prev = this.state;
    const prevChoices = this.choices;
    const prevPending = this.pendingLevels;
    this.state = 'levelup';
    this.pendingLevels = 1;
    this.choices = [{ type, id, name: id, glyph: '', color: '', level: 0, text: '' }];
    this.choose(0);
    this.state = prev;
    this.choices = prevChoices;
    this.pendingLevels = prevPending;
  }

  /** Dev menu: spawn a Mimic chest or Dark Trader nearby. */
  devSpawnMimic(): void {
    this.spawnMimicChest();
  }

  devSpawnTrader(): void {
    this.spawnDarkTrader();
  }

  /** Dev menu: spawn `count` of any enemy kind on the spawn ring. */
  devSpawn(kind: EnemyKind, count: number): void {
    for (let i = 0; i < count && this.enemies.length < RUN.maxEnemies; i++) {
      const [x, y] = this.spawnPoint();
      const e = this.spawnEnemy(kind, x, y);
      if (ENEMIES[kind].boss) this.warden = e;
    }
  }

  /** Current wave (for the HUD). */
  get wave() {
    return waveAt(this.act, this.time);
  }

  /** Chunk 6 hook: register what a random timeline event does. */
  onRandomEvent(kind: RandomEventKind, handler: RandomEventHandler): void {
    this.randomHandlers[kind] = handler;
  }

  /** Fire every timeline event whose time has come, in order. */
  private stepTimeline(): void {
    const tl = this.act.timeline;
    while (this.timelineIdx < tl.length && this.time >= tl[this.timelineIdx].at) {
      const ev = tl[this.timelineIdx++];
      this.firedEvents.push(ev);
      if (ev.type === 'elite') this.spawnElite(this.act.elites[ev.elite]);
      else if (ev.type === 'boss') {
        this.wardenSpawned = true;
        const [x, y] = this.spawnPoint();
        this.warden = this.spawnEnemy(ev.boss, x, y);
        this.sfxQueue.push('boss');
        this.banners.push({ text: ENEMIES[ev.boss].name.toUpperCase(), sub: 'The final guard awakens', color: '#eb5757' });
      } else if (ev.type === 'random') {
        const h = this.randomHandlers[ev.kind];
        if (h && this.rng.eventRng() < ev.chance) h(this, ev);
      }
    }
  }

  /** Spawn a named Champion with one random affix from the act's pool. */
  spawnElite(def: EliteDef, affix?: AffixId, at?: [number, number], silentBanner = false): Enemy {
    if (this.enemies.length >= RUN.maxEnemies) {
      const idx = this.enemies.findIndex((x) => !x.boss && !x.elite && !x.isEcho);
      if (idx >= 0) { this.enemies[idx].alive = false; this.enemies.splice(idx, 1); }
    }
    const pool = this.act.affixPool;
    const af = AFFIXES[affix ?? pool[(this.rng.eventRng() * pool.length) | 0]];
    const [x, y] = at ?? this.spawnPoint();
    const e = this.spawnEnemy(def.base, x, y);
    e.elite = true;
    e.eliteId = def.id;
    e.affix = af.id;
    e.maxHp *= def.hpMul * (af.hpMul ?? 1);
    e.hp = e.maxHp;
    e.speed *= def.speedMul * (af.speedMul ?? 1);
    e.radius *= def.radiusMul;
    e.dmgMul = def.damageMul * (af.damageMul ?? 1);
    e.stunMul = ELITE_RULES.stunMul * (af.ccMul ?? 1);
    e.slowMul = ELITE_RULES.slowMul * (af.ccMul ?? 1);
    e.kbMul = af.unstoppable ? 0 : ELITE_RULES.knockbackMul;
    e.attackCd = af.burst ? af.burst.cooldown : 3;
    this.elitesAlive.push(e);
    if (!silentBanner) {
      this.sfxQueue.push('boss');
      this.banners.push({ text: 'ELITE INCOMING', sub: `${def.name} · ${af.name}`, color: def.color });
    }
    return e;
  }

  /** Elite (or any future champion) definition behind an enemy. */
  eliteDef(e: Enemy): EliteDef | undefined {
    if (!e.elite) return undefined;
    if (e.eliteId === MIMIC_ELITE.id) return MIMIC_ELITE;
    if (e.eliteId === KAEL_ELITE.id) return KAEL_ELITE;
    return this.act.elites[e.eliteId];
  }

  private killElite(e: Enemy): void {
    const def = this.eliteDef(e);
    this.dropGem(e.x, e.y, Math.round((def?.xp ?? 20) * ELITE_RULES.essenceMul));
    this.goldFound += ELITE_RULES.gold;
    this.elitesKilled++;
    const isMimic = e.eliteId === MIMIC_ELITE.id;
    if (isMimic) this.mimicsKilled++;
    if (this.rng.gemRng() < (isMimic ? LEY_GEM_SOURCES.mimicChance : LEY_GEM_SOURCES.eliteChance)) {
      this.leyGemsFound++;
      this.banners.push({ text: 'LEY GEM', sub: '+1 Ley Gem', color: '#5fc8ff' });
    }
    if (e.eliteId) this.slainElites.push(e.eliteId);
    const i = this.elitesAlive.indexOf(e);
    if (i >= 0) this.elitesAlive.splice(i, 1);
    if (e.eliteId === MIMIC_ELITE.id) {
      this.dropChest(e.x - 16, e.y);
      this.dropChest(e.x + 16, e.y);
    } else {
      this.dropChest(e.x, e.y);
    }
    this.pushFx('nova', e.x, e.y, 0, 0, 70, def?.color ?? '#e0a040', 0.35);
  }

  /** Drop a Gear Chest pickup (or a disguised Mimic chest). */
  dropChest(x: number, y: number, mimic = false): void {
    this.chests.push({ x, y, mimic, alive: true });
  }

  spawnMimicChest(): void {
    const ang = this.rng.eventRng() * Math.PI * 2;
    const dist = 135;
    this.dropChest(this.px + Math.cos(ang) * dist, this.py + Math.sin(ang) * dist, true);
    this.banners.push({ text: 'STRANGE CHEST', sub: 'A gilded chest glints nearby', color: MIMIC_ELITE.color });
  }

  spawnDarkTrader(): void {
    const ang = this.rng.eventRng() * Math.PI * 2;
    const dist = 155;
    this.trader = { x: this.px + Math.cos(ang) * dist, y: this.py + Math.sin(ang) * dist, alive: true };
    this.banners.push({ text: 'DARK TRADER', sub: 'A hooded merchant awaits nearby', color: '#9c7bff' });
  }

  private stepCrates(dt: number): void {
    const R = CRATE_RULES;
    if (this.fervor > 0) this.fervor = Math.max(0, this.fervor - dt);
    if (this.magnetTime > 0) this.magnetTime = Math.max(0, this.magnetTime - dt);
    if (this.frenzyTime > 0) this.frenzyTime = Math.max(0, this.frenzyTime - dt);
    if (this.leyStormTime > 0) this.leyStormTime = Math.max(0, this.leyStormTime - dt);
    // spawn
    this.crateTimer -= dt;
    if (this.crateTimer <= 0) {
      // found, not handed out: jittered timing, just off screen, sometimes a pair
      const C = CRATE_DISCOVERY;
      const dr = this.rng.discoveryRng;
      this.crateTimer = C.every[0] + dr() * (C.every[1] - C.every[0]);
      const count = dr() < C.pairChance ? 2 : 1;
      const a = dr() * Math.PI * 2;
      const d = C.spawnMin + dr() * (C.spawnMax - C.spawnMin);
      for (let k = 0; k < count && this.crates.length < R.maxAlive; k++) {
        const ka = a + k * 0.35;
        const kd = d + k * 40;
        this.crates.push({ x: this.px + Math.cos(ka) * kd, y: this.py + Math.sin(ka) * kd, alive: true });
      }
    }
    // touch + friendly shots smash; far crates are dropped
    let n = 0;
    for (const c of this.crates) {
      if (!c.alive) continue;
      const dx = this.px - c.x;
      const dy = this.py - c.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > R.despawn * R.despawn) continue;
      if (d2 < R.touchRadius * R.touchRadius) {
        this.smashCrate(c);
        continue;
      }
      for (const sh of this.shots) {
        if (!sh.alive || !sh.friendly) continue;
        const sx = sh.x - c.x;
        const sy = sh.y - c.y;
        const hr = R.hitRadius + 6;
        if (sx * sx + sy * sy < hr * hr) {
          this.smashCrate(c);
          break;
        }
      }
      if (c.alive) this.crates[n++] = c;
    }
    this.crates.length = n;
    // power-ups: grab or expire
    let m = 0;
    for (const p of this.powerUps) {
      p.life -= dt;
      if (p.life <= 0) continue;
      const dx = this.px - p.x;
      const dy = this.py - p.y;
      if (dx * dx + dy * dy < R.grabRadius * R.grabRadius) {
        this.applyPowerUp(p.id, p.x, p.y);
        continue;
      }
      this.powerUps[m++] = p;
    }
    this.powerUps.length = m;
  }

  private smashCrate(c: Crate): void {
    if (!c.alive) return;
    c.alive = false;
    this.sfxQueue.push('crate');
    const defs = Object.values(POWER_UPS);
    let total = 0;
    for (const d of defs) total += d.weight;
    let r = this.rng.lootRng() * total;
    let pick = defs[0];
    for (const d of defs) {
      r -= d.weight;
      if (r <= 0) {
        pick = d;
        break;
      }
    }
    this.powerUps.push({ x: c.x, y: c.y, id: pick.id, life: CRATE_RULES.pickupLife, alive: true });
  }

  /** Apply a power-up (also used by tests / dev menu). */
  applyPowerUp(id: PowerUpId, x = this.px, y = this.py): void {
    const R = CRATE_RULES;
    const def = POWER_UPS[id];
    this.sfxQueue.push('power');
    if (id === 'heal') this.hp = Math.min(this.maxHp, this.hp + this.maxHp * R.heal);
    else if (id === 'lure') {
      for (const g of this.gems) if (g.alive) g.pulled = true;
    }
    else if (id === 'fervor') this.fervor = R.fervorSec;
    else if (id === 'leyGemShard') this.leyGemsFound++;
    else if (id === 'magnetOrb') {
      for (const g of this.gems) if (g.alive) g.pulled = true;
      this.magnetTime = 20;
    } else if (id === 'frenzyTonic') {
      this.frenzyTime = 8;
      this.sprintTime = Math.max(this.sprintTime, 3);
    }
    else if (id === 'gold') this.goldFound += Math.round(R.goldMin + this.rng.lootRng() * (R.goldMax - R.goldMin));
    else if (id === 'wrath') {
      const dmg = R.wrathBase + R.wrathPerMin * (this.time / 60);
      for (const e of this.queryCopy(this.px, this.py, R.wrathRadius)) {
        this.stunEnemy(e, 0.8);
        this.hurtEnemy(e, dmg, true, false, false);
      }
      this.pushFx('nova', this.px, this.py, 0, 0, R.wrathRadius * 0.6, def.color, 0.5);
    }
    this.pushFx('nova', x, y, 0, 0, 40, def.color, 0.3);
    this.banners.push({ text: def.name.toUpperCase(), sub: def.text, color: def.color });
  }

  private stepChests(): void {
    const r = ELITE_RULES.chestGrabRadius;
    let n = 0;
    for (const c of this.chests) {
      const dx = this.px - c.x;
      const dy = this.py - c.y;
      if (dx * dx + dy * dy < r * r) {
        c.alive = false;
        if (c.mimic) {
          const m = this.spawnElite(MIMIC_ELITE, undefined, [c.x, c.y], true);
          const af = AFFIXES[m.affix as AffixId];
          this.pushFx('nova', c.x, c.y, 0, 0, 80, MIMIC_ELITE.color, 0.4);
          this.banners.push({
            text: 'MIMIC AMBUSH!',
            sub: `${MIMIC_ELITE.name}${af ? ` · ${af.name}` : ''}`,
            color: MIMIC_ELITE.color,
          });
        } else {
          this.chestsFound++;
          this.sfxQueue.push('chest');
          this.reliquaryChoices = RELIQUARY_CHOICES.slice();
          this.state = 'reliquary';
        }
        continue;
      }
      this.chests[n++] = c;
    }
    this.chests.length = n;
  }

  private stepTrader(): void {
    const t = this.trader;
    if (!t || !t.alive) return;
    const dx = this.px - t.x;
    const dy = this.py - t.y;
    const r = TRADER_RULES.interactRadius;
    if (dx * dx + dy * dy < r * r) {
      t.alive = false;
      this.trader = null;
      this.traderOffers = [
        {
          id: 'heal',
          name: 'Crimson Draught',
          desc: `Restore ${Math.round(TRADER_RULES.healFraction * 100)}% Max HP.`,
          cost: TRADER_RULES.healCost,
          glyph: '+',
          color: '#e05353',
          bought: false,
        },
        {
          id: 'reroll',
          name: 'Fate Die',
          desc: '+1 Draft Reroll for this run.',
          cost: TRADER_RULES.rerollCost,
          glyph: '↻',
          color: '#ffd147',
          bought: false,
        },
        {
          id: 'level',
          name: 'Forbidden Tome',
          desc: 'Gain +1 Level immediately.',
          cost: TRADER_RULES.levelCost,
          glyph: '★',
          color: '#7fd6ff',
          bought: false,
        },
      ];
      this.state = 'trader';
    }
  }

  /** Purchase one of the Dark Trader's 3 offers using run Gold. */
  buyTraderOffer(index: number): boolean {
    if (this.state !== 'trader') return false;
    const o = this.traderOffers[index];
    if (!o || o.bought || this.goldFound < o.cost) return false;
    this.goldFound -= o.cost;
    o.bought = true;
    if (o.id === 'heal') {
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * TRADER_RULES.healFraction));
    } else if (o.id === 'reroll') {
      this.rerolls++;
    } else if (o.id === 'level') {
      this.level++;
      this.stats.level = this.level;
      this.xpNext = xpToNext(this.level);
      this.pendingLevels++;
    }
    return true;
  }

  /** Choose 1 of 3 tactical rewards from a Mini-Boss Reliquary Chest. */
  chooseReliquary(index: number): boolean {
    if (this.state !== 'reliquary') return false;
    const c = this.reliquaryChoices[index];
    if (!c) return false;
    this.reliquaryChoices = [];
    this.sfxQueue.push('power');
    if (c.id === 'empowerment') {
      this.damageMul += 0.12;
      this.hasteBonus += 0.08;
      this.banners.push({ text: 'EMPOWERMENT', sub: '+12% Damage · +8% Haste', color: c.color });
    } else if (c.id === 'awakening') {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.35);
      this.state = 'playing';
      this.grantLevel();
      return true;
    } else if (c.id === 'spoils') {
      this.chestsFound++;
      this.goldFound += 25;
      this.rerolls++;
      this.banners.push({ text: 'SPOILS', sub: '+1 Gear Chest · +25 Gold · +1 Reroll', color: c.color });
    }
    if (this.pendingLevels > 0) {
      this.state = 'levelup';
      this.choices = this.buildChoices();
    } else {
      this.state = 'playing';
    }
    return true;
  }

  private triggerCursedObelisk(): void {
    for (let k = 0; k < 6; k++) {
      if (this.enemies.length >= RUN.maxEnemies) break;
      const a = (k / 6) * Math.PI * 2;
      this.spawnEnemy(k % 3 === 0 ? 'hexer' : 'stalker', this.px + Math.cos(a) * 230, this.py + Math.sin(a) * 230);
    }
    this.dropChest(this.px + 75, this.py);
    this.sfxQueue.push('boss');
    this.banners.push({ text: 'CURSED OBELISK', sub: 'Ambush! Gear Chest dropped nearby', color: '#eb5757' });
  }

  private triggerWanderingPriest(): void {
    this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.5);
    this.rerolls++;
    this.hasteBonus += 0.1;
    this.sfxQueue.push('power');
    this.pushFx('nova', this.px, this.py, 0, 0, 90, '#ffe6a8', 0.4);
    this.banners.push({ text: 'WANDERING PRIEST', sub: 'Healed 50% HP · +1 Reroll · +10% Haste', color: '#ffe6a8' });
  }

  private triggerLeyStormSurge(): void {
    this.leyStormTime = 25;
    this.sfxQueue.push('power');
    this.pushFx('nova', this.px, this.py, 0, 0, 110, '#5fc8ff', 0.45);
    this.banners.push({ text: 'LEY-STORM SURGE', sub: '25s of +60% Swarms & 2x XP!', color: '#5fc8ff' });
  }

  /** Discovery Director: fill the hidden luck meter and roll for an off-screen find. */

  // ------------------------------------------------------------- secrets
  // Acts plan step 2 (data/secrets.ts). Optional detours; rewards are carried
  // in the satchel and only claimed when the run is survived. Layout comes from
  // seed hashes (no RNG stream draws), so seeded runs stay identical until a
  // secret actually triggers.

  /** Carried rewards (claimed by the game screen only on a survived run). */
  satchel = { ap: 0, gold: 0, leyGems: 0, scrap: 0, secrets: [] as SecretId[] };
  secretsDone: SecretId[] = [];
  /** Crimson Trail: footprint path (x, y, angle triples) and the Sacrifice Ring. */
  trail: { pts: number[]; rx: number; ry: number; state: 'idle' | 'active' | 'done'; t: number; kills: number; wave: number; cool: number } | null = null;
  /** Whispering Grate lockdown, when running. */
  grateLock: { x: number; y: number; foes: Enemy[]; t: number } | null = null;
  /** Grates near the hero, and how long the hero has stood still on one. */
  grates: { x: number; y: number }[] = [];
  private grateStand = 0;
  /** Gallows Yard braziers near the hero (lit = carries the Penitent's flame). */
  braziers: { x: number; y: number; lit: boolean }[] = [];
  private brazierKey = '';
  /** Seconds left carrying the Penitent's flame. */
  kindled = 0;
  private kael: Enemy | null = null;
  private secretCell = '';
  private lastPx = 0;
  private lastPy = 0;

  private secretHash(a: number, b: number): number {
    let h = (this.rng.seed ^ Math.imul(a + 0x9e37, 0x85ebca6b) ^ Math.imul(b + 0x7f4a, 0xc2b2ae35)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }

  /** Build the Crimson Trail for this run (middle ring -> outer ring). */
  private buildTrail(): void {
    const T = SECRET_TUNING.trail;
    let ang = this.secretHash(1, 1) * Math.PI * 2;
    const pts: number[] = [];
    let x = this.originX + Math.cos(ang) * T.startDist;
    let y = this.originY + Math.sin(ang) * T.startDist;
    let heading = ang + (this.secretHash(2, 1) - 0.5) * 0.6;
    let i = 0;
    while (Math.hypot(x - this.originX, y - this.originY) < T.endDist && i < 200) {
      pts.push(x, y, heading);
      heading += (this.secretHash(3, i) - 0.5) * T.wander;
      // drift back outward so the trail always ends in the outer ring
      const out = Math.atan2(y - this.originY, x - this.originX);
      heading += Math.sin(out - heading) * 0.15;
      x += Math.cos(heading) * T.step;
      y += Math.sin(heading) * T.step;
      i++;
    }
    ang = heading;
    this.trail = { pts, rx: x + Math.cos(ang) * 90, ry: y + Math.sin(ang) * 90, state: 'idle', t: 0, kills: 0, wave: 0, cool: 0 };
  }

  private refreshSecretSites(): void {
    const key = `${Math.floor(this.px / 500)},${Math.floor(this.py / 500)}`;
    if (key === this.secretCell) return;
    this.secretCell = key;
    const near: PlacedSetPiece[] = setPiecesInRect(this.px - 1200, this.py - 1200, this.px + 1200, this.py + 1200, this.rng.seed, this.act.id, this.originX, this.originY);
    this.grates = [];
    const braz: { x: number; y: number; lit: boolean }[] = [];
    for (const p of near) {
      if (p.def.id === 'oublietteGrate') this.grates.push({ x: p.x, y: p.y });
      if (p.def.id === 'gallowsYard')
        for (const part of p.def.parts) if (part.name === 'prop_brazier_unlit') braz.push({ x: p.x + part.dx, y: p.y + part.dy, lit: false });
    }
    // keep lit state for braziers that stay in range
    const bk = braz.map((b) => `${b.x},${b.y}`).join('|');
    if (bk !== this.brazierKey) {
      const prev = new Map(this.braziers.map((b) => [`${b.x},${b.y}`, b.lit]));
      for (const b of braz) b.lit = prev.get(`${b.x},${b.y}`) ?? false;
      this.braziers = braz;
      this.brazierKey = bk;
    }
  }

  /** Kindle sources: the lit candle at each Gallows Yard (any set-piece light part). */
  private nearKindleSource(): boolean {
    const r = SECRET_TUNING.brazier.touch;
    for (const p of setPiecesInRect(this.px - 300, this.py - 300, this.px + 300, this.py + 300, this.rng.seed, this.act.id, this.originX, this.originY)) {
      if (p.def.id !== 'gallowsYard') continue;
      for (const part of p.def.parts) if (part.light && Math.hypot(p.x + part.dx - this.px, p.y + part.dy - this.py) < r) return true;
    }
    return false;
  }

  private secretDone(id: SecretId): void {
    if (this.secretsDone.includes(id)) return;
    this.secretsDone.push(id);
    const def = SECRETS[id];
    this.satchel.ap += def.reward.ap;
    this.satchel.gold += def.reward.gold ?? 0;
    this.satchel.leyGems += def.reward.leyGems ?? 0;
    this.satchel.scrap += def.reward.scrap ?? 0;
    this.satchel.secrets.push(id);
    this.banners.push({ text: 'SECRET FOUND', sub: `${def.name}: carried until you survive`, color: '#f2c14e' });
    this.sfxQueue.push('boss');
  }

  /** Secret progress for the run-end screen and claiming. */
  claimSatchel(): typeof this.satchel | null {
    const survived = this.state === 'won' || this.wardenSlain;
    return survived ? this.satchel : null;
  }

  private stepSecrets(dt: number): void {
    if (this.act.id !== 'prison') return;
    if (!this.trail) {
      this.buildTrail();
      this.lastPx = this.px;
      this.lastPy = this.py;
    }
    this.refreshSecretSites();
    const moved = Math.hypot(this.px - this.lastPx, this.py - this.lastPy);
    this.lastPx = this.px;
    this.lastPy = this.py;

    // --- The Crimson Trail: the Sacrifice Ring at the end of the blood trail
    const tr = this.trail!;
    const T = SECRET_TUNING.trail;
    if (tr.state === 'idle') {
      if (tr.cool > 0) tr.cool -= dt;
      else if (Math.hypot(this.px - tr.rx, this.py - tr.ry) < T.ringRadius * 0.45) {
        tr.state = 'active';
        tr.t = T.time;
        tr.kills = 0;
        tr.wave = 0;
        this.banners.push({ text: SECRETS.crimsonTrail.name.toUpperCase(), sub: SECRETS.crimsonTrail.start, color: '#eb5757' });
        this.sfxQueue.push('boss');
      }
    } else if (tr.state === 'active') {
      tr.t -= dt;
      tr.wave -= dt;
      if (tr.wave <= 0) {
        tr.wave = T.waveEvery;
        for (let k = 0; k < T.houndsPerWave; k++) {
          const a = (k / T.houndsPerWave) * Math.PI * 2 + tr.t;
          this.spawnEnemy('stalker', tr.rx + Math.cos(a) * 300, tr.ry + Math.sin(a) * 300);
        }
      }
      if (tr.kills >= T.kills) {
        tr.state = 'done';
        this.secretDone('crimsonTrail');
      } else if (tr.t <= 0) {
        tr.state = 'idle';
        tr.cool = T.retryAfter;
        this.banners.push({ text: 'THE RING FADES', sub: `${tr.kills}/${T.kills}: it stirs again soon`, color: '#8a8f7a' });
      }
    }

    // --- The Whispering Grate: stand still on it, then an on-the-spot lockdown
    const G = SECRET_TUNING.grate;
    if (!this.secretsDone.includes('whisperingGrate')) {
      if (this.grateLock) {
        const L = this.grateLock;
        const d = Math.hypot(this.px - L.x, this.py - L.y);
        const lim = G.fenceRadius - 12;
        if (d > lim) {
          this.px = L.x + ((this.px - L.x) / d) * lim;
          this.py = L.y + ((this.py - L.y) / d) * lim;
        }
        L.t -= dt;
        if (L.foes.every((e) => !e.alive)) {
          this.grateLock = null;
          this.secretDone('whisperingGrate');
        } else if (L.t <= 0) {
          // safety: the chains rust through; the grate can be tried again
          this.grateLock = null;
          this.banners.push({ text: 'THE CHAINS GIVE WAY', sub: 'The grate falls silent... for now', color: '#8a8f7a' });
        }
      } else {
        const g = this.grates.find((q) => Math.hypot(this.px - q.x, this.py - q.y) < G.standRadius);
        if (g && moved < 0.3) this.grateStand += dt;
        else this.grateStand = 0;
        if (g && this.grateStand >= G.standTime) {
          this.grateStand = 0;
          const foes: Enemy[] = [];
          for (let k = 0; k < G.hexers; k++) {
            const a = (k / G.hexers) * Math.PI * 2 + 0.4;
            foes.push(this.spawnEnemy('hexer', g.x + Math.cos(a) * 150, g.y + Math.sin(a) * 150));
          }
          for (let k = 0; k < G.thralls; k++) {
            const a = (k / G.thralls) * Math.PI * 2;
            foes.push(this.spawnEnemy('thrall', g.x + Math.cos(a) * 180, g.y + Math.sin(a) * 180));
          }
          this.grateLock = { x: g.x, y: g.y, foes, t: SECRET_TUNING.grate.maxTime };
          this.banners.push({ text: SECRETS.whisperingGrate.name.toUpperCase(), sub: SECRETS.whisperingGrate.start, color: '#5fc8ff' });
          this.sfxQueue.push('boss');
        }
      }
    }

    // --- Brazier of the Penitent: carry the candle's flame to all four braziers
    if (!this.secretsDone.includes('penitentBrazier')) {
      if (this.kael) {
        if (!this.kael.alive) {
          this.kael = null;
          this.secretDone('penitentBrazier');
        }
      } else {
        if (this.kindled > 0) this.kindled -= dt;
        if (this.braziers.length && this.nearKindleSource()) {
          if (this.kindled <= 0) this.banners.push({ text: 'KINDLED', sub: 'Carry the flame to the braziers', color: '#ff9a3c' });
          this.kindled = SECRET_TUNING.brazier.kindleTime;
        }
        if (this.kindled > 0)
          for (const b of this.braziers)
            if (!b.lit && Math.hypot(this.px - b.x, this.py - b.y) < SECRET_TUNING.brazier.touch + 10) {
              b.lit = true;
              this.pushFx('nova', b.x, b.y - 10, 0, 0, 40, '#ff9a3c', 0.3);
            }
        // all four of one yard lit -> Kael rises at its centre
        if (this.braziers.length >= 4) {
          for (let i = 0; i + 3 < this.braziers.length; i += 4) {
            const set = this.braziers.slice(i, i + 4);
            if (set.every((b) => b.lit)) {
              const cx = set.reduce((a, b) => a + b.x, 0) / 4;
              const cy = set.reduce((a, b) => a + b.y, 0) / 4;
              this.kael = this.spawnElite(KAEL_ELITE, undefined, [cx, cy + 40], true);
              this.kindled = 0;
              this.banners.push({ text: SECRETS.penitentBrazier.name.toUpperCase(), sub: SECRETS.penitentBrazier.start, color: '#ff7a2a' });
              break;
            }
          }
        }
      }
    }
  }

  /** Count kills inside an active Sacrifice Ring. */
  private noteSecretKill(e: Enemy): void {
    const tr = this.trail;
    if (tr && tr.state === 'active' && Math.hypot(e.x - tr.rx, e.y - tr.ry) < SECRET_TUNING.trail.ringRadius) tr.kills++;
  }

  /** Solid set-piece props near the hero (refreshed when the hero changes 500u cell). */
  solids: Solid[] = [];
  private solidKey = '';

  /** Push the hero and enemies out of solid props (they slide around them). Projectiles pass. */
  private collideSolids(): void {
    const key = `${Math.floor(this.px / 500)},${Math.floor(this.py / 500)}`;
    if (key !== this.solidKey) {
      this.solidKey = key;
      this.solids = solidsInRect(this.px - 1500, this.py - 1500, this.px + 1500, this.py + 1500, this.rng.seed, this.act.id, this.originX, this.originY);
    }
    if (!this.solids.length) return;
    for (const so of this.solids) {
      const dx = this.px - so.x;
      const dy = this.py - so.y;
      const min = so.r + 10;
      const d2 = dx * dx + dy * dy;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 1e-3;
        this.px = so.x + (dx / d) * min;
        this.py = so.y + (dy / d) * min;
      }
    }
    for (const e of this.enemies) {
      if (!e.alive || ENEMIES[e.kind].boss) continue;
      for (const so of this.solids) {
        const dx = e.x - so.x;
        const dy = e.y - so.y;
        const min = so.r + e.radius * 0.8;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 1e-3;
        const nx = dx / d;
        const ny = dy / d;
        // slide around the prop toward the hero instead of pinning against it
        const side = (this.px - e.x) * -ny + (this.py - e.y) * nx >= 0 ? 1 : -1;
        e.x = so.x + nx * min - ny * side * 1.6;
        e.y = so.y + ny * min + nx * side * 1.6;
      }
    }
  }

  private stepDiscovery(dt: number): void {
    const D = DISCOVERY;
    // explore credit: entering a never-visited cell
    const ek = `${Math.floor(this.px / D.exploreCell)},${Math.floor(this.py / D.exploreCell)}`;
    if (!this.exploredCells.has(ek)) {
      this.exploredCells.add(ek);
      if (this.exploredCells.size > 1) this.discoveryLuck += D.luckPerNewCell;
    }
    const k = this.stats.kills;
    this.discoveryLuck += dt * D.luckPerSec + (k - this.lastKillsForLuck) * D.luckPerKill;
    this.lastKillsForLuck = k;
    // forget far-away unused finds, mark seen ones
    let n = 0;
    for (const lm of this.landmarks) {
      const dx = lm.x - this.px;
      const dy = lm.y - this.py;
      const d2 = dx * dx + dy * dy;
      if (!lm.used && d2 > D.despawn * D.despawn) {
        if (lm.slot) this.usedSlots.delete(lm.slot);
        continue;
      }
      if (!lm.seen && d2 < D.seenRange * D.seenRange) lm.seen = true;
      this.landmarks[n++] = lm;
    }
    this.landmarks.length = n;
    if (this.time < D.minTime || this.discoveryLuck < D.threshold) return;
    this.discoveryLuck -= D.threshold;
    const active = this.landmarks.reduce((c, lm) => c + (lm.used ? 0 : 1), 0);
    if (active >= D.maxActive) return;
    const r = this.rng.discoveryRng;
    if (r() >= D.baseChance + this.discoveryPity * D.pityStep) {
      this.discoveryPity++;
      return;
    }
    this.discoveryPity = 0;
    this.spawnDiscovery();
  }

  /** Place one landmark just off screen, preferring a set-piece slot ahead of the hero. */
  spawnDiscovery(): Landmark | null {
    const D = DISCOVERY;
    const r = this.rng.discoveryRng;
    const fl = Math.hypot(this.faceX, this.faceY) || 1;
    const fx = this.faceX / fl;
    const fy = this.faceY / fl;
    const rareOk = this.time >= D.rareMinTime;
    const tierFor = (x: number, y: number): DiscoveryTier => {
      const ring = ringAt(Math.hypot(x - this.originX, y - this.originY));
      const canRare = rareOk && D.tierRings.rare.includes(ring);
      if (!canRare) return 'uncommon';
      const tot = D.tierWeights.uncommon + D.tierWeights.rare;
      return r() * tot < D.tierWeights.rare ? 'rare' : 'uncommon';
    };
    // 1) a free set-piece slot in the spawn band, scored by how far ahead it is
    const pieces = setPiecesInRect(this.px - D.spawnMax, this.py - D.spawnMax, this.px + D.spawnMax, this.py + D.spawnMax, this.rng.seed, this.act.id, this.originX, this.originY);
    let best: { x: number; y: number; slot: string; score: number } | null = null;
    for (const p of pieces) {
      const sl = p.def.landmarkSlot;
      if (!sl) continue;
      const slot = `${p.key}`;
      if (this.usedSlots.has(slot)) continue;
      const x = p.x + sl.dx;
      const y = p.y + sl.dy;
      const d = Math.hypot(x - this.px, y - this.py);
      if (d < D.spawnMin || d > D.spawnMax) continue;
      const ahead = ((x - this.px) * fx + (y - this.py) * fy) / d;
      const score = ahead * D.forwardBias + r() * (1 - D.forwardBias);
      if (!best || score > best.score) best = { x, y, slot, score };
    }
    let x: number;
    let y: number;
    let slot: string | undefined;
    if (best && r() < 0.8) {
      x = best.x;
      y = best.y;
      slot = best.slot;
    } else {
      // 2) open ground, biased toward the heading
      const base = Math.atan2(fy, fx);
      const spread = Math.PI * (1 - D.forwardBias * 0.7);
      const a = base + (r() * 2 - 1) * spread;
      const d = D.spawnMin + r() * (D.spawnMax - D.spawnMin);
      x = this.px + Math.cos(a) * d;
      y = this.py + Math.sin(a) * d;
    }
    const tier = tierFor(x, y);
    const pool = LANDMARK_KINDS.filter((kd) => LANDMARK_TIER[kd] === tier);
    const fresh = pool.filter((kd) => !this.landmarks.some((lm) => lm.kind === kd));
    const pick = (fresh.length ? fresh : pool)[Math.floor(r() * (fresh.length ? fresh.length : pool.length))];
    const lm: Landmark = { kind: pick, x: Math.round(x), y: Math.round(y), used: false, seen: false, slot };
    if (slot) this.usedSlots.add(slot);
    this.landmarks.push(lm);
    this.discoveriesSpawned++;
    return lm;
  }

  private stepLandmarks(): void {
    const r2 = 28 * 28;
    for (const lm of this.landmarks) {
      if (lm.used) continue;
      const dx = this.px - lm.x;
      const dy = this.py - lm.y;
      if (dx * dx + dy * dy <= r2) {
        lm.used = true;
        const def = LANDMARKS[lm.kind];
        this.sfxQueue.push('power');
        this.pushFx('nova', lm.x, lm.y, 0, 0, 68, def.color, 0.45);
        if (lm.kind === 'bloodShrine') {
          this.hp = Math.max(1, this.hp * 0.75);
          this.damageMul += 0.2;
          this.critBonus += 0.1;
          this.banners.push({ text: 'BLOOD SHRINE', sub: '-25% HP · +20% Damage · +10% Crit', color: def.color });
        } else if (lm.kind === 'cursedAnvil') {
          const upgradable = this.abilities.filter((a) => a.level < MAX_ABILITY_LEVEL);
          if (upgradable.length > 0) {
            const pick = upgradable[Math.floor(this.rng.eventRng() * upgradable.length)];
            pick.level++;
            this.recompute(pick);
            this.checkSynergies();
            this.banners.push({ text: 'CURSED ANVIL', sub: `${pick.def.name} Lv ${pick.level} · Stalker Ambush!`, color: def.color });
          } else {
            this.attackSpeedBonus += 0.15;
            this.banners.push({ text: 'CURSED ANVIL', sub: '+15% Attack Speed · Stalker Ambush!', color: def.color });
          }
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + 0.4;
            this.spawnEnemy('stalker', this.px + Math.cos(a) * 210, this.py + Math.sin(a) * 210);
          }
        } else if (lm.kind === 'shatteredReliquary') {
          this.chestsFound++;
          this.rerolls++;
          this.goldFound += 20;
          this.banners.push({ text: 'SHATTERED RELIQUARY', sub: '+1 Gear Chest · +1 Reroll · +20 Gold', color: def.color });
        } else if (lm.kind === 'leyCrystalVein') {
          this.leyGemsFound++;
          this.gainXp(60);
          this.banners.push({ text: 'LEY-CRYSTAL VEIN', sub: '+1 Ley Gem · +60 XP', color: def.color });
        } else if (lm.kind === 'soulBrazier') {
          this.frenzyTime = Math.max(this.frenzyTime, 20);
          this.multicastBonus += 0.1;
          this.banners.push({ text: 'SOUL BRAZIER', sub: '20s Frenzy · +10% Multi-Cast', color: def.color });
        } else if (lm.kind === 'forgottenArmory') {
          const upgradable = this.abilities.filter((a) => a.level < MAX_ABILITY_LEVEL);
          if (upgradable.length > 0) {
            const pick = upgradable[Math.floor(this.rng.eventRng() * upgradable.length)];
            pick.level++;
            this.recompute(pick);
            this.checkSynergies();
            this.goldFound += 25;
            this.banners.push({ text: 'FORGOTTEN ARMORY', sub: `${pick.def.name} Lv ${pick.level} · +25 Gold`, color: def.color });
          } else {
            this.damageMul += 0.1;
            this.goldFound += 25;
            this.banners.push({ text: 'FORGOTTEN ARMORY', sub: '+10% Damage · +25 Gold', color: def.color });
          }
        }
      }
    }
  }

  /** Spawn an asynchronous Soul-Echo ghost encounter past minute 3. */
  spawnSoulEcho(): Enemy {
    this.echoSpawned = true;
    if (this.enemies.length >= RUN.maxEnemies) {
      const idx = this.enemies.findIndex((x) => !x.boss && !x.elite && !x.isEcho);
      if (idx >= 0) {
        const rem = this.enemies[idx];
        rem.alive = false;
        this.enemies.splice(idx, 1);
        this.enemyPool.push(rem);
      }
    }
    const ang = this.rng.spawnRng() * Math.PI * 2;
    const dist = 260;
    const e = this.spawnEnemy('stalker', this.px + Math.cos(ang) * dist, this.py + Math.sin(ang) * dist);
    e.isEcho = true;
    e.radius = 16;
    e.maxHp = 380 + this.time * 1.5;
    e.hp = e.maxHp;
    e.speed = 102;
    e.dmgMul = this.echoConfig?.damageMul ?? 1.2;
    e.stunMul = 0.4;
    e.slowMul = 0.5;
    e.kbMul = 0.25;
    this.sfxQueue.push('boss');
    this.banners.push({
      text: 'SOUL-ECHO',
      sub: this.echoConfig?.label ?? 'Fallen Vanguard',
      color: '#5ee6ff',
    });
    return e;
  }

  /** Leave the Dark Trader and resume (or open pending level-up draft). */
  closeTrader(): void {
    if (this.state !== 'trader') return;
    this.traderOffers = [];
    if (this.pendingLevels > 0) {
      this.state = 'levelup';
      this.choices = this.buildChoices();
    } else {
      this.state = 'playing';
    }
  }

  /** Molten affix: telegraphed fire burst around the elite. */
  private stepMolten(e: Enemy, dt: number, speed: number): number {
    const b = AFFIXES.molten.burst!;
    if (e.telegraph > 0) {
      e.telegraph -= dt;
      if (e.telegraph <= 0) {
        const dx = this.px - e.tx;
        const dy = this.py - e.ty;
        if (dx * dx + dy * dy < b.radius * b.radius) this.hurtPlayer(b.damage * e.dmgMul, e);
        this.pushFx('nova', e.tx, e.ty, 0, 0, b.radius, '#ff7a2e', 0.3);
      }
      return speed * 0.3;
    }
    e.attackCd -= dt;
    if (e.attackCd <= 0) {
      e.attackCd = b.cooldown;
      e.telegraph = b.telegraph;
      e.tx = e.x;
      e.ty = e.y;
      this.pushFx('slam', e.x, e.y, 0, 0, b.radius, '#ff7a2e', b.telegraph);
    }
    return speed;
  }

  private spawnPoint(): [number, number] {
    const ang = this.rng.spawnRng() * Math.PI * 2;
    const dist = 330 + this.rng.spawnRng() * 120;
    return [this.px + Math.cos(ang) * dist, this.py + Math.sin(ang) * dist];
  }

  private spawnFormation(kind: 'breachRing' | 'stalkerPhalanx'): void {
    this.lastFormationKind = kind;
    this.sfxQueue.push('telegraph');
    if (kind === 'breachRing') {
      const gapAng = this.rng.spawnRng() * Math.PI * 2;
      const gapRad = (70 * Math.PI) / 180;
      const arcSpan = Math.PI * 2 - gapRad;
      const count = 14;
      for (let i = 0; i < count; i++) {
        if (this.enemies.length >= RUN.maxEnemies) break;
        const a = gapAng + gapRad * 0.5 + ((i + 0.5) / count) * arcSpan;
        this.spawnEnemy('thrall', this.px + Math.cos(a) * 260, this.py + Math.sin(a) * 260);
      }
      this.pushFx(
        'line',
        this.px + Math.cos(gapAng) * 44,
        this.py + Math.sin(gapAng) * 44,
        0,
        0,
        24,
        '#5cd675',
        1.6,
        this.px + Math.cos(gapAng) * 270,
        this.py + Math.sin(gapAng) * 270,
      );
      this.banners.push({ text: 'BREACH RING', sub: 'Escape through the illuminated 70° gap', color: '#e6b84c' });
    } else {
      const baseAng = this.rng.spawnRng() * Math.PI * 2;
      for (let offset = -2; offset <= 2; offset++) {
        if (this.enemies.length >= RUN.maxEnemies) break;
        const a = baseAng + offset * 0.22;
        const d = 285 + Math.abs(offset) * 24;
        this.spawnEnemy('stalker', this.px + Math.cos(a) * d, this.py + Math.sin(a) * d);
      }
      this.banners.push({ text: 'STALKER PHALANX', sub: 'Flankers closing in', color: '#eb5757' });
    }
  }

  private stepSpawning(dt: number): void {
    this.stepTimeline();
    if (this.wardenSpawned && this.warden?.alive) return;
    if (this.time >= this.nextFormationTime) {
      this.nextFormationTime += 75;
      const kind = this.rng.spawnRng() < 0.5 ? 'breachRing' : 'stalkerPhalanx';
      this.spawnFormation(kind);
    }
    if (this.wardenSlain && this.time >= this.nextEndlessElite) {
      this.nextEndlessElite += ENDLESS.eliteEvery;
      const defs = Object.values(this.act.elites);
      const pool = this.act.affixPool;
      if (defs.length && pool.length) {
        const def = defs[(this.rng.eventRng() * defs.length) | 0];
        const a1 = pool[(this.rng.eventRng() * pool.length) | 0];
        const e = this.spawnElite(def, a1, undefined, true);
        const rest = pool.filter((id) => id !== a1);
        if (rest.length) {
          const a2 = AFFIXES[rest[(this.rng.eventRng() * rest.length) | 0]];
          e.maxHp *= a2.hpMul ?? 1;
          e.hp = e.maxHp;
          e.speed *= a2.speedMul ?? 1;
          e.dmgMul *= a2.damageMul ?? 1;
          this.banners.push({ text: 'ELITE INCOMING', sub: `${def.name} · ${AFFIXES[a1].name} + ${a2.name}`, color: def.color });
        }
        this.sfxQueue.push('boss');
      }
    }
    this.spawnAcc += dt * spawnRate(this.time) * waveAt(this.act, this.time).spawnMul * (this.mutator?.spawnMul ?? 1) * (this.leyStormTime > 0 ? 1.6 : 1);
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.enemies.length >= RUN.maxEnemies) {
        this.spawnAcc = 0;
        break;
      }
      const [x, y] = this.spawnPoint();
      this.spawnEnemy(this.pickKind(), x, y);
    }
  }

  // ------------------------------------------------------------- step

  step(dt = STEP): void {
    if (this.input.dash) {
      this.input.dash = false;
      if (this.state === 'playing') this.tryDash();
    }
    if (this.state !== 'playing') return;
    this.hitStopCd = Math.max(0, this.hitStopCd - dt);
    this.time += dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.shoutBuff = Math.max(0, this.shoutBuff - dt);
    this.burstTime = Math.max(0, this.burstTime - dt);
    this.stepProcCooldowns(dt);
    this.ironCd = Math.max(0, this.ironCd - dt);
    if (this.enhancers.has('oathkeepersPlate')) {
      this.oathCd -= dt;
      if (this.oathCd <= 0) {
        this.oathCd = 8;
        this.barrier = 1;
        this.barrierTime = Math.max(this.barrierTime, 4);
      }
    }
    this.castFlash = Math.max(0, this.castFlash - dt);
    this.sprintTime = Math.max(0, this.sprintTime - dt);
    this.absorbShieldCastCd = Math.max(0, this.absorbShieldCastCd - dt);
    this.doubleThornsTime = Math.max(0, this.doubleThornsTime - dt);
    this.deathSaveDamageTime = Math.max(0, this.deathSaveDamageTime - dt);
    for (let i = 0; i < this.extraCritCds.length; i++) if (this.extraCritCds[i] > 0) this.extraCritCds[i] = Math.max(0, this.extraCritCds[i] - dt);
    for (let i = 0; i < this.extraHurtCds.length; i++) if (this.extraHurtCds[i] > 0) this.extraHurtCds[i] = Math.max(0, this.extraHurtCds[i] - dt);
    if (this.echoQueue.length) {
      for (let i = this.echoQueue.length - 1; i >= 0; i--) {
        const eq = this.echoQueue[i];
        eq.delay -= dt;
        if (eq.delay <= 0) {
          this.echoQueue.splice(i, 1);
          const d0 = eq.ability.damage;
          eq.ability.damage = d0 * eq.scale;
          this.cast(eq.ability);
          eq.ability.damage = d0;
        }
      }
    }
    if (this.barrierTime > 0) {
      this.barrierTime -= dt;
      if (this.barrierTime <= 0) this.barrier = 0;
    }
    this.rootTime = Math.max(0, this.rootTime - dt);
    this.enrageTime = Math.max(0, this.enrageTime - dt);
    this.shieldWallTime = Math.max(0, this.shieldWallTime - dt);
    this.hp = Math.min(this.maxHp, this.hp + (RUN.regenPerSecond + this.maxHp * this.base.regenPct) * this.base.healMul * dt);
    if (this.pyroRush) {
      const drain = Math.max(4, this.maxHp * 0.035) * dt;
      this.hp -= drain;
      if (this.hp <= 1) {
        this.hp = 1;
        this.pyroRush = false;
      }
    }

    // --- player movement
    const prevPx = this.px;
    const prevPy = this.py;
    if (this.rootTime > 0) {
      // rooted (Ice Block)
    } else if (this.dashTime > 0) {
      const v = this.move.distance / this.move.duration;
      this.px = this.clampX(this.px + this.dashDx * v * dt);
      this.py = this.clampY(this.py + this.dashDy * v * dt);
      this.dashTime -= dt;
    } else {
      let mx = this.input.mx;
      let my = this.input.my;
      const len = Math.sqrt(mx * mx + my * my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      if (len > 0.05) {
        this.faceX = mx / Math.max(len, 1e-6);
        this.faceY = my / Math.max(len, 1e-6);
      }
      const sp = this.base.speed * (this.speedMul + this.burstStat('moveSpeed'));
      this.px = this.clampX(this.px + mx * sp * dt);
      this.py = this.clampY(this.py + my * sp * dt);
    }
    this.pvx = dt > 0 ? (this.px - prevPx) / dt : 0;
    this.pvy = dt > 0 ? (this.py - prevPy) / dt : 0;
    if (Math.abs(this.pvx) < 1 && Math.abs(this.pvy) < 1 && this.dashTime <= 0) this.stillTime += dt;
    else this.stillTime = 0;

    this.stepSpawning(dt);
    this.rebuildGrid();

    // --- charge collisions
    if (this.dashTime > 0) {
      const hits = this.queryCopy(this.px, this.py, this.move.width * this.base.dashRangeMul);
      if (this.enhancers.has('juggernautsWake')) {
        this.fissureAcc -= dt;
        if (this.fissureAcc <= 0) {
          this.fissureAcc = 0.05;
          this.addZone('fissure', this.px, this.py, 26, 20, 3);
        }
      }
      for (const e of hits) {
        if (this.dashHit.has(e.id)) continue;
        this.dashHit.add(e.id);
        this.stunEnemy(e, this.move.control);
        this.hurtEnemy(e, this.move.damage);
      }
    }

    // --- auto-cast (Attack Speed drives weapon/strike skills; Haste drives spells)
    const hasteMul = 1 + this.haste;
    const atkMul = 1 + this.attackSpeed;
    for (const a of this.abilities) {
      let abSpeedBonus = 0;
      for (const hk of this.specHooks) {
        const ss = hk.standingStillBuff;
        if (ss && this.stillTime >= ss.delay && a.def.id === ss.abilityId) abSpeedBonus += ss.hasteBonus ?? 0;
      }
      a.cd -= dt * ((a.def.speedType === 'attack' ? atkMul : hasteMul) + abSpeedBonus);
      if (a.cd <= 0) {
        const mod = this.abilityModMap[a.def.id];
        const primaryScale = mod?.echoDelay && mod.echoScale ? mod.echoScale : 1;
        const dOrig = a.damage;
        if (primaryScale !== 1) a.damage = dOrig * primaryScale;
        const casted = this.cast(a);
        if (primaryScale !== 1) a.damage = dOrig;
        if (casted) {
          a.cd = a.cooldown;
          if (a.def.kind !== 'trail') {
            this.castFlash = 0.18;
            this.castPose = a.def.id;
          }
          const snd = CAST_SFX[a.def.kind];
          if (snd) this.sfxQueue.push(snd);
          if (mod?.echoDelay && mod.echoScale) {
            this.echoQueue.push({ delay: mod.echoDelay, ability: a, scale: mod.echoScale });
          }
          if (mod?.repeatDelay && mod.repeatScale) {
            this.echoQueue.push({ delay: mod.repeatDelay, ability: a, scale: mod.repeatScale });
          }
          this.applyNextCast(a);
          this.gainResource('cast', a.def);
          if (this.specSynergy) this.synTrigger('cast', undefined, a.def.id);
          let extraIdx = 0;
          for (const hk of this.specHooks) {
            const asc = hk.absorbShieldOnCast;
            if (asc && a.def.id === asc.abilityId && this.absorbShieldCastCd <= 0) {
              this.absorbShieldCastCd = asc.cooldown;
              this.absorbShield = Math.max(this.absorbShield, this.maxHp * asc.pctMaxHp);
            }
            const runNth = (nth: NthCastTrigger, counterVal: number) => {
              if (counterVal % nth.n !== 0) return;
              this.castProxy(nth.abilityId, nth.scale);
              if (nth.armorBreakSec || nth.stunSec) {
                for (const en of this.queryCopy(this.px, this.py, 150)) {
                  if (nth.armorBreakSec) en.armorBreak = Math.max(en.armorBreak, nth.armorBreakSec);
                  if (nth.stunSec) this.stunEnemy(en, nth.stunSec);
                }
              }
              if (this.specSynergy) this.synTrigger('nthCast');
            };
            const nth = hk.everyNthCast;
            if (nth && (!nth.tag || a.def.tags.includes(nth.tag)) && (!nth.speedType || a.def.speedType === nth.speedType) && (!nth.abilityMatch || a.def.id === nth.abilityMatch)) {
              runNth(nth, ++this.nthCastCount);
            }
            if (hk.extraEveryNthCasts) {
              for (const enth of hk.extraEveryNthCasts) {
                const idx = extraIdx++;
                const matches = (!enth.tag || a.def.tags.includes(enth.tag))
                  && (!enth.speedType || a.def.speedType === enth.speedType)
                  && (!enth.abilityMatch || a.def.id === enth.abilityMatch);
                if (matches) {
                  this.extraNthCounts[idx] = (this.extraNthCounts[idx] ?? 0) + 1;
                  runNth(enth, this.extraNthCounts[idx]);
                }
              }
            }
          }
          // Multi-Cast: chance to fire a bonus cast immediately (with optional chained Multi-Cast)
          if (a.def.kind !== 'trail' && this.multicast > 0 && this.rand() < this.multicast) {
            this.cast(a);
            if (this.specSynergy) this.synTrigger('multicast');
            let chainOpt: { factor: number; maxExtra: number } | undefined;
            for (const hk of this.specHooks) if (hk.chainedMulticast) chainOpt = hk.chainedMulticast;
            if (chainOpt && this.rand() < this.multicast * chainOpt.factor) {
              this.cast(a);
              if (this.specSynergy) this.synTrigger('multicast');
            }
          }
          // Ley-Conduit: every 4th cast fires again at 70%
          if (this.enhancers.has('leyConduit') && a.def.kind !== 'trail' && ++this.castCount % 4 === 0) {
            const d0 = a.damage;
            a.damage = d0 * 0.7;
            this.cast(a);
            a.damage = d0;
          }
        } else a.cd = 0.1;
      }
    }

    if (this.petDeathBuffTime > 0) this.petDeathBuffTime = Math.max(0, this.petDeathBuffTime - dt);
    if (this.burstTime <= 0) this.burstPierceAll = false;
    this.stepPets(dt);
    this.stepTraps(dt);
    this.stepEnemies(dt);
    this.collideSolids();
    this.stepShots(dt);
    this.stepZones(dt);
    this.stepGems(dt);
    this.stepChests();
    this.stepDiscovery(dt);
    this.stepSecrets(dt);
    this.stepLandmarks();
    this.stepCrates(dt);
    this.stepTrader();
    if (!this.echoSpawned && !this.wardenSpawned && this.echoConfig && this.time >= 180) {
      this.spawnSoulEcho();
    }
    this.flushBlasts();

    for (const f of this.fx) if (f.alive && (f.life -= dt) <= 0) f.alive = false;
    for (const t of this.texts) {
      if (!t.alive) continue;
      t.y -= 32 * dt;
      if ((t.life -= dt) <= 0) t.alive = false;
    }
    this.compact();
  }

  private stepEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.contactCd = Math.max(0, e.contactCd - dt);
      if (e.chill > 0) e.chill -= dt;
      if (e.armorBreak > 0) e.armorBreak -= dt;
      if (e.brandTime > 0) e.brandTime -= dt;
      if (e.markTime > 0) e.markTime -= dt;

      // damage over time, ticked twice a second
      if (e.burn > 0 || e.bleed > 0 || e.poison > 0) {
        e.dotTick -= dt;
        if (e.burn > 0) e.burn -= dt;
        if (e.bleed > 0) e.bleed -= dt;
        else e.bleedStacks = 0;
        if (e.poison > 0) e.poison -= dt;
        else e.poisonStacks = 0;
        if (e.dotTick <= 0) {
          e.dotTick = 0.5;
          const poisonDot = e.poison > 0 ? e.poisonDps * Math.max(1, e.poisonStacks) * (1 + (this.base.tagDamage.poison ?? 0)) : 0;
          const dot = ((e.burn > 0 ? e.burnDps : 0) + (e.bleed > 0 ? e.bleedDps * e.bleedStacks : 0) + poisonDot) * this.dotMul;
          if (dot > 0) this.hurtEnemy(e, dot * 0.5, false, false, false);
          if (!e.alive) continue;
        }
      }

      // knockback decays
      if (e.kx !== 0 || e.ky !== 0) {
        e.x += e.kx * dt;
        e.y += e.ky * dt;
        e.kx *= 0.85;
        e.ky *= 0.85;
        if (Math.abs(e.kx) + Math.abs(e.ky) < 4) e.kx = e.ky = 0;
      }

      if (e.freeze > 0) {
        e.freeze -= dt;
        continue;
      }
      if (e.stun > 0) {
        e.stun -= dt;
        continue;
      }

      const def = ENEMIES[e.kind];
      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      let nx = dx / dist;
      let ny = dy / dist;
      let speed = e.speed * (e.chill > 0 ? 0.5 : 1);
      let dir = 1;
      let strafe = 0;

      if (e.kind === 'stalker' && !e.elite) {
        if (e.aiCd > 0) e.aiCd -= dt;
        if (e.aiTime > 0) {
          e.aiTime -= dt;
          e.x += e.aiX * speed * 3.1 * dt;
          e.y += e.aiY * speed * 3.1 * dt;
          const ox = e.x - this.px;
          const oy = e.y - this.py;
          const min = e.radius + 12;
          const d2 = ox * ox + oy * oy;
          if (d2 < min * min) {
            const d = Math.sqrt(d2) || 1;
            e.x = this.px + (ox / d) * min;
            e.y = this.py + (oy / d) * min;
            if (e.contactCd <= 0) {
              e.contactCd = 0.45;
              this.hurtPlayer(def.contactDamage * e.dmgMul * 1.25, e);
            }
          }
          continue;
        } else if (e.aiTele > 0) {
          e.aiTele -= dt;
          speed = 0;
          if (e.aiTele <= 0) {
            e.aiTime = 0.22;
            e.aiCd = 3.2;
          }
        } else if (e.aiCd <= 0 && dist <= 180) {
          e.aiX = nx;
          e.aiY = ny;
          e.aiTele = 0.45;
          speed = 0;
          this.sfxQueue.push('telegraph');
          this.pushFx('line', e.x, e.y, 0, 0, 16, '#eb5757', 0.45, e.x + nx * 195, e.y + ny * 195);
        } else {
          // Predictive intercept toward player + 0.45s velocity lead
          const tx = this.px + this.pvx * 0.45;
          const ty = this.py + this.pvy * 0.45;
          const tdx = tx - e.x;
          const tdy = ty - e.y;
          const td = Math.sqrt(tdx * tdx + tdy * tdy) || 1;
          nx = tdx / td;
          ny = tdy / td;
        }
      } else if (e.kind === 'hexer') {
        if (e.aiTele > 0 && !e.elite) {
          e.aiTele -= dt;
          speed *= 0.25;
          if (e.aiTele <= 0) {
            const rdx = this.px - e.aiX;
            const rdy = this.py - e.aiY;
            if (rdx * rdx + rdy * rdy <= 54 * 54) {
              this.hurtPlayer((def.shotDamage ?? 10) * e.dmgMul, e);
            }
            this.pushFx('nova', e.aiX, e.aiY, 0, 0, 54, '#a676e0', 0.32);
          }
        }
        if (dist < 120) {
          dir = -1;
          strafe = 0.35;
        } else if (dist <= 265) {
          dir = 0;
          strafe = 0.72;
        } else {
          dir = 1;
          strafe = 0.25;
        }
        e.shotCd -= dt;
        if (e.shotCd <= 0 && dist < 420 && e.aiTele <= 0) {
          e.shotCd = def.shotCooldown ?? 2.8;
          if (!e.elite && dist <= 300) {
            e.aiX = this.px;
            e.aiY = this.py;
            e.aiTele = 0.85;
            this.sfxQueue.push('telegraph');
            this.pushFx('slam', e.aiX, e.aiY, 0, 0, 54, '#a676e0', 0.85);
          } else {
            this.fireShot('hex', e.x, e.y, nx, ny, 190, (def.shotDamage ?? 10) * e.dmgMul, 3, 0, false, 0.55);
          }
        }
      } else if (e.kind === 'warden') {
        speed = this.stepWarden(e, dt, speed);
      }
      if (e.elite) {
        speed = this.stepEliteKit(e, dt, speed);
        if (e.affix === 'molten') speed = this.stepMolten(e, dt, speed);
      }

      // separation
      let sx = 0;
      let sy = 0;
      // Inlined grid walk: calling query() here passed 3 floats per enemy
      // per step into a non-inlined call, and each one was boxed (garbage).
      {
        const ex = e.x;
        const ey = e.y;
        const cx0 = Math.floor((ex - 64) / CELL);
        const cx1 = Math.floor((ex + 64) / CELL);
        const cy0 = Math.floor((ey - 64) / CELL);
        const cy1 = Math.floor((ey + 64) / CELL);
        const cells = this.cells;
        for (let cx = cx0; cx <= cx1; cx++) {
          for (let cy = cy0; cy <= cy1; cy++) {
            const b = cells[(cx & GM) * GRID_H + (cy & GM)];
            for (let i = 0; i < b.length; i++) {
              const o = b[i];
              if (o === e || !o.alive) continue;
              const ox = ex - o.x;
              const oy = ey - o.y;
              const d2 = ox * ox + oy * oy;
              const min = e.radius + o.radius;
              if (d2 > 0.0001) {
                if (d2 < min * min) {
                  const d = Math.sqrt(d2);
                  const push = (min - d) / min;
                  sx += (ox / d) * push;
                  sy += (oy / d) * push;
                } else if (e.kind === 'thrall' && d2 < 2116) {
                  // Soft Boids separation so Thrall swarms fan into crescents
                  const f = Math.min(0.45, 14 / d2);
                  sx += ox * f;
                  sy += oy * f;
                }
              }
            }
          }
        }
      }
      const orbitSign = (e.id & 1) === 1 ? 1 : -1;
      const wantX = (nx * dir - ny * orbitSign * strafe) * speed + sx * 60;
      const wantY = (ny * dir + nx * orbitSign * strafe) * speed + sy * 60;
      e.x += wantX * dt;
      e.y += wantY * dt;
      // infinite map: stragglers left far behind come back in on the ring
      // ahead of the player instead of piling up off-screen
      {
        const fx = e.x - this.px;
        const fy = e.y - this.py;
        if (fx * fx + fy * fy > RECYCLE_DIST2 && !ENEMIES[e.kind].boss) {
          const ang = this.rand() * Math.PI * 2;
          const d = 330 + this.rand() * 120;
          e.x = this.px + Math.cos(ang) * d;
          e.y = this.py + Math.sin(ang) * d;
        }
      }

      // press against the player instead of stacking on top
      {
        const ox = e.x - this.px;
        const oy = e.y - this.py;
        const min = e.radius + 12;
        const d2 = ox * ox + oy * oy;
        if (d2 < min * min && this.dashTime <= 0) {
          const d = Math.sqrt(d2) || 1;
          e.x = this.px + (ox / d) * min;
          e.y = this.py + (oy / d) * min;
        }
      }

      if (dist < e.radius + 14 && e.contactCd <= 0) {
        e.contactCd = RUN.contactCooldown;
        this.hurtPlayer(def.contactDamage * e.dmgMul, e);
        if (e.elite && e.affix === 'vampiric') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (AFFIXES.vampiric.lifesteal ?? 0));
      }
    }
  }

  /** Chunk 7: Each 2:30 elite teaches one mechanic needed for The Warden. */
  private stepEliteKit(e: Enemy, dt: number, speed: number): number {
    if (e.eliteId === 'jailerKrag') {
      const k = ELITE_KITS.jailerKrag;
      if (e.kitTele > 0) {
        e.kitTele -= dt;
        if (e.kitTele <= 0) {
          const dx = this.px - e.kitX;
          const dy = this.py - e.kitY;
          if (dx * dx + dy * dy < k.radius * k.radius) this.hurtPlayer(k.damage * e.dmgMul, e);
          this.pushFx('nova', e.kitX, e.kitY, 0, 0, k.radius, '#e0a040', 0.3);
        }
        return speed * 0.25;
      }
      e.kitCd -= dt;
      if (e.kitCd <= 0) {
        e.kitCd = k.cooldown;
        e.kitTele = k.telegraph;
        e.kitX = this.px;
        e.kitY = this.py;
        this.pushFx('slam', e.kitX, e.kitY, 0, 0, k.radius, '#e0a040', k.telegraph);
      }
    } else if (e.eliteId === 'vexIronBound') {
      const k = ELITE_KITS.vexIronBound;
      if (e.kitMode === 1) {
        e.kitTele -= dt;
        e.x += e.kitX * k.dashSpeed * dt;
        e.y += e.kitY * k.dashSpeed * dt;
        const dx = this.px - e.x;
        const dy = this.py - e.y;
        const hr = e.radius + 12;
        if (dx * dx + dy * dy < hr * hr && e.contactCd <= 0) {
          e.contactCd = 0.6;
          this.hurtPlayer(k.damage * e.dmgMul, e);
        }
        if (e.kitTele <= 0) e.kitMode = 0;
        return 0;
      }
      if (e.kitTele > 0) {
        e.kitTele -= dt;
        if (e.kitTele <= 0) {
          const dx = e.kitX - e.x;
          const dy = e.kitY - e.y;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          e.kitX = dx / len;
          e.kitY = dy / len;
          e.kitMode = 1;
          e.kitTele = k.dashTime;
        }
        return 0;
      }
      e.kitCd -= dt;
      if (e.kitCd <= 0) {
        const dx = this.px - e.x;
        const dy = this.py - e.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        e.kitCd = k.cooldown;
        e.kitTele = k.telegraph;
        e.kitX = e.x + (dx / len) * k.length;
        e.kitY = e.y + (dy / len) * k.length;
        this.pushFx('line', e.x, e.y, 0, 0, k.width, '#7fb3d5', k.telegraph, e.kitX, e.kitY);
      }
    } else if (e.eliteId === 'pyreKeeperVane') {
      const k = ELITE_KITS.pyreKeeperVane;
      if (e.kitTele > 0) {
        e.kitTele -= dt;
        if (e.kitTele <= 0) {
          for (let i = 0; i < k.bolts; i++) {
            const ang = (i / k.bolts) * Math.PI * 2;
            this.fireShot('hex', e.x, e.y, Math.cos(ang), Math.sin(ang), k.speed, k.damage * e.dmgMul, 3, 0, false);
          }
          this.pushFx('nova', e.x, e.y, 0, 0, 75, '#ff7a2e', 0.3);
        }
        return speed * 0.2;
      }
      e.kitCd -= dt;
      if (e.kitCd <= 0) {
        e.kitCd = k.cooldown;
        e.kitTele = k.telegraph;
        this.pushFx('slam', e.x, e.y, 0, 0, 62, '#ff7a2e', k.telegraph);
      }
    }
    return speed;
  }

  /** Chunk 7: The Warden rotates Slam+Shockwave, Chain-Pull, and Barrage+Summons. */
  private stepWarden(e: Enemy, dt: number, speed: number): number {
    const enraged = e.hp < e.maxHp * 0.35;
    if (enraged) speed *= 1.45;
    const wp = WARDEN_PATTERNS;

    // Delayed outer shockwave ring from Pattern 0
    if (e.kitTele > 0) {
      e.kitTele -= dt;
      if (e.kitTele <= 0) {
        const ddx = this.px - e.kitX;
        const ddy = this.py - e.kitY;
        const d2 = ddx * ddx + ddy * ddy;
        if (d2 >= wp.ringInner * wp.ringInner && d2 <= wp.ringOuter * wp.ringOuter) {
          this.hurtPlayer(wp.ringDamage);
        }
        this.pushFx('nova', e.kitX, e.kitY, 0, 0, wp.ringOuter, '#ff6b4a', 0.35);
      }
    }

    if (e.telegraph > 0) {
      e.telegraph -= dt;
      if (e.telegraph <= 0) {
        if (e.kitMode === 0) {
          // Pattern 0: Earthshatter Slam + delayed outer shockwave ring
          const ddx = this.px - e.tx;
          const ddy = this.py - e.ty;
          if (ddx * ddx + ddy * ddy < wp.slamRadius * wp.slamRadius) {
            this.hurtPlayer(enraged ? wp.slamDamageEnraged : wp.slamDamage);
          }
          this.pushFx('nova', e.tx, e.ty, 0, 0, wp.slamRadius, '#eb5757', 0.3);
          e.kitTele = wp.ringDelay;
          e.kitX = e.tx;
          e.kitY = e.ty;
          this.pushFx('ringSlam', e.tx, e.ty, 0, wp.ringInner, wp.ringOuter, '#ff7a2e', wp.ringDelay);
        } else if (e.kitMode === 1) {
          // Pattern 1: Chain-Pull along line + close sweep
          const lx = e.tx - e.x;
          const ly = e.ty - e.y;
          const len2 = lx * lx + ly * ly || 1;
          const t = Math.max(0, Math.min(1, ((this.px - e.x) * lx + (this.py - e.y) * ly) / len2));
          const cx = e.x + lx * t;
          const cy = e.y + ly * t;
          const pdx = this.px - cx;
          const pdy = this.py - cy;
          const hitW = wp.pullWidth + 10;
          if (pdx * pdx + pdy * pdy <= hitW * hitW && this.invuln <= 0 && this.dashTime <= 0) {
            const dx = e.x - this.px;
            const dy = e.y - this.py;
            const d = Math.sqrt(dx * dx + dy * dy) || 1;
            const pull = Math.min(wp.pullDistance, Math.max(0, d - e.radius - 16));
            this.px = this.clampX(this.px + (dx / d) * pull);
            this.py = this.clampY(this.py + (dy / d) * pull);
          }
          const sdx = this.px - e.x;
          const sdy = this.py - e.y;
          if (sdx * sdx + sdy * sdy <= wp.pullSweepRadius * wp.pullSweepRadius) {
            this.hurtPlayer(wp.pullDamage);
          }
          this.pushFx('nova', e.x, e.y, 0, 0, wp.pullSweepRadius, '#eb5757', 0.3);
        } else {
          // Pattern 2: Prison Spike Barrage + Summons
          const count = enraged ? wp.volleyBoltsEnraged : wp.volleyBolts;
          for (let k = 0; k < count; k++) {
            const ang = (k / count) * Math.PI * 2 + (enraged ? 0.15 : 0);
            this.fireShot('hex', e.x, e.y, Math.cos(ang), Math.sin(ang), wp.volleySpeed, wp.volleyDamage, 3.2, 0, false);
          }
          this.pushFx('nova', e.x, e.y, 0, 0, 95, '#eb5757', 0.3);
          if (this.enemies.length < RUN.maxEnemies - 6) {
            for (let k = 0; k < 3; k++) {
              const [sx, sy] = this.spawnPoint();
              this.spawnEnemy('thrall', sx, sy);
            }
            if (enraged) {
              const [sx, sy] = this.spawnPoint();
              this.spawnEnemy('stalker', sx, sy);
            }
          }
        }
        e.kitMode = (e.kitMode + 1) % 3;
      }
      return 0;
    }

    e.attackCd -= dt;
    if (e.attackCd <= 0) {
      e.attackCd = enraged ? 2.4 : 3.4;
      e.telegraph = enraged ? 0.72 : 0.98;
      if (e.kitMode === 0) {
        e.tx = this.px;
        e.ty = this.py;
        this.pushFx('slam', e.tx, e.ty, 0, 0, wp.slamRadius, '#eb5757', e.telegraph);
      } else if (e.kitMode === 1) {
        const dx = this.px - e.x;
        const dy = this.py - e.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        e.tx = e.x + (dx / len) * wp.pullLength;
        e.ty = e.y + (dy / len) * wp.pullLength;
        this.pushFx('line', e.x, e.y, 0, 0, wp.pullWidth, '#eb5757', e.telegraph, e.tx, e.ty);
      } else {
        e.tx = e.x;
        e.ty = e.y;
        this.pushFx('slam', e.x, e.y, 0, 0, 88, '#a676e0', e.telegraph);
      }
    }
    return speed;
  }

  private explode(x: number, y: number, r: number, dmg: number, color: string, synergy: boolean, burnDps = 0, burnSec = 0): void {
    const hits = this.queryCopy(x, y, r);
    for (const e of hits) {
      if (burnDps > 0) this.burnEnemy(e, burnDps, burnSec);
      this.hurtEnemy(e, dmg, synergy);
    }
    this.pushFx('nova', x, y, 0, 0, r, color, 0.25);
    this.sfxQueue.push('boom');
  }

  private syncPets(): void {
    let baseCfg: { damageInherit: number; hpInherit: number; respawnSec: number; count: number } | null = null;
    for (const hk of this.specHooks) if (hk.petBaseConfig) baseCfg = hk.petBaseConfig;
    const ownedSummon = this.abilities.find((a) => a.def.kind === 'summon');
    if (!baseCfg && !ownedSummon) return;

    const mod = ownedSummon ? this.abilityModMap[ownedSummon.def.id] : undefined;
    const count = Math.max(1, (baseCfg?.count ?? 1) + (mod?.petCountAdd ?? 0));
    const dmgInh = Math.max(0.2, (mod?.petDamageInherit ?? baseCfg?.damageInherit ?? 0.6) + (mod?.petDamageInheritDelta ?? 0));
    const hpInh = mod?.petHpInherit ?? baseCfg?.hpInherit ?? 0.75;
    const scale = mod?.petScale ?? 1.0;

    // Preserve existing permanent pets up to count
    const perm = this.pets.filter((pt) => pt.tempLife <= 0);
    const temp = this.pets.filter((pt) => pt.tempLife > 0);
    while (perm.length < count) {
      const ang = (perm.length / count) * Math.PI * 2;
      const cDef = companionDef(this.companionRoster[perm.length % this.companionRoster.length]);
      const mhp = Math.max(20, this.maxHp * hpInh * cDef.hpMul);
      perm.push({
        x: this.px + Math.cos(ang) * 32,
        y: this.py + Math.sin(ang) * 32,
        hp: mhp,
        maxHp: mhp,
        radius: cDef.radius * scale,
        attackCd: 0.1,
        respawnTimer: 0,
        tempLife: 0,
        damageInherit: dmgInh * cDef.damageMul,
        hpInherit: hpInh * cDef.hpMul,
        scale,
        facing: 1,
        alive: true,
        companionId: cDef.id,
        spriteKey: cDef.spriteKey,
        attackAnim: 0,
        moving: false,
      });
    }
    for (let i = 0; i < count; i++) {
      const pt = perm[i];
      const cDef = companionDef(pt.companionId ?? this.companionRoster[i % this.companionRoster.length]);
      pt.companionId = cDef.id;
      pt.spriteKey = cDef.spriteKey;
      pt.damageInherit = dmgInh * cDef.damageMul;
      pt.hpInherit = hpInh * cDef.hpMul;
      pt.scale = scale;
      pt.radius = cDef.radius * scale;
      pt.maxHp = Math.max(20, this.maxHp * hpInh * cDef.hpMul);
      if (pt.hp > pt.maxHp) pt.hp = pt.maxHp;
    }
    this.pets = [...perm.slice(0, count), ...temp];
  }

  private commandPetsSlam(scale: number): void {
    const ownedSummon = this.abilities.find((a) => a.def.kind === 'summon');
    const baseDmg = ownedSummon ? ownedSummon.damage : 22;
    for (const pt of this.pets) {
      if (!pt.alive) continue;
      const target = this.nearestEnemy(pt.x, pt.y, 260);
      if (!target) continue;
      pt.x = target.x - Math.sign(target.x - pt.x || 1) * (target.radius + pt.radius);
      pt.y = target.y;
      const hitDmg = baseDmg * pt.damageInherit * scale;
      for (const e of this.queryCopy(pt.x, pt.y, 64)) {
        this.hurtEnemy(e, hitDmg);
      }
      this.pushFx('nova', pt.x, pt.y, 0, 0, 64, '#7ee695', 0.25);
    }
  }

  private stepPets(dt: number): void {
    if (this.pets.length === 0) return;
    const ownedSummon = this.abilities.find((a) => a.def.kind === 'summon');
    const mod = ownedSummon ? this.abilityModMap[ownedSummon.def.id] : undefined;
    const respawnSec = mod?.petRespawnSec ?? 12;
    const petSpeed = this.base.speed * (this.speedMul + this.burstStat('moveSpeed')) * 1.18;
    const biteDmgBase = ownedSummon ? ownedSummon.damage : 22;
    const biteCd = (ownedSummon ? ownedSummon.cooldown : 1.0) / (1 + this.haste);
    const applyBleed = this.specHooks.some((hk) => hk.petApplyBleed);

    let nextPets: Pet[] = [];
    for (const pt of this.pets) {
      if (pt.attackAnim && pt.attackAnim > 0) pt.attackAnim = Math.max(0, pt.attackAnim - dt);
      if (pt.tempLife > 0) {
        pt.tempLife -= dt;
        if (pt.tempLife <= 0) continue;
      }
      if (!pt.alive) {
        if (pt.tempLife > 0) continue;
        pt.respawnTimer -= dt;
        if (pt.respawnTimer <= 0) {
          pt.alive = true;
          pt.hp = pt.maxHp;
          pt.x = this.px + 28;
          pt.y = this.py;
        }
        nextPets.push(pt);
        continue;
      }

      // Hard 320u leash: if pet wanders too far from hero, drop target and return fast
      const leashDx = this.px - pt.x;
      const leashDy = this.py - pt.y;
      const leashDist = Math.hypot(leashDx, leashDy);
      if (leashDist > 320) {
        pt.x += (leashDx / leashDist) * petSpeed * 1.5 * dt;
        pt.y += (leashDy / leashDist) * petSpeed * 1.5 * dt;
        if (leashDx !== 0) pt.facing = leashDx > 0 ? 1 : -1;
        pt.attackCd = Math.max(0, pt.attackCd - dt);
        nextPets.push(pt);
        continue;
      }

      // Utility-based target selection (boss/elite/hexer preferred over distant thralls)
      const nearList = this.query(this.px, this.py, 320);
      let best: Enemy | null = null;
      let bestScore = -1e9;
      for (const e of nearList) {
        if (!e.alive) continue;
        const d = Math.hypot(e.x - pt.x, e.y - pt.y);
        const tierW = e.boss ? 10 : e.elite ? 5 : e.kind === 'hexer' ? 3 : 1;
        const sc = tierW * 40 - d * 0.35;
        if (sc > bestScore) {
          bestScore = sc;
          best = e;
        }
      }

      if (best) {
        const dx = best.x - pt.x;
        const dy = best.y - pt.y;
        const d = Math.hypot(dx, dy) || 1;
        if (dx !== 0) pt.facing = dx > 0 ? 1 : -1;
        const reach = pt.radius + best.radius + 14;
        if (d > reach) {
          pt.x += (dx / d) * petSpeed * dt;
          pt.y += (dy / d) * petSpeed * dt;
        } else if (pt.attackCd <= 0) {
          pt.attackCd = biteCd * companionDef(pt.companionId).attackCdMul;
          pt.attackAnim = 0.34;
          const markMul = this.synergies.has('alphaPredator') && best.markTime > 0 ? 1.3 : 1;
          const prevCrit = this.critProcCd;
          const prevSrc = this.curSrc;
          this.curSrc = ownedSummon?.def.id ?? 'companionHound';
          this.hurtEnemy(best, biteDmgBase * pt.damageInherit * markMul);
          if (applyBleed) this.bleedEnemy(best, Math.max(4, biteDmgBase * pt.damageInherit * 0.4), 3);
          if (this.synergies.has('alphaPredator') && this.critProcCd > prevCrit) {
            this.castProxy('aimedShot', 0.8);
          }
          this.curSrc = prevSrc;
          this.pushFx('arc', pt.x, pt.y, Math.atan2(dy, dx), 0.7, 34 * pt.scale, '#7ee695', 0.14);
        }
      } else {
        // Follow behind hero relative to facing, offset slightly down so sprites don't stack
        const fx = Math.abs(this.faceX) > 0.2 ? Math.sign(this.faceX) : 1;
        const tx = this.px - fx * 30;
        const ty = this.py + 8;
        const dx = tx - pt.x;
        const dy = ty - pt.y;
        const d = Math.hypot(dx, dy);
        if (d > 6) {
          pt.x += (dx / d) * petSpeed * dt;
          pt.y += (dy / d) * petSpeed * dt;
        }
        // Keep pet at least 22u from hero center
        const hx = pt.x - this.px;
        const hy = pt.y - this.py;
        const hd = Math.hypot(hx, hy);
        if (hd > 0.01 && hd < 22) {
          pt.x = this.px + (hx / hd) * 22;
          pt.y = this.py + (hy / hd) * 22;
        }
      }

      pt.attackCd = Math.max(0, pt.attackCd - dt);

      // Enemies touching pet can damage it (uses player armorDr)
      for (const e of this.query(pt.x, pt.y, pt.radius + 18)) {
        if (!e.alive || e.stun > 0 || e.freeze > 0) continue;
        const dx = e.x - pt.x;
        const dy = e.y - pt.y;
        const minR = e.radius + pt.radius;
        if (dx * dx + dy * dy < minR * minR && e.contactCd <= 0) {
          e.contactCd = 0.85;
          const def = ENEMIES[e.kind];
          pt.hp -= def.contactDamage * e.dmgMul * (1 - this.base.armorDr);
          if (pt.hp <= 0) {
            pt.hp = 0;
            pt.alive = false;
            pt.respawnTimer = respawnSec;
            for (const hk of this.specHooks) {
              if (hk.onPetDeathDamageBuff) {
                this.petDeathBuffBonus = Math.max(this.petDeathBuffBonus, hk.onPetDeathDamageBuff.bonus);
                this.petDeathBuffTime = Math.max(this.petDeathBuffTime, hk.onPetDeathDamageBuff.duration);
              }
            }
            break;
          }
        }
      }
      nextPets.push(pt);
    }
    this.pets = nextPets;
  }

  private placeTrap(x: number, y: number, dmg?: number, rad?: number, armSec?: number, srcId = 'snareTrap'): void {
    if (this.traps.length >= 24) this.traps.shift();
    const owned = this.abilities.find((a) => a.def.id === srcId);
    const mod = this.abilityModMap[srcId];
    const baseDmg = dmg ?? owned?.damage ?? 26;
    const baseRad = rad ?? owned?.radius ?? 70;
    const arm = (armSec ?? 0.6) * (mod?.trapArmMul ?? 1);
    let stunSec = 0;
    for (const hk of this.specHooks) if (hk.trapStunSec) stunSec = Math.max(stunSec, hk.trapStunSec);
    this.traps.push({
      x: this.clampX(x),
      y: this.clampY(y),
      armTimer: Math.max(0.08, arm),
      radius: baseRad,
      damage: baseDmg,
      stunSec,
      slowPct: mod?.trapSlow ?? 0,
      slowSec: mod?.trapSlowSec ?? 0,
      life: 18,
      armed: false,
      color: ABILITIES[srcId]?.color ?? '#e6b84c',
    });
  }

  private detonateTrap(t: Trap, linkDepth = 0): void {
    t.life = 0;
    const chainMult = 1 + linkDepth * 0.30;
    const dmg = t.damage * chainMult;
    const prevSrc = this.curSrc;
    this.curSrc = 'snareTrap';
    for (const e of this.queryCopy(t.x, t.y, t.radius)) {
      if (t.stunSec > 0) this.stunEnemy(e, t.stunSec);
      if (t.slowSec > 0) this.chillEnemy(e, t.slowSec);
      this.hurtEnemy(e, dmg);
    }
    this.curSrc = prevSrc;
    if (this.synergies.has('explosiveSnare')) {
      this.explode(t.x, t.y, t.radius * 0.9, dmg * 0.65, '#ff8a3d', true, dmg * 0.25, 2.5);
    }
    for (const hk of this.specHooks) {
      if (hk.trapBurnGround) {
        this.addZone('pyre', t.x, t.y, t.radius * 0.75, dmg * hk.trapBurnGround.scale, hk.trapBurnGround.duration);
      }
    }
    this.pushFx('nova', t.x, t.y, 0, 0, t.radius, t.color, 0.3);
    this.sfxQueue.push('boom');

    // Chain Detonation capstone
    for (const hk of this.specHooks) {
      if (!hk.trapChain) continue;
      for (const other of this.traps) {
        if (other.life <= 0 || !other.armed) continue;
        if (Math.hypot(other.x - t.x, other.y - t.y) <= hk.trapChain.range) {
          this.detonateTrap(other, linkDepth + 1);
        }
      }
    }
  }

  private stepTraps(dt: number): void {
    if (this.traps.length === 0) return;
    let n = 0;
    for (const t of this.traps) {
      t.life -= dt;
      if (t.life <= 0) continue;
      if (!t.armed) {
        t.armTimer -= dt;
        if (t.armTimer <= 0) t.armed = true;
      } else {
        const near = this.query(t.x, t.y, t.radius * 0.65);
        if (near.length > 0) {
          this.detonateTrap(t, 0);
          continue;
        }
      }
      this.traps[n++] = t;
    }
    this.traps.length = n;
  }

  private stepShots(dt: number): void {
    for (const s of this.shots) {
      if (!s.alive) continue;
      if (s.windup > 0) {
        s.windup -= dt;
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      const ox = s.x - this.px;
      const oy = s.y - this.py;
      const out = ox * ox + oy * oy > RECYCLE_DIST2;
      if (s.life <= 0 || out) {
        if (s.kind === 'orb' && this.synergies.has('glacialSingularity')) {
          const hits = this.queryCopy(s.x, s.y, 110);
          for (const e of hits) {
            this.freezeEnemy(e, 0.6);
            this.hurtEnemy(e, s.damage * 3, true);
          }
          this.pushFx('nova', s.x, s.y, 0, 0, 110, '#8fe3ff', 0.35);
        }
        s.alive = false;
        continue;
      }
      if (!s.friendly) {
        const dx = s.x - this.px;
        const dy = s.y - this.py;
        if (dx * dx + dy * dy < 14 * 14) {
          this.hurtPlayer(s.damage);
          s.alive = false;
        }
        continue;
      }

      if (s.kind === 'orb') {
        this.stepOrb(s, dt);
        continue;
      }

      const hits = this.query(s.x, s.y, s.kind === 'fireball' ? 10 : 8);
      let target: Enemy | null = null;
      for (let i = 0; i < hits.length; i++) {
        if (hits[i].id !== s.hitMask) {
          target = hits[i];
          break;
        }
      }
      if (!target) continue;
      s.hitMask = target.id;
      this.emitVfx(s.src, 'hit', target.x, target.y, Math.atan2(s.vy, s.vx), 0);

      if (s.kind === 'fireball') {
        const chilled = target.chill > 0 || target.freeze > 0;
        const tx = target.x;
        const ty = target.y;
        this.hurtEnemy(target, s.damage);
        this.explode(tx, ty, s.radius, s.damage * 0.6, '#f27a2e', false, s.damage * 0.3, s.aux);
        if (chilled && this.synergies.has('thermalShock')) this.explode(tx, ty, s.radius * 1.8, s.damage, '#ff9ee0', true);
        s.alive = false;
        continue;
      }

      if (s.kind === 'lance') {
        const chilled = target.chill > 0 || target.freeze > 0;
        this.hurtEnemy(target, s.damage, false, chilled);
        if (s.src === 'serpentSting') this.poisonEnemy(target, s.damage * 0.45, s.aux || 4);
      } else {
        if (s.src === 'multiShot' && this.synergies.has('venomousVolley')) this.poisonEnemy(target, s.damage * 0.45, 4);
        this.hurtEnemy(target, s.damage);
        if (s.kind === 'axe' && this.synergies.has('thunderAxes')) {
          const tx = target.x;
          const ty = target.y;
          const burst = this.queryCopy(tx, ty, 56);
          for (const e of burst) {
            if (e === target) continue;
            this.chillEnemy(e, 1);
            this.hurtEnemy(e, s.damage * 0.5, true);
          }
          this.pushFx('nova', tx, ty, 0, 0, 56, '#9fdcff', 0.2);
        }
      }
      if (s.pierce <= 0) s.alive = false;
      else s.pierce--;
    }
  }

  private stepOrb(s: Shot, dt: number): void {
    // pull chilled foes in (Glacial Singularity)
    if (this.synergies.has('glacialSingularity')) {
      const pull = this.query(s.x, s.y, 130);
      for (const e of pull) {
        if (e.boss || e.elite || e.chill <= 0) continue;
        const dx = s.x - e.x;
        const dy = s.y - e.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        e.x += (dx / d) * 70 * dt;
        e.y += (dy / d) * 70 * dt;
      }
    }
    s.aux -= dt;
    if (s.aux <= 0) {
      s.aux = 0.35;
      const zap = this.queryCopy(s.x, s.y, s.radius);
      let n = 0;
      for (const e of zap) {
        if (n++ >= 3) break;
        this.pushFx('bolt', s.x, s.y, 0, 0, 0, s.src === 'judgment' ? '#fff2c2' : '#b37dff', 0.12, e.x, e.y);
        if (n === 1) this.emitVfx(s.src, 'hit', e.x, e.y, 0, 0);
        this.hurtEnemy(e, s.damage, false, false, n === 1);
      }
    }
    if (this.synergies.has('arcaneMeteor')) {
      s.aux2 -= dt;
      if (s.aux2 <= 0) {
        s.aux2 = 0.7;
        const t = this.nearestEnemy(s.x, s.y, 150);
        if (t) this.explode(t.x, t.y, 60, s.damage * 3, '#ff7a33', true, s.damage, 2);
      }
    }
  }

  private stepZones(dt: number): void {
    for (const z of this.zones) {
      if (!z.alive) continue;
      z.life -= dt;
      if (z.life <= 0) {
        z.alive = false;
        continue;
      }
      z.tick -= dt;
      if (z.tick > 0) continue;
      z.tick = 0.4;
      const hits = this.queryCopy(z.x, z.y, z.radius);
      for (const e of hits) {
        this.chillEnemy(e, z.kind === 'snare' ? 0.8 : 0.5);
        if (z.kind === 'snare' && !e.boss && !e.elite) {
          const dx = z.x - e.x;
          const dy = z.y - e.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          e.x += (dx / d) * 28;
          e.y += (dy / d) * 28;
        }
        if (z.kind === 'hallowed') {
          for (const hk of this.specHooks) {
            const gd = hk.groundDebuff;
            if (gd && gd.abilityId === 'hallowedGround') {
              e.brandTime = Math.max(e.brandTime, gd.dur);
              e.brandBonus = Math.max(e.brandBonus, gd.damageTakenBonus);
            }
          }
        }
        this.hurtEnemy(e, z.dps * 0.4, false, false, false);
      }
    }
  }

  private flushBlasts(): void {
    if (this.blasts.length === 0) return;
    // swap buffers instead of allocating a new array
    const list = this.blasts;
    this.blasts = this.blastsSpare;
    this.blastsSpare = list;
    for (let i = 0; i < list.length; i += 3) {
      const x = list[i];
      const y = list[i + 1];
      const v = list[i + 2];
      if (v < 0) {
        // Iron Bastion mini Thunder Clap
        const hits = this.queryCopy(x, y, 90);
        for (const e of hits) {
          this.chillEnemy(e, 1.2);
          this.hurtEnemy(e, -v);
        }
        this.pushFx('nova', x, y, 0, 0, 90, '#73ccff', 0.3);
      } else this.explode(x, y, 60, v, '#ff8a3d', false);
    }
    list.length = 0;
  }

  private stepGems(dt: number): void {
    const magnet = RUN.baseMagnet * this.magnetMul * this.base.pullMul * (this.magnetTime > 0 ? 2 : 1);
    for (const g of this.gems) {
      if (!g.alive) continue;
      const dx = this.px - g.x;
      const dy = this.py - g.y;
      const d2 = dx * dx + dy * dy;
      if (!g.pulled && d2 < magnet * magnet) g.pulled = true;
      if (g.pulled) {
        const d = Math.sqrt(d2) || 1;
        const v = 260 + Math.max(0, 420 - d);
        g.x += (dx / d) * v * dt;
        g.y += (dy / d) * v * dt;
        if (d < 14) {
          g.alive = false;
          this.sfxQueue.push('xp');
          this.gainXp(g.value);
        }
      }
    }
  }

  private compact(): void {
    compactInto(this.enemies, this.enemyPool);
    compactInto(this.gems, this.gemPool);
    compactInto(this.shots, this.shotPool);
    compactInto(this.zones, this.zonePool);
    compactInto(this.fx, this.fxPool);
    compactInto(this.texts, this.textPool);
  }
}

function compactInto<T extends { alive: boolean }>(list: T[], pool: T[]): void {
  let w = 0;
  for (let r = 0; r < list.length; r++) {
    const it = list[r];
    if (it.alive) list[w++] = it;
    else pool.push(it);
  }
  list.length = w;
}
