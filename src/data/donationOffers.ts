export interface DonationOffer {
  id: string;
  title: string;
  subtitle: string;
  priceRub: number;
  oldPriceRub?: number;
  accent: string;
  badge: string;
  tankId: string;
  gold: number;
  credits: number;
  freeXp: number;
  containers: { id: string; quantity: number }[];
  snowGlobes?: number;
  mysteryCerts?: number;
}

/**
 * Rich donation bundles packed with massive gold and multiple diverse containers,
 * with accessible prices (from 99 ₽ to 499 ₽).
 */
export const DONATION_OFFERS: DonationOffer[] = [
  {
    id: "donate_starter_fleah",
    title: "Блиц-Новичок: E 25",
    subtitle: "VII E 25 «Блоха», 25 000 золота и микс контейнеров",
    priceRub: 99,
    oldPriceRub: 590,
    accent: "#4ade80",
    badge: "СТАРТ 99 ₽",
    tankId: "e-25",
    gold: 25000,
    credits: 1500000,
    freeXp: 50000,
    containers: [
      { id: "collect-em-all", quantity: 3 },
      { id: "mystery-box-1", quantity: 2 },
      { id: "black-box-1", quantity: 2 },
    ],
  },
  {
    id: "donate_smasher_fury",
    title: "Гроза рандома: Крушитель",
    subtitle: "VII Крушитель, 50 000 золота, Мегаконтейнеры и ящики",
    priceRub: 149,
    oldPriceRub: 990,
    accent: "#ef4444",
    badge: "ИМБА VII • 149 ₽",
    tankId: "smasher",
    gold: 50000,
    credits: 2500000,
    freeXp: 80000,
    containers: [
      { id: "megacontainer", quantity: 3 },
      { id: "mystery-box-1", quantity: 3 },
      { id: "black-box-1", quantity: 3 },
      { id: "collect-em-all", quantity: 3 },
    ],
  },
  {
    id: "donate_assault",
    title: "Штурмовой хищник: Škoda T 56",
    subtitle: "VIII Škoda T 56, 75 000 золота, Снежный шар и 14 контейнеров",
    priceRub: 199,
    oldPriceRub: 1490,
    accent: "#e4a84e",
    badge: "ВЫГОДА ×5 • 199 ₽",
    tankId: "skoda-t-56",
    gold: 75000,
    credits: 3500000,
    freeXp: 120000,
    snowGlobes: 1,
    containers: [
      { id: "megacontainer", quantity: 4 },
      { id: "mystery-box-1", quantity: 4 },
      { id: "black-box-1", quantity: 4 },
      { id: "collect-em-all", quantity: 4 },
    ],
  },
  {
    id: "donate_defender_guard",
    title: "Гвардия: ИС-3 Защитник",
    subtitle: "VIII ИС-3 Защитник, 100 000 золота, Снежный шар и Защитники",
    priceRub: 249,
    oldPriceRub: 1890,
    accent: "#38bdf8",
    badge: "ЗАЩИТНИК • 249 ₽",
    tankId: "is-3-defender",
    gold: 100000,
    credits: 4500000,
    freeXp: 160000,
    snowGlobes: 1,
    containers: [
      { id: "defenders-container", quantity: 4 },
      { id: "megacontainer", quantity: 4 },
      { id: "mystery-box-1", quantity: 4 },
      { id: "black-box-1", quantity: 4 },
    ],
  },
  {
    id: "donate_legend",
    title: "Легенда X: Т-22 ср.",
    subtitle: "X Т-22 ср., 150 000 золота, 2 Снежных шара и Десятка",
    priceRub: 299,
    oldPriceRub: 2490,
    accent: "#58b7e8",
    badge: "ЛЕГЕНДА X • 299 ₽",
    tankId: "t-22-medium",
    gold: 150000,
    credits: 6000000,
    freeXp: 250000,
    snowGlobes: 2,
    mysteryCerts: 1,
    containers: [
      { id: "random-tier-10", quantity: 1 },
      { id: "megacontainer", quantity: 5 },
      { id: "mystery-box-1", quantity: 5 },
      { id: "black-box-1", quantity: 5 },
      { id: "collect-em-all", quantity: 5 },
    ],
  },
  {
    id: "edition_erich_01",
    title: "Erich Konzept I",
    subtitle: "Серия Atelier · немецкий коллекционный прототип IX уровня",
    priceRub: 399,
    oldPriceRub: 3200,
    accent: "#bd8af0",
    badge: "ДОНАТНЫЙ · IX",
    tankId: "erich-konzept-1",
    gold: 250000,
    credits: 10000000,
    freeXp: 500000,
    snowGlobes: 3,
    mysteryCerts: 2,
    containers: [
      { id: "random-tier-10", quantity: 1 },
      { id: "megacontainer", quantity: 7 },
      { id: "mystery-box-1", quantity: 7 },
      { id: "black-box-1", quantity: 7 },
      { id: "collect-em-all", quantity: 7 },
    ],
  },
  {
    id: "edition_murat_01",
    title: "Projet Murat",
    subtitle: "Серия Atelier · французский коллекционный прототип X уровня",
    priceRub: 499,
    oldPriceRub: 4500,
    accent: "#fbbf24",
    badge: "ДОНАТНЫЙ · X",
    tankId: "projet-murat",
    gold: 500000,
    credits: 25000000,
    freeXp: 1000000,
    snowGlobes: 5,
    mysteryCerts: 3,
    containers: [
      { id: "random-tier-10", quantity: 2 },
      { id: "megacontainer", quantity: 10 },
      { id: "mystery-box-1", quantity: 10 },
      { id: "black-box-1", quantity: 10 },
      { id: "collect-em-all", quantity: 10 },
    ],
  },
];

export const DONATION_OFFERS_BY_ID: Record<string, DonationOffer> = Object.fromEntries(
  DONATION_OFFERS.map((offer) => [offer.id, offer])
);
