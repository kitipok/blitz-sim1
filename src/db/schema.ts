import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  nickname: text("nickname").notNull().default("Commander_Blitz"),
  credits: integer("credits").notNull().default(1500000),
  gold: integer("gold").notNull().default(15000),
  freeXp: integer("free_xp").notNull().default(25000),
  selectedTankId: text("selected_tank_id").notNull().default("t-34-85-rudy"),
  battlesCount: integer("battles_count").notNull().default(0),
  winsCount: integer("wins_count").notNull().default(0),
  totalDamage: integer("total_damage").notNull().default(0),
  totalKills: integer("total_kills").notNull().default(0),
  goldCharms: integer("gold_charms").notNull().default(0),
  mysteryCharms: integer("mystery_charms").notNull().default(0),
  snowGlobeProgress: integer("snow_globe_progress").notNull().default(0),
  premiumDays: integer("premium_days").notNull().default(7),
  hangarBg: text("hangar_bg").notNull().default("hangar_steel"),
  profileBg: text("profile_bg").notNull().default("profile_default"),
  avatar: text("avatar").notNull().default("avatar_commander"),
  // Mystery certificates (any premium / collector tank V-X) + pity counters
  mysteryCerts: integer("mystery_certs").notNull().default(0),
  pityMystery1: integer("pity_mystery_1").notNull().default(0),
  pityMystery2: integer("pity_mystery_2").notNull().default(0),
  // "Christmas Tale" / Snow Globe event
  eventLights: integer("event_lights").notNull().default(0),
  snowGlobes: integer("snow_globes").notNull().default(0),
  globeCharms: integer("globe_charms").notNull().default(0),
  eventStage: integer("event_stage").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** Cosmetics (hangar scenes, profile banners, avatars) unlocked from containers */
export const playerCosmetics = pgTable("player_cosmetics", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  itemId: text("item_id").notNull(),
  kind: text("kind").notNull(), // 'hangar' | 'profile' | 'avatar'
  unlockedAt: timestamp("unlocked_at").defaultNow().notNull(),
});

export const playerTanks = pgTable("player_tanks", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  tankId: text("tank_id").notNull(),
  battles: integer("battles").notNull().default(0),
  wins: integer("wins").notNull().default(0),
  damageDealt: integer("damage_dealt").notNull().default(0),
  kills: integer("kills").notNull().default(0),
  mastery: integer("mastery").notNull().default(0),
  camoId: text("camo_id").default("default"),
  acquiredAt: timestamp("acquired_at").defaultNow().notNull(),
});

export const playerContainers = pgTable("player_containers", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  containerId: text("container_id").notNull(),
  quantity: integer("quantity").notNull().default(1),
});

export const containerDrops = pgTable("container_drops", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  containerId: text("container_id").notNull(),
  rewardType: text("reward_type").notNull(), // 'tank' | 'gold' | 'credits' | 'freeXp' | 'container'
  rewardId: text("reward_id").notNull(),
  rewardName: text("reward_name").notNull(),
  rewardAmount: integer("reward_amount").notNull().default(1),
  rarity: text("rarity").notNull(), // 'collectible' | 'premium' | 'epic' | 'rare' | 'common'
  isCompensation: boolean("is_compensation").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const battleLogs = pgTable("battle_logs", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  tankId: text("tank_id").notNull(),
  mapId: text("map_id").notNull(),
  mode: text("mode").notNull(),
  victory: boolean("victory").notNull(),
  damage: integer("damage").notNull().default(0),
  blocked: integer("blocked").notNull().default(0),
  kills: integer("kills").notNull().default(0),
  creditsEarned: integer("credits_earned").notNull().default(0),
  xpEarned: integer("xp_earned").notNull().default(0),
  goldEarned: integer("gold_earned").notNull().default(0),
  mastery: integer("mastery").notNull().default(0),
  durationSec: integer("duration_sec").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const soldCollectibles = pgTable("sold_collectibles", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  tankId: text("tank_id").notNull(),
  restoreCostGold: integer("restore_cost_gold").notNull(),
  soldAt: timestamp("sold_at").defaultNow().notNull(),
});

/** One-time limited bundles purchased in the "Акции" tab */
export const purchasedBundles = pgTable("purchased_bundles", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  bundleId: text("bundle_id").notNull(),
  purchasedAt: timestamp("purchased_at").defaultNow().notNull(),
});

/** A promo code is redeemed once per local player, even on concurrent requests. */
export const promoRedemptions = pgTable(
  "promo_redemptions",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    redeemedAt: timestamp("redeemed_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("promo_redemptions_player_code_unique").on(table.playerId, table.code)]
);

/** Server-created YooKassa orders; a confirmed payment can be fulfilled only once. */
export const donationPayments = pgTable(
  "donation_payments",
  {
    id: text("id").primaryKey(),
    playerId: integer("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
    offerId: text("offer_id").notNull(),
    offerSnapshot: text("offer_snapshot").notNull(),
    amountKopecks: integer("amount_kopecks").notNull(),
    currency: text("currency").notNull().default("RUB"),
    status: text("status").notNull().default("creating"),
    providerPaymentId: text("provider_payment_id"),
    confirmationUrl: text("confirmation_url"),
    /** Signed token embedded in the return URL of a static payment link. */
    returnToken: text("return_token"),
    mode: text("mode").notNull().default("static"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    fulfilledAt: timestamp("fulfilled_at"),
  },
  (table) => [uniqueIndex("donation_payments_provider_unique").on(table.providerPaymentId)]
);

/** Global YooKassa credentials saved by the owner in the settings menu. */
export const paymentProviderSettings = pgTable("payment_provider_settings", {
  id: integer("id").primaryKey().default(1),
  shopId: text("shop_id"),
  secretKey: text("secret_key"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/** Custom YooKassa payment links and settings configured per offer by the owner */
export const offerCustomSettings = pgTable("offer_custom_settings", {
  offerId: text("offer_id").primaryKey(),
  paymentUrl: text("payment_url"),
  customPriceRub: integer("custom_price_rub"),
  customNotes: text("custom_notes"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
