import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  players,
  playerTanks,
  purchasedBundles,
  soldCollectibles,
} from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";
import { SPECIAL_BUNDLES_BY_ID } from "@/data/shopOffers";
import { CONTAINERS_BY_ID } from "@/data/containers";
import { TANKS_BY_ID, getTankValue } from "@/data/tanks";
import { executeContainerOpens, OpenOutcome } from "@/lib/openContainer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const playerId = await getOrCreatePlayerId();
    const body = await req.json().catch(() => ({}));
    const bundleId = String(body.bundleId || "");

    const bundle = SPECIAL_BUNDLES_BY_ID[bundleId];
    if (!bundle) {
      return NextResponse.json({ error: "Акция не найдена" }, { status: 404 });
    }

    // Enforce 1-time limit per player
    const already = await db
      .select({ id: purchasedBundles.id })
      .from(purchasedBundles)
      .where(
        and(
          eq(purchasedBundles.playerId, playerId),
          eq(purchasedBundles.bundleId, bundle.id)
        )
      )
      .limit(1);

    if (already.length > 0) {
      return NextResponse.json(
        { error: "Этот набор уже куплен (доступен только 1 раз)" },
        { status: 400 }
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

    let gold = player.gold;
    let credits = player.credits;
    let freeXp = player.freeXp;
    let mysteryCerts = player.mysteryCerts;
    let snowGlobes = player.snowGlobes;
    let eventLights = player.eventLights;
    let selectedTankId = player.selectedTankId;

    if (bundle.currency === "gold") {
      if (gold < bundle.price) {
        return NextResponse.json(
          {
            error: `Недостаточно золота (нужно ${bundle.price.toLocaleString("ru-RU")})`,
          },
          { status: 400 }
        );
      }
      gold -= bundle.price;
    } else {
      if (credits < bundle.price) {
        return NextResponse.json(
          {
            error: `Недостаточно серебра (нужно ${bundle.price.toLocaleString("ru-RU")})`,
          },
          { status: 400 }
        );
      }
      credits -= bundle.price;
    }

    // Grant direct bundle currencies
    const r = bundle.rewards;
    let bonusGold = r.gold ?? 0;
    let bonusCredits = r.credits ?? 0;
    const bonusXp = r.freeXp ?? 0;
    mysteryCerts += r.mysteryCerts ?? 0;
    snowGlobes += r.snowGlobes ?? 0;
    eventLights += r.eventLights ?? 0;

    // Grant direct bundle tank (or full-value compensation if already owned)
    let heroTankDrop: OpenOutcome["tankDrop"] = null;
    if (r.tankId && TANKS_BY_ID[r.tankId]) {
      const tank = TANKS_BY_ID[r.tankId];
      const existingTank = await db
        .select({ id: playerTanks.id })
        .from(playerTanks)
        .where(
          and(
            eq(playerTanks.playerId, playerId),
            eq(playerTanks.tankId, tank.id)
          )
        )
        .limit(1);

      if (existingTank.length > 0) {
        const val = getTankValue(tank);
        bonusGold += val.gold;
        bonusCredits += val.credits;
        heroTankDrop = {
          tank,
          isCompensation: true,
          compensationGold: val.gold,
          compensationCredits: val.credits,
        };
      } else {
        await db.insert(playerTanks).values({ playerId, tankId: tank.id });
        await db
          .delete(soldCollectibles)
          .where(
            and(
              eq(soldCollectibles.playerId, playerId),
              eq(soldCollectibles.tankId, tank.id)
            )
          );
        selectedTankId = tank.id;
        heroTankDrop = {
          tank,
          isCompensation: false,
          compensationGold: 0,
          compensationCredits: 0,
        };
      }
    }

    gold += bonusGold;
    credits += bonusCredits;
    freeXp += bonusXp;

    // Persist bundle purchase + base resources BEFORE opening included containers
    await db.insert(purchasedBundles).values({
      playerId,
      bundleId: bundle.id,
    });

    await db
      .update(players)
      .set({
        gold,
        credits,
        freeXp,
        mysteryCerts,
        snowGlobes,
        eventLights,
        selectedTankId,
      })
      .where(eq(players.id, playerId));

    const outcomes: OpenOutcome[] = [];

    // Lead outcome showing the bundle's guaranteed tank / main gift if present
    if (
      heroTankDrop ||
      !r.containers ||
      r.containers.length === 0
    ) {
      outcomes.push({
        containerId: r.snowGlobes ? "holiday-chest-gold" : "megacontainer",
        containerName: `Набор «${bundle.title}»`,
        headlineRarity: heroTankDrop
          ? heroTankDrop.tank.rarity === "collectible"
            ? "collectible"
            : "premium"
          : "epic",
        tankDrop: heroTankDrop,
        cosmeticDrop: null,
        gold: bonusGold,
        credits: bonusCredits,
        freeXp: bonusXp,
        bonusContainer: null,
        charmTriggered: r.snowGlobes
          ? `В наборе получен Снежный шар ×${r.snowGlobes} (откройте во вкладке «Ивент»)!`
          : null,
        certificate: Boolean(r.mysteryCerts && r.mysteryCerts > 0),
        lights: r.eventLights,
        snowGlobes: r.snowGlobes,
        animationKind: r.snowGlobes ? "giftbox" : "crate",
      });
    }

    // Open all containers included in the bundle right away!
    for (const item of r.containers ?? []) {
      const def = CONTAINERS_BY_ID[item.id];
      if (!def) continue;
      const sub = await executeContainerOpens(playerId, def, item.qty);
      outcomes.push(...sub);
    }

    const state = await getFullPlayerState(playerId);
    return NextResponse.json({ state, outcomes, bundleTitle: bundle.title });
  } catch (error) {
    console.error("POST /api/shop/bundle error:", error);
    return NextResponse.json(
      { error: "Ошибка покупки акционного набора" },
      { status: 500 }
    );
  }
}
