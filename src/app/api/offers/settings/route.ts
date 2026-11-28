import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { offerCustomSettings, paymentProviderSettings } from "@/db/schema";
import { DONATION_OFFERS_BY_ID } from "@/data/donationOffers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const [provider] = await db
      .select()
      .from(paymentProviderSettings)
      .where(eq(paymentProviderSettings.id, 1))
      .limit(1);
    const rows = await db.select().from(offerCustomSettings);
    const settingsMap: Record<
      string,
      { paymentUrl?: string; customPriceRub?: number; customNotes?: string }
    > = {};
    for (const row of rows) {
      settingsMap[row.offerId] = {
        paymentUrl: row.paymentUrl || undefined,
        customPriceRub: row.customPriceRub || undefined,
        customNotes: row.customNotes || undefined,
      };
    }
    return NextResponse.json({
      settings: settingsMap,
      provider: {
        shopId: provider?.shopId ?? "",
        secretKey: provider?.secretKey ?? "",
        configured: Boolean(provider?.shopId?.trim() && provider?.secretKey?.trim()),
      },
    });
  } catch (error) {
    console.error("GET /api/offers/settings:", error);
    return NextResponse.json({ settings: {}, provider: { shopId: "", secretKey: "", configured: false } });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { password, offerId, paymentUrl, customPriceRub, customNotes, action, shopId, secretKey } = body;

    if (typeof password !== "string" || password.trim() !== (process.env.OFFER_SETTINGS_PIN?.trim() || "201008")) {
      return NextResponse.json({ error: "Неверный пароль." }, { status: 403 });
    }

    // Global YooKassa credentials: with these, orders verify themselves via API
    // and bundles are credited automatically after payment.
    if (action === "save_credentials") {
      await db
        .insert(paymentProviderSettings)
        .values({
          id: 1,
          shopId: String(shopId ?? "").trim(),
          secretKey: String(secretKey ?? "").trim(),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: paymentProviderSettings.id,
          set: {
            shopId: String(shopId ?? "").trim(),
            secretKey: String(secretKey ?? "").trim(),
            updatedAt: new Date(),
          },
        });
      const live = Boolean(String(shopId ?? "").trim() && String(secretKey ?? "").trim());
      return NextResponse.json({
        success: true,
        configured: live,
        message: live
          ? "Ключи ЮKassa сохранены — оплата и автозачисление включены!"
          : "Ключи удалены — зачисление по статической ссылке (кнопка «Проверить оплату»).",
      });
    }

    const offer = DONATION_OFFERS_BY_ID[String(offerId)];
    if (!offer) return NextResponse.json({ error: "Набор не найден" }, { status: 404 });

    const cleanUrl = typeof paymentUrl === "string" ? paymentUrl.trim() : null;
    const cleanPrice = Number(customPriceRub) > 0 ? Math.round(Number(customPriceRub)) : null;
    const cleanNotes = typeof customNotes === "string" ? customNotes.trim() : null;

    await db
      .insert(offerCustomSettings)
      .values({
        offerId: offer.id,
        paymentUrl: cleanUrl,
        customPriceRub: cleanPrice,
        customNotes: cleanNotes,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: offerCustomSettings.offerId,
        set: {
          paymentUrl: cleanUrl,
          customPriceRub: cleanPrice,
          customNotes: cleanNotes,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({
      success: true,
      message: `Настройки набора «${offer.title}» сохранены!`,
      settings: {
        paymentUrl: cleanUrl || undefined,
        customPriceRub: cleanPrice || undefined,
        customNotes: cleanNotes || undefined,
      },
    });
  } catch (error) {
    console.error("POST /api/offers/settings:", error);
    return NextResponse.json({ error: "Ошибка сохранения настроек" }, { status: 500 });
  }
}
