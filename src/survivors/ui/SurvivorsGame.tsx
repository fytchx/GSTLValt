// Survivors root: owns persistent SaveData and coordinates Title Screen ->
// Campfire Hub (Hero, Armory, Talents, Settings tabs) -> Run -> Rewards.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { playSfx, unlockAudio } from '../audio/sfx';
import { playMusic, refreshMusic } from '../audio/music';
import { SHOP, TALENT_TREES, type ClassId, type TalentNode } from '../data/index';
import { enhance, generateGear, reforgeStat, rollRarity, runRewards, salvageValue, type GearItem, type RunRewards } from '../engine/lootAndCraft';
import { canRankUp, checkAltarDiscoveries, syncProgressionUnlocks, equippedItems, itemId, loadSave, offerAtAltar, writeSave, type SaveData } from '../engine/persistence';
import type { SurvivorsSim } from '../engine/sim';
import { activeEnhancers, gearBonus, talentBonus } from '../engine/statCalc';
import type { ArmoryActions } from './ArmoryOverlay';
import { CampfireHub, type HubTab, type RunPick, type RunSetup } from './CampfireHub';
import { DEV_MENU, HubDevMenu } from './DevMenu';
import { SettingsModal } from './SettingsModal';
import { SurvivorsHUD } from './SurvivorsHUD';
import { TitleScreen } from './TitleScreen';
import './survivors.css';
import './kit.css';
import './screens.css';
import './uiPack.css';
import './uiV2.gen.css';
import './uiV2.css';

/** Build a run from the pick + whatever is saved for that class. */
export function buildRunSetup(save: SaveData, pick: RunPick): RunSetup {
  const items = equippedItems(save, pick.classId);
  return {
    ...pick,
    bonuses: [gearBonus(items), talentBonus(pick.classId, save.talents[pick.classId])],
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
    setSetup(buildRunSetup(saveRef.current, pick));
    setRunKey((k) => k + 1);
    setScreen('run');
  }, []);

  const finish = useCallback(
    (sim: SurvivorsSim): RunRewards => {
      let rewards: RunRewards = { gold: 0, talentEssence: 0, leyEmbers: 0, items: [] };
      update((s) => {
        rewards = runRewards(
          {
            time: sim.stats.time,
            level: sim.level,
            kills: sim.stats.kills,
            won: sim.state === 'won',
            goldFound: sim.goldFound,
            classId: sim.cls.id,
            chests: sim.chestsFound,
            talentFound: sim.talentFound,
          },
          Math.random,
          () => itemId(s),
        );
        s.gold += rewards.gold;
        s.talentEssence += rewards.talentEssence;
        s.leyEmbers += rewards.leyEmbers;
        // free keystone rerolls are spent first, then bought tokens
        s.rerollTokens = Math.max(0, s.rerollTokens - Math.max(0, sim.rerollsUsed - sim.base.rerolls));
        // full inventory: salvage overflow automatically
        for (const it of rewards.items) {
          if (s.inventory.length < SHOP.inventoryCap) s.inventory.push(it);
          else s.scrap += salvageValue(it);
        }
        s.record.runs++;
        if (sim.state === 'won') s.record.wins++;
        s.record.bestTime = Math.max(s.record.bestTime, sim.stats.time);
        s.lastEcho = {
          classId: sim.cls.id,
          level: sim.level,
          damageMul: Number(Math.max(1, sim.damageMul).toFixed(2)),
          label: `${sim.cls.name} Echo (Lv ${sim.level})`,
        };
        // Chunk 8: hidden class mastery XP + milestone secrets + Blood Altar check
        s.classXp[sim.cls.id] += Math.round(sim.stats.time * 0.8 + sim.stats.kills * 0.5 + (sim.state === 'won' ? 120 : 0));
        s.milestones.maxRunLevel = Math.max(s.milestones.maxRunLevel, sim.level);
        if (sim.state === 'won') s.milestones.wardenSlain = true;
        for (const eid of sim.slainElites) {
          if (eid === 'jailerKrag') s.milestones.kragSlain = true;
          else if (eid === 'vexIronBound') s.milestones.vexSlain = true;
          else if (eid === 'pyreKeeperVane') s.milestones.vaneSlain = true;
          else if (eid === 'mimic') s.milestones.mimicSlain = true;
        }
        checkAltarDiscoveries(s);
      });
      return rewards;
    },
    [update],
  );

  const armory: ArmoryActions = {
    equip: (classId, item) => update((s) => void (s.equipped[classId][item.slot] = item.id)),
    unequip: (classId, item) =>
      update((s) => {
        if (s.equipped[classId][item.slot] === item.id) s.equipped[classId][item.slot] = null;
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
    reforge: (item, statIndex) =>
      update((s) => {
        const it = s.inventory.find((i) => i.id === item.id);
        if (!it) return;
        const left = reforgeStat(it, statIndex, s.leyEmbers, Math.random);
        if (left !== null) s.leyEmbers = left;
      }),
    salvage: (item) =>
      update((s) => {
        const idx = s.inventory.findIndex((i) => i.id === item.id);
        if (idx < 0) return;
        s.scrap += salvageValue(s.inventory[idx]);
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

  const rankUp = (classId: ClassId, node: TalentNode) =>
    update((s) => {
      if (!canRankUp(s, classId, node)) return;
      s.talentEssence -= node.cost;
      s.talents[classId][node.id] = (s.talents[classId][node.id] ?? 0) + 1;
      syncProgressionUnlocks(s);
    });

  const refund = (classId: ClassId) =>
    update((s) => {
      for (const n of TALENT_TREES[classId]) s.talentEssence += (s.talents[classId][n.id] ?? 0) * n.cost;
      s.talents[classId] = {};
    });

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
          onBackTitle={() => setScreen('title')}
          onStart={start}
          armory={armory}
          onRankTalent={rankUp}
          onRefundTalents={refund}
          onOfferAltar={(sealId) => update((s) => { offerAtAltar(s, sealId); })}
          onDev={DEV_MENU ? () => setShowDev(true) : undefined}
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
