// Merchant (DECISIONS 12-09): Armory Cache, reroll tokens, daily quests.
// Daily quests are a placeholder until their list and reset time are decided.

import React, { useState } from 'react';
import { RARITY, SHOP, type ClassId } from '../data/index';
import { LEY_EMBER_SOURCES } from '../data/currencies';
import type { SaveData } from '../engine/persistence';
import type { GearItem } from '../engine/lootAndCraft';
import { iconFor } from './icons';
import { UiButton, UiCard, UiHeader, UiPanel, UiWindow } from './UiPrimitives';
import { CURRENCY_ICONS } from './uiTheme';

interface Props {
  save: SaveData;
  classId: ClassId;
  buyCache: (classId: ClassId) => GearItem | null;
  onBuyToken: () => void;
}

const Cost: React.FC<{ icon: string; n: number }> = ({ icon, n }) => (
  <span className="sv-btn-inline">
    <img src={icon} alt="" width={14} height={14} className="ui-px" />
    <span>{n}</span>
  </span>
);

export const MerchantTab: React.FC<Props> = ({ save, classId, buyCache, onBuyToken }) => {
  const [note, setNote] = useState<string | null>(null);
  const bagFull = save.inventory.length >= SHOP.inventoryCap;
  const tokensFull = save.rerollTokens >= SHOP.maxRerollTokens;
  return (
    <div className="sv-merchant">
      <UiWindow variant="default" corners="ornateGoldGem" className="ui-subscreen-win">
        <UiHeader variant="bronze" className="ui-subscreen-banner">The Merchant</UiHeader>
        <div className="ui-merchant-hero">
          {iconFor('stationMerchant') && <img src={iconFor('stationMerchant')!} alt="" className="ui-merchant-icon" />}
          <p className="ui-subscreen-sub">Coin for steel, and a few favors for those who keep climbing.</p>
        </div>

        <UiCard variant="medium" className="ui-merchant-card">
          <div className="ui-merchant-row">
            {iconFor('rewardChest') && <img src={iconFor('rewardChest')!} alt="" className="ui-merchant-item" />}
            <div className="ui-merchant-copy">
              <b>Armory Cache</b>
              <span>One piece of gear, Uncommon or better.</span>
              {note && <span className="ui-merchant-note">{note}</span>}
            </div>
            <UiButton
              variant="gold"
              disabled={save.gold < SHOP.cacheCost || bagFull}
              onClick={() => {
                const it = buyCache(classId);
                if (it) setNote(`Got: ${RARITY[it.rarity].name} ${it.name}`);
              }}
            >
              {bagFull ? 'Bag full' : <Cost icon={CURRENCY_ICONS.gold.src} n={SHOP.cacheCost} />}
            </UiButton>
          </div>
        </UiCard>

        <UiCard variant="medium" className="ui-merchant-card">
          <div className="ui-merchant-row">
            <img src={CURRENCY_ICONS.rerollTokens.src} alt="" className="ui-merchant-item" />
            <div className="ui-merchant-copy">
              <b>Reroll Token</b>
              <span>Reroll a level-up draft. Held: {save.rerollTokens}/{SHOP.maxRerollTokens}</span>
            </div>
            <UiButton variant="gold" disabled={save.gold < SHOP.rerollTokenCost || tokensFull} onClick={onBuyToken}>
              {tokensFull ? 'Max' : <Cost icon={CURRENCY_ICONS.gold.src} n={SHOP.rerollTokenCost} />}
            </UiButton>
          </div>
        </UiCard>

        <UiPanel variant="dark" className="ui-merchant-dailies">
          <div className="ui-merchant-row">
            {iconFor('questScroll') && <img src={iconFor('questScroll')!} alt="" className="ui-merchant-item" />}
            <div className="ui-merchant-copy">
              <b>Daily Quests</b>
              <span>
                Three a day, {LEY_EMBER_SOURCES.dailyQuest} Ley Ember each. Coming soon.
              </span>
            </div>
            <img src={CURRENCY_ICONS.leyEmbers.src} alt="" className="ui-merchant-ember" />
          </div>
        </UiPanel>
      </UiWindow>
    </div>
  );
};
