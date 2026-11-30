import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { part, mergeParts, vertexMat } from "./models";
import { clamp, lerp } from "./util";

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const rbox = (w: number, h: number, d: number, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, Math.max(0.001, Math.min(r, Math.min(w, h, d) / 2 - 0.002)));
const cyl = (r: number, h: number, seg = 8) => new THREE.CylinderGeometry(r, r, h, seg);
const sphere = (r: number, ws = 16, hs = 12) => new THREE.SphereGeometry(r, ws, hs);
const capsule = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 12);

export interface HumanOpts {
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
  shoes?: number;
  cop?: boolean;
  female?: boolean;
  glasses?: boolean;
  jacket?: boolean;
  // hero extras
  limb?: number; // forearm colour
  hand?: number;
  shin?: number;
  mask?: number; // full head cover
  lens?: number;
  ears?: "bat" | "wing";
  emblem?: number;
  emblem2?: number;
  belt?: number;
  trunks?: number;
  cape?: number;
  chest?: number;
  shoulders?: number;
  bareHair?: boolean;
  helmet?: number;
  vest?: number;
  coat?: number;
  coatLen?: number;
  sleeve?: number;
  hoodie?: number;
  crown?: number;
  trim?: number;
  phones?: number;
  shards?: boolean;
  fangs?: boolean;
  scales?: number;
  torn?: boolean;
  barefoot?: boolean;
}

export interface HumanModel {
  group: THREE.Group;
  body: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  foreL: THREE.Group;
  foreR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  gunHolder: THREE.Group;
  gun: THREE.Group | null;
  muzzle: THREE.Object3D | null;
  cape: THREE.Group | null;
  style: "none" | "super" | "iron";
}

export function createHuman(o: HumanOpts): HumanModel {
  const mat = vertexMat();
  const group = new THREE.Group();
  group.rotation.order = "YXZ";
  const body = new THREE.Group();
  body.position.y = 0.92;
  group.add(body);

  const limb = o.limb ?? o.skin;
  const hand = o.hand ?? o.skin;
  const skin = o.mask ?? o.skin;
  const sleeve = o.sleeve ?? o.shirt;
  const P: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => P.push(part(g, c, x, y, z, rx, ry, rz, sx, sy, sz));

  /* ---------------- torso ---------------- */
  add(rbox(0.44, 0.44, 0.24, 0.09), o.shirt, 0, 1.26, 0); // ribcage
  add(rbox(0.4, 0.1, 0.21, 0.05), o.shirt, 0, 1.45, 0); // upper chest / traps
  add(rbox(0.37, 0.24, 0.21, 0.07), o.trunks ?? o.pants, 0, 1.0, 0); // waist
  add(rbox(0.4, 0.24, 0.24, 0.08), o.trunks ?? o.pants, 0, 0.9, 0); // hips
  add(box(0.44, 0.05, 0.25), o.belt ?? 0x1a1a1a, 0, 1.02, 0);
  add(box(0.07, 0.06, 0.02), o.belt === undefined ? 0xc0c0c0 : 0xd9b13a, 0, 1.02, 0.125);
  add(cyl(0.055, 0.1), skin, 0, 1.53, 0); // neck

  /* ---------------- head ---------------- */
  add(sphere(0.115), o.skin, 0, 1.65, 0, 0, 0, 0, 0.9, 1.1, 0.97);
  add(rbox(0.15, 0.09, 0.13, 0.05), o.skin, 0, 1.6, 0.015); // jaw
  for (const s of [-1, 1]) {
    add(sphere(0.028), o.skin, s * 0.105, 1.655, -0.01, 0, 0, 0, 0.5, 1, 0.8); // ears
  }
  add(box(0.024, 0.05, 0.06), o.skin, 0, 1.652, 0.105, 0.25); // nose
  if (o.mask === undefined) {
    for (const s of [-1, 1]) {
      add(sphere(0.024), 0xf5f5f2, s * 0.045, 1.672, 0.092, 0, 0, 0, 1, 0.8, 0.7); // eyes
      add(sphere(0.013), 0x241a14, s * 0.045, 1.672, 0.106);
      add(box(0.05, 0.014, 0.02), o.hair, s * 0.047, 1.7, 0.1, 0, 0, s * 0.12); // brows
    }
    add(box(0.052, 0.012, 0.012), 0x8a4a44, 0, 1.608, 0.107); // mouth
    if (!o.cop) add(new THREE.SphereGeometry(0.126, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), o.hair, 0, 1.678, -0.01, -0.16);
    if (!o.cop && o.female) add(capsule(0.042, 0.2), o.hair, 0, 1.55, -0.145, 0.3);
    if (!o.cop && o.female) add(sphere(0.05), o.hair, 0, 1.7, -0.13, 0, 0, 0, 1, 1, 1);
    if (o.glasses) add(box(0.2, 0.032, 0.03), 0x0a0a0a, 0, 1.668, 0.1);
  } else {
    add(sphere(0.124), o.mask, 0, 1.652, 0.002, 0, 0, 0, 0.94, 1.15, 1.04);
    const lc = o.lens ?? 0xffffff;
    for (const s of [-1, 1]) add(box(0.06, 0.034, 0.02), lc, s * 0.046, 1.668, 0.116, 0, 0, s * 0.22);
    add(box(0.1, 0.02, 0.02), o.mask, 0, 1.69, 0.113);
  }
  if (o.cop) {
    add(new THREE.SphereGeometry(0.126, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), o.hair, 0, 1.678, -0.01, -0.16);
    add(cyl(0.132, 0.075, 14), 0x0d1424, 0, 1.777, 0);
    add(box(0.2, 0.016, 0.13), 0x05080e, 0, 1.745, 0.1);
    add(box(0.06, 0.05, 0.01), 0xd9b13a, 0, 1.79, 0.115);
    add(box(0.05, 0.06, 0.02), 0xd9b13a, 0.1, 1.36, 0.128);
    add(box(0.1, 0.1, 0.03), 0x0a0f1c, -0.1, 1.2, 0.13);
    add(box(0.06, 0.05, 0.02), 0xd9b13a, -0.13, 1.06, 0.128);
  }
  if (o.helmet !== undefined) {
    add(new THREE.SphereGeometry(0.142, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), o.helmet, 0, 1.678, -0.005, -0.08);
    add(box(0.25, 0.02, 0.14), o.helmet, 0, 1.748, 0.095, 0.12);
    add(box(0.2, 0.036, 0.03), 0x101010, 0, 1.675, 0.113);
  }
  if (o.ears === "bat") for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.036, 0.13, 4), o.mask ?? 0x111111, s * 0.077, 1.8, -0.01, 0, 0, s * -0.12);
  if (o.ears === "wing") for (const s of [-1, 1]) add(box(0.1, 0.03, 0.02), o.emblem ?? 0xffd23a, s * 0.14, 1.7, 0.02, 0, 0, s * 0.5);
  if (o.emblem !== undefined) {
    add(box(0.15, 0.15, 0.02), o.emblem, 0, 1.33, 0.127, 0, 0, Math.PI / 4);
    if (o.emblem2 !== undefined) add(box(0.085, 0.085, 0.022), o.emblem2, 0, 1.33, 0.13, 0, 0, Math.PI / 4);
  }
  if (o.chest !== undefined) add(cyl(0.06, 0.03, 12), o.chest, 0, 1.34, 0.13, Math.PI / 2);
  if (o.shoulders !== undefined) for (const s of [-1, 1]) add(sphere(0.088), o.shoulders, s * 0.27, 1.45, 0);
  if (o.vest !== undefined) {
    add(rbox(0.5, 0.42, 0.29, 0.06), o.vest, 0, 1.23, 0);
    add(box(0.16, 0.16, 0.02), 0x23301c, 0, 1.32, 0.15);
  }
  if (o.jacket) {
    add(rbox(0.48, 0.46, 0.27, 0.08), o.shirt, 0, 1.2, 0);
    add(box(0.02, 0.4, 0.02), 0x2a2a2a, 0, 1.22, 0.14);
    add(rbox(0.3, 0.09, 0.22, 0.04), o.shirt, 0, 1.47, 0.01);
  } else if (o.mask === undefined && !o.cop && !o.female) {
    add(box(0.13, 0.03, 0.13), o.shirt, 0, 1.47, 0.05); // collar
  }
  if (o.trunks !== undefined && o.shirt !== o.trunks) add(box(0.42, 0.1, 0.24), o.trunks, 0, 1.03, 0);

  if (o.coat !== undefined) {
    add(rbox(0.5, 0.5, 0.28, 0.09), o.coat, 0, 1.2, 0);
    add(rbox(0.36, 0.1, 0.25, 0.04), o.coat, 0, 1.5, -0.005);
    add(box(0.15, 0.42, 0.02), o.shirt, 0, 1.25, 0.142);
    if (o.trim !== undefined) {
      add(box(0.022, 0.5, 0.024), o.trim, 0.078, 1.22, 0.146);
      add(box(0.022, 0.5, 0.024), o.trim, -0.078, 1.22, 0.146);
      add(box(0.5, 0.025, 0.29), o.trim, 0, 0.98, 0);
    }
  }
  if (o.hoodie !== undefined) {
    add(sphere(0.115), o.hoodie, 0, 1.54, -0.1, 0, 0, 0, 1.25, 0.8, 0.9);
    add(box(0.016, 0.12, 0.016), 0xdddddd, 0.04, 1.43, 0.14);
    add(box(0.016, 0.12, 0.016), 0xdddddd, -0.04, 1.43, 0.14);
  }
  if (o.crown !== undefined) {
    add(cyl(0.122, 0.05, 14), o.crown, 0, 1.752, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      add(new THREE.ConeGeometry(0.02, 0.1, 4), o.crown, Math.cos(a) * 0.115, 1.82, Math.sin(a) * 0.115);
    }
    add(box(0.03, 0.03, 0.02), 0xb48cff, 0, 1.752, 0.124);
    if (o.trim !== undefined) add(cyl(0.124, 0.012, 14), o.trim, 0, 1.73, 0);
  }
  if (o.phones !== undefined) {
    add(new THREE.TorusGeometry(0.138, 0.014, 6, 20, Math.PI), o.phones, 0, 1.655, 0);
    for (const s of [-1, 1]) {
      add(cyl(0.06, 0.045, 14), o.phones, s * 0.13, 1.655, -0.005, 0, 0, Math.PI / 2);
      add(cyl(0.045, 0.05, 12), 0x3a3a40, s * 0.132, 1.655, -0.005, 0, 0, Math.PI / 2);
    }
  }
  if (o.shards) {
    for (let i = 0; i < 10; i++) {
      add(new THREE.ConeGeometry(0.02, 0.075, 3), i % 2 ? 0xffffff : 0xbfd4e6, Math.sin(i * 12.9) * 0.075, 1.6 + (i % 4) * 0.035, 0.115 + Math.cos(i * 7.1) * 0.012, Math.PI / 2 + Math.sin(i) * 0.5, 0, Math.sin(i * 3.7) * 1.3);
    }
  }
  if (o.fangs) {
    add(new THREE.TorusGeometry(0.094, 0.008, 5, 18), 0x2a1a0a, 0, 1.49, 0, Math.PI / 2);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      add(new THREE.ConeGeometry(0.014, 0.07, 5), 0xf4f0dc, Math.cos(a) * 0.098, 1.455, Math.sin(a) * 0.098, Math.PI, 0, 0);
    }
  }
  if (o.scales !== undefined) {
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) add(box(0.07, 0.07, 0.012), o.scales, (c - 1.5) * 0.085 + (r % 2) * 0.04, 1.4 - r * 0.075, 0.15, 0, 0, Math.PI / 4);
  }

  const torsoMesh = new THREE.Mesh(mergeParts(P), mat);
  torsoMesh.castShadow = true;
  torsoMesh.position.y = -0.92;
  body.add(torsoMesh);

  /* ---------------- arms ---------------- */
  const mkArm = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.27, 0.52, 0);
    const A: THREE.BufferGeometry[] = [
      part(sphere(0.072), o.shoulders ?? sleeve, 0, 0, 0, 0, 0, 0, 1, 1, 1), // deltoid
      part(capsule(0.05, 0.18), sleeve, 0, -0.16, 0), // upper arm (sleeve)
      part(sphere(0.05), limb, 0, -0.3, 0), // elbow
    ];
    const up = new THREE.Mesh(mergeParts(A), mat);
    up.castShadow = true;
    pivot.add(up);
    const fore = new THREE.Group();
    fore.position.y = -0.31;
    const F: THREE.BufferGeometry[] = [
      part(capsule(0.045, 0.16), limb, 0, -0.14, 0), // forearm
      part(sphere(0.038), hand, 0, -0.29, 0), // wrist
      part(rbox(0.07, 0.085, 0.05, 0.02), hand, 0, -0.33, 0.008), // palm
      part(box(0.022, 0.05, 0.026), hand, side * 0.032, -0.315, 0.032, 0, 0, side * 0.5), // thumb
      part(box(0.066, 0.045, 0.03), hand, 0, -0.365, 0.01), // fingers
    ];
    const fm = new THREE.Mesh(mergeParts(F), mat);
    fm.castShadow = true;
    fore.add(fm);
    pivot.add(fore);
    body.add(pivot);
    return { pivot, fore };
  };
  const aL = mkArm(1);
  const aR = mkArm(-1);

  /* ---------------- legs ---------------- */
  const mkLeg = (side: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.1, 0.92, 0);
    const T: THREE.BufferGeometry[] = [
      part(capsule(0.082, 0.3), o.pants, 0, -0.23, 0), // thigh
      part(sphere(0.065), o.shin ?? o.pants, 0, -0.43, 0.01), // knee
    ];
    if (o.coat !== undefined && (o.coatLen ?? 0.5) > 0.05) {
      const L = o.coatLen ?? 0.5;
      T.push(part(rbox(0.21, L, 0.3, 0.07), o.coat, 0, 0.05 - L / 2, 0));
    }
    if (o.torn) {
      T.push(part(box(0.075, 0.075, 0.02), o.skin, 0, -0.43, 0.078));
      T.push(part(box(0.06, 0.04, 0.02), o.skin, 0.02, -0.3, 0.086));
    }
    const th = new THREE.Mesh(mergeParts(T), mat);
    th.castShadow = true;
    pivot.add(th);
    const shin = new THREE.Group();
    shin.position.y = -0.46;
    const S: THREE.BufferGeometry[] = [part(capsule(0.068, 0.26), o.shin ?? o.pants, 0, -0.19, 0)]; // calf
    if (o.barefoot) {
      S.push(part(sphere(0.045), o.skin, 0, -0.38, 0));
      S.push(part(rbox(0.1, 0.06, 0.24, 0.025), o.skin, 0, -0.45, 0.05));
      for (let i = -2; i <= 2; i++) S.push(part(sphere(0.014), o.skin, i * 0.02, -0.462, 0.175));
    } else {
      S.push(part(box(0.115, 0.13, 0.13), o.shoes ?? 0x1c1c1c, 0, -0.4, 0.005)); // boot shaft
      S.push(part(rbox(0.12, 0.05, 0.27, 0.02), o.shoes ?? 0x1c1c1c, 0, -0.45, 0.045)); // boot
      S.push(part(box(0.122, 0.022, 0.27), 0x0a0a0a, 0, -0.478, 0.045)); // sole
      S.push(part(box(0.1, 0.02, 0.04), 0x2a2a2a, 0, -0.4, 0.07)); // laces
    }
    const sm = new THREE.Mesh(mergeParts(S), mat);
    sm.castShadow = true;
    shin.add(sm);
    pivot.add(shin);
    group.add(pivot);
    return { pivot, shin };
  };
  const lL = mkLeg(1);
  const lR = mkLeg(-1);

  const gunHolder = new THREE.Group();
  gunHolder.position.set(0, -0.31, 0);
  gunHolder.rotation.x = Math.PI / 2;
  aR.fore.add(gunHolder);

  let cape: THREE.Group | null = null;
  if (o.cape !== undefined) {
    cape = new THREE.Group();
    cape.position.set(0, 0.52, -0.14);
    const g = new THREE.BoxGeometry(0.5, 1.0, 0.025, 1, 6, 1);
    g.translate(0, -0.5, 0);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: o.cape, roughness: 0.75, side: THREE.DoubleSide }));
    m.castShadow = true;
    cape.add(m);
    body.add(cape);
  }

  return { group, body, armL: aL.pivot, armR: aR.pivot, foreL: aL.fore, foreR: aR.fore, legL: lL.pivot, legR: lR.pivot, shinL: lL.shin, shinR: lR.shin, gunHolder, gun: null, muzzle: null, cape, style: "none" };
}

export interface PoseOpts {
  pitch?: number;
  pose?: "ground" | "fly" | "swing" | "air" | "dance" | "swim";
  t?: number;
  atk?: number;
}

/** Human walk/run/aim/fly/swing animation. amt = 0..1 movement amount, aim = 0..1 gun raised. */
export function animateHuman(h: HumanModel, phase: number, amt: number, aim: number, o: PoseOpts = {}) {
  const t = o.t ?? 0;
  const pose = o.pose ?? "ground";
  const cape = h.cape;
  if (pose === "fly") {
    h.body.position.y = 0.92;
    h.body.rotation.set(0, 0, 0);
    const fl = Math.sin(t * 9) * 0.05;
    h.legL.rotation.x = 0.06 + fl;
    h.legR.rotation.x = 0.1 - fl;
    h.shinL.rotation.x = 0.1;
    h.shinR.rotation.x = 0.16;
    h.foreL.rotation.x = h.foreR.rotation.x = 0;
    if (h.style === "iron") {
      const a = o.atk ?? 0;
      h.armL.rotation.set(0.3, 0, 0.2);
      h.armR.rotation.set(lerp(0.3, Math.PI * 0.97, a), 0, -0.2);
    } else {
      h.armR.rotation.set(Math.PI * 0.97, 0, -0.03);
      h.armL.rotation.set(0.12, 0, 0.05);
    }
    h.gunHolder.visible = false;
    if (cape) cape.rotation.x = 0.25 + Math.sin(t * 11) * 0.08;
    return;
  }
  if (pose === "dance") {
    const st = Math.floor(Math.abs(phase * 7)) % 3;
    const tt = t * 6.5 + phase * 2;
    const s1 = Math.sin(tt);
    const bounce = Math.abs(s1);
    const sway = Math.sin(tt * 0.5);
    h.body.position.y = 0.92 - 0.07 + bounce * 0.07;
    h.body.rotation.set(0.05 + bounce * 0.08, sway * 0.4, sway * 0.07);
    h.legL.rotation.x = s1 * 0.35 - 0.08;
    h.legR.rotation.x = -s1 * 0.35 - 0.08;
    h.shinL.rotation.x = Math.max(0, -s1) * 0.8 + 0.15;
    h.shinR.rotation.x = Math.max(0, s1) * 0.8 + 0.15;
    if (st === 0) {
      h.armL.rotation.set(-2.7 + s1 * 0.35, 0, 0.45);
      h.armR.rotation.set(-2.7 - s1 * 0.35, 0, -0.45);
      h.foreL.rotation.x = -0.3;
      h.foreR.rotation.x = -0.3;
    } else if (st === 1) {
      h.armL.rotation.set(-2.8 + s1 * 0.3, 0, 0.3);
      h.foreL.rotation.x = -0.4;
      h.armR.rotation.set(0.1, 0, -0.7);
      h.foreR.rotation.x = -1.7;
    } else {
      h.armL.rotation.set(-1.0 + s1 * 0.4, 0, 0.9 + sway * 0.3);
      h.armR.rotation.set(-1.0 - s1 * 0.4, 0, -0.9 + sway * 0.3);
      h.foreL.rotation.x = -0.9;
      h.foreR.rotation.x = -0.9;
    }
    h.gunHolder.visible = false;
    if (cape) cape.rotation.x = 0.2 + bounce * 0.2;
    return;
  }
  if (pose === "swim") {
    const s = Math.sin(t * 5.5),
      c = Math.cos(t * 5.5);
    h.body.position.y = 0.92;
    h.body.rotation.set(0.1 * c, 0, 0);
    h.armL.rotation.set(-2.75 + s * 0.9, 0, 0.22);
    h.armR.rotation.set(-2.75 - s * 0.9, 0, -0.22);
    h.foreL.rotation.x = -0.35 - Math.max(0, s) * 0.5;
    h.foreR.rotation.x = -0.35 - Math.max(0, -s) * 0.5;
    h.legL.rotation.x = s * 0.35;
    h.legR.rotation.x = -s * 0.35;
    h.shinL.rotation.x = 0.25 + Math.max(0, -s) * 0.3;
    h.shinR.rotation.x = 0.25 + Math.max(0, s) * 0.3;
    h.gunHolder.visible = false;
    if (cape) cape.rotation.x = 0.8;
    return;
  }
  if (pose === "air") {
    h.body.position.y = 0.92;
    h.body.rotation.set(0.05, 0, 0);
    h.legL.rotation.x = -0.5;
    h.shinL.rotation.x = 0.85;
    h.legR.rotation.x = 0.15;
    h.shinR.rotation.x = 0.45;
    if (h.gun && aim > 0.12) {
      const up = -(Math.PI / 2 + (o.pitch ?? 0));
      h.armR.rotation.set(up, 0, 0.28);
      h.foreR.rotation.x = -0.1;
      h.armL.rotation.set(up + 0.05, 0, -0.36);
      h.foreL.rotation.x = -0.18;
      h.gunHolder.visible = true;
    } else {
      h.armL.rotation.set(-0.3, 0, 0.85);
      h.armR.rotation.set(-0.3, 0, -0.85);
      h.foreL.rotation.x = -0.4;
      h.foreR.rotation.x = -0.4;
      h.gunHolder.visible = false;
    }
    if (cape) cape.rotation.x = 0.7 + Math.sin(t * 9) * 0.1;
    return;
  }
  if (pose === "swing") {
    h.body.position.y = 0.92;
    h.body.rotation.set(0, 0, 0);
    h.armR.rotation.set(2.75, 0, -0.1);
    h.foreR.rotation.x = 0;
    h.armL.rotation.set(0.6, 0, 0.3);
    h.foreL.rotation.x = -0.5;
    h.legL.rotation.x = -0.75;
    h.shinL.rotation.x = 0.9;
    h.legR.rotation.x = 0.45;
    h.shinR.rotation.x = 0.5;
    h.gunHolder.visible = false;
    if (cape) cape.rotation.x = 0.9 + Math.sin(t * 8) * 0.1;
    return;
  }

  const moving = amt > 0.02;
  const A = moving ? 0.3 + 0.75 * amt : 0;
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const sw = s * A;
  h.legL.rotation.x = sw;
  h.legR.rotation.x = -sw;
  const knee = moving ? 0.15 + 1.0 * amt : 0;
  h.shinL.rotation.x = Math.max(0, -c) * knee;
  h.shinR.rotation.x = Math.max(0, c) * knee;
  h.body.position.y = 0.92 - 0.02 * amt + Math.abs(s) * 0.04 * amt;
  h.body.rotation.x = moving ? 0.04 + 0.26 * amt * amt : 0;
  h.body.rotation.y = c * 0.14 * amt;
  const breathe = Math.sin(t * 2) * 0.02;
  const swL = -sw * 1.05 + breathe;
  const swR = sw * 1.05 - breathe;
  const elbow = -(0.1 + 0.28 * amt + 0.85 * amt * amt);
  if (h.gun) {
    const pit = o.pitch ?? 0;
    const up = -(Math.PI / 2 + pit);
    h.armR.rotation.x = lerp(swR, up, aim);
    h.armR.rotation.z = lerp(-0.07, 0.28, aim);
    h.foreR.rotation.x = lerp(elbow, -0.1, aim);
    h.armL.rotation.x = lerp(swL, up + 0.05, aim);
    h.armL.rotation.z = lerp(0.07, -0.36, aim);
    h.foreL.rotation.x = lerp(elbow, -0.18, aim);
    h.gunHolder.visible = aim > 0.12;
    if (aim > 0.5) h.body.rotation.y = lerp(h.body.rotation.y, 0.12, aim);
  } else {
    const atk = o.atk ?? 0;
    const upA = -(Math.PI / 2 + (o.pitch ?? 0));
    h.armL.rotation.x = swL;
    h.armR.rotation.x = lerp(swR, upA, atk);
    h.armL.rotation.z = 0.07;
    h.armR.rotation.z = lerp(-0.07, 0.1, atk);
    h.foreL.rotation.x = elbow;
    h.foreR.rotation.x = lerp(elbow, -0.05, atk);
  }
  if (cape) cape.rotation.x = 0.06 + 0.55 * amt + Math.sin(t * 6) * 0.04 * (0.3 + amt);
}

/** Position + yaw + pitch (pitch pivots around the hips so flying poses stay centred). */
export function placeHuman(m: HumanModel, x: number, y: number, z: number, yaw: number, pitch = 0) {
  const g = m.group;
  g.rotation.set(pitch, yaw, 0);
  if (Math.abs(pitch) > 0.001) {
    const hip = 0.95 * g.scale.y;
    g.position.set(x - Math.sin(yaw) * hip * Math.sin(pitch), y + hip * (1 - Math.cos(pitch)), z - Math.cos(yaw) * hip * Math.sin(pitch));
  } else g.position.set(x, y, z);
}

export function disposeHuman(m: HumanModel) {
  m.group.traverse((o) => {
    const me = o as THREE.Mesh;
    if (me.isMesh) {
      me.geometry.dispose();
      const mt = me.material as THREE.Material;
      if (mt !== vertexMat()) mt.dispose();
    }
  });
}

export const clampAmt = (sp: number, ref = 7) => (sp > 0.25 ? clamp(sp / ref, 0.12, 1) : 0);
