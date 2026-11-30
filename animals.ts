import * as THREE from "three";
import type { Game } from "./Game";
import { part, mergeParts, vertexMat } from "./models";
import { chooseNext, cornerCoord, nearestCorner, placePedAtCorner, pushOut, randomCornerSpot } from "./peds";
import type { Target } from "./targets";
import { damageCar } from "./cars";
import { clamp, damp, hash01, wrapAngle } from "./util";
import type { Chunk } from "./world";

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const sph = (r: number) => new THREE.SphereGeometry(r, 10, 8);
const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 8);

interface Quad {
  group: THREE.Group;
  legs: THREE.Group[];
  tail: THREE.Group;
}

function makeDog(coat: number, dark: number): Quad {
  const mat = vertexMat();
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    mergeParts([
      part(cap(0.15, 0.42), coat, 0, 0.5, 0, Math.PI / 2),
      part(sph(0.12), coat, 0, 0.66, 0.4, 0, 0, 0, 1, 1.05, 1.1),
      part(box(0.1, 0.09, 0.15), dark, 0, 0.62, 0.55),
      part(box(0.05, 0.04, 0.03), 0x0a0a0a, 0, 0.645, 0.63),
      part(box(0.05, 0.11, 0.035), dark, 0.075, 0.78, 0.36, 0, 0, -0.35),
      part(box(0.05, 0.11, 0.035), dark, -0.075, 0.78, 0.36, 0, 0, 0.35),
      part(box(0.03, 0.03, 0.02), 0x050505, 0.05, 0.7, 0.5),
      part(box(0.03, 0.03, 0.02), 0x050505, -0.05, 0.7, 0.5),
    ]),
    mat
  );
  body.castShadow = true;
  group.add(body);
  const legGeo = mergeParts([part(box(0.07, 0.36, 0.07), coat, 0, -0.18, 0), part(box(0.08, 0.05, 0.11), dark, 0, -0.355, 0.02)]);
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[0.1, 0.24], [-0.1, 0.24], [0.1, -0.24], [-0.1, -0.24]]) {
    const pv = new THREE.Group();
    pv.position.set(x, 0.38, z);
    const m = new THREE.Mesh(legGeo, mat);
    m.castShadow = true;
    pv.add(m);
    group.add(pv);
    legs.push(pv);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.58, -0.38);
  tail.add(new THREE.Mesh(mergeParts([part(cap(0.025, 0.2), coat, 0, 0.1, -0.04, -0.6)]), mat));
  group.add(tail);
  return { group, legs, tail };
}

function makeBear(): Quad {
  const mat = vertexMat();
  const fur = 0x5b3b22,
    dark = 0x2b1b11,
    tan = 0x9a7650;
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    mergeParts([
      part(cap(0.4, 0.75), fur, 0, 1.0, 0, Math.PI / 2),
      part(sph(0.42), fur, 0, 1.3, 0.35, 0, 0, 0, 1.1, 0.9, 1.2),
      part(sph(0.3), fur, 0, 1.12, 1.0, 0, 0, 0, 1, 0.95, 1.05),
      part(box(0.2, 0.17, 0.26), tan, 0, 1.03, 1.28),
      part(box(0.08, 0.06, 0.05), 0x050505, 0, 1.08, 1.42),
      part(sph(0.08), dark, 0.2, 1.38, 0.92),
      part(sph(0.08), dark, -0.2, 1.38, 0.92),
      part(box(0.04, 0.04, 0.02), 0x050505, 0.11, 1.2, 1.25),
      part(box(0.04, 0.04, 0.02), 0x050505, -0.11, 1.2, 1.25),
    ]),
    mat
  );
  body.castShadow = true;
  group.add(body);
  const legGeo = mergeParts([part(cap(0.14, 0.45), fur, 0, -0.3, 0), part(box(0.22, 0.1, 0.3), dark, 0, -0.68, 0.05)]);
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[0.3, 0.5], [-0.3, 0.5], [0.3, -0.5], [-0.3, -0.5]]) {
    const pv = new THREE.Group();
    pv.position.set(x, 0.75, z);
    const m = new THREE.Mesh(legGeo, mat);
    m.castShadow = true;
    pv.add(m);
    group.add(pv);
    legs.push(pv);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 1.1, -0.85);
  tail.add(new THREE.Mesh(mergeParts([part(sph(0.1), fur, 0, 0, -0.05)]), mat));
  group.add(tail);
  return { group, legs, tail };
}

interface BirdPal {
  body: number;
  head: number;
  wing: number;
  beak: number;
  scale: number;
}
const PALS: BirdPal[] = [
  { body: 0x8a8f9a, head: 0x5d6b8a, wing: 0x6f7480, beak: 0xd9b36a, scale: 1 },
  { body: 0x16161a, head: 0x16161a, wing: 0x101014, beak: 0x333333, scale: 1.3 },
  { body: 0xf4f4f4, head: 0xf4f4f4, wing: 0xe8e8ea, beak: 0xf2b400, scale: 1.45 },
  { body: 0xa07a4c, head: 0x7a5a38, wing: 0x7a5a3a, beak: 0x333333, scale: 0.75 },
];

function makeBird(p: BirdPal) {
  const mat = vertexMat();
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    mergeParts([
      part(sph(0.1), p.body, 0, 0, 0, 0, 0, 0, 0.9, 0.85, 1.7),
      part(sph(0.06), p.head, 0, 0.07, 0.17),
      part(new THREE.ConeGeometry(0.02, 0.07, 6), p.beak, 0, 0.065, 0.24, Math.PI / 2),
      part(box(0.07, 0.012, 0.16), p.wing, 0, 0, -0.22),
    ]),
    mat
  );
  g.add(body);
  const wl = new THREE.Group();
  wl.position.set(0.07, 0.03, 0.02);
  wl.add(new THREE.Mesh(mergeParts([part(box(0.34, 0.012, 0.15), p.wing, 0.17, 0, 0)]), mat));
  const wr = new THREE.Group();
  wr.position.set(-0.07, 0.03, 0.02);
  wr.add(new THREE.Mesh(mergeParts([part(box(0.34, 0.012, 0.15), p.wing, -0.17, 0, 0)]), mat));
  g.add(wl, wr);
  g.scale.setScalar(p.scale * 1.8);
  return { g, wl, wr };
}

function disposeGroup(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.geometry.dispose();
  });
}

function walkPath(a: { x: number; z: number; tu: number; tv: number; du: number; dv: number; yaw: number }, speed: number, dt: number) {
  const tx = cornerCoord(a.tu),
    tz = cornerCoord(a.tv);
  const dx = tx - a.x,
    dz = tz - a.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.7) {
    chooseNext(a);
    return 0;
  }
  a.x += (dx / d) * speed * dt;
  a.z += (dz / d) * speed * dt;
  a.yaw += wrapAngle(Math.atan2(dx, dz) - a.yaw) * Math.min(1, dt * 6);
  return speed;
}

/* ------------------------------- DOG ------------------------------- */

const COATS: [number, number][] = [
  [0x8a5a2b, 0x3a2412],
  [0x1b1b1b, 0x0a0a0a],
  [0xe8e2d2, 0x8a6a4a],
  [0xc9a063, 0x5a4228],
  [0x6b6b6b, 0x2a2a2a],
];

export class Dog implements Target {
  type = "dog" as const;
  shape = "cyl" as const;
  r = 0.4;
  hl = 0;
  h = 0.8;
  heading = 0;
  x = 0;
  y = 0;
  z = 0;
  alive = true;
  health = 26;
  q: Quad;
  tu = 0;
  tv = 0;
  du = 1;
  dv = 0;
  yaw = Math.random() * 6;
  state: "walk" | "idle" | "flee" | "dead" = "walk";
  t = 1 + Math.random() * 4;
  phase = Math.random() * 6;
  speed = 1.5 + Math.random() * 0.7;
  barkT = 0;
  fleeT = 0;
  fdx = 0;
  fdz = 0;
  deadT = 0;
  key = "";
  trot = false;

  constructor() {
    const c = COATS[Math.floor(Math.random() * COATS.length)];
    this.q = makeDog(c[0], c[1]);
  }

  hurt(game: Game, dmg: number, _byPlayer: boolean, _head: boolean, dx: number, dz: number) {
    if (!this.alive) return;
    this.health -= dmg;
    game.sfxAt("yelp", this.x, this.z, 1);
    if (this.health <= 0) {
      this.alive = false;
      this.state = "dead";
      this.deadT = 0;
    } else {
      this.state = "flee";
      this.fleeT = 4;
      const l = Math.hypot(dx, dz) || 1;
      this.fdx = dx / l;
      this.fdz = dz / l;
    }
  }
}

/* ------------------------------- BEAR ------------------------------ */

export class Bear implements Target {
  type = "bear" as const;
  shape = "cyl" as const;
  r = 1.1;
  hl = 0;
  h = 2.1;
  heading = 0;
  x = 0;
  y = 0;
  z = 0;
  alive = true;
  health = 450;
  q: Quad;
  home: [number, number] = [0, 0];
  state: "idle" | "chase" | "dead" = "idle";
  wanderT = 2;
  tx = 0;
  tz = 0;
  yaw = 0;
  phase = 0;
  atkCd = 1;
  atkT = 0;
  aggro = false;
  roarT = 0;
  deadT = 0;
  key = "";
  rear = 0;

  constructor() {
    this.q = makeBear();
    this.q.group.scale.setScalar(1.35);
  }

  hurt(game: Game, dmg: number, byPlayer: boolean, head: boolean, _dx: number, _dz: number) {
    if (!this.alive) return;
    this.health -= head ? dmg * 1.5 : dmg;
    this.aggro = true;
    if (this.roarT <= 0) {
      this.roarT = 2.5;
      game.sfxAt("roar", this.x, this.z, 1);
    }
    if (this.health <= 0) {
      this.alive = false;
      this.state = "dead";
      this.deadT = 0;
      if (byPlayer) {
        game.player.money += 600;
        game.notify("Big bear down!  +$600");
      }
    }
  }
}

/* ------------------------------- BIRD ------------------------------ */

class Bird {
  g: THREE.Group;
  wl: THREE.Group;
  wr: THREE.Group;
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  state: "ground" | "fly" | "sky" = "sky";
  phase = Math.random() * 6;
  flap = 11 + Math.random() * 4;
  // sky orbit
  ox = 0;
  oz = 0;
  cx = 0;
  cz = 0;
  rad = 40;
  ang = 0;
  om = 0.3;
  alt = 30;
  // ground
  tu = 0;
  tv = 0;
  du = 1;
  dv = 0;
  pause = 0;
  // takeoff
  vx = 0;
  vz = 0;
  vy = 0;
  flyT = 0;

  constructor(pal: BirdPal) {
    const b = makeBird(pal);
    this.g = b.g;
    this.wl = b.wl;
    this.wr = b.wr;
  }
}

/* ------------------------------ SYSTEM ----------------------------- */

export class Animals {
  group = new THREE.Group();
  dogs: Dog[] = [];
  bears: Bear[] = [];
  birds: Bird[] = [];
  private spawnT = 0;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  targets(out: Target[]) {
    for (const d of this.dogs) if (d.alive) out.push(d);
    for (const b of this.bears) if (b.alive) out.push(b);
  }

  /* ----- spawning from world chunks ----- */
  onChunk(game: Game, c: Chunk) {
    const key = c.bi + "," + c.bj;
    const forced = c.bi === -1 && c.bj === 1;
    if (c.district === "park" && (forced || (hash01(c.bi, c.bj, 77) < 0.2 && this.bears.length < 3))) {
      const b = new Bear();
      b.key = key;
      b.home = [(c.bi + 0.5) * 100 + 14, (c.bj + 0.5) * 100 + 10];
      b.x = b.home[0];
      b.z = b.home[1];
      b.tx = b.x;
      b.tz = b.z;
      b.yaw = Math.random() * 6;
      this.bears.push(b);
      this.group.add(b.q.group);
    }
    const dogChance = c.district === "plaza" ? 1 : this.dogs.length >= 10 ? 0 : c.district === "residential" || c.district === "park" ? 0.3 : c.district === "mid" ? 0.15 : 0;
    if (dogChance > 0 && hash01(c.bi, c.bj, 55) < dogChance) {
      const n = c.district === "plaza" ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const d = new Dog();
        d.key = key;
        placePedAtCorner(d, 2 * c.bi + 1 + (Math.random() < 0.5 ? 0 : 1), 2 * c.bj + 1 + (Math.random() < 0.5 ? 0 : 1));
        d.trot = Math.random() < 0.4;
        this.dogs.push(d);
        this.group.add(d.q.group);
      }
    }
    void game;
  }

  removeChunk(key: string) {
    for (const d of [...this.dogs]) if (d.key === key) this.removeDog(d);
    for (const b of [...this.bears]) if (b.key === key) this.removeBear(b);
  }

  private removeDog(d: Dog) {
    this.group.remove(d.q.group);
    disposeGroup(d.q.group);
    const i = this.dogs.indexOf(d);
    if (i >= 0) this.dogs.splice(i, 1);
  }
  private removeBear(b: Bear) {
    this.group.remove(b.q.group);
    disposeGroup(b.q.group);
    const i = this.bears.indexOf(b);
    if (i >= 0) this.bears.splice(i, 1);
  }
  private removeBird(b: Bird) {
    this.group.remove(b.g);
    disposeGroup(b.g);
    const i = this.birds.indexOf(b);
    if (i >= 0) this.birds.splice(i, 1);
  }

  scare(x: number, z: number, r: number) {
    for (const d of this.dogs) {
      if (!d.alive || d.state === "flee") continue;
      const dx = d.x - x,
        dz = d.z - z;
      const dd = Math.hypot(dx, dz);
      if (dd < r) {
        d.state = "flee";
        d.fleeT = 3 + Math.random() * 2;
        d.fdx = dx / (dd || 1);
        d.fdz = dz / (dd || 1);
      }
    }
    for (const b of this.birds) {
      if (b.state !== "ground") continue;
      if (Math.hypot(b.x - x, b.z - z) < r * 1.2) this.startle(b, x, z);
    }
  }

  private startle(b: Bird, fromX: number, fromZ: number) {
    const dx = b.x - fromX,
      dz = b.z - fromZ;
    const l = Math.hypot(dx, dz) || 1;
    b.state = "fly";
    b.flyT = 0;
    b.vx = (dx / l) * 6 + (Math.random() - 0.5) * 2;
    b.vz = (dz / l) * 6 + (Math.random() - 0.5) * 2;
    b.vy = 6 + Math.random() * 2;
  }

  /* ----- per-frame ----- */
  update(game: Game, dt: number) {
    const pp = game.playerPos();
    const t = game.time;
    for (const d of [...this.dogs]) this.updDog(game, d, dt, pp, t);
    for (const b of this.bears) this.updBear(game, b, dt, pp, t);
    this.updBirds(game, dt, pp, t);
  }

  private updDog(game: Game, d: Dog, dt: number, pp: { x: number; z: number }, t: number) {
    const g = d.q.group;
    const fdist = Math.hypot(d.x - game.focus.x, d.z - game.focus.z);
    g.visible = fdist < 200;
    if (d.state === "dead") {
      d.deadT += dt;
      g.rotation.z = Math.min(1.45, d.deadT * 5);
      g.position.set(d.x, 0.08 * Math.min(1, d.deadT * 5), d.z);
      if (d.deadT > 30) this.removeDog(d);
      return;
    }
    if (fdist > 280) return;
    const dx = pp.x - d.x,
      dz = pp.z - d.z;
    const pd = Math.hypot(dx, dz);
    d.barkT -= dt;
    let moving = 0;
    // bark at the player
    if (pd < 11 && d.barkT <= 0 && d.state !== "flee") {
      d.barkT = 4 + Math.random() * 4;
      d.state = "idle";
      d.t = 1.6;
      game.sfxAt("bark", d.x, d.z, 0.9);
    }
    // cars
    for (const c of game.cars) {
      const cx = d.x - c.x,
        cz = d.z - c.z;
      if (cx * cx + cz * cz > 100) continue;
      const sp = c.speed;
      if (sp > 3.2) {
        const fx = Math.sin(c.heading),
          fz = Math.cos(c.heading);
        for (const o of c.spec.circles) {
          const ddx = d.x - (c.x + fx * o),
            ddz = d.z - (c.z + fz * o);
          if (ddx * ddx + ddz * ddz < (c.spec.circleR + 0.3) ** 2) d.hurt(game, 100, c.driver === "player", false, c.vx, c.vz);
        }
      } else if (sp > 1 && cx * cx + cz * cz < 25 && d.state !== "flee") {
        d.state = "flee";
        d.fleeT = 2;
        d.fdx = cx;
        d.fdz = cz;
      }
    }
    if ((d.state as string) === "dead") return;
    if (d.state === "walk") {
      d.t -= dt;
      moving = walkPath(d, d.trot ? 2.6 : d.speed, dt);
      if (d.t < 0) {
        d.t = 3 + Math.random() * 6;
        if (Math.random() < 0.4) {
          d.state = "idle";
          d.t = 1.5 + Math.random() * 3;
        } else d.trot = Math.random() < 0.4;
      }
    } else if (d.state === "idle") {
      d.t -= dt;
      if (pd < 14) d.yaw += wrapAngle(Math.atan2(dx, dz) - d.yaw) * Math.min(1, dt * 5);
      if (d.t < 0) d.state = "walk";
    } else if (d.state === "flee") {
      d.fleeT -= dt;
      const l = Math.hypot(d.fdx, d.fdz) || 1;
      d.x += (d.fdx / l) * 6.5 * dt;
      d.z += (d.fdz / l) * 6.5 * dt;
      d.yaw += wrapAngle(Math.atan2(d.fdx, d.fdz) - d.yaw) * Math.min(1, dt * 10);
      moving = 6.5;
      const tmp = { x: d.x, z: d.z };
      pushOut(game.world.nearColliders(d.x, d.z, game.colTmp), tmp, 0.35);
      d.x = tmp.x;
      d.z = tmp.z;
      if (d.fleeT <= 0) {
        d.state = "walk";
        d.tu = nearestCorner(d.x);
        d.tv = nearestCorner(d.z);
        d.du = 1;
        d.dv = 0;
      }
    }
    d.phase += dt * (moving * 4.2 + 0.001);
    const amp = clamp(moving / 2.5, 0, 1) * 0.75;
    const s = Math.sin(d.phase) * amp;
    d.q.legs[0].rotation.x = s;
    d.q.legs[3].rotation.x = s;
    d.q.legs[1].rotation.x = -s;
    d.q.legs[2].rotation.x = -s;
    d.q.tail.rotation.y = Math.sin(t * 11 + d.phase) * (d.state === "flee" ? 0.1 : 0.55);
    g.rotation.set(0, d.yaw, 0);
    g.position.set(d.x, Math.abs(Math.sin(d.phase)) * 0.03 * amp, d.z);
  }

  private updBear(game: Game, b: Bear, dt: number, pp: { x: number; z: number }, t: number) {
    const g = b.q.group;
    const fdist = Math.hypot(b.x - game.focus.x, b.z - game.focus.z);
    g.visible = fdist < 260;
    b.roarT -= dt;
    if (b.state === "dead") {
      b.deadT += dt;
      g.rotation.z = Math.min(1.5, b.deadT * 2.4);
      g.position.set(b.x, 0.25 * Math.min(1, b.deadT * 2.4), b.z);
      return;
    }
    if (fdist > 300) return;
    const p = game.player;
    const dx = pp.x - b.x,
      dz = pp.z - b.z;
    const pd = Math.hypot(dx, dz);
    b.atkCd -= dt;
    let speed = 0;
    if (!b.aggro && pd < 20 && !p.dead && p.y < 8) {
      b.aggro = true;
      game.sfxAt("roar", b.x, b.z, 1);
      b.roarT = 3;
    }
    if (b.aggro && (pd > 70 || p.dead)) b.aggro = false;
    b.state = b.aggro ? "chase" : "idle";
    if (b.aggro) {
      const want = Math.atan2(dx, dz);
      b.yaw += wrapAngle(want - b.yaw) * Math.min(1, dt * 6);
      if (pd > 3.4) speed = 8;
      else if (b.atkCd <= 0) {
        b.atkCd = 1.15;
        b.atkT = 0.55;
        game.sfxAt("roar", b.x, b.z, 0.7);
        if (p.inCar) {
          damageCar(game, p.inCar, 28, false);
          game.fx.shake = Math.max(game.fx.shake, 0.4);
        } else if (!p.dead && p.y < 4) {
          game.hurtPlayer(28);
          p.vx += (dx / (pd || 1)) * 5;
          p.vz += (dz / (pd || 1)) * 5;
        }
      }
    } else {
      b.wanderT -= dt;
      const wx = b.tx - b.x,
        wz = b.tz - b.z;
      const wd = Math.hypot(wx, wz);
      if (b.wanderT <= 0 || wd < 1) {
        b.wanderT = 3 + Math.random() * 5;
        const a = Math.random() * 6.28,
          r = Math.random() * 18;
        b.tx = b.home[0] + Math.cos(a) * r;
        b.tz = b.home[1] + Math.sin(a) * r;
      } else if (Math.random() < 0.995) {
        speed = 1.6;
        b.yaw += wrapAngle(Math.atan2(wx, wz) - b.yaw) * Math.min(1, dt * 3);
      }
    }
    if (speed > 0) {
      b.x += Math.sin(b.yaw) * speed * dt;
      b.z += Math.cos(b.yaw) * speed * dt;
      const tmp = { x: b.x, z: b.z };
      pushOut(game.world.nearColliders(b.x, b.z, game.colTmp), tmp, 1.0);
      b.x = tmp.x;
      b.z = tmp.z;
    }
    b.atkT = Math.max(0, b.atkT - dt);
    const rearT = b.atkT > 0 ? Math.sin((1 - b.atkT / 0.55) * Math.PI) * 0.8 : 0;
    b.rear = damp(b.rear, rearT, 14, dt);
    b.phase += dt * (speed * 1.5 + 0.001);
    const amp = clamp(speed / 6, 0, 1) * 0.6;
    const s = Math.sin(b.phase) * amp;
    b.q.legs[0].rotation.x = s - b.rear * 1.4;
    b.q.legs[1].rotation.x = -s - b.rear * 1.6;
    b.q.legs[2].rotation.x = -s;
    b.q.legs[3].rotation.x = s;
    b.q.tail.rotation.x = Math.sin(t * 3) * 0.1;
    g.rotation.set(-b.rear, b.yaw, 0);
    g.position.set(b.x, Math.abs(Math.sin(b.phase)) * 0.06 * amp, b.z);
  }

  private spawnSky(game: Game) {
    const b = new Bird(PALS[[0, 0, 1, 2, 3][Math.floor(Math.random() * 5)]]);
    b.state = "sky";
    b.ox = (Math.random() - 0.5) * 120;
    b.oz = (Math.random() - 0.5) * 120;
    b.cx = game.focus.x + b.ox;
    b.cz = game.focus.z + b.oz;
    b.rad = 20 + Math.random() * 45;
    b.ang = Math.random() * 6.28;
    b.om = (0.25 + Math.random() * 0.25) * (Math.random() < 0.5 ? 1 : -1) * (40 / b.rad);
    b.alt = 16 + Math.random() * 45;
    this.birds.push(b);
    this.group.add(b.g);
  }

  private spawnGround(game: Game) {
    const s = randomCornerSpot(game, 10, 80, true);
    if (!s) return;
    const b = new Bird(PALS[Math.random() < 0.7 ? 0 : 3]);
    b.state = "ground";
    placePedAtCorner(b, s.u, s.v);
    this.birds.push(b);
    this.group.add(b.g);
  }

  private updBirds(game: Game, dt: number, pp: { x: number; z: number }, t: number) {
    let sky = 0,
      ground = 0;
    for (const b of this.birds) {
      if (b.state === "ground") ground++;
      else sky++;
    }
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 1.0;
      if (sky < 14) this.spawnSky(game);
      else if (sky > 20) {
        const old = this.birds.find((b) => b.state === "sky");
        if (old) this.removeBird(old);
      }
      if (ground < 8) this.spawnGround(game);
    }
    for (const b of [...this.birds]) {
      b.phase += dt;
      if (b.state === "sky") {
        b.ang += b.om * dt;
        b.cx = damp(b.cx, game.focus.x + b.ox, 0.25, dt);
        b.cz = damp(b.cz, game.focus.z + b.oz, 0.25, dt);
        b.x = b.cx + Math.cos(b.ang) * b.rad;
        b.z = b.cz + Math.sin(b.ang) * b.rad;
        b.y = b.alt + Math.sin(t * 0.5 + b.phase * 0.2) * 2.5;
        b.yaw = Math.atan2(-Math.sin(b.ang) * b.om, Math.cos(b.ang) * b.om);
        const glide = Math.sin(t * 0.35 + b.phase * 0.3) > 0.25;
        const w = glide ? 0.15 : Math.sin(t * b.flap + b.phase) * 0.85;
        b.wl.rotation.z = w;
        b.wr.rotation.z = -w;
        b.g.rotation.set(0, b.yaw, b.om > 0 ? -0.3 : 0.3);
      } else if (b.state === "fly") {
        b.flyT += dt;
        b.vy = Math.max(0.5, b.vy - dt * 2);
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.y += b.vy * dt;
        b.yaw = Math.atan2(b.vx, b.vz);
        const w = Math.sin(t * 22 + b.phase) * 0.9;
        b.wl.rotation.z = w;
        b.wr.rotation.z = -w;
        b.g.rotation.set(-0.3, b.yaw, 0);
        if (b.flyT > 3) {
          b.state = "sky";
          b.alt = Math.max(14, b.y);
          b.rad = 20 + Math.random() * 30;
          b.ang = Math.random() * 6.28;
          b.om = (0.3 + Math.random() * 0.2) * (Math.random() < 0.5 ? 1 : -1) * (40 / b.rad);
          b.cx = b.x - Math.cos(b.ang) * b.rad;
          b.cz = b.z - Math.sin(b.ang) * b.rad;
          b.ox = b.cx - game.focus.x;
          b.oz = b.cz - game.focus.z;
        }
      } else {
        // ground pigeon / sparrow
        const fd = Math.hypot(b.x - game.focus.x, b.z - game.focus.z);
        if (fd > 150) {
          this.removeBird(b);
          continue;
        }
        let startle = false;
        if (Math.hypot(b.x - pp.x, b.z - pp.z) < 5 && (game.player.inCar || Math.hypot(game.player.vx, game.player.vz) > 1)) startle = true;
        for (const c of game.cars) {
          if (c.speed > 4 && (c.x - b.x) ** 2 + (c.z - b.z) ** 2 < 64) startle = true;
        }
        if (startle) {
          this.startle(b, pp.x, pp.z);
          continue;
        }
        b.pause -= dt;
        let sp = 0;
        if (b.pause <= 0) {
          const tx = cornerCoord(b.tu),
            tz = cornerCoord(b.tv);
          const dx = tx - b.x,
            dz = tz - b.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.7) {
            chooseNext(b);
            if (Math.random() < 0.5) b.pause = 1 + Math.random() * 3;
          } else {
            sp = 0.8;
            b.x += (dx / d) * sp * dt;
            b.z += (dz / d) * sp * dt;
            b.yaw += wrapAngle(Math.atan2(dx, dz) - b.yaw) * Math.min(1, dt * 6);
          }
        }
        b.y = Math.abs(Math.sin(b.phase * 8)) * 0.02 * (sp > 0 ? 1 : 0);
        b.wl.rotation.z = -0.5;
        b.wr.rotation.z = 0.5;
        b.g.rotation.set(sp === 0 ? 0.35 * Math.max(0, Math.sin(b.phase * 5)) : 0, b.yaw, 0);
      }
      b.g.visible = Math.hypot(b.x - game.focus.x, b.z - game.focus.z) < 260;
      b.g.position.set(b.x, b.y + (b.state === "ground" ? 0.12 : 0), b.z);
    }
  }
}
