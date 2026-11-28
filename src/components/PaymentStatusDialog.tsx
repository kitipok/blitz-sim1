"use client";

import { AlertCircle, CheckCircle2, Clock3, CreditCard, RefreshCw, X } from "lucide-react";

export type PaymentNotice = {
  orderId: string;
  status: "checking" | "pending" | "fulfilled" | "canceled" | "error";
  message?: string;
};

export default function PaymentStatusDialog({
  notice,
  onCheck,
  onClose,
}: {
  notice: PaymentNotice;
  onCheck: () => void;
  onClose: () => void;
}) {
  const success = notice.status === "fulfilled";
  const failed = notice.status === "canceled" || notice.status === "error";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="payment-title">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#10151c] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${success ? "bg-emerald-500/15 text-emerald-300" : failed ? "bg-red-500/15 text-red-300" : "bg-sky-500/15 text-sky-300"}`}>
            {success ? <CheckCircle2 className="h-6 w-6" /> : failed ? <AlertCircle className="h-6 w-6" /> : <CreditCard className="h-6 w-6" />}
          </div>
          <button onClick={onClose} aria-label="Закрыть" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"><X className="h-5 w-5" /></button>
        </div>
        <h2 id="payment-title" className="mt-4 text-lg font-black text-white">
          {success ? "Набор зачислен" : notice.status === "canceled" ? "Оплата отменена" : failed ? "Не удалось проверить оплату" : notice.status === "checking" ? "Проверяем оплату…" : "Ожидаем подтверждение"}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          {success ? "Оплата подтверждена ЮKassa. Танк и ресурсы уже в Ангаре, контейнеры — на складе." : notice.status === "canceled" ? "Платёж отменён; игровой набор не начислен." : notice.message || "Проверяем статус напрямую в ЮKassa. Иногда подтверждение занимает несколько минут."}
        </p>
        <div className="mt-5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500"><Clock3 className="h-3 w-3" /> Заказ {notice.orderId.slice(0, 8)}</span>
          {!success && notice.status !== "canceled" && <button onClick={onCheck} disabled={notice.status === "checking"} className="flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs font-bold text-sky-100 hover:bg-sky-500/20 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${notice.status === "checking" ? "animate-spin" : ""}`} /> Проверить</button>}
          {success && <button onClick={onClose} className="rounded-lg bg-gradient-to-b from-[#e8831f] to-[#bd5d0a] px-4 py-2 text-xs font-black uppercase text-white">Отлично</button>}
        </div>
      </div>
    </div>
  );
}
