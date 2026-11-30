import * as THREE from "three";
import { createCarModel } from "./models";
import { part } from "./models";
import { pick, rr, smoothstep } from "./util";
import type { Build, Kit } from "./world";
import { ZN, U, SPAN, SP, spireFace, SPIRE_TOP, CIT, citS, CIT_TOP, gorgeX, SENTRIES, EMITTERS, ZS } from "./zones";
import { BOX, CYL, CONE6, ICO, OCT, lb, lc, lcone, lico, mesh, plane, gate, type L } from "./places2a";

type GenFn = (b: Build, k: Kit, bi: number, bj: number) => void;

/* ================================== Void Spire ================================== */

const genSpire: GenFn = (b, k) => {
  const { cx, cz } = ZN.spire;
  const P = b.plain,
    N = b.neon,
    rnd = b.rnd;
  const T = SP.T,
    R = SP.R,
    top = SPIRE_TOP;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x0e0c14);
  N.cyl(17, 0.05, cx, 0.07, cz, 0x6a2fd0, true);
  P.cyl(16.4, 0.06, cx, 0.09, cz, 0x0e0c14, true);
  N.cyl(10, 0.05, cx, 0.1, cz, 0x6a2fd0, true);
  P.cyl(9.5, 0.06, cx, 0.12, cz, 0x0e0c14, true);
  P.box(2 * T, top, 2 * T, cx, 0, cz, 0x14121c);
  for (let y = 10.5; y < top; y += 10.5) P.box(2 * T + 0.8, 0.6, 2 * T + 0.8, cx, y, cz, 0x1f1c2a);
  for (const off of [-6, -2, 2, 6]) {
    N.box(0.25, top - 6, 0.25, cx + off, 3, cz + T + 0.13, 0x7a3aff);
    N.box(0.25, top - 6, 0.25, cx + off, 3, cz - T - 0.13, 0x7a3aff);
    N.box(0.25, top - 6, 0.25, cx + T + 0.13, 3, cz + off, 0x7a3aff);
    N.box(0.25, top - 6, 0.25, cx - T - 0.13, 3, cz + off, 0x7a3aff);
  }
  k.addCollider(b, cx - T, cz - T, cx + T, cz + T, top - 0.3);
  // staircase wrapped around the tower: 9 flights of 21 steps, a landing at every corner
  const col = [0x2a2638, 0x322d44];
  P.box(2.8, 0.5, 2.8, cx - R, 0, cz + R, 0x3a3450);
  k.walkBox(b, cx - R - 1.4, cx - R + 1.4, cz + R - 1.4, cz + R + 1.4, 0.5);
  for (let f = 0; f < SP.faces; f++) {
    const fc = spireFace(f);
    for (let i = 0; i < SP.n; i++) {
      const x = cx + fc.sx + fc.dx * (1.9 + i),
        z = cz + fc.sz + fc.dz * (1.9 + i),
        h = fc.h0 + (i + 1) * SP.rise;
      const w = fc.dx !== 0 ? 1.04 : 2.6,
        d = fc.dx !== 0 ? 2.6 : 1.04;
      P.box(w, 0.6, d, x, h - 0.6, z, col[i % 2]);
      k.walkBox(b, x - w / 2, x + w / 2, z - d / 2, z + d / 2, h);
    }
    const H = fc.h0 + SP.n * SP.rise;
    const lx = cx + fc.ex,
      lz = cz + fc.ez;
    P.box(2.8, 1.0, 2.8, lx, H - 1.0, lz, 0x3a3450);
    P.box(1.6, H - 1, 1.6, lx + (fc.ex > 0 ? 0.55 : -0.55), 0, lz + (fc.ez > 0 ? 0.55 : -0.55), 0x1c1a28);
    k.walkBox(b, lx - 1.4, lx + 1.4, lz - 1.4, lz + 1.4, H);
    N.box(0.35, 0.7, 0.35, lx + (fc.ex > 0 ? 1.1 : -1.1), H, lz + (fc.ez > 0 ? 1.1 : -1.1), 0xb36bff);
  }
  // summit
  P.box(27, 1, 27, cx, top - 1, cz, 0x1c1828);
  k.walkBox(b, cx - 13.4, cx + 13.4, cz - 13.4, cz + 13.4, top);
  for (const [dx, dz] of [[-11, -11], [11, -11], [-11, 11], [11, 11]] as [number, number][]) {
    P.box(1.6, 9, 1.6, cx + dx, top, cz + dz, 0x1c1828);
    k.addCollider(b, cx + dx - 0.8, cz + dz - 0.8, cx + dx + 0.8, cz + dz + 0.8, top + 9);
  }
  P.cone(2.4, 50, cx, top, cz, 0x1a1626, true);
  k.addCollider(b, cx - 2, cz - 2, cx + 2, cz + 2, top + 4);
  N.ico(2.2, cx, top + 54, cz, 0xb36bff, 1.5);
  const bg = new THREE.CylinderGeometry(1.8, 1.8, 180, 10, 1, true);
  b.geos.push(bg);
  const bm = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xb36bff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  bm.position.set(cx, top + 54 + 90, cz);
  b.extra.push(bm);
  // base plaza
  for (const [dx, dz] of [[-24, -24], [24, -24], [-24, 24], [24, 24]] as [number, number][]) {
    P.box(2.2, 11, 2.2, cx + dx, 0, cz + dz, 0x1c1a28);
    N.ico(0.9, cx + dx, 12.5, cz + dz, 0x8a4bff, 1.2);
    k.addCollider(b, cx + dx - 1.1, cz + dz - 1.1, cx + dx + 1.1, cz + dz + 1.1, 11);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    P.cyl(0.4, 1.4, cx + Math.cos(a) * 19, 0, cz + Math.sin(a) * 19, 0x2a2638, true);
    N.ico(0.35, cx + Math.cos(a) * 19, 1.7, cz + Math.sin(a) * 19, 0xb36bff, 1.2);
  }
  b.bonus.push({ type: "cash", x: cx - 6, y: top, z: cz + 6 }, { type: "cash", x: cx + 6, y: top, z: cz - 6 }, { type: "cash", x: cx + 8, y: top, z: cz + 8 }, { type: "armor", x: cx - 8, y: top, z: cz - 8 }, { type: "health", x: cx - 14, y: 0, z: cz + 14 });
  void rnd;
  gate(b, k, "voidspire", cx, cz + 36, 14, 3.5, 10);
};

/* ================================== Iron Citadel ================================== */

const genCitadel: GenFn = (b, k) => {
  const { cx, cz } = ZN.citadel;
  const P = b.plain,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x4a4a46);
  for (let i = 0; i < CIT.levels; i++) {
    const s = citS(i),
      h = (i + 1) * CIT.rise;
    const c = i < 10 ? 0x5c554d : i < 24 ? 0x6b645a : 0x7a7368;
    P.box(2 * s, h, 2 * s, cx, 0, cz, i % 7 === 3 ? 0x58614a : c);
    k.walkBox(b, cx - s, cx + s, cz - s, cz + s, h, i === 0);
  }
  const Y = CIT_TOP,
    HW = 14.2,
    WT = 1.4,
    WH = 7;
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    P.box(x1 - x0, WH, z1 - z0, cx + (x0 + x1) / 2, Y, cz + (z0 + z1) / 2, 0x6a727a);
    k.addCollider(b, cx + x0, cz + z0, cx + x1, cz + z1, Y + WH);
    const len = Math.max(x1 - x0, z1 - z0);
    for (let t = 0.6; t < len; t += 2.4) {
      const horiz = x1 - x0 > z1 - z0;
      P.box(1.1, 1, 1.1, cx + (horiz ? x0 + t : (x0 + x1) / 2), Y + WH, cz + (horiz ? (z0 + z1) / 2 : z0 + t), 0x7a828a);
    }
  };
  wall(-HW, HW, -HW, -HW + WT);
  wall(-HW, -HW + WT, -HW, HW);
  wall(HW - WT, HW, -HW, HW);
  wall(-HW, -3.2, HW - WT, HW);
  wall(3.2, HW, HW - WT, HW);
  P.box(6.4, 1.4, WT, cx, Y + 5.6, cz + HW - WT / 2, 0x6a727a);
  for (const [dx, dz] of [[-12, -12], [12, -12], [-12, 12], [12, 12]] as [number, number][]) {
    P.box(5.5, 11, 5.5, cx + dx, Y, cz + dz, 0x626a72);
    P.box(6.5, 0.7, 6.5, cx + dx, Y + 11, cz + dz, 0x7a828a);
    k.addCollider(b, cx + dx - 2.75, cz + dz - 2.75, cx + dx + 2.75, cz + dz + 2.75, Y + 11);
    P.cyl(0.08, 5, cx + dx + 2.4, Y + 11.7, cz + dz + 2.4, 0xcccccc);
    P.box(1.8, 1, 0.05, cx + dx + 3.3, Y + 15.4, cz + dz + 2.4, 0xc0392b);
  }
  P.box(10, 12, 10, cx, Y, cz - 2, 0x58606a);
  P.box(10.8, 0.8, 10.8, cx, Y + 12, cz - 2, 0x6a727a);
  P.cyl(0.12, 10, cx, Y + 12.8, cz - 2, 0xcccccc);
  k.addCollider(b, cx - 5, cz - 7, cx + 5, cz + 3, Y + 12);
  for (let i = 0; i < 9; i++) {
    const x = cx + rr(rnd, -10, 10),
      z = cz + rr(rnd, 4, 11);
    if (Math.abs(x - cx) < 4) continue;
    P.box(1.5, 1.2, 1.5, x, Y, z, pick(rnd, [0x6a5a3a, 0x4a5a3a]));
    k.addCollider(b, x - 0.75, z - 0.75, x + 0.75, z + 0.75, Y + 1.2);
  }
  for (const t of SENTRIES.filter((s) => s.zone === "citadel" && s.kind === "turret" && s.y < Y)) {
    P.cyl(1.7, 0.7, t.x, t.y - 0.7, t.z, 0x4a4f55, true);
  }
  b.bonus.push({ type: "cash", x: cx - 8, y: Y, z: cz + 8 }, { type: "cash", x: cx + 8, y: Y, z: cz + 8 }, { type: "armor", x: cx, y: Y, z: cz + 10 }, { type: "ammo", x: cx - 9, y: Y, z: cz - 9 });
  gate(b, k, "citadel", cx, cz + 36, 14, 3.5, 9);
};

/* ================================ Forgotten Archive ================================ */

const genArchive: GenFn = (b, k) => {
  const { cx, cz } = ZN.archive;
  const P = b.plain,
    N = b.neon,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x3a2a1c);
  P.box(60, 0.08, 44, cx, 0.02, cz, 0x5a4026);
  const T = 1.2,
    WH = 16;
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    P.box(x1 - x0, WH, z1 - z0, cx + (x0 + x1) / 2, 0, cz + (z0 + z1) / 2, 0x6a5238);
    k.addCollider(b, cx + x0, cz + z0, cx + x1, cz + z1, WH + 0.5);
  };
  wall(-30, 30, -22, -22 + T);
  wall(-30, -30 + T, -22, 22);
  wall(30 - T, 30, -22, 22);
  wall(-30, -4, 22 - T, 22);
  wall(4, 30, 22 - T, 22);
  P.box(8, WH - 8, T, cx, 8, cz + 22 - T / 2, 0x6a5238);
  P.box(62.4, 1.5, 46.4, cx, WH, cz, 0x2a1e14);
  P.box(63, 0.8, 47, cx, WH + 1.5, cz, 0x4a3420);
  for (const dx of [-18, 0, 18]) N.box(6, 0.2, 38, cx + dx, WH - 0.25, cz, 0xffd89a);
  k.addSignMesh(b, "archive", 14, 3.2, cx, 13.2, cz + 22.2, 0);
  const BK = [0x8a2a1e, 0x2a4a7a, 0x4a6a2a, 0x7a5a2a, 0x5a2a6a, 0xa08a4a, 0x2a2a2a, 0x6a1a2a];
  for (const sx of [-26, -20, -14, -8, 8, 14, 20, 26]) {
    P.box(2.4, 12, 26, cx + sx, 0, cz - 3, 0x3a2614);
    k.addCollider(b, cx + sx - 1.2, cz - 16, cx + sx + 1.2, cz + 10, 12);
    for (let r = 0; r < 6; r++)
      for (let s = 0; s < 8; s++) {
        const bz = cz - 14.5 + s * 3.2 + rr(rnd, -0.4, 0.4);
        const side = rnd() < 0.5 ? -1 : 1;
        P.box(0.5, rr(rnd, 1.1, 1.7), rr(rnd, 1.4, 2.8), cx + sx + side * 1.15, 0.8 + r * 1.95, bz, pick(rnd, BK));
      }
  }
  // the machine: two counter-rotating gear rings, a glowing core and a swirl of floating pages
  P.cyl(5.5, 1.2, cx, 0, cz, 0x3a3a40, true);
  P.cyl(1.0, 15, cx, 1.2, cz, 0x5a5a62, true);
  k.addCollider(b, cx - 5.5, cz - 5.5, cx + 5.5, cz + 5.5, 1.2);
  k.addCollider(b, cx - 1, cz - 1, cx + 1, cz + 1, 16);
  const ring = (y: number, r: number, c: number): L => {
    const l: L = [];
    l.push(part(new THREE.TorusGeometry(r, 0.35, 6, 28), c, 0, y, 0, Math.PI / 2, 0, 0));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      lb(l, 0.8, 0.8, 1.1, Math.cos(a) * (r + 0.7), y - 0.4, Math.sin(a) * (r + 0.7), c, -a);
    }
    return l;
  };
  const g1 = mesh(b, ring(4, 3.4, 0x8a7a4a), k.mats.plain, true, false);
  const g2 = mesh(b, ring(8, 3.0, 0x6a5a3a), k.mats.plain, true, false);
  const gears = new THREE.Group();
  gears.position.set(cx, 0, cz);
  gears.add(g1, g2);
  b.extra.push(gears);
  N.ico(1.1, cx, 6.2, cz, 0xffc060, 1.1);
  const sl: L = [];
  for (let i = 0; i < 80; i++) {
    const a = rnd() * 6.28,
      r = rr(rnd, 6, 13),
      y = rr(rnd, 3, 13.5);
    lb(sl, 0.8, 0.03, 0.55, Math.cos(a) * r, y, Math.sin(a) * r, pick(rnd, [0xf0e6c8, 0xe6d8b0, 0xd8c8a0]), rnd() * 6, rr(rnd, -0.8, 0.8), rr(rnd, -0.8, 0.8));
  }
  const swirl = mesh(b, sl, k.mats.plain, false, false);
  const sg = new THREE.Group();
  sg.position.set(cx, 0, cz);
  sg.add(swirl);
  b.extra.push(sg);
  b.anims.push((t) => {
    g1.rotation.y = t * 0.5;
    g2.rotation.y = -t * 0.35;
    sg.rotation.y = t * 0.3;
    sg.position.y = Math.sin(t * 0.8) * 0.5;
  });
  // secret lab corner
  for (let i = 0; i < 4; i++) {
    const x = cx + 19 + (i % 2) * 4.5,
      z = cz - 17 + Math.floor(i / 2) * 4.5;
    P.cyl(1.3, 0.5, x, 0, z, 0x3a4040, true);
    N.cyl(1.0, 3.6, x, 0.5, z, 0x3dff8a, true);
    P.cyl(1.4, 0.4, x, 4.1, z, 0x3a4040, true);
    k.addCollider(b, x - 1.3, z - 1.3, x + 1.3, z + 1.3, 4.5);
  }
  for (let i = 0; i < 3; i++) {
    P.box(3, 1, 1.4, cx + 18 + i * 3.6, 0, cz - 4, 0x4a3a2a);
    N.box(1.6, 0.9, 0.1, cx + 18 + i * 3.6, 1.2, cz - 4.7, 0x35e6ff);
    k.addCollider(b, cx + 16.5 + i * 3.6, cz - 4.7, cx + 19.5 + i * 3.6, cz - 3.3, 1.2);
  }
  for (const [dx, dz] of [[-16, 12], [16, 12], [0, 14], [-12, -16], [12, -16]] as [number, number][]) {
    P.cyl(0.05, 2.4, cx + dx, 13.6, cz + dz, 0x555555);
    N.box(0.7, 0.4, 0.7, cx + dx, 13.2, cz + dz, 0xffc070);
  }
  b.bonus.push({ type: "cash", x: cx, y: 0, z: cz + 8 }, { type: "cash", x: cx - 3, y: 0, z: cz - 9 }, { type: "cash", x: cx + 22, y: 0, z: cz - 10 }, { type: "armor", x: cx - 22, y: 0, z: cz + 14 }, { type: "health", x: cx + 24, y: 0, z: cz + 15 });
};

/* ================================== Frost Vault ================================== */

const genFrost: GenFn = (b, k) => {
  const { cx, cz } = ZN.frost;
  const P = b.plain,
    N = b.neon,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0xe8f0f6);
  const ICE = 0xaed4e8;
  const w = (x0: number, x1: number, z0: number, z1: number) => {
    P.box(x1 - x0, 7, z1 - z0, cx + (x0 + x1) / 2, 0, cz + (z0 + z1) / 2, ICE);
    k.addCollider(b, cx + x0, cz + z0, cx + x1, cz + z1, 7.3);
  };
  w(-6.5, -3.5, 12, 34);
  w(3.5, 6.5, 12, 34);
  w(-15, -12, -11, 12);
  w(12, 15, -11, 12);
  w(-15, -3.5, 12, 15);
  w(3.5, 15, 12, 15);
  w(-15, -2.5, -11, -8);
  w(2.5, 15, -11, -8);
  w(-10, -7, -25, -8);
  w(7, 10, -25, -8);
  w(-10, 10, -25, -22);
  P.box(31, 1.5, 60, cx, 7, cz + 5, 0x9cc6dc);
  P.box(33, 3, 62, cx, 8.5, cz + 5, 0xf4f8fc);
  P.box(28, 3, 56, cx, 11.5, cz + 5, 0xeaf2f8);
  P.box(20, 3, 44, cx, 14.5, cz + 5, 0xf4f8fc);
  P.box(10, 3, 28, cx, 17.5, cz + 5, 0xeaf2f8);
  for (let i = 0; i < 16; i++) P.ico(rr(rnd, 2, 4.5), cx + rr(rnd, -16, 16), rr(rnd, 8, 16), cz + rr(rnd, -22, 32), 0xf4f8fc, 0.6);
  for (let i = 0; i < 22; i++) P.cone(rr(rnd, 0.5, 1.4), rr(rnd, 2, 6), cx + rr(rnd, -34, 34), 0, cz + rr(rnd, -34, 34), pick(rnd, [0x9cc6dc, 0xbfe0f0, 0x7fb4d0]));
  for (let i = 0; i < 12; i++) P.box(rr(rnd, 4, 9), 0.05, rr(rnd, 4, 9), cx + rr(rnd, -32, 32), 0.07, cz + rr(rnd, -30, 34), 0xcfe8f4);
  // vault door frame, hall furniture, cryo pods
  P.box(1.2, 6.5, 1.2, cx - 2.9, 0, cz - 9.6, 0x6a7680);
  P.box(1.2, 6.5, 1.2, cx + 2.9, 0, cz - 9.6, 0x6a7680);
  P.box(7, 1.2, 1.4, cx, 5.8, cz - 9.6, 0x6a7680);
  N.box(5, 0.2, 0.15, cx, 5.4, cz - 8.8, 0xff3355);
  for (const [dx, dz] of [[-8, 2], [8, 2], [-8, -4], [8, -4]] as [number, number][]) {
    P.cyl(1.0, 7, cx + dx, 0, cz + dz, 0xbfe0f0, true);
    k.addCollider(b, cx + dx - 1, cz + dz - 1, cx + dx + 1, cz + dz + 1, 7);
  }
  for (const [dx, dz] of [[-10.5, 8], [10.2, 6], [-10, -6], [4, 14], [-4.6, 22]] as [number, number][]) {
    P.box(1.6, 1.4, 1.6, cx + dx, 0, cz + dz, 0x7a8a96);
    P.box(1.7, 0.2, 1.7, cx + dx, 1.4, cz + dz, 0xe8f2f8);
    k.addCollider(b, cx + dx - 0.8, cz + dz - 0.8, cx + dx + 0.8, cz + dz + 0.8, 1.6);
  }
  for (const [dx, dz] of [[-5, 6], [6, 9]] as [number, number][]) {
    P.box(0.9, 1.8, 0.6, cx + dx, 0, cz + dz, 0x8a959f);
    P.box(0.5, 0.5, 0.5, cx + dx, 1.8, cz + dz, 0x9aa5af);
    N.box(0.35, 0.1, 0.06, cx + dx, 2.05, cz + dz + 0.27, 0x35e6ff);
    k.addCollider(b, cx + dx - 0.5, cz + dz - 0.4, cx + dx + 0.5, cz + dz + 0.4, 2.3);
  }
  for (const dx of [-5, 0, 5]) {
    P.cyl(1.0, 0.4, cx + dx, 0, cz - 18, 0x4a5a66, true);
    N.cyl(0.8, 3.2, cx + dx, 0.4, cz - 18, 0x35e6ff, true);
    P.cyl(1.0, 0.4, cx + dx, 3.6, cz - 18, 0x4a5a66, true);
    k.addCollider(b, cx + dx - 1, cz - 19, cx + dx + 1, cz - 17, 4);
  }
  for (const dx of [-6, 6]) {
    P.box(2, 1, 1, cx + dx, 0, cz - 11.5, 0x4a5a66);
    N.box(1.6, 0.7, 0.1, cx + dx, 1.2, cz - 12.1, 0x3dff8a);
  }
  for (let i = 0; i < 46; i++) {
    const x = cx + rr(rnd, -9, 9),
      z = cz + rr(rnd, -24, 33);
    if (Math.abs(x) > 3 && z > 12) continue;
    b.plain.geos.push(part(CONE6, 0xcfe8f4, x, 7 - 0.7, z, Math.PI, 0, 0, rr(rnd, 0.15, 0.35), rr(rnd, 0.8, 2.2), rr(rnd, 0.15, 0.35)));
  }
  b.bonus.push({ type: "cash", x: cx - 5, y: 0, z: cz - 15 }, { type: "cash", x: cx + 5, y: 0, z: cz - 15 }, { type: "cash", x: cx, y: 0, z: cz - 22.5 + 1.5 }, { type: "armor", x: cx, y: 0, z: cz + 4 }, { type: "ammo", x: cx - 9, y: 0, z: cz + 10 });
  gate(b, k, "frost", cx, cz + 36.5, 10, 2.6, 9);
};

/* ================================== Zero-G Rift ================================== */

const genZeroG: GenFn = (b, k) => {
  const { cx, cz } = ZN.zerog;
  const P = b.plain,
    N = b.neon,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x1a1224);
  N.box(3.6, 0.05, 70, cx, 0.08, cz, 0x7a2fe0);
  for (let i = 0; i < 12; i++) N.box(rr(rnd, 0.3, 0.8), 0.05, rr(rnd, 4, 12), cx + rr(rnd, -20, 20), 0.09, cz + rr(rnd, -32, 32), 0x9b5cff, rnd() * 3);
  const rm = new THREE.MeshStandardMaterial({ color: 0x7a3aff, emissive: 0x7a3aff, emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 });
  const rg = new THREE.TorusGeometry(12, 1.0, 12, 44);
  const dg = new THREE.CircleGeometry(11, 40);
  b.geos.push(rg, dg);
  const portal = new THREE.Group();
  portal.position.set(cx, 24, cz);
  const ring = new THREE.Mesh(rg, rm);
  const disc = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ color: 0x9a5cff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  portal.add(ring, disc);
  b.extra.push(portal);
  // floating rocks, debris and cars
  const groups: THREE.Mesh[] = [];
  for (let gi = 0; gi < 3; gi++) {
    const l: L = [];
    for (let i = 0; i < 8; i++) lico(l, rr(rnd, 1, 3.4), rr(rnd, -32, 32), rr(rnd, 4, 34), rr(rnd, -32, 32), pick(rnd, [0x3a3446, 0x4a4058, 0x2c2838]), 0.8);
    groups.push(mesh(b, l, k.mats.plain, true));
  }
  const dl: L = [];
  for (let i = 0; i < 26; i++) {
    const x = rr(rnd, -30, 30),
      y = rr(rnd, 3, 30),
      z = rr(rnd, -30, 30);
    if (i % 3 === 0) lb(dl, 2.2, 1.6, 1.6, x, y, z, pick(rnd, [0xb5362d, 0x2b5ea8, 0xd49a1a]), rnd() * 6, rnd() * 6, rnd() * 6);
    else if (i % 3 === 1) lb(dl, 0.3, 0.3, rr(rnd, 3, 7), x, y, z, 0x6a6a72, rnd() * 6, rnd() * 6, rnd() * 6);
    else lb(dl, 1, 1, 1, x, y, z, 0x8a7a5a, rnd() * 6, rnd() * 6, rnd() * 6);
  }
  const debris = mesh(b, dl, k.mats.plain, true);
  const cars: THREE.Group[] = [];
  (["sedan", "suv", "sports", "taxi"] as const).forEach((kind, i) => {
    const m = createCarModel(kind, [0xc1121c, 0x1d3f8a, 0xf0b400, 0x2c6e49][i]);
    m.group.position.set(cx + rr(rnd, -22, 22), rr(rnd, 6, 22), cz + rr(rnd, -22, 22));
    b.extra.push(m.group);
    cars.push(m.group);
  });
  b.anims.push((t) => {
    portal.rotation.y = t * 0.4;
    portal.rotation.x = 0.35 + Math.sin(t * 0.3) * 0.1;
    disc.rotation.z = t * 1.2;
    groups.forEach((g, i) => {
      g.position.y = Math.sin(t * 0.5 + i * 2) * 1.6;
      g.rotation.y = t * 0.04 * (i % 2 ? 1 : -1);
    });
    debris.rotation.y = t * 0.05;
    debris.position.y = Math.sin(t * 0.4) * 1.2;
    cars.forEach((c, i) => {
      c.rotation.x = t * (0.22 + i * 0.05);
      c.rotation.z = t * (0.17 + i * 0.04);
      c.position.y += Math.sin(t * 0.6 + i) * 0.004;
    });
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    P.cyl(0.2, 6, cx + Math.cos(a) * 36, 0, cz + Math.sin(a) * 36, 0x3a3446);
    N.ico(0.6, cx + Math.cos(a) * 36, 6.4, cz + Math.sin(a) * 36, 0xb36bff, 1);
  }
  b.bonus.push({ type: "cash", x: cx + 6, y: 3, z: cz + 6 }, { type: "cash", x: cx - 8, y: 8, z: cz - 4 }, { type: "cash", x: cx, y: 14, z: cz - 10 }, { type: "armor", x: cx + 14, y: 5, z: cz + 12 });
  gate(b, k, "zerog", cx, cz + 36, 14, 3.2, 10);
};

/* ================================ Automaton Foundry ================================ */

let _crate: THREE.MeshStandardMaterial[] | null = null;
const crateMats = () => (_crate ??= [0xd9822b, 0x7a8590, 0x3a6ea5].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.3 })));

const genFoundry: GenFn = (b, k) => {
  const { cx, cz } = ZN.foundry;
  const P = b.plain,
    N = b.neon,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x2a2a2e);
  for (let x = -36; x <= 36; x += 6) P.box(0.1, 0.02, 74, cx + x, 0.07, cz, 0x1a1a1e);
  P.box(68, 0.6, 0.8, cx, 0, cz - 8.4, 0x3a3a40);
  P.box(68, 0.6, 0.8, cx, 0, cz - 3.6, 0x3a3a40);
  b.lava.box(68, 0.1, 4, cx, 0.1, cz - 6, 0xff6a14);
  b.lava.box(68, 0.12, 1.2, cx, 0.12, cz - 6, 0xffd23a);
  P.box(6, 0.5, 6, cx, 0, cz - 6, 0x5a5a62);
  k.walkBox(b, cx - 3, cx + 3, cz - 9, cz - 3, 0.5);
  P.box(10, 8, 10, cx - 31, 0, cz - 12, 0x4a3a32);
  b.lava.box(6, 0.6, 0.2, cx - 31, 3, cz - 6.9, 0xff8a20);
  k.addCollider(b, cx - 36, cz - 17, cx - 26, cz - 7, 8);
  // sheds + conveyors
  for (let x = -30; x <= 30; x += 12) for (const z of [0, 18]) {
    P.cyl(0.5, 9, cx + x, 0, cz + z, 0x4a4a52, true);
    k.addCollider(b, cx + x - 0.5, cz + z - 0.5, cx + x + 0.5, cz + z + 0.5, 9);
  }
  P.box(64, 0.6, 24, cx, 9, cz + 9, 0x3a3a40);
  for (let x = -30; x <= 30; x += 6) P.box(0.5, 0.8, 24, cx + x, 8.6, cz + 9, 0x2a2a30);
  const belts = [3, 9, 15];
  const crates: { m: THREE.Mesh; z: number; dir: number; off: number }[] = [];
  const cg = new THREE.Group();
  for (const z of belts) {
    P.box(60, 0.9, 2.4, cx, 0, cz + z, 0x1a1a1c);
    for (const s of [-1, 1]) P.box(60, 1.15, 0.2, cx, 0, cz + z + s * 1.3, 0x6a6a72);
    k.addCollider(b, cx - 30, cz + z - 1.3, cx + 30, cz + z + 1.3, 0.9);
    for (let i = 0; i < 6; i++) {
      const bm = new THREE.Mesh(BOX, pick(rnd, crateMats()));
      bm.scale.set(rr(rnd, 0.9, 1.5), rr(rnd, 0.7, 1.2), rr(rnd, 0.8, 1.2));
      bm.castShadow = true;
      cg.add(bm);
      crates.push({ m: bm, z: cz + z, dir: z === 9 ? -1 : 1, off: i * 10 + rr(rnd, 0, 3) });
    }
  }
  b.extra.push(cg);
  // robot arms between the belts
  const arms: { g: THREE.Group; up: THREE.Object3D; fo: THREE.Object3D; ph: number }[] = [];
  for (const [dx, dz] of [[-18, 6], [0, 6], [18, 6], [-9, 12], [9, 12]] as [number, number][]) {
    const bl: L = [];
    lc(bl, 1.2, 1.2, 0, 0, 0, 0x555a62);
    const base = mesh(b, bl, k.mats.plain, true, false);
    const ul: L = [];
    lb(ul, 0.7, 3.2, 0.7, 0, 0, 0, 0xd9822b);
    lico(ul, 0.5, 0, 3.3, 0, 0x555a62, 1);
    const up = mesh(b, ul, k.mats.plain, true, false);
    const fl: L = [];
    lb(fl, 0.55, 2.8, 0.55, 0, 0, 0, 0xd9822b);
    lb(fl, 0.9, 0.3, 0.3, 0, 2.8, 0, 0x2a2a2e);
    const fo = mesh(b, fl, k.mats.plain, true, false);
    up.position.y = 1.2;
    fo.position.y = 3.3;
    up.add(fo);
    const g = new THREE.Group();
    g.position.set(cx + dx, 0, cz + dz);
    g.add(base, up);
    b.extra.push(g);
    arms.push({ g, up, fo, ph: dx * 0.2 });
  }
  b.anims.push((t) => {
    for (const c of crates) {
      const x = ((t * 1.6 * c.dir + c.off) % 56 + 56) % 56 - 28;
      c.m.position.set(cx + x, 0.9 + c.m.scale.y / 2, c.z);
    }
    for (const a of arms) {
      a.g.rotation.y = Math.sin(t * 0.7 + a.ph) * 1.2;
      a.up.rotation.x = 0.5 + Math.sin(t * 1.1 + a.ph) * 0.5;
      a.fo.rotation.x = -0.6 + Math.sin(t * 1.7 + a.ph) * 0.6;
    }
  });
  for (const e of EMITTERS.filter((e) => e.zone === "foundry")) {
    P.cyl(2.2, 30, e.x, 0, e.z, 0x4a3a32, true);
    N.cyl(2.0, 0.4, e.x, 30, e.z, 0xff6a14, true);
    k.addCollider(b, e.x - 2.2, e.z - 2.2, e.x + 2.2, e.z + 2.2, 30);
  }
  for (const [dx, dz] of [[26, 30], [16, 32]] as [number, number][]) {
    P.cyl(5, 12, cx + dx, 0, cz + dz, 0x7a7a82, true);
    k.addCollider(b, cx + dx - 5, cz + dz - 5, cx + dx + 5, cz + dz + 5, 12);
  }
  const wh = k.addVolume(b, cx + 26, cz - 26, 20, 16, 0, 3, "concrete", 0x9a8a7a, false);
  k.roofClutter(b, wh.x0, wh.x1, wh.z0, wh.z1, wh.top, false);
  b.bonus.push({ type: "cash", x: cx - 26, y: 0, z: cz + 6 }, { type: "armor", x: cx + 26, y: 0, z: cz + 6 }, { type: "ammo", x: cx, y: 0, z: cz + 28 }, { type: "health", x: cx + 8, y: 0.5, z: cz - 6 });
  gate(b, k, "foundry", cx, cz + 36, 16, 3.5, 10);
};

/* ================================== Crimson Gorge ================================== */

const genGorge: GenFn = (b, k) => {
  const { cx, cz } = ZN.gorge;
  const P = b.plain,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x6a3a2a);
  const REDS = [0x9a3b2a, 0x7d2f22, 0xb04a32, 0x8a3626];
  for (let zc = -36; zc <= 36; zc += 6) {
    const z0 = Math.max(cz + zc - 3, cz - U),
      z1 = Math.min(cz + zc + 3, cz + U);
    if (z1 - z0 < 0.5) continue;
    const px = gorgeX(cz + zc);
    for (const side of [-1, 1]) {
      const h = 28 + Math.abs(Math.sin(zc * 0.7 + side)) * 18;
      const x0 = side < 0 ? cx - U : px + 7,
        x1 = side < 0 ? px - 7 : cx + U;
      if (x1 - x0 < 2) continue;
      P.box(x1 - x0, h, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, pick(rnd, REDS));
      k.addCollider(b, x0, z0, x1, z1, h + 1);
      const fx = side < 0 ? x1 : x0;
      for (const hh of [5, 11, 17, 23]) P.box(0.6, 0.5, z1 - z0 + 0.04, fx - side * 0.25, hh, (z0 + z1) / 2, 0x5a2218);
    }
  }
  for (const s of SENTRIES.filter((s) => s.zone === "gorge" && s.y > 0)) {
    const side = s.x > gorgeX(s.z) ? 1 : -1;
    const lx = gorgeX(s.z) + side * 5.9;
    P.box(2.6, 0.8, 5, lx, s.y - 0.8, s.z, 0x8a3a28);
    k.walkBox(b, lx - 1.3, lx + 1.3, s.z - 2.5, s.z + 2.5, s.y);
  }
  for (const s of SENTRIES.filter((s) => s.zone === "gorge" && s.y === 0)) {
    P.box(3, 1, 1, s.x, 0, s.z - 1.2, 0xb9a878);
    k.addCollider(b, s.x - 1.5, s.z - 1.7, s.x + 1.5, s.z - 0.7, 1.2);
  }
  for (let i = 0; i < 12; i++) {
    const z = cz + rr(rnd, -32, 32);
    const x = gorgeX(z) + rr(rnd, -4.5, 4.5);
    const r = rr(rnd, 0.9, 1.7);
    P.ico(r, x, r * 0.6, z, pick(rnd, [0x7d2f22, 0x5a2218]), 0.8);
    k.addCollider(b, x - r * 0.7, z - r * 0.7, x + r * 0.7, z + r * 0.7, r);
  }
  const wz = cz + 9;
  P.box(3.2, 1.3, 6, gorgeX(wz) - 2.5, 0.2, wz, 0x2a2a28);
  P.box(2.2, 0.9, 2.6, gorgeX(wz) - 2.5, 1.5, wz - 0.4, 0x3a3a38);
  P.box(0.3, 0.3, 4, gorgeX(wz) - 2.5, 1.9, wz + 2.6, 0x2a2a28, 0.3);
  k.addCollider(b, gorgeX(wz) - 4.2, wz - 3, gorgeX(wz) - 0.8, wz + 3, 2.3);
  b.bonus.push({ type: "cash", x: gorgeX(cz) + 2, y: 0, z: cz }, { type: "ammo", x: gorgeX(cz - 24), y: 0, z: cz - 24 }, { type: "armor", x: gorgeX(cz + 20), y: 0, z: cz + 20 }, { type: "health", x: gorgeX(cz - 12), y: 0, z: cz - 12 });
  gate(b, k, "gorge", gorgeX(cz + 36), cz + 35.5, 10, 3, 14);
};

/* ================================== Shadow Market ================================== */

let _mkt: THREE.MeshBasicMaterial | null = null;
const mktMat = () => (_mkt ??= new THREE.MeshBasicMaterial({ vertexColors: true }));

const genMarket: GenFn = (b, k) => {
  const { cx, cz } = ZN.market;
  const P = b.plain,
    N = b.neon,
    rnd = b.rnd;
  P.box(74.8, 0.06, 74.8, cx, 0, cz, 0x1a1220);
  const T = 1.2,
    WH = 9;
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    P.box(x1 - x0, WH, z1 - z0, cx + (x0 + x1) / 2, 0, cz + (z0 + z1) / 2, 0x241a2e);
    k.addCollider(b, cx + x0, cz + z0, cx + x1, cz + z1, WH + 0.4);
  };
  wall(-34, 34, -34, -32.8);
  wall(-34, -32.8, -32.8, -26);
  wall(-34, -32.8, -20, -12);
  wall(32.8, 34, -32.8, -26);
  wall(32.8, 34, -20, -12);
  wall(-34, -4, -13.2, -12);
  wall(4, 34, -13.2, -12);
  P.box(69.6, 1, 24, cx, WH, cz - 23, 0x14101a);
  P.box(8, 3, T, cx, WH - 3, cz - 12.6, 0x241a2e);
  k.addSignMesh(b, "market", 12, 2.8, cx, 6.3, cz - 11.9, 0);
  const AW = [0xc0302a, 0x6a2fa0, 0x1f7a7a, 0xd9822b, 0x2a4a9a];
  for (let i = 0; i < 10; i++) {
    const x = cx - 28 + i * 6.2;
    for (const [z, face] of [[cz - 31.4, 1], [cz - 14.2, -1]] as [number, number][]) {
      P.box(3.2, 1, 1.4, x, 0, z + face * 0.9, 0x3a2a30);
      P.box(3.5, 0.2, 2.4, x, 2.8, z + face * 1.2, AW[(i + (face > 0 ? 0 : 2)) % 5]);
      for (const s of [-1, 1]) P.box(0.12, 2.8, 0.12, x + s * 1.6, 0, z + face * 2.2, 0x2a2024);
      N.ico(0.3, x, 2.4, z + face * 1.2, pick(rnd, [0xff9a3a, 0xff5ac8, 0x4ae0d8]), 1);
      N.box(0.9, 0.4, 0.5, x, 1.1, z + face * 0.6, pick(rnd, [0xffd23a, 0x9b5cff, 0x3dff8a]));
      k.addCollider(b, x - 1.6, z + face * 0.9 - 0.7, x + 1.6, z + face * 0.9 + 0.7, 1.1);
    }
  }
  for (let i = 0; i < 26; i++) N.ico(0.28, cx - 31 + (i % 13) * 5, 6.2 + (i > 12 ? 0.6 : 0), cz - 27 + Math.floor(i / 13) * 8, pick(rnd, [0xff9a3a, 0xff5ac8, 0x4ae0d8, 0xffd23a]), 1);
  // open-air night plaza: closed shutters by day, lanterns light up after dark
  const lanternL: L = [];
  const shutL: L = [];
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * 0.18 + (i / 7) * Math.PI * 0.64;
    const x = cx + Math.cos(a) * 24 * (i % 2 ? 1.1 : 0.95),
      z = cz + 8 + Math.sin(a) * 20;
    P.box(3.4, 1.1, 1.6, x, 0, z, 0x3a2a30, -a + Math.PI / 2);
    P.box(3.8, 0.2, 2.6, x, 2.9, z, AW[i % 5], -a + Math.PI / 2);
    k.addCollider(b, x - 1.8, z - 1.8, x + 1.8, z + 1.8, 1.2);
    lico(lanternL, 0.34, x, 2.3, z, pick(rnd, [0xff9a3a, 0xff5ac8, 0x4ae0d8, 0xffd23a]), 1);
    lico(lanternL, 0.24, x + 1.3, 3.4, z + 0.4, pick(rnd, [0xff9a3a, 0xff5ac8]), 1);
    lb(shutL, 3.4, 2.5, 0.12, x, -2.6, z + 0.9, 0x1a1418, -a + Math.PI / 2);
  }
  const lm = mesh(b, lanternL, mktMat(), false);
  const sm = mesh(b, shutL, k.mats.plain, true, false);
  const sg = new THREE.Group();
  sg.position.y = 2.6;
  sg.add(sm);
  b.extra.push(sg);
  void lm;
  b.anims.push(() => {
    const n = smoothstep(0.3, 0.7, ZS.night);
    mktMat().color.setScalar(0.1 + 0.9 * n);
    sg.scale.y = 1 - 0.96 * n;
  });
  b.bonus.push({ type: "cash", x: cx, y: 0, z: cz - 23 }, { type: "cash", x: cx - 20, y: 0, z: cz - 22 }, { type: "armor", x: cx + 20, y: 0, z: cz - 22 }, { type: "health", x: cx, y: 0, z: cz + 14 });
  gate(b, k, "market", cx, cz + 36, 16, 3.6, 10);
};

/* ================================== Frontier Span ================================== */

const genSpan: GenFn = (b, k, bi) => {
  const { cz, XM, XM2, X1, X0, rise, n, deckY } = SPAN;
  const P = b.plain,
    rnd = b.rnd;
  const mid = bi === SPAN.bi0 + 1;
  const ZH = 40;
  P.box(74.8, 0.06, 74.8, bi * 100 + 50, 0, cz, 0x6a5a48);
  const ROCK = [0x6b6158, 0x7a6e60, 0x5c554d];
  if (bi === SPAN.bi0) {
    for (let i = 0; i < n; i++) {
      const x0 = X0 + i,
        h = (i + 1) * rise;
      P.box(XM - x0, h, 2 * ZH, (x0 + XM) / 2, 0, cz, i % 5 === 4 ? 0x58614a : ROCK[i % 3]);
      k.walkBox(b, x0, XM, cz - ZH, cz + ZH, h, i === 0);
    }
    for (let i = 0; i < 9; i++) P.ico(rr(rnd, 1.5, 3.5), X0 + rr(rnd, -4, 14), 1.2, cz + rr(rnd, -ZH + 4, ZH - 4), 0x5c554d, 0.7);
    for (let z = -30; z <= 30; z += 15) {
      P.cyl(0.1, 6, 232, 0, cz + z, 0x3a3a3a);
      b.neon.box(0.6, 0.4, 0.6, 232, 5.9, cz + z, 0xffa040);
    }
  }
  if (bi === SPAN.bi1) {
    for (let i = 0; i < n; i++) {
      const x1 = X1 - i,
        h = (i + 1) * rise;
      P.box(x1 - XM2, h, 2 * ZH, (XM2 + x1) / 2, 0, cz, i % 5 === 4 ? 0x58614a : ROCK[i % 3]);
      k.walkBox(b, XM2, x1, cz - ZH, cz + ZH, h, i === 0);
    }
    for (let i = 0; i < 9; i++) P.ico(rr(rnd, 1.5, 3.5), X1 + rr(rnd, -14, 4), 1.2, cz + rr(rnd, -ZH + 4, ZH - 4), 0x5c554d, 0.7);
  }
  if (mid) {
    const x = SPAN.cx,
      L = XM2 - XM;
    plane(b, L, 2 * U, x, 0.3, cz, k.mats.water);
    for (const s of [-1, 1]) {
      P.box(L, 22, 3, x, 0, cz + s * 38.9, 0x6a5a4a);
      k.addCollider(b, XM, cz + s * 38.9 - 1.5, XM2, cz + s * 38.9 + 1.5, 22);
    }
    P.box(L, 0.8, 14, x, deckY - 0.8, cz, 0x6a6258);
    for (let t = 313; t < 387; t += 6) P.box(2.6, 0.03, 0.25, t + 1.3, deckY + 0.01, cz, 0xe8d8a0);
    k.walkBox(b, XM, XM2, cz - 7, cz + 7, deckY);
    for (const s of [-1, 1]) {
      P.box(L, 1.5, 0.4, x, deckY, cz + s * 7, 0x8a8478);
      k.addCollider(b, XM, cz + s * 7 - 0.2, XM2, cz + s * 7 + 0.2, deckY + 1.5);
      for (const sx of [XM, XM2]) {
        P.box(0.4, 1.5, 33, sx + (sx === XM ? 0.2 : -0.2), deckY, cz + s * 23.5, 0x8a8478);
        k.addCollider(b, sx - 0.2, cz + s * 7, sx + 0.2, cz + s * 40, deckY + 1.5);
      }
    }
    for (let t = 322; t < 380; t += 14) for (const s of [-1, 1]) P.box(1.8, 1.4, 14, t, deckY - 2.2, cz + s * 0, 0x5a554c);
    P.box(4, deckY - 0.8, 10, x, 0, cz, 0x6a6258);
    k.addCollider(b, x - 2, cz - 5, x + 2, cz + 5, deckY);
    // suspension towers and cables
    for (const tx of [330, 370]) {
      for (const s of [-1, 1]) {
        P.box(2, 72, 2, tx, 0, cz + s * 9.5, 0x8a8478);
        k.addCollider(b, tx - 1, cz + s * 9.5 - 1, tx + 1, cz + s * 9.5 + 1, 72.5);
      }
      for (const y of [36, 62]) P.box(2, 1.6, 21, tx, y, cz, 0x8a8478);
      P.box(2.6, 1, 21, tx, 72, cz, 0x7a746c);
    }
    const cable = (sd: number) => {
      const pts: [number, number][] = [];
      for (let t = 0; t <= 1.001; t += 0.12) pts.push([XM + (330 - XM) * t, deckY + 1.6 + (70 - deckY - 1.6) * (2 * t - t * t)]);
      for (let xx = 330; xx <= 370.01; xx += 2.5) pts.push([xx, 36 + 34 * ((xx - 350) / 20) ** 2]);
      for (let t = 0.12; t <= 1.001; t += 0.12) pts.push([370 + (XM2 - 370) * t, 70 - (70 - deckY - 1.6) * (2 * t - t * t)]);
      const z = cz + sd * 8.6;
      for (let i = 0; i < pts.length - 1; i++) b.plain.geos.push(k.strutGeo(pts[i][0], pts[i][1], z, pts[i + 1][0], pts[i + 1][1], z, 0.26, 0xb8b0a0));
      for (let xx = 336; xx <= 364; xx += 4) b.plain.geos.push(k.strutGeo(xx, 36 + 34 * ((xx - 350) / 20) ** 2, z, xx, deckY + 0.2, z, 0.07, 0x9a9488));
      for (let xx = 318; xx <= 326; xx += 4) {
        const t = (xx - XM) / (330 - XM);
        b.plain.geos.push(k.strutGeo(xx, deckY + 1.6 + (70 - deckY - 1.6) * (2 * t - t * t), z, xx, deckY + 0.2, z, 0.07, 0x9a9488));
      }
    };
    cable(-1);
    cable(1);
    // welcome arch across the deck
    for (const s of [-1, 1]) {
      P.box(1.2, 10, 1.2, 318, deckY, cz + s * 8.5, 0x4a443c);
      k.addCollider(b, 317.4, cz + s * 8.5 - 0.6, 318.6, cz + s * 8.5 + 0.6, deckY + 10);
    }
    P.box(0.8, 4.4, 17.5, 318, deckY + 7, cz, 0x2a2620);
    k.addSignMesh(b, "span", 14, 3.5, 317.5, deckY + 8.1, cz, -Math.PI / 2);
    k.addSignMesh(b, "span", 14, 3.5, 318.5, deckY + 8.1, cz, Math.PI / 2);
    for (let t = 324; t < 384; t += 12) {
      P.cyl(0.12, 6, t, deckY, cz + 6.4, 0x3a3a3a);
      b.neon.box(0.7, 0.4, 0.7, t, deckY + 5.9, cz + 6.4, 0xffd89a);
    }
    for (const [bx, bz] of [[345, 5], [355, -5]] as [number, number][]) {
      P.box(2.2, 0.15, 0.6, bx, deckY + 0.45, cz + bz, 0x6b4a2a);
      P.box(2.2, 0.5, 0.1, bx, deckY + 0.6, cz + bz - 0.3, 0x6b4a2a);
    }
    b.bonus.push({ type: "cash", x: SPAN.cx, y: deckY, z: cz }, { type: "health", x: 335, y: deckY, z: cz + 3 }, { type: "armor", x: 365, y: deckY, z: cz - 3 });
  }
};

export const GEN_B = { voidspire: genSpire, citadel: genCitadel, archive: genArchive, frost: genFrost, zerog: genZeroG, foundry: genFoundry, gorge: genGorge, market: genMarket, span: genSpan };
void BOX; void CYL; void CONE6; void ICO; void OCT; void lcone;
