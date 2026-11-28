"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gift,
  Info,
  Lightbulb,
  Lock,
  Snowflake,
  Swords,
} from "lucide-react";
import {
  CHARMS_NEEDED,
  CHESTS,
  EVENT_NAME,
  GLOBE_COMPENSATION_GOLD,
  GLOBE_GOLD_PRIZE,
  GLOBE_TABLE,
  LIGHTS_PER_LOSS,
  LIGHTS_PER_WIN,
  STAGES,
  rewardLabels,
} from "@/data/snowEvent";
import {
  CLASS_META,
  EVENT_TANK_ID,
  NATION_META,
  RARITY_META,
  TANKS_BY_ID,
  TIER_ROMAN,
  formatTankValue,
  getTankValue,
} from "@/data/tanks";
import NationFlag from "./NationFlag";
import TankClassIcon from "./TankClassIcon";
import { sfx } from "@/lib/sfx";

interface EventResult {
  title: string;
  lines: string[];
}

interface SnowGlobeEventProps {
  lights: number;
  globes: number;
  charms: number;
  stage: number;
  gold: number;
  freeXp: number;
  ownedTankIds: Set<string>;
  busy: boolean;
  /** Sends an event action to the server; resolves with the response payload */
  onAction: (body: Record<string, unknown>) => Promise<Record<string, any> | null>;
}

const fmt = (n: number) => n.toLocaleString("ru-RU");

export default function SnowGlobeEvent({
  lights,
  globes,
  charms,
  stage,
  gold,
  freeXp,
  ownedTankIds,
  busy,
  onAction,
}: SnowGlobeEventProps) {
  const [showTable, setShowTable] = useState(false);
  const [result, setResult] = useState<EventResult | null>(null);

  const prize = TANKS_BY_ID[EVENT_TANK_ID];
  const prizeOwned = ownedTankIds.has(EVENT_TANK_ID);
  const rm = RARITY_META[prize.rarity];
  const nextStage = STAGES.find((s) => s.n === stage + 1) ?? null;
  const claimableCount = STAGES.filter((s) => s.n > stage && lights >= s.at).length;
  const lastAt = STAGES[STAGES.length - 1].at;

  const buyChest = async (kind: "gold" | "xp", quantity: number) => {
    sfx.playClick();
    setResult(null);
    await onAction({ action: "chest", kind, quantity });
  };

  const claim = async () => {
    sfx.playClick();
    const data = await onAction({ action: "claim" });
    if (!data) return;
    const claimed = data.claimed as { n: number; labels: string[] }[];
    const notes = (data.notes as string[]) ?? [];
    setResult({
      title: `Получены награды этапов: ${claimed.map((c) => c.n).join(", ")}`,
      lines: [...claimed.flatMap((c) => c.labels), ...notes],
    });
    sfx.playTankDropFanfare(false);
  };

  const shake = async (quantity: number) => {
    sfx.playClick();
    setResult(null);
    await onAction({ action: "open", quantity });
  };

  return (
    <div className="h-full overflow-y-auto bg-[#07101c]">
      {/* ===== Hero ===== */}
      <div
        className="relative overflow-hidden border-b border-sky-300/10"
        style={{
          background:
            "radial-gradient(circle at 80% 20%, rgba(125,211,252,0.22), transparent 45%), linear-gradient(135deg, #0a1d36 0%, #123a63 48%, #09182b 100%)",
        }}
      >
        <div className="snow-layer pointer-events-none absolute inset-0 opacity-70" />
        <div className="snow-layer snow-layer-slow pointer-events-none absolute inset-0 opacity-50" />
        <div className="relative mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-sky-200/80">
              <Snowflake className="h-4 w-4" />
              Праздничный ивент
            </div>
            <h1 className="mt-1 text-3xl font-black text-white drop-shadow sm:text-4xl">{EVENT_NAME}</h1>
            <p className="mt-2 max-w-xl text-sm text-sky-100/85">
              Побеждайте в боях, собирайте огоньки и открывайте праздничные коробки. Встряхните{" "}
              <b>Снежный шар</b>: в нём золото или редкий танк, а каждая часть приближает главный приз —{" "}
              <b>{prize.name}</b>. 10 шаров = танк гарантированно!
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-amber-300/25 bg-black/30 px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
                  <Lightbulb className="h-3.5 w-3.5" />
                  Огоньки
                </div>
                <div className="mt-0.5 text-2xl font-black text-amber-200">{fmt(lights)}</div>
                <div className="text-[10px] text-slate-400">
                  {nextStage ? `до этапа ${nextStage.n}: ${Math.max(0, nextStage.at - lights)}` : "все этапы пройдены"}
                </div>
              </div>
              <div className="rounded-xl border border-sky-300/25 bg-black/30 px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
                  <Snowflake className="h-3.5 w-3.5" />
                  Снежные шары
                </div>
                <div className="mt-0.5 text-2xl font-black text-sky-100">{globes}</div>
                <div className="text-[10px] text-slate-400">готовы к открытию</div>
              </div>
              <div className="rounded-xl border border-emerald-300/25 bg-black/30 px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200/80">
                  <Gift className="h-3.5 w-3.5" />
                  Этапов
                </div>
                <div className="mt-0.5 text-2xl font-black text-emerald-200">
                  {stage}/{STAGES.length}
                </div>
                <div className="text-[10px] text-slate-400">
                  {claimableCount > 0 ? `${claimableCount} ждут получения` : "награды получены"}
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                disabled={busy || globes < 1}
                onClick={() => shake(1)}
                className="rounded-lg bg-gradient-to-b from-[#58b8f0] to-[#2b7fc2] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow hover:brightness-110 disabled:opacity-40"
              >
                Встряхнуть шар ×1
              </button>
              <button
                disabled={busy || globes < 2}
                onClick={() => shake(Math.min(globes, 10))}
                className="rounded-lg border border-sky-300/30 bg-sky-400/10 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-sky-100 hover:bg-sky-400/20 disabled:opacity-40"
              >
                Все шары ({Math.min(globes, 10)})
              </button>
              <button
                disabled={busy || claimableCount < 1}
                onClick={claim}
                className="rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow hover:brightness-110 disabled:opacity-40"
              >
                Забрать награды этапов {claimableCount > 0 ? `(${claimableCount})` : ""}
              </button>
            </div>
          </div>

          {/* Grand prize */}
          <div
            className="relative overflow-hidden rounded-2xl border p-4"
            style={{ borderColor: rm.border, background: "rgba(5,12,22,0.62)" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-200">Главный приз</span>
              <span
                className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                style={{ backgroundColor: rm.bg, color: rm.color, border: `1px solid ${rm.border}` }}
              >
                {rm.label}
              </span>
            </div>
            <div className="relative mt-2 flex h-32 items-center justify-center overflow-hidden rounded-xl">
              <NationFlag nation={prize.nation} opacity={0.3} className="absolute inset-0 h-full w-full" />
              <img
                src={prize.icon}
                alt={prize.name}
                className="relative h-28 w-48 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.9)]"
              />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <TankClassIcon tankClass={prize.tankClass} rarity={prize.rarity} size={18} />
              <span className="text-lg font-black text-white">
                {TIER_ROMAN[prize.tier]} {prize.name}
              </span>
            </div>
            <div className="text-[11px] text-slate-300">
              {NATION_META[prize.nation].name} • {CLASS_META[prize.tankClass].label} • стоимость{" "}
              {formatTankValue(getTankValue(prize))}
            </div>

            <div className="mt-3">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                <span className="text-sky-100">Части танка из шаров</span>
                <span className="text-amber-200">
                  {prizeOwned ? "Танк уже в Ангаре" : `${charms}/${CHARMS_NEEDED}`}
                </span>
              </div>
              <div className="grid grid-cols-10 gap-1">
                {Array.from({ length: CHARMS_NEEDED }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-3 rounded-sm border ${
                      i < charms || prizeOwned
                        ? "border-amber-300/70 bg-gradient-to-b from-amber-300 to-amber-500"
                        : "border-white/15 bg-white/5"
                    }`}
                  />
                ))}
              </div>
              <div className="mt-1.5 text-[10px] text-slate-400">
                Каждый Снежный шар даёт 1 часть. Собрали {CHARMS_NEEDED} — танк выдаётся гарантированно.
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* ===== Result panel ===== */}
        {result && (
          <div className="rounded-xl border border-emerald-300/30 bg-emerald-500/10 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-black text-emerald-100">{result.title}</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {result.lines.map((l, i) => (
                    <span
                      key={i}
                      className="rounded-md border border-emerald-300/25 bg-black/25 px-2 py-0.5 text-[11px] font-bold text-emerald-50"
                    >
                      {l}
                    </span>
                  ))}
                </div>
              </div>
              <button
                onClick={() => setResult(null)}
                className="rounded px-2 py-0.5 text-[11px] font-bold text-slate-300 hover:bg-white/10"
              >
                Скрыть
              </button>
            </div>
          </div>
        )}

        {/* ===== Stages ===== */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-100">
              <Lightbulb className="h-4 w-4 text-amber-200" />
              Этапы ивента
            </h2>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Swords className="h-3.5 w-3.5" />+{LIGHTS_PER_WIN} огонька за победу, +{LIGHTS_PER_LOSS} за поражение в бою с ботами
            </div>
          </div>

          <div className="mb-3 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-300 transition-all"
              style={{ width: `${Math.min(100, (lights / lastAt) * 100)}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {STAGES.map((s) => {
              const claimed = s.n <= stage;
              const reachable = !claimed && lights >= s.at;
              const labels = rewardLabels(s.reward);
              return (
                <div
                  key={s.n}
                  className={`flex flex-col justify-between rounded-xl border p-3 ${
                    claimed
                      ? "border-emerald-400/30 bg-emerald-500/10"
                      : reachable
                        ? "border-amber-300/50 bg-amber-400/10"
                        : "border-white/10 bg-white/[0.03]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-300">Этап {s.n}</span>
                      {claimed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                      ) : reachable ? (
                        <Gift className="h-4 w-4 text-amber-200" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-slate-500" />
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-xs font-black text-amber-200">
                      <Lightbulb className="h-3.5 w-3.5" />
                      {s.at}
                    </div>
                    <ul className="mt-1.5 space-y-0.5">
                      {labels.map((l, i) => (
                        <li key={i} className="text-[11px] font-semibold text-slate-100">
                          {l}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-2 text-[10px] font-bold text-slate-400">
                    {claimed ? "Получено" : reachable ? "Готово к получению" : `Ещё ${s.at - lights} огоньков`}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ===== Holiday chests ===== */}
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-100">
            <Gift className="h-4 w-4 text-sky-200" />
            Коробки с подарками
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(["gold", "xp"] as const).map((kind) => {
              const c = CHESTS[kind];
              const canBuy = (n: number) =>
                kind === "gold" ? gold >= c.price * n : freeXp >= c.price * n;
              return (
                <div
                  key={kind}
                  className={`rounded-xl border p-4 ${
                    kind === "gold" ? "border-amber-300/30 bg-amber-400/[0.06]" : "border-sky-300/30 bg-sky-400/[0.06]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-black text-white">{c.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-300">
                        Огоньки: {c.lights[0]}–{c.lights[1]} • золото {fmt(c.gold[0])}–{fmt(c.gold[1])} • серебро{" "}
                        {fmt(c.credits[0])}–{fmt(c.credits[1])}
                        {c.freeXp[1] > 0 ? ` • своб. опыт ${fmt(c.freeXp[0])}–${fmt(c.freeXp[1])}` : ""}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-sky-400/15 px-2 py-1 text-[11px] font-black text-sky-100">
                      Шар: {c.globeChancePct}%
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className={`text-sm font-black ${kind === "gold" ? "text-amber-200" : "text-orange-200"}`}>
                      {fmt(c.price)} {kind === "gold" ? "золота" : "своб. опыта"}
                    </span>
                    <div className="ml-auto flex gap-2">
                      <button
                        disabled={busy || !canBuy(1)}
                        onClick={() => buyChest(kind, 1)}
                        className="rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-40"
                      >
                        Открыть ×1
                      </button>
                      <button
                        disabled={busy || !canBuy(5)}
                        onClick={() => buyChest(kind, 5)}
                        className="rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-xs font-black text-slate-100 hover:bg-white/10 disabled:opacity-40"
                      >
                        ×5
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ===== What is inside the globe ===== */}
        <section className="rounded-xl border border-white/10 bg-white/[0.03]">
          <button
            onClick={() => setShowTable((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left"
          >
            <span className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-100">
              <Info className="h-4 w-4 text-sky-200" />
              Что в Снежном шаре
            </span>
            {showTable ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
          </button>
          {showTable && (
            <div className="border-t border-white/10 p-4">
              <p className="mb-3 text-[11px] text-slate-400">
                Если танк уже есть в Ангаре, вы получите компенсацию по его стоимости. Неиспользованные шары после
                окончания ивента компенсируются по {fmt(GLOBE_COMPENSATION_GOLD)} золота.
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex items-center justify-between rounded-lg border border-amber-300/30 bg-amber-400/10 px-3 py-2">
                  <span className="text-xs font-black text-amber-100">{fmt(GLOBE_GOLD_PRIZE.amount)} золота</span>
                  <span className="text-[11px] font-black text-amber-200">{GLOBE_GOLD_PRIZE.chance}%</span>
                </div>
                {GLOBE_TABLE.map((row) => {
                  const t = TANKS_BY_ID[row.tankId];
                  if (!t) return null;
                  const meta = RARITY_META[t.rarity];
                  return (
                    <div
                      key={row.tankId}
                      className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
                      style={{ borderColor: meta.border, backgroundColor: meta.bg }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="relative flex h-9 w-14 shrink-0 items-center justify-center overflow-hidden rounded">
                          <NationFlag nation={t.nation} opacity={0.28} className="absolute inset-0 h-full w-full" />
                          <img src={t.icon} alt={t.name} className="relative h-9 w-14 object-contain" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-black" style={{ color: meta.color }}>
                            {TIER_ROMAN[t.tier]} {t.name}
                          </div>
                          <div className="text-[10px] text-slate-300">
                            Компенсация: {formatTankValue(getTankValue(t))}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] font-black text-slate-100">
                        {row.chance}%{ownedTankIds.has(row.tankId) ? " ✓" : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
