"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, ArrowRight, AudioLines, Box, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ChevronsUp, Crosshair, Diamond, Gauge, Layers3, LockKeyhole, MapPin, Palette, Search, Shield, ShieldCheck, SlidersHorizontal, Swords, Ticket } from "lucide-react";
import { CLASS_META, NATION_META, RARITY_META, TANKS, TANKS_BY_ID, TIER_ROMAN, gunLimits, type TankDef, type GarageCategory, matchesCategory } from "@/data/tanks";
import { BATTLE_MAPS, type BattleMapId } from "@/lib/battleMaps";
import { BATTLE_RELOAD_MULT } from "@/data/battleConfig";
import type { BattleModeId } from "./BotBattle3D";
import type { PlayerStatePayload } from "./BlitzGameApp";
import { sfx } from "@/lib/sfx";
import HangarShowcase from "./HangarShowcase";
import NationFlag from "./NationFlag";
import TankClassIcon from "./TankClassIcon";

interface Props {
  state: PlayerStatePayload; busy: boolean;
  mode: BattleModeId; map: BattleMapId | "random";
  setMode: (mode: BattleModeId) => void; setMap: (map: BattleMapId | "random") => void;
  onSelect: (id: string) => void; onBattle: () => void; onExclusive: () => void;
  onDeals: () => void; onStorage: () => void; onAppearance: () => void; onPromo: () => void; onSell: (t: TankDef) => void;
}
const exclusive = TANKS.filter(t => t.donationOnly);
const fmt = (n: number) => n.toLocaleString("ru-RU");

export default function GarageView({ state, busy, mode, map, setMode, setMap, onSelect, onBattle, onExclusive, onDeals, onStorage, onAppearance, onPromo, onSell }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  const [category, setCategory] = useState<GarageCategory>("all");
  const [tier, setTier] = useState("all");
  const [type, setType] = useState("all");
  const [query, setQuery] = useState("");
  const [specs, setSpecs] = useState(true);
  const [settings, setSettings] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(()=>{if(window.matchMedia("(max-width:560px)").matches)setSpecs(false);},[]);
  const owned = useMemo(() => new Set(state.ownedTanks.map(t => t.tankId)), [state.ownedTanks]);
  const active = TANKS_BY_ID[preview ?? state.player.selectedTankId] ?? state.ownedTanks[0].def;
  const locked = !owned.has(active.id);
  const arc = gunLimits(active);
  const rows = useMemo(() => (category === "donation" ? exclusive : state.ownedTanks.map(t => t.def)).filter(t => matchesCategory(t, category) && (tier === "all" || t.tier === Number(tier)) && (type === "all" || type === t.tankClass) && t.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [state.ownedTanks, category, tier, type, query]);
  const crateCount = state.containers.reduce((a,c) => a+c.quantity,0) + state.player.mysteryCerts;
  const rm = RARITY_META[active.rarity];
  const number = String(TANKS.findIndex(t=>t.id===active.id) + 1).padStart(3, "0");
  useEffect(() => {
    const el=strip.current; if(!el) return;
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return; e.preventDefault(); el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 18 : 1); };
    el.addEventListener("wheel",wheel,{passive:false}); return ()=>el.removeEventListener("wheel",wheel);
  }, []);
  useEffect(() => { strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:"nearest",inline:"nearest"}); }, [active.id,category]);
  const choose = (t: TankDef) => {
    if (owned.has(t.id)) { setPreview(null); onSelect(t.id); } else { setPreview(t.id); sfx.playClick(); }
  };
  const changeCategory = (c: GarageCategory) => { setCategory(c); setTier("all"); setType("all"); setQuery(""); if(c !== "donation")setPreview(null); sfx.playClick(); };
  const displaySeries = () => { changeCategory("donation"); choose(exclusive[0]); };
  const stats = [
    { icon: ShieldCheck, label:"Прочность", value:fmt(active.stats.hp), unit:"HP", pct:active.stats.hp/3100 },
    { icon: Crosshair, label:"Разовый урон", value:`${active.stats.alpha}${active.stats.clipSize ? ` × ${active.stats.clipSize}` : ""}`,unit:"",pct:active.stats.alpha/800 },
    { icon: ChevronsUp, label:"Пробитие",value:String(active.stats.penetration),unit:"мм",pct:active.stats.penetration/340 },
    { icon: Shield, label:"Броня лоб / борт",value:`${active.stats.armorFront} / ${active.stats.armorSide}`,unit:"мм",pct:active.stats.armorFront/330 },
    { icon: Gauge, label:"Скорость",value:String(active.stats.speedKmh),unit:"км/ч",pct:active.stats.speedKmh/72 },
  ];
  return <main className="garage-workspace">
    <section className="garage-stage" aria-label="Осмотр выбранной машины">
      <HangarShowcase tank={active} hangarBgId={state.player.hangarBg} />
      <div className="garage-stage-shade" />
      <div className="garage-left">
        <div className="garage-eyebrow"><i/> БАЗА КОМАНДИРА</div>
        <h1 className="garage-heading">АНГАР<span className="garage-heading-index">/ 01</span></h1>
        <div className="garage-subtitle">Центр управления техникой</div>
        <div className="garage-tools">
          {[{ Icon:Box,title:"Акции и танки",n:0,fn:onDeals },{ Icon:Archive,title:"Склад",n:crateCount,fn:onStorage },{Icon:Palette,title:"Оформление",n:0,fn:onAppearance},{Icon:Ticket,title:"Промокоды",n:0,fn:onPromo}].map(({Icon,title,n,fn})=><button key={title} onClick={fn} aria-label={title}><Icon size={16}/><span>{title}</span>{n>0?<b>{n}</b>:<ChevronRight className="tool-arrow" size={12}/>}</button>)}
        </div>
        <button className="prototype-promo" onClick={displaySeries}>
          <span className="promo-kicker"><i/> НОВАЯ КОЛЛЕКЦИЯ</span>
          <strong>ПРОТОТИПЫ</strong><span className="promo-link">Смотреть серию <ArrowRight size={12}/></span>
          <img src="/tanks/erich-konzept-1.png" alt="" />
        </button>
      </div>
      <div className="garage-scene-tag"><i/> АНГАР В СЕТИ</div>
      <aside className={`vehicle-dossier ${specs?"":"is-folded"}`}>
        <button className="dossier-head" aria-expanded={specs} onClick={()=>setSpecs(v=>!v)}><span><SlidersHorizontal size={15}/> Характеристики</span>{specs?<ChevronUp size={15}/>:<ChevronDown size={15}/>}</button>
        {specs && <div className="dossier-inner">
          <div className="dossier-model"><span>КАРТОЧКА МАШИНЫ</span><b>№ {number}</b></div>
          {stats.map(({icon:Icon,label,value,unit,pct})=><div className="dossier-stat" key={label}><div><Icon size={13}/><span>{label}</span><b>{value} <small>{unit}</small></b></div><div className="stat-track"><i style={{width:`${Math.min(100,pct*100)}%`}}/></div></div>)}
          <div className="dossier-foot"><span>УВН <b>−{arc.down}° / +{arc.up}°</b></span><span>Перезарядка <b>{(active.stats.reloadSec*BATTLE_RELOAD_MULT).toLocaleString("ru-RU",{maximumFractionDigits:1})} с</b></span></div>
          {!locked&&<button disabled={busy||owned.size<=1} className="sell-vehicle" onClick={()=>onSell(active)}>Продать технику <ChevronRight size={12}/></button>}
        </div>}
      </aside>
      <div className="garage-corner corner-tl"/><div className="garage-corner corner-br"/>
      <div className="garage-deploy">
        <div className="current-vehicle">
          <div className="current-kicker"><span className={`ready-light ${locked?"locked-light":""}`}/>{locked?"ПРЕДПРОСМОТР":"ГОТОВ К БОЮ"}<i/> <span>МАШИНА {number}</span></div>
          <h2>{active.name}</h2>
          <div className="current-meta"><NationFlag nation={active.nation} opacity={0.9} className="small-flag"/><span>{NATION_META[active.nation].name}</span><i/><TankClassIcon tankClass={active.tankClass} rarity={active.rarity} size={15}/><span>{TIER_ROMAN[active.tier]} · {CLASS_META[active.tankClass].label}</span><i/><span style={{color:rm.color}}>{rm.label}</span>{active.donationOnly&&<span className="donor-label"><Diamond size={11}/> Донатный</span>}</div>
        </div>
        <div className="deploy-actions">
          {!locked && <div className="battle-config"><button onClick={()=>setSettings(v=>!v)} aria-expanded={settings}><span className="mode-icon"><Swords size={16}/></span><span><small>РЕЖИМ БОЯ</small><b>Боты {mode.replace("v"," × ")}</b></span><ChevronUp size={13}/></button>
          {settings && <div className="mode-popover"><label>Формат<select value={mode} onChange={e=>setMode(e.target.value as BattleModeId)}><option value="3v3">3 × 3</option><option value="5v5">5 × 5</option><option value="7v7">7 × 7</option></select></label><label>Карта<select value={map} onChange={e=>setMap(e.target.value as Props["map"])}><option value="random">Случайная карта</option>{BATTLE_MAPS.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label><p><MapPin size={12}/>{BATTLE_MAPS.find(m=>m.id===map)?.description??"Случайная локация из семи карт"}</p><button onClick={()=>setSettings(false)}>Готово <Check size={13}/></button></div>}
          </div>}
          <button className="launch-battle" onClick={locked?onExclusive:onBattle}>{locked?<Diamond size={20}/>:<Swords size={22}/>}<span>{locked?"К НАБОРУ":"В БОЙ!"}</span><i/></button>
        </div>
      </div>
    </section>
    <section className="garage-fleet" aria-label="Карусель техники">
      <div className="fleet-toolbar">
        <div className="fleet-name"><Layers3 size={21}/><h2>{category === "donation" ? "Донатная серия" : "Моя техника"}</h2><b>{category === "donation" ? exclusive.length : owned.size}</b></div>
        <div className="fleet-filters"><select aria-label="Уровень техники" value={tier} onChange={e=>setTier(e.target.value)}><option value="all">Все уровни</option>{Array.from(new Set(TANKS.map(t=>t.tier))).sort((a,b)=>b-a).map(t=><option value={t} key={t}>{TIER_ROMAN[t]} уровень</option>)}</select><select aria-label="Класс техники" value={type} onChange={e=>setType(e.target.value)}><option value="all">Все классы</option>{Object.entries(CLASS_META).map(([id,m])=><option value={id} key={id}>{m.label}</option>)}</select><select aria-label="Категория техники" value={category} onChange={e=>changeCategory(e.target.value as GarageCategory)}><option value="all">Все категории</option><option value="collectible">Коллекционные</option><option value="premium">Премиум</option><option value="researchable">Исследуемые</option><option value="donation">Донатные</option></select>
        <label className="fleet-search"><Search size={13}/><input aria-label="Поиск танка" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск техники"/></label></div>
        <div className="fleet-arrows"><button aria-label="Предыдущие машины" onClick={()=>strip.current?.scrollBy({left:-440,behavior:"smooth"})}><ChevronLeft size={15}/></button><button aria-label="Следующие машины" onClick={()=>strip.current?.scrollBy({left:440,behavior:"smooth"})}><ChevronRight size={15}/></button></div>
      </div>
      <div ref={strip} className="fleet-strip" tabIndex={0}>
        {rows.map(t=>{const isActive=t.id===active.id, acquired=owned.has(t.id);return <button key={t.id} className={`fleet-tank ${isActive?"is-current":""} ${t.donationOnly?"is-exclusive":""}`} aria-pressed={isActive} title={`${t.name} · ${acquired?"Выбрать машину":"Осмотреть донатный набор"}`} onClick={()=>choose(t)}>
          <NationFlag nation={t.nation} opacity={0.22} className="card-banner"/><span className="fleet-tier"><TankClassIcon tankClass={t.tankClass} rarity={t.rarity} size={14}/>{TIER_ROMAN[t.tier]}</span><span className="fleet-mark">{!acquired?<LockKeyhole size={12}/>:isActive?<Check size={12}/>:t.donationOnly?<Diamond size={12}/>:null}</span>
          <img src={t.icon} alt="" draggable={false} decoding="async"/><strong>{t.name}</strong><i className="rarity-stripe" style={{background:t.donationOnly?"#ddb173":RARITY_META[t.rarity].color}}/>{t.donationOnly&&<span className="fleet-exclusive-badge">ДОНАТНЫЙ</span>}
        </button>})}
        {rows.length===0&&<div className="garage-empty">Техника не найдена <button onClick={()=>changeCategory("all")}>Сбросить фильтры</button></div>}
      </div>
      <div className="fleet-footer"><span><i/> СИСТЕМЫ В НОРМЕ</span><span><AudioLines size={12}/> КОЛЕСО МЫШИ — ПРОКРУТКА</span></div>
    </section>
  </main>;
}
