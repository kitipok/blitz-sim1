import { NextResponse } from "next/server";
import { db } from "@/db";
import { battleLogs, containerDrops, playerTanks } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getOrCreatePlayerId } from "@/lib/player";
import { TANKS_BY_ID, formatTankValue, getTankValue } from "@/data/tanks";
import { CONTAINERS_BY_ID } from "@/data/containers";

export const dynamic = "force-dynamic";

const RARITY_SCORE: Record<string, number> = {
  collectible: 3,
  premium: 2,
  researchable: 1,
};

export async function GET() {
  try {
    const playerId = await getOrCreatePlayerId();

    const battles = await db.select().from(battleLogs).where(eq(battleLogs.playerId, playerId));
    const tanks = await db.select().from(playerTanks).where(eq(playerTanks.playerId, playerId));
    const drops = await db
      .select()
      .from(containerDrops)
      .where(eq(containerDrops.playerId, playerId))
      .orderBy(desc(containerDrops.id));

    const total = battles.length;
    const wins = battles.filter((b) => b.victory).length;
    const damageSum = battles.reduce((acc, b) => acc + b.damage, 0);
    const bestDamage = battles.reduce((acc, b) => Math.max(acc, b.damage), 0);
    const totalKills = battles.reduce((acc, b) => acc + b.kills, 0);
    const masterBattles = battles.filter((b) => b.mastery === 4).length;
    const masterTanks = tanks.filter((t) => t.mastery >= 4).length;

    // Medals (WoT Blitz style) computed from stored battle results
    const count = (fn: (b: (typeof battles)[number]) => boolean) =>
      battles.filter(fn).length;

    const medals = [
      {
        id: "master",
        name: "Мастер",
        description: "Знак классности «Мастер» за бой",
        earned: count((b) => b.mastery === 4),
        tier: 4,
      },
      {
        id: "first_class",
        name: "1 степень",
        description: "Знак классности первой степени",
        earned: count((b) => b.mastery === 3),
        tier: 3,
      },
      {
        id: "second_class",
        name: "2 степень",
        description: "Знак классности второй степени",
        earned: count((b) => b.mastery === 2),
        tier: 2,
      },
      {
        id: "third_class",
        name: "3 степень",
        description: "Знак классности третьей степени",
        earned: count((b) => b.mastery === 1),
        tier: 1,
      },
      {
        id: "sniper",
        name: "Снайпер",
        description: "3 и более уничтоженных машин за бой",
        earned: count((b) => b.kills >= 3),
        tier: 2,
      },
      {
        id: "warrior",
        name: "Воин",
        description: "5 и более фрагов за бой",
        earned: count((b) => b.kills >= 5),
        tier: 4,
      },
      {
        id: "high_caliber",
        name: "Высокий калибр",
        description: "От 2 200 урона за бой",
        earned: count((b) => b.damage >= 2200),
        tier: 3,
      },
      {
        id: "invader",
        name: "Огонь на поражение",
        description: "От 1 500 урона за бой",
        earned: count((b) => b.damage >= 1500),
        tier: 2,
      },
      {
        id: "hunter",
        name: "Охотник за танками",
        description: "От 3 000 урона за бой",
        earned: count((b) => b.damage >= 3000),
        tier: 4,
      },
      {
        id: "steel_wall",
        name: "Стальная стена",
        description: "От 2 000 заблокированного урона",
        earned: count((b) => b.blocked >= 2000),
        tier: 3,
      },
      {
        id: "defender",
        name: "Защитник",
        description: "Победа при 1 200+ заблокированного урона",
        earned: count((b) => b.victory && b.blocked >= 1200),
        tier: 3,
      },
      {
        id: "survivor",
        name: "Живучий",
        description: "Победа с 2+ фрагами и 1 200+ урона",
        earned: count((b) => b.victory && b.kills >= 2 && b.damage >= 1200),
        tier: 3,
      },
      {
        id: "ace",
        name: "Танкист-ас",
        description: "Знак «Мастер» при 2+ фрагах",
        earned: count((b) => b.mastery === 4 && b.kills >= 2),
        tier: 4,
      },
      {
        id: "support",
        name: "Поддержка",
        description: "Победа в бою длительностью от 2 минут",
        earned: count((b) => b.victory && b.durationSec >= 120),
        tier: 1,
      },
    ];

    const totalMedals = medals.reduce((acc, m) => acc + m.earned, 0);

    const valuableScored: { score: number; item: Record<string, unknown> }[] = [];

    for (const d of drops) {
      if (d.rewardType === "tank" && !d.isCompensation) {
        const tank = TANKS_BY_ID[d.rewardId];
        if (!tank) continue;
        const score = (RARITY_SCORE[tank.rarity] ?? 0) * 100 + tank.tier;
        valuableScored.push({
          score,
          item: {
            id: d.id,
            kind: "tank",
            title: tank.name,
            subtitle: CONTAINERS_BY_ID[d.containerId]?.name ?? "Контейнер",
            rarity: tank.rarity,
            tankId: tank.id,
            amount: 1,
            valueLabel: formatTankValue(getTankValue(tank)),
            createdAt: d.createdAt.toISOString(),
          },
        });
      } else if (d.rewardType === "gold" && d.rewardAmount >= 500) {
        valuableScored.push({
          score: d.rewardAmount / 10000,
          item: {
            id: d.id,
            kind: "gold",
            title: `${d.rewardAmount.toLocaleString("ru-RU")} золота`,
            subtitle: CONTAINERS_BY_ID[d.containerId]?.name ?? "Контейнер",
            rarity: "epic",
            tankId: null,
            amount: d.rewardAmount,
            valueLabel: `${d.rewardAmount.toLocaleString("ru-RU")} золота`,
            createdAt: d.createdAt.toISOString(),
          },
        });
      }
    }

    valuableScored.sort((a, b) => b.score - a.score || Number(b.item.id) - Number(a.item.id));

    return NextResponse.json({
      battles: total,
      wins,
      winrate: total > 0 ? Math.round((wins / total) * 100) : 0,
      avgDamage: total > 0 ? Math.round(damageSum / total) : 0,
      bestDamage,
      totalKills,
      masterBattles,
      masterTanks,
      totalMedals,
      medals,
      valuable: valuableScored.slice(0, 24).map((v) => v.item),
    });
  } catch (error) {
    console.error("GET /api/profile/stats error:", error);
    return NextResponse.json({ error: "Не удалось загрузить статистику" }, { status: 500 });
  }
}
