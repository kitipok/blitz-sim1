"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OpenOutcome } from "@/lib/openContainer";
import { CONTAINERS_BY_ID } from "@/data/containers";
import {
  CLASS_META,
  NATION_META,
  RARITY_META,
  TIER_ROMAN,
  getTankValue,
  formatTankValue,
} from "@/data/tanks";
import { COSMETIC_RARITY_META } from "@/data/cosmetics";
import { sfx } from "@/lib/sfx";
import TankClassIcon from "./TankClassIcon";
import {
  Coins,
  Palette,
  Ticket,
  Sparkles,
  ChevronRight,
  Check,
  RotateCcw,
  HelpCircle,
  Snowflake,
  Lightbulb,
  PackageOpen,
} from "lucide-react";

interface ContainerDropModalProps {
  outcomes: OpenOutcome[];
  onClose: () => void;
  onGoToTank?: (tankId: string) => void;
  onOpenAnother?: (containerId: string) => void;
  onOpenBonusContainer?: (containerId: string) => void;
}

type Phase = "falling" | "opening" | "revealed";

function makeRewardCardTexture(
  headline: string,
  subline: string,
  accent: string,
  extraLine?: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 340);

  const grad = ctx.createRadialGradient(256, 170, 20, 256, 170, 230);
  grad.addColorStop(0, `${accent}66`);
  grad.addColorStop(0.55, `${accent}22`);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 340);

  // Hexagonal emblem frame
  ctx.fillStyle = "rgba(10, 15, 24, 0.88)";
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(66, 48, 380, 244, 28);
  ctx.fill();
  ctx.stroke();

  // Gold ingot / crystal bars at bottom
  const drawIngot = (x: number, y: number, w: number, h: number) => {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "#ffe58f");
    g.addColorStop(0.5, accent);
    g.addColorStop(1, "#7c5816");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + 10, y);
    ctx.lineTo(x + w - 10, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
  };
  drawIngot(140, 224, 110, 38);
  drawIngot(262, 224, 110, 38);
  drawIngot(201, 188, 110, 38);

  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.9)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#fff8dc";
  ctx.font = "900 52px sans-serif";
  ctx.fillText(headline, 256, 118);

  ctx.fillStyle = accent;
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(subline, 256, 154);

  if (extraLine) {
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(extraLine, 256, 180);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function ContainerDropModal({
  outcomes,
  onClose,
  onGoToTank,
  onOpenAnother,
  onOpenBonusContainer,
}: ContainerDropModalProps) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("falling");
  const [flash, setFlash] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef(false);

  const current = outcomes[index];
  const containerDef = current
    ? CONTAINERS_BY_ID[current.containerId] ?? CONTAINERS_BY_ID["megacontainer"]
    : null;

  useEffect(() => {
    setIndex(0);
  }, [outcomes]);

  const animMode: "crate" | "giftbox" | "snowglobe" =
    current?.animationKind ??
    (current?.containerId === "snow-globe"
      ? "snowglobe"
      : current?.containerId?.startsWith("holiday-chest")
        ? "giftbox"
        : "crate");

  useEffect(() => {
    if (!current || !containerDef || !stageRef.current) return;
    const host = stageRef.current;
    setPhase("falling");
    setFlash(false);
    skipRef.current = false;

    const width = host.clientWidth || 720;
    const height = host.clientHeight || 380;

    const scene = new THREE.Scene();
    const bgHex =
      animMode === "snowglobe"
        ? "#071322"
        : animMode === "giftbox"
          ? "#091220"
          : "#090d14";
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.038);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0, 3.6, 8.2);
    camera.lookAt(0, 1.3, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const cosmeticMeta = current.cosmeticDrop
      ? COSMETIC_RARITY_META[current.cosmeticDrop.cosmetic.rarity]
      : null;
    const rarityHex = current.tankDrop
      ? RARITY_META[current.tankDrop.tank.rarity].color
      : current.snowGlobes && current.snowGlobes > 0
        ? "#38bdf8"
        : cosmeticMeta
          ? cosmeticMeta.color
          : current.bonusContainer
            ? "#f59e0b"
            : current.headlineRarity === "epic"
              ? "#c084fc"
              : "#f0b34a";
    const beamHex = containerDef.visual.glow;

    // Studio & Rim Lighting
    scene.add(
      new THREE.HemisphereLight(
        animMode === "crate" ? "#94a3b8" : "#bae6fd",
        bgHex,
        0.8
      )
    );
    const keySpot = new THREE.SpotLight("#ffffff", 70, 32, Math.PI / 3.5, 0.45, 1.2);
    keySpot.position.set(4, 9.5, 5.5);
    keySpot.castShadow = true;
    scene.add(keySpot);

    const rimSpot = new THREE.SpotLight(rarityHex, 45, 25, Math.PI / 3, 0.5, 1.2);
    rimSpot.position.set(-5, 5.5, -4.5);
    scene.add(rimSpot);

    const interiorLight = new THREE.PointLight(rarityHex, 0, 14);
    interiorLight.position.set(0, 1.3, 0.2);
    scene.add(interiorLight);

    // Pedestal
    const padColor =
      animMode === "snowglobe" || animMode === "giftbox" ? "#15263b" : "#18202b";
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(3.3, 3.8, 0.28, 48),
      new THREE.MeshStandardMaterial({
        color: padColor,
        roughness: 0.4,
        metalness: 0.65,
      })
    );
    pad.position.y = -0.14;
    pad.receiveShadow = true;
    scene.add(pad);

    // Dual concentric tech/ice rings on pedestal
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: beamHex,
      transparent: true,
      opacity: 0.65,
    });
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.05, 0.035, 10, 64),
      outerRingMat
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.02;
    scene.add(outerRing);

    const holoRingMat = new THREE.MeshBasicMaterial({
      color: rarityHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const holoRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.05, 6),
      holoRingMat
    );
    holoRing.rotation.x = -Math.PI / 2;
    holoRing.position.y = 0.05;
    scene.add(holoRing);

    const shockMat = new THREE.MeshBasicMaterial({
      color: rarityHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const shockwave = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.15, 48), shockMat);
    shockwave.rotation.x = -Math.PI / 2;
    shockwave.position.y = 0.04;
    scene.add(shockwave);

    // ---- Shared Reward Display (hidden until T_REVEAL) ----
    const itemGroup = new THREE.Group();
    itemGroup.position.set(0, 0.8, 0.08);
    itemGroup.visible = false;

    const itemPlaneMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    if (current.tankDrop) {
      new THREE.TextureLoader().load(current.tankDrop.tank.icon, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        itemPlaneMat.map = tex;
        itemPlaneMat.needsUpdate = true;
      });
    } else if (current.snowGlobes && current.snowGlobes > 0) {
      new THREE.TextureLoader().load("/containers/snow-globe.png", (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        itemPlaneMat.map = tex;
        itemPlaneMat.needsUpdate = true;
      });
    } else if (current.bonusContainer?.icon) {
      new THREE.TextureLoader().load(current.bonusContainer.icon, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        itemPlaneMat.map = tex;
        itemPlaneMat.needsUpdate = true;
      });
    } else if (current.cosmeticDrop && current.cosmeticDrop.cosmetic.image) {
      new THREE.TextureLoader().load(current.cosmeticDrop.cosmetic.image, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        itemPlaneMat.map = tex;
        itemPlaneMat.needsUpdate = true;
      });
    } else if (current.cosmeticDrop) {
      itemPlaneMat.map = makeRewardCardTexture(
        current.cosmeticDrop.cosmetic.name.slice(0, 16),
        "ОБРАЗ КОМАНДИРА",
        rarityHex
      );
    } else if (current.lights && current.lights > 0) {
      itemPlaneMat.map = makeRewardCardTexture(
        `+${current.lights} ОГОНЬКОВ`,
        `+${current.gold.toLocaleString("ru-RU")} ЗОЛОТА`,
        "#fbbf24",
        current.credits > 0
          ? `+${current.credits.toLocaleString("ru-RU")} СЕРЕБРА`
          : undefined
      );
    } else {
      itemPlaneMat.map = makeRewardCardTexture(
        `+${current.gold.toLocaleString("ru-RU")}`,
        "ЗОЛОТА",
        "#fbbf24",
        current.freeXp >= 10000
          ? `+${current.freeXp.toLocaleString("ru-RU")} СВОБ. ОПЫТА`
          : undefined
      );
    }

    const itemMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 1.85), itemPlaneMat);
    itemGroup.add(itemMesh);

    const haloMat = new THREE.MeshBasicMaterial({
      color: rarityHex,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloMesh = new THREE.Mesh(new THREE.CircleGeometry(1.48, 36), haloMat);
    haloMesh.position.z = -0.12;
    itemGroup.add(haloMesh);

    const haloRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.52, 1.62, 48),
      new THREE.MeshBasicMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    haloRingMesh.position.z = -0.11;
    itemGroup.add(haloRingMesh);
    scene.add(itemGroup);

    // Volumetric god-ray cone
    const beamMat = new THREE.MeshBasicMaterial({
      color: rarityHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beamCone = new THREE.Mesh(
      new THREE.CylinderGeometry(2.35, 0.75, 6.2, 28, 1, true),
      beamMat
    );
    beamCone.position.set(0, 3.0, 0);
    scene.add(beamCone);

    // =========================================================================
    // BUILD MODE-SPECIFIC 3D PROPS
    // =========================================================================
    const rootProp = new THREE.Group();
    scene.add(rootProp);

    // Crate parts
    const cratePanels: { pivot: THREE.Group; axis: "x" | "z"; dir: number }[] = [];
    let crateLidPivot: THREE.Group | null = null;
    const lockMeshes: THREE.Mesh[] = [];

    // Giftbox parts
    let giftLidGroup: THREE.Group | null = null;
    const ribbonStrips: THREE.Mesh[] = [];

    // Snowglobe parts
    let globeSphere: THREE.Mesh | null = null;
    let globeGlassMat: THREE.MeshPhysicalMaterial | null = null;
    let snowPointsGeo: THREE.BufferGeometry | null = null;
    let snowPosArr: Float32Array | null = null;
    const snowAngles: number[] = [];
    const snowRadii: number[] = [];
    const snowSpeeds: number[] = [];

    if (animMode === "crate") {
      // Multi-panel sci-fi / military supply pod with 4 energy locks!
      const primaryMat = new THREE.MeshStandardMaterial({
        color: containerDef.visual.primary,
        roughness: 0.38,
        metalness: 0.68,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: containerDef.visual.trim,
        roughness: 0.28,
        metalness: 0.85,
      });
      const seamMat = new THREE.MeshBasicMaterial({ color: beamHex });

      const cw = 2.6;
      const ch = 1.75;
      const cd = 2.15;

      const baseMesh = new THREE.Mesh(
        new THREE.BoxGeometry(cw + 0.16, 0.2, cd + 0.16),
        trimMat
      );
      baseMesh.position.y = 0.1;
      baseMesh.castShadow = true;
      rootProp.add(baseMesh);

      const coreGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.85, 0.4, 20),
        new THREE.MeshBasicMaterial({
          color: rarityHex,
          transparent: true,
          opacity: 0.85,
        })
      );
      coreGlow.position.y = 0.35;
      rootProp.add(coreGlow);

      // Front & Back hinged blast doors
      [1, -1].forEach((dir) => {
        const piv = new THREE.Group();
        piv.position.set(0, 0.18, dir * (cd / 2));
        const door = new THREE.Mesh(
          new THREE.BoxGeometry(cw - 0.14, ch - 0.18, 0.16),
          primaryMat
        );
        door.position.set(0, (ch - 0.18) / 2, 0);
        door.castShadow = true;
        piv.add(door);

        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(cw * 0.72, 0.07, 0.2),
          seamMat
        );
        strip.position.set(0, ch * 0.52, 0);
        piv.add(strip);

        const lock = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.24, 6),
          new THREE.MeshBasicMaterial({ color: beamHex })
        );
        lock.rotation.x = Math.PI / 2;
        lock.position.set(0, (ch - 0.18) * 0.52, dir * 0.05);
        piv.add(lock);
        lockMeshes.push(lock);

        rootProp.add(piv);
        cratePanels.push({ pivot: piv, axis: "x", dir });
      });

      // Left & Right hinged wing walls
      [-1, 1].forEach((dir) => {
        const piv = new THREE.Group();
        piv.position.set(dir * (cw / 2), 0.18, 0);
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, ch - 0.18, cd - 0.16),
          primaryMat
        );
        wall.position.set(0, (ch - 0.18) / 2, 0);
        wall.castShadow = true;
        piv.add(wall);

        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, ch * 0.82, 0.24),
          trimMat
        );
        rib.position.set(0, (ch - 0.18) / 2, 0);
        piv.add(rib);

        const lock = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.2, 0.22, 6),
          new THREE.MeshBasicMaterial({ color: beamHex })
        );
        lock.rotation.z = Math.PI / 2;
        lock.position.set(dir * 0.05, (ch - 0.18) * 0.52, 0);
        piv.add(lock);
        lockMeshes.push(lock);

        rootProp.add(piv);
        cratePanels.push({ pivot: piv, axis: "z", dir: -dir });
      });

      // Heavy top lid
      crateLidPivot = new THREE.Group();
      crateLidPivot.position.set(0, ch, -cd / 2);
      const lid = new THREE.Mesh(
        new THREE.BoxGeometry(cw + 0.18, 0.24, cd + 0.18),
        primaryMat
      );
      lid.position.set(0, 0.12, cd / 2);
      lid.castShadow = true;
      crateLidPivot.add(lid);
      const lidCrown = new THREE.Mesh(
        new THREE.BoxGeometry(cw * 0.8, 0.1, cd * 0.7),
        trimMat
      );
      lidCrown.position.set(0, 0.26, cd / 2);
      crateLidPivot.add(lidCrown);
      rootProp.add(crateLidPivot);

      rootProp.position.y = 12.5;
      rootProp.rotation.set(0.12, -0.45, 0.08);
    } else if (animMode === "giftbox") {
      // Festive Holiday Gift Box with 3D Ribbons & Bow!
      const isGoldBox = current.containerId === "holiday-chest-gold";
      const boxCol = isGoldBox ? "#991b1b" : "#1e3a8a";
      const ribCol = isGoldBox ? "#fbbf24" : "#7dd3fc";

      const boxMat = new THREE.MeshStandardMaterial({
        color: boxCol,
        roughness: 0.32,
        metalness: 0.35,
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: ribCol,
        roughness: 0.22,
        metalness: 0.78,
        emissive: ribCol,
        emissiveIntensity: 0.18,
      });

      const gw = 2.15;
      const gh = 1.85;
      const body = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gw), boxMat);
      body.position.y = gh / 2;
      body.castShadow = true;
      rootProp.add(body);

      // Vertical crossed ribbons on body
      const r1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, gh + 0.02, gw + 0.06),
        ribMat
      );
      r1.position.y = gh / 2;
      const r2 = new THREE.Mesh(
        new THREE.BoxGeometry(gw + 0.06, gh + 0.02, 0.34),
        ribMat
      );
      r2.position.y = gh / 2;
      rootProp.add(r1, r2);
      ribbonStrips.push(r1, r2);

      // Gift Lid + 3D Bow Loops
      giftLidGroup = new THREE.Group();
      giftLidGroup.position.set(0, gh, 0);
      const lidBox = new THREE.Mesh(
        new THREE.BoxGeometry(gw + 0.18, 0.34, gw + 0.18),
        boxMat
      );
      lidBox.position.y = 0.15;
      lidBox.castShadow = true;
      giftLidGroup.add(lidBox);

      const lr1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.38, gw + 0.24),
        ribMat
      );
      lr1.position.y = 0.16;
      const lr2 = new THREE.Mesh(
        new THREE.BoxGeometry(gw + 0.24, 0.38, 0.38),
        ribMat
      );
      lr2.position.y = 0.16;
      giftLidGroup.add(lr1, lr2);

      // 4 Festive Bow Loops on top
      for (let k = 0; k < 4; k++) {
        const loop = new THREE.Mesh(
          new THREE.TorusGeometry(0.34, 0.09, 10, 24),
          ribMat
        );
        loop.position.set(
          Math.cos((k * Math.PI) / 2 + 0.4) * 0.28,
          0.52,
          Math.sin((k * Math.PI) / 2 + 0.4) * 0.28
        );
        loop.rotation.y = (k * Math.PI) / 2 + 0.4;
        loop.rotation.x = 0.45;
        giftLidGroup.add(loop);
      }
      rootProp.add(giftLidGroup);
      rootProp.position.y = 10.5;
    } else {
      // SNOW GLOBE: Ornate Pedestal + Crystal Glass Sphere + Swirling Blizzard!
      const woodMat = new THREE.MeshStandardMaterial({
        color: "#2a1810",
        roughness: 0.42,
        metalness: 0.35,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: "#eab308",
        roughness: 0.25,
        metalness: 0.85,
      });
      const snowMat = new THREE.MeshStandardMaterial({
        color: "#f1f5f9",
        roughness: 0.85,
      });

      const base1 = new THREE.Mesh(
        new THREE.CylinderGeometry(1.55, 1.85, 0.52, 36),
        woodMat
      );
      base1.position.y = 0.26;
      base1.castShadow = true;
      rootProp.add(base1);

      const brassCollar = new THREE.Mesh(
        new THREE.TorusGeometry(1.52, 0.07, 12, 48),
        brassMat
      );
      brassCollar.rotation.x = Math.PI / 2;
      brassCollar.position.y = 0.54;
      rootProp.add(brassCollar);

      // Snow mound inside the globe
      const snowFloor = new THREE.Mesh(
        new THREE.CylinderGeometry(1.42, 1.48, 0.28, 32),
        snowMat
      );
      snowFloor.position.y = 0.66;
      rootProp.add(snowFloor);

      // Tiny winter pine trees inside the globe
      const treeMat = new THREE.MeshStandardMaterial({
        color: "#1e4d3b",
        roughness: 0.8,
      });
      [
        [-0.55, 0.8, -0.35, 0.9],
        [0.58, 0.8, -0.3, 0.75],
        [0.0, 0.8, -0.62, 1.05],
      ].forEach(([tx, ty, tz, sc]) => {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.28 * sc, 0.78 * sc, 8),
          treeMat
        );
        cone.position.set(tx, ty + 0.25 * sc, tz);
        rootProp.add(cone);
      });

      // Crystal Glass Dome
      globeGlassMat = new THREE.MeshPhysicalMaterial({
        color: "#bae6fd",
        transparent: true,
        opacity: 0.36,
        roughness: 0.06,
        metalness: 0.1,
        reflectivity: 1.0,
        clearcoat: 1.0,
      });
      globeSphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.68, 42, 32),
        globeGlassMat
      );
      globeSphere.position.y = 1.92;
      rootProp.add(globeSphere);

      // 320 Swirling Snowflakes inside the Snow Globe!
      const flakeCount = 320;
      snowPointsGeo = new THREE.BufferGeometry();
      snowPosArr = new Float32Array(flakeCount * 3);
      for (let i = 0; i < flakeCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * 1.35;
        const yy = 0.85 + Math.random() * 2.1;
        snowAngles.push(ang);
        snowRadii.push(rad);
        snowSpeeds.push(1.8 + Math.random() * 3.5);
        snowPosArr[i * 3] = Math.cos(ang) * rad;
        snowPosArr[i * 3 + 1] = yy;
        snowPosArr[i * 3 + 2] = Math.sin(ang) * rad;
      }
      snowPointsGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(snowPosArr, 3)
      );
      const snowFlakes = new THREE.Points(
        snowPointsGeo,
        new THREE.PointsMaterial({
          color: "#ffffff",
          size: 0.085,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
        })
      );
      rootProp.add(snowFlakes);
      rootProp.position.y = 0;
    }

    // ---- Ambient + Burst Particles (Sparks / Confetti / Stardust) ----
    const pCount = 130;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    const pColors = new Float32Array(pCount * 3);
    const pVel: THREE.Vector3[] = [];
    const palette =
      animMode === "giftbox"
        ? ["#fbbf24", "#f43f5e", "#38bdf8", "#4ade80", "#ffffff"]
        : animMode === "snowglobe"
          ? ["#e0f2fe", "#7dd3fc", "#fde047", "#ffffff"]
          : [beamHex, rarityHex, "#fde047", "#ffffff"];

    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 12;
      pPos[i * 3 + 1] = animMode === "crate" ? -10 : Math.random() * 7;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      pVel.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 8,
          Math.random() * 6.5 + 2.0,
          (Math.random() - 0.5) * 8
        )
      );
      const col = new THREE.Color(palette[i % palette.length]);
      pColors[i * 3] = col.r;
      pColors[i * 3 + 1] = col.g;
      pColors[i * 3 + 2] = col.b;
    }
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(pColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: animMode === "giftbox" ? 0.14 : 0.1,
      vertexColors: true,
      transparent: true,
      opacity: animMode === "crate" ? 0 : 0.65,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(pGeo, pMat));

    // ---- Timeline ----
    const T_IMPACT = animMode === "snowglobe" ? 0.12 : 0.42;
    const T_SUSPENSE_END = 1.28;
    const T_REVEAL = 1.48;
    const T_DONE = 1.95;

    let elapsed = 0;
    let impacted = false;
    let opened = false;
    let revealed = false;
    let done = false;
    let lockTicked = 0;
    let rafId = 0;
    const clock = new THREE.Clock();

    const triggerBurst = (originY: number) => {
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 1.2;
        pPos[i * 3 + 1] = originY;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
        pVel[i].set(
          (Math.random() - 0.5) * 8.5,
          Math.random() * 6.5 + 2.2,
          (Math.random() - 0.5) * 8.5
        );
      }
      pGeo.attributes.position.needsUpdate = true;
      pMat.opacity = 1;
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;

      if (skipRef.current && elapsed < T_REVEAL) {
        elapsed = T_REVEAL;
        skipRef.current = false;
        impacted = true;
        opened = true;
      }

      // ================= MODE 1: CRATE =================
      if (animMode === "crate") {
        if (elapsed < T_IMPACT) {
          const p = elapsed / T_IMPACT;
          rootProp.position.y = 12.5 * (1 - p * p);
          rootProp.rotation.set(0.12 * (1 - p), -0.45 + p * 0.3, 0.08 * (1 - p));
        } else if (!impacted) {
          impacted = true;
          rootProp.position.y = 0;
          rootProp.rotation.set(0, -0.15, 0);
          sfx.playCrateDrop();
          triggerBurst(0.25);
        }

        // Impact shockwave + camera punch
        if (elapsed >= T_IMPACT && elapsed < T_IMPACT + 0.32) {
          const bp = (elapsed - T_IMPACT) / 0.32;
          rootProp.position.y = Math.sin(bp * Math.PI) * 0.28 * (1 - bp);
          const sh = (1 - bp) * 0.22;
          camera.position.set(
            (Math.random() - 0.5) * sh,
            3.5 + (Math.random() - 0.5) * sh,
            8.0 - bp * 0.4
          );
          shockwave.scale.setScalar(1 + bp * 4.5);
          shockMat.opacity = (1 - bp) * 0.85;
        }

        // Suspense & 4 Energy Locks unlatching one by one!
        if (elapsed >= T_IMPACT + 0.15 && elapsed < T_SUSPENSE_END) {
          if (!opened) {
            opened = true;
            setPhase("opening");
          }
          const sp =
            (elapsed - (T_IMPACT + 0.15)) /
            (T_SUSPENSE_END - (T_IMPACT + 0.15));
          const targetLocks = Math.min(4, Math.floor(sp * 4.4));
          while (lockTicked < targetLocks) {
            const lm = lockMeshes[lockTicked];
            if (lm) {
              (lm.material as THREE.MeshBasicMaterial).color.set(rarityHex);
              lm.scale.setScalar(1.35);
            }
            sfx.playLockSnap(lockTicked);
            lockTicked++;
          }
          lockMeshes.forEach((lm, idx) => {
            if (idx < lockTicked) lm.rotation.y += dt * 9;
          });

          // Crate trembles with building energy as camera dollies in!
          const vib = sp * 0.045;
          rootProp.position.x = Math.sin(elapsed * 55) * vib;
          rootProp.position.z = Math.cos(elapsed * 48) * vib;
          rootProp.rotation.y = -0.15 + sp * 0.18;

          holoRingMat.opacity = sp * 0.55;
          holoRing.rotation.z += dt * (2 + sp * 6);
          interiorLight.intensity = sp * 18;

          camera.position.set(
            Math.sin(sp * 0.35) * 0.9,
            3.4 - sp * 0.65,
            7.6 - sp * 1.15
          );
          camera.lookAt(0, 1.15, 0);
        }

        // Multi-panel unfold & explosion at T_SUSPENSE_END -> T_REVEAL
        if (elapsed >= T_SUSPENSE_END) {
          rootProp.position.set(0, 0, 0);
          const up = Math.min(1, (elapsed - T_SUSPENSE_END) / 0.42);
          const ease = 1 - Math.pow(1 - up, 3);
          if (crateLidPivot) {
            crateLidPivot.rotation.x = -ease * Math.PI * 0.78;
          }
          cratePanels.forEach(({ pivot, axis, dir }) => {
            pivot.rotation[axis] = ease * dir * (Math.PI * 0.48);
          });
          beamMat.opacity = Math.sin(Math.min(1, up) * Math.PI * 0.7) * 0.45;
          beamCone.rotation.y += dt * 1.4;
          holoRing.rotation.z += dt * 3.5;
        }
      }

      // ================= MODE 2: HOLIDAY GIFT BOX =================
      if (animMode === "giftbox") {
        if (elapsed < T_IMPACT) {
          const p = elapsed / T_IMPACT;
          rootProp.position.y = 10.5 * (1 - p * p);
          rootProp.rotation.y = p * 0.6;
        } else if (!impacted) {
          impacted = true;
          rootProp.position.y = 0;
          sfx.playCrateDrop();
        }

        if (elapsed >= T_IMPACT && elapsed < T_SUSPENSE_END) {
          if (!opened) {
            opened = true;
            setPhase("opening");
            sfx.playSnowChime();
          }
          const sp = (elapsed - T_IMPACT) / (T_SUSPENSE_END - T_IMPACT);
          // Playful holiday box wiggle & squash-stretch!
          rootProp.rotation.z = Math.sin(elapsed * 26) * 0.14 * sp;
          rootProp.rotation.x = Math.cos(elapsed * 22) * 0.09 * sp;
          const squash = 1 + Math.sin(elapsed * 30) * 0.06 * sp;
          rootProp.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
          interiorLight.intensity = sp * 22;
          holoRingMat.opacity = sp * 0.5;
          holoRing.rotation.z -= dt * 3;
          camera.position.set(0, 3.3 - sp * 0.4, 7.8 - sp * 1.1);
          camera.lookAt(0, 1.3, 0);
        }

        if (elapsed >= T_SUSPENSE_END) {
          rootProp.rotation.set(0, 0.3, 0);
          rootProp.scale.set(1, 1, 1);
          const up = Math.min(1, (elapsed - T_SUSPENSE_END) / 0.5);
          if (giftLidGroup) {
            giftLidGroup.position.y = 1.85 + up * 4.2;
            giftLidGroup.position.x = up * 1.6;
            giftLidGroup.rotation.z = -up * 1.8;
            giftLidGroup.rotation.x = -up * 1.1;
          }
          ribbonStrips.forEach((r, idx) => {
            r.scale.y = Math.max(0.05, 1 - up * 1.2);
            r.position.y = (0.9 * (1 - up)) + idx * 0.01;
          });
          beamMat.opacity = (1 - up * 0.4) * 0.4;
        }
      }

      // ================= MODE 3: CRYSTAL SNOW GLOBE =================
      if (animMode === "snowglobe") {
        if (!opened && elapsed >= T_IMPACT) {
          opened = true;
          impacted = true;
          setPhase("opening");
          sfx.playSnowChime();
        }

        if (elapsed < T_SUSPENSE_END) {
          const sp = elapsed / T_SUSPENSE_END;
          // Vigorous shake of the Snow Globe!
          const amp = Math.sin(sp * Math.PI) * 0.24;
          rootProp.position.y = Math.sin(sp * Math.PI) * 0.45;
          rootProp.position.x = Math.sin(elapsed * 34) * amp * 1.4;
          rootProp.rotation.z = Math.sin(elapsed * 34) * amp;
          rootProp.rotation.x = Math.cos(elapsed * 27) * amp * 0.6;

          // Whip snowflakes inside the sphere into a fast blizzard vortex!
          if (snowPosArr && snowPointsGeo) {
            const swirlBoost = 1 + sp * 9;
            for (let i = 0; i < snowAngles.length; i++) {
              snowAngles[i] += dt * snowSpeeds[i] * swirlBoost;
              const r = snowRadii[i] * (0.65 + 0.35 * Math.sin(elapsed * 4 + i));
              snowPosArr[i * 3] = Math.cos(snowAngles[i]) * r;
              snowPosArr[i * 3 + 1] =
                1.0 + ((snowPosArr[i * 3 + 1] - 0.8 + dt * 2.4 * swirlBoost) % 2.0);
              snowPosArr[i * 3 + 2] = Math.sin(snowAngles[i]) * r;
            }
            snowPointsGeo.attributes.position.needsUpdate = true;
          }

          interiorLight.intensity = sp * 28;
          holoRingMat.opacity = sp * 0.65;
          holoRing.rotation.z += dt * 5;
          camera.position.set(0, 3.2 - sp * 0.35, 7.6 - sp * 1.15);
          camera.lookAt(0, 1.65, 0);
        } else {
          // Settle globe gently & fade glass dome so reward shines above pedestal!
          rootProp.position.set(0, 0, 0);
          rootProp.rotation.set(0, 0, 0);
          const up = Math.min(1, (elapsed - T_SUSPENSE_END) / 0.45);
          if (globeGlassMat && globeSphere) {
            globeGlassMat.opacity = Math.max(0.08, 0.36 * (1 - up * 0.75));
            globeSphere.scale.setScalar(1 + up * 0.12);
          }
          if (snowPosArr && snowPointsGeo) {
            for (let i = 0; i < snowAngles.length; i++) {
              snowAngles[i] += dt * 1.1;
              snowPosArr[i * 3] = Math.cos(snowAngles[i]) * snowRadii[i];
              snowPosArr[i * 3 + 2] = Math.sin(snowAngles[i]) * snowRadii[i];
            }
            snowPointsGeo.attributes.position.needsUpdate = true;
          }
        }
      }

      // ================= REVEAL PHASE (SHARED) =================
      if (elapsed >= T_REVEAL) {
        if (!revealed) {
          revealed = true;
          setFlash(true);
          itemGroup.visible = true;
          triggerBurst(1.4);
          shockwave.scale.setScalar(1);
          shockMat.opacity = 0.85;

          if (current.tankDrop) {
            sfx.playTankDropFanfare(current.tankDrop.tank.rarity === "collectible");
          } else if (
            (current.snowGlobes && current.snowGlobes > 0) ||
            current.bonusContainer
          ) {
            sfx.playTankDropFanfare(true);
          } else if (animMode === "giftbox") {
            sfx.playGiftPop();
          } else if (current.cosmeticDrop) {
            sfx.playTankDropFanfare(
              current.cosmeticDrop.cosmetic.rarity === "legendary" ||
                current.cosmeticDrop.cosmetic.rarity === "epic"
            );
          } else {
            sfx.playSellGold();
          }
        }

        const rp = Math.min(1, (elapsed - T_REVEAL) / (T_DONE - T_REVEAL));
        const easeOut = 1 - Math.pow(1 - rp, 3);
        const targetY = animMode === "snowglobe" ? 2.15 : 2.25;
        itemGroup.position.y =
          0.85 + easeOut * (targetY - 0.85) + Math.sin(elapsed * 2.6) * 0.06;
        itemGroup.scale.setScalar(0.45 + easeOut * 0.65);
        itemGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.13;
        haloRingMesh.rotation.z -= dt * 0.9;

        shockwave.scale.setScalar(1 + rp * 4.8);
        shockMat.opacity = Math.max(0, (1 - rp) * 0.75);

        camera.position.set(
          Math.sin(elapsed * 0.35) * 0.35,
          2.85,
          6.45
        );
        camera.lookAt(0, 1.55, 0);

        if (rp >= 0.35 && !done) {
          done = true;
          setPhase("revealed");
        }
      }

      // Particle physics update
      if (impacted || animMode !== "crate") {
        for (let i = 0; i < pCount; i++) {
          if (revealed || (animMode === "crate" && impacted)) {
            pPos[i * 3] += pVel[i].x * dt;
            pPos[i * 3 + 1] += pVel[i].y * dt;
            pPos[i * 3 + 2] += pVel[i].z * dt;
            pVel[i].y -= (animMode === "giftbox" ? 4.2 : 6.8) * dt;
            if (pPos[i * 3 + 1] < 0.05) pPos[i * 3 + 1] = 0.05;
          } else {
            // Gentle falling winter snow before pop
            pPos[i * 3 + 1] -= dt * 1.3;
            if (pPos[i * 3 + 1] < 0) pPos[i * 3 + 1] = 6.5;
          }
        }
        pGeo.attributes.position.needsUpdate = true;
        if (revealed) {
          pMat.opacity = Math.max(0.18, pMat.opacity - dt * 0.32);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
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
  }, [current, containerDef, animMode]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(false), 720);
    return () => clearTimeout(t);
  }, [flash]);

  if (!current || !containerDef) return null;

  const tankDrop = current.tankDrop;
  const cosmeticDrop = current.cosmeticDrop;
  const cosmeticMeta = cosmeticDrop
    ? COSMETIC_RARITY_META[cosmeticDrop.cosmetic.rarity]
    : null;
  const rarityMeta = tankDrop ? RARITY_META[tankDrop.tank.rarity] : null;
  const hasNext = index < outcomes.length - 1;
  const revealed = phase === "revealed";
  const tankValue = tankDrop ? getTankValue(tankDrop.tank) : null;

  const rewardTiles: {
    key: string;
    label: string;
    value: string;
    cls: string;
    valCls: string;
  }[] = [];

  if (current.lights && current.lights > 0) {
    rewardTiles.push({
      key: "lights",
      label: "Огоньки ивента",
      value: `+${current.lights.toLocaleString("ru-RU")}`,
      cls: "border-amber-300/35 bg-amber-400/15",
      valCls: "text-amber-200",
    });
  }
  if (current.snowGlobes && current.snowGlobes > 0) {
    rewardTiles.push({
      key: "globes",
      label: "Снежный шар!",
      value: `×${current.snowGlobes}`,
      cls: "border-sky-300/50 bg-sky-400/20",
      valCls: "text-sky-100",
    });
  }
  if (current.gold > 0) {
    rewardTiles.push({
      key: "gold",
      label: "Золото",
      value: `+${current.gold.toLocaleString("ru-RU")}`,
      cls: "border-amber-400/30 bg-amber-500/10",
      valCls: "text-amber-300",
    });
  }
  if (current.credits > 0) {
    rewardTiles.push({
      key: "credits",
      label: "Серебро",
      value: `+${current.credits.toLocaleString("ru-RU")}`,
      cls: "border-white/10 bg-white/5",
      valCls: "text-slate-100",
    });
  }
  if (current.freeXp > 0) {
    rewardTiles.push({
      key: "xp",
      label: "Своб. опыт",
      value: `+${current.freeXp.toLocaleString("ru-RU")}`,
      cls: "border-orange-400/25 bg-orange-500/10",
      valCls: "text-orange-200",
    });
  }
  if (current.bonusContainer) {
    rewardTiles.push({
      key: "bonus",
      label: "Выпал контейнер!",
      value: current.bonusContainer.name,
      cls: "border-purple-400/45 bg-purple-500/15",
      valCls: "text-purple-100 text-sm",
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-md">
      <div className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#0b0f15] shadow-[0_30px_90px_rgba(0,0,0,0.95)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0f141c] px-5 py-3">
          <div className="flex items-center gap-2.5">
            {animMode === "snowglobe" ? (
              <Snowflake className="h-4.5 w-4.5 text-sky-300" />
            ) : (
              <Sparkles className="h-4.5 w-4.5 text-amber-300/90" />
            )}
            <span className="text-sm font-bold uppercase tracking-wider text-slate-100">
              {current.containerName || containerDef.name}
            </span>
            {outcomes.length > 1 && (
              <span className="rounded bg-white/10 px-2 py-0.5 text-xs font-bold text-slate-200">
                {index + 1} / {outcomes.length}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 px-3 py-1 text-xs font-semibold text-slate-300 hover:bg-white/10"
          >
            Закрыть
          </button>
        </div>

        {/* 3D stage (click anywhere on container / box / globe to skip!) */}
        <div
          className="relative h-[340px] w-full cursor-pointer overflow-hidden bg-[#090d14] sm:h-[380px]"
          title="Нажмите на контейнер, чтобы пропустить анимацию"
          onClick={() => {
            if (phase !== "revealed") {
              skipRef.current = true;
            }
          }}
        >
          <div ref={stageRef} className="pointer-events-none h-full w-full" />
          {!revealed && (
            <div className="pointer-events-none absolute bottom-2.5 right-3 rounded-md bg-black/65 px-2.5 py-1 text-[10px] font-bold text-slate-200">
              нажмите на {animMode === "snowglobe" ? "шар" : animMode === "giftbox" ? "коробку" : "контейнер"} — пропустить
            </div>
          )}

          {flash && (
            <div
              className="animate-reveal-flash pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 55%, #ffffff 0%, ${rarityMeta?.color ?? (animMode === "snowglobe" ? "#7dd3fc" : "#f0b34a")} 38%, transparent 76%)`,
              }}
            />
          )}

          {/* Status pill */}
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
            {!revealed ? (
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/65 px-4 py-1.5 backdrop-blur-md">
                <HelpCircle className="h-4 w-4 text-slate-300" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  {animMode === "snowglobe"
                    ? "Встряхиваем Снежный шар..."
                    : animMode === "giftbox"
                      ? phase === "falling"
                        ? "Подарок прибывает..."
                        : "Развязываем ленты..."
                      : phase === "falling"
                        ? "Сброс контейнера..."
                        : "Снятие энергозамков..."}
                </span>
              </div>
            ) : tankDrop ? (
              <div
                className="animate-fade-in flex items-center gap-2.5 rounded-full border bg-black/75 px-4 py-1.5 backdrop-blur-md"
                style={{ borderColor: rarityMeta?.border }}
              >
                <TankClassIcon
                  tankClass={tankDrop.tank.tankClass}
                  rarity={tankDrop.tank.rarity}
                  size={18}
                />
                <span
                  className="text-sm font-black tracking-wide"
                  style={{ color: rarityMeta?.color }}
                >
                  {TIER_ROMAN[tankDrop.tank.tier]} {tankDrop.tank.name}
                </span>
                <span
                  className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                  style={{
                    backgroundColor: rarityMeta?.bg,
                    color: rarityMeta?.color,
                  }}
                >
                  {tankDrop.isCompensation ? "Повтор" : rarityMeta?.label}
                </span>
              </div>
            ) : cosmeticDrop ? (
              <div
                className="animate-fade-in flex items-center gap-2.5 rounded-full border bg-black/75 px-4 py-1.5 backdrop-blur-md"
                style={{ borderColor: cosmeticMeta?.border }}
              >
                <Palette
                  className="h-4 w-4"
                  style={{ color: cosmeticMeta?.color }}
                />
                <span
                  className="text-sm font-black tracking-wide"
                  style={{ color: cosmeticMeta?.color }}
                >
                  {cosmeticDrop.cosmetic.name}
                </span>
              </div>
            ) : current.snowGlobes && current.snowGlobes > 0 ? (
              <div className="animate-fade-in flex items-center gap-2 rounded-full border border-sky-300/60 bg-black/75 px-4 py-1.5">
                <Snowflake className="h-4 w-4 text-sky-300" />
                <span className="text-sm font-black text-sky-100">
                  ВЫПАЛ СНЕЖНЫЙ ШАР!
                </span>
              </div>
            ) : current.bonusContainer ? (
              <div className="animate-fade-in flex items-center gap-2 rounded-full border border-amber-400/60 bg-black/75 px-4 py-1.5">
                <PackageOpen className="h-4 w-4 text-amber-300" />
                <span className="text-sm font-black text-amber-200">
                  +{current.gold.toLocaleString("ru-RU")} золота и{" "}
                  {current.bonusContainer.name}!
                </span>
              </div>
            ) : current.lights && current.lights > 0 ? (
              <div className="animate-fade-in flex items-center gap-2 rounded-full border border-amber-300/50 bg-black/75 px-4 py-1.5">
                <Lightbulb className="h-4 w-4 text-amber-300" />
                <span className="text-sm font-black text-amber-100">
                  +{current.lights} огоньков и награды
                </span>
              </div>
            ) : (
              <div className="animate-fade-in flex items-center gap-2 rounded-full border border-amber-400/40 bg-black/75 px-4 py-1.5">
                <Coins className="h-4 w-4 text-amber-300" />
                <span className="text-sm font-black text-amber-200">
                  +{current.gold.toLocaleString("ru-RU")} золота
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Loot summary: strictly hidden until revealed */}
        <div className="border-t border-white/10 bg-[#0e131a] p-5">
          {!revealed ? (
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
              <div className="flex h-14 w-20 items-center justify-center rounded-lg bg-white/5 text-2xl font-black text-slate-500">
                ?
              </div>
              <div className="flex-1 space-y-2">
                <div className="animate-shimmer h-4 w-1/2 rounded" />
                <div className="text-[11px] font-semibold text-slate-400">
                  Награда скрыта до полного открытия — нажмите на сцену, чтобы открыть мгновенно
                </div>
              </div>
            </div>
          ) : (
            <div className="animate-fade-in">
              {tankDrop && (
                <div
                  className="mb-4 flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  style={{
                    backgroundColor: rarityMeta?.bg,
                    borderColor: rarityMeta?.border,
                  }}
                >
                  <div className="flex items-center gap-3.5">
                    <img
                      src={tankDrop.tank.icon}
                      alt={tankDrop.tank.name}
                      className="h-16 w-24 object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]"
                    />
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                        {NATION_META[tankDrop.tank.nation].name} •{" "}
                        {CLASS_META[tankDrop.tank.tankClass].label}
                      </div>
                      <div
                        className="text-xl font-black"
                        style={{ color: rarityMeta?.color }}
                      >
                        {TIER_ROMAN[tankDrop.tank.tier]} {tankDrop.tank.name}
                      </div>
                      {tankDrop.isCompensation ? (
                        <div className="text-xs font-bold text-amber-200">
                          Уже в Ангаре — компенсация по стоимости:{" "}
                          {tankDrop.compensationGold > 0
                            ? `+${tankDrop.compensationGold.toLocaleString("ru-RU")} золота`
                            : `+${tankDrop.compensationCredits.toLocaleString("ru-RU")} серебра`}
                        </div>
                      ) : (
                        <div className="text-xs font-semibold text-emerald-200">
                          {tankDrop.tank.rarity === "collectible"
                            ? `Коллекционный танк (стоимость ${tankValue ? formatTankValue(tankValue) : ""}) добавлен в Ангар!`
                            : tankDrop.tank.rarity === "premium"
                              ? `Премиум танк (стоимость ${tankValue ? formatTankValue(tankValue) : ""}) добавлен в Ангар (+50% серебра)`
                              : "Техника добавлена в Ангар"}
                        </div>
                      )}
                    </div>
                  </div>
                  {onGoToTank && !tankDrop.isCompensation && (
                    <button
                      onClick={() => onGoToTank(tankDrop.tank.id)}
                      className="shrink-0 rounded-lg border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-100 hover:bg-white/15"
                    >
                      В Ангар к танку
                    </button>
                  )}
                </div>
              )}

              {cosmeticDrop && (
                <div
                  className="mb-4 flex items-center gap-3.5 rounded-xl border p-3.5"
                  style={{
                    backgroundColor: cosmeticMeta?.bg,
                    borderColor: cosmeticMeta?.border,
                  }}
                >
                  <div className="flex h-16 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-black/40">
                    {cosmeticDrop.cosmetic.image ? (
                      <img
                        src={cosmeticDrop.cosmetic.image}
                        alt={cosmeticDrop.cosmetic.name}
                        className={`h-full w-full ${
                          cosmeticDrop.cosmetic.kind === "avatar"
                            ? "rounded-full object-cover p-1"
                            : "object-cover"
                        }`}
                      />
                    ) : (
                      <div
                        className="h-full w-full bg-cover bg-center"
                        style={{
                          backgroundImage: cosmeticDrop.cosmetic.gradient,
                        }}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: cosmeticMeta?.color }}
                    >
                      {cosmeticDrop.cosmetic.kind === "avatar"
                        ? "Аватар командира"
                        : cosmeticDrop.cosmetic.kind === "hangar"
                          ? "Фон ангара"
                          : "Фон профиля"}{" "}
                      • {cosmeticMeta?.label}
                    </div>
                    <div className="truncate text-lg font-black text-white">
                      {cosmeticDrop.cosmetic.name}
                    </div>
                    <div className="text-xs font-semibold text-emerald-200">
                      {cosmeticDrop.isDuplicate
                        ? `Уже открыт — компенсация +${cosmeticDrop.compensationGold.toLocaleString("ru-RU")} золота`
                        : "Открыт навсегда! Доступен в «Игровые фоны и аватары»"}
                    </div>
                  </div>
                </div>
              )}

              {rewardTiles.length > 0 && (
                <div
                  className={`grid gap-2.5 ${
                    rewardTiles.length === 1
                      ? "grid-cols-1"
                      : rewardTiles.length === 2
                        ? "grid-cols-2"
                        : rewardTiles.length === 3
                          ? "grid-cols-3"
                          : "grid-cols-2 sm:grid-cols-4"
                  }`}
                >
                  {rewardTiles.map((tile) => (
                    <div
                      key={tile.key}
                      className={`rounded-lg border p-2.5 text-center ${tile.cls}`}
                    >
                      <div className="text-[11px] font-bold uppercase text-slate-300/85">
                        {tile.label}
                      </div>
                      <div className={`mt-0.5 truncate text-lg font-black ${tile.valCls}`}>
                        {tile.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {current.certificate && (
                <div className="mt-3 flex items-center justify-center gap-2 rounded-lg border border-teal-300/40 bg-teal-400/10 px-3 py-2 text-center text-xs font-bold text-teal-100">
                  <Ticket className="h-4 w-4" />
                  Выпал Мистический сертификат ×1 (доступен на Складе)!
                </div>
              )}

              {current.charmTriggered && (
                <div className="mt-3 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-center text-xs font-bold text-amber-200">
                  ✦ {current.charmTriggered}
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
            {revealed &&
              !hasNext &&
              current.bonusContainer &&
              onOpenBonusContainer && (
                <button
                  onClick={() =>
                    onOpenBonusContainer(current.bonusContainer!.id)
                  }
                  className="flex items-center gap-1.5 rounded-lg border border-purple-400/50 bg-purple-500/20 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-purple-100 hover:bg-purple-500/30"
                >
                  <PackageOpen className="h-4 w-4" />
                  Открыть {current.bonusContainer.name} сейчас!
                </button>
              )}
            {revealed && !hasNext && onOpenAnother && (
              <button
                onClick={() => onOpenAnother(current.containerId)}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:bg-white/10"
              >
                <RotateCcw className="h-4 w-4" />
                Ещё один
              </button>
            )}
            {hasNext ? (
              <button
                disabled={!revealed}
                onClick={() => {
                  sfx.playClick();
                  setIndex((i) => i + 1);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow hover:brightness-110 disabled:opacity-40"
              >
                Следующий ({index + 2}/{outcomes.length})
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                disabled={!revealed}
                onClick={() => {
                  sfx.playClick();
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#e8831f] to-[#c2620c] px-6 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow hover:brightness-110 disabled:opacity-40"
              >
                <Check className="h-4 w-4" />
                Забрать
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
