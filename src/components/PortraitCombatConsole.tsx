import React, { useRef, useState } from 'react';
import type { AbilityData, DpsMetrics, PlayerSnapshot } from '../types/game';
import type { CombatLayout } from '../engine/combatLayout';
import { schoolColor, UITokens } from '../theme/tokens';

type Props = {
  player: PlayerSnapshot; dps: DpsMetrics; layout: CombatLayout;
  bagCount: number; passivesOpen: boolean; bagOpen: boolean; bagTab: 'equip'|'bag'; settingsOpen: boolean;
  onActivate: (index:number)=>void; onOpenPanel:(panel:'equip'|'bag'|'spells'|'settings'|'dev')=>void;
  onMove:(axis:number,active:boolean,jump:boolean)=>void; onJump:()=>void; onDrop:()=>void;
};
const glyph=(kind:string,color:string,size=30)=> {
  const paths:Record<string,string>={flame:'M15 2C17 7 24 10 21 18C19 24 10 25 6 20C2 15 7 10 10 7C10 12 14 13 14 13C15 9 13 6 15 2Z',fireball:'M15 2C17 7 24 10 21 18C19 24 10 25 6 20C2 15 7 10 10 7C10 12 14 13 14 13C15 9 13 6 15 2Z',barrier:'M15 2L25 7V14C25 21 20 25 15 28C10 25 5 21 5 14V7Z',shield:'M15 2L25 7V14C25 21 20 25 15 28C10 25 5 21 5 14V7Z',ult:'M15 2L18 11L28 15L18 19L15 28L12 19L2 15L12 11Z',arcane:'M15 2L18 11L28 15L18 19L15 28L12 19L2 15L12 11Z',lightning:'M17 1L5 17H13L11 29L25 11H17Z',hammer:'M7 4L12 1L20 8L17 11L14 8L7 15L4 12L11 5Z M13 14L17 10L27 20L23 24Z',sword:'M23 2L27 6L11 22L7 18Z M5 20L10 25L6 28L2 24Z'};
  return <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true"><path d={paths[kind]||paths.arcane} fill={color} stroke={color} strokeWidth="1.2" strokeLinejoin="round"/></svg>;
};
const iconFor=(a:AbilityData)=>a.iconKind==='flame'||a.iconKind==='fireball'||a.iconKind==='blast'||a.iconKind==='zone'?'flame':a.iconKind==='barrier'||a.iconKind==='shield'?'shield':a.iconKind==='dash'||a.iconKind==='speed'?'lightning':a.iconKind==='hammer'?'hammer':a.iconKind==='sword'?'sword':'arcane';
export const PortraitCombatConsole:React.FC<Props>=({player:p,dps,layout,bagCount,passivesOpen,bagOpen,bagTab,settingsOpen,onActivate,onOpenPanel,onMove,onJump,onDrop})=>{
 const [touchActive,setTouchActive]=useState(false);
 const zoneRef=useRef<HTMLDivElement>(null);
 const thumbRef=useRef<HTMLDivElement>(null);
 const originRef=useRef<{x:number;y:number}>({x:0,y:0});
 const pointerIdRef=useRef<number|null>(null);
 const jumpHeldRef=useRef(false);
 const dropHeldRef=useRef(false);
 const g=layout.groups;
 const pointerDown=(e:React.PointerEvent<HTMLDivElement>)=>{if(pointerIdRef.current!==null)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);pointerIdRef.current=e.pointerId;const r=zoneRef.current?.getBoundingClientRect();if(!r)return;const pt={x:e.clientX-r.left,y:e.clientY-r.top};originRef.current=pt;jumpHeldRef.current=false;dropHeldRef.current=false;setTouchActive(true);if(thumbRef.current){thumbRef.current.style.left=`${pt.x-34}px`;thumbRef.current.style.top=`${pt.y-34}px`;thumbRef.current.style.transform='translate(0px,0px)';}onMove(0,true,false);};
 const pointerMove=(e:React.PointerEvent<HTMLDivElement>)=>{if(pointerIdRef.current!==e.pointerId)return;const r=zoneRef.current?.getBoundingClientRect();if(!r)return;const dx=e.clientX-r.left-originRef.current.x,dy=e.clientY-r.top-originRef.current.y;const max=76,dist=Math.hypot(dx,dy),k=Math.min(1,max/Math.max(1,dist));const x=dx*k,y=dy*k;if(thumbRef.current)thumbRef.current.style.transform=`translate(${x}px,${y}px)`;const jump=y < -42,drop=y>52;onMove(Math.max(-1,Math.min(1,x/max)),true,jump);if(jump&&!jumpHeldRef.current)onJump();if(drop&&!dropHeldRef.current)onDrop();jumpHeldRef.current=jump;dropHeldRef.current=drop;};
 const pointerUp=(e:React.PointerEvent<HTMLDivElement>)=>{if(pointerIdRef.current!==e.pointerId)return;pointerIdRef.current=null;jumpHeldRef.current=false;dropHeldRef.current=false;setTouchActive(false);onMove(0,false,false);};
 const resourceColor=p.resourceKind==='rage'?'#bd543f':p.resourceKind==='energy'?'#64b98a':'#4389ce';
 const cast=Math.max(0,Math.min(1,p.castProgress));
 const nav=[{key:'equip' as const,tip:'Character',path:'M15 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM5 27c1-6 5-9 10-9s9 3 10 9'},{key:'bag' as const,tip:'Inventory',path:'M5 9h20l-2 18H7L5 9ZM10 9V6a5 5 0 0 1 10 0v3'},{key:'spells' as const,tip:'Powers',path:'M15 2l3 9 9 4-9 3-3 9-3-9-9-3 9-4Z'},{key:'tree' as const,tip:'Skill Tree',path:'M15 3v24M15 8L7 13M15 15l8 5M7 13v5M23 20v5'}];
 return <div style={{position:'absolute',left:0,top:'calc(100% - clamp(420px, 38%, 486px))',width:720,height:'clamp(420px, 38%, 486px)',overflow:'hidden',zIndex:9}}>
 <style>{`@keyframes dstlv-auto-sweep{0%{transform:translateX(-100%)}100%{transform:translateX(720%)}} .dstlv-ability{touch-action:manipulation;transition:filter .12s,border-color .12s,opacity .12s} .dstlv-ability:active{filter:brightness(1.2)}`}</style>
 <div style={{position:'absolute',inset:0,background:'linear-gradient(145deg,#25262a 0%,#17181d 48%,#202126 100%)',borderTop:'2px solid #8c6b43',boxShadow:'inset 0 1px 0 rgba(255,220,160,.12)'}}/>
 <div style={{position:'absolute',left:g.hudStrip.x,right:0,top:g.hudStrip.y,height:96,zIndex:g.hudStrip.z,opacity:g.hudStrip.opacity,transform:`scale(${g.hudStrip.scale})`,transformOrigin:'top left',display:'flex',alignItems:'flex-start',padding:'0 16px 0 0'}}>
  <div role="button" tabIndex={0} aria-label="Health potion placeholder" onClick={()=>undefined} style={{position:'absolute',left:20,top:-26,width:88,height:88,borderRadius:'50%',background:'radial-gradient(circle at 35% 28%,#e16b6b,#8f2833 58%,#3c1720)',border:'3px solid #9d7651',boxShadow:'0 3px 10px #0009',display:'grid',placeItems:'center',overflow:'hidden',cursor:'pointer'}}>
   <div style={{position:'absolute',inset:0,borderRadius:'50%',background:`conic-gradient(from -90deg,rgba(230,230,230,.14) 0deg 42deg,transparent 42deg 360deg)`}}/>
   <div style={{fontSize:15,fontWeight:800,color:'#fff',textShadow:'0 1px 3px #000'}}>{Math.ceil(p.hp)}<small style={{fontSize:9}}> / {Math.round(p.maxHp)}</small></div><span style={{position:'absolute',bottom:1,right:1,background:'#17181d',border:'1px solid #b99568',borderRadius:10,padding:'1px 5px',fontSize:10}}>0</span>
  </div>
  <div role="button" tabIndex={0} aria-label="Resource potion placeholder" onClick={()=>undefined} style={{position:'absolute',right:20,top:-26,width:88,height:88,borderRadius:'50%',background:`radial-gradient(circle at 35% 28%,${resourceColor},#183858 62%,#101c2d)`,border:'3px solid #9d7651',boxShadow:'0 3px 10px #0009',display:'grid',placeItems:'center',overflow:'hidden',cursor:'pointer'}}>
   <div style={{position:'absolute',inset:0,borderRadius:'50%',background:`conic-gradient(from -90deg,rgba(230,230,230,.14) 0deg 42deg,transparent 42deg 360deg)`}}/>
   <div style={{fontSize:15,fontWeight:800,color:'#fff',textShadow:'0 1px 3px #000'}}>{Math.floor(p.resource)}<small style={{fontSize:9}}> / {Math.round(p.resourceMax)}</small></div><span style={{position:'absolute',bottom:1,right:1,background:'#17181d',border:'1px solid #b99568',borderRadius:10,padding:'1px 5px',fontSize:10}}>0</span>
  </div>
  <div style={{position:'absolute',left:120,right:120,top:2,height:86,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'space-between'}}>
   <div style={{height:24,display:'flex',alignItems:'center',gap:12}}>{Array.from({length:Math.max(0,Math.min(5,p.chargesMax))},(_,i)=><span key={i} style={{opacity:i<p.charges?1:.24,filter:i<p.charges?'drop-shadow(0 0 4px #ff9b40)':'none'}}>{glyph('flame',i<p.charges?'#ff9d43':'#785c48',18)}</span>)}</div>
   <div style={{width:'100%',height:7,background:'#100f17',borderRadius:5,overflow:'hidden'}}><div style={{height:'100%',width:`${cast*100}%`,background:'linear-gradient(90deg,#7655a4,#b58be0)',transition:'width 90ms linear'}}/></div>
   <div style={{width:'100%',height:4,background:'rgba(160,133,91,.35)',overflow:'hidden',position:'relative'}}><div style={{height:2,width:'22%',background:'rgba(220,205,175,.6)',transform:`translateX(${p.gcdLeft>0?(1-p.gcdLeft/1.5)*350:0}px)`,transition:'transform 90ms linear'}}/></div>
  </div>
  <div style={{position:'absolute',left:24,top:-44,display:'flex',gap:3}}>{p.buffs.slice(0,3).map(b=><span key={b.id} title={b.name} style={{width:15,height:15,borderRadius:4,background:b.color,border:'1px solid #d4b98b',opacity:.9}}/>)}<span title="Debuff display placeholder" style={{width:15,height:15,borderRadius:4,background:'rgba(120,55,55,.38)',border:'1px solid rgba(190,105,105,.35)'}}/></div>
 </div>
 <div ref={zoneRef} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} style={{position:'absolute',left:g.joystickZone.x,top:g.joystickZone.y,width:390,height:330,zIndex:g.joystickZone.z,touchAction:'none',userSelect:'none',opacity:g.joystickZone.opacity,transform:`scale(${g.joystickZone.scale})`,transformOrigin:'top left'}}>
  <div style={{position:'absolute',left:124,top:116,width:220,height:220,borderRadius:'50%',border:'1px solid rgba(191,153,99,.25)',background:'rgba(151,112,64,.025)',pointerEvents:'none'}}/>
  {touchActive&&<div ref={thumbRef} style={{position:'absolute',left:0,top:0,width:68,height:68,borderRadius:'50%',background:'rgba(177,139,87,.35)',border:'1px solid rgba(220,184,127,.5)',pointerEvents:'none'}}/>}
 </div>
 <div style={{position:'absolute',left:g.stats.x,top:g.stats.y,zIndex:g.stats.z,opacity:g.stats.opacity,transform:`scale(${g.stats.scale})`,transformOrigin:'top left',pointerEvents:'none',display:'flex',flexDirection:'column',gap:g.stats.spacing,fontSize:13,color:'#c3b8a7',textShadow:'0 1px 2px #000'}}>
  <span>DPS&nbsp; {Math.round(dps.rollingDps).toLocaleString()}</span><span>Haste&nbsp; {p.stats.haste}%</span><span>Crit&nbsp; {Math.round(p.stats.crit_chance)}%</span><span>Move&nbsp; {Math.round(p.effectiveRunSpeed)}</span>
 </div>
 <div style={{position:'absolute',left:g.ultimate.x,top:g.ultimate.y,width:70,height:70,zIndex:g.ultimate.z,opacity:g.ultimate.opacity,transform:`scale(${g.ultimate.scale})`,transformOrigin:'top left',borderRadius:'50%',border:'2px solid #bd985d',background:'radial-gradient(circle,#5a4630,#1b1a1d 70%)',display:'grid',placeItems:'center',boxShadow:'0 0 8px rgba(190,150,80,.16),0 0 0 3px rgba(190,150,80,.13)',pointerEvents:'none'}}>
  <svg viewBox="0 0 100 100" style={{position:'absolute',inset:-5,width:80,height:80}}><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(214,176,107,.25)" strokeWidth="4"/><circle cx="50" cy="50" r="46" fill="none" stroke="#d6b06b" strokeWidth="4" strokeDasharray="289" strokeDashoffset="72" strokeLinecap="round" transform="rotate(-90 50 50)"/></svg>{glyph('ult','#f2d18b',30)}
 </div>
 <div style={{position:'absolute',left:g.abilityGrid.x,top:g.abilityGrid.y,width:270,zIndex:g.abilityGrid.z,opacity:g.abilityGrid.opacity,transform:`scale(${g.abilityGrid.scale})`,transformOrigin:'top left',display:'grid',gridTemplateColumns:'repeat(3,82px)',gridTemplateRows:'repeat(2,82px)',gap:g.abilityGrid.spacing}}>
 {Array.from({length:6},(_,i)=>{const a=p.abilities[i];const cd=p.cooldowns[i]||0;const total=p.cooldownTotals[i]||0;const charges=p.abilityCharges[i]??0;const max=p.abilityChargeMaxes[i]??0;const noResource=!!a&&a.cost>p.resource;const ready=!!a&&cd<=.001&&!noResource&&(max===0||charges>0);const toggle=!!a&&p.activeToggles.includes(a.spellId);const frac=total>0?Math.max(0,Math.min(1,cd/total)):0;const color=a?schoolColor(a.school):'#806b4f';return <button key={i} className="dstlv-ability" type="button" disabled={!a||noResource} onClick={()=>onActivate(i)} title={a?.name||'Empty slot'} style={{width:82,height:82,borderRadius:10,border:`2px solid ${toggle?'#e5b65f':'#98774d'}`,background:toggle?'#594225':'linear-gradient(145deg,#39332d,#17181d)',boxShadow:toggle?'0 0 12px rgba(228,177,83,.35)':ready?'0 0 7px rgba(197,157,91,.16)':'inset 0 1px rgba(255,220,160,.08)',opacity: !a ? 0.25 : noResource ? 0.38 : 1,position:'relative',display:'grid',placeItems:'center',padding:0,overflow:'hidden'}}>{a&&glyph(iconFor(a),color,34)}{cd>0&&<div style={{position:'absolute',inset:0,background:`conic-gradient(rgba(8,9,13,.78) ${frac*360}deg,transparent 0)`,pointerEvents:'none'}}/>}{cd>0&&<span style={{position:'absolute',bottom:5,right:6,fontSize:11,color:'#fff',fontWeight:800}}>{cd.toFixed(1)}</span>}{toggle&&<span style={{position:'absolute',inset:2,border:'1px solid #e9c27a',borderRadius:7,pointerEvents:'none'}}/>}</button>})}
 </div>
 <div style={{position:'absolute',right:18+g.navigation.x,bottom:10-g.navigation.y,zIndex:g.navigation.z,display:'flex',alignItems:'center',gap:g.navigation.spacing,opacity:g.navigation.opacity,transform:`scale(${g.navigation.scale})`,transformOrigin:'bottom right',paddingBottom:'max(0px, env(safe-area-inset-bottom))'}}>
 {nav.map(n=><button key={n.key} type="button" aria-label={n.tip} title={n.tip} onClick={()=>n.key==='tree'?undefined:onOpenPanel(n.key)} style={{width:42,height:42,padding:0,background:'transparent',border:0,color:(n.key==='equip'&&bagOpen&&bagTab==='equip')||(n.key==='bag'&&bagOpen&&bagTab==='bag')||(n.key==='spells'&&passivesOpen)?'#e0b873':'#b7a58a',display:'grid',placeItems:'center',cursor:'pointer',position:'relative'}}><svg width="22" height="22" viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={n.path}/></svg><span style={{position:'absolute',inset:-7,content:'""'}}/></button>)}
 </div>
 </div>;
};
