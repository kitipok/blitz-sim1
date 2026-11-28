import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, playerTanks, soldCollectibles } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";
import { TANKS_BY_ID } from "@/data/tanks";

export async function POST(req: NextRequest) {
  try {
    const playerId = await getOrCreatePlayerId();
    const { tankId } = await req.json();

    const tankDef = TANKS_BY_ID[tankId];
    if (!tankDef) {
      return NextResponse.json({ error: "Танк не найден" }, { status: 404 });
    }

    const ownedRows = await db
      .select()
      .from(playerTanks)
      .where(eq(playerTanks.playerId, playerId));

    if (ownedRows.length <= 1) {
      return NextResponse.json(
        { error: "Нельзя продать последний танк в Ангаре!" },
        { status: 400 }
      );
    }

    const targetRow = ownedRows.find((r) => r.tankId === tankId);
    if (!targetRow) {
      return NextResponse.json(
        { error: "У вас нет этого танка" },
        { status: 400 }
      );
    }

    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    let gainedGold = 0;
    let gainedCredits = 0;

    if (tankDef.rarity === "collectible") {
      gainedGold = tankDef.sellPriceGold;
      await db.insert(soldCollectibles).values({
        playerId,
        tankId,
        restoreCostGold: tankDef.sellPriceGold,
      });
    } else {
      gainedCredits = tankDef.sellPriceCredits;
    }

    await db
      .delete(playerTanks)
      .where(
        and(eq(playerTanks.playerId, playerId), eq(playerTanks.tankId, tankId))
      );

    const remaining = ownedRows.filter((r) => r.tankId !== tankId);
    const nextSelected =
      player.selectedTankId === tankId && remaining.length > 0
        ? remaining[0].tankId
        : player.selectedTankId;

    await db
      .update(players)
      .set({
        gold: player.gold + gainedGold,
        credits: player.credits + gainedCredits,
        selectedTankId: nextSelected,
      })
      .where(eq(players.id, playerId));

    const state = await getFullPlayerState(playerId);
    return NextResponse.json({
      state,
      soldTank: tankDef,
      gainedGold,
      gainedCredits,
    });
  } catch (error) {
    console.error("POST /api/tanks/sell error:", error);
    return NextResponse.json(
      { error: "Ошибка продажи техники" },
      { status: 500 }
    );
  }
}
