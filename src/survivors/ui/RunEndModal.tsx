import React, { useState } from 'react';
import type { RunSummary } from '../engine/sim';
import type { RunRewards, GearItem } from '../engine/lootAndCraft';
import { classXpProgress, ENHANCERS, GEAR_STATS, RARITY, SLOT_NAMES } from '../data/index';
import { fmtStat, fmtTime } from './format';
import { CURRENCY_ICONS } from './uiTheme';
import { GearIcon } from './OrnateUI';
import { V2Button, V2Frame, V2IconButton, V2ItemSquare, V2Pager, V2Popover, usePaged } from './V2';

interface Props {
  won: boolean;
  stats: RunSummary;
  rewards: RunRewards | null;
  synergies: string[];
  seedCode?: string;
  /** Carried satchel from secrets: claimed on a survived run, lost otherwise. */
  satchel?: { ap: number; gold: number; leyGems: number; scrap: number; secrets: string[] };
  onRestart: () => void;
  onCampfire: () => void;
}

/** Run summary + persistent rewards (UI Pack v2, no-scroll portrait layout). */
export const RunEndModal: React.FC<Props> = ({ won, stats, rewards, synergies, seedCode, satchel, onRestart, onCampfire }) => {
  const [inspectItem, setInspectItem] = useState<GearItem | null>(null);
  const items = rewards?.items ?? [];
  const itemPage = usePaged(items, 6);
  const xpProg = rewards?.classXpAfter !== undefined ? classXpProgress(rewards.classXpAfter) : null;

  return (
    <div className="sv-modal v2-modal-backdrop">
      <V2Frame frame="frame_window_thin" className={`v2-modal-win v2-runend sv-enter-anim${won ? ' won' : ''}`}>
        <div className="v2-modal-head">
          <h2 className={won ? 'v2-gold' : 'v2-lose'}>{won ? 'The Warden Falls' : 'You Have Fallen'}</h2>
          {seedCode && <span className="v2-muted">Seed: <b>{seedCode}</b></span>}
        </div>

        <div className="v2-runend-stats">
          <div><span>Survived</span><b>{fmtTime(stats.time)}</b></div>
          <div><span>Level</span><b>{stats.level}</b></div>
          <div><span>Kills</span><b>{stats.kills.toLocaleString()}</b></div>
          <div><span>Damage</span><b>{Math.round(stats.damageDealt).toLocaleString()}</b></div>
        </div>

        {satchel && satchel.secrets.length > 0 && (
          <div className={`v2-runend-satchel${won ? ' claimed' : ' lost'}`}>
            {won ? 'Satchel claimed' : 'Satchel lost'}: {satchel.secrets.length} secret{satchel.secrets.length > 1 ? 's' : ''}, {satchel.ap} Altar Point{satchel.ap === 1 ? '' : 's'}
            {satchel.gold ? `, ${satchel.gold} Gold` : ''}
            {satchel.leyGems ? `, ${satchel.leyGems} Ley Gems` : ''}
            {satchel.scrap ? `, ${satchel.scrap} Scrap` : ''}
          </div>
        )}

        {synergies.length > 0 && (
          <div className="v2-runend-syn">Fusions: {synergies.join(' · ')}</div>
        )}

        {rewards && (
          <>
            <V2Frame frame="frame_list_row" className="v2-runend-score">
              <div>
                <div className="v2-runend-score-lbl">Descent Score</div>
                <div className="v2-muted">
                  Base {rewards.score.base.toLocaleString()} × Act {rewards.score.actMul.toFixed(2)}×
                  {rewards.score.endlessMul > 1 ? ` × Endless ${rewards.score.endlessMul.toFixed(2)}×` : ''}
                </div>
              </div>
              <b className="v2-gold">{rewards.runScore.toLocaleString()}</b>
            </V2Frame>

            <div className="v2-runend-xp-wrap">
              <div className="v2-runend-xp-head">
                <span>{rewards.className ?? 'Hero'}{xpProg ? ` · Lv ${xpProg.level}` : ''}</span>
                <b className="v2-gold">+{rewards.classXpEarned.toLocaleString()} Class XP</b>
              </div>
              {xpProg && (
                <div className="v2-cc-xp">
                  <i style={{ width: `${Math.round(xpProg.pct * 100)}%` }} />
                  <span>{xpProg.current} / {xpProg.needed} XP</span>
                </div>
              )}
            </div>

            <div className="v2-runend-cur">
              <span className="v2-currency-pill">
                <img src={CURRENCY_ICONS.gold.src} alt="" />
                <span>+{rewards.gold.toLocaleString()} Gold</span>
              </span>
              <span className="v2-currency-pill">
                <img src={CURRENCY_ICONS.leyGems.src} alt="" />
                <span>+{rewards.leyGems} Ley Gems</span>
              </span>
            </div>

            <div className="v2-runend-gear">
              <div className="v2-runend-gear-head">
                <span>Gear Recovered ({items.length})</span>
                {items.length > 0 && <span className="v2-muted">Tap item for stats</span>}
              </div>
              {items.length === 0 ? (
                <div className="v2-muted">Survive 1:00 or longer to recover gear from the Prison.</div>
              ) : (
                <>
                  <div className="v2-bag-grid">
                    {itemPage.slice.map((it) => {
                      const reqLv = (it.requiredLevel ?? RARITY[it.rarity].requiredLevel);
                      return (
                        <V2ItemSquare
                          key={it.id}
                          rarity={it.rarity}
                          badge={reqLv > 0 ? `L${reqLv}` : undefined}
                          onClick={() => setInspectItem(it)}
                          title={`${it.name} (Req. Lv ${reqLv})`}
                        >
                          <GearIcon slot={it.slot} seedKey={it.name + it.rarity} size={28} />
                        </V2ItemSquare>
                      );
                    })}
                  </div>
                  <V2Pager page={itemPage.page} pages={itemPage.pages} onPage={itemPage.setPage} />
                </>
              )}
            </div>
          </>
        )}

        <div className="hg-divider" />
        <div className="hg-modal-btn-row">
          <button type="button" className="hg-btn-primary-wide" onClick={onRestart}>Run Again</button>
          <button type="button" className="hg-btn-secondary-wide" onClick={onCampfire}>Main Menu</button>
        </div>
      </V2Frame>

      <V2Popover open={!!inspectItem} onClose={() => setInspectItem(null)}>
        {inspectItem && (
          <>
            <div className="v2-pop-head">
              <V2ItemSquare rarity={inspectItem.rarity}>
                <GearIcon slot={inspectItem.slot} seedKey={inspectItem.name + inspectItem.rarity} size={32} />
              </V2ItemSquare>
              <div>
                <div className="v2-pop-name" style={{ color: RARITY[inspectItem.rarity].color }}>
                  {inspectItem.name}
                </div>
                <div className="v2-pop-sub">
                  {RARITY[inspectItem.rarity].name} {SLOT_NAMES[inspectItem.slot]} · Req. Lv {(inspectItem.requiredLevel ?? RARITY[inspectItem.rarity].requiredLevel)}
                </div>
              </div>
              <V2IconButton className="v2-pop-close" glyph="✕" onClick={() => setInspectItem(null)} aria-label="Close" />
            </div>
            <div className="v2-pop-stats">
              {inspectItem.stats.map((st, idx) => (
                <div key={st.stat + idx} className="v2-row">
                  <span>{GEAR_STATS[st.stat].name}</span>
                  <b className="v2-gold" style={{ marginLeft: 'auto' }}>{fmtStat(st.stat, st.value)}</b>
                </div>
              ))}
              {inspectItem.enhancer && ENHANCERS[inspectItem.enhancer] && (
                <div className="sv-detail-enh">
                  <b>{ENHANCERS[inspectItem.enhancer].name}:</b> {ENHANCERS[inspectItem.enhancer].description}
                </div>
              )}
            </div>
          </>
        )}
      </V2Popover>
    </div>
  );
};
