import { CONTAINERS_BY_ID } from "./containers";
import { COSMETICS_BY_ID } from "./cosmetics";
import { EVENT_TANK_ID } from "./tanks";

/**
 * "Рождественская сказка" — Snow Globe event, modelled on the real WoT Blitz one:
 *  - win battles to collect Lights, claim rewards stage by stage;
 *  - Holiday Chests (paid with gold or free XP) give Lights + resources and
 *    have a chance to drop a Snow Globe;
 *  - every Snow Globe = 14% for 7 500 gold or one of many tanks, plus 1 part of
 *    the event tank. 10 parts = the event tank GUARANTEED.
 */
export const EVENT_NAME = "Рождественская сказка";
export { EVENT_TANK_ID };

export const LIGHTS_PER_WIN = 3;
export const LIGHTS_PER_LOSS = 1;
export const CHARMS_NEEDED = 10;
export const GLOBE_COMPENSATION_GOLD = 5000;
export const GLOBE_GOLD_PRIZE = { chance: 14, amount: 7500 };

/** Chances (%) — together with the gold prize they sum to 100 */
export const GLOBE_TABLE: { tankId: string; chance: number }[] = [
  { tankId: "smasher", chance: 5 },
  { tankId: "lycan", chance: 6 },
  { tankId: "gravedigger", chance: 6 },
  { tankId: "dracula", chance: 6 },
  { tankId: "helsing", chance: 6 },
  { tankId: "k-91", chance: 6 },
  { tankId: "kpz-70", chance: 5 },
  { tankId: "t-55a", chance: 5 },
  { tankId: "obj-752", chance: 4 },
  { tankId: "concept-1b", chance: 3 },
  { tankId: "cobra", chance: 4 },
  { tankId: "chimera", chance: 7 },
  { tankId: "t54e2", chance: 8 },
  { tankId: "t77", chance: 8 },
  { tankId: "skoda-t-56", chance: 6 },
  { tankId: EVENT_TANK_ID, chance: 1 },
];

export interface StageReward {
  gold?: number;
  credits?: number;
  freeXp?: number;
  globes?: number;
  containers?: { id: string; qty: number }[];
  cosmetic?: string;
}

export interface EventStage {
  n: number;
  /** Total Lights needed */
  at: number;
  reward: StageReward;
}

export const STAGES: EventStage[] = [
  { n: 1, at: 6, reward: { gold: 500 } },
  { n: 2, at: 14, reward: { credits: 300000 } },
  { n: 3, at: 24, reward: { containers: [{ id: "collect-em-all", qty: 1 }] } },
  { n: 4, at: 36, reward: { globes: 1 } },
  { n: 5, at: 50, reward: { gold: 1500, freeXp: 25000 } },
  { n: 6, at: 66, reward: { containers: [{ id: "mystery-box-1", qty: 2 }] } },
  { n: 7, at: 84, reward: { globes: 1 } },
  { n: 8, at: 104, reward: { containers: [{ id: "megacontainer", qty: 2 }] } },
  { n: 9, at: 126, reward: { gold: 1000, cosmetic: "profile_santa" } },
  { n: 10, at: 150, reward: { globes: 2, gold: 5000 } },
];

export interface HolidayChest {
  id: "gold" | "xp";
  name: string;
  currency: "gold" | "freeXp";
  price: number;
  lights: [number, number];
  globeChancePct: number;
  gold: [number, number];
  credits: [number, number];
  freeXp: [number, number];
}

export const CHESTS: Record<"gold" | "xp", HolidayChest> = {
  gold: {
    id: "gold",
    name: "Золотая коробка с подарками",
    currency: "gold",
    price: 2500,
    lights: [10, 100],
    globeChancePct: 10,
    gold: [300, 2000],
    credits: [100000, 400000],
    freeXp: [2000, 8000],
  },
  xp: {
    id: "xp",
    name: "Коробка с подарками за свободный опыт",
    currency: "freeXp",
    price: 50000,
    lights: [5, 50],
    globeChancePct: 3,
    gold: [100, 800],
    credits: [50000, 250000],
    freeXp: [0, 0],
  },
};

export function rewardLabels(r: StageReward): string[] {
  const out: string[] = [];
  if (r.gold) out.push(`${r.gold.toLocaleString("ru-RU")} золота`);
  if (r.credits) out.push(`${r.credits.toLocaleString("ru-RU")} серебра`);
  if (r.freeXp) out.push(`${r.freeXp.toLocaleString("ru-RU")} своб. опыта`);
  if (r.globes) out.push(`Снежный шар ×${r.globes}`);
  for (const c of r.containers ?? []) {
    out.push(`${CONTAINERS_BY_ID[c.id]?.name ?? c.id} ×${c.qty}`);
  }
  if (r.cosmetic) out.push(COSMETICS_BY_ID[r.cosmetic]?.name ?? r.cosmetic);
  return out;
}
