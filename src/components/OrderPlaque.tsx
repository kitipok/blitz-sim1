"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock3, CreditCard, ExternalLink, Loader2, XCircle } from "lucide-react";
import type { OrderView } from "@/lib/orders";

export default function OrderPlaque({ initial }: { initial: OrderView }) {
  const [order, setOrder] = useState<OrderView>(initial);
  const [checking, setChecking] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const check = async () => {
    setChecking(true);
    try {
      const res = await fetch(`/api/payments/order?orderId=${encodeURIComponent(order.orderId)}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) setOrder((prev) => ({ ...prev, ...data }));
    } finally { setChecking(false); }
  };

  useEffect(() => {
    if (order.status !== "pending" || attempts >= 40) return;
    const timer = setTimeout(() => { setAttempts((n) => n + 1); void check(); }, 5000);
    return () => clearTimeout(timer);
  }, [order.status, attempts]);

  const done = order.status === "fulfilled";
  const failed = order.status === "canceled";
  return (
    <section className={`rounded-xl border p-5 ${done ? "border-emerald-400/40 bg-emerald-500/10" : failed ? "border-red-400/40 bg-red-500/10" : "border-white/15 bg-black/25"}`} aria-live="polite">
      <div className="flex items-start gap-3">
        <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg ${done ? "bg-emerald-400/20 text-emerald-300" : failed ? "bg-red-400/20 text-red-300" : "bg-amber-400/15 text-amber-300"}`}>
          {done ? <CheckCircle2 size={22} /> : failed ? <XCircle size={22} /> : order.mode === "api" ? <CreditCard size={22} /> : <Clock3 size={22} />}
        </div>
        <div className="min-w-0">
          <h1 className="text-base font-bold text-white">{order.offerTitle}</h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{order.message}</p>
          <p className="mt-1 text-[11px] text-slate-500">Заказ {order.orderId.slice(0, 8)} · {order.mode === "api" ? "проверка через API ЮKassa" : "ссылка на оплату"}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {!done && order.paymentUrl && (
          <a href={order.paymentUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e8831f] to-[#bd5d0a] px-4 py-2.5 text-xs font-black uppercase text-white">
            <ExternalLink size={14} /> Открыть оплату
          </a>
        )}
        {!done && !failed && (
          <button onClick={() => void check()} disabled={checking} className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-200">
            {checking ? <Loader2 size={14} className="animate-spin" /> : null} Проверить оплату
          </button>
        )}
        {done && <span className="rounded-lg bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-200">Набор уже в Ангаре</span>}
      </div>
    </section>
  );
}
