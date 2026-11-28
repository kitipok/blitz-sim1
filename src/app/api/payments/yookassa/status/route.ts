import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { donationPayments } from "@/db/schema";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";
import { applyVerifiedPayment, getYooKassaPayment, isYooKassaConfigured } from "@/lib/yookassa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const orderId = req.nextUrl.searchParams.get("orderId") || "";
    if (!/^[a-f0-9-]{36}$/i.test(orderId)) {
      return NextResponse.json({ error: "Некорректный номер заказа." }, { status: 400 });
    }
    const playerId = await getOrCreatePlayerId();
    const [order] = await db.select().from(donationPayments)
      .where(and(eq(donationPayments.id, orderId), eq(donationPayments.playerId, playerId))).limit(1);
    if (!order) return NextResponse.json({ error: "Заказ не найден." }, { status: 404 });
    if (order.fulfilledAt) {
      return NextResponse.json({ status: "fulfilled", state: await getFullPlayerState(playerId) });
    }
    if (order.status === "canceled") return NextResponse.json({ status: "canceled" });
    if (!order.providerPaymentId || !isYooKassaConfigured()) {
      return NextResponse.json({ status: order.status === "error" ? "error" : "pending" });
    }
    const payment = await getYooKassaPayment(order.providerPaymentId);
    const status = await applyVerifiedPayment(payment);
    if (status === "fulfilled" || status === "already_fulfilled") {
      return NextResponse.json({ status: "fulfilled", state: await getFullPlayerState(playerId) });
    }
    return NextResponse.json({ status });
  } catch (error) {
    console.error("YooKassa payment check failed:", error);
    return NextResponse.json({ error: "Не удалось проверить оплату. Повторите попытку." }, { status: 502 });
  }
}
