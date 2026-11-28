import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";
import { CONTAINERS_BY_ID } from "@/data/containers";
import { executeContainerOpens } from "@/lib/openContainer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const playerId = await getOrCreatePlayerId();
    const body = await req.json().catch(() => ({}));
    const wanted = Math.max(1, Math.min(10, Number(body.quantity) || 1));

    const [p] = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
    if (!p || p.mysteryCerts < 1) {
      return NextResponse.json({ error: "У вас нет Мистических сертификатов" }, { status: 400 });
    }

    const use = Math.min(wanted, p.mysteryCerts);
    await db.update(players).set({ mysteryCerts: p.mysteryCerts - use }).where(eq(players.id, playerId));

    const def = CONTAINERS_BY_ID["mystery-certificate"];
    const outcomes = await executeContainerOpens(playerId, def, use);
    const state = await getFullPlayerState(playerId);
    return NextResponse.json({ state, outcomes });
  } catch (error) {
    console.error("POST /api/certificates/use error:", error);
    return NextResponse.json({ error: "Ошибка использования сертификата" }, { status: 500 });
  }
}
