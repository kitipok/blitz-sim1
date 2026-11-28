import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { battleLogs, players, playerTanks } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";
import { TANKS_BY_ID } from "@/data/tanks";
import { addContainerToInventory } from "@/lib/openContainer";

export async function POST(req: NextRequest) {
  try {
    const playerId = await getOrCreatePlayerId();
    const body = await req.json();
    const tankId = String(body.tankId || "");
    const mapId = String(body.mapId || "middleburg");
    const mode = String(body.mode || "encounter_5v5");
    const victory = Boolean(body.victory);
    const damage = Math.max(0, Math.min(25000, Math.round(Number(body.damage) || 0)));
    const blocked = Math.max(0, Math.min(25000, Math.round(Number(body.blocked) || 0)));
    const kills = Math.max(0, Math.min(10, Math.round(Number(body.kills) || 0)));
    const durationSec = Math.max(1, Math.min(600, Math.round(Number(body.durationSec) || 60)));

    const tankDef = TANKS_BY_ID[tankId];
    if (!tankDef) {
      return NextResponse.json({ error: "Танк не найден" }, { status: 404 });
    }

    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.id, playerId))
      .limit(1);

    const [playerTank] = await db
      .select()
      .from(playerTanks)
      .where(
        and(eq(playerTanks.playerId, playerId), eq(playerTanks.tankId, tankId))
      )
      .limit(1);

    if (!player || !playerTank) {
      return NextResponse.json(
        { error: "Танк не найден в ангаре" },
        { status: 404 }
      );
    }

    // Calculate Mastery badge (1..4) based on tier-normalized performance
    const tierFactor = tankDef.tier * 220;
    const score = damage + kills * 450 + blocked * 0.35 + (victory ? 650 : 0);
    let mastery = 0;
    if (score >= tierFactor * 1.95 && victory) mastery = 4; // Мастер
    else if (score >= tierFactor * 1.45) mastery = 3; // 1 степень
    else if (score >= tierFactor * 1.05) mastery = 2; // 2 степень
    else if (score >= tierFactor * 0.7) mastery = 1; // 3 степень

    // Rewards calculation (authentic Blitz economy with Premium tank +50% silver & Prem Acc +50%)
    const baseCredits =
      (victory ? 22000 : 11000) +
      damage * 18 +
      kills * 6500 +
      blocked * 6;
    const premTankMult = 1 + tankDef.creditBonusPct / 100;
    const premAccMult = player.premiumDays > 0 ? 1.5 : 1.0;
    const creditsEarned = Math.round((baseCredits * premTankMult * premAccMult) / 100) * 100;

    const xpEarned = Math.round(
      ((victory ? 650 : 280) + damage * 0.45 + kills * 240) *
        (player.premiumDays > 0 ? 1.5 : 1.0)
    );

    // Reward gold on Victory or Ace/Warrior medals so players can farm gold by playing bots!
    const goldEarned =
      (victory ? 75 : 15) + kills * 20 + (mastery === 4 ? 150 : mastery === 3 ? 60 : 0);

    // Event currency: Lights for the "Christmas Tale" Snow Globe event
    const lightsEarned = victory ? 3 : 1;

    let bonusCrateId: string | null = null;
    if (victory && (mastery >= 3 || kills >= 3 || Math.random() < 0.35)) {
      bonusCrateId = mastery === 4 ? "collect-em-all" : "regular-container";
      await addContainerToInventory(playerId, bonusCrateId, 1);
    }

    await db
      .update(players)
      .set({
        credits: player.credits + creditsEarned,
        freeXp: player.freeXp + xpEarned,
        gold: player.gold + goldEarned,
        battlesCount: player.battlesCount + 1,
        winsCount: player.winsCount + (victory ? 1 : 0),
        totalDamage: player.totalDamage + damage,
        totalKills: player.totalKills + kills,
        eventLights: player.eventLights + lightsEarned,
      })
      .where(eq(players.id, playerId));

    await db
      .update(playerTanks)
      .set({
        battles: playerTank.battles + 1,
        wins: playerTank.wins + (victory ? 1 : 0),
        damageDealt: playerTank.damageDealt + damage,
        kills: playerTank.kills + kills,
        mastery: Math.max(playerTank.mastery, mastery),
      })
      .where(eq(playerTanks.id, playerTank.id));

    await db.insert(battleLogs).values({
      playerId,
      tankId,
      mapId,
      mode,
      victory,
      damage,
      blocked,
      kills,
      creditsEarned,
      xpEarned,
      goldEarned,
      mastery,
      durationSec,
    });

    const state = await getFullPlayerState(playerId);
    return NextResponse.json({
      state,
      summary: {
        victory,
        damage,
        blocked,
        kills,
        creditsEarned,
        xpEarned,
        goldEarned,
        mastery,
        bonusCrateId,
        lightsEarned,
      },
    });
  } catch (error) {
    console.error("POST /api/battles/complete error:", error);
    return NextResponse.json(
      { error: "Ошибка сохранения результатов боя" },
      { status: 500 }
    );
  }
}
