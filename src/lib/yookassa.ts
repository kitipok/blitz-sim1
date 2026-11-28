import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { donationPayments, paymentProviderSettings, playerContainers, playerTanks, players, soldCollectibles } from "@/db/schema";
import type { DonationOffer } from "@/data/donationOffers";
import { TANKS_BY_ID, getTankValue } from "@/data/tanks";

const API = "https://api.yookassa.ru/v3";

export interface YooKassaPayment {
  id: string;
  status: "pending" | "waiting_for_capture" | "succeeded" | "canceled";
  paid: boolean;
  amount: { value: string; currency: string };
  metadata?: { order_id?: string; player_id?: string; offer_id?: string };
  confirmation?: { confirmation_url?: string };
}

/** Credentials come from the settings menu (database) or environment variables. */
export async function credentials(): Promise<{ shopId: string; secretKey: string } | null> {
  try {
    const [row] = await db.select({ shopId: paymentProviderSettings.shopId, secretKey: paymentProviderSettings.secretKey })
      .from(paymentProviderSettings).where(eq(paymentProviderSettings.id, 1)).limit(1);
    if (row?.shopId?.trim() && row?.secretKey?.trim()) return { shopId: row.shopId.trim(), secretKey: row.secretKey.trim() };
  } catch { /* table may not exist yet */ }
  const shopId = process.env.YOOKASSA_SHOP_ID?.trim();
  const secretKey = process.env.YOOKASSA_SECRET_KEY?.trim();
  return shopId && secretKey ? { shopId, secretKey } : null;
}

export async function isYooKassaConfigured(): Promise<boolean> {
  return (await credentials()) !== null;
}

function authorization(creds: { shopId: string; secretKey: string }): string {
  return `Basic ${Buffer.from(`${creds.shopId}:${creds.secretKey}`).toString("base64")}`;
}

async function requestPayment(url: string, init: RequestInit): Promise<YooKassaPayment> {
  const creds = await credentials();
  if (!creds) throw new Error("YOOKASSA_NOT_CONFIGURED");
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: authorization(creds),
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!response.ok) {
    console.error("YooKassa request failed", response.status);
    throw new Error("YOOKASSA_REQUEST_FAILED");
  }
  const payment = (await response.json()) as YooKassaPayment;
  if (!payment.id || !payment.status || !payment.amount) throw new Error("YOOKASSA_BAD_RESPONSE");
  return payment;
}

/** Create one provider payment and a unique hosted payment link for this order. */
export async function createYooKassaPayment(input: {
  orderId: string;
  playerId: number;
  offerId: string;
  amountKopecks: number;
  description: string;
  returnUrl: string;
}): Promise<YooKassaPayment> {
  return requestPayment(`${API}/payments`, {
    method: "POST",
    headers: { "Idempotence-Key": input.orderId },
    body: JSON.stringify({
      amount: { value: (input.amountKopecks / 100).toFixed(2), currency: "RUB" },
      capture: true,
      confirmation: { type: "redirect", return_url: input.returnUrl },
      description: input.description.slice(0, 128),
      metadata: {
        order_id: input.orderId,
        player_id: String(input.playerId),
        offer_id: input.offerId,
      },
    }),
  });
}

/** Always obtain the authoritative payment from YooKassa; never trust the webhook body. */
export async function getYooKassaPayment(paymentId: string): Promise<YooKassaPayment> {
  if (!/^[a-zA-Z0-9-]{10,80}$/.test(paymentId)) throw new Error("INVALID_PAYMENT_ID");
  return requestPayment(`${API}/payments/${encodeURIComponent(paymentId)}`, { method: "GET" });
}

function amountInKopecks(value: string): number | null {
  const match = /^(\d+)\.(\d{2})$/.exec(value);
  if (!match) return null;
  const result = Number(match[1]) * 100 + Number(match[2]);
  return Number.isSafeInteger(result) ? result : null;
}

/**
 * The caller must first fetch `payment` directly from YooKassa with our credentials.
 * Locks the order and player, validates metadata and exact amount, and grants the
 * complete offer atomically. Concurrent webhooks/return checks cannot grant twice.
 */
export async function applyVerifiedPayment(payment: YooKassaPayment): Promise<"fulfilled" | "already_fulfilled" | "pending" | "canceled"> {
  const orderId = payment.metadata?.order_id;
  if (!orderId) throw new Error("PAYMENT_METADATA_MISSING");

  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(donationPayments).where(eq(donationPayments.id, orderId)).for("update");
    if (!order) throw new Error("PAYMENT_ORDER_NOT_FOUND");
    if (order.providerPaymentId && order.providerPaymentId !== payment.id) throw new Error("PAYMENT_ID_MISMATCH");
    if (payment.metadata?.player_id !== String(order.playerId) || payment.metadata?.offer_id !== order.offerId) {
      throw new Error("PAYMENT_METADATA_MISMATCH");
    }
    if (payment.amount.currency !== order.currency || amountInKopecks(payment.amount.value) !== order.amountKopecks) {
      throw new Error("PAYMENT_AMOUNT_MISMATCH");
    }
    if (order.fulfilledAt) return "already_fulfilled";

    if (payment.status === "canceled") {
      await tx.update(donationPayments).set({ status: "canceled", updatedAt: new Date() }).where(eq(donationPayments.id, order.id));
      return "canceled";
    }
    if (payment.status !== "succeeded" || payment.paid !== true) return "pending";

    let offer: DonationOffer;
    try {
      offer = JSON.parse(order.offerSnapshot) as DonationOffer;
    } catch {
      throw new Error("PAYMENT_OFFER_MISMATCH");
    }
    if (!offer || offer.id !== order.offerId || offer.priceRub * 100 !== order.amountKopecks || !Array.isArray(offer.containers)) {
      throw new Error("PAYMENT_OFFER_MISMATCH");
    }
    const tank = TANKS_BY_ID[offer.tankId];
    if (!tank) throw new Error("PAYMENT_TANK_MISSING");

    const [player] = await tx.select().from(players).where(eq(players.id, order.playerId)).for("update");
    if (!player) throw new Error("PAYMENT_PLAYER_MISSING");
    const [owned] = await tx
      .select({ id: playerTanks.id })
      .from(playerTanks)
      .where(and(eq(playerTanks.playerId, order.playerId), eq(playerTanks.tankId, tank.id)))
      .limit(1);

    let compensationGold = 0;
    let compensationCredits = 0;
    if (owned) {
      const value = getTankValue(tank);
      compensationGold = value.gold;
      compensationCredits = value.credits;
    } else {
      await tx.insert(playerTanks).values({ playerId: order.playerId, tankId: tank.id });
      await tx.delete(soldCollectibles).where(and(eq(soldCollectibles.playerId, order.playerId), eq(soldCollectibles.tankId, tank.id)));
    }

    await tx.update(players).set({
      gold: sql`${players.gold} + ${offer.gold + compensationGold}`,
      credits: sql`${players.credits} + ${offer.credits + compensationCredits}`,
      freeXp: sql`${players.freeXp} + ${offer.freeXp}`,
      snowGlobes: sql`${players.snowGlobes} + ${offer.snowGlobes ?? 0}`,
      mysteryCerts: sql`${players.mysteryCerts} + ${offer.mysteryCerts ?? 0}`,
    }).where(eq(players.id, order.playerId));

    for (const item of offer.containers) {
      const [existing] = await tx
        .select({ id: playerContainers.id })
        .from(playerContainers)
        .where(and(eq(playerContainers.playerId, order.playerId), eq(playerContainers.containerId, item.id)))
        .limit(1);
      if (existing) {
        await tx.update(playerContainers).set({ quantity: sql`${playerContainers.quantity} + ${item.quantity}` }).where(eq(playerContainers.id, existing.id));
      } else {
        await tx.insert(playerContainers).values({ playerId: order.playerId, containerId: item.id, quantity: item.quantity });
      }
    }

    await tx.update(donationPayments).set({
      providerPaymentId: payment.id,
      status: "fulfilled",
      updatedAt: new Date(),
      fulfilledAt: new Date(),
    }).where(and(eq(donationPayments.id, order.id), isNull(donationPayments.fulfilledAt)));
    return "fulfilled";
  });
}
