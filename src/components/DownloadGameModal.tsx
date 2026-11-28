"use client";

import { useEffect, useRef, useState } from "react";
import { Box, ChevronDown, Copy, Download, ExternalLink, FileCode2, Globe, HardDriveDownload, Info, Monitor, X } from "lucide-react";

export default function DownloadGameModal({onClose}:{onClose:()=>void}) {
  const [code,setCode]=useState(""); const [loading,setLoading]=useState(false);
  const [installHint,setInstallHint]=useState("");
  const [message,setMessage]=useState(""); const [guide,setGuide]=useState(false);
  const [published,setPublished]=useState(""); const [embedded,setEmbedded]=useState(false);
  const area=useRef<HTMLTextAreaElement>(null);
  useEffect(()=>{
    const restricted=(host:string)=>/(^|\.)(e2b\.app|arena\.ai|lmarena\.ai)$/i.test(host);
    const inside=window.self!==window.top || restricted(window.location.hostname);
    setEmbedded(inside);
    try { const configured=process.env.NEXT_PUBLIC_GAME_URL; if(configured){ const url=new URL(configured); if(url.protocol==="https:"&&!restricted(url.hostname))setPublished(url.href); }else if(!inside)setPublished(window.location.origin); }catch{}
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};window.addEventListener("keydown",esc);return ()=>window.removeEventListener("keydown",esc);
  },[onClose]);
  const [zipHint,setZipHint]=useState("");
  // Arena embeds the preview in a sandboxed frame where `download` is silently
  // ignored. Fetch the file first, then try a blob link; if the frame blocks it,
  // hand the player the exact HTML so the game can still be saved manually.
  const save=async(url:string,name:string)=>{
    setMessage("");setLoading(true);
    try {
      const res=await fetch(url,{cache:"no-store"});
      if(!res.ok)throw Error();
      const text=url.includes("training")?await res.text():null;
      if(text)setCode(text);
      const blob=text?new Blob([text],{type:"text/html;charset=utf-8"}):await res.blob();
      const href=URL.createObjectURL(blob);
      const a=document.createElement("a");a.href=href;a.download=name;a.rel="noopener";document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(href),20000);
      if(text){
        try{await navigator.clipboard.writeText(text);}catch{}
        setMessage(embedded
          ? "Arena блокирует автоматическую загрузку. Готовый HTML уже скопирован — вставьте его в новый файл BlitzSim-training.html (UTF-8) и откройте."
          : "Файл BlitzSim-training.html сохранён. Если браузер его не показал, нажмите «Скопировать HTML».");
      } else setMessage("Архив BlitzSim-local.zip отправлен в загрузки.");
    } catch { setMessage("Не удалось подготовить файл. Используйте «Скопировать HTML» и сохраните текст вручную."); }
    finally{setLoading(false);}
  };

  const copy=async()=>{
    setLoading(true);setMessage("");
    try {
      const text=code||await fetch("/api/download/training",{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error();return r.text();});
      if(!text.startsWith("<!doctype html>"))throw Error();
      setCode(text);
      try {await navigator.clipboard.writeText(text);setMessage("HTML скопирован. Сохраните весь текст как BlitzSim-training.html (UTF-8).");}
      catch {setMessage("Выделите весь текст в поле ниже и скопируйте его в файл BlitzSim-training.html (UTF-8).");requestAnimationFrame(()=>area.current?.select());}
    } catch { setMessage("Не удалось загрузить пакет. Проверьте соединение и повторите попытку."); }
    finally{setLoading(false);}
  };
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="export-heading">
    <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto border border-[#4b4c46] bg-[#1b2025] text-slate-100 shadow-2xl">
      <div className="flex items-start justify-between border-b border-white/10 p-5"><div><div className="garage-eyebrow"><i/> BLITZ SIM / ЗАПУСК</div><h2 id="export-heading" className="mt-2 text-2xl font-bold" style={{fontFamily:"var(--g-font)"}}>Играть вне Arena</h2></div><button onClick={onClose} aria-label="Закрыть" className="p-1 text-slate-400 hover:text-white"><X size={19}/></button></div>
      <div className="space-y-4 p-5">
        {embedded&&!published&&<div className="flex items-start gap-3 border-l-2 border-amber-400/70 bg-amber-500/[0.06] p-3 text-xs leading-relaxed text-slate-300"><Info size={16} className="shrink-0 text-amber-300"/><p><b className="text-slate-100">Предпросмотр доступен только внутри Arena.</b> Сообщение «Preview Unavailable» появляется до загрузки игры. Копирование адреса не поможет — используйте локальный пакет ниже.</p></div>}
        <section className="border border-amber-400/30 bg-amber-500/[0.06] p-4"><div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-amber-200"><FileCode2 size={15}/> ПОЛНАЯ ИГРА · ОДИН ФАЙЛ · OFFLINE</div><h3 className="mt-2 text-base font-bold">Ангар + все танки + бои</h3><p className="my-2 text-xs leading-relaxed text-slate-400">Полный ангар со всеми машинами, характеристики, 7 карт и бои с ботами. Всё внутри одного HTML. Откройте двойным кликом — сервер и интернет не нужны.</p><div className="mt-3 flex flex-wrap gap-2"><a href="/api/download/full?inline=1" target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-sm border border-white/20 px-3 py-2 text-xs font-semibold text-slate-200"><ExternalLink size={13}/> Открыть в новой вкладке</a><button onClick={()=>save("/api/download/full","BlitzSim-FULL-GAME.html")} disabled={loading} className="flex items-center gap-2 rounded-sm bg-[#edb363] px-4 py-2.5 text-xs font-bold text-[#1d1914]"><Download size={15}/> Скачать ПОЛНУЮ игру</button></div></section>
        <section className="border border-white/15 bg-black/15 p-4"><div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-amber-200"><FileCode2 size={15}/> ОДИН ФАЙЛ · OFFLINE</div><h3 className="mt-2 text-base font-bold">Тренировка с ботами (лёгкая)</h3><p className="my-2 text-xs leading-relaxed text-slate-400">4 машины, 7 карт и боевой прицел. Движок и графика уже внутри HTML. Откройте файл двойным кликом — сервер и интернет не нужны. Прогресс отдельный от аккаунта.</p><div className="mt-3 flex flex-wrap gap-2"><a href="/api/download/training?inline=1" target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-sm border border-white/20 px-3 py-2 text-xs font-semibold text-slate-200"><ExternalLink size={13}/> Открыть в новой вкладке</a><a href="/download" target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-sm border border-sky-300/35 px-3 py-2 text-xs font-semibold text-sky-100"><Globe size={13}/> Страница загрузок</a><button onClick={()=>save("/api/download/training","BlitzSim-training.html")} disabled={loading} className="flex items-center gap-2 rounded-sm bg-[#edb363] px-4 py-2.5 text-xs font-bold text-[#1d1914]"><Download size={15}/> Скачать HTML</button><button onClick={copy} disabled={loading} className="flex items-center gap-2 rounded-sm border border-white/20 px-3 py-2 text-xs font-semibold text-slate-200"><Copy size={13}/>{loading?"Подготовка…":"Скопировать HTML"}</button></div>
        {message&&<p role="status" className="mt-3 text-xs text-amber-200">{message}</p>}{code&&<textarea ref={area} readOnly value={code} onFocus={e=>e.currentTarget.select()} aria-label="Автономный HTML для сохранения" className="mt-2 h-16 w-full select-all rounded bg-black/40 p-2 font-mono text-[10px] text-slate-400"/>}</section>
        <section className="border border-white/15 bg-black/15 p-4"><div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-sky-200"><HardDriveDownload size={15}/> ПОЛНАЯ ВЕРСИЯ · ZIP</div><h3 className="mt-2 text-base font-bold">Игра на своём компьютере</h3><p className="my-2 text-xs leading-relaxed text-slate-400">Весь ангар, магазин, бои и собственная база PostgreSQL. Потребуется Docker; облачные покупки и данные игроков в архив не входят.</p><div className="mt-3 flex flex-wrap gap-2"><button onClick={async()=>{setZipHint("");try{await save("/api/download/local","BlitzSim-local.zip");setZipHint("Если загрузка не началась, откройте ссылку в новой вкладке: "+new URL("/api/download/local",location.href).href);}catch{setZipHint("Arena блокирует файлы. Скачайте архив из вкладки, открытой в обычном браузере.");}}} disabled={loading} className="flex items-center gap-2 rounded-sm border border-sky-300/35 bg-sky-300/[0.08] px-3 py-2 text-xs font-bold text-sky-100"><Box size={14}/> Скачать ZIP</button><button onClick={()=>setGuide(v=>!v)} aria-expanded={guide} className="flex items-center gap-2 px-2 text-xs text-slate-300">Как запустить <ChevronDown size={13}/></button></div>
        {zipHint&&<p role="status" className="mt-2 select-text break-all text-[10px] text-sky-200">{zipHint}</p>}{guide&&<ol className="mt-3 list-decimal space-y-1.5 border-t border-white/10 pl-5 pt-3 text-xs leading-relaxed text-slate-300"><li>Распакуйте ZIP и запустите Docker Desktop.</li><li>Windows: откройте <b>start-local.cmd</b>. macOS/Linux: выполните <b>sh start-local.sh</b> в папке архива.</li><li>После первого запуска откройте <b>http://localhost:3000</b>. Подробности — в LOCAL_GAME.md.</li></ol>}</section>
        {published&&<div className="rounded border border-white/10 p-3"><a href={published} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-xs font-bold text-sky-200"><Globe size={15}/> Открыть адрес игры <ExternalLink size={12}/></a><span className="mt-1 block select-text text-[10px] text-slate-400">{published}</span></div>}
        {published&&!embedded&&<div className="border-t border-white/10 pt-3"><button className="flex items-center gap-2 text-xs font-semibold text-sky-200" onClick={async()=>{const w=window as Window & {__blitzInstall?:{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>}};if(w.__blitzInstall){try{await w.__blitzInstall.prompt();const result=await w.__blitzInstall.userChoice;setInstallHint(result.outcome==="accepted"?"Установка началась.":"Установка отменена.");}catch{setInstallHint("Откройте меню браузера → Установить приложение.");}delete w.__blitzInstall;}else setInstallHint("Если браузер поддерживает PWA, откройте его меню → Установить приложение или На экран домой.");}}><Monitor size={14}/> Установить ярлык приложения</button>{installHint&&<p role="status" className="mt-1 text-[11px] text-slate-400">{installHint}</p>}</div>}
        <div className="flex items-center justify-between text-[11px] text-slate-500"><span>Полная онлайн-игра требует опубликованного сервера.</span><button onClick={()=>{if(!document.fullscreenElement)void document.documentElement.requestFullscreen?.().catch(()=>{});else void document.exitFullscreen?.();}} className="flex items-center gap-1.5 text-slate-300"><Monitor size={12}/> На весь экран</button></div>
      </div>
    </div>
  </div>;
}
