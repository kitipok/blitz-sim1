// Global tuning for bot battles.
// Reload times in battle are much faster than the nominal hangar values
// so fights stay dynamic.
export const BATTLE_RELOAD_MULT = 0.5; // 2x faster main reload for everyone
export const BATTLE_CLIP_MULT = 0.65; // faster intra-clip reload
export const BATTLE_DURATION_SEC = 240;
// A single tank needs 125 seconds to capture; extra tanks help, capped at three.
export const BASE_CAPTURE_PERCENT_PER_SECOND = 0.8;
export const BASE_CAPTURE_MAX_TANKS = 3;
export const BOT_SPREAD_RAD = 0.032; // bots are not laser-accurate
export const SHELL_SPEED = 150;
