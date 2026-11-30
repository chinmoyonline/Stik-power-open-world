import * as THREE from "three";
import type { Game } from "./Game";
import { CAR_SPECS, createCarModel, setHeadlightBrightness, type CarKind, type CarModel, type CarSpec } from "./models";
import { S, LANE_OFFSETS, signalState, RAIL_MID } from "./world";
import { waterLevelAt } from "./zones";
import { clamp, damp, wrapAngle } from "./util";

export type CarRole = "traffic" | "police" | "parked" | "wreck" | "player";

const PAINTS = [0xc1121c, 0x1d3f8a, 0xe8e8e8, 0x1a1a1c, 0x8d9096, 0xf0b400, 0x2c6e49, 0xd35400, 0x5b2a86, 0x0e7c86, 0x7a1f2b, 0xb5b8bd];

let carId = 1;

export class Car {
  id = carId++;
  spec: CarSpec;
  model: CarModel;
  kind: CarKind;
  baseColor = new THREE.Color();
  x = 0;
  z = 0;
  heading = 0;
  vx = 0;
  vz = 0;
  vf = 0;
  steer = 0;
  throttle = 0;
  steerIn = 0;
  hand = false;
  health: number;
  role: CarRole = "traffic";
  driver: "ai" | "player" | "none" = "ai";
  burning = false;
  burnT = 0;
  exploded = false;
  wreckT = 0;
  roll = 0;
  pitch = 0;
  lastVf = 0;
  lastF = 2;
  yawRate = 0;
  slip = 0;
  // ai
  axis: 0 | 1 = 0;
  dir: 1 | -1 = 1;
  roadIdx = 0;
  laneIdx = 0;
  cruise = 14;
  decided = -1e9;
  turn = 0;
  turning = false;
  bz: number[] = [0, 0, 0, 0, 0, 0];
  nAxis: 0 | 1 = 0;
  nDir: 1 | -1 = 1;
  turnT = 0;
  chase = false;
  stuckT = 0;
  blockedT = 0;
  ghostT = 0;
  revT = 0;
  panicT = 0;
  dismounted = false;
  siren = false;
  age = 0;
  crashCd = 0;
  damagedByPlayer = false;
  stunT = 0;
  home = "";

  constructor(kind: CarKind, color: number) {
    this.kind = kind;
    this.spec = CAR_SPECS[kind];
    this.model = createCarModel(kind, color);
    this.baseColor.set(color);
    this.health = this.spec.hp;
  }

  get speed() {
    return Math.hypot(this.vx, this.vz);
  }
}

export function randomKind(): CarKind {
  const r = Math.random();
  return r < 0.38 ? "sedan" : r < 0.52 ? "taxi" : r < 0.72 ? "suv" : r < 0.84 ? "van" : "sports";
}
export function randomPaint() {
  return PAINTS[Math.floor(Math.random() * PAINTS.length)];
}

export function createCar(kind: CarKind, color?: number) {
  const c = new Car(kind, kind === "police" ? 0xf2f2f2 : kind === "taxi" ? 0xf2c200 : color ?? randomPaint());
  return c;
}

/* --------------------------- placement helpers --------------------------- */

export interface RoadSpot {
  axis: 0 | 1;
  dir: 1 | -1;
  roadIdx: number;
  laneIdx: number;
  x: number;
  z: number;
}

export function laneXZ(axis: 0 | 1, dir: 1 | -1, roadIdx: number, laneIdx: number, along: number) {
  const off = LANE_OFFSETS[laneIdx];
  return axis === 0 ? { x: roadIdx * S - dir * off, z: along } : { x: along, z: roadIdx * S + dir * off };
}

export function placeOnRoad(car: Car, s: RoadSpot) {
  car.axis = s.axis;
  car.dir = s.dir;
  car.roadIdx = s.roadIdx;
  car.laneIdx = s.laneIdx;
  car.x = s.x;
  car.z = s.z;
  car.heading = s.axis === 0 ? (s.dir > 0 ? 0 : Math.PI) : s.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  car.cruise = 11 + Math.random() * 7;
  car.decided = -1e9;
  car.turn = 0;
  car.turning = false;
}

export function randomRoadSpot(game: Game, minD: number, maxD: number, allowView = false): RoadSpot | null {
  for (let attempt = 0; attempt < 14; attempt++) {
    const a = Math.random() * Math.PI * 2;
    const d = minD + Math.random() * (maxD - minD);
    const cx = game.focus.x + Math.cos(a) * d;
    const cz = game.focus.z + Math.sin(a) * d;
    const axis: 0 | 1 = Math.random() < 0.5 ? 0 : 1;
    const roadIdx = Math.round((axis === 0 ? cx : cz) / S);
    let along = axis === 0 ? cz : cx;
    if (Math.abs(along - Math.round(along / S) * S) < 17) continue;
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const laneIdx = Math.random() < 0.5 ? 0 : 1;
    const p = laneXZ(axis, dir, roadIdx, laneIdx, along);
    if (!game.world.isLoadedAt(p.x, p.z)) continue;
    if (!allowView && game.inView(p.x, p.z, 170)) continue;
    let ok = true;
    for (const o of game.cars) if ((o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 14 * 14) ok = false;
    if (!ok) continue;
    return { axis, dir, roadIdx, laneIdx, x: p.x, z: p.z };
  }
  return null;
}

/* ------------------------------- damage ------------------------------- */

export function damageCar(game: Game, car: Car, amt: number, byPlayer = false) {
  if (car.exploded || amt <= 0) return;
  car.health -= amt;
  if (byPlayer) {
    car.damagedByPlayer = true;
    if (car.role === "traffic" && car.driver === "ai") car.panicT = 10;
  }
  if (car.health <= 0 && !car.burning) {
    car.burning = true;
    car.burnT = 3 + Math.random() * 2.5;
    if (car.driver === "ai") car.driver = "none";
    if (car.role === "police" && car.damagedByPlayer) game.crime(40);
  }
  void game;
}

export function explodeCar(game: Game, car: Car) {
  if (car.exploded) return;
  car.exploded = true;
  car.burning = false;
  car.siren = false;
  car.role = car.driver === "player" ? "player" : "wreck";
  if (car.driver !== "player") car.driver = "none";
  car.wreckT = 0;
  car.model.paint.color.setHex(0x0f0f0f);
  car.vx *= 0.3;
  car.vz *= 0.3;
  game.explode(car.x, 0.8, car.z, 9, 110, car.damagedByPlayer, car);
}

/* ------------------------------- physics ------------------------------- */

export function stepPhysics(game: Game, car: Car, dt: number) {
  const spec = car.spec;
  let hx = Math.sin(car.heading),
    hz = Math.cos(car.heading);
  let lx = Math.cos(car.heading),
    lz = -Math.sin(car.heading);
  let vf = car.vx * hx + car.vz * hz;
  const boat = car.kind === "boat";
  if (boat && waterLevelAt(car.x, car.z) < 0) vf *= Math.exp(-2.4 * dt);
  const vl = car.vx * lx + car.vz * lz;
  let thr = car.throttle;
  const dead = car.exploded || car.burning;
  if (dead) thr = 0;
  const hand = car.hand && !dead;

  if (thr > 0) {
    if (vf < -0.5) vf += 32 * thr * dt;
    else vf += spec.accel * thr * (1 - clamp(vf / spec.maxSpeed, 0, 1)) * dt;
  } else if (thr < 0) {
    if (vf > 0.5) vf -= 30 * -thr * dt;
    else vf -= spec.accel * 0.6 * -thr * (1 - clamp(-vf / (spec.maxSpeed * 0.28), 0, 1)) * dt;
  }
  if (hand) {
    const dv = Math.min(Math.abs(vf), 11 * dt);
    vf -= Math.sign(vf) * dv;
  }
  const roll = (thr === 0 ? 2.4 : 0.5) + (dead ? 5 : 0);
  vf -= vf * 0.035 * dt + Math.sign(vf) * Math.min(Math.abs(vf), roll * dt);

  car.vx = hx * vf + lx * vl;
  car.vz = hz * vf + lz * vl;

  car.steer = damp(car.steer, dead ? 0 : car.steerIn, 8, dt);
  const maxSteer = 0.62 / (1 + Math.abs(vf) * 0.13);
  const delta = -car.steer * maxSteer;
  let yaw = (vf / spec.wheelBase) * Math.tan(delta);
  if (hand && Math.abs(vf) > 5) yaw *= 1.6;
  car.yawRate = yaw;
  car.heading += yaw * dt;

  hx = Math.sin(car.heading);
  hz = Math.cos(car.heading);
  lx = Math.cos(car.heading);
  lz = -Math.sin(car.heading);
  const vf2 = car.vx * hx + car.vz * hz;
  let vl2 = car.vx * lx + car.vz * lz;
  const grip = boat ? 2.4 : hand ? 1.4 : 9;
  vl2 *= Math.exp(-grip * dt);
  car.slip = Math.abs(vl2);
  car.vx = hx * vf2 + lx * vl2;
  car.vz = hz * vf2 + lz * vl2;
  car.vf = vf2;

  car.x += car.vx * dt;
  car.z += car.vz * dt;
  collideWorld(game, car);
}

function collideWorld(game: Game, car: Car) {
  const cols = game.world.nearColliders(car.x, car.z, game.colTmp);
  if (!cols.length) return;
  const spec = car.spec;
  const r = spec.circleR;
  for (const o of spec.circles) {
    const fx = Math.sin(car.heading),
      fz = Math.cos(car.heading);
    let cx = car.x + fx * o,
      cz = car.z + fz * o;
    for (const col of cols) {
      if (col.walk && !col.cb) continue;
      if (cx < col.minX - r || cx > col.maxX + r || cz < col.minZ - r || cz > col.maxZ + r) continue;
      const qx = clamp(cx, col.minX, col.maxX);
      const qz = clamp(cz, col.minZ, col.maxZ);
      let dx = cx - qx,
        dz = cz - qz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      let nx: number, nz: number, pen: number;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        nx = dx / d;
        nz = dz / d;
        pen = r - d;
      } else {
        const l = cx - col.minX,
          rt = col.maxX - cx,
          t = cz - col.minZ,
          b = col.maxZ - cz;
        const m = Math.min(l, rt, t, b);
        nx = 0;
        nz = 0;
        if (m === l) nx = -1;
        else if (m === rt) nx = 1;
        else if (m === t) nz = -1;
        else nz = 1;
        pen = r + m;
      }
      dx = nx * pen;
      dz = nz * pen;
      car.x += dx;
      car.z += dz;
      cx += dx;
      cz += dz;
      const vn = car.vx * nx + car.vz * nz;
      if (vn < 0) {
        car.vx -= 1.25 * vn * nx;
        car.vz -= 1.25 * vn * nz;
        const impact = -vn;
        const cross = fx * nz - fz * nx;
        car.heading -= o * cross * impact * 0.012;
        if (impact > 3.5 && car.crashCd <= 0) {
          car.crashCd = 0.25;
          damageCar(game, car, (impact - 3) * 2.6, car.driver === "player");
          game.fx.sparks(cx - nx * r, 0.7, cz - nz * r, nx, 0.4, nz, 6);
          game.sfxAt("crash", car.x, car.z, clamp(impact / 20, 0.2, 1));
          if (car.driver === "player") game.fx.shake = Math.max(game.fx.shake, clamp(impact / 25, 0.1, 0.6));
        }
      }
    }
  }
}

/** Car-car collisions (all pairs, cheap circles) */
export function collideCars(game: Game) {
  const cars = game.cars;
  for (let i = 0; i < cars.length; i++) {
    const a = cars[i];
    for (let j = i + 1; j < cars.length; j++) {
      const b = cars[j];
      const ddx = b.x - a.x,
        ddz = b.z - a.z;
      if (ddx * ddx + ddz * ddz > 36) continue;
      const afx = Math.sin(a.heading),
        afz = Math.cos(a.heading),
        bfx = Math.sin(b.heading),
        bfz = Math.cos(b.heading);
      for (const oa of a.spec.circles)
        for (const ob of b.spec.circles) {
          const ax = a.x + afx * oa,
            az = a.z + afz * oa,
            bx = b.x + bfx * ob,
            bz = b.z + bfz * ob;
          const dx = bx - ax,
            dz = bz - az;
          const rr = a.spec.circleR + b.spec.circleR - 0.1;
          const d2 = dx * dx + dz * dz;
          if (d2 >= rr * rr || d2 < 1e-6) continue;
          const d = Math.sqrt(d2);
          const nx = dx / d,
            nz = dz / d;
          const pen = (rr - d) * 0.5;
          const wa = a.role === "wreck" || a.role === "parked" ? 0.3 : 1;
          const wb = b.role === "wreck" || b.role === "parked" ? 0.3 : 1;
          const tot = wa + wb;
          a.x -= nx * pen * (2 * wb) / tot;
          a.z -= nz * pen * (2 * wb) / tot;
          b.x += nx * pen * (2 * wa) / tot;
          b.z += nz * pen * (2 * wa) / tot;
          const rvn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
          if (rvn < 0) {
            const j2 = (-(1 + 0.3) * rvn) / (1 / wa + 1 / wb);
            a.vx -= (j2 * nx) / wa;
            a.vz -= (j2 * nz) / wa;
            b.vx += (j2 * nx) / wb;
            b.vz += (j2 * nz) / wb;
            const imp = -rvn;
            if (imp > 3 && a.crashCd <= 0 && b.crashCd <= 0) {
              a.crashCd = b.crashCd = 0.3;
              const pa = a.driver === "player",
                pb = b.driver === "player";
              damageCar(game, a, (imp - 2.5) * 2.2, pb);
              damageCar(game, b, (imp - 2.5) * 2.2, pa);
              if (pa || pb) {
                if ((pa && b.role === "police") || (pb && a.role === "police")) game.crime(8);
              }
              game.fx.sparks((ax + bx) / 2, 0.7, (az + bz) / 2, -nx, 0.3, -nz, 6);
              game.sfxAt("crash", ax, az, clamp(imp / 18, 0.2, 1));
              if (pa || pb) game.fx.shake = Math.max(game.fx.shake, clamp(imp / 22, 0.1, 0.6));
              // traffic panics when hit
              for (const c of [a, b]) if (c.role === "traffic" && c.driver === "ai") c.panicT = Math.max(c.panicT, 6);
            }
          }
        }
    }
  }
}

/* --------------------------------- AI --------------------------------- */

function blockSpeed(game: Game, car: Car, hx: number, hz: number, vf: number, chasing: boolean) {
  let lim = 99;
  const look = 6 + Math.max(0, vf) * 1.2;
  for (const o of game.cars) {
    if (o === car) continue;
    const dx = o.x - car.x,
      dz = o.z - car.z;
    if (dx * dx + dz * dz > 900) continue;
    const fwd = dx * hx + dz * hz;
    if (fwd < 1 || fwd > look + 5) continue;
    const side = -dx * hz + dz * hx;
    if (Math.abs(side) > (chasing ? 1.3 : 2.1)) continue;
    lim = Math.min(lim, Math.max(0, fwd - 5.6) * 0.9);
  }
  const check = (x: number, z: number, w: number) => {
    const dx = x - car.x,
      dz = z - car.z;
    if (dx * dx + dz * dz > 625) return;
    const fwd = dx * hx + dz * hz;
    if (fwd < 0.5 || fwd > look + 8) return;
    const side = -dx * hz + dz * hx;
    if (Math.abs(side) > w) return;
    lim = Math.min(lim, Math.max(0, fwd - 3.2) * 0.8);
  };
  for (const p of game.peds) if (p.state !== "dead") check(p.x, p.z, 1.5);
  if (!game.player.inCar) check(game.player.x, game.player.z, 1.5);
  return lim;
}

function decideTurn(game: Game, car: Car, k: number) {
  const D: [number, number] = car.axis === 0 ? [0, car.dir] : [car.dir, 0];
  const R: [number, number] = [-D[1], D[0]];
  const Ix = car.axis === 0 ? car.roadIdx * S : k * S;
  const Iz = car.axis === 0 ? k * S : car.roadIdx * S;
  type Opt = { t: number; d: [number, number]; nx: number; nz: number };
  const opts: Opt[] = [];
  opts.push({ t: 0, d: D, nx: Ix + D[0] * S, nz: Iz + D[1] * S });
  const tryTurn = (t: number, d: [number, number]) => {
    opts.push({ t, d, nx: Ix + d[0] * S, nz: Iz + d[1] * S });
  };
  tryTurn(1, R);
  tryTurn(-1, [-R[0], -R[1]]);
  if (!opts.length) return;
  let choice: Opt;
  if (car.chase && game.wanted > 0) {
    const tg = game.playerPos();
    let best = 1e9;
    choice = opts[0];
    for (const o of opts) {
      const sc = Math.hypot(o.nx - tg.x, o.nz - tg.z) + Math.random() * 20;
      if (sc < best) {
        best = sc;
        choice = o;
      }
    }
  } else {
    const r = Math.random();
    const straight = opts.find((o) => o.t === 0);
    if (straight && r < 0.62) choice = straight;
    else {
      const turns = opts.filter((o) => o.t !== 0);
      choice = turns.length ? turns[Math.floor(Math.random() * turns.length)] : opts[0];
    }
  }
  car.turn = choice.t;
  if (choice.t !== 0) {
    const d2 = choice.d;
    const R2: [number, number] = [-d2[1], d2[0]];
    const off = LANE_OFFSETS[car.laneIdx];
    car.bz = [
      Ix + R[0] * off - D[0] * 12,
      Iz + R[1] * off - D[1] * 12,
      Ix + R[0] * off + R2[0] * off,
      Iz + R[1] * off + R2[1] * off,
      Ix + R2[0] * off + d2[0] * 12,
      Iz + R2[1] * off + d2[1] * 12,
    ];
    car.nAxis = d2[0] !== 0 ? 1 : 0;
    car.nDir = (d2[0] !== 0 ? d2[0] : d2[1]) as 1 | -1;
  }
}

function bez(b: number[], t: number, out: { x: number; z: number }) {
  const u = 1 - t;
  out.x = u * u * b[0] + 2 * u * t * b[2] + t * t * b[4];
  out.z = u * u * b[1] + 2 * u * t * b[3] + t * t * b[5];
}
const _bp = { x: 0, z: 0 };

export function driveAI(game: Game, car: Car, dt: number) {
  const hx = Math.sin(car.heading),
    hz = Math.cos(car.heading);
  const vf = car.vf;
  const policeChase = car.role === "police" && car.chase && game.wanted > 0 && !game.stealth();
  const panic = car.panicT > 0;
  if (panic) car.panicT -= dt;
  car.hand = false;
  let tv = panic ? 22 : car.cruise;
  let steer = 0;

  const along = car.axis === 0 ? car.z : car.x;
  const k = car.dir > 0 ? Math.floor(along / S + 1e-6) + 1 : Math.ceil(along / S - 1e-6) - 1;
  const dist = (k * S - along) * car.dir;
  const key = car.axis * 1e9 + car.roadIdx * 1e5 + k;
  let direct = false;
  let tgx = 0,
    tgz = 0;

  if (policeChase) {
    const tg = game.playerPos();
    const dx = tg.x - car.x,
      dz = tg.z - car.z;
    const d = Math.hypot(dx, dz);
    tv = 26 + game.wanted * 3.2;
    if (d < 48 && game.lineClear(car.x, car.z, tg.x, tg.z)) {
      direct = true;
      tgx = tg.x + tg.vx * 0.4;
      tgz = tg.z + tg.vz * 0.4;
      if (d < 12) tv = Math.max(5, Math.hypot(tg.vx, tg.vz) * 1.05);
      if (d < 6) tv = Math.max(3, Math.hypot(tg.vx, tg.vz));
    }
  }

  if (!direct) {
    if (car.decided !== key && dist < 30 && !car.turning) {
      car.decided = key;
      decideTurn(game, car, k);
    }
    const off = LANE_OFFSETS[car.laneIdx];
    if (car.turn !== 0 && dist <= 12.5 && !car.turning) {
      car.turning = true;
      car.turnT = 0;
    }
    if (car.turning) {
      car.turnT += dt;
      let bi = 0;
      let bd = 1e9;
      for (let i = 0; i <= 14; i++) {
        bez(car.bz, i / 14, _bp);
        const d = (_bp.x - car.x) ** 2 + (_bp.z - car.z) ** 2;
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      bez(car.bz, Math.min(1, (bi + 3) / 14), _bp);
      tgx = _bp.x;
      tgz = _bp.z;
      const nd = car.nAxis === 0 ? [0, car.nDir] : [car.nDir, 0];
      const past = (car.x - car.bz[4]) * nd[0] + (car.z - car.bz[5]) * nd[1];
      if (past > -2.5 || car.turnT > 9) {
        car.axis = car.nAxis;
        car.dir = car.nDir;
        car.roadIdx = Math.round((car.axis === 0 ? car.bz[4] : car.bz[5]) / S);
        car.turning = false;
        car.turn = 0;
        car.decided = -1e9;
      }
      tv = Math.min(tv, policeChase ? 16 : 8.5);
    } else {
      const Ld = clamp(5 + Math.abs(vf) * 0.55, 6, 24);
      if (car.axis === 0) {
        tgx = car.roadIdx * S - car.dir * off;
        tgz = car.z + car.dir * Ld;
      } else {
        tgx = car.x + car.dir * Ld;
        tgz = car.roadIdx * S + car.dir * off;
      }
      if (car.turn !== 0 && dist < 28) tv = Math.min(tv, policeChase ? 18 : 9);
      if (!policeChase && !panic && car.axis === 0 && car.ghostT <= 0) {
        const dEntry = (RAIL_MID - car.dir * 12 - car.z) * car.dir;
        if (dEntry > -3 && dEntry < 80 && game.rail.blocked(car.roadIdx * S)) tv = Math.min(tv, Math.max(0, (dEntry - 3) * 0.9));
      }
      if (!policeChase && !panic && car.role === "traffic" && car.ghostT <= 0) {
        const s = signalState(game.time, car.axis);
        if ((s === 2 || (s === 1 && dist > 9)) && dist > 14.2 && dist < 70) tv = Math.min(tv, Math.max(0, (dist - 15.3) * 0.9));
      }
    }
  }

  const desired = Math.atan2(tgx - car.x, tgz - car.z);
  const err = wrapAngle(desired - car.heading);
  steer = clamp(-err * (direct ? 2.2 : 1.7), -1, 1);

  if (car.ghostT > 0) car.ghostT -= dt;
  else {
    const lim = blockSpeed(game, car, hx, hz, vf, policeChase);
    if (lim < tv) {
      tv = lim;
      if (lim < 1 && Math.abs(vf) < 1.5) {
        car.blockedT += dt;
        if (car.blockedT > 6 && !policeChase) {
          car.ghostT = 4;
          car.blockedT = 0;
        }
      }
    } else car.blockedT = 0;
  }

  // stuck handling (police / panic reverse)
  if (car.revT > 0) {
    car.revT -= dt;
    car.throttle = -0.8;
    car.steerIn = -steer;
    return;
  }
  if (tv > 3 && Math.abs(vf) < 0.8) {
    car.stuckT += dt;
    if (car.stuckT > 1.6 && (policeChase || panic || car.ghostT > 0)) {
      car.stuckT = 0;
      car.revT = 1.1;
    }
  } else car.stuckT = 0;

  let thr = clamp((tv - vf) * 0.7, -1, 1);
  if (thr < 0 && vf < 0.6) thr = 0;
  if (tv < 0.4 && Math.abs(vf) < 2.5) car.hand = true;
  car.throttle = thr;
  car.steerIn = steer;
}

/* ------------------------------- update ------------------------------- */

export function updateCar(game: Game, car: Car, dt: number, night: number) {
  car.age += dt;
  car.crashCd -= dt;
  if (car.exploded) {
    car.wreckT += dt;
    car.throttle = 0;
    car.hand = true;
  } else if (car.stunT > 0) {
    car.stunT -= dt;
    car.throttle = 0;
    car.steerIn = 0;
    car.hand = true;
  } else if (car.driver === "ai") {
    driveAI(game, car, dt);
  } else if (car.driver === "none") {
    car.throttle = 0;
    car.steerIn = 0;
    car.hand = Math.abs(car.vf) < 4;
  }

  const prevVf = car.vf;
  stepPhysics(game, car, dt);

  // burning / smoke
  if (car.burning && !car.exploded) {
    car.burnT -= dt;
    game.fx.fire(car.x + Math.sin(car.heading) * 1.2, 1.0, car.z + Math.cos(car.heading) * 1.2, 1.2);
    game.fx.smoke(car.x, 1.2, car.z, 0.1, 1.3);
    if (car.burnT <= 0) explodeCar(game, car);
  } else if (!car.exploded && car.health < car.spec.hp * 0.3) {
    if (Math.random() < dt * 14) game.fx.smoke(car.x + Math.sin(car.heading) * 1.4, 1.0, car.z + Math.cos(car.heading) * 1.4, 0.35, 0.8);
  } else if (car.exploded && car.wreckT < 40 && Math.random() < dt * 6) {
    game.fx.fire(car.x, 0.8, car.z, 0.8);
    if (Math.random() < 0.5) game.fx.smoke(car.x, 1.0, car.z, 0.08, 1.4);
  }

  // drift smoke
  if ((car.slip > 4.5 || (car.hand && Math.abs(car.vf) > 9)) && Math.abs(car.vf) > 6 && !car.exploded) {
    const fx = Math.sin(car.heading),
      fz = Math.cos(car.heading);
    if (Math.random() < dt * 40) {
      const lx = Math.cos(car.heading),
        lz = -Math.sin(car.heading);
      for (const s of [-1, 1]) game.fx.tireSmoke(car.x - fx * 1.3 + lx * s * 0.85, car.z - fz * 1.3 + lz * s * 0.85);
    }
  }

  // paint damage
  const f = clamp(car.health / car.spec.hp, 0, 1);
  if (Math.abs(f - car.lastF) > 0.03 && !car.exploded) {
    car.lastF = f;
    car.model.paint.color.copy(car.baseColor).multiplyScalar(0.35 + 0.65 * f);
  }

  // visuals
  const m = car.model;
  if (car.kind === "boat") {
    const wl = waterLevelAt(car.x, car.z);
    const by = wl >= 0 ? Math.max(-0.1, wl - 0.28) + Math.sin(game.time * 1.7 + car.id) * 0.05 : 0;
    m.group.position.set(car.x, by, car.z);
    if (wl >= 0 && car.speed > 3 && Math.random() < dt * 40) {
      const bx = Math.sin(car.heading),
        bz = Math.cos(car.heading);
      game.fx.particles.emit(car.x - bx * 2.3 + (Math.random() - 0.5), wl + 0.1, car.z - bz * 2.3 + (Math.random() - 0.5), -bx * 1.5 + (Math.random() - 0.5), 1.2, -bz * 1.5 + (Math.random() - 0.5), 1.0, 0.5, 1.5, 0.85, 0.95, 1, 0.55, 0, 2, 0.8);
    }
  } else m.group.position.set(car.x, 0, car.z);
  m.group.rotation.y = car.heading;
  const acc = dt > 0 ? (car.vf - prevVf) / dt : 0;
  car.roll = damp(car.roll, clamp(car.yawRate * car.vf * 0.0035, -0.07, 0.07), 6, dt);
  car.pitch = damp(car.pitch, clamp(-acc * 0.0035, -0.05, 0.05), 6, dt);
  m.body.rotation.z = car.roll;
  m.body.rotation.x = car.pitch;
  const spinD = (car.vf * dt) / car.spec.wheelR;
  for (const w of m.wheels) {
    w.spin.rotation.x += spinD;
    if (w.front) w.pivot.rotation.y = -car.steer * 0.45;
  }
  const braking = car.throttle < -0.1 && car.vf > 0.5;
  m.tail.color.setHex(braking || car.hand ? 0xffffff : night > 0.3 ? 0xcc3030 : 0x772222);
  if (m.bar) {
    const on = car.siren || (car.role === "police" && car.chase && game.wanted > 0);
    const ph = Math.floor(game.time * 8) % 2 === 0;
    m.bar.red.color.setHex(on && ph ? 0xff2020 : 0x330808);
    m.bar.blue.color.setHex(on && !ph ? 0x3060ff : 0x080c33);
  }
}

export function setHeadlights(night: number) {
  setHeadlightBrightness(night > 0.3 ? 1 : 0.35);
}

export function carNear(game: Game, x: number, z: number, maxD: number): Car | null {
  let best: Car | null = null;
  let bd = maxD;
  for (const c of game.cars) {
    if (c.exploded || c.role === "wreck") continue;
    // distance to the car body (approx): distance to centre minus half-extents along axes
    const dx = x - c.x,
      dz = z - c.z;
    const fx = Math.sin(c.heading),
      fz = Math.cos(c.heading);
    const lf = Math.abs(dx * fx + dz * fz);
    const ll = Math.abs(dx * fz - dz * fx);
    const d = Math.hypot(Math.max(0, lf - c.spec.halfLen), Math.max(0, ll - c.spec.halfWid));
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}
