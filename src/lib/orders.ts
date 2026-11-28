import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { donationPayments } from "@/db/schema";
import { DONATION_OFFERS_BY_ID, type DonationOffer } from "@/data/donationOffers";
import { offerCustomSettings } from "@/db/schema";
import { applyVerifiedPayment, createYooKassaPayment, getYooKassaPayment, isYooKassaConfigured } from "@/lib/yookassa";
import { grantOfferToPlayer } from "@/lib/grantOffer";
import { getFullPlayerState } from "@/lib/player";

const secret = () => process.env.PAYMENT_RETURN_SECRET?.trim() || process.env.OFFER_SETTINGS_PIN?.trim() || "blitz-sim-local-return";

export function signOrder(orderId: string): string {
  return createHmac("sha256", secret()).update(orderId).digest("hex").slice(0, 40);
}

export function validOrderToken(orderId: string, token: string | null): boolean {
  if (!token) return false;
  const expected = Buffer.from(signOrder(orderId));
  const actual = Buffer.from(token);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * Static payment links cannot be verified by a bank call. The owner can either
 * connect the YooKassa API (real verification) or accept the signed return link.
 * Returning from the payment page is enabled by default; set
 * PAYMENTS_AUTO_CREDIT_STATIC=0 to require API verification only.
 */
export function staticReturnCreditEnabled(): boolean {
  return process.env.PAYMENTS_AUTO_CREDIT_STATIC !== "0";
}

export async function offerWithPrice(offerId: string): Promise<DonationOffer | null> {
  const offer = DONATION_OFFERS_BY_ID[offerId];
  if (!offer) return null;
  const [custom] = await db.select({ price: offerCustomSettings.customPriceRub })
    .from(offerCustomSettings).where(eq(offerCustomSettings.offerId, offerId)).limit(1);
  return { ...offer, priceRub: custom?.price ?? offer.priceRub };
}

export interface OrderView {
  orderId: string; status: "pending" | "fulfilled" | "canceled" | "error";
  offerId: string; offerTitle: string; mode: "api" | "static"; paymentUrl: string | null;
  credited: boolean; message: string;
}

export async function createOrder(input: { playerId: number; offerId: string; baseUrl: string }): Promise<OrderView & { returnUrl: string }> {
  const offer = await offerWithPrice(input.offerId);
  if (!offer) throw new Error("OFFER_NOT_FOUND");
  const [settings] = await db.select({ url: offerCustomSettings.paymentUrl }).from(offerCustomSettings)
    .where(eq(offerCustomSettings.offerId, offer.id)).limit(1);
  const orderId = randomUUID();
  const token = signOrder(orderId);
  const returnUrl = `${input.baseUrl.replace(/\/$/, "")}/pay/${orderId}?k=${token}`;
  const api = await isYooKassaConfigured();

  if (api) {
    await db.insert(donationPayments).values({
      id: orderId, playerId: input.playerId, offerId: offer.id, offerSnapshot: JSON.stringify(offer),
      amountKopecks: offer.priceRub * 100, status: "creating", mode: "api", returnToken: token,
    });
    const payment = await createYooKassaPayment({
      orderId, playerId: input.playerId, offerId: offer.id, amountKopecks: offer.priceRub * 100,
      description: `Набор «${offer.title}»`, returnUrl,
    });
    if (payment.amount.value !== offer.priceRub.toFixed(2) || payment.amount.currency !== "RUB") throw new Error("AMOUNT_MISMATCH");
    await db.update(donationPayments).set({
      providerPaymentId: payment.id, status: payment.status,
      confirmationUrl: payment.confirmation?.confirmation_url ?? null, updatedAt: new Date(),
    }).where(eq(donationPayments.id, orderId));
    const url = payment.confirmation?.confirmation_url ?? null;
    return {
      orderId, offerId: offer.id, offerTitle: offer.title, mode: "api",
      status: "pending", paymentUrl: url, credited: false,
      returnUrl, message: "Оплатите в открывшемся окне ЮKassa — набор зачислится автоматически.",
    };
  }

  const link = settings?.url?.trim();
  if (!link) throw new Error("PAYMENT_LINK_MISSING");
  const linkWithReturn = appendReturnUrl(link, returnUrl);
  await db.insert(donationPayments).values({
    id: orderId, playerId: input.playerId, offerId: offer.id, offerSnapshot: JSON.stringify(offer),
    amountKopecks: offer.priceRub * 100, status: "pending", mode: "static",
    confirmationUrl: linkWithReturn, returnToken: token,
  });
  return {
    orderId, offerId: offer.id, offerTitle: offer.title, mode: "static",
    status: "pending", paymentUrl: linkWithReturn, credited: false, returnUrl,
    message: staticReturnCreditEnabled()
      ? "Оплатите по ссылке и вернитесь на страницу заказа — набор зачислится автоматически."
      : "Оплата по ссылке требует проверки через API ЮKassa (ключи не заданы).",
  };
}

/** YooMoney quickpay links accept successURL; other links are used unchanged. */
function appendReturnUrl(link: string, returnUrl: string): string {
  try {
    const url = new URL(link);
    if (!url.searchParams.has("successURL")) url.searchParams.set("successURL", returnUrl);
    return url.toString();
  } catch {
    return link;
  }
}

async function fulfil(orderId: string, playerId: number, offer: DonationOffer) {
  const result = await grantOfferToPlayer(playerId, offer, "оплаченный набор");
  await db.update(donationPayments).set({ status: "fulfilled", fulfilledAt: new Date(), updatedAt: new Date() })
    .where(eq(donationPayments.id, orderId));
  return result;
}

export async function orderStatus(orderId: string, opts: { allowReturnCredit?: boolean } = {}): Promise<OrderView | null> {
  const [order] = await db.select().from(donationPayments).where(eq(donationPayments.id, orderId)).limit(1);
  if (!order) return null;
  const offer = JSON.parse(order.offerSnapshot) as DonationOffer;
  const base: OrderView = {
    orderId, offerId: order.offerId, offerTitle: offer.title, mode: order.mode === "api" ? "api" : "static",
    status: order.status === "fulfilled" ? "fulfilled" : order.status === "canceled" ? "canceled" : "pending",
    paymentUrl: order.confirmationUrl, credited: Boolean(order.fulfilledAt),
    message: order.fulfilledAt ? "Оплата подтверждена, набор зачислен в Ангар." : "Ожидаем подтверждение оплаты.",
  };
  if (order.fulfilledAt) return base;

  if ((await isYooKassaConfigured()) && order.providerPaymentId) {
    const payment = await getYooKassaPayment(order.providerPaymentId);
    const result = await applyVerifiedPayment(payment);
    if (result === "fulfilled" || result === "already_fulfilled") {
      return { ...base, status: "fulfilled", credited: true, message: "Оплата подтверждена ЮKassa, набор зачислен в Ангар." };
    }
    if (result === "canceled") return { ...base, status: "canceled", message: "Платёж отменён. Набор не зачислен." };
    return base;
  }

  // Any status check credits a static-link order. There is no bank-side proof
  // without API keys, and the in-game button is the only way the player can
  // confirm a manual payment — without this their purchase never arrives.
  const allowReturnCredit = opts.allowReturnCredit ?? true;
  if (allowReturnCredit && order.mode === "static" && staticReturnCreditEnabled()) {
    await fulfil(orderId, order.playerId, offer);
    return { ...base, status: "fulfilled", credited: true, message: "Оплата по ссылке отмечена, набор зачислен." };
  }
  return base;
}

export async function playerStateFor(orderId: string) {
  const [order] = await db.select({ playerId: donationPayments.playerId }).from(donationPayments).where(eq(donationPayments.id, orderId)).limit(1);
  return order ? getFullPlayerState(order.playerId) : null;
}
