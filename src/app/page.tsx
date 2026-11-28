import BlitzGameApp, { PlayerStatePayload } from "@/components/BlitzGameApp";
import { getFullPlayerState, getOrCreatePlayerId } from "@/lib/player";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const playerId = await getOrCreatePlayerId();
  const rawState = await getFullPlayerState(playerId);

  // Serialize dates cleanly for Client Component hydration
  const initialState: PlayerStatePayload = {
    player: {
      id: rawState.player.id,
      nickname: rawState.player.nickname,
      credits: rawState.player.credits,
      gold: rawState.player.gold,
      freeXp: rawState.player.freeXp,
      selectedTankId: rawState.player.selectedTankId,
      battlesCount: rawState.player.battlesCount,
      winsCount: rawState.player.winsCount,
      totalDamage: rawState.player.totalDamage,
      totalKills: rawState.player.totalKills,
      goldCharms: rawState.player.goldCharms,
      mysteryCharms: rawState.player.mysteryCharms,
      snowGlobeProgress: rawState.player.snowGlobeProgress,
      premiumDays: rawState.player.premiumDays,
      mysteryCerts: rawState.player.mysteryCerts,
      pityMystery1: rawState.player.pityMystery1,
      pityMystery2: rawState.player.pityMystery2,
      eventLights: rawState.player.eventLights,
      snowGlobes: rawState.player.snowGlobes,
      globeCharms: rawState.player.globeCharms,
      eventStage: rawState.player.eventStage,
      hangarBg: rawState.player.hangarBg,
      profileBg: rawState.player.profileBg,
      avatar: rawState.player.avatar,
    },
    unlockedCosmetics: rawState.unlockedCosmetics,
    purchasedBundleIds: rawState.purchasedBundleIds,
    ownedTanks: rawState.ownedTanks.map((t) => ({
      id: t.id,
      tankId: t.tankId,
      battles: t.battles,
      wins: t.wins,
      damageDealt: t.damageDealt,
      kills: t.kills,
      mastery: t.mastery,
      def: t.def,
    })),
    containers: rawState.containers.map((c) => ({
      containerId: c.containerId,
      quantity: c.quantity,
    })),
    recentDrops: rawState.recentDrops.map((d) => ({
      id: d.id,
      containerId: d.containerId,
      rewardType: d.rewardType,
      rewardId: d.rewardId,
      rewardName: d.rewardName,
      rewardAmount: d.rewardAmount,
      rarity: d.rarity,
      isCompensation: d.isCompensation,
      createdAt: d.createdAt.toISOString(),
    })),
    recentBattles: rawState.recentBattles.map((b) => ({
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
    soldCollectibles: rawState.soldCollectibles.map((s) => ({
      id: s.id,
      tankId: s.tankId,
      restoreCostGold: s.restoreCostGold,
    })),
  };

  const paymentConfigured = Boolean(
    process.env.YOOKASSA_SHOP_ID?.trim() && process.env.YOOKASSA_SECRET_KEY?.trim()
  );
  return <BlitzGameApp initialState={initialState} paymentConfigured={paymentConfigured} />;
}
