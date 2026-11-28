import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { donationPayments, offerCustomSettings } from "@/db/schema";
import { DONATION_OFFERS_BY_ID } from "@/data/donationOffers";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";
import { applyVerifiedPayment, createYooKassaPayment, isYooKassaConfigured } from "@/lib/yookassa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!isYooKassaConfigured()) {
    return NextResponse.json({ error: "Оплата пока не подключена владельцем игры." }, { status: 503 });
  }

  let orderId: string | null = null;
  try {
    const body = await req.json().catch(() => ({}));
    const definition = typeof body.offerId === "string" ? DONATION_OFFERS_BY_ID[body.offerId] : undefined;
    if (!definition) return NextResponse.json({ error: "Набор не найден." }, { status: 404 });

    const [settings] = await db.select({ price: offerCustomSettings.customPriceRub }).from(offerCustomSettings).where(eq(offerCustomSettings.offerId, definition.id)).limit(1);
    const offer = { ...definition, priceRub: settings?.price ?? definition.priceRub };
    const playerId = await getOrCreatePlayerId();
    orderId = randomUUID();
    const base = process.env.APP_BASE_URL?.trim() || req.nextUrl.origin;
    const returnUrl = new URL("/", base);
    if (returnUrl.protocol !== "https:" && returnUrl.hostname !== "localhost" && returnUrl.hostname !== "127.0.0.1") {
      throw new Error("APP_BASE_URL_MUST_USE_HTTPS");
    }
    returnUrl.searchParams.set("payment_order", orderId);

    await db.insert(donationPayments).values({
      id: orderId,
      playerId,
      offerId: offer.id,
      offerSnapshot: JSON.stringify(offer),
      amountKopecks: offer.priceRub * 100,
      status: "creating",
    });

    const payment = await createYooKassaPayment({
      orderId,
      playerId,
      offerId: offer.id,
      amountKopecks: offer.priceRub * 100,
      description: `Игровой набор «${offer.title}»`,
      returnUrl: returnUrl.toString(),
    });

    if (payment.metadata?.order_id !== orderId || payment.metadata?.player_id !== String(playerId) || payment.metadata?.offer_id !== offer.id) {
      throw new Error("PAYMENT_METADATA_MISMATCH");
    }
    if (payment.amount.currency !== "RUB" || payment.amount.value !== offer.priceRub.toFixed(2)) {
      throw new Error("PAYMENT_AMOUNT_MISMATCH");
    }
    await db.update(donationPayments).set({
      providerPaymentId: payment.id,
      status: payment.status,
      updatedAt: new Date(),
    }).where(and(eq(donationPayments.id, orderId), isNull(donationPayments.fulfilledAt)));

    if (payment.status === "succeeded" && payment.paid) {
      await applyVerifiedPayment(payment);
      return NextResponse.json({ fulfilled: true, state: await getFullPlayerState(playerId), orderId });
    }
    const confirmationUrl = payment.confirmation?.confirmation_url;
    if (!confirmationUrl || new URL(confirmationUrl).protocol !== "https:") {
      throw new Error("PAYMENT_CONFIRMATION_URL_MISSING");
    }
    return NextResponse.json({ confirmationUrl, orderId });
  } catch (error) {
    console.error("YooKassa payment creation failed:", error);
    if (orderId) {
      await db.update(donationPayments).set({ status: "error", updatedAt: new Date() })
        .where(and(eq(donationPayments.id, orderId), isNull(donationPayments.fulfilledAt))).catch(() => {});
    }
    return NextResponse.json({ error: "Не удалось создать платёж ЮKassa. Попробуйте позже." }, { status: 502 });
  }
}
