"use client";

import { BookOpen, Box, ChevronDown, Coins, Download, Gift, History, House, Snowflake, Volume2, VolumeX, Zap } from "lucide-react";
import AvatarArt from "./AvatarArt";
import type { PlayerStatePayload } from "./BlitzGameApp";

export type MainTab = "hangar" | "shop" | "event" | "tanks" | "history" | "profile";
export default function CommandBar({ state, active, navigate, onDownload, onSupply, onMute, muted, busy, eventN }: {
  state: PlayerStatePayload; active: MainTab; navigate:(t:MainTab)=>void; onDownload:()=>void; onSupply:()=>void; onMute:()=>void; muted:boolean; busy:boolean;eventN:number;
}) {
  return <header className="command-bar">
    <button className="brand-mark" onClick={()=>navigate("hangar")} aria-label="Blitz Sim — ангар"><svg viewBox="0 0 35 40" width="31" height="36" fill="none" aria-hidden><path d="M3 3h29v21L17.5 37 3 24V3Z" stroke="currentColor" strokeWidth="2.2"/><path d="M17 8h9l-6 10h6L12 31l3-11H9l8-12Z" fill="currentColor"/></svg><span>BLITZ<strong>SIM</strong></span></button>
    <nav className="command-nav" aria-label="Основная навигация">{([{id:"hangar",label:"Ангар",Icon:House},{id:"shop",label:"Магазин",Icon:Box},{id:"event",label:"Ивент",Icon:Snowflake},{id:"tanks",label:"Техника",Icon:BookOpen},{id:"history",label:"История",Icon:History}] as const).map(({id,label,Icon})=><button key={id} aria-current={id===active?"page":undefined} className={active===id?"active":""} onClick={()=>navigate(id)}><Icon size={15}/>{label}{id==="event"&&eventN>0&&<i/>}</button>)}</nav>
    <div className="command-account"><div className="resource-readout"><span title="Золото" className="gold-unit"><Coins size={16}/>{state.player.gold.toLocaleString("ru-RU")}</span><span title="Серебро"><span className="silver-coin"/>{state.player.credits.toLocaleString("ru-RU")}</span><span title="Свободный опыт" className="xp-unit"><Zap size={15}/>{state.player.freeXp.toLocaleString("ru-RU")}</span></div>
    <div className="command-utility"><button title="Получить снабжение" aria-label="Получить снабжение" disabled={busy} onClick={onSupply}><Gift size={16}/></button><button title="Скачать игру" aria-label="Скачать игру" onClick={onDownload}><Download size={16}/></button><button title={muted?"Включить звук":"Отключить звук"} aria-label={muted?"Включить звук":"Отключить звук"} onClick={onMute}>{muted?<VolumeX size={16}/>:<Volume2 size={16}/>}</button></div>
    <button className={`commander-profile ${active==="profile"?"active":""}`} onClick={()=>navigate("profile")} title={`Профиль: ${state.player.nickname}`} aria-label="Открыть профиль"><AvatarArt avatarId={state.player.avatar} size={33}/><ChevronDown size={12}/></button></div>
  </header>;
}
