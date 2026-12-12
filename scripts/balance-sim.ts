// Headless Bot Balance Simulator for Dreadspire: The Ley-Vaults.
// Usage: npm run sim -- --class=all --runs=12 --bot=smart --draft=synergy --lv=0
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  CLASSES,
  ELITE_KITS,
  GEAR_SLOTS,
  SPEC_TALENT_TREES,
  WARDEN_PATTERNS,
  type ClassId,
  type Rarity,
  type SpecTalentNode,
} from '../src/survivors/data/index';
import { generateGear, isOffhandLocked, runRewards, type GearItem } from '../src/survivors/engine/lootAndCraft';
import { STEP, SurvivorsSim, type Choice } from '../src/survivors/engine/sim';
import { gearBonus, type StatBonus } from '../src/survivors/engine/statCalc';

type BotMode = 'smart' | 'kiter' | 'brawler' | 'facetank' | 'vacuum' | 'afk';
type DraftMode = 'synergy' | 'dps' | 'random';

function parseArgs(argv: string[]) {
  const out: Record<string, string | boolean> = {};
  for (const a of argv) {
    if (!a.startsWith('--')) continue;
    const eq = a.indexOf('=');
    if (eq === -1) out[a.slice(2)] = true;
    else out[a.slice(2, eq)] = a.slice(eq + 1);
  }
  return out;
}

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function bonusPreset(lv: number): Partial<StatBonus> {
  if (lv <= 0) return {};
  const scale = Math.min(25, lv) / 20;
  return {
    damage: 0.25 * scale,
    weaponPower: Math.round(14 * scale),
    maxHp: Math.round(50 * scale),
    armor: Math.round(45 * scale),
    haste: 0.14 * scale,
    attackSpeed: 0.14 * scale,
    critChance: 0.10 * scale,
    moveSpeed: 0.08 * scale,
    pull: 0.25 * scale,
  };
}

function gearedPreset(classId: ClassId, specIds: string[], rarity: Rarity, seed: number): Partial<StatBonus> {
  const rand = makeSeededRng(seed + 917);
  const items: GearItem[] = [];
  let mainhand: GearItem | null = null;
  for (const slot of GEAR_SLOTS) {
    if (slot === 'offhand' && isOffhandLocked(mainhand)) continue;
    const item = generateGear(`sim_${slot}`, rand, { slot, rarity, classId, specIds });
    if (slot === 'weapon') mainhand = item;
    items.push(item);
  }
  return gearBonus(items);
}

function pickSpecTree(specIds: string[], treeArg: string | boolean | undefined): SpecTalentNode[] {
  if (!treeArg) return [];
  const picks = typeof treeArg === 'string' && treeArg !== 'true'
    ? treeArg.split(',').map((n) => Math.max(0, Number(n) || 0))
    : [0, 0, 0];
  const out: SpecTalentNode[] = [];
  for (const sid of specIds) {
    const nodes = SPEC_TALENT_TREES[sid] ?? [];
    for (const tier of [1, 2, 3] as const) {
      const tierNodes = nodes.filter((n) => n.tier === tier);
      const idx = Math.min(tierNodes.length - 1, picks[tier - 1] ?? 0);
      if (tierNodes[idx]) out.push(tierNodes[idx]);
    }
  }
  return out;
}

function pickDraftChoice(choices: Choice[], mode: DraftMode): number {
  if (choices.length <= 1) return 0;
  if (mode === 'random') return Math.floor(Math.random() * choices.length);

  let bestIdx = 0;
  let bestScore = -1e9;
  for (let i = 0; i < choices.length; i++) {
    const c = choices[i];
    let sc = 0;
    if (c.completesSynergy) sc += mode === 'synergy' ? 1000 : 400;
    if (c.synergyHint && mode === 'synergy') sc += 220;
    if (c.type === 'unlock') sc += 160;
    if (c.type === 'upgrade') sc += 140 + (c.level ?? 1) * 10;
    if (c.type === 'stat') {
      const rarBonus = c.rarity === 'epic' ? 90 : c.rarity === 'rare' ? 60 : 30;
      sc += rarBonus;
      if (mode === 'dps' && (c.id.includes('fury') || c.id.includes('crit') || c.id.includes('precision') || c.id.includes('echo'))) {
        sc += 80;
      }
    }
    if (c.type === 'heal') sc += 10;
    if (sc > bestScore) {
      bestScore = sc;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function stepBotInput(sim: SurvivorsSim, mode: BotMode): void {
  if (mode === 'afk') {
    sim.input.mx = 0;
    sim.input.my = 0;
    sim.input.dash = false;
    return;
  }

  let nearEnemyDist = 1e9;
  let ex = 0;
  let ey = 0;
  let repX = 0;
  let repY = 0;
  let urgentDanger = false;

  for (const e of sim.enemies) {
    const dx = sim.px - e.x;
    const dy = sim.py - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < nearEnemyDist) {
      nearEnemyDist = d;
      ex = e.x;
      ey = e.y;
    }

    // Smooth local repulsion for smart/kiter modes
    if (mode === 'smart' || mode === 'kiter') {
      const safeDist = e.kind === 'warden' ? 140 : 120;
      if (d < safeDist) {
        const w = ((safeDist - d) / safeDist) ** 1.5 * (e.kind === 'warden' ? 3.2 : 1.6);
        repX += (dx / d) * w;
        repY += (dy / d) * w;
      }

      // Dodge Warden & elite telegraphed attacks in smart/kiter modes
      if (e.kind === 'warden') {
        const wp = WARDEN_PATTERNS;
        if (e.telegraph > 0 && e.kitMode === 0) {
          const sx = sim.px - e.tx;
          const sy = sim.py - e.ty;
          const sd = Math.hypot(sx, sy) || 1;
          if (sd < wp.slamRadius + 24) {
            repX += (sx / sd) * 5;
            repY += (sy / sd) * 5;
            if (e.telegraph < 0.35) urgentDanger = true;
          }
        }
        if (e.kitTele > 0) {
          const rx = sim.px - e.kitX;
          const ry = sim.py - e.kitY;
          const rd = Math.hypot(rx, ry) || 1;
          if (rd >= wp.ringInner - 12 && rd <= wp.ringOuter + 18) {
            const dir = rd < (wp.ringInner + wp.ringOuter) * 0.5 ? -1 : 1;
            repX += (rx / rd) * dir * 5;
            repY += (ry / rd) * dir * 5;
            if (e.kitTele < 0.35) urgentDanger = true;
          }
        }
        if (e.telegraph > 0 && e.kitMode === 1) {
          const lx = e.tx - e.x;
          const ly = e.ty - e.y;
          const llen = Math.hypot(lx, ly) || 1;
          // Perpendicular dodge away from chain-pull line
          const px = -ly / llen;
          const py = lx / llen;
          const side = (sim.px - e.x) * px + (sim.py - e.y) * py >= 0 ? 1 : -1;
          repX += px * side * 4.5;
          repY += py * side * 4.5;
          if (e.telegraph < 0.3) urgentDanger = true;
        }
      } else if (e.elite && e.kitTele > 0 && e.eliteId === 'jailerKrag') {
        const sx = sim.px - e.kitX;
        const sy = sim.py - e.kitY;
        const sd = Math.hypot(sx, sy) || 1;
        if (sd < ELITE_KITS.jailerKrag.radius + 18) {
          repX += (sx / sd) * 4;
          repY += (sy / sd) * 4;
          if (e.kitTele < 0.3) urgentDanger = true;
        }
      }
    }
  }

  // Dodge incoming hostile shots in smart mode
  if (mode === 'smart') {
    for (const sh of sim.shots) {
      if (sh.friendly || !sh.alive) continue;
      const sx = sim.px - sh.x;
      const sy = sim.py - sh.y;
      const d = Math.hypot(sx, sy);
      if (d < 130 && d > 1) {
        repX += (sx / d) * 2.4;
        repY += (sy / d) * 2.4;
        if (d < 45) urgentDanger = true;
      }
    }
  }

  let targetX = 0;
  let targetY = 0;

  if (mode === 'smart' || mode === 'kiter') {
    // Goal vector: chests first, then nearest XP gem
    let goalX = 0;
    let goalY = 0;
    if (sim.chests.length > 0) {
      const c = sim.chests[0];
      goalX = c.x - sim.px;
      goalY = c.y - sim.py;
    } else if (sim.gems.length > 0) {
      let bestG = sim.gems[0];
      let bestD = 1e9;
      for (let i = 0; i < Math.min(sim.gems.length, 45); i++) {
        const g = sim.gems[i];
        const d = Math.hypot(g.x - sim.px, g.y - sim.py);
        if (d < bestD) {
          bestD = d;
          bestG = g;
        }
      }
      goalX = bestG.x - sim.px;
      goalY = bestG.y - sim.py;
    }
    const gLen = Math.hypot(goalX, goalY) || 1;
    const gWeight = mode === 'smart' ? 1.15 : 0.75;
    targetX = (goalX / gLen) * gWeight + repX;
    targetY = (goalY / gLen) * gWeight + repY;

    // Gentle arena-center pull if near walls
    const arenaCenter = 768;
    if (Math.abs(sim.px - arenaCenter) > 580 || Math.abs(sim.py - arenaCenter) > 580) {
      const cx = arenaCenter - sim.px;
      const cy = arenaCenter - sim.py;
      const cl = Math.hypot(cx, cy) || 1;
      targetX += (cx / cl) * 1.4;
      targetY += (cy / cl) * 1.4;
    }

    sim.input.dash = urgentDanger || nearEnemyDist < 62 || (sim.hp < sim.maxHp * 0.45 && nearEnemyDist < 110);
  } else if (mode === 'brawler') {
    if (nearEnemyDist < 1e8) {
      targetX = ex - sim.px;
      targetY = ey - sim.py;
    }
    sim.input.dash = nearEnemyDist < 110;
  } else if (mode === 'facetank') {
    // Intentionally walks up to Warden (or nearest enemy) and never dodges telegraphs
    const target = sim.warden ?? (nearEnemyDist < 1e8 ? { x: ex, y: ey } : null);
    if (target) {
      const dx = target.x - sim.px;
      const dy = target.y - sim.py;
      const d = Math.hypot(dx, dy);
      if (d > 28) {
        targetX = dx;
        targetY = dy;
      }
    }
    sim.input.dash = false;
  } else if (mode === 'vacuum') {
    if (sim.chests.length > 0) {
      targetX = sim.chests[0].x - sim.px;
      targetY = sim.chests[0].y - sim.py;
    } else if (sim.gems.length > 0) {
      const g = sim.gems[0];
      targetX = g.x - sim.px;
      targetY = g.y - sim.py;
    } else if (nearEnemyDist < 140) {
      targetX = sim.px - ex;
      targetY = sim.py - ey;
    }
    sim.input.dash = nearEnemyDist < 75;
  }

  const len = Math.hypot(targetX, targetY);
  if (len > 1e-3) {
    sim.input.mx = targetX / len;
    sim.input.my = targetY / len;
  } else {
    sim.input.mx = 0;
    sim.input.my = 0;
  }
}

interface SimRunResult {
  classId: ClassId;
  seed: number;
  won: boolean;
  reachedWarden: boolean;
  time: number;
  level: number;
  kills: number;
  damage: number;
  elites: number;
  gold: number;
  leyGems: number;
  score: number;
  xp: number;
  synergies: string[];
}

function runSingle(
  classId: ClassId,
  seed: number,
  bot: BotMode,
  draft: DraftMode,
  lv: number,
  endless: boolean,
  maxTime: number,
  starters?: string[],
  specIds?: string[],
  dashId?: string,
  gearedRarity?: Rarity,
  specTalents?: SpecTalentNode[],
): SimRunResult {
  const cls = CLASSES[classId];
  const activeSpecs = specIds && specIds.length > 0 ? specIds : [cls.specs[0].id];
  const bonuses: Partial<StatBonus>[] = [];
  if (lv > 0) bonuses.push(bonusPreset(lv));
  if (gearedRarity) bonuses.push(gearedPreset(classId, activeSpecs, gearedRarity, seed));

  const sim = new SurvivorsSim({
    classId,
    seed,
    starters: starters ?? cls.starters.slice(0, lv >= 5 ? 2 : 1),
    specIds: activeSpecs,
    specTalents,
    dashId: dashId ?? cls.dash.id,
    bonuses,
    endless,
  });

  const maxSteps = Math.ceil(maxTime / STEP);
  for (let i = 0; i < maxSteps; i++) {
    if (sim.state === 'won' || sim.state === 'dead') break;
    if (sim.state === 'levelup') {
      sim.choose(pickDraftChoice(sim.choices, draft));
      continue;
    }
    if (sim.state === 'reliquary') {
      sim.chooseReliquary(0);
      continue;
    }
    if (sim.state === 'trader') {
      if (sim.hp < sim.maxHp * 0.65 && sim.traderOffers.length > 0) sim.buyTraderOffer(0);
      sim.closeTrader();
      continue;
    }
    stepBotInput(sim, bot);
    sim.step(STEP);
  }

  const won = sim.state === 'won' || sim.wardenSlain;
  const rew = runRewards(
    {
      time: sim.stats.time > 0 ? sim.stats.time : sim.time,
      level: sim.level,
      kills: sim.stats.kills,
      won,
      goldFound: sim.goldFound,
      classId,
      chests: sim.chestsFound,
      leyGemsFound: sim.leyGemsFound,
      elitesSlain: Math.max(0, sim.elitesKilled - sim.mimicsKilled),
      mimicsSlain: sim.mimicsKilled,
      actIndex: sim.act.index,
      actDuration: sim.act.duration,
    },
    () => 0.5,
    () => 'sim',
  );

  return {
    classId,
    seed,
    won,
    reachedWarden: sim.wardenSpawned || won,
    time: sim.stats.time > 0 ? sim.stats.time : sim.time,
    level: sim.level,
    kills: sim.stats.kills,
    damage: sim.stats.damageDealt,
    elites: sim.elitesKilled,
    gold: rew.gold,
    leyGems: rew.leyGems,
    score: rew.runScore,
    xp: rew.classXpEarned,
    synergies: [...sim.synergies],
  };
}

function fmtSec(sec: number): string {
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const clsArg = String(args.class ?? 'all');
  const classes: ClassId[] = clsArg === 'all' ? ['warrior', 'mage', 'paladin'] : [clsArg as ClassId];
  const runs = Math.max(1, Number(args.runs ?? 10));
  const bot = (args.bot as BotMode) ?? 'smart';
  const draft = (args.draft as DraftMode) ?? 'synergy';
  const lv = Number(args.lv ?? 0);
  const endless = Boolean(args.endless);
  const maxTime = Number(args.maxTime ?? (endless ? 900 : 720));
  const starters = typeof args.starters === 'string' ? args.starters.split(',') : undefined;
  const specIds = typeof args.spec === 'string' ? args.spec.split(',') : undefined;
  const dashId = typeof args.dash === 'string' ? args.dash : undefined;
  const gearedRarity = args.geared ? ((args.geared === true ? 'rare' : String(args.geared)) as Rarity) : undefined;
  const csvPath = typeof args.csv === 'string' ? args.csv : undefined;

  console.log(`\n=== DREADSPIRE SIM LAB ===`);
  console.log(
    `Runs: ${runs}/class | Bot: ${bot} | Draft: ${draft} | Lv: ${lv} | Geared: ${gearedRarity ?? 'none'} | Tree: ${args.tree ?? 'off'} | Endless: ${endless}`,
  );
  console.log(`------------------------------------------------------------------------`);

  const t0 = performance.now();
  const allRows: SimRunResult[] = [];

  for (const cid of classes) {
    const activeSpecs = specIds && specIds.length > 0 ? specIds : [CLASSES[cid].specs[0].id];
    const specTalents = pickSpecTree(activeSpecs, args.tree);
    const results: SimRunResult[] = [];
    for (let i = 0; i < runs; i++) {
      const r = runSingle(
        cid,
        1000 + i * 73,
        bot,
        draft,
        lv,
        endless,
        maxTime,
        starters,
        activeSpecs,
        dashId,
        gearedRarity,
        specTalents,
      );
      results.push(r);
      allRows.push(r);
    }

    const wins = results.filter((r) => r.won).length;
    const wardenHits = results.filter((r) => r.reachedWarden).length;
    const avgTime = results.reduce((a, r) => a + r.time, 0) / runs;
    const medTime = median(results.map((r) => r.time));
    const avgLv = results.reduce((a, r) => a + r.level, 0) / runs;
    const avgKills = results.reduce((a, r) => a + r.kills, 0) / runs;
    const avgElites = results.reduce((a, r) => a + r.elites, 0) / runs;
    const avgScore = results.reduce((a, r) => a + r.score, 0) / runs;
    const avgXp = results.reduce((a, r) => a + r.xp, 0) / runs;
    const avgGems = results.reduce((a, r) => a + r.leyGems, 0) / runs;

    const buckets = { '<4:00': 0, '4:00-5:00': 0, '5:00-7:00': 0, '7:00-10:00': 0, Warden: 0, Won: 0 };
    const synCounts = new Map<string, number>();
    for (const r of results) {
      if (r.won) buckets['Won']++;
      else if (r.reachedWarden) buckets['Warden']++;
      else if (r.time < 240) buckets['<4:00']++;
      else if (r.time < 300) buckets['4:00-5:00']++;
      else if (r.time < 420) buckets['5:00-7:00']++;
      else buckets['7:00-10:00']++;
      for (const s of r.synergies) synCounts.set(s, (synCounts.get(s) ?? 0) + 1);
    }

    const topSyns = [...synCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([k, v]) => `${k}(${v})`)
      .join(', ');

    console.log(
      `[${CLASSES[cid].name.toUpperCase()}] Win: ${Math.round((wins / runs) * 100)}% | Warden: ${Math.round((wardenHits / runs) * 100)}% | Med: ${fmtSec(medTime)} | Avg: ${fmtSec(avgTime)} | Lv: ${avgLv.toFixed(1)} | Kills: ${Math.round(avgKills)} | Elites: ${avgElites.toFixed(1)}`,
    );
    console.log(
      `   Rewards: Score ${Math.round(avgScore)} | XP +${Math.round(avgXp)} | Gems +${avgGems.toFixed(1)} | Buckets: ${JSON.stringify(buckets)}`,
    );
    if (topSyns) console.log(`   Top Fusions: ${topSyns}`);
  }

  if (csvPath) {
    const header = 'class,seed,won,reached_warden,time_sec,level,kills,damage,elites,gold,ley_gems,score,xp\n';
    const body = allRows
      .map((r) =>
        [
          r.classId,
          r.seed,
          r.won ? 1 : 0,
          r.reachedWarden ? 1 : 0,
          r.time.toFixed(1),
          r.level,
          r.kills,
          Math.round(r.damage),
          r.elites,
          r.gold,
          r.leyGems,
          r.score,
          r.xp,
        ].join(','),
      )
      .join('\n');
    mkdirSync(dirname(csvPath), { recursive: true });
    writeFileSync(csvPath, header + body + '\n', 'utf8');
    console.log(`CSV exported -> ${csvPath}`);
  }

  console.log(`Completed in ${((performance.now() - t0) / 1000).toFixed(2)}s\n`);
}

main();
