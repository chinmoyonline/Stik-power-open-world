import * as THREE from "three";
import type { Game } from "./Game";
import { part, mergeParts } from "./models";
import { TRACK_Z, STATION_X } from "./world";
import { damageCar } from "./cars";
import { clamp } from "./util";

const CAR_L = 14;
const GAP = 0.8;
const NCARS = 4;
const W = 3.0;
export const TRAIN_LEN = NCARS * CAR_L + (NCARS - 1) * GAP;
const VMAX = 30;
const EDGE = 1500 + TRAIN_LEN / 2;

interface Scheme {
  body: number;
  stripe: number;
  roof: number;
}
const SCHEMES: Scheme[] = [
  { body: 0xf2f2f2, stripe: 0x1f5fd0, roof: 0xb9bdc4 },
  { body: 0xe8e8e0, stripe: 0xd8312a, roof: 0xa8abb0 },
  { body: 0x2f7d4f, stripe: 0xf2c230, roof: 0x9aa0a6 },
  { body: 0xf0c020, stripe: 0x1a1a1a, roof: 0xb0b4ba },
];

const bx = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cy = (r: number, h: number, s = 10) => new THREE.CylinderGeometry(r, r, h, s);

let trainMat: THREE.MeshStandardMaterial | null = null;
let lampMat: THREE.MeshBasicMaterial | null = null;
const geoCache = new Map<string, THREE.BufferGeometry>();

/** one train car, length along X. end: +1 = front cab at +x, -1 = rear cab at -x, 0 = middle car */
function carGeo(si: number, end: -1 | 0 | 1) {
  const key = si + ":" + end;
  const cached = geoCache.get(key);
  if (cached) return cached;
  const s = SCHEMES[si];
  const P: THREE.BufferGeometry[] = [];
  const dark = 0x16222e;
  P.push(part(bx(CAR_L, 2.7, W), s.body, 0, 2.1, 0));
  P.push(part(bx(CAR_L - 1, 0.5, 2.4), 0x1d1f23, 0, 0.62, 0));
  P.push(part(bx(CAR_L - 0.6, 0.2, 2.5), s.roof, 0, 3.5, 0));
  for (const sd of [-1, 1]) {
    P.push(part(bx(CAR_L - 2.4, 0.9, 0.04), dark, 0, 2.55, sd * (W / 2 + 0.01)));
    P.push(part(bx(CAR_L, 0.3, 0.05), s.stripe, 0, 1.45, sd * (W / 2 + 0.01)));
    for (const dx of [-CAR_L / 4, CAR_L / 4]) P.push(part(bx(1.3, 2.0, 0.05), 0x7b8088, dx, 2.0, sd * (W / 2 + 0.015)));
  }
  for (const dx of [-3.5, 3.5]) P.push(part(bx(2.2, 0.35, 1.6), 0xc9ccd1, dx, 3.78, 0));
  for (const bxx of [-CAR_L / 2 + 2.6, CAR_L / 2 - 2.6]) {
    P.push(part(bx(2.6, 0.5, 2.2), 0x101214, bxx, 0.5, 0));
    for (const wx of [-0.85, 0.85]) for (const sd of [-1, 1]) P.push(part(cy(0.45, 0.2, 12), 0x202226, bxx + wx, 0.45, sd * 1.05, Math.PI / 2));
  }
  if (end !== 0) {
    const ry = end > 0 ? 0 : Math.PI;
    const x = (end * CAR_L) / 2;
    P.push(part(new THREE.CylinderGeometry(1.5, 1.5, 2.7, 14, 1, false, 0, Math.PI), s.body, x, 2.1, 0, 0, ry, 0));
    P.push(part(new THREE.CylinderGeometry(1.51, 1.51, 0.85, 10, 1, false, Math.PI * 0.2, Math.PI * 0.6), dark, x, 2.75, 0, 0, ry, 0));
    P.push(part(new THREE.CylinderGeometry(1.51, 1.51, 0.3, 14, 1, false, 0, Math.PI), s.stripe, x, 1.45, 0, 0, ry, 0));
    P.push(part(new THREE.CylinderGeometry(1.5, 1.5, 0.2, 14, 1, false, 0, Math.PI), s.roof, x, 3.5, 0, 0, ry, 0));
  }
  const g = mergeParts(P);
  geoCache.set(key, g);
  return g;
}

function lampGeo(front: boolean) {
  const key = "lamp" + front;
  const cached = geoCache.get(key);
  if (cached) return cached;
  const P: THREE.BufferGeometry[] = [];
  const x = (front ? 1 : -1) * (CAR_L / 2 + 1.3);
  for (const sd of [-1, 1]) P.push(part(bx(0.16, 0.3, 0.4), front ? 0xfff6d0 : 0xff2020, x, 1.25, sd * 0.75));
  const g = mergeParts(P);
  geoCache.set(key, g);
  return g;
}

export class Train {
  group = new THREE.Group();
  x: number;
  v: number;
  dir: 1 | -1;
  z: number;
  served = false;
  stopT = 0;
  hornT = 0;
  state: "run" | "stop" = "run";

  constructor(si: number, dir: 1 | -1, x: number, z: number) {
    if (!trainMat) trainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.5, envMapIntensity: 0.9 });
    if (!lampMat) lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.x = x;
    this.z = z;
    this.dir = dir;
    this.v = VMAX * 0.9;
    for (let i = 0; i < NCARS; i++) {
      const end = i === NCARS - 1 ? 1 : i === 0 ? -1 : 0;
      const m = new THREE.Mesh(carGeo(si, end), trainMat);
      m.position.x = (i - (NCARS - 1) / 2) * (CAR_L + GAP);
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    }
    const lf = new THREE.Mesh(lampGeo(true), lampMat);
    lf.position.x = ((NCARS - 1) / 2) * (CAR_L + GAP);
    const lr = new THREE.Mesh(lampGeo(false), lampMat);
    lr.position.x = (-(NCARS - 1) / 2) * (CAR_L + GAP);
    this.group.add(lf, lr);
    this.group.position.set(x, 0, z);
    this.group.rotation.y = dir > 0 ? 0 : Math.PI;
  }

  get half() {
    return TRAIN_LEN / 2 + 1.4;
  }
}

export class Rail {
  trains: Train[] = [];
  group = new THREE.Group();
  active = false;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    const a = TRACK_Z[0],
      b = TRACK_Z[1];
    // track A runs +x, track B runs -x; two trains each, one arriving soon
    const defs: [number, 1 | -1, number, number][] = [
      [0, 1, -420, a],
      [1, 1, 900, a],
      [2, -1, 520, b],
      [3, -1, -900, b],
    ];
    for (const [si, dir, x, z] of defs) {
      const t = new Train(si, dir, x, z);
      this.trains.push(t);
      this.group.add(t.group);
    }
  }

  /** true when a train is about to use / is using the level crossing of the road at roadX */
  blocked(roadX: number) {
    for (const t of this.trains) {
      const u = t.dir * roadX;
      const headU = t.dir * t.x + TRAIN_LEN / 2 + 1.5;
      const tailU = t.dir * t.x - TRAIN_LEN / 2 - 1.5;
      if (u > tailU - 7 && u < headU + t.v * 6 + 15) return true;
    }
    return false;
  }

  update(game: Game, dt: number) {
    const fx = game.focus.x,
      fz = game.focus.z;
    let rumble = 0;
    this.active = false;
    for (const t of this.trains) {
      // ---- motion
      const dStop = (STATION_X - t.x) * t.dir;
      if (t.state === "stop") {
        t.v = 0;
        t.stopT += dt;
        if (t.stopT > 9) {
          t.state = "run";
          t.served = true;
          t.hornT = Math.min(t.hornT, 0);
        }
      } else {
        let target = VMAX;
        if (!t.served && dStop > -1) {
          target = Math.min(VMAX, Math.sqrt(2 * 2.2 * Math.max(0, dStop)) + 0.7);
          if (dStop < 0.6 && t.v < 1.2) {
            t.state = "stop";
            t.stopT = 0;
            t.v = 0;
            t.x = STATION_X;
            game.sfxAt("trainhorn", t.x, t.z, 0.6);
          }
        }
        const dv = target - t.v;
        t.v += clamp(dv, -3 * dt, 1.5 * dt);
      }
      t.x += t.dir * t.v * dt;
      if (t.x * t.dir > EDGE) {
        t.x = -t.dir * EDGE;
        t.served = false;
        t.state = "run";
        t.v = VMAX;
      }
      const dist = Math.hypot(t.x - fx, t.z - fz);
      t.group.visible = dist < 520;
      t.group.position.x = t.x;
      if (t.v > 1 && dist < 260) this.active = true;
      if (t.v > 1) rumble = Math.max(rumble, Math.pow(clamp(1 - dist / 220, 0, 1), 1.4) * clamp(t.v / 22, 0, 1));
      // horn when approaching the player
      t.hornT -= dt;
      if (t.hornT <= 0 && dist < 190 && t.v > 3 && (fx - t.x) * t.dir > 0) {
        t.hornT = 28;
        game.sfxAt("trainhorn", t.x, t.z, 1);
      }

      if (dist > 300) continue;
      const half = t.half;
      // ---- collisions
      for (const c of game.cars) {
        if (Math.abs(c.z - t.z) > 3.4 || Math.abs(c.x - t.x) > half + 2.5) continue;
        if (t.v > 2) {
          if (c.crashCd <= 0) {
            c.crashCd = 0.6;
            damageCar(game, c, 500, false);
            c.vx += t.dir * Math.min(t.v, 22);
            c.vz += (c.z >= t.z ? 1 : -1) * 6;
            game.fx.sparks(c.x, 1, c.z, 0, 0.6, 0, 10);
            game.sfxAt("crash", c.x, c.z, 1);
          }
        } else c.z += (c.z >= t.z ? 1 : -1) * 4 * dt;
      }
      const p = game.player;
      if (!p.inCar && !p.dead && p.y < 3.2 && Math.abs(p.z - t.z) < 2.0 && Math.abs(p.x - t.x) < half) {
        if (t.v > 1.5) {
          game.hurtPlayer(250);
          p.vx += t.dir * 12;
          p.vz += (p.z >= t.z ? 1 : -1) * 8;
        } else p.z += (p.z >= t.z ? 1 : -1) * 3 * dt;
      }
      for (const ped of game.peds) {
        if (ped.state === "dead") continue;
        const dz = ped.z - t.z;
        if (Math.abs(dz) < 1.8 && Math.abs(ped.x - t.x) < half && t.v > 2) game.hurtPed(ped, 500, false, false, t.dir * 20, 0);
        else if (ped.state === "walk" && !ped.cop && Math.abs(dz) < 10 && t.v > 6 && Math.abs(ped.x - (t.x + t.dir * t.v * 1.5)) < half + 30) {
          ped.state = "flee";
          ped.fleeT = 3;
          ped.fdx = 0;
          ped.fdz = dz >= 0 ? 1 : -1;
        }
      }
    }
    game.sfx.rumble(rumble);
  }
}
