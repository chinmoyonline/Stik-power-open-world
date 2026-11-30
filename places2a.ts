import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { part } from "./models";
import { pick, rr } from "./util";
import type { Build, Kit } from "./world";
import { ZN, U, ISLANDS, EMBER_VENTS, EMITTERS, ZS } from "./zones";

/* ------------------------------ shared helpers ------------------------------ */

export type L = THREE.BufferGeometry[];
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
export const CONE6 = new THREE.ConeGeometry(1, 1, 6);
export const ICO = new THREE.IcosahedronGeometry(1, 1);
export const OCT = new THREE.OctahedronGeometry(1, 0);
export const lb = (l: L, w: number, h: number, d: number, x: number, yb: number, z: number, c: number, ry = 0, rx = 0, rz = 0) => l.push(part(BOX, c, x, yb + h / 2, z, rx, ry, rz, w, h, d));
export const lc = (l: L, r: number, h: number, x: number, yb: number, z: number, c: number) => l.push(part(CYL, c, x, yb + h / 2, z, 0, 0, 0, r, h, r));
export const lcone = (l: L, r: number, h: number, x: number, yb: number, z: number, c: number, flip = false) => l.push(part(CONE6, c, x, yb + h / 2, z, flip ? Math.PI : 0, 0, 0, r, h, r));
export const lico = (l: L, r: number, x: number, y: number, z: number, c: number, sy = 1) => l.push(part(ICO, c, x, y, z, 0, 0, 0, r, r * sy, r));

/** merge a list of parts into one mesh, register its geometry for disposal and add it to the chunk */
export function mesh(b: Build, l: L, mat: THREE.Material, cast = true, add = true) {
  const g = mergeGeometries(l, false)!;
  l.forEach((x) => x.dispose());
  b.geos.push(g);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  if (add) b.extra.push(m);
  return m;
}
export function plane(b: Build, w: number, d: number, x: number, y: number, z: number, mat: THREE.Material) {
  const g = new THREE.PlaneGeometry(w, d);
  b.geos.push(g);
  const m = new THREE.Mesh(g, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  b.extra.push(m);
  return m;
}
export function gate(b: Build, k: Kit, kind: Parameters<Kit["addSignMesh"]>[1], x: number, z: number, w: number, h: number, y0: number) {
  const half = w / 2 + 1.2;
  for (const s of [-1, 1]) {
    b.plain.box(1.6, y0 + h + 1, 1.6, x + s * half, 0, z, 0x2b2b33);
    k.addCollider(b, x + s * half - 0.8, z - 0.8, x + s * half + 0.8, z + 0.8, y0 + h + 1);
  }
  b.plain.box(w + 3.2, h + 0.8, 0.7, x, y0 - 0.4, z, 0x1b1b22);
  k.addSignMesh(b, kind, w, h, x, y0 + h / 2, z + 0.38, 0);
  k.addSignMesh(b, kind, w, h, x, y0 + h / 2, z - 0.38, Math.PI);
}

let _glass: THREE.MeshStandardMaterial | null = null;
export const glassMat = () => (_glass ??= new THREE.MeshStandardMaterial({ color: 0xcdeeff, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8 }));
let _crystal: THREE.MeshStandardMaterial | null = null;
export const crystalMat = () => (_crystal ??= new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.08, emissive: 0x6040ff, emissiveIntensity: 0.4, envMapIntensity: 2.4, flatShading: true }));
let _oil: THREE.MeshStandardMaterial | null = null;
export const oilMat = () => (_oil ??= new THREE.MeshStandardMaterial({ color: 0x10181a, roughness: 0.05, metalness: 0.85, envMapIntensity: 1.6 }));
let _seaMist: THREE.MeshStandardMaterial | null = null;
const mistWater = () => (_seaMist ??= new THREE.MeshStandardMaterial({ color: 0x5aa0b0, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));

const NEON = [0xff2fb8, 0x35e6ff, 0xffd23a, 0x9b5cff, 0x3dff8a, 0xff7a2a, 0xff3355];
type GenFn = (b: Build, k: Kit) => void;

/* ================================= Neon Trench ================================= */

const genNeon: GenFn = (b, k) => {
  const { cx, cz } = ZN.neon;
  const P = b.plain,
    N = b.neon,
    rnd = b.rnd;
  const W = U,
    T = 3,
    WH = 46;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x0d0c13);
  for (let i = 0; i < 10; i++) P.box(rr(rnd, 3, 8), 0.04, rr(rnd, 2, 5), cx + rr(rnd, -30, 30), 0.05, cz + rr(rnd, -26, 30), pick(rnd, [0x1a1a3a, 0x2a1038, 0x10283a]));
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    P.box(x1 - x0, WH, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, 0x1b1b24);
    k.addCollider(b, x0, z0, x1, z1, WH + 1);
  };
  wall(cx - W, cx + W, cz - W, cz - W + T);
  wall(cx - W, cx - W + T, cz - W, cz + W);
  wall(cx + W - T, cx + W, cz - W, cz + W);
  wall(cx - W, cx - 9, cz + W - T, cz + W);
  wall(cx + 9, cx + W, cz + W - T, cz + W);
  P.box(18, WH - 14, T, cx, 14, cz + W - T, 0x1b1b24);
  for (const hy of [6, 14, 22, 30, 38]) {
    P.box(74.8 - 2 * T, 0.7, 0.5, cx, hy, cz - W + T + 0.25, 0x2c2c3a);
    P.box(0.5, 0.7, 74.8 - 2 * T, cx - W + T + 0.25, hy, cz, 0x2c2c3a);
    P.box(0.5, 0.7, 74.8 - 2 * T, cx + W - T - 0.25, hy, cz, 0x2c2c3a);
  }
  for (let i = 0; i < 9; i++) N.box(0.22, 30, 0.22, cx - 32 + i * 8, 4, cz - W + T + 0.5, i % 2 ? 0x35e6ff : 0xff2fb8);
  for (let i = 0; i < 7; i++) {
    N.box(0.22, 28, 0.22, cx - W + T + 0.5, 6, cz - 28 + i * 9, i % 2 ? 0xff2fb8 : 0x35e6ff);
    N.box(0.22, 28, 0.22, cx + W - T - 0.5, 6, cz - 28 + i * 9, i % 2 ? 0x35e6ff : 0xff2fb8);
  }
  P.box(70, 1.1, 1.1, cx, 17, cz - 6, 0x3a3a48);
  P.box(70, 1.1, 1.1, cx, 19.5, cz + 10, 0x3a3a48);
  P.box(1.1, 1.1, 70, cx - 18, 22, cz, 0x3a3a48);
  P.box(1.1, 1.1, 70, cx + 18, 24, cz, 0x3a3a48);
  const rows: [number, number][] = [[-24, -22], [0, -22], [24, -22], [-24, 22], [24, 22]];
  for (const [dx, dz] of rows) {
    const fl = 6 + Math.floor(rnd() * 5);
    const v = k.addVolume(b, cx + dx, cz + dz, 20, 16, 0, fl, pick(rnd, ["concrete", "brick", "glass"] as const), pick(rnd, [0x8a86a8, 0x7a90a8, 0xa886a8]), true);
    const fz = dz < 0 ? v.z1 + 0.15 : v.z0 - 0.15;
    for (let s = 0; s < 8; s++) N.box(rr(rnd, 0.5, 3.2), rr(rnd, 1, 5), 0.25, cx + dx + rr(rnd, -8, 8), rr(rnd, 3, fl * 3.4 - 5), fz, pick(rnd, NEON));
    k.addSignMesh(b, "neon", 8, 2, cx + dx, 5.5, fz + (dz < 0 ? 0.2 : -0.2), dz < 0 ? 0 : Math.PI);
    b.glow.plane(8, 8, cx + dx, 12, fz + (dz < 0 ? 0.6 : -0.6), pick(rnd, [0xff40c0, 0x40e0ff]), 0, dz < 0 ? 0 : Math.PI);
  }
  // plaza hologram
  P.cyl(6, 0.3, cx, 0, cz, 0x2a2a3a, true);
  N.cyl(5.7, 0.1, cx, 0.3, cz, 0xff2fb8, true);
  N.cyl(1.0, 15, cx, 0.3, cz, 0x35e6ff, true);
  N.cyl(2.2, 0.3, cx, 9, cz, 0xff2fb8, true);
  k.addCollider(b, cx - 1.3, cz - 1.3, cx + 1.3, cz + 1.3, 15);
  for (const e of EMITTERS.filter((e) => e.zone === "neon")) {
    P.cyl(1.0, 2.2, e.x, 0, e.z, 0x2a2a34, true);
    N.cyl(0.8, 0.2, e.x, 2.2, e.z, 0xff6a2a, true);
    k.addCollider(b, e.x - 1, e.z - 1, e.x + 1, e.z + 1, 2.4);
  }
  for (const s of [-1, 1]) N.box(0.5, 13, 0.5, cx + s * 9, 0, cz + W + 0.3, s > 0 ? 0xff2fb8 : 0x35e6ff);
  k.addSignMesh(b, "neon", 16, 4, cx, 24, cz + W + 0.1, 0);
  b.bonus.push({ type: "cash", x: cx + 4, y: 0, z: cz + 4 }, { type: "health", x: cx - 4, y: 0, z: cz - 4 });
};

/* ================================= Rust Harbor ================================= */

const genRust: GenFn = (b, k) => {
  const { cx, cz } = ZN.rust;
  const P = b.plain,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x5c5a56);
  P.box(41.4, 0.05, 74.8, cx - 16.7, 0, cz, 0x1b2224);
  plane(b, 41.4, 74.8, cx - 16.7, 0.4, cz, oilMat());
  P.box(1.2, 0.7, 74.8, cx + 4.6, 0, cz, 0x4a4844);
  for (let z = -34; z <= 34; z += 7) P.cyl(0.32, 0.8, cx + 5.4, 0, cz + z, 0x222428, true);
  for (let i = 0; i < 12; i++) P.box(rr(rnd, 2, 7), 0.03, rr(rnd, 2, 6), cx + rr(rnd, 8, 34), 0.07, cz + rr(rnd, -34, 34), 0x0d1315);
  // docked rusty giant
  const sx = cx - 3,
    sz = cz + 8;
  P.box(12, 7, 48, sx, -2, sz, 0x7a3a1c);
  P.box(12.2, 0.5, 48.2, sx, 1.2, sz, 0x5a2a14);
  P.box(12.1, 1.4, 48.1, sx, -0.6, sz, 0x3a2a22);
  P.box(11.4, 0.2, 47, sx, 5, sz, 0x4a463e);
  k.addCollider(b, sx - 6, sz - 24, sx + 6, sz + 24, 5);
  k.walkBox(b, sx - 6, sx + 6, sz - 24, sz + 24, 5);
  P.box(9, 6, 7, sx, 5.2, sz + 19, 0x8a8478);
  P.box(9.4, 2, 8, sx, 11.2, sz + 19, 0x9a9488);
  P.box(9.6, 0.9, 0.12, sx, 11.8, sz + 15, 0x20262a);
  P.cyl(1.4, 5, sx, 13.2, sz + 20, 0x9a3a1a);
  k.addCollider(b, sx - 4.5, sz + 15.5, sx + 4.5, sz + 22.5, 13.2);
  for (let i = 0; i < 6; i++) {
    const zz = sz - 18 + i * 5.2;
    if (i === 3) continue;
    const cc = pick(rnd, [0x8a2a1e, 0x2a4a7a, 0x6a5a2a, 0x3a5a3a]);
    P.box(2.4, 2.5, 5.6, sx + rr(rnd, -2.5, 2.5), 5.2, zz, cc);
    k.addCollider(b, sx - 5, zz - 2.8, sx + 5, zz + 2.8, 7.7);
  }
  P.cyl(0.25, 9, sx + 3, 5.2, sz - 8, 0x555a60);
  P.boxR(0.5, 8, 0.5, sx + 1.5, 13, sz - 8, 0x555a60, 0, 0, 1.0);
  k.addStairs(b, cx + 5.5, cz + 14, "-z", 3, 9, 0.55, 1.2, 0x6a665c);
  k.walkBox(b, cx + 3, cx + 7, cz + 0.8, cz + 3.4, 4.95);
  P.box(4, 4.95, 2.6, cx + 5, 0, cz + 2.1, 0x6a665c);
  // wrecks
  P.boxR(10, 6, 40, cx - 24, -1.5, cz - 14, 0x6a3418, 0, 0, 0.2);
  P.boxR(7, 5, 12, cx - 24, 4, cz - 24, 0x8a8478, 0, 0, 0.25);
  k.addCollider(b, cx - 29, cz - 34, cx - 19, cz + 6, 4);
  P.boxR(8, 7, 16, cx - 30, -1.5, cz + 30, 0x5a2e16, -0.35, 0, 0);
  k.addCollider(b, cx - 34, cz + 22, cx - 26, cz + 37, 4);
  // piers
  for (const [pz, x0] of [[cz - 26, cx - 14], [cz - 32.5, cx - 10]] as [number, number][]) {
    P.box(cx + 4 - x0, 0.6, 4, (x0 + cx + 4) / 2, 0, pz, 0x3a2a1c);
    for (let x = x0; x < cx + 4; x += 1.4) P.box(0.1, 0.62, 4, x, 0, pz, 0x241a10);
    for (let x = x0; x <= cx + 4; x += 4) for (const s of [-1, 1]) P.cyl(0.18, 1.4, x, -0.4, pz + s * 2, 0x2a2018);
    k.walkBox(b, x0, cx + 4, pz - 2, pz + 2, 0.6);
  }
  // collapsed gantry cranes
  for (const [gx, gz] of [[cx + 15, cz - 18], [cx + 15, cz + 26]] as [number, number][]) {
    for (const lx of [0, 8]) for (const lz of [-4, 4]) {
      P.box(1, 14, 1, gx + lx, 0, gz + lz, 0xb8741a);
      k.addCollider(b, gx + lx - 0.5, gz + lz - 0.5, gx + lx + 0.5, gz + lz + 0.5, 14);
    }
    P.boxR(20, 1.4, 1.4, gx - 1, 13.6, gz - 4, 0xb8741a, 0, 0, 0.55);
    P.boxR(20, 1.4, 1.4, gx - 1, 13.6, gz + 4, 0xb8741a, 0, 0, 0.55);
    P.boxR(18, 1, 1, gx - 12, 0.4, gz + 9, 0x8a5a1a, 0, 0.5, 0.05);
  }
  for (let i = 0; i < 16; i++) {
    const x = cx + rr(rnd, 9, 35),
      z = cz + rr(rnd, -34, 34);
    P.cyl(0.45, 1.1, x, 0, z, pick(rnd, [0x8a3b1a, 0x3a5a7a, 0x55555a, 0x6a2a1a]), true);
    k.addCollider(b, x - 0.5, z - 0.5, x + 0.5, z + 0.5, 1.1);
  }
  k.addContainers(b, cx + 10, cz + 8, cx + 37, cz + 37);
  const sh = k.addVolume(b, cx + 24, cz - 28, 10, 8, 0, 1, "concrete", 0x8a7a6a, false);
  k.roofClutter(b, sh.x0, sh.x1, sh.z0, sh.z1, sh.top, false);
  for (const z of [-30, 4, 34]) {
    P.cyl(0.12, 7, cx + 8, 0, cz + z, 0x3a3a3a);
    b.neon.box(0.7, 0.4, 0.7, cx + 8, 6.9, cz + z, 0xffa040);
  }
  b.bonus.push({ type: "cash", x: sx, y: 5, z: sz - 10 }, { type: "cash", x: sx, y: 5, z: sz + 4 }, { type: "armor", x: cx - 13, y: 0.6, z: cz - 26 }, { type: "ammo", x: cx + 28, y: 0, z: cz - 14 });
  gate(b, k, "rustharbor", cx + 20, cz + 36, 12, 3, 8);
};

/* ================================ Glassdome City ================================ */

const genDome: GenFn = (b, k) => {
  const { cx, cz } = ZN.dome;
  const P = b.plain,
    rnd = b.rnd;
  const R = 36;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0xdfe9ef);
  for (let i = -3; i <= 3; i++) {
    P.box(0.18, 0.02, 74, cx + i * 10, 0.06, cz, 0xb8c6d0);
    P.box(74, 0.02, 0.18, cx, 0.06, cz + i * 10, 0xb8c6d0);
  }
  const a0 = Math.PI / 2 + 0.31;
  const geo = new THREE.SphereGeometry(R, 56, 22, a0, Math.PI * 2 - 0.62, 0, Math.PI / 2);
  const dome = new THREE.Mesh(geo, glassMat());
  dome.position.set(cx, 0, cz);
  dome.scale.y = 0.82;
  dome.renderOrder = 3;
  b.extra.push(dome);
  b.geos.push(geo);
  // ribs
  const rl: L = [];
  for (const th of [0.35, 0.7, 1.05, 1.3, Math.PI / 2 - 0.03]) rl.push(part(new THREE.TorusGeometry(R * Math.sin(th), 0.24, 6, 56, Math.PI * 2 - 0.62), 0xe6f0f6, cx, R * Math.cos(th) * 0.82 + 0.15, cz, Math.PI / 2, 0, a0));
  for (let i = 0; i < 16; i++) {
    const az = (i / 16) * Math.PI * 2;
    let dA = az - Math.PI / 2;
    dA = Math.atan2(Math.sin(dA), Math.cos(dA));
    if (Math.abs(dA) < 0.4) continue;
    rl.push(part(new THREE.TorusGeometry(R, 0.22, 6, 24, Math.PI / 2), 0xe6f0f6, cx, 0, cz, 0, -az, 0, 1, 0.82, 1));
  }
  mesh(b, rl, k.mats.plain, false);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    let dA = a - Math.PI / 2;
    dA = Math.atan2(Math.sin(dA), Math.cos(dA));
    if (Math.abs(dA) < 0.36) continue;
    const x = cx + R * Math.cos(a),
      z = cz + R * Math.sin(a);
    k.addCollider(b, x - 1.7, z - 1.7, x + 1.7, z + 1.7, 30);
  }
  // clean city inside
  const bl: [number, number, number, number, number][] = [[-17, -15, 9, 9, 5], [0, -22, 12, 8, 4], [17, -15, 9, 9, 5], [-24, 3, 8, 10, 3], [24, 3, 8, 10, 3], [-16, 18, 9, 8, 4], [16, 18, 9, 8, 4]];
  for (const [dx, dz, w, d, fl] of bl) {
    const v = k.addVolume(b, cx + dx, cz + dz, w, d, 0, fl, pick(rnd, ["glass", "concrete"] as const), pick(rnd, [0xffffff, 0xe8f4ff, 0xf4ffe8]), false);
    k.roofClutter(b, v.x0, v.x1, v.z0, v.z1, v.top, false);
  }
  P.cyl(10, 0.12, cx, 0, cz, 0xf4f8fb, true);
  P.cyl(4.2, 0.7, cx, 0, cz, 0xdfe6ea, true);
  plane(b, 0.01, 0.01, cx, 0, cz, k.mats.plain);
  const fg = new THREE.CircleGeometry(3.8, 24);
  b.geos.push(fg);
  const fm = new THREE.Mesh(fg, k.mats.water2);
  fm.rotation.x = -Math.PI / 2;
  fm.position.set(cx, 0.72, cz);
  b.extra.push(fm);
  P.cyl(0.3, 3.4, cx, 0.7, cz, 0xcfe8f4);
  k.addCollider(b, cx - 4.4, cz - 4.4, cx + 4.4, cz + 4.4, 0.7);
  for (const [dx, dz] of [[-9, 8], [9, 8], [-9, -8], [9, -8], [-30, -8], [30, -8], [0, 30], [-5, -34], [5, -34]] as [number, number][]) {
    P.box(2.4, 0.5, 2.4, cx + dx, 0, cz + dz, 0xcfd6dc);
    k.addTree(b, cx + dx, cz + dz, 0.9, false);
  }
  // monorail loop
  const MR = 31;
  for (let i = 0; i < 64; i++) {
    const a = ((i + 0.5) / 64) * Math.PI * 2;
    const x = cx + MR * Math.cos(a),
      z = cz + MR * Math.sin(a);
    P.boxR(3.4, 0.5, 1.7, x, 7.9, z, 0xe8eef2, 0, -(a + Math.PI / 2), 0);
    if (i % 8 === 0) {
      P.cyl(0.5, 7.9, x, 0, z, 0xcfd6dc);
      k.addCollider(b, x - 0.5, z - 0.5, x + 0.5, z + 0.5, 8);
    }
  }
  const tl: L = [];
  for (const o of [-4.8, 0, 4.8]) {
    lb(tl, 4.4, 1.9, 2.3, o, 0, 0, 0xf4f6f8);
    lb(tl, 4.2, 0.7, 2.35, o, 0.9, 0, 0x1b2a38);
    lb(tl, 4.4, 0.25, 2.3, o, 1.8, 0, 0x3a9ad8);
  }
  const train = mesh(b, tl, k.mats.plain, false);
  b.anims.push((t) => {
    const a = t * 0.1;
    train.position.set(cx + MR * Math.cos(a), 8.15, cz + MR * Math.sin(a));
    train.rotation.y = -(a + Math.PI / 2);
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const x = cx + 14 * Math.cos(a),
      z = cz + 14 * Math.sin(a);
    b.neon.box(0.5, 1.6, 0.5, x, 0, z, 0x35e6ff);
  }
  b.bonus.push({ type: "health", x: cx + 7, y: 0, z: cz }, { type: "armor", x: cx - 7, y: 0, z: cz }, { type: "cash", x: cx, y: 0, z: cz - 12 });
  gate(b, k, "glassdome", cx, cz + 34, 14, 3.5, 15);
};

/* ================================= Crystal Woods ================================= */

const genCrystal: GenFn = (b, k) => {
  const { cx, cz } = ZN.crystal;
  const P = b.plain,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x181a30);
  const PAL = [0x7be0ff, 0xff7be0, 0xb07bff, 0x7bffb0, 0xffe27b, 0x7bb0ff];
  const pathX = (z: number) => cx + Math.sin(((cz + 34 - z) / 5) * 0.5) * 5;
  for (let i = 0; i < 14; i++) b.neon.box(1.2, 0.05, 2.4, pathX(cz + 34 - i * 5), 0.07, cz + 34 - i * 5, 0x8a5aff);
  const L: L = [];
  const pts: [number, number][] = [];
  let tries = 0;
  while (pts.length < 32 && tries++ < 400) {
    const x = cx + rr(rnd, -34, 34),
      z = cz + rr(rnd, -34, 34);
    if (Math.abs(x - pathX(z)) < 4.5) continue;
    if (pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6.5)) continue;
    pts.push([x, z]);
  }
  for (const [x, z] of pts) {
    const s = rr(rnd, 0.9, 1.5);
    const h = (6 + rnd() * 5) * s;
    L.push(part(new THREE.CylinderGeometry(0.28 * s, 0.5 * s, h, 6), 0x39386a, x, h / 2, z));
    const n = 5 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28,
        len = (2.4 + rnd() * 3) * s;
      const by = h * (0.5 + rnd() * 0.45);
      const tilt = 0.25 + rnd() * 0.9;
      L.push(part(OCT, pick(rnd, PAL), x + Math.cos(a) * len * 0.5 * Math.sin(tilt), by + len * 0.7, z + Math.sin(a) * len * 0.5 * Math.sin(tilt), 0, -a, tilt, 0.55 * s, len, 0.55 * s));
    }
    L.push(part(OCT, pick(rnd, PAL), x, h + 1.4 * s, z, 0, rnd() * 3, 0, 0.7 * s, 2.4 * s, 0.7 * s));
    k.addCollider(b, x - 0.5, z - 0.5, x + 0.5, z + 0.5, 9);
  }
  for (let i = 0; i < 46; i++) {
    const x = cx + rr(rnd, -35, 35),
      z = cz + rr(rnd, -35, 35),
      h = rr(rnd, 0.6, 2.4);
    L.push(part(OCT, pick(rnd, PAL), x, h * 0.8, z, 0, rnd() * 6, rr(rnd, -0.4, 0.4), 0.3, h, 0.3));
  }
  for (const [dx, dz] of [[-26, -24], [27, -20], [-25, 22], [26, 24]] as [number, number][]) {
    const h = rr(rnd, 7, 10);
    L.push(part(OCT, pick(rnd, PAL), cx + dx, h * 0.9, cz + dz, 0, rnd() * 3, 0.1, 1.9, h, 1.9));
    k.addCollider(b, cx + dx - 1.4, cz + dz - 1.4, cx + dx + 1.4, cz + dz + 1.4, h * 1.4);
  }
  const m = mesh(b, L, crystalMat(), false);
  m.castShadow = true;
  b.anims.push((t) => crystalMat().emissive.setHSL((t * 0.05) % 1, 0.9, 0.34));
  b.bonus.push({ type: "cash", x: cx, y: 0, z: cz }, { type: "armor", x: cx + 8, y: 0, z: cz - 14 });
  gate(b, k, "crystal", cx + 12, cz + 36, 12, 3, 8);
};

/* ================================== Ash Wastes ================================== */

const genAsh: GenFn = (b, k) => {
  const { cx, cz } = ZN.ash;
  const P = b.plain,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x16161a);
  for (let i = 0; i < 22; i++) {
    const r = rr(rnd, 4, 11);
    P.ico(r, cx + rr(rnd, -34, 34), r * 0.1, cz + rr(rnd, -34, 34), pick(rnd, [0x2b2b30, 0x35353a, 0x202024]), 0.14);
  }
  // buried colonnade
  for (let i = 0; i < 9; i++) {
    const x = cx - 20 + i * 4.2,
      h = rr(rnd, 1.6, 6);
    for (const rz of [-6, 6]) {
      if (rnd() < 0.2) continue;
      P.cyl(0.95, h, x, 0, cz + rz, 0x4a4744, true);
      P.box(2.1, 0.35, 2.1, x, h, cz + rz, 0x5a5652);
      k.addCollider(b, x - 1, cz + rz - 1, x + 1, cz + rz + 1, h + 0.4);
    }
  }
  P.boxR(1.9, 1.9, 12, cx - 4, 0.5, cz + 14, 0x4a4744, 0, 0.5, 0.05);
  P.boxR(1.9, 1.9, 9, cx + 12, 0.5, cz + 20, 0x4a4744, 0, -0.3, 0.05);
  P.box(2, 9, 2, cx - 24, 0, cz - 6, 0x4a4744);
  P.box(2, 9, 2, cx - 17, 0, cz - 6, 0x4a4744);
  P.box(10, 1.6, 2.4, cx - 20.5, 9, cz - 6, 0x55514e);
  k.addCollider(b, cx - 25, cz - 7, cx - 16, cz - 5, 10);
  P.ico(5, cx + 6, 2.2, cz - 4, 0x4a4744, 1.15);
  P.box(8, 1.5, 8, cx + 6, 0, cz - 4, 0x403e3a);
  k.addCollider(b, cx + 1.5, cz - 8.5, cx + 10.5, cz + 0.5, 5.5);
  for (let i = 0; i < 4; i++) P.boxR(0.4, 6, 0.4, cx - 12 + i * 1.2, 0.2, cz + 8, 0xcfc8b4, 0, 0, 0.6 + i * 0.1);
  for (let i = 0; i < 9; i++) {
    const x = cx + rr(rnd, -33, 33),
      z = cz + rr(rnd, -33, 33);
    if (Math.hypot(x - (cx + 22), z - (cz - 22)) < 20) continue;
    P.cyl(0.25, 4.5, x, 0, z, 0x141414);
    P.boxR(0.18, 2.4, 0.18, x + 0.8, 3.2, z, 0x141414, 0, 0, -0.9);
    P.boxR(0.16, 2.0, 0.16, x - 0.8, 3.5, z + 0.2, 0x141414, 0, 0, 0.9);
    k.addCollider(b, x - 0.4, z - 0.4, x + 0.4, z + 0.4, 4.5);
  }
  // volcano with a glowing crater
  const vx = cx + 22,
    vz = cz - 22;
  P.cone(20, 41, vx, 0, vz, 0x1e1a1a);
  P.cone(12, 16, vx, 22, vz, 0x2a2420);
  b.lava.cone(5.2, 5, vx, 37.5, vz, 0xff6a14);
  b.lava.cone(2.8, 3, vx, 39.8, vz, 0xffd23a);
  k.addCollider(b, vx - 13, vz - 13, vx + 13, vz + 13, 20);
  for (let i = 0; i < 4; i++) b.lava.box(0.9, 0.12, 9, vx + (i - 1.5) * 3.2, 0.08, vz + 17.5, 0xff5a10);
  // two roaming dust devils
  const dm = new THREE.MeshBasicMaterial({ color: 0x6a645e, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const dg = new THREE.CylinderGeometry(5.5, 0.7, 17, 14, 4, true);
  b.geos.push(dg);
  [0, 3.1].forEach((ph, i) => {
    const d = new THREE.Mesh(dg, dm);
    b.extra.push(d);
    b.anims.push((t) => {
      d.position.set(cx + Math.cos(t * 0.13 + ph) * 24, 8.5, cz + Math.sin(t * (0.11 + i * 0.03) + ph) * 24);
      d.rotation.y = t * 3;
      d.rotation.z = Math.sin(t * 1.3 + ph) * 0.12;
    });
  });
  b.bonus.push({ type: "cash", x: cx + 6, y: 0, z: cz + 1 }, { type: "ammo", x: cx - 20, y: 0, z: cz }, { type: "health", x: cx - 30, y: 0, z: cz + 20 });
  gate(b, k, "ash", cx - 12, cz + 36, 12, 3, 8);
};

/* ================================== Echo Cavern ================================== */

const genEcho: GenFn = (b, k) => {
  const { cx, cz } = ZN.echo;
  const P = b.plain,
    N = b.neon,
    rnd = b.rnd;
  const W = U,
    T = 5,
    RH = 24;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x24221f);
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    P.box(x1 - x0, RH, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, 0x3a3631);
    k.addCollider(b, x0, z0, x1, z1, RH + 1);
  };
  wall(cx - W, cx + W, cz - W, cz - W + T);
  wall(cx - W, cx - W + T, cz - W, cz + W);
  wall(cx + W - T, cx + W, cz - W, cz + W);
  wall(cx - W, cx - 7, cz + W - T, cz + W);
  wall(cx + 7, cx + W, cz + W - T, cz + W);
  P.box(14, RH - 9, T, cx, 9, cz + W - T / 2, 0x3a3631);
  P.box(74.8, 2.5, 74.8, cx, RH, cz, 0x34302b);
  P.box(66, 4, 66, cx, RH + 2.5, cz, 0x3d3934);
  P.box(50, 4, 50, cx, RH + 6.5, cz, 0x45403a);
  P.box(32, 4, 32, cx, RH + 10.5, cz, 0x4d4842);
  for (let i = 0; i < 26; i++) P.ico(rr(rnd, 2, 5), cx + rr(rnd, -32, 32), RH + 4 + rr(rnd, 0, 12), cz + rr(rnd, -32, 32), pick(rnd, [0x4a463f, 0x3d4a38, 0x55504a]), 0.7);
  for (let i = 0; i < 44; i++) {
    const side = Math.floor(rnd() * 3);
    const t = rr(rnd, -33, 33);
    const x = side === 0 ? cx + t : side === 1 ? cx - W + T + 0.8 : cx + W - T - 0.8;
    const z = side === 0 ? cz - W + T + 0.8 : cz + t;
    P.ico(rr(rnd, 1.4, 3.2), x, rr(rnd, 1, 18), z, pick(rnd, [0x4a463f, 0x55504a, 0x3a3631]), 0.8);
  }
  for (let i = 0; i < 80; i++) {
    const x = cx + rr(rnd, -33, 33),
      z = cz + rr(rnd, -33, 33),
      h = rr(rnd, 2, 7);
    b.plain.geos.push(part(CONE6, pick(rnd, [0x4a463f, 0x5a554e]), x, RH - h / 2, z, Math.PI, 0, 0, rr(rnd, 0.4, 1.1), h, rr(rnd, 0.4, 1.1)));
  }
  for (let i = 0; i < 36; i++) {
    const x = cx + rr(rnd, -32, 32),
      z = cz + rr(rnd, -32, 28),
      h = rr(rnd, 1.2, 5),
      r = rr(rnd, 0.6, 1.4);
    if (Math.hypot(x - cx, z - (cz + 30)) < 8) continue;
    P.cone(r, h, x, 0, z, pick(rnd, [0x4a463f, 0x5a554e]));
    k.addCollider(b, x - r * 0.6, z - r * 0.6, x + r * 0.6, z + r * 0.6, h * 0.8);
  }
  for (const [dx, dz] of [[-24, -22], [22, -24], [-26, 8], [26, 6], [0, -2], [-8, 20]] as [number, number][]) {
    P.cyl(2.4, RH, cx + dx, 0, cz + dz, 0x4a463f, true);
    k.addCollider(b, cx + dx - 2.2, cz + dz - 2.2, cx + dx + 2.2, cz + dz + 2.2, RH);
  }
  const lg = new THREE.PlaneGeometry(26, 16);
  b.geos.push(lg);
  const lake = new THREE.Mesh(lg, k.mats.water2);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(cx - 1, 0.2, cz - 12);
  b.extra.push(lake);
  P.box(28, 0.05, 18, cx - 1, 0, cz - 12, 0x0c1a20);
  for (let i = 0; i < 16; i++) {
    const a = rnd() * 6.28,
      r = rr(rnd, 15, 19);
    const x = cx - 1 + Math.cos(a) * r,
      z = cz - 12 + Math.sin(a) * r * 0.7;
    const h = rr(rnd, 1.2, 3.2);
    N.cone(rr(rnd, 0.3, 0.7), h, x, 0, z, pick(rnd, [0x35e6ff, 0x3dff8a, 0x7a8aff]));
  }
  for (let i = 0; i < 26; i++) N.ico(rr(rnd, 0.15, 0.4), cx + rr(rnd, -30, 30), rr(rnd, 0.2, 0.5), cz + rr(rnd, -30, 28), pick(rnd, [0x35e6ff, 0x3dff8a, 0x9b5cff]), 0.8);
  b.bonus.push({ type: "cash", x: cx - 1, y: 0, z: cz - 24 }, { type: "armor", x: cx + 20, y: 0, z: cz - 6 }, { type: "health", x: cx - 22, y: 0, z: cz + 4 });
  k.addSignMesh(b, "echo", 10, 2.5, cx, 12, cz + W + 0.1, 0);
  for (const s of [-1, 1]) P.ico(3.4, cx + s * 8.5, 3.2, cz + W + 0.6, 0x4a463f, 1.1);
};

/* ================================== Mist Isles ================================== */

const genMist: GenFn = (b, k) => {
  const { cx, cz } = ZN.mist;
  const P = b.plain,
    rnd = b.rnd;
  P.box(74.8, 0.05, 74.8, cx, 0, cz, 0x244a52);
  plane(b, 74.8, 74.8, cx, 0.45, cz, mistWater());
  ISLANDS.forEach(([dx, dz, w, d], i) => {
    const x = cx + dx,
      z = cz + dz;
    P.box(w + 2, 0.5, d + 2, x, 0, z, 0xd8c898);
    P.box(w, 0.45, d, x, 0.5, z, 0x4f8a3a);
    k.walkBox(b, x - (w + 2) / 2, x + (w + 2) / 2, z - (d + 2) / 2, z + (d + 2) / 2, 0.5, true);
    k.walkBox(b, x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.95, true);
    for (let p = 0; p < Math.max(2, Math.floor((w * d) / 60)); p++) {
      const px = x + rr(rnd, -w / 2 + 1.5, w / 2 - 1.5),
        pz = z + rr(rnd, -d / 2 + 1.5, d / 2 - 1.5);
      k.addPalm(b, px, pz);
    }
    if (i === 0) {
      k.addVolume(b, x + 2, z, 8, 7, 0.95, 1, "stucco", 0xe8d8b0, false);
      P.cone(1, 3, x + 2, 4.45, z, 0x8a5a2a, true, 6.3, 5.6);
    }
    if (i === 2) {
      for (let j = 0; j < 4; j++) P.cyl(2.2 - j * 0.2, 4, x, 0.95 + j * 4, z, j % 2 ? 0xd62d2d : 0xf5f5f5, true);
      b.neon.cyl(1.3, 2, x, 17, z, 0xffe9a0, true);
      P.cone(2, 2, x, 19, z, 0xd62d2d);
      k.addCollider(b, x - 2.3, z - 2.3, x + 2.3, z + 2.3, 21);
    }
    if (i === 1) {
      P.cone(3.4, 13, x, 0.95, z, 0x6a665e);
      k.addCollider(b, x - 2, z - 2, x + 2, z + 2, 8);
    }
    if (i === 3) {
      for (const [ox, oz] of [[-4, -3], [4, 3]] as [number, number][]) {
        k.addVolume(b, x + ox, z + oz, 5, 5, 0.95, 1, "stucco", 0xd8c8a8, false);
        P.cone(1, 2.2, x + ox, 4.45, z + oz, 0x8a5a2a, true, 4, 4);
      }
      b.neon.ico(0.4, x, 1.3, z, 0xffa030, 1.2);
    }
    if (i === 4) {
      P.box(1, 5, 1, x - 2, 0.95, z, 0x8a8478);
      P.box(1, 5, 1, x + 2, 0.95, z, 0x8a8478);
      P.box(5, 1, 1.2, x, 5.95, z, 0x8a8478);
      k.addCollider(b, x - 2.5, z - 0.6, x - 1.5, z + 0.6, 6);
      k.addCollider(b, x + 1.5, z - 0.6, x + 2.5, z + 0.6, 6);
    }
    // dock plank towards the south
    if (i % 2 === 0) {
      P.box(2.2, 0.2, 6, x, 0.45, z + d / 2 + 4, 0x5a4026);
      k.walkBox(b, x - 1.1, x + 1.1, z + d / 2 + 1, z + d / 2 + 7, 0.65);
      b.neon.box(0.3, 0.5, 0.3, x + 1.2, 0.65, z + d / 2 + 6.8, 0xffa030);
    }
    if (i === 3 || i === 5) b.bonus.push({ type: i === 3 ? "cash" : "armor", x, y: 0.95, z: z + 1 });
  });
  b.bonus.push({ type: "health", x: cx + 26, y: 0.95, z: cz - 6 });
  gate(b, k, "mist", cx, cz + 36, 12, 3, 8);
};

/* ================================== Ember Marsh ================================== */

const genEmber: GenFn = (b, k) => {
  const { cx, cz } = ZN.ember;
  const P = b.plain,
    N = b.neon,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x14100e);
  for (let i = 0; i < 12; i++) P.box(rr(rnd, 3, 9), 0.04, rr(rnd, 3, 9), cx + rr(rnd, -32, 32), 0.07, cz + rr(rnd, -32, 32), 0x0a0807);
  for (let i = 0; i < 22; i++) b.lava.box(rr(rnd, 0.2, 0.5), 0.03, rr(rnd, 3, 9), cx + rr(rnd, -34, 34), 0.09, cz + rr(rnd, -34, 34), pick(rnd, [0xff5a10, 0xe84a0a]), rnd() * 3);
  for (let i = 0; i < 6; i++) P.box(rr(rnd, 2, 5), 0.03, rr(rnd, 2, 5), cx + rr(rnd, -30, 30), 0.08, cz + rr(rnd, -30, 30), 0xb8a030);
  for (const v of EMBER_VENTS) {
    P.cyl(1.7, 0.4, v.x, 0, v.z, 0x201815, true);
    b.lava.cyl(1.0, 0.12, v.x, 0.4, v.z, 0xff7a20, true);
  }
  const bz1 = cz - 12,
    bz0 = cz + 37.4;
  P.box(3.4, 0.3, bz0 - bz1, cx, 0.12, (bz0 + bz1) / 2, 0x4a3420);
  for (let z = bz1; z < bz0; z += 1.5) P.box(3.6, 0.06, 0.12, cx, 0.42, z, 0x2a1c10);
  k.walkBox(b, cx - 1.7, cx + 1.7, bz1, bz0, 0.42);
  for (let z = bz1 + 4; z < bz0; z += 10) {
    for (const s of [-1, 1]) {
      P.cyl(0.08, 2.4, cx + s * 2.2, 0, z, 0x3a2a1a);
      N.box(0.4, 0.55, 0.4, cx + s * 2.2, 2.4, z, 0xffa030);
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = cx + rr(rnd, -33, 33),
      z = cz + rr(rnd, -33, 20);
    if (Math.abs(x - cx) < 4.5 || Math.hypot(x - (cx - 22), z - (cz - 18)) < 8) continue;
    P.cyl(0.28, 4.2, x, 0, z, 0x1a1210);
    P.boxR(0.18, 2.4, 0.18, x + 0.8, 3.0, z, 0x1a1210, 0, 0, -0.9);
    P.boxR(0.16, 2.0, 0.16, x - 0.8, 3.3, z + 0.2, 0x1a1210, 0, 0, 0.9);
    k.addCollider(b, x - 0.4, z - 0.4, x + 0.4, z + 0.4, 4.2);
  }
  for (let i = 0; i < 70; i++) P.cone(0.12, rr(rnd, 1.4, 2.6), cx + rr(rnd, -35, 35), 0, cz + rr(rnd, -35, 35), 0x3a3a22, false, 1, 1);
  const hut = k.addVolume(b, cx - 22, cz - 18, 8, 8, 0, 1, "stucco", 0x6a5a4a, false);
  P.cone(1, 3, cx - 22, hut.top - 0.5, cz - 18, 0x3a2a20, true, 6.3, 6.3);
  b.bonus.push({ type: "cash", x: cx - 22, y: 0, z: cz - 12 }, { type: "health", x: cx, y: 0.42, z: cz - 12 }, { type: "armor", x: cx + 20, y: 0, z: cz - 26 });
  gate(b, k, "ember", cx + 12, cz + 36, 12, 3, 7);
};

/* ================================= Sunken Sanctum ================================= */

const genSunken: GenFn = (b, k) => {
  const { cx, cz } = ZN.sunken;
  const P = b.plain,
    rnd = b.rnd;
  P.box(74.8, 0.05, 74.8, cx, 0, cz, 0x8a8f78);
  plane(b, 74.8, 74.8, cx, 1.6, cz, k.mats.water2);
  const MOSS = [0x6a7a68, 0x5a6e5a, 0x7a8a76];
  const platform = (dx: number, dz: number, w: number, d: number, h: number) => {
    const x = cx + dx,
      z = cz + dz;
    P.box(w, h, d, x, 0, z, pick(rnd, MOSS));
    P.box(w + 0.4, 0.3, d + 0.4, x, h - 0.1, z, 0x8a9a86);
    k.addCollider(b, x - w / 2, z - d / 2, x + w / 2, z + d / 2, h);
    k.walkBox(b, x - w / 2, x + w / 2, z - d / 2, z + d / 2, h);
  };
  platform(0, 0, 16, 16, 2.2);
  // broken stairs: the third step is missing, so you must jump
  for (const i of [0, 1, 3]) {
    const h = (i + 1) * 0.55,
      zc = cz + 8 + (3 - i) * 1.2 + 0.6;
    P.box(4, h, 1.2, cx, 0, zc, 0x7a8a76);
    k.walkBox(b, cx - 2, cx + 2, zc - 0.6, zc + 0.6, h);
  }
  platform(22, -20, 10, 10, 5.5);
  k.addStairs(b, cx + 7, cz - 20, "+x", 3, 10, 0.55, 1.0, 0x7a8a76);
  platform(-24, 8, 12, 20, 1.9);
  k.addStairs(b, cx - 13.2, cz + 8, "-x", 4, 4, 0.475, 1.2, 0x7a8a76);
  for (const [dx, dz, w] of [[-12, -22, 6], [-22, -8, 5], [14, 22, 8]] as [number, number, number][]) {
    const x = cx + dx,
      z = cz + dz;
    P.box(w + 1.6, 0.9, w + 1.6, x, 0, z, 0x6a7a68);
    P.box(w, 1.0, w, x, 0.9, z, 0x7a8a76);
    k.walkBox(b, x - (w + 1.6) / 2, x + (w + 1.6) / 2, z - (w + 1.6) / 2, z + (w + 1.6) / 2, 0.9, true);
    k.walkBox(b, x - w / 2, x + w / 2, z - w / 2, z + w / 2, 1.9, true);
  }
  // colonnade ring, half collapsed
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = cx + Math.cos(a) * 13,
      z = cz + Math.sin(a) * 13;
    if (Math.abs(x - cx) < 4 && z > cz) continue;
    const h = i % 3 === 0 ? 9 : rr(rnd, 3, 6);
    P.cyl(0.8, h, x, 0, z, 0x8a9a86, true);
    P.box(2, 0.4, 2, x, h, z, 0x7a8a76);
    k.addCollider(b, x - 0.8, z - 0.8, x + 0.8, z + 0.8, h + 0.4);
  }
  P.box(1.4, 8, 1.4, cx + 22 - 5.5, 5.5, cz - 20 - 5.5, 0x8a9a86);
  P.box(1.4, 6, 1.4, cx + 22 + 4, 5.5, cz - 20 - 4, 0x8a9a86);
  P.box(8, 1, 1.4, cx + 22 - 1, 11.5, cz - 20 - 5.5, 0x7a8a76);
  k.addCollider(b, cx + 22 - 6.2, cz - 20 - 6.2, cx + 22 - 4.8, cz - 20 - 4.8, 14);
  P.boxR(1.4, 1.4, 9, cx + 10, 0.4, cz - 6, 0x8a9a86, 0, 0.4, 0);
  P.boxR(1.4, 1.4, 7, cx - 16, 0.4, cz + 26, 0x8a9a86, 0, -0.7, 0);
  for (const s of [-1, 1]) {
    P.box(2, 3.2, 2, cx + s * 7, 2.2, cz - 7, 0x9aaa96);
    P.ico(1.1, cx + s * 7, 5.5, cz - 7, 0x9aaa96, 1.1);
  }
  for (let i = 0; i < 14; i++) P.box(rr(rnd, 1, 3), 0.15, rr(rnd, 1, 3), cx + rr(rnd, -34, 34), 1.65, cz + rr(rnd, -34, 34), 0x3a8a4a);
  b.bonus.push({ type: "cash", x: cx, y: 2.2, z: cz }, { type: "cash", x: cx + 22, y: 5.5, z: cz - 20 }, { type: "armor", x: cx - 24, y: 1.9, z: cz + 8 }, { type: "health", x: cx - 22, y: 1.9, z: cz - 8 });
  gate(b, k, "sunken", cx, cz + 36, 12, 3, 8);
};

void ZS;
export const GEN_A = { neon: genNeon, rustharbor: genRust, glassdome: genDome, crystal: genCrystal, ash: genAsh, echo: genEcho, mist: genMist, ember: genEmber, sunken: genSunken };
