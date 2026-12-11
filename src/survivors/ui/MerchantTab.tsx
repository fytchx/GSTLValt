// Merchant (DECISIONS 12-09): Armory Cache, reroll tokens, daily quests.
// UI v2: the painted merchant stands in the backdrop; three shelf rows sit under the counter.
// Daily quests: 3 per UTC day (data/dailyQuests.ts), claimed here for Gold + Ley Gems.

import React, { useState } from 'react';
import { RARITY, SHOP, type ClassId } from '../data/index';
import { DAILY_QUEST_GEMS, dailyQuestsFor, utcDayKey } from '../data/dailyQuests';
import type { SaveData } from '../engine/persistence';
import type { GearItem } from '../engine/lootAndCraft';
import { iconFor } from './icons';
import { CURRENCY_ICONS } from './uiTheme';
import { V2Button, V2Frame } from './V2';

interface Props {
  save: SaveData;
  classId: ClassId;
  buyCache: (classId: ClassId) => GearItem | null;
  onBuyToken: () => void;
  onClaimDaily: (questId: string) => void;
}

function resetIn(): string {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  const mins = Math.max(0, Math.floor((next - now.getTime()) / 60000));
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export const MerchantTab: React.FC<Props> = ({ save, classId, buyCache, onBuyToken, onClaimDaily }) => {
  const [note, setNote] = useState<string | null>(null);
  const bagFull = save.inventory.length >= SHOP.inventoryCap;
  const tokensFull = save.rerollTokens >= SHOP.maxRerollTokens;
  return (
    <div className="v2-merchant">
      {note && <div className="v2-merchant-note">{note}</div>}
      <V2Frame frame="frame_list_row" className="v2-shelf">
        {iconFor('rewardChest') && <img src={iconFor('rewardChest')!} alt="" />}
        <div className="v2-shelf-copy">
          <b>Armory Cache</b>
          <span>One piece of gear, Uncommon or better.</span>
        </div>
        <V2Button
          tone="gold"
          disabled={save.gold < SHOP.cacheCost || bagFull}
          onClick={() => {
            const it = buyCache(classId);
            if (it) setNote(`Got: ${RARITY[it.rarity].name} ${it.name}`);
          }}
        >
          {bagFull ? 'Bag full' : (
            <>
              <img src={CURRENCY_ICONS.gold.src} alt="" /> {SHOP.cacheCost}
            </>
          )}
        </V2Button>
      </V2Frame>

      <V2Frame frame="frame_list_row" className="v2-shelf">
        <img src={CURRENCY_ICONS.rerollTokens.src} alt="" />
        <div className="v2-shelf-copy">
          <b>Reroll Token</b>
          <span>
            Reroll a level-up draft. Held {save.rerollTokens}/{SHOP.maxRerollTokens}
          </span>
        </div>
        <V2Button tone="gold" disabled={save.gold < SHOP.rerollTokenCost || tokensFull} onClick={onBuyToken}>
          {tokensFull ? 'Max' : (
            <>
              <img src={CURRENCY_ICONS.gold.src} alt="" /> {SHOP.rerollTokenCost}
            </>
          )}
        </V2Button>
      </V2Frame>

      <div className="v2-daily-head">
        {iconFor('questScroll') && <img src={iconFor('questScroll')!} alt="" />}
        <b>Daily Quests</b>
        <span>Resets in {resetIn()}</span>
      </div>
      <div className="v2-bottom-scroll v2-daily-list">
      {(() => {
        const day = utcDayKey();
        const sameDay = save.daily.day === day;
        return dailyQuestsFor(day).map((q) => {
          const prog = sameDay ? save.daily.progress[q.id] ?? 0 : 0;
          const done = prog >= q.target;
          const claimed = sameDay && save.daily.claimed.includes(q.id);
          const shown = q.metric === 'survive' ? `${Math.floor(Math.min(prog, q.target) / 60)}:${String(Math.floor(Math.min(prog, q.target) % 60)).padStart(2, '0')}` : Math.min(prog, q.target).toLocaleString();
          const goal = q.metric === 'survive' ? `${Math.floor(q.target / 60)}:${String(q.target % 60).padStart(2, '0')}` : q.target.toLocaleString();
          return (
            <V2Frame key={q.id} frame="frame_list_row" className="v2-shelf v2-daily">
              <div className="v2-shelf-copy">
                <b>{q.text}</b>
                <span>
                  {shown} / {goal}
                </span>
                <span className="v2-rollbar">
                  <i style={{ width: `${Math.round((Math.min(prog, q.target) / q.target) * 100)}%` }} />
                </span>
              </div>
              <V2Button tone={done && !claimed ? 'gold' : 'dark'} disabled={!done || claimed} onClick={() => onClaimDaily(q.id)}>
                {claimed ? (
                  'Claimed'
                ) : (
                  <>
                    <img src={CURRENCY_ICONS.gold.src} alt="" /> {q.gold} <img src={CURRENCY_ICONS.leyGems.src} alt="" /> {DAILY_QUEST_GEMS}
                  </>
                )}
              </V2Button>
            </V2Frame>
          );
        });
      })()}
      </div>
    </div>
  );
};
