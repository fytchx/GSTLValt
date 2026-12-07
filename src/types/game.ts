export type SpecId = 'guardian' | 'fire' | string;
export type ControlMode = 'joystick' | 'pad';
export type PadSide = 'left' | 'right';
export type DensityLevel = 'low' | 'normal' | 'high';
export type DamageSchool = 'Physical' | 'Fire' | 'Frost' | 'Shadow' | 'Holy' | 'Arcane';

export type StatId =
  | 'stat_max_hp'
  | 'stat_armor'
  | 'stat_strength'
  | 'stat_might'
  | 'stat_agility'
  | 'stat_intellect'
  | 'stat_stamina'
  | 'stat_haste'
  | 'stat_crit'
  | 'stat_crit_rating'
  | 'stat_haste_rating'
  | 'stat_move_speed'
  | 'stat_fire_res'
  | 'stat_phys_res'
  | 'stat_weapon_dps'
  | 'stat_weapon_power'
  | 'stat_spell_power'
  | string;

export interface StatDef {
  id: StatId;
  displayName: string;
  shortLabel: string;
  format: 'flat' | 'pct' | 'px';
  defaultBase: number;
  min: number;
  max: number;
  hpPerPoint?: number;
  description: string;
}

export interface StatBlockData {
  max_hp: number;
  armor: number;
  strength: number;
  intellect: number;
  stamina: number;
  haste: number;
  crit_chance: number;
  fire_res: number;
  phys_res: number;
  move_speed: number;
  primary_stat: 'strength' | 'intellect' | 'agility';
  crit_rating?: number;
  haste_rating?: number;
  agility?: number;
  spell_power?: number;
  weapon_power?: number;
}

export type EffectKind =
  | 'stat_mod'
  | 'damage_taken_mod'
  | 'absorb_shield'
  | 'dot'
  | 'slow'
  | 'hp_drain_toggle'
  | 'guaranteed_crit'
  | 'on_hit_proc';

export interface StatModifierSpec {
  mode: 'add' | 'mul';
  value: number;
}

export interface EffectDef {
  id: string;
  name: string;
  kind: EffectKind;
  duration: number;
  isToggleEffect?: boolean;
  statModifiers?: Record<string, StatModifierSpec>;
  damageTakenMult?: number;
  guardPose?: boolean;
  absorbPctMaxHp?: number;
  absorbFlat?: number;
  visualStyle?: 'frost_bubble' | 'arcane_ward';
  drainPctMaxHpPerSec?: number;
  autoOffBelowHpPct?: number;
  slowAmount?: number;
  tickInterval?: number;
  damageMin?: number;
  damageMax?: number;
  spellPowerCoeff?: number;
  school?: DamageSchool | string;
  scaleWithPrimary?: boolean;
  consumeOnCrit?: boolean;
  procChance?: number;
  triggerSpellId?: string;
  internalCooldown?: number;
  color: string;
  description: string;
}

export type SpellTargetMode =
  | 'single_enemy'
  | 'arc_aoe'
  | 'radial_aoe'
  | 'self'
  | 'dash_to_target'
  | 'ground_target'
  | 'interrupt_in_range';

export type SpellDelivery = 'instant' | 'projectile' | 'zone' | 'dash' | 'toggle';

export interface SpellDef {
  id: string;
  aliasIds?: string[];
  name: string;
  short: string;
  description: string;
  kind: string;
  targetMode: SpellTargetMode;
  delivery: SpellDelivery;
  tools: string[];
  cost: number;
  castTime: number;
  cooldown: number;
  hasteReducesCd: boolean;
  canCastWhileMoving: boolean;
  offGcd: boolean;
  isToggle: boolean;
  isUltimate: boolean;
  requiresTarget: boolean;
  damageMin: number;
  damageMax: number;
  powerSource?: 'weapon' | 'spell';
  powerCoeff?: number;
  flatCritBonus?: number;
  rangeTiles: number;
  radiusTiles: number;
  distanceTiles: number;
  maxTargets: number;
  resourceGain: number;
  aspectPointsGain: number;
  aspectPointsCost: number;
  consumesAspectPointsForInstant: boolean;
  aspectPointDamageBonus: number;
  maxCharges: number;
  recharge: number;
  heavyImpact: boolean;
  knockbackPx: number;
  projectileSpeed: number;
  zoneDuration: number;
  zoneTickInterval: number;
  school: DamageSchool | string;
  applyEffectIds: string[];
  targetEffectIds: string[];
  anim: string;
  animSpeed: number;
  fxColor: string;
  fxStyle: string;
  iconKind: string;
}

export interface AbilityData {
  id: string;
  spellId: string;
  name: string;
  short: string;
  description: string;
  kind: string;
  cost: number;
  cast_time: number;
  cooldown: number;
  haste_reduces_cd: boolean;
  can_cast_while_moving: boolean;
  off_gcd: boolean;
  is_toggle: boolean;
  is_ultimate: boolean;
  damage_min: number;
  damage_max: number;
  range_tiles: number;
  radius_tiles: number;
  distance_tiles: number;
  duration: number;
  tick_interval: number;
  magnitude: number;
  magnitude_hp: number;
  haste_bonus: number;
  crit_bonus: number;
  charge_damage_bonus: number;
  charges_gained: number;
  grants_guaranteed_crit: number;
  rage_gain: number;
  max_charges: number;
  recharge: number;
  requires_target: boolean;
  max_targets: number;
  school: DamageSchool | string;
  tools: string[];
  anim: string;
  anim_speed: number;
  fx_color: string;
  fx_style: string;
  iconKind: string;
}

export interface WeaponData {
  name: string;
  damage_min: number;
  damage_max: number;
  aps: number;
  range_tiles: number;
  damage_school: string;
  is_ranged: boolean;
  rest_angle_deg: number;
  holdAngle?: number;
  gripOffset?: [number, number];
  visualScale?: number;
  two_handed: boolean;
  main_hand: string;
  off_hand: string;
}

export interface TalentNodeDef {
  id: string;
  specId: string;
  tier: number;
  title: string;
  unlockLevel: number;
  iconSpellId?: string;
  iconKind: string;
  school: string;
  summary: string;
}

export interface ResourceConfig {
  kind: 'rage' | 'mana' | string;
  max: number;
  start: number;
  regen: number;
  decay: number;
  gain_on_damage_dealt: number;
  gain_on_damage_taken: number;
}

export interface AspectPointsConfig {
  enabled: boolean;
  label: string;
  max: number;
  color: string;
}

export interface AspectDef {
  id: string;
  registryId: string;
  displayName: string;
  classId: string;
  className: string;
  blurb: string;
  passives: string[];
  aspectPoints: AspectPointsConfig;
  resource: ResourceConfig;
  stats: StatBlockData;
  weapon: WeaponData;
  classSpellIds: string[];
  specSpellIds: string[];
  ultSpellId: string;
  spellOverrides: Record<string, Partial<SpellDef>>;
}

export interface SpecDefinition {
  id: string;
  display_name: string;
  role: string;
  classId: string;
  blurb: string;
  aspectPoints: AspectPointsConfig;
  stats: StatBlockData;
  weapon: WeaponData;
  resource: ResourceConfig;
  abilities: AbilityData[];
  ultAbility: AbilityData | null;
  spellIds: string[];
  ultSpellId: string;
  passives: string[];
}

export interface GearSetBonusDef {
  pieces: number;
  label: string;
}

export interface GearSetData {
  name: string;
  pieces: {
    helm: string;
    chest: string;
    legs: string;
    cloak: string;
  };
  setBonuses?: GearSetBonusDef[];
}

export interface GearTierData {
  name: string;
  tint: [number, number, number];
  weapon_tint: [number, number, number];
  glow: number;
}

export type LootSlot =
  | 'main_hand'
  | 'off_hand'
  | 'helm'
  | 'chest'
  | 'legs'
  | 'cloak'
  | 'ring_1'
  | 'ring_2'
  | 'amulet'
  | 'trinket';

export type LootRarity =
  | 'normal'
  | 'magic'
  | 'rare'
  | 'epic'
  | 'unique'
  | 'uncommon';

export type AffixKind = 'prefix' | 'suffix';

export type UniqueHookKind =
  | 'armor_to_weapon_power'
  | 'retaliate_on_hit'
  | 'crit_echo_proc'
  | 'hp_to_spell_power';

export interface UniqueHookSpec {
  kind: UniqueHookKind;
  value: number;
  triggerSpellId?: string;
  internalCooldown?: number;
  description: string;
}

export interface RolledAffixLine {
  affixId: string;
  kind: AffixKind;
  name: string;
  statId: StatId;
  stage: StatModifierStage;
  value: number;
  budgetCost: number;
}

export interface BaseItemDef {
  id: string;
  name: string;
  slot: LootSlot;
  slotWeight: number;
  tags: string[];
  baseArmor: number;
  armorPerLevel: number;
  baseWeaponDps: number;
  weaponDpsPerLevel: number;
  baseSpellPower?: number;
  spellPowerPerLevel?: number;
  weaponProfile?: {
    damage_min: number;
    damage_max: number;
    aps: number;
    range_tiles: number;
    damage_school: string;
    is_ranged: boolean;
    rest_angle_deg: number;
    holdAngle?: number;
    gripOffset?: [number, number];
    visualScale?: number;
    two_handed: boolean;
  };
}

export interface AffixDef {
  id: string;
  kind: AffixKind;
  displayName: string;
  statId: StatId;
  stage: StatModifierStage;
  budgetCostPerUnit: number;
  valuePerBudget: number;
  minRatio: number;
  maxRatio: number;
  maxShare: number;
  precision: 'int' | 'pct2';
  allowedTags: string[];
  excludedTags: string[];
}

export interface UniqueItemDef {
  id: string;
  name: string;
  baseItemId: string;
  slot: LootSlot;
  minILevel: number;
  tags: string[];
  baseStatsPerLevel: Record<string, number>;
  flatStats: Record<string, number>;
  weaponDpsBase: number;
  weaponDpsPerLevel: number;
  attachedEffectIds: string[];
  onHitSpellId: string | null;
  uniqueHook: UniqueHookSpec;
  flavorText: string;
}

export interface ItemTemplateDef {
  id: string;
  name: string;
  slot: LootSlot;
  rarity: LootRarity;
  baseStats: Record<string, number>;
  weaponDps: number;
  weaponProfile?: {
    damage_min: number;
    damage_max: number;
    aps: number;
    range_tiles: number;
    damage_school: string;
    is_ranged: boolean;
    rest_angle_deg: number;
    holdAngle?: number;
    gripOffset?: [number, number];
    visualScale?: number;
    two_handed: boolean;
  };
  attachedEffectIds: string[];
  onHitSpellId: string | null;
  tags: string[];
}

export interface ItemInstance {
  id: string;
  templateId: string;
  baseItemId?: string;
  uniqueId?: string;
  display_name: string;
  slot: LootSlot;
  rarity: LootRarity;
  iLevel?: number;
  qualityBonus: number;
  bonuses: Record<string, number>;
  affixes?: RolledAffixLine[];
  uniqueHook?: UniqueHookSpec;
  budgetUsed?: number;
  budgetMax?: number;
  tags?: string[];
  weapon_dps: number;
  attachedEffectIds: string[];
  onHitSpellId: string | null;
  statOverrides?: Record<string, number>;
  gold: number;
  is_coin: boolean;
}

export type LootItem = ItemInstance;

export type EnemyBehavior =
  | 'stationary_dummy'
  | 'melee_chaser'
  | 'ranged_kiter'
  | 'ledge_sniper'
  | 'heavy_melee'
  | 'swarmer';

export interface EnemyTemplateDef {
  id: string;
  name: string;
  kind: 'dummy' | 'melee' | 'ranged' | 'archer' | 'brute' | 'imp';
  behavior: EnemyBehavior;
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
  hopRestTime: number;
  prefersLedge: boolean;
  packSize: number;
  isElite: boolean;
  dropsLoot: boolean;
  gearSpec: string;
  bodyTint: string;
  scale: number;
  twoHanded: boolean;
}

export interface ChamberPlatformDef {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ChamberMarkerDef {
  id: string;
  x: number;
  y: number;
  onLedge: boolean;
}

export interface ChamberBlueprint {
  id: string;
  name: string;
  width: number;
  height: number;
  groundY: number;
  wallLeftX: number;
  wallRightX: number;
  platforms: ChamberPlatformDef[];
  spawnMarkers: ChamberMarkerDef[];
  initialSpawns: { archetypeId: string; x: number; y: number }[];
}

export interface OverrideStore {
  spells: Record<string, Record<string, number | boolean | string>>;
  items: Record<string, Record<string, number | string>>;
  effects: Record<string, Record<string, number | string>>;
  enemies: Record<string, Record<string, number | string>>;
  stats: Record<string, number>;
  physics: Record<string, number>;
}

export interface DamageEvent {
  sourceId: string;
  targetId: string;
  spellId: string;
  spellName: string;
  amount: number;
  absorbed: number;
  school: DamageSchool | string;
  crit: boolean;
  isDot?: boolean;
  isProc?: boolean;
  heavyImpact?: boolean;
}

export interface SpellBreakdownEntry {
  spellId: string;
  spellName: string;
  school: string;
  totalDamage: number;
  hits: number;
  crits: number;
  maxHit: number;
}

export interface DpsMetrics {
  rollingDps: number;
  encounterDps: number;
  peakDps: number;
  totalDamage: number;
  combatElapsed: number;
  castsStarted: number;
  castsCompleted: number;
  castsInterrupted: number;
  breakdown: SpellBreakdownEntry[];
}

export type SimEvent =
  | { type: 'cue'; cue: string }
  | { type: 'toast'; text: string };

export type HudGroupId =
  | 'hud_strip'
  | 'joystick_zone'
  | 'stats'
  | 'ability_grid'
  | 'ultimate'
  | 'navigation';

export interface HudGroupLayout {
  x: number;
  y: number;
  scale: number;
  spacing: number;
  opacity: number;
  z: number;
}

export type HudLayoutMap = Record<HudGroupId, HudGroupLayout>;

export interface SettingsState {
  control_mode: ControlMode;
  run_speed: number;
  joystick_radius: number;
  full_speed_at: number;
  joystick_deadzone: number;
  pad_size: number;
  pad_opacity: number;
  pad_side: PadSide;
  jump_button: boolean;
  haptics: boolean;
  show_dps_meter: boolean;
  pause_in_menus: boolean;
  damage_number_density: DensityLevel;
  master_muted: boolean;
  cue_volume: number;
  fps_cap: 30 | 60;
  effects_quality: DensityLevel;
  particle_cap: 32 | 64 | 128;
  perf_overlay: boolean;
  tuning_panel: boolean;
  hud_layout: HudLayoutMap;
}

export interface SettingOptionDef {
  id: keyof SettingsState;
  section: 'Controls' | 'Interface' | 'Audio' | 'Performance' | 'Developer';
  label: string;
  type: 'range' | 'toggle' | 'choice';
  min?: number;
  max?: number;
  step?: number;
  format?: 'px' | 'pct';
  choices?: string[];
  values?: (string | number)[];
  default: string | number | boolean;
}

export interface TuningEntry {
  id: string;
  label: string;
  group: 'Movement' | 'Combat' | 'Enemies' | 'Performance';
  min: number;
  max: number;
  step: number;
  format: 'number' | 'pct' | 'sec';
  defaultValue: number;
  get: () => number;
  set: (v: number) => void;
}

export interface AnimPose {
  hipY: number;
  hipRot: number;
  torsoRot: number;
  headRot: number;
  armLRot: number;
  armRRot: number;
  legLRot: number;
  legRRot: number;
  bootLRot: number;
  bootRRot: number;
  cloakRot: number;
}

export interface AnimState {
  idleTime: number;
  stride: number;
  runBlend: number;
  airBlend: number;
  guardBlend: number;
  guardActive: boolean;
  castBlend: number;
  castActive: boolean;
  castTemplate: string;
  swingBlend: number;
  swingAngle: number;
  swingElapsed: number;
  swingDuration: number;
  swingImpact: number;
  swingFrom: number;
  swingPeak: number;
  swingFollow: number;
  abilityActive: boolean;
  abilityAnim: string;
  shootBlend: number;
  hurt: number;
  restAngle: number;
  holdAngleRad: number;
  gripOffset: [number, number];
  visualScale: number;
  twoHanded: boolean;
  cloakVel: number;
  pose: AnimPose;
}

export interface PlayerSnapshot {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onFloor: boolean;
  specId: string;
  specName: string;
  role: string;
  level?: number;
  hp: number;
  maxHp: number;
  resource: number;
  resourceMax: number;
  resourceKind: string;
  charges: number;
  chargesMax: number;
  aspectPointLabel: string;
  aspectPointColor: string;
  isCasting: boolean;
  castName: string;
  castProgress: number;
  isDead: boolean;
  godMode: boolean;
  autoTarget: boolean;
  absorbRemaining: number;
  absorbMax: number;
  absorbVisualStyle: 'frost_bubble' | 'arcane_ward' | null;
  activeToggles: string[];
  buffs: { id: string; name: string; remaining: number; color: string }[];
  cooldowns: number[];
  cooldownTotals: number[];
  ultCooldown: number;
  ultCooldownTotal: number;
  abilityCharges: number[];
  abilityChargeMaxes: number[];
  gcdLeft: number;
  gcdTotal: number;
  swingProgress: number;
  hpPotionCharges: number;
  hpPotionMax: number;
  hpPotionCd: number;
  hpPotionCdTotal: number;
  resPotionCharges: number;
  resPotionMax: number;
  resPotionCd: number;
  resPotionCdTotal: number;
  weaponName: string;
  weaponKind: 'sword' | 'staff' | 'dagger' | 'bow' | 'greatsword';
  weaponHasShield: boolean;
  weaponHoldAngleDeg: number;
  weaponGripOffset: [number, number];
  weaponVisualScale: number;
  weaponIsRanged: boolean;
  weaponAps: number;
  weaponDps: number;
  gearTier: number;
  stats: StatBlockData;
  abilities: AbilityData[];
  ultAbility: AbilityData | null;
  passives: string[];
  readyFlash: number;
  fullPulse: number;
  effectiveRunSpeed: number;
  anim: AnimState;
}

export type EnemyTier = 'normal' | 'elite' | 'boss';

export interface EnemyDebuffSummary {
  id: string;
  name: string;
  remaining: number;
  color: string;
}

export interface EnemySnapshot {
  id: string;
  archetypeId: string;
  kind: 'dummy' | 'melee' | 'ranged' | 'archer' | 'brute' | 'imp';
  tier: EnemyTier;
  name: string;
  level?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  dead: boolean;
  isElite: boolean;
  isCasting: boolean;
  castLabel: string;
  castProgress: number;
  aggroed: boolean;
  inCombat?: boolean;
  slowed: boolean;
  burning: boolean;
  debuffs: EnemyDebuffSummary[];
  flash: number;
  gearSpec: string;
  bodyTint: string;
  scale: number;
  anim: AnimState;
}

export interface ProjectileSnapshot {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
  radius: number;
  hostile: boolean;
  spellId: string;
}

export interface DamageZoneSnapshot {
  id: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  fade: number;
  pulse: number;
}

export interface LootPickupSnapshot {
  id: string;
  x: number;
  y: number;
  item: ItemInstance | null;
  gold: number;
}

export type DamageNumberKind = 'normal' | 'crit' | 'dot' | 'heal' | 'absorb';

export interface DamageNumberSnapshot {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  crit: boolean;
  kind: DamageNumberKind;
  scale: number;
  alpha: number;
}

export interface VfxBurstSnapshot {
  id: string;
  kind: 'impact' | 'slash' | 'cast' | 'trail' | 'shockwave';
  x: number;
  y: number;
  color: string;
  facing: 1 | -1;
  progress: number;
  radius?: number;
}

export interface CombatRecapHit {
  id: string;
  sourceName: string;
  abilityName: string;
  school: string;
  amount: number;
  absorbed: number;
  kind: 'damage' | 'heal';
  timeSec: number;
}

export interface DeathRecapData {
  killerName: string;
  killingAbility: string;
  killingSchool: string;
  killingAmount: number;
  survivedSec: number;
  recentHits: CombatRecapHit[];
}

export interface ToastEntry {
  id: string;
  kind: 'loot' | 'level' | 'info';
  title: string;
  subtitle?: string;
  color: string;
}

export interface FastHudTelemetry {
  hp: number;
  maxHp: number;
  absorbRemaining: number;
  resource: number;
  resourceMax: number;
  rollingDps: number;
  peakDps: number;
  isCasting: boolean;
  castProgress: number;
  swingFrac: number;
  hpPotionCdFrac: number;
  resPotionCdFrac: number;
  cooldownFracs: number[];
  cooldownsLeft: number[];
  ultCooldownFrac: number;
  ultCooldownLeft: number;
  readyFlashSlots: number[];
  playerReadyFlash: number;
}

export interface RenderSnapshot {
  player: {
    x: number;
    y: number;
    facing: 1 | -1;
    specId: string;
    gearTier: number;
    weaponKind: PlayerSnapshot['weaponKind'];
    weaponHasShield: boolean;
    dead: boolean;
    hurtFlash: number;
    anim: AnimState;
    isCasting: boolean;
    castProgress: number;
    charges: number;
    chargesMax: number;
    aspectPointColor: string;
    resource: number;
    resourceMax: number;
    readyFlash: number;
    fullPulse: number;
    absorbRemaining: number;
    absorbMax: number;
    absorbVisualStyle: 'frost_bubble' | 'arcane_ward' | null;
    blazingTrailActive: boolean;
  };
  selectedTargetId: string | null;
  cameraX: number;
  /** Camera centre Y in world units (top-down mode only). */
  cameraY: number;
  movementMode: 'sideScroll' | 'topDown';
  shakeOffsetX: number;
  shakeOffsetY: number;
  shakeRot: number;
  enemies: EnemySnapshot[];
  projectiles: ProjectileSnapshot[];
  zones: DamageZoneSnapshot[];
  pickups: LootPickupSnapshot[];
  damageNumbers: DamageNumberSnapshot[];
  vfxBursts: VfxBurstSnapshot[];
}

export interface HudState {
  tick: number;
  player: PlayerSnapshot;
  selectedTargetId: string | null;
  targetEnemy: EnemySnapshot | null;
  deathRecap: DeathRecapData | null;
  toasts: ToastEntry[];
  cameraX: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
  shakeRot: number;
  enemiesCount: number;
  liveVfxCount: number;
  entityCount: number;
  toastText: string | null;
  toastNonce: number;
  bag: ItemInstance[];
  equipped: Partial<Record<LootSlot, ItemInstance>>;
  gold: number;
  dps: DpsMetrics;
  activeOverridesCount: number;
}

export interface SavePayloadV1 {
  save_version: 1;
  specId: string;
  level?: number;
  gearTier: number;
  gold: number;
  equipped: Partial<Record<LootSlot, ItemInstance>>;
  bag: ItemInstance[];
  customLoadouts?: Record<string, string[]>;
  overrides: OverrideStore;
}

export type StatModifierStage = 'FLAT' | 'PERCENT_ADD' | 'PERCENT_MULT';

export interface StatModifierEntry {
  statId: StatId;
  stage: StatModifierStage;
  value: number;
  source?: string;
}

export type NeutralClassId = 'warrior' | 'rogue' | 'mage';
export type EnemyArchetypeId = 'Swarm' | 'Standard' | 'Caster' | 'Brute' | 'Boss';

export interface NeutralClassDef {
  id: NeutralClassId;
  displayName: string;
  baseHp: number;
  hpPerLevel: number;
  resourceKind: 'rage' | 'energy' | 'mana' | string;
  resourceMax: number;
  resourceStart: number;
  resourceRegenPerSec: number;
  gcd: number;
  attributePointsPerLevel: number;
  primaryStatId: StatId;
  allocationWeights: Record<string, number>;
  startingAttributes: Record<string, number>;
  statAffinities: {
    mightWeaponPct: number;
    agiWeaponPct: number;
    intSpellPct: number;
    agiCritRating: number;
  };
  baseArmor: number;
  baseCritRating: number;
  baseHasteRating: number;
  weaponBasePower: number;
  weaponPowerPerLevel: number;
  spellBasePower: number;
  spellPowerPerLevel: number;
  rotationSpellIds: string[];
}

export interface EnemyFormulaConfig {
  hpBase: number;
  hpPerLevel: number;
  dmgBase: number;
  dmgPerLevel: number;
  armorPerLevel: number;
}

export interface EnemyArchetypeDef {
  id: EnemyArchetypeId;
  displayName: string;
  hpMult: number;
  dmgMult: number;
  armorMult: number;
  attackInterval: number;
}

export interface NeutralBaselineData {
  classes: Record<NeutralClassId, NeutralClassDef>;
  enemyFormula: EnemyFormulaConfig;
  enemyArchetypes: Record<EnemyArchetypeId, EnemyArchetypeDef>;
}
