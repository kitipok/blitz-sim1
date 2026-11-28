"use client";

import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { RARITY_META, TankDef, TANKS_BY_ID, TIER_ROMAN } from "@/data/tanks";

import { ALL_COSMETICS } from "@/data/cosmetics";
import AvatarArt from "./AvatarArt";
import { BATTLE_MAPS, BattleMapId } from "@/lib/battleMaps";

import { OpenOutcome } from "@/lib/openContainer";
import { sfx } from "@/lib/sfx";
import HangarShowcase from "./HangarShowcase";
import TankClassIcon from "./TankClassIcon";
import NationFlag from "./NationFlag";
import ShopAndStorageView, { ShopSection } from "./ShopAndStorageView";
import ContainerDropModal from "./ContainerDropModal";
import BattleHistoryView from "./BattleHistoryView";
import SnowGlobeEvent from "./SnowGlobeEvent";
import { STAGES } from "@/data/snowEvent";
import ProfileView from "./ProfileView";
import GameBackgroundsModal from "./GameBackgroundsModal";
import StorageModal from "./StorageModal";
import PromoModal from "./PromoModal";
import DownloadGameModal from "./DownloadGameModal";
import AllTanksView from "./AllTanksView";
import CommandBar from "./CommandBar";
import GarageView from "./GarageView";
import PaymentStatusDialog, { PaymentNotice } from "./PaymentStatusDialog";
import { SPECIAL_BUNDLES } from "@/data/shopOffers";
import BotBattle3D, {
  BattleModeId,
  BattleResultPayload,
  ServerBattleSummary,
} from "./BotBattle3D";
import { Info } from "lucide-react";

export interface OwnedTankEntry {
  id: number;
  tankId: string;
  battles: number;
  wins: number;
  damageDealt: number;
  kills: number;
  mastery: number;
  def: TankDef;
}

export interface PlayerStatePayload {
  player: {
    id: number;
    nickname: string;
    credits: number;
    gold: number;
    freeXp: number;
    selectedTankId: string;
    battlesCount: number;
    winsCount: number;
    totalDamage: number;
    totalKills: number;
    goldCharms: number;
    mysteryCharms: number;
    snowGlobeProgress: number;
    premiumDays: number;
    mysteryCerts: number;
    pityMystery1: number;
    pityMystery2: number;
    eventLights: number;
    snowGlobes: number;
    globeCharms: number;
    eventStage: number;
    hangarBg: string;
    profileBg: string;
    avatar: string;
  };
  unlockedCosmetics: string[];
  purchasedBundleIds: string[];
  ownedTanks: OwnedTankEntry[];
  containers: { containerId: string; quantity: number }[];
  recentDrops: {
    id: number;
    containerId: string;
    rewardType: string;
    rewardId: string;
    rewardName: string;
    rewardAmount: number;
    rarity: string;
    isCompensation: boolean;
    createdAt: string;
  }[];
  recentBattles: {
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
  }[];
  soldCollectibles: {
    id: number;
    tankId: string;
    restoreCostGold: number;
  }[];
}

type MapChoice = BattleMapId | "random";
type TabId = "hangar" | "shop" | "event" | "tanks" | "history" | "profile";

export default function BlitzGameApp({
  initialState,
  paymentConfigured,
}: {
  initialState: PlayerStatePayload;
  paymentConfigured: boolean;
}) {
  const [state, setState] = useState<PlayerStatePayload>(initialState);
  const [activeTab, setActiveTab] = useState<TabId>("hangar");
  const [shopSection, setShopSection] = useState<ShopSection>("shop");
  const [exclusiveStore, setExclusiveStore] = useState(false);
  const [paymentsReady, setPaymentsReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "gold" | "info" | "err" } | null>(null);
  const [showBgs, setShowBgs] = useState(false);
  const [showStorage, setShowStorage] = useState(false);
  const [showPromo, setShowPromo] = useState(false);
  const [showDownload, setShowDownload] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<PaymentNotice | null>(null);
  const paymentPollAttempts = useRef(0);

  const [mapChoice, setMapChoice] = useState<MapChoice>("random");
  const [battleMode, setBattleMode] = useState<BattleModeId>("5v5");
  const [activeBattle, setActiveBattle] = useState<{ mapId: BattleMapId; key: number } | null>(null);

  const [dropOutcomes, setDropOutcomes] = useState<OpenOutcome[] | null>(null);
  const [sellConfirmTank, setSellConfirmTank] = useState<TankDef | null>(null);

  useEffect(() => {
    setMuted(sfx.isMuted());
    // Payment availability is resolved server-side (settings menu or env keys).
    fetch("/api/payments/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setPaymentsReady(Boolean(d?.configured)))
      .catch(() => setPaymentsReady(false));
  }, []);

  // Preload every owned tank icon so switching in the carousel is instant
  useEffect(() => {
    state.ownedTanks.forEach((t) => {
      const img = new Image();
      img.src = t.def.icon;
    });
  }, [state.ownedTanks]);

  // Preload hangar + profile background artwork
  useEffect(() => {
    ALL_COSMETICS.forEach((c) => {
      if (!c.image) return;
      const img = new Image();
      img.src = c.image;
    });
  }, []);

  const showToast = useCallback((text: string, tone: "gold" | "info" | "err" = "info") => {
    setToast({ text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  }, []);

  const checkPayment = useCallback(async (orderId: string) => {
    setPaymentNotice({ orderId, status: "checking" });
    try {
      const response = await fetch(`/api/payments/yookassa/status?orderId=${encodeURIComponent(orderId)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        setPaymentNotice({ orderId, status: "error", message: data.error });
        return;
      }
      if (data.status === "fulfilled") {
        if (data.state) setState(data.state);
        setPaymentNotice({ orderId, status: "fulfilled" });
        const url = new URL(window.location.href);
        url.searchParams.delete("payment_order");
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      } else {
        setPaymentNotice({ orderId, status: data.status === "canceled" ? "canceled" : data.status === "error" ? "error" : "pending" });
      }
    } catch {
      setPaymentNotice({ orderId, status: "error", message: "Не удалось связаться с сервером. Повторите проверку." });
    }
  }, []);

  useEffect(() => {
    const orderId = new URLSearchParams(window.location.search).get("payment_order");
    if (orderId && /^[a-f0-9-]{36}$/i.test(orderId)) {
      setActiveTab("shop");
      void checkPayment(orderId);
    }
  }, [checkPayment]);

  // YooKassa can confirm asynchronously; retry for a short time after return.
  useEffect(() => {
    if (!paymentNotice || paymentNotice.status !== "pending" || paymentPollAttempts.current >= 8) return;
    const orderId = paymentNotice.orderId;
    const timer = window.setTimeout(() => {
      paymentPollAttempts.current += 1;
      void checkPayment(orderId);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [paymentNotice, checkPayment]);

  // Returning from the payment tab refreshes the profile, so a purchase lands
  // in the garage without reloading or re-entering the game.
  useEffect(() => {
    let last = 0;
    const sync = async () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - last < 1500) return;
      last = Date.now();
      try {
        const res = await fetch("/api/profile", { cache: "no-store" });
        if (res.ok) setState(await res.json());
      } catch { /* offline or transient; ignore */ }
    };
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    return () => { document.removeEventListener("visibilitychange", sync); window.removeEventListener("focus", sync); };
  }, []);

  const selectedEntry = useMemo(
    () => state.ownedTanks.find((t) => t.tankId === state.player.selectedTankId) || state.ownedTanks[0],
    [state.ownedTanks, state.player.selectedTankId]
  );

  const selectedTank = selectedEntry?.def;

  const ownedTankIds = useMemo(() => new Set(state.ownedTanks.map((t) => t.tankId)), [state.ownedTanks]);

  const storageCount = useMemo(
    () =>
      state.containers.reduce((acc, c) => acc + c.quantity, 0) +
      state.player.mysteryCerts,
    [state.containers, state.player.mysteryCerts]
  );
  const availableDealsCount = useMemo(
    () =>
      SPECIAL_BUNDLES.filter(
        (b) => !(state.purchasedBundleIds ?? []).includes(b.id)
      ).length,
    [state.purchasedBundleIds]
  );

  const openShop = (section: ShopSection) => {
    sfx.playClick();
    setShopSection(section);
    setActiveTab("shop");
  };

  // Instant local switch — the API call is fire-and-forget so there is no
  // full-state round-trip delay when browsing tanks.
  const handleSelectTank = useCallback((tankId: string) => {
    sfx.playClick();
    setState((prev) => ({ ...prev, player: { ...prev.player, selectedTankId: tankId } }));
    fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "select_tank", tankId }),
    }).catch(() => {});
  }, []);

  const saveAppearance = async (
    action: "set_hangar_bg" | "set_profile_bg" | "set_avatar",
    value: string
  ) => {
    sfx.playClick();
    if (!state.unlockedCosmetics.includes(value)) {
      showToast("Этот образ закрыт — он выпадает из контейнера «Игровые фоны и аватары»", "err");
      return;
    }
    const patch =
      action === "set_hangar_bg"
        ? { hangarBg: value }
        : action === "set_profile_bg"
          ? { profileBg: value }
          : { avatar: value };
    setState((prev) => ({ ...prev, player: { ...prev.player, ...patch } }));
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, value }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || "Не удалось применить образ", "err");
      }
    } catch {
      // keep optimistic value
    }
  };

  const openCosmeticsShop = () => {
    setShowBgs(false);
    setShopSection("shop");
    setActiveTab("shop");
    showToast("Закрытые образы выпадают из контейнера «Игровые фоны и аватары»", "info");
  };

  const handleClaimSupply = async () => {
    sfx.playSellGold();
    setBusy(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "supply_drop" }),
      });
      if (res.ok) {
        setState(await res.json());
        showToast("Снабжение: +3 000 золота, +500 000 серебра и контейнер «Собери их все!» на склад", "gold");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSellTank = async (tank: TankDef) => {
    setBusy(true);
    try {
      const res = await fetch("/api/tanks/sell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tankId: tank.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Ошибка продажи", "err");
        return;
      }
      setState(data.state);
      setSellConfirmTank(null);
      sfx.playSellGold();
      if (data.gainedGold > 0) {
        showToast(
          `${tank.name} продан за +${data.gainedGold.toLocaleString("ru-RU")} золота. Вернуть можно через «Склад» в Ангаре`,
          "gold"
        );
      } else {
        showToast(`${tank.name} продан за +${data.gainedCredits.toLocaleString("ru-RU")} серебра`, "info");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBuyOrRestoreTank = async (
    tankId: string,
    action: "buy" | "restore" | "buy_gold"
  ) => {
    sfx.playClick();
    setBusy(true);
    try {
      const res = await fetch("/api/tanks/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tankId, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Ошибка покупки", "err");
        return;
      }
      setState(data.state);
      sfx.playTankDropFanfare(action !== "buy");
      showToast(
        action === "restore"
          ? `${data.tank.name} восстановлен в Ангар`
          : `${data.tank.name} добавлен в Ангар!`,
        "gold"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleBuyAndOpen = async (containerId: string, quantity: number) => {
    sfx.playClick();
    setBusy(true);
    try {
      const res = await fetch("/api/containers/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ containerId, quantity, openImmediately: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Недостаточно средств", "err");
        return;
      }
      setState(data.state);
      if (data.outcomes?.length > 0) setDropOutcomes(data.outcomes);
    } finally {
      setBusy(false);
    }
  };

  const handleOpenFromStorage = async (containerId: string, quantity: number) => {
    sfx.playClick();
    setBusy(true);
    try {
      const res = await fetch("/api/containers/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ containerId, quantity }),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || "Ошибка открытия", "err"); return; }
      setState(data.state);
      if (data.outcomes?.length > 0) setDropOutcomes(data.outcomes);
    } finally { setBusy(false); }
  };

  const handleBuyBundle = async (bundleId: string) => {
    sfx.playClick();
    setBusy(true);
    try {
      const res = await fetch("/api/shop/bundle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bundleId }),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || "Ошибка покупки набора", "err"); return; }
      setState(data.state);
      if (data.outcomes?.length > 0) setDropOutcomes(data.outcomes);
      else { sfx.playSellGold(); showToast(`Набор «${data.bundleTitle}» получен!`, "gold"); }
    } finally { setBusy(false); }
  };

  const handleEventAction = useCallback(
    async (body: Record<string, unknown>) => {
      setBusy(true);
      try {
        const res = await fetch("/api/event/snow-globe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "Ошибка ивента", "err");
          return null;
        }
        setState(data.state);
        if (data.outcomes?.length > 0) setDropOutcomes(data.outcomes);
        return data as Record<string, any>;
      } finally {
        setBusy(false);
      }
    },
    [showToast]
  );

  const handleUseCertificate = async (quantity: number) => {
    sfx.playClick();
    setBusy(true);
    try {
      const res = await fetch("/api/certificates/use", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Ошибка использования сертификата", "err");
        return;
      }
      setState(data.state);
      if (data.outcomes?.length > 0) setDropOutcomes(data.outcomes);
    } finally {
      setBusy(false);
    }
  };

  const handleBattleComplete = useCallback(
    async (payload: BattleResultPayload): Promise<ServerBattleSummary | null> => {
      try {
        const res = await fetch("/api/battles/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) return null;
        const data = await res.json();
        setState(data.state);
        return data.summary;
      } catch {
        return null;
      }
    },
    []
  );

  const startBattle = () => {
    sfx.playClick();
    const mapId: BattleMapId =
      mapChoice === "random" ? BATTLE_MAPS[Math.floor(Math.random() * BATTLE_MAPS.length)].id : mapChoice;
    setActiveBattle({ mapId, key: Date.now() });
  };

  if (!selectedTank) return null;

  const eventBadge =
    state.player.snowGlobes +
    STAGES.filter((st) => st.n > state.player.eventStage && state.player.eventLights >= st.at).length;

  return (
    <div className="relative flex h-screen w-screen select-none flex-col overflow-hidden bg-[#0a0d12] text-slate-100">
      <CommandBar state={state} active={activeTab} busy={busy} muted={muted} eventN={eventBadge}
        navigate={tab=>{sfx.playClick(); if(tab==="shop"){setExclusiveStore(false);setShopSection("shop");}setActiveTab(tab);}}
        onSupply={handleClaimSupply} onDownload={()=>setShowDownload(true)} onMute={()=>{sfx.setMuted(!muted); setMuted(!muted);}} />
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center px-4">
          <div
            className={`rounded-lg border px-4 py-2 text-xs font-bold shadow-2xl backdrop-blur-md ${
              toast.tone === "gold"
                ? "border-amber-400/40 bg-[#1a150a]/95 text-amber-100"
                : toast.tone === "err"
                  ? "border-red-400/40 bg-[#1a0b0b]/95 text-red-100"
                  : "border-sky-400/40 bg-[#0b1420]/95 text-sky-100"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {activeTab === "hangar" && !activeBattle && <GarageView state={state} busy={busy} mode={battleMode} map={mapChoice}
        setMode={setBattleMode} setMap={setMapChoice} onSelect={handleSelectTank} onBattle={startBattle}
        onDeals={()=>openShop("deals")} onExclusive={()=>{setExclusiveStore(true);openShop("shop");}}
        onStorage={()=>setShowStorage(true)} onAppearance={()=>setShowBgs(true)} onPromo={()=>setShowPromo(true)} onSell={setSellConfirmTank} />}

      {/* ===== SHOP ===== */}
      {activeTab === "shop" && (
        <div className="relative z-10 flex-1 overflow-hidden">
          <ShopAndStorageView
            initialExclusive={exclusiveStore}
            section={shopSection}
            onSectionChange={setShopSection}
            gold={state.player.gold}
            credits={state.player.credits}
            goldCharms={state.player.goldCharms}
            pityMystery1={state.player.pityMystery1}
            ownedTankIds={ownedTankIds}
            purchasedBundleIds={state.purchasedBundleIds ?? []}
            unlockedCosmeticIds={state.unlockedCosmetics}
            storageTotalCount={storageCount}
            onOpenStorageModal={() => setShowStorage(true)}
            onBuyAndOpen={handleBuyAndOpen}
            onBuyTank={(tankId, action) => handleBuyOrRestoreTank(tankId, action)}
            onBuyBundle={handleBuyBundle}
            paymentConfigured={paymentsReady}
            onStateUpdate={(next) => setState(next)}
            busy={busy}
          />
        </div>
      )}

      {/* ===== SNOW GLOBE EVENT ===== */}
      {activeTab === "event" && (
        <div className="relative z-10 flex-1 overflow-hidden">
          <SnowGlobeEvent
            lights={state.player.eventLights}
            globes={state.player.snowGlobes}
            charms={state.player.globeCharms}
            stage={state.player.eventStage}
            gold={state.player.gold}
            freeXp={state.player.freeXp}
            ownedTankIds={ownedTankIds}
            busy={busy}
            onAction={handleEventAction}
          />
        </div>
      )}

      {/* ===== ALL TANKS CATALOGUE ===== */}
      {activeTab === "tanks" && (
        <div className="relative z-10 flex-1 overflow-hidden">
          <AllTanksView
            onExclusive={()=>{setExclusiveStore(true);openShop("shop");}}
            ownedTankIds={ownedTankIds}
            onSelectTank={(tankId) => {
              setActiveTab("hangar");
              handleSelectTank(tankId);
            }}
          />
        </div>
      )}

      {/* ===== BATTLE HISTORY ===== */}
      {activeTab === "history" && (
        <div className="relative z-10 flex-1 overflow-hidden">
          <BattleHistoryView />
        </div>
      )}

      {/* ===== PROFILE ===== */}
      {activeTab === "profile" && (
        <div className="relative z-10 flex-1 overflow-hidden">
          <ProfileView
            nickname={state.player.nickname}
            profileBgId={state.player.profileBg}
            avatarId={state.player.avatar}
            onOpenBackgrounds={() => {
              sfx.playClick();
              setShowBgs(true);
            }}
            onRename={async (name: string) => {
              const res = await fetch("/api/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "rename", nickname: name }),
              });
              if (!res.ok) return false;
              setState(await res.json());
              return true;
            }}
          />
        </div>
      )}

      {/* ===== Sell confirmation ===== */}
      {sellConfirmTank && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#10151c] p-5 shadow-2xl">
            <h3 className="text-lg font-black text-white">
              Продать {TIER_ROMAN[sellConfirmTank.tier]} {sellConfirmTank.name}?
            </h3>
            <div className="my-4 flex items-center gap-4 rounded-xl border border-white/10 bg-black/30 p-3">
              <div className="relative flex h-16 w-24 items-center justify-center overflow-hidden rounded">
                <NationFlag nation={sellConfirmTank.nation} opacity={0.25} className="absolute inset-0 h-full w-full" />
                <img src={sellConfirmTank.icon} alt={sellConfirmTank.name} className="relative h-16 w-24 object-contain" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase" style={{ color: RARITY_META[sellConfirmTank.rarity].color }}>
                  {RARITY_META[sellConfirmTank.rarity].label}
                </div>
                <p className="mt-1 text-sm font-black text-slate-100">
                  Вы получите:{" "}
                  {sellConfirmTank.rarity === "collectible"
                    ? `${sellConfirmTank.sellPriceGold.toLocaleString("ru-RU")} золота`
                    : `${sellConfirmTank.sellPriceCredits.toLocaleString("ru-RU")} серебра`}
                </p>
                {sellConfirmTank.rarity === "collectible" && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-sky-200">
                    <Info className="h-3 w-3" />
                    Вернуть можно через «Склад» в Ангаре
                  </p>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setSellConfirmTank(null)}
                className="rounded-lg border border-white/10 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-white/10"
              >
                Отмена
              </button>
              <button
                disabled={busy}
                onClick={() => handleSellTank(sellConfirmTank)}
                className="rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-5 py-2 text-xs font-black uppercase text-white hover:brightness-110 disabled:opacity-50"
              >
                Подтвердить продажу
              </button>
            </div>
          </div>
        </div>
      )}

      {showPromo && (
        <PromoModal onClose={() => setShowPromo(false)} onSuccess={(next) => setState(next)} />
      )}

      {paymentNotice && (
        <PaymentStatusDialog
          notice={paymentNotice}
          onClose={() => setPaymentNotice(null)}
          onCheck={() => { paymentPollAttempts.current = 0; void checkPayment(paymentNotice.orderId); }}
        />
      )}

      {showStorage && (
        <StorageModal
          inventoryContainers={state.containers}
          mysteryCerts={state.player.mysteryCerts}
          pityMystery1={state.player.pityMystery1}
          pityMystery2={state.player.pityMystery2}
          soldCollectibles={state.soldCollectibles}
          ownedTankIds={ownedTankIds}
          gold={state.player.gold}
          busy={busy}
          onOpenFromStorage={handleOpenFromStorage}
          onUseCertificate={handleUseCertificate}
          onRestoreTank={(tankId) => handleBuyOrRestoreTank(tankId, "restore")}
          onClose={() => setShowStorage(false)}
        />
      )}

      {showBgs && (
        <GameBackgroundsModal
          hangarBgId={state.player.hangarBg}
          profileBgId={state.player.profileBg}
          avatarId={state.player.avatar}
          unlockedIds={state.unlockedCosmetics}
          onLockedClick={openCosmeticsShop}
          onSelect={(action, value) => {
            saveAppearance(action, value);
          }}
          onClose={() => setShowBgs(false)}
        />
      )}

      {showDownload && (
        <DownloadGameModal onClose={() => setShowDownload(false)} />
      )}

      {/* ===== Container / GiftBox / SnowGlobe opening ===== */}
      {dropOutcomes && (
        <ContainerDropModal
          outcomes={dropOutcomes}
          onClose={() => setDropOutcomes(null)}
          onGoToTank={(tankId) => {
            setDropOutcomes(null);
            setActiveTab("hangar");
            handleSelectTank(tankId);
          }}
          onOpenBonusContainer={(bonusId) => {
            setDropOutcomes(null);
            handleOpenFromStorage(bonusId, 1);
          }}
          onOpenAnother={(containerId) => {
            setDropOutcomes(null);
            if (containerId === "snow-globe") {
              if (state.player.snowGlobes > 0) handleEventAction({ action: "open", quantity: 1 });
              else setActiveTab("event");
              return;
            }
            if (containerId === "holiday-chest-gold") {
              handleEventAction({ action: "chest", kind: "gold", quantity: 1 });
              return;
            }
            if (containerId === "holiday-chest-xp") {
              handleEventAction({ action: "chest", kind: "xp", quantity: 1 });
              return;
            }
            if (containerId === "mystery-certificate") {
              if (state.player.mysteryCerts > 0) handleUseCertificate(1);
              return;
            }
            const inInv = state.containers.find((c) => c.containerId === containerId && c.quantity > 0);
            if (inInv) handleOpenFromStorage(containerId, 1);
            else handleBuyAndOpen(containerId, 1);
          }}
        />
      )}

      {/* ===== Battle ===== */}
      {activeBattle && (
        <BotBattle3D
          key={activeBattle.key}
          playerTank={TANKS_BY_ID[selectedTank.id]}
          mapId={activeBattle.mapId}
          mode={battleMode}
          onComplete={handleBattleComplete}
          onExit={() => {
            sfx.playClick();
            setActiveBattle(null);
          }}
        />
      )}
    </div>
  );
}

