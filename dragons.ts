import * as THREE from "three";
import type { Game } from "./Game";
import { part, mergeParts, vertexMat } from "./models";
import type { Target } from "./targets";
import { DRAGON, type Chunk } from "./world";
import { damageCar } from "./cars";
import { clamp, damp, wrapAngle } from "./util";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 6, 10);
const bx = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cone = (r: number, h: number, s = 6) => new THREE.ConeGeometry(r, h, s);
const sph = (r: number) => new THREE.SphereGeometry(r, 12, 10);

function bone(a: THREE.Vector3, b: THREE.Vector3, r: number, color: number) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r * 0.6, r, len, 6);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1)));
  return part(g, color);
}

interface Scheme {
  body: number;
  dark: number;
  belly: number;
  membrane: number;
}
const SCHEMES: Scheme[] = [
  { body: 0x8a1c1c, dark: 0x3d0b0b, belly: 0xd6a85c, membrane: 0x5c1212 },
  { body: 0x1f5f3a, dark: 0x0b2a18, belly: 0xc9c27a, membrane: 0x164a2c },
  { body: 0x2c3e7a, dark: 0x0f1735, belly: 0xb8c4e0, membrane: 0x1d2a5c },
  { body: 0x5a3a8a, dark: 0x1e1236, belly: 0xd0b8e8, membrane: 0x3c2466 },
];

const membraneMats = new Map<number, THREE.MeshStandardMaterial>();
function membraneMat(c: number) {
  if (!membraneMats.has(c)) membraneMats.set(c, new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.85, metalness: 0.05 }));
  return membraneMats.get(c)!;
}

function makeWing(s: Scheme) {
  const mat = vertexMat();
  const g = new THREE.Group();
  const S = V(0, 0, 0),
    E = V(1.5, 0.8, -0.3),
    W = V(3.0, 0.4, 0.3),
    F1 = V(4.7, -0.3, -0.2),
    F2 = V(4.2, -0.4, -1.9),
    F3 = V(2.9, -0.4, -3.1),
    B = V(0.5, -0.2, -2.2);
  const bones = [bone(S, E, 0.15, s.dark), bone(E, W, 0.12, s.dark), bone(W, F1, 0.065, s.dark), bone(W, F2, 0.065, s.dark), bone(W, F3, 0.065, s.dark), part(sph(0.2), s.dark, 0, 0, 0), part(cone(0.08, 0.35, 4), 0xe8dcc0, 3.0, 0.5, 0.55)];
  const bm = new THREE.Mesh(mergeParts(bones), mat);
  bm.castShadow = true;
  g.add(bm);
  const pts = [W, F1, F2, W, F2, F3, W, F3, B, W, B, S, W, S, E];
  const arr = new Float32Array(pts.length * 3);
  pts.forEach((p, i) => {
    arr[i * 3] = p.x;
    arr[i * 3 + 1] = p.y;
    arr[i * 3 + 2] = p.z;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, membraneMat(s.membrane)));
  return g;
}

interface Rig {
  group: THREE.Group;
  root: THREE.Group;
  neck: THREE.Group[];
  head: THREE.Group;
  jaw: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  legs: THREE.Group[];
  tail: THREE.Group[];
}

function makeDragon(s: Scheme): Rig {
  const mat = vertexMat();
  const group = new THREE.Group();
  group.rotation.order = "YXZ";
  const root = new THREE.Group();
  group.add(root);
  const add = (parent: THREE.Object3D, parts: THREE.BufferGeometry[], cast = true) => {
    const m = new THREE.Mesh(mergeParts(parts), mat);
    m.castShadow = cast;
    parent.add(m);
    return m;
  };
  // torso + back spikes
  const torso = [part(cap(0.95, 2.2), s.body, 0, 0, 0, Math.PI / 2), part(cap(0.75, 2.0), s.belly, 0, -0.38, 0.1, Math.PI / 2), part(sph(0.95), s.body, 0, 0.05, -1.75), part(sph(0.9), s.body, 0, 0.1, 1.55)];
  for (let i = 0; i < 8; i++) torso.push(part(cone(0.13, 0.55, 5), s.dark, 0, 1.0, 1.9 - i * 0.55));
  add(root, torso);

  // neck
  const neck: THREE.Group[] = [];
  let parent: THREE.Object3D = root;
  const nr = [0.52, 0.46, 0.41, 0.36];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.position.set(0, i === 0 ? 0.35 : 0, i === 0 ? 1.8 : 0.55);
    g.rotation.x = -0.1;
    add(g, [part(cap(nr[i], 0.45), s.body, 0, 0, 0.28, Math.PI / 2), part(cap(nr[i] * 0.7, 0.4), s.belly, 0, -nr[i] * 0.5, 0.3, Math.PI / 2), part(cone(0.1, 0.4, 5), s.dark, 0, nr[i] + 0.05, 0.25)]);
    parent.add(g);
    neck.push(g);
    parent = g;
  }
  // head + jaw
  const head = new THREE.Group();
  head.position.set(0, 0.05, 0.8);
  head.rotation.x = 0.42;
  parent.add(head);
  const hp = [
    part(bx(0.8, 0.64, 0.92), s.body, 0, 0.05, 0.2),
    part(bx(0.52, 0.34, 0.98), s.body, 0, -0.05, 0.95),
    part(bx(0.46, 0.2, 0.7), s.belly, 0, -0.18, 0.88),
    part(bx(0.07, 0.07, 0.06), s.dark, 0.14, 0.05, 1.45),
    part(bx(0.07, 0.07, 0.06), s.dark, -0.14, 0.05, 1.45),
    part(bx(0.34, 0.08, 0.34), s.dark, 0.28, 0.3, 0.45),
    part(bx(0.34, 0.08, 0.34), s.dark, -0.28, 0.3, 0.45),
  ];
  for (const sd of [-1, 1]) {
    hp.push(part(cone(0.11, 0.95, 5), 0xe8dcc0, sd * 0.3, 0.42, -0.1, -1.1));
    hp.push(part(cone(0.07, 0.45, 4), s.dark, sd * 0.45, -0.05, 0.1, 0, 0, sd * -1.5));
    hp.push(part(sph(0.1), 0xffcc22, sd * 0.33, 0.2, 0.52));
    hp.push(part(sph(0.05), 0x220000, sd * 0.37, 0.2, 0.6));
  }
  for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) hp.push(part(cone(0.03, 0.14, 4), 0xf4f0e0, sd * 0.2, -0.24, 0.58 + i * 0.17, Math.PI));
  add(head, hp);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.22, 0.32);
  head.add(jaw);
  const jp = [part(bx(0.42, 0.12, 0.95), s.dark, 0, -0.04, 0.55)];
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) jp.push(part(cone(0.03, 0.12, 4), 0xf4f0e0, sd * 0.17, 0.05, 0.3 + i * 0.2));
  add(jaw, jp);

  // wings
  const wingL = makeWing(s);
  wingL.position.set(0.55, 0.85, 0.6);
  root.add(wingL);
  const wingR = makeWing(s);
  wingR.scale.x = -1;
  wingR.position.set(-0.55, 0.85, 0.6);
  root.add(wingR);

  // legs
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[0.82, 1.05], [-0.82, 1.05], [0.82, -1.25], [-0.82, -1.25]]) {
    const g = new THREE.Group();
    g.position.set(x, -0.35, z);
    const lp = [part(cap(0.3, 0.45), s.body, 0, -0.35, 0), part(cap(0.2, 0.5), s.body, 0, -0.95, 0.14, 0.35), part(bx(0.36, 0.12, 0.55), s.dark, 0, -1.4, 0.34)];
    for (const c of [-0.12, 0, 0.12]) lp.push(part(cone(0.05, 0.28, 4), 0xe8dcc0, c, -1.4, 0.7, Math.PI / 2));
    add(g, lp);
    root.add(g);
    legs.push(g);
  }
  // tail
  const tail: THREE.Group[] = [];
  let tp: THREE.Object3D = root;
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group();
    g.position.set(0, i === 0 ? 0.05 : 0, i === 0 ? -2.45 : -0.8);
    const r = 0.62 * Math.pow(0.78, i);
    const parts = [part(cap(r, 0.7), s.body, 0, 0, -0.45, Math.PI / 2), part(cone(r * 0.35, r * 1.1, 4), s.dark, 0, r + 0.05, -0.4)];
    if (i === 4) parts.push(part(cone(0.3, 1.1, 4), s.dark, 0, 0, -1.2, -Math.PI / 2));
    add(g, parts);
    tp.add(g);
    tail.push(g);
    tp = g;
  }
  return { group, root, neck, head, jaw, wingL, wingR, legs, tail };
}

/* ================================ dragon ================================ */

export class Dragon implements Target {
  type = "dragon" as const;
  shape: "box" | "sph" | "cyl" = "box";
  r = 1.7;
  hl = 4.6;
  h = 4.2;
  heading = 0;
  x = 0;
  y = 0.3;
  z = 0;
  alive = true;
  health = 900;
  flying: boolean;
  rig: Rig;
  scale: number;
  alt: number;
  state: "idle" | "dead" = "idle";
  aggro = false;
  home: [number, number];
  orbit = Math.random() * 6.28;
  orbitR = 30 + Math.random() * 14;
  breathT = 0;
  breathCd = 2 + Math.random() * 3;
  biteCd = 1;
  roarT = 0;
  headYaw = 0;
  aimP = 0;
  phase = Math.random() * 6;
  vy = 0;
  deadT = 0;
  pitch = 0;
  roll = 0;
  walkV = 0;
  key = "";

  constructor(flying: boolean, scheme: Scheme, home: [number, number]) {
    this.flying = flying;
    this.rig = makeDragon(scheme);
    this.scale = flying ? 1.7 : 1.45;
    this.rig.group.scale.setScalar(this.scale);
    this.home = home;
    this.alt = flying ? 30 : 1.7 * this.scale;
    this.x = home[0];
    this.z = home[1];
  }

  hurt(game: Game, dmg: number, byPlayer: boolean, _head: boolean, _dx: number, _dz: number) {
    if (!this.alive) return;
    this.health -= dmg * 0.45;
    this.aggro = true;
    if (this.roarT <= 0) {
      this.roarT = 3;
      game.sfxAt("dragonroar", this.x, this.z, 1);
    }
    if (this.health <= 0) {
      this.alive = false;
      this.state = "dead";
      this.deadT = 0;
      this.breathT = 0;
      this.vy = 0;
      if (byPlayer) {
        game.player.money += 3000;
        game.notify("DRAGON SLAIN!  +$3,000");
      }
      game.sfxAt("dragonroar", this.x, this.z, 1);
    }
  }
}

const _m = new THREE.Vector3();
const _f = new THREE.Vector3();

export class Dragons {
  group = new THREE.Group();
  list: Dragon[] = [];

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  targets(out: Target[]) {
    for (const d of this.list) if (d.alive) out.push(d);
  }

  onChunk(_game: Game, c: Chunk) {
    if (c.district !== "dragon") return;
    const key = c.bi + "," + c.bj;
    const { cx, cz } = DRAGON;
    const defs: [boolean, number, [number, number], number][] = [
      [false, 0, [cx + 1, cz + 8], Math.PI * 0.9],
      [false, 1, [cx - 16, cz + 2], Math.PI * 0.4],
      [true, 2, [cx, cz], 0],
      [true, 3, [cx, cz], 3.1],
    ];
    for (const [fly, si, home, ang] of defs) {
      const d = new Dragon(fly, SCHEMES[si], home);
      d.key = key;
      d.heading = ang;
      d.orbit = ang;
      if (fly) {
        d.x = cx + Math.cos(ang) * d.orbitR;
        d.z = cz + Math.sin(ang) * d.orbitR;
      }
      this.list.push(d);
      this.group.add(d.rig.group);
    }
  }

  removeChunk(key: string) {
    for (const d of [...this.list]) {
      if (d.key !== key) continue;
      this.group.remove(d.rig.group);
      d.rig.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && !(m.material as THREE.Material & { side?: number }).side) m.geometry.dispose();
      });
      this.list.splice(this.list.indexOf(d), 1);
    }
  }

  update(game: Game, dt: number) {
    for (const d of this.list) this.upd(game, d, dt);
  }

  private upd(game: Game, d: Dragon, dt: number) {
    const g = d.rig.group;
    const dFocus = Math.hypot(d.x - game.focus.x, d.z - game.focus.z);
    g.visible = dFocus < 430;
    d.roarT -= dt;
    const t = game.time;
    if (d.state === "dead") {
      d.deadT += dt;
      if (d.flying && d.alt > 1.7) {
        d.vy -= 24 * dt;
        d.alt += d.vy * dt;
        d.heading += 1.2 * dt;
        d.pitch = Math.min(1.1, d.pitch + dt * 1.2);
        if (Math.random() < dt * 40) game.fx.fire(d.x, d.alt, d.z, 1.2);
        if (d.alt <= 1.7) {
          d.alt = 1.7;
          game.explode(d.x, 1, d.z, 8, 80, false);
        }
      } else {
        d.alt = damp(d.alt, 1.5, 3, dt);
        d.roll = Math.min(1.45, d.roll + dt * 1.1);
        d.pitch = damp(d.pitch, 0, 3, dt);
        if (Math.random() < dt * 4) {
          game.fx.fire(d.x + (Math.random() - 0.5) * 3, 1.5, d.z + (Math.random() - 0.5) * 3, 0.9);
          game.fx.smoke(d.x, 2, d.z, 0.08, 1.4);
        }
      }
      d.rig.wingL.rotation.z = damp(d.rig.wingL.rotation.z, 0.25, 4, dt);
      d.rig.wingR.rotation.z = -d.rig.wingL.rotation.z;
      d.rig.jaw.rotation.x = 0.5;
      g.position.set(d.x, d.alt, d.z);
      g.rotation.set(d.pitch, d.heading, d.roll);
      d.y = d.alt - 1.5;
      d.h = 3;
      return;
    }
    if (dFocus > 460) return;

    const pp = game.playerPos();
    const py = game.playerY();
    const pl = game.player;
    const dxp = pp.x - d.x,
      dzp = pp.z - d.z;
    const dist = Math.hypot(dxp, dzp);
    const dHome = Math.hypot(pp.x - d.home[0], pp.z - d.home[1]);
    if (!d.aggro && dHome < (d.flying ? 80 : 55) && !pl.dead && !game.stealth()) {
      d.aggro = true;
      d.roarT = 3;
      game.sfxAt("dragonroar", d.x, d.z, 1);
      game.fx.shake = Math.max(game.fx.shake, 0.25 * clamp(1 - dist / 100, 0, 1));
    }
    if (d.aggro && (dHome > 200 || pl.dead)) d.aggro = false;
    d.breathCd -= dt;
    d.biteCd -= dt;
    d.phase += dt;
    const wantYaw = Math.atan2(dxp, dzp);
    let moving = 0;

    if (!d.flying) {
      // ------------- perched dragon -------------
      if (d.aggro) {
        d.heading += wrapAngle(wantYaw - d.heading) * Math.min(1, dt * (d.breathT > 0 ? 1.2 : 2.4));
        const leash = Math.hypot(d.x - d.home[0], d.z - d.home[1]);
        if (dist > 17 && d.breathT <= 0 && leash < 55) {
          moving = 4.5;
          d.x += Math.sin(d.heading) * moving * dt;
          d.z += Math.cos(d.heading) * moving * dt;
        }
        if (d.breathCd <= 0 && dist < 30 && Math.abs(wrapAngle(wantYaw - d.heading)) < 0.4 && d.breathT <= 0) this.startBreath(game, d, 1.9);
        if (dist < 7.5 && d.biteCd <= 0 && py < 7) {
          d.biteCd = 1.6;
          game.sfxAt("dragonroar", d.x, d.z, 0.6);
          game.hurtPlayer(22);
          game.fx.shake = Math.max(game.fx.shake, 0.4);
          if (pl.inCar) damageCar(game, pl.inCar, 40, false);
        }
      } else {
        d.heading += Math.sin(t * 0.3 + d.phase * 0.2) * 0.05 * dt;
        if (Math.random() < dt * 0.8) game.fx.smoke(d.x + Math.sin(d.heading) * 4.5, 3, d.z + Math.cos(d.heading) * 4.5, 0.25, 0.7);
      }
      d.alt = 1.7 * d.scale;
      d.pitch = damp(d.pitch, 0, 4, dt);
      d.shape = "box";
      d.r = 1.7;
      d.hl = 4.6;
      d.y = 0.3;
      d.h = 4.2;
      // solid body for the player on foot
      if (!pl.inCar && !pl.mount && !pl.flying && !pl.swing && pl.y < 3.5) {
        const fx = Math.sin(d.heading),
          fz = Math.cos(d.heading);
        for (const o of [-2.4, 0, 2.4]) {
          const cx = d.x + fx * o,
            cz = d.z + fz * o;
          const ddx = pl.x - cx,
            ddz = pl.z - cz;
          const dd = Math.hypot(ddx, ddz);
          if (dd < 2.1) {
            pl.x += (ddx / (dd || 1)) * (2.1 - dd);
            pl.z += (ddz / (dd || 1)) * (2.1 - dd);
          }
        }
      }
    } else {
      // ------------- flying dragon -------------
      d.orbit += dt * (d.aggro ? 0.55 : 0.28);
      let tx: number, tz: number, ty: number;
      if (d.aggro) {
        tx = pp.x + Math.cos(d.orbit) * 26;
        tz = pp.z + Math.sin(d.orbit) * 26;
        ty = 20 + Math.sin(t * 0.7 + d.phase) * 5;
      } else {
        tx = d.home[0] + Math.cos(d.orbit) * d.orbitR;
        tz = d.home[1] + Math.sin(d.orbit) * d.orbitR;
        ty = 30 + Math.sin(t * 0.4 + d.phase) * 4;
      }
      const ddx = tx - d.x,
        ddz = tz - d.z;
      const dd = Math.hypot(ddx, ddz) || 1;
      const sp = Math.min(d.aggro ? 22 : 14, dd * 0.9 + 4);
      moving = sp;
      const desiredYaw = d.breathT > 0 ? wantYaw : Math.atan2(ddx, ddz);
      d.heading += wrapAngle(desiredYaw - d.heading) * Math.min(1, dt * (d.breathT > 0 ? 3 : 1.6));
      const mv = d.breathT > 0 ? sp * 0.45 : sp;
      d.x += (ddx / dd) * mv * dt;
      d.z += (ddz / dd) * mv * dt;
      d.alt = damp(d.alt, ty, 1.0, dt);
      const turn = wrapAngle(desiredYaw - d.heading);
      d.roll = damp(d.roll, clamp(-turn * 0.9, -0.5, 0.5), 3, dt);
      d.pitch = damp(d.pitch, clamp((d.alt - ty) * 0.02, -0.25, 0.25), 3, dt);
      if (d.aggro && d.breathCd <= 0 && dist < 38 && Math.abs(wrapAngle(wantYaw - d.heading)) < 0.5 && d.breathT <= 0 && !pl.dead) this.startBreath(game, d, 1.7);
      d.shape = "sph";
      d.r = 3.7;
      d.y = d.alt - 3.7;
      d.h = 7.4;
    }

    // ------------- fire breath -------------
    let breathing = 0;
    if (d.breathT > 0) {
      d.breathT -= dt;
      breathing = 1;
      g.updateMatrixWorld(true);
      d.rig.head.localToWorld(_m.set(0, -0.05, 1.5));
      d.rig.head.localToWorld(_f.set(0, 0, 3.5));
      _f.sub(_m).normalize();
      const tx = pp.x - _m.x,
        ty = py - _m.y,
        tz = pp.z - _m.z;
      const tl = Math.hypot(tx, ty, tz) || 1;
      let dx = _f.x,
        dy = _f.y,
        dz = _f.z;
      const align = (_f.x * tx + _f.y * ty + _f.z * tz) / tl;
      if (d.aggro && align > 0.5) {
        dx = dx * 0.3 + (tx / tl) * 0.7;
        dy = dy * 0.3 + (ty / tl) * 0.7;
        dz = dz * 0.3 + (tz / tl) * 0.7;
        const l = Math.hypot(dx, dy, dz) || 1;
        dx /= l;
        dy /= l;
        dz /= l;
      }
      for (let i = 0; i < 6; i++) {
        const sp = 15 + Math.random() * 12;
        game.fx.particles.emit(_m.x, _m.y, _m.z, dx * sp + (Math.random() - 0.5) * 3.2, dy * sp + (Math.random() - 0.5) * 3.2, dz * sp + (Math.random() - 0.5) * 3.2, 0.5 + Math.random() * 0.35, 0.9, 3.6, 1, 0.4 + Math.random() * 0.35, 0.07, 0.9, 1, 0, 0.6);
      }
      if (Math.random() < dt * 14) game.fx.smoke(_m.x + dx * 12, _m.y + dy * 12, _m.z + dz * 12, 0.12, 1.2);
      game.fx.flash.position.set(_m.x + dx * 4, _m.y + dy * 4, _m.z + dz * 4);
      game.fx.flash.intensity = 60;
      if (d.aggro && !pl.dead && align > 0.55 && tl < 36 && d.breathT > 0) {
        game.hurtPlayer(9 * dt);
        if (pl.inCar) damageCar(game, pl.inCar, 30 * dt, false);
        game.fx.shake = Math.max(game.fx.shake, 0.15);
      }
    }

    // ------------- animation -------------
    const r = d.rig;
    const look = clamp(wrapAngle(wantYaw - d.heading), -0.9, 0.9) * (d.aggro ? 1 : 0.2);
    d.headYaw = damp(d.headYaw, look, 4, dt);
    const mouthY = d.alt + (d.flying ? 1.2 : 1.8);
    const aimWant = d.aggro ? clamp(Math.atan2(py - mouthY, Math.max(8, dist)), -0.6, 0.55) : 0;
    d.aimP = damp(d.aimP, aimWant, 4, dt);
    for (let i = 0; i < r.neck.length; i++) {
      r.neck[i].rotation.x = -0.1 + Math.sin(t * 0.9 + i * 0.5 + d.phase) * 0.05 - breathing * 0.04 - d.aimP * 0.2;
      r.neck[i].rotation.y = d.headYaw / 4;
    }
    r.head.rotation.x = 0.42 - breathing * 0.1 - d.aimP * 0.2;
    r.jaw.rotation.x = breathing ? 0.75 : 0.1 + Math.sin(t * 1.7 + d.phase) * 0.04;
    if (d.flying) {
      const a = Math.sin(t * 3.4 + d.phase) * 0.75 + 0.12;
      r.wingL.rotation.z = a;
      r.wingR.rotation.z = -a;
      for (const l of r.legs) l.rotation.x = -0.8;
    } else {
      const a = 0.55 + Math.sin(t * 0.9 + d.phase) * 0.08 + (d.aggro ? Math.max(0, Math.sin(t * 2.2)) * 0.25 : 0);
      r.wingL.rotation.z = a;
      r.wingR.rotation.z = -a;
      d.walkV = damp(d.walkV, moving, 5, dt);
      const s = Math.sin(t * 7) * clamp(d.walkV / 4.5, 0, 1) * 0.55;
      r.legs[0].rotation.x = s;
      r.legs[3].rotation.x = s;
      r.legs[1].rotation.x = -s;
      r.legs[2].rotation.x = -s;
    }
    for (let i = 0; i < r.tail.length; i++) {
      r.tail[i].rotation.y = Math.sin(t * 1.8 - i * 0.7 + d.phase) * 0.22;
      r.tail[i].rotation.x = d.flying ? 0.05 : -0.03;
    }
    g.position.set(d.x, d.alt + (d.flying ? 0 : Math.abs(Math.sin(t * 7)) * 0.05 * clamp(d.walkV / 4.5, 0, 1)), d.z);
    g.rotation.set(d.pitch, d.heading, d.roll);
  }

  private startBreath(game: Game, d: Dragon, dur: number) {
    d.breathT = dur;
    d.breathCd = 4 + Math.random() * 2.5;
    game.sfxAt("breath", d.x, d.z, 1);
    game.sfxAt("dragonroar", d.x, d.z, 0.5);
  }
}
