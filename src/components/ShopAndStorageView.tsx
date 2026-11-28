"use client";

import React, { useState } from "react";
import {
  CONTAINERS,
  CONTAINERS_BY_ID,
  CONTAINER_CATEGORIES,
  ContainerCategory,
  ContainerDef,
  getTankPoolObjects,
} from "@/data/containers";
import {
  CLASS_META,
  NATION_META,
  RARITY_META,
  TANKS,
  TANKS_BY_ID,
  TIER_ROMAN,
  getTankValue,
  formatTankValue,
} from "@/data/tanks";
import { SHOP_GOLD_TANKS, SPECIAL_BUNDLES } from "@/data/shopOffers";
import CrateArtwork from "./CrateArtwork";
import TankClassIcon from "./TankClassIcon";
import NationFlag from "./NationFlag";
import AvatarArt from "./AvatarArt";
import DonationOffers from "./DonationOffers";
import { COSMETICS_BY_ID, COSMETIC_RARITY_META } from "@/data/cosmetics";
import { sfx } from "@/lib/sfx";
import {
  Coins,
  Gem,
  Eye,
  X,
  CheckCircle2,
  ShoppingBag,
  Shield,
  Flame,
  Lock,
  Archive,
} from "lucide-react";

export type ShopSection = "shop" | "buy_tanks" | "deals";

interface ShopProps {
  initialExclusive?: boolean;
  section: ShopSection;
  onSectionChange: (s: ShopSection) => void;
  gold: number;
  credits: number;
  goldCharms: number;
  pityMystery1: number;
  ownedTankIds: Set<string>;
  purchasedBundleIds: string[];
  unlockedCosmeticIds: string[];
  storageTotalCount: number;
  onOpenStorageModal: () => void;
  onBuyAndOpen: (containerId: string, quantity: number) => void;
  onBuyTank: (tankId: string, action: "buy" | "buy_gold") => void;
  onBuyBundle: (bundleId: string) => void;
  paymentConfigured: boolean;
  onStateUpdate?: (newState: any) => void;
  busy: boolean;
}

export default function ShopAndStorageView({
  initialExclusive = false,
  section,
  onSectionChange,
  gold,
  credits,
  goldCharms,
  pityMystery1,
  ownedTankIds,
  purchasedBundleIds,
  unlockedCosmeticIds,
  storageTotalCount,
  onOpenStorageModal,
  onBuyAndOpen,
  onBuyTank,
  onBuyBundle,
  paymentConfigured,
  onStateUpdate,
  busy,
}: ShopProps) {
  const [category, setCategory] = useState<"all" | ContainerCategory>("all");
  const [inspectContainer, setInspectContainer] = useState<ContainerDef | null>(null);
  const [tankCurrencyTab, setTankCurrencyTab] = useState<"gold" | "credits">("gold");

  const shopContainers = CONTAINERS.filter((c) => !c.hidden);
  const visibleContainers =
    category === "all"
      ? shopContainers
      : shopContainers.filter((c) => c.category === category);

  const researchableTanks = TANKS.filter((t) => t.rarity === "researchable").sort(
    (a, b) => b.tier - a.tier
  );

  const availableDealsCount = SPECIAL_BUNDLES.filter(
    (b) => !purchasedBundleIds.includes(b.id)
  ).length;

  const sections: {
    id: ShopSection;
    title: string;
    desc: string;
    icon: React.ReactNode;
    badge?: string;
  }[] = [
    {
      id: "shop",
      title: "Контейнеры",
      desc: "Мистические, Чёрный ящик I, Мега и Собери их все",
      icon: <ShoppingBag className="h-5 w-5" />,
    },
    {
      id: "buy_tanks",
      title: "Купить технику",
      desc: "Топовые десятки и восьмёрки за золото и серебро",
      icon: <Shield className="h-5 w-5" />,
    },
    {
      id: "deals",
      title: "Акции",
      desc: "Ограниченные наборы (1 раз на аккаунт) с огромной выгодой",
      icon: <Flame className="h-5 w-5" />,
      badge: availableDealsCount > 0 ? `${availableDealsCount}` : undefined,
    },
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#0a0d12]">
      {/* ===== Clean 3-tab section switcher ===== */}
      <div className="border-b border-white/10 bg-[#0d1117] px-4 py-3 sm:px-6">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {sections.map((s) => {
            const active = section === s.id;
            return (
              <button
                key={s.id}
                onClick={() => {
                  sfx.playClick();
                  onSectionChange(s.id);
                }}
                className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 text-left transition ${
                  active
                    ? "border-amber-400/50 bg-amber-500/10"
                    : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    active ? "bg-amber-500/20 text-amber-200" : "bg-white/5 text-slate-300"
                  }`}
                >
                  {s.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-black ${
                        active ? "text-amber-100" : "text-slate-100"
                      }`}
                    >
                      {s.title}
                    </span>
                    {s.badge && (
                      <span className="rounded-full bg-orange-500/25 px-2 py-0.5 text-[10px] font-black text-orange-200">
                        {s.badge}
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[11px] text-slate-400">{s.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Compact toolbar for Containers tab */}
        {section === "shop" && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-400">Категория:</span>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as "all" | ContainerCategory)
                }
                className="rounded-lg border border-white/15 bg-[#121821] px-3 py-1.5 text-xs font-bold text-slate-100 outline-none"
              >
                <option value="all">Все контейнеры ({shopContainers.length})</option>
                {(Object.keys(CONTAINER_CATEGORIES) as ContainerCategory[]).map(
                  (cat) => (
                    <option key={cat} value={cat}>
                      {CONTAINER_CATEGORIES[cat].label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 rounded-md border border-amber-400/20 bg-amber-500/10 px-2.5 py-1 text-amber-200">
                <Coins className="h-3.5 w-3.5" />
                Талисманы {goldCharms}/7
              </div>
              <div className="flex items-center gap-1.5 rounded-md border border-purple-400/20 bg-purple-500/10 px-2.5 py-1 text-purple-200">
                <Gem className="h-3.5 w-3.5" />
                Мистический I → II: {pityMystery1}/10
              </div>
              {storageTotalCount > 0 && (
                <button
                  onClick={() => {
                    sfx.playClick();
                    onOpenStorageModal();
                  }}
                  className="flex items-center gap-1.5 rounded-md border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 font-bold text-sky-200 hover:bg-sky-500/25"
                >
                  <Archive className="h-3.5 w-3.5" />
                  Склад ({storageTotalCount})
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ===== Content ===== */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {/* ==================== 1. CONTAINERS ==================== */}
        {section === "shop" && (
          <div className="mx-auto max-w-7xl">
            <DonationOffers
              initialExclusive={initialExclusive}
              configured={paymentConfigured}
              busy={busy}
              onStateUpdate={onStateUpdate}
            />
            <div className="mb-3 flex items-center gap-2">
              <h2 className="text-lg font-black text-white">Контейнеры</h2>
              <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-bold text-slate-400">за игровую валюту</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleContainers.map((c) => {
                const canAfford1 =
                  c.currency === "gold" ? gold >= c.price : credits >= c.price;
                const priceX5 = Math.round(c.price * 5 * 0.9);
                const canAfford5 =
                  c.currency === "gold" ? gold >= priceX5 : credits >= priceX5;
                const nextChain = c.chainNext
                  ? CONTAINERS_BY_ID[c.chainNext]
                  : null;

                return (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#10151c] p-3.5 transition hover:border-white/25"
                  >
                    <div>
                      <div
                        className="cursor-pointer"
                        onClick={() => {
                          sfx.playClick();
                          setInspectContainer(c);
                        }}
                        title="Нажмите, чтобы посмотреть содержимое"
                      >
                        <CrateArtwork container={c} />
                      </div>
                      <div className="mt-3 flex items-start justify-between gap-2">
                        <h3 className="text-sm font-black leading-snug text-white">
                          {c.name}
                        </h3>
                        <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                          {c.tankChancePct > 0
                            ? `Танк ${c.tankChancePct}%`
                            : c.chainChancePct
                              ? `Ящик II ${c.chainChancePct}%`
                              : "Образ 100%"}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] font-semibold text-amber-200/85">
                        {c.subtitle}
                      </p>
                      <p className="mt-1.5 line-clamp-2 text-[11px] text-slate-400">
                        {c.description}
                      </p>
                      {c.certChancePct ? (
                        <p className="mt-1.5 rounded-md bg-purple-500/10 px-2 py-1 text-[10px] font-bold text-purple-200">
                          Гарантия II: {pityMystery1}/10 • сертификат {c.certChancePct}%
                        </p>
                      ) : nextChain && c.chainChancePct ? (
                        <p className="mt-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-200">
                          100% Золото + {c.chainChancePct}% шанс на {nextChain.name}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-3.5 space-y-2 border-t border-white/10 pt-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-sm font-black ${
                              c.currency === "gold"
                                ? "text-amber-300"
                                : "text-slate-200"
                            }`}
                          >
                            {c.price.toLocaleString("ru-RU")}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-400">
                            {c.currency === "gold" ? "золота" : "серебра"}
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            sfx.playClick();
                            setInspectContainer(c);
                          }}
                          className="flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold text-sky-300 hover:bg-white/5"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Состав
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button
                          disabled={busy || !canAfford1}
                          onClick={() => onBuyAndOpen(c.id, 1)}
                          className="col-span-2 rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] py-2 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-40"
                        >
                          Открыть ×1
                        </button>
                        <button
                          disabled={busy || !canAfford5}
                          onClick={() => onBuyAndOpen(c.id, 5)}
                          title={`Открыть 5 шт. со скидкой 10% (${priceX5.toLocaleString("ru-RU")})`}
                          className="rounded-lg border border-amber-400/30 bg-amber-500/10 py-2 text-xs font-black text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
                        >
                          ×5 −10%
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== 2. BUY TANKS ==================== */}
        {section === "buy_tanks" && (
          <div className="mx-auto max-w-7xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-white">
                  {tankCurrencyTab === "gold"
                    ? "Премиум и Коллекционная техника за золото (VIII и X уровни)"
                    : "Исследуемая техника за серебро"}
                </h2>
                <p className="text-xs text-slate-400">
                  {tankCurrencyTab === "gold"
                    ? "Лучшие коллекционные десятки и премиум-восьмёрки напрямую в ваш Ангар без рулетки."
                    : "Классические машины веток развития V–X уровня за серебро."}
                </p>
              </div>
              <div className="flex rounded-lg border border-white/10 bg-[#0d1117] p-1">
                <button
                  onClick={() => {
                    sfx.playClick();
                    setTankCurrencyTab("gold");
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-black transition ${
                    tankCurrencyTab === "gold"
                      ? "bg-amber-500/20 text-amber-200"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  За золото (VIII–X)
                </button>
                <button
                  onClick={() => {
                    sfx.playClick();
                    setTankCurrencyTab("credits");
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-black transition ${
                    tankCurrencyTab === "credits"
                      ? "bg-white/15 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  За серебро
                </button>
              </div>
            </div>

            {tankCurrencyTab === "gold" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {SHOP_GOLD_TANKS.map((offer) => {
                  const tank = TANKS_BY_ID[offer.tankId];
                  if (!tank) return null;
                  const rm = RARITY_META[tank.rarity];
                  const owned = ownedTankIds.has(tank.id);
                  return (
                    <div
                      key={tank.id}
                      className="flex flex-col justify-between rounded-xl border p-4 transition hover:brightness-105"
                      style={{
                        backgroundColor: "#101620",
                        borderColor: rm.border,
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span
                            className="rounded px-2 py-0.5 text-[10px] font-black uppercase"
                            style={{
                              backgroundColor: rm.bg,
                              color: rm.color,
                            }}
                          >
                            {rm.label}
                          </span>
                          {offer.tag && (
                            <span className="rounded bg-amber-400/15 px-2 py-0.5 text-[10px] font-black text-amber-200">
                              {offer.tag}
                            </span>
                          )}
                        </div>

                        <div className="relative my-2.5 flex h-28 items-center justify-center overflow-hidden rounded-lg">
                          <NationFlag
                            nation={tank.nation}
                            opacity={0.3}
                            className="pointer-events-none absolute inset-x-2 inset-y-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)] rounded"
                          />
                          <img
                            src={tank.icon}
                            alt={tank.name}
                            className="relative h-24 w-44 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.9)]"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <TankClassIcon
                            tankClass={tank.tankClass}
                            rarity={tank.rarity}
                            size={17}
                          />
                          <span
                            className="text-base font-black"
                            style={{ color: rm.color }}
                          >
                            {TIER_ROMAN[tank.tier]} {tank.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {NATION_META[tank.nation].name} •{" "}
                          {CLASS_META[tank.tankClass].label} • урон{" "}
                          {tank.stats.clipSize
                            ? `${tank.stats.alpha}×${tank.stats.clipSize}`
                            : tank.stats.alpha}
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[11px] text-slate-300/90">
                          {tank.description}
                        </p>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-3">
                        {owned ? (
                          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" />В вашем Ангаре
                          </span>
                        ) : (
                          <>
                            <div>
                              {offer.oldPriceGold && (
                                <div className="text-[10px] text-slate-500 line-through">
                                  {offer.oldPriceGold.toLocaleString("ru-RU")}
                                </div>
                              )}
                              <div className="flex items-center gap-1 text-sm font-black text-amber-300">
                                <Coins className="h-3.5 w-3.5" />
                                {offer.priceGold.toLocaleString("ru-RU")}
                              </div>
                            </div>
                            <button
                              disabled={busy || gold < offer.priceGold}
                              onClick={() => onBuyTank(tank.id, "buy_gold")}
                              className="rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-4 py-2 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-40"
                            >
                              Купить
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {researchableTanks.map((tank) => {
                  const owned = ownedTankIds.has(tank.id);
                  const price = tank.buyPriceCredits || 1500000;
                  return (
                    <div
                      key={tank.id}
                      className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#10151c] p-3.5"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-400">
                            {NATION_META[tank.nation].name}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <TankClassIcon
                              tankClass={tank.tankClass}
                              rarity={tank.rarity}
                              size={16}
                            />
                            <span className="text-xs font-black text-slate-200">
                              {TIER_ROMAN[tank.tier]}
                            </span>
                          </div>
                        </div>
                        <div className="relative my-2 flex h-24 items-center justify-center overflow-hidden rounded-md">
                          <NationFlag
                            nation={tank.nation}
                            opacity={0.26}
                            className="pointer-events-none absolute inset-x-2 inset-y-3 h-[calc(100%-1.5rem)] w-[calc(100%-1rem)] rounded"
                          />
                          <img
                            src={tank.icon}
                            alt={tank.name}
                            className="relative h-24 w-40 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
                          />
                        </div>
                        <h3 className="text-base font-black text-white">
                          {tank.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                          {tank.description}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
                        {owned ? (
                          <span className="flex items-center gap-1 text-xs font-bold text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" />В Ангаре
                          </span>
                        ) : (
                          <>
                            <span className="text-xs font-black text-slate-200">
                              {price.toLocaleString("ru-RU")} серебра
                            </span>
                            <button
                              disabled={busy || credits < price}
                              onClick={() => onBuyTank(tank.id, "buy")}
                              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-black text-white hover:bg-emerald-500 disabled:opacity-40"
                            >
                              Купить
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== 3. SPECIAL ONE-TIME DEALS ==================== */}
        {section === "deals" && (
          <div className="mx-auto max-w-6xl space-y-5">
            <div>
              <h2 className="text-lg font-black text-white">
                Лимитированные акции командира
              </h2>
              <p className="text-xs text-slate-400">
                Сверхвыгодные наборы с лимитом <b>1 покупка на аккаунт</b>. Вложенные контейнеры открываются сразу!
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {SPECIAL_BUNDLES.map((bundle) => {
                const bought = purchasedBundleIds.includes(bundle.id);
                const canAfford =
                  bundle.currency === "gold"
                    ? gold >= bundle.price
                    : credits >= bundle.price;
                const heroTank = bundle.rewards.tankId
                  ? TANKS_BY_ID[bundle.rewards.tankId]
                  : null;
                const firstCrate = bundle.rewards.containers?.[0]
                  ? CONTAINERS_BY_ID[bundle.rewards.containers[0].id]
                  : null;

                return (
                  <div
                    key={bundle.id}
                    className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-5 transition ${
                      bought ? "opacity-55" : ""
                    }`}
                    style={{
                      background: `radial-gradient(circle at 88% 18%, ${bundle.accent}22, transparent 52%), #101620`,
                      borderColor: bought
                        ? "rgba(255,255,255,0.1)"
                        : `${bundle.accent}66`,
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="rounded-md px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider"
                          style={{
                            backgroundColor: `${bundle.accent}26`,
                            color: bundle.accent,
                            border: `1px solid ${bundle.accent}55`,
                          }}
                        >
                          {bundle.badge}
                        </span>
                        <span className="text-[11px] font-bold text-slate-400">
                          {bought ? "Лимит исчерпан (1/1)" : "Доступно: 1 раз"}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-4">
                        <div className="relative flex h-24 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/35">
                          {heroTank ? (
                            <>
                              <NationFlag
                                nation={heroTank.nation}
                                opacity={0.3}
                                className="absolute inset-0 h-full w-full"
                              />
                              <img
                                src={heroTank.icon}
                                alt={heroTank.name}
                                className="relative h-20 w-28 object-contain drop-shadow"
                              />
                            </>
                          ) : firstCrate?.icon ? (
                            <img
                              src={firstCrate.icon}
                              alt={firstCrate.name}
                              className="h-20 w-24 object-contain drop-shadow"
                            />
                          ) : (
                            <img
                              src="/containers/snow-globe.png"
                              alt={bundle.title}
                              className="h-20 w-24 object-contain drop-shadow"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-black text-white">
                            {bundle.title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-300">
                            {bundle.subtitle}
                          </p>
                        </div>
                      </div>

                      {/* Contents pills */}
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {heroTank && (
                          <span className="rounded-md border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-black text-sky-100">
                            Танк {TIER_ROMAN[heroTank.tier]} {heroTank.name}
                          </span>
                        )}
                        {bundle.rewards.gold ? (
                          <span className="rounded-md border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-black text-amber-200">
                            +{bundle.rewards.gold.toLocaleString("ru-RU")} золота
                          </span>
                        ) : null}
                        {bundle.rewards.credits ? (
                          <span className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-slate-200">
                            +{bundle.rewards.credits.toLocaleString("ru-RU")} серебра
                          </span>
                        ) : null}
                        {bundle.rewards.freeXp ? (
                          <span className="rounded-md border border-orange-400/30 bg-orange-500/10 px-2.5 py-1 text-[11px] font-bold text-orange-200">
                            +{bundle.rewards.freeXp.toLocaleString("ru-RU")} своб. опыта
                          </span>
                        ) : null}
                        {bundle.rewards.mysteryCerts ? (
                          <span className="rounded-md border border-teal-300/40 bg-teal-400/15 px-2.5 py-1 text-[11px] font-black text-teal-100">
                            Мистический сертификат ×{bundle.rewards.mysteryCerts}
                          </span>
                        ) : null}
                        {bundle.rewards.snowGlobes ? (
                          <span className="rounded-md border border-sky-300/45 bg-sky-400/15 px-2.5 py-1 text-[11px] font-black text-sky-100">
                            Снежный шар ×{bundle.rewards.snowGlobes}
                          </span>
                        ) : null}
                        {bundle.rewards.eventLights ? (
                          <span className="rounded-md border border-amber-300/35 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold text-amber-100">
                            +{bundle.rewards.eventLights} огоньков
                          </span>
                        ) : null}
                        {bundle.rewards.containers?.map((c) => (
                          <span
                            key={c.id}
                            className="rounded-md border border-purple-400/35 bg-purple-500/15 px-2.5 py-1 text-[11px] font-bold text-purple-100"
                          >
                            {CONTAINERS_BY_ID[c.id]?.name ?? c.id} ×{c.qty}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3.5">
                      <div>
                        <div className="text-[11px] text-slate-500 line-through">
                          {bundle.oldPrice.toLocaleString("ru-RU")}{" "}
                          {bundle.currency === "gold" ? "золота" : "серебра"}
                        </div>
                        <div
                          className={`text-lg font-black ${
                            bundle.currency === "gold"
                              ? "text-amber-300"
                              : "text-slate-100"
                          }`}
                        >
                          {bundle.price.toLocaleString("ru-RU")}{" "}
                          <span className="text-xs font-bold text-slate-400">
                            {bundle.currency === "gold" ? "золота" : "серебра"}
                          </span>
                        </div>
                      </div>

                      {bought ? (
                        <span className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-black uppercase text-slate-400">
                          <Lock className="h-3.5 w-3.5" />
                          Куплено
                        </span>
                      ) : (
                        <button
                          disabled={busy || !canAfford}
                          onClick={() => onBuyBundle(bundle.id)}
                          className="rounded-xl bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow hover:brightness-110 disabled:opacity-40"
                        >
                          Забрать набор
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ===== Inspect container modal ===== */}
      {inspectContainer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0f141b] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <h3 className="text-base font-black text-white">
                  {inspectContainer.name}
                </h3>
                <p className="text-xs text-slate-400">
                  {inspectContainer.cosmeticPool ? (
                    <>
                      Гарантированно новый образ (фон или аватар) • Золото:{" "}
                      {inspectContainer.guaranteedGoldRange[0]}–
                      {inspectContainer.guaranteedGoldRange[1]}
                    </>
                  ) : inspectContainer.tankPool.length === 0 &&
                    inspectContainer.chainNext ? (
                    <>
                      Гарантированное золото + шанс выбить следующий Чёрный ящик
                    </>
                  ) : (
                    <>
                      Шанс техники:{" "}
                      <span className="font-bold text-amber-200">
                        {inspectContainer.tankChancePct}%
                      </span>{" "}
                      • Золото: {inspectContainer.guaranteedGoldRange[0]}–
                      {inspectContainer.guaranteedGoldRange[1]} • Повтор = полная
                      компенсация
                    </>
                  )}
                </p>
                {inspectContainer.certChancePct ? (
                  <p className="mt-0.5 text-[11px] font-bold text-teal-200">
                    Мистический сертификат: {inspectContainer.certChancePct}% (случайная премиум/коллекционная машина V–X)
                  </p>
                ) : null}
              </div>
              <button
                onClick={() => setInspectContainer(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Guaranteed Gold & Chain Box display (especially clear for Black Box I!) */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {inspectContainer.guaranteedGoldRange[1] > 0 && (
                  <div className="flex items-center justify-between rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
                    <div className="flex items-center gap-2.5">
                      <Coins className="h-6 w-6 text-amber-300" />
                      <div>
                        <div className="text-xs font-black text-amber-100">
                          {inspectContainer.guaranteedGoldRange[0].toLocaleString("ru-RU")}–
                          {inspectContainer.guaranteedGoldRange[1].toLocaleString("ru-RU")} золота
                        </div>
                        <div className="text-[10px] text-amber-200/80">
                          Гарантированная награда
                        </div>
                      </div>
                    </div>
                    <span className="rounded bg-amber-400/20 px-2 py-0.5 text-xs font-black text-amber-200">
                      100%
                    </span>
                  </div>
                )}

                {inspectContainer.chainNext &&
                  CONTAINERS_BY_ID[inspectContainer.chainNext] && (
                    <div className="flex items-center justify-between rounded-xl border border-purple-400/35 bg-purple-500/10 p-3">
                      <div className="flex items-center gap-2.5">
                        {CONTAINERS_BY_ID[inspectContainer.chainNext].icon && (
                          <img
                            src={CONTAINERS_BY_ID[inspectContainer.chainNext].icon}
                            alt=""
                            className="h-10 w-12 object-contain"
                          />
                        )}
                        <div>
                          <div className="text-xs font-black text-purple-100">
                            {CONTAINERS_BY_ID[inspectContainer.chainNext].name}
                          </div>
                          <div className="text-[10px] text-purple-200/80">
                            Цепочка Чёрных ящиков (до X ур.)
                          </div>
                        </div>
                      </div>
                      <span className="rounded bg-purple-400/20 px-2 py-0.5 text-xs font-black text-purple-100">
                        {inspectContainer.chainChancePct ?? 20}%
                      </span>
                    </div>
                  )}
              </div>

              {inspectContainer.cosmeticPool ? (
                <div>
                  <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Возможные образы ({inspectContainer.cosmeticPool.length}):
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {inspectContainer.cosmeticPool.map((cid) => {
                      const c = COSMETICS_BY_ID[cid];
                      if (!c) return null;
                      const rm = COSMETIC_RARITY_META[c.rarity];
                      const owned = unlockedCosmeticIds.includes(c.id);
                      return (
                        <div
                          key={c.id}
                          className="flex items-center gap-2.5 rounded-xl border p-2.5"
                          style={{ backgroundColor: rm.bg, borderColor: rm.border }}
                        >
                          {c.kind === "avatar" ? (
                            c.image ? (
                              <img
                                src={c.image}
                                alt={c.name}
                                className="h-10 w-10 rounded-full object-cover"
                              />
                            ) : (
                              <AvatarArt avatarId={c.id} size={40} locked={!owned} />
                            )
                          ) : (
                            <div
                              className="h-10 w-16 shrink-0 rounded border border-white/10 bg-cover bg-center"
                              style={{
                                backgroundImage: c.image
                                  ? `url(${c.image})`
                                  : c.gradient,
                              }}
                            />
                          )}
                          <div className="min-w-0">
                            <div
                              className="truncate text-xs font-black"
                              style={{ color: rm.color }}
                            >
                              {c.name}
                            </div>
                            <div className="text-[10px] text-slate-300">
                              {rm.label}
                              {owned ? " • Открыт" : ""}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : inspectContainer.tankPool.length > 0 ? (
                <div>
                  <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Возможная техника ({getTankPoolObjects(inspectContainer).length}):
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {getTankPoolObjects(inspectContainer).map((tank) => {
                      const rm = RARITY_META[tank.rarity];
                      const owned = ownedTankIds.has(tank.id);
                      const value = getTankValue(tank);
                      return (
                        <div
                          key={tank.id}
                          className="flex items-center justify-between rounded-xl border p-2.5"
                          style={{ backgroundColor: rm.bg, borderColor: rm.border }}
                        >
                          <div className="flex items-center gap-3">
                            <div className="relative flex h-12 w-18 items-center justify-center overflow-hidden rounded">
                              <NationFlag
                                nation={tank.nation}
                                opacity={0.28}
                                className="absolute inset-0 h-full w-full rounded"
                              />
                              <img
                                src={tank.icon}
                                alt={tank.name}
                                className="relative h-12 w-18 object-contain"
                              />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <TankClassIcon
                                  tankClass={tank.tankClass}
                                  rarity={tank.rarity}
                                  size={15}
                                />
                                <span
                                  className="text-sm font-black"
                                  style={{ color: rm.color }}
                                >
                                  {TIER_ROMAN[tank.tier]} {tank.name}
                                </span>
                              </div>
                              <div className="text-[11px] font-semibold text-slate-300">
                                {rm.label} • {formatTankValue(value)}
                              </div>
                            </div>
                          </div>
                          {owned && (
                            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                              В ангаре
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-white/10 bg-[#0b1016] px-5 py-3">
              <button
                onClick={() => setInspectContainer(null)}
                className="rounded-lg border border-white/10 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-white/10"
              >
                Закрыть
              </button>
              <button
                disabled={
                  busy ||
                  (inspectContainer.currency === "gold"
                    ? gold < inspectContainer.price
                    : credits < inspectContainer.price)
                }
                onClick={() => {
                  const id = inspectContainer.id;
                  setInspectContainer(null);
                  onBuyAndOpen(id, 1);
                }}
                className="rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-5 py-2 text-xs font-black uppercase tracking-wider text-white hover:brightness-110 disabled:opacity-40"
              >
                Открыть ({inspectContainer.price.toLocaleString("ru-RU")}{" "}
                {inspectContainer.currency === "gold" ? "золота" : "серебра"})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
