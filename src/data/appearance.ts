// Backwards-compatible facade over the cosmetics catalogue.
import {
  HANGAR_BACKGROUNDS as HANGAR_COSMETICS,
  PROFILE_BACKGROUNDS as PROFILE_COSMETICS,
  DEFAULT_HANGAR_BG,
  DEFAULT_PROFILE_BG,
  type Cosmetic,
} from "./cosmetics";

export interface HangarBackground {
  id: string;
  name: string;
  short: string;
  image: string;
  tint: string;
}

export interface ProfileBackground {
  id: string;
  name: string;
  image: string | null;
  gradient: string;
}

const HANGAR_TINT: Record<string, string> = {
  hangar_steel: "#0b0f14",
  hangar_night: "#080b10",
  hangar_desert: "#12100c",
  hangar_arctic: "#0a1017",
  hangar_port: "#0b1014",
  hangar_bunker: "#100c08",
  hangar_orbital: "#080d14",
};

export const HANGAR_BACKGROUNDS: HangarBackground[] = HANGAR_COSMETICS.map((c) => ({
  id: c.id,
  name: c.name,
  short: c.name.split(" ")[0],
  image: c.image ?? "",
  tint: HANGAR_TINT[c.id] ?? "#0a0d12",
}));

export const PROFILE_BACKGROUNDS: ProfileBackground[] = PROFILE_COSMETICS.map((c) => ({
  id: c.id,
  name: c.name,
  image: c.image ?? null,
  gradient: c.gradient ?? "linear-gradient(#0d1116, #07090c)",
}));

export const DEFAULT_HANGAR_BG_ID = DEFAULT_HANGAR_BG;
export const DEFAULT_PROFILE_BG_ID = DEFAULT_PROFILE_BG;

export function getHangarBackground(id?: string | null): HangarBackground {
  return HANGAR_BACKGROUNDS.find((b) => b.id === id) ?? HANGAR_BACKGROUNDS[0];
}

export function getProfileBackground(id?: string | null): ProfileBackground {
  return PROFILE_BACKGROUNDS.find((b) => b.id === id) ?? PROFILE_BACKGROUNDS[0];
}

export type { Cosmetic };
