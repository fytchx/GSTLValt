// Survivors root: owns persistent SaveData and coordinates Title Screen ->
// Campfire Hub (Hero, Armory, Talents, Settings tabs) -> Run -> Rewards.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { playSfx, unlockAudio } from '../audio/sfx';
import { playMusic, refreshMusic } from '../audio/music';
import { CLASSES, GEAR_SLOTS, SHOP, type ClassId, type GearSlot, type SpecTalentNode } from '../data/index';
import { attuneLegendary, enhance, generateGear, isOffhandLocked, rerollAffix, rerollAllValues, rollRarity, runRewards, salvageValue, type GearItem, type LootFilterConfig, type RunRewards } from '../engine/lootAndCraft';
import { canEquip, claimSatchel, claimDaily, recordDailyProgress, selectSpecTalent, refundSpecTree, activeSpecIds, activeSpecTalentNodes, checkAltarDiscoveries, recordClassRun, syncProgressionUnlocks, equippedItems, itemId, loadSave, offerAtAltar, writeSave, type SaveData } from '../engine/persistence';
import type { SurvivorsSim } from '../engine/sim';
import { activeEnhancers, gearBonus } from '../engine/statCalc';
import type { ArmoryActions } from './ArmoryOverlay';
import { CampfireHub, type HubTab, type RunPick, type RunSetup } from './CampfireHub';
import { DEV_MENU, HubDevMenu } from './DevMenu';
import { SettingsModal } from './SettingsModal';
import { SurvivorsHUD } from './SurvivorsHUD';
import { getAtlas, getFxAtlas } from '../canvas/atlas';
import { getFloorArt } from '../canvas/floorAssets';
import { RunLoadingScreen } from './RunLoadingScreen';
import { TitleScreen } from './TitleScreen';
import './survivors.css';
import './kit.css';
import './screens.css';
import './hud.css';
import './uiPack.css';
import './uiV2.gen.css';
import './uiV2.css';
import './menu.css';

/** Build a run from the pick + whatever is saved for that class. */
/** Enforce the level-gated loadout rules on whatever the hub sent. */
export function sanitizePick(save: SaveData, pick: RunPick): RunPick {
  const cls = CLASSES[pick.classId];
  const specIds = activeSpecIds(save, pick.classId, pick.specIds ?? (pick.specId ? [pick.specId] : undefined));
  const starters = specIds.map((id) => cls.specs.find((sp) => sp.id === id)?.startingAbilityId).filter((x): x is string => !!x);
  const moves = save.unlockedMoves[pick.classId] ?? [cls.dash.id];
  return {
    ...pick,
    specIds,
    specId: specIds[0],
    starters: starters.length ? starters : [cls.starters[0]],
    dashId: pick.dashId && moves.includes(pick.dashId) ? pick.dashId : cls.dash.id,
  };
}

export function buildRunSetup(save: SaveData, rawPick: RunPick): RunSetup {
  const pick = sanitizePick(save, rawPick);
  const items = equippedItems(save, pick.classId).filter((i) => !i || canEquip(save, pick.classId, i));
  return {
    ...pick,
    bonuses: [gearBonus(items)],
    specTalents: activeSpecTalentNodes(save, pick.specIds ?? []),
    enhancers: activeEnhancers(items, pick.classId),
    rerollTokens: save.rerollTokens,
    unlockedAbilities: [...save.unlockedAbilities[pick.classId], ...save.unlockedShared],
    weaponName: items.find((i) => i?.slot === 'weapon')?.name,
    lastEcho: save.lastEcho,
  };
}

export const SurvivorsGame: React.FC = () => {
  // Dull click on every menu button / card / tab (and unlock audio on first touch).
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      unlockAudio();
      refreshMusic();
      const t = e.target as HTMLElement | null;
      if (t?.closest('.sv-btn, .sv-card, .sv-nav-btn, .sv-class-tab, .sv-item')) playSfx('ui');
    };
    document.addEventListener('pointerdown', onDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const saveRef = useRef(save);
  const [screen, setScreen] = useState<'title' | 'hub' | 'run'>('title');
  useEffect(() => {
    playMusic(screen === 'run' ? 'run' : 'menu');
  }, [screen]);
  const [hubTab, setHubTab] = useState<HubTab>('hero');
  const [setup, setSetup] = useState<RunSetup | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [titleSettings, setTitleSettings] = useState(false);
  const [showDev, setShowDev] = useState(false);
  const [loadingRun, setLoadingRun] = useState<ClassId | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);
  const loadTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (loadTimerRef.current !== null) window.clearInterval(loadTimerRef.current);
  }, []);

  /** Mutate a copy of the save, persist it, re-render. */
  const update = useCallback((fn: (s: SaveData) => void) => {
    const next: SaveData = JSON.parse(JSON.stringify(saveRef.current));
    fn(next);
    saveRef.current = next;
    writeSave(next);
    setSave(next);
    return next;
  }, []);

  const start = useCallback((pick: RunPick) => {
    if (loadTimerRef.current !== null) {
      window.clearInterval(loadTimerRef.current);
      loadTimerRef.current = null;
    }
    const nextSetup = buildRunSetup(saveRef.current, pick);
    setSetup(nextSetup);
    setRunKey((k) => k + 1);
    setLoadingRun(nextSetup.classId);
    setLoadProgress(0.15);

    const atlas = getAtlas();
    const fx = getFxAtlas();
    const floor = getFloorArt();
    const startedAt = performance.now();

    const finishLoad = () => {
      if (loadTimerRef.current !== null) {
        window.clearInterval(loadTimerRef.current);
        loadTimerRef.current = null;
      }
      setLoadProgress(1);
      setLoadingRun(null);
      setScreen('run');
    };

    const tick = () => {
      const elapsed = performance.now() - startedAt;
      const readyCount =
        (atlas.ready ? 1 : 0) +
        (fx.ready ? 1 : 0) +
        (floor.ready || floor.failed ? 1 : 0);
      const allReady = readyCount === 3;
      const pct = allReady ? 1 : Math.min(0.92, 0.15 + readyCount * 0.24 + (elapsed / 3500) * 0.15);
      setLoadProgress(pct);
      if ((allReady && elapsed >= 380) || elapsed >= 3500) {
        finishLoad();
      }
    };

    tick();
    loadTimerRef.current = window.setInterval(tick, 45);
  }, []);

  const reloadToTitle = useCallback(async () => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
      }
      await fetch(window.location.pathname, { cache: 'no-store' });
    } catch {
      // Ignore offline errors and still force a fresh navigation reload
    }
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(Date.now()));
    window.location.replace(url.toString());
  }, []);

  const finish = useCallback(
    (sim: SurvivorsSim): RunRewards => {
      let rewards: RunRewards = { gold: 0, scrap: 0, leyGems: 0, items: [], autoSalvagedCount: 0, runScore: 0, classXpEarned: 0, score: { base: 0, actMul: 1, endlessMul: 1 } };
      update((s) => {
        rewards = runRewards(
          {
            time: sim.stats.time,
            level: sim.level,
            kills: sim.stats.kills,
            won: sim.state === 'won' || sim.wardenSlain,
            goldFound: sim.goldFound,
            classId: sim.cls.id,
            chests: sim.chestsFound,
            leyGemsFound: sim.leyGemsFound,
            elitesSlain: Math.max(0, sim.elitesKilled - sim.mimicsKilled),
            mimicsSlain: sim.mimicsKilled,
            actIndex: sim.act.index,
            actDuration: sim.act.duration,
          },
          sim.rng.lootRng,
          () => itemId(s),
        );
        s.gold += rewards.gold;
        s.leyGems += rewards.leyGems;
        // secrets: the carried satchel is claimed only on a survived run
        const sat = sim.claimSatchel();
        if (sat) claimSatchel(s, sat);
        // free keystone rerolls are spent first, then bought tokens
        s.rerollTokens = Math.max(0, s.rerollTokens - Math.max(0, sim.rerollsUsed - sim.base.rerolls));
        // full inventory: salvage overflow automatically
        for (const it of rewards.items) {
          if (s.inventory.length < SHOP.inventoryCap) s.inventory.push(it);
          else {
            const v = salvageValue(it);
            s.scrap += v.scrap;
            s.leyGems += v.leyGems;
          }
        }
        recordDailyProgress(s, {
          kills: sim.stats.kills,
          elites: Math.max(0, sim.elitesKilled - sim.mimicsKilled),
          time: sim.stats.time,
          won: sim.state === 'won' || sim.wardenSlain,
          gold: sim.goldFound,
          level: sim.level,
        });
        s.record.runs++;
        if (sim.state === 'won' || sim.wardenSlain) s.record.wins++;
        s.record.bestTime = Math.max(s.record.bestTime, sim.stats.time);
        recordClassRun(s, sim.cls.id, {
          won: sim.state === 'won' || sim.wardenSlain,
          time: sim.stats.time,
          score: rewards.runScore,
          endlessTime: Math.max(0, sim.stats.time - sim.act.duration),
        });
        s.lastEcho = {
          classId: sim.cls.id,
          level: sim.level,
          damageMul: Number(Math.max(1, sim.damageMul).toFixed(2)),
          label: `${sim.cls.name} Echo (Lv ${sim.level})`,
        };
        // Class XP = 25% of the Descent Score; level unlocks sync below
        s.classXp[sim.cls.id] += rewards.classXpEarned;
        rewards.classXpAfter = s.classXp[sim.cls.id];
        rewards.className = sim.cls.name;
        s.milestones.maxRunLevel = Math.max(s.milestones.maxRunLevel, sim.level);
        if (sim.state === 'won') s.milestones.wardenSlain = true;
        for (const eid of sim.slainElites) {
          if (eid === 'jailerKrag') s.milestones.kragSlain = true;
          else if (eid === 'vexIronBound') s.milestones.vexSlain = true;
          else if (eid === 'pyreKeeperVane') s.milestones.vaneSlain = true;
          else if (eid === 'mimic') s.milestones.mimicSlain = true;
        }
        checkAltarDiscoveries(s);
        syncProgressionUnlocks(s);
      });
      return rewards;
    },
    [update],
  );

  const armory: ArmoryActions = {
    equip: (classId, item, targetSlot, specIds) =>
      update((s) => {
        const slot: GearSlot = targetSlot ?? item.slot;
        const specs = specIds ?? activeSpecIds(s, classId, undefined);
        if (slot === 'offhand') {
          const mh = s.inventory.find((i) => i.id === s.equipped[classId].weapon);
          if (isOffhandLocked(mh)) return;
          if (!canEquip(s, classId, { ...item, slot: 'offhand' }, specs)) return;
        } else if (!canEquip(s, classId, item, specs)) {
          return;
        }
        for (const k of GEAR_SLOTS) {
          if (s.equipped[classId][k] === item.id) s.equipped[classId][k] = null;
        }
        if (slot === 'weapon' && isOffhandLocked(item)) {
          s.equipped[classId].offhand = null;
        }
        s.equipped[classId][slot] = item.id;
      }),
    unequip: (classId, item) =>
      update((s) => {
        for (const k of GEAR_SLOTS) {
          if (s.equipped[classId][k] === item.id) s.equipped[classId][k] = null;
        }
      }),
    enhance: (item) =>
      update((s) => {
        const it = s.inventory.find((i) => i.id === item.id);
        if (!it) return;
        const w = enhance(it, { gold: s.gold, scrap: s.scrap });
        if (w) {
          s.gold = w.gold;
          s.scrap = w.scrap;
        }
      }),
    rerollValues: (item) =>
      update((s) => {
        const it = s.inventory.find((i) => i.id === item.id);
        if (!it) return;
        const w = rerollAllValues(it, { gold: s.gold, scrap: s.scrap }, Math.random);
        if (w) {
          s.gold = w.gold;
          s.scrap = w.scrap;
        }
      }),
    rerollAffix: (item, statIndex) =>
      update((s) => {
        const it = s.inventory.find((i) => i.id === item.id);
        if (!it) return;
        const w = rerollAffix(it, statIndex, { gold: s.gold, scrap: s.scrap }, Math.random);
        if (w) {
          s.gold = w.gold;
          s.scrap = w.scrap;
        }
      }),
    attune: (item, targetClassId) =>
      update((s) => {
        const it = s.inventory.find((i) => i.id === item.id);
        if (!it) return;
        const w = attuneLegendary(it, targetClassId, { gold: s.gold, scrap: s.scrap }, Math.random);
        if (w) {
          s.gold = w.gold;
          s.scrap = w.scrap;
        }
      }),
    setLootFilter: (filter: LootFilterConfig) =>
      update((s) => {
        s.lootFilter = filter;
      }),
    salvage: (item) =>
      update((s) => {
        const idx = s.inventory.findIndex((i) => i.id === item.id);
        if (idx < 0) return;
        const v = salvageValue(s.inventory[idx]);
        s.scrap += v.scrap;
        s.leyGems += v.leyGems;
        s.inventory.splice(idx, 1);
        for (const c of Object.keys(s.equipped) as ClassId[])
          for (const k of Object.keys(s.equipped[c]) as (keyof SaveData['equipped'][ClassId])[])
            if (s.equipped[c][k] === item.id) s.equipped[c][k] = null;
      }),
    buyCache: (classId) => {
      let out: GearItem | null = null;
      update((s) => {
        if (s.gold < SHOP.cacheCost || s.inventory.length >= SHOP.inventoryCap) return;
        s.gold -= SHOP.cacheCost;
        out = generateGear(itemId(s), Math.random, { rarity: rollRarity(Math.random, true), classId });
        s.inventory.push(out);
      });
      return out;
    },
  };

  const rankUp = (classId: ClassId, node: SpecTalentNode) =>
    update((s) => {
      selectSpecTalent(s, classId, node);
    });

  const refund = (specId: string) =>
    update((s) => {
      refundSpecTree(s, specId);
    });

  if (loadingRun) {
    return <RunLoadingScreen classId={loadingRun} progress={loadProgress} />;
  }

  if (screen === 'run' && setup) {
    return (
      <SurvivorsHUD
        key={runKey}
        setup={setup}
        onFinish={finish}
        onRestart={() => start(setup)}
        onQuit={() => {
          setHubTab('hero');
          setScreen('hub');
        }}
      />
    );
  }

  return (
    <>
      {screen === 'title' ? (
        <TitleScreen
          save={save}
          onEnter={() => {
            setHubTab('hero');
            setScreen('hub');
          }}
          onSettings={() => setTitleSettings(true)}
          onDev={DEV_MENU ? () => setShowDev(true) : undefined}
        />
      ) : (
        <CampfireHub
          save={save}
          initialTab={hubTab}
          onBackTitle={reloadToTitle}
          onStart={start}
          armory={armory}
          onRankTalent={rankUp}
          onRefundTalents={refund}
          onOfferAltar={(sealId) => update((s) => { offerAtAltar(s, sealId); })}
          onDev={DEV_MENU ? () => setShowDev(true) : undefined}
          onClaimDaily={(id) => update((s) => { claimDaily(s, id); })}
          onBuyToken={() =>
            update((s) => {
              if (s.gold < SHOP.rerollTokenCost || s.rerollTokens >= SHOP.maxRerollTokens) return;
              s.gold -= SHOP.rerollTokenCost;
              s.rerollTokens++;
            })
          }
        />
      )}
      {titleSettings && <SettingsModal onClose={() => setTitleSettings(false)} />}
      {showDev && <HubDevMenu save={save} update={update} onClose={() => setShowDev(false)} />}
    </>
  );
};

export default SurvivorsGame;
