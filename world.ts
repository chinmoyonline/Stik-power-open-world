import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { part } from "./models";
import { makeFacade, makeStoreTexture, makeGroundTexture, makeGlowTexture, makeGrassTexture, makeRailTexture, makeSignTexture, type SignKind } from "./textures";
import { hash01, hash2, mulberry32, rr, pick, type Rnd } from "./util";
import type { Collider, QualityPreset } from "./types";
import { NEW_PLACES, NEW_DISTRICT_COLORS, NEW_DISTRICT_NAMES, inMelt, ZS, type NewDistrict } from "./zones";
import { GEN_A } from "./places2a";
import { GEN_B } from "./places2b";

export const S = 100; // block pitch (road centre to road centre)
export const SIDEWALK_LINE = 10; // pedestrian line offset from road centre
export const LANE_OFFSETS = [2, 6];

/* special places */
export const RAIL_ROW = 2;
export const RAIL_MID = RAIL_ROW * S + 50;
export const TRACK_Z = [RAIL_ROW * S + 44, RAIL_ROW * S + 56];
export const STATION_X = 50;
export const STATION_LEN = 70;
export const HOUSE = { cx: 50, cz: 58, spawnX: 50, spawnZ: 21 };
export const CAMP = {
  bi: 2,
  bj: 0,
  cx: 250,
  cz: 50,
  x0: 212.6,
  x1: 287.4,
  z0: 12.6,
  z1: 87.4,
  gateIn: { x: 222, z: 50 },
  gateOut: { x: 203, z: 50 },
  towers: [[218, 18], [282, 18], [218, 82], [282, 82]] as [number, number][],
  pads: [[256, 73], [276, 73]] as [number, number][],
  loop: [[228, 38], [262, 38], [262, 62], [228, 62]] as [number, number][],
};
export const CLUB = { bi: -1, bj: 0, cx: -50, cz: 52, x0: -76, x1: -24, z0: 32, z1: 72, H: 9, doorA: -56, doorB: -44 };
export const DRAGON = {
  bi: -3,
  bj: -3,
  cx: -250,
  cz: -250,
  lava: [[-258, -238, 14, 10], [-230, -262, 12, 9], [-276, -256, 8, 14]] as [number, number, number, number][],
};
export function inLava(x: number, z: number) {
  for (const [lx, lz, w, d] of DRAGON.lava) if (Math.abs(x - lx) < w / 2 && Math.abs(z - lz) < d / 2) return true;
  return inMelt(x, z);
}
export function inCamp(x: number, z: number) {
  return x > CAMP.x0 + 0.8 && x < CAMP.x1 - 0.8 && z > CAMP.z0 + 0.8 && z < CAMP.z1 - 0.8;
}

export type Anim = (t: number, dt: number) => void;
export const FAIR = { bi: -2, bj: -1, cx: -150, cz: -50 };
export const WP = { bi: 3, bj: -2, cx: 350, cz: -150 };
export const HAUNT = { bi: 4, bj: -3, cx: 450, cz: -250, hx: 450, hz: -256, W: 36, D: 26 };
export const HAUNT_TRAPS = {
  spikes: [[-3.5, 9], [3.5, 4], [-2.5, -2]] as [number, number][],
  blades: [[0, 1, 0], [0, -8, 1.6]] as [number, number, number][],
  jets: [[12, 9], [12, -3]] as [number, number][],
  bears: [[10, 2], [14, -6], [-12, 4], [-10, -4]] as [number, number][],
};
export const TEMPLE = { bi: -4, bj: 4, cx: -350, cz: 450, levels: 11, rise: 0.55, half: 34 };
export const PORT = { bi: -5, bj: -1, cx: -450, cz: -50 };
export const HIMA = { cx: 50, cz: -850 };
export const WATER_ZONES: [number, number, number, number][] = [
  [WP.cx - 34, WP.cx - 6, WP.cz + 14, WP.cz + 32],
  [WP.cx + 2, WP.cx + 16, WP.cz + 20, WP.cz + 32],
  [WP.cx + 17, WP.cx + 27, WP.cz + 1, WP.cz + 11],
  [WP.cx - 19, WP.cx - 9, WP.cz + 1, WP.cz + 11],
];
export const SLIDES = [
  { x: WP.cx + 22, z0: WP.cz - 27, z1: WP.cz + 3, sy: 6.6, ey: 0.45 },
  { x: WP.cx - 14, z0: WP.cz - 27, z1: WP.cz + 3, sy: 6.6, ey: 0.45 },
];
export function inWater(x: number, z: number) {
  for (const [x0, x1, z0, z1] of WATER_ZONES) if (x > x0 && x < x1 && z > z0 && z < z1) return true;
  return false;
}

export interface Place {
  id: string;
  district: District;
  label: string;
  name: string;
  color: string;
  cx: number;
  cz: number;
  blocks: [number, number][];
}
const himaBlocks: [number, number][] = [];
for (let i = -1; i <= 1; i++) for (let j = -10; j <= -8; j++) himaBlocks.push([i, j]);
export const PLACES: Place[] = [
  { id: "house", district: "plaza", label: "CHINMOY HOUSE", name: "Chinmoy House", color: "#ffd24a", cx: HOUSE.cx, cz: HOUSE.cz, blocks: [[0, 0]] },
  { id: "club", district: "club", label: "DISCO CLUB", name: "Disco Club", color: "#ff2fb8", cx: CLUB.cx, cz: CLUB.cz, blocks: [[CLUB.bi, CLUB.bj]] },
  { id: "camp", district: "military", label: "ARMY BASE", name: "Army Base", color: "#9fb83a", cx: CAMP.cx, cz: CAMP.cz, blocks: [[CAMP.bi, CAMP.bj]] },
  { id: "station", district: "rail", label: "STATION", name: "Railway Station", color: "#4aa0ff", cx: STATION_X, cz: RAIL_MID, blocks: [] },
  { id: "dragon", district: "dragon", label: "DRAGON LAIR", name: "Dragon Lair", color: "#ff5a2a", cx: DRAGON.cx, cz: DRAGON.cz, blocks: [[DRAGON.bi, DRAGON.bj]] },
  { id: "park", district: "park", label: "BEAR GARDEN", name: "Garden & Bear", color: "#3fa84a", cx: -50, cz: 150, blocks: [[-1, 1]] },
  { id: "fair", district: "fair", label: "FUNFAIR", name: "Funfair", color: "#ff4fa0", cx: FAIR.cx, cz: FAIR.cz, blocks: [[FAIR.bi, FAIR.bj]] },
  { id: "water", district: "waterpark", label: "WATER PARK", name: "Water Park", color: "#2fc4f0", cx: WP.cx, cz: WP.cz, blocks: [[WP.bi, WP.bj]] },
  { id: "haunted", district: "haunted", label: "HAUNTED HOUSE", name: "Haunted House", color: "#9a6bff", cx: HAUNT.cx, cz: HAUNT.cz, blocks: [[HAUNT.bi, HAUNT.bj]] },
  { id: "temple", district: "temple", label: "TEMPLE HILL", name: "Temple Hill", color: "#e8892a", cx: TEMPLE.cx, cz: TEMPLE.cz, blocks: [[TEMPLE.bi, TEMPLE.bj]] },
  { id: "port", district: "sunport", label: "SUNSET PORT", name: "Sunset Port", color: "#ff8a3a", cx: PORT.cx, cz: PORT.cz, blocks: [[PORT.bi, PORT.bj]] },
  { id: "himalaya", district: "himalaya", label: "HIMALAYAS", name: "The Himalayas", color: "#dfeaf6", cx: HIMA.cx, cz: HIMA.cz, blocks: himaBlocks },
];
PLACES.push(...NEW_PLACES.map((p) => ({ ...p, district: p.district as District })));
export const DISTRICT_COLORS: Record<District, string> = {
  downtown: "#6d7b8d", mid: "#7b8291", residential: "#5d7c52", industrial: "#87806f", park: "#3f7d44", plaza: "#d4aa38",
  military: "#6c7b31", rail: "#80808a", club: "#a43ad8", dragon: "#a0301c", temple: "#b9722e", himalaya: "#dfe9f2",
  haunted: "#4a2f5e", fair: "#e8508c", waterpark: "#2fb4e8", sunport: "#e8873a",
  ...NEW_DISTRICT_COLORS,
};
export const NEW_DISTRICTS = new Set<District>(["temple", "himalaya", "haunted", "fair", "waterpark", "sunport", "neon", "rustharbor", "glassdome", "crystal", "ash", "echo", "mist", "ember", "sunken", "voidspire", "citadel", "archive", "frost", "zerog", "foundry", "gorge", "market", "span"]);
const NO_STREET_TREES = new Set<District>(["industrial", "park", "rail", "military", "plaza", "club", "dragon", "temple", "himalaya", "haunted", "fair", "waterpark", "sunport", "neon", "rustharbor", "glassdome", "crystal", "ash", "echo", "mist", "ember", "sunken", "voidspire", "citadel", "archive", "frost", "zerog", "foundry", "gorge", "market", "span"]);

/** distance (in blocks) to the nearest town centre – town 0 is downtown at the origin, others repeat forever */
function townDist(bi: number, bj: number) {
  let best = Math.hypot(bi + 0.5, bj + 0.5);
  const TOWN = 16;
  const ci = Math.round(bi / TOWN),
    cj = Math.round(bj / TOWN);
  for (let a = -1; a <= 1; a++)
    for (let c = -1; c <= 1; c++) {
      const ii = ci + a,
        jj = cj + c;
      if (!ii && !jj) continue;
      const tx = ii * TOWN + (hash01(ii, jj, 3) - 0.5) * 8 - 0.5;
      const tz = jj * TOWN + (hash01(ii, jj, 4) - 0.5) * 8 - 0.5;
      const d = Math.hypot(bi - tx, bj - tz) * 1.6;
      if (d < best) best = d;
    }
  return best;
}

export type District = "downtown" | "mid" | "residential" | "industrial" | "park" | "plaza" | "military" | "rail" | "club" | "dragon" | "temple" | "himalaya" | "haunted" | "fair" | "waterpark" | "sunport" | NewDistrict;
export type PickupType = "health" | "armor" | "ammo" | "cash" | "rpg";

export const DISTRICT_NAMES: Record<District, string> = {
  downtown: "NAWABGANJ CENTRAL",
  mid: "KATRA BAZAAR",
  residential: "LALBAGH HILLS",
  industrial: "FARAKKA DOCKS",
  park: "HAZARDUARI GARDENS",
  plaza: "CHINMOY PLAZA",
  military: "ARMY BASE - RESTRICTED",
  rail: "WELCOME JUNCTION",
  club: "WELCOME DISCO CLUB",
  dragon: "DRAGON LAIR - DANGER!",
  temple: "TEMPLE HILL",
  himalaya: "THE HIMALAYAS",
  haunted: "HAUNTED HOUSE - DANGER!",
  fair: "WELCOME FUNFAIR",
  waterpark: "SPLASH WATER PARK",
  sunport: "SUNSET PORT",
  ...NEW_DISTRICT_NAMES,
};

export interface Pickup {
  type: PickupType;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  icon: THREE.Object3D;
  taken: boolean;
  phase: number;
}

export interface Chunk {
  bi: number;
  bj: number;
  group: THREE.Group;
  colliders: Collider[];
  pickups: Pickup[];
  geos: THREE.BufferGeometry[];
  district: District;
  anims: Anim[];
}

export function districtOf(bi: number, bj: number): District {
  if (bj === RAIL_ROW) return "rail";
  for (const p of PLACES) for (const bl of p.blocks) if (bl[0] === bi && bl[1] === bj) return p.district;
  const d = townDist(bi, bj);
  const r = hash01(bi, bj, 11);
  if (d < 1.5) return "downtown";
  if (d < 3.2) return r < 0.1 ? "park" : r < 0.8 ? "downtown" : "mid";
  if (d < 7) return r < 0.14 ? "park" : r < 0.5 ? "mid" : r < 0.62 ? "downtown" : r < 0.8 ? "residential" : "mid";
  if (r < 0.08) return "park";
  if (r < 0.28) return "industrial";
  if (r < 0.4) return "mid";
  return "residential";
}

/** traffic signal: 0 green, 1 amber, 2 red for traffic travelling along axis (0 = along z, 1 = along x) */
export function signalState(t: number, axis: 0 | 1): number {
  const c = ((t % 24) + 24) % 24;
  if (axis === 0) return c < 10 ? 0 : c < 12 ? 1 : 2;
  return c >= 12 && c < 22 ? 0 : c >= 22 ? 1 : 2;
}

/* ------------------------------------------------------------------ */

const UBOX = new THREE.BoxGeometry(1, 1, 1);
const UCYL6 = new THREE.CylinderGeometry(1, 1, 1, 6);
const UCYL10 = new THREE.CylinderGeometry(1, 1, 1, 10);
const UICO = new THREE.IcosahedronGeometry(1, 1);
const UCONE8 = new THREE.ConeGeometry(1, 1, 8);
const UCONE4 = new THREE.ConeGeometry(1, 1, 4);
UCONE4.rotateY(Math.PI / 4);
const UPLANE = new THREE.PlaneGeometry(1, 1);

class Batch {
  geos: THREE.BufferGeometry[] = [];
  box(w: number, h: number, d: number, x: number, yb: number, z: number, color: number, ry = 0) {
    this.geos.push(part(UBOX, color, x, yb + h / 2, z, 0, ry, 0, w, h, d));
  }
  boxR(w: number, h: number, d: number, x: number, yb: number, z: number, color: number, rx = 0, ry = 0, rz = 0) {
    this.geos.push(part(UBOX, color, x, yb + h / 2, z, rx, ry, rz, w, h, d));
  }
  cyl(r: number, h: number, x: number, yb: number, z: number, color: number, hi = false) {
    this.geos.push(part(hi ? UCYL10 : UCYL6, color, x, yb + h / 2, z, 0, 0, 0, r, h, r));
  }
  cone(r: number, h: number, x: number, yb: number, z: number, color: number, four = false, sx = 1, sz = 1) {
    this.geos.push(part(four ? UCONE4 : UCONE8, color, x, yb + h / 2, z, 0, 0, 0, r * sx, h, r * sz));
  }
  ico(r: number, x: number, y: number, z: number, color: number, sy = 0.9) {
    this.geos.push(part(UICO, color, x, y, z, 0, Math.random() * 3, 0, r, r * sy, r));
  }
  plane(w: number, h: number, x: number, y: number, z: number, color: number, rx: number, ry: number) {
    this.geos.push(part(UPLANE, color, x, y, z, rx, ry, 0, w, h, 1));
  }
  raw(g: THREE.BufferGeometry, color: number) {
    this.geos.push(part(g, color));
  }
  build(mat: THREE.Material, out: THREE.BufferGeometry[], group: THREE.Group, cast: boolean, receive = true) {
    if (!this.geos.length) return null;
    const g = mergeGeometries(this.geos, false)!;
    this.geos.forEach((x) => x.dispose());
    out.push(g);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    group.add(m);
    return m;
  }
}

function walls(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, tw: number, th: number, uo: number, vo: number) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const faces: [number, number, number, number, number, number][] = [
    [x0, z1, x1, z1, 0, 1],
    [x1, z0, x0, z0, 0, -1],
    [x1, z1, x1, z0, 1, 0],
    [x0, z0, x0, z1, -1, 0],
  ];
  faces.forEach((f, i) => {
    const [ax, az, bx, bz, nx, nz] = f;
    const len = Math.hypot(bx - ax, bz - az);
    const u0 = uo + i * 0.25;
    const u1 = u0 + len / tw;
    const v0 = vo;
    const v1 = vo + (y1 - y0) / th;
    const P = [
      [ax, y0, az, u0, v0],
      [bx, y0, bz, u1, v0],
      [bx, y1, bz, u1, v1],
      [ax, y0, az, u0, v0],
      [bx, y1, bz, u1, v1],
      [ax, y1, az, u0, v1],
    ];
    for (const p of P) {
      pos.push(p[0], p[1], p[2]);
      nor.push(nx, 0, nz);
      uv.push(p[3], p[4]);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

export type FacadeKind = "glass" | "brick" | "concrete" | "stucco";
const TINTS: Record<FacadeKind, number[]> = {
  glass: [0xffffff, 0xd8f0ff, 0xc8e0ff, 0xe8e8e8, 0xb8ffe8, 0xffe8d0],
  brick: [0xffffff, 0xe8c8b0, 0xd9d0c8, 0xf0d8c0, 0xc8a898],
  concrete: [0xffffff, 0xf2e8d8, 0xd8e0e8, 0xcfcfcf, 0xe8dcc0],
  stucco: [0xffffff, 0xffe6c8, 0xd8f0d8, 0xffd8d8, 0xd8e4ff, 0xf4f0b8, 0xe0d0f0],
};
const ROOF_COLORS = [0x55575a, 0x6a6a68, 0x3f4144, 0x7a7670];
const CONTAINER_COLORS = [0xb5362d, 0x2b5ea8, 0xd49a1a, 0x2f7d4f, 0xc9c9c9, 0x6a3e8e, 0xd25a1c];
const LEAF = [0x2f6b2c, 0x3f7d33, 0x4c8a3a, 0x5a9440, 0x2a5e30, 0x6b9a3c];
const LEAF_AUTUMN = [0xb5651d, 0xc9892a, 0x9a4a1e];

interface Build {
  rnd: Rnd;
  fb: Record<FacadeKind, Batch>;
  store: Batch;
  plain: Batch;
  glow: Batch;
  sigX: Batch;
  sigZ: Batch;
  colliders: Collider[];
  geos: THREE.BufferGeometry[];
  extra: THREE.Object3D[];
  lampA: Batch;
  lampB: Batch;
  neon: Batch;
  lava: Batch;
  anims: Anim[];
  bonus: { type: PickupType; x: number; y: number; z: number }[];
}

export interface Mats {
  facade: Record<FacadeKind, THREE.MeshStandardMaterial>;
  store: THREE.MeshStandardMaterial;
  plain: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  sigX: THREE.MeshBasicMaterial;
  sigZ: THREE.MeshBasicMaterial;
  grass: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  lampA: THREE.MeshBasicMaterial;
  lampB: THREE.MeshBasicMaterial;
  rail: THREE.MeshStandardMaterial;
  neon: THREE.MeshBasicMaterial;
  lava: THREE.MeshBasicMaterial;
  water2: THREE.MeshStandardMaterial;
}

function addCollider(b: Build, x0: number, z0: number, x1: number, z1: number, h: number) {
  b.colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h });
}

/** Adds a textured building volume. Returns roof height. */
function addVolume(b: Build, cx: number, cz: number, w: number, d: number, y0: number, floors: number, kind: FacadeKind, tint: number, store: boolean, withCollider = true) {
  const w4 = Math.max(8, Math.round(w / 4) * 4);
  const d4 = Math.max(8, Math.round(d / 4) * 4);
  const x0 = cx - w4 / 2,
    x1 = cx + w4 / 2,
    z0 = cz - d4 / 2,
    z1 = cz + d4 / 2;
  const h = floors * 3.5;
  const uo = Math.floor(b.rnd() * 4) / 4;
  const vo = Math.floor(b.rnd() * 4) / 4;
  b.fb[kind].raw(walls(x0, z0, x1, z1, y0, y0 + h, 16, 14, uo, vo), tint);
  if (store && y0 === 0) {
    b.store.raw(walls(x0 - 0.12, z0 - 0.12, x1 + 0.12, z1 + 0.12, 0, 4.5, 16, 4.5, Math.floor(b.rnd() * 4) / 4, 0), 0xffffff);
    b.plain.box(w4 + 0.7, 0.28, d4 + 0.7, cx, 4.5, cz, 0x6f6c66);
  }
  const top = y0 + h;
  const roofCol = pick(b.rnd, ROOF_COLORS);
  b.plain.box(w4 + 0.3, 0.5, d4 + 0.3, cx, top, cz, roofCol);
  if (withCollider) addCollider(b, x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, top + 0.5);
  return { top: top + 0.5, x0, x1, z0, z1, w: w4, d: d4 };
}

function roofClutter(b: Build, x0: number, x1: number, z0: number, z1: number, top: number, tall: boolean) {
  const n = Math.floor(b.rnd() * 3);
  for (let i = 0; i < n; i++) {
    const x = rr(b.rnd, x0 + 2.5, x1 - 2.5);
    const z = rr(b.rnd, z0 + 2.5, z1 - 2.5);
    if (b.rnd() < 0.7) b.plain.box(rr(b.rnd, 1.6, 3), rr(b.rnd, 0.9, 1.6), rr(b.rnd, 1.6, 3), x, top, z, 0x8d9094);
    else {
      b.plain.cyl(1.4, 2.2, x, top + 1.4, z, 0x7d5a3d, true);
      for (const s of [-1, 1]) b.plain.box(0.15, 1.4, 0.15, x + s, top, z + s, 0x333333);
    }
  }
  if (tall && b.rnd() < 0.7) {
    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2;
    b.plain.cyl(0.12, 12 + b.rnd() * 14, x, top, z, 0xb9b9b9);
    b.plain.box(0.5, 0.5, 0.5, x, top + 10, z, 0xff3030);
  }
}

function addTree(b: Build, x: number, z: number, s: number, conifer = false, autumn = false) {
  const lc = autumn ? LEAF_AUTUMN : LEAF;
  b.plain.cyl(0.17 * s, 2.8 * s, x, 0, z, 0x5a3d26);
  if (conifer) {
    for (let i = 0; i < 3; i++) b.plain.cone((2.1 - i * 0.55) * s, 2.6 * s, x, (1.6 + i * 1.7) * s, z, pick(b.rnd, [0x1f4d2b, 0x25582f, 0x2b6234]));
  } else {
    for (let i = 0; i < 3; i++) b.plain.ico((1.5 + b.rnd() * 0.6) * s, x + (b.rnd() - 0.5) * 1.3 * s, (3.4 + i * 0.75) * s, z + (b.rnd() - 0.5) * 1.3 * s, pick(b.rnd, lc));
  }
  addCollider(b, x - 0.3, z - 0.3, x + 0.3, z + 0.3, 6);
}

function addLamp(b: Build, x: number, z: number, dx: number, dz: number) {
  b.plain.cyl(0.09, 7.2, x, 0, z, 0x3a3d42);
  b.plain.box(Math.abs(dx) > 0 ? 1.8 : 0.12, 0.1, Math.abs(dz) > 0 ? 1.8 : 0.12, x + dx * 0.9, 7.1, z + dz * 0.9, 0x3a3d42);
  b.plain.box(0.55, 0.14, 0.55, x + dx * 1.8, 6.98, z + dz * 1.8, 0xe9e6d8);
  b.glow.plane(3.2, 3.2, x + dx * 1.8, 6.8, z + dz * 1.8, 0xffc880, 0, 0);
  b.glow.plane(3.2, 3.2, x + dx * 1.8, 6.8, z + dz * 1.8, 0xffc880, 0, Math.PI / 2);
  b.glow.plane(16, 16, x + dx * 2.5, 0.08, z + dz * 2.5, 0xffc880, -Math.PI / 2, 0);
  addCollider(b, x - 0.2, z - 0.2, x + 0.2, z + 0.2, 7);
}

function addSignal(b: Build, x: number, z: number) {
  b.plain.cyl(0.08, 5.4, x, 0, z, 0x2e3136);
  b.plain.box(0.46, 1.1, 0.46, x, 4.6, z, 0x121316);
  const q = (bt: Batch, px: number, pz: number, ry: number) => bt.plane(0.36, 0.36, px, 5.0, pz, 0xffffff, 0, ry);
  q(b.sigZ, x, z + 0.24, 0);
  q(b.sigZ, x, z - 0.24, Math.PI);
  q(b.sigX, x + 0.24, z, Math.PI / 2);
  q(b.sigX, x - 0.24, z, -Math.PI / 2);
  addCollider(b, x - 0.2, z - 0.2, x + 0.2, z + 0.2, 5.5);
}

function lots(x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, gap: number, rnd: Rnd) {
  const xs = [x0];
  for (let i = 1; i < nx; i++) xs.push(x0 + (x1 - x0) * (i / nx + (rnd() - 0.5) * 0.14));
  xs.push(x1);
  const zs = [z0];
  for (let i = 1; i < nz; i++) zs.push(z0 + (z1 - z0) * (i / nz + (rnd() - 0.5) * 0.14));
  zs.push(z1);
  const out: { x0: number; z0: number; x1: number; z1: number }[] = [];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      out.push({
        x0: xs[i] + (i > 0 ? gap / 2 : 0),
        x1: xs[i + 1] - (i < nx - 1 ? gap / 2 : 0),
        z0: zs[j] + (j > 0 ? gap / 2 : 0),
        z1: zs[j + 1] - (j < nz - 1 ? gap / 2 : 0),
      });
  return out;
}

function addContainers(b: Build, x0: number, z0: number, x1: number, z1: number) {
  const rnd = b.rnd;
  for (let x = x0 + 3.2; x < x1 - 3.2; x += 2.7) {
    for (let z = z0 + 4; z < z1 - 4; z += 6.6) {
      if (rnd() < 0.35) continue;
      const stack = 1 + Math.floor(rnd() * 3);
      const col = pick(rnd, CONTAINER_COLORS);
      for (let k = 0; k < stack; k++) {
        b.plain.box(2.5, 2.6, 6.1, x, k * 2.6, z, col);
        b.plain.box(2.52, 0.12, 6.12, x, k * 2.6 + 1.2, z, 0x222222);
      }
      addCollider(b, x - 1.25, z - 3.05, x + 1.25, z + 3.05, stack * 2.6);
    }
  }
}

/* ------------------------------------------------------------------ */

function genDowntown(b: Build, x0: number, z0: number, x1: number, z1: number) {
  const rnd = b.rnd;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  if (rnd() < 0.42) {
    const fl = 2 + Math.floor(rnd() * 3);
    const kind = pick(b.rnd, ["concrete", "glass", "brick"] as FacadeKind[]);
    const base = addVolume(b, cx, cz, x1 - x0 - 2, z1 - z0 - 2, 0, fl, kind, pick(rnd, TINTS[kind]), true);
    const tk = pick(b.rnd, ["glass", "glass", "concrete"] as FacadeKind[]);
    const tw = Math.round(rr(rnd, 36, 52) / 4) * 4;
    const td = Math.round(rr(rnd, 36, 52) / 4) * 4;
    const tf = 14 + Math.floor(rnd() * 28);
    const t = addVolume(b, cx, cz, tw, td, base.top - 0.5, tf, tk, pick(rnd, TINTS[tk]), false, false);
    // overall tall collider
    addCollider(b, cx - tw / 2 - 0.2, cz - td / 2 - 0.2, cx + tw / 2 + 0.2, cz + td / 2 + 0.2, t.top);
    if (rnd() < 0.6) {
      const c = addVolume(b, cx, cz, 24, 24, t.top - 0.5, 4 + Math.floor(rnd() * 5), tk, pick(rnd, TINTS[tk]), false, false);
      roofClutter(b, c.x0, c.x1, c.z0, c.z1, c.top, true);
    } else roofClutter(b, t.x0, t.x1, t.z0, t.z1, t.top, true);
    roofClutter(b, base.x0, base.x1, base.z0, base.z1, base.top, false);
  } else {
    for (const l of lots(x0, z0, x1, z1, 2, 2, 5, rnd)) {
      const kind = pick(b.rnd, ["glass", "glass", "concrete", "brick"] as FacadeKind[]);
      const fl = 8 + Math.floor(rnd() * 22);
      const v = addVolume(b, (l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, l.x1 - l.x0 - 1, l.z1 - l.z0 - 1, 0, fl, kind, pick(rnd, TINTS[kind]), true);
      if (fl > 14 && rnd() < 0.5) {
        const t = addVolume(b, (v.x0 + v.x1) / 2, (v.z0 + v.z1) / 2, v.w - 8, v.d - 8, v.top - 0.5, 3 + Math.floor(rnd() * 5), kind, pick(rnd, TINTS[kind]), false, false);
        roofClutter(b, t.x0, t.x1, t.z0, t.z1, t.top, true);
      } else roofClutter(b, v.x0, v.x1, v.z0, v.z1, v.top, fl > 14);
    }
  }
}

function genMid(b: Build, x0: number, z0: number, x1: number, z1: number) {
  const rnd = b.rnd;
  const nx = rnd() < 0.5 ? 2 : 3;
  const nz = rnd() < 0.5 ? 2 : 3;
  for (const l of lots(x0, z0, x1, z1, nx, nz, 3.5, rnd)) {
    if (rnd() < 0.08) {
      addTree(b, (l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, 1.1);
      continue;
    }
    const kind = pick(b.rnd, ["brick", "brick", "concrete", "concrete", "glass"] as FacadeKind[]);
    const fl = 3 + Math.floor(rnd() * 7);
    const v = addVolume(b, (l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, l.x1 - l.x0 - 0.5, l.z1 - l.z0 - 0.5, 0, fl, kind, pick(rnd, TINTS[kind]), rnd() < 0.85);
    roofClutter(b, v.x0, v.x1, v.z0, v.z1, v.top, false);
  }
}

function genResidential(b: Build, x0: number, z0: number, x1: number, z1: number) {
  const rnd = b.rnd;
  const autumn = rnd() < 0.2;
  for (const l of lots(x0, z0, x1, z1, 3, 3, 2, rnd)) {
    const cx = (l.x0 + l.x1) / 2;
    const cz = (l.z0 + l.z1) / 2;
    const r = rnd();
    if (r < 0.1) {
      for (let i = 0; i < 2; i++) addTree(b, cx + rr(rnd, -5, 5), cz + rr(rnd, -5, 5), rr(rnd, 1, 1.4), rnd() < 0.4, autumn);
      continue;
    }
    const w = pick(rnd, [12, 16]);
    const d = pick(rnd, [8, 12]);
    const fl = rnd() < 0.55 ? 1 : 2;
    const jx = rr(rnd, -1.5, 1.5);
    const jz = rr(rnd, -1.5, 1.5);
    const v = addVolume(b, cx + jx, cz + jz, w, d, 0, fl, "stucco", pick(rnd, TINTS.stucco), false);
    // hip roof
    const rh = rr(rnd, 2.2, 3.4);
    const rc = pick(rnd, [0x8a3b2a, 0x5a4a44, 0x4a4f55, 0x7a5a3a]);
    b.plain.cone(1, rh, cx + jx, v.top - 0.5, cz + jz, rc, true, (v.w / 2 + 0.7) / 0.7071, (v.d / 2 + 0.7) / 0.7071);
    if (rnd() < 0.5) b.plain.box(0.8, rh + 1.2, 0.8, cx + jx + v.w * 0.2, v.top - 0.5, cz + jz, 0x7a4b3a);
    for (let i = 0; i < 1 + Math.floor(rnd() * 2); i++) {
      const tx = rnd() < 0.5 ? l.x0 + 2 : l.x1 - 2;
      const tz = rr(rnd, l.z0 + 2, l.z1 - 2);
      addTree(b, tx, tz, rr(rnd, 0.9, 1.3), rnd() < 0.3, autumn);
    }
  }
}

function genIndustrial(b: Build, x0: number, z0: number, x1: number, z1: number) {
  const rnd = b.rnd;
  const mode = rnd();
  if (mode < 0.5) {
    const vsplit = rnd() < 0.5;
    const w = (x1 - x0) * (vsplit ? 0.55 : 0.9);
    const d = (z1 - z0) * (vsplit ? 0.9 : 0.5);
    const v = addVolume(b, x0 + w / 2 + 1, z0 + d / 2 + 1, w, d, 0, 2 + Math.floor(rnd() * 2), "concrete", pick(rnd, [0xbfc2b8, 0xa9b4bb, 0xd2c6a6]), false);
    roofClutter(b, v.x0, v.x1, v.z0, v.z1, v.top, false);
    if (vsplit) addContainers(b, x0 + w + 4, z0, x1, z1);
    else addContainers(b, x0, z0 + d + 4, x1, z1);
    if (rnd() < 0.5) {
      b.plain.cyl(1.2, 30, x1 - 6, 0, z1 - 6, 0x8a8d90, true);
      addCollider(b, x1 - 7.2, z1 - 7.2, x1 - 4.8, z1 - 4.8, 30);
    }
  } else if (mode < 0.8) {
    for (const l of lots(x0, z0, x1, z1, 1, 2, 4, rnd)) {
      const v = addVolume(b, (l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2, l.x1 - l.x0 - 2, l.z1 - l.z0 - 2, 0, 2 + Math.floor(rnd() * 2), "concrete", pick(rnd, [0xbfc2b8, 0xd2c6a6, 0xa9b4bb]), false);
      roofClutter(b, v.x0, v.x1, v.z0, v.z1, v.top, false);
    }
  } else {
    addContainers(b, x0, z0, x1, z1);
    for (let i = 0; i < 2; i++) {
      const tx = x0 + 10 + i * 24;
      b.plain.cyl(7, 11, tx, 0, z0 + 12, 0xc9c9c2, true);
      addCollider(b, tx - 7, z0 + 5, tx + 7, z0 + 19, 11);
    }
  }
}

function genPark(b: Build, x0: number, z0: number, x1: number, z1: number) {
  const rnd = b.rnd;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  // paths
  b.plain.box(x1 - x0, 0.08, 4, cx, 0, cz, 0xb8b09c);
  b.plain.box(4, 0.08, z1 - z0, cx, 0, cz, 0xb8b09c);
  // benches & lamps
  for (const s of [-1, 1]) {
    b.plain.box(2.2, 0.1, 0.6, cx + s * 9, 0.45, cz + 2.8, 0x6b4a2a);
    b.plain.box(2.2, 0.5, 0.1, cx + s * 9, 0.5, cz + 3.1, 0x6b4a2a);
    addLamp(b, cx + s * 14, cz - 2.6, 0, -1);
  }
  for (let i = 0; i < 42; i++) {
    const x = rr(rnd, x0 + 2, x1 - 2);
    const z = rr(rnd, z0 + 2, z1 - 2);
    if (Math.abs(x - cx) < 5 && Math.abs(z - cz) < 80) continue;
    if (Math.abs(z - cz) < 5) continue;
    if (Math.hypot(x - (cx + 22), z - (cz + 22)) < 13) continue;
    addTree(b, x, z, rr(rnd, 0.9, 1.6), rnd() < 0.3);
  }
}


/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Special places: Chinmoy house plaza, army camp, railway station    */
/* ------------------------------------------------------------------ */

const signMats: Record<string, THREE.MeshStandardMaterial> = {};
export function getSignMat(kind: SignKind) {
  if (!signMats[kind]) {
    const t = makeSignTexture(kind);
    signMats[kind] = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5, metalness: 0.1 });
  }
  return signMats[kind];
}
export function setSignGlow(n: number) {
  for (const m of Object.values(signMats)) m.emissiveIntensity = 0.3 + n * 1.2;
}

function addSignMesh(b: Build, kind: SignKind, w: number, h: number, x: number, y: number, z: number, ry: number) {
  const g = new THREE.PlaneGeometry(w, h);
  const m = new THREE.Mesh(g, getSignMat(kind));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  b.extra.push(m);
  b.geos.push(g);
}

function genPlaza(b: Build, x0: number, z0: number, x1: number, z1: number) {
  const cx = HOUSE.cx;
  b.plain.box(x1 - x0, 0.06, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, 0xb4ad9c);
  b.plain.box(10, 0.09, 34, cx, 0, 30, 0xdcd3bd);
  for (let i = 0; i < 7; i++) b.plain.box(10.6, 0.1, 0.25, cx, 0, 14 + i * 5, 0xb8ab8a);

  // the house
  const v = addVolume(b, cx, HOUSE.cz, 32, 22, 0, 2, "stucco", 0xfff0cc, false);
  const pt = v.top;
  b.plain.box(v.w + 0.3, 0.9, 0.3, cx, pt, v.z0, 0xf3ecd9);
  b.plain.box(v.w + 0.3, 0.9, 0.3, cx, pt, v.z1, 0xf3ecd9);
  b.plain.box(0.3, 0.9, v.d, v.x0, pt, HOUSE.cz, 0xf3ecd9);
  b.plain.box(0.3, 0.9, v.d, v.x1, pt, HOUSE.cz, 0xf3ecd9);

  // giant "CHINMOY" signboard standing on the roof, facing the plaza
  const sw = 30,
    sh = 7.4;
  const sz = v.z0 + 1.0;
  const base = pt + 0.9 + 0.5;
  for (const px of [-13, -6.5, 0, 6.5, 13]) b.plain.box(0.4, 1.9, 0.4, cx + px, pt, sz + 0.9, 0x34343a);
  b.plain.box(sw + 0.6, sh + 0.6, 0.35, cx, base - 0.3, sz + 0.5, 0x1d1d22);
  addSignMesh(b, "chinmoy", sw, sh, cx, base + sh / 2, sz + 0.3, Math.PI);
  b.plain.box(sw + 0.9, 0.35, 0.5, cx, base + sh, sz + 0.15, 0xd9a521);
  b.plain.box(sw + 0.9, 0.35, 0.5, cx, base - 0.35, sz + 0.15, 0xd9a521);
  for (const sx of [-1, 1]) b.plain.box(0.35, sh + 0.7, 0.5, cx + sx * (sw / 2 + 0.3), base - 0.35, sz + 0.15, 0xd9a521);
  for (const px of [-12, -6, 0, 6, 12]) {
    b.plain.box(0.5, 0.3, 0.7, cx + px, base + sh + 0.35, sz - 0.4, 0xe9e6d8);
    b.glow.plane(7, 7, cx + px, base + sh + 0.1, sz - 1.0, 0xffd890, 0, Math.PI);
  }

  // door, steps, porch
  b.plain.box(3.6, 3.7, 0.2, cx, 0.06, v.z0 - 0.08, 0xe9dfc8);
  b.plain.box(3.0, 3.3, 0.3, cx, 0.06, v.z0 - 0.15, 0x3a2414);
  b.plain.box(9, 0.18, 4.4, cx, 0.06, v.z0 - 2.2, 0xcfc8b6);
  b.plain.box(7, 0.18, 3.0, cx, 0.24, v.z0 - 1.5, 0xc4bca8);
  b.plain.box(13, 0.4, 4.4, cx, 3.8, v.z0 - 2.2, 0xe6dfcc);
  for (const px of [-5.4, -1.9, 1.9, 5.4]) {
    b.plain.cyl(0.25, 3.8, cx + px, 0, v.z0 - 3.9, 0xf3ecd9, true);
    addCollider(b, cx + px - 0.3, v.z0 - 4.2, cx + px + 0.3, v.z0 - 3.6, 3.8);
  }
  // hedges, fountains, benches, trees, lamps
  for (const sx of [-1, 1]) {
    b.plain.box(8, 1.0, 1.2, cx + sx * 13, 0, v.z0 - 6.5, 0x2f6b2c);
    addCollider(b, cx + sx * 13 - 4, v.z0 - 7.1, cx + sx * 13 + 4, v.z0 - 5.9, 1.0);
    const fx = cx + sx * 24,
      fz = 36;
    b.plain.cyl(3.2, 0.6, fx, 0, fz, 0xaaa49a, true);
    b.plain.cyl(2.8, 0.62, fx, 0, fz, 0x3f86a8, true);
    b.plain.cyl(0.4, 2.4, fx, 0, fz, 0xd0cabc, true);
    b.plain.cyl(1.0, 0.25, fx, 2.2, fz, 0xd0cabc, true);
    addCollider(b, fx - 3.2, fz - 3.2, fx + 3.2, fz + 3.2, 0.6);
    b.plain.box(2.2, 0.1, 0.6, cx + sx * 15, 0.45, 24, 0x6b4a2a);
    b.plain.box(2.2, 0.5, 0.1, cx + sx * 15, 0.5, 24.35, 0x6b4a2a);
    addLamp(b, cx + sx * 7, 20, sx, 0);
    addLamp(b, cx + sx * 7, 40, sx, 0);
  }
  for (const [tx, tz, s] of [[20, 30, 1.3], [80, 30, 1.3], [19, 56, 1.4], [81, 56, 1.4], [22, 80, 1.3], [78, 80, 1.3], [50, 82, 1.2], [35, 82, 1.1], [65, 82, 1.1]] as [number, number, number][]) addTree(b, tx, tz, s, false);
}

function genMilitary(b: Build) {
  const { x0, x1, z0, z1 } = CAMP;
  const T = 0.8;
  // dirt ground
  b.plain.box(x1 - x0, 0.05, z1 - z0, CAMP.cx, 0, CAMP.cz, 0x8b8260);
  // perimeter walls (gate on the west side)
  const wall = (ax: number, az: number, bx: number, bz: number) => {
    b.plain.box(bx - ax, 3.2, bz - az, (ax + bx) / 2, 0, (az + bz) / 2, 0x9a9a92);
    b.plain.box(bx - ax + 0.2, 0.25, bz - az + 0.2, (ax + bx) / 2, 3.2, (az + bz) / 2, 0x6d6d68);
    addCollider(b, ax, az, bx, bz, 3.45);
  };
  wall(x0, z0, x1, z0 + T);
  wall(x0, z1 - T, x1, z1);
  wall(x1 - T, z0, x1, z1);
  wall(x0, z0, x0 + T, 44);
  wall(x0, 56, x0 + T, z1);
  // gate gantry + sign
  for (const gz of [44.2, 55.8]) {
    b.plain.box(1.0, 5.6, 1.0, x0 + 0.4, 0, gz, 0x6d6d68);
    addCollider(b, x0 - 0.1, gz - 0.5, x0 + 0.9, gz + 0.5, 5.6);
  }
  b.plain.box(0.8, 0.8, 13.2, x0 + 0.4, 5.0, 50, 0x55555a);
  addSignMesh(b, "army", 11, 2.6, x0 - 0.1, 3.6, 50, -Math.PI / 2);
  addSignMesh(b, "army", 11, 2.6, x0 + 0.95, 3.6, 50, Math.PI / 2);
  // watch towers
  for (const [tx, tz] of CAMP.towers) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.plain.box(0.3, 7, 0.3, tx + sx * 1.4, 0, tz + sz * 1.4, 0x4a4f55);
    b.plain.box(3.8, 0.25, 3.8, tx, 7, tz, 0x5a5f64);
    b.plain.box(3.8, 0.9, 0.08, tx, 7.25, tz - 1.86, 0x3d4a2a);
    b.plain.box(3.8, 0.9, 0.08, tx, 7.25, tz + 1.86, 0x3d4a2a);
    b.plain.box(0.08, 0.9, 3.8, tx - 1.86, 7.25, tz, 0x3d4a2a);
    b.plain.box(0.08, 0.9, 3.8, tx + 1.86, 7.25, tz, 0x3d4a2a);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.plain.box(0.15, 2.3, 0.15, tx + sx * 1.8, 7.25, tz + sz * 1.8, 0x3d4a2a);
    b.plain.box(4.4, 0.25, 4.4, tx, 9.55, tz, 0x3d4a2a);
    b.glow.plane(11, 11, tx, 9.2, tz, 0xfff0c0, 0, 0);
    b.glow.plane(11, 11, tx, 9.2, tz, 0xfff0c0, 0, Math.PI / 2);
    addCollider(b, tx - 1.9, tz - 1.9, tx + 1.9, tz + 1.9, 7.25);
  }
  // buildings
  const bk = addVolume(b, 240, 24, 32, 10, 0, 1, "concrete", 0xa9b58a, false);
  roofClutter(b, bk.x0, bk.x1, bk.z0, bk.z1, bk.top, false);
  const hq = addVolume(b, 271, 28, 20, 12, 0, 2, "concrete", 0x93a37a, false);
  roofClutter(b, hq.x0, hq.x1, hq.z0, hq.z1, hq.top, true);
  // tents
  for (const [tx, tz] of [[232, 72], [241, 78], [250, 72], [232, 82], [241, 68], [250, 82]] as [number, number][]) {
    b.plain.cone(3.2, 2.7, tx, 0, tz, 0x6b7a47, true, 1, 1.25);
    addCollider(b, tx - 2.1, tz - 2.5, tx + 2.1, tz + 2.5, 2.2);
  }
  // sandbag bunkers near the gate
  for (const [bx, bz] of [[219, 38], [219, 62], [224, 33], [224, 67]] as [number, number][]) {
    b.plain.box(4.2, 1.1, 1.0, bx, 0, bz, 0xb9a878);
    b.plain.box(3.6, 0.5, 0.9, bx, 1.1, bz, 0xb09f70);
    addCollider(b, bx - 2.1, bz - 0.5, bx + 2.1, bz + 0.5, 1.4);
  }
  // helipads
  for (const [px, pz] of CAMP.pads) {
    b.plain.cyl(6.6, 0.14, px, 0, pz, 0x4b4e53, true);
    b.plain.box(0.7, 0.17, 4.2, px - 1.3, 0, pz, 0xf0e24a);
    b.plain.box(0.7, 0.17, 4.2, px + 1.3, 0, pz, 0xf0e24a);
    b.plain.box(2.0, 0.17, 0.7, px, 0, pz, 0xf0e24a);
  }
  // fuel tanks, radar, flag, ammo crates
  for (const [fx, fz] of [[280, 46], [280, 56]] as [number, number][]) {
    b.plain.cyl(3, 5, fx, 0, fz, 0x8a8f92, true);
    addCollider(b, fx - 3, fz - 3, fx + 3, fz + 3, 5);
  }
  b.plain.cyl(0.15, 8, 230, 0, 48, 0x666a6e);
  b.plain.cone(1.9, 0.9, 230, 8, 48, 0xd5d5d5);
  addCollider(b, 229.5, 47.5, 230.5, 48.5, 8);
  b.plain.cyl(0.08, 9, 222, 0, 50, 0xcccccc);
  b.plain.box(1.8, 1.1, 0.05, 222.9, 7.9, 50, 0xc0392b);
  for (const [cx2, cz2] of [[262, 84], [265, 84], [263.5, 84]] as [number, number][]) b.plain.box(1.5, 1.1, 1.1, cx2, 0, cz2, 0x6b5a2a);
  for (const [lx, lz] of [[225, 20], [225, 80], [275, 80], [262, 50]] as [number, number][]) addLamp(b, lx, lz, 0, 1);
}

function genRail(b: Build, bi: number, x0: number, z0: number, x1: number, z1: number) {
  const rnd = b.rnd;
  const gx0 = bi * S;
  const station = bi === 0;
  if (x1 - x0 > 8 && z1 - z0 > 8) {
    if (!station) {
      for (const zz of [z0, z1 - 0.4]) {
        b.plain.box(x1 - x0, 1.3, 0.4, (x0 + x1) / 2, 0, zz + 0.2, 0x8c8a84);
        addCollider(b, x0, zz, x1, zz + 0.4, 1.3);
      }
      const n = 4 + Math.floor(rnd() * 4);
      for (let i = 0; i < n; i++) addTree(b, rr(rnd, x0 + 3, x1 - 3), rnd() < 0.5 ? rr(rnd, z0 + 3, z0 + 14) : rr(rnd, z1 - 14, z1 - 3), rr(rnd, 0.9, 1.4), rnd() < 0.3);
      if (rnd() < 0.45) {
        const v = addVolume(b, rr(rnd, x0 + 14, x1 - 14), z1 - 14, 10, 8, 0, 1, "concrete", pick(rnd, [0xd2c6a6, 0xbfc2b8]), false);
        roofClutter(b, v.x0, v.x1, v.z0, v.z1, v.top, false);
      }
      if (rnd() < 0.35) addContainers(b, x0 + 2, z0 + 2, x0 + 26, z0 + 26);
    } else {
      // station: island platform between the two tracks, canopy, hall
      const px = STATION_X,
        pl = STATION_LEN,
        pz = RAIL_ROW * S + 50;
      b.plain.box(pl, 0.55, 6.8, px, 0, pz, 0xcfcabc);
      b.colliders.push({ minX: px - pl / 2, maxX: px + pl / 2, minZ: pz - 3.4, maxZ: pz + 3.4, h: 0.55, walk: true });
      for (const sd of [-1, 1]) b.plain.box(pl, 0.57, 0.28, px, 0, pz + sd * 3.1, 0xe0b72a);
      b.plain.box(pl - 8, 0.3, 7.8, px, 4.5, pz, 0x3c5a7a);
      b.plain.box(pl - 8, 0.12, 8.2, px, 4.8, pz, 0xdfe3e8);
      for (let x = px - pl / 2 + 6; x <= px + pl / 2 - 5; x += 12) {
        for (const sd of [-1, 1]) {
          b.plain.cyl(0.16, 4.5, x, 0.55, pz + sd * 2.4, 0x55595e);
          addCollider(b, x - 0.2, pz + sd * 2.4 - 0.2, x + 0.2, pz + sd * 2.4 + 0.2, 4.5);
        }
        b.plain.box(2.2, 0.1, 0.55, x + 3, 0.95, pz, 0x6b4a2a);
        b.plain.box(2.2, 0.45, 0.1, x + 3, 1.0, pz - 0.3, 0x6b4a2a);
        b.glow.plane(5, 5, x, 4.2, pz, 0xfff0c0, -Math.PI / 2, 0);
      }
      addSignMesh(b, "station", 9, 2.25, px, 3.6, pz - 3.95, Math.PI);
      addSignMesh(b, "station", 9, 2.25, px, 3.6, pz + 3.95, 0);
      // station hall on the south side
      const hall = addVolume(b, px, 273, 36, 14, 0, 2, "brick", 0xffffff, false);
      addSignMesh(b, "station", 18, 4.5, px, 5.4, hall.z0 - 0.08, Math.PI);
      roofClutter(b, hall.x0, hall.x1, hall.z0, hall.z1, hall.top, false);
      b.plain.box(5, 0.09, 10, px, 0, pz + 9.5, 0xb8b09c);
      b.plain.box(4, 0.09, 20, px, 0, pz - 14, 0xb8b09c);
      for (const lx of [px - 24, px + 24]) addLamp(b, lx, pz + 14, 0, -1);
      for (const [tx, tz] of [[22, 224], [78, 224], [22, 284], [80, 284]] as [number, number][]) addTree(b, tx, tz, 1.2, false);
    }
  }
  // catenary poles between the two tracks
  for (let x = gx0 + 25; x < gx0 + 90; x += 25) {
    if (station && x > STATION_X - STATION_LEN / 2 - 2 && x < STATION_X + STATION_LEN / 2 + 2) continue;
    b.plain.box(0.35, 7.5, 0.35, x, 0, RAIL_MID, 0x4a4d52);
    b.plain.box(0.25, 0.3, 14.5, x, 7.0, RAIL_MID, 0x4a4d52);
    addCollider(b, x - 0.2, RAIL_MID - 0.2, x + 0.2, RAIL_MID + 0.2, 7.5);
  }
}

/* ------------------------------------------------------------------ */
/*  Night club & dragon lair                                           */
/* ------------------------------------------------------------------ */

function genClub(b: Build) {
  const { x0, x1, z0, z1, cx, cz, H, doorA, doorB } = CLUB;
  const T = 0.8;
  const WALL = 0x2a1f3a;
  const neon = b.neon;
  b.plain.box(74, 0.05, 74, -50, 0, 50, 0x34303c);
  const wall = (ax: number, az: number, bx: number, bz: number) => {
    b.plain.box(bx - ax, H, bz - az, (ax + bx) / 2, 0, (az + bz) / 2, WALL);
    addCollider(b, ax, az, bx, bz, H + 0.4);
  };
  wall(x0, z1 - T, x1, z1);
  wall(x0, z0, x0 + T, z1);
  wall(x1 - T, z0, x1, z1);
  wall(x0, z0, doorA, z0 + T);
  wall(doorB, z0, x1, z0 + T);
  b.plain.box(doorB - doorA, H - 5.4, T, (doorA + doorB) / 2, 5.4, z0 + T / 2, WALL);
  b.plain.box(x1 - x0 - 2 * T, 0.04, z1 - z0 - 2 * T, cx, 0, cz, 0x120d1a);
  b.plain.box(x1 - x0 + 1.6, 0.7, z1 - z0 + 1.6, cx, H, cz, 0x1a1424);
  // neon trim
  neon.box(x1 - x0 + 1.8, 0.18, 0.18, cx, H + 0.75, z0 - 0.7, 0xff2fb8);
  neon.box(x1 - x0 + 1.8, 0.18, 0.18, cx, H - 0.08, z0 - 0.75, 0x35e6ff);
  neon.box(0.18, 0.18, z1 - z0 + 1.8, x0 - 0.7, H + 0.75, cz, 0x35e6ff);
  neon.box(0.18, 0.18, z1 - z0 + 1.8, x1 + 0.7, H + 0.75, cz, 0xff2fb8);
  for (const px of [doorA, doorB]) neon.box(0.22, 5.4, 0.22, px, 0, z0 + 0.2, 0xffd23a);
  neon.box(doorB - doorA + 0.22, 0.22, 0.22, (doorA + doorB) / 2, 5.4, z0 + 0.2, 0xffd23a);
  for (let i = 0; i < 6; i++) neon.box(0.2, 3.2, 0.2, x0 + 4 + i * 8.8, 2.4, z0 - 0.15, i % 2 ? 0x35e6ff : 0xff2fb8);
  // roof sign
  const sw = 26,
    sh = 6.5;
  b.plain.box(sw + 0.6, sh + 0.5, 0.3, cx, H + 0.7 + 0.3, z0 + 1.9, 0x120a1c);
  addSignMesh(b, "club", sw, sh, cx, H + 0.7 + 0.5 + sh / 2, z0 + 1.7, Math.PI);
  for (const px of [-11, 0, 11]) b.plain.box(0.4, 1.1, 0.4, cx + px, H + 0.6, z0 + 2.1, 0x2a2a33);
  b.glow.plane(18, 18, cx - 8, 3.2, z0 - 1.5, 0xff40c0, 0, Math.PI);
  b.glow.plane(18, 18, cx + 8, 3.2, z0 - 1.5, 0x40e0ff, 0, Math.PI);
  b.glow.plane(26, 26, cx, 2.0, z0 - 4, 0xb050ff, -Math.PI / 2, 0);
  // velvet-rope queue
  for (let i = 0; i < 4; i++) {
    for (const sx of [-1, 1]) {
      b.plain.cyl(0.07, 1.0, cx + sx * 7.5, 0, z0 - 3 - i * 3, 0xd9b13a);
      b.plain.ico(0.13, cx + sx * 7.5, 1.0, z0 - 3 - i * 3, 0xd9b13a, 1);
      if (i < 3) b.plain.box(0.05, 0.05, 3, cx + sx * 7.5, 0.85, z0 - 4.5 - i * 3, 0x8a1030);
    }
  }
  addLamp(b, cx - 13, z0 - 5, 0, -1);
  addLamp(b, cx + 13, z0 - 5, 0, -1);
  // interior: bar
  b.plain.box(2.2, 1.15, 14, x0 + 5, 0.04, cz + 2, 0x3a2418);
  neon.box(0.1, 0.1, 14, x0 + 6.15, 1.22, cz + 2, 0xffa030);
  addCollider(b, x0 + 3.9, cz - 5, x0 + 6.1, cz + 9, 1.2);
  for (let i = 0; i < 5; i++) {
    b.plain.cyl(0.25, 0.7, x0 + 7.6, 0.04, cz - 3 + i * 2.6, 0x1a1a22);
    b.plain.cyl(0.3, 0.1, x0 + 7.6, 0.74, cz - 3 + i * 2.6, 0xa01040);
  }
  neon.box(0.12, 3, 12, x0 + 1.1, 2.6, cz + 2, 0x35e6ff);
  // DJ booth + LED wall
  b.plain.box(10, 1.2, 3, cx, 0.04, z1 - 7, 0x1b1b24);
  neon.box(10.2, 0.1, 0.1, cx, 1.27, z1 - 8.5, 0xff2fb8);
  addCollider(b, cx - 5, z1 - 8.5, cx + 5, z1 - 5.5, 1.3);
  const hue = [0xff2fb8, 0x35e6ff, 0xffd23a, 0x9b5cff, 0x3dff8a, 0xff7a2a, 0x35e6ff, 0xff2fb8];
  for (let i = 0; i < 8; i++) neon.box(1.7, 5.5, 0.22, cx - 7.7 + i * 2.2, 1.6, z1 - 1.2, hue[i]);
  for (const sx of [-1, 1]) {
    b.plain.box(2.6, 3.6, 2.2, cx + sx * 11, 0.04, z1 - 5, 0x101014);
    b.plain.cyl(0.85, 0.25, cx + sx * 11, 0.9, z1 - 6.2, 0x2a2a30, true);
    b.plain.cyl(0.55, 0.25, cx + sx * 11, 2.4, z1 - 6.2, 0x2a2a30, true);
    addCollider(b, cx + sx * 11 - 1.3, z1 - 6.1, cx + sx * 11 + 1.3, z1 - 3.9, 3.6);
  }
  // sofas along the right wall
  for (let i = 0; i < 3; i++) {
    b.plain.box(2, 0.8, 5, x1 - 2.4, 0.04, cz - 8 + i * 7.5, 0x7a1f3a);
    b.plain.box(0.5, 1.5, 5, x1 - 1.3, 0.04, cz - 8 + i * 7.5, 0x5e1830);
    b.plain.box(1.3, 0.55, 1.6, x1 - 5.2, 0.04, cz - 8 + i * 7.5, 0x1b1b22);
    addCollider(b, x1 - 3.4, cz - 10.5 + i * 7.5, x1 - 0.8, cz - 5.5 + i * 7.5, 1.5);
  }
  // ceiling rig + speakers
  b.plain.box(x1 - x0 - 4, 0.3, 0.3, cx, H - 1.0, cz - 8, 0x444450);
  b.plain.box(x1 - x0 - 4, 0.3, 0.3, cx, H - 1.0, cz + 6, 0x444450);
  for (const px of [-18, -9, 0, 9, 18]) b.plain.box(0.5, 0.5, 0.5, cx + px, H - 1.5, cz - 8, 0x15151a);
  neon.box(0.2, 0.2, z1 - z0 - 2, cx - 22, 7.2, cz, 0xff2fb8);
  neon.box(0.2, 0.2, z1 - z0 - 2, cx + 22, 7.2, cz, 0x35e6ff);
}

function genDragon(b: Build) {
  const { cx, cz } = DRAGON;
  const rnd = b.rnd;
  b.plain.box(75, 0.06, 75, cx, 0, cz, 0x3a2f2a);
  for (let i = 0; i < 16; i++) b.plain.box(rr(rnd, 3, 9), 0.07, rr(rnd, 3, 9), cx + rr(rnd, -34, 34), 0, cz + rr(rnd, -34, 34), pick(rnd, [0x2c2420, 0x463a33, 0x1e1815]));
  // lava pools
  for (const [lx, lz, w, d] of DRAGON.lava) {
    b.plain.box(w + 1.8, 0.14, d + 1.8, lx, 0, lz, 0x241a16);
    b.lava.box(w, 0.1, d, lx, 0.06, lz, 0xff6a14);
    for (let k = 0; k < 3; k++) b.lava.box(1.4, 0.12, 1.4, lx + rr(rnd, -w / 3, w / 3), 0.08, lz + rr(rnd, -d / 3, d / 3), 0xffd23a);
  }
  // mountain with a dark cave mouth
  b.plain.cone(17, 30, cx - 18, 0, cz - 22, 0x4a403a);
  b.plain.cone(11, 22, cx - 2, 0, cz - 26, 0x3d3430);
  b.plain.cone(7, 14, cx - 30, 0, cz - 10, 0x544942);
  addCollider(b, cx - 31, cz - 36, cx - 4, cz - 9, 24);
  b.plain.box(5, 5, 0.3, cx - 12, 0, cz - 6.5, 0x0a0706);
  // boulders
  for (let i = 0; i < 9; i++) {
    const r = rr(rnd, 2, 4.2);
    const px = cx + rr(rnd, -32, 32),
      pz = cz + rr(rnd, -8, 34);
    if (Math.hypot(px - cx, pz - (cz + 2)) < 9) continue;
    b.plain.ico(r, px, r * 0.6, pz, pick(rnd, [0x4f4540, 0x5a5048, 0x3c332e]), 0.75);
    addCollider(b, px - r * 0.75, pz - r * 0.75, px + r * 0.75, pz + r * 0.75, r * 1.0);
  }
  // spikes
  for (let i = 0; i < 18; i++) {
    const px = cx + rr(rnd, -35, 35),
      pz = cz + rr(rnd, -35, 35);
    b.plain.cone(rr(rnd, 0.5, 1.1), rr(rnd, 2, 5), px, 0, pz, pick(rnd, [0x2b2522, 0x1d1815, 0x3a322d]));
  }
  // skeleton: ribs + spine + skull
  const bx = cx + 12,
    bz = cz - 6;
  b.plain.box(0.55, 0.5, 11, bx, 0.3, bz + 5, 0xe0d4b8);
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1]) {
      b.plain.boxR(0.32, 4.2, 0.32, bx + s * 1.3, 0.3, bz + i * 1.8, 0xe0d4b8, 0, 0, s * -0.32);
      b.plain.boxR(0.28, 2.0, 0.28, bx + s * 0.4, 3.9, bz + i * 1.8, 0xe0d4b8, 0, 0, s * -1.2);
    }
  }
  b.plain.box(4, 2.2, 3.2, bx, 0.1, bz + 13, 0xe8dcc0);
  b.plain.box(2.6, 1.2, 2.4, bx, 0.1, bz + 15.2, 0xe8dcc0);
  for (const s of [-1, 1]) {
    b.plain.box(0.8, 0.7, 0.3, bx + s * 1.0, 1.5, bz + 14.6, 0x0a0706);
    b.plain.cone(0.35, 2.4, bx + s * 1.6, 2.0, bz + 12.2, 0xcfc2a2);
  }
  addCollider(b, bx - 2, bz + 11.3, bx + 2, bz + 16.4, 2.3);
  // nest with eggs
  const nx = cx + 16,
    nz = cz + 14;
  b.plain.cyl(7, 0.5, nx, 0, nz, 0x4a3a28, true);
  b.plain.cyl(4.6, 0.55, nx, 0.02, nz, 0x2c2218, true);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const ex = nx + Math.cos(a) * 2.2,
      ez = nz + Math.sin(a) * 2.2;
    b.plain.ico(1.0, ex, 1.15, ez, pick(rnd, [0xe8d8b0, 0x9bd1a0, 0xd9a0a0, 0xa0b8e0]), 1.3);
    addCollider(b, ex - 0.8, ez - 0.8, ex + 0.8, ez + 0.8, 2.2);
  }
  b.plain.ico(1.2, nx, 1.3, nz, 0xffd070, 1.3);
  // torches
  for (const [tx, tz] of [[-34, -34], [34, -34], [-34, 34], [34, 34], [0, 36], [-16, 36]] as [number, number][]) {
    b.plain.cyl(0.15, 3.6, cx + tx, 0, cz + tz, 0x2a2420);
    b.neon.box(0.7, 0.9, 0.7, cx + tx, 3.6, cz + tz, 0xffa020);
    b.neon.box(0.4, 0.8, 0.4, cx + tx, 4.3, cz + tz, 0xffe070);
    addCollider(b, cx + tx - 0.2, cz + tz - 0.2, cx + tx + 0.2, cz + tz + 0.2, 4.5);
  }
}

/* ======================================================================== */
/*  NEW PLACES: temple hill, Himalayas, haunted house, funfair, water park  */
/*  and Sunset Port                                                          */
/* ======================================================================== */

let MATS: Mats | null = null;
type GL = THREE.BufferGeometry[];
const _V1 = new THREE.Vector3();
const _V2 = new THREE.Vector3();
const _V3 = new THREE.Vector3(1, 1, 1);
const _Q = new THREE.Quaternion();
const _M = new THREE.Matrix4();
const _UP = new THREE.Vector3(0, 1, 0);
const BEAM_MAT = new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });

function strutGeo(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, color: number) {
  _V1.set(bx - ax, by - ay, bz - az);
  const len = Math.max(0.01, _V1.length());
  _V1.multiplyScalar(1 / len);
  const g = new THREE.CylinderGeometry(r, r, len, 6);
  _Q.setFromUnitVectors(_UP, _V1);
  _M.compose(_V2.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), _Q, _V3);
  g.applyMatrix4(_M);
  const out = part(g, color);
  g.dispose();
  return out;
}
function lbox(l: GL, w: number, h: number, d: number, x: number, yb: number, z: number, color: number, ry = 0) {
  l.push(part(UBOX, color, x, yb + h / 2, z, 0, ry, 0, w, h, d));
}
function lcyl(l: GL, r: number, h: number, x: number, yb: number, z: number, color: number) {
  l.push(part(UCYL10, color, x, yb + h / 2, z, 0, 0, 0, r, h, r));
}
function animMesh(b: Build, l: GL, mat: THREE.Material, cast = true) {
  const g = mergeGeometries(l, false)!;
  l.forEach((x) => x.dispose());
  b.geos.push(g);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
function walkBox(b: Build, x0: number, x1: number, z0: number, z1: number, h: number, cb = false) {
  b.colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, h, walk: true, cb });
}
/** a flight of steps rising along `dir` from the low end (x0,z0); every step is walkable */
function addStairs(b: Build, x0: number, z0: number, dir: "+x" | "-x" | "+z" | "-z", width: number, n: number, rise: number, run: number, color: number, base = 0) {
  const sx = dir === "+x" ? 1 : dir === "-x" ? -1 : 0;
  const sz = dir === "+z" ? 1 : dir === "-z" ? -1 : 0;
  for (let i = 0; i < n; i++) {
    const h = base + (i + 1) * rise;
    const a = i * run,
      c = (i + 1) * run;
    const minX = sx !== 0 ? Math.min(x0 + sx * a, x0 + sx * c) : x0 - width / 2;
    const maxX = sx !== 0 ? Math.max(x0 + sx * a, x0 + sx * c) : x0 + width / 2;
    const minZ = sz !== 0 ? Math.min(z0 + sz * a, z0 + sz * c) : z0 - width / 2;
    const maxZ = sz !== 0 ? Math.max(z0 + sz * a, z0 + sz * c) : z0 + width / 2;
    b.plain.box(maxX - minX, h, maxZ - minZ, (minX + maxX) / 2, 0, (minZ + maxZ) / 2, color);
    walkBox(b, minX, maxX, minZ, maxZ, h);
  }
}
function addPalm(b: Build, x: number, z: number) {
  b.plain.cyl(0.26, 5.2, x, 0, z, 0x8a6a42);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.plain.boxR(0.5, 0.08, 3.4, x + Math.sin(a) * 1.5, 5.0, z + Math.cos(a) * 1.5, 0x2f8f3c, -0.35, a, 0);
  }
  b.plain.ico(0.4, x, 5.1, z, 0x6a4a2a, 1);
  addCollider(b, x - 0.3, z - 0.3, x + 0.3, z + 0.3, 5.5);
}
function addStall(b: Build, x: number, z: number, face: 1 | -1, c1: number, c2: number, hue: number[]) {
  b.plain.box(2.0, 1.1, 4.2, x + face * 0.3, 0, z, 0x7a5a3a);
  b.plain.box(0.3, 3.4, 4.2, x - face * 1.0, 0, z, 0xeadfc6);
  for (let i = 0; i < 8; i++) b.plain.box(2.8, 0.18, 0.54, x, 3.4, z - 2.1 + i * 0.525 + 0.26, i % 2 ? c1 : c2);
  for (const sz of [-1, 1]) b.plain.cyl(0.07, 3.4, x + face * 1.25, 0, z + sz * 2.0, 0xdddddd);
  for (let i = 0; i < 4; i++) b.plain.ico(0.28, x + face * 0.2, 4.2 + (i % 2) * 0.3, z - 1.4 + i * 0.95, hue[(i + Math.floor(b.rnd() * 6)) % hue.length], 1.15);
  b.neon.box(0.12, 0.5, 3.4, x - face * 0.8, 2.5, z, c1);
  addCollider(b, x - 1.5, z - 2.2, x + 1.5, z + 2.2, 3.5);
}

/* ------------------------------ temple hill ------------------------------ */

function genTemple(b: Build) {
  const { cx, cz, levels: LV, rise: RISE, half } = TEMPLE;
  const s = (i: number) => half - 2 * i;
  b.plain.box(75, 0.05, 75, cx, 0, cz, 0x6a9648);
  for (let i = 0; i < LV; i++) {
    const h = (i + 1) * RISE,
      hs = s(i);
    b.plain.box(hs * 2, h, hs * 2, cx, 0, cz, i % 2 ? 0x8d877a : 0x7d776b);
    b.plain.box(hs * 2 - 0.5, 0.08, hs * 2 - 0.5, cx, h - 0.04, cz, i % 3 === 0 ? 0x5c9a40 : 0x6aa94b);
    walkBox(b, cx - hs, cx + hs, cz - hs, cz + hs, h, i === 0);
    if (i < LV - 1) {
      const zc = cz + (hs + s(i + 1)) / 2;
      b.plain.box(5, 0.1, 2.0, cx, h - 0.05, zc, 0xe6dcc6);
      if (i % 2 === 0) for (const sd of [-1, 1]) {
        b.plain.box(0.5, 1.1, 0.5, cx + sd * 3.4, h, zc, 0xd8d0be);
        b.neon.box(0.34, 0.34, 0.34, cx + sd * 3.4, h + 1.1, zc, 0xffa030);
      }
    }
  }
  const top = LV * RISE;
  // red gate at the foot of the stairs
  const gz = cz + 36;
  for (const sd of [-1, 1]) {
    b.plain.cyl(0.55, 7.2, cx + sd * 5.2, 0, gz, 0xc0302a, true);
    addCollider(b, cx + sd * 5.2 - 0.6, gz - 0.6, cx + sd * 5.2 + 0.6, gz + 0.6, 7.2);
  }
  b.plain.box(14, 0.8, 0.9, cx, 7.2, gz, 0xc0302a);
  b.plain.box(12, 0.5, 0.6, cx, 5.4, gz, 0xc0302a);
  b.plain.box(8.4, 1.4, 0.5, cx, 5.8, gz, 0x2a1008);
  addSignMesh(b, "temple", 8, 1.3, cx, 6.5, gz + 0.3, 0);
  addSignMesh(b, "temple", 8, 1.3, cx, 6.5, gz - 0.3, Math.PI);
  // plinth + stairs up to it
  const Y1 = top + 0.9;
  b.plain.box(18, 0.9, 18, cx, top, cz, 0xd9cfba);
  walkBox(b, cx - 9, cx + 9, cz - 9, cz + 9, Y1);
  addStairs(b, cx, cz + 11, "-z", 7, 2, 0.45, 1.0, 0xd0c6b0, top);
  // sanctum
  const wh = 5.2,
    wt = 0.8,
    SW = 5,
    wc = 0xeadcc2;
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    b.plain.box(x1 - x0, wh, z1 - z0, (x0 + x1) / 2, Y1, (z0 + z1) / 2, wc);
    addCollider(b, x0, z0, x1, z1, Y1 + wh);
  };
  wall(cx - SW, cx + SW, cz - SW, cz - SW + wt);
  wall(cx - SW, cx - SW + wt, cz - SW, cz + SW);
  wall(cx + SW - wt, cx + SW, cz - SW, cz + SW);
  wall(cx - SW, cx - 1.8, cz + SW - wt, cz + SW);
  wall(cx + 1.8, cx + SW, cz + SW - wt, cz + SW);
  b.plain.box(3.6, wh - 3.8, wt, cx, Y1 + 3.8, cz + SW - wt / 2, 0xc0302a);
  b.plain.box(8.4, 0.05, 8.4, cx, Y1, cz, 0x7a1c1c);
  // shikhara roof
  b.plain.box(11.6, 0.5, 11.6, cx, Y1 + wh, cz, 0xc0302a);
  for (let k = 0; k < 6; k++) b.plain.box(10 - k * 1.6, 1.0, 10 - k * 1.6, cx, Y1 + wh + 0.5 + k, cz, k % 2 ? 0xeadcc2 : 0xd9a521);
  b.plain.cone(1.3, 2.6, cx, Y1 + wh + 6.5, cz, 0xe8b02a);
  b.plain.ico(0.55, cx, Y1 + wh + 9.3, cz, 0xf2c230, 1);
  b.plain.cyl(0.07, 3, cx, Y1 + wh + 9.6, cz, 0xcccccc);
  b.plain.box(1.4, 0.8, 0.05, cx + 0.7, Y1 + wh + 11.7, cz, 0xff7a1a);
  // pillars round the sanctum
  for (const [px, pz] of [[-7.2, -7.2], [0, -7.2], [7.2, -7.2], [-7.2, 0], [7.2, 0], [-7.2, 7.2], [7.2, 7.2]] as [number, number][]) {
    b.plain.cyl(0.5, 4.8, cx + px, Y1, cz + pz, 0xf3e7cf, true);
    b.plain.box(1.3, 0.35, 1.3, cx + px, Y1 + 4.8, cz + pz, 0xd9a521);
    addCollider(b, cx + px - 0.55, cz + pz - 0.55, cx + px + 0.55, cz + pz + 0.55, Y1 + 5.2);
  }
  // idol + lamps
  b.plain.box(2.4, 1.1, 2.4, cx, Y1, cz - 2.6, 0xb8862a);
  b.plain.ico(0.9, cx, Y1 + 2.1, cz - 2.6, 0xf2c230, 1.2);
  b.plain.cone(0.5, 0.9, cx, Y1 + 3.0, cz - 2.6, 0xffe27a);
  for (const [dx, dz] of [[-2.2, -0.6], [2.2, -0.6], [-1.2, 1.4], [1.2, 1.4]] as [number, number][]) b.neon.box(0.28, 0.3, 0.28, cx + dx, Y1, cz + dz, 0xffa030);
  b.glow.plane(12, 12, cx, Y1 + 1.5, cz + 0.6, 0xffb060, 0, 0);
  // corner lanterns & flag poles on the plinth
  for (const [dx, dz] of [[-8.4, 8.4], [8.4, 8.4]] as [number, number][]) {
    b.plain.cyl(0.09, 9, cx + dx, Y1, cz + dz, 0xdddddd);
    b.plain.box(2.2, 1.3, 0.05, cx + dx + 1.1, Y1 + 7.5, cz + dz, 0xff7a1a);
  }
  for (const [tx, tz, sc] of [[-36, -34, 1.3], [36, -34, 1.2], [-36, 6, 1.1], [36, 12, 1.3], [-36, 34, 1.2], [20, 36, 1.0]] as [number, number, number][]) addTree(b, cx + tx, cz + tz, sc, false);
}

/* ------------------------------- Himalayas ------------------------------- */

function genHimalaya(b: Build, x0: number, z0: number, x1: number, z1: number) {
  const rnd = b.rnd;
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2;
  const centre = Math.abs(cx - HIMA.cx) < 1 && Math.abs(cz - HIMA.cz) < 1;
  b.plain.box(x1 - x0, 0.07, z1 - z0, cx, 0, cz, 0xe9eff4);
  const peak = (x: number, z: number, R: number, Hh: number) => {
    b.plain.cone(R, Hh * 0.62, x, 0, z, 0x6e6965);
    b.plain.cone(R * 0.64, Hh * 0.5, x, Hh * 0.34, z, 0x8f8f98);
    b.plain.cone(R * 0.38, Hh * 0.42, x, Hh * 0.6, z, 0xf3f7fb);
    for (let i = 0; i < 5; i++) {
      const a = rnd() * Math.PI * 2,
        d = R * (0.3 + rnd() * 0.35);
      b.plain.cone(R * 0.2, Hh * 0.22, x + Math.cos(a) * d, Hh * 0.08, z + Math.sin(a) * d, i % 2 ? 0x777371 : 0xdfe7ee);
    }
    addCollider(b, x - R * 0.85, z - R * 0.85, x + R * 0.85, z + R * 0.85, Hh * 0.3);
    addCollider(b, x - R * 0.58, z - R * 0.58, x + R * 0.58, z + R * 0.58, Hh * 0.55);
    addCollider(b, x - R * 0.34, z - R * 0.34, x + R * 0.34, z + R * 0.34, Hh);
  };
  if (centre) {
    peak(cx, cz, 31, 240);
    // base camp at the foot of the highest peak
    for (const [dx, col] of [[-26, 0xe8742a], [-19, 0x2a6fd8], [-12, 0xf0c020]] as [number, number][]) {
      b.plain.cone(2.6, 2.8, cx + dx, 0, cz + 34, col, true, 1.2, 1);
      addCollider(b, cx + dx - 1.6, cz + 33, cx + dx + 1.6, cz + 35, 2.6);
    }
    b.plain.box(8, 3.4, 6, cx + 22, 0, cz + 33, 0x6b4a2a);
    b.plain.cone(1, 2.6, cx + 22, 3.4, cz + 33, 0x8a3b2a, true, 7, 5.2);
    b.plain.box(1.2, 5, 1.2, cx + 24.5, 2, cz + 33, 0x4a3a30);
    addCollider(b, cx + 18, cz + 30, cx + 26, cz + 36, 4);
    b.neon.box(0.6, 0.5, 0.6, cx, 0, cz + 34.5, 0xffa030);
    b.neon.box(0.4, 0.8, 0.4, cx, 0.5, cz + 34.5, 0xffe070);
    // prayer flags between two poles
    for (const px of [-8, 8]) b.plain.cyl(0.1, 7, cx + px, 0, cz + 36, 0xcfc6b0);
    const fc = [0x2a6fd8, 0xf2f2f2, 0xd8312a, 0x2f9d4f, 0xf2c230];
    for (let i = 0; i < 14; i++) {
      const t = (i + 0.5) / 14;
      b.plain.box(0.8, 0.8, 0.05, cx - 8 + t * 16, 5.4 - 1.1 * Math.sin(t * Math.PI), cz + 36, fc[i % 5]);
    }
    addSignMesh(b, "himalaya", 10, 2.5, cx, 9.2, cz + 36.6, 0);
    b.plain.cyl(0.15, 8, cx - 4, 0, cz + 36.6, 0x4a3a30);
    b.plain.cyl(0.15, 8, cx + 4, 0, cz + 36.6, 0x4a3a30);
  } else if (rnd() < 0.5) {
    peak(cx + rr(rnd, -8, 8), cz + rr(rnd, -8, 8), rr(rnd, 22, 30), rr(rnd, 90, 190));
  } else {
    peak(cx - 17, cz + rr(rnd, -14, 14), rr(rnd, 14, 17), rr(rnd, 70, 150));
    peak(cx + 17, cz + rr(rnd, -14, 14), rr(rnd, 14, 17), rr(rnd, 70, 150));
  }
  for (let i = 0; i < 7; i++) {
    const x = cx + (rnd() < 0.5 ? -1 : 1) * rr(rnd, 31, 36);
    const z = cz + rr(rnd, -34, 34);
    if (centre && z > cz + 28) continue;
    addTree(b, x, z, rr(rnd, 1.0, 1.6), true);
  }
  if (!centre) b.plain.box(rr(rnd, 6, 12), 0.1, rr(rnd, 5, 9), cx + rr(rnd, -26, 26), 0, cz + rr(rnd, 26, 34), 0xbfe6f4);
}

/* ------------------------------ haunted house ----------------------------- */

function genHaunted(b: Build) {
  const { cx, cz, hx, hz, W, D } = HAUNT;
  const rnd = b.rnd;
  const WALL = 0x3c3340,
    TRIM = 0x241d2b,
    WOOD = 0x3a2a22;
  const H1 = 7,
    T = 0.8;
  b.plain.box(75, 0.05, 75, cx, 0, cz, 0x26301f);
  b.plain.box(5, 0.07, 30, cx, 0, cz + 22, 0x58505a);
  const xl = hx - W / 2,
    xr = hx + W / 2,
    zf = hz + D / 2,
    zb = hz - D / 2;
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    b.plain.box(x1 - x0, H1, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, WALL);
    addCollider(b, x0, z0, x1, z1, H1 + 0.3);
  };
  wall(xl, xr, zb, zb + T);
  wall(xl, xl + T, zb, zf);
  wall(xr - T, xr, zb, zf);
  wall(xl, hx - 2, zf - T, zf);
  wall(hx + 2, xr, zf - T, zf);
  b.plain.box(4, H1 - 4.4, T, hx, 4.4, zf - T / 2, WALL);
  for (const sx of [-7, 7]) {
    const px = hx + sx;
    wall(px - 0.3, px + 0.3, zb + T, hz - 7);
    wall(px - 0.3, px + 0.3, hz - 4, hz + 3);
    wall(px - 0.3, px + 0.3, hz + 6, zf - T);
  }
  b.plain.box(W - 2 * T, 0.06, D - 2 * T, hx, 0, hz, 0x2a1f1c);
  b.plain.box(5, 0.08, D - 2 * T - 2, hx, 0, hz, 0x5a1420);
  b.plain.box(W, 0.5, D, hx, H1, hz, TRIM);
  b.plain.cone(1, 8.5, hx, H1 + 0.5, hz, 0x2a2230, true, (W / 2 + 1.4) / 0.7071, (D / 2 + 1.4) / 0.7071);
  b.plain.box(2, 6, 2, hx + 10, H1, hz - 4, 0x3a3236);
  b.plain.box(2, 5, 2, hx - 11, H1, hz + 3, 0x3a3236);
  for (const sd of [-1, 1]) {
    b.plain.cyl(2.6, 13, hx + sd * (W / 2), 0, zf, WALL, true);
    b.plain.cone(2.9, 5.5, hx + sd * (W / 2), 13, zf, 0x2a2230);
    addCollider(b, hx + sd * (W / 2) - 2.6, zf - 2.6, hx + sd * (W / 2) + 2.6, zf + 2.6, 13);
    b.neon.box(0.9, 1.7, 0.2, hx + sd * (W / 2), 9, zf + 2.6, sd > 0 ? 0xb68cff : 0x7dff9a);
  }
  // glowing windows
  const wc = [0x7dff9a, 0xb68cff];
  for (const dx of [-14, -10, 10, 14]) {
    b.plain.box(1.7, 2.6, 0.14, hx + dx, 1.5, zf + 0.04, 0x0c0a10);
    b.neon.box(1.3, 2.2, 0.16, hx + dx, 1.7, zf + 0.12, wc[(dx + 40) % 2]);
    b.neon.box(1.2, 1.9, 0.16, hx + dx * 0.5, 4.2, zf + 0.12, wc[(dx + 41) % 2]);
  }
  for (const dx of [-12, -4, 4, 12]) b.neon.box(1.3, 2.2, 0.16, hx + dx, 1.7, zb - 0.1, wc[Math.abs(dx / 4) % 2]);
  for (const dz of [-8, 0, 8]) {
    b.neon.box(0.16, 2.2, 1.3, xl - 0.1, 1.7, hz + dz, wc[Math.abs(dz / 8) % 2]);
    b.neon.box(0.16, 2.2, 1.3, xr + 0.1, 1.7, hz + dz, wc[(Math.abs(dz / 8) + 1) % 2]);
  }
  // porch
  addStairs(b, hx, zf + 2.4, "-z", 5, 2, 0.25, 1.2, 0x4a4250);
  for (const sd of [-1, 1]) {
    b.plain.cyl(0.35, 5, hx + sd * 3.2, 0, zf + 2.8, 0x4a4250, true);
    addCollider(b, hx + sd * 3.2 - 0.4, zf + 2.4, hx + sd * 3.2 + 0.4, zf + 3.2, 5);
  }
  b.plain.box(8.4, 0.3, 4, hx, 5, zf + 1.9, TRIM);
  b.plain.box(1.9, 4.2, 0.15, hx - 1.5, 0.1, zf + 0.9, 0x2a1d17, 0.9);
  // furniture & decor
  b.plain.cyl(0.05, 2, hx, H1 - 2, hz, 0x444444);
  b.plain.cyl(1.3, 0.15, hx, H1 - 2.3, hz, 0x2a2a2f, true);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.neon.box(0.14, 0.45, 0.14, hx + Math.cos(a) * 1.2, H1 - 2.1, hz + Math.sin(a) * 1.2, 0xffc070);
  }
  b.plain.box(2.4, 1.0, 3.2, hx + 13, 0, hz - 6, 0x101014);
  b.plain.box(2.2, 0.15, 2.8, hx + 13, 1.0, hz - 6, 0x1c1c22);
  addCollider(b, hx + 11.8, hz - 7.6, hx + 14.2, hz - 4.4, 1.2);
  b.plain.box(1.0, 0.7, 2.4, hx - 13, 0, hz - 7, 0x2a1810);
  b.plain.box(1.1, 0.2, 2.5, hx - 13, 0.7, hz - 7, 0x3a2418);
  addCollider(b, hx - 13.6, hz - 8.3, hx - 12.4, hz - 5.7, 0.9);
  for (const sd of [-1, 1]) {
    b.plain.box(5, 3.4, 0.8, hx + sd * 12.4, 0, zb + T + 0.4, WOOD);
    addCollider(b, hx + sd * 12.4 - 2.5, zb + T, hx + sd * 12.4 + 2.5, zb + T + 0.8, 3.4);
    for (const pz of [hz + 10, hz - 10]) b.neon.box(0.1, 1.6, 1.2, hx + sd * 6.7, 3.4, pz, 0x5a3a7a);
  }
  b.neon.box(0.12, 0.45, 0.12, hx - 13, 0.7, hz - 8.6, 0xffc070);
  b.neon.box(0.12, 0.45, 0.12, hx - 13, 0.7, hz - 5.4, 0xffc070);
  // trap bases
  for (const [dx, dz] of HAUNT_TRAPS.spikes) b.plain.box(3, 0.12, 3, hx + dx, 0, hz + dz, 0x2b2b30);
  for (const [dx, dz] of HAUNT_TRAPS.blades) {
    b.plain.box(13, 0.4, 0.4, hx + dx, H1 - 0.7, hz + dz, 0x2a2a2f);
    b.plain.box(0.6, 0.6, 0.6, hx + dx, H1 - 1.0, hz + dz, 0x555560);
  }
  for (const [dx, dz] of HAUNT_TRAPS.jets) {
    b.plain.cyl(0.4, 0.25, hx + dx, 0, hz + dz, 0x2a2a2f, true);
    b.plain.cyl(1.0, 0.04, hx + dx, 0.0, hz + dz, 0x1a1210, true);
  }
  // graveyard fence with a gate
  const FX0 = cx - 36,
    FX1 = cx + 36,
    FZ0 = cz - 36,
    FZ1 = cz + 36;
  const fence = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.floor(len / 1.8));
    for (let k = 0; k <= n; k++) {
      const px = ax + ((bx - ax) * k) / n,
        pz = az + ((bz - az) * k) / n;
      b.plain.box(0.14, 2.0, 0.14, px, 0, pz, 0x18181d);
      b.plain.cone(0.14, 0.4, px, 2.0, pz, 0x18181d);
    }
    const w = Math.abs(bx - ax) > Math.abs(bz - az);
    for (const hy of [0.6, 1.5]) b.plain.box(w ? len : 0.08, 0.08, w ? 0.08 : len, (ax + bx) / 2, hy, (az + bz) / 2, 0x18181d);
    addCollider(b, Math.min(ax, bx) - 0.1, Math.min(az, bz) - 0.1, Math.max(ax, bx) + 0.1, Math.max(az, bz) + 0.1, 2.3);
  };
  fence(FX0, FZ0, FX1, FZ0);
  fence(FX0, FZ0, FX0, FZ1);
  fence(FX1, FZ0, FX1, FZ1);
  fence(FX0, FZ1, cx - 3, FZ1);
  fence(cx + 3, FZ1, FX1, FZ1);
  for (const sd of [-1, 1]) {
    b.plain.box(1.3, 4.6, 1.3, cx + sd * 3.2, 0, FZ1, 0x56505c);
    b.plain.ico(0.7, cx + sd * 3.2, 4.9, FZ1, 0x56505c, 0.9);
    b.neon.box(0.4, 0.5, 0.4, cx + sd * 3.2, 5.3, FZ1, 0x7dff9a);
    addCollider(b, cx + sd * 3.2 - 0.65, FZ1 - 0.65, cx + sd * 3.2 + 0.65, FZ1 + 0.65, 5);
  }
  b.plain.box(7.4, 0.35, 0.4, cx, 4.8, FZ1, 0x18181d);
  b.plain.box(7.0, 1.7, 0.3, cx, 5.2, FZ1, 0x101014);
  addSignMesh(b, "haunted", 6.8, 1.7, cx, 6.05, FZ1 + 0.2, 0);
  addSignMesh(b, "haunted", 6.8, 1.7, cx, 6.05, FZ1 - 0.2, Math.PI);
  // tombstones, crosses, dead trees, pumpkins
  for (let i = 0; i < 30; i++) {
    const front = rnd() < 0.6;
    const x = cx + rr(rnd, -33, 33);
    const z = front ? cz + rr(rnd, 10, 33) : cz + rr(rnd, -33, -22);
    if (Math.abs(x - cx) < 4 && front) continue;
    if (!front && Math.abs(x - hx) < W / 2 + 2 && z > zb - 3) continue;
    const c = pick(rnd, [0x6b6b72, 0x5a5a62, 0x77777e]);
    if (rnd() < 0.3) {
      b.plain.box(0.2, 1.8, 0.2, x, 0, z, c);
      b.plain.box(1.0, 0.2, 0.2, x, 1.2, z, c);
    } else {
      b.plain.box(0.9, 1.1, 0.3, x, 0, z, c, rr(rnd, -0.3, 0.3));
      b.plain.ico(0.45, x, 1.1, z, c, 0.7);
    }
    addCollider(b, x - 0.5, z - 0.3, x + 0.5, z + 0.3, 1.4);
  }
  for (let i = 0; i < 9; i++) {
    const x = cx + rr(rnd, -33, 33),
      z = cz + rr(rnd, -33, 33);
    if (Math.abs(x - hx) < W / 2 + 4 && Math.abs(z - hz) < D / 2 + 3) continue;
    if (Math.abs(x - cx) < 4 && z > cz) continue;
    b.plain.cyl(0.3, 5, x, 0, z, 0x2b2420);
    b.plain.boxR(0.16, 2.6, 0.16, x + 0.9, 3.4, z, 0x2b2420, 0, 0, -0.8);
    b.plain.boxR(0.16, 2.2, 0.16, x - 0.8, 3.8, z + 0.3, 0x2b2420, 0, 0, 0.9);
    b.plain.boxR(0.14, 1.9, 0.14, x, 4.6, z - 0.8, 0x2b2420, 0.8, 0, 0);
    addCollider(b, x - 0.4, z - 0.4, x + 0.4, z + 0.4, 5);
  }
  b.plain.box(6, 4, 6, cx - 26, 0, cz + 22, 0x4c4850);
  b.plain.cone(1, 2.4, cx - 26, 4, cz + 22, 0x3a363e, true, 5.2, 5.2);
  b.plain.box(2, 3, 0.2, cx - 26, 0, cz + 25.05, 0x15131a);
  addCollider(b, cx - 29, cz + 19, cx - 23, cz + 25, 4);
  for (let i = 0; i < 7; i++) {
    const z = cz + 12 + i * 3.6;
    const sd = i % 2 ? 1 : -1;
    b.neon.ico(0.42, cx + sd * 3.8, 0.42, z, 0xff8a1a, 0.85);
    if (i % 2 === 0) {
      b.plain.cyl(0.07, 2.6, cx - sd * 3.8, 0, z + 1.5, 0x18181d);
      b.neon.box(0.3, 0.4, 0.3, cx - sd * 3.8, 2.6, z + 1.5, 0x7dff9a);
    }
  }
}

/* -------------------------------- funfair -------------------------------- */

function addFerris(b: Build, x: number, z: number, R: number) {
  const hubY = R + 2.6;
  const steel = 0x9aa3b0;
  for (const zz of [-1.9, 1.9]) for (const sd of [-1, 1]) {
    b.plain.geos.push(strutGeo(x + sd * 8, 0, z + zz, x, hubY, z + zz * 0.8, 0.32, steel));
    addCollider(b, x + sd * 8 - 0.8, z + zz - 0.8, x + sd * 8 + 0.8, z + zz + 0.8, 4);
  }
  const wheel = new THREE.Group();
  wheel.position.set(x, hubY, z);
  const P: GL = [];
  const N = 20;
  for (const zz of [-1.7, 1.7]) {
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2,
        a1 = ((i + 1) / N) * Math.PI * 2;
      P.push(strutGeo(Math.cos(a0) * R, Math.sin(a0) * R, zz, Math.cos(a1) * R, Math.sin(a1) * R, zz, 0.16, 0xe8e8ee));
      if (i % 2 === 0) P.push(strutGeo(0, 0, zz, Math.cos(a0) * R, Math.sin(a0) * R, zz, 0.1, 0xbfc5d0));
    }
  }
  for (let i = 0; i < N; i += 2) {
    const a = (i / N) * Math.PI * 2;
    P.push(strutGeo(Math.cos(a) * R, Math.sin(a) * R, -1.7, Math.cos(a) * R, Math.sin(a) * R, 1.7, 0.1, 0xc8ccd6));
  }
  P.push(part(UCYL10, 0x666c78, 0, 0, 0, Math.PI / 2, 0, 0, 0.9, 3.8, 0.9));
  wheel.add(animMesh(b, P, MATS!.plain));
  const hue = [0xff3b6b, 0x3bb8ff, 0xffd23a, 0x5cff8a, 0xb36bff, 0xff8a3b];
  const L: GL = [];
  for (let i = 0; i < N * 2; i++) {
    const a = (i / (N * 2)) * Math.PI * 2;
    for (const zz of [-1.7, 1.7]) L.push(part(UBOX, hue[i % 6], Math.cos(a) * R, Math.sin(a) * R, zz, 0, 0, 0, 0.34, 0.34, 0.34));
  }
  wheel.add(animMesh(b, L, MATS!.neon, false));
  const cabs: THREE.Group[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const pv = new THREE.Group();
    pv.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
    const C: GL = [];
    const cc = hue[i % 6];
    lbox(C, 2.0, 0.2, 1.8, 0, -2.3, 0, 0x333a44);
    lbox(C, 2.0, 1.3, 0.14, 0, -2.1, 0.9, cc);
    lbox(C, 2.0, 1.3, 0.14, 0, -2.1, -0.9, cc);
    lbox(C, 0.14, 1.3, 1.8, 1.0, -2.1, 0, cc);
    lbox(C, 0.14, 1.3, 1.8, -1.0, -2.1, 0, cc);
    lbox(C, 2.3, 0.2, 2.1, 0, -0.8, 0, 0xffffff);
    lbox(C, 0.1, 0.6, 0.1, 0, -0.6, 0, 0x555a64);
    pv.add(animMesh(b, C, MATS!.plain));
    wheel.add(pv);
    cabs.push(pv);
  }
  b.extra.push(wheel);
  b.anims.push((_t, dt) => {
    wheel.rotation.z += dt * 0.22;
    for (const c of cabs) c.rotation.z = -wheel.rotation.z;
  });
}

function addCarousel(b: Build, x: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const P: GL = [];
  lcyl(P, 7.5, 0.6, 0, 0, 0, 0x7b3b2a);
  lcyl(P, 7.0, 0.1, 0, 0.6, 0, 0xe8d8b0);
  lcyl(P, 0.9, 7.0, 0, 0.6, 0, 0xd9b13a);
  lcyl(P, 8.0, 0.8, 0, 7.0, 0, 0xffffff);
  P.push(part(UCONE8, 0xc0262f, 0, 7.8 + 1.4, 0, 0, 0, 0, 8.2, 2.8, 8.2));
  P.push(part(UICO, 0xffd23a, 0, 10.9, 0, 0, 0, 0, 0.6, 0.6, 0.6));
  g.add(animMesh(b, P, MATS!.plain));
  const L: GL = [];
  const hue = [0xff3b6b, 0x3bb8ff, 0xffd23a, 0x5cff8a, 0xb36bff, 0xff8a3b];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    lbox(L, 0.35, 0.35, 0.35, Math.cos(a) * 7.9, 6.75, Math.sin(a) * 7.9, hue[i % 6]);
  }
  g.add(animMesh(b, L, MATS!.neon, false));
  const horses: THREE.Group[] = [];
  const coats = [0xffffff, 0xe0a050, 0x4a3020, 0xd0d0e0, 0xc43a3a, 0x3a6fd0, 0xf2c230, 0x8a5a9a];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const hp = new THREE.Group();
    hp.position.set(Math.cos(a) * 4.8, 0, Math.sin(a) * 4.8);
    hp.rotation.y = -a;
    const H: GL = [];
    const c = coats[i];
    lcyl(H, 0.08, 6.3, 0, 0.3, 0, 0xd9b13a);
    lbox(H, 0.5, 0.6, 1.3, 0, 1.9, 0, c);
    lbox(H, 0.28, 0.9, 0.3, 0, 2.3, 0.65, c);
    lbox(H, 0.3, 0.38, 0.6, 0, 3.0, 0.95, c);
    lbox(H, 0.12, 0.5, 0.12, 0, 2.7, 0.45, 0x2a1a10);
    for (const lx of [-0.18, 0.18]) for (const lz of [-0.5, 0.5]) lbox(H, 0.14, 0.7, 0.14, lx, 1.25, lz, c);
    lbox(H, 0.1, 0.5, 0.1, 0, 2.0, -0.7, 0x2a1a10);
    hp.add(animMesh(b, H, MATS!.plain));
    g.add(hp);
    horses.push(hp);
  }
  b.extra.push(g);
  b.anims.push((t, dt) => {
    g.rotation.y += dt * 0.55;
    horses.forEach((h, i) => (h.position.y = 0.4 * Math.sin(t * 2.2 + i * 1.7)));
  });
  addCollider(b, x - 7.6, z - 7.6, x + 7.6, z + 7.6, 8);
}

function addSwing(b: Build, x: number, z: number) {
  b.plain.cyl(0.9, 14, x, 0, z, 0xc8ccd6);
  b.plain.cyl(2.2, 0.8, x, 0, z, 0x555a64);
  const top = new THREE.Group();
  top.position.set(x, 13.4, z);
  const P: GL = [];
  lcyl(P, 5.4, 0.5, 0, 0, 0, 0xff8a1f);
  P.push(part(UCONE8, 0xffd23a, 0, 1.4, 0, 0, 0, 0, 2.2, 2.2, 2.2));
  top.add(animMesh(b, P, MATS!.plain));
  const chairs: THREE.Group[] = [];
  const hue = [0xff3b6b, 0x3bb8ff, 0xffd23a, 0x5cff8a, 0xb36bff, 0xff8a3b];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const pv = new THREE.Group();
    pv.rotation.order = "YXZ";
    pv.position.set(Math.sin(a) * 4.9, 0, Math.cos(a) * 4.9);
    pv.rotation.y = a;
    const C: GL = [];
    lbox(C, 0.06, 5.6, 0.06, -0.35, -5.6, 0, 0xcfd3dc);
    lbox(C, 0.06, 5.6, 0.06, 0.35, -5.6, 0, 0xcfd3dc);
    lbox(C, 1.0, 0.14, 0.8, 0, -5.75, 0, hue[i % 6]);
    lbox(C, 1.0, 0.7, 0.1, 0, -5.6, -0.4, hue[(i + 2) % 6]);
    pv.add(animMesh(b, C, MATS!.plain));
    top.add(pv);
    chairs.push(pv);
  }
  b.extra.push(top);
  b.anims.push((t, dt) => {
    const sp = 0.8 + 0.7 * Math.sin(t * 0.25);
    top.rotation.y += dt * sp;
    const sw = 0.12 + 0.6 * ((sp - 0.1) / 1.4);
    for (const c of chairs) c.rotation.x = -sw;
  });
  addCollider(b, x - 6, z - 6, x + 6, z + 6, 4);
}

function genFair(b: Build) {
  const { cx, cz } = FAIR;
  const rnd = b.rnd;
  const HUE = [0xff3b6b, 0x3bb8ff, 0xffd23a, 0x5cff8a, 0xb36bff, 0xff8a3b];
  b.plain.box(75, 0.05, 75, cx, 0, cz, 0xcdb88e);
  b.plain.box(8, 0.07, 66, cx, 0, cz + 2, 0xe9dcb8);
  b.plain.box(60, 0.07, 6, cx, 0, cz + 14, 0xe9dcb8);
  const az = cz + 36;
  for (const sd of [-1, 1]) {
    b.plain.box(1.8, 12, 1.8, cx + sd * 8, 0, az, 0xe8508c);
    b.neon.box(0.45, 12, 0.45, cx + sd * 9.1, 0, az, 0xffd23a);
    addCollider(b, cx + sd * 8 - 0.9, az - 0.9, cx + sd * 8 + 0.9, az + 0.9, 12);
  }
  b.plain.box(18.4, 1.0, 1.4, cx, 12, az, 0x6d2a8f);
  b.plain.box(14.4, 3.9, 1.0, cx, 13.2, az, 0x2a0f3a);
  addSignMesh(b, "fair", 14, 3.5, cx, 15.15, az + 0.55, 0);
  addSignMesh(b, "fair", 14, 3.5, cx, 15.15, az - 0.55, Math.PI);
  addFerris(b, cx - 17, cz - 14, 14);
  addCarousel(b, cx + 19, cz - 18);
  addSwing(b, cx + 23, cz + 2);
  for (const z of [6, 22, 29]) {
    addStall(b, cx - 14, cz + z, 1, HUE[(z + 1) % 6], 0xffffff, HUE);
    addStall(b, cx + 14, cz + z, -1, HUE[(z + 3) % 6], 0xffffff, HUE);
  }
  b.plain.box(3, 3, 2.6, cx + 7, 0, cz + 31, 0xffd23a);
  b.plain.box(3.8, 0.3, 3.4, cx + 7, 3, cz + 31, 0xe8508c);
  b.neon.box(2.4, 0.5, 0.1, cx + 7, 2.2, cz + 29.6, 0x35e6ff);
  addCollider(b, cx + 5.4, cz + 29.6, cx + 8.6, cz + 32.4, 3.3);
  for (const z of [28, 12, -4]) {
    addLamp(b, cx - 5.5, cz + z, 1, 0);
    addLamp(b, cx + 5.5, cz + z, -1, 0);
  }
  for (let i = 0; i < 28; i++) {
    const t = (i + 0.5) / 28;
    b.plain.box(0.5, 0.7, 0.05, cx - 16 + t * 32, 6.3 - 0.9 * Math.sin(t * Math.PI), cz + 14, HUE[i % 6]);
  }
  for (const px of [-16, 16]) b.plain.cyl(0.1, 6.6, cx + px, 0, cz + 14, 0xcfc6b0);
  for (const [tx, tz] of [[-34, -34], [-34, 30], [34, 34], [0, -34], [-8, -34], [34, -4]] as [number, number][]) addTree(b, cx + tx, cz + tz, rr(rnd, 1.0, 1.4), false);
}

/* ------------------------------- water park ------------------------------ */

function genWaterPark(b: Build) {
  const { cx, cz } = WP;
  const rnd = b.rnd;
  b.plain.box(75, 0.05, 75, cx, 0, cz, 0xe3dcc8);
  for (const [x0, x1, z0, z1] of WATER_ZONES) {
    const t = 1.3;
    b.plain.box(x1 - x0 + 2 * t + 1, 0.04, z1 - z0 + 2 * t + 1, (x0 + x1) / 2, 0.02, (z0 + z1) / 2, 0xbfe8f5);
    b.plain.box(x1 - x0, 0.05, z1 - z0, (x0 + x1) / 2, 0.04, (z0 + z1) / 2, 0x7fd0e8);
    const rims: [number, number, number, number][] = [[x0 - t, x1 + t, z0 - t, z0], [x0 - t, x1 + t, z1, z1 + t], [x0 - t, x0, z0, z1], [x1, x1 + t, z0, z1]];
    for (const r of rims) {
      b.plain.box(r[1] - r[0], 0.5, r[3] - r[2], (r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2, 0xf6f6f2);
      walkBox(b, r[0], r[1], r[2], r[3], 0.5);
    }
    const wg = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    const wm = new THREE.Mesh(wg, MATS!.water2);
    wm.rotation.x = -Math.PI / 2;
    wm.position.set((x0 + x1) / 2, 0.36, (z0 + z1) / 2);
    b.extra.push(wm);
    b.geos.push(wg);
  }
  SLIDES.forEach((s, k) => {
    const top = s.sy,
      z0 = s.z0,
      sx = s.x,
      pcz = z0 - 2.5;
    const slabC = k ? 0x2a7de0 : 0xe03a3a,
      railC = k ? 0x35e6ff : 0xffd23a;
    b.plain.box(5, 0.4, 5, sx, top - 0.4, pcz, 0xe8e8ee);
    walkBox(b, sx - 2.5, sx + 2.5, pcz - 2.5, pcz + 2.5, top);
    for (const dx of [-2.2, 2.2]) for (const dz of [-2.2, 2.2]) b.plain.cyl(0.25, top - 0.4, sx + dx, 0, pcz + dz, 0xb8bcc6);
    addStairs(b, sx - 2.5 - 12 * 0.8, pcz, "+x", 2.6, 12, 0.55, 0.8, 0xdcdce4);
    const rail = (x0: number, x1: number, rz0: number, rz1: number) => {
      b.plain.box(x1 - x0, 1.1, rz1 - rz0, (x0 + x1) / 2, top, (rz0 + rz1) / 2, railC);
      addCollider(b, x0, rz0, x1, rz1, top + 1.1);
    };
    rail(sx - 2.5, sx + 2.5, pcz - 2.5, pcz - 2.4);
    rail(sx + 2.4, sx + 2.5, pcz - 2.5, pcz + 2.5);
    rail(sx - 2.5, sx - 2.4, pcz - 2.5, pcz - 1.3);
    rail(sx - 2.5, sx - 2.4, pcz + 1.3, pcz + 2.5);
    rail(sx - 2.5, sx - 1.5, pcz + 2.4, pcz + 2.5);
    rail(sx + 1.5, sx + 2.5, pcz + 2.4, pcz + 2.5);
    const L = Math.hypot(s.z1 - z0, s.sy - s.ey);
    const ang = Math.atan2(s.sy - s.ey, s.z1 - z0);
    const my = (s.sy + s.ey) / 2,
      mz = (z0 + s.z1) / 2;
    b.plain.boxR(3, 0.3, L, sx, my - 0.15, mz, slabC, ang, 0, 0);
    for (const sd of [-1, 1]) b.plain.boxR(0.3, 0.9, L, sx + sd * 1.6, my + 0.15, mz, railC, ang, 0, 0);
    for (let z = z0 + 5; z < s.z1 - 2; z += 6) {
      const y = s.sy - ((z - z0) * (s.sy - s.ey)) / (s.z1 - z0);
      b.plain.cyl(0.22, Math.max(0.3, y - 0.35), sx, 0, z, 0xb8bcc6);
    }
  });
  const az = cz + 36;
  for (const sd of [-1, 1]) {
    b.plain.box(1.4, 9, 1.4, cx + sd * 7, 0, az, 0x1fa6e0);
    addCollider(b, cx + sd * 7 - 0.7, az - 0.7, cx + sd * 7 + 0.7, az + 0.7, 9);
  }
  b.plain.box(15.4, 0.9, 1.2, cx, 9, az, 0x18c8c0);
  b.plain.box(13.4, 3.6, 0.9, cx, 9.5, az, 0x0a3a5a);
  addSignMesh(b, "water", 13, 3.25, cx, 11.3, az + 0.5, 0);
  addSignMesh(b, "water", 13, 3.25, cx, 11.3, az - 0.5, Math.PI);
  for (const [px, pz] of [[-36, -34], [36, -34], [-36, 6], [36, 8], [-4, 8], [6, -10], [-36, 36], [30, 36]] as [number, number][]) addPalm(b, cx + px, cz + pz);
  const cols = [0xff5a5a, 0x35c0e8, 0xffd23a, 0x5cff8a];
  for (let k = 0; k < 6; k++) {
    const x = cx + 33,
      z = cz + 14 + k * 3.2;
    b.plain.box(1.9, 0.35, 0.8, x, 0.25, z, cols[k % 4]);
    b.plain.box(0.15, 0.5, 0.8, x + 0.9, 0.45, z, cols[k % 4]);
    if (k % 2) {
      b.plain.cyl(0.06, 2.6, x - 1.4, 0, z, 0xdddddd);
      b.plain.cone(1.7, 0.7, x - 1.4, 2.5, z, cols[(k + 1) % 4]);
    }
  }
  const lg = [cx - 2, cz + 23];
  for (const dx of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) b.plain.cyl(0.07, 2.4, lg[0] + dx, 0, lg[1] + dz, 0xffffff);
  b.plain.box(1.3, 0.15, 1.3, lg[0], 2.4, lg[1], 0xe03a3a);
  b.plain.box(1.3, 0.8, 0.12, lg[0], 2.55, lg[1] - 0.6, 0xe03a3a);
  b.plain.cone(1, 0.5, lg[0], 4.4, lg[1], 0xffffff, true, 1.3, 1.3);
  addCollider(b, lg[0] - 0.7, lg[1] - 0.7, lg[0] + 0.7, lg[1] + 0.7, 3);
  b.plain.cyl(0.25, 2.4, cx + 9, 0, cz + 26, 0xe8e8ee);
  b.plain.cone(1.7, 0.9, cx + 9, 2.2, cz + 26, 0xff5a5a);
  const sn = addVolume(b, cx - 26, cz - 12, 10, 8, 0, 1, "stucco", 0xfff2c8, false);
  roofClutter(b, sn.x0, sn.x1, sn.z0, sn.z1, sn.top, false);
  for (let i = 0; i < 2; i++) addTree(b, cx + rr(rnd, -30, 30), cz - 34, 1.1, false);
}

/* ------------------------------- sunset port ------------------------------ */

function genSunport(b: Build) {
  const { cx, cz } = PORT;
  const rnd = b.rnd;
  const bx0 = cx - 37,
    bx1 = cx - 6;
  b.plain.box(75, 0.05, 75, cx, 0, cz, 0x8c8a82);
  b.plain.box(bx1 - bx0, 0.1, 72, (bx0 + bx1) / 2, 0, cz, 0x0e3a55);
  const wg = new THREE.PlaneGeometry(bx1 - bx0, 72);
  const wm = new THREE.Mesh(wg, MATS!.water);
  wm.rotation.x = -Math.PI / 2;
  wm.position.set((bx0 + bx1) / 2, 0.16, cz);
  b.extra.push(wm);
  b.geos.push(wg);
  b.plain.box(1.2, 0.8, 72, bx1 + 0.4, 0, cz, 0x6e6c66);
  addCollider(b, bx0 - 0.4, cz - 37, bx1, cz + 37, 1.0);
  for (let z = cz - 34; z <= cz + 34; z += 6) b.plain.cyl(0.3, 0.6, bx1 + 1.4, 0, z, 0x222428, true);
  // cargo ship
  const ship = new THREE.Group();
  ship.position.set(cx - 24, 0.1, cz - 4);
  const S1: GL = [];
  const N1: GL = [];
  lbox(S1, 11, 1.6, 40, 0, -0.3, 0, 0x9a1f1f);
  lbox(S1, 11, 3.4, 40, 0, 1.3, 0, 0x2b3a4a);
  lbox(S1, 7.8, 1.6, 7.8, 0, -0.3, 20, 0x9a1f1f, Math.PI / 4);
  lbox(S1, 7.8, 3.4, 7.8, 0, 1.3, 20, 0x2b3a4a, Math.PI / 4);
  lbox(S1, 10.4, 0.2, 40, 0, 4.7, 0, 0x6b5a46);
  lbox(S1, 9, 6, 7, 0, 4.9, -14, 0xf2f2f2);
  lbox(S1, 9.4, 1.6, 8, 0, 10.9, -14, 0xffffff);
  lbox(N1, 8.4, 0.9, 0.15, 0, 11.3, -9.95, 0x7fd4ff);
  lbox(N1, 8.4, 0.9, 0.15, 0, 7.4, -10.45, 0x7fd4ff);
  lcyl(S1, 1.4, 4.5, 0, 12.5, -17, 0xd62d2d);
  lcyl(S1, 1.45, 0.6, 0, 17.0, -17, 0x1a1a1a);
  for (let i = 0; i < 5; i++) for (let c = 0; c < 4; c++) {
    const n = 1 + (rnd() < 0.5 ? 1 : 0);
    const col = pick(rnd, [0xb5362d, 0x2b5ea8, 0xd49a1a, 0x2f7d4f, 0xc9c9c9, 0x6a3e8e, 0xd25a1c]);
    for (let k = 0; k < n; k++) lbox(S1, 2.3, 2.5, 6, -3.9 + c * 2.6, 4.9 + k * 2.5, -6 + i * 6.4, col);
  }
  ship.add(animMesh(b, S1, MATS!.plain));
  ship.add(animMesh(b, N1, MATS!.neon, false));
  b.extra.push(ship);
  // small yacht
  const yacht = new THREE.Group();
  yacht.position.set(cx - 12, 0.1, cz + 22);
  const Y1: GL = [];
  lbox(Y1, 5, 1.4, 14, 0, -0.2, 0, 0xffffff);
  lbox(Y1, 5.1, 0.35, 14.1, 0, 0.5, 0, 0x1f4fd0);
  lbox(Y1, 3.5, 1.4, 3.5, 0, -0.2, 8.4, 0xffffff, Math.PI / 4);
  lbox(Y1, 3.6, 1.7, 5, 0, 1.2, -1.5, 0xf4f4f4);
  lbox(Y1, 3.8, 0.2, 5.4, 0, 2.9, -1.5, 0x1f4fd0);
  lcyl(Y1, 0.1, 6, 0, 3.1, -1.5, 0xcccccc);
  yacht.add(animMesh(b, Y1, MATS!.plain));
  b.extra.push(yacht);
  b.anims.push((t) => {
    ship.position.y = 0.1 + Math.sin(t * 0.9) * 0.1;
    ship.rotation.z = Math.sin(t * 0.7) * 0.012;
    yacht.position.y = 0.1 + Math.sin(t * 1.3 + 1) * 0.14;
    yacht.rotation.z = Math.sin(t * 1.1) * 0.03;
  });
  // gantry cranes with moving trolleys
  [cz - 22, cz + 6].forEach((zc, k) => {
    for (const lx of [cx - 1.5, cx + 8.5]) for (const lz of [-4.5, 4.5]) {
      b.plain.box(1.1, 15, 1.1, lx, 0, zc + lz, 0xe8a020);
      addCollider(b, lx - 0.55, zc + lz - 0.55, lx + 0.55, zc + lz + 0.55, 15);
    }
    b.plain.box(11.2, 1.0, 1.0, cx + 3.5, 14.2, zc - 4.5, 0xe8a020);
    b.plain.box(11.2, 1.0, 1.0, cx + 3.5, 14.2, zc + 4.5, 0xe8a020);
    b.plain.box(36, 1.8, 2.4, cx - 4, 14.9, zc, 0xe8a020);
    b.plain.box(3.4, 2.6, 3.0, cx + 10, 14.9, zc, 0x555a64);
    const tr = new THREE.Group();
    const T: GL = [];
    lbox(T, 3.2, 1.0, 2.8, 0, 13.3, 0, 0xc0302a);
    lbox(T, 0.12, 6.4, 0.12, -1.0, 6.9, 0, 0x222428);
    lbox(T, 0.12, 6.4, 0.12, 1.0, 6.9, 0, 0x222428);
    lbox(T, 2.4, 2.6, 6.1, 0, 4.3, 0, pick(rnd, [0xb5362d, 0x2b5ea8, 0xd49a1a, 0x2f7d4f]));
    tr.add(animMesh(b, T, MATS!.plain));
    tr.position.set(cx - 12, 0, zc);
    b.extra.push(tr);
    b.anims.push((t) => {
      tr.position.x = cx - 9 + Math.sin(t * 0.25 + k * 2) * 11;
      tr.position.y = Math.sin(t * 0.5 + k) * 0.8;
    });
  });
  addContainers(b, cx + 12, cz - 36, cx + 36, cz - 14);
  const wh = addVolume(b, cx + 24, cz + 20, 22, 16, 0, 2, "concrete", 0xc8ccd0, false);
  roofClutter(b, wh.x0, wh.x1, wh.z0, wh.z1, wh.top, false);
  // lighthouse with a sweeping beam
  const lx = cx - 2,
    lz = cz + 32;
  for (let i = 0; i < 5; i++) b.plain.cyl(2.6 - i * 0.12, 4, lx, i * 4, lz, i % 2 ? 0xd62d2d : 0xf5f5f5, true);
  b.plain.cyl(3.2, 0.5, lx, 20, lz, 0x333338, true);
  b.neon.cyl(1.5, 2.2, lx, 20.5, lz, 0xffe9a0, true);
  b.plain.cone(2.2, 2.2, lx, 22.7, lz, 0xd62d2d);
  addCollider(b, lx - 2.7, lz - 2.7, lx + 2.7, lz + 2.7, 25);
  const beam = new THREE.Group();
  beam.position.set(lx, 21.6, lz);
  const bg = new THREE.CylinderGeometry(0.4, 5, 70, 12, 1, true);
  bg.rotateZ(-Math.PI / 2);
  bg.translate(35, 0, 0);
  b.geos.push(bg);
  const m1 = new THREE.Mesh(bg, BEAM_MAT);
  const m2 = new THREE.Mesh(bg, BEAM_MAT);
  m2.rotation.y = Math.PI;
  beam.add(m1, m2);
  b.extra.push(beam);
  b.anims.push((_t, dt) => (beam.rotation.y += dt * 0.7));
  b.plain.box(15.4, 3.9, 0.3, cx + 16.5, 6.5, cz + 35, 0x2a1020);
  for (const px of [9.5, 23.5]) b.plain.cyl(0.18, 8.5, cx + px, 0, cz + 35, 0x333338);
  addSignMesh(b, "port", 15, 3.75, cx + 16.5, 6.5, cz + 35.2, 0);
  addSignMesh(b, "port", 15, 3.75, cx + 16.5, 6.5, cz + 34.8, Math.PI);
  for (let i = 0; i < 6; i++) b.plain.cyl(0.4, 1.0, cx + rr(rnd, 8, 20), 0, cz + rr(rnd, 30, 36), 0x3a5a8a, true);
}

const PICK_COLORS: Record<PickupType, number> = { health: 0xff3355, armor: 0x3a8bff, ammo: 0xffc233, cash: 0x33ff77, rpg: 0xff7a1a };
const beamGeo = new THREE.CylinderGeometry(0.5, 0.5, 5, 10, 1, true);
const beamMats: Partial<Record<PickupType, THREE.MeshBasicMaterial>> = {};
const pickMats: Partial<Record<string, THREE.MeshStandardMaterial>> = {};
function pm(color: number, emissive = 0.25) {
  const k = color + ":" + emissive;
  if (!pickMats[k]) pickMats[k] = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: emissive, roughness: 0.5 });
  return pickMats[k]!;
}
const pbox = new THREE.BoxGeometry(1, 1, 1);
const pcyl = new THREE.CylinderGeometry(1, 1, 1, 10);
const pcone = new THREE.ConeGeometry(1, 1, 10);

function makePickupMesh(type: PickupType): { g: THREE.Group; icon: THREE.Group } {
  const g = new THREE.Group();
  if (!beamMats[type]) beamMats[type] = new THREE.MeshBasicMaterial({ color: PICK_COLORS[type], transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Mesh(beamGeo, beamMats[type]);
  beam.position.y = 2.5;
  g.add(beam);
  const icon = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0, rx = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    icon.add(mesh);
  };
  switch (type) {
    case "health":
      add(pbox, pm(0xf4f4f4), 0.5, 0.5, 0.5);
      add(pbox, pm(0xe01030, 0.6), 0.3, 0.08, 0.52);
      add(pbox, pm(0xe01030, 0.6), 0.08, 0.3, 0.52);
      add(pbox, pm(0xe01030, 0.6), 0.52, 0.08, 0.3);
      break;
    case "armor":
      add(pbox, pm(0x2c6fe0, 0.5), 0.55, 0.62, 0.22);
      add(pbox, pm(0xdfe8ff, 0.4), 0.3, 0.2, 0.24, 0, 0.1, 0);
      break;
    case "ammo":
      add(pbox, pm(0x6e5a2a), 0.6, 0.36, 0.4);
      add(pbox, pm(0xffc233, 0.8), 0.62, 0.1, 0.42, 0, 0.08, 0);
      break;
    case "cash":
      add(pbox, pm(0x2e8b4a), 0.55, 0.14, 0.3);
      add(pbox, pm(0x7be08f, 0.5), 0.3, 0.16, 0.32);
      break;
    case "rpg":
      add(pcyl, pm(0x3b4a2a), 0.07, 0.9, 0.07, 0, 0, 0, Math.PI / 2);
      add(pcone, pm(0xc9632a, 0.5), 0.12, 0.3, 0.12, 0.55, 0, 0, -Math.PI / 2);
      break;
  }
  icon.position.y = 1.0;
  g.add(icon);
  return { g, icon };
}

/* ------------------------------------------------------------------ */


/** helpers handed to the generators of the extra locations (places2a / places2b) */
export const KIT = {
  get mats() {
    return MATS!;
  },
  addCollider,
  walkBox,
  addStairs,
  addVolume,
  roofClutter,
  addTree,
  addLamp,
  addSignMesh,
  addContainers,
  addPalm,
  strutGeo,
  animMesh,
};
export type Kit = typeof KIT;
export type { Build };
type GenFn = (b: Build, k: Kit, bi: number, bj: number) => void;
const GEN2: Partial<Record<District, GenFn>> = { ...GEN_A, ...GEN_B } as Partial<Record<District, GenFn>>;

export class World {
  scene: THREE.Scene;
  q: QualityPreset;
  mats: Mats;
  chunks = new Map<string, Chunk>();
  radius: number;
  group = new THREE.Group();
  onChunk?: (c: Chunk) => void;
  onUnload?: (c: Chunk) => void;
  ground!: THREE.Mesh;
  private grassGeo = new THREE.PlaneGeometry(76, 76);
  private waterGeo = new THREE.CircleGeometry(11, 24);

  constructor(scene: THREE.Scene, q: QualityPreset, aniso: number) {
    this.scene = scene;
    this.q = q;
    this.radius = q.radius;
    scene.add(this.group);

    const mk = (kind: FacadeKind, rough: number, metal: number) => {
      const t = makeFacade(kind, q.texSize, aniso);
      return new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.emissive, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughness: rough, metalness: metal, envMapIntensity: kind === "glass" ? 1.4 : 0.6 });
    };
    const st = makeStoreTexture(q.texSize, aniso);
    const grassTex = makeGrassTexture(aniso);
    grassTex.repeat.set(76 / 8, 76 / 8);
    const glowTex = makeGlowTexture();
    this.mats = {
      facade: { glass: mk("glass", 0.18, 0.55), brick: mk("brick", 0.85, 0), concrete: mk("concrete", 0.8, 0.02), stucco: mk("stucco", 0.9, 0) },
      store: new THREE.MeshStandardMaterial({ map: st.map, emissiveMap: st.emissive, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.6, metalness: 0.05, vertexColors: true }),
      plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 }),
      glow: new THREE.MeshBasicMaterial({ map: glowTex, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true }),
      sigX: new THREE.MeshBasicMaterial({ color: 0xff2020, side: THREE.DoubleSide, vertexColors: true }),
      sigZ: new THREE.MeshBasicMaterial({ color: 0x30ff60, side: THREE.DoubleSide, vertexColors: true }),
      grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      water: new THREE.MeshStandardMaterial({ color: 0x2a6f8f, roughness: 0.08, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      water2: new THREE.MeshStandardMaterial({ color: 0x2aa8e0, roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      lampA: new THREE.MeshBasicMaterial({ color: 0x401010, vertexColors: true }),
      lampB: new THREE.MeshBasicMaterial({ color: 0x401010, vertexColors: true }),
      rail: new THREE.MeshStandardMaterial({ map: makeRailTexture(aniso), roughness: 1, metalness: 0 }),
      neon: new THREE.MeshBasicMaterial({ vertexColors: true }),
      lava: new THREE.MeshBasicMaterial({ vertexColors: true }),
    };
    this.mats.glow.visible = false;

    MATS = this.mats;
    // endless ground: one big plane that follows the player in whole 100 m steps (every tile is identical)
    const K = 21;
    const gt = makeGroundTexture(q.groundTex, aniso);
    gt.repeat.set(K, K);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(K * S, K * S), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.93, metalness: 0 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.group.add(this.ground);
  }

  key(bi: number, bj: number) {
    return bi + "," + bj;
  }

  getChunk(bi: number, bj: number) {
    return this.chunks.get(bi + "," + bj);
  }

  isLoadedAt(x: number, z: number) {
    return this.chunks.has(Math.floor(x / S) + "," + Math.floor(z / S));
  }

  setNight(night: number) {
    const n = night;
    for (const k of Object.keys(this.mats.facade) as FacadeKind[]) this.mats.facade[k].emissiveIntensity = n * 1.15;
    this.mats.store.emissiveIntensity = 0.3 + n * 1.1;
    this.mats.glow.opacity = n * 0.85;
    this.mats.glow.visible = n > 0.02;
    setSignGlow(n);
    ZS.night = n;
  }

  updateRailLamps(active: boolean, t: number) {
    const on = active && Math.floor(t * 2.5) % 2 === 0;
    this.mats.lampA.color.setHex(active ? (on ? 0xff2a2a : 0x401010) : 0x401010);
    this.mats.lampB.color.setHex(active ? (!on ? 0xff2a2a : 0x401010) : 0x401010);
  }

  updateSignals(t: number) {
    const cols = [0x30ff60, 0xffb020, 0xff2020];
    this.mats.sigZ.color.setHex(cols[signalState(t, 0)]);
    this.mats.sigX.color.setHex(cols[signalState(t, 1)]);
  }

  update(px: number, pz: number, maxNew: number) {
    this.ground.position.set(Math.round(px / S) * S, 0, Math.round(pz / S) * S);
    const bi = Math.floor(px / S);
    const bj = Math.floor(pz / S);
    const r = this.radius;
    const need: { bi: number; bj: number; d: number }[] = [];
    for (let di = -r; di <= r; di++)
      for (let dj = -r; dj <= r; dj++) {
        const d = di * di + dj * dj;
        if (d > (r + 0.5) * (r + 0.5)) continue;
        const ci = bi + di,
          cj = bj + dj;
        if (!this.chunks.has(ci + "," + cj)) need.push({ bi: ci, bj: cj, d });
      }
    need.sort((a, b) => a.d - b.d);
    for (let i = 0; i < Math.min(maxNew, need.length); i++) this.build(need[i].bi, need[i].bj);
    for (const [k, c] of this.chunks) {
      if (Math.max(Math.abs(c.bi - bi), Math.abs(c.bj - bj)) > r + 1) {
        this.onUnload?.(c);
        this.group.remove(c.group);
        c.geos.forEach((g) => g.dispose());
        this.chunks.delete(k);
      }
    }
  }

  animate(t: number, dt: number) {
    for (const c of this.chunks.values()) for (const a of c.anims) a(t, dt);
  }

  nearColliders(x: number, z: number, out: Collider[]) {
    out.length = 0;
    const bi = Math.floor(x / S);
    const bj = Math.floor(z / S);
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        const c = this.chunks.get(bi + di + "," + (bj + dj));
        if (c) for (const col of c.colliders) out.push(col);
      }
    return out;
  }

  private addRailTrack(b: Build, bi: number) {
    const gx0 = bi * S;
    const roadX = gx0;
    const hasRoad = true;
    const xa = roadX - 12.6;
    const xb = gx0 + 87.4;
    if (xb - xa < 2) return;
    const len = xb - xa;
    const cx = (xa + xb) / 2;
    const xi0 = gx0 + 12.6;
    const xi1 = gx0 + 87.4;
    for (const tz of TRACK_Z) {
      for (const sd of [-1, 1]) b.plain.box(len, 0.14, 0.07, cx, 0.03, tz + sd * 0.7175, 0x9aa0a8);
      if (xi1 - xi0 > 1) {
        const geo = new THREE.PlaneGeometry(xi1 - xi0, 4.4);
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * ((xi1 - xi0) / 2.5));
        const m = new THREE.Mesh(geo, this.mats.rail);
        m.rotation.x = -Math.PI / 2;
        m.position.set((xi0 + xi1) / 2, 0.045, tz);
        m.receiveShadow = true;
        b.extra.push(m);
        b.geos.push(geo);
      }
      if (hasRoad) b.plain.box(25.2, 0.08, 4.6, roadX, 0, tz, 0x3a3b3f);
    }
    if (hasRoad) {
      for (const mx of [roadX - 9.4, roadX + 9.4]) {
        for (const mz of [TRACK_Z[0] - 4.6, TRACK_Z[1] + 4.6]) {
          b.plain.cyl(0.07, 3.6, mx, 0, mz, 0xdadada);
          b.plain.boxR(1.4, 0.14, 0.05, mx, 3.9, mz, 0xf2f2f2, 0, 0, Math.PI / 4);
          b.plain.boxR(1.4, 0.14, 0.05, mx, 3.9, mz, 0xf2f2f2, 0, 0, -Math.PI / 4);
          b.plain.box(1.3, 0.7, 0.12, mx, 2.7, mz, 0x15161a);
          for (const lx of [-0.3, 0.3]) {
            const lamp = lx < 0 ? b.lampA : b.lampB;
            lamp.plane(0.46, 0.46, mx + lx, 3.05, mz + 0.07, 0xffffff, 0, 0);
            lamp.plane(0.46, 0.46, mx + lx, 3.05, mz - 0.07, 0xffffff, 0, Math.PI);
          }
          addCollider(b, mx - 0.2, mz - 0.2, mx + 0.2, mz + 0.2, 4);
        }
      }
    }
  }

  private build(bi: number, bj: number) {
    const district = districtOf(bi, bj);
    const rnd = mulberry32(hash2(bi, bj, 1337));
    const group = new THREE.Group();
    const geos: THREE.BufferGeometry[] = [];
    const b: Build = {
      rnd,
      fb: { glass: new Batch(), brick: new Batch(), concrete: new Batch(), stucco: new Batch() },
      store: new Batch(),
      plain: new Batch(),
      glow: new Batch(),
      sigX: new Batch(),
      sigZ: new Batch(),
      colliders: [],
      geos,
      extra: [],
      lampA: new Batch(),
      lampB: new Batch(),
      neon: new Batch(),
      lava: new Batch(),
      anims: [],
      bonus: [],
    };
    const x0 = bi * S + 12.6;
    const x1 = (bi + 1) * S - 12.6;
    const z0 = bj * S + 12.6;
    const z1 = (bj + 1) * S - 12.6;

    if (x1 - x0 > 8 && z1 - z0 > 8) {
      switch (district) {
        case "downtown":
          genDowntown(b, x0, z0, x1, z1);
          break;
        case "mid":
          genMid(b, x0, z0, x1, z1);
          break;
        case "residential":
          genResidential(b, x0, z0, x1, z1);
          break;
        case "industrial":
          genIndustrial(b, x0, z0, x1, z1);
          break;
        case "park":
          genPark(b, x0, z0, x1, z1);
          break;
        case "temple":
          genTemple(b);
          break;
        case "himalaya":
          genHimalaya(b, x0, z0, x1, z1);
          break;
        case "haunted":
          genHaunted(b);
          break;
        case "fair":
          genFair(b);
          break;
        case "waterpark":
          genWaterPark(b);
          break;
        case "sunport":
          genSunport(b);
          break;
        case "plaza":
          genPlaza(b, x0, z0, x1, z1);
          break;
        case "military":
          genMilitary(b);
          break;
        case "rail":
          genRail(b, bi, x0, z0, x1, z1);
          break;
        case "club":
          genClub(b);
          break;
        case "dragon":
          genDragon(b);
          break;
        default: {
          const g2 = GEN2[district];
          if (g2) g2(b, KIT, bi, bj);
        }
      }
    }

    if (bj === RAIL_ROW) this.addRailTrack(b, bi);

    // street furniture
    const inLand = (_x: number, _z: number) => true;
    const gx0 = bi * S,
      gx1 = (bi + 1) * S,
      gz0 = bj * S,
      gz1 = (bj + 1) * S;
    for (const t of [24, 50, 76]) {
      const lamps: [number, number, number, number][] = [
        [gx0 + t, gz0 + 8.9, 0, -1],
        [gx0 + t, gz1 - 8.9, 0, 1],
        [gx0 + 8.9, gz0 + t, -1, 0],
        [gx1 - 8.9, gz0 + t, 1, 0],
      ];
      for (const l of lamps) if (inLand(l[0], l[1]) && (district !== "park" || t !== 50)) addLamp(b, l[0], l[1], l[2], l[3]);
    }
    if (!NO_STREET_TREES.has(district)) {
      const sp = district === "downtown" ? 0.5 : 1;
      for (const t of [12.5, 37, 63, 87.5]) {
        if (rnd() > sp) continue;
        const trees: [number, number][] = [
          [gx0 + t, gz0 + 11.2],
          [gx0 + t, gz1 - 11.2],
          [gx0 + 11.2, gz0 + t],
          [gx1 - 11.2, gz0 + t],
        ];
        for (const p of trees) if (rnd() < 0.75 && inLand(p[0], p[1])) addTree(b, p[0], p[1], rr(rnd, 0.8, 1.1), false);
      }
    }
    {
      addSignal(b, gx0 + 8.7, gz0 + 8.7);
      addSignal(b, gx1 - 8.7, gz0 + 8.7);
      addSignal(b, gx0 + 8.7, gz1 - 8.7);
      addSignal(b, gx1 - 8.7, gz1 - 8.7);
    }

    const m = this.mats;
    b.fb.glass.build(m.facade.glass, geos, group, true);
    b.fb.brick.build(m.facade.brick, geos, group, true);
    b.fb.concrete.build(m.facade.concrete, geos, group, true);
    b.fb.stucco.build(m.facade.stucco, geos, group, true);
    b.store.build(m.store, geos, group, true);
    b.plain.build(m.plain, geos, group, true);
    const gm = b.glow.build(m.glow, geos, group, false, false);
    if (gm) gm.renderOrder = 2;
    b.sigX.build(m.sigX, geos, group, false, false);
    b.sigZ.build(m.sigZ, geos, group, false, false);
    b.lampA.build(m.lampA, geos, group, false, false);
    b.lampB.build(m.lampB, geos, group, false, false);
    b.neon.build(m.neon, geos, group, false, false);
    b.lava.build(m.lava, geos, group, false, false);
    for (const o of b.extra) group.add(o);

    const cx = (bi + 0.5) * S;
    const cz = (bj + 0.5) * S;
    if (district === "residential" || district === "park") {
      const grass = new THREE.Mesh(this.grassGeo, m.grass);
      grass.rotation.x = -Math.PI / 2;
      grass.position.set(cx, 0.035, cz);
      grass.receiveShadow = true;
      group.add(grass);
    }
    if (district === "park") {
      const w = new THREE.Mesh(this.waterGeo, m.water);
      w.rotation.x = -Math.PI / 2;
      w.position.set(cx + 22, 0.07, cz + 22);
      group.add(w);
    }

    // pickups
    const pickups: Pickup[] = [];
    const pr = rnd();
    const count = pr < 0.45 ? 1 : pr < 0.6 ? 2 : 0;
    for (let i = 0; i < count; i++) {
      const r = rnd();
      let type: PickupType = r < 0.25 ? "health" : r < 0.45 ? "armor" : r < 0.75 ? "ammo" : "cash";
      if (rnd() < (district === "industrial" || district === "sunport" ? 0.22 : 0.05)) type = "rpg";
      const side = Math.floor(rnd() * 4);
      const t = rr(rnd, 18, 82);
      let px = gx0 + t,
        pz = gz0 + 10;
      if (side === 1) pz = gz1 - 10;
      if (side === 2) {
        px = gx0 + 10;
        pz = gz0 + t;
      }
      if (side === 3) {
        px = gx1 - 10;
        pz = gz0 + t;
      }
      if (!inLand(px, pz)) continue;
      const pk = makePickupMesh(type);
      pk.g.position.set(px, 0, pz);
      group.add(pk.g);
      pickups.push({ type, x: px, y: 0, z: pz, mesh: pk.g, icon: pk.icon, taken: false, phase: rnd() * 6 });
    }
    for (const bn of b.bonus) {
      const pk = makePickupMesh(bn.type);
      pk.g.position.set(bn.x, bn.y, bn.z);
      group.add(pk.g);
      pickups.push({ type: bn.type, x: bn.x, y: bn.y, z: bn.z, mesh: pk.g, icon: pk.icon, taken: false, phase: rnd() * 6 });
    }

    this.group.add(group);
    const chunk: Chunk = { bi, bj, group, colliders: b.colliders, pickups, geos, district, anims: b.anims };
    this.chunks.set(bi + "," + bj, chunk);
    this.onChunk?.(chunk);
    return chunk;
  }
}
