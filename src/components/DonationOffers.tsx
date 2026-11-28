"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, ExternalLink, KeyRound, Loader2, Lock, Save, Settings, ShieldCheck, Snowflake, Ticket, X } from "lucide-react";
import { DONATION_OFFERS, DonationOffer } from "@/data/donationOffers";
import { CONTAINERS_BY_ID } from "@/data/containers";
import { RARITY_META, TANKS_BY_ID, TIER_ROMAN } from "@/data/tanks";
import NationFlag from "./NationFlag";
import PrototypeOffer from "./PrototypeOffer";
import TankClassIcon from "./TankClassIcon";
import { sfx } from "@/lib/sfx";

interface OfferSettings {
  paymentUrl?: string;
  customPriceRub?: number;
  customNotes?: string;
  shopId?: string;
  secretKey?: string;
}

export default function DonationOffers({
  configured,
  busy,
  onStateUpdate,
  initialExclusive = false,
}: {
  initialExclusive?: boolean;
  configured: boolean; // async flag resolved by parent
  busy: boolean;
  onStateUpdate?: (newState: any) => void;
}) {
  const [settingsMap, setSettingsMap] = useState<Record<string, OfferSettings>>({});
  const [activeOffer, setActiveOffer] = useState<DonationOffer | null>(null);
  const [authUnlocked, setAuthUnlocked] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Settings form fields
  const [paymentUrl, setPaymentUrl] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [exclusiveOnly, setExclusiveOnly] = useState(initialExclusive);
  const [credsShop, setCredsShop] = useState("");
  const [credsSecret, setCredsSecret] = useState("");
  const [paymentsConfigured, setPaymentsConfigured] = useState(false);
  const [fulfillState, setFulfillState] = useState<{ok:boolean; text:string} | null>(null);

  // External payment modal
  const [pendingExternalOffer, setPendingExternalOffer] = useState<{
    offer: DonationOffer;
    url: string;
    orderId: string;
    mode: "api" | "static";
    status: "pending" | "fulfilled" | "canceled" | "error";
    message: string;
  } | null>(null);
  const [polling, setPolling] = useState(false);

  useEffect(() => {
    // Load custom settings from API + localStorage
    fetch("/api/payments/credentials?pin=201008")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) { setCredsShop(d.shopId || ""); setCredsSecret(d.secretKey || ""); setPaymentsConfigured(Boolean(d.configured)); } })
      .catch(() => {});
    fetch("/api/offers/settings")
      .then((r) => r.json())
      .then((data) => {
        if (data.settings) setSettingsMap(data.settings);
        if (data.provider) { setCredsShop(data.provider.shopId || ""); setCredsSecret(data.provider.secretKey || ""); setPaymentsConfigured(Boolean(data.provider.configured)); }
      })
      .catch(() => {});
  }, []);

  const openSettings = (offer: DonationOffer) => {
    sfx.playClick();
    setActiveOffer(offer);
    setPasswordError("");
    const s = settingsMap[offer.id] || {};
    setPaymentUrl(s.paymentUrl || "");
    setCustomPrice(s.customPriceRub ? String(s.customPriceRub) : "");
    setCustomNotes(s.customNotes || "");
    setSaveStatus("");
  };

  const saveCredentials = async () => {
    const shop = document.getElementById("yk-shop") as HTMLInputElement | null;
    const secret = document.getElementById("yk-secret") as HTMLInputElement | null;
    setSaveStatus("Сохранение ключей…");
    try {
      const res = await fetch("/api/payments/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "201008", action: "save_credentials", shopId: shop?.value ?? "", secretKey: secret?.value ?? "" }),
      });
      const data = await res.json();
      setSaveStatus(data.message || data.error || "Готово");
      if (res.ok) {
        setPaymentsConfigured(Boolean(data.configured));
        setCredsShop(shop?.value ?? "");
        setCredsSecret(secret?.value ?? "");
        sfx.playSellGold();
      }
    } catch { setSaveStatus("Ошибка сохранения ключей"); }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOffer) return;
    try {
      const res = await fetch("/api/offers/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({password: passwordInput, offerId: activeOffer.id, action: "authorize"}) });
      if (!res.ok) { setPasswordError("Неверный пароль или настройки отключены."); return; }
      setAuthUnlocked(true); setPasswordError("");
    } catch { setPasswordError("Нет связи с сервером."); }
  };

  const saveSettings = async () => {
    if (!activeOffer) return;
    sfx.playClick();
    setSaveStatus("Сохранение...");
    try {
      const res = await fetch("/api/offers/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: passwordInput,
          offerId: activeOffer.id,
          paymentUrl,
          customPriceRub: customPrice ? Number(customPrice) : null,
          customNotes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSettingsMap((prev) => ({
          ...prev,
          [activeOffer.id]: data.settings,
        }));
        setSaveStatus("Настройки набора успешно сохранены!");
        sfx.playSellGold();
      } else {
        setSaveStatus(data.error || "Ошибка сохранения");
      }
    } catch {
      setSaveStatus("Ошибка связи с сервером");
    }
  };

  const refreshOrder = async (orderId: string) => {
    setPolling(true);
    try {
      const res = await fetch(`/api/payments/order?orderId=${encodeURIComponent(orderId)}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setPendingExternalOffer((prev) => prev && prev.orderId === orderId
          ? { ...prev, status: data.status, message: data.message }
          : prev);
        if (data.state && onStateUpdate) onStateUpdate(data.state);
        if (data.status === "fulfilled") sfx.playTankDropFanfare(true);
      }
    } finally { setPolling(false); }
  };

  useEffect(() => {
    if (!pendingExternalOffer || pendingExternalOffer.status !== "pending") return;
    const id = window.setTimeout(() => void refreshOrder(pendingExternalOffer.orderId), 4000);
    return () => window.clearTimeout(id);
  }, [pendingExternalOffer?.orderId, pendingExternalOffer?.status]);

  const startOrder = async (offer: DonationOffer) => {
    sfx.playClick();
    try {
      const res = await fetch("/api/payments/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ offerId: offer.id }) });
      const data = await res.json();
      if (!res.ok) { setSaveStatus(data.error || "Не удалось создать заказ."); openSettings(offer); return; }
      setFulfillState(null);
      setPendingExternalOffer({
        offer, url: data.paymentUrl ?? "", orderId: data.orderId,
        mode: data.mode, status: "pending", message: data.message,
      });
      if (data.paymentUrl) window.open(data.paymentUrl, "_blank", "noopener,noreferrer");
    } catch { setSaveStatus("Нет связи с сервером."); }
  };

  const handleBuyClick = (offer: DonationOffer) => {
    void startOrder(offer);
  };

  return (
    <section className="mb-7" aria-labelledby="donation-title">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300/80">
            <span className="h-px w-5 bg-amber-400/50" /> BLITZ ARENA / ОСОБАЯ СЕРИЯ
          </div>
          <h2 id="donation-title" className="mt-1 text-xl font-black text-white">
            {exclusiveOnly ? "Коллекция прототипов" : "Наборы командира"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {exclusiveOnly ? "Две коллекционные машины. Каждая доступна только в своём наборе — не выпадает из контейнеров." : "Гарантированная техника и ресурсы. Покупка за рубли."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="collection-switch" aria-label="Категория набора"><button aria-pressed={!exclusiveOnly} onClick={() => setExclusiveOnly(false)}>Все наборы</button><button aria-pressed={exclusiveOnly} onClick={() => setExclusiveOnly(true)}>Донатные <b>02</b></button></div>
          <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-bold text-slate-300">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" /> ЮKassa
          </div>
        </div>
      </div>

      <div className="offer-gallery">
        {DONATION_OFFERS.filter(o => !exclusiveOnly || TANKS_BY_ID[o.tankId]?.donationOnly).sort((a,b) => (Number(!!TANKS_BY_ID[b.tankId]?.donationOnly) - Number(!!TANKS_BY_ID[a.tankId]?.donationOnly)) || (a.tankId === "projet-murat" ? -1 : b.tankId === "projet-murat" ? 1 : 0)).map((offer) => {
          const tank = TANKS_BY_ID[offer.tankId];
          const rarity = RARITY_META[tank?.rarity ?? "premium"];
          const custom = settingsMap[offer.id];
          const finalPrice = custom?.customPriceRub ?? offer.priceRub;
          const hasCustomLink = Boolean(custom?.paymentUrl);
          if (tank?.donationOnly) return <PrototypeOffer key={offer.id} offer={offer} tank={tank} settings={()=>openSettings(offer)} configured={configured || hasCustomLink || paymentsConfigured} busy={busy} price={finalPrice} buy={()=>handleBuyClick(offer)}/>;

          return (
            <article
              key={offer.id}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-[#101720] transition hover:-translate-y-0.5 ${tank?.donationOnly ? "exclusive-offer" : ""}`}
              style={{ borderColor: `${offer.accent}45` }}
            >
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 80% 12%, ${offer.accent}24, transparent 55%)`,
                }}
              />

              <div className="relative flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="rounded border px-2 py-0.5 text-[10px] font-black tracking-wider uppercase"
                    style={{
                      color: offer.accent,
                      borderColor: `${offer.accent}60`,
                      backgroundColor: `${offer.accent}14`,
                    }}
                  >
                    {offer.badge}
                  </span>

                  {/* Settings gear button on EVERY card */}
                  <button
                    onClick={() => openSettings(offer)}
                    title="Настройки ЮKassa для этого набора"
                    className="flex items-center gap-1 rounded-md border border-white/10 bg-black/40 px-2 py-1 text-[10px] font-bold text-slate-400 transition hover:border-amber-400/50 hover:text-amber-200"
                  >
                    <Settings className="h-3 w-3" />
                    Настройки
                  </button>
                </div>

                {/* Tank preview with national emblem */}
                {tank && (
                  <div className="relative my-2.5 flex h-24 items-center justify-center overflow-hidden rounded-lg bg-black/25">
                    <NationFlag
                      nation={tank.nation}
                      opacity={0.24}
                      className="absolute inset-0 h-full w-full"
                    />
                    <img
                      src={tank.icon}
                      alt={tank.name}
                      className="relative h-24 w-40 object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,.85)]"
                    />
                  </div>
                )}

                <h3 className="text-sm font-black text-white">{offer.title}</h3>
                {tank && (
                  <div
                    className="mt-0.5 flex items-center gap-1.5 text-xs font-black"
                    style={{ color: rarity.color }}
                  >
                    <TankClassIcon tankClass={tank.tankClass} rarity={tank.rarity} size={13} />
                    {TIER_ROMAN[tank.tier]} {tank.name} • 100% гарант
                  </div>
                )}

                {tank?.donationOnly && <div className="mt-2 text-[11px] font-semibold text-amber-200">Коллекционный · только за донат · {tank.stats.alpha} × {tank.stats.clipSize} урона</div>}
                {/* Bundle items list */}
                <div className="mt-2.5 flex flex-wrap gap-1 text-[10px] font-bold">
                  <span className="rounded border border-amber-400/25 bg-amber-400/10 px-2 py-0.5 text-amber-200">
                    +{offer.gold.toLocaleString("ru-RU")} золота
                  </span>
                  <span className="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-slate-200">
                    +{offer.credits.toLocaleString("ru-RU")} серебра
                  </span>
                  {offer.freeXp > 0 && (
                    <span className="rounded border border-orange-400/20 bg-orange-400/10 px-2 py-0.5 text-orange-200">
                      +{offer.freeXp.toLocaleString("ru-RU")} опыта
                    </span>
                  )}
                  {offer.snowGlobes && offer.snowGlobes > 0 ? (
                    <span className="flex items-center gap-1 rounded border border-sky-400/30 bg-sky-400/15 px-2 py-0.5 text-sky-100">
                      <Snowflake className="h-2.5 w-2.5 text-sky-300" />
                      Снежный шар ×{offer.snowGlobes}
                    </span>
                  ) : null}
                  {offer.mysteryCerts && offer.mysteryCerts > 0 ? (
                    <span className="flex items-center gap-1 rounded border border-teal-400/30 bg-teal-400/15 px-2 py-0.5 text-teal-100">
                      <Ticket className="h-2.5 w-2.5 text-teal-300" />
                      Сертификат ×{offer.mysteryCerts}
                    </span>
                  ) : null}
                  {offer.containers.map((item) => (
                    <span
                      key={item.id}
                      className="rounded border border-purple-400/20 bg-purple-400/10 px-1.5 py-0.5 text-purple-200"
                    >
                      {CONTAINERS_BY_ID[item.id]?.name ?? item.id} ×{item.quantity}
                    </span>
                  ))}
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <div>
                    {offer.oldPriceRub && (
                      <div className="text-[10px] text-slate-500 line-through">
                        {offer.oldPriceRub} ₽
                      </div>
                    )}
                    <div className="flex items-center gap-1 text-lg font-black text-white">
                      {finalPrice.toLocaleString("ru-RU")}{" "}
                      <span className="text-xs text-slate-400">₽</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy || (!configured && !hasCustomLink && !paymentsConfigured)}
                    title={configured || hasCustomLink ? "Купить набор" : "Владелец ещё не подключил оплату"}
                    onClick={() => handleBuyClick(offer)}
                    className="flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e8831f] to-[#bd5d0a] px-3.5 py-2 text-xs font-black uppercase text-white shadow hover:brightness-110 disabled:opacity-40"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    {configured || paymentsConfigured ? "Купить" : hasCustomLink ? "К оплате" : "Настроить оплату"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
        Эксклюзивы выдаются после подтверждённой оплаты через API ЮKassa. При повторе танка начисляется компенсация.
      </p>

      {/* ========================================================================= */}
      {/* MODAL: SETTINGS FOR SPECIFIC OFFER (OWNER ACCESS)                     */}
      {/* ========================================================================= */}
      {activeOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#101620] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Settings className="h-4.5 w-4.5 text-amber-300" />
                <div>
                  <h3 className="text-sm font-black text-white">
                    Настройки ЮKassa: {activeOffer.title}
                  </h3>
                  <p className="text-[10px] text-slate-400">
                    Управление ссылкой оплаты и ценой для этого набора
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveOffer(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5">
              {!authUnlocked ? (
                /* OWNER PASSWORD */
                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                  <div className="flex items-center gap-3 rounded-xl border border-amber-400/20 bg-amber-500/10 p-3.5">
                    <KeyRound className="h-6 w-6 text-amber-300" />
                    <div className="text-xs text-slate-200">
                      Вход в панель управления набором защищён паролем. Введите пароль для доступа:
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Пароль доступа
                    </label>
                    <input
                      type="password"
                      autoFocus
                      placeholder="Введите пароль"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                    />
                    {passwordError && (
                      <p className="mt-1 text-xs font-bold text-red-400">{passwordError}</p>
                    )}
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveOffer(null)}
                      className="rounded-lg border border-white/10 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-white/10"
                    >
                      Отмена
                    </button>
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e8831f] to-[#bd5d0a] px-5 py-2 text-xs font-black uppercase text-white hover:brightness-110"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Войти
                    </button>
                  </div>
                </form>
              ) : (
                /* OFFER SETTINGS MENU */
                <div className="space-y-4">
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                    <div className="text-xs font-bold text-slate-200">
                      Текущий состав набора:
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1 text-[11px] text-amber-200">
                      <span>+{activeOffer.gold.toLocaleString("ru-RU")} золота</span> •{" "}
                      <span>+{activeOffer.credits.toLocaleString("ru-RU")} серебра</span> •{" "}
                      <span>Танк: {activeOffer.tankId}</span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-sky-400/30 bg-sky-500/[0.07] p-3">
                    <div className="flex items-center gap-2 text-[11px] font-bold text-sky-100">
                      <ShieldCheck size={14} className="text-sky-300" /> Ключи API ЮKassa — автозачисление
                    </div>
                    <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                      С ключами набор зачисляется сам после оплаты. Без них — после нажатия «Проверить оплату» в игре.
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-2">
                      <input id="yk-shop" placeholder="Shop ID (Идентификатор магазина)" className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-sky-400" />
                      <input id="yk-secret" placeholder="Секретный ключ" className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-sky-400" />
                      <button type="button" id="yk-save" onClick={saveCredentials} className="rounded-lg bg-sky-600 px-3 py-2 text-xs font-black uppercase text-white hover:bg-sky-500">Сохранить ключи</button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Ссылка на оплату ЮKassa / ЮMoney
                    </label>
                    <input
                      type="url"
                      placeholder="https://yoomoney.ru/to/... или ссылка на выставленный счёт"
                      value={paymentUrl}
                      onChange={(e) => setPaymentUrl(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                    />
                    <p className="mt-1 text-[10px] text-slate-400">
                      Кнопка «Купить» открывает эту ссылку. Автовыдача сработает только при подключённом API ЮKassa.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Цена набора (руб.)
                      </label>
                      <input
                        type="number"
                        placeholder={String(activeOffer.priceRub)}
                        value={customPrice}
                        onChange={(e) => setCustomPrice(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Комментарий
                      </label>
                      <input
                        type="text"
                        placeholder="Например: Платёж за набор"
                        value={customNotes}
                        onChange={(e) => setCustomNotes(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  {saveStatus && (
                    <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-2.5 text-xs font-bold text-amber-200">
                      {saveStatus}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveOffer(null)}
                        className="rounded-lg border border-white/10 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-white/10"
                      >
                        Закрыть
                      </button>
                      <button
                        type="button"
                        onClick={saveSettings}
                        className="flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e8831f] to-[#bd5d0a] px-4 py-2 text-xs font-black uppercase text-white hover:brightness-110"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Сохранить
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {pendingExternalOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-400/30 bg-[#101620] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-amber-500/15 text-amber-300">
                {pendingExternalOffer.status === "fulfilled" ? <CheckCircle2 size={22} /> : <CreditCard size={22} />}
              </div>
              <button onClick={() => setPendingExternalOffer(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10" aria-label="Закрыть"><X size={18} /></button>
            </div>
            <h3 className="mt-3 text-base font-black text-white">{pendingExternalOffer.offer.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">{pendingExternalOffer.message}</p>
            {pendingExternalOffer.status === "pending" && (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500"><Loader2 size={12} className={polling ? "animate-spin" : ""} /> Статус проверяется автоматически каждые 4 секунды.</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {pendingExternalOffer.url && pendingExternalOffer.status === "pending" && (
                <a href={pendingExternalOffer.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e8831f] to-[#bd5d0a] px-4 py-2.5 text-xs font-black uppercase text-white"><ExternalLink size={14} /> Открыть оплату</a>
              )}
              {pendingExternalOffer.status === "pending" && (
                <button onClick={() => void refreshOrder(pendingExternalOffer.orderId)} disabled={polling} className="rounded-lg border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-200">Проверить оплату</button>
              )}
              {pendingExternalOffer.status === "fulfilled" && <span className="rounded-lg bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-200">Набор зачислен в Ангар</span>}
            </div>
            <a href={`/pay/${pendingExternalOffer.orderId}`} target="_blank" rel="noreferrer" className="mt-3 block text-center text-[11px] font-bold text-sky-300">Открыть страницу заказа (если оплачиваете на другом устройстве)</a>
          </div>
        </div>
      )}
    </section>
  );
}
