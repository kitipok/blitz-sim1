import { db } from "@/db";
import {
  players,
  playerTanks,
  playerContainers,
  containerDrops,
  soldCollectibles,
} from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { CONTAINERS_BY_ID, ContainerDef } from "@/data/containers";
import {
  COSMETICS_BY_ID,
  COSMETIC_RARITY_WEIGHT,
  Cosmetic,
} from "@/data/cosmetics";
import { getUnlockedCosmeticIds, unlockCosmetic } from "@/lib/player";
import {
  TANKS_BY_ID,
  TankDef,
  formatTankValue,
  getTankValue,
} from "@/data/tanks";

export interface OpenOutcome {
  containerId: string;
  containerName: string;
  headlineRarity: "collectible" | "premium" | "epic" | "rare";
  tankDrop: {
    tank: TankDef;
    isCompensation: boolean;
    compensationGold: number;
    compensationCredits: number;
  } | null;
  cosmeticDrop: {
    cosmetic: Cosmetic;
    isDuplicate: boolean;
    compensationGold: number;
  } | null;
  gold: number;
  credits: number;
  freeXp: number;
  bonusContainer: ContainerDef | null;
  charmTriggered: string | null;
  /** A Mystery Certificate was added to the storage */
  certificate: boolean;
  /** Event currency / globes for Holiday Gift Boxes & Bundles */
  lights?: number;
  snowGlobes?: number;
  /** Visual 3D animation mode */
  animationKind?: "crate" | "giftbox" | "snowglobe";
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickWeightedTank(poolIds: string[]): TankDef {
  // Slightly weight lower tiers more than Tier X unless pool is purely Tier X,
  // while still keeping exciting high-tier pulls frequent enough to be fun!
  const candidates = poolIds.map((id) => TANKS_BY_ID[id]).filter((t) => t && !t.donationOnly);
  if (!candidates.length) throw new Error("Пул техники контейнера пуст");
  const weights = candidates.map((t) => {
    if (t.tier === 10) return 1.0;
    if (t.tier === 9) return 1.3;
    if (t.tier === 8) return 1.7;
    if (t.tier === 7) return 2.0;
    return 2.2;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

export async function addContainerToInventory(
  playerId: number,
  containerId: string,
  delta: number
) {
  const existing = await db
    .select()
    .from(playerContainers)
    .where(
      and(
        eq(playerContainers.playerId, playerId),
        eq(playerContainers.containerId, containerId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    const nextQty = existing[0].quantity + delta;
    if (nextQty <= 0) {
      await db
        .delete(playerContainers)
        .where(eq(playerContainers.id, existing[0].id));
    } else {
      await db
        .update(playerContainers)
        .set({ quantity: nextQty })
        .where(eq(playerContainers.id, existing[0].id));
    }
  } else if (delta > 0) {
    await db.insert(playerContainers).values({
      playerId,
      containerId,
      quantity: delta,
    });
  }
}

export async function executeContainerOpens(
  playerId: number,
  container: ContainerDef,
  count: number
): Promise<OpenOutcome[]> {
  const [playerRow] = await db
    .select()
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1);

  if (!playerRow) {
    throw new Error("Player not found");
  }

  const ownedRows = await db
    .select({ tankId: playerTanks.tankId })
    .from(playerTanks)
    .where(eq(playerTanks.playerId, playerId));
  const ownedSet = new Set(ownedRows.map((r) => r.tankId));

  const unlockedSet = new Set(await getUnlockedCosmeticIds(playerId));

  let goldAcc = playerRow.gold;
  let creditsAcc = playerRow.credits;
  let xpAcc = playerRow.freeXp;
  let goldCharms = playerRow.goldCharms;
  let mysteryCharms = playerRow.mysteryCharms;
  let snowProgress = playerRow.snowGlobeProgress;
  let certs = playerRow.mysteryCerts;
  let pity1 = playerRow.pityMystery1;
  let pity2 = playerRow.pityMystery2;

  const outcomes: OpenOutcome[] = [];

  for (let i = 0; i < count; i++) {
    let gold = randInt(
      container.guaranteedGoldRange[0],
      container.guaranteedGoldRange[1]
    );
    // Round gold to nearest 5 for clean Blitz numbers (0 stays 0, e.g. certificates)
    gold =
      container.guaranteedGoldRange[1] <= 0
        ? 0
        : Math.max(5, Math.round(gold / 5) * 5);

    let credits =
      container.bonusCreditsRange[1] <= 0
        ? 0
        : Math.round(
            randInt(container.bonusCreditsRange[0], container.bonusCreditsRange[1]) / 1000
          ) * 1000;

    let freeXp =
      container.bonusXpRange[1] <= 0
        ? 0
        : Math.round(
            randInt(container.bonusXpRange[0], container.bonusXpRange[1]) / 100
          ) * 100;

    let tankDrop: OpenOutcome["tankDrop"] = null;
    const roll = Math.random() * 100;

    if (roll < container.tankChancePct && container.tankPool.length > 0) {
      // Certificates always give a vehicle the player does not own yet
      const freshPool = container.uniqueTankOnly
        ? container.tankPool.filter((id) => !ownedSet.has(id))
        : container.tankPool;
      const rolledTank = pickWeightedTank(
        freshPool.length > 0 ? freshPool : container.tankPool
      );
      const alreadyOwned = ownedSet.has(rolledTank.id);
      if (alreadyOwned) {
        // Duplicate vehicle: compensate its FULL value (gold for premium /
        // collectible vehicles, credits for researchable ones).
        const value = getTankValue(rolledTank);
        gold += value.gold;
        credits += value.credits;
        tankDrop = {
          tank: rolledTank,
          isCompensation: true,
          compensationGold: value.gold,
          compensationCredits: value.credits,
        };

        await db.insert(containerDrops).values({
          playerId,
          containerId: container.id,
          rewardType: "tank",
          rewardId: rolledTank.id,
          rewardName: `${rolledTank.name} — повтор, компенсация ${formatTankValue(value)}`,
          rewardAmount: value.gold || value.credits,
          rarity: rolledTank.rarity,
          isCompensation: true,
        });
      } else {
        ownedSet.add(rolledTank.id);
        await db.insert(playerTanks).values({
          playerId,
          tankId: rolledTank.id,
        });
        // Remove from soldCollectibles if it was previously sold
        await db
          .delete(soldCollectibles)
          .where(
            and(
              eq(soldCollectibles.playerId, playerId),
              eq(soldCollectibles.tankId, rolledTank.id)
            )
          );

        tankDrop = {
          tank: rolledTank,
          isCompensation: false,
          compensationGold: 0,
          compensationCredits: 0,
        };

        await db.insert(containerDrops).values({
          playerId,
          containerId: container.id,
          rewardType: "tank",
          rewardId: rolledTank.id,
          rewardName: rolledTank.name,
          rewardAmount: 1,
          rarity: rolledTank.rarity,
          isCompensation: false,
        });
      }
    } else {
      await db.insert(containerDrops).values({
        playerId,
        containerId: container.id,
        rewardType: "gold",
        rewardId: "gold",
        rewardName:
          credits > 0
            ? `${gold.toLocaleString("ru-RU")} золота + ${credits.toLocaleString("ru-RU")} серебра`
            : `${gold.toLocaleString("ru-RU")} золота`,
        rewardAmount: gold,
        rarity: gold >= 500 ? "epic" : "rare",
        isCompensation: false,
      });
    }

    // Chain upgrade containers:
    // - Mystery Box I:  every 10th opening GUARANTEES Mystery Box II
    // - Mystery Box II: every 10th opening GUARANTEES Mystery Box III
    // - Black Box chain: box N can drop box N+1 (up to X); the higher the level,
    //   the lower the chance (30% at level 1 down to ~2% at level 9).
    let bonusContainer: ContainerDef | null = null;
    let pityMessage: string | null = null;
    if (container.id === "mystery-box-1") {
      pity1 += 1;
      if (pity1 >= 10) {
        pity1 = 0;
        bonusContainer = CONTAINERS_BY_ID["mystery-box-2"];
        pityMessage = "Гарантия: каждый 10-й Мистический контейнер I даёт Мистический контейнер II!";
      }
    } else if (container.id === "mystery-box-2") {
      pity2 += 1;
      if (pity2 >= 10) {
        pity2 = 0;
        bonusContainer = CONTAINERS_BY_ID["mystery-box-3"];
        pityMessage = "Гарантия: каждый 10-й Мистический контейнер II даёт Мистический контейнер III!";
      }
    } else if (container.chainNext) {
      const m = container.id.match(/-(\d+)$/);
      const level = m ? Number(m[1]) : 1;
      const chance =
        container.chainChancePct !== undefined
          ? container.chainChancePct / 100
          : Math.max(0.02, 0.25 - 0.028 * (level - 1));
      if (Math.random() < chance) {
        bonusContainer = CONTAINERS_BY_ID[container.chainNext] ?? null;
      }
    }

    if (bonusContainer) {
      await addContainerToInventory(playerId, bonusContainer.id, 1);
    }

    // Cosmetic drop (backgrounds & avatars) — guaranteed for cosmetics containers
    let cosmeticDrop: OpenOutcome["cosmeticDrop"] = null;
    if (container.cosmeticPool && container.cosmeticPool.length > 0) {
      const locked = container.cosmeticPool
        .map((id) => COSMETICS_BY_ID[id])
        .filter((c): c is Cosmetic => Boolean(c) && !unlockedSet.has(c.id));

      let picked: Cosmetic | null = null;
      if (locked.length > 0) {
        const weights = locked.map((c) => COSMETIC_RARITY_WEIGHT[c.rarity]);
        const total = weights.reduce((a, b) => a + b, 0);
        let roll = Math.random() * total;
        for (let k = 0; k < locked.length; k++) {
          roll -= weights[k];
          if (roll <= 0) {
            picked = locked[k];
            break;
          }
        }
        picked = picked ?? locked[locked.length - 1];
      }

      if (picked) {
        unlockedSet.add(picked.id);
        await unlockCosmetic(playerId, picked.id);
        cosmeticDrop = { cosmetic: picked, isDuplicate: false, compensationGold: 0 };
        await db.insert(containerDrops).values({
          playerId,
          containerId: container.id,
          rewardType: "cosmetic",
          rewardId: picked.id,
          rewardName: `${picked.name} (${picked.kind === "avatar" ? "аватар" : picked.kind === "hangar" ? "фон ангара" : "фон профиля"})`,
          rewardAmount: 1,
          rarity: picked.rarity === "legendary" ? "epic" : "rare",
          isCompensation: false,
        });
      } else {
        // Everything already unlocked — pay out the value of a random pool item
        const pool = container.cosmeticPool
          .map((id) => COSMETICS_BY_ID[id])
          .filter((c): c is Cosmetic => Boolean(c));
        const any = pool[Math.floor(Math.random() * pool.length)];
        const comp = any ? any.value : 1000;
        gold += comp;
        cosmeticDrop = {
          cosmetic: any,
          isDuplicate: true,
          compensationGold: comp,
        };
        await db.insert(containerDrops).values({
          playerId,
          containerId: container.id,
          rewardType: "cosmetic",
          rewardId: any?.id ?? "cosmetic",
          rewardName: `${any?.name ?? "Образ"} — уже есть, компенсация ${comp.toLocaleString("ru-RU")} зол.`,
          rewardAmount: comp,
          rarity: "epic",
          isCompensation: true,
        });
      }
    }

    // Mystery certificate (any premium / collector tank V-X) inside mystic boxes
    let certificate = false;
    if (container.certChancePct && Math.random() * 100 < container.certChancePct) {
      certs += 1;
      certificate = true;
    }

    // Charms progression
    let charmTriggered: string | null = pityMessage;
    if (container.charmsType === "gold") {
      goldCharms += 1;
      if (goldCharms >= 7) {
        goldCharms -= 7;
        gold += 1000;
        charmTriggered = "Собрано 7/7 Талисманов золота: +1 000 Золота!";
      }
    } else if (container.charmsType === "mystery") {
      mysteryCharms += 1;
      if (mysteryCharms >= 10) {
        mysteryCharms -= 10;
        await addContainerToInventory(playerId, "mystery-box-2", 1);
        charmTriggered = "Собрано 10/10 Талисманов мистики: получен Мистический контейнер II!";
      }
    } else if (container.charmsType === "snow") {
      snowProgress += 1;
    }

    goldAcc += gold;
    creditsAcc += credits;
    xpAcc += freeXp;

    let headlineRarity: OpenOutcome["headlineRarity"] = "rare";
    if (tankDrop) {
      headlineRarity =
        tankDrop.tank.rarity === "collectible" ? "collectible" : "premium";
    } else if (cosmeticDrop && !cosmeticDrop.isDuplicate) {
      headlineRarity =
        cosmeticDrop.cosmetic.rarity === "legendary" ||
        cosmeticDrop.cosmetic.rarity === "epic"
          ? "epic"
          : "rare";
    } else if (bonusContainer || certificate || gold >= 600) {
      headlineRarity = "epic";
    }

    outcomes.push({
      containerId: container.id,
      containerName: container.name,
      headlineRarity,
      tankDrop,
      cosmeticDrop,
      gold,
      credits,
      freeXp,
      bonusContainer,
      charmTriggered,
      certificate,
    });
  }

  await db
    .update(players)
    .set({
      gold: goldAcc,
      credits: creditsAcc,
      freeXp: xpAcc,
      goldCharms,
      mysteryCharms,
      snowGlobeProgress: snowProgress,
      mysteryCerts: certs,
      pityMystery1: pity1,
      pityMystery2: pity2,
    })
    .where(eq(players.id, playerId));

  return outcomes;
}
