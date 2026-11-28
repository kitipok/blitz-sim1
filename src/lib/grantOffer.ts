import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { containerDrops, playerContainers, playerTanks, players, soldCollectibles } from "@/db/schema";
import type { DonationOffer } from "@/data/donationOffers";
import { TANKS_BY_ID, getTankValue } from "@/data/tanks";

/** Grants an entire bundle exactly once per call (tank, currencies and containers). */
export async function grantOfferToPlayer(playerId: number, offer: DonationOffer, source: string) {
  return db.transaction(async (tx) => {
    const [player] = await tx.select().from(players).where(eq(players.id, playerId)).for("update");
    if (!player) throw new Error("PLAYER_NOT_FOUND");
    const tank = TANKS_BY_ID[offer.tankId];
    let compensationGold = 0;
    let compensationCredits = 0;
    let grantedTank = false;
    if (tank) {
      const [owned] = await tx.select({ id: playerTanks.id }).from(playerTanks)
        .where(and(eq(playerTanks.playerId, playerId), eq(playerTanks.tankId, tank.id))).limit(1);
      if (owned) {
        const value = getTankValue(tank);
        compensationGold = value.gold;
        compensationCredits = value.credits;
      } else {
        await tx.insert(playerTanks).values({ playerId, tankId: tank.id });
        await tx.delete(soldCollectibles).where(and(eq(soldCollectibles.playerId, playerId), eq(soldCollectibles.tankId, tank.id)));
        grantedTank = true;
      }
    }
    await tx.update(players).set({
      gold: sql`${players.gold} + ${offer.gold + compensationGold}`,
      credits: sql`${players.credits} + ${offer.credits + compensationCredits}`,
      freeXp: sql`${players.freeXp} + ${offer.freeXp}`,
      snowGlobes: sql`${players.snowGlobes} + ${offer.snowGlobes ?? 0}`,
      mysteryCerts: sql`${players.mysteryCerts} + ${offer.mysteryCerts ?? 0}`,
    }).where(eq(players.id, playerId));
    for (const item of offer.containers) {
      const [existing] = await tx.select({ id: playerContainers.id }).from(playerContainers)
        .where(and(eq(playerContainers.playerId, playerId), eq(playerContainers.containerId, item.id))).limit(1);
      if (existing) {
        await tx.update(playerContainers).set({ quantity: sql`${playerContainers.quantity} + ${item.quantity}` }).where(eq(playerContainers.id, existing.id));
      } else {
        await tx.insert(playerContainers).values({ playerId, containerId: item.id, quantity: item.quantity });
      }
    }
    await tx.insert(containerDrops).values({
      playerId, containerId: `offer:${offer.id}`,
      rewardType: tank && grantedTank ? "tank" : "gold",
      rewardId: tank && grantedTank ? tank.id : "gold",
      rewardName: `Набор «${offer.title}» · ${source}`,
      rewardAmount: tank && grantedTank ? 1 : offer.gold,
      rarity: tank?.rarity ?? "premium", isCompensation: false,
    });
    return { grantedTank, compensationGold, compensationCredits };
  });
}
