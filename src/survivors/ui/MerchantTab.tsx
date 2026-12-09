// Merchant (DECISIONS 12-09): Armory Cache, reroll tokens, daily quests.
// UI v2: the painted merchant stands in the backdrop; three shelf rows sit under the counter.
// Daily quests are a placeholder until their list and reset time are decided.

import React, { useState } from 'react';
import { RARITY, SHOP, type ClassId } from '../data/index';
import { LEY_EMBER_SOURCES } from '../data/currencies';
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
}

export const MerchantTab: React.FC<Props> = ({ save, classId, buyCache, onBuyToken }) => {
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

      <V2Frame frame="frame_list_row" className="v2-shelf">
        {iconFor('questScroll') && <img src={iconFor('questScroll')!} alt="" />}
        <div className="v2-shelf-copy">
          <b>Daily Quests</b>
          <span>Three a day, {LEY_EMBER_SOURCES.dailyQuest} Ley Ember each. Coming soon.</span>
        </div>
        <V2Button tone="dark" disabled>
          <img src={CURRENCY_ICONS.leyEmbers.src} alt="" /> Soon
        </V2Button>
      </V2Frame>
    </div>
  );
};
