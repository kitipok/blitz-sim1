import { db } from "@/db";
import {
  players,
  playerTanks,
  playerContainers,
  containerDrops,
  battleLogs,
  soldCollectibles,
  playerCosmetics,
  purchasedBundles,
} from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { STARTER_TANK_IDS, TANKS_BY_ID } from "@/data/tanks";
import { STARTER_CONTAINERS } from "@/data/containers";
import {
  COSMETICS_BY_ID,
  DEFAULT_AVATAR,
  DEFAULT_HANGAR_BG,
  DEFAULT_PROFILE_BG,
  STARTER_COSMETICS,
} from "@/data/cosmetics";

const PLAYER_COOKIE = "wot_blitz_player_id";

export async function getOrCreatePlayerId(): Promise<number> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PLAYER_COOKIE)?.value;
  if (raw) {
    const parsed = Number(raw);
    if (Number.isInteger(parsed) && parsed > 0) {
      const existing = await db
        .select({ id: players.id })
        .from(players)
        .where(eq(players.id, parsed))
        .limit(1);
      if (existing.length > 0) {
        return existing[0].id;
      }
    }
  }

  // Fallback: pick first player if exists, or create a brand-new seeded commander
  const first = await db.select({ id: players.id }).from(players).limit(1);
  if (first.length > 0) {
    return first[0].id;
  }

  return await createSeededPlayer();
}

export async function createSeededPlayer(nickname = "Commander_Blitz"): Promise<number> {
  const [inserted] = await db
    .insert(players)
    .values({
      nickname,
      credits: 1500000,
      gold: 15000,
      freeXp: 25000,
      selectedTankId: "t-34-85-rudy",
      premiumDays: 7,
    })
    .returning();

  const playerId = inserted.id;

  await db.insert(playerTanks).values(
    STARTER_TANK_IDS.map((tankId) => ({
      playerId,
      tankId,
      battles: 0,
      wins: 0,
      damageDealt: 0,
      kills: 0,
      mastery: 0,
    }))
  );

  await db.insert(playerContainers).values(
    STARTER_CONTAINERS.map((c) => ({
      playerId,
      containerId: c.containerId,
      quantity: c.quantity,
    }))
  );

  await db.insert(playerCosmetics).values(
    STARTER_COSMETICS.map((itemId) => ({
      playerId,
      itemId,
      kind: COSMETICS_BY_ID[itemId]?.kind ?? "avatar",
    }))
  );

  return playerId;
}

export async function getUnlockedCosmeticIds(playerId: number): Promise<string[]> {
  const rows = await db
    .select({ itemId: playerCosmetics.itemId })
    .from(playerCosmetics)
    .where(eq(playerCosmetics.playerId, playerId));
  return rows.map((r) => r.itemId);
}

/** Grant a cosmetic if not owned yet; returns true when newly unlocked. */
export async function unlockCosmetic(playerId: number, itemId: string): Promise<boolean> {
  const cosmetic = COSMETICS_BY_ID[itemId];
  if (!cosmetic) return false;
  const rows = await db
    .select({ itemId: playerCosmetics.itemId })
    .from(playerCosmetics)
    .where(eq(playerCosmetics.playerId, playerId));
  if (rows.some((r) => r.itemId === itemId)) return false;
  await db.insert(playerCosmetics).values({ playerId, itemId, kind: cosmetic.kind });
  return true;
}

/** Make sure starter cosmetics exist for older accounts. */
export async function ensureStarterCosmetics(playerId: number, owned: string[]) {
  const missing = STARTER_COSMETICS.filter((id) => !owned.includes(id));
  if (missing.length === 0) return;
  await db.insert(playerCosmetics).values(
    missing.map((itemId) => ({
      playerId,
      itemId,
      kind: COSMETICS_BY_ID[itemId]?.kind ?? "avatar",
    }))
  );
}

export async function getFullPlayerState(playerId: number) {
  const [player] = await db
    .select()
    .from(players)
    .where(eq(players.id, playerId))
    .limit(1);

  if (!player) {
    throw new Error("Player not found");
  }

  const ownedRows = await db
    .select()
    .from(playerTanks)
    .where(eq(playerTanks.playerId, playerId));

  // Keep only valid catalog tanks and enrich
  const ownedTanks = ownedRows
    .map((row) => {
      const def = TANKS_BY_ID[row.tankId];
      if (!def) return null;
      return {
        ...row,
        def,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.def.tier - a.def.tier || a.def.name.localeCompare(b.def.name, "ru"));

  const containers = await db
    .select()
    .from(playerContainers)
    .where(eq(playerContainers.playerId, playerId));

  const recentDrops = await db
    .select()
    .from(containerDrops)
    .where(eq(containerDrops.playerId, playerId))
    .orderBy(desc(containerDrops.id))
    .limit(30);

  const recentBattles = await db
    .select()
    .from(battleLogs)
    .where(eq(battleLogs.playerId, playerId))
    .orderBy(desc(battleLogs.id))
    .limit(20);

  const soldRows = await db
    .select()
    .from(soldCollectibles)
    .where(eq(soldCollectibles.playerId, playerId))
    .orderBy(desc(soldCollectibles.id));

  const bundleRows = await db
    .select({ bundleId: purchasedBundles.bundleId })
    .from(purchasedBundles)
    .where(eq(purchasedBundles.playerId, playerId));
  const purchasedBundleIds = bundleRows.map((r) => r.bundleId);

  // Cosmetics: unlocked from containers only (starter set is granted once)
  // Starter cosmetics are granted once; re-read so the client always sees them
  const beforeCosmetics = await getUnlockedCosmeticIds(playerId);
  await ensureStarterCosmetics(playerId, beforeCosmetics);
  const unlockedCosmetics = await getUnlockedCosmeticIds(playerId);

  // Ensure selectedTankId belongs to owned tanks
  let selectedTankId = player.selectedTankId;
  const patch: Partial<typeof player> = {};
  if (!ownedTanks.some((t) => t.tankId === selectedTankId) && ownedTanks.length > 0) {
    selectedTankId = ownedTanks[0].tankId;
    patch.selectedTankId = selectedTankId;
  }

  // Selected cosmetics must be unlocked; otherwise fall back to the starter ones
  let hangarBg = player.hangarBg;
  let profileBg = player.profileBg;
  let avatar = player.avatar;
  if (!unlockedCosmetics.includes(hangarBg)) {
    hangarBg = DEFAULT_HANGAR_BG;
    patch.hangarBg = hangarBg;
  }
  if (!unlockedCosmetics.includes(profileBg)) {
    profileBg = DEFAULT_PROFILE_BG;
    patch.profileBg = profileBg;
  }
  if (!unlockedCosmetics.includes(avatar)) {
    avatar = DEFAULT_AVATAR;
    patch.avatar = avatar;
  }

  if (Object.keys(patch).length > 0) {
    await db.update(players).set(patch).where(eq(players.id, playerId));
  }

  return {
    player: { ...player, selectedTankId, hangarBg, profileBg, avatar },
    ownedTanks,
    containers: containers.filter((c) => c.quantity > 0),
    recentDrops,
    recentBattles,
    soldCollectibles: soldRows,
    unlockedCosmetics,
    purchasedBundleIds,
  };
}
