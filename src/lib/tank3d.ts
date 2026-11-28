import * as THREE from "three";
import { TankDef } from "@/data/tanks";

export interface TankMeshRig {
  root: THREE.Group;
  hull: THREE.Group;
  turret: THREE.Group;
  gunPivot: THREE.Group;
  barrel: THREE.Mesh;
  barrelRestZ: number;
  muzzlePoint: THREE.Object3D;
  armorMeshes: THREE.Mesh[];
}

export function buildTank3D(tank: TankDef, teamAccent?: string): TankMeshRig {
  const root = new THREE.Group();
  const hull = new THREE.Group();
  const turret = new THREE.Group();
  const gunPivot = new THREE.Group();

  const baseColor = new THREE.Color(tank.stats.hullColor || "#4e593e");
  const darkMetal = new THREE.Color("#1f242b");
  const trackColor = new THREE.Color("#181a1d");
  const accentCol = new THREE.Color(
    teamAccent ||
      tank.stats.accentColor ||
      (tank.rarity === "collectible"
        ? "#29b6f6"
        : tank.rarity === "premium"
          ? "#ffb300"
          : "#8c96a3")
  );

  const hullMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.58,
    metalness: 0.35,
  });

  const turretMat = new THREE.MeshStandardMaterial({
    color: baseColor.clone().offsetHSL(0, 0, 0.03),
    roughness: 0.52,
    metalness: 0.42,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: darkMetal,
    roughness: 0.45,
    metalness: 0.72,
  });

  const trackMat = new THREE.MeshStandardMaterial({
    color: trackColor,
    roughness: 0.85,
    metalness: 0.25,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentCol,
    roughness: 0.35,
    metalness: 0.65,
    emissive: teamAccent ? accentCol : new THREE.Color(0x000000),
    emissiveIntensity: teamAccent ? 0.22 : 0,
  });

  // Proportions scaled to tank class
  const isHeavy = tank.tankClass === "HT";
  const isLight = tank.tankClass === "LT";
  const isTD = tank.tankClass === "TD";

  const hullW = isHeavy ? 2.55 : isLight ? 1.95 : 2.25;
  const hullH = isHeavy ? 0.85 : isLight ? 0.65 : 0.75;
  const hullL = tank.donationOnly ? 4.9 : tank.id === "tog-2" ? 6.4 : isHeavy ? 4.8 : isLight ? 3.8 : 4.4;

  // Tracks left & right
  const trackW = isHeavy ? 0.48 : 0.38;
  const trackH = isHeavy ? 0.72 : 0.6;
  const trackGeo = new THREE.BoxGeometry(trackW, trackH, hullL * 0.96);

  [-1, 1].forEach((side) => {
    const x = side * (hullW / 2 - trackW / 2 + 0.08);
    const track = new THREE.Mesh(trackGeo, trackMat);
    track.position.set(x, trackH / 2, 0);
    track.castShadow = true;
    track.receiveShadow = true;
    hull.add(track);

    // Road wheels
    const wheelCount = tank.id === "tog-2" ? 9 : 6;
    const wheelGeo = new THREE.CylinderGeometry(
      trackH * 0.42,
      trackH * 0.42,
      trackW + 0.04,
      12
    );
    wheelGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < wheelCount; i++) {
      const z =
        -hullL * 0.4 + (i / (wheelCount - 1)) * (hullL * 0.8);
      const wheel = new THREE.Mesh(wheelGeo, metalMat);
      wheel.position.set(x, trackH * 0.44, z);
      hull.add(wheel);
    }

    // Side skirts
    const skirtGeo = new THREE.BoxGeometry(0.1, trackH * 0.42, hullL * 0.92);
    const skirt = new THREE.Mesh(skirtGeo, hullMat);
    skirt.position.set(x + side * (trackW * 0.48), trackH * 0.75, 0);
    skirt.castShadow = true;
    hull.add(skirt);
  });

  // Main hull body
  const mainHullGeo = new THREE.BoxGeometry(hullW - trackW * 1.4, hullH, hullL * 0.86);
  const mainHull = new THREE.Mesh(mainHullGeo, hullMat);
  mainHull.position.set(0, trackH * 0.55 + hullH / 2, -0.05);
  mainHull.castShadow = true;
  mainHull.receiveShadow = true;
  hull.add(mainHull);

  // Upper glacis sloped plate (front is +Z)
  const glacisGeo = new THREE.BoxGeometry(hullW - trackW * 1.4, hullH * 0.52, 1.05);
  const glacis = new THREE.Mesh(glacisGeo, hullMat);
  glacis.position.set(0, trackH * 0.52 + hullH * 0.42, hullL * 0.41);
  glacis.rotation.x = 0.48;
  glacis.castShadow = true;
  hull.add(glacis);

  // Engine deck & exhaust pipes at rear (-Z)
  const deckGeo = new THREE.BoxGeometry(hullW * 0.6, 0.14, hullL * 0.28);
  const deck = new THREE.Mesh(deckGeo, metalMat);
  deck.position.set(0, trackH * 0.55 + hullH + 0.04, -hullL * 0.28);
  hull.add(deck);

  // Front accent trim / headlights
  const trimGeo = new THREE.BoxGeometry(hullW * 0.52, 0.08, 0.12);
  const trim = new THREE.Mesh(trimGeo, accentMat);
  trim.position.set(0, trackH * 0.65 + hullH * 0.25, hullL * 0.48);
  hull.add(trim);

  // Turret placement
  const turretY = trackH * 0.55 + hullH;
  const isRearTurret =
    tank.id === "vk-90-01-p" ||
    tank.id === "fv215b-183" ||
    tank.id === "grille-15";
  const turretZ = isRearTurret ? -hullL * 0.14 : isTD ? -0.15 : 0.16;
  turret.position.set(0, turretY, turretZ);

  const style = tank.stats.turretStyle;
  const barrelLen = tank.id === "erich-konzept-1" ? 4.45 : tank.id === "projet-murat" ? 3.65 : isTD ? 3.8 : isHeavy ? 3.2 : 2.7;
  let barrelRadius = tank.stats.alpha >= 550 ? 0.14 : tank.stats.alpha >= 380 ? 0.1 : 0.08;
  let gunY = 0.42;
  let gunZ = 0.8;

  if (style === "dome") {
    const domeGeo = new THREE.SphereGeometry(
      isHeavy ? 1.05 : 0.9,
      18,
      12,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.58
    );
    domeGeo.scale(1.0, 0.74, 1.24);
    const dome = new THREE.Mesh(domeGeo, turretMat);
    dome.position.set(0, 0.05, 0);
    dome.castShadow = true;
    turret.add(dome);
    gunY = 0.36;
    gunZ = 0.95;
  } else if (style === "box") {
    const tw = isHeavy ? 1.7 : 1.35;
    const th = isHeavy ? 0.92 : 0.72;
    const tl = isHeavy ? 2.1 : 1.75;
    const boxGeo = new THREE.BoxGeometry(tw, th, tl);
    const box = new THREE.Mesh(boxGeo, turretMat);
    box.position.set(0, th / 2, -0.1);
    box.castShadow = true;
    turret.add(box);
    gunY = th * 0.52;
    gunZ = tl * 0.44;
  } else if (style === "tall") {
    const tallGeo = new THREE.BoxGeometry(1.45, 1.15, 1.85);
    const tall = new THREE.Mesh(tallGeo, turretMat);
    tall.position.set(0, 0.58, -0.05);
    tall.castShadow = true;
    turret.add(tall);
    if (tank.id === "smasher") {
      // Iconic Smasher spikes on roof
      const spikeGeo = new THREE.ConeGeometry(0.08, 0.32, 6);
      for (let i = -2; i <= 2; i++) {
        const sL = new THREE.Mesh(spikeGeo, accentMat);
        sL.position.set(-0.62, 1.25, i * 0.34);
        const sR = new THREE.Mesh(spikeGeo, accentMat);
        sR.position.set(0.62, 1.25, i * 0.34);
        turret.add(sL, sR);
      }
    }
    gunY = 0.62;
    gunZ = 0.85;
  } else if (style === "spiked") {
    const spGeo = new THREE.CylinderGeometry(0.82, 1.05, 0.82, 8);
    spGeo.scale(1.0, 1.0, 1.28);
    const sp = new THREE.Mesh(spGeo, turretMat);
    sp.position.set(0, 0.42, 0);
    sp.castShadow = true;
    turret.add(sp);
    // Side armor fins
    const finGeo = new THREE.BoxGeometry(0.14, 0.5, 1.35);
    [-1, 1].forEach((side) => {
      const fin = new THREE.Mesh(finGeo, accentMat);
      fin.position.set(side * 0.92, 0.42, -0.05);
      turret.add(fin);
    });
    gunY = 0.42;
    gunZ = 0.85;
  } else if (style === "casemate") {
    // Fixed superstructure TD style
    const cmGeo = new THREE.CylinderGeometry(0.92, 1.18, 0.82, 4);
    cmGeo.rotateY(Math.PI / 4);
    cmGeo.scale(1.05, 1.0, 1.4);
    const cm = new THREE.Mesh(cmGeo, turretMat);
    cm.position.set(0, 0.4, -0.1);
    cm.castShadow = true;
    turret.add(cm);
    gunY = 0.45;
    gunZ = 0.85;
  } else if (style === "oscillating") {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.85, 0.3, 12),
      metalMat
    );
    collar.position.set(0, 0.15, 0);
    turret.add(collar);
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.56, 2.05),
      turretMat
    );
    upper.position.set(0, 0.55, -0.15);
    upper.castShadow = true;
    turret.add(upper);
    gunY = 0.55;
    gunZ = 0.85;
  } else {
    // Sloped wedge turret
    const wGeo = new THREE.CylinderGeometry(0.75, 1.05, 0.78, tank.id === "erich-konzept-1" ? 14 : 6);
    wGeo.scale(0.95, 1.0, 1.35);
    const w = new THREE.Mesh(wGeo, turretMat);
    w.position.set(0, 0.38, -0.05);
    w.castShadow = true;
    turret.add(w);
    gunY = 0.4;
    gunZ = 0.85;
  }

  // Silhouette details based on the two collector renders.
  if (tank.id === "projet-murat") {
    for (const side of [-1, 1]) {
      const split = new THREE.Mesh(new THREE.BoxGeometry(trackW + 0.08, trackH * 0.65, 0.15), metalMat);
      split.position.set(side * (hullW / 2 - trackW / 2 + 0.08), trackH * 0.42, -0.95);
      hull.add(split);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 2.03), turretMat);
      skirt.position.set(side * 0.73, 0.5, -0.12);
      turret.add(skirt);
    }
  } else if (tank.id === "erich-konzept-1") {
    const stowage = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.45, 0.52), metalMat);
    stowage.position.set(0, 0.47, -1.12); turret.add(stowage);
    for (const side of [-1, 1]) {
      const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.019, 1.55, 5), metalMat);
      aerial.position.set(side * 0.55, 1.45, -0.72); turret.add(aerial);
      const bin = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.43, 0.74), turretMat);
      bin.position.set(side * 0.91, 0.38, -0.33); turret.add(bin);
    }
  }

  // Commander cupola
  const cupola = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.22, 10),
    metalMat
  );
  cupola.position.set(-0.32, style === "tall" ? 1.24 : 0.86, -0.25);
  turret.add(cupola);

  // Mantlet
  const mantlet = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.44, 0.38),
    metalMat
  );
  mantlet.position.set(0, gunY, gunZ);
  turret.add(mantlet);

  // Gun pivot & Barrel
  gunPivot.position.set(0, gunY, gunZ);
  const barrelGeo = new THREE.CylinderGeometry(
    barrelRadius * 0.85,
    barrelRadius,
    barrelLen,
    12
  );
  barrelGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, turretMat);
  barrel.position.set(0, 0, barrelLen / 2);
  barrel.castShadow = true;
  gunPivot.add(barrel);

  // Twin/Triple barrels for Helsing / Annihilator!
  if (tank.id === "annihilator") {
    [-0.16, 0.16].forEach((offset) => {
      const bExtra = new THREE.Mesh(barrelGeo, turretMat);
      bExtra.position.set(offset, 0, barrelLen / 2);
      gunPivot.add(bExtra);
    });
  } else if (tank.id === "helsing") {
    barrel.position.x = -0.11;
    const b2 = new THREE.Mesh(barrelGeo, turretMat);
    b2.position.set(0.11, 0, barrelLen / 2);
    gunPivot.add(b2);
  }

  // Muzzle brake
  const muzzleGeo = new THREE.BoxGeometry(
    barrelRadius * 2.4,
    barrelRadius * 2.2,
    0.26
  );
  const muzzle = new THREE.Mesh(muzzleGeo, metalMat);
  muzzle.position.set(0, 0, barrelLen);
  gunPivot.add(muzzle);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0, barrelLen + 0.2);
  gunPivot.add(muzzlePoint);

  // Only hull/turret surfaces are damageable; do not use the barrel as armour.
  const armorMeshes: THREE.Mesh[] = [];
  for (const [group, part] of [[hull, "hull"], [turret, "turret"]] as const) {
    group.traverse((obj) => { if (obj instanceof THREE.Mesh) { obj.userData.armorPart = part; armorMeshes.push(obj); } });
  }
  turret.add(gunPivot);
  root.add(hull);
  root.add(turret);
  // Yaw first, then pitch/roll so tanks tilt correctly on hills
  root.rotation.order = "YXZ";

  return {
    root,
    hull,
    turret,
    gunPivot,
    barrel,
    barrelRestZ: barrelLen / 2,
    armorMeshes,
    muzzlePoint,
  };
}
