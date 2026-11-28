import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { battleLogs } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getOrCreatePlayerId } from "@/lib/player";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const playerId = await getOrCreatePlayerId();
    const limitRaw = Number(req.nextUrl.searchParams.get("limit") || 100);
    const limit = Math.min(300, Math.max(1, limitRaw));

    const rows = await db
      .select()
      .from(battleLogs)
      .where(eq(battleLogs.playerId, playerId))
      .orderBy(desc(battleLogs.id))
      .limit(limit);

    return NextResponse.json({
      battles: rows.map((b) => ({
        id: b.id,
        tankId: b.tankId,
        mapId: b.mapId,
        mode: b.mode,
        victory: b.victory,
        damage: b.damage,
        blocked: b.blocked,
        kills: b.kills,
        creditsEarned: b.creditsEarned,
        xpEarned: b.xpEarned,
        goldEarned: b.goldEarned,
        mastery: b.mastery,
        durationSec: b.durationSec,
        createdAt: b.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/battles/history error:", error);
    return NextResponse.json({ error: "Не удалось загрузить историю боёв" }, { status: 500 });
  }
}
