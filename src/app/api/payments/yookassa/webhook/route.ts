import { NextRequest, NextResponse } from "next/server";
import { applyVerifiedPayment, getYooKassaPayment, isYooKassaConfigured } from "@/lib/yookassa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Configure payment.succeeded and payment.canceled HTTP notifications in YooKassa. */
export async function POST(req: NextRequest) {
  if (!isYooKassaConfigured()) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  try {
    const notification = await req.json();
    if (notification?.event !== "payment.succeeded" && notification?.event !== "payment.canceled") {
      return NextResponse.json({ ok: true });
    }
    const paymentId = typeof notification?.object?.id === "string" ? notification.object.id : "";
    if (!paymentId) return NextResponse.json({ error: "Missing payment id" }, { status: 400 });

    // Authenticity is established by re-fetching this payment from YooKassa's
    // authenticated API; the notification body itself is never trusted.
    const verified = await getYooKassaPayment(paymentId);
    await applyVerifiedPayment(verified);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("YooKassa webhook failed:", error);
    return NextResponse.json({ error: "Payment verification failed" }, { status: 500 });
  }
}
