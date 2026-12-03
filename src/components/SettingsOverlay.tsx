import React from 'react';
import {
  formatSettingValue,
  SETTING_OPTIONS,
  SETTING_SECTIONS,
} from '../engine/settings';
import { UITokens } from '../theme/tokens';
import type { SettingsState } from '../types/game';
import type { CombatLayout } from '../engine/combatLayout';

interface SettingsOverlayProps {
  settings: SettingsState;
  onChange: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void;
  onResetDefaults: () => void;
  combatLayout: CombatLayout;
  onCombatLayoutChange: (group: keyof CombatLayout['groups'], patch: Partial<CombatLayout['groups'][keyof CombatLayout['groups']]>) => void;
  onResetCombatLayout: () => void;
  onClose: () => void;
}

export const SettingsOverlay: React.FC<SettingsOverlayProps> = ({
  settings,
  onChange,
  onResetDefaults,
  combatLayout,
  onCombatLayoutChange,
  onResetCombatLayout,
  onClose,
}) => {
  const [layoutGroup, setLayoutGroup] = React.useState<keyof CombatLayout['groups']>('abilityGrid');
  const selectedLayout = combatLayout.groups[layoutGroup];
  return (
    <div
      style={{
        position: 'absolute',
        left: 36,
        top: 110,
        width: 648,
        height: 690,
        backgroundColor: 'rgba(13, 14, 19, 0.78)',
        backdropFilter: 'blur(7px)',
        border: `1.5px solid rgba(217, 153, 71, 0.55)`,
        borderRadius: UITokens.RADIUS_LG,
        padding: '14px 18px',
        zIndex: 60,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: UITokens.TEXT }}>Settings</div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            onClick={onResetDefaults}
            style={{
              height: 36,
              padding: '0 12px',
              backgroundColor: 'rgba(37, 38, 47, 0.78)',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: UITokens.RADIUS_SM,
              color: UITokens.TEXT_MUTED,
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 40,
              height: 36,
              backgroundColor: 'rgba(37, 38, 47, 0.78)',
              border: `1px solid ${UITokens.BORDER}`,
              borderRadius: UITokens.RADIUS_SM,
              color: UITokens.TEXT,
              fontSize: 15,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>
      </div>

      <div
        style={{
          marginTop: 12,
          flex: 1,
          overflowY: 'auto',
          paddingRight: 6,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <details style={{backgroundColor:'rgba(26,28,36,.78)',border:'1px solid rgba(166,128,76,.48)',borderRadius:8,padding:'10px 12px',marginBottom:8}}>
          <summary style={{cursor:'pointer',fontSize:14,fontWeight:800,color:UITokens.ACCENT}}>Combat Interface</summary>
          <div style={{fontSize:12,color:UITokens.TEXT_MUTED,margin:'8px 0'}}>Customize each HUD group independently. Changes are saved as versioned layout data.</div>
          <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:8}}>
            <label htmlFor="combat-layout-group" style={{fontSize:12,color:UITokens.TEXT}}>Layout group</label>
            <select id="combat-layout-group" value={layoutGroup} onChange={(e)=>setLayoutGroup(e.target.value as keyof CombatLayout['groups'])} style={{flex:1,height:34,background:'#25262f',color:UITokens.TEXT,border:`1px solid ${UITokens.BORDER}`,borderRadius:6}}>
              {(['hudStrip','joystickZone','stats','abilityGrid','ultimate','navigation'] as (keyof CombatLayout['groups'])[]).map((key)=><option key={key} value={key}>{key}</option>)}
            </select>
            <button type="button" onClick={onResetCombatLayout} style={{height:34,padding:'0 10px',background:'#302820',border:'1px solid #98764d',borderRadius:6,color:'#e5c58e',fontSize:11,fontWeight:700}}>Reset to Default</button>
          </div>
          {([
            ['x','X position',-120,720,1],['y','Y position',-120,448,1],['scale','Scale',0.5,1.6,0.05],
            ['spacing','Spacing',0,40,1],['opacity','Opacity',0.1,1,0.05],['z','Z / tap priority',1,50,1],
          ] as [keyof typeof selectedLayout,string,number,number,number][]).map(([key,label,min,max,step])=>(
            <div key={key} style={{display:'grid',gridTemplateColumns:'112px 1fr 48px',alignItems:'center',gap:8,minHeight:34}}>
              <span style={{fontSize:12,color:UITokens.TEXT}}>{label}</span>
              <input type="range" min={min} max={max} step={step} value={selectedLayout[key]} onChange={(e)=>onCombatLayoutChange(layoutGroup,{[key]:Number(e.target.value)} as Partial<CombatLayout['groups'][keyof CombatLayout['groups']]>)} style={{width:'100%',accentColor:UITokens.ACCENT}}/>
              <span style={{fontSize:11,color:UITokens.TEXT_MUTED,textAlign:'right',fontVariantNumeric:'tabular-nums'}}>{Number(selectedLayout[key]).toFixed(key==='scale'||key==='opacity'?2:0)}</span>
            </div>
          ))}
        </details>
        {SETTING_SECTIONS.map((section) => {
          const opts = SETTING_OPTIONS.filter((o) => o.section === section);
          return (
            <div key={section} style={{ marginBottom: 8 }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: UITokens.ACCENT,
                  marginBottom: 6,
                  letterSpacing: 0.5,
                }}
              >
                {section}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {opts.map((opt) => {
                  const val = settings[opt.id];
                  return (
                    <div
                      key={opt.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        minHeight: 44,
                        padding: '0 10px',
                        backgroundColor: 'rgba(26, 28, 36, 0.65)',
                        border: '1px solid rgba(66, 70, 84, 0.35)',
                        borderRadius: UITokens.RADIUS_SM,
                      }}
                    >
                      <span style={{ fontSize: 15, color: UITokens.TEXT }}>{opt.label}</span>

                      {opt.type === 'range' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <input
                            type="range"
                            min={opt.min}
                            max={opt.max}
                            step={opt.step}
                            value={Number(val)}
                            onChange={(e) =>
                              onChange(
                                opt.id,
                                Number(e.target.value) as SettingsState[typeof opt.id],
                              )
                            }
                            style={{ width: 170, accentColor: UITokens.ACCENT }}
                          />
                          <span
                            style={{
                              width: 64,
                              textAlign: 'right',
                              fontSize: 13,
                              color: UITokens.TEXT_MUTED,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {formatSettingValue(opt, val)}
                          </span>
                        </div>
                      )}

                      {opt.type === 'toggle' && (
                        <button
                          type="button"
                          onClick={() =>
                            onChange(opt.id, (!val) as SettingsState[typeof opt.id])
                          }
                          style={{
                            width: 100,
                            height: 34,
                            backgroundColor: val
                              ? 'rgba(217, 153, 71, 0.22)'
                              : 'rgba(37, 38, 47, 0.8)',
                            border: `1px solid ${val ? UITokens.ACCENT : UITokens.BORDER}`,
                            borderRadius: UITokens.RADIUS_SM,
                            color: val ? UITokens.ACCENT : UITokens.TEXT_MUTED,
                            fontSize: 13,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {val ? 'On' : 'Off'}
                        </button>
                      )}

                      {opt.type === 'choice' && opt.values && (
                        <button
                          type="button"
                          onClick={() => {
                            const idx = opt.values!.indexOf(val as string | number);
                            const next = opt.values![(idx + 1) % opt.values!.length];
                            onChange(opt.id, next as SettingsState[typeof opt.id]);
                          }}
                          style={{
                            width: 160,
                            height: 34,
                            backgroundColor: 'rgba(37, 38, 47, 0.8)',
                            border: `1px solid ${UITokens.BORDER}`,
                            borderRadius: UITokens.RADIUS_SM,
                            color: UITokens.TEXT,
                            fontSize: 13,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {formatSettingValue(opt, val)}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
