import { getSpec, nextSpecId } from '../data/catalog';
import type {
  AbilityData,
  AnimState,
  ChamberMarkerDef,
  ChamberPlatformDef,
  CombatRecapHit,
  DamageEvent,
  DamageNumberKind,
  DamageNumberSnapshot,
  DamageZoneSnapshot,
  DeathRecapData,
  DpsMetrics,
  EnemyBehavior,
  EnemyDebuffSummary,
  EnemySnapshot,
  EnemyTemplateDef,
  EnemyTier,
  FastHudTelemetry,
  HudState,
  ItemInstance,
  LootPickupSnapshot,
  LootSlot,
  OverrideStore,
  PlayerSnapshot,
  ProjectileSnapshot,
  RenderSnapshot,
  SavePayloadV1,
  SettingsState,
  SimEvent,
  SpecDefinition,
  SpellBreakdownEntry,
  SpellDef,
  StatBlockData,
  StatModifierEntry,
  ToastEntry,
  TuningEntry,
  VfxBurstSnapshot,
} from '../types/game';
import {
  createAnimState,
  playAbilityAnim,
  playAutoAttackAnim,
  playShootAnim,
  releaseCastAnim,
  setCastProgressAnim,
  startCastAnim,
  stepAnim,
} from './animator';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  armorMitigation,
  clamp,
  computeRunSpeed,
  CRIT_MULTIPLIER,
  effectiveAps,
  effectiveCooldown,
  effectiveCritChance,
  effectiveGcd,
  effectiveTime,
  isOnScreen,
  lerp,
  moveToward,
  rollHit,
  rollRange,
  TILE,
  VIEW_WIDTH,
} from './combatMath';
import {
  createItemInstanceFromTemplate,
  formatItemBonusText,
  RARITY_MULTIPLIER,
  rarityColor,
  rollGear,
  rollGold,
  SLOT_ORDER,
} from './loot';
import {
  AspectRegistry,
  BaseItemRegistry,
  ChamberRegistry,
  cloneOverrides,
  countActiveOverrides,
  createEmptyOverrides,
  EffectRegistry,
  EnemyRegistry,
  ItemRegistry,
  resolveEffect,
  resolveEnemy,
  resolveItemInstance,
  resolveSpell,
  resolveSpellId,
  SpellRegistry,
  spellToAbilityData,
} from './registry';
import { SeededRng } from './rng';
import { applyStatPipeline } from './statPipeline';

export type PlatformDef = ChamberPlatformDef;
export type SpawnMarkerDef = ChamberMarkerDef;

const DEFAULT_CHAMBER = ChamberRegistry.vestibule;
export const GROUND_Y = DEFAULT_CHAMBER.groundY;
export const WALL_LEFT_X = DEFAULT_CHAMBER.wallLeftX;
export const WALL_RIGHT_X = DEFAULT_CHAMBER.wallRightX;
export const PLATFORMS: PlatformDef[] = DEFAULT_CHAMBER.platforms.map((p) => ({ ...p }));
export const SPAWN_MARKERS: SpawnMarkerDef[] = DEFAULT_CHAMBER.spawnMarkers.map((m) => ({ ...m }));

export const FIXED_DT = 1 / 60;
export const PLAYER_HALF_W = 18;
export const ENEMY_HALF_W = 17;

const SLOT_COUNT = 6;
const GCD_BASE = 1.5;
const OUT_OF_COMBAT_TIME = 5.0;
const RESPAWN_TIME = 15.0;
const JUMP_BUFFER_TIME = 0.1;
const COYOTE_TIME = 0.1;
const DROP_THROUGH_TIME = 0.2;
const DROP_NUDGE = 2.0;
const PAD_ACCEL = 6000.0;
const PAD_FRICTION = 6000.0;
const KEYBOARD_ACCEL = 4000.0;
const KEYBOARD_FRICTION = 4000.0;

const ENEMY_GRAVITY = 1900.0;
const MAX_JUMP_HEIGHT = 160.0;
const ENEMY_ACCEL = 1600.0;
const HOP_BOOST = 1.6;
const CLIMB_REACH = 146.0;
const HOP_FAILS_BEFORE_REST = 2;

const SCHOOL_HEX: Record<string, string> = {
  Physical: '#d9dbe6',
  Fire: '#f27a2e',
  Frost: '#6bb8eb',
  Shadow: '#9e6bd1',
  Holy: '#f0db85',
  Arcane: '#9e85f2',
};

const VFX_SCHOOL_HEX: Record<string, string> = {
  physical: '#ffdbb3',
  fire: '#ff7a33',
  frost: '#73ccff',
  shadow: '#b37dff',
  holy: '#fff09e',
  arcane: '#9e85f2',
};

function schoolHex(school: string): string {
  return SCHOOL_HEX[school] ?? '#d9dbe6';
}

function vfxHex(school: string): string {
  return VFX_SCHOOL_HEX[school.toLowerCase()] ?? '#ffdbb3';
}

export interface InputState {
  controlAxisX: number;
  controlActive: boolean;
  controlDigital: boolean;
  controlJumpHeld: boolean;
  keyboardLeft: boolean;
  keyboardRight: boolean;
  keyboardJumpHeld: boolean;
  keyboardDownHeld: boolean;
  buttonJumpHeld: boolean;
}

export type PlayerIntent =
  | { type: 'activate_slot'; slot: number; targetId?: string | null }
  | { type: 'activate_ult'; targetId?: string | null }
  | { type: 'set_spec'; specId: string }
  | { type: 'cycle_spec' }
  | { type: 'equip_item'; itemId: string }
  | { type: 'unequip_slot'; slot: LootSlot }
  | { type: 'toggle_auto_target' }
  | { type: 'set_gear_tier'; tier: number };

interface ActivePlayerEffect {
  effectId: string;
  name: string;
  until: number; // Infinity for toggles
  color: string;
  statModifiers?: Record<string, { mode: 'add' | 'mul'; value: number }>;
  damageTakenMult?: number;
  guardPose?: boolean;
  isToggle?: boolean;
  drainPctMaxHpPerSec?: number;
  autoOffBelowHpPct?: number;
}

interface ActiveEnemyDot {
  effectId: string;
  sourceId: string;
  tickInterval: number;
  tickLeft: number;
  remaining: number;
  damageMin: number;
  damageMax: number;
  school: string;
}

interface PlayerState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onFloor: boolean;
  spawnX: number;
  spawnY: number;
  jumpPressed: boolean;
  dropPressed: boolean;
  dropLatch: boolean;
  dropTimer: number;
  coyote: number;
  jumpBuffer: number;
  jumping: boolean;
  movementLocked: boolean;
  dropThroughActive: boolean;
  dashLeft: number;
  dashSpeed: number;
  anim: AnimState;

  spec: SpecDefinition;
  level: number;
  baseStats: StatBlockData;
  stats: StatBlockData;
  godMode: boolean;
  autoTarget: boolean;
  gearTier: number;
  hp: number;
  resource: number;
  charges: number;
  cooldowns: number[];
  ultCooldown: number;
  gcdLeft: number;
  gcdTotal: number;
  combatTimer: number;
  hpPotionCharges: number;
  hpPotionCd: number;
  resPotionCharges: number;
  resPotionCd: number;

  castAbility: AbilityData | null;
  castSlotIndex: number; // -1 for ult
  castLeft: number;
  castTotal: number;

  activeEffects: Record<string, ActivePlayerEffect>;
  activeToggles: Set<string>;
  procIcdUntil: Record<string, number>;
  absorb: number;
  absorbMax: number;
  absorbUntil: number;
  absorbVisualStyle: 'frost_bubble' | 'arcane_ward' | null;
  guaranteedCritUntil: number;
  dead: boolean;
  respawnLeft: number;
  lowHpWarned: boolean;

  chargeCount: Record<string, number>;
  chargeTimer: Record<string, number>;
  readyFlash: number;
  fullPulse: number;
  trailVfxAccum: number;

  weaponName: string;
  weaponKind: 'sword' | 'staff' | 'dagger' | 'bow' | 'greatsword';
  weaponHasShield: boolean;
  weaponHoldAngleDeg: number;
  weaponGripOffset: [number, number];
  weaponVisualScale: number;
  weaponDamageMin: number;
  weaponDamageMax: number;
  weaponAps: number;
  weaponRangeTiles: number;
  weaponSchool: string;
  weaponIsRanged: boolean;
  swingTimer: number;
  swingTotal: number;

  bag: ItemInstance[];
  equipped: Partial<Record<LootSlot, ItemInstance>>;
  gold: number;
}

interface InternalEnemy {
  id: string;
  archetypeId: string;
  kind: 'dummy' | 'melee' | 'ranged' | 'archer' | 'brute' | 'imp';
  behavior: EnemyBehavior;
  name: string;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  onFloor: boolean;
  facing: 1 | -1;
  spawnX: number;
  spawnY: number;
  homeX: number;
  hp: number;
  maxHp: number;
  armor: number;
  moveSpeed: number;
  aggroRange: number;
  attackRange: number;
  spellId: string;
  castTime: number;
  attackInterval: number;
  aggroNotice: number;
  respawnTime: number;
  keepMin: number;
  keepMax: number;
  patrolRange: number;
  patrolSpeed: number;
  patrolDir: 1 | -1;
  hopRestTime: number;
  prefersLedge: boolean;
  dead: boolean;
  respawnLeft: number;
  castLeft: number;
  castTotal: number;
  castLabel: string;
  attackWait: number;
  noticeLeft: number;
  spotted: boolean;
  aggroed: boolean;
  lastCombatAt: number;
  flash: number;
  dropLeft: number;
  isElite: boolean;
  dropsLoot: boolean;
  gearSpec: string;
  bodyTint: string;
  scale: number;
  hopDir: number;
  hopWait: number;
  hopRest: number;
  hopFails: number;
  hopAirborne: boolean;
  hopLeftGround: boolean;
  hopStartY: number;
  slows: { effectId: string; amount: number; until: number }[];
  dots: ActiveEnemyDot[];
  anim: AnimState;
}

interface InternalProjectile {
  id: string;
  sourceId: string;
  spellId: string;
  spellName: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  speed: number;
  damage: number;
  crit: boolean;
  school: string;
  color: string;
  radius: number;
  lifetime: number;
  age: number;
  hostile: boolean;
  sourceLevel?: number;
  heavyImpact: boolean;
  knockbackPx: number;
  targetEffectIds: string[];
}

interface InternalZone {
  id: string;
  sourceId: string;
  spellId: string;
  spellName: string;
  x: number;
  y: number;
  radius: number;
  duration: number;
  tickInterval: number;
  damageMin: number;
  damageMax: number;
  school: string;
  color: string;
  age: number;
  tick: number;
  pulse: number;
}

interface InternalLoot {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  restY: number;
  age: number;
  magnetized: boolean;
  item: ItemInstance | null;
  gold: number;
}

interface InternalDmgNum {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  crit: boolean;
  kind: DamageNumberKind;
  age: number;
}

interface InternalVfx {
  id: string;
  kind: 'impact' | 'slash' | 'cast' | 'trail' | 'shockwave';
  x: number;
  y: number;
  color: string;
  facing: 1 | -1;
  age: number;
  duration: number;
  radius?: number;
}

interface DpsSample {
  time: number;
  amount: number;
}

export class GameSimulation {
  public settings: SettingsState;
  public input: InputState = {
    controlAxisX: 0,
    controlActive: false,
    controlDigital: false,
    controlJumpHeld: false,
    keyboardLeft: false,
    keyboardRight: false,
    keyboardJumpHeld: false,
    keyboardDownHeld: false,
    buttonJumpHeld: false,
  };

  public players = new Map<string, PlayerState>();
  public localPlayerId = 'player_1';
  public overrides: OverrideStore = createEmptyOverrides();
  public tick = 0;

  // Physics constants (tunable via overrides or properties)
  public baseRunSpeed = 288;
  public gravity = 1900;
  public jumpVelocity = -740;
  public jumpCutMinHeight = 0.6;
  public godModeBonusSlows: number[] = [];

  // World entities
  public enemies: InternalEnemy[] = [];
  public projectiles: InternalProjectile[] = [];
  public zones: InternalZone[] = [];
  public pickups: InternalLoot[] = [];
  public damageNumbers: InternalDmgNum[] = [];
  public vfxBursts: InternalVfx[] = [];
  public maxAlive = 14;

  // Deterministic RNGs (worldRng affects gameplay/loot; cosmeticRng affects shake/scatter)
  public worldRng: SeededRng;
  public cosmeticRng: SeededRng;

  // Camera & Feedback
  public cameraX = 360;
  private shakeAmp = 0;
  private shakeSpan = 0;
  private shakeLeft = 0;
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;
  private shakeRot = 0;
  private hitStopTicks = 0;

  private pendingCharge: {
    left: number;
    spell: SpellDef;
    targetId: string | null;
    landingX: number;
    landingY: number;
  } | null = null;

  private clock = 0;
  private accumulator = 0;
  private intentQueue: PlayerIntent[] = [];
  private simEvents: SimEvent[] = [];

  // Toast & Combat Feedback
  private toastText: string | null = null;
  private toastTimer = 0;
  private toastNonce = 0;
  private toastQueue: (ToastEntry & { age: number })[] = [];
  private selectedTargetId: string | null = null;
  private recentCombatHits: CombatRecapHit[] = [];
  private deathRecap: DeathRecapData | null = null;
  private lastLifeStartedAt = 0;
  private customLoadouts: Record<string, string[]> = {};

  // Telemetry & DPS Meter
  private dpsWindow: DpsSample[] = [];
  private combatStartedAt: number | null = null;
  private lastDamageAt = -999;
  private totalDamageDealt = 0;
  private peakDps = 0;
  private castsStarted = 0;
  private castsCompleted = 0;
  private castsInterrupted = 0;
  private spellBreakdown = new Map<string, SpellBreakdownEntry>();

  // Tuning / Counters & Pooled Telemetry Caches
  private tuningDefaults: Record<string, number> = {};
  private markerIndex = 0;
  private nextEntityId = 1;
  private nextItemSeq = 1;
  private onSettingsRuntimeChange?: (patch: Partial<SettingsState>) => void;
  private onSaveDirty?: () => void;

  private readonly emptyDebuffs: EnemyDebuffSummary[] = [];
  private fastTelemetryCache: FastHudTelemetry = {
    hp: 340,
    maxHp: 340,
    absorbRemaining: 0,
    resource: 35,
    resourceMax: 100,
    rollingDps: 0,
    peakDps: 0,
    isCasting: false,
    castProgress: 0,
    swingFrac: 0,
    hpPotionCdFrac: 0,
    resPotionCdFrac: 0,
    cooldownFracs: [0, 0, 0, 0, 0, 0],
    cooldownsLeft: [0, 0, 0, 0, 0, 0],
    ultCooldownFrac: 0,
    ultCooldownLeft: 0,
    readyFlashSlots: [0, 0, 0, 0, 0, 0],
    playerReadyFlash: 0,
  };
  private renderSnapCache: RenderSnapshot = {
    player: {
      x: 0,
      y: 0,
      facing: 1,
      specId: 'guardian',
      gearTier: 1,
      weaponKind: 'sword',
      weaponHasShield: true,
      dead: false,
      hurtFlash: 0,
      anim: createAnimState(),
      isCasting: false,
      castProgress: 0,
      charges: 0,
      chargesMax: 3,
      aspectPointColor: '#e8b44a',
      resource: 35,
      resourceMax: 100,
      readyFlash: 0,
      fullPulse: 0,
      absorbRemaining: 0,
      absorbMax: 0,
      absorbVisualStyle: null,
      blazingTrailActive: false,
    },
    selectedTargetId: null,
    cameraX: 0,
    shakeOffsetX: 0,
    shakeOffsetY: 0,
    shakeRot: 0,
    enemies: [],
    projectiles: [],
    zones: [],
    pickups: [],
    damageNumbers: [],
    vfxBursts: [],
  };

  constructor(
    settings: SettingsState,
    onSettingsRuntimeChange?: (patch: Partial<SettingsState>) => void,
    seed = 0x5f3759df,
  ) {
    this.settings = { ...settings };
    this.baseRunSpeed = settings.run_speed;
    this.onSettingsRuntimeChange = onSettingsRuntimeChange;
    this.worldRng = new SeededRng(seed);
    this.cosmeticRng = new SeededRng((seed ^ 0x9e3779b9) >>> 0);

    const spec = getSpec('guardian', this.overrides)!;
    const p1: PlayerState = {
      id: this.localPlayerId,
      x: 200,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: 1,
      onFloor: true,
      spawnX: 200,
      spawnY: GROUND_Y,
      jumpPressed: false,
      dropPressed: false,
      dropLatch: false,
      dropTimer: 0,
      coyote: 0,
      jumpBuffer: 0,
      jumping: false,
      movementLocked: false,
      dropThroughActive: false,
      dashLeft: 0,
      dashSpeed: 0,
      anim: createAnimState(),
      spec,
      level: 1,
      baseStats: { ...spec.stats },
      stats: { ...spec.stats },
      godMode: false,
      autoTarget: true,
      gearTier: 1,
      hp: spec.stats.max_hp,
      resource: spec.resource.start,
      charges: 0,
      cooldowns: new Array(SLOT_COUNT).fill(0),
      ultCooldown: 0,
      gcdLeft: 0,
      gcdTotal: GCD_BASE,
      combatTimer: 0,
      hpPotionCharges: 3,
      hpPotionCd: 0,
      resPotionCharges: 3,
      resPotionCd: 0,
      castAbility: null,
      castSlotIndex: 0,
      castLeft: 0,
      castTotal: 0,
      activeEffects: {},
      activeToggles: new Set<string>(),
      procIcdUntil: {},
      absorb: 0,
      absorbMax: 0,
      absorbUntil: 0,
      absorbVisualStyle: null,
      guaranteedCritUntil: 0,
      dead: false,
      respawnLeft: 0,
      lowHpWarned: false,
      chargeCount: {},
      chargeTimer: {},
      readyFlash: 0,
      fullPulse: 0,
      trailVfxAccum: 0,
      weaponName: spec.weapon.name,
      weaponKind: spec.id === 'fire' ? 'staff' : 'sword',
      weaponHasShield: spec.id !== 'fire',
      weaponHoldAngleDeg: spec.weapon.holdAngle ?? spec.weapon.rest_angle_deg ?? (spec.id === 'fire' ? 12 : 35),
      weaponGripOffset: spec.weapon.gripOffset ? [...spec.weapon.gripOffset] as [number, number] : [0, 0],
      weaponVisualScale: spec.weapon.visualScale ?? (spec.id === 'fire' ? 1.48 : 1.42),
      weaponDamageMin: spec.weapon.damage_min,
      weaponDamageMax: spec.weapon.damage_max,
      weaponAps: spec.weapon.aps,
      weaponRangeTiles: spec.weapon.range_tiles,
      weaponSchool: spec.weapon.damage_school,
      weaponIsRanged: spec.weapon.is_ranged,
      swingTimer: 0,
      swingTotal: 0,
      bag: [],
      equipped: {},
      gold: 0,
    };
    this.players.set(this.localPlayerId, p1);
    this.setSpec('guardian');
    this.spawnInitialEnemies();
    this.captureTuningDefaults();
  }

  private get p(): PlayerState {
    return this.players.get(this.localPlayerId)!;
  }

  // --- Compatibility Property Getters/Setters for Tests & UI ----------------
  public get px(): number { return this.p.x; }
  public set px(v: number) { this.p.x = v; }
  public get py(): number { return this.p.y; }
  public set py(v: number) { this.p.y = v; }
  public get pvx(): number { return this.p.vx; }
  public set pvx(v: number) { this.p.vx = v; }
  public get pvy(): number { return this.p.vy; }
  public set pvy(v: number) { this.p.vy = v; }
  public get pFacing(): 1 | -1 { return this.p.facing; }
  public set pFacing(v: 1 | -1) { this.p.facing = v; }
  public get pOnFloor(): boolean { return this.p.onFloor; }
  public set pOnFloor(v: boolean) { this.p.onFloor = v; }
  public get movementLocked(): boolean { return this.p.movementLocked; }
  public set movementLocked(v: boolean) { this.p.movementLocked = v; }
  public get dropThroughActive(): boolean { return this.p.dropThroughActive; }
  public set dropThroughActive(v: boolean) { this.p.dropThroughActive = v; }
  public get spec(): SpecDefinition { return this.p.spec; }
  public get level(): number { return this.p.level; }
  public setLevel(lvl: number): void {
    const prev = this.p.level;
    const safe = clamp(Math.round(lvl), 1, 50);
    this.p.level = safe;
    for (const e of this.enemies) e.level = safe;
    this.refreshStats();
    if (safe > prev) {
      this.pushToast('level', `Level ${safe} Reached`, `Power & Stamina scaled up`, '#ffd147');
    }
    this.onSaveDirty?.();
  }
  public get baseStats(): StatBlockData { return this.p.baseStats; }
  public get stats(): StatBlockData { return this.p.stats; }
  public get godMode(): boolean { return this.p.godMode; }
  public set godMode(v: boolean) { this.p.godMode = v; }
  public get autoTarget(): boolean { return this.p.autoTarget; }
  public set autoTarget(v: boolean) { this.p.autoTarget = v; }
  public get gearTier(): number { return this.p.gearTier; }
  public set gearTier(v: number) { this.p.gearTier = v; }
  public get hp(): number { return this.p.hp; }
  public set hp(v: number) { this.p.hp = v; }
  public get resource(): number { return this.p.resource; }
  public set resource(v: number) { this.p.resource = v; }
  public get charges(): number { return this.p.charges; }
  public set charges(v: number) { this.p.charges = v; }
  public get cooldowns(): number[] { return this.p.cooldowns; }
  public get gcdLeft(): number { return this.p.gcdLeft; }
  public get bag(): ItemInstance[] { return this.p.bag; }
  public get equipped(): Partial<Record<LootSlot, ItemInstance>> { return this.p.equipped; }
  public get gold(): number { return this.p.gold; }
  public set gold(v: number) { this.p.gold = v; }
  public get activeToggles(): Set<string> { return this.p.activeToggles; }

  private uid(prefix: string): string {
    return `${prefix}_${this.nextEntityId++}`;
  }

  private emitCue(cue: string): void {
    this.simEvents.push({ type: 'cue', cue });
  }

  public drainSimEvents(): SimEvent[] {
    if (this.simEvents.length === 0) return [];
    const copy = this.simEvents;
    this.simEvents = [];
    return copy;
  }

  public setSaveCallback(cb: () => void): void {
    this.onSaveDirty = cb;
  }

  public exportSaveState(): SavePayloadV1 {
    return {
      save_version: 1,
      specId: this.p.spec.id,
      level: this.p.level,
      gearTier: this.p.gearTier,
      gold: this.p.gold,
      equipped: structuredClone(this.p.equipped),
      bag: structuredClone(this.p.bag),
      customLoadouts: structuredClone(this.customLoadouts),
      overrides: cloneOverrides(this.overrides),
    };
  }

  public hydrateSaveState(save: SavePayloadV1): void {
    this.overrides = cloneOverrides(save.overrides);
    this.applyPhysicsOverrides();
    this.p.level = clamp(Math.round(save.level ?? 1), 1, 50);
    this.p.gearTier = clamp(Math.round(save.gearTier || 1), 1, 3);
    this.p.gold = Math.max(0, Math.round(save.gold || 0));
    this.p.equipped = structuredClone(save.equipped ?? {});
    this.p.bag = structuredClone(save.bag ?? []);
    this.customLoadouts =
      save.customLoadouts && typeof save.customLoadouts === 'object'
        ? structuredClone(save.customLoadouts)
        : {};
    this.setSpec(save.specId || 'guardian', true);
    for (const e of this.enemies) e.level = this.p.level;
  }

  public applySettings(next: SettingsState): void {
    const prevRun = this.settings.run_speed;
    this.settings = { ...next };
    if (next.run_speed !== prevRun && this.overrides.physics.run_speed === undefined) {
      this.baseRunSpeed = next.run_speed;
    }
  }

  public enqueueIntent(intent: PlayerIntent): void {
    this.intentQueue.push(intent);
  }

  // --- Registry Override Layer ----------------------------------------------

  public setSpellOverride(spellId: string, field: string, value: number | boolean | string): void {
    const id = resolveSpellId(spellId);
    if (!SpellRegistry[id]) return;
    if (!this.overrides.spells[id]) this.overrides.spells[id] = {};
    this.overrides.spells[id][field] = value;
    this.rebuildActiveSpecKeepState();
    this.onSaveDirty?.();
  }

  public setEnemyOverride(archetypeId: string, field: string, value: number | string): void {
    if (!EnemyRegistry[archetypeId]) return;
    if (!this.overrides.enemies[archetypeId]) this.overrides.enemies[archetypeId] = {};
    this.overrides.enemies[archetypeId][field] = value;
    for (const e of this.enemies) {
      if (e.archetypeId === archetypeId) {
        const resolved = resolveEnemy(archetypeId, this.overrides);
        if (resolved) {
          const hpRatio = e.maxHp > 0 ? e.hp / e.maxHp : 1;
          e.maxHp = resolved.maxHp;
          e.hp = Math.min(e.maxHp, Math.max(1, Math.round(e.maxHp * hpRatio)));
          e.armor = resolved.armor;
          e.moveSpeed = resolved.moveSpeed;
          e.aggroRange = resolved.aggroRange;
          e.attackRange = resolved.attackRange;
          e.castTime = resolved.castTime;
          e.attackInterval = resolved.attackInterval;
          e.aggroNotice = resolved.aggroNotice;
        }
      }
    }
    this.onSaveDirty?.();
  }

  public setEffectOverride(effectId: string, field: string, value: number | string): void {
    if (!EffectRegistry[effectId]) return;
    if (!this.overrides.effects[effectId]) this.overrides.effects[effectId] = {};
    this.overrides.effects[effectId][field] = value;
    this.rebuildActiveSpecKeepState();
    this.onSaveDirty?.();
  }

  public setItemOverride(templateId: string, field: string, value: number | string): void {
    if (!this.overrides.items[templateId]) this.overrides.items[templateId] = {};
    this.overrides.items[templateId][field] = value;
    this.refreshStats();
    this.onSaveDirty?.();
  }

  public setStatOverride(statId: string, value: number): void {
    this.overrides.stats[statId] = value;
    this.rebuildActiveSpecKeepState();
    this.onSaveDirty?.();
  }

  public setPhysicsOverride(field: string, value: number): void {
    this.overrides.physics[field] = value;
    this.applyPhysicsOverrides();
    this.onSaveDirty?.();
  }

  public applyOverridesBundle(next: Partial<OverrideStore>, merge = true): void {
    if (!merge) {
      this.overrides = cloneOverrides(next);
    } else {
      for (const bucket of ['spells', 'items', 'effects', 'enemies'] as const) {
        if (!next[bucket]) continue;
        for (const [id, patch] of Object.entries(next[bucket]!)) {
          this.overrides[bucket][id] = { ...(this.overrides[bucket][id] ?? {}), ...patch };
        }
      }
      if (next.stats) Object.assign(this.overrides.stats, next.stats);
      if (next.physics) Object.assign(this.overrides.physics, next.physics);
    }
    this.applyPhysicsOverrides();
    this.rebuildActiveSpecKeepState();
    for (const arch of Object.keys(EnemyRegistry)) {
      if (this.overrides.enemies[arch]) {
        for (const [k, v] of Object.entries(this.overrides.enemies[arch])) {
          this.setEnemyOverride(arch, k, v);
        }
      }
    }
    this.onSaveDirty?.();
  }

  public resetOverrides(): void {
    this.overrides = createEmptyOverrides();
    this.baseRunSpeed = this.settings.run_speed;
    this.gravity = 1900;
    this.jumpVelocity = -740;
    this.jumpCutMinHeight = 0.6;
    this.maxAlive = 14;
    this.rebuildActiveSpecKeepState();
    this.respawnEncounterDefault();
    this.onSaveDirty?.();
  }

  public exportOverridesJson(): string {
    return JSON.stringify(this.overrides, null, 2);
  }

  private applyPhysicsOverrides(): void {
    const p = this.overrides.physics;
    if (typeof p.run_speed === 'number') this.baseRunSpeed = p.run_speed;
    if (typeof p.gravity === 'number') this.gravity = p.gravity;
    if (typeof p.jump_speed === 'number') this.jumpVelocity = p.jump_speed;
    if (typeof p.jump_cut_min === 'number') this.jumpCutMinHeight = p.jump_cut_min;
    if (typeof p.max_alive === 'number') this.maxAlive = Math.round(p.max_alive);
  }

  private rebuildActiveSpecKeepState(): void {
    const next = getSpec(this.p.spec.id, this.overrides);
    if (!next) return;
    this.applyCustomLoadoutToSpec(next);
    this.p.spec = next;
    this.p.baseStats = { ...next.stats };
    this.refreshStats();
  }

  private applyCustomLoadoutToSpec(spec: SpecDefinition): void {
    const customIds = this.customLoadouts[spec.id];
    if (!Array.isArray(customIds) || customIds.length !== SLOT_COUNT) return;
    const aspect = AspectRegistry[spec.id] ?? null;
    const abilities: AbilityData[] = [];
    for (const rawId of customIds) {
      const sp = resolveSpell(rawId, aspect, this.overrides);
      if (sp) abilities.push(spellToAbilityData(sp, this.overrides));
    }
    if (abilities.length === SLOT_COUNT) {
      spec.abilities = abilities;
      spec.spellIds = abilities.map((a) => a.spellId);
    }
  }

  // --- Enemy Construction & Spawning ---------------------------------------

  private spawnInitialEnemies(): void {
    this.enemies = [];
    for (const spawn of DEFAULT_CHAMBER.initialSpawns) {
      const created = this.createEnemyFromArchetype(spawn.archetypeId, spawn.x, spawn.y);
      if (created) this.enemies.push(created);
    }
  }

  public respawnEncounterDefault(): void {
    this.projectiles = [];
    this.zones = [];
    this.p.hpPotionCharges = 3;
    this.p.hpPotionCd = 0;
    this.p.resPotionCharges = 3;
    this.p.resPotionCd = 0;
    this.spawnInitialEnemies();
  }

  public clearNonDummyEnemies(): void {
    this.enemies = this.enemies.filter((e) => e.archetypeId === 'enemy_training_dummy');
  }

  private createEnemyFromArchetype(
    archetypeId: string,
    x: number,
    y: number,
  ): InternalEnemy | null {
    const tpl: EnemyTemplateDef | null = resolveEnemy(archetypeId, this.overrides);
    if (!tpl) return null;
    const anim = createAnimState();
    anim.twoHanded = tpl.twoHanded;
    const enemyHold = tpl.kind === 'archer' ? 10 : tpl.twoHanded ? 22 : 34;
    anim.holdAngleRad = (enemyHold * Math.PI) / 180;
    anim.restAngle = anim.holdAngleRad;
    anim.visualScale = tpl.kind === 'brute' ? 1.52 : tpl.kind === 'imp' ? 1.1 : 1.34;
    anim.gripOffset = [0, 0];
    const spell = resolveSpell(tpl.spellId, null, this.overrides);

    return {
      id: this.uid(tpl.kind),
      archetypeId: tpl.id,
      kind: tpl.kind,
      behavior: tpl.behavior,
      name: tpl.name,
      level: this.p?.level ?? 1,
      x,
      y,
      vx: 0,
      vy: 0,
      onFloor: true,
      facing: x > 500 ? -1 : 1,
      spawnX: x,
      spawnY: y,
      homeX: x,
      hp: tpl.maxHp,
      maxHp: tpl.maxHp,
      armor: tpl.armor,
      moveSpeed: tpl.moveSpeed,
      aggroRange: tpl.aggroRange,
      attackRange: tpl.attackRange,
      spellId: tpl.spellId,
      castTime: tpl.castTime,
      attackInterval: tpl.attackInterval,
      aggroNotice: tpl.aggroNotice,
      respawnTime: tpl.respawnTime,
      keepMin: tpl.keepMin,
      keepMax: tpl.keepMax,
      patrolRange: tpl.patrolRange,
      patrolSpeed: tpl.patrolSpeed,
      patrolDir: 1,
      hopRestTime: tpl.hopRestTime,
      prefersLedge: tpl.prefersLedge,
      dead: false,
      respawnLeft: 0,
      castLeft: 0,
      castTotal: 0,
      castLabel: spell?.short ?? 'STRIKE',
      attackWait: tpl.kind === 'dummy' ? 2.5 : 1.1,
      noticeLeft: 0,
      spotted: false,
      aggroed: false,
      lastCombatAt: -999,
      flash: 0,
      dropLeft: 0,
      isElite: tpl.isElite,
      dropsLoot: tpl.dropsLoot,
      gearSpec: tpl.gearSpec,
      bodyTint: tpl.bodyTint,
      scale: tpl.scale,
      hopDir: 0,
      hopWait: 0,
      hopRest: 0,
      hopFails: 0,
      hopAirborne: false,
      hopLeftGround: false,
      hopStartY: y,
      slows: [],
      dots: [],
      anim,
    };
  }

  public spawnArchetype(archetypeId: string, markerId?: string): number {
    const tpl = resolveEnemy(archetypeId, this.overrides);
    if (!tpl) return 0;
    const markers = tpl.prefersLedge
      ? SPAWN_MARKERS.filter((m) => m.onLedge)
      : SPAWN_MARKERS.filter((m) => !m.onLedge);
    const chosenMarker = markerId
      ? SPAWN_MARKERS.find((m) => m.id === markerId) ?? markers[0]
      : markers[this.markerIndex % Math.max(markers.length, 1)];
    if (!chosenMarker) return 0;
    this.markerIndex += 1;

    const count = Math.max(1, tpl.packSize);
    let spawned = 0;
    for (let i = 0; i < count; i++) {
      if (this.enemies.filter((e) => !e.dead).length >= this.maxAlive) break;
      const offset = count > 1 ? (i - (count - 1) * 0.5) * 38 : 0;
      const sx = clamp(chosenMarker.x + offset, WALL_LEFT_X + 24, WALL_RIGHT_X - 24);
      const enemy = this.createEnemyFromArchetype(archetypeId, sx, chosenMarker.y);
      if (enemy) {
        this.enemies.push(enemy);
        spawned += 1;
      }
    }
    return spawned;
  }

  public spawnTestLoot(rarityOverride?: 'rare' | 'epic'): ItemInstance {
    const elite = rarityOverride === 'epic';
    const item = rollGear(elite, () => this.worldRng.next(), this.nextItemSeq++);
    if (rarityOverride) item.rarity = rarityOverride;
    this.p.bag.push(item);
    this.showToast(`Added ${item.display_name}`);
    this.onSaveDirty?.();
    return item;
  }

  // --- Spec & Equipment -----------------------------------------------------

  public setSpec(specId: string, silent = false): void {
    const next = getSpec(specId, this.overrides);
    if (!next) return;
    this.applyCustomLoadoutToSpec(next);
    const pl = this.p;
    pl.spec = next;
    pl.baseStats = { ...next.stats };
    pl.stats = { ...next.stats };
    pl.activeEffects = {};
    pl.activeToggles.clear();
    pl.charges = 0;
    pl.gcdLeft = 0;
    pl.cooldowns = new Array(SLOT_COUNT).fill(0);
    pl.ultCooldown = 0;
    pl.chargeCount = {};
    pl.chargeTimer = {};
    this.refreshStats();
    pl.hp = pl.stats.max_hp;
    pl.resource = Number(next.resource.start ?? 0);
    pl.combatTimer = 0;
    this.cancelCast(true);
    pl.absorb = 0;
    pl.absorbMax = 0;
    pl.absorbUntil = 0;
    pl.absorbVisualStyle = null;
    pl.guaranteedCritUntil = 0;
    pl.dead = false;
    pl.lowHpWarned = false;
    pl.movementLocked = false;
    this.deathRecap = null;
    this.recentCombatHits = [];
    this.lastLifeStartedAt = this.clock;

    pl.weaponName = next.weapon.name;
    pl.weaponDamageMin = next.weapon.damage_min;
    pl.weaponDamageMax = next.weapon.damage_max;
    pl.weaponAps = next.weapon.aps;
    pl.weaponRangeTiles = next.weapon.range_tiles;
    pl.weaponSchool = next.weapon.damage_school;
    pl.weaponIsRanged = next.weapon.is_ranged;
    this.syncEquippedWeaponVisuals();
    pl.swingTimer = 0;
    pl.swingTotal = 0;

    pl.anim.guardActive = false;

    this.captureCombatTuningDefaults();
    if (!silent) this.onSaveDirty?.();
  }

  private syncEquippedWeaponVisuals(): void {
    const pl = this.p;
    const w = pl.spec.weapon;
    const mh = pl.equipped.main_hand;
    const oh = pl.equipped.off_hand;
    const mhTpl = mh?.templateId ? ItemRegistry[mh.templateId] : undefined;
    const mhBase = mh?.baseItemId ? BaseItemRegistry[mh.baseItemId] : undefined;
    const wp = mhTpl?.weaponProfile ?? mhBase?.weaponProfile;
    const tags = mhTpl?.tags ?? mhBase?.tags ?? [];

    pl.weaponName = mh?.display_name ?? w.name;
    pl.weaponDamageMin = wp?.damage_min ?? w.damage_min;
    pl.weaponDamageMax = wp?.damage_max ?? w.damage_max;
    pl.weaponAps = wp?.aps ?? w.aps;
    pl.weaponRangeTiles = wp?.range_tiles ?? w.range_tiles;
    pl.weaponSchool = wp?.damage_school ?? w.damage_school;
    pl.weaponIsRanged = wp?.is_ranged ?? w.is_ranged;

    let kind: PlayerState['weaponKind'] = pl.spec.id === 'fire' ? 'staff' : 'sword';
    if (tags.includes('staff') || tags.includes('wand')) kind = 'staff';
    else if (tags.includes('dagger')) kind = 'dagger';
    else if (tags.includes('greatsword') || tags.includes('two_handed')) kind = 'greatsword';
    else if (tags.includes('bow')) kind = 'bow';
    else if (tags.includes('sword')) kind = 'sword';
    else if (w.main_hand.toLowerCase().includes('staff')) kind = 'staff';

    const holdDeg = wp?.holdAngle ?? wp?.rest_angle_deg ?? w.holdAngle ?? w.rest_angle_deg ?? (kind === 'staff' ? 12 : 35);
    const grip = wp?.gripOffset ?? w.gripOffset ?? [0, 0];
    const visScale = wp?.visualScale ?? w.visualScale ?? (kind === 'staff' ? 1.48 : 1.42);
    const twoHand = wp?.two_handed ?? w.two_handed;

    pl.weaponKind = kind;
    pl.weaponHasShield = !twoHand && (Boolean(oh) || Boolean(w.off_hand) || pl.spec.id === 'guardian');
    pl.weaponHoldAngleDeg = holdDeg;
    pl.weaponGripOffset = [grip[0], grip[1]];
    pl.weaponVisualScale = visScale;

    pl.anim.holdAngleRad = (holdDeg * Math.PI) / 180;
    pl.anim.restAngle = pl.anim.holdAngleRad;
    pl.anim.gripOffset = [grip[0], grip[1]];
    pl.anim.visualScale = visScale;
    pl.anim.twoHanded = twoHand;
  }

  public getClassSpellPool(): {
    group: 'base' | 'aspect' | 'ultimate';
    spellId: string;
    ability: AbilityData;
    unlocked: boolean;
    unlockLevel: number;
    requirement?: string;
    activeSlot: number | null;
  }[] {
    const pl = this.p;
    const aspect = AspectRegistry[pl.spec.id];
    const activeIds = pl.spec.abilities.map((a) => a.spellId);
    const classSet = new Set(aspect?.classSpellIds ?? []);
    const entries: {
      group: 'base' | 'aspect' | 'ultimate';
      spellId: string;
      unlockLevel: number;
      requirement?: string;
      forceGroup?: 'base' | 'aspect' | 'ultimate';
    }[] = [];

    const seen = new Set<string>();
    const pushUnique = (
      spellId: string,
      unlockLevel: number,
      requirement?: string,
      forceGroup?: 'base' | 'aspect' | 'ultimate',
    ) => {
      if (seen.has(spellId) || !SpellRegistry[spellId]) return;
      seen.add(spellId);
      const grp = forceGroup ?? (classSet.has(spellId) ? 'base' : 'aspect');
      entries.push({ group: grp, spellId, unlockLevel, requirement, forceGroup });
    };

    if (pl.spec.id === 'guardian') {
      pushUnique('spell_heroic_strike', 1, undefined, 'base');
      pushUnique('spell_interrupt', 1, undefined, 'base');
      pushUnique('spell_iron_fortress', 1, undefined, 'base');
      pushUnique('spell_neutral_shield_slam', 1, undefined, 'base');
      pushUnique('spell_cleave', 1, undefined, 'aspect');
      pushUnique('spell_slam', 1, undefined, 'aspect');
      pushUnique('spell_charge', 1, undefined, 'aspect');
      pushUnique('spell_shield_slam', 1, undefined, 'aspect');
      pushUnique('spell_battle_shout', 3, 'Requires Level 3', 'aspect');
      pushUnique('spell_warrior_apotheosis', 1, undefined, 'ultimate');
    } else {
      pushUnique('spell_scorch', 1, undefined, 'base');
      pushUnique('spell_frost_shield', 1, undefined, 'base');
      pushUnique('spell_neutral_mage_cast', 1, undefined, 'base');
      pushUnique('spell_neutral_firebolt', 1, undefined, 'base');
      pushUnique('spell_fireball', 1, undefined, 'aspect');
      pushUnique('spell_blast_wave', 1, undefined, 'aspect');
      pushUnique('spell_blazing_trail', 1, undefined, 'aspect');
      pushUnique('spell_flamestrike', 1, undefined, 'aspect');
      pushUnique('spell_combustion', 1, undefined, 'ultimate');
    }

    return entries.map((e) => {
      const sp = resolveSpell(e.spellId, aspect ?? null, this.overrides)!;
      const ability = spellToAbilityData(sp, this.overrides);
      const slotIdx = activeIds.indexOf(e.spellId);
      const unlocked = pl.level >= e.unlockLevel;
      return {
        group: e.group,
        spellId: e.spellId,
        ability,
        unlocked,
        unlockLevel: e.unlockLevel,
        requirement: unlocked ? undefined : e.requirement ?? `Requires Level ${e.unlockLevel}`,
        activeSlot: slotIdx >= 0 ? slotIdx : null,
      };
    });
  }

  public setActiveSlotSpell(slotIndex: number, spellId: string): boolean {
    if (slotIndex < 0 || slotIndex >= SLOT_COUNT) return false;
    const pool = this.getClassSpellPool();
    const candidate = pool.find((p) => p.spellId === spellId);
    if (!candidate || !candidate.unlocked || candidate.group === 'ultimate') return false;

    const current = this.p.spec.abilities.map((a) => a.spellId);
    const existingIdx = current.indexOf(spellId);
    if (existingIdx >= 0 && existingIdx !== slotIndex) {
      const displaced = current[slotIndex];
      current[slotIndex] = spellId;
      current[existingIdx] = displaced;
    } else {
      current[slotIndex] = spellId;
    }

    this.customLoadouts[this.p.spec.id] = current;
    this.rebuildActiveSpecKeepState();
    this.pushToast('info', `${candidate.ability.name}`, `Assigned to Slot ${slotIndex + 1}`, '#d99947');
    this.onSaveDirty?.();
    return true;
  }

  public resetSpecLoadout(): void {
    delete this.customLoadouts[this.p.spec.id];
    this.rebuildActiveSpecKeepState();
    this.pushToast('info', 'Loadout Reset', `${this.p.spec.display_name} restored to default slots`, '#d99947');
    this.onSaveDirty?.();
  }

  public cycleSpec(): void {
    this.setSpec(nextSpecId(this.p.spec.id));
  }

  public toggleAutoTarget(): boolean {
    this.p.autoTarget = !this.p.autoTarget;
    return this.p.autoTarget;
  }

  public setGearTier(tier: number): void {
    this.p.gearTier = clamp(Math.round(tier), 1, 3);
    this.onSaveDirty?.();
  }

  public equipItem(item: ItemInstance): void {
    const idx = this.p.bag.findIndex((i) => i.id === item.id);
    if (idx < 0) return;
    this.p.bag.splice(idx, 1);
    const prev = this.p.equipped[item.slot];
    if (prev) this.p.bag.push(prev);
    this.p.equipped[item.slot] = item;
    const beforeMax = this.p.stats.max_hp;
    this.refreshStats();
    this.syncEquippedWeaponVisuals();
    this.p.hp = Math.min(
      this.p.hp + Math.max(0, this.p.stats.max_hp - beforeMax),
      this.p.stats.max_hp,
    );
    this.onSaveDirty?.();
  }

  public equipTemplateInSlot(templateId: string): ItemInstance | null {
    const inst = createItemInstanceFromTemplate(templateId, this.nextItemSeq++);
    if (!inst) return null;
    this.p.bag.push(inst);
    this.equipItem(inst);
    return inst;
  }

  public unequipSlot(slot: LootSlot): void {
    const prev = this.p.equipped[slot];
    if (!prev) return;
    delete this.p.equipped[slot];
    this.p.bag.push(prev);
    this.refreshStats();
    this.syncEquippedWeaponVisuals();
    this.onSaveDirty?.();
  }

  public salvageItem(itemId: string): number {
    const idx = this.p.bag.findIndex((i) => i.id === itemId);
    if (idx < 0) return 0;
    const [removed] = this.p.bag.splice(idx, 1);
    const rarityMult = RARITY_MULTIPLIER[removed.rarity] ?? 1;
    const iLevel = removed.iLevel ?? 1;
    const goldGain = Math.max(2, Math.round((2 + iLevel * 1.4) * rarityMult));
    this.p.gold += goldGain;
    this.pushToast('info', `Salvaged ${removed.display_name}`, `+${goldGain} Gold`, '#d99947');
    this.emitCue('pickup');
    this.onSaveDirty?.();
    return goldGain;
  }

  public selectTargetEnemy(enemyId: string | null): void {
    this.selectedTargetId = enemyId;
  }

  public selectEnemyAtWorldPoint(wx: number, wy: number): EnemySnapshot | null {
    let best: InternalEnemy | null = null;
    let bestDist = 72;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dist = Math.hypot(wx - e.x, wy - (e.y - 36 * (e.scale || 0.85)));
      if (dist <= bestDist) {
        best = e;
        bestDist = dist;
      }
    }
    this.selectedTargetId = best ? best.id : null;
    return best ? this.toEnemySnapshot(best) : null;
  }

  private resolvedEquippedItems(): ItemInstance[] {
    const items: ItemInstance[] = [];
    for (const slot of SLOT_ORDER) {
      const raw = this.p.equipped[slot];
      if (!raw) continue;
      items.push(resolveItemInstance(raw, this.overrides));
    }
    return items;
  }

  private gearTotals(): Record<string, number> {
    const totals: Record<string, number> = {};
    let dps = 0;
    for (const item of this.resolvedEquippedItems()) {
      for (const [k, v] of Object.entries(item.bonuses)) {
        totals[k] = (totals[k] ?? 0) + v;
      }
      for (const effId of item.attachedEffectIds) {
        const eff = resolveEffect(effId, this.overrides);
        if (eff?.statModifiers) {
          if (eff.statModifiers.stat_haste) totals.haste = (totals.haste ?? 0) + eff.statModifiers.stat_haste.value;
          if (eff.statModifiers.stat_crit) totals.crit = (totals.crit ?? 0) + eff.statModifiers.stat_crit.value;
          if (eff.statModifiers.stat_strength) totals.strength = (totals.strength ?? 0) + eff.statModifiers.stat_strength.value;
          if (eff.statModifiers.stat_intellect) totals.intellect = (totals.intellect ?? 0) + eff.statModifiers.stat_intellect.value;
          if (eff.statModifiers.stat_armor) totals.armor = (totals.armor ?? 0) + eff.statModifiers.stat_armor.value;
          if (eff.statModifiers.stat_crit_rating) totals.crit_rating = (totals.crit_rating ?? 0) + eff.statModifiers.stat_crit_rating.value;
          if (eff.statModifiers.stat_haste_rating) totals.haste_rating = (totals.haste_rating ?? 0) + eff.statModifiers.stat_haste_rating.value;
        }
      }
      dps += item.weapon_dps;
    }
    if (dps > 0) totals.weapon_dps = dps;
    return totals;
  }

  private refreshStats(): void {
    const pl = this.p;
    const beforeMax = pl.stats ? pl.stats.max_hp : pl.baseStats.max_hp;
    const sOver = this.overrides.stats;
    const base: StatBlockData = {
      ...pl.baseStats,
      max_hp: typeof sOver.stat_max_hp === 'number' ? sOver.stat_max_hp : pl.baseStats.max_hp,
      armor: typeof sOver.stat_armor === 'number' ? sOver.stat_armor : pl.baseStats.armor,
      strength: typeof sOver.stat_strength === 'number' ? sOver.stat_strength : pl.baseStats.strength,
      intellect: typeof sOver.stat_intellect === 'number' ? sOver.stat_intellect : pl.baseStats.intellect,
      stamina: typeof sOver.stat_stamina === 'number' ? sOver.stat_stamina : pl.baseStats.stamina,
      haste: typeof sOver.stat_haste === 'number' ? sOver.stat_haste : pl.baseStats.haste,
      crit_chance: typeof sOver.stat_crit === 'number' ? sOver.stat_crit : pl.baseStats.crit_chance,
      crit_rating: typeof sOver.stat_crit_rating === 'number' ? sOver.stat_crit_rating : 0,
      haste_rating: typeof sOver.stat_haste_rating === 'number' ? sOver.stat_haste_rating : 0,
      spell_power: typeof sOver.stat_spell_power === 'number' ? sOver.stat_spell_power : 0,
      weapon_power: typeof sOver.stat_weapon_power === 'number' ? sOver.stat_weapon_power : 0,
    };

    const modifiers: StatModifierEntry[] = [];
    const equippedItems = this.resolvedEquippedItems();

    const mapBonusKeyToStatId = (key: string): string => {
      if (key === 'strength' || key === 'might') return 'stat_strength';
      if (key === 'agility') return 'stat_agility';
      if (key === 'intellect') return 'stat_intellect';
      if (key === 'stamina') return 'stat_stamina';
      if (key === 'armor') return 'stat_armor';
      if (key === 'haste') return 'stat_haste';
      if (key === 'crit') return 'stat_crit';
      if (key === 'crit_rating') return 'stat_crit_rating';
      if (key === 'haste_rating') return 'stat_haste_rating';
      if (key === 'spell_power') return 'stat_spell_power';
      if (key === 'weapon_power') return 'stat_weapon_power';
      if (key === 'move_speed_pct') return 'stat_move_speed';
      return key.startsWith('stat_') ? key : `stat_${key}`;
    };

    for (const item of equippedItems) {
      // Base non-affix item stats always enter as FLAT
      for (const [k, v] of Object.entries(item.bonuses)) {
        if (!v) continue;
        const statId = mapBonusKeyToStatId(k);
        // Avoid double-counting stats already explicitly tracked in item.affixes when flat
        const affixAlreadyAccounts =
          item.affixes?.some((a) => {
            const mapped = a.statId === 'stat_might' ? 'stat_strength' : a.statId;
            return (mapped === statId || a.statId === statId) && a.stage === 'FLAT';
          }) ?? false;
        if (!affixAlreadyAccounts) {
          modifiers.push({ statId, stage: 'FLAT', value: v, source: item.id });
        }
      }
      if (item.affixes) {
        for (const af of item.affixes) {
          const statId = af.statId === 'stat_might' ? 'stat_strength' : af.statId;
          modifiers.push({ statId, stage: af.stage, value: af.value, source: item.id });
        }
      }
      for (const effId of item.attachedEffectIds) {
        const eff = resolveEffect(effId, this.overrides);
        if (!eff?.statModifiers) continue;
        for (const [statId, spec] of Object.entries(eff.statModifiers)) {
          modifiers.push({
            statId: statId === 'stat_might' ? 'stat_strength' : statId,
            stage: spec.mode === 'mul' ? 'PERCENT_MULT' : 'FLAT',
            value: spec.value,
            source: eff.id,
          });
        }
      }
    }

    for (const [id, eff] of Object.entries(pl.activeEffects)) {
      if (!eff.isToggle && this.clock >= eff.until) {
        delete pl.activeEffects[id];
        continue;
      }
      const resolved = resolveEffect(eff.effectId, this.overrides);
      const mods = resolved?.statModifiers ?? eff.statModifiers;
      if (!mods) continue;
      for (const [statId, spec] of Object.entries(mods)) {
        modifiers.push({
          statId: statId === 'stat_might' ? 'stat_strength' : statId,
          stage: spec.mode === 'mul' ? 'PERCENT_MULT' : 'FLAT',
          value: spec.value,
          source: eff.effectId,
        });
      }
    }

    // Stage 1: Evaluate core stats via FLAT -> PERCENT_ADD -> PERCENT_MULT
    const strength = Math.max(0, applyStatPipeline(base.strength, modifiers, 'stat_strength'));
    const intellect = Math.max(0, applyStatPipeline(base.intellect, modifiers, 'stat_intellect'));
    const stamina = Math.max(0, applyStatPipeline(base.stamina, modifiers, 'stat_stamina'));
    const armor = Math.max(0, applyStatPipeline(base.armor, modifiers, 'stat_armor'));
    const critRating = Math.max(0, applyStatPipeline(base.crit_rating ?? 0, modifiers, 'stat_crit_rating'));
    const hasteRating = Math.max(0, applyStatPipeline(base.haste_rating ?? 0, modifiers, 'stat_haste_rating'));

    // Stamina bonus above spec base grants +10 Max HP per point
    const bonusStam = Math.max(0, stamina - base.stamina);
    modifiers.push({
      statId: 'stat_max_hp',
      stage: 'FLAT',
      value: bonusStam * 10 + (pl.level - 1) * 10,
      source: 'stamina_and_level',
    });

    // Unique Hook stat conversions (e.g. Armor -> Weapon Power, Stamina -> Spell Power)
    let bonusStrength = 0;
    let bonusIntellect = 0;
    for (const item of equippedItems) {
      if (item.uniqueHook?.kind === 'armor_to_weapon_power') {
        const gain = armor * item.uniqueHook.value;
        modifiers.push({ statId: 'stat_weapon_power', stage: 'FLAT', value: gain, source: item.id });
        bonusStrength += Math.round(gain * 0.5);
      } else if (item.uniqueHook?.kind === 'hp_to_spell_power') {
        const gain = stamina * item.uniqueHook.value;
        modifiers.push({ statId: 'stat_spell_power', stage: 'FLAT', value: gain, source: item.id });
        bonusIntellect += Math.round(gain * 0.5);
      }
    }

    const maxHp = Math.max(1, applyStatPipeline(base.max_hp, modifiers, 'stat_max_hp'));
    const rawHaste = applyStatPipeline(base.haste, modifiers, 'stat_haste');
    const rawCrit = applyStatPipeline(base.crit_chance, modifiers, 'stat_crit');
    const weaponPower = Math.max(0, applyStatPipeline(base.weapon_power ?? 0, modifiers, 'stat_weapon_power'));
    const spellPower = Math.max(0, applyStatPipeline(base.spell_power ?? 0, modifiers, 'stat_spell_power'));

    pl.stats = {
      ...base,
      max_hp: maxHp,
      armor,
      strength: strength + bonusStrength,
      intellect: intellect + bonusIntellect + (pl.stats.primary_stat === 'intellect' ? Math.round(spellPower * 0.5) : 0),
      stamina,
      haste: clamp(rawHaste, 0, 1.5),
      crit_chance: clamp(rawCrit, 0, 0.9),
      crit_rating: critRating,
      haste_rating: hasteRating,
      weapon_power: weaponPower,
      spell_power: spellPower,
    };

    if (pl.stats.max_hp > beforeMax) {
      pl.hp += pl.stats.max_hp - beforeMax;
    }
    pl.hp = Math.min(pl.hp, pl.stats.max_hp);
  }

  public weaponDps(): number {
    const pl = this.p;
    const swing = (pl.weaponDamageMin + pl.weaponDamageMax) * 0.5;
    const primary = Math.max(pl.stats.strength, pl.stats.intellect);
    const critChance = effectiveCritChance(pl.stats, 0, pl.level);
    const critBonus = 1 + critChance * (CRIT_MULTIPLIER - 1);
    const aps = effectiveAps(pl.weaponAps, pl.stats, pl.level);
    return (
      swing * (1 + primary / 100) * critBonus * aps +
      (this.gearTotals().weapon_dps ?? 0) +
      (pl.stats.weapon_power ?? 0)
    );
  }

  public effectiveRunSpeed(): number {
    const pl = this.p;
    const bonuses: number[] = [];

    for (const eff of Object.values(pl.activeEffects)) {
      if (!eff.isToggle && this.clock >= eff.until) continue;
      const resolved = resolveEffect(eff.effectId, this.overrides);
      const mod = resolved?.statModifiers?.stat_move_speed ?? eff.statModifiers?.stat_move_speed;
      if (mod) bonuses.push(mod.value);
    }

    const gearSpeedPct = this.gearTotals().move_speed_pct ?? 0;
    if (gearSpeedPct !== 0) bonuses.push(gearSpeedPct);

    return computeRunSpeed(this.baseRunSpeed, bonuses, this.godModeBonusSlows);
  }

  // --- Controls -------------------------------------------------------------

  public triggerJumpPress(): void {
    this.p.jumpPressed = true;
  }

  public triggerDropPress(): void {
    this.p.dropPressed = true;
  }

  // --- Abilities & Combat (Universal Spell Execution Engine) ----------------

  public abilityAt(slot: number): AbilityData | null {
    if (slot < 0 || slot >= this.p.spec.abilities.length) return null;
    return this.p.spec.abilities[slot];
  }

  public abilityCharges(ability: AbilityData | null): number {
    if (!ability || ability.max_charges <= 0) return 0;
    return this.p.chargeCount[ability.spellId] ?? this.p.chargeCount[ability.id] ?? ability.max_charges;
  }

  public abilityRechargeLeft(ability: AbilityData | null): number {
    if (!ability || ability.max_charges <= 0) return 0;
    if (this.abilityCharges(ability) >= ability.max_charges) return 0;
    return this.p.chargeTimer[ability.spellId] ?? 0;
  }

  public cooldownTotal(slot: number): number {
    const ability = this.abilityAt(slot);
    if (!ability || ability.cooldown <= 0) return 0;
    return effectiveCooldown(ability.cooldown, ability.haste_reduces_cd, this.p.stats, this.p.level);
  }

  public ultCooldownTotal(): number {
    const ult = this.p.spec.ultAbility;
    if (!ult || ult.cooldown <= 0) return 0;
    return effectiveCooldown(ult.cooldown, ult.haste_reduces_cd, this.p.stats, this.p.level);
  }

  public tryActivate(slot: number, targetId?: string | null): boolean {
    const ability = this.abilityAt(slot);
    if (!ability) return false;
    return this.activateAbility(ability, slot, targetId);
  }

  public tryActivateUlt(targetId?: string | null): boolean {
    const ult = this.p.spec.ultAbility;
    if (!ult) return false;
    return this.activateAbility(ult, -1, targetId);
  }

  private activateAbility(
    ability: AbilityData,
    slotIndex: number,
    explicitTargetId?: string | null,
  ): boolean {
    const pl = this.p;
    if (pl.dead) return false;

    const aspect = AspectRegistry[pl.spec.id] ?? null;
    const spell = resolveSpell(ability.spellId || ability.id, aspect, this.overrides);
    if (!spell) return false;

    // Toggle abilities turn off immediately without GCD/cost checks
    if (spell.isToggle && pl.activeToggles.has(spell.id)) {
      this.deactivateToggle(spell);
      return true;
    }

    if (pl.castAbility) return this.fail('busy');
    const cd = slotIndex < 0 ? pl.ultCooldown : pl.cooldowns[slotIndex];
    if (cd > 0) return this.fail('cooldown');
    if (pl.gcdLeft > 0 && !spell.offGcd) return this.fail('gcd');
    if (spell.cost > 0 && pl.resource < spell.cost) return this.fail('resource');

    const resolvedTarget = explicitTargetId
      ? this.enemies.find((e) => e.id === explicitTargetId && !e.dead) ?? null
      : null;

    if (spell.requiresTarget && !resolvedTarget && !this.targetInRange(spell)) {
      return this.fail('no_target');
    }
    if (spell.maxCharges > 0 && this.abilityCharges(ability) <= 0) {
      return this.fail('no_charge');
    }

    if (spell.cost > 0) this.setResource(pl.resource - spell.cost);
    if (spell.maxCharges > 0) {
      const left = this.abilityCharges(ability);
      pl.chargeCount[spell.id] = Math.max(left - 1, 0);
      if (!(spell.id in pl.chargeTimer) || pl.chargeTimer[spell.id] <= 0) {
        pl.chargeTimer[spell.id] = Math.max(spell.recharge, 0.1);
      }
    }

    const instantViaAspectPoints = spell.consumesAspectPointsForInstant && pl.charges > 0;
    if (spell.castTime > 0 && !instantViaAspectPoints) {
      this.beginCast(ability, slotIndex, spell);
      return true;
    }

    this.applyCooldown(slotIndex, spell);
    this.executeSpell(spell, resolvedTarget);
    return true;
  }

  private deactivateToggle(spell: SpellDef): void {
    const pl = this.p;
    pl.activeToggles.delete(spell.id);
    for (const effId of spell.applyEffectIds) {
      delete pl.activeEffects[effId];
    }
    this.refreshStats();
    this.showToast(`${spell.name} OFF`);
  }

  private fail(reason: string): boolean {
    const messages: Record<string, string> = {
      resource: `Not enough ${this.p.spec.resource.kind === 'rage' ? 'Rage' : 'Mana'}`,
      cooldown: 'Ability not ready',
      gcd: 'Global cooldown',
      busy: 'Already casting',
      no_target: 'No target',
      no_charge: 'No charges',
    };
    this.showToast(messages[reason] ?? 'Cannot use that');
    return false;
  }

  public showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 1.2;
    this.toastNonce += 1;
  }

  public pushToast(
    kind: ToastEntry['kind'],
    title: string,
    subtitle?: string,
    color = '#d99947',
  ): void {
    this.toastNonce += 1;
    this.toastQueue.push({
      id: this.uid('toast'),
      kind,
      title,
      subtitle,
      color,
      age: 0,
    });
    if (this.toastQueue.length > 20) {
      this.toastQueue.shift();
    }
  }

  public clearToasts(): void {
    this.toastQueue.length = 0;
  }

  private beginCast(ability: AbilityData, slotIndex: number, spell: SpellDef): void {
    const pl = this.p;
    pl.castAbility = ability;
    pl.castSlotIndex = slotIndex;
    pl.castTotal = Math.max(effectiveTime(spell.castTime, pl.stats, pl.level), 0.05);
    pl.castLeft = pl.castTotal;
    if (!spell.canCastWhileMoving) {
      pl.movementLocked = true;
      pl.vx = 0;
    }
    startCastAnim(pl.anim, spell.anim || 'cast_raise');
    this.castsStarted += 1;
    this.emitCue('cast_start');
  }

  private cancelCast(silent = false): void {
    const pl = this.p;
    if (!pl.castAbility) return;
    pl.castAbility = null;
    pl.castLeft = 0;
    pl.castTotal = 0;
    pl.movementLocked = false;
    releaseCastAnim(pl.anim);
    if (!silent) {
      this.castsInterrupted += 1;
      this.emitCue('cast_interrupted');
    }
  }

  private finishCast(): void {
    const pl = this.p;
    const ability = pl.castAbility;
    const slotIndex = pl.castSlotIndex;
    pl.castAbility = null;
    pl.castLeft = 0;
    pl.castTotal = 0;
    pl.movementLocked = false;
    releaseCastAnim(pl.anim);
    if (!ability) return;

    this.castsCompleted += 1;
    this.emitCue('cast_complete');
    const aspect = AspectRegistry[pl.spec.id] ?? null;
    const spell = resolveSpell(ability.spellId || ability.id, aspect, this.overrides);
    if (!spell) return;

    this.applyCooldown(slotIndex, spell);
    this.executeSpell(spell, null);
  }

  private applyCooldown(slotIndex: number, spell: SpellDef): void {
    const pl = this.p;
    const cd = effectiveCooldown(spell.cooldown, spell.hasteReducesCd, pl.stats, pl.level);
    if (slotIndex < 0) {
      pl.ultCooldown = cd;
    } else if (slotIndex >= 0 && slotIndex < SLOT_COUNT && spell.maxCharges <= 0) {
      pl.cooldowns[slotIndex] = cd;
    }
    if (!spell.offGcd) {
      const gcd = effectiveGcd(GCD_BASE, pl.stats, pl.level);
      pl.gcdLeft = gcd;
      pl.gcdTotal = gcd;
    }
  }

  public useHpPotion(): boolean {
    const pl = this.p;
    if (pl.dead || pl.hpPotionCharges <= 0 || pl.hpPotionCd > 0) return false;
    if (pl.hp >= pl.stats.max_hp - 0.5) return false;
    const heal = Math.round(pl.stats.max_hp * 0.35);
    pl.hp = Math.min(pl.stats.max_hp, pl.hp + heal);
    pl.hpPotionCharges -= 1;
    pl.hpPotionCd = 15.0;
    this.popDamage(pl.x, pl.y - 68, heal, '#5cd675', false, 'heal');
    this.recordCombatHit({
      sourceName: 'Health Potion',
      abilityName: 'Restorative Draught',
      school: 'Holy',
      amount: heal,
      absorbed: 0,
      kind: 'heal',
    });
    this.emitCue('ability_ready');
    return true;
  }

  public useResourcePotion(): boolean {
    const pl = this.p;
    const resMax = Number(pl.spec.resource.max ?? 100);
    if (pl.dead || pl.resPotionCharges <= 0 || pl.resPotionCd > 0) return false;
    if (pl.resource >= resMax - 0.5) return false;
    const restore = Math.round(resMax * 0.35);
    this.setResource(pl.resource + restore);
    pl.resPotionCharges -= 1;
    pl.resPotionCd = 15.0;
    this.popText(pl.x, pl.y - 68, `+${restore}`, '#6bb8eb', 'heal');
    this.emitCue('ability_ready');
    return true;
  }

  private executeSpell(spell: SpellDef, explicitTarget: InternalEnemy | null): void {
    const pl = this.p;
    if (spell.anim) {
      playAbilityAnim(pl.anim, spell.anim, spell.animSpeed);
    }

    if (spell.resourceGain > 0) {
      this.setResource(pl.resource + spell.resourceGain);
    }

    // Toggle activation
    if (spell.isToggle) {
      pl.activeToggles.add(spell.id);
      for (const effId of spell.applyEffectIds) {
        this.applyEffectToPlayer(effId, true);
      }
      this.refreshStats();
      this.showToast(`${spell.name} ON`);
      this.spawnVfx('cast', pl.x, pl.y - 30, spell.fxColor || schoolHex(spell.school), pl.facing);
      return;
    }

    // Apply self effects
    for (const effId of spell.applyEffectIds) {
      this.applyEffectToPlayer(effId, false);
    }

    // Aspect Points spend/gain
    const maxAspectPoints = pl.spec.aspectPoints.max || 3;
    let damageMult = 1.0;
    if (spell.aspectPointsCost > 0 && pl.charges > 0) {
      const spent = Math.min(pl.charges, spell.aspectPointsCost);
      damageMult += spent * spell.aspectPointDamageBonus;
      pl.charges = Math.max(0, pl.charges - spent);
    }
    if (spell.aspectPointsGain > 0) {
      pl.charges = clamp(pl.charges + spell.aspectPointsGain, 0, maxAspectPoints);
    }

    // Resolve target mode & delivery purely from SpellDef
    switch (spell.targetMode) {
      case 'interrupt_in_range': {
        this.doInterrupt(spell);
        break;
      }
      case 'dash_to_target': {
        this.doCharge(spell, explicitTarget);
        break;
      }
      case 'ground_target': {
        const target = explicitTarget ?? this.targetInRange(spell);
        this.zones.push({
          id: this.uid('zone'),
          sourceId: pl.id,
          spellId: spell.id,
          spellName: spell.name,
          x: target ? target.x : pl.x + pl.facing * 96,
          y: target ? target.y : pl.y,
          radius: spell.radiusTiles * TILE,
          duration: spell.zoneDuration,
          tickInterval: Math.max(spell.zoneTickInterval, 0.2),
          damageMin: spell.damageMin,
          damageMax: spell.damageMax,
          school: spell.school,
          color: spell.fxColor || schoolHex(spell.school),
          age: 0,
          tick: spell.zoneTickInterval * 0.5,
          pulse: 0,
        });
        break;
      }
      case 'arc_aoe': {
        let hit = this.enemiesInRadius(
          pl.x,
          pl.y,
          spell.radiusTiles * TILE,
          pl.autoTarget ? 0 : pl.facing,
          Math.PI * 0.5,
        );
        if (spell.maxTargets > 0 && hit.length > spell.maxTargets) {
          hit = hit.slice(0, spell.maxTargets);
        }
        for (const e of hit) {
          this.deliverSpellHitToEnemy(spell, e, damageMult);
        }
        break;
      }
      case 'radial_aoe': {
        let hit = this.enemiesInRadius(pl.x, pl.y, spell.radiusTiles * TILE);
        if (spell.maxTargets > 0 && hit.length > spell.maxTargets) {
          hit = hit.slice(0, spell.maxTargets);
        }
        for (const e of hit) {
          this.deliverSpellHitToEnemy(spell, e, damageMult);
        }
        this.spawnVfx(
          'shockwave',
          pl.x,
          pl.y - 28,
          spell.fxColor || schoolHex(spell.school),
          pl.facing,
          spell.radiusTiles * TILE,
        );
        break;
      }
      case 'single_enemy': {
        const target = explicitTarget ?? this.targetInRange(spell);
        if (target) {
          if (spell.delivery === 'projectile') {
            this.launchPlayerProjectile(spell, target, damageMult);
          } else {
            this.deliverSpellHitToEnemy(spell, target, damageMult);
          }
        }
        if (spell.school === 'Fire') playShootAnim(pl.anim);
        break;
      }
      case 'self': {
        if (spell.damageMax > 0 && spell.radiusTiles > 0) {
          for (const e of this.enemiesInRadius(pl.x, pl.y, spell.radiusTiles * TILE)) {
            this.deliverSpellHitToEnemy(spell, e, damageMult);
          }
        }
        break;
      }
    }

    const trailColor = spell.fxColor || schoolHex(spell.school);
    if (spell.fxStyle === 'slash') {
      this.spawnVfx('slash', pl.x + 20 * pl.facing, pl.y - 34, trailColor, pl.facing);
    } else {
      const style = (spell.fxStyle || 'cast') as 'impact' | 'slash' | 'cast';
      this.spawnVfx(style, pl.x, pl.y - 38, trailColor, pl.facing);
    }
  }

  private launchPlayerProjectile(
    spell: SpellDef,
    target: InternalEnemy,
    damageMult: number,
  ): void {
    const pl = this.p;
    const guaranteed = this.clock < pl.guaranteedCritUntil;
    const hit = rollHit(
      spell.damageMin,
      spell.damageMax,
      pl.stats,
      guaranteed ? 1 : 0,
      () => this.worldRng.next(),
      pl.level,
    );
    if (guaranteed) pl.guaranteedCritUntil = 0;

    const ox = pl.x + pl.facing * 14;
    const oy = pl.y - 40;
    const ax = target.x;
    const ay = target.y - 34;
    const len = Math.max(Math.hypot(ax - ox, ay - oy), 1);

    this.projectiles.push({
      id: this.uid('proj'),
      sourceId: pl.id,
      spellId: spell.id,
      spellName: spell.name,
      x: ox,
      y: oy,
      dx: (ax - ox) / len,
      dy: (ay - oy) / len,
      speed: Math.max(spell.projectileSpeed, 460),
      damage: hit.amount * damageMult,
      crit: hit.crit,
      school: spell.school,
      color: spell.fxColor || schoolHex(spell.school),
      radius: 9,
      lifetime: 2.2,
      age: 0,
      hostile: false,
      heavyImpact: spell.heavyImpact,
      knockbackPx: spell.knockbackPx,
      targetEffectIds: [...spell.targetEffectIds],
    });
    playShootAnim(pl.anim);
  }

  private deliverSpellHitToEnemy(
    spell: SpellDef,
    target: InternalEnemy,
    damageMult = 1.0,
    isProc = false,
  ): void {
    const pl = this.p;
    if (target.dead) return;
    let didCrit = false;
    if (spell.damageMax > 0) {
      const guaranteed = this.clock < pl.guaranteedCritUntil;
      const hit = rollHit(
        spell.damageMin,
        spell.damageMax,
        pl.stats,
        guaranteed ? 1 : 0,
        () => this.worldRng.next(),
        pl.level,
      );
      didCrit = hit.crit;
      if (guaranteed) pl.guaranteedCritUntil = 0;

      this.applyDamageToEnemy({
        sourceId: pl.id,
        targetId: target.id,
        spellId: spell.id,
        spellName: spell.name,
        amount: hit.amount * damageMult,
        absorbed: 0,
        school: spell.school,
        crit: hit.crit,
        isProc,
        heavyImpact: spell.heavyImpact,
      });
    }

    if (spell.knockbackPx > 0 && !target.dead && target.kind !== 'dummy') {
      const dir = target.x >= pl.x ? 1 : -1;
      target.x = clamp(
        target.x + dir * spell.knockbackPx,
        WALL_LEFT_X + ENEMY_HALF_W,
        WALL_RIGHT_X - ENEMY_HALF_W,
      );
      target.vx = dir * 180;
    }

    for (const effId of spell.targetEffectIds) {
      this.applyEffectToEnemy(effId, target, pl.id);
    }

    if (!isProc) {
      this.triggerEquippedItemProcs(target, didCrit);
    }
  }

  private triggerEquippedItemProcs(target: InternalEnemy, wasCrit = false): void {
    if (target.dead) return;
    const pl = this.p;
    for (const item of this.resolvedEquippedItems()) {
      for (const effId of item.attachedEffectIds) {
        const eff = resolveEffect(effId, this.overrides);
        if (!eff || eff.kind !== 'on_hit_proc' || !eff.triggerSpellId) continue;
        const icdUntil = pl.procIcdUntil[eff.id] ?? 0;
        if (this.clock < icdUntil) continue;
        if (this.worldRng.next() < (eff.procChance ?? 0.25)) {
          pl.procIcdUntil[eff.id] = this.clock + (eff.internalCooldown ?? 1.0);
          const procSpell = resolveSpell(eff.triggerSpellId, null, this.overrides);
          if (procSpell) {
            this.deliverSpellHitToEnemy(procSpell, target, 1.0, true);
          }
        }
      }
      if (item.uniqueHook?.kind === 'crit_echo_proc' && wasCrit && item.uniqueHook.triggerSpellId) {
        const icdKey = `unique_crit_${item.id}`;
        if (this.clock >= (pl.procIcdUntil[icdKey] ?? 0)) {
          pl.procIcdUntil[icdKey] = this.clock + (item.uniqueHook.internalCooldown ?? 0.8);
          const procSpell = resolveSpell(item.uniqueHook.triggerSpellId, null, this.overrides);
          if (procSpell) {
            this.deliverSpellHitToEnemy(procSpell, target, item.uniqueHook.value || 1.0, true);
          }
        }
      }
      if (item.onHitSpellId && item.attachedEffectIds.length === 0) {
        const icdKey = `item_proc_${item.id}`;
        if (this.clock >= (pl.procIcdUntil[icdKey] ?? 0)) {
          if (this.worldRng.next() < 0.2) {
            pl.procIcdUntil[icdKey] = this.clock + 1.5;
            const procSpell = resolveSpell(item.onHitSpellId, null, this.overrides);
            if (procSpell) {
              this.deliverSpellHitToEnemy(procSpell, target, 1.0, true);
            }
          }
        }
      }
    }
  }

  private applyEffectToPlayer(effectId: string, isToggle: boolean): void {
    const pl = this.p;
    const eff = resolveEffect(effectId, this.overrides);
    if (!eff) return;

    if (eff.kind === 'absorb_shield') {
      const shieldAmount =
        (eff.absorbPctMaxHp ? pl.stats.max_hp * eff.absorbPctMaxHp : 0) +
        (eff.absorbFlat ?? 0);
      pl.absorb = Math.max(pl.absorb, shieldAmount);
      pl.absorbMax = Math.max(pl.absorbMax, shieldAmount);
      pl.absorbUntil = this.clock + Math.max(eff.duration, 0.1);
      pl.absorbVisualStyle = eff.visualStyle ?? 'frost_bubble';
    } else if (eff.kind === 'guaranteed_crit') {
      pl.guaranteedCritUntil = this.clock + Math.max(eff.duration, 0.1);
    }

    pl.activeEffects[eff.id] = {
      effectId: eff.id,
      name: eff.name,
      until: isToggle ? Infinity : this.clock + Math.max(eff.duration, 0.1),
      color: eff.color,
      statModifiers: eff.statModifiers,
      damageTakenMult: eff.damageTakenMult,
      guardPose: eff.guardPose,
      isToggle,
      drainPctMaxHpPerSec: eff.drainPctMaxHpPerSec,
      autoOffBelowHpPct: eff.autoOffBelowHpPct,
    };

    if (eff.guardPose) {
      pl.anim.guardActive = true;
    }
    this.refreshStats();
  }

  private applyEffectToEnemy(effectId: string, target: InternalEnemy, sourceId: string): void {
    if (target.dead) return;
    const eff = resolveEffect(effectId, this.overrides);
    if (!eff) return;

    if (eff.kind === 'slow') {
      const amt = clamp(eff.slowAmount ?? 0.3, 0, 0.9);
      const until = this.clock + Math.max(eff.duration, 0.2);
      const existing = target.slows.find((s) => s.effectId === eff.id);
      if (existing) {
        existing.amount = amt;
        existing.until = until;
      } else {
        target.slows.push({ effectId: eff.id, amount: amt, until });
      }
      this.emitCue('chill');
    } else if (eff.kind === 'dot') {
      const existing = target.dots.find((d) => d.effectId === eff.id);
      const dot: ActiveEnemyDot = {
        effectId: eff.id,
        sourceId,
        tickInterval: Math.max(eff.tickInterval ?? 1.0, 0.25),
        tickLeft: Math.max(eff.tickInterval ?? 1.0, 0.25),
        remaining: Math.max(eff.duration, 0.5),
        damageMin: eff.damageMin ?? 4,
        damageMax: eff.damageMax ?? 6,
        school: eff.school ?? 'Fire',
      };
      if (existing) {
        Object.assign(existing, dot);
      } else {
        target.dots.push(dot);
      }
    }
  }

  private doCharge(spell: SpellDef, explicitTarget: InternalEnemy | null): void {
    const pl = this.p;
    const target = explicitTarget ?? this.targetInRange(spell);
    let landX = pl.x + pl.facing * spell.distanceTiles * TILE;
    let landY = pl.y;
    if (target) {
      const landing = this.chargeLanding(target);
      landX = landing.x;
      landY = landing.y;
    }
    landX = clamp(landX, WALL_LEFT_X + PLAYER_HALF_W, WALL_RIGHT_X - PLAYER_HALF_W);
    const dir: 1 | -1 = landX >= pl.x ? 1 : -1;
    const dist = Math.abs(landX - pl.x);
    pl.facing = dir;
    pl.dashLeft = 0.16;
    pl.dashSpeed = dist / 0.16;
    pl.vx = dir * pl.dashSpeed;
    pl.vy = 0;

    this.pendingCharge = {
      left: 0.18,
      spell,
      targetId: target ? target.id : null,
      landingX: landX,
      landingY: landY,
    };
  }

  private surfaceYUnder(x: number, y: number): number {
    let bestY = Infinity;
    if (y <= GROUND_Y + 10 && GROUND_Y >= y - 12 && GROUND_Y <= y + 120) {
      bestY = GROUND_Y;
    }
    for (const plat of PLATFORMS) {
      const top = plat.y - plat.height * 0.5;
      const left = plat.x - plat.width * 0.5;
      const right = plat.x + plat.width * 0.5;
      if (x >= left && x <= right && top >= y - 12 && top <= y + 120) {
        if (top < bestY) bestY = top;
      }
    }
    return bestY;
  }

  private chargeLanding(target: InternalEnemy): { x: number; y: number } {
    const surfaceY = this.surfaceYUnder(target.x, target.y);
    if (!Number.isFinite(surfaceY)) return { x: target.x, y: target.y };
    const side = this.p.x > target.x ? 1 : -1;
    let x = target.x + side * 52;
    let fallback = { x: target.x + side * 40, y: surfaceY };
    for (let i = 0; i < 14; i++) {
      const ground = this.surfaceYUnder(x, target.y);
      if (Math.abs(ground - surfaceY) < 4) {
        return { x, y: surfaceY };
      }
      if (Number.isFinite(ground) && Math.abs(x - target.x) < 44) {
        fallback = { x, y: ground };
      }
      x = moveToward(x, target.x, 8);
    }
    return fallback;
  }

  private doInterrupt(spell: SpellDef): void {
    const candidates = this.enemiesInRadius(this.p.x, this.p.y, spell.rangeTiles * TILE);
    const best = candidates.find(
      (e) => isOnScreen(e.x, e.y, this.cameraX) && e.castLeft > 0,
    );
    if (best) {
      this.interruptEnemyCast(best);
      playAutoAttackAnim(this.p.anim, effectiveAps(this.p.weaponAps, this.p.stats));
    }
  }

  private interruptEnemyCast(enemy: InternalEnemy): void {
    if (enemy.castLeft <= 0) return;
    enemy.castLeft = 0;
    enemy.castTotal = 0;
    enemy.attackWait = enemy.attackInterval * 0.5;
    releaseCastAnim(enemy.anim);
    this.popText(enemy.x, enemy.y - 104, 'INTERRUPTED', '#8cb8e6');
    this.emitCue('cast_interrupted');
  }

  private targetInRange(spell: SpellDef): InternalEnemy | null {
    return this.nearestEnemy(
      this.p.x,
      this.p.y,
      spell.rangeTiles * TILE,
      this.p.autoTarget ? 0 : this.p.facing,
    );
  }

  private nearestEnemy(
    fromX: number,
    fromY: number,
    maxDist: number,
    facingFilter = 0,
  ): InternalEnemy | null {
    let best: InternalEnemy | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (!isOnScreen(e.x, e.y, this.cameraX)) continue;
      const dx = e.x - fromX;
      const dy = e.y - fromY;
      if (facingFilter !== 0 && Math.sign(dx) !== facingFilter && Math.abs(dx) > 24) {
        continue;
      }
      const dist = Math.hypot(dx, dy);
      if (dist <= maxDist && dist < bestDist) {
        best = e;
        bestDist = dist;
      }
    }
    return best;
  }

  private enemiesInRadius(
    fromX: number,
    fromY: number,
    radius: number,
    facing = 0,
    arcHalfAngle = Math.PI,
  ): InternalEnemy[] {
    const hit: InternalEnemy[] = [];
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - fromX;
      const dy = e.y - fromY;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;
      if (facing !== 0 && arcHalfAngle < Math.PI && dist > 0.001) {
        const angle = Math.abs(Math.atan2(dy, dx) - (facing > 0 ? 0 : Math.PI));
        const wrapped = angle > Math.PI ? Math.PI * 2 - angle : angle;
        if (wrapped > arcHalfAngle) continue;
      }
      hit.push(e);
    }
    return hit;
  }

  // --- Unified Damage Pipeline & DPS Telemetry ------------------------------

  private applyDamageToEnemy(evt: DamageEvent): number {
    const enemy = this.enemies.find((e) => e.id === evt.targetId);
    if (!enemy || enemy.dead) return 0;

    const dealt = armorMitigation(evt.amount, enemy.armor, this.p.level);
    enemy.hp = Math.max(0, enemy.hp - dealt);
    enemy.flash = 1.0;
    enemy.aggroed = true;
    enemy.lastCombatAt = this.clock;
    if (!evt.isDot) {
      this.selectedTargetId = enemy.id;
    }

    const numKind: DamageNumberKind = evt.crit ? 'crit' : evt.isDot ? 'dot' : 'normal';
    const tint = evt.crit ? '#ffd147' : schoolHex(evt.school);
    this.popDamage(
      enemy.x + rollRange(-12, 12, () => this.cosmeticRng.next()),
      enemy.y - (enemy.kind === 'dummy' ? 70 : 96),
      dealt,
      tint,
      evt.crit,
      numKind,
    );

    if (evt.heavyImpact || evt.crit) {
      this.triggerImpact(evt.heavyImpact ? 0.55 : 0.24, evt.heavyImpact ? 0.22 : 0.16, Boolean(evt.heavyImpact));
      this.emitCue('crit');
    } else if (!evt.isDot) {
      this.emitCue('hit');
    }
    if (!evt.isDot) {
      this.spawnVfx('impact', enemy.x, enemy.y - 26, vfxHex(evt.school), 1);
    }

    this.recordPlayerDamage(evt.spellId, evt.spellName, evt.school, dealt, evt.crit);
    this.onDamageDealt(dealt);

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    }
    return dealt;
  }

  private recordPlayerDamage(
    spellId: string,
    spellName: string,
    school: string,
    dealt: number,
    crit: boolean,
  ): void {
    if (dealt <= 0) return;
    if (this.combatStartedAt === null || this.clock - this.lastDamageAt > 8.0) {
      if (this.combatStartedAt === null) this.combatStartedAt = this.clock;
    }
    this.lastDamageAt = this.clock;
    this.totalDamageDealt += dealt;
    this.dpsWindow.push({ time: this.clock, amount: dealt });

    const rolling = this.computeRollingDps();
    if (rolling > this.peakDps) this.peakDps = rolling;

    const existing = this.spellBreakdown.get(spellId);
    if (existing) {
      existing.totalDamage += dealt;
      existing.hits += 1;
      if (crit) existing.crits += 1;
      if (dealt > existing.maxHit) existing.maxHit = dealt;
    } else {
      this.spellBreakdown.set(spellId, {
        spellId,
        spellName,
        school,
        totalDamage: dealt,
        hits: 1,
        crits: crit ? 1 : 0,
        maxHit: dealt,
      });
    }
  }

  private computeRollingDps(): number {
    const cutoff = this.clock - 5.0;
    while (this.dpsWindow.length > 0 && this.dpsWindow[0].time < cutoff) {
      this.dpsWindow.shift();
    }
    if (this.dpsWindow.length === 0) return 0;
    const sum = this.dpsWindow.reduce((acc, s) => acc + s.amount, 0);
    const span = Math.max(1.0, Math.min(5.0, this.clock - this.dpsWindow[0].time + 0.1));
    return sum / span;
  }

  public resetDpsMeter(): void {
    this.dpsWindow = [];
    this.combatStartedAt = null;
    this.lastDamageAt = -999;
    this.totalDamageDealt = 0;
    this.peakDps = 0;
    this.castsStarted = 0;
    this.castsCompleted = 0;
    this.castsInterrupted = 0;
    this.spellBreakdown.clear();
  }

  public getDpsMetrics(): DpsMetrics {
    const rollingDps = this.computeRollingDps();
    const elapsed =
      this.combatStartedAt !== null
        ? Math.max(1.0, (this.lastDamageAt > this.combatStartedAt ? this.lastDamageAt : this.clock) - this.combatStartedAt)
        : 0;
    const encounterDps = elapsed > 0 ? this.totalDamageDealt / elapsed : 0;
    const breakdown = Array.from(this.spellBreakdown.values()).sort(
      (a, b) => b.totalDamage - a.totalDamage,
    );
    return {
      rollingDps,
      encounterDps,
      peakDps: Math.max(this.peakDps, rollingDps),
      totalDamage: this.totalDamageDealt,
      combatElapsed: elapsed,
      castsStarted: this.castsStarted,
      castsCompleted: this.castsCompleted,
      castsInterrupted: this.castsInterrupted,
      breakdown,
    };
  }

  private killEnemy(enemy: InternalEnemy): void {
    enemy.dead = true;
    enemy.hp = 0;
    enemy.castLeft = 0;
    enemy.castTotal = 0;
    enemy.vx = 0;
    enemy.dots = [];
    enemy.slows = [];
    enemy.respawnLeft = enemy.respawnTime;
    enemy.aggroed = false;
    enemy.lastCombatAt = -999;
    if (enemy.dropsLoot) {
      this.spawnLootForEnemy(enemy);
    }
  }

  private spawnLootForEnemy(enemy: InternalEnemy): void {
    const goldAmt = rollGold(enemy.isElite ? 9 : 4, () => this.worldRng.next());
    this.pickups.push({
      id: this.uid('gold'),
      x: enemy.x - 18,
      y: enemy.y - 24,
      vx: rollRange(-95, 95, () => this.worldRng.next()),
      vy: rollRange(-310, -210, () => this.worldRng.next()),
      restY: enemy.y - 12,
      age: 0,
      magnetized: false,
      item: null,
      gold: goldAmt,
    });
    if (this.worldRng.next() < (enemy.isElite ? 0.85 : 0.6)) {
      const gear = rollGear(enemy.isElite, () => this.worldRng.next(), this.nextItemSeq++);
      this.pickups.push({
        id: this.uid('loot'),
        x: enemy.x + 20,
        y: enemy.y - 24,
        vx: rollRange(-95, 95, () => this.worldRng.next()),
        vy: rollRange(-310, -210, () => this.worldRng.next()),
        restY: enemy.y - 12,
        age: 0,
        magnetized: false,
        item: gear,
        gold: 0,
      });
    }
  }

  private recordCombatHit(hit: Omit<CombatRecapHit, 'id' | 'timeSec'>): void {
    this.recentCombatHits.push({
      id: this.uid('hit'),
      timeSec: Number(this.clock.toFixed(1)),
      ...hit,
    });
    if (this.recentCombatHits.length > 10) {
      this.recentCombatHits.shift();
    }
  }

  public triggerImmediateRespawn(): void {
    const pl = this.p;
    if (!pl.dead && !this.deathRecap) return;
    pl.dead = false;
    pl.respawnLeft = 0;
    pl.hp = pl.stats.max_hp;
    this.setResource(Number(pl.spec.resource.start ?? 0));
    pl.charges = 0;
    pl.hpPotionCharges = 3;
    pl.hpPotionCd = 0;
    pl.resPotionCharges = 3;
    pl.resPotionCd = 0;
    pl.x = pl.spawnX;
    pl.y = pl.spawnY;
    pl.vx = 0;
    pl.vy = 0;
    pl.movementLocked = false;
    this.deathRecap = null;
    this.recentCombatHits = [];
    this.lastLifeStartedAt = this.clock;
  }

  public dismissDeathRecap(): void {
    this.deathRecap = null;
  }

  private damagePlayer(
    amount: number,
    school: string,
    knockbackPx = 0,
    sourceX?: number,
    heavy = false,
    attackerLevel = 1,
    sourceName = 'Enemy Attack',
    abilityName = 'Strike',
  ): void {
    const pl = this.p;
    if (pl.dead || pl.godMode) return;
    let dmg = amount;
    if (school === 'Fire') {
      dmg *= 1 - pl.stats.fire_res;
    } else {
      dmg *= 1 - pl.stats.phys_res;
    }
    dmg = armorMitigation(dmg, pl.stats.armor, attackerLevel);

    for (const eff of Object.values(pl.activeEffects)) {
      if (!eff.isToggle && this.clock >= eff.until) continue;
      if (typeof eff.damageTakenMult === 'number') {
        dmg *= eff.damageTakenMult;
      }
    }

    // Unique Hook: Retaliate on incoming hit against nearby enemy
    for (const item of this.resolvedEquippedItems()) {
      if (item.uniqueHook?.kind === 'retaliate_on_hit' && item.uniqueHook.triggerSpellId) {
        const icdKey = `retaliate_${item.id}`;
        if (this.clock >= (pl.procIcdUntil[icdKey] ?? 0)) {
          const nearby = this.nearestEnemy(pl.x, pl.y, 260, 0);
          if (nearby) {
            pl.procIcdUntil[icdKey] = this.clock + (item.uniqueHook.internalCooldown ?? 1.5);
            const retSpell = resolveSpell(item.uniqueHook.triggerSpellId, null, this.overrides);
            if (retSpell) {
              this.deliverSpellHitToEnemy(retSpell, nearby, item.uniqueHook.value || 1.0, true);
            }
          }
        }
      }
    }

    let absorbed = 0;
    if (pl.absorb > 0 && this.clock < pl.absorbUntil) {
      absorbed = Math.min(pl.absorb, dmg);
      pl.absorb -= absorbed;
      dmg -= absorbed;
      this.popDamage(pl.x, pl.y - 72, absorbed, '#73ccff', false, 'absorb');
      if (pl.absorb <= 0.1) {
        pl.absorb = 0;
        pl.absorbVisualStyle = null;
      }
    }

    pl.hp = Math.max(0, pl.hp - dmg);
    pl.combatTimer = 0;
    if (pl.spec.resource.kind === 'rage') {
      this.setResource(pl.resource + Number(pl.spec.resource.gain_on_damage_taken ?? 0));
    }
    pl.anim.hurt = 1.0;

    if (dmg > 0.2 || absorbed > 0.2) {
      this.recordCombatHit({
        sourceName,
        abilityName,
        school,
        amount: Math.round(dmg),
        absorbed: Math.round(absorbed),
        kind: 'damage',
      });
    }

    if (knockbackPx > 0 && typeof sourceX === 'number') {
      const dir = pl.x >= sourceX ? 1 : -1;
      pl.x = clamp(pl.x + dir * knockbackPx, WALL_LEFT_X + PLAYER_HALF_W, WALL_RIGHT_X - PLAYER_HALF_W);
    }

    if (dmg > 0.5) {
      this.triggerShake(heavy ? 0.58 : 0.42, heavy ? 0.28 : 0.22);
      this.spawnVfx('impact', pl.x, pl.y - 34, vfxHex(school), 1);
      if (heavy) this.emitCue('stun');
    }

    if (!pl.lowHpWarned && pl.hp > 0 && pl.hp / Math.max(pl.stats.max_hp, 1) < 0.25) {
      pl.lowHpWarned = true;
      this.emitCue('low_hp');
    } else if (pl.hp / Math.max(pl.stats.max_hp, 1) >= 0.35) {
      pl.lowHpWarned = false;
    }

    if (pl.hp <= 0) {
      pl.dead = true;
      pl.respawnLeft = RESPAWN_TIME;
      this.cancelCast(true);
      pl.activeToggles.clear();
      pl.vx = 0;
      pl.movementLocked = true;
      this.deathRecap = {
        killerName: sourceName,
        killingAbility: abilityName,
        killingSchool: school,
        killingAmount: Math.max(1, Math.round(dmg)),
        survivedSec: Math.max(0, Number((this.clock - this.lastLifeStartedAt).toFixed(1))),
        recentHits: [...this.recentCombatHits].slice(-5).reverse(),
      };
    }
  }

  private onDamageDealt(_amount: number): void {
    const pl = this.p;
    pl.combatTimer = 0;
    if (pl.spec.resource.kind === 'rage') {
      this.setResource(pl.resource + Number(pl.spec.resource.gain_on_damage_dealt ?? 0));
    } else if (pl.spec.resource.kind === 'mana') {
      // Subtle mana return on auto-hit / combat engagement keeps rotation crisp
      this.setResource(pl.resource + 1.5);
    }
  }

  private setResource(val: number): void {
    const pl = this.p;
    const max = Number(pl.spec.resource.max ?? 100);
    const wasFull = pl.resource >= max;
    pl.resource = clamp(val, 0, max);
    if (!wasFull && pl.resource >= max) {
      pl.fullPulse = 0.5;
      this.emitCue('resource_full');
    }
  }

  // --- VFX & Popups ---------------------------------------------------------

  private spawnVfx(
    kind: InternalVfx['kind'],
    x: number,
    y: number,
    color: string,
    facing: 1 | -1,
    radius?: number,
  ): void {
    if (this.settings.effects_quality === 'low' && kind !== 'impact') return;
    if (this.vfxBursts.length >= this.settings.particle_cap) {
      this.vfxBursts.shift();
    }
    const duration =
      kind === 'slash'
        ? 0.2
        : kind === 'cast'
          ? 0.3
          : kind === 'trail'
            ? 0.32
            : kind === 'shockwave'
              ? 0.28
              : 0.24;
    this.vfxBursts.push({
      id: this.uid('vfx'),
      kind,
      x,
      y,
      color,
      facing,
      age: 0,
      duration,
      radius,
    });
  }

  private popDamage(
    x: number,
    y: number,
    amount: number,
    color: string,
    crit: boolean,
    kind: DamageNumberKind = crit ? 'crit' : 'normal',
  ): void {
    const rounded = Math.round(amount);
    if (
      this.settings.damage_number_density === 'low' &&
      kind !== 'crit' &&
      kind !== 'heal' &&
      kind !== 'absorb'
    ) {
      return;
    }
    if (
      this.settings.damage_number_density === 'normal' &&
      kind === 'dot' &&
      rounded < 3
    ) {
      return;
    }
    const text =
      kind === 'heal'
        ? `+${rounded}`
        : kind === 'absorb'
          ? `(${rounded})`
          : String(rounded);
    this.damageNumbers.push({
      id: this.uid('dmg'),
      x,
      y,
      vx: rollRange(-55, 55, () => this.cosmeticRng.next()),
      vy: rollRange(-280, -220, () => this.cosmeticRng.next()),
      text,
      color,
      crit,
      kind,
      age: 0,
    });
  }

  private popText(
    x: number,
    y: number,
    text: string,
    color: string,
    kind: DamageNumberKind = 'normal',
  ): void {
    this.damageNumbers.push({
      id: this.uid('txt'),
      x,
      y,
      vx: rollRange(-20, 20, () => this.cosmeticRng.next()),
      vy: -140,
      text,
      color,
      crit: false,
      kind,
      age: 0,
    });
  }

  private triggerShake(strength: number, duration: number): void {
    if (strength <= 0) return;
    if (strength >= this.shakeAmp || this.shakeLeft <= 0) {
      this.shakeAmp = strength;
      this.shakeSpan = duration;
      this.shakeLeft = duration;
    } else {
      this.shakeLeft = Math.max(this.shakeLeft, duration * 0.5);
    }
  }

  private triggerImpact(strength: number, duration: number, heavy: boolean): void {
    this.triggerShake(strength, duration);
    this.hitStopTicks = Math.max(this.hitStopTicks, heavy ? 4 : 2);
  }

  // --- Main Fixed-Tick Simulation Step --------------------------------------

  /** Advances simulation cleanly using fixed 1/60s ticks for frame-rate determinism. */
  public step(rawDelta: number): void {
    const dt = clamp(rawDelta, 0, 0.1);
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 6) {
      this.fixedTick(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps += 1;
    }
    // Preserve sub-tick compatibility if caller runs exact 1/60s steps or small deltas in tests
    if (steps === 0 && rawDelta > 0 && rawDelta < FIXED_DT * 0.95) {
      this.accumulator = 0;
      this.fixedTick(rawDelta);
    }
  }

  public fixedTick(dt = FIXED_DT): void {
    this.tick += 1;
    this.drainIntentQueue();

    let worldDt = dt;
    if (this.hitStopTicks > 0) {
      this.hitStopTicks -= 1;
      worldDt = dt * 0.05;
    }

    this.clock += worldDt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }
    for (let i = 0; i < this.toastQueue.length; i++) {
      this.toastQueue[i].age += dt;
    }
    if (this.p.readyFlash > 0) this.p.readyFlash = Math.max(0, this.p.readyFlash - dt);
    if (this.p.fullPulse > 0) this.p.fullPulse = Math.max(0, this.p.fullPulse - dt);

    this.stepPlayerPhysics(worldDt);
    this.stepCombat(worldDt);
    this.stepAutoAttack(worldDt);
    this.stepEnemies(worldDt);
    this.stepProjectiles(worldDt);
    this.stepZones(worldDt);
    this.stepPickups(worldDt);
    this.stepVfxAndNumbers(dt);
    this.stepCamera(dt);
  }

  private drainIntentQueue(): void {
    if (this.intentQueue.length === 0) return;
    const queue = this.intentQueue;
    this.intentQueue = [];
    for (const intent of queue) {
      switch (intent.type) {
        case 'activate_slot':
          this.tryActivate(intent.slot, intent.targetId);
          break;
        case 'activate_ult':
          this.tryActivateUlt(intent.targetId);
          break;
        case 'set_spec':
          this.setSpec(intent.specId);
          break;
        case 'cycle_spec':
          this.cycleSpec();
          break;
        case 'equip_item': {
          const item = this.p.bag.find((b) => b.id === intent.itemId);
          if (item) this.equipItem(item);
          break;
        }
        case 'unequip_slot':
          this.unequipSlot(intent.slot);
          break;
        case 'toggle_auto_target':
          this.toggleAutoTarget();
          break;
        case 'set_gear_tier':
          this.setGearTier(intent.tier);
          break;
      }
    }
  }

  private stepPlayerPhysics(delta: number): void {
    const pl = this.p;
    if (pl.dashLeft > 0) {
      pl.dashLeft -= delta;
      pl.vx = pl.facing * pl.dashSpeed;
      pl.vy = 0;
      const moved = this.moveBody(
        pl.x,
        pl.y,
        pl.vx,
        pl.vy,
        PLAYER_HALF_W,
        delta,
        pl.dropThroughActive,
      );
      pl.x = moved.x;
      pl.y = moved.y;
      pl.onFloor = moved.onFloor;
      stepAnim(pl.anim, delta, pl.vx, pl.vy, pl.onFloor, pl.facing, this.baseRunSpeed);
      return;
    }

    const kbAxis = (this.input.keyboardRight ? 1 : 0) - (this.input.keyboardLeft ? 1 : 0);
    const axis =
      this.input.controlActive && Math.abs(this.input.controlAxisX) > 0.001
        ? this.input.controlAxisX
        : kbAxis;
    const digital = this.input.controlActive && this.input.controlDigital;
    const accel = digital ? PAD_ACCEL : KEYBOARD_ACCEL;
    const friction = digital ? PAD_FRICTION : KEYBOARD_FRICTION;

    const runSpeed = this.effectiveRunSpeed();
    if (pl.movementLocked) {
      pl.vx = moveToward(pl.vx, 0, friction * 1.6 * delta);
    } else if (Math.abs(axis) > 0.01) {
      pl.vx = moveToward(pl.vx, axis * runSpeed, accel * delta);
      pl.facing = axis > 0 ? 1 : -1;
    } else if (pl.onFloor) {
      pl.vx = moveToward(pl.vx, 0, PAD_FRICTION * delta);
    } else {
      pl.vx = moveToward(pl.vx, 0, KEYBOARD_FRICTION * 0.25 * delta);
    }

    if (!pl.onFloor) {
      pl.vy += this.gravity * delta;
    }

    if (pl.onFloor && pl.vy >= 0) {
      pl.coyote = COYOTE_TIME;
      pl.jumping = false;
    } else {
      pl.coyote = Math.max(0, pl.coyote - delta);
    }

    if (pl.jumpPressed) {
      pl.jumpBuffer = JUMP_BUFFER_TIME;
      pl.jumpPressed = false;
    }
    pl.jumpBuffer = Math.max(0, pl.jumpBuffer - delta);

    if (pl.jumpBuffer > 0 && pl.coyote > 0 && !pl.movementLocked) {
      pl.vy = this.jumpVelocity;
      pl.jumpBuffer = 0;
      pl.coyote = 0;
      pl.jumping = true;
      pl.onFloor = false;
    }

    const jumpHeld =
      this.input.controlJumpHeld || this.input.keyboardJumpHeld || this.input.buttonJumpHeld;
    if (pl.jumping && !jumpHeld) {
      if (pl.vy >= 0) {
        pl.jumping = false;
      } else {
        const floorSpeed = Math.abs(this.jumpVelocity) * Math.sqrt(this.jumpCutMinHeight);
        if (pl.vy < -floorSpeed) {
          pl.vy = -floorSpeed;
        }
      }
    }

    const downHeld = this.input.keyboardDownHeld || pl.dropPressed;
    pl.dropPressed = false;
    if (downHeld) {
      if (!pl.dropLatch && pl.onFloor && !pl.dropThroughActive && pl.y < GROUND_Y - 4) {
        pl.dropLatch = true;
        pl.dropThroughActive = true;
        pl.dropTimer = DROP_THROUGH_TIME;
        pl.y += DROP_NUDGE;
        pl.vy = Math.max(pl.vy, 40);
        pl.onFloor = false;
      }
    } else {
      pl.dropLatch = false;
    }

    if (pl.dropThroughActive) {
      pl.dropTimer -= delta;
      if (pl.dropTimer <= 0) {
        pl.dropThroughActive = false;
      }
    }

    const moved = this.moveBody(
      pl.x,
      pl.y,
      pl.vx,
      pl.vy,
      PLAYER_HALF_W,
      delta,
      pl.dropThroughActive,
    );
    pl.x = moved.x;
    pl.y = moved.y;
    pl.vx = moved.vx;
    pl.vy = moved.vy;
    pl.onFloor = moved.onFloor;

    stepAnim(pl.anim, delta, pl.vx, pl.vy, pl.onFloor, pl.facing, runSpeed);
  }

  private moveBody(
    x: number,
    y: number,
    vx: number,
    vy: number,
    halfW: number,
    delta: number,
    ignoreOneWay: boolean,
  ): { x: number; y: number; vx: number; vy: number; onFloor: boolean } {
    let nx = x + vx * delta;
    let ny = y + vy * delta;
    let nvx = vx;
    let nvy = vy;
    let onFloor = false;

    if (nx < WALL_LEFT_X + halfW) {
      nx = WALL_LEFT_X + halfW;
      nvx = 0;
    } else if (nx > WALL_RIGHT_X - halfW) {
      nx = WALL_RIGHT_X - halfW;
      nvx = 0;
    }

    if (ny >= GROUND_Y) {
      ny = GROUND_Y;
      nvy = 0;
      onFloor = true;
    }

    if (!ignoreOneWay && nvy >= 0) {
      for (const plat of PLATFORMS) {
        const top = plat.y - plat.height * 0.5;
        const left = plat.x - plat.width * 0.5;
        const right = plat.x + plat.width * 0.5;
        if (nx + halfW > left && nx - halfW < right) {
          if (y <= top + 8 && ny >= top) {
            ny = top;
            nvy = 0;
            onFloor = true;
          }
        }
      }
    }

    return { x: nx, y: ny, vx: nvx, vy: nvy, onFloor };
  }

  private stepCombat(delta: number): void {
    const pl = this.p;
    if (this.pendingCharge) {
      this.pendingCharge.left -= delta;
      if (this.pendingCharge.left <= 0) {
        const pc = this.pendingCharge;
        this.pendingCharge = null;
        if (pc.targetId) {
          const target = this.enemies.find((e) => e.id === pc.targetId && !e.dead);
          if (target) {
            pl.x = pc.landingX;
            pl.y = pc.landingY;
            pl.vx = 0;
            pl.vy = 0;
          }
        }
        for (const e of this.enemiesInRadius(pl.x, pl.y, pc.spell.radiusTiles * TILE)) {
          this.deliverSpellHitToEnemy(pc.spell, e, 1.0);
        }
      }
    }

    if (pl.dead) {
      pl.respawnLeft -= delta;
      if (pl.respawnLeft <= 0) {
        this.triggerImmediateRespawn();
      }
      return;
    }

    for (let i = 0; i < pl.cooldowns.length; i++) {
      if (pl.cooldowns[i] <= 0) continue;
      pl.cooldowns[i] = Math.max(0, pl.cooldowns[i] - delta);
      if (pl.cooldowns[i] <= 0 && this.abilityAt(i)) {
        pl.readyFlash = 0.35;
        this.emitCue('ability_ready');
      }
    }

    if (pl.ultCooldown > 0) {
      pl.ultCooldown = Math.max(0, pl.ultCooldown - delta);
      if (pl.ultCooldown <= 0) {
        pl.readyFlash = 0.35;
        this.emitCue('ability_ready');
      }
    }

    pl.gcdLeft = Math.max(0, pl.gcdLeft - delta);
    if (pl.hpPotionCd > 0) pl.hpPotionCd = Math.max(0, pl.hpPotionCd - delta);
    if (pl.resPotionCd > 0) pl.resPotionCd = Math.max(0, pl.resPotionCd - delta);

    // Charge pool recharge
    for (const ability of pl.spec.abilities) {
      if (ability.max_charges <= 0) continue;
      let left = this.abilityCharges(ability);
      if (left >= ability.max_charges) {
        pl.chargeTimer[ability.spellId] = 0;
        continue;
      }
      let timer = (pl.chargeTimer[ability.spellId] ?? 0) - delta;
      if (timer <= 0) {
        left += 1;
        pl.chargeCount[ability.spellId] = left;
        timer = left >= ability.max_charges ? 0 : Math.max(ability.recharge, 0.1);
        pl.readyFlash = 0.35;
        this.emitCue('ability_ready');
      }
      pl.chargeTimer[ability.spellId] = timer;
    }

    pl.combatTimer += delta;

    // Tick toggle drain effects (e.g. Blazing Trail) and expire timed effects
    let effExpired = false;
    for (const [id, eff] of Object.entries(pl.activeEffects)) {
      if (eff.isToggle && eff.drainPctMaxHpPerSec && eff.drainPctMaxHpPerSec > 0) {
        if (!pl.godMode) {
          pl.hp = Math.max(1, pl.hp - pl.stats.max_hp * eff.drainPctMaxHpPerSec * delta);
        }
        pl.trailVfxAccum += delta;
        if (pl.trailVfxAccum >= 0.08) {
          pl.trailVfxAccum = 0;
          this.spawnVfx('trail', pl.x - pl.facing * 8, pl.y - 10, eff.color, pl.facing);
        }
        const threshold = eff.autoOffBelowHpPct ?? 0.15;
        if (pl.hp / Math.max(pl.stats.max_hp, 1) <= threshold) {
          for (const spellId of Array.from(pl.activeToggles)) {
            const sp = resolveSpell(spellId, null, this.overrides);
            if (sp && sp.applyEffectIds.includes(eff.effectId)) {
              this.deactivateToggle(sp);
            }
          }
          effExpired = true;
          this.showToast('Blazing Trail stopped (<15% HP)');
          this.emitCue('low_hp');
        }
      } else if (!eff.isToggle && this.clock >= eff.until) {
        delete pl.activeEffects[id];
        effExpired = true;
        if (eff.guardPose) pl.anim.guardActive = false;
      }
    }
    if (this.clock >= pl.absorbUntil && pl.absorb > 0) {
      pl.absorb = 0;
      pl.absorbMax = 0;
      pl.absorbVisualStyle = null;
    }
    if (effExpired) this.refreshStats();

    // Tick resource
    if (pl.spec.resource.kind === 'rage') {
      if (pl.combatTimer > OUT_OF_COMBAT_TIME && pl.resource > 0) {
        this.setResource(pl.resource - Number(pl.spec.resource.decay ?? 0) * delta);
      }
    } else if (pl.spec.resource.kind === 'mana') {
      const regen = Number(pl.spec.resource.regen ?? 0);
      const max = Number(pl.spec.resource.max ?? 120);
      if (regen > 0 && pl.resource < max) {
        this.setResource(pl.resource + regen * delta);
      }
    }

    if (pl.castAbility) {
      pl.castLeft -= delta;
      const progress = pl.castTotal > 0 ? clamp(1 - pl.castLeft / pl.castTotal, 0, 1) : 0;
      setCastProgressAnim(pl.anim, progress);
      if (pl.castLeft <= 0) {
        this.finishCast();
      }
    }
  }

  private stepAutoAttack(delta: number): void {
    const pl = this.p;
    if (pl.dead || pl.castAbility) return;
    if (pl.weaponIsRanged && (Math.abs(pl.vx) > 1 || Math.abs(pl.vy) > 1)) {
      return;
    }
    if (pl.swingTimer > 0) {
      pl.swingTimer = Math.max(0, pl.swingTimer - delta);
      if (pl.swingTimer > 0) return;
    }

    const target = this.nearestEnemy(
      pl.x,
      pl.y,
      pl.weaponRangeTiles * TILE,
      pl.autoTarget ? 0 : pl.facing,
    );
    if (!target) {
      // Weapon is ready; rest silently instead of cycling a fake 150ms bar while out of range.
      pl.swingTimer = 0;
      pl.swingTotal = 0;
      return;
    }

    const aps = effectiveAps(pl.weaponAps, pl.stats, pl.level);
    const swingInterval = 1 / Math.max(aps, 0.05);
    pl.swingTimer = swingInterval;
    pl.swingTotal = swingInterval;
    const guaranteed = this.clock < pl.guaranteedCritUntil;
    const hit = rollHit(
      pl.weaponDamageMin,
      pl.weaponDamageMax,
      pl.stats,
      guaranteed ? 1 : 0,
      () => this.worldRng.next(),
      pl.level,
    );
    if (guaranteed) pl.guaranteedCritUntil = 0;
    const gearDmg =
      ((this.gearTotals().weapon_dps ?? 0) + (pl.stats.weapon_power ?? 0)) /
      Math.max(aps, 0.2);
    const amount = hit.amount + gearDmg;

    if (pl.weaponIsRanged) {
      const ox = pl.x;
      const oy = pl.y - 40;
      const ax = target.x;
      const ay = target.y - 40;
      const len = Math.max(Math.hypot(ax - ox, ay - oy), 1);
      this.projectiles.push({
        id: this.uid('proj'),
        sourceId: pl.id,
        spellId: 'auto_attack_ranged',
        spellName: 'Staff Bolt',
        x: ox,
        y: oy,
        dx: (ax - ox) / len,
        dy: (ay - oy) / len,
        speed: 760,
        damage: amount,
        crit: hit.crit,
        school: pl.weaponSchool,
        color: schoolHex(pl.weaponSchool),
        radius: 7,
        lifetime: 2.0,
        age: 0,
        hostile: false,
        heavyImpact: false,
        knockbackPx: 0,
        targetEffectIds: [],
      });
      playShootAnim(pl.anim);
    } else {
      playAutoAttackAnim(pl.anim, aps);
      this.applyDamageToEnemy({
        sourceId: pl.id,
        targetId: target.id,
        spellId: 'auto_attack_melee',
        spellName: 'Auto Attack',
        amount,
        absorbed: 0,
        school: pl.weaponSchool,
        crit: hit.crit,
        heavyImpact: false,
      });
      this.triggerEquippedItemProcs(target);
    }
  }

  private stepEnemies(delta: number): void {
    const pl = this.p;
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - delta * 4.0);
      if (e.dead) {
        e.respawnLeft -= delta;
        if (e.respawnLeft <= 0) {
          e.dead = false;
          e.hp = e.maxHp;
          e.x = e.spawnX;
          e.y = e.spawnY;
          e.vx = 0;
          e.vy = 0;
          e.dropLeft = 0;
          e.attackWait = 1.2;
          e.flash = 0;
          e.spotted = false;
          e.aggroed = false;
          e.lastCombatAt = -999;
          e.slows = [];
          e.dots = [];
        }
        continue;
      }

      // Tick DoTs on enemy
      for (let i = e.dots.length - 1; i >= 0; i--) {
        const dot = e.dots[i];
        dot.remaining -= delta;
        dot.tickLeft -= delta;
        if (dot.tickLeft <= 0) {
          dot.tickLeft += dot.tickInterval;
          const hit = rollHit(
            dot.damageMin,
            dot.damageMax,
            pl.stats,
            0,
            () => this.worldRng.next(),
            pl.level,
          );
          this.applyDamageToEnemy({
            sourceId: dot.sourceId,
            targetId: e.id,
            spellId: dot.effectId,
            spellName: resolveEffect(dot.effectId, this.overrides)?.name ?? 'Burn',
            amount: hit.amount,
            absorbed: 0,
            school: dot.school,
            crit: hit.crit,
            isDot: true,
          });
          if (e.dead) break;
        }
        if (dot.remaining <= 0) e.dots.splice(i, 1);
      }
      if (e.dead) continue;

      // Prune expired slows
      e.slows = e.slows.filter((s) => this.clock < s.until);

      if (e.behavior === 'stationary_dummy') {
        if (e.castLeft > 0) {
          e.castLeft = Math.max(0, e.castLeft - delta);
          if (e.castLeft <= 0) {
            e.castTotal = 0;
            const spell = resolveSpell(e.spellId, null, this.overrides);
            if (!pl.dead && spell && Math.hypot(pl.x - e.x, pl.y - e.y) <= e.attackRange) {
              this.damagePlayer(
                rollRange(spell.damageMin, spell.damageMax, () => this.worldRng.next()),
                spell.school,
                0,
                e.x,
                false,
                e.level,
                e.name,
                spell.name,
              );
            }
          }
        } else {
          e.attackWait -= delta;
          if (e.attackWait <= 0 && !pl.dead && Math.hypot(pl.x - e.x, pl.y - e.y) <= e.attackRange) {
            e.castTotal = e.castTime;
            e.castLeft = e.castTime;
            e.attackWait = e.attackInterval;
            e.lastCombatAt = this.clock;
          }
        }
        continue;
      }

      if (e.castLeft > 0) {
        e.castLeft = Math.max(0, e.castLeft - delta);
        e.vx = moveToward(e.vx, 0, ENEMY_ACCEL * delta);
        setCastProgressAnim(e.anim, e.castTotal > 0 ? clamp(1 - e.castLeft / e.castTotal, 0, 1) : 0);
        if (e.castLeft <= 0) {
          this.resolveEnemyCast(e);
        }
      } else {
        e.noticeLeft = Math.max(0, e.noticeLeft - delta);
        e.attackWait = Math.max(0, e.attackWait - delta);
        this.thinkEnemy(e, delta);
      }

      if (e.dropLeft > 0) e.dropLeft -= delta;
      if (!e.onFloor) e.vy += ENEMY_GRAVITY * delta;

      const moved = this.moveBody(e.x, e.y, e.vx, e.vy, ENEMY_HALF_W, delta, e.dropLeft > 0);
      e.x = moved.x;
      e.y = moved.y;
      e.vx = moved.vx;
      e.vy = moved.vy;
      e.onFloor = moved.onFloor;

      stepAnim(e.anim, delta, e.vx, e.vy, e.onFloor, e.facing, e.moveSpeed || 120);
    }
  }

  private effectiveEnemySpeed(e: InternalEnemy): number {
    const strongestSlow = e.slows.reduce((max, s) => Math.max(max, s.amount), 0);
    return e.moveSpeed * clamp(1 - strongestSlow, 0.25, 1);
  }

  private thinkEnemy(e: InternalEnemy, delta: number): void {
    const pl = this.p;
    const dist = Math.hypot(pl.x - e.x, pl.y - e.y);
    const canAct = !pl.dead;
    const effSpeed = this.effectiveEnemySpeed(e);

    if (
      e.behavior === 'melee_chaser' ||
      e.behavior === 'heavy_melee' ||
      e.behavior === 'swarmer'
    ) {
      e.hopWait = Math.max(0, e.hopWait - delta);
      e.hopRest = Math.max(0, e.hopRest - delta);
      this.settleEnemyHop(e);

      if (!canAct) {
        this.patrolEnemy(e, delta);
        return;
      }
      const inRange = dist <= e.aggroRange;
      if (inRange && !e.aggroed) this.spotPlayer(e);
      e.aggroed = inRange;
      if (!e.aggroed) {
        this.patrolEnemy(e, delta);
        return;
      }
      if (dist <= e.attackRange && e.attackWait <= 0 && e.noticeLeft <= 0) {
        this.beginEnemyCast(e, e.castLabel, e.castTime);
        return;
      }
      this.chaseEnemy(e, delta, effSpeed);
    } else if (e.behavior === 'ranged_kiter') {
      if (!canAct) {
        e.vx = moveToward(e.vx, 0, ENEMY_ACCEL * delta);
        return;
      }
      const inRange = dist <= e.aggroRange;
      if (inRange && !e.aggroed) this.spotPlayer(e);
      e.aggroed = inRange;
      if (!e.aggroed) {
        e.vx = moveToward(e.vx, 0, ENEMY_ACCEL * delta);
        return;
      }
      if (dist <= e.attackRange && e.attackWait <= 0 && e.noticeLeft <= 0) {
        this.beginEnemyCast(e, e.castLabel, e.castTime);
        return;
      }
      const dx = pl.x - e.x;
      if (dist < e.keepMin) {
        this.walkEnemy(e, -Math.sign(dx), delta, effSpeed * 0.78);
      } else if (dist > e.keepMax) {
        this.walkEnemy(e, Math.sign(dx), delta, effSpeed);
      } else {
        e.vx = moveToward(e.vx, 0, ENEMY_ACCEL * delta);
        if (Math.abs(dx) > 4) e.facing = dx > 0 ? 1 : -1;
      }
    } else if (e.behavior === 'ledge_sniper') {
      e.hopWait = Math.max(0, e.hopWait - delta);
      e.hopRest = Math.max(0, e.hopRest - delta);
      this.settleEnemyHop(e);
      if (!canAct) {
        this.patrolEnemy(e, delta);
        return;
      }
      const inRange = dist <= e.aggroRange;
      if (inRange && !e.aggroed) this.spotPlayer(e);
      e.aggroed = inRange;
      if (!e.aggroed) {
        this.patrolEnemy(e, delta);
        return;
      }
      // Bone Archer prefers sniping from perches; retreats along ledge or climbs up if on ground
      if (e.y >= GROUND_Y - 4) {
        const nearestLedge = PLATFORMS.reduce(
          (best, p) => (Math.abs(p.x - e.x) < Math.abs(best.x - e.x) ? p : best),
          PLATFORMS[0],
        );
        if (nearestLedge && e.y - (nearestLedge.y - nearestLedge.height * 0.5) <= CLIMB_REACH) {
          this.hopEnemy(e, e.y - (nearestLedge.y - nearestLedge.height * 0.5), Math.sign(nearestLedge.x - e.x));
        }
      }
      if (dist <= e.attackRange && e.attackWait <= 0 && e.noticeLeft <= 0) {
        this.beginEnemyCast(e, e.castLabel, e.castTime);
        return;
      }
      const dx = pl.x - e.x;
      if (dist < e.keepMin) {
        // Stay on ledge if possible rather than walking off edge
        const onLedge = PLATFORMS.find((p) => Math.abs(e.y - (p.y - p.height * 0.5)) <= 8 && Math.abs(e.x - p.x) <= p.width * 0.5);
        if (!onLedge || Math.abs(e.x - onLedge.x) < onLedge.width * 0.42) {
          this.walkEnemy(e, -Math.sign(dx), delta, effSpeed * 0.75);
        } else {
          e.vx = moveToward(e.vx, 0, ENEMY_ACCEL * delta);
        }
      } else {
        e.vx = moveToward(e.vx, 0, ENEMY_ACCEL * delta);
      }
      if (Math.abs(dx) > 4) e.facing = dx > 0 ? 1 : -1;
    }
  }

  private spotPlayer(e: InternalEnemy): void {
    if (e.spotted) return;
    e.spotted = true;
    e.noticeLeft = Math.max(e.aggroNotice, 0);
    e.attackWait = Math.max(e.attackWait, e.noticeLeft + 0.15);
    this.popText(e.x, e.y - 110, '!', '#d99947');
    e.anim.hurt = 1.0;
  }

  private beginEnemyCast(e: InternalEnemy, label: string, duration: number): void {
    if (e.noticeLeft > 0) return;
    e.castLabel = label;
    e.castTotal = Math.max(duration, 0.05);
    e.castLeft = e.castTotal;
    e.attackWait = e.attackInterval;
    if (Math.abs(this.p.x - e.x) > 2) e.facing = this.p.x > e.x ? 1 : -1;
    startCastAnim(e.anim, 'cast_raise');
  }

  private resolveEnemyCast(e: InternalEnemy): void {
    const pl = this.p;
    e.castTotal = 0;
    e.castLeft = 0;
    releaseCastAnim(e.anim);
    const spell = resolveSpell(e.spellId, null, this.overrides);
    if (!spell) return;

    if (spell.delivery === 'projectile') {
      if (pl.dead) return;
      const ox = e.x;
      const oy = e.y - 46;
      const ax = pl.x;
      const ay = pl.y - 44;
      const len = Math.max(Math.hypot(ax - ox, ay - oy), 1);
      this.projectiles.push({
        id: this.uid('ebolt'),
        sourceId: e.id,
        spellId: spell.id,
        spellName: spell.name,
        x: ox,
        y: oy,
        dx: (ax - ox) / len,
        dy: (ay - oy) / len,
        speed: Math.max(spell.projectileSpeed, 300),
        damage: rollRange(spell.damageMin, spell.damageMax, () => this.worldRng.next()),
        crit: false,
        school: spell.school,
        color: spell.fxColor || schoolHex(spell.school),
        radius: e.kind === 'archer' ? 8 : 7,
        lifetime: 3.0,
        age: 0,
        hostile: true,
        sourceLevel: e.level,
        heavyImpact: spell.heavyImpact,
        knockbackPx: spell.knockbackPx,
        targetEffectIds: [],
      });
    } else {
      playAbilityAnim(e.anim, spell.anim || 'slash_quick', spell.animSpeed);
      if (!pl.dead && Math.hypot(pl.x - e.x, pl.y - e.y) <= e.attackRange + 26) {
        this.damagePlayer(
          rollRange(spell.damageMin, spell.damageMax, () => this.worldRng.next()),
          spell.school,
          spell.knockbackPx,
          e.x,
          spell.heavyImpact,
          e.level,
          e.name,
          spell.name,
        );
      }
    }
  }

  private walkEnemy(e: InternalEnemy, dir: number, delta: number, speed: number): void {
    e.vx = moveToward(e.vx, dir * speed, ENEMY_ACCEL * delta);
    if (Math.abs(dir) > 0.01) e.facing = dir > 0 ? 1 : -1;
  }

  private patrolEnemy(e: InternalEnemy, delta: number): void {
    const speed = e.patrolSpeed * (e.slows.length > 0 ? 0.7 : 1);
    const offset = e.x - e.homeX;
    if (offset >= e.patrolRange) e.patrolDir = -1;
    else if (offset <= -e.patrolRange) e.patrolDir = 1;
    this.walkEnemy(e, e.patrolDir, delta, speed);
  }

  private chaseEnemy(e: InternalEnemy, delta: number, effSpeed: number): void {
    const pl = this.p;
    const dx = pl.x - e.x;
    if (!e.onFloor && e.hopDir !== 0) {
      e.hopDir = dx > 0 ? 1 : -1;
      e.vx = e.hopDir * effSpeed * HOP_BOOST;
      e.facing = e.hopDir > 0 ? 1 : -1;
      return;
    }
    e.hopDir = 0;
    const rise = e.y - pl.y;
    if (rise < -70 && Math.abs(dx) < 50 && e.onFloor && e.y < GROUND_Y - 4) {
      e.dropLeft = 0.22;
      e.y += 2;
      e.onFloor = false;
      return;
    }
    let goalX = pl.x;
    if (rise > 40) {
      if (rise <= CLIMB_REACH) {
        this.walkEnemy(e, Math.sign(dx), delta, effSpeed);
        if (this.withinHopReach(e, rise, effSpeed)) {
          this.hopEnemy(e, rise, Math.sign(dx));
        }
        return;
      }
      const step = this.pickStepLedge(e);
      if (step) {
        goalX = step.x;
        const halfW = step.width * 0.5;
        const stepUp = e.y - (step.y - step.height * 0.5);
        if (Math.abs(goalX - e.x) < halfW - 24) {
          this.hopEnemy(e, stepUp, Math.sign(pl.x - e.x));
          return;
        }
      }
    }
    this.walkEnemy(e, Math.sign(goalX - e.x), delta, effSpeed);
  }

  private withinHopReach(e: InternalEnemy, rise: number, effSpeed: number): boolean {
    const pl = this.p;
    const ledge = PLATFORMS.find((p) => {
      const top = p.y - p.height * 0.5;
      return Math.abs(top - pl.y) <= 8 && Math.abs(p.x - pl.x) <= p.width * 0.5;
    });
    if (!ledge) return Math.abs(pl.x - e.x) < 200;
    const edgeGap = Math.max(0, Math.abs(ledge.x - e.x) - ledge.width * 0.5);
    const launch = Math.sqrt(2 * ENEMY_GRAVITY * clamp(rise + 20, 40, MAX_JUMP_HEIGHT));
    const airtime =
      (launch + Math.sqrt(Math.max(0, launch * launch - 2 * ENEMY_GRAVITY * rise))) /
      ENEMY_GRAVITY;
    return edgeGap <= effSpeed * HOP_BOOST * airtime - 14;
  }

  private hopEnemy(e: InternalEnemy, height: number, dir: number): void {
    if (e.hopRest > 0 || e.hopWait > 0 || !e.onFloor) return;
    e.vy = -Math.sqrt(2 * ENEMY_GRAVITY * clamp(height + 20, 40, MAX_JUMP_HEIGHT));
    e.onFloor = false;
    e.hopDir = dir >= 0 ? 1 : -1;
    e.hopWait = 0.5;
    e.hopAirborne = true;
    e.hopLeftGround = false;
    e.hopStartY = e.y;
  }

  private settleEnemyHop(e: InternalEnemy): void {
    if (!e.hopAirborne) return;
    if (!e.onFloor) {
      e.hopLeftGround = true;
      return;
    }
    if (!e.hopLeftGround) return;
    e.hopAirborne = false;
    if (e.y < e.hopStartY - 8) {
      e.hopFails = 0;
      return;
    }
    e.hopFails += 1;
    if (e.hopFails >= HOP_FAILS_BEFORE_REST) {
      e.hopFails = 0;
      e.hopRest = Math.max(e.hopRestTime, 0);
    }
  }

  private pickStepLedge(e: InternalEnemy): PlatformDef | null {
    const pl = this.p;
    let best: PlatformDef | null = null;
    let bestGap = Infinity;
    for (const p of PLATFORMS) {
      const top = p.y - p.height * 0.5;
      const stepUp = e.y - top;
      if (stepUp < 30 || stepUp > CLIMB_REACH) continue;
      if (top < pl.y - 8) continue;
      const gap = Math.abs(top - pl.y);
      if (gap < bestGap) {
        bestGap = gap;
        best = p;
      }
    }
    return best;
  }

  private stepProjectiles(delta: number): void {
    const pl = this.p;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.age += delta;
      proj.x += proj.dx * proj.speed * delta;
      proj.y += proj.dy * proj.speed * delta;

      if (proj.hostile) {
        if (!pl.dead && Math.hypot(pl.x - proj.x, pl.y - 40 - proj.y) <= proj.radius + 26) {
          const attacker = this.enemies.find((e) => e.id === proj.sourceId);
          this.damagePlayer(
            proj.damage,
            proj.school,
            proj.knockbackPx,
            proj.x,
            proj.heavyImpact,
            proj.sourceLevel ?? 1,
            attacker?.name ?? 'Enemy Ranged',
            proj.spellName,
          );
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        let hitEnemy = false;
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - proj.x, e.y - 30 - proj.y) <= proj.radius + 22) {
            this.applyDamageToEnemy({
              sourceId: proj.sourceId,
              targetId: e.id,
              spellId: proj.spellId,
              spellName: proj.spellName,
              amount: proj.damage,
              absorbed: 0,
              school: proj.school,
              crit: proj.crit,
              heavyImpact: proj.heavyImpact,
            });
            for (const effId of proj.targetEffectIds) {
              this.applyEffectToEnemy(effId, e, proj.sourceId);
            }
            if (proj.knockbackPx > 0 && !e.dead && e.kind !== 'dummy') {
              const dir = Math.sign(proj.dx) || 1;
              e.x = clamp(e.x + dir * proj.knockbackPx, WALL_LEFT_X + ENEMY_HALF_W, WALL_RIGHT_X - ENEMY_HALF_W);
            }
            this.triggerEquippedItemProcs(e, proj.crit);
            hitEnemy = true;
            break;
          }
        }
        if (hitEnemy) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (proj.age >= proj.lifetime) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private stepZones(delta: number): void {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.age += delta;
      z.tick += delta;
      z.pulse = (z.pulse + delta * 1.6) % 1.0;
      if (z.tick >= z.tickInterval) {
        z.tick -= z.tickInterval;
        for (const e of this.enemiesInRadius(z.x, z.y, z.radius)) {
          const hit = rollHit(
            z.damageMin,
            z.damageMax,
            this.p.stats,
            0,
            () => this.worldRng.next(),
            this.p.level,
          );
          this.applyDamageToEnemy({
            sourceId: z.sourceId,
            targetId: e.id,
            spellId: z.spellId,
            spellName: z.spellName,
            amount: hit.amount,
            absorbed: 0,
            school: z.school,
            crit: hit.crit,
            isDot: true,
          });
        }
      }
      if (z.age >= z.duration) {
        this.zones.splice(i, 1);
      }
    }
  }

  private stepPickups(delta: number): void {
    const pl = this.p;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const l = this.pickups[i];
      l.age += delta;
      if (l.age > 30) {
        this.pickups.splice(i, 1);
        continue;
      }
      const dx = pl.x - l.x;
      const dy = pl.y - 20 - l.y;
      const dist = Math.hypot(dx, dy);
      if (l.magnetized || (l.age > 0.25 && dist < 112)) {
        l.magnetized = true;
        const len = Math.max(dist, 0.001);
        const pullX = (dx / len) * 640;
        const pullY = (dy / len) * 640;
        l.vx = lerp(l.vx, pullX, clamp(delta * 9, 0, 1));
        l.vy = lerp(l.vy, pullY, clamp(delta * 9, 0, 1));
        l.x += l.vx * delta;
        l.y += l.vy * delta;
        if (dist <= 26) {
          if (l.item) {
            pl.bag.push(l.item);
            this.popText(l.x, l.y - 18, `+ ${l.item.display_name}`, rarityColor(l.item.rarity));
            this.pushToast(
              'loot',
              l.item.display_name,
              formatItemBonusText(l.item),
              rarityColor(l.item.rarity),
            );
          } else if (l.gold > 0) {
            pl.gold += l.gold;
            this.popText(l.x, l.y - 18, `+${l.gold} GOLD`, '#d99947');
          }
          this.emitCue('pickup');
          this.onSaveDirty?.();
          this.pickups.splice(i, 1);
        }
        continue;
      }

      l.vy += 1500 * delta;
      l.x += l.vx * delta;
      l.y += l.vy * delta;
      if (l.y >= l.restY) {
        l.y = l.restY;
        l.vy = -l.vy * 0.42;
        l.vx *= 0.62;
        if (Math.abs(l.vy) < 45) {
          l.vx = 0;
          l.vy = 0;
        }
      }
    }
  }

  private stepVfxAndNumbers(delta: number): void {
    for (let i = this.vfxBursts.length - 1; i >= 0; i--) {
      const b = this.vfxBursts[i];
      b.age += delta;
      if (b.age >= b.duration) this.vfxBursts.splice(i, 1);
    }
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const d = this.damageNumbers[i];
      d.age += delta;
      d.vy += 1100 * delta;
      d.x += d.vx * delta;
      d.y += d.vy * delta;
      if (d.age >= 0.78) this.damageNumbers.splice(i, 1);
    }
  }

  private stepCamera(delta: number): void {
    const desired = this.p.x + this.p.facing * 64;
    const weight = 1 - Math.exp(-8.0 * delta);
    this.cameraX = clamp(
      lerp(this.cameraX, desired, weight),
      VIEW_WIDTH * 0.5,
      ARENA_WIDTH - VIEW_WIDTH * 0.5,
    );

    if (this.shakeLeft <= 0) {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.shakeRot = 0;
      return;
    }
    this.shakeLeft = Math.max(0, this.shakeLeft - delta);
    const falloff = this.shakeLeft / Math.max(this.shakeSpan, 0.001);
    const w = this.shakeAmp * falloff * falloff;
    this.shakeOffsetX = rollRange(-1, 1, () => this.cosmeticRng.next()) * 13 * w;
    this.shakeOffsetY = rollRange(-0.7, 0.7, () => this.cosmeticRng.next()) * 9 * w;
    this.shakeRot = rollRange(-0.028, 0.028, () => this.cosmeticRng.next()) * w;
  }

  // --- Tuning Compatibility & Dev Actions -----------------------------------

  private captureTuningDefaults(): void {
    this.tuningDefaults = {};
    for (const e of this.tuningEntries()) {
      this.tuningDefaults[e.id] = e.get();
    }
  }

  private captureCombatTuningDefaults(): void {
    for (const ability of this.p.spec.abilities) {
      this.tuningDefaults[`cd_${ability.id}`] = ability.cooldown;
      this.tuningDefaults[`cost_${ability.id}`] = ability.cost;
    }
  }

  public tuningEntries(): TuningEntry[] {
    const entries: TuningEntry[] = [
      {
        id: 'run_speed',
        label: 'Run speed',
        group: 'Movement',
        min: 120,
        max: 600,
        step: 4,
        format: 'number',
        defaultValue: this.tuningDefaults.run_speed ?? 288,
        get: () => this.baseRunSpeed,
        set: (v) => this.setPhysicsOverride('run_speed', v),
      },
      {
        id: 'jump_speed',
        label: 'Jump speed',
        group: 'Movement',
        min: -1200,
        max: -300,
        step: 10,
        format: 'number',
        defaultValue: this.tuningDefaults.jump_speed ?? -740,
        get: () => this.jumpVelocity,
        set: (v) => this.setPhysicsOverride('jump_speed', v),
      },
      {
        id: 'gravity',
        label: 'Gravity',
        group: 'Movement',
        min: 800,
        max: 3400,
        step: 25,
        format: 'number',
        defaultValue: this.tuningDefaults.gravity ?? 1900,
        get: () => this.gravity,
        set: (v) => this.setPhysicsOverride('gravity', v),
      },
      {
        id: 'jump_cut_min',
        label: 'Jump cut floor',
        group: 'Movement',
        min: 0,
        max: 1,
        step: 0.02,
        format: 'pct',
        defaultValue: this.tuningDefaults.jump_cut_min ?? 0.6,
        get: () => this.jumpCutMinHeight,
        set: (v) => this.setPhysicsOverride('jump_cut_min', v),
      },
      {
        id: 'full_speed_at',
        label: 'Full speed at (T35)',
        group: 'Movement',
        min: 0.05,
        max: 0.4,
        step: 0.01,
        format: 'pct',
        defaultValue: this.tuningDefaults.full_speed_at ?? 0.1,
        get: () => this.settings.full_speed_at,
        set: (v) => {
          this.settings.full_speed_at = v;
          this.onSettingsRuntimeChange?.({ full_speed_at: v });
        },
      },
      {
        id: 'joystick_radius',
        label: 'Joystick radius',
        group: 'Movement',
        min: 56,
        max: 128,
        step: 4,
        format: 'number',
        defaultValue: this.tuningDefaults.joystick_radius ?? 84,
        get: () => this.settings.joystick_radius,
        set: (v) => {
          this.settings.joystick_radius = v;
          this.onSettingsRuntimeChange?.({ joystick_radius: v });
        },
      },
      {
        id: 'pad_size',
        label: 'Pad size',
        group: 'Movement',
        min: 0.7,
        max: 1.4,
        step: 0.05,
        format: 'pct',
        defaultValue: this.tuningDefaults.pad_size ?? 1.0,
        get: () => this.settings.pad_size,
        set: (v) => {
          this.settings.pad_size = v;
          this.onSettingsRuntimeChange?.({ pad_size: v });
        },
      },
      {
        id: 'max_alive',
        label: 'Max live enemies',
        group: 'Performance',
        min: 1,
        max: 30,
        step: 1,
        format: 'number',
        defaultValue: this.tuningDefaults.max_alive ?? 14,
        get: () => this.maxAlive,
        set: (v) => this.setPhysicsOverride('max_alive', Math.round(v)),
      },
      {
        id: 'player_level',
        label: 'Character Level',
        group: 'Combat',
        min: 1,
        max: 50,
        step: 1,
        format: 'number',
        defaultValue: this.tuningDefaults.player_level ?? 1,
        get: () => this.p.level,
        set: (v) => this.setLevel(v),
      },
    ];

    for (const ability of this.p.spec.abilities) {
      entries.push({
        id: `cd_${ability.id}`,
        label: `${ability.name} cooldown`,
        group: 'Combat',
        min: 0,
        max: 30,
        step: 0.1,
        format: 'sec',
        defaultValue: this.tuningDefaults[`cd_${ability.id}`] ?? ability.cooldown,
        get: () => ability.cooldown,
        set: (v) => this.setSpellOverride(ability.spellId, 'cooldown', v),
      });
      entries.push({
        id: `cost_${ability.id}`,
        label: `${ability.name} cost`,
        group: 'Combat',
        min: 0,
        max: 100,
        step: 1,
        format: 'number',
        defaultValue: this.tuningDefaults[`cost_${ability.id}`] ?? ability.cost,
        get: () => ability.cost,
        set: (v) => this.setSpellOverride(ability.spellId, 'cost', v),
      });
    }
    return entries;
  }

  public setTuningValue(id: string, value: number): void {
    const entry = this.tuningEntries().find((e) => e.id === id);
    if (!entry) return;
    entry.set(clamp(value, entry.min, entry.max));
  }

  public resetAllTuning(): void {
    this.resetOverrides();
  }

  public spawnEnemy(): boolean {
    return this.spawnArchetype('enemy_vault_grunt') > 0;
  }

  public teleportNext(): boolean {
    if (SPAWN_MARKERS.length === 0) return false;
    const marker = SPAWN_MARKERS[this.markerIndex % SPAWN_MARKERS.length];
    this.markerIndex += 1;
    this.p.x = marker.x;
    this.p.y = marker.y - 8;
    this.p.vx = 0;
    this.p.vy = 0;
    return true;
  }

  public toggleGodMode(): boolean {
    this.p.godMode = !this.p.godMode;
    return this.p.godMode;
  }

  // --- Snapshots for Canvas & React HUD -------------------------------------

  public activeBuffIds(): string[] {
    return Object.entries(this.p.activeEffects)
      .filter(([, e]) => e.isToggle || this.clock < e.until)
      .map(([id]) => id);
  }

  public absorbRemaining(): number {
    return this.clock < this.p.absorbUntil ? this.p.absorb : 0;
  }

  private enemyTier(e: InternalEnemy): EnemyTier {
    if (e.archetypeId.includes('boss')) return 'boss';
    if (e.isElite || e.kind === 'brute') return 'elite';
    return 'normal';
  }

  private enemyDebuffs(e: InternalEnemy): EnemyDebuffSummary[] {
    const out: EnemyDebuffSummary[] = [];
    for (const s of e.slows) {
      const rem = Math.max(0, s.until - this.clock);
      if (rem <= 0) continue;
      const eff = resolveEffect(s.effectId, this.overrides);
      out.push({
        id: s.effectId,
        name: eff?.name ?? 'Slowed',
        remaining: rem,
        color: eff?.color ?? '#73ccff',
      });
    }
    for (const d of e.dots) {
      if (d.remaining <= 0) continue;
      const eff = resolveEffect(d.effectId, this.overrides);
      out.push({
        id: d.effectId,
        name: eff?.name ?? 'Burning',
        remaining: d.remaining,
        color: eff?.color ?? '#f27a2e',
      });
    }
    return out;
  }

  private isEnemyInCombat(e: InternalEnemy): boolean {
    if (e.dead) return false;
    return (
      e.aggroed ||
      e.castLeft > 0 ||
      e.hp < e.maxHp ||
      e.dots.length > 0 ||
      (e.lastCombatAt >= 0 && this.clock - e.lastCombatAt < 6.0)
    );
  }

  private toEnemySnapshot(e: InternalEnemy): EnemySnapshot {
    return {
      id: e.id,
      archetypeId: e.archetypeId,
      kind: e.kind,
      tier: this.enemyTier(e),
      name: e.name,
      level: e.level,
      x: e.x,
      y: e.y,
      vx: e.vx,
      vy: e.vy,
      facing: e.facing,
      hp: e.hp,
      maxHp: e.maxHp,
      dead: e.dead,
      isElite: e.isElite,
      isCasting: e.castLeft > 0,
      castLabel: e.castLabel,
      castProgress: e.castTotal > 0 ? clamp(1 - e.castLeft / e.castTotal, 0, 1) : 0,
      aggroed: e.aggroed,
      inCombat: this.isEnemyInCombat(e),
      slowed: e.slows.length > 0,
      burning: e.dots.length > 0,
      debuffs: this.enemyDebuffs(e),
      flash: e.flash,
      gearSpec: e.gearSpec,
      bodyTint: e.bodyTint,
      scale: e.scale,
      anim: e.anim,
    };
  }

  public getFastHudTelemetry(): FastHudTelemetry {
    const pl = this.p;
    const out = this.fastTelemetryCache;
    for (let i = 0; i < SLOT_COUNT; i++) {
      const tot = this.cooldownTotal(i);
      const cd = pl.cooldowns[i] ?? 0;
      out.cooldownFracs[i] = tot > 0 && cd > 0 ? clamp(cd / tot, 0, 1) : 0;
      out.cooldownsLeft[i] = cd;
      out.readyFlashSlots[i] = cd <= 0.001 && pl.readyFlash > 0 ? clamp(pl.readyFlash / 0.35, 0, 1) : 0;
    }
    const ultTot = this.ultCooldownTotal();
    out.hp = pl.hp;
    out.maxHp = pl.stats.max_hp;
    out.absorbRemaining = this.absorbRemaining();
    out.resource = pl.resource;
    out.resourceMax = Number(pl.spec.resource.max ?? 100);
    out.rollingDps = this.computeRollingDps();
    out.peakDps = Math.max(this.peakDps, out.rollingDps);
    out.isCasting = pl.castAbility !== null;
    out.castProgress = pl.castTotal > 0 ? clamp(1 - pl.castLeft / pl.castTotal, 0, 1) : 0;
    out.swingFrac = pl.swingTotal > 0 ? clamp(1 - pl.swingTimer / pl.swingTotal, 0, 1) : 0;
    out.hpPotionCdFrac = pl.hpPotionCd > 0 ? clamp(pl.hpPotionCd / 15.0, 0, 1) : 0;
    out.resPotionCdFrac = pl.resPotionCd > 0 ? clamp(pl.resPotionCd / 15.0, 0, 1) : 0;
    out.ultCooldownFrac = ultTot > 0 && pl.ultCooldown > 0 ? clamp(pl.ultCooldown / ultTot, 0, 1) : 0;
    out.ultCooldownLeft = pl.ultCooldown;
    out.playerReadyFlash = pl.readyFlash;
    return out;
  }

  public getHudState(): HudState {
    const pl = this.p;
    const buffs = Object.values(pl.activeEffects)
      .filter((e) => e.isToggle || this.clock < e.until)
      .map((e) => ({
        id: e.effectId,
        name: e.name,
        remaining: e.isToggle ? 999 : Math.max(0, e.until - this.clock),
        color: e.color,
      }));

    const cooldownTotals = Array.from({ length: SLOT_COUNT }, (_, i) => this.cooldownTotal(i));
    const abilityCharges = Array.from({ length: SLOT_COUNT }, (_, i) =>
      this.abilityCharges(this.abilityAt(i)),
    );
    const abilityChargeMaxes = Array.from({ length: SLOT_COUNT }, (_, i) =>
      this.abilityAt(i)?.max_charges ?? 0,
    );

    const aliveEnemies = this.enemies.filter((e) => !e.dead).length;
    const entities =
      1 +
      this.enemies.length +
      this.projectiles.length +
      this.zones.length +
      this.pickups.length +
      this.damageNumbers.length +
      this.vfxBursts.length;

    const selectedEnemy = this.selectedTargetId
      ? this.enemies.find((e) => e.id === this.selectedTargetId) ?? null
      : null;

    const playerSnap: PlayerSnapshot = {
      id: pl.id,
      x: pl.x,
      y: pl.y,
      vx: pl.vx,
      vy: pl.vy,
      facing: pl.facing,
      onFloor: pl.onFloor,
      specId: pl.spec.id,
      specName: pl.spec.display_name,
      role: pl.spec.role,
      level: pl.level,
      hp: pl.hp,
      maxHp: pl.stats.max_hp,
      resource: pl.resource,
      resourceMax: Number(pl.spec.resource.max ?? 100),
      resourceKind: pl.spec.resource.kind,
      charges: pl.charges,
      chargesMax: pl.spec.aspectPoints.max,
      aspectPointLabel: pl.spec.aspectPoints.label,
      aspectPointColor: pl.spec.aspectPoints.color,
      isCasting: pl.castAbility !== null,
      castName: pl.castAbility?.name ?? '',
      castProgress:
        pl.castTotal > 0 ? clamp(1 - pl.castLeft / pl.castTotal, 0, 1) : 0,
      isDead: pl.dead,
      godMode: pl.godMode,
      autoTarget: pl.autoTarget,
      absorbRemaining: this.absorbRemaining(),
      absorbMax: pl.absorbMax,
      absorbVisualStyle: this.absorbRemaining() > 0 ? pl.absorbVisualStyle : null,
      activeToggles: Array.from(pl.activeToggles),
      buffs,
      cooldowns: [...pl.cooldowns],
      cooldownTotals,
      ultCooldown: pl.ultCooldown,
      ultCooldownTotal: this.ultCooldownTotal(),
      abilityCharges,
      abilityChargeMaxes,
      gcdLeft: pl.gcdLeft,
      gcdTotal: pl.gcdTotal,
      swingProgress:
        pl.swingTotal > 0 ? clamp(1 - pl.swingTimer / pl.swingTotal, 0, 1) : 0,
      hpPotionCharges: pl.hpPotionCharges,
      hpPotionMax: 3,
      hpPotionCd: pl.hpPotionCd,
      hpPotionCdTotal: 15.0,
      resPotionCharges: pl.resPotionCharges,
      resPotionMax: 3,
      resPotionCd: pl.resPotionCd,
      resPotionCdTotal: 15.0,
      weaponName: pl.weaponName,
      weaponKind: pl.weaponKind,
      weaponHasShield: pl.weaponHasShield,
      weaponHoldAngleDeg: pl.weaponHoldAngleDeg,
      weaponGripOffset: pl.weaponGripOffset,
      weaponVisualScale: pl.weaponVisualScale,
      weaponIsRanged: pl.weaponIsRanged,
      weaponAps: effectiveAps(pl.weaponAps, pl.stats, pl.level),
      weaponDps: this.weaponDps(),
      gearTier: pl.gearTier,
      stats: { ...pl.stats },
      abilities: pl.spec.abilities,
      ultAbility: pl.spec.ultAbility,
      passives: pl.spec.passives,
      readyFlash: pl.readyFlash,
      fullPulse: pl.fullPulse,
      effectiveRunSpeed: this.effectiveRunSpeed(),
      anim: pl.anim,
    };

    return {
      tick: this.tick,
      player: playerSnap,
      selectedTargetId: selectedEnemy ? selectedEnemy.id : null,
      targetEnemy: selectedEnemy ? this.toEnemySnapshot(selectedEnemy) : null,
      deathRecap: this.deathRecap ? structuredClone(this.deathRecap) : null,
      toasts: this.toastQueue.map(({ id, kind, title, subtitle, color }) => ({
        id,
        kind,
        title,
        subtitle,
        color,
      })),
      cameraX: this.cameraX,
      shakeOffsetX: this.shakeOffsetX,
      shakeOffsetY: this.shakeOffsetY,
      shakeRot: this.shakeRot,
      enemiesCount: aliveEnemies,
      liveVfxCount: this.vfxBursts.length,
      entityCount: entities,
      toastText: this.toastText,
      toastNonce: this.toastNonce,
      bag: [...pl.bag],
      equipped: { ...pl.equipped },
      gold: pl.gold,
      dps: this.getDpsMetrics(),
      activeOverridesCount: countActiveOverrides(this.overrides),
    };
  }

  public getRenderSnapshot(): RenderSnapshot {
    const pl = this.p;
    const snap = this.renderSnapCache;
    const pOut = snap.player;
    const absorbRem = this.absorbRemaining();

    pOut.x = pl.x;
    pOut.y = pl.y;
    pOut.facing = pl.facing;
    pOut.specId = pl.spec.id;
    pOut.gearTier = pl.gearTier;
    pOut.weaponKind = pl.weaponKind;
    pOut.weaponHasShield = pl.weaponHasShield;
    pOut.dead = pl.dead;
    pOut.hurtFlash = pl.anim.hurt;
    pOut.anim = pl.anim;
    pOut.isCasting = pl.castAbility !== null;
    pOut.castProgress = pl.castTotal > 0 ? clamp(1 - pl.castLeft / pl.castTotal, 0, 1) : 0;
    pOut.charges = pl.charges;
    pOut.chargesMax = pl.spec.aspectPoints.max;
    pOut.aspectPointColor = pl.spec.aspectPoints.color;
    pOut.resource = pl.resource;
    pOut.resourceMax = Number(pl.spec.resource.max ?? 100);
    pOut.readyFlash = pl.readyFlash;
    pOut.fullPulse = pl.fullPulse;
    pOut.absorbRemaining = absorbRem;
    pOut.absorbMax = pl.absorbMax;
    pOut.absorbVisualStyle = absorbRem > 0 ? pl.absorbVisualStyle : null;
    pOut.blazingTrailActive = pl.activeToggles.has('spell_blazing_trail');

    snap.selectedTargetId = this.selectedTargetId;
    snap.cameraX = this.cameraX;
    snap.shakeOffsetX = this.shakeOffsetX;
    snap.shakeOffsetY = this.shakeOffsetY;
    snap.shakeRot = this.shakeRot;

    const eLen = this.enemies.length;
    snap.enemies.length = eLen;
    for (let i = 0; i < eLen; i++) {
      const e = this.enemies[i];
      let slot = snap.enemies[i];
      const tier = this.enemyTier(e);
      const isCast = e.castLeft > 0;
      const castProg = e.castTotal > 0 ? clamp(1 - e.castLeft / e.castTotal, 0, 1) : 0;
      const inCombat = this.isEnemyInCombat(e);
      if (!slot) {
        slot = {
          id: e.id,
          archetypeId: e.archetypeId,
          kind: e.kind,
          tier,
          name: e.name,
          level: e.level,
          x: e.x,
          y: e.y,
          vx: e.vx,
          vy: e.vy,
          facing: e.facing,
          hp: e.hp,
          maxHp: e.maxHp,
          dead: e.dead,
          isElite: e.isElite,
          isCasting: isCast,
          castLabel: e.castLabel,
          castProgress: castProg,
          aggroed: e.aggroed,
          inCombat,
          slowed: e.slows.length > 0,
          burning: e.dots.length > 0,
          debuffs: this.emptyDebuffs,
          flash: e.flash,
          gearSpec: e.gearSpec,
          bodyTint: e.bodyTint,
          scale: e.scale,
          anim: e.anim,
        };
        snap.enemies[i] = slot;
      } else {
        slot.id = e.id;
        slot.archetypeId = e.archetypeId;
        slot.kind = e.kind;
        slot.tier = tier;
        slot.name = e.name;
        slot.level = e.level;
        slot.x = e.x;
        slot.y = e.y;
        slot.vx = e.vx;
        slot.vy = e.vy;
        slot.facing = e.facing;
        slot.hp = e.hp;
        slot.maxHp = e.maxHp;
        slot.dead = e.dead;
        slot.isElite = e.isElite;
        slot.isCasting = isCast;
        slot.castLabel = e.castLabel;
        slot.castProgress = castProg;
        slot.aggroed = e.aggroed;
        slot.inCombat = inCombat;
        slot.slowed = e.slows.length > 0;
        slot.burning = e.dots.length > 0;
        slot.flash = e.flash;
        slot.gearSpec = e.gearSpec;
        slot.bodyTint = e.bodyTint;
        slot.scale = e.scale;
        slot.anim = e.anim;
      }
    }

    const pLen = this.projectiles.length;
    snap.projectiles.length = pLen;
    for (let i = 0; i < pLen; i++) {
      const p = this.projectiles[i];
      let slot = snap.projectiles[i];
      if (!slot) {
        slot = {
          id: p.id,
          x: p.x,
          y: p.y,
          dx: p.dx,
          dy: p.dy,
          color: p.color,
          radius: p.radius,
          hostile: p.hostile,
          spellId: p.spellId,
        };
        snap.projectiles[i] = slot;
      } else {
        slot.id = p.id;
        slot.x = p.x;
        slot.y = p.y;
        slot.dx = p.dx;
        slot.dy = p.dy;
        slot.color = p.color;
        slot.radius = p.radius;
        slot.hostile = p.hostile;
        slot.spellId = p.spellId;
      }
    }

    const zLen = this.zones.length;
    snap.zones.length = zLen;
    for (let i = 0; i < zLen; i++) {
      const z = this.zones[i];
      const fade = clamp((z.duration - z.age) / 0.4, 0, 1);
      let slot = snap.zones[i];
      if (!slot) {
        slot = { id: z.id, x: z.x, y: z.y, radius: z.radius, color: z.color, fade, pulse: z.pulse };
        snap.zones[i] = slot;
      } else {
        slot.id = z.id;
        slot.x = z.x;
        slot.y = z.y;
        slot.radius = z.radius;
        slot.color = z.color;
        slot.fade = fade;
        slot.pulse = z.pulse;
      }
    }

    const lLen = this.pickups.length;
    snap.pickups.length = lLen;
    for (let i = 0; i < lLen; i++) {
      const l = this.pickups[i];
      let slot = snap.pickups[i];
      if (!slot) {
        slot = { id: l.id, x: l.x, y: l.y, item: l.item, gold: l.gold };
        snap.pickups[i] = slot;
      } else {
        slot.id = l.id;
        slot.x = l.x;
        slot.y = l.y;
        slot.item = l.item;
        slot.gold = l.gold;
      }
    }

    const dLen = this.damageNumbers.length;
    snap.damageNumbers.length = dLen;
    for (let i = 0; i < dLen; i++) {
      const d = this.damageNumbers[i];
      const scale =
        d.kind === 'crit'
          ? lerp(1.55, 1.05, clamp(d.age / 0.16, 0, 1))
          : d.kind === 'dot'
            ? 0.86
            : 1.0;
      const alpha = 1 - Math.pow(clamp((d.age / 0.78 - 0.55) / 0.45, 0, 1), 2);
      let slot = snap.damageNumbers[i];
      if (!slot) {
        slot = {
          id: d.id,
          x: d.x,
          y: d.y,
          text: d.text,
          color: d.color,
          crit: d.crit,
          kind: d.kind,
          scale,
          alpha,
        };
        snap.damageNumbers[i] = slot;
      } else {
        slot.id = d.id;
        slot.x = d.x;
        slot.y = d.y;
        slot.text = d.text;
        slot.color = d.color;
        slot.crit = d.crit;
        slot.kind = d.kind;
        slot.scale = scale;
        slot.alpha = alpha;
      }
    }

    const vLen = this.vfxBursts.length;
    snap.vfxBursts.length = vLen;
    for (let i = 0; i < vLen; i++) {
      const b = this.vfxBursts[i];
      const progress = clamp(b.age / b.duration, 0, 1);
      let slot = snap.vfxBursts[i];
      if (!slot) {
        slot = {
          id: b.id,
          kind: b.kind,
          x: b.x,
          y: b.y,
          color: b.color,
          facing: b.facing,
          progress,
          radius: b.radius,
        };
        snap.vfxBursts[i] = slot;
      } else {
        slot.id = b.id;
        slot.kind = b.kind;
        slot.x = b.x;
        slot.y = b.y;
        slot.color = b.color;
        slot.facing = b.facing;
        slot.progress = progress;
        slot.radius = b.radius;
      }
    }

    return snap;
  }
}

export { formatItemBonusText };
