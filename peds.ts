import type { Game } from "./Game";
import { equipGun } from "./models";
import { createHuman, animateHuman, type HumanModel, type HumanOpts } from "./human";
import { S, SIDEWALK_LINE } from "./world";
import { clamp, lerp, wrapAngle } from "./util";
import type { Collider } from "./types";

export const cornerCoord = (u: number) => Math.floor(u / 2) * S + (u & 1 ? SIDEWALK_LINE : -SIDEWALK_LINE);
export function nearestCorner(x: number) {
  const g = Math.floor(x / S);
  let best = 2 * g;
  let bd = 1e9;
  for (let u = 2 * g - 2; u <= 2 * g + 3; u++) {
    const d = Math.abs(cornerCoord(u) - x);
    if (d < bd) {
      bd = d;
      best = u;
    }
  }
  return best;
}
const U_MIN = -1e7;
const U_MAX = 1e7;

export type PedState = "walk" | "flee" | "dead" | "chase" | "dance" | "talk";

const SKIN = [0xf1c8a5, 0xe0ac80, 0xc68642, 0x8d5524, 0x5a3825, 0xffdbb4];
const SHIRT = [0xc0392b, 0x2980b9, 0x27ae60, 0xf1c40f, 0x8e44ad, 0xecf0f1, 0x2c3e50, 0xe67e22, 0x16a085, 0xd35400, 0x95a5a6, 0x1abc9c];
const PANTS = [0x2c3e50, 0x34495e, 0x1b1b1b, 0x6c5b3a, 0x3d566e, 0x555b61, 0x7f8c8d];
const HAIR = [0x1a1410, 0x3b2a1a, 0x6b4a2b, 0xb58a3c, 0x888888, 0x111111, 0x7a2e1a];
const pickOf = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export class Ped {
  model: HumanModel;
  x = 0;
  z = 0;
  yaw = 0;
  vx = 0;
  vz = 0;
  state: PedState = "walk";
  health = 50;
  cop: boolean;
  tu = 0;
  tv = 0;
  du = 1;
  dv = 0;
  phase = Math.random() * 6;
  fleeT = 0;
  fdx = 0;
  fdz = 0;
  deadT = 0;
  fall = 0;
  shootCd = 1;
  age = 0;
  speed = 1.3 + Math.random() * 0.5;
  aim = 0;
  offscreenT = 0;
  stunT = 0;
  pitch = 120;
  voiceT = -10;

  club = false;
  keep = "";
  partner: Ped | null = null;
  talkCd = 3 + Math.random() * 10;
  speakT = 0;
  greeted = false;
  home: [number, number] = [0, 0];
  seed = Math.random() * 6.28;
  opts: HumanOpts;

  constructor(cop: boolean, override?: HumanOpts) {
    this.cop = cop;
    if (override) {
      this.opts = override;
      this.model = createHuman(override);
      this.pitch = 112 + Math.random() * 28;
    } else if (cop) {
      this.pitch = 98 + Math.random() * 24;
      this.opts = { skin: pickOf(SKIN), shirt: 0x1a2a4a, pants: 0x121a2e, hair: 0x111111, shoes: 0x0a0a0a, cop: true };
      this.model = createHuman(this.opts);
      equipGun(this.model, "pistol");
      this.health = 80;
      this.state = "chase";
    } else {
      const f = Math.random() < 0.45;
      this.pitch = f ? 205 + Math.random() * 35 : 112 + Math.random() * 28;
      this.opts = {
        skin: pickOf(SKIN),
        shirt: pickOf(SHIRT),
        pants: pickOf(PANTS),
        hair: pickOf(HAIR),
        female: f,
        glasses: Math.random() < 0.2,
        jacket: Math.random() < 0.3,
        shoes: pickOf([0x1c1c1c, 0x5b3a22, 0xdddddd]),
      };
      this.model = createHuman(this.opts);
    }
  }
}

/** push a circle out of nearby AABB colliders */
export function pushOut(cols: Collider[], p: { x: number; z: number }, r: number, y = -1) {
  for (const c of cols) {
    if (c.walk || y >= c.h - 0.15) continue;
    if (p.x < c.minX - r || p.x > c.maxX + r || p.z < c.minZ - r || p.z > c.maxZ + r) continue;
    const qx = clamp(p.x, c.minX, c.maxX);
    const qz = clamp(p.z, c.minZ, c.maxZ);
    const dx = p.x - qx,
      dz = p.z - qz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      p.x += (dx / d) * (r - d);
      p.z += (dz / d) * (r - d);
    } else {
      const l = p.x - c.minX,
        rt = c.maxX - p.x,
        t = p.z - c.minZ,
        b = c.maxZ - p.z;
      const m = Math.min(l, rt, t, b);
      if (m === l) p.x = c.minX - r;
      else if (m === rt) p.x = c.maxX + r;
      else if (m === t) p.z = c.minZ - r;
      else p.z = c.maxZ + r;
    }
  }
}

export interface Walker {
  tu: number;
  tv: number;
  du: number;
  dv: number;
}

export function chooseNext(p: Walker) {
  const opts: [number, number][] = [];
  const add = (du: number, dv: number) => {
    const nu = p.tu + du,
      nv = p.tv + dv;
    if (nu < U_MIN || nu > U_MAX || nv < U_MIN || nv > U_MAX) return;
    opts.push([du, dv]);
  };
  add(1, 0);
  add(-1, 0);
  add(0, 1);
  add(0, -1);
  if (!opts.length) return;
  const back = opts.findIndex((o) => o[0] === -p.du && o[1] === -p.dv);
  const straight = opts.findIndex((o) => o[0] === p.du && o[1] === p.dv);
  let pickIdx: number;
  const r = Math.random();
  if (straight >= 0 && r < 0.6) pickIdx = straight;
  else {
    const others = opts.map((_, i) => i).filter((i) => i !== back);
    pickIdx = others.length ? others[Math.floor(Math.random() * others.length)] : 0;
  }
  const [du, dv] = opts[pickIdx];
  p.du = du;
  p.dv = dv;
  p.tu += du;
  p.tv += dv;
}

export function placePedAtCorner(p: Walker & { x: number; z: number }, u: number, v: number) {
  p.x = cornerCoord(u);
  p.z = cornerCoord(v);
  p.tu = u;
  p.tv = v;
  const opts = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const o = opts[Math.floor(Math.random() * 4)];
  p.du = o[0];
  p.dv = o[1];
  chooseNext(p);
  p.du = p.tu - u;
  p.dv = p.tv - v;
}

export function randomCornerSpot(game: Game, minD: number, maxD: number, allowView: boolean) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = minD + Math.random() * (maxD - minD);
    const cx = game.focus.x + Math.cos(a) * d;
    const cz = game.focus.z + Math.sin(a) * d;
    const u = nearestCorner(cx);
    const v = nearestCorner(cz);
    if (u < U_MIN || u > U_MAX || v < U_MIN || v > U_MAX) continue;
    const x = cornerCoord(u),
      z = cornerCoord(v);
    if (!game.world.isLoadedAt(x, z)) continue;
    if (!allowView && game.inView(x, z, 90)) continue;
    return { u, v };
  }
  return null;
}

const _pp = { x: 0, z: 0 };

export function updatePed(game: Game, p: Ped, dt: number) {
  const m = p.model;
  if (p.state === "dead") {
    p.deadT += dt;
    p.fall = Math.min(1, p.fall + dt * 3.2);
    m.group.rotation.x = -p.fall * (Math.PI / 2) * 0.98;
    m.group.position.set(p.x, 0.14 * p.fall, p.z);
    m.group.rotation.y = p.yaw;
    if (p.deadT > 18) m.group.position.y -= (p.deadT - 18) * 0.15;
    return;
  }
  if (p.state === "dance") {
    p.age += dt;
    p.yaw += wrapAngle(Math.sin(p.seed) * 0.7 + Math.sin(game.time * 0.4 + p.seed) * 0.5 - p.yaw) * Math.min(1, dt * 2);
    animateHuman(m, p.seed, 0, 0, { pose: "dance", t: game.time });
    m.group.position.set(p.x, 0.04, p.z);
    m.group.rotation.set(0, p.yaw, 0);
    return;
  }
  p.age += dt;
  p.shootCd -= dt;
  p.talkCd -= dt;
  if (p.stunT > 0) {
    p.stunT -= dt;
    p.vx = p.vz = 0;
    animateHuman(m, 0, 0, 0);
    m.group.position.set(p.x, 0, p.z);
    return;
  }

  // cars: flee from fast cars close by, get hit by them
  for (const c of game.cars) {
    const dx = p.x - c.x,
      dz = p.z - c.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 144) continue;
    const sp = c.speed;
    if (sp < 2.5) continue;
    if (!p.cop && p.state !== "flee" && d2 < 100) {
      const fwd = (dx * c.vx + dz * c.vz) / (sp * Math.sqrt(d2) + 1e-6);
      if (fwd > 0.3) {
        p.state = "flee";
        p.fleeT = 3.5;
        const l = Math.hypot(dx, dz) || 1;
        // run sideways away from the car path
        const sx = -c.vz / sp,
          sz = c.vx / sp;
        const side = dx * sx + dz * sz > 0 ? 1 : -1;
        p.fdx = sx * side * 0.8 + (dx / l) * 0.4;
        p.fdz = sz * side * 0.8 + (dz / l) * 0.4;
      }
    }
    if (sp > 3.2) {
      const fx = Math.sin(c.heading),
        fz = Math.cos(c.heading);
      for (const o of c.spec.circles) {
        const ddx = p.x - (c.x + fx * o),
          ddz = p.z - (c.z + fz * o);
        if (ddx * ddx + ddz * ddz < (c.spec.circleR + 0.3) ** 2) {
          game.hurtPed(p, sp * 7, c.driver === "player", false, c.vx, c.vz);
          if ((p.state as PedState) === "dead") return;
        }
      }
    }
  }

  const colsNeeded = p.state !== "walk" || p.cop;
  let moving = 0;
  let spd = 0;

  if (p.cop) {
    const tg = game.playerPos();
    const dx = tg.x - p.x,
      dz = tg.z - p.z;
    const d = Math.hypot(dx, dz);
    const want = game.wanted > 0 && !game.stealth();
    let tx = dx,
      tz = dz;
    spd = 0;
    if (want) {
      if (d > 22) spd = 5.4;
      else if (d > 11) spd = 2.2;
    } else spd = 1.4;
    if (!want) {
      tx = p.fdx || 1;
      tz = p.fdz || 0;
    }
    const l = Math.hypot(tx, tz) || 1;
    p.vx = (tx / l) * spd;
    p.vz = (tz / l) * spd;
    p.aim = lerp(p.aim, want && d < 50 ? 1 : 0, Math.min(1, dt * 6));
    if (want && d < 48) {
      p.yaw += wrapAngle(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 10);
      if (p.shootCd <= 0 && game.lineClear(p.x, p.z, tg.x, tg.z)) {
        p.shootCd = 0.55 + Math.random() * 0.5;
        game.copShoot(p, d);
      }
    } else if (spd > 0.1) p.yaw += wrapAngle(Math.atan2(p.vx, p.vz) - p.yaw) * Math.min(1, dt * 8);
    moving = spd;
  } else if (p.state === "flee") {
    p.fleeT -= dt;
    spd = 5.4;
    const l = Math.hypot(p.fdx, p.fdz) || 1;
    p.vx = (p.fdx / l) * spd;
    p.vz = (p.fdz / l) * spd;
    p.yaw += wrapAngle(Math.atan2(p.vx, p.vz) - p.yaw) * Math.min(1, dt * 10);
    moving = spd;
    if (p.fleeT <= 0) {
      p.state = "walk";
      const u = nearestCorner(p.x),
        v = nearestCorner(p.z);
      const dxu = Math.abs(cornerCoord(u) - p.x),
        dzv = Math.abs(cornerCoord(v) - p.z);
      p.tu = clamp(u, U_MIN, U_MAX);
      p.tv = clamp(v, U_MIN, U_MAX);
      if (dxu < dzv) {
        p.du = 0;
        p.dv = 1;
      } else {
        p.du = 1;
        p.dv = 0;
      }
    }
  } else if (p.state === "talk") {
    const q = p.partner;
    if (!q || q.state !== "talk" || q.partner !== p) {
      p.state = "walk";
      p.partner = null;
    } else {
      p.vx = p.vz = 0;
      p.yaw += wrapAngle(Math.atan2(q.x - p.x, q.z - p.z) - p.yaw) * Math.min(1, dt * 6);
    }
  } else {
    const tx = cornerCoord(p.tu),
      tz = cornerCoord(p.tv);
    const dx = tx - p.x,
      dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.6) {
      chooseNext(p);
    } else {
      spd = p.speed;
      p.vx = (dx / d) * spd;
      p.vz = (dz / d) * spd;
      p.yaw += wrapAngle(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 7);
      moving = spd;
    }
  }

  // stop for nearby cars in front (basic politeness when crossing)
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  if (colsNeeded) {
    _pp.x = p.x;
    _pp.z = p.z;
    pushOut(game.world.nearColliders(p.x, p.z, game.colTmp), _pp, 0.38);
    p.x = _pp.x;
    p.z = _pp.z;
  }
  p.phase += dt * (moving * 2.1 + 0.001);
  animateHuman(m, p.phase, moving > 0.1 ? clamp(moving / 6.5, 0.12, 1) : 0, p.aim, { t: game.time });
  if (p.state === "talk" && p.speakT > 0) {
    p.speakT -= dt;
    const sg = Math.sin(game.time * 6 + p.seed);
    m.armR.rotation.x = -0.9 + sg * 0.3;
    m.foreR.rotation.x = -1.1 + sg * 0.25;
    m.body.rotation.y = Math.sin(game.time * 2.2 + p.seed) * 0.15;
  }
  m.group.position.set(p.x, 0, p.z);
  m.group.rotation.set(0, p.yaw, 0);
}
