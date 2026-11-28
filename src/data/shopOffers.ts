export interface GoldTankOffer {
  tankId: string;
  priceGold: number;
  oldPriceGold?: number;
  tag?: string;
}

/**
 * Featured Tier X & Tier VIII Collector / Premium tanks sold directly for Gold
 * in the "Купить технику" tab.
 */
export const SHOP_GOLD_TANKS: GoldTankOffer[] = [
  // ---- Tier X Collector / Premium ----
  {
    tankId: "vk-90-01-p",
    priceGold: 18500,
    oldPriceGold: 22500,
    tag: "ТОП X",
  },
  {
    tankId: "t-22-medium",
    priceGold: 17500,
    oldPriceGold: 21000,
    tag: "ЛЕГЕНДА X",
  },
  {
    tankId: "carro-45t",
    priceGold: 18000,
    oldPriceGold: 22000,
    tag: "РЕДКИЙ X",
  },
  {
    tankId: "chieftain-mk6",
    priceGold: 16000,
    oldPriceGold: 20000,
    tag: "ДПМ X",
  },
  // ---- Tier VIII Premium & Collector ----
  {
    tankId: "skoda-t-56",
    priceGold: 8500,
    oldPriceGold: 10500,
    tag: "ХИТ VIII",
  },
  {
    tankId: "progetto-46",
    priceGold: 8000,
    oldPriceGold: 10000,
    tag: "ДОЗАРЯДКА",
  },
  {
    tankId: "bourrasque",
    priceGold: 8000,
    oldPriceGold: 9500,
    tag: "БАРАБАН",
  },
  {
    tankId: "chimera",
    priceGold: 8500,
    oldPriceGold: 10500,
    tag: "АЛЬФА 440",
  },
  {
    tankId: "t54e2",
    priceGold: 7500,
    oldPriceGold: 9000,
    tag: "УВН -10°",
  },
  {
    tankId: "su-130pm",
    priceGold: 7000,
    oldPriceGold: 8500,
    tag: "СНАЙПЕР",
  },
  {
    tankId: "obj-252u",
    priceGold: 6500,
    oldPriceGold: 8000,
    tag: "БРОНЯ",
  },
  {
    tankId: "souleater",
    priceGold: 7500,
    oldPriceGold: 9500,
    tag: "КОЛЛЕКЦ.",
  },
];

export const SHOP_GOLD_TANKS_BY_ID: Record<string, GoldTankOffer> =
  Object.fromEntries(SHOP_GOLD_TANKS.map((o) => [o.tankId, o]));

export interface SpecialBundle {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  currency: "gold" | "credits";
  price: number;
  oldPrice: number;
  rewards: {
    tankId?: string;
    gold?: number;
    credits?: number;
    freeXp?: number;
    mysteryCerts?: number;
    snowGlobes?: number;
    eventLights?: number;
    containers?: { id: string; qty: number }[];
  };
}

/**
 * One-time limited bundles ("Акции") — each can only be purchased ONCE per account!
 */
export const SPECIAL_BUNDLES: SpecialBundle[] = [
  {
    id: "bundle_starter_surge",
    title: "Стартовый прорыв",
    subtitle: "Окупает себя золотом сразу + контейнеры и миллион серебра",
    badge: "ВЫГОДА ×4 • 1 РАЗ",
    accent: "#f59e0b",
    currency: "gold",
    price: 950,
    oldPrice: 4800,
    rewards: {
      gold: 2500,
      credits: 1000000,
      freeXp: 15000,
      containers: [
        { id: "collect-em-all", qty: 2 },
        { id: "mystery-box-1", qty: 1 },
      ],
    },
  },
  {
    id: "bundle_smasher_secret",
    title: "Секретный груз: Крушитель",
    subtitle: "Легендарный коллекционный VII Крушитель + золото и Чёрные ящики",
    badge: "−60% • 1 РАЗ",
    accent: "#ef4444",
    currency: "gold",
    price: 3900,
    oldPrice: 9800,
    rewards: {
      tankId: "smasher",
      gold: 1200,
      containers: [{ id: "black-box-1", qty: 2 }],
    },
  },
  {
    id: "bundle_progetto_pack",
    title: "Итальянский ас: Progetto 46",
    subtitle: "Премиум СТ VIII ур. с дозарядкой + серебро и Мегаконтейнер",
    badge: "−58% • 1 РАЗ",
    accent: "#eab308",
    currency: "gold",
    price: 4900,
    oldPrice: 11800,
    rewards: {
      tankId: "progetto-46",
      credits: 1500000,
      freeXp: 30000,
      containers: [{ id: "megacontainer", qty: 1 }],
    },
  },
  {
    id: "bundle_crate_avalanch",
    title: "Охота за джекпотом",
    subtitle: "Целая гора лучших контейнеров со скидкой 65% — открываются сразу!",
    badge: "−65% • 1 РАЗ",
    accent: "#a855f7",
    currency: "gold",
    price: 4500,
    oldPrice: 13300,
    rewards: {
      freeXp: 40000,
      containers: [
        { id: "megacontainer", qty: 2 },
        { id: "mystery-box-1", qty: 2 },
        { id: "black-box-1", qty: 2 },
      ],
    },
  },
  {
    id: "bundle_winter_silver",
    title: "Новогодний обоз за серебро",
    subtitle: "Особая разовая акция за серебро: Снежный шар, золото и огоньки!",
    badge: "ЗА СЕРЕБРО • 1 РАЗ",
    accent: "#38bdf8",
    currency: "credits",
    price: 500000,
    oldPrice: 3500000,
    rewards: {
      gold: 1500,
      freeXp: 35000,
      snowGlobes: 1,
      eventLights: 25,
    },
  },
  {
    id: "bundle_tier10_907",
    title: "Флагман X ур.: Объект 907 + Сертификат",
    subtitle: "Коллекционный СТ X уровня, Мистический сертификат и запас ресурсов",
    badge: "−55% • 1 РАЗ",
    accent: "#0ea5e9",
    currency: "gold",
    price: 11900,
    oldPrice: 26500,
    rewards: {
      tankId: "obj-907",
      credits: 3000000,
      freeXp: 100000,
      mysteryCerts: 1,
      containers: [{ id: "megacontainer", qty: 1 }],
    },
  },
];

export const SPECIAL_BUNDLES_BY_ID: Record<string, SpecialBundle> =
  Object.fromEntries(SPECIAL_BUNDLES.map((b) => [b.id, b]));
