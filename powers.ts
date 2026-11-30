import * as THREE from "three";
import type { Game } from "./Game";
import { createHuman, animateHuman, placeHuman, disposeHuman, type HumanModel } from "./human";
import { damageCar } from "./cars";
import { clamp, smoothstep, wrapAngle } from "./util";
import type { Ped } from "./peds";
import type { Target } from "./targets";

/* ============================ shadow minions ============================ */

interface Minion {
  model: HumanModel;
  x: number;
  z: number;
  yaw: number;
  life: number;
  max: number;
  phase: number;
  atkCd: number;
  dmg: number;
  speed: number;
  atk: number;
  findT: number;
  tPed: Ped | null;
  tTarget: Target | null;
}

const SHADOW_LOOK = { skin: 0x07070b, shirt: 0x07070b, pants: 0x07070b, limb: 0x07070b, hand: 0x07070b, shin: 0x07070b, mask: 0x050508, lens: 0xc9a0ff, hair: 0, shoes: 0x050507 };

/* ================================ bottles =============================== */

interface Bottle {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  spin: number;
}

let bodyGeo: THREE.CylinderGeometry | null = null;
let neckGeo: THREE.CylinderGeometry | null = null;
let bottleMat: THREE.MeshStandardMaterial | null = null;

function makeBottle() {
  if (!bodyGeo) {
    bodyGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.2, 10);
    neckGeo = new THREE.CylinderGeometry(0.02, 0.035, 0.12, 8);
    bottleMat = new THREE.MeshStandardMaterial({ color: 0xaee8d8, transparent: true, opacity: 0.8, roughness: 0.05, metalness: 0.2 });
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(bodyGeo, bottleMat!));
  const n = new THREE.Mesh(neckGeo!, bottleMat!);
  n.position.y = 0.16;
  g.add(n);
  return g;
}

/* ================================ snake ================================= */

let segGeo: THREE.SphereGeometry | null = null;
const snakeMats: THREE.MeshStandardMaterial[] = [];

class Snake {
  group = new THREE.Group();
  segs: THREE.Mesh[] = [];
  head = new THREE.Group();
  jaw: THREE.Mesh;
  tongue: THREE.Mesh;
  x: number;
  z: number;
  t = 0;
  life = 7;
  biteT = 0.6;
  lunge = 0;
  dx = 0;
  dz = 1;
  tx: number;
  tz: number;
  readonly N = 22;

  constructor(x: number, z: number, scene: THREE.Scene) {
    if (!segGeo) {
      segGeo = new THREE.SphereGeometry(1, 14, 10);
      for (const c of [0x2e7d32, 0x1b5e20, 0x7a8a2a]) snakeMats.push(new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.1 }));
    }
    this.x = x;
    this.z = z;
    this.tx = x;
    this.tz = z + 4;
    for (let i = 0; i < this.N; i++) {
      const m = new THREE.Mesh(segGeo, snakeMats[i % 7 === 3 ? 2 : i % 2]);
      m.castShadow = true;
      this.group.add(m);
      this.segs.push(m);
    }
    const hm = new THREE.Mesh(segGeo, snakeMats[0]);
    hm.scale.set(0.95, 0.7, 1.55);
    hm.castShadow = true;
    this.head.add(hm);
    this.jaw = new THREE.Mesh(segGeo, snakeMats[1]);
    this.jaw.scale.set(0.8, 0.28, 1.3);
    this.jaw.position.set(0, -0.45, 0.25);
    this.head.add(this.jaw);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe14a });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(segGeo, eyeMat);
      e.scale.setScalar(0.17);
      e.position.set(s * 0.55, 0.3, 0.85);
      this.head.add(e);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      f.position.set(s * 0.32, -0.42, 1.25);
      f.rotation.x = Math.PI;
      this.head.add(f);
    }
    this.tongue = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 1.2), new THREE.MeshBasicMaterial({ color: 0xff2a3a }));
    this.tongue.position.set(0, -0.2, 2.1);
    this.head.add(this.tongue);
    this.group.add(this.head);
    scene.add(this.group);
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.group);
    this.head.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry !== segGeo) m.geometry.dispose();
    });
  }
}

/* ================================ system ================================ */

export class Powers {
  minions: Minion[] = [];
  bottles: Bottle[] = [];
  snakes: Snake[] = [];

  /* ------------------------------ shadows ------------------------------ */

  spawnShadows(game: Game, count: number, life: number, dmg: number, speed: number) {
    const p = game.player;
    const cand: { x: number; z: number; d: number }[] = [];
    for (const ped of game.peds) {
      if (ped.state === "dead") continue;
      const d = Math.hypot(ped.x - p.x, ped.z - p.z);
      if (d < 46) cand.push({ x: ped.x, z: ped.z, d });
    }
    cand.sort((a, b) => a.d - b.d);
    const sx = -game.sky.sunDir.x,
      sz = -game.sky.sunDir.z;
    const sl = Math.hypot(sx, sz) || 1;
    const pts = cand.slice(0, count).map((c) => ({ x: c.x + (sx / sl) * 1.3, z: c.z + (sz / sl) * 1.3 }));
    while (pts.length < Math.min(count, count > 1 ? 3 : 1)) {
      const a = Math.random() * 6.28;
      pts.push({ x: p.x + Math.cos(a) * 4, z: p.z + Math.sin(a) * 4 });
    }
    for (const pt of pts) {
      if (this.minions.length > 14) break;
      const model = createHuman(SHADOW_LOOK);
      model.group.scale.setScalar(0.01);
      game.scene.add(model.group);
      this.minions.push({ model, x: pt.x, z: pt.z, yaw: Math.random() * 6, life, max: life, phase: Math.random() * 6, atkCd: 0.3, dmg, speed, atk: 0, findT: 0, tPed: null, tTarget: null });
      for (let i = 0; i < 7; i++) game.fx.particles.emit(pt.x + (Math.random() - 0.5), 0.3, pt.z + (Math.random() - 0.5), (Math.random() - 0.5) * 3, 1.2 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.9, 0.7, 1.9, 0.05, 0.03, 0.09, 0.8, 0, 0, 1.2);
    }
    game.sfx.hit(0.6);
    game.notify(count > 1 ? "SHADOW ARMY rises from the shadows! (8 seconds)" : "Your shadow breaks free and fights for you!");
  }

  private updMinion(game: Game, m: Minion, dt: number) {
    const p = game.player;
    m.life -= dt;
    const age = m.max - m.life;
    const sc = smoothstep(0, 0.45, age) * (m.life < 0.7 ? Math.max(0.01, m.life / 0.7) : 1);
    m.findT -= dt;
    if (m.findT <= 0) {
      m.findT = 0.35;
      m.tPed = null;
      m.tTarget = null;
      let best = 55;
      for (const ped of game.peds) {
        if (ped.state === "dead") continue;
        const d = Math.hypot(ped.x - m.x, ped.z - m.z);
        if (d < best) {
          best = d;
          m.tPed = ped;
          m.tTarget = null;
        }
      }
      for (const t of game.targets) {
        if (!t.alive || t.piloted || t.type === "tank" || t.type === "heli") continue;
        const d = Math.hypot(t.x - m.x, t.z - m.z);
        if (d < best) {
          best = d;
          m.tTarget = t;
          m.tPed = null;
        }
      }
    }
    let tx = p.x,
      tz = p.z;
    let goal = 4;
    let engage = false;
    if (m.tPed && m.tPed.state !== "dead") {
      tx = m.tPed.x;
      tz = m.tPed.z;
      goal = 1.3;
      engage = true;
    } else if (m.tTarget && m.tTarget.alive) {
      tx = m.tTarget.x;
      tz = m.tTarget.z;
      goal = 1.8 + (m.tTarget.shape === "box" ? 2 : 0);
      engage = true;
    }
    const dx = tx - m.x,
      dz = tz - m.z;
    const d = Math.hypot(dx, dz);
    let sp = 0;
    if (d > goal) {
      sp = m.speed;
      m.x += (dx / d) * sp * dt;
      m.z += (dz / d) * sp * dt;
    }
    if (d > 0.2) m.yaw += wrapAngle(Math.atan2(dx, dz) - m.yaw) * Math.min(1, dt * 10);
    m.atkCd -= dt;
    m.atk = Math.max(0, m.atk - dt * 4);
    if (engage && d <= goal + 0.35 && m.atkCd <= 0) {
      m.atkCd = 0.55;
      m.atk = 1;
      if (m.tPed && m.tPed.state !== "dead") game.hurtPed(m.tPed, m.dmg, true, false, dx, dz);
      else if (m.tTarget && m.tTarget.alive) m.tTarget.hurt(game, m.dmg, true, false, dx, dz);
      game.fx.sparks(tx, 1.1, tz, 0, 0.6, 0, 3);
      game.sfx.hit(0.5);
    }
    m.phase += dt * (sp * 1.6 + 0.001);
    m.model.group.scale.setScalar(Math.max(0.01, sc));
    animateHuman(m.model, m.phase, sp > 0.1 ? clamp(sp / 7, 0.3, 1) : 0, 0, { t: game.time, atk: m.atk });
    placeHuman(m.model, m.x, 0, m.z, m.yaw, 0);
    if (Math.random() < dt * 14) game.fx.particles.emit(m.x + (Math.random() - 0.5) * 0.6, 0.2 + Math.random() * 1.6, m.z + (Math.random() - 0.5) * 0.6, 0, 0.6, 0, 0.5, 0.4, 0.9, 0.12, 0.05, 0.2, 0.55, 0, 0, 1);
  }

  /* ------------------------------ bottles ------------------------------ */

  throwBottle(game: Game, o: THREE.Vector3, dir: THREE.Vector3) {
    const mesh = makeBottle();
    mesh.position.copy(o);
    game.scene.add(mesh);
    this.bottles.push({ mesh, x: o.x, y: o.y, z: o.z, vx: dir.x * 27, vy: dir.y * 27 + 3.2, vz: dir.z * 27, life: 3, spin: 14 + Math.random() * 6 });
    game.sfx.hit(0.3);
  }

  private shatter(game: Game, x: number, y: number, z: number) {
    game.sfxAt("glass", x, z, 1);
    const E = game.fx.particles;
    for (let i = 0; i < 28; i++) E.emit(x, y, z, (Math.random() - 0.5) * 10, 2 + Math.random() * 6, (Math.random() - 0.5) * 10, 0.7 + Math.random() * 0.5, 0.07, 0.03, 0.85, 0.97, 1, 1, 1, 18, 0.2);
    E.emit(x, y + 0.2, z, 0, 0.5, 0, 0.4, 0.6, 2.6, 0.8, 0.95, 1, 0.55, 0, 0, 2.5);
    const R = 3.6;
    for (const ped of [...game.peds]) {
      if (ped.state === "dead") continue;
      const dx = ped.x - x,
        dz = ped.z - z;
      const d = Math.hypot(dx, dz);
      if (d < R) game.hurtPed(ped, 45 * (1 - 0.5 * (d / R)), true, false, dx, dz);
    }
    for (const t of [...game.targets]) {
      if (!t.alive || t.piloted) continue;
      const dx = t.x - x,
        dz = t.z - z;
      const d = Math.hypot(dx, dz) - (t.shape === "box" ? 3 : t.shape === "sph" ? 3 : 0);
      if (d < R) t.hurt(game, 42, true, false, dx, dz);
    }
    for (const c of game.cars) {
      const dx = c.x - x,
        dz = c.z - z;
      if (dx * dx + dz * dz < (R + 2) ** 2) damageCar(game, c, 12, true);
    }
    game.scare(x, z, 25);
    game.crime(4);
  }

  private updBottle(game: Game, b: Bottle, dt: number): boolean {
    b.life -= dt;
    b.vy -= 17 * dt;
    const sp = Math.hypot(b.vx, b.vy, b.vz) || 1;
    const step = sp * dt;
    const ux = b.vx / sp,
      uy = b.vy / sp,
      uz = b.vz / sp;
    const h = game.castRay(b.x, b.y, b.z, ux, uy, uz, step + 0.12);
    if (h.kind !== "none" || b.life <= 0) {
      const t = h.kind !== "none" ? Math.max(0, h.t - 0.05) : 0;
      this.shatter(game, b.x + ux * t, Math.max(0.15, b.y + uy * t), b.z + uz * t);
      return false;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.mesh.position.set(b.x, b.y, b.z);
    b.mesh.rotation.x += b.spin * dt;
    b.mesh.rotation.z += b.spin * 0.5 * dt;
    return true;
  }

  /* ------------------------------- snake ------------------------------- */

  summonSnake(game: Game) {
    const p = game.player;
    const fx = Math.sin(game.camYaw),
      fz = Math.cos(game.camYaw);
    const x = p.x + fx * 8,
      z = p.z + fz * 8;
    p.yaw = game.camYaw;
    game.sfx.whistle();
    this.snakes.push(new Snake(x, z, game.scene));
    game.fx.shake = Math.max(game.fx.shake, 0.5);
    game.sfx.explosion(0.35);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.28;
      game.fx.particles.emit(x + Math.cos(a) * 1.5, 0.3, z + Math.sin(a) * 1.5, Math.cos(a) * 6, 2 + Math.random() * 3, Math.sin(a) * 6, 1.1, 0.8, 2.6, 0.45, 0.38, 0.3, 0.6, 0, 0, 1.4);
    }
    game.notify("The ground cracks open — a giant ANACONDA rises! (7 seconds)");
  }

  private updSnake(game: Game, s: Snake, dt: number): boolean {
    s.t += dt;
    if (s.t >= s.life) return false;
    const e = smoothstep(0, 0.9, s.t) * smoothstep(0, 0.9, s.life - s.t);
    // choose the nearest enemy
    let bx = s.x + Math.sin(game.camYaw) * 6,
      bz = s.z + Math.cos(game.camYaw) * 6;
    let best = 26;
    for (const ped of game.peds) {
      if (ped.state === "dead") continue;
      const d = Math.hypot(ped.x - s.x, ped.z - s.z);
      if (d < best) {
        best = d;
        bx = ped.x;
        bz = ped.z;
      }
    }
    for (const t of game.targets) {
      if (!t.alive || t.piloted || t.type === "tank" || t.type === "heli") continue;
      const d = Math.hypot(t.x - s.x, t.z - s.z);
      if (d < best) {
        best = d;
        bx = t.x;
        bz = t.z;
      }
    }
    s.tx += (bx - s.tx) * Math.min(1, dt * 3);
    s.tz += (bz - s.tz) * Math.min(1, dt * 3);
    const dl = Math.hypot(s.tx - s.x, s.tz - s.z) || 1;
    s.dx = (s.tx - s.x) / dl;
    s.dz = (s.tz - s.z) / dl;
    const px = -s.dz,
      pz = s.dx;
    s.lunge = Math.max(0, s.lunge - dt * 2.5);
    const reach = Math.min(dl, 9);
    for (let i = 0; i < s.N; i++) {
      const k = i / (s.N - 1);
      const height = e * 10.5 * Math.pow(k, 0.85) - 1.3 * (1 - e);
      const lean = e * (reach * 0.55 + s.lunge * 3) * k * k;
      const sway = Math.sin(s.t * 1.7 + k * 5.5) * 1.3 * k * e;
      const r = (1.05 - 0.5 * k) * (0.35 + 0.65 * e) + 0.05 * Math.sin(i * 1.7);
      const m = s.segs[i];
      m.position.set(s.x + s.dx * lean + px * sway, Math.max(-1.2, height), s.z + s.dz * lean + pz * sway);
      m.scale.set(r, r * 0.95, r);
    }
    const top = s.segs[s.N - 1].position;
    s.head.position.set(top.x + s.dx * 0.9, top.y + 0.1, top.z + s.dz * 0.9);
    const tgtY = 1.2;
    s.head.lookAt(s.tx, tgtY + 2, s.tz);
    s.jaw.rotation.x = 0.35 + Math.abs(Math.sin(s.t * 6)) * 0.5 + s.lunge * 0.4;
    s.tongue.scale.z = 0.4 + Math.abs(Math.sin(s.t * 14)) * 0.9;
    s.head.scale.setScalar(1.15 * (0.4 + 0.6 * e));
    // bite everyone nearby
    s.biteT -= dt;
    if (s.biteT <= 0 && e > 0.55) {
      s.biteT = 0.45;
      s.lunge = 1;
      const R = 12.5;
      let hits = 0;
      for (const ped of [...game.peds]) {
        if (ped.state === "dead") continue;
        const dx = ped.x - s.x,
          dz = ped.z - s.z;
        const d = Math.hypot(dx, dz);
        if (d < R) {
          game.hurtPed(ped, 34, true, false, dx, dz);
          hits++;
        }
      }
      for (const t of [...game.targets]) {
        if (!t.alive || t.piloted || t.type === "tank" || t.type === "heli") continue;
        const dx = t.x - s.x,
          dz = t.z - s.z;
        const d = Math.hypot(dx, dz) - (t.shape === "box" ? 3 : 0);
        if (d < R) {
          t.hurt(game, 38, true, false, dx, dz);
          hits++;
        }
      }
      for (const c of game.cars) {
        const dx = c.x - s.x,
          dz = c.z - s.z;
        const d = Math.hypot(dx, dz);
        if (d < R && c !== game.player.inCar) {
          damageCar(game, c, 18, true);
          c.vx += (dx / (d || 1)) * 5;
          c.vz += (dz / (d || 1)) * 5;
          hits++;
        }
      }
      if (hits > 0) {
        game.fx.shake = Math.max(game.fx.shake, 0.3);
        game.sfx.hit(0.8);
        game.crime(5);
      }
    }
    if (e < 1 && Math.random() < dt * 30) game.fx.particles.emit(s.x + (Math.random() - 0.5) * 3, 0.3, s.z + (Math.random() - 0.5) * 3, 0, 1.5, 0, 0.8, 0.8, 2.2, 0.4, 0.34, 0.28, 0.5, 0, 0, 1.2);
    return true;
  }

  /* ------------------------------- update ------------------------------- */

  update(game: Game, dt: number) {
    for (const m of [...this.minions]) {
      this.updMinion(game, m, dt);
      if (m.life <= 0) {
        game.scene.remove(m.model.group);
        disposeHuman(m.model);
        for (let i = 0; i < 6; i++) game.fx.particles.emit(m.x, 0.8, m.z, (Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.8, 0.6, 1.6, 0.06, 0.03, 0.1, 0.6, 0, 0, 1);
        this.minions.splice(this.minions.indexOf(m), 1);
      }
    }
    for (const b of [...this.bottles]) {
      if (!this.updBottle(game, b, dt)) {
        game.scene.remove(b.mesh);
        this.bottles.splice(this.bottles.indexOf(b), 1);
      }
    }
    for (const s of [...this.snakes]) {
      if (!this.updSnake(game, s, dt)) {
        s.dispose(game.scene);
        this.snakes.splice(this.snakes.indexOf(s), 1);
      }
    }
  }
}
