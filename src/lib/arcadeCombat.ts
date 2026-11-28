import { gunLimits, type TankDef } from "@/data/tanks";

/** These ratings are arcade balance values, not a real-world ballistics model. */
export type Ammo = 1 | 2 | 3;
export type ArmorPart = "hull" | "turret";
export const AMMO_LABELS = { 1: "ББ", 2: "БП", 3: "ОФ" } as const;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function shellRatings(tank: TankDef, ammo: Ammo) {
  const penScale = ammo === 2 ? 1.32 : ammo === 3 ? 0.45 : 1;
  const damageScale = ammo === 2 ? 0.88 : ammo === 3 ? 1.25 : 1;
  return { pen: Math.round(tank.stats.penetration * penScale), damage: Math.round(tank.stats.alpha * damageScale) };
}

/** Positive pitch points up. Limits are relative to the gun mount, even on hills. */
export function boundedPitch(tank: TankDef, pitch: number) {
  const { down, up } = gunLimits(tank);
  return clamp(pitch, -down * Math.PI / 180, up * Math.PI / 180);
}

export interface ArmorReading {
  pen: number;
  armor: number;
  chance: number;
  sector: string;
  color: "green" | "orange" | "red";
  result: string;
}

/** Both the reticle and the hit resolver call this with the same mesh surface data. */
export function readArmor(
  tank: TankDef, part: ArmorPart, localNormalZ: number, localNormalY: number,
  incidence: number, pen: number, ammo: Ammo
): ArmorReading {
  const top = Math.abs(localNormalY) > 0.86;
  const front = !top && localNormalZ >= 0.5;
  const rear = !top && localNormalZ <= -0.5;
  const surface = front ? "Лоб" : rear ? "Корма" : top ? "Крыша" : "Борт";
  const base = front ? tank.stats.armorFront : tank.stats.armorSide * (rear ? 0.76 : top ? 0.7 : 1);
  const facing = clamp(Math.abs(incidence), 0, 1);
  const reinforcement = (part === "turret" ? 1.22 : 1.05) * (front ? 1.13 : 1);
  const armor = Math.round(base * reinforcement * (1 + (1 - facing) * 1.15));
  // Thick armour and glancing hits may completely stop a shell. A small
  // deflection chance remains even with a large advantage, for either team.
  const rimBounce = facing < 0.21 && ammo !== 3;
  const rollChance = clamp((pen * 1.18 - armor) / Math.max(1, pen * 0.36), 0, 1);
  const chance = rimBounce ? 0 : Math.round(100 * rollChance * (0.94 - 0.12 * (1 - facing)));
  return {
    pen, armor, chance, sector: `${surface} ${part === "turret" ? "башни" : "корпуса"}`,
    color: chance >= 70 ? "green" : chance > 15 ? "orange" : "red",
    result: chance === 0 ? (rimBounce ? "Рикошет" : "Не пробьёт") : chance < 35 ? "Малый шанс" : chance < 70 ? "Спорное пробитие" : "Пробитие вероятно",
  };
}

export const penetrates = (reading: ArmorReading, roll = Math.random()) => roll * 100 < reading.chance;
