import * as THREE from "three";
import type { Game } from "./Game";
import { createHuman, animateHuman, placeHuman, disposeHuman, type HumanModel, type HumanOpts } from "./human";
import { equipGun, part, mergeParts, vertexMat } from "./models";
import { CAMP, inCamp, type Chunk } from "./world";
import { pushOut } from "./peds";
import { damageCar } from "./cars";
import { clamp, damp, wrapAngle } from "./util";
import type { Target } from "./targets";

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cyl = (r: number, h: number, s = 10) => new THREE.CylinderGeometry(r, r, h, s);
const sph = (r: number) => new THREE.SphereGeometry(r, 12, 10);

const SKIN = [0xf1c8a5, 0xe0ac80, 0xc68642, 0x8d5524, 0x5a3825];

function steerPoint(sx: number, sz: number, tx: number, tz: number): [number, number] {
  const si = inCamp(sx, sz),
    ti = inCamp(tx, tz);
  if (si === ti) return [tx, tz];
  const G1 = CAMP.gateIn,
    G0 = CAMP.gateOut;
  if (si && !ti) return sx > 217 || Math.abs(sz - 50) > 6 ? [G1.x, G1.z] : [G0.x, G0.z];
  return sx < 209 && Math.abs(sz - 50) <= 6 ? [G1.x, G1.z] : [G0.x, G0.z];
}

/* ------------------------------ SOLDIER ------------------------------ */

export class Soldier implements Target {
  type = "soldier" as const;
  shape = "cyl" as const;
  r = 0.42;
  hl = 0;
  h = 1.85;
  heading = 0;
  x = 0;
  y = 0;
  z = 0;
  alive = true;
  model: HumanModel;
  health = 70;
  guard = false;
  route: [number, number][] = [];
  wp = 0;
  yaw = 0;
  phase = Math.random() * 6;
  fireCd = 1;
  alertT = 0;
  seen = false;
  lastX = 0;
  lastZ = 0;
  losT = Math.random() * 0.3;
  deadT = 0;
  fall = 0;
  aim = 0;
  key = "";
  pitch = 95 + Math.random() * 30;
  voiceT = -10;

  opts: HumanOpts;

  constructor() {
    this.opts = { skin: SKIN[Math.floor(Math.random() * SKIN.length)], shirt: 0x4f5f3a, pants: 0x3f4a30, hair: 0x1a1410, shoes: 0x111111, helmet: 0x3b4a2b, vest: 0x2f3b24 };
    this.model = createHuman(this.opts);
    equipGun(this.model, "rifle");
  }

  hurt(game: Game, dmg: number, byPlayer: boolean, head: boolean, dx: number, dz: number) {
    if (!this.alive) return;
    if (byPlayer) game.mil.provoke(game);
    this.health -= head ? dmg * 3 : dmg;
    this.alertT = 10;
    this.lastX = game.player.x;
    this.lastZ = game.player.z;
    game.cry(this.x, this.z, this.pitch, this.health <= 0, this, "Soldier");
    if (this.health <= 0) {
      this.alive = false;
      this.fall = 0;
      this.deadT = 0;
      if (Math.hypot(dx, dz) > 3) this.yaw = Math.atan2(dx, dz) + Math.PI;
      if (byPlayer) game.player.money += 80;
      game.sfxAt("hit", this.x, this.z, 0.8);
    }
  }
}

/* ------------------------------- TANK -------------------------------- */

function makeTank() {
  const mat = vertexMat();
  const ol = 0x59653f,
    ol2 = 0x4a5534,
    dk = 0x23271b,
    trk = 0x17171a;
  const group = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [
    part(box(3.0, 0.8, 6.4), ol, 0, 1.0, 0),
    part(box(3.0, 0.7, 1.8), ol, 0, 1.05, 3.5, 0.45),
    part(box(2.6, 0.4, 1.2), ol2, 0, 1.45, -2.4),
    part(box(0.9, 0.12, 0.8), dk, 0.6, 1.58, -2.4),
  ];
  for (const sd of [-1, 1]) {
    parts.push(part(box(0.8, 1.05, 7.0), trk, sd * 1.8, 0.55, 0));
    parts.push(part(box(0.1, 0.65, 6.0), ol2, sd * 2.25, 0.95, -0.2));
    for (const z of [-2.8, -1.4, 0, 1.4, 2.8]) parts.push(part(cyl(0.42, 0.9, 10), 0x2b2b2e, sd * 1.8, 0.45, z, 0, 0, Math.PI / 2));
  }
  const hull = new THREE.Mesh(mergeParts(parts), mat);
  hull.castShadow = true;
  group.add(hull);
  const turret = new THREE.Group();
  turret.position.set(0, 1.45, -0.2);
  const tm = new THREE.Mesh(
    mergeParts([
      part(box(2.2, 0.9, 3.0), ol, 0, 0.45, 0),
      part(box(2.2, 0.6, 1.0), ol, 0, 0.5, 1.7, 0.5),
      part(cyl(0.38, 0.18, 10), ol2, 0.5, 0.98, -0.5),
      part(cyl(0.05, 0.8, 6), dk, 0.5, 1.3, -0.1, Math.PI / 2),
      part(cyl(0.02, 2.4, 4), dk, -0.9, 1.9, -1.2),
    ]),
    mat
  );
  tm.castShadow = true;
  turret.add(tm);
  const barrel = new THREE.Group();
  barrel.position.set(0, 0.6, 1.8);
  const bm = new THREE.Mesh(mergeParts([part(cyl(0.12, 4.4, 10), dk, 0, 0, 2.2, Math.PI / 2), part(cyl(0.2, 0.5, 10), dk, 0, 0, 4.4, Math.PI / 2), part(box(0.7, 0.6, 0.5), ol2, 0, 0, 0.1)]), mat);
  bm.castShadow = true;
  barrel.add(bm);
  turret.add(barrel);
  group.add(turret);
  return { group, turret, barrel };
}

export class Tank implements Target {
  type = "tank" as const;
  shape = "box" as const;
  r = 1.8;
  hl = 3.7;
  h = 2.7;
  heading = 0;
  x = 0;
  y = 0;
  z = 0;
  alive = true;
  health = 520;
  group: THREE.Group;
  turret: THREE.Group;
  barrel: THREE.Group;
  route: [number, number][] = [];
  wp = 0;
  turretYaw = 0;
  fireCd = 2;
  seen = false;
  losT = Math.random() * 0.4;
  wreckT = 0;
  recoil = 0;
  key = "";
  vf = 0;
  vx = 0;
  vz = 0;
  piloted = false;

  constructor() {
    const m = makeTank();
    this.group = m.group;
    this.turret = m.turret;
    this.barrel = m.barrel;
  }

  hurt(game: Game, dmg: number, byPlayer: boolean, _head: boolean, _dx: number, _dz: number) {
    if (!this.alive) return;
    if (byPlayer) game.mil.provoke(game);
    this.health -= dmg * 0.5;
    if (this.health <= 0) {
      this.alive = false;
      this.wreckT = 0;
      if (byPlayer) {
        game.player.money += 800;
        game.notify("Tank destroyed!  +$800");
      }
      const charred = new THREE.MeshStandardMaterial({ color: 0x1b1a18, roughness: 1 });
      this.group.traverse((o) => {
        const me = o as THREE.Mesh;
        if (me.isMesh) me.material = charred;
      });
      this.turret.rotation.y += 0.7;
      this.barrel.rotation.x = 0.3;
      game.explode(this.x, 1.6, this.z, 9, 110, byPlayer);
    }
  }
}

/* ---------------------------- HELICOPTER ----------------------------- */

function makeHeli(army: boolean) {
  const mat = vertexMat();
  const body = army ? 0x4d5b36 : 0xf2f2f4;
  const acc = army ? 0x2f3a22 : 0x1f4fd0;
  const glass = 0x10202c;
  const dk = 0x1b1c1e;
  const group = new THREE.Group();
  group.rotation.order = "YXZ";
  const parts: THREE.BufferGeometry[] = [
    part(sph(1), body, 0, 1.5, 0, 0, 0, 0, 1.15, 1.2, 2.5),
    part(sph(1), glass, 0, 1.7, 1.2, 0, 0, 0, 0.95, 0.85, 1.25),
    part(new THREE.CylinderGeometry(0.28, 0.12, 4.6, 8), body, 0, 1.9, -4.3, Math.PI / 2),
    part(box(0.1, 1.3, 0.9), acc, 0, 2.5, -6.2),
    part(box(1.6, 0.08, 0.5), body, 0, 2.0, -6.0),
    part(box(1.2, 0.5, 1.4), acc, 0, 2.7, -0.3),
    part(cyl(0.1, 0.6, 6), dk, 0, 3.0, -0.3),
  ];
  for (const sd of [-1, 1]) {
    parts.push(part(cyl(0.05, 3.2, 6), dk, sd * 0.9, 0.1, 0.2, Math.PI / 2));
    parts.push(part(box(0.06, 1.0, 0.06), dk, sd * 0.9, 0.6, 0.9));
    parts.push(part(box(0.06, 1.0, 0.06), dk, sd * 0.9, 0.6, -0.6));
    if (army) parts.push(part(box(0.18, 0.18, 1.0), dk, sd * 1.1, 0.9, 0.9));
  }
  const fus = new THREE.Mesh(mergeParts(parts), mat);
  fus.castShadow = true;
  group.add(fus);
  const rotor = new THREE.Group();
  rotor.position.set(0, 3.35, -0.3);
  rotor.add(new THREE.Mesh(mergeParts([part(box(13, 0.05, 0.35), dk, 0, 0, 0), part(box(0.35, 0.05, 13), dk, 0, 0, 0)]), mat));
  const discMat = new THREE.MeshBasicMaterial({ color: 0xcfd4da, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(6.5, 24), discMat);
  disc.rotation.x = -Math.PI / 2;
  rotor.add(disc);
  group.add(rotor);
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.2, 2.5, -6.3);
  tailRotor.add(new THREE.Mesh(mergeParts([part(box(0.05, 1.5, 0.1), dk, 0, 0, 0), part(box(0.05, 0.1, 1.5), dk, 0, 0, 0)]), mat));
  group.add(tailRotor);
  return { group, rotor, tailRotor, disc: discMat };
}

type HeliState = "parked" | "rise" | "attack" | "return" | "land" | "fall" | "wreck" | "leave" | "piloted";

export class Heli implements Target {
  type = "heli" as const;
  shape = "sph" as const;
  r = 2.8;
  hl = 0;
  h = 3.0;
  heading = 0;
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  alive = true;
  health = 300;
  army: boolean;
  state: HeliState = "parked";
  group: THREE.Group;
  rotor: THREE.Group;
  tailRotor: THREE.Group;
  disc: THREE.MeshBasicMaterial;
  rs = 2;
  orbit = Math.random() * 6;
  fireCd = 1;
  side = 1;
  pad: [number, number] = [0, 0];
  wreckT = 0;
  stateT = 0;
  key = "";
  vf = 0;
  piloted = false;

  constructor(army: boolean) {
    this.army = army;
    const m = makeHeli(army);
    this.group = m.group;
    this.rotor = m.rotor;
    this.tailRotor = m.tailRotor;
    this.disc = m.disc;
  }

  hurt(game: Game, dmg: number, byPlayer: boolean, _head: boolean, _dx: number, _dz: number) {
    if (!this.alive) return;
    if (byPlayer && this.army) game.mil.provoke(game);
    this.health -= dmg * 0.6;
    if (this.health <= 0) {
      this.alive = false;
      this.state = "fall";
      this.stateT = 0;
      if (byPlayer) {
        game.player.money += 600;
        game.notify("Helicopter shot down!  +$600");
      }
    }
  }
}

/* ------------------------------ SYSTEM ------------------------------- */

const _v = new THREE.Vector3();

export class MilSystem {
  group = new THREE.Group();
  soldiers: Soldier[] = [];
  tanks: Tank[] = [];
  helis: Heli[] = [];
  private warnT = -100;
  hostile = false;
  hostileT = 0;

  /** the army only fights back after the player has hurt someone inside the base */
  provoke(game: Game) {
    if (!this.hostile) {
      this.hostile = true;
      game.notify("You attacked the army — now they are fighting back!");
      let best: Soldier | null = null;
      let bd = 1e9;
      for (const s of this.soldiers) {
        if (!s.alive) continue;
        const d = Math.hypot(s.x - game.focus.x, s.z - game.focus.z);
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      if (best) game.say(best.x, best.z, "Intruder alert! Intruder alert!", best.pitch, "Soldier", { urgent: true, range: 120 });
    }
    this.hostileT = 0;
  }

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  targets(out: Target[]) {
    for (const s of this.soldiers) if (s.alive) out.push(s);
    for (const t of this.tanks) if (t.alive) out.push(t);
    for (const h of this.helis) if (h.alive) out.push(h);
  }

  onChunk(_game: Game, c: Chunk) {
    if (c.district === "military") this.spawnCamp(c.bi + "," + c.bj);
  }

  removeChunk(key: string) {
    for (const s of [...this.soldiers]) if (s.key === key) this.removeSoldier(s);
    for (const t of [...this.tanks]) if (t.key === key && !t.piloted) this.removeTank(t);
    for (const h of [...this.helis]) if (h.key === key && !h.piloted) this.removeHeli(h);
  }

  private removeSoldier(s: Soldier) {
    this.group.remove(s.model.group);
    disposeHuman(s.model);
    const i = this.soldiers.indexOf(s);
    if (i >= 0) this.soldiers.splice(i, 1);
  }
  private removeTank(t: Tank) {
    this.group.remove(t.group);
    t.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    const i = this.tanks.indexOf(t);
    if (i >= 0) this.tanks.splice(i, 1);
  }
  private removeHeli(h: Heli) {
    this.group.remove(h.group);
    h.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    const i = this.helis.indexOf(h);
    if (i >= 0) this.helis.splice(i, 1);
  }

  private addSoldier(key: string, x: number, z: number, y: number, guard: boolean, yaw: number, route: [number, number][] = []) {
    const s = new Soldier();
    s.key = key;
    s.x = x;
    s.z = z;
    s.y = y;
    s.guard = guard;
    s.yaw = yaw;
    s.route = route;
    s.wp = Math.floor(Math.random() * Math.max(1, route.length));
    this.soldiers.push(s);
    this.group.add(s.model.group);
  }

  private spawnCamp(key: string) {
    // tower guards (high up) + gate guards + tent guards
    for (const [tx, tz] of CAMP.towers) this.addSoldier(key, tx, tz, 7.25, true, Math.atan2(CAMP.cx - tx, CAMP.cz - tz) + Math.PI);
    for (const [gx, gz] of [[219, 44], [219, 56], [225, 40], [225, 60]] as [number, number][]) this.addSoldier(key, gx, gz, 0, true, -Math.PI / 2);
    for (const [gx, gz] of [[236, 76], [246, 76], [256, 50], [270, 44]] as [number, number][]) this.addSoldier(key, gx, gz, 0, true, Math.random() * 6);
    // patrols inside the walls
    const L = CAMP.loop;
    for (let i = 0; i < 8; i++) {
      const off = i % 4;
      const route: [number, number][] = [0, 1, 2, 3].map((k) => L[(k + off) % 4]).map(([x, z]) => [x + (Math.random() - 0.5) * 6, z + (Math.random() - 0.5) * 6] as [number, number]);
      const sp = route[0];
      this.addSoldier(key, sp[0], sp[1], 0, false, Math.random() * 6, route);
    }
    // tanks
    for (let i = 0; i < 3; i++) {
      const t = new Tank();
      t.key = key;
      const route: [number, number][] = [0, 1, 2, 3].map((k) => L[(k + i + 1) % 4]);
      t.route = i % 2 === 0 ? route : [...route].reverse();
      t.wp = 1;
      t.x = t.route[0][0];
      t.z = t.route[0][1];
      t.heading = Math.atan2(t.route[1][0] - t.x, t.route[1][1] - t.z);
      t.turretYaw = t.heading;
      this.tanks.push(t);
      this.group.add(t.group);
    }
    // helicopters on the pads
    for (const [px, pz] of CAMP.pads) {
      const h = new Heli(true);
      h.key = key;
      h.pad = [px, pz];
      h.x = px;
      h.z = pz;
      h.y = 0.15;
      h.heading = -Math.PI / 2;
      this.helis.push(h);
      this.group.add(h.group);
    }
  }

  /* --------------------------------------------------------------- */

  update(game: Game, dt: number) {
    const pp = game.playerPos();
    const py = game.playerY();
    const fx = game.focus.x,
      fz = game.focus.z;
    const dCamp = Math.hypot(pp.x - CAMP.cx, pp.z - CAMP.cz);
    if (dCamp < 150 && game.time - this.warnT > 45 && this.soldiers.length > 0) {
      this.warnT = game.time;
      game.notify("ARMY BASE: soldiers, tanks & helicopters will NOT hurt you unless you attack them first.");
    }
    if (this.hostile) {
      if (dCamp > 260 || game.player.dead) this.hostileT += dt;
      else this.hostileT = 0;
      if (this.hostileT > 12) {
        this.hostile = false;
        this.hostileT = 0;
      }
    }
    for (const s of [...this.soldiers]) {
      const dF = Math.hypot(s.x - fx, s.z - fz);
      s.model.group.visible = dF < 240;
      if (!s.alive) {
        this.updSoldier(game, s, dt, pp, py);
        if (s.deadT > 40) this.removeSoldier(s);
        continue;
      }
      if (dF > 320) continue;
      this.updSoldier(game, s, dt, pp, py);
    }
    for (const t of this.tanks) {
      const dF = Math.hypot(t.x - fx, t.z - fz);
      t.group.visible = dF < 300;
      if (t.piloted) continue;
      if (dF > 340 && t.alive) continue;
      this.updTank(game, t, dt, pp, py);
    }
    let rotorVol = 0;
    for (const h of [...this.helis]) {
      const dF = Math.hypot(h.x - fx, h.z - fz);
      h.group.visible = dF < 420;
      this.updHeli(game, h, dt, pp, py, dCamp);
      if (h.state !== "parked" && h.state !== "wreck") rotorVol = Math.max(rotorVol, Math.pow(clamp(1 - dF / 260, 0, 1), 1.3));
      if (h.state === "wreck" && h.wreckT > 60 && dF > 120) this.removeHeli(h);
    }
    game.sfx.rotor(rotorVol);
    // police helicopter for 3+ stars
    const pol = this.helis.find((h) => !h.army && h.state !== "wreck" && h.state !== "fall");
    if (game.wanted >= 3 && !pol && !game.player.dead) {
      const h = new Heli(false);
      const a = Math.random() * 6.28;
      h.x = pp.x + Math.cos(a) * 140;
      h.z = pp.z + Math.sin(a) * 140;
      h.y = 38;
      h.state = "attack";
      h.rs = 40;
      h.health = 240;
      this.helis.push(h);
      this.group.add(h.group);
    } else if (game.wanted < 3 && pol && pol.state === "attack") {
      pol.state = "leave";
      pol.stateT = 0;
    }
    this.collide(game);
  }

  private updSoldier(game: Game, s: Soldier, dt: number, pp: { x: number; z: number; vx: number; vz: number }, py: number) {
    const m = s.model;
    if (!s.alive) {
      s.deadT += dt;
      s.fall = Math.min(1, s.fall + dt * 3);
      m.group.rotation.set(-s.fall * 1.5, s.yaw, 0);
      m.group.position.set(s.x, s.y + 0.14 * s.fall, s.z);
      return;
    }
    const dx = pp.x - s.x,
      dz = pp.z - s.z;
    const d = Math.hypot(dx, dz);
    s.losT -= dt;
    if (s.losT <= 0) {
      s.losT = 0.28 + Math.random() * 0.15;
      s.seen = this.hostile && !game.stealth() && !game.player.dead && d < 95 && game.canSee(s.x, s.y + 1.55, s.z, pp.x, py, pp.z);
      if (s.seen) {
        s.alertT = 8;
        s.lastX = pp.x;
        s.lastZ = pp.z;
      }
    }
    s.alertT -= dt;
    s.fireCd -= dt;
    let speed = 0,
      mx = 0,
      mz = 0,
      aimOn = false;
    const engaged = this.hostile && !game.stealth() && s.alertT > 0 && !game.player.dead;
    if (engaged) {
      if (s.seen) {
        aimOn = true;
        s.yaw += wrapAngle(Math.atan2(dx, dz) - s.yaw) * Math.min(1, dt * 12);
      }
      const far = Math.hypot(s.x - CAMP.cx, s.z - CAMP.cz) > 150;
      if (!s.guard && (!s.seen || d > 24) && !far) {
        const tg = steerPoint(s.x, s.z, s.seen ? pp.x : s.lastX, s.seen ? pp.z : s.lastZ);
        const ddx = tg[0] - s.x,
          ddz = tg[1] - s.z;
        const dd = Math.hypot(ddx, ddz) || 1;
        if (dd > 1) {
          mx = ddx / dd;
          mz = ddz / dd;
          speed = 3.8;
        }
        if (!aimOn) s.yaw += wrapAngle(Math.atan2(ddx, ddz) - s.yaw) * Math.min(1, dt * 8);
      } else if (!s.guard && s.seen && d < 9) {
        mx = -dx / (d || 1);
        mz = -dz / (d || 1);
        speed = 2.2;
      }
      if (s.seen && s.fireCd <= 0 && s.aim > 0.7) {
        s.fireCd = 0.9 + Math.random() * 1.0;
        m.group.updateMatrixWorld(true);
        if (m.muzzle) m.muzzle.getWorldPosition(_v);
        else _v.set(s.x, s.y + 1.4, s.z);
        game.enemyLaser(_v.x, _v.y, _v.z, 0.38, 3.5, Math.random() < 0.5 ? 0xff2a2a : 0x2aff5a);
      }
    } else if (!s.guard && s.route.length) {
      const w = s.route[s.wp];
      const tg = steerPoint(s.x, s.z, w[0], w[1]);
      const ddx = tg[0] - s.x,
        ddz = tg[1] - s.z;
      const dd = Math.hypot(ddx, ddz);
      if (Math.hypot(w[0] - s.x, w[1] - s.z) < 1.4) s.wp = (s.wp + 1) % s.route.length;
      else if (dd > 0.2) {
        mx = ddx / dd;
        mz = ddz / dd;
        speed = 1.4;
        s.yaw += wrapAngle(Math.atan2(ddx, ddz) - s.yaw) * Math.min(1, dt * 6);
      }
    } else if (s.guard) {
      s.yaw += Math.sin(game.time * 0.5 + s.phase) * 0.15 * dt;
    }
    if (speed > 0) {
      s.x += mx * speed * dt;
      s.z += mz * speed * dt;
      const tmp = { x: s.x, z: s.z };
      pushOut(game.world.nearColliders(s.x, s.z, game.colTmp), tmp, 0.4, s.y);
      s.x = tmp.x;
      s.z = tmp.z;
    }
    // run over by fast cars
    for (const c of game.cars) {
      const cx = s.x - c.x,
        cz = s.z - c.z;
      if (cx * cx + cz * cz > 100 || c.speed < 3.2 || s.y > 0.5) continue;
      const fxx = Math.sin(c.heading),
        fzz = Math.cos(c.heading);
      for (const o of c.spec.circles) {
        const ddx = s.x - (c.x + fxx * o),
          ddz = s.z - (c.z + fzz * o);
        if (ddx * ddx + ddz * ddz < (c.spec.circleR + 0.3) ** 2) {
          s.hurt(game, c.speed * 7, c.driver === "player", false, c.vx, c.vz);
          break;
        }
      }
      if (!s.alive) return;
    }
    s.aim = damp(s.aim, aimOn ? 1 : 0, 10, dt);
    s.phase += dt * (speed * 1.8 + 0.001);
    animateHuman(m, s.phase, speed > 0.1 ? clamp(speed / 6.6, 0.12, 1) : 0, s.aim, { pitch: 0.05, t: game.time });
    placeHuman(m, s.x, s.y, s.z, s.yaw, 0);
  }

  private updTank(game: Game, t: Tank, dt: number, pp: { x: number; z: number; vx: number; vz: number }, py: number) {
    if (!t.alive) {
      t.wreckT += dt;
      if (Math.random() < dt * 5) {
        game.fx.fire(t.x, 1.6, t.z, 0.9);
        game.fx.smoke(t.x, 2, t.z, 0.08, 1.4);
      }
      t.group.position.set(t.x, 0, t.z);
      t.group.rotation.y = t.heading;
      return;
    }
    const dx = pp.x - t.x,
      dz = pp.z - t.z;
    const d = Math.hypot(dx, dz);
    t.losT -= dt;
    if (t.losT <= 0) {
      t.losT = 0.4;
      t.seen = this.hostile && !game.stealth() && !game.player.dead && d < 125 && game.canSee(t.x, 2.8, t.z, pp.x, py, pp.z);
    }
    t.fireCd -= dt;
    const aimYaw = Math.atan2(dx, dz);
    const want = t.seen ? aimYaw : t.heading;
    const dy = clamp(wrapAngle(want - t.turretYaw), -1.3 * dt, 1.3 * dt);
    t.turretYaw += dy;
    let speed = 0;
    if (!t.seen && t.route.length) {
      const w = t.route[t.wp];
      const ddx = w[0] - t.x,
        ddz = w[1] - t.z;
      const dd = Math.hypot(ddx, ddz);
      if (dd < 3) t.wp = (t.wp + 1) % t.route.length;
      else {
        const dh = wrapAngle(Math.atan2(ddx, ddz) - t.heading);
        t.heading += clamp(dh, -0.9 * dt, 0.9 * dt);
        speed = 3.6 * clamp(1 - Math.abs(dh) / 1.1, 0, 1);
      }
    }
    if (speed > 0) {
      t.x += Math.sin(t.heading) * speed * dt;
      t.z += Math.cos(t.heading) * speed * dt;
    }
    if (t.seen && t.fireCd <= 0 && Math.abs(wrapAngle(aimYaw - t.turretYaw)) < 0.09) {
      t.fireCd = 4.6;
      t.recoil = 0.5;
      const ox = t.x + Math.sin(t.turretYaw) * 6.2,
        oz = t.z + Math.cos(t.turretYaw) * 6.2;
      const spread = 3 + d * 0.05;
      const lead = d / 52;
      const dir = new THREE.Vector3(pp.x + pp.vx * lead + (Math.random() - 0.5) * spread - ox, py - 2.7, pp.z + pp.vz * lead + (Math.random() - 0.5) * spread - oz).normalize();
      game.spawnShell(_v.set(ox, 2.7, oz), dir);
      game.fx.muzzle(ox, 2.7, oz, dir.x, dir.y, dir.z, 2.6);
      game.sfxAt("rpg", t.x, t.z, 1);
      game.fx.shake = Math.max(game.fx.shake, 0.35 * clamp(1 - d / 100, 0, 1));
    }
    t.recoil = Math.max(0, t.recoil - dt * 1.2);
    t.barrel.position.z = 1.8 - t.recoil;
    t.barrel.rotation.x = -clamp(Math.atan2(py - 2.7, Math.max(8, d)), -0.08, 0.35);
    t.turret.rotation.y = t.turretYaw - t.heading;
    t.group.position.set(t.x, 0, t.z);
    t.group.rotation.y = t.heading;
  }

  private updHeli(game: Game, h: Heli, dt: number, pp: { x: number; z: number; vx: number; vz: number }, py: number, dCamp: number) {
    h.stateT += dt;
    const g = h.group;
    if (h.state === "piloted") {
      h.rs = damp(h.rs, 40, 0.8, dt);
      h.rotor.rotation.y += h.rs * dt;
      h.tailRotor.rotation.x += h.rs * 1.4 * dt;
      h.disc.opacity = clamp((h.rs - 8) / 32, 0, 1) * 0.16;
      return;
    }
    const dxp = pp.x - h.x,
      dzp = pp.z - h.z;
    const dp = Math.hypot(dxp, dzp);
    let tx = h.x,
      tz = h.z,
      ty = h.y;
    let rsT = 3;
    let speedMax = 18;
    switch (h.state) {
      case "parked":
        h.y = 0.15;
        rsT = 2;
        if (this.hostile && dCamp < 160 && !game.player.dead && h.alive) {
          h.state = "rise";
          h.stateT = 0;
        }
        break;
      case "rise":
        rsT = 40;
        if (h.rs > 25) h.y += 5 * dt;
        if (h.y > 22) h.state = "attack";
        break;
      case "attack": {
        rsT = 40;
        h.orbit += dt * 0.32;
        const R = h.army ? 32 : 38;
        tx = pp.x + Math.cos(h.orbit) * R;
        tz = pp.z + Math.sin(h.orbit) * R;
        ty = (h.army ? 24 : 34) + Math.sin(game.time * 0.6) * 3;
        if (h.army && (dCamp > 330 || game.player.dead || !this.hostile)) {
          h.state = "return";
          h.stateT = 0;
        }
        if (game.player.dead && !h.army) {
          h.state = "leave";
          h.stateT = 0;
        }
        h.fireCd -= dt;
        if (h.fireCd <= 0 && dp < 120 && !game.player.dead && (this.hostile || !h.army) && !game.stealth()) {
          h.fireCd = 5; // helicopters fire once every 5 seconds
          h.side = -h.side;
          const fxv = Math.sin(h.heading),
            fzv = Math.cos(h.heading);
          const lxv = Math.cos(h.heading),
            lzv = -Math.sin(h.heading);
          const ox = h.x + lxv * h.side * 1.1 + fxv * 1.4,
            oz = h.z + lzv * h.side * 1.1 + fzv * 1.4,
            oy = h.y + 0.9;
          if (game.canSee(ox, oy, oz, pp.x, py, pp.z)) game.enemyLaser(ox, oy, oz, 0.3, 2.5, h.army ? 0xff2a2a : 0x7fb2ff);
        }
        break;
      }
      case "return":
        rsT = 40;
        tx = h.pad[0];
        tz = h.pad[1];
        ty = 22;
        if (Math.hypot(h.x - tx, h.z - tz) < 3) {
          h.state = "land";
          h.stateT = 0;
        }
        if (dCamp < 160 && !game.player.dead) h.state = "attack";
        break;
      case "land":
        rsT = 40;
        h.vx = h.vy = h.vz = 0;
        h.y = Math.max(0.15, h.y - 4.5 * dt);
        h.x = damp(h.x, h.pad[0], 2, dt);
        h.z = damp(h.z, h.pad[1], 2, dt);
        if (h.y <= 0.2) {
          h.state = "parked";
          h.heading = -Math.PI / 2;
        }
        break;
      case "leave":
        rsT = 40;
        tx = h.x + (h.x - pp.x) * 3;
        tz = h.z + (h.z - pp.z) * 3;
        ty = 60;
        speedMax = 26;
        if (h.stateT > 14 && !this.inViewDist(game, h)) this.removeHeli(h);
        break;
      case "fall":
        rsT = 10;
        h.vy -= 22 * dt;
        h.y += h.vy * dt;
        h.x += h.vx * dt;
        h.z += h.vz * dt;
        h.heading += 4 * dt;
        if (Math.random() < dt * 30) {
          game.fx.fire(h.x, h.y + 1.5, h.z, 0.9);
          game.fx.smoke(h.x, h.y + 2, h.z, 0.1, 1.3);
        }
        if (h.y <= 0.2) {
          h.y = 0.2;
          h.state = "wreck";
          h.wreckT = 0;
          const charred = new THREE.MeshStandardMaterial({ color: 0x1b1a18, roughness: 1 });
          g.traverse((o) => {
            const me = o as THREE.Mesh;
            if (me.isMesh && me.material !== h.disc) me.material = charred;
          });
          h.disc.opacity = 0;
          game.explode(h.x, 1.2, h.z, 10, 100, false);
        }
        break;
      case "wreck":
        h.wreckT += dt;
        h.rs = 0;
        if (Math.random() < dt * 5) {
          game.fx.fire(h.x, 1.2, h.z, 0.8);
          game.fx.smoke(h.x, 1.8, h.z, 0.08, 1.3);
        }
        break;
    }
    if (h.state === "rise" || h.state === "attack" || h.state === "return" || h.state === "leave") {
      // fly toward the target point with simple damped velocity
      const ddx = tx - h.x,
        ddz = tz - h.z,
        ddy = ty - h.y;
      h.vx = damp(h.vx, clamp(ddx * 0.7, -speedMax, speedMax), 1.4, dt);
      h.vz = damp(h.vz, clamp(ddz * 0.7, -speedMax, speedMax), 1.4, dt);
      h.vy = damp(h.vy, clamp(ddy * 0.6, -6, 6), 1.6, dt);
      if (h.state !== "rise") h.y += h.vy * dt;
      if (h.state !== "rise" || h.rs > 25) {
        h.x += h.vx * dt;
        h.z += h.vz * dt;
      }
      if (h.state === "attack") {
        const want = Math.atan2(dxp, dzp);
        h.heading += wrapAngle(want - h.heading) * Math.min(1, dt * 2.5);
      } else if (Math.hypot(h.vx, h.vz) > 2) h.heading += wrapAngle(Math.atan2(h.vx, h.vz) - h.heading) * Math.min(1, dt * 2);
    }
    h.rs = damp(h.rs, rsT, 0.8, dt);
    h.rotor.rotation.y += h.rs * dt;
    h.tailRotor.rotation.x += h.rs * 1.4 * dt;
    h.disc.opacity = h.state === "wreck" ? 0 : clamp((h.rs - 8) / 32, 0, 1) * 0.16;
    const fw = Math.sin(h.heading),
      fz = Math.cos(h.heading);
    const vf = h.vx * fw + h.vz * fz;
    const vs = h.vx * fz - h.vz * fw;
    g.rotation.set(clamp(vf * 0.02, -0.3, 0.3), h.heading, clamp(-vs * 0.02, -0.3, 0.3));
    g.position.set(h.x, h.y, h.z);
  }

  private inViewDist(game: Game, h: Heli) {
    return Math.hypot(h.x - game.focus.x, h.z - game.focus.z) < 180;
  }

  /** tanks are solid: push the player and cars out of them */
  private collide(game: Game) {
    const p = game.player;
    for (const t of this.tanks) {
      if (t.piloted || Math.hypot(t.x - game.focus.x, t.z - game.focus.z) > 70) continue;
      const fx = Math.sin(t.heading),
        fz = Math.cos(t.heading);
      for (const o of [-2.4, 0, 2.4]) {
        const cx = t.x + fx * o,
          cz = t.z + fz * o;
        const R = 2.1;
        if (!p.inCar && !p.dead && p.y < 2.5) {
          const dx = p.x - cx,
            dz = p.z - cz;
          const d = Math.hypot(dx, dz);
          if (d < R + 0.4) {
            const l = d || 1;
            p.x += (dx / l) * (R + 0.4 - d);
            p.z += (dz / l) * (R + 0.4 - d);
          }
        }
        for (const c of game.cars) {
          const dx = c.x - cx,
            dz = c.z - cz;
          const r2 = R + c.spec.circleR;
          const d = Math.hypot(dx, dz);
          if (d >= r2) continue;
          const nx = dx / (d || 1),
            nz = dz / (d || 1);
          c.x += nx * (r2 - d);
          c.z += nz * (r2 - d);
          const vn = c.vx * nx + c.vz * nz;
          if (vn < 0) {
            c.vx -= 1.3 * vn * nx;
            c.vz -= 1.3 * vn * nz;
            if (-vn > 3 && c.crashCd <= 0) {
              c.crashCd = 0.3;
              damageCar(game, c, (-vn - 2.5) * 2.5, c.driver === "player");
              game.fx.sparks(c.x - nx * 1.5, 0.8, c.z - nz * 1.5, nx, 0.4, nz, 6);
              game.sfxAt("crash", c.x, c.z, clamp(-vn / 18, 0.2, 1));
            }
          }
        }
      }
    }
  }
}
