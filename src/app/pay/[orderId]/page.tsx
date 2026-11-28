import { notFound } from "next/navigation";
import Link from "next/link";
import { orderStatus, validOrderToken } from "@/lib/orders";
import OrderPlaque from "@/components/OrderPlaque";

export const dynamic = "force-dynamic";

export default async function PayPage({ params, searchParams }: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { orderId } = await params;
  const { k } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) notFound();
  const signedReturn = validOrderToken(orderId, k ?? null);
  let view = null;
  try { view = await orderStatus(orderId, { allowReturnCredit: signedReturn }); } catch { view = null; }
  if (!view) notFound();
  return (
    <main className="grid min-h-dvh place-items-center bg-[#10151b] px-4 py-10 text-slate-100">
      <div className="w-full max-w-md">
        <div className="mb-3 font-mono text-[10px] tracking-[0.22em] text-amber-300">BLITZ SIM / ОПЛАТА ЗАКАЗА</div>
        <OrderPlaque initial={view} />
        <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-500">
          Страница обновляет статус сама. Возвращаться в игру не нужно — при следующем входе набор уже будет в Ангаре.
        </p>
        <div className="mt-3 text-center"><Link href="/" className="text-xs font-bold text-amber-300">Перейти в игру →</Link></div>
      </div>
    </main>
  );
}
