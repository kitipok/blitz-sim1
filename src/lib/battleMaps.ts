import * as THREE from "three";

export type BattleMapId = "middleburg" | "fort" | "port" | "mines" | "winter" | "harbor" | "terraces";

export const BATTLE_MAPS: {
  id: BattleMapId;
  name: string;
  description: string;
}[] = [
  {
    id: "middleburg",
    name: "Миддлбург",
    description: "Европейский городок: дома, церковь, изгороди, холмы и пруд",
  },
  {
    id: "fort",
    name: "Форт Отчаяния",
    description: "Пустынная крепость с башнями, дюны, скалы, руины и оазис",
  },
  {
    id: "port",
    name: "Порт",
    description: "Промзона: ряды контейнеров, склады, краны и гавань",
  },
  {
    id: "mines",
    name: "Рудники",
    description: "Центральный холм, шахта, озеро, скалы и ельник",
  },
  { id: "harbor", name: "Янтарный маяк", description: "Скалистое побережье, маяк и причалы в лучах закатного солнца" },
  { id: "terraces", name: "Нефритовые террасы", description: "Зелёная долина с пагодой, террасами и рощами цветущих деревьев" },
  {
    id: "winter",
    name: "Зимняя Малиновка",
    description: "Заснеженная деревня, замёрзшее озеро, мельница и ели",
  },
];

export interface SolidBox {
  kind: "box";
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  baseY: number;
  blocksShells: boolean;
  blocksMove: boolean;
  /** Exact visible mesh dimensions and angle for movement collision. */
  rotationY?: number;
  localWidth?: number;
  localDepth?: number;
}

export interface SolidCircle {
  kind: "circle";
  x: number;
  z: number;
  r: number;
  h: number;
  baseY: number;
  blocksShells: boolean;
  blocksMove: boolean;
}

export type Solid = SolidBox | SolidCircle;

export interface WaterZone {
  x: number;
  z: number;
  r: number;
  walkable: boolean;
  surfaceY: number;
}

export interface BuiltMap {
  id: BattleMapId;
  name: string;
  arenaRadius: number;
  heightAt: (x: number, z: number) => number;
  solids: Solid[];
  waters: WaterZone[];
  minimap: HTMLCanvasElement;
  dispose: () => void;
}

interface Bump {
  x: number;
  z: number;
  r: number;
  h: number;
}

interface Lake {
  x: number;
  z: number;
  r: number;
  depth: number;
  walkable?: boolean;
  surfaceY: number;
}

interface Road {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  w: number;
}

interface Crater {
  x: number;
  z: number;
  r: number;
}

interface Palette {
  low: string;
  mid: string;
  high: string;
  road: string;
  noise: number;
}

interface MapSpec {
  id: BattleMapId;
  name: string;
  sky: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  sun: { color: string; intensity: number; pos: [number, number, number] };
  hemi: { sky: string; ground: string; intensity: number };
  ripple: { amp: number; freq: number };
  bumps: Bump[];
  plateau?: number;
  flattenCenter: boolean;
  lakes: Lake[];
  roads: Road[];
  craters: Crater[];
  palette: Palette;
  waterColor: string;
  waterOpacity: number;
  skyline: { color: string; kind: "hills" | "mesa" | "peaks" | "industrial" };
  border: string;
  populate: (ctx: Ctx) => void;
}

interface Ctx {
  scene: THREE.Scene;
  heightAt: (x: number, z: number) => number;
  solids: Solid[];
  waters: WaterZone[];
  disposables: { dispose: () => void }[];
  mat: (
    color: string,
    opts?: Partial<THREE.MeshStandardMaterialParameters>
  ) => THREE.MeshStandardMaterial;
  geo: <T extends THREE.BufferGeometry>(key: string, make: () => T) => T;
  isFree: (x: number, z: number, r: number) => boolean;
  rnd: () => number;
}

const ARENA_RADIUS = 56;

// ---------- small math helpers ----------
function hash2(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function distToSegment(px: number, pz: number, r: Road): number {
  const dx = r.x2 - r.x1;
  const dz = r.z2 - r.z1;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((px - r.x1) * dx + (pz - r.z1) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = r.x1 + dx * t;
  const cz = r.z1 + dz * t;
  return Math.hypot(px - cx, pz - cz);
}

function makeSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeHeightFn(spec: MapSpec) {
  const { ripple, bumps, lakes, craters, flattenCenter, plateau } = spec;
  return (x: number, z: number): number => {
    let h =
      ripple.amp *
      (Math.sin(x * ripple.freq) * Math.cos(z * ripple.freq * 1.31) +
        0.5 * Math.sin((x - z) * ripple.freq * 0.63 + 1.7));
    for (const b of bumps) {
      const d2 = ((x - b.x) ** 2 + (z - b.z) ** 2) / (b.r * b.r);
      if (d2 < 5) h += b.h * Math.exp(-d2 * 2.0);
    }
    if (plateau !== undefined) h = Math.min(h, plateau);
    for (const c of craters) {
      const d2 = ((x - c.x) ** 2 + (z - c.z) ** 2) / (c.r * c.r);
      if (d2 < 2) h -= 0.55 * Math.exp(-d2 * 3);
    }
    if (flattenCenter) {
      const dc = Math.hypot(x, z);
      if (dc < 18) {
        const t = Math.min(1, (18 - dc) / 9);
        h *= 1 - t * 0.9;
      }
    }
    const az = Math.abs(z);
    if (az > 33) {
      const t = Math.min(1, (az - 33) / 7);
      h *= 1 - t;
    }
    for (const l of lakes) {
      const d = Math.hypot(x - l.x, z - l.z);
      const outer = l.r * 1.5;
      if (d < outer) {
        const t = Math.min(1, (outer - d) / (l.r * 0.9));
        const smooth = t * t * (3 - 2 * t);
        h -= l.depth * smooth;
        if (l.walkable) h = Math.max(h, l.surfaceY);
      }
    }
    return h;
  };
}

// ---------- generic builders ----------
function addBox(
  ctx: Ctx,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  opts: {
    ry?: number;
    solid?: boolean;
    sink?: number;
    yOffset?: number;
    shadow?: boolean;
    blocksShells?: boolean;
    blocksMove?: boolean;
    matOpts?: Partial<THREE.MeshStandardMaterialParameters>;
  } = {}
): THREE.Mesh {
  const baseY = ctx.heightAt(x, z) - (opts.sink ?? 0.3);
  const mesh = new THREE.Mesh(
    ctx.geo("box", () => new THREE.BoxGeometry(1, 1, 1)),
    ctx.mat(color, opts.matOpts)
  );
  mesh.scale.set(w, h, d);
  mesh.position.set(x, baseY + h / 2 + (opts.yOffset ?? 0), z);
  mesh.rotation.y = opts.ry ?? 0;
  mesh.castShadow = opts.shadow !== false;
  mesh.receiveShadow = true;
  ctx.scene.add(mesh);
  if (opts.solid !== false) {
    const rotated = Math.abs(Math.sin(opts.ry ?? 0)) > 0.7;
    ctx.solids.push({
      kind: "box",
      x,
      z,
      w: rotated ? d : w,
      d: rotated ? w : d,
      h: h + (opts.yOffset ?? 0),
      baseY,
      blocksShells: opts.blocksShells ?? h >= 2.2,
      blocksMove: opts.blocksMove ?? (opts.blocksShells ?? h >= 2.2),
      rotationY: opts.ry ?? 0,
      localWidth: w,
      localDepth: d,
    });
  }
  return mesh;
}

function addCylinder(
  ctx: Ctx,
  x: number,
  z: number,
  r: number,
  h: number,
  color: string,
  opts: {
    solid?: boolean;
    sink?: number;
    blocksShells?: boolean;
    blocksMove?: boolean;
    rTop?: number;
    segments?: number;
  } = {}
): THREE.Mesh {
  const baseY = ctx.heightAt(x, z) - (opts.sink ?? 0.3);
  const key = `cyl_${opts.rTop ?? 1}_${opts.segments ?? 14}`;
  const mesh = new THREE.Mesh(
    ctx.geo(
      key,
      () => new THREE.CylinderGeometry(opts.rTop ?? 1, 1, 1, opts.segments ?? 14)
    ),
    ctx.mat(color)
  );
  mesh.scale.set(r, h, r);
  mesh.position.set(x, baseY + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  ctx.scene.add(mesh);
  if (opts.solid !== false) {
    ctx.solids.push({
      kind: "circle",
      x,
      z,
      r,
      h,
      baseY,
      blocksShells: opts.blocksShells ?? h >= 2.2,
      blocksMove: opts.blocksMove ?? (opts.blocksShells ?? h >= 2.2),
    });
  }
  return mesh;
}

function addBuilding(
  ctx: Ctx,
  o: {
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    color: string;
    roofColor: string;
    roof: "gable" | "hip" | "flat";
    ry?: 0 | 1;
    windows?: boolean;
  }
) {
  const ry = o.ry ? Math.PI / 2 : 0;
  const body = addBox(ctx, o.x, o.z, o.w, o.h, o.d, o.color, {
    ry,
    sink: 0.45,
  });
  const baseY = body.position.y - o.h / 2;

  if (o.windows !== false) {
    const count = Math.max(1, Math.floor(o.w / 2.6));
    const winGeo = ctx.geo("box", () => new THREE.BoxGeometry(1, 1, 1));
    const winMat = ctx.mat("#12171d", { roughness: 0.4, metalness: 0.3 });
    for (let i = 0; i < count; i++) {
      const lx = -o.w / 2 + (i + 0.5) * (o.w / count);
      for (const side of [-1, 1]) {
        const pz = side * (o.d / 2 + 0.03);
        const wx = o.x + lx * Math.cos(ry) + pz * Math.sin(ry);
        const wz = o.z - lx * Math.sin(ry) + pz * Math.cos(ry);
        const wm = new THREE.Mesh(winGeo, winMat);
        wm.scale.set(1.1, 1.3, 0.1);
        wm.position.set(wx, baseY + o.h * 0.58, wz);
        wm.rotation.y = ry;
        ctx.scene.add(wm);
      }
    }
  }

  if (o.roof === "gable") {
    const roofH = Math.min(o.w, o.d) * 0.42;
    const shape = new THREE.Shape();
    shape.moveTo(-o.w / 2 - 0.45, 0);
    shape.lineTo(o.w / 2 + 0.45, 0);
    shape.lineTo(0, roofH);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: o.d + 0.9,
      bevelEnabled: false,
    });
    g.translate(0, 0, -(o.d + 0.9) / 2);
    ctx.disposables.push(g);
    const roof = new THREE.Mesh(g, ctx.mat(o.roofColor));
    roof.position.set(o.x, baseY + o.h - 0.02, o.z);
    roof.rotation.y = ry;
    roof.castShadow = true;
    ctx.scene.add(roof);
  } else if (o.roof === "hip") {
    const g = ctx.geo("pyr", () => {
      const c = new THREE.ConeGeometry(1, 1, 4, 1);
      c.rotateY(Math.PI / 4);
      return c;
    });
    const roofH = Math.min(o.w, o.d) * 0.5;
    const roof = new THREE.Mesh(g, ctx.mat(o.roofColor));
    roof.scale.set(o.w * 0.707 + 0.6, roofH, o.d * 0.707 + 0.6);
    roof.position.set(o.x, baseY + o.h + roofH / 2 - 0.02, o.z);
    roof.rotation.y = ry;
    roof.castShadow = true;
    ctx.scene.add(roof);
  } else {
    const slab = new THREE.Mesh(
      ctx.geo("box", () => new THREE.BoxGeometry(1, 1, 1)),
      ctx.mat(o.roofColor)
    );
    slab.scale.set(o.w + 0.4, 0.4, o.d + 0.4);
    slab.position.set(o.x, baseY + o.h + 0.18, o.z);
    slab.rotation.y = ry;
    slab.castShadow = true;
    ctx.scene.add(slab);
  }
}

function addRock(ctx: Ctx, x: number, z: number, r: number, color: string) {
  const g = ctx.geo("rock", () => new THREE.DodecahedronGeometry(1, 0));
  const m = new THREE.Mesh(
    g,
    ctx.mat(color, { roughness: 1, flatShading: true })
  );
  m.scale.set(
    r * (0.85 + ctx.rnd() * 0.3),
    r * (0.62 + ctx.rnd() * 0.2),
    r * (0.85 + ctx.rnd() * 0.3)
  );
  m.rotation.set(ctx.rnd() * 0.4, ctx.rnd() * Math.PI * 2, ctx.rnd() * 0.4);
  m.position.set(x, ctx.heightAt(x, z) + r * 0.22, z);
  m.castShadow = true;
  m.receiveShadow = true;
  ctx.scene.add(m);
  if (r >= 1.6) {
    ctx.solids.push({
      kind: "circle",
      x,
      z,
      r: r * 0.78,
      h: r * 1.1,
      baseY: ctx.heightAt(x, z),
      blocksShells: true,
      blocksMove: true,
    });
  }
}

function addPine(
  ctx: Ctx,
  x: number,
  z: number,
  s = 1,
  color = "#2f4f33",
  snow = false
) {
  const y = ctx.heightAt(x, z) - 0.1;
  const trunk = new THREE.Mesh(
    ctx.geo("trunk", () => new THREE.CylinderGeometry(0.16, 0.26, 1, 6)),
    ctx.mat("#4a3626")
  );
  trunk.scale.set(s, 1.8 * s, s);
  trunk.position.set(x, y + 0.9 * s, z);
  ctx.scene.add(trunk);
  const coneGeo = ctx.geo("cone", () => new THREE.ConeGeometry(1, 1, 7));
  const foliage = ctx.mat(color, { roughness: 0.95, flatShading: true });
  const layers: [number, number, number][] = [
    [1.75, 2.1, 2.3],
    [1.4, 1.8, 3.5],
    [1.0, 1.5, 4.55],
  ];
  for (const [rr, hh, yy] of layers) {
    const c = new THREE.Mesh(coneGeo, foliage);
    c.scale.set(rr * s, hh * s, rr * s);
    c.position.set(x, y + yy * s, z);
    c.castShadow = true;
    ctx.scene.add(c);
  }
  if (snow) {
    const cap = new THREE.Mesh(
      coneGeo,
      ctx.mat("#e6ecef", { roughness: 1, flatShading: true })
    );
    cap.scale.set(0.75 * s, 1.0 * s, 0.75 * s);
    cap.position.set(x, y + 5.0 * s, z);
    ctx.scene.add(cap);
  }
}

function addLeafyTree(ctx: Ctx, x: number, z: number, s = 1, color = "#4b6b3a") {
  const y = ctx.heightAt(x, z) - 0.1;
  const trunk = new THREE.Mesh(
    ctx.geo("trunk", () => new THREE.CylinderGeometry(0.16, 0.26, 1, 6)),
    ctx.mat("#5a4030")
  );
  trunk.scale.set(1.1 * s, 2.4 * s, 1.1 * s);
  trunk.position.set(x, y + 1.2 * s, z);
  ctx.scene.add(trunk);
  const g = ctx.geo("ico", () => new THREE.IcosahedronGeometry(1, 1));
  const m = ctx.mat(color, { roughness: 0.95, flatShading: true });
  const a = new THREE.Mesh(g, m);
  a.scale.set(2.0 * s, 1.7 * s, 2.0 * s);
  a.position.set(x, y + 3.4 * s, z);
  a.castShadow = true;
  ctx.scene.add(a);
  const b = new THREE.Mesh(g, m);
  b.scale.set(1.3 * s, 1.1 * s, 1.3 * s);
  b.position.set(x + 0.9 * s, y + 4.1 * s, z - 0.5 * s);
  ctx.scene.add(b);
}

function addPalm(ctx: Ctx, x: number, z: number, s = 1) {
  const y = ctx.heightAt(x, z) - 0.1;
  const trunk = new THREE.Mesh(
    ctx.geo("trunk", () => new THREE.CylinderGeometry(0.16, 0.26, 1, 6)),
    ctx.mat("#7a5a3a")
  );
  trunk.scale.set(1.2 * s, 5.2 * s, 1.2 * s);
  trunk.position.set(x, y + 2.6 * s, z);
  trunk.rotation.z = (ctx.rnd() - 0.5) * 0.2;
  ctx.scene.add(trunk);
  const frondGeo = ctx.geo("cone", () => new THREE.ConeGeometry(1, 1, 7));
  const frondMat = ctx.mat("#3f7a3a", { roughness: 0.9, flatShading: true });
  for (let i = 0; i < 6; i++) {
    const group = new THREE.Group();
    group.position.set(x, y + 5.2 * s, z);
    group.rotation.y = (i / 6) * Math.PI * 2 + ctx.rnd() * 0.3;
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.scale.set(0.45 * s, 2.6 * s, 0.1 * s);
    frond.position.set(1.15 * s, -0.15 * s, 0);
    frond.rotation.z = -1.25;
    group.add(frond);
    ctx.scene.add(group);
  }
}

function addWater(ctx: Ctx, lake: Lake, color: string, opacity: number) {
  const g = new THREE.CircleGeometry(lake.r * 1.5, 40);
  g.rotateX(-Math.PI / 2);
  ctx.disposables.push(g);
  const m = new THREE.Mesh(
    g,
    ctx.mat(color, {
      transparent: opacity < 1,
      opacity,
      roughness: 0.18,
      metalness: 0.45,
    })
  );
  m.position.set(lake.x, lake.surfaceY, lake.z);
  m.receiveShadow = true;
  ctx.scene.add(m);
  ctx.waters.push({
    x: lake.x,
    z: lake.z,
    r: lake.r * 1.2,
    walkable: Boolean(lake.walkable),
    surfaceY: lake.surfaceY,
  });
}

function addSkyline(
  ctx: Ctx,
  color: string,
  kind: "hills" | "mesa" | "peaks" | "industrial"
) {
  const mat = ctx.mat(color, { roughness: 1, flatShading: true });
  const count = 16;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + ctx.rnd() * 0.3;
    const dist = 150 + ctx.rnd() * 45;
    let mesh: THREE.Mesh;
    if (kind === "mesa") {
      mesh = new THREE.Mesh(
        ctx.geo("mesa", () => new THREE.CylinderGeometry(0.55, 1, 1, 7)),
        mat
      );
      mesh.scale.set(38 + ctx.rnd() * 25, 16 + ctx.rnd() * 14, 38 + ctx.rnd() * 25);
    } else if (kind === "industrial") {
      mesh = new THREE.Mesh(
        ctx.geo("box", () => new THREE.BoxGeometry(1, 1, 1)),
        mat
      );
      mesh.scale.set(14 + ctx.rnd() * 20, 18 + ctx.rnd() * 30, 14 + ctx.rnd() * 20);
    } else {
      mesh = new THREE.Mesh(
        ctx.geo("cone", () => new THREE.ConeGeometry(1, 1, 7)),
        mat
      );
      const hh = kind === "peaks" ? 40 + ctx.rnd() * 40 : 18 + ctx.rnd() * 16;
      mesh.scale.set(45 + ctx.rnd() * 30, hh, 45 + ctx.rnd() * 30);
    }
    mesh.position.set(
      Math.cos(ang) * dist,
      mesh.scale.y / 2 - 6,
      Math.sin(ang) * dist
    );
    ctx.scene.add(mesh);
  }
}

function addBorder(ctx: Ctx, color: string) {
  const r = ARENA_RADIUS + 1.6;
  const len = ARENA_RADIUS * 2 + 6;
  const mat = ctx.mat(color, { roughness: 0.9 });
  const g = ctx.geo("box", () => new THREE.BoxGeometry(1, 1, 1));
  const walls: [number, number, number, number][] = [
    [0, -r, len, 3],
    [0, r, len, 3],
    [-r, 0, 3, len],
    [r, 0, 3, len],
  ];
  for (const [x, z, w, d] of walls) {
    const m = new THREE.Mesh(g, mat);
    m.scale.set(w, 2.6, d);
    m.position.set(x, 1.0, z);
    m.receiveShadow = true;
    ctx.scene.add(m);
  }
}

function addFence(
  ctx: Ctx,
  x: number,
  z: number,
  len: number,
  ry: number,
  color = "#5a4530"
) {
  addBox(ctx, x, z, len, 1.05, 0.12, color, { solid: false, sink: 0.1 });
  const posts = Math.max(2, Math.floor(len / 2.5));
  for (let i = 0; i < posts; i++) {
    const t = -len / 2 + (i + 0.5) * (len / posts);
    const px = x + t * Math.cos(ry);
    const pz = z - t * Math.sin(ry);
    addBox(ctx, px, pz, 0.22, 1.3, 0.22, color, { solid: false, sink: 0.1 });
  }
}

function addBarrelCluster(ctx: Ctx, x: number, z: number, colors: string[]) {
  const n = 3 + Math.floor(ctx.rnd() * 3);
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const bx = x + Math.cos(ang) * 0.6;
    const bz = z + Math.sin(ang) * 0.6;
    addCylinder(ctx, bx, bz, 0.42, 1.1, colors[i % colors.length], {
      solid: false,
      sink: 0.05,
      segments: 10,
    });
  }
  ctx.solids.push({
    kind: "circle",
    x,
    z,
    r: 1.15,
    h: 1.1,
    baseY: ctx.heightAt(x, z),
    blocksShells: false,
    blocksMove: false,
  });
}

function addContainerStack(
  ctx: Ctx,
  x: number,
  z: number,
  ry: number,
  colors: string[],
  levels: number
) {
  const baseY = ctx.heightAt(x, z) - 0.15;
  const g = ctx.geo("box", () => new THREE.BoxGeometry(1, 1, 1));
  for (let lvl = 0; lvl < levels; lvl++) {
    const m = new THREE.Mesh(
      g,
      ctx.mat(colors[Math.abs(lvl + Math.floor(x + z)) % colors.length], {
        roughness: 0.6,
        metalness: 0.45,
      })
    );
    m.scale.set(6.1, 2.6, 2.44);
    m.position.set(x, baseY + 1.3 + lvl * 2.6, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    ctx.scene.add(m);
  }
  const rotated = Math.abs(Math.sin(ry)) > 0.7;
  ctx.solids.push({
    kind: "box",
    x,
    z,
    w: rotated ? 2.44 : 6.1,
    d: rotated ? 6.1 : 2.44,
    h: 2.6 * levels,
    baseY,
    blocksShells: true,
    blocksMove: true,
    rotationY: ry,
    localWidth: 6.1,
    localDepth: 2.44,
  });
}

function addCrane(ctx: Ctx, x: number, z: number, color: string) {
  const legPositions: [number, number][] = [
    [-5, -3],
    [5, -3],
    [-5, 3],
    [5, 3],
  ];
  for (const [lx, lz] of legPositions) {
    addBox(ctx, x + lx, z + lz, 1.2, 14, 1.2, color, {
      sink: 0.2,
      blocksShells: true,
      matOpts: { metalness: 0.5, roughness: 0.55 },
    });
  }
  const baseY = ctx.heightAt(x, z);
  const g = ctx.geo("box", () => new THREE.BoxGeometry(1, 1, 1));
  const mat = ctx.mat(color, { metalness: 0.5, roughness: 0.55 });
  const beam = new THREE.Mesh(g, mat);
  beam.scale.set(16, 1.6, 1.4);
  beam.position.set(x, baseY + 14.4, z);
  beam.castShadow = true;
  ctx.scene.add(beam);
  const beam2 = beam.clone();
  beam2.position.z = z - 2.6;
  ctx.scene.add(beam2);
  const cab = new THREE.Mesh(g, ctx.mat("#2b3138"));
  cab.scale.set(3, 2.4, 2.8);
  cab.position.set(x + 4, baseY + 16.2, z - 1.3);
  ctx.scene.add(cab);
}

function addRuins(ctx: Ctx, x: number, z: number, color: string, ry: number) {
  addBox(ctx, x, z - 4, 9, 2.6, 0.9, color, { ry, blocksShells: true, sink: 0.4 });
  addBox(ctx, x - 4, z, 0.9, 3.2, 7, color, { ry, blocksShells: true, sink: 0.4 });
  addBox(ctx, x + 3.5, z + 1.5, 3.5, 1.4, 0.9, color, {
    ry,
    blocksShells: false,
    sink: 0.4,
  });
  addCylinder(ctx, x + 4, z - 1, 0.55, 4.2, color, {
    blocksShells: true,
    sink: 0.3,
    segments: 8,
  });
  addCylinder(ctx, x + 1, z + 4, 0.55, 2.4, color, {
    blocksShells: true,
    sink: 0.3,
    segments: 8,
  });
}

function scatterTrees(
  ctx: Ctx,
  count: number,
  kind: "pine" | "leafy" | "mixed" | "snowpine",
  minRadius: number
) {
  let placed = 0;
  let attempts = 0;
  while (placed < count && attempts < count * 25) {
    attempts++;
    const x = (ctx.rnd() - 0.5) * 2 * (ARENA_RADIUS - 3);
    const z = (ctx.rnd() - 0.5) * 2 * (ARENA_RADIUS - 6);
    if (Math.hypot(x, z) < minRadius) continue;
    if (Math.abs(z) > 48) continue;
    if (!ctx.isFree(x, z, 2.2)) continue;
    const s = 0.8 + ctx.rnd() * 0.5;
    if (kind === "pine") addPine(ctx, x, z, s);
    else if (kind === "snowpine") addPine(ctx, x, z, s, "#2c4436", true);
    else if (kind === "leafy") addLeafyTree(ctx, x, z, s);
    else if (ctx.rnd() < 0.5) addPine(ctx, x, z, s);
    else addLeafyTree(ctx, x, z, s);
    placed++;
  }
}

function scatterRocks(
  ctx: Ctx,
  count: number,
  color: string,
  minRadius: number,
  sizeRange: [number, number]
) {
  let placed = 0;
  let attempts = 0;
  while (placed < count && attempts < count * 25) {
    attempts++;
    const x = (ctx.rnd() - 0.5) * 2 * (ARENA_RADIUS - 4);
    const z = (ctx.rnd() - 0.5) * 2 * 32;
    if (Math.hypot(x, z) < minRadius) continue;
    const r = sizeRange[0] + ctx.rnd() * (sizeRange[1] - sizeRange[0]);
    if (!ctx.isFree(x, z, r + 1.5)) continue;
    addRock(ctx, x, z, r, color);
    placed++;
  }
}

// ---------- MAP SPECS ----------
const SPECS: Record<BattleMapId, MapSpec> = {
  harbor: {
    id: "harbor", name: "Янтарный маяк", sky: "#b1a38e", fog: "#bba78d", fogNear: 62, fogFar: 178,
    sun: { color: "#ffe1b4", intensity: 2, pos: [-54, 40, -25] }, hemi: { sky: "#d8e4e8", ground: "#55534b", intensity: 0.85 },
    ripple: { amp: 0.8, freq: 0.075 }, bumps: [{ x:-33,z:0,r:14,h:4.6 },{ x:24,z:20,r:12,h:2.8 },{ x:21,z:-19,r:12,h:2.9 }],
    flattenCenter: true, lakes: [{x:-61,z:2,r:23,depth:3,surfaceY:-0.7}],
    roads: [{x1:0,z1:-54,x2:3,z2:54,w:5},{x1:28,z1:-42,x2:32,z2:42,w:4},{x1:-36,z1:-18,x2:35,z2:14,w:4}], craters:[],
    palette:{low:"#677362",mid:"#8a8869",high:"#9e997e",road:"#a39076",noise:0.045}, waterColor:"#3e7883",waterOpacity:0.88,skyline:{kind:"hills",color:"#757e79"},border:"#777a71",
    populate: (ctx) => {
      const x=-32, z=2, base=ctx.heightAt(x,z);
      addCylinder(ctx,x,z,2.45,12.4,"#e3dfcf",{rTop:0.62,sink:0.2});
      for(const [y,r,h,c] of [[4.4,2.14,1.2,"#a74131"],[9,1.77,1.3,"#a74131"],[12.4,2.3,0.45,"#354951"],[13.35,1.5,1.6,"#efb461"],[14.5,1.95,0.6,"#9c4031"]] as const){
        const m=new THREE.Mesh(ctx.geo("harbor-cyl",()=>new THREE.CylinderGeometry(1,1,1,18)),ctx.mat(c));m.scale.set(r,h,r);m.position.set(x,base+y,z);m.castShadow=true;ctx.scene.add(m);
      }
      for(const [bx,bz] of [[-12,-24],[14,22],[23,-10],[30,8],[-19,20]]) addBuilding(ctx,{x:bx,z:bz,w:6.2,d:7.6,h:3.2,color:"#b7ac93",roofColor:"#785044",roof:"gable"});
      addBox(ctx,-40,-16,12,0.4,3,"#75614c",{solid:false,sink:-0.2});
      addBox(ctx,-40,18,11,0.4,3,"#75614c",{solid:false,sink:-0.2});
      for(const [rx,rz,r] of [[-20,-4,2.6],[-21,9,2.2],[9,-17,2.4],[17,9,2.9],[36,-20,3],[-33,22,2.7]]) addRock(ctx,rx,rz,r,"#7e8178");
      addBarrelCluster(ctx,25,15,["#6a5644","#627367"]);scatterTrees(ctx,23,"pine",29);
    },
  },
  terraces: {
    id:"terraces",name:"Нефритовые террасы",sky:"#95a9a7",fog:"#a6b7af",fogNear:58,fogFar:166,
    sun:{color:"#ffefd3",intensity:1.7,pos:[-28,61,49]},hemi:{sky:"#e0eadd",ground:"#43583f",intensity:0.85},
    ripple:{amp:0.45,freq:0.08},bumps:[{x:30,z:1,r:16,h:5.6},{x:-31,z:13,r:14,h:3.8},{x:-25,z:-20,r:10,h:2.3}],plateau:4.2,flattenCenter:true,
    lakes:[{x:34,z:-18,r:7,depth:2,surfaceY:-0.25}], roads:[{x1:-10,z1:-54,x2:2,z2:0,w:5},{x1:2,z1:0,x2:12,z2:54,w:5},{x1:-43,z1:3,x2:39,z2:-4,w:4}],craters:[],
    palette:{low:"#426554",mid:"#67835a",high:"#84926c",road:"#a7a185",noise:0.05},waterColor:"#508777",waterOpacity:0.85,skyline:{kind:"peaks",color:"#668582"},border:"#787a65",
    populate:(ctx)=>{
      addBuilding(ctx,{x:-24,z:0,w:8,d:8,h:4.2,color:"#b39a78",roofColor:"#354e46",roof:"hip"});
      const base=ctx.heightAt(-24,0);
      for(let i=0;i<2;i++){
        const ry=6.4+i*3.1;
        const block=new THREE.Mesh(ctx.geo("box",()=>new THREE.BoxGeometry(1,1,1)),ctx.mat("#995246"));block.scale.set(5.2-i*1.5,2.7,5.2-i*1.5);block.position.set(-24,base+ry,0);ctx.scene.add(block);
        const roof=new THREE.Mesh(ctx.geo("jade-roof",()=>{const g=new THREE.ConeGeometry(1,1,4);g.rotateY(Math.PI/4);return g}),ctx.mat("#324e48"));roof.scale.set(5.4-i*1.2,2.6,5.4-i*1.2);roof.position.set(-24,base+ry+2.5,0);roof.castShadow=true;ctx.scene.add(roof);
      }
      for(const [x,z] of [[-9,-20],[15,-23],[9,22],[-17,25],[31,10]]) addBuilding(ctx,{x,z,w:6.6,d:5.8,h:3.1,color:"#b49a77",roofColor:"#455a4e",roof:"hip"});
      for(const z of [-12,14]){addBox(ctx,-4,z,0.7,5.4,0.7,"#a14638");addBox(ctx,4,z,0.7,5.4,0.7,"#a14638");addBox(ctx,0,z,10.6,0.65,1.1,"#374d46",{solid:false,yOffset:5.2});}
      for(const [x,z] of [[-36,-23],[-31,-22],[-31,17],[-27,19],[22,16],[29,24],[37,8],[16,-13],[-14,-28],[-38,3]]) addLeafyTree(ctx,x,z,1.1,"#c59398");
      for(const [x,z] of [[-13,-8],[10,-11],[16,11],[-14,13]]) addRock(ctx,x,z,2.3,"#81867c");
      scatterTrees(ctx,24,"mixed",31);
    },
  },
  middleburg: {
    id: "middleburg",
    name: "Миддлбург",
    sky: "#7f93a8",
    fog: "#8a9cae",
    fogNear: 60,
    fogFar: 170,
    sun: { color: "#fff1dc", intensity: 1.7, pos: [40, 70, 30] },
    hemi: { sky: "#cfdcea", ground: "#3a4232", intensity: 0.75 },
    ripple: { amp: 0.75, freq: 0.09 },
    bumps: [
      { x: -32, z: -12, r: 14, h: 3.4 },
      { x: 32, z: 12, r: 14, h: 3.2 },
      { x: -26, z: 26, r: 10, h: 2.0 },
      { x: 28, z: -26, r: 10, h: 2.3 },
    ],
    flattenCenter: true,
    lakes: [{ x: -38, z: 22, r: 6, depth: 1.8, surfaceY: -0.45 }],
    roads: [
      { x1: -56, z1: 0, x2: 56, z2: 0, w: 6 },
      { x1: 0, z1: -56, x2: 0, z2: 56, w: 6 },
      { x1: -30, z1: -30, x2: 30, z2: 30, w: 3.5 },
    ],
    craters: [
      { x: -12, z: -36, r: 3 },
      { x: 14, z: 36, r: 3 },
      { x: 26, z: 6, r: 2.5 },
    ],
    palette: {
      low: "#3a4d2f",
      mid: "#4d6238",
      high: "#6a7a48",
      road: "#5c5751",
      noise: 0.08,
    },
    waterColor: "#2d4a63",
    waterOpacity: 0.88,
    skyline: { color: "#3e4d3d", kind: "hills" },
    border: "#4d5049",
    populate: (ctx) => {
      const house = (
        x: number,
        z: number,
        w: number,
        d: number,
        h: number,
        ry: 0 | 1,
        color: string,
        roofColor: string,
        roof: "gable" | "hip" = "gable"
      ) => addBuilding(ctx, { x, z, w, d, h, color, roofColor, roof, ry });

      house(-21, -5, 7, 9, 4.2, 0, "#8d7b66", "#5a3d33");
      house(-21, 8, 6, 7, 3.8, 1, "#9a8a74", "#4b4b50", "hip");
      house(21, 5, 7, 9, 4.2, 0, "#857463", "#56403a");
      house(21, -8, 6, 7, 3.8, 1, "#948470", "#45454b", "hip");
      house(-7, -22, 9, 6, 4.0, 0, "#8a7a68", "#5b3f36");
      house(8, -22, 7, 6, 3.6, 0, "#9c8c76", "#4a4a4f", "hip");
      house(-8, 22, 8, 6, 4.0, 0, "#8f7f6a", "#55403a");
      house(7, 22, 9, 6, 4.4, 0, "#857564", "#4f4f55");
      // Church with tower
      addBuilding(ctx, {
        x: 27,
        z: 24,
        w: 8,
        d: 13,
        h: 6,
        color: "#a39682",
        roofColor: "#4a4046",
        roof: "gable",
      });
      addBox(ctx, 27, 15, 4.5, 15, 4.5, "#a39682", { sink: 0.4 });
      {
        const g = ctx.geo("pyr", () => {
          const c = new THREE.ConeGeometry(1, 1, 4, 1);
          c.rotateY(Math.PI / 4);
          return c;
        });
        const spire = new THREE.Mesh(g, ctx.mat("#3b3a40"));
        spire.scale.set(3.6, 5, 3.6);
        spire.position.set(27, ctx.heightAt(27, 15) - 0.4 + 15 + 2.5, 15);
        spire.castShadow = true;
        ctx.scene.add(spire);
      }
      // Barns
      addBuilding(ctx, {
        x: -37,
        z: -24,
        w: 11,
        d: 7,
        h: 5,
        color: "#6b4a3a",
        roofColor: "#3f3a3a",
        roof: "gable",
        windows: false,
      });
      addBuilding(ctx, {
        x: 37,
        z: -24,
        w: 10,
        d: 7,
        h: 4.6,
        color: "#6f5040",
        roofColor: "#403a3a",
        roof: "gable",
        ry: 1,
        windows: false,
      });
      // Low stone walls (block tanks, not shells)
      addBox(ctx, -14, -30, 16, 1.5, 0.8, "#6e6a62", {
        blocksShells: false,
        sink: 0.4,
      });
      addBox(ctx, 14, 30, 16, 1.5, 0.8, "#6e6a62", {
        blocksShells: false,
        sink: 0.4,
      });
      addBox(ctx, -31, 2, 0.8, 1.5, 14, "#6e6a62", {
        blocksShells: false,
        sink: 0.4,
      });
      addBox(ctx, 31, -2, 0.8, 1.5, 14, "#6e6a62", {
        blocksShells: false,
        sink: 0.4,
      });
      // Hedges (decorative)
      const hedges: [number, number, number, number][] = [
        [-14, -14, 10, 0],
        [14, 14, 10, 0],
        [-14, 14, 10, Math.PI / 2],
        [14, -14, 10, Math.PI / 2],
        [-28, -18, 8, 0],
        [28, 18, 8, 0],
      ];
      for (const [x, z, len, ry] of hedges) {
        addBox(ctx, x, z, len, 1.3, 0.9, "#3e5a35", {
          solid: false,
          ry,
          sink: 0.15,
        });
      }
      // Hay bales near barns
      for (const [x, z] of [
        [-30, -29],
        [-27, -27],
        [32, -30],
      ]) {
        const bale = new THREE.Mesh(
          ctx.geo("cyl_1_14", () => new THREE.CylinderGeometry(1, 1, 1, 14)),
          ctx.mat("#b09a5a", { roughness: 1 })
        );
        bale.scale.set(0.9, 1.4, 0.9);
        bale.rotation.z = Math.PI / 2;
        bale.position.set(x, ctx.heightAt(x, z) + 0.85, z);
        bale.castShadow = true;
        ctx.scene.add(bale);
      }
      // Small pier at the pond
      addBox(ctx, -33, 22, 5, 0.3, 1.6, "#5a4530", { solid: false, sink: -0.1 });
      scatterTrees(ctx, 42, "mixed", 27);
    },
  },

  fort: {
    id: "fort",
    name: "Форт Отчаяния",
    sky: "#b89c74",
    fog: "#c0a57c",
    fogNear: 55,
    fogFar: 165,
    sun: { color: "#ffe9c8", intensity: 2.0, pos: [55, 60, 20] },
    hemi: { sky: "#e8d7b8", ground: "#6b5636", intensity: 0.7 },
    ripple: { amp: 1.35, freq: 0.07 },
    bumps: [
      { x: -36, z: -14, r: 16, h: 4.2 },
      { x: 36, z: 14, r: 16, h: 4.0 },
      { x: -30, z: 26, r: 11, h: 2.6 },
      { x: 30, z: -26, r: 11, h: 2.6 },
    ],
    flattenCenter: true,
    lakes: [{ x: -36, z: 18, r: 6, depth: 1.6, surfaceY: -0.4 }],
    roads: [
      { x1: 0, z1: -56, x2: 0, z2: 56, w: 5 },
      { x1: -56, z1: 0, x2: 56, z2: 0, w: 4 },
    ],
    craters: [
      { x: 18, z: 26, r: 3 },
      { x: -20, z: -28, r: 3 },
      { x: 10, z: -34, r: 2.5 },
      { x: -8, z: 34, r: 2.5 },
    ],
    palette: {
      low: "#9a7d4f",
      mid: "#b89a62",
      high: "#d1b77c",
      road: "#8d7347",
      noise: 0.07,
    },
    waterColor: "#3a6a7a",
    waterOpacity: 0.85,
    skyline: { color: "#8b6f49", kind: "mesa" },
    border: "#8d7652",
    populate: (ctx) => {
      const wallColor = "#a98a5e";
      const wallDark = "#8f7450";
      // Fort walls with gate gaps in the middle of each side
      addBox(ctx, -9.5, -16, 13, 5.5, 2, wallColor, { sink: 0.6 });
      addBox(ctx, 9.5, -16, 13, 5.5, 2, wallColor, { sink: 0.6 });
      addBox(ctx, -9.5, 16, 13, 5.5, 2, wallColor, { sink: 0.6 });
      addBox(ctx, 9.5, 16, 13, 5.5, 2, wallColor, { sink: 0.6 });
      addBox(ctx, -16, -9.5, 2, 5.5, 13, wallColor, { sink: 0.6 });
      addBox(ctx, -16, 9.5, 2, 5.5, 13, wallColor, { sink: 0.6 });
      addBox(ctx, 16, -9.5, 2, 5.5, 13, wallColor, { sink: 0.6 });
      addBox(ctx, 16, 9.5, 2, 5.5, 13, wallColor, { sink: 0.6 });
      // Gate lintels
      for (const [x, z, w, d] of [
        [0, -16, 6, 2.4],
        [0, 16, 6, 2.4],
        [-16, 0, 2.4, 6],
        [16, 0, 2.4, 6],
      ]) {
        addBox(ctx, x, z, w, 1.3, d, wallDark, { solid: false, yOffset: 4.3, sink: 0.6 });
      }
      // Battlements
      for (let i = -14; i <= 14; i += 2.4) {
        if (Math.abs(i) < 4) continue;
        for (const [x, z, w, d] of [
          [i, -16, 1.1, 2.3],
          [i, 16, 1.1, 2.3],
          [-16, i, 2.3, 1.1],
          [16, i, 2.3, 1.1],
        ]) {
          addBox(ctx, x, z, w, 0.9, d, wallDark, { solid: false, yOffset: 5.2, sink: 0.6, shadow: false });
        }
      }
      // Corner towers
      for (const [x, z] of [
        [-16, -16],
        [16, -16],
        [-16, 16],
        [16, 16],
      ]) {
        addCylinder(ctx, x, z, 3.2, 8.5, wallDark, { sink: 0.6 });
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          addBox(
            ctx,
            x + Math.cos(a) * 2.8,
            z + Math.sin(a) * 2.8,
            1.0,
            0.9,
            1.0,
            wallDark,
            { solid: false, yOffset: 8.2, sink: 0.6, shadow: false }
          );
        }
      }
      // Inside the fort: well & crates
      addCylinder(ctx, 8, -8, 1.1, 1.0, "#7f6a4c", { blocksShells: false, sink: 0.2 });
      addBox(ctx, -8, 8, 1.6, 1.2, 1.6, "#6f5a3c", { blocksShells: false, sink: 0.1 });
      addBox(ctx, -6.5, 9.5, 1.3, 1.0, 1.3, "#7a6444", { blocksShells: false, sink: 0.1 });
      // Ruins outside
      addRuins(ctx, 30, -30, "#b09772", 0);
      addRuins(ctx, -30, 30, "#b09772", Math.PI / 2);
      // Desert camp (tents)
      for (const [x, z] of [
        [36, -31],
        [40, -27],
      ]) {
        const g = ctx.geo("pyr", () => {
          const c = new THREE.ConeGeometry(1, 1, 4, 1);
          c.rotateY(Math.PI / 4);
          return c;
        });
        const tent = new THREE.Mesh(g, ctx.mat("#b8a47c", { roughness: 1 }));
        tent.scale.set(3.2, 2.6, 3.2);
        tent.position.set(x, ctx.heightAt(x, z) + 1.2, z);
        tent.castShadow = true;
        ctx.scene.add(tent);
      }
      // Oasis palms
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addPalm(ctx, -36 + Math.cos(a) * 9.5, 18 + Math.sin(a) * 9.5, 0.9 + ctx.rnd() * 0.4);
      }
      scatterRocks(ctx, 14, "#8f7a5c", 24, [1.4, 2.8]);
      scatterRocks(ctx, 16, "#9b8664", 22, [0.6, 1.1]);
    },
  },

  port: {
    id: "port",
    name: "Порт",
    sky: "#6e7f8e",
    fog: "#7b8b99",
    fogNear: 55,
    fogFar: 160,
    sun: { color: "#e9eef5", intensity: 1.4, pos: [-30, 65, 40] },
    hemi: { sky: "#b9c6d2", ground: "#2e3338", intensity: 0.8 },
    ripple: { amp: 0.25, freq: 0.1 },
    bumps: [{ x: 30, z: -32, r: 12, h: 1.8 }],
    flattenCenter: true,
    lakes: [{ x: -66, z: -66, r: 42, depth: 3.2, surfaceY: -0.5 }],
    roads: [
      { x1: 0, z1: -56, x2: 0, z2: 56, w: 8 },
      { x1: -56, z1: 0, x2: 56, z2: 0, w: 8 },
      { x1: -24, z1: -56, x2: -24, z2: 56, w: 4 },
      { x1: 24, z1: -56, x2: 24, z2: 56, w: 4 },
    ],
    craters: [],
    palette: {
      low: "#3f454c",
      mid: "#4b5159",
      high: "#575d64",
      road: "#33373c",
      noise: 0.05,
    },
    waterColor: "#223a4d",
    waterOpacity: 0.9,
    skyline: { color: "#4a545d", kind: "industrial" },
    border: "#3b4046",
    populate: (ctx) => {
      const colors = ["#7a3a2b", "#2f4858", "#4f5f3d", "#8a6d2f", "#5b5e63", "#7c4a1f"];
      // Container corridors
      let i = 0;
      for (let z = -21; z <= 21; z += 7) {
        addContainerStack(ctx, -11, z, 0, colors, i % 3 === 0 ? 2 : 1);
        addContainerStack(ctx, 11, z, 0, colors, i % 3 === 1 ? 2 : 1);
        i++;
      }
      for (const z of [-14, 0, 14]) {
        addContainerStack(ctx, -19, z, Math.PI / 2, colors, 1);
        addContainerStack(ctx, 19, z, Math.PI / 2, colors, z === 0 ? 2 : 1);
      }
      // Warehouses
      addBuilding(ctx, {
        x: -34,
        z: 8,
        w: 14,
        d: 24,
        h: 7,
        color: "#5c6670",
        roofColor: "#3c444c",
        roof: "flat",
        windows: false,
      });
      addBuilding(ctx, {
        x: 34,
        z: -8,
        w: 14,
        d: 24,
        h: 7,
        color: "#66605a",
        roofColor: "#403c38",
        roof: "flat",
        windows: false,
      });
      // Big doors on warehouses
      addBox(ctx, -26.9, 4, 0.2, 4.5, 6, "#262c33", { solid: false, sink: 0.2 });
      addBox(ctx, 26.9, -4, 0.2, 4.5, 6, "#262c33", { solid: false, sink: 0.2 });
      // Cranes
      addCrane(ctx, -28, -28, "#8a5a2b");
      addCrane(ctx, 28, 28, "#5e6a73");
      // Chimneys
      addCylinder(ctx, 42, -40, 1.6, 18, "#6b6b6b", { sink: 0.4 });
      addCylinder(ctx, 46, -36, 1.3, 14, "#777777", { sink: 0.4 });
      // Barrels & spools
      for (const [x, z] of [
        [-6, -30],
        [8, 30],
        [-30, -12],
        [30, 14],
        [16, -8],
      ]) {
        addBarrelCluster(ctx, x, z, ["#8a5a2b", "#3b4a55", "#5e4a2a"]);
      }
      for (const [x, z] of [
        [-16, 28],
        [18, -30],
      ]) {
        const spool = new THREE.Mesh(
          ctx.geo("cyl_1_14", () => new THREE.CylinderGeometry(1, 1, 1, 14)),
          ctx.mat("#6b5236")
        );
        spool.scale.set(1.2, 0.9, 1.2);
        spool.rotation.z = Math.PI / 2;
        spool.position.set(x, ctx.heightAt(x, z) + 1.1, z);
        spool.castShadow = true;
        ctx.scene.add(spool);
      }
      // Jersey barriers around the cap circle
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        addBox(ctx, Math.cos(a) * 15, Math.sin(a) * 15, 2.6, 1.0, 0.7, "#8e9196", {
          ry: -a,
          blocksShells: false,
          blocksMove: false,
          sink: 0.1,
        });
      }
      // Lamp posts
      for (const [x, z] of [
        [-4.5, -28],
        [4.5, 28],
        [-28, 4.5],
        [28, -4.5],
        [-4.5, 14],
        [4.5, -14],
      ]) {
        addCylinder(ctx, x, z, 0.15, 7, "#2e343a", { solid: false, sink: 0.1, segments: 6 });
        addBox(ctx, x, z, 1.4, 0.3, 0.5, "#2e343a", { solid: false, yOffset: 6.8, sink: 0.1, shadow: false });
      }
      // Moored cargo ship in the harbor
      {
        const g = ctx.geo("box", () => new THREE.BoxGeometry(1, 1, 1));
        const hull = new THREE.Mesh(g, ctx.mat("#434a52", { metalness: 0.4, roughness: 0.6 }));
        hull.scale.set(34, 5, 9);
        hull.position.set(-54, 0.6, -40);
        hull.rotation.y = 0.55;
        ctx.scene.add(hull);
        const sup = new THREE.Mesh(g, ctx.mat("#c9ccd0"));
        sup.scale.set(7, 6, 7);
        sup.position.set(-62, 5.5, -46);
        sup.rotation.y = 0.55;
        ctx.scene.add(sup);
      }
    },
  },

  mines: {
    id: "mines",
    name: "Рудники",
    sky: "#8a9aa6",
    fog: "#94a3ad",
    fogNear: 55,
    fogFar: 165,
    sun: { color: "#fff4e0", intensity: 1.6, pos: [35, 70, -25] },
    hemi: { sky: "#cfd8df", ground: "#4a3f33", intensity: 0.72 },
    ripple: { amp: 1.0, freq: 0.08 },
    bumps: [
      { x: 0, z: 0, r: 18, h: 7 },
      { x: -34, z: -20, r: 12, h: 3.2 },
      { x: 34, z: 20, r: 12, h: 3.2 },
    ],
    plateau: 5.4,
    flattenCenter: false,
    lakes: [{ x: -30, z: 24, r: 9, depth: 2.4, surfaceY: -0.5 }],
    roads: [
      { x1: 0, z1: -56, x2: 12, z2: -22, w: 4 },
      { x1: 12, z1: -22, x2: 22, z2: -6, w: 4 },
      { x1: 0, z1: 56, x2: -12, z2: 22, w: 4 },
      { x1: -12, z1: 22, x2: -22, z2: 6, w: 4 },
    ],
    craters: [
      { x: 20, z: 30, r: 3 },
      { x: -22, z: -30, r: 3 },
    ],
    palette: {
      low: "#5a4a38",
      mid: "#6e5c45",
      high: "#857459",
      road: "#5a4d3e",
      noise: 0.09,
    },
    waterColor: "#2b4d5e",
    waterOpacity: 0.88,
    skyline: { color: "#5e5a55", kind: "peaks" },
    border: "#5a5248",
    populate: (ctx) => {
      // Mine entrance at the east foot of the hill
      addBox(ctx, 22, -3, 2.2, 5, 2.2, "#5a4a3c", { sink: 0.5 });
      addBox(ctx, 22, 3, 2.2, 5, 2.2, "#5a4a3c", { sink: 0.5 });
      addBox(ctx, 22, 0, 2.6, 1.4, 8.6, "#4a3c30", { solid: false, yOffset: 4.2, sink: 0.5 });
      addBox(ctx, 23.6, 0, 1, 4.4, 5.4, "#0b0a09", { solid: false, sink: 0.4, shadow: false });
      // Rails & carts
      for (const [x, z] of [
        [27, -0.9],
        [27, 0.9],
      ]) {
        addBox(ctx, x, z, 9, 0.12, 0.14, "#3a342e", { solid: false, sink: 0.05, shadow: false });
      }
      for (const [x, z] of [
        [26, 0],
        [29.5, 0],
        [18, -8],
      ]) {
        addBox(ctx, x, z, 1.7, 1.0, 1.3, "#4b4440", { solid: false, sink: 0.05, yOffset: 0.35 });
      }
      // Wooden sheds
      addBuilding(ctx, { x: 8, z: -27, w: 6, d: 5, h: 3.4, color: "#6b5033", roofColor: "#3f3a36", roof: "gable" });
      addBuilding(ctx, { x: -12, z: 27, w: 7, d: 5, h: 3.4, color: "#6b5033", roofColor: "#3f3a36", roof: "gable", ry: 1 });
      addBuilding(ctx, { x: 30, z: -30, w: 5, d: 5, h: 3, color: "#75593a", roofColor: "#3a3532", roof: "hip", windows: false });
      // Wooden watchtower
      addBox(ctx, -30, -30, 3.2, 7.5, 3.2, "#5a4530", { blocksShells: false, sink: 0.4 });
      addBox(ctx, -30, -30, 4.2, 0.4, 4.2, "#4a3a2a", { solid: false, yOffset: 7.4, sink: 0.4 });
      {
        const g = ctx.geo("pyr", () => {
          const c = new THREE.ConeGeometry(1, 1, 4, 1);
          c.rotateY(Math.PI / 4);
          return c;
        });
        const roof = new THREE.Mesh(g, ctx.mat("#3a3230"));
        roof.scale.set(3.6, 2.2, 3.6);
        roof.position.set(-30, ctx.heightAt(-30, -30) - 0.4 + 9.6, -30);
        ctx.scene.add(roof);
      }
      // Log piles
      for (const [x, z] of [
        [12, -31],
        [-16, 31],
      ]) {
        for (let k = 0; k < 3; k++) {
          const log = new THREE.Mesh(
            ctx.geo("cyl_1_14", () => new THREE.CylinderGeometry(1, 1, 1, 14)),
            ctx.mat("#6a4e34")
          );
          log.scale.set(0.4, 4, 0.4);
          log.rotation.z = Math.PI / 2;
          log.position.set(x, ctx.heightAt(x, z) + 0.4 + k * 0.7, z + (k === 2 ? 0 : (k - 0.5) * 0.9));
          log.castShadow = true;
          ctx.scene.add(log);
        }
      }
      // Fences
      addFence(ctx, 4, -30, 8, 0);
      addFence(ctx, -4, 30, 8, 0);
      addFence(ctx, 26, -34, 6, Math.PI / 2);
      // Pier on the lake
      addBox(ctx, -24, 22, 6, 0.3, 1.6, "#5a4530", { solid: false, sink: -0.05 });
      scatterRocks(ctx, 22, "#6f6a62", 8, [1.3, 3.0]);
      scatterRocks(ctx, 18, "#7d7870", 6, [0.6, 1.1]);
      scatterTrees(ctx, 34, "pine", 30);
    },
  },

  winter: {
    id: "winter",
    name: "Зимняя Малиновка",
    sky: "#aab7c4",
    fog: "#b4c0cc",
    fogNear: 40,
    fogFar: 125,
    sun: { color: "#e8eef8", intensity: 1.25, pos: [30, 55, 35] },
    hemi: { sky: "#dfe7ef", ground: "#8d949b", intensity: 0.95 },
    ripple: { amp: 1.0, freq: 0.075 },
    bumps: [
      { x: 28, z: -22, r: 14, h: 3.6 },
      { x: -28, z: 22, r: 14, h: 3.4 },
      { x: 0, z: -30, r: 10, h: 1.6 },
    ],
    flattenCenter: true,
    lakes: [{ x: -24, z: -22, r: 11, depth: 1.2, walkable: true, surfaceY: -0.15 }],
    roads: [
      { x1: -56, z1: 6, x2: 56, z2: -6, w: 5 },
      { x1: 6, z1: -56, x2: -6, z2: 56, w: 5 },
    ],
    craters: [
      { x: 16, z: 30, r: 3 },
      { x: -18, z: 34, r: 2.5 },
    ],
    palette: {
      low: "#c3ccd2",
      mid: "#d6dde2",
      high: "#e9eef1",
      road: "#aeb6bd",
      noise: 0.04,
    },
    waterColor: "#b7c8d4",
    waterOpacity: 1,
    skyline: { color: "#c8d2da", kind: "peaks" },
    border: "#8a9298",
    populate: (ctx) => {
      const snowRoof = "#e4e9ec";
      addBuilding(ctx, { x: -14, z: 10, w: 6, d: 7, h: 3.6, color: "#5b4636", roofColor: snowRoof, roof: "gable", ry: 1 });
      addBuilding(ctx, { x: -6, z: 17, w: 7, d: 6, h: 3.8, color: "#6a5342", roofColor: snowRoof, roof: "gable" });
      addBuilding(ctx, { x: 8, z: 15, w: 6, d: 6, h: 3.4, color: "#5e4838", roofColor: snowRoof, roof: "hip" });
      addBuilding(ctx, { x: 17, z: 7, w: 7, d: 8, h: 3.8, color: "#6b5443", roofColor: snowRoof, roof: "gable", ry: 1 });
      addBuilding(ctx, { x: 22, z: -16, w: 7, d: 10, h: 4.6, color: "#8f8a80", roofColor: "#d9e0e4", roof: "gable" });
      addBox(ctx, 22, -23, 3.6, 11, 3.6, "#8f8a80", { sink: 0.4 });
      {
        const g = ctx.geo("pyr", () => {
          const c = new THREE.ConeGeometry(1, 1, 4, 1);
          c.rotateY(Math.PI / 4);
          return c;
        });
        const spire = new THREE.Mesh(g, ctx.mat("#4e5a66"));
        spire.scale.set(3, 4, 3);
        spire.position.set(22, ctx.heightAt(22, -23) - 0.4 + 11 + 2, -23);
        ctx.scene.add(spire);
      }
      addBuilding(ctx, { x: -34, z: -6, w: 11, d: 7, h: 5, color: "#55423a", roofColor: "#dfe4e8", roof: "gable", windows: false });
      // Windmill
      addCylinder(ctx, 30, 28, 3, 9, "#4a3a30", { sink: 0.5, rTop: 0.72 });
      {
        const g = ctx.geo("box", () => new THREE.BoxGeometry(1, 1, 1));
        const hub = new THREE.Group();
        hub.position.set(30, ctx.heightAt(30, 28) - 0.5 + 8.2, 28 - 2.6);
        hub.rotation.z = 0.4;
        for (let k = 0; k < 4; k++) {
          const blade = new THREE.Mesh(g, ctx.mat("#6b5a4a"));
          blade.scale.set(0.9, 7, 0.15);
          blade.position.y = 3.5;
          const arm = new THREE.Group();
          arm.rotation.z = (k / 4) * Math.PI * 2;
          arm.add(blade);
          hub.add(arm);
        }
        ctx.scene.add(hub);
      }
      // Snowy haystacks
      for (const [x, z] of [
        [-30, 1],
        [-27, 3],
        [-38, 1],
      ]) {
        addCylinder(ctx, x, z, 1.5, 1.8, "#cfd6d9", { blocksShells: false, blocksMove: false, sink: 0.2 });
        const top = new THREE.Mesh(
          ctx.geo("cone", () => new THREE.ConeGeometry(1, 1, 7)),
          ctx.mat("#eef2f4")
        );
        top.scale.set(1.6, 1.2, 1.6);
        top.position.set(x, ctx.heightAt(x, z) - 0.2 + 2.3, z);
        ctx.scene.add(top);
      }
      // Fences & stone wall
      addFence(ctx, -10, 22, 10, 0, "#4e4036");
      addFence(ctx, 13, 12, 8, Math.PI / 2, "#4e4036");
      addBox(ctx, 22, -9, 12, 1.4, 0.8, "#7c7e80", { blocksShells: false, sink: 0.4 });
      // Groves
      for (let k = 0; k < 9; k++) {
        addPine(ctx, 30 + (ctx.rnd() - 0.5) * 12, -30 + (ctx.rnd() - 0.5) * 8, 0.9 + ctx.rnd() * 0.4, "#2c4436", true);
        addPine(ctx, -30 + (ctx.rnd() - 0.5) * 12, 30 + (ctx.rnd() - 0.5) * 8, 0.9 + ctx.rnd() * 0.4, "#2c4436", true);
      }
      scatterRocks(ctx, 10, "#8d9399", 24, [1.3, 2.4]);
      scatterTrees(ctx, 36, "snowpine", 30);
    },
  },
};

// ---------- MAIN BUILD ----------
export function buildBattleMap(id: BattleMapId, scene: THREE.Scene): BuiltMap {
  const spec = SPECS[id];
  const heightAt = makeHeightFn(spec);
  const solids: Solid[] = [];
  const waters: WaterZone[] = [];
  const disposables: { dispose: () => void }[] = [];
  const matCache = new Map<string, THREE.MeshStandardMaterial>();
  const geoCache = new Map<string, THREE.BufferGeometry>();
  const rnd = makeSeededRandom(
    (id.charCodeAt(0) * 7919 + Math.floor(Math.random() * 100000)) >>> 0
  );

  const ctx: Ctx = {
    scene,
    heightAt,
    solids,
    waters,
    disposables,
    rnd,
    mat: (color, opts) => {
      const key = color + JSON.stringify(opts ?? {});
      let m = matCache.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          color,
          roughness: 0.85,
          metalness: 0.08,
          ...(opts ?? {}),
        });
        matCache.set(key, m);
        disposables.push(m);
      }
      return m;
    },
    geo: <T extends THREE.BufferGeometry>(key: string, make: () => T): T => {
      let g = geoCache.get(key) as T | undefined;
      if (!g) {
        g = make();
        geoCache.set(key, g);
        disposables.push(g);
      }
      return g;
    },
    isFree: (x, z, r) => {
      if (Math.abs(z) > 33 && Math.abs(x) < 30) return false; // spawn rows
      if (Math.hypot(x, z) < 14 + r) return false; // cap circle
      for (const s of solids) {
        if (s.kind === "box") {
          if (
            Math.abs(x - s.x) < s.w / 2 + r &&
            Math.abs(z - s.z) < s.d / 2 + r
          )
            return false;
        } else if (Math.hypot(x - s.x, z - s.z) < s.r + r) return false;
      }
      for (const w of waters) {
        if (Math.hypot(x - w.x, z - w.z) < w.r + r) return false;
      }
      for (const rd of spec.roads) {
        if (distToSegment(x, z, rd) < rd.w / 2 + r * 0.5) return false;
      }
      return true;
    },
  };

  // Atmosphere & lights
  scene.background = new THREE.Color(spec.sky);
  scene.fog = new THREE.Fog(spec.fog, spec.fogNear, spec.fogFar);
  scene.add(
    new THREE.HemisphereLight(spec.hemi.sky, spec.hemi.ground, spec.hemi.intensity)
  );
  const sun = new THREE.DirectionalLight(spec.sun.color, spec.sun.intensity);
  sun.position.set(...spec.sun.pos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -70;
  sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -70;
  sun.shadow.camera.far = 220;
  sun.shadow.bias = -0.0008;
  scene.add(sun);

  // Terrain with vertex colors
  {
    const size = 150;
    const segs = 110;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color(spec.palette.low);
    const cMid = new THREE.Color(spec.palette.mid);
    const cHigh = new THREE.Color(spec.palette.high);
    const cRoad = new THREE.Color(spec.palette.road);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = heightAt(x, z);
      pos.setY(i, h);
      const t = THREE.MathUtils.clamp((h + 1.5) / 6.5, 0, 1);
      if (t < 0.5) tmp.copy(cLow).lerp(cMid, t * 2);
      else tmp.copy(cMid).lerp(cHigh, (t - 0.5) * 2);
      tmp.offsetHSL(0, 0, (hash2(x, z) - 0.5) * spec.palette.noise);
      let roadT = 0;
      for (const rd of spec.roads) {
        const d = distToSegment(x, z, rd);
        const half = rd.w / 2;
        if (d < half) roadT = 1;
        else if (d < half + 1.6) roadT = Math.max(roadT, 1 - (d - half) / 1.6);
      }
      if (roadT > 0) tmp.lerp(cRoad, roadT * 0.85);
      for (const c of spec.craters) {
        const d = Math.hypot(x - c.x, z - c.z);
        if (d < c.r * 1.2) tmp.multiplyScalar(0.5 + 0.5 * (d / (c.r * 1.2)));
      }
      if (h < -0.35) tmp.multiplyScalar(0.72);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    disposables.push(geo);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0,
    });
    disposables.push(mat);
    const ground = new THREE.Mesh(geo, mat);
    ground.receiveShadow = true;
    scene.add(ground);
  }

  for (const lake of spec.lakes) {
    addWater(ctx, lake, spec.waterColor, spec.waterOpacity);
  }

  addBorder(ctx, spec.border);
  addSkyline(ctx, spec.skyline.color, spec.skyline.kind);
  spec.populate(ctx);

  // Minimap background (terrain shading + water + solids)
  const minimap = document.createElement("canvas");
  minimap.width = 144;
  minimap.height = 144;
  {
    const c2d = minimap.getContext("2d");
    if (c2d) {
      const S = minimap.width;
      const img = c2d.createImageData(S, S);
      const cLow = new THREE.Color(spec.palette.low);
      const cHigh = new THREE.Color(spec.palette.high);
      const cWater = new THREE.Color(spec.waterColor);
      const tmp = new THREE.Color();
      for (let py = 0; py < S; py++) {
        for (let px = 0; px < S; px++) {
          const x = (px / S) * ARENA_RADIUS * 2 - ARENA_RADIUS;
          const z = (py / S) * ARENA_RADIUS * 2 - ARENA_RADIUS;
          const h = heightAt(x, z);
          const t = THREE.MathUtils.clamp((h + 1.5) / 6.5, 0, 1);
          tmp.copy(cLow).lerp(cHigh, t);
          let inWater = false;
          for (const w of waters) {
            if (Math.hypot(x - w.x, z - w.z) < w.r * 1.15) inWater = true;
          }
          if (inWater) tmp.copy(cWater);
          const idx = (py * S + px) * 4;
          img.data[idx] = Math.round(tmp.r * 255 * 0.72);
          img.data[idx + 1] = Math.round(tmp.g * 255 * 0.72);
          img.data[idx + 2] = Math.round(tmp.b * 255 * 0.72);
          img.data[idx + 3] = 235;
        }
      }
      c2d.putImageData(img, 0, 0);
      const scale = S / (ARENA_RADIUS * 2);
      c2d.fillStyle = "rgba(20, 24, 30, 0.9)";
      for (const s of solids) {
        if (s.kind === "box") {
          c2d.fillRect(
            (s.x + ARENA_RADIUS) * scale - (s.w * scale) / 2,
            (s.z + ARENA_RADIUS) * scale - (s.d * scale) / 2,
            Math.max(1.5, s.w * scale),
            Math.max(1.5, s.d * scale)
          );
        } else {
          c2d.beginPath();
          c2d.arc(
            (s.x + ARENA_RADIUS) * scale,
            (s.z + ARENA_RADIUS) * scale,
            Math.max(1.2, s.r * scale),
            0,
            Math.PI * 2
          );
          c2d.fill();
        }
      }
    }
  }

  return {
    id,
    name: spec.name,
    arenaRadius: ARENA_RADIUS,
    heightAt,
    solids,
    waters,
    minimap,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
