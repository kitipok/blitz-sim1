import { NextRequest, NextResponse } from "next/server";
import { getOrCreatePlayerId } from "@/lib/player";
import { createOrder, orderStatus, playerStateFor } from "@/lib/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const offerId = typeof body.offerId === "string" ? body.offerId : "";
    const playerId = await getOrCreatePlayerId();
    const base = process.env.APP_BASE_URL?.trim() || req.nextUrl.origin;
    const order = await createOrder({ playerId, offerId, baseUrl: base });
    return NextResponse.json(order);
  } catch (error) {
    const code = error instanceof Error ? error.message : "ORDER_FAILED";
    if (code === "PAYMENT_LINK_MISSING") {
      return NextResponse.json({ error: "Для этого набора ещё не задана ссылка на оплату." }, { status: 409 });
    }
    if (code === "OFFER_NOT_FOUND") return NextResponse.json({ error: "Набор не найден." }, { status: 404 });
    console.error("create order:", error);
    return NextResponse.json({ error: "Не удалось создать заказ. Попробуйте позже." }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  const orderId = req.nextUrl.searchParams.get("orderId") || "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return NextResponse.json({ error: "Некорректный заказ." }, { status: 400 });
  try {
    const view = await orderStatus(orderId);
    if (!view) return NextResponse.json({ error: "Заказ не найден." }, { status: 404 });
    return NextResponse.json({ ...view, state: view.credited ? await playerStateFor(orderId) : null });
  } catch (error) {
    console.error("order status:", error);
    return NextResponse.json({ error: "Не удалось проверить оплату. Повторите попытку." }, { status: 502 });
  }
}
