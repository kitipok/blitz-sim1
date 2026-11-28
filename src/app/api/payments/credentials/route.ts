import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { paymentProviderSettings } from "@/db/schema";
import { isYooKassaConfigured } from "@/lib/yookassa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const pin = req.nextUrl.searchParams.get("pin") ?? "";
  if (pin !== (process.env.OFFER_SETTINGS_PIN?.trim() || "201008")) {
    return NextResponse.json({ error: "Неверный пароль." }, { status: 403 });
  }
  try {
    const [row] = await db.select().from(paymentProviderSettings).where(eq(paymentProviderSettings.id, 1)).limit(1);
    return NextResponse.json({ shopId: row?.shopId ?? "", secretKey: row?.secretKey ?? "", configured: await isYooKassaConfigured() });
  } catch {
    return NextResponse.json({ shopId: "", secretKey: "", configured: false });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    if (String(body.password ?? "").trim() !== (process.env.OFFER_SETTINGS_PIN?.trim() || "201008")) {
      return NextResponse.json({ error: "Неверный пароль." }, { status: 403 });
    }
    const shopId = String(body.shopId ?? "").trim();
    const secretKey = String(body.secretKey ?? "").trim();
    await db.insert(paymentProviderSettings).values({ id: 1, shopId, secretKey, updatedAt: new Date() })
      .onConflictDoUpdate({ target: paymentProviderSettings.id, set: { shopId, secretKey, updatedAt: new Date() } });
    return NextResponse.json({
      success: true,
      message: shopId && secretKey ? "Ключи ЮKassa сохранены — оплата и автозачисление включены!" : "Ключи удалены — оплата через API отключена.",
      configured: await isYooKassaConfigured(),
    });
  } catch (error) {
    console.error("save payment credentials:", error);
    return NextResponse.json({ error: "Не удалось сохранить ключи." }, { status: 500 });
  }
}
