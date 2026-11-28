"use client";

import React, { useEffect, useMemo, useState } from "react";
import { TANKS_BY_ID, TIER_ROMAN } from "@/data/tanks";
import { BATTLE_MAPS } from "@/lib/battleMaps";
import TankClassIcon from "./TankClassIcon";
import NationFlag from "./NationFlag";
import {
  Shield,
  Trophy,
  Skull,
  Coins,
  Star,
  Award,
  Swords,
  Clock,
  Filter,
  Loader2,
} from "lucide-react";

export interface BattleHistoryRow {
  id: number;
  tankId: string;
  mapId: string;
  mode: string;
  victory: boolean;
  damage: number;
  blocked: number;
  kills: number;
  creditsEarned: number;
  xpEarned: number;
  goldEarned: number;
  mastery: number;
  durationSec: number;
  createdAt: string;
}

type FilterMode = "all" | "victory" | "defeat";

export default function BattleHistoryView() {
  const [rows, setRows] = useState<BattleHistoryRow[] | null>(null);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/battles/history?limit=150");
        if (!res.ok) throw new Error("fetch failed");
        const data = await res.json();
        if (!cancelled) setRows(data.battles);
      } catch {
        if (!cancelled) setError("Не удалось загрузить историю боёв");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    if (!rows || rows.length === 0) {
      return { total: 0, wins: 0, winrate: 0, avgDamage: 0, bestDamage: 0, kills: 0, blocked: 0 };
    }
    const wins = rows.filter((r) => r.victory).length;
    const damage = rows.reduce((a, r) => a + r.damage, 0);
    return {
      total: rows.length,
      wins,
      winrate: Math.round((wins / rows.length) * 100),
      avgDamage: Math.round(damage / rows.length),
      bestDamage: Math.max(...rows.map((r) => r.damage)),
      kills: rows.reduce((a, r) => a + r.kills, 0),
      blocked: rows.reduce((a, r) => a + r.blocked, 0),
    };
  }, [rows]);

  const visible = useMemo(() => {
    if (!rows) return [];
    if (filter === "all") return rows;
    return rows.filter((r) => (filter === "victory" ? r.victory : !r.victory));
  }, [rows, filter]);

  return (
    <div className="h-full overflow-y-auto bg-[#0a0d12] p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-black text-white">
              <Swords className="h-5 w-5 text-slate-300" />
              История боёв
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Все бои против ботов: результаты, урон, награды и знаки классности.
            </p>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                { id: "all", label: "Все" },
                { id: "victory", label: "Победы" },
                { id: "defeat", label: "Поражения" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold ${
                  filter === f.id ? "bg-white/15 text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {f.id === "victory" && <Trophy className="h-3.5 w-3.5 text-emerald-300" />}
                {f.id === "defeat" && <Skull className="h-3.5 w-3.5 text-red-300" />}
                {f.id === "all" && <Filter className="h-3.5 w-3.5" />}
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <SummaryCard label="Боёв" value={String(stats.total)} icon={<Swords className="h-4 w-4" />} />
          <SummaryCard label="Побед" value={String(stats.wins)} icon={<Trophy className="h-4 w-4" />} tone="emerald" />
          <SummaryCard label="Winrate" value={`${stats.winrate}%`} icon={<Award className="h-4 w-4" />} tone="emerald" />
          <SummaryCard label="Ср. урон" value={stats.avgDamage.toLocaleString("ru-RU")} icon={<Shield className="h-4 w-4" />} />
          <SummaryCard label="Рекорд урона" value={stats.bestDamage.toLocaleString("ru-RU")} icon={<Star className="h-4 w-4" />} tone="amber" />
          <SummaryCard label="Всего фрагов" value={String(stats.kills)} icon={<Skull className="h-4 w-4" />} />
        </div>

        {error && (
          <div className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-xs font-bold text-red-200">
            {error}
          </div>
        )}

        {rows === null ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#10151c] py-16 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Загружаем историю боёв...
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#10151c] p-10 text-center">
            <Swords className="mx-auto h-10 w-10 text-slate-500" />
            <div className="mt-3 text-base font-bold text-slate-200">Боёв пока нет</div>
            <p className="mt-1 text-xs text-slate-400">Сыграйте бой против ботов — результат сразу появится здесь.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#10151c]">
            <div className="hidden grid-cols-12 gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 md:grid">
              <div className="col-span-1">Итог</div>
              <div className="col-span-3">Техника</div>
              <div className="col-span-2">Карта / режим</div>
              <div className="col-span-2 text-right">Урон / блок</div>
              <div className="col-span-1 text-right">Фраги</div>
              <div className="col-span-3 text-right">Награды</div>
            </div>
            <div className="divide-y divide-white/5">
              {visible.map((b) => {
                const t = TANKS_BY_ID[b.tankId];
                const mapName = BATTLE_MAPS.find((m) => m.id === b.mapId)?.name ?? b.mapId;
                const modeLabel = b.mode === "7v7" ? "7×7" : b.mode === "3v3" ? "3×3" : "5×5";
                return (
                  <div
                    key={b.id}
                    className="grid grid-cols-2 items-center gap-2 px-4 py-2.5 text-xs transition hover:bg-white/[0.03] md:grid-cols-12"
                  >
                    <div className="col-span-1 flex items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-black uppercase ${
                          b.victory ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"
                        }`}
                      >
                        {b.victory ? "Победа" : "Пораж."}
                      </span>
                    </div>
                    <div className="col-span-3 flex min-w-0 items-center gap-2">
                      <div className="relative flex h-9 w-14 shrink-0 items-center justify-center overflow-hidden rounded">
                        {t && <NationFlag nation={t.nation} opacity={0.28} className="absolute inset-0 h-full w-full" />}
                        {t && <img src={t.icon} alt={t.name} className="relative h-9 w-14 object-contain" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 truncate font-bold text-slate-100">
                          {t && <TankClassIcon tankClass={t.tankClass} rarity={t.rarity} size={12} />}
                          {t ? `${TIER_ROMAN[t.tier]} ${t.name}` : b.tankId}
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-slate-500">
                          <Clock className="h-2.5 w-2.5" />
                          {new Date(b.createdAt).toLocaleString("ru-RU", {
                            day: "2-digit",
                            month: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2 truncate text-[11px] text-slate-300">
                      {mapName} • {modeLabel}
                    </div>
                    <div className="col-span-2 text-right font-mono text-slate-100">
                      {b.damage.toLocaleString("ru-RU")}
                      <span className="text-slate-500"> / {b.blocked.toLocaleString("ru-RU")}</span>
                    </div>
                    <div className="col-span-1 text-right font-mono font-bold text-amber-200">{b.kills}</div>
                    <div className="col-span-3 flex flex-wrap items-center justify-end gap-2 text-[11px]">
                      <span className="flex items-center gap-1 text-slate-200">
                        <Coins className="h-3 w-3 text-slate-400" />
                        {b.creditsEarned.toLocaleString("ru-RU")}
                      </span>
                      <span className="flex items-center gap-1 text-amber-200">
                        <Coins className="h-3 w-3 text-amber-300" />
                        {b.goldEarned}
                      </span>
                      <span className="flex items-center gap-1 text-orange-200">
                        <Star className="h-3 w-3" />
                        {b.xpEarned}
                      </span>
                      {b.mastery > 0 && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                          {b.mastery === 4 ? "Мастер" : `${5 - b.mastery} ст.`}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  tone = "slate",
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone?: "slate" | "emerald" | "amber";
}) {
  const toneClass =
    tone === "emerald"
      ? "text-emerald-300 border-emerald-400/20 bg-emerald-500/[0.07]"
      : tone === "amber"
        ? "text-amber-200 border-amber-400/20 bg-amber-500/[0.07]"
        : "text-slate-100 border-white/10 bg-white/[0.03]";
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${toneClass}`}>
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-80">
        {icon}
        {label}
      </div>
      <div className="mt-1 text-lg font-black">{value}</div>
    </div>
  );
}
