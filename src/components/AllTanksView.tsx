"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Coins, Search, SlidersHorizontal } from "lucide-react";
import { CLASS_META, NATION_META, RARITY_META, TANKS, TIER_ROMAN, TankClass, matchesCategory, gunLimits, type GarageCategory, formatTankValue, getTankValue } from "@/data/tanks";
import NationFlag from "./NationFlag";
import TankClassIcon from "./TankClassIcon";
import { sfx } from "@/lib/sfx";

const TIERS = [10, 9, 8, 7, 6, 5, 1];
const CLASSES: (TankClass | "all")[] = ["all", "HT", "MT", "LT", "TD"];
const RARITIES: GarageCategory[] = ["all", "collectible", "premium", "researchable", "donation"];

export default function AllTanksView({
  ownedTankIds,
  onSelectTank, onExclusive,
}: {
  onExclusive: () => void;
  ownedTankIds: Set<string>;
  onSelectTank: (tankId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<number | "all">("all");
  const [tankClass, setTankClass] = useState<TankClass | "all">("all");
  const [rarity, setRarity] = useState<GarageCategory>("all");

  const allTanks = useMemo(() => {
    return [...TANKS]
      .sort((a, b) => b.tier - a.tier || a.name.localeCompare(b.name, "ru"))
      .filter((tank) => {
        if (tier !== "all" && tank.tier !== tier) return false;
        if (tankClass !== "all" && tank.tankClass !== tankClass) return false;
        if (!matchesCategory(tank,rarity)) return false;
        const q = query.trim().toLowerCase();
        if (q && !`${tank.name} ${NATION_META[tank.nation].name}`.toLowerCase().includes(q)) return false;
        return true;
      });
  }, [query, tier, tankClass, rarity]);

  const ownedCount = TANKS.filter((t) => ownedTankIds.has(t.id)).length;

  return (
    <div className="h-full overflow-y-auto bg-[#0a0d12]">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300/80">
              <span className="h-px w-5 bg-amber-400/50" /> ЭНЦИКЛОПЕДИЯ ТЕХНИКИ
            </div>
            <h1 className="mt-1 text-xl font-black text-white">Все танки в игре</h1>
            <p className="mt-0.5 text-xs text-slate-400">
              В каталоге {TANKS.length} машин · в вашем Ангаре {ownedCount}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-bold text-slate-300">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            Показано: {allTanks.length}
          </div>
        </div>

        {/* Filters */}
        <div className="sticky top-0 z-10 mt-4 -mx-1 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#0d1218]/95 px-3 py-2.5 backdrop-blur-md">
          <div className="relative flex min-w-[190px] flex-1 items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск танка или нации…"
              className="w-full rounded-lg border border-white/10 bg-black/40 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-amber-400/50"
            />
          </div>
          <select
            value={String(tier)}
            onChange={(e) => {
              sfx.playClick();
              setTier(e.target.value === "all" ? "all" : Number(e.target.value));
            }}
            className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs font-bold text-slate-200 outline-none"
          >
            <option value="all" className="bg-[#0f141b]">Все уровни</option>
            {TIERS.map((t) => (
              <option key={t} value={t} className="bg-[#0f141b]">{TIER_ROMAN[t]} уровень</option>
            ))}
          </select>
          <select
            value={tankClass}
            onChange={(e) => {
              sfx.playClick();
              setTankClass(e.target.value as TankClass | "all");
            }}
            className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs font-bold text-slate-200 outline-none"
          >
            {CLASSES.map((c) => (
              <option key={c} value={c} className="bg-[#0f141b]">
                {c === "all" ? "Все классы" : `${CLASS_META[c].short} — ${CLASS_META[c].label}`}
              </option>
            ))}
          </select>
          <select
            value={rarity}
            onChange={(e) => {
              sfx.playClick();
              setRarity(e.target.value as GarageCategory);
            }}
            className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs font-bold text-slate-200 outline-none"
          >
            {RARITIES.map((r) => (
              <option key={r} value={r} className="bg-[#0f141b]">
                {r === "all" ? "Все категории" : r === "donation" ? "Донатные" : RARITY_META[r].label}
              </option>
            ))}
          </select>
          {(query || tier !== "all" || tankClass !== "all" || rarity !== "all") && (
            <button
              onClick={() => {
                sfx.playClick();
                setQuery("");
                setTier("all");
                setTankClass("all");
                setRarity("all");
              }}
              className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-amber-300 hover:bg-white/5"
            >
              Сбросить
            </button>
          )}
        </div>

        {/* Tank cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {allTanks.map((tank) => {
            const owned = ownedTankIds.has(tank.id);
            const rm = RARITY_META[tank.rarity];
            return (
              <article
                key={tank.id}
                className={`flex flex-col justify-between overflow-hidden rounded-xl border bg-[#10151c] p-3 transition hover:brightness-110 ${tank.donationOnly ? "exclusive-offer" : ""}`}
                style={{ borderColor: tank.donationOnly ? "#a5804a" : owned ? rm.border : "rgba(255,255,255,0.08)" }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <TankClassIcon tankClass={tank.tankClass} rarity={tank.rarity} size={13} />
                      {CLASS_META[tank.tankClass].short} · {NATION_META[tank.nation].name}
                    </span>
                    <span
                      className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black uppercase"
                      style={{ backgroundColor: rm.bg, color: rm.color }}
                    >
                      {tank.donationOnly ? "Донатный · " : ""}{rm.label}
                    </span>
                  </div>

                  <div className="relative my-2 flex h-24 items-center justify-center overflow-hidden rounded-lg bg-black/25">
                    <NationFlag nation={tank.nation} opacity={0.22} className="absolute inset-0 h-full w-full" />
                    <img
                      src={tank.icon}
                      alt={tank.name}
                      loading="lazy"
                      className="relative h-24 w-40 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
                    />
                    <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-black text-slate-100">
                      {TIER_ROMAN[tank.tier]}
                    </span>
                  </div>

                  <h3 className="truncate text-sm font-black" style={{ color: rm.color }}>
                    {tank.name}
                  </h3>

                  <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] text-slate-400">
                    <span>Прочность: <b className="text-slate-200">{tank.stats.hp}</b></span>
                    <span>Урон: <b className="text-slate-200">{tank.stats.alpha}{tank.stats.clipSize ? `×${tank.stats.clipSize}` : ""}</b></span>
                    <span>Пробитие: <b className="text-slate-200">{tank.stats.penetration}</b></span>
                    <span>Броня: <b className="text-slate-200">{tank.stats.armorFront} мм</b></span>
                    <span>УВН: <b className="text-slate-200">−{gunLimits(tank).down}° / +{gunLimits(tank).up}°</b></span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                  <span className="text-[10px] font-bold text-amber-200/90">
                    {tank.donationOnly && !owned ? "Только за донат" : formatTankValue(getTankValue(tank))}
                  </span>
                  {owned ? (
                    <button
                      onClick={() => {
                        sfx.playClick();
                        onSelectTank(tank.id);
                      }}
                      className="flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2 py-1 text-[10px] font-black uppercase text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <CheckCircle2 className="h-3 w-3" /> В Ангаре
                    </button>
                  ) : tank.donationOnly ? <button onClick={onExclusive} className="donor-label">В магазин →</button> : (
                    <span className="flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-bold text-slate-400">
                      <Coins className="h-3 w-3" /> Не открыт
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        {allTanks.length === 0 && (
          <div className="mt-6 rounded-xl border border-dashed border-white/15 bg-[#10151c] p-10 text-center text-sm text-slate-400">
            По выбранным фильтрам техника не найдена.
          </div>
        )}
      </div>
    </div>
  );
}
