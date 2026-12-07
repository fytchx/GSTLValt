// Survivors slice simulation. Pure TypeScript, no DOM, no React.
// Fixed 60 Hz step. Every live entity lives in a pooled array and dead ones
// are swap-removed, so a frame allocates nothing in steady state.

import {
  ABILITIES,
  ABILITY_LEVEL_EFFECTS,
  CHARGE,
  ENEMIES,
  LEGENDS,
  MAX_ABILITIES,
  MAX_ABILITY_LEVEL,
  MAX_PASSIVE_LEVEL,
  PASSIVES,
  RUN,
  SYNERGIES,
  xpToNext,
  type AbilityDef,
  type EnemyKind,
  type LegendDef,
} from './data';

export const STEP = 1 / 60;

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  contactCd: number;
  shotCd: number;
  slow: number;
  stun: number;
  flash: number;
  /** Warden attack state. */
  attackCd: number;
  telegraph: number;
  tx: number;
  ty: number;
  alive: boolean;
}

export interface Gem {
  x: number;
  y: number;
  value: number;
  pulled: boolean;
  alive: boolean;
}

export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  pierce: number;
  friendly: boolean;
  /** For telegraphed hexer bolts: seconds before it starts moving. */
  windup: number;
  hitMask: number; // rolling id of last enemy hit to avoid double hits
  alive: boolean;
}

/** Short-lived visual effect (swing arcs, novas, slam telegraphs). */
export interface Fx {
  kind: 'arc' | 'nova' | 'slam' | 'charge' | 'synergy';
  x: number;
  y: number;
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
  life: number;
  crit: boolean;
  alive: boolean;
}

export interface OwnedAbility {
  def: AbilityDef;
  level: number;
  cd: number;
  // derived stats, recomputed on level change
  damage: number;
  cooldown: number;
  range: number;
  arc: number;
  count: number;
  pierce: number;
}

export interface Choice {
  type: 'unlock' | 'upgrade' | 'passive' | 'heal';
  id: string;
  name: string;
  glyph: string;
  color: string;
  level: number; // the level it goes TO
  text: string;
  synergyHint?: string;
}

export interface RunStats {
  kills: number;
  damageDealt: number;
  time: number;
  level: number;
}

export type RunState = 'playing' | 'levelup' | 'dead' | 'won';

export interface SimInput {
  /** -1..1 move vector (stick or keys). */
  mx: number;
  my: number;
  /** Set true for one frame to request Charge. */
  charge: boolean;
}

/** Small deterministic RNG (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CELL = 64;

export class SurvivorsSim {
  readonly legend: LegendDef;
  readonly rand: () => number;

  state: RunState = 'playing';
  time = 0;
  input: SimInput = { mx: 0, my: 0, charge: false };

  // player
  px = RUN.arenaW / 2;
  py = RUN.arenaH / 2;
  faceX = 1;
  faceY = 0;
  hp: number;
  maxHp: number;
  speedMul = 1;
  magnetMul = 1;
  damageMul = 1;
  hurtFlash = 0;
  chargeCd = 0;
  chargeTime = 0;
  chargeDx = 0;
  chargeDy = 0;
  chargeHit = new Set<Enemy>();

  level = 1;
  xp = 0;
  xpNext = xpToNext(1);
  pendingLevels = 0;
  choices: Choice[] = [];

  abilities: OwnedAbility[] = [];
  passives: Record<string, number> = {};
  synergies = new Set<string>();
  /** Synergy ids unlocked since the UI last looked (for a banner). */
  newSynergies: string[] = [];

  enemies: Enemy[] = [];
  gems: Gem[] = [];
  shots: Shot[] = [];
  fx: Fx[] = [];
  texts: DamageText[] = [];

  private enemyPool: Enemy[] = [];
  private gemPool: Gem[] = [];
  private shotPool: Shot[] = [];
  private fxPool: Fx[] = [];
  private textPool: DamageText[] = [];

  private spawnAcc = 0;
  private nextId = 1;
  wardenSpawned = false;
  warden: Enemy | null = null;
  stats: RunStats = { kills: 0, damageDealt: 0, time: 0, level: 1 };

  // spatial hash of enemies, rebuilt each step
  private grid = new Map<number, Enemy[]>();
  private gridBuckets: Enemy[][] = [];
  private gridUsed = 0;
  private queryOut: Enemy[] = [];

  constructor(legendId = 'warrior', seed = 1) {
    this.legend = LEGENDS[legendId];
    this.rand = rng(seed);
    this.maxHp = this.legend.maxHp;
    this.hp = this.maxHp;
    for (const id of this.legend.starters) this.addAbility(id);
  }

  // ---------------------------------------------------------------- abilities

  private addAbility(id: string): void {
    const def = ABILITIES[id];
    const owned: OwnedAbility = { def, level: 1, cd: 0.4 + this.abilities.length * 0.3, damage: 0, cooldown: 0, range: 0, arc: 0, count: 0, pierce: 0 };
    this.abilities.push(owned);
    this.recompute(owned);
  }

  private recompute(a: OwnedAbility): void {
    const d = a.def;
    let damage = d.damage;
    let cooldown = d.cooldown;
    let range = d.range;
    let arc = d.arc ?? 0;
    let count = d.count ?? 1;
    let pierce = d.pierce ?? 0;
    const effects = ABILITY_LEVEL_EFFECTS[d.id] ?? [];
    for (let i = 0; i < a.level - 1 && i < effects.length; i++) {
      const e = effects[i];
      if (e.damage) damage *= e.damage;
      if (e.cooldown) cooldown *= e.cooldown;
      if (e.range) range *= e.range;
      if (e.arc) arc *= e.arc;
      if (e.count) count += e.count;
      if (e.pierce) pierce += e.pierce;
    }
    if (d.id === 'heroicStrike' && this.synergies.has('sweepingStrikes')) cooldown *= 0.75;
    a.damage = damage;
    a.cooldown = cooldown;
    a.range = range;
    a.arc = arc;
    a.count = count;
    a.pierce = pierce;
  }

  abilityLevel(id: string): number {
    for (const a of this.abilities) if (a.def.id === id) return a.level;
    return 0;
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

  // ---------------------------------------------------------------- level up

  private buildChoices(): Choice[] {
    const pool: Choice[] = [];
    const ownedIds = new Set(this.abilities.map((a) => a.def.id));
    for (const a of this.abilities) {
      if (a.level >= MAX_ABILITY_LEVEL) continue;
      const to = a.level + 1;
      let hint: string | undefined;
      if (to === MAX_ABILITY_LEVEL) {
        const s = SYNERGIES.find((x) => x.pair.includes(a.def.id));
        if (s) hint = `Synergy: ${s.name} at Lv5 with ${ABILITIES[s.pair[0] === a.def.id ? s.pair[1] : s.pair[0]].name}`;
      }
      pool.push({ type: 'upgrade', id: a.def.id, name: a.def.name, glyph: a.def.glyph, color: a.def.color, level: to, text: a.def.levelText[to - 2] ?? 'Stronger', synergyHint: hint });
    }
    if (this.abilities.length < MAX_ABILITIES) {
      for (const id of this.legend.unlockables) {
        if (ownedIds.has(id)) continue;
        const d = ABILITIES[id];
        pool.push({ type: 'unlock', id, name: d.name, glyph: d.glyph, color: d.color, level: 1, text: d.description });
      }
    }
    for (const id of Object.keys(PASSIVES)) {
      const lv = this.passives[id] ?? 0;
      if (lv >= MAX_PASSIVE_LEVEL) continue;
      const p = PASSIVES[id];
      pool.push({ type: 'passive', id, name: p.name, glyph: p.glyph, color: p.color, level: lv + 1, text: p.description });
    }
    // shuffle and take 3
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      const t = pool[i];
      pool[i] = pool[j];
      pool[j] = t;
    }
    const out = pool.slice(0, 3);
    if (out.length === 0) out.push({ type: 'heal', id: 'heal', name: 'Second Wind', glyph: '+', color: '#5cd675', level: 0, text: 'Heal 40 health.' });
    return out;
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
      this.passives[c.id] = (this.passives[c.id] ?? 0) + 1;
      if (c.id === 'vitality') {
        this.maxHp += 20;
        this.hp = Math.min(this.maxHp, this.hp + 20);
      } else if (c.id === 'swiftness') this.speedMul = 1 + 0.08 * this.passives[c.id];
      else if (c.id === 'greed') this.magnetMul = 1 + 0.35 * this.passives[c.id];
      else if (c.id === 'fury') this.damageMul = 1 + 0.1 * this.passives[c.id];
    } else if (c.type === 'heal') this.hp = Math.min(this.maxHp, this.hp + 40);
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

  private gainXp(v: number): void {
    this.xp += v;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.stats.level = this.level;
      this.xpNext = xpToNext(this.level);
      this.pendingLevels++;
    }
    if (this.pendingLevels > 0 && this.state === 'playing') {
      this.state = 'levelup';
      this.choices = this.buildChoices();
    }
  }

  // ---------------------------------------------------------------- pools

  private pushFx(kind: Fx['kind'], x: number, y: number, angle: number, arc: number, radius: number, color: string, life: number): void {
    if (this.fx.length > 80) return;
    const f = this.fxPool.pop() ?? ({} as Fx);
    f.kind = kind; f.x = x; f.y = y; f.angle = angle; f.arc = arc; f.radius = radius; f.color = color; f.life = life; f.maxLife = life; f.alive = true;
    this.fx.push(f);
  }

  private pushText(x: number, y: number, value: number, crit: boolean): void {
    if (this.texts.length > 48) return;
    const t = this.textPool.pop() ?? ({} as DamageText);
    t.x = x + (this.rand() - 0.5) * 10; t.y = y; t.value = Math.round(value); t.life = 0.6; t.crit = crit; t.alive = true;
    this.texts.push(t);
  }

  private spawnEnemy(kind: EnemyKind, x: number, y: number): Enemy {
    const def = ENEMIES[kind];
    const e = this.enemyPool.pop() ?? ({} as Enemy);
    const scale = kind === 'warden' ? 1 : 1 + RUN.hpScalePerMinute * (this.time / 60);
    e.id = this.nextId++; e.kind = kind; e.x = x; e.y = y; e.vx = 0; e.vy = 0;
    e.maxHp = def.hp * scale; e.hp = e.maxHp; e.radius = def.radius; e.speed = def.speed;
    e.contactCd = 0; e.shotCd = (def.shotCooldown ?? 0) * (0.5 + this.rand());
    e.slow = 0; e.stun = 0; e.flash = 0; e.attackCd = 3; e.telegraph = 0; e.tx = 0; e.ty = 0; e.alive = true;
    this.enemies.push(e);
    return e;
  }

  private dropGem(x: number, y: number, value: number): void {
    if (value <= 0) return;
    // Merge into a nearby gem when there are lots, keeps the count bounded.
    if (this.gems.length > 220) {
      const g = this.gems[(this.rand() * this.gems.length) | 0];
      g.value += value;
      return;
    }
    const g = this.gemPool.pop() ?? ({} as Gem);
    g.x = x; g.y = y; g.value = value; g.pulled = false; g.alive = true;
    this.gems.push(g);
  }

  private fireShot(x: number, y: number, dx: number, dy: number, speed: number, damage: number, life: number, pierce: number, friendly: boolean, windup: number): void {
    if (this.shots.length > 160) return;
    const s = this.shotPool.pop() ?? ({} as Shot);
    s.x = x; s.y = y; s.vx = dx * speed; s.vy = dy * speed; s.damage = damage; s.life = life; s.pierce = pierce; s.friendly = friendly; s.windup = windup; s.hitMask = -1; s.alive = true;
    this.shots.push(s);
  }

  // ---------------------------------------------------------------- spatial

  private rebuildGrid(): void {
    for (let i = 0; i < this.gridUsed; i++) this.gridBuckets[i].length = 0;
    this.gridUsed = 0;
    this.grid.clear();
    for (const e of this.enemies) {
      const key = ((e.x / CELL) | 0) * 1024 + ((e.y / CELL) | 0);
      let b = this.grid.get(key);
      if (!b) {
        b = this.gridBuckets[this.gridUsed] ?? (this.gridBuckets[this.gridUsed] = []);
        this.gridUsed++;
        this.grid.set(key, b);
      }
      b.push(e);
    }
  }

  /** Enemies whose centre is within r (+ their radius) of x,y. Reuses one array. */
  query(x: number, y: number, r: number): Enemy[] {
    const out = this.queryOut;
    out.length = 0;
    const pad = r + 40;
    const x0 = Math.max(0, ((x - pad) / CELL) | 0);
    const x1 = ((x + pad) / CELL) | 0;
    const y0 = Math.max(0, ((y - pad) / CELL) | 0);
    const y1 = ((y + pad) / CELL) | 0;
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const b = this.grid.get(cx * 1024 + cy);
        if (!b) continue;
        for (const e of b) {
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

  nearestEnemy(maxRange: number): Enemy | null {
    let best: Enemy | null = null;
    let bestD = maxRange * maxRange;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- damage

  private hurtEnemy(e: Enemy, dmg: number): void {
    if (!e.alive) return;
    const crit = this.rand() < 0.1;
    const amount = dmg * this.damageMul * (crit ? 1.75 : 1);
    e.hp -= amount;
    e.flash = 0.1;
    this.stats.damageDealt += amount;
    this.pushText(e.x, e.y - e.radius, amount, crit);
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy): void {
    e.alive = false;
    this.stats.kills++;
    if (e.kind === 'warden') {
      this.state = 'won';
      this.stats.time = this.time;
      return;
    }
    this.dropGem(e.x, e.y, ENEMIES[e.kind].xp);
  }

  private hurtPlayer(dmg: number): void {
    if (this.chargeTime > 0 || this.state !== 'playing') return;
    this.hp -= dmg;
    this.hurtFlash = 0.18;
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'dead';
      this.stats.time = this.time;
    }
  }

  // ---------------------------------------------------------------- casting

  private cast(a: OwnedAbility): boolean {
    const d = a.def;
    if (d.kind === 'nova') {
      const hits = this.query(this.px, this.py, a.range);
      if (hits.length === 0) return false;
      for (let i = hits.length - 1; i >= 0; i--) {
        const e = hits[i];
        e.slow = Math.max(e.slow, d.slow ?? 0);
        this.hurtEnemy(e, a.damage);
      }
      this.pushFx('nova', this.px, this.py, 0, 0, a.range, d.color, 0.35);
      return true;
    }
    const reach = d.kind === 'projectile' ? 380 : a.range + 30;
    const target = this.nearestEnemy(reach);
    if (!target) return false;
    const ang = Math.atan2(target.y - this.py, target.x - this.px);
    this.faceX = Math.cos(ang);
    this.faceY = Math.sin(ang);

    if (d.kind === 'strike') {
      this.hurtEnemy(target, a.damage);
      this.pushFx('arc', this.px, this.py, ang, a.arc, a.range, d.color, 0.18);
      if (this.synergies.has('sweepingStrikes')) {
        const tx = target.x;
        const ty = target.y;
        const around = this.query(tx, ty, 70);
        for (let i = around.length - 1; i >= 0; i--) if (around[i] !== target) this.hurtEnemy(around[i], a.damage);
        this.pushFx('nova', tx, ty, 0, 0, 70, '#ffb347', 0.25);
      }
      return true;
    }
    if (d.kind === 'cone') {
      const hits = this.query(this.px, this.py, a.range);
      for (let i = hits.length - 1; i >= 0; i--) {
        const e = hits[i];
        const ea = Math.atan2(e.y - this.py, e.x - this.px);
        let diff = Math.abs(ea - ang);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff <= a.arc) this.hurtEnemy(e, a.damage);
      }
      this.pushFx('arc', this.px, this.py, ang, a.arc, a.range, d.color, 0.22);
      return true;
    }
    if (d.kind === 'projectile') {
      const n = a.count;
      const spread = 0.22;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * spread;
        this.fireShot(this.px, this.py, Math.cos(ang + off), Math.sin(ang + off), d.range, a.damage, 1.1, a.pierce, true, 0);
      }
      return true;
    }
    return false;
  }

  private tryCharge(): void {
    if (this.chargeCd > 0 || this.chargeTime > 0) return;
    let dx = this.input.mx;
    let dy = this.input.my;
    const len = Math.hypot(dx, dy);
    if (len < 0.2) {
      dx = this.faceX;
      dy = this.faceY;
    } else {
      dx /= len;
      dy /= len;
    }
    this.chargeDx = dx;
    this.chargeDy = dy;
    this.chargeTime = CHARGE.duration;
    this.chargeCd = CHARGE.cooldown;
    this.chargeHit.clear();
    this.faceX = dx;
    this.faceY = dy;
    this.pushFx('charge', this.px, this.py, Math.atan2(dy, dx), 0, CHARGE.distance, '#ffd147', CHARGE.duration + 0.15);
  }

  // ---------------------------------------------------------------- spawning

  private spawnRate(): number {
    const m = this.time / 60;
    return 0.6 + m * 0.45 + m * m * 0.04; // enemies per second
  }

  private pickKind(): EnemyKind {
    const m = this.time / 60;
    const r = this.rand();
    if (m >= 2 && r < Math.min(0.18, 0.06 + m * 0.015)) return 'hexer';
    if (m >= 1 && r < Math.min(0.5, 0.2 + m * 0.03)) return 'stalker';
    return 'thrall';
  }

  private spawnPoint(): [number, number] {
    // Just outside a ~260px radius ring around the player, inside the walls.
    const ang = this.rand() * Math.PI * 2;
    const dist = 330 + this.rand() * 120;
    const lo = RUN.wall + 20;
    const x = Math.min(RUN.arenaW - lo, Math.max(lo, this.px + Math.cos(ang) * dist));
    const y = Math.min(RUN.arenaH - lo, Math.max(lo, this.py + Math.sin(ang) * dist));
    return [x, y];
  }

  private stepSpawning(dt: number): void {
    if (this.time >= RUN.duration && !this.wardenSpawned) {
      this.wardenSpawned = true;
      const [x, y] = this.spawnPoint();
      this.warden = this.spawnEnemy('warden', x, y);
      return;
    }
    if (this.wardenSpawned) return; // the Warden fights alone (plus a few adds)
    this.spawnAcc += dt * this.spawnRate();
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

  // ---------------------------------------------------------------- step

  step(dt = STEP): void {
    if (this.input.charge) {
      this.input.charge = false;
      if (this.state === 'playing') this.tryCharge();
    }
    if (this.state !== 'playing') return;
    this.time += dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.chargeCd = Math.max(0, this.chargeCd - dt);
    this.hp = Math.min(this.maxHp, this.hp + 1.2 * dt); // slow regen

    // --- player movement
    const lo = RUN.wall + 14;
    const hiX = RUN.arenaW - lo;
    const hiY = RUN.arenaH - lo;
    if (this.chargeTime > 0) {
      const v = CHARGE.distance / CHARGE.duration;
      this.px = Math.min(hiX, Math.max(lo, this.px + this.chargeDx * v * dt));
      this.py = Math.min(hiY, Math.max(lo, this.py + this.chargeDy * v * dt));
      this.chargeTime -= dt;
    } else {
      let mx = this.input.mx;
      let my = this.input.my;
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      if (len > 0.05) {
        this.faceX = mx / Math.max(len, 1e-6);
        this.faceY = my / Math.max(len, 1e-6);
      }
      const sp = this.legend.speed * this.speedMul;
      this.px = Math.min(hiX, Math.max(lo, this.px + mx * sp * dt));
      this.py = Math.min(hiY, Math.max(lo, this.py + my * sp * dt));
    }

    this.stepSpawning(dt);
    this.rebuildGrid();

    // --- charge collisions
    if (this.chargeTime > 0) {
      const hits = this.query(this.px, this.py, CHARGE.width);
      for (let i = hits.length - 1; i >= 0; i--) {
        const e = hits[i];
        if (this.chargeHit.has(e)) continue;
        this.chargeHit.add(e);
        e.stun = Math.max(e.stun, CHARGE.stun);
        this.hurtEnemy(e, CHARGE.damage);
      }
    }

    // --- auto-cast
    for (const a of this.abilities) {
      a.cd -= dt;
      if (a.cd <= 0) {
        if (this.cast(a)) a.cd = a.cooldown;
        else a.cd = 0.1; // nothing in reach, retry shortly
      }
    }

    // --- enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.contactCd = Math.max(0, e.contactCd - dt);
      if (e.slow > 0) e.slow -= dt;
      if (e.stun > 0) {
        e.stun -= dt;
        continue;
      }
      const def = ENEMIES[e.kind];
      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      let speed = e.speed * (e.slow > 0 ? 0.5 : 1);
      let dir = 1;

      if (e.kind === 'hexer') {
        if (dist < (def.keepMin ?? 0)) dir = -1;
        else if (dist < (def.keepMax ?? 0)) dir = 0;
        e.shotCd -= dt;
        if (e.shotCd <= 0 && dist < 420) {
          e.shotCd = def.shotCooldown ?? 3;
          this.fireShot(e.x, e.y, nx, ny, 190, def.shotDamage ?? 8, 3, 0, false, 0.55);
        }
      } else if (e.kind === 'warden') {
        const enraged = e.hp < e.maxHp * 0.35;
        if (enraged) speed *= 1.45;
        if (e.telegraph > 0) {
          e.telegraph -= dt;
          speed = 0;
          if (e.telegraph <= 0) {
            const r = 110;
            const ddx = this.px - e.tx;
            const ddy = this.py - e.ty;
            if (ddx * ddx + ddy * ddy < r * r) this.hurtPlayer(enraged ? 40 : 30);
            this.pushFx('nova', e.tx, e.ty, 0, 0, r, '#eb5757', 0.3);
            // shockwave of hexer-style bolts when enraged
            if (enraged) {
              for (let k = 0; k < 10; k++) {
                const ang = (k / 10) * Math.PI * 2;
                this.fireShot(e.tx, e.ty, Math.cos(ang), Math.sin(ang), 170, 10, 3, 0, false, 0);
              }
            }
          }
        } else {
          e.attackCd -= dt;
          if (e.attackCd <= 0) {
            e.attackCd = enraged ? 2.6 : 3.8;
            e.telegraph = enraged ? 0.8 : 1.1;
            e.tx = this.px;
            e.ty = this.py;
            this.pushFx('slam', e.tx, e.ty, 0, 0, 110, '#eb5757', e.telegraph);
            // call a few thralls
            if (this.enemies.length < RUN.maxEnemies - 6) {
              for (let k = 0; k < 4; k++) {
                const [sx, sy] = this.spawnPoint();
                this.spawnEnemy('thrall', sx, sy);
              }
            }
          }
        }
      }

      // separation from neighbours (grid-local)
      let sx = 0;
      let sy = 0;
      const near = this.query(e.x, e.y, e.radius + 4);
      for (const o of near) {
        if (o === e) continue;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const d2 = ox * ox + oy * oy;
        const min = e.radius + o.radius;
        if (d2 > 0.0001 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) / min;
          sx += (ox / d) * push;
          sy += (oy / d) * push;
        }
      }
      const wantX = nx * dir * speed + sx * 60;
      const wantY = ny * dir * speed + sy * 60;
      e.x = Math.min(RUN.arenaW - RUN.wall - e.radius, Math.max(RUN.wall + e.radius, e.x + wantX * dt));
      e.y = Math.min(RUN.arenaH - RUN.wall - e.radius, Math.max(RUN.wall + e.radius, e.y + wantY * dt));

      // enemies press against the player instead of stacking on top of them
      {
        const ox = e.x - this.px;
        const oy = e.y - this.py;
        const min = e.radius + 12;
        const d2 = ox * ox + oy * oy;
        if (d2 < min * min && this.chargeTime <= 0) {
          const d = Math.sqrt(d2) || 1;
          e.x = this.px + (ox / d) * min;
          e.y = this.py + (oy / d) * min;
        }
      }

      // contact damage
      const cr = e.radius + 14;
      if (dist < cr && e.contactCd <= 0) {
        e.contactCd = 1.1;
        this.hurtPlayer(def.contactDamage);
      }
    }

    // --- shots
    for (const s of this.shots) {
      if (!s.alive) continue;
      if (s.windup > 0) {
        s.windup -= dt;
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0 || s.x < RUN.wall || s.y < RUN.wall || s.x > RUN.arenaW - RUN.wall || s.y > RUN.arenaH - RUN.wall) {
        s.alive = false;
        continue;
      }
      if (s.friendly) {
        const hits = this.query(s.x, s.y, 8);
        let target: Enemy | null = null;
        for (let i = 0; i < hits.length; i++) {
          if (hits[i].id !== s.hitMask) {
            target = hits[i];
            break;
          }
        }
        if (target) {
          s.hitMask = target.id;
          this.hurtEnemy(target, s.damage);
          if (this.synergies.has('thunderAxes')) {
            const burst = this.query(s.x, s.y, 56);
            for (let k = burst.length - 1; k >= 0; k--) if (burst[k] !== target) this.hurtEnemy(burst[k], s.damage * 0.5);
            this.pushFx('nova', s.x, s.y, 0, 0, 56, '#9fdcff', 0.2);
          }
          if (s.pierce <= 0) s.alive = false;
          else s.pierce--;
        }
      } else {
        const dx = s.x - this.px;
        const dy = s.y - this.py;
        if (dx * dx + dy * dy < 14 * 14) {
          this.hurtPlayer(s.damage);
          s.alive = false;
        }
      }
    }

    // --- gems
    const magnet = RUN.baseMagnet * this.magnetMul;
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
          this.gainXp(g.value);
        }
      }
    }

    // --- fx / texts
    for (const f of this.fx) if (f.alive && (f.life -= dt) <= 0) f.alive = false;
    for (const t of this.texts) {
      if (!t.alive) continue;
      t.y -= 32 * dt;
      if ((t.life -= dt) <= 0) t.alive = false;
    }

    this.compact();
  }

  private compact(): void {
    compactInto(this.enemies, this.enemyPool);
    compactInto(this.gems, this.gemPool);
    compactInto(this.shots, this.shotPool);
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
