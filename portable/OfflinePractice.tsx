import { useCallback, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import BotBattle3D, { type BattleModeId, type BattleResultPayload } from "../src/components/BotBattle3D";
import { BATTLE_MAPS, type BattleMapId } from "../src/lib/battleMaps";
import { TANKS_BY_ID, TIER_ROMAN, CLASS_META, gunLimits } from "../src/data/tanks";

declare global { interface Window { __PRACTICE_ART__: Record<string, string> } }
const roster = ["t-34-85-rudy", "tiger-2", "kv-2", "stb-1"];
const storageKey = "blitz-local-training-2";
function readHistory(): BattleResultPayload[] { try { return JSON.parse(localStorage.getItem(storageKey) || "[]"); } catch { return []; } }
function Training() {
  const [id,setId]=useState(roster[0]);
  const [map,setMap]=useState<BattleMapId>("harbor");
  const [mode,setMode]=useState<BattleModeId>("3v3");
  const [battle,setBattle]=useState(false);
  const [history,setHistory]=useState<BattleResultPayload[]>(readHistory);
  const tank = useMemo(()=>({...TANKS_BY_ID[id],icon:window.__PRACTICE_ART__[id]}),[id]);
  const finish=useCallback(async (r:BattleResultPayload)=>{
    const next=[r,...readHistory()].slice(0,50);try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{}setHistory(next);
    return {...r,creditsEarned:0,xpEarned:0,goldEarned:0,mastery:0,bonusCrateId:null};
  },[]);
  if (battle) return <BotBattle3D playerTank={tank} mapId={map} mode={mode} onComplete={finish} onExit={()=>setBattle(false)} practice />;
  return <main className="practice-screen" style={{backgroundImage:`linear-gradient(90deg,#11171cf2,#13191dad,#11171ccc),url(${window.__PRACTICE_ART__.hangar})`}}>
    <div className="practice-shell"><div className="practice-eyebrow">BLITZ SIM <i/> ЛОКАЛЬНАЯ ВЕРСИЯ</div><h1>Тренировочный полигон</h1><p>Бои с ботами без интернета. Выберите машину, локацию и формат.</p>
    <div className="practice-vehicles">{roster.map(v=><button key={v} className={id===v?"selected":""} onClick={()=>setId(v)}><span>{TIER_ROMAN[TANKS_BY_ID[v].tier]} · {CLASS_META[TANKS_BY_ID[v].tankClass].short}</span><img src={window.__PRACTICE_ART__[v]} alt=""/><b>{TANKS_BY_ID[v].name}</b></button>)}</div>
    <div className="practice-stats"><span>Прочность <b>{tank.stats.hp} HP</b></span><span>Пробитие <b>{tank.stats.penetration} мм</b></span><span>УВН <b>−{gunLimits(tank).down}° / +{gunLimits(tank).up}°</b></span></div>
    <div className="practice-form"><label>Карта<select value={map} onChange={e=>setMap(e.target.value as BattleMapId)}>{BATTLE_MAPS.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label><label>Команды<select value={mode} onChange={e=>setMode(e.target.value as BattleModeId)}>{["3v3","5v5","7v7"].map(m=><option key={m} value={m}>{m.replace('v',' × ')}</option>)}</select></label><button onClick={()=>setBattle(true)}>В БОЙ →</button></div>
    <div className="practice-note">WASD — движение · Мышь — наведение · ЛКМ — выстрел · Shift — прицел</div>
    <footer>Локальные бои: {history.length} · победы: {history.filter(h=>h.victory).length}<br/>Статистика хранится только в этом браузере. Серверный ангар, валюты и донат не изменяются.</footer></div>
  </main>;
}
createRoot(document.getElementById("root")!).render(<Training />);
