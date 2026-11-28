"use client";

import { useState } from "react";
import { CheckCircle2, Gift, TicketPercent, X } from "lucide-react";
import type { PlayerStatePayload } from "./BlitzGameApp";
import { sfx } from "@/lib/sfx";

export default function PromoModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (state: PlayerStatePayload) => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  const redeem = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/promo/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await response.json();
      if (!response.ok) {
        setSuccess(false);
        setMessage(data.error || "Не удалось применить промокод.");
        return;
      }
      onSuccess(data.state);
      setSuccess(true);
      setMessage(data.message);
      sfx.playSellGold();
    } catch {
      setSuccess(false);
      setMessage("Нет связи с сервером. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="promo-title">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-amber-300/20 bg-[#10151c] shadow-2xl">
        <div className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="relative flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-200">
              <TicketPercent className="h-5 w-5" />
            </div>
            <div>
              <h2 id="promo-title" className="text-base font-black text-white">Промокоды</h2>
              <p className="text-[11px] text-slate-400">Активируйте награду для своего аккаунта</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Закрыть" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={redeem} className="relative space-y-4 p-5">
          <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.07] p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-100">
              <Gift className="h-4 w-4 text-amber-300" /> Подарок командира
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-300">Введите промокод ниже. Каждый код можно использовать только один раз на аккаунт.</p>
          </div>
          <label className="block text-xs font-bold text-slate-300" htmlFor="promo-code">Промокод</label>
          <div className="flex gap-2">
            <input id="promo-code" autoFocus value={code} onChange={(e) => { setCode(e.target.value); setMessage(""); }} maxLength={32} autoComplete="off" spellCheck={false} placeholder="Введите промокод" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/35 px-3 py-2.5 text-sm font-bold text-white outline-none placeholder:font-normal placeholder:text-slate-500 focus:border-amber-400/60" />
            <button type="submit" disabled={busy || !code.trim()} className="rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-4 py-2.5 text-xs font-black uppercase text-white hover:brightness-110 disabled:opacity-40">
              {busy ? "Проверяем…" : "Активировать"}
            </button>
          </div>
          {message && (
            <div role="status" className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold ${success ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200" : "border-red-400/30 bg-red-500/10 text-red-200"}`}>
              {success && <CheckCircle2 className="h-4 w-4 shrink-0" />} {message}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
