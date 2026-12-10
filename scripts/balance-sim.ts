// Headless Bot Balance Simulator for Dreadspire: The Ley-Vaults.
// Usage: npm run sim -- --class=all --runs=12 --bot=kiter --draft=synergy --lv=0
import { CLASSES, type ClassId, type StatBonus } from '../src/survivors/data/index';
import { runRewards } from '../src/survivors/engine/lootAndCraft';
import { STEP, SurvivorsSim, type Choice } from '../src/survivors/engine/sim';

type BotMode = 'kiter' | 'brawler' | 'vacuum' | 'afk';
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

function bonusPreset(lv: number): Partial<StatBonus> {
  if (lv <= 0) return {};
  const scale = Math.min(25, lv) / 20;
  return {
    damageMul: 1 + 0.35 * scale,
    maxHp: Math.round(60 * scale),
    defense: 0.08 * scale,
    haste: 0.14 * scale,
    attackSpeed: 0.14 * scale,
    critChance: 0.1 * scale,
    moveSpeed: 0.08 * scale,
    pickupRadius: 0.25 * scale,
  };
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

  // Find nearest enemy & nearest XP/chest
  let nearEnemyDist = 1e9;
  let ex = 0;
  let ey = 0;
  for (const e of sim.enemies) {
    const d = Math.hypot(e.x - sim.px, e.y - sim.py);
    if (d < nearEnemyDist) {
      nearEnemyDist = d;
      ex = e.x;
      ey = e.y;
    }
  }

  let targetX = 0;
  let targetY = 0;

  if (mode === 'kiter') {
    // Keep safe distance from closest threat while strafing
    if (nearEnemyDist < 170) {
      const dx = sim.px - ex;
      const dy = sim.py - ey;
      const len = Math.hypot(dx, dy) || 1;
      // Blend away + perpendicular strafe
      targetX = dx / len - (dy / len) * 0.45;
      targetY = dy / len + (dx / len) * 0.45;
    } else if (sim.chests.length > 0) {
      const c = sim.chests[0];
      targetX = c.x - sim.px;
      targetY = c.y - sim.py;
    } else if (sim.gems.length > 0) {
      let bestG = sim.gems[0];
      let bestD = 1e9;
      for (let i = 0; i < Math.min(sim.gems.length, 40); i++) {
        const g = sim.gems[i];
        const d = Math.hypot(g.x - sim.px, g.y - sim.py);
        if (d < bestD) {
          bestD = d;
          bestG = g;
        }
      }
      targetX = bestG.x - sim.px;
      targetY = bestG.y - sim.py;
    }
    sim.input.dash = nearEnemyDist < 85 || sim.hp < sim.maxHp * 0.55;
  } else if (mode === 'brawler') {
    if (nearEnemyDist < 1e8) {
      targetX = ex - sim.px;
      targetY = ey - sim.py;
    }
    sim.input.dash = nearEnemyDist < 110;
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
  won: boolean;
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
  specId?: string,
  dashId?: string,
): SimRunResult {
  const cls = CLASSES[classId];
  const sim = new SurvivorsSim({
    classId,
    seed,
    starters: starters ?? cls.starters.slice(0, lv >= 5 ? 2 : 1),
    specId: specId ?? (lv >= 10 ? cls.specs[0]?.id : undefined),
    dashId: dashId ?? (lv >= 5 ? cls.movement : undefined),
    bonuses: lv > 0 ? [bonusPreset(lv)] : [],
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
      time: sim.stats.time,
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
    won,
    time: sim.stats.time,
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

function main() {
  const args = parseArgs(process.argv.slice(2));
  const clsArg = String(args.class ?? 'all');
  const classes: ClassId[] = clsArg === 'all' ? ['warrior', 'mage', 'paladin'] : [clsArg as ClassId];
  const runs = Math.max(1, Number(args.runs ?? 10));
  const bot = (args.bot as BotMode) ?? 'kiter';
  const draft = (args.draft as DraftMode) ?? 'synergy';
  const lv = Number(args.lv ?? 0);
  const endless = Boolean(args.endless);
  const maxTime = Number(args.maxTime ?? (endless ? 900 : 620));
  const starters = typeof args.starters === 'string' ? args.starters.split(',') : undefined;
  const specId = typeof args.spec === 'string' ? args.spec : undefined;
  const dashId = typeof args.dash === 'string' ? args.dash : undefined;

  console.log(`\n=== DREADSPIRE BALANCE SIM ===`);
  console.log(`Runs: ${runs}/class | Bot: ${bot} | Draft: ${draft} | Gear/Lv Preset: Lv ${lv} | Endless: ${endless}`);
  console.log(`------------------------------------------------------------`);

  const t0 = performance.now();
  for (const cid of classes) {
    const results: SimRunResult[] = [];
    for (let i = 0; i < runs; i++) {
      results.push(runSingle(cid, 1000 + i * 73, bot, draft, lv, endless, maxTime, starters, specId, dashId));
    }
    const wins = results.filter((r) => r.won).length;
    const avgTime = results.reduce((a, r) => a + r.time, 0) / runs;
    const avgLv = results.reduce((a, r) => a + r.level, 0) / runs;
    const avgKills = results.reduce((a, r) => a + r.kills, 0) / runs;
    const avgElites = results.reduce((a, r) => a + r.elites, 0) / runs;
    const avgScore = results.reduce((a, r) => a + r.score, 0) / runs;
    const avgXp = results.reduce((a, r) => a + r.xp, 0) / runs;
    const avgGems = results.reduce((a, r) => a + r.leyGems, 0) / runs;

    const buckets = { '<2:30': 0, '2:30-5m': 0, '5m-7:30': 0, '7:30-10m': 0, 'Won': 0 };
    const synCounts = new Map<string, number>();
    for (const r of results) {
      if (r.won) buckets['Won']++;
      else if (r.time < 150) buckets['<2:30']++;
      else if (r.time < 300) buckets['2:30-5m']++;
      else if (r.time < 450) buckets['5m-7:30']++;
      else buckets['7:30-10m']++;
      for (const s of r.synergies) synCounts.set(s, (synCounts.get(s) ?? 0) + 1);
    }

    const topSyns = [...synCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([k, v]) => `${k}(${v})`)
      .join(', ');

    console.log(
      `[${CLASSES[cid].name.toUpperCase()}] Win: ${Math.round((wins / runs) * 100)}% (${wins}/${runs}) | Avg Time: ${fmtSec(avgTime)} | Avg Lv: ${avgLv.toFixed(1)} | Kills: ${Math.round(avgKills)} | Elites: ${avgElites.toFixed(1)}`,
    );
    console.log(
      `   Rewards: Score ${Math.round(avgScore)} | Class XP +${Math.round(avgXp)} | Ley Gems +${avgGems.toFixed(1)} | Outcomes: ${JSON.stringify(buckets)}`,
    );
    if (topSyns) console.log(`   Top Synergies: ${topSyns}`);
  }
  console.log(`Completed in ${((performance.now() - t0) / 1000).toFixed(2)}s\n`);
}

main();
