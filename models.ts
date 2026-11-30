import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { HumanModel } from "./human";

const KEEP = ["position", "normal", "uv", "color"];
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Clone a geometry, bake a transform + vertex colour into it, return non-indexed geometry. */
export function part(
  g: THREE.BufferGeometry,
  color: number,
  x = 0, y = 0, z = 0,
  rx = 0, ry = 0, rz = 0,
  sx = 1, sy = 1, sz = 1
) {
  const ng = g.index ? g.toNonIndexed() : g.clone();
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  _m.compose(_p, _q, _s);
  ng.applyMatrix4(_m);
  for (const k of Object.keys(ng.attributes)) if (!KEEP.includes(k)) ng.deleteAttribute(k);
  if (!ng.attributes.uv) ng.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
  const c = new THREE.Color(color);
  const n = ng.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  ng.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return ng;
}

export function mergeParts(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  return g;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (r: number, h: number, seg = 8) => new THREE.CylinderGeometry(r, r, h, seg);

let vcolMat: THREE.MeshStandardMaterial | null = null;
export function vertexMat() {
  if (!vcolMat) vcolMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 });
  return vcolMat;
}
let gunMat: THREE.MeshStandardMaterial | null = null;
function gunMaterial() {
  if (!gunMat) gunMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.75 });
  return gunMat;
}

/* ------------------------------ GUNS ------------------------------ */

export function createGunModel(id: string): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = 0x1b1d21;
  const steel = 0x5b5f66;
  const wood = 0x704a2a;
  const parts: THREE.BufferGeometry[] = [];
  let mz = 0.2;
  const barrel = (r: number, len: number, z: number, y: number, c = steel) =>
    parts.push(part(cyl(r, len, 8), c, 0, y, z, Math.PI / 2));
  switch (id) {
    case "pistol":
      parts.push(part(box(0.034, 0.042, 0.2), steel, 0, 0.05, 0.07));
      parts.push(part(box(0.03, 0.03, 0.16), dark, 0, 0.015, 0.05));
      parts.push(part(box(0.032, 0.1, 0.045), dark, 0, -0.04, -0.01, 0.2));
      mz = 0.18;
      break;
    case "smg":
      parts.push(part(box(0.045, 0.07, 0.3), dark, 0, 0.03, 0.1));
      barrel(0.012, 0.16, 0.32, 0.04);
      parts.push(part(box(0.03, 0.16, 0.04), steel, 0, -0.1, 0.12));
      parts.push(part(box(0.034, 0.1, 0.05), dark, 0, -0.06, -0.04, 0.2));
      parts.push(part(box(0.02, 0.03, 0.14), steel, 0, 0.04, -0.15));
      mz = 0.4;
      break;
    case "shotgun":
      parts.push(part(box(0.045, 0.07, 0.24), dark, 0, 0.03, 0));
      barrel(0.018, 0.7, 0.44, 0.045);
      barrel(0.016, 0.55, 0.36, 0.0);
      parts.push(part(box(0.05, 0.04, 0.16), wood, 0, -0.025, 0.4));
      parts.push(part(box(0.04, 0.09, 0.3), wood, 0, -0.01, -0.25, 0.1));
      mz = 0.8;
      break;
    case "rifle":
      parts.push(part(box(0.05, 0.08, 0.36), dark, 0, 0.03, 0.06));
      barrel(0.014, 0.46, 0.55, 0.04);
      parts.push(part(box(0.055, 0.06, 0.26), wood, 0, 0.02, 0.42));
      parts.push(part(box(0.035, 0.19, 0.06), steel, 0, -0.14, 0.1, -0.3));
      parts.push(part(box(0.045, 0.1, 0.3), wood, 0, 0.0, -0.3, 0.12));
      parts.push(part(box(0.034, 0.1, 0.05), dark, 0, -0.07, -0.05, 0.2));
      parts.push(part(box(0.015, 0.03, 0.03), dark, 0, 0.09, 0.5));
      mz = 0.8;
      break;
    case "rpg":
      barrel(0.045, 0.9, 0.12, 0.06, 0x3b4a2a);
      parts.push(part(new THREE.ConeGeometry(0.085, 0.28, 10), 0xc9632a, 0, 0.06, 0.71, Math.PI / 2));
      parts.push(part(new THREE.ConeGeometry(0.07, 0.2, 10), 0x2a2a2a, 0, 0.06, -0.42, -Math.PI / 2));
      parts.push(part(box(0.03, 0.1, 0.04), dark, 0, -0.04, 0.0));
      parts.push(part(box(0.025, 0.07, 0.1), dark, 0, 0.14, 0.2));
      mz = 0.86;
      break;
  }
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(mergeParts(parts), gunMaterial());
  mesh.castShadow = true;
  group.add(mesh);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, id === "rpg" ? 0.06 : 0.045, mz);
  group.add(muzzle);
  return { group, muzzle };
}

export function equipGun(h: HumanModel, id: string | null) {
  if (h.gun) {
    h.gunHolder.remove(h.gun);
    h.gun.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
    });
    h.gun = null;
    h.muzzle = null;
  }
  if (!id) return;
  const { group, muzzle } = createGunModel(id);
  h.gunHolder.add(group);
  h.gun = group;
  h.muzzle = muzzle;
}

/* ------------------------------ CARS ------------------------------ */

export type CarKind = "sedan" | "sports" | "suv" | "van" | "police" | "taxi" | "boat";

export interface CarSpec {
  roof: number;
  kind: CarKind;
  name: string;
  maxSpeed: number;
  accel: number;
  hp: number;
  halfLen: number;
  halfWid: number;
  wheelBase: number;
  wheelR: number;
  circles: number[];
  circleR: number;
}

export const CAR_SPECS: Record<CarKind, CarSpec> = {
  sedan: { roof: 1.5, kind: "sedan", name: "Sedan", maxSpeed: 36, accel: 13, hp: 100, halfLen: 2.3, halfWid: 0.95, wheelBase: 2.7, wheelR: 0.34, circles: [-1.3, 0, 1.3], circleR: 1.05 },
  sports: { roof: 1.25, kind: "sports", name: "Sports", maxSpeed: 56, accel: 22, hp: 90, halfLen: 2.2, halfWid: 1.0, wheelBase: 2.6, wheelR: 0.36, circles: [-1.25, 0, 1.25], circleR: 1.08 },
  suv: { roof: 1.82, kind: "suv", name: "SUV", maxSpeed: 34, accel: 12, hp: 140, halfLen: 2.45, halfWid: 1.0, wheelBase: 3.0, wheelR: 0.4, circles: [-1.4, 0, 1.4], circleR: 1.1 },
  van: { roof: 2.35, kind: "van", name: "Van", maxSpeed: 28, accel: 9, hp: 130, halfLen: 2.55, halfWid: 1.0, wheelBase: 3.2, wheelR: 0.38, circles: [-1.5, 0, 1.5], circleR: 1.1 },
  police: { roof: 1.55, kind: "police", name: "Police", maxSpeed: 46, accel: 18, hp: 120, halfLen: 2.3, halfWid: 0.95, wheelBase: 2.7, wheelR: 0.35, circles: [-1.3, 0, 1.3], circleR: 1.05 },
  boat: { roof: 0.8, kind: "boat", name: "Motor boat", maxSpeed: 24, accel: 10, hp: 90, halfLen: 2.3, halfWid: 0.9, wheelBase: 2.5, wheelR: 0.3, circles: [-1.2, 0, 1.2], circleR: 1.0 },
  taxi: { roof: 1.6, kind: "taxi", name: "Taxi", maxSpeed: 34, accel: 12, hp: 100, halfLen: 2.3, halfWid: 0.95, wheelBase: 2.7, wheelR: 0.34, circles: [-1.3, 0, 1.3], circleR: 1.05 },
};

interface Profile {
  lower: number[][];
  cabin: number[][];
  width: number;
  cabinWidth: number;
  roof: [number, number, number]; // z0, z1, y
  wheelZ: number;
  wheelX: number;
  hood: number; // z of front
  rear: number;
}

const PROFILES: Record<string, Profile> = {
  sedan: {
    lower: [[-2.25, 0.35], [2.25, 0.35], [2.3, 0.6], [2.2, 0.8], [1.5, 0.92], [0.85, 0.98], [-1.0, 0.98], [-1.9, 0.97], [-2.25, 0.88], [-2.32, 0.62]],
    cabin: [[-1.2, 0.96], [0.8, 0.96], [0.35, 1.44], [-0.85, 1.44]],
    width: 1.86, cabinWidth: 1.62, roof: [-0.88, 0.37, 1.46], wheelZ: 1.4, wheelX: 0.9, hood: 2.3, rear: -2.32,
  },
  sports: {
    lower: [[-2.15, 0.3], [2.15, 0.3], [2.25, 0.5], [2.02, 0.66], [1.0, 0.78], [0.5, 0.86], [-1.2, 0.92], [-1.9, 0.9], [-2.2, 0.78], [-2.25, 0.55]],
    cabin: [[-1.45, 0.9], [0.55, 0.86], [0.05, 1.2], [-0.75, 1.2]],
    width: 1.98, cabinWidth: 1.66, roof: [-0.78, 0.07, 1.22], wheelZ: 1.3, wheelX: 0.95, hood: 2.25, rear: -2.25,
  },
  suv: {
    lower: [[-2.4, 0.4], [2.4, 0.4], [2.45, 0.75], [2.3, 0.98], [1.5, 1.1], [1.0, 1.14], [-2.2, 1.14], [-2.45, 1.0], [-2.5, 0.7]],
    cabin: [[-2.32, 1.12], [1.0, 1.12], [0.65, 1.78], [-2.18, 1.78]],
    width: 2.0, cabinWidth: 1.78, roof: [-2.2, 0.67, 1.8], wheelZ: 1.5, wheelX: 0.98, hood: 2.45, rear: -2.5,
  },
  van: {
    lower: [[-2.5, 0.4], [2.5, 0.4], [2.55, 0.75], [2.1, 1.1], [1.65, 1.18], [1.55, 2.3], [-2.45, 2.35], [-2.52, 2.2], [-2.55, 0.7]],
    cabin: [[1.5, 1.2], [2.05, 1.12], [1.68, 1.95], [1.5, 1.95]],
    width: 2.0, cabinWidth: 2.02, roof: [0, 0, 0], wheelZ: 1.6, wheelX: 0.98, hood: 2.55, rear: -2.55,
  },
};

interface CarGeos {
  body: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  detail: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  wheel: THREE.BufferGeometry;
}
const geoCache: Record<string, CarGeos> = {};

function extrudeProfile(points: number[][], width: number) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const bevel = 0.07;
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.1, width - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

function buildCarGeos(kind: CarKind): CarGeos {
  const baseKind = kind === "police" || kind === "taxi" ? "sedan" : kind;
  const key = baseKind + (kind === "police" ? "_p" : kind === "taxi" ? "_t" : "");
  if (geoCache[key]) return geoCache[key];
  const p = PROFILES[baseKind];
  const spec = CAR_SPECS[kind];
  const white = 0xffffff;

  const bodyParts: THREE.BufferGeometry[] = [part(extrudeProfile(p.lower, p.width), white)];
  const glassParts: THREE.BufferGeometry[] = [];
  if (baseKind === "van") {
    glassParts.push(part(extrudeProfile(p.cabin, p.cabinWidth - 0.04), 0xffffff));
  } else {
    glassParts.push(part(extrudeProfile(p.cabin, p.cabinWidth), 0xffffff));
    const rl = p.roof[1] - p.roof[0];
    bodyParts.push(part(box(p.cabinWidth + 0.02, 0.07, rl), white, 0, p.roof[2], (p.roof[0] + p.roof[1]) / 2));
  }

  const dk = 0x15171a;
  const det: THREE.BufferGeometry[] = [];
  const W = p.width;
  det.push(part(box(W * 0.96, 0.17, 0.14), dk, 0, 0.5, p.hood + 0.02));
  det.push(part(box(W * 0.96, 0.17, 0.14), dk, 0, 0.5, p.rear - 0.02));
  det.push(part(box(W * 0.5, 0.12, 0.05), 0x08090a, 0, 0.72, p.hood + 0.04));
  det.push(part(box(W - 0.16, 0.14, spec.halfLen * 2 - 0.4), dk, 0, 0.33, 0));
  det.push(part(box(0.5, 0.11, 0.02), 0xeeeeee, 0, 0.5, p.hood + 0.1));
  det.push(part(box(0.5, 0.11, 0.02), 0xeeeeee, 0, 0.55, p.rear - 0.1));
  for (const s of [-1, 1]) {
    det.push(part(box(0.1, 0.07, 0.12), dk, s * (p.cabinWidth / 2 + 0.08), baseKind === "suv" ? 1.15 : 1.0, baseKind === "van" ? 1.55 : 0.55));
    for (const z of [-0.35, 0.65, -1.0]) {
      if (baseKind === "van" && z < 0) continue;
      det.push(part(box(0.012, 0.5, 0.012), 0x0a0a0a, s * (W / 2 + 0.002), 0.75, z + (baseKind === "van" ? 0.6 : 0)));
    }
    for (const wz of [-p.wheelZ, p.wheelZ]) det.push(part(cyl(spec.wheelR + 0.1, 0.06, 14), 0x050505, s * (p.wheelX - 0.1), spec.wheelR, wz, 0, 0, Math.PI / 2));
  }
  if (baseKind === "sports") {
    det.push(part(box(1.7, 0.05, 0.34), dk, 0, 1.08, p.rear + 0.08));
    for (const s of [-1, 1]) det.push(part(box(0.05, 0.2, 0.08), dk, s * 0.6, 0.97, p.rear + 0.1));
    det.push(part(box(0.5, 0.08, 1.2), 0x0b0b0c, 0, 0.88, 1.0));
  }
  if (kind === "police") {
    for (const s of [-1, 1]) det.push(part(box(0.015, 0.36, 1.9), 0x0c0c0e, s * (W / 2 + 0.003), 0.7, 0.0));
    det.push(part(box(0.5, 0.05, 0.3), dk, 0, 1.5, -0.2));
  }
  if (kind === "taxi") {
    det.push(part(box(0.5, 0.18, 0.24), 0xf2f2e8, 0, 1.58, -0.3));
    for (const s of [-1, 1]) det.push(part(box(0.016, 0.1, 1.9), 0x111111, s * (W / 2 + 0.004), 0.85, 0.0));
  }
  if (baseKind === "van") det.push(part(box(0.012, 1.1, 0.02), 0x222222, 0, 1.4, p.rear - 0.01));

  const headP: THREE.BufferGeometry[] = [];
  const tailP: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    headP.push(part(box(0.36, 0.12, 0.05), 0xfff4d6, s * (W / 2 - 0.3), baseKind === "suv" || baseKind === "van" ? 0.85 : 0.72, p.hood + 0.03));
    tailP.push(part(box(0.4, 0.12, 0.05), 0xff1a1a, s * (W / 2 - 0.3), baseKind === "suv" ? 0.95 : baseKind === "van" ? 0.95 : 0.8, p.rear - 0.03));
  }

  const wheelParts = [
    part(cyl(spec.wheelR, 0.26, 18), 0x101010, 0, 0, 0, 0, 0, Math.PI / 2),
    part(cyl(spec.wheelR * 0.66, 0.275, 12), 0xb9bec4, 0, 0, 0, 0, 0, Math.PI / 2),
    part(cyl(spec.wheelR * 0.46, 0.285, 10), 0x4a4e55, 0, 0, 0, 0, 0, Math.PI / 2),
    part(cyl(spec.wheelR * 0.12, 0.3, 6), 0xd8dce0, 0, 0, 0, 0, 0, Math.PI / 2),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    wheelParts.push(part(box(0.285, 0.035, spec.wheelR * 0.58), 0xc9ced4, 0, Math.cos(a) * spec.wheelR * 0.38, Math.sin(a) * spec.wheelR * 0.38, a));
  }

  const out: CarGeos = {
    body: mergeParts(bodyParts),
    glass: mergeParts(glassParts),
    detail: mergeParts(det),
    head: mergeParts(headP),
    tail: mergeParts(tailP),
    wheel: mergeParts(wheelParts),
  };
  geoCache[key] = out;
  return out;
}

export interface CarModel {
  group: THREE.Group;
  body: THREE.Group;
  wheels: { pivot: THREE.Group; spin: THREE.Group; front: boolean }[];
  paint: THREE.MeshStandardMaterial;
  tail: THREE.MeshBasicMaterial;
  bar: { red: THREE.MeshBasicMaterial; blue: THREE.MeshBasicMaterial } | null;
  dispose: () => void;
}

let glassMat: THREE.MeshStandardMaterial | null = null;
let headMat: THREE.MeshBasicMaterial | null = null;
export function setHeadlightBrightness(v: number) {
  if (headMat) headMat.color.setRGB(v, v * 0.96, v * 0.85);
}

let boatGeo: { hull: THREE.BufferGeometry; detail: THREE.BufferGeometry } | null = null;
function createBoatModel(color: number): CarModel {
  if (!boatGeo) {
    const hull = mergeParts([part(extrudeProfile([[-2.1, 0.0], [1.5, 0.0], [2.45, 0.62], [2.2, 0.74], [-2.1, 0.74]], 1.7), 0xffffff)]);
    const detail = mergeParts([
      part(box(1.5, 0.08, 3.9), 0x7a5a36, 0, 0.74, -0.15),
      part(box(1.72, 0.12, 4.7), 0xf2f2f2, 0, 0.7, 0.1),
      part(box(0.9, 0.6, 0.8), 0x1f2328, 0, 1.05, 0.5),
      part(box(1.1, 0.55, 0.06), 0x9fd8ff, 0, 1.5, 0.95, -0.5),
      part(box(1.2, 0.5, 0.5), 0xd8d2c0, 0, 0.98, -0.9),
      part(box(0.55, 0.65, 0.5), 0x202428, 0, 0.75, -2.25),
      part(cyl(0.05, 0.9, 6), 0x111111, 0, 0.1, -2.38),
    ]);
    boatGeo = { hull, detail };
  }
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.5, envMapIntensity: 1.1 });
  const tail = new THREE.MeshBasicMaterial({ color: 0x772222 });
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const h = new THREE.Mesh(boatGeo.hull, paint);
  h.castShadow = true;
  const d = new THREE.Mesh(boatGeo.detail, vertexMat());
  d.castShadow = true;
  body.add(h, d);
  return { group, body, wheels: [], paint, tail, bar: null, dispose: () => { paint.dispose(); tail.dispose(); } };
}

export function createCarModel(kind: CarKind, color: number): CarModel {
  if (kind === "boat") return createBoatModel(color);
  const geos = buildCarGeos(kind);
  const spec = CAR_SPECS[kind];
  const baseKind = kind === "police" || kind === "taxi" ? "sedan" : kind;
  const p = PROFILES[baseKind];
  if (!glassMat) glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1118, roughness: 0.06, metalness: 0.95, envMapIntensity: 1.3 });
  if (!headMat) headMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });

  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.65, envMapIntensity: 1.1 });
  const detMat = vertexMat();
  const tail = new THREE.MeshBasicMaterial({ color: 0x992222, vertexColors: true });

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const add = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    body.add(mesh);
    return mesh;
  };
  add(geos.body, paint);
  add(geos.glass, glassMat, false);
  add(geos.detail, detMat);
  add(geos.head, headMat, false);
  add(geos.tail, tail, false);

  let bar: CarModel["bar"] = null;
  if (kind === "police") {
    const red = new THREE.MeshBasicMaterial({ color: 0xff2020 });
    const blue = new THREE.MeshBasicMaterial({ color: 0x2050ff });
    const bg = new THREE.BoxGeometry(0.4, 0.1, 0.22);
    const r = new THREE.Mesh(bg, red);
    r.position.set(0.22, 1.56, -0.2);
    const b = new THREE.Mesh(bg, blue);
    b.position.set(-0.22, 1.56, -0.2);
    body.add(r, b);
    bar = { red, blue };
  }

  const wheels: CarModel["wheels"] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * p.wheelX, spec.wheelR, sz * p.wheelZ);
      const spin = new THREE.Group();
      const m = new THREE.Mesh(geos.wheel, detMat);
      m.castShadow = true;
      if (sx < 0) m.rotation.y = Math.PI;
      spin.add(m);
      pivot.add(spin);
      body.add(pivot);
      wheels.push({ pivot, spin, front: sz > 0 });
    }

  return {
    group,
    body,
    wheels,
    paint,
    tail,
    bar,
    dispose: () => {
      paint.dispose();
      tail.dispose();
      if (bar) {
        bar.red.dispose();
        bar.blue.dispose();
      }
    },
  };
}
