<!-- Page 1 -->

# Dreadspire: Intelligent Auto-Targeting & Ley-Agitation Director Spec

**Target Update:** Next Engine & AI Build **Prepared For:** Hark **Scope:** Utility-based Smart Auto-Cast/Aim System (sim.ts) + Dynamic Kill-Velocity Spawn Director (Ley-Agitation), engineered for 60 FPS on Android Chrome with up to 260 pooled enemies.

## Part I: Intelligent Auto-Cast & Target Priority Engine

### 1. Design Goal

Replace naive "nearest enemy" targeting with a **weighted utility scoring system** keyed to each ability's **Targeting Intent**. Single-target nukes (judgment, iceLance, heroicStrike) will reliably snipe Bosses, Elites, and Hexers through dense swarms of Thralls, while AoE/cone spells (fireball, chainLightning, cleave, zealotStrike) will automatically aim at the highest-density cluster center.

### 2. Spatial Hash Grid (Zero-O(N^2) Overhead)

To count neighbor density around 260 enemies every frame without dropping frames on mobile:

1. Divide the arena into a coarse grid of **CELL_SIZE = 96 px** (invCell = 1 / 96).
2. Once per simulation tick (before ability cooldown resolution), bin all active enemies into gridCounts: Int16Array (cleared via .fill(0) each tick).
3. An enemy's local neighbor density Neighbors(e) is simply the sum of gridCounts in its own cell plus its 8 adjacent cells (9 array lookups total, O(1) per enemy).
### 3. Ability Targeting Intent Profiles (abilities.ts)

Add a targetIntent field to every ability definition: export type TargetIntent = |'singlePriority' // Snipes Bosses, Elites, and Hexers over fodder |'clusterCenter' // Aims at the densest swarm pack (AoE, Chain, Ground zones) |'coneDirectional' // Picks the highest-value 60° wedge around the player |'executeFinisher' // Prioritizes low-HP targets (<30% HP) for execute procs |'selfOrRandom'; // Self-centered auras (thunderClap, frostNova)

### 4. Target Utility Scoring Formula

<!-- Page 2 -->

For any candidate enemy e within ability.range (where d = \text{dist}(\text{player}, e)):

\text{Score}(e) = \left( W_{\text{tier}} \cdot T(e) \right) + \left( W_{\text{hp}} \cdot H(e) \right) + \left( W_{\text{cluster}} \cdot C(e) \right) - \left( W_{\text{dist}} \cdot \frac{d}{\text{Range}} \right)

#### Component Definitions:

- **Tier Value T(e):**
- Boss (warden, etc.) = 10.0
- Elite = 5.0
- Priority Caster/Support (hexer, siphonDrone) = 3.0
- Rusher (stalker) = 1.2
- Swarm Fodder (thrall) = 0.5
- **HP Factor H(e):**
- Standard modes: H(e) = \frac{\text{currentHp}(e)}{\text{maxHp}(e)} (prefers healthy priority targets so overkill isn't wasted).
- executeFinisher mode: If \frac{\text{currentHp}(e)}{\text{maxHp}(e)} \le 0.30, set H(e) = 3.0; otherwise 0.2.
- **Cluster Density C(e):**
- C(e) = \min(15, \text{Neighbors}(e)) / 15.0 (normalized 0.0 to 1.0).
- **Distance Penalty \frac{d}{\text{Range}}:**
- Normalized 0.0 (point-blank) to 1.0 (max cast range).
#### Weight Presets by TargetIntent:

|Intent|W_{\text{tier}}|W_{\text{hp}}|W_{\text{cluster W_{\text{dist}} }}||Behavior Summary|
|---|---|---|---|---|---|
|singlePriority|12.0|2.5|0.0|1.5|Locks onto Bosses/Elites/H exers anywhere in range; ignores Thralls.|
|clusterCenter|2.0|1.0|10.0|1.5|Fires directly into the thickest pack of enemies for max AoE/bounce value.|
|executeFinish er|6.0|8.0|1.0|2.0|Hunts sub-30% HP targets to trigger on-kill explosions and resets.|

### 5. Directional Cone Sector Sampling (coneDirectional)

For sweeping melee/cone abilities (cleave, zealotStrike, boneVolley, throwingAxe spread):

<!-- Page 3 -->

1. Divide the 360^\circ circle around the player into **8 overlapping 60^\circ sectors** (0^\circ, 45^\circ, 90^\circ, 135^\circ, 180^\circ, 225^\circ, 270^\circ, 315^\circ).
2. Iterate once through enemies within ability.range, adding each enemy's threat weight (T(e)) into the sector bucket matching atan2(dy, dx).
3. Aim the ability along the bisector angle of the highest-scoring sector (falling back to player movement vector if 0 enemies are in range).
### 6. TypeScript Implementation Snippet (src/survivors/engine/targeting.ts)

export interface TargetWeights { wTier: number; wHp: number; wCluster: number; wDist: number; } const INTENT_WEIGHTS: Record<Exclude<TargetIntent,'coneDirectional' | 'selfOrRandom'>, TargetWeights> = { singlePriority: { wTier: 12.0, wHp: 2.5, wCluster: 0.0, wDist: 1.5 }, clusterCenter: { wTier: 2.0, wHp: 1.0, wCluster: 10.0, wDist: 1.5 }, executeFinisher: { wTier: 6.0, wHp: 8.0, wCluster: 1.0, wDist: 2.0 }, }; export function selectBestTarget( playerX: number, playerY: number, range: number, intent: TargetIntent, enemies: EnemyEntity[], getNeighborCount: (e: EnemyEntity) => number ): EnemyEntity | null { if (intent ==='selfOrRandom') return null; const weights = INTENT_WEIGHTS[intent ==='coneDirectional'? 'clusterCenter' : intent]; const rangeSq = range * range; let bestEnemy: EnemyEntity | null = null; let bestScore =-Infinity; for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (!e.active || e.hp <= 0) continue;

<!-- Page 4 -->

const dx = e.x-playerX; const dy = e.y-playerY; const dSq = dx * dx + dy * dy; if (dSq > rangeSq) continue; const distNorm = Math.sqrt(dSq) / range; const hpRatio = e.hp / e.maxHp; const hpFactor = intent ==='executeFinisher'? (hpRatio <= 0.30? 3.0 : 0.2) : hpRatio; const clusterNorm = Math.min(15, getNeighborCount(e)) / 15.0; const score = weights.wTier * e.tierWeight + weights.wHp * hpFactor + weights.wCluster * clusterNorm- weights.wDist * distNorm; if (score > bestScore) { bestScore = score; bestEnemy = e; } } return bestEnemy; }

## Part II: Hidden "Ley-Agitation" Director (Kill-Velocity Scaling)

### 1. Design Goal

Reward aggressive, high-DPS players who hunt down enemies quickly without punishing under-geared or defensive runs. When a player slaughters waves faster than the expected pace for the current minute, the Spire's **Ley-Agitation** rises—accelerating spawn cadence, rushing enemies inward faster, and injecting bonus **Elites** and **Loot Drops** so aggressive players snowball XP, Gold, and Scrap faster.

### 2. Core Mathematical Model

#### A. Exponential Moving Average Kill-Per-Second (\text{KPS}_{\text{ema}})

Update once per second (dtAccum >= 1.0s) inside sim.ts: \text{KPS}_{\text{ema}}(t) = \alpha \cdot \text{Kills}_{\text{lastSec}} + (1 - \alpha) \cdot \text{KPS}_{\text{ema}}(t - 1)

<!-- Page 5 -->

- Use smoothing factor \alpha = 0.15 (gives an ~8–10 second rolling responsiveness window without erratic spikes from a single AoE explosion).
#### B. Expected Baseline Pace (\text{KPS}_{\text{base}})

Define a smooth baseline kill expectation that scales with elapsed run time m (in minutes, 0.0 to

10.0): \text{KPS}_{\text{base}}(m) = 1.2 + (0.65 \cdot m)
- *Minute 0:* 1.2 kills/sec expected.
- *Minute 5:* 4.45 kills/sec expected.
- *Minute 10:* 7.7 kills/sec expected.
#### C. Agitation Gauge A \in [0.0, 1.0]

Compute the excess velocity ratio R: R = \frac{\text{KPS}_{\text{ema}} - \text{KPS}_{\text{base}}(m)}{\text{KPS}_{\text{base}}(m)} Update A every second:

- **If R > 0 (Killing faster than expected):** A \leftarrow \min\left(1.0,\; A + \min(0.08,\; 0.06 \cdot R)\right)
- **If R \le 0 (Killing at or below baseline pace):** A \leftarrow \max\left(0.0,\; A - 0.05\right)
*(Reaching max Agitation A = 1.0 takes ~15–20 seconds of sustained hyper-aggressive clearing,* *and decays smoothly back to 0.0 within ~20 seconds if the player backs off to kite or heal.)*

### 3. Gameplay & Economy Multipliers Driven by A

When A > 0, apply continuous scaling curves to the wave spawner and drop tables (respecting the 260 enemy pool cap):

|System Parameter|Formula|Effect at A = 0.0 (Calm) Effect at A = 1.0 (Peak|Frenzy)|
|---|---|---|---|
|Spawn Interval|\text{Interval} = \text{BaseInterval} \cdot (1 - 0.38 \cdot A)|1.00x interval|0.62x interval (+61% spawn rate)|
|Enemy Move Speed|\text{Speed} = \text{BaseSpeed} \cdot (1 + 0.22 \cdot A)|1.00x speed|+22% rush speed (enemies swarm in faster)|
|Bonus Elite Chance|P_{\text{elite}} = \text{BaseEliteChance} + (0.18 \cdot A)|Base rate|+18% Elite injection on wave spawns|
|Enemy HP Bonus|\text{HP} = \text{BaseHP} \cdot (1 + 0.25 \cdot A)|1.00x HP|+25% HP (prevents instant off-screen spawn-camping)|
|Essence & Gold Yield|\text{DropValue} = \text{BaseDrop} \cdot (1 + 0.35 \cdot A)|1.00x rewards|+35% XP Essence, Gold & Scrap|

### 4. Atmospheric Tells (Diegetic Feedback — No Cluttered HUD Bar)

Keep the mechanic feeling like an organic secret of the Dreadspire rather than an arcade meter:

<!-- Page 6 -->

- **A \ge 0.35 (Stirring):** Floor Ley-vein glow intensity (lighting.ts) pulses +25% brighter; torchlight flicker frequency increases.
- **A \ge 0.70 (Ley-Frenzy):** Subtle crimson/violet vignette edge tint on the canvas + distant chain-rattle SFX cue (telegraph.mp3 at low volume) whenever an Agitation-injected Elite pack spawns.
### 5. TypeScript Implementation Snippet (src/survivors/engine/agitationDirector.ts)

export class LeyAgitationDirector { public agitation = 0; // 0.0 to 1.0 private kpsEma = 0; private killsThisSec = 0; private accumSec = 0; public registerKill(isElite = false): void { this.killsThisSec += isElite? 3 : 1; } public update(dt: number, elapsedSeconds: number): void { this.accumSec += dt; if (this.accumSec < 1.0) return; const step = Math.floor(this.accumSec); this.accumSec-= step; const instantKps = this.killsThisSec / step; this.killsThisSec = 0; const alpha = 0.15; this.kpsEma = alpha * instantKps + (1-alpha) * this.kpsEma; const minutes = elapsedSeconds / 60; const baselineKps = 1.2 + 0.65 * minutes; const excessRatio = (this.kpsEma-baselineKps) / baselineKps; if (excessRatio > 0) { const gain = Math.min(0.08, 0.06 * excessRatio) * step; this.agitation = Math.min(1.0, this.agitation + gain); } else { this.agitation = Math.max(0.0, this.agitation-0.05 * step); } } public getModifiers() { const a = this.agitation; return {

<!-- Page 7 -->

|spawnIntervalMult:|1-0.38|* a,|
|---|---|---|
|enemySpeedMult:|1 + 0.22|* a,|
|enemyHpMult:|1 + 0.25|* a,|
|bonusEliteChance:|0.18 *|a,|
|rewardYieldMult:|1 + 0.35|* a,|
|ambientGlowBoost:|0.35 *|a,|

}; } }

## 6. Integration Checklist for Hark

- [] **src/survivors/engine/targeting.ts:** Add the 96px Int16Array spatial grid counter and selectBestTarget() + selectBestConeAngle() functions.
- [] **src/survivors/data/abilities.ts:** Tag every ability with targetIntent: TargetIntent (singlePriority, clusterCenter, coneDirectional, executeFinisher, selfOrRandom).
- [] **src/survivors/engine/agitationDirector.ts:** Instantiate LeyAgitationDirector inside sim.ts, call registerKill() on enemy death, and apply getModifiers() to spawn timers, enemy stats, and Essence/Gold drops.
- [] **src/survivors/canvas/lighting.ts:** Feed ambientGlowBoost into the floor Ley-vein pulse and trigger a subtle audio/visual cue when agitation crosses 0.70.
