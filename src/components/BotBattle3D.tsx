"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { TANKS, TankDef, TIER_ROMAN, gunLimits } from "@/data/tanks";
import {
  BATTLE_CLIP_MULT,
  BATTLE_DURATION_SEC,
  BATTLE_RELOAD_MULT,
  BASE_CAPTURE_MAX_TANKS,
  BASE_CAPTURE_PERCENT_PER_SECOND,
  SHELL_SPEED,
} from "@/data/battleConfig";
import { buildTank3D, TankMeshRig } from "@/lib/tank3d";
import { BattleMapId, buildBattleMap } from "@/lib/battleMaps";
import { canTankMove, resolveTankMove } from "@/lib/battleCollision";
import { sfx } from "@/lib/sfx";
import { readArmor, penetrates, shellRatings, boundedPitch, AMMO_LABELS, type Ammo, type ArmorReading } from "@/lib/arcadeCombat";
import TankClassIcon from "./TankClassIcon";
import {
  Crosshair,
  Shield,
  Zap,
  Wrench,
  LogOut,
  Trophy,
  Skull,
  Award,
  Coins,
  RotateCcw,
} from "lucide-react";

export type { BattleMapId } from "@/lib/battleMaps";
export type BattleModeId = "3v3" | "5v5" | "7v7";

export interface BattleResultPayload {
  tankId: string;
  mapId: BattleMapId;
  mode: BattleModeId;
  victory: boolean;
  damage: number;
  blocked: number;
  kills: number;
  durationSec: number;
}

export interface ServerBattleSummary {
  victory: boolean;
  damage: number;
  blocked: number;
  kills: number;
  creditsEarned: number;
  xpEarned: number;
  goldEarned: number;
  mastery: number;
  bonusCrateId: string | null;
  lightsEarned?: number;
}

interface BotBattle3DProps {
  playerTank: TankDef;
  mapId: BattleMapId;
  mode: BattleModeId;
  onComplete: (payload: BattleResultPayload) => Promise<ServerBattleSummary | null>;
  onExit: () => void;
  practice?: boolean;
}

interface UnitState {
  id: string;
  name: string;
  isPlayer: boolean;
  team: "ally" | "enemy";
  tank: TankDef;
  rig: TankMeshRig;
  x: number;
  z: number;
  hullYaw: number;
  turretYaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  reloadTimer: number;
  reloadTotal: number;
  clipRemaining: number;
  damageDealt: number;
  kills: number;
  blocked: number;
  recoil: number;
  waypointX: number;
  waypointZ: number;
  aiThinkTimer: number;
  losTimer: number;
  hasLos: boolean;
  target: UnitState | null;
  prevX: number;
  prevZ: number;
  velX: number;
  velZ: number;
  aiState: "advance" | "engage" | "reposition" | "retreat";
  aimSettle: number;
  skill: number;
}

interface ShellProjectile {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  ownerId: string;
  team: "ally" | "enemy";
  alpha: number;
  pen: number;
  ammoType: 1 | 2 | 3;
  life: number;
  mesh: THREE.Mesh;
}

interface FloatingMsg {
  id: number;
  text: string;
  color: string;
}

const BOT_NAMES = [
  "SteelTiger_RU",
  "KV_Destroyer",
  "Blitz_Hunter",
  "Panzer_Wolf",
  "RedBaron_77",
  "Tankist_Pro",
  "Sniper_Ace",
  "ArmoredFury",
  "IronMaus",
  "Valkyrie_X",
  "Grom_152",
  "ShadowCat",
  "Blitz_Bot",
  "Stalinium",
];

function pickBotTank(targetTier: number): TankDef {
  const pool = TANKS.filter(
    (t) => !t.donationOnly && Math.abs(t.tier - targetTier) <= 1 && t.tier >= 5
  );
  const src = pool.length > 0 ? pool : TANKS.filter((t) => t.tier === targetTier && !t.donationOnly);
  return src[Math.floor(Math.random() * src.length)];
}

function normAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export default function BotBattle3D({
  playerTank,
  mapId,
  mode,
  onComplete,
  onExit,
  practice = false,
}: BotBattle3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);

  const [mapName, setMapName] = useState("");
  const [graphicsError, setGraphicsError] = useState(false);
  const playerArc = gunLimits(playerTank);
  const [hud, setHud] = useState({
    hp: playerTank.stats.hp,
    maxHp: playerTank.stats.hp,
    speed: 0,
    reloadPct: 100,
    reloadLeft: 0,
    clipLeft: playerTank.stats.clipSize || 1,
    ammoType: 1 as 1 | 2 | 3,
    sniper: false,
    damage: 0,
    blocked: 0,
    kills: 0,
    timeLeft: BATTLE_DURATION_SEC,
    capAlly: 0,
    capEnemy: 0,
    allyAlive: 5,
    enemyAlive: 5,
    penStatus: "neutral" as "green" | "orange" | "red" | "neutral",
    aimTargetName: "",
    aimDistance: 0,
    armorReading: null as ArmorReading | null,
    pitchDeg: 0,
    pitchLimited: false,
    cursorX: 50, cursorY: 50,
    repairCd: 0,
    boostCd: 0,
    adrenalineCd: 0,
    adrenalineActive: false,
    boostActive: false,
    allyRoster: [] as { id: string; name: string; tank: TankDef; alive: boolean; hpPct: number }[],
    enemyRoster: [] as { id: string; name: string; tank: TankDef; alive: boolean; hpPct: number }[],
  });

  const [markers, setMarkers] = useState<
    {
      id: string;
      name: string;
      tank: TankDef;
      team: "ally" | "enemy";
      hp: number;
      maxHp: number;
      x: number;
      y: number;
    }[]
  >([]);

  const [floatingMsgs, setFloatingMsgs] = useState<FloatingMsg[]>([]);
  const [hitFlash, setHitFlash] = useState(false);
  const [battleOver, setBattleOver] = useState<{
    victory: boolean;
    reason: string;
    roster: {
      name: string;
      tank: TankDef;
      team: "ally" | "enemy";
      damage: number;
      kills: number;
      isPlayer: boolean;
      alive: boolean;
    }[];
  } | null>(null);
  const [serverSummary, setServerSummary] = useState<ServerBattleSummary | null>(null);

  const controlsRef = useRef({
    w: false,
    s: false,
    a: false,
    d: false,
    q: false,
    e: false,
    sniper: false,
    sniperFov: 22,
    sniperPitch: 0,
    ammoType: 1 as 1 | 2 | 3,
    camYawOffset: 0,
    camPitch: 0.26,
    mouseXNorm: 0,
    mouseYNorm: 0,
    draggingCam: false,
    lastDragX: 0,
    lastDragY: 0,
    fireQueued: false,
    repairTrigger: false,
    boostTrigger: false,
    adrenalineTrigger: false,
  });

  const pushMsg = useCallback((text: string, color: string) => {
    const id = Date.now() + Math.random();
    setFloatingMsgs((prev) => [...prev.slice(-4), { id, text, color }]);
    setTimeout(() => {
      setFloatingMsgs((prev) => prev.filter((m) => m.id !== id));
    }, 1600);
  }, []);

  useEffect(() => {
    const host = mountRef.current;
    if (!host) return;

    const teamSize = mode === "3v3" ? 3 : mode === "7v7" ? 7 : 5;
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 260);

    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); }
    catch { setGraphicsError(true); return; }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    // Build the varied battle map (terrain, props, water, lights)
    const map = buildBattleMap(mapId, scene);
    const { arenaRadius } = map;
    // Shallow, traversable water rather than an invisible circular barrier.
    const heightAt = (x: number, z: number) => {
      let height = map.heightAt(x, z);
      for (const water of map.waters) {
        if (Math.hypot(x - water.x, z - water.z) <= water.r) {
          height = Math.max(height, water.surfaceY - 0.4);
        }
      }
      return height;
    };
    setMapName(map.name);

    // Central capture circle
    const capRing = new THREE.Mesh(
      new THREE.RingGeometry(11.4, 12.2, 48),
      new THREE.MeshBasicMaterial({
        color: "#ffffff",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    capRing.rotation.x = -Math.PI / 2;
    capRing.position.y = heightAt(0, 0) + 0.08;
    scene.add(capRing);
    const capPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 8, 8),
      new THREE.MeshStandardMaterial({ color: "#cfd6dd" })
    );
    capPole.position.set(0, heightAt(0, 0) + 4, 0);
    scene.add(capPole);
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.3, 0.08),
      new THREE.MeshStandardMaterial({ color: "#b4b9c0", side: THREE.DoubleSide })
    );
    flag.position.set(1.1, heightAt(0, 0) + 7.2, 0);
    scene.add(flag);

    // ---------- Units ----------
    const units: UnitState[] = [];
    const usedNames = new Set<string>();
    const pickName = () => {
      const free = BOT_NAMES.filter((n) => !usedNames.has(n));
      const chosen =
        free.length > 0
          ? free[Math.floor(Math.random() * free.length)]
          : `Bot_${Math.floor(Math.random() * 999)}`;
      usedNames.add(chosen);
      return chosen;
    };

    const makeUnit = (
      id: string,
      name: string,
      isPlayer: boolean,
      team: "ally" | "enemy",
      tDef: TankDef,
      sx: number,
      sz: number,
      yaw: number,
      accent: string
    ): UnitState => {
      const rig = buildTank3D(tDef, accent);
      rig.root.position.set(sx, heightAt(sx, sz), sz);
      rig.root.rotation.y = yaw;
      scene.add(rig.root);
      return {
        id,
        name,
        isPlayer,
        team,
        tank: tDef,
        rig,
        x: sx,
        z: sz,
        hullYaw: yaw,
        turretYaw: 0,
        hp: tDef.stats.hp,
        maxHp: tDef.stats.hp,
        alive: true,
        reloadTimer: isPlayer ? 0 : 1 + Math.random() * 2,
        reloadTotal: tDef.stats.reloadSec * BATTLE_RELOAD_MULT,
        clipRemaining: tDef.stats.clipSize || 1,
        damageDealt: 0,
        kills: 0,
        blocked: 0,
        recoil: 0,
        waypointX: sx * 0.6 + (Math.random() - 0.5) * 14,
        waypointZ: (Math.random() - 0.5) * 18,
        aiThinkTimer: 0.5 + Math.random(),
        losTimer: Math.random() * 0.3,
        hasLos: false,
        target: null,
        prevX: sx,
        prevZ: sz,
        velX: 0,
        velZ: 0,
        aiState: "advance",
        aimSettle: 0,
        skill: isPlayer ? 1 : 0.6 + Math.random() * 0.4,
      };
    };

    for (let i = 0; i < teamSize; i++) {
      const isPlayer = i === 0;
      const tDef = isPlayer ? playerTank : pickBotTank(playerTank.tier);
      const sx = (i - (teamSize - 1) / 2) * 8.5;
      units.push(
        makeUnit(
          isPlayer ? "player" : `ally_${i}`,
          isPlayer ? "ВЫ (Командир)" : pickName(),
          isPlayer,
          "ally",
          tDef,
          sx,
          42,
          Math.PI,
          isPlayer ? "#d7a640" : "#3fa36b"
        )
      );
    }
    for (let i = 0; i < teamSize; i++) {
      const tDef = pickBotTank(playerTank.tier);
      const sx = (i - (teamSize - 1) / 2) * 8.5;
      units.push(
        makeUnit(`enemy_${i}`, pickName(), false, "enemy", tDef, sx, -42, 0, "#c84a3f")
      );
    }

    const playerUnit = units[0];
    const shells: ShellProjectile[] = [];
    const explosions: { mesh: THREE.Mesh; life: number }[] = [];
    const shellGeo = new THREE.SphereGeometry(0.18, 6, 6);
    const explGeo = new THREE.SphereGeometry(0.65, 10, 10);

    const spawnExplosion = (
      x: number,
      y: number,
      z: number,
      color: string,
      scale = 1
    ) => {
      const m = new THREE.Mesh(
        explGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
      );
      m.scale.setScalar(scale);
      m.position.set(x, y, z);
      scene.add(m);
      explosions.push({ mesh: m, life: 0.35 });
    };

    // ---------- Collision & LoS helpers (terrain + visible solid cover) ----------
    const collides = (nx: number, nz: number, radius: number, fromX: number, fromZ: number) =>
      !canTankMove(map.solids, arenaRadius, fromX, fromZ, nx, nz, radius);

    // Exact visible armour surfaces are used by both the reticle and swept projectiles.
    const probe = new THREE.Raycaster();
    const normalMatrix = new THREE.Matrix3();
    const invFrame = new THREE.Quaternion();
    const center = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const localNormal = new THREE.Vector3();
    const armorPoint = new THREE.Vector3();
    const delta = new THREE.Vector3();
    type PlateHit = { unit: UnitState; hit: THREE.Intersection };
    function firstPlate(origin: THREE.Vector3, dir: THREE.Vector3, far: number, team: UnitState["team"]): PlateHit | null {
      let best: PlateHit | null = null;
      probe.set(origin, dir); probe.near = 0; probe.far = far;
      for (const unit of units) {
        if (!unit.alive || unit.team === team) continue;
        center.set(unit.x, heightAt(unit.x, unit.z) + 1, unit.z);
        if (probe.ray.distanceSqToPoint(center) > 14) continue;
        unit.rig.root.updateMatrixWorld(true);
        const hit = probe.intersectObjects(unit.rig.armorMeshes, false)[0];
        if (hit?.face && (!best || hit.distance < best.hit.distance)) { best = { unit, hit }; probe.far = hit.distance; }
      }
      return best;
    }
    function readingAt({ unit, hit }: PlateHit, direction: THREE.Vector3, pen: number, ammo: Ammo) {
      const part = hit.object.userData.armorPart === "turret" ? "turret" : "hull";
      normal.copy(hit.face!.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(hit.object.matrixWorld));
      unit.rig[part].getWorldQuaternion(invFrame).invert();
      localNormal.copy(normal).applyQuaternion(invFrame);
      return readArmor(unit.tank, part, localNormal.z, localNormal.y, normal.dot(direction), pen, ammo);
    }
    // Static collision proxies use the same footprint/rotation as the rendered cover.
    const coverBox = new THREE.BoxGeometry(1, 1, 1);
    const coverCylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
    const hitMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const coverMeshes = map.solids.filter(s => s.blocksShells).map(s => {
      const m = new THREE.Mesh(s.kind === "box" ? coverBox : coverCylinder, hitMaterial);
      if (s.kind === "box") { m.scale.set(s.localWidth ?? s.w, s.h, s.localDepth ?? s.d); m.rotation.y = s.rotationY ?? 0; }
      else m.scale.set(s.r, s.h, s.r);
      m.position.set(s.x, s.baseY + s.h / 2, s.z); m.updateMatrixWorld(true); return m;
    });
    const coverRay = new THREE.Raycaster();
    function firstCover(origin: THREE.Vector3, dir: THREE.Vector3, far: number) {
      coverRay.set(origin, dir); coverRay.near = 0; coverRay.far = far;
      let nearest = coverRay.intersectObjects(coverMeshes, false)[0]?.distance ?? Infinity;
      const stop = Math.min(far, nearest), steps = Math.max(1, Math.ceil(stop / 1.1));
      for (let i = 1; i <= steps; i++) {
        const d = stop * i / steps;
        if (origin.y + dir.y * d < heightAt(origin.x + dir.x * d, origin.z + dir.z * d) + 0.025) { nearest = Math.min(d, nearest); break; }
      }
      return nearest;
    }
    const hasLineOfSight = (a: UnitState, b: UnitState) => {
      armorPoint.set(a.x, heightAt(a.x, a.z) + 1.6, a.z);
      delta.set(b.x, heightAt(b.x, b.z) + 1.35, b.z).sub(armorPoint);
      const distance = delta.length();
      return firstCover(armorPoint, delta.normalize(), distance) === Infinity;
    };
    const localAim = new THREE.Vector3();
    function aimGun(unit: UnitState, destination: THREE.Vector3) {
      unit.rig.turret.updateWorldMatrix(true, false);
      localAim.copy(destination);
      unit.rig.turret.worldToLocal(localAim).sub(unit.rig.gunPivot.position);
      const desired = Math.atan2(localAim.y, Math.max(0.001, Math.hypot(localAim.x, localAim.z)));
      const applied = boundedPitch(unit.tank, desired);
      unit.rig.gunPivot.rotation.x = -applied;
      return Math.abs(desired - applied) > 0.006;
    }

    // ---------- Firing ----------
    let adrenalineActiveTimer = 0;

    const fireShell = (
      shooter: UnitState,
      ammoType: 1 | 2 | 3,
      target: THREE.Vector3 | null,
      spread = 0
    ) => {
      if (!shooter.alive || shooter.reloadTimer > 0) return;
      if (target) aimGun(shooter, target);
      shooter.rig.root.updateMatrixWorld(true);
      const muzzlePos = shooter.rig.muzzlePoint.getWorldPosition(new THREE.Vector3());
      // Launch along the real barrel axis, not directly to an unreachable cursor point.
      const pitch = boundedPitch(shooter.tank, -shooter.rig.gunPivot.rotation.x + (Math.random() - 0.5) * spread);
      const yawJitter = (Math.random() - 0.5) * 2 * spread;
      const dir = new THREE.Vector3(Math.sin(yawJitter) * Math.cos(pitch), Math.sin(pitch), Math.cos(yawJitter) * Math.cos(pitch));
      dir.applyQuaternion(shooter.rig.turret.getWorldQuaternion(new THREE.Quaternion())).normalize();

      const shellColor =
        ammoType === 2 ? "#f5c451" : ammoType === 3 ? "#f08a3c" : "#f7f0dc";
      const mesh = new THREE.Mesh(
        shellGeo,
        new THREE.MeshBasicMaterial({ color: shellColor })
      );
      mesh.position.copy(muzzlePos);
      scene.add(mesh);

      const { pen, damage: alpha } = shellRatings(shooter.tank, ammoType);

      shells.push({
        x: muzzlePos.x,
        y: muzzlePos.y,
        z: muzzlePos.z,
        vx: dir.x * SHELL_SPEED,
        vy: dir.y * SHELL_SPEED,
        vz: dir.z * SHELL_SPEED,
        ownerId: shooter.id,
        team: shooter.team,
        alpha,
        pen,
        ammoType,
        life: 1.6,
        mesh,
      });

      shooter.recoil = 0.45;
      spawnExplosion(muzzlePos.x, muzzlePos.y, muzzlePos.z, "#f0b060", 0.7);
      if (shooter.isPlayer) {
        sfx.playCannonFire(shooter.tank.stats.alpha >= 450);
      }

      const adrMult = shooter.isPlayer && adrenalineActiveTimer > 0 ? 0.75 : 1.0;
      const clipSize = shooter.tank.stats.clipSize || 1;
      let total: number;
      if (clipSize > 1) {
        shooter.clipRemaining -= 1;
        if (shooter.clipRemaining <= 0) {
          total = shooter.tank.stats.reloadSec * BATTLE_RELOAD_MULT * adrMult;
          shooter.clipRemaining = clipSize;
        } else {
          total =
            (shooter.tank.stats.clipIntraSec || 2.0) * BATTLE_CLIP_MULT * adrMult;
        }
      } else {
        total = shooter.tank.stats.reloadSec * BATTLE_RELOAD_MULT * adrMult;
      }
      shooter.reloadTimer = total;
      shooter.reloadTotal = total;
    };

    // ---------- Player state ----------
    let repairCd = 0;
    let boostCd = 0;
    let boostActiveTimer = 0;
    let adrenalineCd = 0;
    let timeLeft = BATTLE_DURATION_SEC;
    let capAlly = 0;
    let capEnemy = 0;
    let ended = false;
    const startTime = performance.now();

    const aimPoint = new THREE.Vector3(0, 1.2, -20);
    let lockUnit: UnitState | null = null;
    let aimReading: ArmorReading | null = null;
    let pitchLimited = false;
    const scopeRay = new THREE.Raycaster();
    const shotStart = new THREE.Vector3();
    const shotDir = new THREE.Vector3();
    const tmpVec = new THREE.Vector3();

    const rayMarchTerrain = (ndcX: number, ndcY: number, out: THREE.Vector3) => {
      tmpVec.set(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
      out.copy(camera.position);
      for (let i = 0; i < 200; i++) {
        out.addScaledVector(tmpVec, 1.0);
        if (out.y <= heightAt(out.x, out.z) + 1.2) break;
        if (Math.abs(out.x) > 90 || Math.abs(out.z) > 90 || out.y > 80) break;
      }
    };

    // ---------- Input ----------
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const c = controlsRef.current;
      if (k === "w" || k === "arrowup" || k === "ц") c.w = true;
      if (k === "s" || k === "arrowdown" || k === "ы") c.s = true;
      if (k === "a" || k === "arrowleft" || k === "ф") c.a = true;
      if (k === "d" || k === "arrowright" || k === "в") c.d = true;
      if (k === "q" || k === "й") c.q = true;
      if (k === "e" || k === "у") c.e = true;
      if (k === "shift" || k === "f" || k === "а") {
        if (!e.repeat) {
          c.sniper = !c.sniper;
          sfx.playClick();
        }
      }
      if (k === " ") {
        e.preventDefault();
        c.fireQueued = true;
      }
      if (k === "1") c.ammoType = 1;
      if (k === "2") c.ammoType = 2;
      if (k === "3") c.ammoType = 3;
      if (k === "4") c.repairTrigger = true;
      if (k === "5") c.boostTrigger = true;
      if (k === "6") c.adrenalineTrigger = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const c = controlsRef.current;
      if (k === "w" || k === "arrowup" || k === "ц") c.w = false;
      if (k === "s" || k === "arrowdown" || k === "ы") c.s = false;
      if (k === "a" || k === "arrowleft" || k === "ф") c.a = false;
      if (k === "d" || k === "arrowright" || k === "в") c.d = false;
      if (k === "q" || k === "й") c.q = false;
      if (k === "e" || k === "у") c.e = false;
    };

    const dom = renderer.domElement;
    const onMouseMove = (e: MouseEvent) => {
      const rect = dom.getBoundingClientRect();
      const c = controlsRef.current;
      c.mouseXNorm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      c.mouseYNorm = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      if (c.sniper && !c.draggingCam) {
        // Normal, non-inverted and deliberately slow vertical scope aiming.
        c.sniperPitch = boundedPitch(playerTank, c.sniperPitch - e.movementY * 0.0009);
      }
      if (c.draggingCam) {
        const dx = e.clientX - c.lastDragX;
        const dy = e.clientY - c.lastDragY;
        c.lastDragX = e.clientX;
        c.lastDragY = e.clientY;
        c.camYawOffset -= dx * 0.006;
        c.camPitch = Math.max(0.08, Math.min(0.6, c.camPitch + dy * 0.004));
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const c = controlsRef.current;
      if (e.button === 2) {
        c.draggingCam = true;
        c.lastDragX = e.clientX;
        c.lastDragY = e.clientY;
      } else if (e.button === 0) {
        c.fireQueued = true;
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) controlsRef.current.draggingCam = false;
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      const c = controlsRef.current;
      if (!c.sniper) return;
      e.preventDefault();
      c.sniperFov = THREE.MathUtils.clamp(c.sniperFov + e.deltaY * 0.02, 10, 34);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    dom.addEventListener("mousemove", onMouseMove);
    dom.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    dom.addEventListener("contextmenu", onContextMenu);
    dom.addEventListener("wheel", onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    const clock = new THREE.Clock();
    let rafId = 0;
    let hudSyncTimer = 0;

    const finishBattle = (victory: boolean, reason: string) => {
      if (ended) return;
      ended = true;
      const durationSec = Math.max(5, Math.round((performance.now() - startTime) / 1000));
      const roster = units
        .map((u) => ({
          name: u.name,
          tank: u.tank,
          team: u.team,
          damage: u.damageDealt,
          kills: u.kills,
          isPlayer: u.isPlayer,
          alive: u.alive,
        }))
        .sort((a, b) => b.damage - a.damage);
      setBattleOver({ victory, reason, roster });
      onComplete({
        tankId: playerTank.id,
        mapId,
        mode,
        victory,
        damage: playerUnit.damageDealt,
        blocked: playerUnit.blocked,
        kills: playerUnit.kills,
        durationSec,
      }).then((sum) => {
        if (sum) setServerSummary(sum);
      });
    };

    const applyTerrainPose = (u: UnitState) => {
      const h = heightAt(u.x, u.z);
      u.rig.root.position.set(u.x, h, u.z);
      const d = 1.3;
      const fx = Math.sin(u.hullYaw);
      const fz = Math.cos(u.hullYaw);
      const hF = heightAt(u.x + fx * d, u.z + fz * d);
      const hB = heightAt(u.x - fx * d, u.z - fz * d);
      const hR = heightAt(u.x + fz * d, u.z - fx * d);
      const hL = heightAt(u.x - fz * d, u.z + fx * d);
      u.rig.root.rotation.y = u.hullYaw;
      u.rig.root.rotation.x = Math.atan2(hB - hF, 2 * d);
      u.rig.root.rotation.z = Math.atan2(hR - hL, 2 * d);
      u.rig.turret.rotation.y = u.turretYaw;
      u.rig.barrel.position.z = u.rig.barrelRestZ - u.recoil;
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const ctrl = controlsRef.current;
      let currentSpeedKmh = 0;

      if (!ended) {
        timeLeft = Math.max(0, timeLeft - dt);
        repairCd = Math.max(0, repairCd - dt);
        boostCd = Math.max(0, boostCd - dt);
        boostActiveTimer = Math.max(0, boostActiveTimer - dt);
        adrenalineCd = Math.max(0, adrenalineCd - dt);
        adrenalineActiveTimer = Math.max(0, adrenalineActiveTimer - dt);

        if (ctrl.repairTrigger) {
          ctrl.repairTrigger = false;
          if (repairCd <= 0 && playerUnit.alive && playerUnit.hp < playerUnit.maxHp) {
            playerUnit.hp = Math.min(playerUnit.maxHp, playerUnit.hp + 300);
            repairCd = 28;
            sfx.playClick();
            pushMsg("РЕМКОМПЛЕКТ: +300 HP", "#6fcf8a");
          }
        }
        if (ctrl.boostTrigger) {
          ctrl.boostTrigger = false;
          if (boostCd <= 0 && playerUnit.alive) {
            boostActiveTimer = 10;
            boostCd = 25;
            sfx.playClick();
            pushMsg("ФОРСАЖ АКТИВИРОВАН", "#6cb8e0");
          }
        }
        if (ctrl.adrenalineTrigger) {
          ctrl.adrenalineTrigger = false;
          if (adrenalineCd <= 0 && playerUnit.alive) {
            adrenalineActiveTimer = 12;
            adrenalineCd = 30;
            sfx.playClick();
            pushMsg("АДРЕНАЛИН: +25% СКОРОСТРЕЛЬНОСТЬ", "#e0a84a");
          }
        }

        // ---------- Player movement & camera ----------
        if (playerUnit.alive) {
          const travRad = (playerUnit.tank.stats.traverseDeg * Math.PI) / 180;
          if (ctrl.a) playerUnit.hullYaw += travRad * dt;
          if (ctrl.d) playerUnit.hullYaw -= travRad * dt;

          const topSpeedMs =
            (playerUnit.tank.stats.speedKmh / 3.6) *
            (boostActiveTimer > 0 ? 1.3 : 1.0) *
            0.5;
          let moveDir = 0;
          if (ctrl.w) moveDir += 1;
          if (ctrl.s) moveDir -= 0.55;
          if (moveDir !== 0) {
            // Slow down uphill, speed up downhill
            const ahead = heightAt(
              playerUnit.x + Math.sin(playerUnit.hullYaw) * 2 * Math.sign(moveDir),
              playerUnit.z + Math.cos(playerUnit.hullYaw) * 2 * Math.sign(moveDir)
            );
            const slope = ahead - heightAt(playerUnit.x, playerUnit.z);
            const slopeMult = THREE.MathUtils.clamp(1 - slope * 0.35, 0.55, 1.25);
            const step = moveDir * topSpeedMs * slopeMult * dt;
            const nx = playerUnit.x + Math.sin(playerUnit.hullYaw) * step;
            const nz = playerUnit.z + Math.cos(playerUnit.hullYaw) * step;
            const movement = resolveTankMove(
              map.solids, arenaRadius, playerUnit.x, playerUnit.z, nx, nz, 0.65
            );
            if (movement.moved) {
              playerUnit.x = movement.x;
              playerUnit.z = movement.z;
              currentSpeedKmh = Math.round(
                Math.abs(moveDir) *
                  playerUnit.tank.stats.speedKmh *
                  0.64 *
                  slopeMult *
                  (boostActiveTimer > 0 ? 1.3 : 1)
              );
            }
          }

          if (ctrl.q) ctrl.camYawOffset += 1.6 * dt;
          if (ctrl.e) ctrl.camYawOffset -= 1.6 * dt;
          if (!ctrl.draggingCam && !ctrl.sniper && Math.abs(ctrl.mouseXNorm) > 0.8) {
            ctrl.camYawOffset -= Math.sign(ctrl.mouseXNorm) * 1.1 * dt;
          }

          const ph = heightAt(playerUnit.x, playerUnit.z);
          playerUnit.rig.root.visible = !ctrl.sniper;
          // Camera stays behind the hull: the turret never drags the view around.
          const camYaw = playerUnit.hullYaw + ctrl.camYawOffset;

          if (ctrl.sniper) {
            // Smooth and slower turret rotation in sniper mode
            playerUnit.turretYaw -= ctrl.mouseXNorm * 0.85 * dt;
            if (camera.fov !== ctrl.sniperFov) {
              camera.fov = ctrl.sniperFov;
              camera.updateProjectionMatrix();
            }
            playerUnit.rig.gunPivot.rotation.x = -boundedPitch(playerTank, ctrl.sniperPitch);
            applyTerrainPose(playerUnit);
            playerUnit.rig.root.updateMatrixWorld(true);
            playerUnit.rig.gunPivot.localToWorld(camera.position.set(0, 0.18, 0.42));
            playerUnit.rig.gunPivot.getWorldDirection(tmpVec);
            camera.lookAt(tmpVec.multiplyScalar(50).add(camera.position));
          } else {
            ctrl.sniperPitch = 0;
            if (camera.fov !== 56) {
              camera.fov = 56;
              camera.updateProjectionMatrix();
            }
            const dist = 10.5;
            const cx = playerUnit.x - Math.sin(camYaw) * Math.cos(ctrl.camPitch) * dist;
            const cz = playerUnit.z - Math.cos(camYaw) * Math.cos(ctrl.camPitch) * dist;
            let cy = ph + 2.3 + Math.sin(ctrl.camPitch) * dist;
            cy = Math.max(cy, heightAt(cx, cz) + 1.3);
            camera.position.set(cx, cy, cz);
            camera.lookAt(
              playerUnit.x + Math.sin(camYaw) * 5,
              ph + 1.6,
              playerUnit.z + Math.cos(camYaw) * 5
            );
          }
          camera.updateMatrixWorld();

          // Aim point: cursor (or screen center in sniper mode) projected on terrain
          const ndcX = ctrl.sniper ? 0 : ctrl.mouseXNorm;
          const ndcY = ctrl.sniper ? 0 : ctrl.mouseYNorm;
          rayMarchTerrain(ndcX, ndcY, aimPoint);

          // Pick the actual surface under the cursor (scope center when zoomed).
          scopeRay.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
          const candidate = firstPlate(scopeRay.ray.origin, scopeRay.ray.direction, 185, "ally");
          lockUnit = null; aimReading = null; pitchLimited = false;
          if (candidate && firstCover(scopeRay.ray.origin, scopeRay.ray.direction, candidate.hit.distance) === Infinity) {
            playerUnit.rig.muzzlePoint.getWorldPosition(armorPoint);
            delta.copy(candidate.hit.point).sub(armorPoint);
            const range = delta.length(); delta.normalize();
            if (firstCover(armorPoint, delta, range) === Infinity) {
              lockUnit = candidate.unit; aimPoint.copy(candidate.hit.point);
              aimReading = readingAt(candidate, delta, shellRatings(playerTank, ctrl.ammoType).pen, ctrl.ammoType);
            }
          }
          if (!ctrl.sniper) {
            const rel = normAngle(Math.atan2(aimPoint.x - playerUnit.x, aimPoint.z - playerUnit.z) - playerUnit.hullYaw);
            const maxStep = playerTank.stats.turretDeg * 0.9 * Math.PI / 180 * dt;
            playerUnit.turretYaw += THREE.MathUtils.clamp(normAngle(rel - playerUnit.turretYaw), -maxStep, maxStep);
            applyTerrainPose(playerUnit);
            pitchLimited = aimGun(playerUnit, aimPoint);
          } else {
            const arc = gunLimits(playerTank), deg = ctrl.sniperPitch * 180 / Math.PI;
            pitchLimited = deg < -arc.down + 0.15 || deg > arc.up - 0.15;
          }
          if (ctrl.fireQueued) {
            ctrl.fireQueued = false;
            fireShell(playerUnit, ctrl.ammoType, ctrl.sniper ? null : aimPoint, 0);
          }
        } else {
          // Spectator camera after death
          const ph = heightAt(playerUnit.x, playerUnit.z);
          camera.position.set(playerUnit.x + 10, ph + 12, playerUnit.z + 10);
          camera.lookAt(0, heightAt(0, 0), 0);
        }

        // ---------- Units update ----------
        let allyOnCap = 0;
        let enemyOnCap = 0;

        for (const u of units) {
          if (!u.alive) continue;
          u.reloadTimer = Math.max(0, u.reloadTimer - dt);
          u.recoil = Math.max(0, u.recoil - dt * 1.8);

          if (Math.hypot(u.x, u.z) <= 12) {
            if (u.team === "ally") allyOnCap++;
            else enemyOnCap++;
          }

          if (!u.isPlayer) {
            u.aiThinkTimer -= dt;
            u.losTimer -= dt;

            // --- Target selection: threat + finishing weak tanks ---
            let nearest: UnitState | null = null;
            let nearestScore = -Infinity;
            let nearestDist = Infinity;
            for (const en of units) {
              if (!en.alive || en.team === u.team) continue;
              const d = Math.hypot(en.x - u.x, en.z - u.z);
              const hpFactor = 1 + (1 - en.hp / en.maxHp) * 1.1;
              const threat = (en.isPlayer ? 1.3 : 1) + en.tank.stats.alpha / 900;
              const score = (threat * hpFactor) / (1 + d / 22);
              if (score > nearestScore) {
                nearestScore = score;
                nearest = en;
                nearestDist = d;
              }
            }
            if (u.target !== nearest) {
              u.target = nearest;
              u.losTimer = 0;
              u.aimSettle = 0;
            }
            if (u.losTimer <= 0) {
              u.losTimer = 0.2 + Math.random() * 0.12;
              u.hasLos = nearest ? nearestDist < 58 && hasLineOfSight(u, nearest) : false;
            }

            // --- Desired engagement distance by vehicle class ---
            const desiredRange =
              u.tank.tankClass === "TD"
                ? 34
                : u.tank.tankClass === "LT"
                  ? 12
                  : u.tank.tankClass === "HT"
                    ? 16
                    : 22;
            const lowHp = u.hp / u.maxHp < 0.34;

            // --- Behaviour state machine ---
            if (lowHp && nearestDist < 34 && Math.random() < 0.8) {
              u.aiState = "retreat";
            } else if (u.hasLos && nearest && nearestDist <= desiredRange + 12) {
              u.aiState = "engage";
            } else if (nearest && nearestDist < 46) {
              u.aiState = "reposition";
            } else {
              u.aiState = "advance";
            }

            if (u.aiThinkTimer <= 0) {
              u.aiThinkTimer = 0.85 + Math.random() * 0.8;
              if (u.aiState === "retreat" && nearest) {
                const awayYaw = Math.atan2(u.z - nearest.z, u.x - nearest.x);
                u.waypointX = u.x + Math.sin(awayYaw) * 26;
                u.waypointZ = u.z + Math.cos(awayYaw) * 26;
              } else if (u.aiState === "engage" && nearest) {
                // Circle-strafe around the target to expose its side armour
                const ang =
                  Math.atan2(u.z - nearest.z, u.x - nearest.x) +
                  (Math.random() < 0.5 ? 1 : -1) * (0.55 + Math.random() * 0.55);
                const r = desiredRange * (0.75 + Math.random() * 0.55);
                u.waypointX = nearest.x + Math.cos(ang) * r;
                u.waypointZ = nearest.z + Math.sin(ang) * r;
              } else if (u.aiState === "reposition" && nearest) {
                // Flank toward the enemy's side
                const side = Math.random() < 0.5 ? 1 : -1;
                u.waypointX = nearest.x + Math.cos(u.hullYaw) * 4 + side * 14;
                u.waypointZ = nearest.z + Math.sin(u.hullYaw) * 4 - side * 14;
              } else if (nearest) {
                u.waypointX = nearest.x + (Math.random() - 0.5) * 20;
                u.waypointZ = nearest.z + (Math.random() - 0.5) * 20;
              } else {
                u.waypointX = (Math.random() - 0.5) * 34;
                u.waypointZ = (Math.random() - 0.5) * 22;
              }
            }

            // --- Movement with ally separation + obstacle probing ---
            const distW = Math.hypot(u.waypointX - u.x, u.waypointZ - u.z);
            const holdPosition = u.aiState === "engage" && nearestDist < desiredRange + 8 && u.reloadTimer < 0.35;
            if (!holdPosition && distW > 3.5) {
              let desiredYaw = Math.atan2(u.waypointX - u.x, u.waypointZ - u.z);
              for (const mate of units) {
                if (mate === u || !mate.alive || mate.team !== u.team) continue;
                const dm = Math.hypot(mate.x - u.x, mate.z - u.z);
                if (dm > 0.1 && dm < 7) {
                  const avoidYaw = Math.atan2(u.z - mate.z, u.x - mate.x);
                  desiredYaw = desiredYaw + normAngle(avoidYaw - desiredYaw) * 0.35;
                }
              }
              const diff = normAngle(desiredYaw - u.hullYaw);
              const turn = ((u.tank.stats.traverseDeg * Math.PI) / 180) * dt * 1.2;
              u.hullYaw += Math.abs(diff) <= turn ? diff : Math.sign(diff) * turn;

              const spd =
                (u.tank.stats.speedKmh / 3.6) *
                (u.aiState === "retreat" ? 0.52 : 0.4) *
                dt;
              let moved = false;
              for (const off of [0, 0.6, -0.6, 1.25, -1.25]) {
                const yaw = u.hullYaw + off;
                const nx = u.x + Math.sin(yaw) * spd;
                const nz = u.z + Math.cos(yaw) * spd;
                if (!collides(nx, nz, 0.7, u.x, u.z)) {
                  u.x = nx;
                  u.z = nz;
                  if (off !== 0) u.hullYaw = yaw;
                  moved = true;
                  break;
                }
              }
              if (!moved) {
                u.waypointX = u.x + (Math.random() - 0.5) * 40;
                u.waypointZ = u.z + (Math.random() - 0.5) * 40;
              }
            }

            // --- Aiming with lead prediction, ammo choice & controlled trigger ---
            if (nearest) {
              const flight = nearestDist / SHELL_SPEED;
              const leadX = nearest.x + nearest.velX * flight * 0.95;
              const leadZ = nearest.z + nearest.velZ * flight * 0.95;
              const targetY = heightAt(leadX, leadZ) + 1.25;
              const targetAngle = Math.atan2(leadX - u.x, leadZ - u.z);
              const rel = normAngle(targetAngle - u.hullYaw);
              const diff = normAngle(rel - u.turretYaw);
              const tRate = ((u.tank.stats.turretDeg * Math.PI) / 180) * dt * 1.15;
              u.turretYaw += Math.abs(diff) <= tRate ? diff : Math.sign(diff) * tRate;

              aimGun(u, tmpVec.set(leadX, targetY, leadZ));

              if (Math.abs(diff) < 0.05 && u.hasLos) u.aimSettle += dt;
              else u.aimSettle = 0;

              if (u.hasLos && Math.abs(diff) < 0.08 && u.aimSettle > 0.4 && u.reloadTimer <= 0) {
                const armor = nearest.tank.stats.armorFront;
                const ammo: 1 | 2 | 3 =
                  armor < 70 && Math.random() < 0.18 ? 3 : armor > u.tank.stats.penetration && Math.random() < 0.14 ? 2 : 1;
                const movingPenalty =
                  u.aiState === "engage" ? 1.15 : 1.35;
                const spreadBase =
                  (0.028 - u.skill * 0.009 + nearestDist / 9000) * movingPenalty;
                fireShell(
                  u,
                  ammo,
                  new THREE.Vector3(leadX, targetY, leadZ),
                  Math.max(0.004, spreadBase)
                );
                u.aimSettle = 0;
              }
            }
          }

          // Velocity estimate (used for lead prediction by other bots)
          if (dt > 0) {
            u.velX = (u.x - u.prevX) / dt;
            u.velZ = (u.z - u.prevZ) / dt;
            u.prevX = u.x;
            u.prevZ = u.z;
          }

          applyTerrainPose(u);
        }

        if (allyOnCap > 0 && enemyOnCap === 0) {
          capAlly = Math.min(100, capAlly + Math.min(allyOnCap, BASE_CAPTURE_MAX_TANKS) * BASE_CAPTURE_PERCENT_PER_SECOND * dt);
        } else if (enemyOnCap > 0 && allyOnCap === 0) {
          capEnemy = Math.min(100, capEnemy + Math.min(enemyOnCap, BASE_CAPTURE_MAX_TANKS) * BASE_CAPTURE_PERCENT_PER_SECOND * dt);
        }

        // ---------- Shells ----------
        for (let i = shells.length - 1; i >= 0; i--) {
          const sh = shells[i];
          shotStart.set(sh.x, sh.y, sh.z);
          sh.life -= dt;
          sh.vy -= 9.8 * dt * 0.35;
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.z += sh.vz * dt;
          sh.mesh.position.set(sh.x, sh.y, sh.z);

          let remove = sh.life <= 0;

          const travel = shotDir.set(sh.x, sh.y, sh.z).sub(shotStart).length();
          shotDir.normalize();
          const contact = remove ? null : firstPlate(shotStart, shotDir, travel, sh.team);
          const cover = remove ? Infinity : firstCover(shotStart, shotDir, contact?.hit.distance ?? travel);
          if (Number.isFinite(cover)) {
            spawnExplosion(shotStart.x + shotDir.x * cover, shotStart.y + shotDir.y * cover, shotStart.z + shotDir.z * cover, "#b8b2a8", 0.55);
            remove = true;
          }
          if (Math.abs(sh.x) > arenaRadius + 2 || Math.abs(sh.z) > arenaRadius + 2) remove = true;
          if (!remove && contact) {
                const target = contact.unit, th = heightAt(target.x, target.z);
                remove = true;
                const shooter = units.find((u) => u.id === sh.ownerId);
                const reading = readingAt(contact, shotDir, sh.pen, sh.ammoType);
                const isPen = penetrates(reading);
                if (isPen) {
                  const dmg = Math.min(target.hp, Math.round(sh.alpha * (0.88 + Math.random() * 0.24)));
                  target.hp = Math.max(0, target.hp - dmg);
                  if (shooter) shooter.damageDealt += dmg;
                  spawnExplosion(sh.x, sh.y, sh.z, "#e8742a", 1.15);
                  if (sh.ownerId === "player") {
                    sfx.playHitPen();
                    pushMsg(`ПРОБИТИЕ −${dmg}`, "#e8b24a");
                  }
                  if (target.isPlayer) {
                    setHitFlash(true);
                    setTimeout(() => setHitFlash(false), 240);
                    sfx.playHitPen();
                  }
                  if (target.hp <= 0) {
                    target.alive = false;
                    if (shooter) shooter.kills += 1;
                    spawnExplosion(target.x, th + 1.5, target.z, "#d9452f", 2.4);
                    target.rig.root.traverse((obj) => {
                      const mesh = obj as THREE.Mesh;
                      if (mesh.isMesh) {
                        const m = mesh.material as THREE.MeshStandardMaterial;
                        if (m && m.color) {
                          m.color.set("#232323");
                          if (m.emissive) m.emissive.set("#000000");
                        }
                      }
                    });
                    sfx.playExplosion();
                    if (sh.ownerId === "player") {
                      pushMsg(`УНИЧТОЖЕН: ${target.tank.name}`, "#e06060");
                    }
                  }
                } else {
                  if (sh.ammoType === 3) {
                    const splash = Math.min(Math.max(0, target.hp - 1), Math.round(sh.alpha * 0.15));
                    target.hp = Math.max(1, target.hp - splash);
                    if (shooter) shooter.damageDealt += splash;
                    if (sh.ownerId === "player") pushMsg(`ОСКОЛКАМИ −${splash}`, "#e09a5a");
                  } else {
                    target.blocked += sh.alpha;
                    if (target.isPlayer) { sfx.playRicochet(); pushMsg(`БРОНЯ ВЫДЕРЖАЛА · ${sh.alpha} заблокировано`, "#a4e2ba"); }
                    if (sh.ownerId === "player") {
                      sfx.playRicochet();
                      pushMsg("РИКОШЕТ / НЕ ПРОБИЛ", "#a8b0ba");
                    }
                  }
                  spawnExplosion(sh.x, sh.y, sh.z, "#b9c0c8", 0.55);
                }
          }

          if (remove) {
            scene.remove(sh.mesh);
            (sh.mesh.material as THREE.Material).dispose();
            shells.splice(i, 1);
          }
        }

        for (let i = explosions.length - 1; i >= 0; i--) {
          const ex = explosions[i];
          ex.life -= dt;
          ex.mesh.scale.addScalar(dt * 4.5);
          (ex.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, ex.life * 2.5);
          if (ex.life <= 0) {
            scene.remove(ex.mesh);
            (ex.mesh.material as THREE.Material).dispose();
            explosions.splice(i, 1);
          }
        }

        // ---------- Win / loss ----------
        const alliesAlive = units.filter((u) => u.team === "ally" && u.alive).length;
        const enemiesAlive = units.filter((u) => u.team === "enemy" && u.alive).length;
        if (enemiesAlive === 0) {
          finishBattle(true, "Вся техника противника уничтожена!");
        } else if (alliesAlive === 0) {
          finishBattle(false, "Вся союзная техника уничтожена!");
        } else if (!playerUnit.alive) {
          finishBattle(alliesAlive > enemiesAlive + 1, "Ваш танк уничтожен — подведение итогов боя");
        } else if (capAlly >= 100) {
          finishBattle(true, "База захвачена союзниками!");
        } else if (capEnemy >= 100) {
          finishBattle(false, "Противник захватил базу!");
        } else if (timeLeft <= 0) {
          finishBattle(alliesAlive >= enemiesAlive, "Время боя истекло");
        }
      }

      // ---------- HUD sync ----------
      hudSyncTimer += dt;
      if (hudSyncTimer >= 0.06) {
        hudSyncTimer = 0;
        const w = host.clientWidth || 1;
        const h = host.clientHeight || 1;

        const nextMarkers: typeof markers = [];
        for (const u of units) {
          if (u.isPlayer || !u.alive) continue;
          const pos = new THREE.Vector3(u.x, heightAt(u.x, u.z) + 3.0, u.z);
          pos.project(camera);
          if (pos.z < 1 && pos.z > -1 && Math.abs(pos.x) < 1.1 && Math.abs(pos.y) < 1.1) {
            nextMarkers.push({
              id: u.id,
              name: u.name,
              tank: u.tank,
              team: u.team,
              hp: u.hp,
              maxHp: u.maxHp,
              x: (pos.x * 0.5 + 0.5) * w,
              y: (-pos.y * 0.5 + 0.5) * h,
            });
          }
        }
        setMarkers(nextMarkers);

        let penStatus: "green" | "orange" | "red" | "neutral" = "neutral";
        let aimTargetName = "";
        let aimDistance = 0;
        if (lockUnit && lockUnit.alive) {
          aimTargetName = `${TIER_ROMAN[lockUnit.tank.tier]} ${lockUnit.tank.name}`;
          aimDistance = Math.round(Math.hypot(lockUnit.x - playerUnit.x, lockUnit.z - playerUnit.z) * 4);
          penStatus = aimReading?.color ?? "neutral";
        }

        const reloadPct =
          playerUnit.reloadTimer <= 0 || playerUnit.reloadTotal <= 0
            ? 100
            : Math.round((1 - playerUnit.reloadTimer / playerUnit.reloadTotal) * 100);

        setHud({
          hp: playerUnit.hp,
          maxHp: playerUnit.maxHp,
          speed: currentSpeedKmh,
          reloadPct: Math.max(0, Math.min(100, reloadPct)),
          reloadLeft: Number(playerUnit.reloadTimer.toFixed(1)),
          clipLeft: playerUnit.clipRemaining,
          ammoType: ctrl.ammoType,
          sniper: ctrl.sniper,
          damage: playerUnit.damageDealt,
          blocked: playerUnit.blocked,
          kills: playerUnit.kills,
          timeLeft: Math.ceil(timeLeft),
          capAlly: Math.round(capAlly),
          capEnemy: Math.round(capEnemy),
          allyAlive: units.filter((u) => u.team === "ally" && u.alive).length,
          enemyAlive: units.filter((u) => u.team === "enemy" && u.alive).length,
          penStatus,
          armorReading: lockUnit?.alive ? aimReading : null,
          pitchDeg: Math.round(-playerUnit.rig.gunPivot.rotation.x * 180 / Math.PI * 10) / 10,
          pitchLimited,
          cursorX: ctrl.sniper ? 50 : (ctrl.mouseXNorm+1)*50,
          cursorY: ctrl.sniper ? 50 : (1-ctrl.mouseYNorm)*50,
          aimTargetName,
          aimDistance,
          repairCd: Math.ceil(repairCd),
          boostCd: Math.ceil(boostCd),
          adrenalineCd: Math.ceil(adrenalineCd),
          adrenalineActive: adrenalineActiveTimer > 0,
          boostActive: boostActiveTimer > 0,
          allyRoster: units
            .filter((u) => u.team === "ally")
            .map((u) => ({ id: u.id, name: u.name, tank: u.tank, alive: u.alive, hpPct: Math.round((u.hp / u.maxHp) * 100) })),
          enemyRoster: units
            .filter((u) => u.team === "enemy")
            .map((u) => ({ id: u.id, name: u.name, tank: u.tank, alive: u.alive, hpPct: Math.round((u.hp / u.maxHp) * 100) })),
        });

        // Minimap
        const mini = minimapRef.current;
        if (mini) {
          const c2d = mini.getContext("2d");
          if (c2d) {
            const S = mini.width;
            c2d.clearRect(0, 0, S, S);
            c2d.drawImage(map.minimap, 0, 0, S, S);
            const scale = S / (arenaRadius * 2);
            c2d.strokeStyle = "rgba(255,255,255,0.6)";
            c2d.lineWidth = 1.2;
            c2d.beginPath();
            c2d.arc(S / 2, S / 2, 12 * scale, 0, Math.PI * 2);
            c2d.stroke();
            for (const u of units) {
              if (!u.alive) continue;
              const ux = (u.x + arenaRadius) * scale;
              const uz = (u.z + arenaRadius) * scale;
              c2d.fillStyle = u.isPlayer ? "#e3b24a" : u.team === "ally" ? "#49b06f" : "#d9534f";
              c2d.beginPath();
              c2d.arc(ux, uz, u.isPlayer ? 4.5 : 3.3, 0, Math.PI * 2);
              c2d.fill();
              if (u.isPlayer) {
                const wy = u.hullYaw + u.turretYaw;
                c2d.strokeStyle = "rgba(227,178,74,0.75)";
                c2d.beginPath();
                c2d.moveTo(ux, uz);
                c2d.lineTo(ux + Math.sin(wy) * 14, uz + Math.cos(wy) * 14);
                c2d.stroke();
              }
            }
          }
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      dom.removeEventListener("mousemove", onMouseMove);
      dom.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      dom.removeEventListener("contextmenu", onContextMenu);
      dom.removeEventListener("wheel", onWheel);
      coverBox.dispose(); coverCylinder.dispose(); hitMaterial.dispose();
      map.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        }
      });
      renderer.dispose();
    };
  }, [mapId, mode, playerTank, onComplete, pushMsg]);

  const formatClock = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec < 10 ? "0" : ""}${sec}`;
  };

  const penColor =
    hud.penStatus === "green"
      ? "#4cc06f"
      : hud.penStatus === "orange"
        ? "#e0a53a"
        : hud.penStatus === "red"
          ? "#d9534f"
          : "#9fb3c8";

  if (graphicsError) return <div className="fixed inset-0 z-50 grid place-items-center bg-[#10151b] p-5"><div className="max-w-sm text-center"><Shield className="mx-auto mb-3 text-amber-300" /><h2 className="text-lg font-bold text-white">Для боя нужен WebGL 2</h2><p className="my-3 text-sm text-slate-400">Включите аппаратное ускорение браузера или откройте игру на другом устройстве.</p><button className="rounded bg-amber-500 px-4 py-2 font-bold text-black" onClick={onExit}>В ангар</button></div></div>;
  return (
    <div className="fixed inset-0 z-50 select-none overflow-hidden bg-black">
      <div ref={mountRef} className="h-full w-full cursor-crosshair" />

      {hitFlash && (
        <div className="pointer-events-none fixed inset-0 border-[14px] border-red-700/50 bg-red-700/10" />
      )}

      {!hud.sniper && !battleOver && <div aria-hidden="true" className="aim-cross" style={{left:`${hud.cursorX}%`,top:`${hud.cursorY}%`,color:penColor}}><i/><b/></div>}
      {hud.sniper && <div className="pointer-events-none fixed inset-0 grid place-items-center">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_30%,rgba(0,0,0,0.7)_72%)]"/>
        <svg className="relative" width="250" height="250" viewBox="-125 -125 250 250" aria-label="Снайперский прицел" style={{color:penColor}}>
          <circle r="114" fill="none" stroke="currentColor" strokeWidth="0.6" opacity=".55"/>
          <g stroke="currentColor" fill="none" opacity=".9"><path d="M-116 0h106m20 0h106M0 -116v106m0 20v106"/>
          {[-90,-65,-40,-20,20,40,65,90].map(n=><path key={n} d={`M${n},-3v6 M-3,${n}h6`} />)}<circle r="5" strokeWidth="1.5"/></g><circle r="1.3" fill="currentColor"/>
        </svg><div className="absolute bottom-[23%] rounded bg-black/50 px-2 py-1 font-mono text-[10px] text-slate-200">ОПТИКА ×{(Math.tan(28*Math.PI/180)/Math.tan(controlsRef.current.sniperFov*Math.PI/360)).toFixed(1)} · {AMMO_LABELS[hud.ammoType]}</div>
      </div>}

      {/* Projected markers */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {markers.map((m) => (
          <div
            key={m.id}
            className="absolute -translate-x-1/2 -translate-y-full"
            style={{ left: m.x, top: m.y }}
          >
            <div className="flex flex-col items-center">
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold shadow ${
                  m.team === "ally" ? "bg-emerald-950/75 text-emerald-200" : "bg-red-950/80 text-red-200"
                }`}
              >
                {TIER_ROMAN[m.tank.tier]} {m.tank.name}
              </span>
              <div className="mt-0.5 h-1.5 w-16 overflow-hidden rounded-full border border-black/70 bg-black/70">
                <div
                  className={`h-full ${m.team === "ally" ? "bg-emerald-400" : "bg-red-500"}`}
                  style={{ width: `${Math.max(0, (m.hp / m.maxHp) * 100)}%` }}
                />
              </div>
              <span className="text-[9px] font-bold text-white drop-shadow">{m.hp}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Top bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 flex items-start justify-between p-3">
        <div className="hidden w-52 space-y-1 rounded-lg bg-black/50 p-2 backdrop-blur-sm md:block">
          {hud.allyRoster.map((r) => (
            <div
              key={r.id}
              className={`flex items-center justify-between text-[11px] ${
                r.alive ? "text-emerald-200" : "text-slate-600 line-through"
              }`}
            >
              <span className="truncate font-semibold">{r.tank.name}</span>
              <span className="font-mono text-[10px]">{r.hpPct}%</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-4 rounded-lg border border-white/10 bg-black/70 px-5 py-2 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span className="text-lg font-black text-emerald-300">{hud.allyAlive}</span>
              <span className="text-xs font-bold text-slate-400">СОЮЗ</span>
            </div>
            <div className="rounded bg-white/10 px-3 py-0.5 font-mono text-base font-black text-white">
              {formatClock(hud.timeLeft)}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-400">ВРАГ</span>
              <span className="text-lg font-black text-red-300">{hud.enemyAlive}</span>
            </div>
          </div>
          {(hud.capAlly > 0 || hud.capEnemy > 0) && (
            <div className="flex items-center gap-2 rounded-full bg-black/70 px-4 py-1 text-xs font-bold">
              {hud.capAlly > 0 && <span className="text-emerald-300">Захват базы: {hud.capAlly}%</span>}
              {hud.capEnemy > 0 && <span className="text-red-300">Враг захватывает: {hud.capEnemy}%</span>}
            </div>
          )}
          <div className="rounded bg-black/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {mapName}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="rounded-lg bg-black/65 px-3 py-1.5 text-xs font-semibold text-slate-300">
              Урон: <span className="font-black text-white">{hud.damage}</span> | Фраги:{" "}
              <span className="font-black text-white">{hud.kills}</span>
            </div>
            <button
              onClick={onExit}
              className="flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-950/70 px-3 py-1.5 text-xs font-bold text-red-200 hover:bg-red-900/80"
            >
              <LogOut className="h-3.5 w-3.5" />В Ангар
            </button>
          </div>
          <div className="hidden w-52 space-y-1 rounded-lg bg-black/50 p-2 backdrop-blur-sm md:block">
            {hud.enemyRoster.map((r) => (
              <div
                key={r.id}
                className={`flex items-center justify-between text-[11px] ${
                  r.alive ? "text-red-200" : "text-slate-600 line-through"
                }`}
              >
                <span className="truncate font-semibold">{r.tank.name}</span>
                <span className="font-mono text-[10px]">{r.hpPct}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Target info & hit log */}
      <div className="pointer-events-none fixed inset-x-0 top-28 flex flex-col items-center gap-1">
        {hud.armorReading && (
          <div className="battle-reading" style={{ borderColor: penColor }} role="status">
            <div className="battle-read-target">{hud.aimTargetName} <span>{hud.aimDistance} м · {hud.armorReading.sector}</span></div>
            <div className="battle-read-numbers"><div><small>ПРОБИТИЕ · {AMMO_LABELS[hud.ammoType]}</small><b>{hud.armorReading.pen} <em>мм</em></b></div><span>/</span><div><small>ПРИВЕД. БРОНЯ</small><b>{hud.armorReading.armor} <em>мм</em></b></div></div>
            <div className="battle-read-result" style={{ color: penColor }}>{hud.armorReading.result} · {hud.armorReading.chance}%</div>
          </div>
        )}
        {hud.pitchLimited && <div className="rounded bg-black/70 px-2 py-1 text-[11px] text-amber-200">Предел УВН · {hud.pitchDeg}°</div>}
        {floatingMsgs.map((m) => (
          <div
            key={m.id}
            className="text-sm font-black tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
            style={{ color: m.color }}
          >
            {m.text}
          </div>
        ))}
      </div>

      {/* Bottom HUD */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 flex items-end justify-between p-3 sm:p-4">
        <div className="pointer-events-auto w-72 rounded-xl border border-white/10 bg-black/70 p-3 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TankClassIcon tankClass={playerTank.tankClass} rarity={playerTank.rarity} size={18} />
              <span className="text-sm font-black text-white">
                {TIER_ROMAN[playerTank.tier]} {playerTank.name}
              </span>
            </div>
            <span className="font-mono text-xs font-bold text-sky-200">{hud.speed} км/ч</span>
          </div>
          <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-emerald-600 to-lime-500 transition-all"
              style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between text-xs font-bold">
            <span className="text-emerald-200">
              {hud.hp} / {hud.maxHp} HP
            </span>
            <span className={hud.reloadLeft === 0 ? "text-emerald-300" : "text-amber-300"}>
              {hud.reloadLeft === 0
                ? playerTank.stats.clipSize
                  ? `Готов (${hud.clipLeft}/${playerTank.stats.clipSize})`
                  : "ОРУДИЕ ГОТОВО"
                : `Перезарядка: ${hud.reloadLeft} с`}
            </span>
          </div>
          <div className="mt-1 text-[10px] text-slate-300">УВН −{playerArc.down}° / +{playerArc.up}° · сейчас {hud.pitchDeg}° · заблокировано {hud.blocked}</div>
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
            <div className="h-full bg-amber-400/80" style={{ width: `${hud.reloadPct}%` }} />
          </div>
        </div>

        <div className="pointer-events-auto flex flex-col items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/70 p-2 backdrop-blur-md">
            {(
              [
                { id: 1, label: "ББ", sub: `${playerTank.stats.penetration}мм` },
                { id: 2, label: "БП", sub: `${Math.round(playerTank.stats.penetration * 1.32)}мм` },
                { id: 3, label: "ОФ", sub: `${Math.round(playerTank.stats.alpha * 1.25)}` },
              ] as const
            ).map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  controlsRef.current.ammoType = a.id;
                  sfx.playClick();
                }}
                className={`rounded-lg px-2.5 py-1.5 text-center transition ${
                  hud.ammoType === a.id
                    ? "border border-amber-400/70 bg-amber-500/20 text-amber-200"
                    : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                <div className="text-xs font-black">
                  [{a.id}] {a.label}
                </div>
                <div className="text-[10px] text-slate-400">{a.sub}</div>
              </button>
            ))}

            <div className="mx-1 h-8 w-px bg-white/10" />

            <button
              onClick={() => (controlsRef.current.repairTrigger = true)}
              disabled={hud.repairCd > 0}
              className="flex flex-col items-center rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1.5 text-emerald-200 disabled:opacity-40"
            >
              <Wrench className="h-3.5 w-3.5" />
              <span className="text-[10px] font-bold">{hud.repairCd > 0 ? `${hud.repairCd}с` : "[4] Рем"}</span>
            </button>
            <button
              onClick={() => (controlsRef.current.boostTrigger = true)}
              disabled={hud.boostCd > 0}
              className="flex flex-col items-center rounded-lg border border-sky-400/25 bg-sky-500/10 px-2.5 py-1.5 text-sky-200 disabled:opacity-40"
            >
              <Shield className="h-3.5 w-3.5" />
              <span className="text-[10px] font-bold">
                {hud.boostActive ? "АКТ" : hud.boostCd > 0 ? `${hud.boostCd}с` : "[5] Форс"}
              </span>
            </button>
            <button
              onClick={() => (controlsRef.current.adrenalineTrigger = true)}
              disabled={hud.adrenalineCd > 0}
              className="flex flex-col items-center rounded-lg border border-orange-400/25 bg-orange-500/10 px-2.5 py-1.5 text-orange-200 disabled:opacity-40"
            >
              <Zap className="h-3.5 w-3.5" />
              <span className="text-[10px] font-bold">
                {hud.adrenalineActive ? "АКТ" : hud.adrenalineCd > 0 ? `${hud.adrenalineCd}с` : "[6] Адрен"}
              </span>
            </button>

            <div className="mx-1 h-8 w-px bg-white/10" />

            <button
              onClick={() => {
                controlsRef.current.sniper = !controlsRef.current.sniper;
                sfx.playClick();
              }}
              className={`flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-black ${
                hud.sniper ? "bg-emerald-600 text-white" : "border border-white/15 bg-white/10 text-white"
              }`}
            >
              <Crosshair className="h-4 w-4" />
              Прицел
            </button>
          </div>
          <div className="rounded bg-black/60 px-3 py-0.5 text-[10px] font-semibold text-slate-400">
            WASD — езда • Мышь — наведение • ЛКМ / Пробел — выстрел • Shift — прицел (колесо — зум, мышь по Y — вертикаль) • ПКМ / Q / E — камера
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-white/15 bg-black/75 p-1.5 shadow-xl">
          <canvas ref={minimapRef} width={144} height={144} className="rounded-lg" />
          <div className="mt-1 text-center text-[10px] font-bold uppercase text-slate-400">{mapName}</div>
        </div>
      </div>

      {/* Results */}
      {battleOver && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#0f141b] shadow-2xl">
            <div
              className={`px-6 py-4 text-center ${
                battleOver.victory
                  ? "border-b border-emerald-500/30 bg-emerald-950/50"
                  : "border-b border-red-500/30 bg-red-950/50"
              }`}
            >
              <div className="flex items-center justify-center gap-2.5">
                {battleOver.victory ? (
                  <Trophy className="h-7 w-7 text-amber-300" />
                ) : (
                  <Skull className="h-7 w-7 text-red-300" />
                )}
                <h2 className="text-2xl font-black uppercase tracking-widest text-white">
                  {battleOver.victory ? "ПОБЕДА" : "ПОРАЖЕНИЕ"}
                </h2>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-300">{battleOver.reason}</p>
            </div>

            <div className="space-y-4 p-5">
              {practice ? <div className="rounded-lg border border-white/10 bg-black/25 p-4"><div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-amber-200">Итог локальной тренировки</div><div className="flex flex-wrap gap-5 text-sm text-white">Урон: {serverSummary?.damage ?? hud.damage} · Блок: {serverSummary?.blocked ?? hud.blocked} · Фраги: {serverSummary?.kills ?? hud.kills}</div><p className="mt-1 text-xs text-slate-400">Результат сохранён в этом браузере; награды серверного аккаунта не начисляются.</p></div> : serverSummary ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-center">
                    <div className="text-[11px] font-bold uppercase text-amber-200/80">Золото</div>
                    <div className="text-xl font-black text-amber-300">+{serverSummary.goldEarned.toLocaleString("ru-RU")}</div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
                    <div className="text-[11px] font-bold uppercase text-slate-300">Серебро</div>
                    <div className="text-xl font-black text-white">+{serverSummary.creditsEarned.toLocaleString("ru-RU")}</div>
                  </div>
                  <div className="rounded-xl border border-orange-400/25 bg-orange-500/10 p-3 text-center">
                    <div className="text-[11px] font-bold uppercase text-orange-200/80">Своб. опыт</div>
                    <div className="text-xl font-black text-orange-200">+{serverSummary.xpEarned.toLocaleString("ru-RU")}</div>
                  </div>
                  <div className="rounded-xl border border-sky-400/25 bg-sky-500/10 p-3 text-center">
                    <div className="text-[11px] font-bold uppercase text-sky-200/80">Знак классности</div>
                    <div className="mt-1 flex items-center justify-center gap-1 text-sm font-black text-sky-100">
                      <Award className="h-4 w-4 text-amber-300" />
                      {serverSummary.mastery === 4
                        ? "МАСТЕР"
                        : serverSummary.mastery === 3
                          ? "1 степень"
                          : serverSummary.mastery === 2
                            ? "2 степень"
                            : serverSummary.mastery === 1
                              ? "3 степень"
                              : "Участник"}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center text-xs text-slate-400">Подсчёт наград...</div>
              )}

              {serverSummary?.lightsEarned ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-sky-300/30 bg-sky-400/10 px-4 py-2 text-xs font-bold text-sky-100">
                  Ивент «Рождественская сказка»: +{serverSummary.lightsEarned} огоньков
                </div>
              ) : null}

              {serverSummary?.bonusCrateId && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2 text-xs font-bold text-amber-200">
                  <Coins className="h-4 w-4 text-amber-300" />
                  Трофей за бой: бесплатный контейнер добавлен на Склад
                </div>
              )}

              <div className="max-h-52 overflow-y-auto rounded-xl border border-white/10 bg-black/35">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-white/5 text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Игрок</th>
                      <th className="px-3 py-2">Техника</th>
                      <th className="px-3 py-2 text-right">Урон</th>
                      <th className="px-3 py-2 text-right">Фраги</th>
                    </tr>
                  </thead>
                  <tbody>
                    {battleOver.roster.map((row, idx) => (
                      <tr
                        key={idx}
                        className={`border-b border-white/5 ${row.isPlayer ? "bg-amber-500/10 font-black" : ""}`}
                      >
                        <td className={`px-3 py-1.5 ${row.team === "ally" ? "text-emerald-200" : "text-red-200"}`}>
                          {row.name}
                        </td>
                        <td className="px-3 py-1.5 text-slate-200">
                          {TIER_ROMAN[row.tank.tier]} {row.tank.name}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono text-white">{row.damage}</td>
                        <td className="px-3 py-1.5 text-right font-mono text-amber-200">{row.kills}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={onExit}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-6 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow hover:brightness-110"
                >
                  <RotateCcw className="h-4 w-4" />
                  Вернуться в Ангар
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
