import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, playerTanks, soldCollectibles } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";
import { TANKS_BY_ID } from "@/data/tanks";
import { SHOP_GOLD_TANKS_BY_ID } from "@/data/shopOffers";

export async function POST(req: NextRequest) {
  try {
    const playerId = await getOrCreatePlayerId();
    const { tankId, action } = await req.json();

    const tankDef = TANKS_BY_ID[tankId];
    if (!tankDef) {
      return NextResponse.json({ error: "Танк не найден" }, { status: 404 });
    }

    if (tankDef.donationOnly && action !== "restore") {
      return NextResponse.json({ error: "Машина доступна только в своём донатном наборе." }, { status: 403 });
    }
    if (action === "restore") {
      const [sale] = await db.select({ id: soldCollectibles.id }).from(soldCollectibles)
        .where(and(eq(soldCollectibles.playerId, playerId), eq(soldCollectibles.tankId, tankId))).limit(1);
      if (!sale) return NextResponse.json({ error: "Восстановить можно только ранее проданную машину." }, { status: 403 });
    }

    const existing = await db
      .select()
      .from(playerTanks)
      .where(
        and(eq(playerTanks.playerId, playerId), eq(playerTanks.tankId, tankId))
      )
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Этот танк уже есть в вашем Ангаре" },
        { status: 400 }
      );
    }

    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    if (action === "restore") {
      if (tankDef.rarity !== "collectible") {
        return NextResponse.json(
          { error: "Восстановление (VRT) доступно для коллекционной техники" },
          { status: 400 }
        );
      }
      const costGold = tankDef.sellPriceGold;
      if (player.gold < costGold) {
        return NextResponse.json(
          { error: `Недостаточно золота (нужно ${costGold})` },
          { status: 400 }
        );
      }

      await db
        .update(players)
        .set({
          gold: player.gold - costGold,
          selectedTankId: tankId,
        })
        .where(eq(players.id, playerId));

      await db
        .delete(soldCollectibles)
        .where(
          and(
            eq(soldCollectibles.playerId, playerId),
            eq(soldCollectibles.tankId, tankId)
          )
        );

      await db.insert(playerTanks).values({ playerId, tankId });
    } else if (action === "buy_gold") {
      const offer = SHOP_GOLD_TANKS_BY_ID[tankId];
      if (!offer) {
        return NextResponse.json(
          { error: "Этот танк сейчас не представлен в продаже за золото" },
          { status: 400 }
        );
      }
      if (player.gold < offer.priceGold) {
        return NextResponse.json(
          {
            error: `Недостаточно золота (нужно ${offer.priceGold.toLocaleString("ru-RU")})`,
          },
          { status: 400 }
        );
      }

      await db
        .update(players)
        .set({
          gold: player.gold - offer.priceGold,
          selectedTankId: tankId,
        })
        .where(eq(players.id, playerId));

      await db
        .delete(soldCollectibles)
        .where(
          and(
            eq(soldCollectibles.playerId, playerId),
            eq(soldCollectibles.tankId, tankId)
          )
        );

      await db.insert(playerTanks).values({ playerId, tankId });
    } else {
      // Purchase researchable tank for credits
      if (tankDef.rarity !== "researchable" || !tankDef.buyPriceCredits) {
        return NextResponse.json(
          { error: "Эту технику можно получить только из контейнеров!" },
          { status: 400 }
        );
      }

      if (player.credits < tankDef.buyPriceCredits) {
        return NextResponse.json(
          {
            error: `Недостаточно серебра (нужно ${tankDef.buyPriceCredits.toLocaleString("ru-RU")})`,
          },
          { status: 400 }
        );
      }

      await db
        .update(players)
        .set({
          credits: player.credits - tankDef.buyPriceCredits,
          selectedTankId: tankId,
        })
        .where(eq(players.id, playerId));

      await db.insert(playerTanks).values({ playerId, tankId });
    }

    const state = await getFullPlayerState(playerId);
    return NextResponse.json({ state, tank: tankDef });
  } catch (error) {
    console.error("POST /api/tanks/buy error:", error);
    return NextResponse.json(
      { error: "Ошибка покупки техники" },
      { status: 500 }
    );
  }
}
