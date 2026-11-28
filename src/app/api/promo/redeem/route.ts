import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { players, promoRedemptions } from "@/db/schema";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const code = typeof body.code === "string" ? body.code.trim().toLowerCase() : "";
    if (code !== "popa") {
      return NextResponse.json({ error: "Промокод не найден. Проверьте написание." }, { status: 400 });
    }

    const playerId = await getOrCreatePlayerId();
    const redeemed = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(promoRedemptions)
        .values({ playerId, code })
        .onConflictDoNothing()
        .returning({ id: promoRedemptions.id });
      if (!inserted.length) return false;
      await tx.update(players).set({ gold: sql`${players.gold} + 100000` }).where(eq(players.id, playerId));
      return true;
    });

    if (!redeemed) {
      return NextResponse.json({ error: "Этот промокод уже активирован на аккаунте." }, { status: 409 });
    }

    return NextResponse.json({
      message: "Промокод активирован! +100 000 золота",
      rewardGold: 100000,
      state: await getFullPlayerState(playerId),
    });
  } catch (error) {
    console.error("POST /api/promo/redeem:", error);
    return NextResponse.json({ error: "Не удалось активировать промокод." }, { status: 500 });
  }
}
