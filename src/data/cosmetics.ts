export type CosmeticKind = "hangar" | "profile" | "avatar";
export type CosmeticRarity = "common" | "rare" | "epic" | "legendary";
export type AvatarArtId =
  | "helmet"
  | "star"
  | "crosshair"
  | "skull"
  | "eagle"
  | "gear"
  | "wreath"
  | "tiger"
  | "crown"
  | "reactor";

export interface Cosmetic {
  id: string;
  kind: CosmeticKind;
  name: string;
  rarity: CosmeticRarity;
  /** Real artwork (hangar scene / profile banner) */
  image?: string;
  /** Procedural background when no image is used */
  gradient?: string;
  /** SVG avatar key (procedural fallback) */
  avatarArt?: AvatarArtId;
  /** Gold value — paid as compensation when the item is already unlocked */
  value: number;
}

export const COSMETIC_RARITY_META: Record<
  CosmeticRarity,
  { label: string; color: string; bg: string; border: string }
> = {
  common: {
    label: "Обычный",
    color: "#cbd5e1",
    bg: "rgba(148,163,184,0.12)",
    border: "rgba(148,163,184,0.35)",
  },
  rare: {
    label: "Редкий",
    color: "#5bc98a",
    bg: "rgba(72,187,120,0.14)",
    border: "rgba(72,187,120,0.45)",
  },
  epic: {
    label: "Эпический",
    color: "#b98cf0",
    bg: "rgba(159,122,234,0.14)",
    border: "rgba(159,122,234,0.45)",
  },
  legendary: {
    label: "Легендарный",
    color: "#f0b34a",
    bg: "rgba(237,137,54,0.14)",
    border: "rgba(237,137,54,0.5)",
  },
};

export const HANGAR_BACKGROUNDS: Cosmetic[] = [
  {
    id: "hangar_steel",
    kind: "hangar",
    name: "Стальной ангар",
    rarity: "common",
    image: "/images/hangar-bg.jpg",
    value: 400,
  },
  {
    id: "hangar_night",
    kind: "hangar",
    name: "Ночной бокс",
    rarity: "rare",
    gradient:
      "radial-gradient(circle at 50% 78%, #2a3440 0%, #141a22 38%, #080b0f 72%), linear-gradient(#0b0e13, #0b0e13)",
    value: 900,
  },
  {
    id: "hangar_desert",
    kind: "hangar",
    name: "Пустынный бокс",
    rarity: "rare",
    image: "/images/hangar-bg-2.jpg",
    value: 1200,
  },
  {
    id: "hangar_arctic",
    kind: "hangar",
    name: "Арктический бокс",
    rarity: "epic",
    image: "/images/hangar-bg-3.jpg",
    value: 2200,
  },
  {
    id: "hangar_port",
    kind: "hangar",
    name: "Портовый склад",
    rarity: "epic",
    image: "/images/hangar-bg-4.jpg",
    value: 2400,
  },
  {
    id: "hangar_bunker",
    kind: "hangar",
    name: "Подземный бункер",
    rarity: "epic",
    gradient:
      "radial-gradient(ellipse at 50% 88%, rgba(226,140,60,0.28) 0%, transparent 55%), radial-gradient(circle at 50% 40%, #241d16 0%, #12100d 45%, #08070a 80%)",
    value: 2600,
  },
  {
    id: "hangar_orbital",
    kind: "hangar",
    name: "Орбитальный ангар",
    rarity: "legendary",
    image: "/images/hangar-bg-5.jpg",
    value: 5000,
  },
];

export const PROFILE_BACKGROUNDS: Cosmetic[] = [
  {
    id: "profile_default",
    kind: "profile",
    name: "Стандартный (сталь)",
    rarity: "common",
    gradient:
      "radial-gradient(circle at 25% 15%, #1d2733 0%, #10151c 45%, #0a0d12 100%)",
    value: 300,
  },
  {
    id: "profile_bp_dark",
    kind: "profile",
    name: "Боевой пропуск: тьма",
    rarity: "common",
    image: "/cosmetics/profiles/profile_bp_dark.jpg",
    value: 600,
  },
  {
    id: "profile_bp_steel",
    kind: "profile",
    name: "Боевой пропуск: сталь",
    rarity: "rare",
    image: "/cosmetics/profiles/profile_bp_steel.jpg",
    value: 1000,
  },
  {
    id: "profile_neon",
    kind: "profile",
    name: "Неоновые огни",
    rarity: "rare",
    image: "/cosmetics/profiles/profile_neon.jpg",
    value: 1200,
  },
  {
    id: "profile_bp_ember",
    kind: "profile",
    name: "Боевой пропуск: жар",
    rarity: "rare",
    image: "/cosmetics/profiles/profile_bp_ember.jpg",
    value: 1200,
  },
  {
    id: "profile_snow",
    kind: "profile",
    name: "Снег на макушке",
    rarity: "epic",
    image: "/cosmetics/profiles/profile_snow.jpg",
    value: 2000,
  },
  {
    id: "profile_santa",
    kind: "profile",
    name: "Blitz-треки Санты",
    rarity: "epic",
    image: "/cosmetics/profiles/profile_santa.jpg",
    value: 2000,
  },
  {
    id: "profile_onslaught",
    kind: "profile",
    name: "Натиск",
    rarity: "epic",
    image: "/cosmetics/profiles/profile_onslaught.jpg",
    value: 2200,
  },
  {
    id: "profile_crucible",
    kind: "profile",
    name: "Тигель",
    rarity: "epic",
    image: "/cosmetics/profiles/profile_crucible.jpg",
    value: 2200,
  },
  {
    id: "profile_dia",
    kind: "profile",
    name: "День мёртвых",
    rarity: "epic",
    image: "/cosmetics/profiles/profile_dia.jpg",
    value: 2400,
  },
  {
    id: "profile_krampus",
    kind: "profile",
    name: "Крампус Кароль",
    rarity: "epic",
    image: "/cosmetics/profiles/profile_krampus.jpg",
    value: 2400,
  },
  {
    id: "profile_dracula",
    kind: "profile",
    name: "Дракула",
    rarity: "epic",
    image: "/cosmetics/profiles/profile_dracula.jpg",
    value: 2600,
  },
  {
    id: "profile_forever",
    kind: "profile",
    name: "Навсегда твой",
    rarity: "epic",
    image: "/cosmetics/profiles/profile_forever.jpg",
    value: 2600,
  },
  {
    id: "profile_bp_gold",
    kind: "profile",
    name: "Боевой пропуск: золото",
    rarity: "legendary",
    image: "/cosmetics/profiles/profile_bp_gold.jpg",
    value: 5000,
  },
  {
    id: "profile_galactic",
    kind: "profile",
    name: "Галактические богатства",
    rarity: "legendary",
    image: "/cosmetics/profiles/profile_galactic.jpg",
    value: 5000,
  },
  {
    id: "profile_orbital",
    kind: "profile",
    name: "Орбитальный праздник",
    rarity: "legendary",
    image: "/cosmetics/profiles/profile_orbital.jpg",
    value: 5500,
  },
];

export const AVATARS: Cosmetic[] = [
  { id: "avatar_commander", kind: "avatar", name: "Ace Танкист", rarity: "common", image: "/cosmetics/avatars/avatar_commander.png", value: 300 },
  { id: "avatar_pixel_tank", kind: "avatar", name: "Пиксельный танк", rarity: "common", image: "/cosmetics/avatars/avatar_pixel_tank.png", value: 400 },
  { id: "avatar_blitz", kind: "avatar", name: "Blitz", rarity: "common", image: "/cosmetics/avatars/avatar_blitz.png", value: 400 },
  { id: "avatar_snowman", kind: "avatar", name: "Снеговик", rarity: "common", image: "/cosmetics/avatars/avatar_snowman.png", value: 400 },
  { id: "avatar_topgun", kind: "avatar", name: "Топ-ган", rarity: "rare", image: "/cosmetics/avatars/avatar_topgun.png", value: 900 },
  { id: "avatar_caliber", kind: "avatar", name: "Высокий калибр", rarity: "rare", image: "/cosmetics/avatars/avatar_caliber.png", value: 900 },
  { id: "avatar_hawkeye", kind: "avatar", name: "Ястребиный глаз", rarity: "rare", image: "/cosmetics/avatars/avatar_hawkeye.png", value: 900 },
  { id: "avatar_snow", kind: "avatar", name: "Королевская снежинка", rarity: "rare", image: "/cosmetics/avatars/avatar_snow.png", value: 1000 },
  { id: "avatar_moon", kind: "avatar", name: "Мистическая луна", rarity: "rare", image: "/cosmetics/avatars/avatar_moon.png", value: 1000 },
  { id: "avatar_veteran", kind: "avatar", name: "Ветеран Blitz", rarity: "epic", image: "/cosmetics/avatars/avatar_veteran.png", value: 2000 },
  { id: "avatar_tiger", kind: "avatar", name: "Стальной тигр", rarity: "epic", image: "/cosmetics/avatars/avatar_tiger.png", value: 2200 },
  { id: "avatar_wolf", kind: "avatar", name: "Волк Blitz", rarity: "epic", image: "/cosmetics/avatars/avatar_wolf.png", value: 2200 },
  { id: "avatar_eagle", kind: "avatar", name: "Стальной орёл", rarity: "epic", image: "/cosmetics/avatars/avatar_eagle.png", value: 2200 },
  { id: "avatar_golden", kind: "avatar", name: "Золотой тигр", rarity: "epic", image: "/cosmetics/avatars/avatar_golden.png", value: 2400 },
  { id: "avatar_dragon", kind: "avatar", name: "Чародейский дракон", rarity: "epic", image: "/cosmetics/avatars/avatar_dragon.png", value: 2400 },
  { id: "avatar_christmas", kind: "avatar", name: "Рождественский венок", rarity: "rare", image: "/cosmetics/avatars/avatar_christmas.png", value: 1000 },
  { id: "avatar_battle_star", kind: "avatar", name: "Боевая звезда", rarity: "rare", image: "/cosmetics/avatars/avatar_battle_star.png", value: 1000 },
  { id: "avatar_medallion", kind: "avatar", name: "Медальон IV", rarity: "epic", image: "/cosmetics/avatars/avatar_medallion.png", value: 2000 },
  { id: "avatar_kolobanov", kind: "avatar", name: "Медаль Колобанова", rarity: "legendary", image: "/cosmetics/avatars/avatar_kolobanov.png", value: 5000 },
  { id: "avatar_neon_dragon", kind: "avatar", name: "Неоновый дракон", rarity: "legendary", image: "/cosmetics/avatars/avatar_neon_dragon.png", value: 5000 },
  { id: "avatar_space", kind: "avatar", name: "Космический путешественник", rarity: "legendary", image: "/cosmetics/avatars/avatar_space.png", value: 5500 },
  { id: "avatar_blitz5", kind: "avatar", name: "Blitz 5 лет!", rarity: "legendary", image: "/cosmetics/avatars/avatar_blitz5.png", value: 6000 },
  { id: "avatar_order", kind: "avatar", name: "Орден Blitz", rarity: "legendary", image: "/cosmetics/avatars/avatar_order.png", value: 6000 },
  { id: "avatar_tankograph", kind: "avatar", name: "Танкограф IV", rarity: "epic", image: "/cosmetics/avatars/avatar_tankograph.png", value: 2200 },
  { id: "avatar_underwater", kind: "avatar", name: "Подводная угроза", rarity: "epic", image: "/cosmetics/avatars/avatar_underwater.png", value: 2200 },
  { id: "avatar_hott", kind: "avatar", name: "Горячая сталь", rarity: "rare", image: "/cosmetics/avatars/avatar_hott.png", value: 1000 },
  { id: "avatar_elephant", kind: "avatar", name: "Стальной слон", rarity: "epic", image: "/cosmetics/avatars/avatar_elephant.png", value: 2000 },
  { id: "avatar_crouching", kind: "avatar", name: "Крадущийся тигр", rarity: "epic", image: "/cosmetics/avatars/avatar_crouching.png", value: 2200 },
  { id: "avatar_tankery", kind: "avatar", name: "Танковый путь III", rarity: "rare", image: "/cosmetics/avatars/avatar_tankery.png", value: 1000 },
  { id: "avatar_moon_rabbit", kind: "avatar", name: "Лунный заяц", rarity: "rare", image: "/cosmetics/avatars/avatar_moon_rabbit.png", value: 1000 },
];

export const ALL_COSMETICS: Cosmetic[] = [
  ...HANGAR_BACKGROUNDS,
  ...PROFILE_BACKGROUNDS,
  ...AVATARS,
];

export const COSMETICS_BY_ID: Record<string, Cosmetic> = Object.fromEntries(
  ALL_COSMETICS.map((c) => [c.id, c])
);

/** Granted to every new commander */
export const STARTER_COSMETICS = ["hangar_steel", "profile_default", "avatar_commander"];

export const DEFAULT_HANGAR_BG = "hangar_steel";
export const DEFAULT_PROFILE_BG = "profile_default";
export const DEFAULT_AVATAR = "avatar_commander";

export function getCosmetic(id?: string | null): Cosmetic | undefined {
  return id ? COSMETICS_BY_ID[id] : undefined;
}

export function getHangarCosmetic(id?: string | null): Cosmetic {
  return getCosmetic(id) ?? COSMETICS_BY_ID[DEFAULT_HANGAR_BG];
}

export function getProfileCosmetic(id?: string | null): Cosmetic {
  return getCosmetic(id) ?? COSMETICS_BY_ID[DEFAULT_PROFILE_BG];
}

export function getAvatarCosmetic(id?: string | null): Cosmetic {
  return getCosmetic(id) ?? COSMETICS_BY_ID[DEFAULT_AVATAR];
}

/** Rarity-based weights used when a cosmetics container rolls an unlock */
export const COSMETIC_RARITY_WEIGHT: Record<CosmeticRarity, number> = {
  common: 40,
  rare: 28,
  epic: 22,
  legendary: 10,
};
