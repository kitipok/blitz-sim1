"use client";

import React, { useEffect, useState } from "react";
import {
  Award,
  Coins,
  Crosshair,
  Loader2,
  Palette,
  Pencil,
  Shield,
  Star,
  Swords,
  Target,
  Trophy,
} from "lucide-react";
import { getProfileCosmetic } from "@/data/cosmetics";
import AvatarArt from "./AvatarArt";

export interface MedalRow {
  id: string;
  name: string;
  description: string;
  earned: number;
  tier: number;
}

export interface ProfileStats {
  battles: number;
  wins: number;
  winrate: number;
  avgDamage: number;
  bestDamage: number;
  totalKills: number;
  masterBattles: number;
  masterTanks: number;
  totalMedals: number;
  medals: MedalRow[];
}

interface ProfileViewProps {
  nickname: string;
  profileBgId: string;
  avatarId: string;
  onOpenBackgrounds: () => void;
  onRename: (name: string) => Promise<boolean>;
}

const MEDAL_TONE: Record<number, { ring: string; bg: string; text: string }> = {
  1: { ring: "rgba(148,163,184,0.4)", bg: "rgba(148,163,184,0.08)", text: "#cbd5e1" },
  2: { ring: "rgba(72,187,120,0.45)", bg: "rgba(72,187,120,0.1)", text: "#68d391" },
  3: { ring: "rgba(159,122,234,0.45)", bg: "rgba(159,122,234,0.1)", text: "#b794f4" },
  4: { ring: "rgba(237,137,54,0.5)", bg: "rgba(237,137,54,0.12)", text: "#f0b34a" },
};

function MedalIcon({ tier }: { tier: number }) {
  if (tier === 4) return <Award className="h-6 w-6" />;
  if (tier === 3) return <Trophy className="h-6 w-6" />;
  if (tier === 2) return <Star className="h-6 w-6" />;
  return <Shield className="h-6 w-6" />;
}

export default function ProfileView({
  nickname,
  profileBgId,
  avatarId,
  onOpenBackgrounds,
  onRename,
}: ProfileViewProps) {
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(nickname);
  const bg = getProfileCosmetic(profileBgId);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/profile/stats")
      .then((r) => {
        if (!r.ok) throw new Error("bad");
        return r.json();
      })
      .then((data: ProfileStats) => {
        if (!cancelled) setStats(data);
      })
      .catch(() => {
        if (!cancelled) setError("Не удалось загрузить статистику профиля");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const cards = stats
    ? [
        { label: "Боёв", value: String(stats.battles), icon: <Swords className="h-4 w-4" />, tone: "slate" as const },
        {
          label: "Процент побед",
          value: `${stats.winrate}%`,
          icon: <Trophy className="h-4 w-4" />,
          tone: "emerald" as const,
          hint: `${stats.wins} побед`,
        },
        {
          label: "Средний урон",
          value: stats.avgDamage.toLocaleString("ru-RU"),
          icon: <Crosshair className="h-4 w-4" />,
          tone: "amber" as const,
          hint: `рекорд ${stats.bestDamage.toLocaleString("ru-RU")}`,
        },
        {
          label: "Мастеров",
          value: String(stats.masterBattles),
          icon: <Award className="h-4 w-4" />,
          tone: "amber" as const,
          hint: "боёв со знаком «Мастер»",
        },
        {
          label: "Танков на Мастере",
          value: String(stats.masterTanks),
          icon: <Star className="h-4 w-4" />,
          tone: "amber" as const,
        },
        {
          label: "Всего медалей",
          value: String(stats.totalMedals),
          icon: <Shield className="h-4 w-4" />,
          tone: "emerald" as const,
        },
      ]
    : [];

  const earnedMedals = stats ? stats.medals.filter((m) => m.earned > 0) : [];
  const missingMedals = stats ? stats.medals.filter((m) => m.earned === 0) : [];

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Full-tab background: visible everywhere, only lightly darkened */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: bg.image ? `url(${bg.image})` : bg.gradient,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/10 to-black/45" />

      <div className="relative z-10 h-full overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-4 px-4 py-5 sm:px-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 px-4 py-3 backdrop-blur-[2px]">
            <div className="flex items-center gap-3.5">
              <AvatarArt avatarId={avatarId} size={58} />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
                  Личное дело командира
                </div>
                {editing ? (
                  <div className="mt-0.5 flex items-center gap-2">
                    <input
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="rounded-lg border border-white/20 bg-black/60 px-3 py-1 text-xl font-black text-white outline-none"
                    />
                    <button
                      onClick={async () => {
                        const ok = await onRename(nameInput);
                        if (ok) setEditing(false);
                      }}
                      className="rounded-lg bg-white/20 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Сохранить
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <h2 className="text-2xl font-black text-white drop-shadow">{nickname}</h2>
                    <button
                      onClick={() => setEditing(true)}
                      className="flex items-center gap-1 text-[11px] font-bold text-sky-200 hover:underline"
                    >
                      <Pencil className="h-3 w-3" />
                      Ник
                    </button>
                  </div>
                )}
                <div className="mt-0.5 text-[11px] text-slate-300">Фон профиля: {bg.name}</div>
              </div>
            </div>

            <button
              onClick={onOpenBackgrounds}
              className="flex items-center gap-2 rounded-lg border border-white/15 bg-black/40 px-3.5 py-2 text-xs font-bold text-slate-100 hover:bg-black/60"
            >
              <Palette className="h-4 w-4 text-amber-200" />
              Игровые фоны и аватары
            </button>
          </div>

          {error && (
            <div className="rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-3 text-xs font-bold text-red-100 backdrop-blur-[2px]">
              {error}
            </div>
          )}

          {!stats && !error ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/35 py-10 text-xs text-slate-200 backdrop-blur-[2px]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Загружаем статистику...
            </div>
          ) : (
            stats && (
              <>
                {/* Stat cards */}
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-6">
                  {cards.map((c) => (
                    <div
                      key={c.label}
                      className={`rounded-xl border bg-black/35 px-3 py-2.5 backdrop-blur-[2px] ${
                        c.tone === "emerald"
                          ? "border-emerald-400/25"
                          : c.tone === "amber"
                            ? "border-amber-400/25"
                            : "border-white/12"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                        {c.icon}
                        {c.label}
                      </div>
                      <div
                        className={`mt-0.5 text-2xl font-black ${
                          c.tone === "emerald"
                            ? "text-emerald-300"
                            : c.tone === "amber"
                              ? "text-amber-200"
                              : "text-white"
                        }`}
                      >
                        {c.value}
                      </div>
                      {c.hint && <div className="mt-0.5 text-[10px] text-slate-400">{c.hint}</div>}
                    </div>
                  ))}
                </div>

                {/* Earned medals */}
                <section className="rounded-xl border border-white/10 bg-black/35 p-4 backdrop-blur-[2px]">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-100">
                      <Award className="h-4 w-4 text-amber-200" />
                      Медали
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      Получено {earnedMedals.length} из {stats.medals.length} • всего {stats.totalMedals} шт.
                    </span>
                  </div>

                  {earnedMedals.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-white/15 bg-black/25 px-4 py-6 text-center text-xs text-slate-300">
                      Медалей пока нет. Сыграйте бой против ботов — знаки классности и боевые медали появятся здесь.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                      {earnedMedals.map((m) => {
                        const tone = MEDAL_TONE[m.tier] ?? MEDAL_TONE[1];
                        return (
                          <div
                            key={m.id}
                            className="flex items-center gap-3 rounded-lg border px-3 py-2.5"
                            style={{ borderColor: tone.ring, backgroundColor: tone.bg }}
                          >
                            <div
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border"
                              style={{ borderColor: tone.ring, color: tone.text, backgroundColor: "rgba(0,0,0,0.35)" }}
                            >
                              <MedalIcon tier={m.tier} />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-black" style={{ color: tone.text }}>
                                {m.name}
                              </div>
                              <div className="truncate text-[10px] text-slate-400">{m.description}</div>
                              <div className="mt-0.5 text-[10px] font-bold text-slate-200">×{m.earned}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {missingMedals.length > 0 && (
                    <div className="mt-4 border-t border-white/10 pt-3">
                      <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Ещё не получены
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {missingMedals.map((m) => (
                          <span
                            key={m.id}
                            title={m.description}
                            className="rounded-md border border-white/10 bg-black/30 px-2 py-1 text-[10px] font-bold text-slate-400"
                          >
                            {m.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* Bottom row: valuable rewards summary */}
                <section className="rounded-xl border border-white/10 bg-black/35 p-4 backdrop-blur-[2px]">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-100">
                    <Coins className="h-4 w-4 text-amber-200" />
                    Итоги боёв
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <MiniStat label="Урон суммарно" value={(stats.avgDamage * stats.battles).toLocaleString("ru-RU")} icon={<Target className="h-3.5 w-3.5" />} />
                    <MiniStat label="Фрагов всего" value={String(stats.totalKills)} icon={<Crosshair className="h-3.5 w-3.5" />} />
                    <MiniStat label="Побед" value={String(stats.wins)} icon={<Trophy className="h-3.5 w-3.5" />} />
                    <MiniStat label="Медалей" value={String(stats.totalMedals)} icon={<Shield className="h-3.5 w-3.5" />} />
                  </div>
                </section>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-white/10 bg-black/30 px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {icon}
        {label}
      </div>
      <div className="mt-0.5 text-lg font-black text-slate-100">{value}</div>
    </div>
  );
}
