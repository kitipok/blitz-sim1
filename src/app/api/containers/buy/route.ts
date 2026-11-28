import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { eq } from "drizzle-orm";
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
    const quantity = Math.min(10, Math.max(1, Number(body.quantity) || 1));
    const openImmediately = body.openImmediately !== false;

    const container = CONTAINERS_BY_ID[containerId];
    if (!container) {
      return NextResponse.json(
        { error: "Контейнер не найден" },
        { status: 404 }
      );
    }
    if (container.hidden) {
      return NextResponse.json(
        {
          error:
            "Этот контейнер не продаётся — он выпадает цепочкой из контейнера предыдущего уровня",
        },
        { status: 403 }
      );
    }

    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    if (!player) {
      return NextResponse.json({ error: "Профиль не найден" }, { status: 404 });
    }

    // Bundle discount: x5 gives 10% off just like WoT Blitz bundles
    const discount = quantity >= 5 ? 0.9 : 1;
    const totalCost = Math.round(container.price * quantity * discount);

    if (container.currency === "gold") {
      if (player.gold < totalCost) {
        return NextResponse.json(
          {
            error: `Недостаточно золота! Нужно ${totalCost.toLocaleString("ru-RU")} золота.`,
          },
          { status: 400 }
        );
      }
      await db
        .update(players)
        .set({ gold: player.gold - totalCost })
        .where(eq(players.id, playerId));
    } else if (container.currency === "credits") {
      if (player.credits < totalCost) {
        return NextResponse.json(
          {
            error: `Недостаточно серебра! Нужно ${totalCost.toLocaleString("ru-RU")} серебра.`,
          },
          { status: 400 }
        );
      }
      await db
        .update(players)
        .set({ credits: player.credits - totalCost })
        .where(eq(players.id, playerId));
    }

    if (openImmediately) {
      const outcomes = await executeContainerOpens(
        playerId,
        container,
        quantity
      );
      const state = await getFullPlayerState(playerId);
      return NextResponse.json({ state, outcomes });
    } else {
      await addContainerToInventory(playerId, container.id, quantity);
      const state = await getFullPlayerState(playerId);
      return NextResponse.json({ state, outcomes: [] });
    }
  } catch (error) {
    console.error("POST /api/containers/buy error:", error);
    return NextResponse.json(
      { error: "Ошибка покупки контейнера" },
      { status: 500 }
    );
  }
}
