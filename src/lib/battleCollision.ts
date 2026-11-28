import type { Solid } from "@/lib/battleMaps";

/** Signed overlap depth between a round tank footprint and visible cover. */
function overlap(solid: Solid, x: number, z: number, radius: number): number {
  if (!solid.blocksMove) return 0;
  if (solid.kind === "circle") {
    return Math.max(0, solid.r + radius - Math.hypot(x - solid.x, z - solid.z));
  }

  // Transform the point into the rotated mesh's local coordinate system.
  const yaw = solid.rotationY ?? 0;
  const dx = x - solid.x;
  const dz = z - solid.z;
  const localX = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
  const localZ = Math.sin(yaw) * dx + Math.cos(yaw) * dz;
  const halfW = (solid.localWidth ?? solid.w) / 2;
  const halfD = (solid.localDepth ?? solid.d) / 2;
  const qx = Math.abs(localX) - halfW;
  const qz = Math.abs(localZ) - halfD;
  const signedDistance =
    Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
  return Math.max(0, radius - signedDistance);
}

/**
 * Only visible, explicitly blocking scenery stops tanks. Water and decorative
 * objects are traversable. A tank already touching/inside scenery can always
 * move in a direction that reduces its penetration and escape.
 */
export function canTankMove(
  solids: Solid[],
  arenaRadius: number,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  radius = 0.65
): boolean {
  const boundary = arenaRadius - 0.25;
  if (Math.abs(toX) > boundary || Math.abs(toZ) > boundary) return false;
  for (const solid of solids) {
    if (!solid.blocksMove) continue;
    const nextOverlap = overlap(solid, toX, toZ, radius);
    if (nextOverlap <= 0) continue;
    const previousOverlap = overlap(solid, fromX, fromZ, radius);
    if (previousOverlap <= 0 || nextOverlap > previousOverlap + 1e-5) return false;
  }
  return true;
}

/** Resolve a blocked diagonal move by sliding along either visible edge. */
export function resolveTankMove(
  solids: Solid[],
  arenaRadius: number,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  radius = 0.65
): { x: number; z: number; moved: boolean } {
  if (canTankMove(solids, arenaRadius, fromX, fromZ, toX, toZ, radius)) {
    return { x: toX, z: toZ, moved: true };
  }
  const dx = Math.abs(toX - fromX);
  const dz = Math.abs(toZ - fromZ);
  const attempts = dx >= dz ? [[toX, fromZ], [fromX, toZ]] : [[fromX, toZ], [toX, fromZ]];
  for (const [x, z] of attempts) {
    if (Math.hypot(x - fromX, z - fromZ) > 1e-7 && canTankMove(solids, arenaRadius, fromX, fromZ, x, z, radius)) {
      return { x, z, moved: true };
    }
  }
  return { x: fromX, z: fromZ, moved: false };
}
