"use client";

import React from "react";
import { X, CheckCircle2, Palette, Lock, Image as ImageIcon, User } from "lucide-react";
import {
  AVATARS,
  COSMETIC_RARITY_META,
  Cosmetic,
  HANGAR_BACKGROUNDS,
  PROFILE_BACKGROUNDS,
} from "@/data/cosmetics";
import AvatarArt from "./AvatarArt";

interface GameBackgroundsModalProps {
  hangarBgId: string;
  profileBgId: string;
  avatarId: string;
  unlockedIds: string[];
  onSelect: (action: "set_hangar_bg" | "set_profile_bg" | "set_avatar", value: string) => void;
  onLockedClick: () => void;
  onClose: () => void;
}

const KIND_LABEL: Record<Cosmetic["kind"], string> = {
  hangar: "фон ангара",
  profile: "фон профиля",
  avatar: "аватар",
};

function Card({
  item,
  active,
  unlocked,
  onSelect,
  onLockedClick,
}: {
  item: Cosmetic;
  active: boolean;
  unlocked: boolean;
  onSelect: () => void;
  onLockedClick: () => void;
}) {
  const rm = COSMETIC_RARITY_META[item.rarity];
  const isAvatar = item.kind === "avatar";

  return (
    <button
      onClick={() => (unlocked ? onSelect() : onLockedClick())}
      title={
        unlocked
          ? item.name
          : `${item.name} — закрыт. Открывается из контейнера «Игровые фоны и аватары»`
      }
      className={`group relative overflow-hidden rounded-lg border text-left transition ${
        active ? "border-amber-400/80 ring-1 ring-amber-400/40" : "border-white/10 hover:border-white/35"
      }`}
      style={{ backgroundColor: rm.bg }}
    >
      {isAvatar ? (
        <div className="relative flex aspect-square items-center justify-center">
          {item.image ? (
            <img
              src={item.image}
              alt={item.name}
              className="h-[74%] w-[74%] rounded-full object-cover"
              style={{ filter: unlocked ? undefined : "grayscale(0.9) brightness(0.45)" }}
            />
          ) : (
            <AvatarArt avatarId={item.id} size={74} locked={!unlocked} />
          )}
        </div>
      ) : (
        <div className="relative aspect-video">
          <div
            className="absolute inset-0 bg-cover bg-center transition group-hover:scale-[1.03]"
            style={{
              backgroundImage: item.image ? `url(${item.image})` : item.gradient,
              filter: unlocked ? undefined : "grayscale(0.85) brightness(0.45)",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
        </div>
      )}

      <div className={`absolute inset-x-0 bottom-0 px-2 py-1.5 ${isAvatar ? "bg-black/70" : ""}`}>
        <div className="truncate text-[11px] font-bold text-white">{item.name}</div>
        <div className="truncate text-[9px] font-bold uppercase" style={{ color: rm.color }}>
          {rm.label}
        </div>
      </div>

      {active && (
        <span className="absolute right-1 top-1 flex items-center gap-0.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
          <CheckCircle2 className="h-2.5 w-2.5" /> выбрано
        </span>
      )}
      {!unlocked && !active && (
        <span className="absolute right-1 top-1 flex items-center gap-0.5 rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
          <Lock className="h-2.5 w-2.5" /> {item.value} зол.
        </span>
      )}
    </button>
  );
}

export default function GameBackgroundsModal({
  hangarBgId,
  profileBgId,
  avatarId,
  unlockedIds,
  onSelect,
  onLockedClick,
  onClose,
}: GameBackgroundsModalProps) {
  const unlocked = new Set(unlockedIds);
  const total = HANGAR_BACKGROUNDS.length + PROFILE_BACKGROUNDS.length + AVATARS.length;
  const owned = [...unlocked].filter((id) =>
    [...HANGAR_BACKGROUNDS, ...PROFILE_BACKGROUNDS, ...AVATARS].some((c) => c.id === id)
  ).length;

  const sections: {
    title: string;
    hint: string;
    icon: React.ReactNode;
    items: Cosmetic[];
    activeId: string;
    action: "set_hangar_bg" | "set_profile_bg" | "set_avatar";
    columns: string;
  }[] = [
    {
      title: "Аватары командира",
      hint: "Показывается в шапке игры и в профиле",
      icon: <User className="h-4 w-4 text-slate-300" />,
      items: AVATARS,
      activeId: avatarId,
      action: "set_avatar",
      columns: "grid-cols-3 sm:grid-cols-5 md:grid-cols-6",
    },
    {
      title: "Фоны ангара",
      hint: "Сцена за танком в Ангаре",
      icon: <ImageIcon className="h-4 w-4 text-slate-300" />,
      items: HANGAR_BACKGROUNDS,
      activeId: hangarBgId,
      action: "set_hangar_bg",
      columns: "grid-cols-2 md:grid-cols-3",
    },
    {
      title: "Фоны профиля",
      hint: "Фон всей вкладки «Профиль»",
      icon: <Palette className="h-4 w-4 text-slate-300" />,
      items: PROFILE_BACKGROUNDS,
      activeId: profileBgId,
      action: "set_profile_bg",
      columns: "grid-cols-2 md:grid-cols-3",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0f141b] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Palette className="h-5 w-5 text-amber-200" />
            <div>
              <h3 className="text-base font-black text-white">Игровые фоны и аватары</h3>
              <p className="text-[11px] text-slate-400">
                Открыто {owned} из {total}. Закрытые предметы выпадают только из контейнера «Игровые фоны и аватары»
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto p-5">
          {sections.map((sec) => (
            <section key={sec.title}>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-200">
                  {sec.icon}
                  {sec.title}
                </h4>
                <span className="text-[11px] text-slate-500">{sec.hint}</span>
              </div>
              <div className={`grid gap-2.5 ${sec.columns}`}>
                {sec.items.map((item) => (
                  <Card
                    key={item.id}
                    item={item}
                    active={item.id === sec.activeId}
                    unlocked={unlocked.has(item.id)}
                    onSelect={() => onSelect(sec.action, item.id)}
                    onLockedClick={onLockedClick}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
