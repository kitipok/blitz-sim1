import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { playerContainers } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";
import { CONTAINERS_BY_ID } from "@/data/containers";
import {
  addContainerToInventory,
  executeContainerOpens,
} from "@/lib/openContainer";

export async function POST(req: NextRequest) {
  try {
    const playerId = await getOrCreatePlayerId();
    const body = await req.json();
    const containerId = String(body.containerId || "");
    const requestedQty = Math.max(1, Number(body.quantity) || 1);

    const container = CONTAINERS_BY_ID[containerId];
    if (!container) {
      return NextResponse.json(
        { error: "Контейнер не найден" },
        { status: 404 }
      );
    }

    const [inv] = await db
      .select()
      .from(playerContainers)
      .where(
        and(
          eq(playerContainers.playerId, playerId),
          eq(playerContainers.containerId, containerId)
        )
      )
      .limit(1);

    if (!inv || inv.quantity < 1) {
      return NextResponse.json(
        { error: "На складе нет этого контейнера" },
        { status: 400 }
      );
    }

    const openCount = Math.min(inv.quantity, requestedQty, 10);
    await addContainerToInventory(playerId, containerId, -openCount);

    const outcomes = await executeContainerOpens(
      playerId,
      container,
      openCount
    );
    const state = await getFullPlayerState(playerId);
    return NextResponse.json({ state, outcomes });
  } catch (error) {
    console.error("POST /api/containers/open error:", error);
    return NextResponse.json(
      { error: "Ошибка открытия контейнера" },
      { status: 500 }
    );
  }
}
