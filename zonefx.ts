import * as THREE from "three";
import type { Game } from "./Game";
import { createHuman, animateHuman, placeHuman, disposeHuman, type HumanModel, type HumanOpts } from "./human";
import { equipGun, part, mergeParts, vertexMat } from "./models";
import { Ped } from "./peds";
import { createCar } from "./cars";
import type { Target } from "./targets";
import type { Chunk } from "./world";
import { clamp, damp, smoothstep, wrapAngle } from "./util";
import { ATMOS, BOATS, EMITTERS, SENTRIES, TRAPS, ZN, ZS, zkey, type Atmo, type SentDef, type TrapDef, type ZoneId } from "./zones";

const LOOKS: Record<SentDef["look"], HumanOpts> = {
  void: { skin: 0x15121c, shirt: 0x1c1826, pants: 0x120f18, limb: 0x1c1826, hand: 0x0a0810, shin: 0x120f18, mask: 0x0e0b14, lens: 0xb36bff, hair: 0, shoulders: 0x2a2238, shoes: 0x0a0810, belt: 0x6a2fd0 },
  citadel: { skin: 0xd9a98a, shirt: 0x4f5560, pants: 0x3a3f46, hair: 0x1a1410, shoes: 0x111111, helmet: 0x5a6068, vest: 0x3a4048 },
  robot: { skin: 0x8a9099, shirt: 0x6a727c, pants: 0x4a5058, limb: 0x8a9099, hand: 0x30343a, shin: 0x4a5058, mask: 0x9aa2ac, lens: 0xff8a20, hair: 0, shoulders: 0x30343a, chest: 0xff8a20, shoes: 0x30343a, belt: 0xff8a20 },
  bandit: { skin: 0xc68642, shirt: 0x8a2a1e, pants: 0x3b3226, hair: 0x1a1410, shoes: 0x2a1c10, vest: 0x3a2e22, glasses: true },
};
const BEAM: Record<SentDef["look"], number> = { void: 0xb36bff, citadel: 0xff2a2a, robot: 0xff8a20, bandit: 0xffd23a };
const HINTS: Partial<Record<ZoneId, string>> = {
  zerog: "ZERO-G RIFT: gravity is gone — tap JUMP to float!",
  ember: "EMBER MARSH: mud slows you and flames burst from the vents!",
  echo: "ECHO CAVERN: every sound echoes in here…",
  spire: "VOID SPIRE: climb the outside stairs — guards and laser gates ahead!",
  citadel: "IRON CITADEL: climb the mountain — the cannons are watching!",
  mist: "MIST ISLES: swim between the islands or take a boat!",
  sunken: "SUNKEN SANCTUM: swim, then climb the broken stairs (jump the gap)!",
  market: "SHADOW MARKET: the plaza only opens at night — the tunnel hall is always open.",
  foundry: "AUTOMATON FOUNDRY: mind the molten metal, the presses and the robots!",
  gorge: "CRIMSON GORGE: bandits ambush from the ledges!",
  frost: "FROST VAULT: find the tunnel — an ancient bunker lies under the ice.",
  neon: "NEON TRENCH: a city at the bottom of a trench.",
  archive: "FORGOTTEN ARCHIVE: laser alarms guard the aisles.",
};

/* =============================== sentinels =============================== */

let _turretGeos: { base: THREE.BufferGeometry; head: THREE.BufferGeometry } | null = null;
function turretGeos() {
  if (!_turretGeos) {
    const base = mergeParts([part(new THREE.CylinderGeometry(1.5, 1.7, 0.9, 12), 0x4a4f55, 0, 0.45, 0), part(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 12), 0x5a6068, 0, 1.15, 0)]);
    const head = mergeParts([part(new THREE.BoxGeometry(2.1, 1.3, 2.3), 0x6a727a, 0, 0.65, 0), part(new THREE.CylinderGeometry(0.2, 0.26, 3.8, 10), 0x2a2e33, 0, 0.7, 2.6, Math.PI / 2), part(new THREE.CylinderGeometry(0.34, 0.34, 0.6, 10), 0x1a1c20, 0, 0.7, 4.4, Math.PI / 2), part(new THREE.BoxGeometry(1.2, 0.5, 0.8), 0x8a1a1a, 0, 1.5, -0.4)]);
    _turretGeos = { base, head };
  }
  return _turretGeos;
}

export class Sentinel implements Target {
  type = "sentinel" as const;
  shape = "cyl" as const;
  r = 0.42;
  hl = 0;
  h = 1.85;
  heading = 0;
  x: number;
  y: number;
  z: number;
  alive = true;
  health: number;
  def: SentDef;
  key: string;
  group = new THREE.Group();
  human: HumanModel | null = null;
  head: THREE.Group | null = null;
  yaw = Math.random() * 6;
  fireCd = 1 + Math.random() * 3;
  losT = Math.random() * 0.4;
  seen = false;
  aim = 0;
  phase = Math.random() * 6;
  deadT = 0;
  fall = 0;
  voiceT = -10;
  recoil = 0;
  pitch = 100 + Math.random() * 30;

  constructor(def: SentDef, key: string) {
    this.def = def;
    this.key = key;
    this.x = def.x;
    this.y = def.y;
    this.z = def.z;
    if (def.kind === "turret") {
      this.r = 1.5;
      this.h = 2.4;
      this.health = 380;
      const g = turretGeos();
      const base = new THREE.Mesh(g.base, vertexMat());
      base.castShadow = true;
      const head = new THREE.Group();
      head.position.y = 1.4;
      const hm = new THREE.Mesh(g.head, vertexMat());
      hm.castShadow = true;
      head.add(hm);
      this.head = head;
      this.group.add(base, head);
      this.group.position.set(this.x, this.y, this.z);
    } else {
      this.health = def.look === "robot" ? 110 : 75;
      this.human = createHuman(LOOKS[def.look]);
      equipGun(this.human, "rifle");
      this.group.add(this.human.group);
    }
  }

  hurt(game: Game, dmg: number, byPlayer: boolean, head: boolean, dx: number, dz: number) {
    if (!this.alive) return;
    this.health -= this.def.kind === "turret" ? dmg * 0.5 : head ? dmg * 3 : dmg;
    if (this.def.kind === "guard" && this.def.look !== "robot") game.cry(this.x, this.z, this.pitch, this.health <= 0, this, "Guard");
    this.seen = true;
    if (this.health > 0) return;
    this.alive = false;
    if (byPlayer) {
      const r = this.def.kind === "turret" ? 400 : this.def.look === "robot" ? 120 : 90;
      game.player.money += r;
      game.notify(this.def.kind === "turret" ? `Cannon destroyed!  +$${r}` : `+$${r}`);
    }
    if (this.def.kind === "turret") {
      game.explode(this.x, this.y + 1.5, this.z, 7, 70, byPlayer);
      if (this.head) this.head.rotation.x = 0.4;
    } else {
      if (Math.hypot(dx, dz) > 3) this.yaw = Math.atan2(dx, dz) + Math.PI;
      game.sfxAt("hit", this.x, this.z, 0.8);
    }
  }
}

/* ================================== traps ================================== */

interface TrapRt {
  def: TrapDef;
  g: THREE.Group;
  a?: THREE.Mesh;
  b?: THREE.Mesh;
  cd: number;
  hit: boolean;
}
const STEEL = new THREE.MeshStandardMaterial({ color: 0xb8bcc8, metalness: 0.8, roughness: 0.35 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x2a2a30, metalness: 0.6, roughness: 0.5 });
const BEAMMAT = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const SPIKE = new THREE.ConeGeometry(0.13, 1.1, 6);
SPIKE.translate(0, 0.55, 0);
const BEAM0 = new THREE.BoxGeometry(1, 0.07, 0.07);
const BEAM1 = new THREE.BoxGeometry(0.07, 0.07, 1);
const PISTON = new THREE.BoxGeometry(3.2, 1.2, 3.2);
PISTON.translate(0, 0.6, 0);
const ROD = new THREE.BoxGeometry(0.7, 5, 0.7);
ROD.translate(0, 3.7, 0);
const HOUSING = new THREE.BoxGeometry(4.2, 1, 4.2);
const POST = new THREE.BoxGeometry(0.3, 0.3, 0.3);

/* ================================= the system ================================= */

export class ZoneFx {
  group = new THREE.Group();
  light: THREE.PointLight;
  sentinels: Sentinel[] = [];
  private traps: (TrapRt & { key: string })[] = [];
  cur: Atmo | null = null;
  w = 0;
  fogCol = new THREE.Color();
  private acc = 0;
  private emAcc = new Map<number, number>();
  private hinted = new Set<string>();
  private mkt = { key: "", inside: [] as Ped[], night: [] as Ped[], on: false };
  private lights = new THREE.Color();

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.light = new THREE.PointLight(0xffffff, 0, 55, 1.6);
    scene.add(this.light);
  }

  targets(out: Target[]) {
    for (const s of this.sentinels) if (s.alive) out.push(s);
  }

  /* --------------------------- chunk load / unload --------------------------- */

  onChunk(game: Game, c: Chunk) {
    const key = c.bi + "," + c.bj;
    if (!c.anims) return;
    SENTRIES.forEach((d) => {
      if (zkey(d.zone) !== key) return;
      const s = new Sentinel(d, key);
      this.sentinels.push(s);
      this.group.add(s.group);
    });
    TRAPS.forEach((d) => {
      const zk = d.zone === "span" ? "3,-5" : zkey(d.zone);
      if (zk !== key) return;
      this.buildTrap(d, key);
    });
    BOATS.forEach((d, i) => {
      const zk = d.zone === "span" ? "3,-5" : zkey(d.zone);
      if (zk !== key) return;
      const id = key + "#" + i;
      if (game.cars.some((c) => c.home === id)) return;
      const car = createCar("boat", d.c);
      car.x = d.x;
      car.z = d.z;
      car.heading = d.h;
      car.role = "parked";
      car.driver = "none";
      car.home = id;
      game.addCar(car);
    });
    if (c.district === "market") {
      this.mkt.key = key;
      this.mkt.on = true;
      this.spawnMarket(game, "inside");
    }
  }

  removeChunk(key: string) {
    for (const s of [...this.sentinels]) {
      if (s.key !== key) continue;
      this.group.remove(s.group);
      if (s.human) disposeHuman(s.human);
      this.sentinels.splice(this.sentinels.indexOf(s), 1);
    }
    for (const t of [...this.traps]) {
      if (t.key !== key) continue;
      this.group.remove(t.g);
      this.traps.splice(this.traps.indexOf(t), 1);
    }
    if (this.mkt.key === key) {
      this.mkt.inside = [];
      this.mkt.night = [];
      this.mkt.on = false;
    }
  }

  private buildTrap(d: TrapDef, key: string) {
    const g = new THREE.Group();
    g.position.set(d.x, d.y, d.z);
    const rt: TrapRt & { key: string } = { def: d, g, cd: 0, hit: false, key };
    if (d.kind === "laser") {
      const beam = new THREE.Mesh(d.axis === 0 ? BEAM0 : BEAM1, BEAMMAT);
      if (d.axis === 0) beam.scale.x = d.len;
      else beam.scale.z = d.len;
      g.add(beam);
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(POST, DARK);
        p.position.set(d.axis === 0 ? (s * d.len) / 2 : 0, 0, d.axis === 0 ? 0 : (s * d.len) / 2);
        g.add(p);
      }
      rt.a = beam;
    } else if (d.kind === "spike") {
      g.position.y += 0.12;
      const sp = new THREE.Group();
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const c = new THREE.Mesh(SPIKE, STEEL);
        c.position.set(i * 0.9, 0, j * 0.9);
        c.castShadow = true;
        sp.add(c);
      }
      sp.scale.y = 0.02;
      g.add(sp);
      rt.a = sp as unknown as THREE.Mesh;
    } else if (d.kind === "press") {
      const unit = new THREE.Group();
      const piston = new THREE.Mesh(PISTON, STEEL);
      const rod = new THREE.Mesh(ROD, DARK);
      piston.castShadow = true;
      unit.add(piston, rod);
      g.add(unit);
      const hs = new THREE.Mesh(HOUSING, DARK);
      hs.position.y = 8.2;
      g.add(hs);
      rt.a = unit as unknown as THREE.Mesh;
    }
    this.traps.push(rt);
    this.group.add(g);
  }

  /* ------------------------------ shadow market ------------------------------ */

  private spawnMarket(game: Game, which: "inside" | "night") {
    const { cx, cz } = ZN.market;
    const coats = [0x1a1a22, 0x2a1830, 0x14202a, 0x2a2018];
    const mk = (x: number, z: number, i: number) => {
      const p = new Ped(false, { skin: [0xe0ac80, 0xc68642, 0x8d5524, 0xf1c8a5][i % 4], shirt: coats[i % 4], coat: coats[(i + 1) % 4], coatLen: 0.5, sleeve: coats[(i + 1) % 4], pants: 0x151518, shin: 0x151518, hoodie: coats[(i + 2) % 4], hair: 0x111111, shoes: 0x0a0a0a });
      p.x = x;
      p.z = z;
      p.keep = this.mkt.key;
      p.yaw = Math.random() * 6;
      game.addPed(p);
      return p;
    };
    const pairs: [number, number][] = which === "inside" ? [[-20, -23], [-8, -22], [6, -24], [18, -22], [26, -23]] : [[-14, 18], [12, 20], [0, 30], [-24, 26]];
    pairs.forEach(([dx, dz], i) => {
      const a = mk(cx + dx - 0.8, cz + dz, i),
        b = mk(cx + dx + 0.8, cz + dz, i + 2);
      a.yaw = Math.PI / 2;
      b.yaw = -Math.PI / 2;
      (which === "inside" ? this.mkt.inside : this.mkt.night).push(a, b);
      game.startConv(a, b, true);
    });
  }

  private clearNightMarket(game: Game) {
    if (!this.mkt.night.length) return;
    const set = new Set(this.mkt.night);
    game.convs = game.convs.filter((c) => !set.has(c.a) && !set.has(c.b));
    for (const p of this.mkt.night) game.removePed(p);
    this.mkt.night = [];
  }

  /* ---------------------------------- update ---------------------------------- */

  update(game: Game, dt: number) {
    const t = game.time;
    const pp = game.playerPos();
    const py = game.playerY();
    this.updateAtmosphere(game, dt);
    this.ambient(game, dt, pp);

    // market night shift
    if (this.mkt.on) {
      if (ZS.night > 0.6 && !this.mkt.night.length) this.spawnMarket(game, "night");
      else if (ZS.night < 0.3) this.clearNightMarket(game);
    }

    // smoke stacks, vents and burning barrels
    EMITTERS.forEach((e, i) => {
      const d = Math.hypot(e.x - pp.x, e.z - pp.z);
      if (d > 170) return;
      const a = (this.emAcc.get(i) ?? 0) + e.rate * dt * (d > 90 ? 0.5 : 1);
      const n = Math.floor(a);
      this.emAcc.set(i, a - n);
      for (let k = 0; k < n; k++) {
        if (e.kind === "smoke") game.fx.smoke(e.x + (Math.random() - 0.5) * 0.6, e.y, e.z + (Math.random() - 0.5) * 0.6, 0.15, e.size);
        else if (e.kind === "fire") game.fx.fire(e.x + (Math.random() - 0.5) * 0.4, e.y, e.z + (Math.random() - 0.5) * 0.4, e.size);
        else game.fx.sparks(e.x, e.y, e.z, 0, 1, 0, 3);
      }
    });

    this.updateTraps(game, dt, t);
    for (const s of [...this.sentinels]) this.updateSentinel(game, s, dt, pp, py);
  }

  private updateAtmosphere(game: Game, dt: number) {
    const fx = game.focus.x,
      fz = game.focus.z;
    let best: Atmo | null = null;
    let bw = 0;
    for (const a of ATMOS) {
      const z = ZN[a.id];
      const w = 1 - smoothstep(a.r0, a.r1, Math.hypot(fx - z.cx, fz - z.cz));
      if (w > bw) {
        bw = w;
        best = a;
      }
    }
    if (best && bw > 0.02) {
      if (!this.cur || this.w < 0.05 || best.id !== this.cur.id) {
        if (!this.cur || this.w < 0.08 || bw > this.w) this.cur = best;
      }
    }
    const target = this.cur && best && best.id === this.cur.id ? bw : 0;
    this.w = damp(this.w, target, 2.2, dt);
    if (this.w < 0.01 && !best) this.cur = null;
    const a = this.cur;
    if (!a) {
      this.light.intensity = 0;
      game.sfx.setEcho(0);
      return;
    }
    const day = Math.max(0.25, game.sky.dayF);
    this.fogCol.setRGB(a.fog[0] * day, a.fog[1] * day, a.fog[2] * day);
    const t = game.time;
    if (a.id === "crystal") this.lights.setHSL((t * 0.08) % 1, 0.8, 0.6);
    else if (a.id === "market" || a.id === "neon") this.lights.setHSL(a.id === "neon" ? (0.82 + 0.18 * Math.sin(t * 0.7)) % 1 : 0.85, 0.9, 0.6);
    else this.lights.setRGB(a.light[0], a.light[1], a.light[2]);
    this.light.color.copy(this.lights);
    const flick = a.id === "ember" || a.id === "foundry" ? 0.8 + 0.2 * Math.sin(t * 17) * Math.sin(t * 5.3) : 1;
    this.light.intensity = a.li * this.w * flick;
    this.light.position.set(fx, game.player.y + 6, fz);
    const z = ZN[a.id];
    const d = Math.hypot(fx - z.cx, fz - z.cz);
    game.sfx.setEcho(a.echo * (1 - smoothstep(34, 48, d)) * this.w);
    if (this.w > 0.5 && !this.hinted.has(a.id)) {
      this.hinted.add(a.id);
      const h = HINTS[a.id];
      if (h) game.notify(h);
    }
  }

  private ambient(game: Game, dt: number, pp: { x: number; z: number }) {
    const a = this.cur;
    if (!a || this.w < 0.25 || a.fx === "none" || a.fx === "smoke") return;
    const rates = { sparkle: 18, ash: 28, spore: 12, ember: 22, snow: 40, mote: 16, spark: 14, dust: 24 } as const;
    this.acc += dt * rates[a.fx];
    const n = Math.min(4, Math.floor(this.acc));
    this.acc -= n;
    const E = game.fx.particles;
    const py = game.player.y;
    const R = (r: number) => (Math.random() - 0.5) * 2 * r;
    for (let i = 0; i < n; i++) {
      const x = pp.x + R(28),
        z = pp.z + R(28);
      switch (a.fx) {
        case "ash": E.emit(x, py + 9 + Math.random() * 6, z, 1.6, -1.5, 0.6, 7, 0.14, 0.1, 0.38, 0.36, 0.35, 0.6, 0, 0, 0.2); break;
        case "snow": E.emit(x, py + 13 + Math.random() * 7, z, 0.5, -1.9, 0.3, 8, 0.13, 0.1, 1, 1, 1, 0.85, 0, 0, 0.1); break;
        case "ember": E.emit(x, py + 0.4 + Math.random(), z, R(0.4), 2.2, R(0.4), 2.6, 0.1, 0.02, 1, 0.5, 0.1, 1, 1, 0, 0.3); break;
        case "sparkle": { const c = new THREE.Color().setHSL(Math.random(), 1, 0.65); E.emit(x, py + 1 + Math.random() * 8, z, R(0.3), 0.3, R(0.3), 2.2, 0.25, 0.02, c.r, c.g, c.b, 1, 1, 0, 0.2); break; }
        case "spore": E.emit(x, py + 0.5 + Math.random() * 7, z, R(0.3), 0.5, R(0.3), 4, 0.18, 0.04, 0.3, 1, 0.9, 0.9, 1, 0, 0.1); break;
        case "mote": E.emit(x, py + 2 + Math.random() * 28, z, R(0.4), R(0.3), R(0.4), 4, 0.22, 0.05, 0.8, 0.4, 1, 0.9, 1, 0, 0.1); break;
        case "spark": E.emit(x, py + 0.8, z, R(3), 4 + Math.random() * 3, R(3), 0.9, 0.08, 0.02, 1, 0.65, 0.2, 1, 1, 12, 0.2); break;
        case "dust": E.emit(x, py + 0.5 + Math.random() * 4, z, 3.2, 0.2, R(0.6), 4, 0.5, 1.4, 0.62, 0.28, 0.18, 0.32, 0, 0, 0.3); break;
      }
    }
  }

  private updateTraps(game: Game, dt: number, t: number) {
    const p = game.player;
    const live = !p.dead && !p.inCar && !p.mount;
    const px = p.x,
      pz = p.z,
      pyy = p.y;
    for (const tr of this.traps) {
      const d = tr.def;
      if (Math.hypot(d.x - px, d.z - pz) > 130) {
        tr.g.visible = false;
        continue;
      }
      tr.g.visible = true;
      tr.cd -= dt;
      if (d.kind === "laser") {
        const on = (t + d.ph) % 3.6 < 2.0;
        BEAMMAT.opacity = 0.95;
        (tr.a as THREE.Mesh).visible = true;
        (tr.a as THREE.Mesh).scale.y = (tr.a as THREE.Mesh).scale.z = on ? 1 : 0.12;
        if (d.axis === 0) (tr.a as THREE.Mesh).scale.z = on ? 1 : 0.12;
        else (tr.a as THREE.Mesh).scale.x = on ? 1 : 0.12;
        if (live && on && tr.cd <= 0) {
          const along = d.axis === 0 ? Math.abs(px - d.x) : Math.abs(pz - d.z);
          const across = d.axis === 0 ? Math.abs(pz - d.z) : Math.abs(px - d.x);
          if (along < d.len / 2 + 0.3 && across < 0.5 && Math.abs(pyy + 0.9 - d.y) < 1.25) {
            tr.cd = 0.7;
            game.hurtPlayer(13);
            game.fx.sparks(px, pyy + 1, pz, 0, 0.5, 0, 5);
          }
        }
      } else if (d.kind === "spike") {
        const c = (t * 0.9 + d.ph) % 3.2;
        let up = 0;
        if (c < 0.3) up = c / 0.3;
        else if (c < 1.3) up = 1;
        else if (c < 1.6) up = 1 - (c - 1.3) / 0.3;
        else if (c > 2.6) up = 0.14;
        (tr.a as unknown as THREE.Group).scale.y = Math.max(0.02, up);
        if (up < 0.1) tr.hit = false;
        if (live && up > 0.7 && !tr.hit && Math.abs(px - d.x) < 1.7 && Math.abs(pz - d.z) < 1.7 && Math.abs(pyy - d.y) < 1.2) {
          tr.hit = true;
          game.hurtPlayer(24);
          p.vy = 6;
          game.sfx.hit(0.8);
        }
      } else if (d.kind === "flame") {
        const c = (t + d.ph) % 5.8;
        if (c > 2.6 && c < 3.8 && Math.random() < dt * 14) game.fx.smoke(d.x + (Math.random() - 0.5), 0.4, d.z + (Math.random() - 0.5), 0.12, 0.7);
        if (c > 3.8 && c < 5.0) {
          for (let i = 0; i < 3; i++) game.fx.fire(d.x + (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 2.4, d.z + (Math.random() - 0.5) * 0.6, 1.5);
          if (live && Math.hypot(px - d.x, pz - d.z) < 1.8 && pyy < 3) game.hurtPlayer(20 * dt);
          if (c < 3.9) game.sfxAt("breath", d.x, d.z, 0.35);
        }
      } else if (d.kind === "press") {
        const u = (t + d.ph) % 3.2;
        let e = 4.2;
        if (u < 0.35) e = 4.2 - (u / 0.35) * 4.0;
        else if (u < 0.6) e = 0.2;
        else if (u < 2.0) e = 0.2 + ((u - 0.6) / 1.4) * 4.0;
        (tr.a as unknown as THREE.Group).position.y = e;
        if (u > 0.3 && u < 0.4) game.fx.shake = Math.max(game.fx.shake, 0.08 * clamp(1 - Math.hypot(d.x - px, d.z - pz) / 30, 0, 1));
        if (live && tr.cd <= 0 && u < 0.5 && Math.hypot(px - d.x, pz - d.z) < 1.9 && d.y + e < pyy + 2.0 && pyy < d.y + 2.5) {
          tr.cd = 1.2;
          game.hurtPlayer(35);
          game.fx.sparks(px, pyy + 0.5, pz, 0, 1, 0, 8);
          game.sfx.hit(1);
        }
      }
    }
  }

  private updateSentinel(game: Game, s: Sentinel, dt: number, pp: { x: number; z: number; vx: number; vz: number }, py: number) {
    const g = s.group;
    const dF = Math.hypot(s.x - game.focus.x, s.z - game.focus.z);
    g.visible = dF < 230;
    const turret = s.def.kind === "turret";
    if (!s.alive) {
      s.deadT += dt;
      if (s.human) {
        s.fall = Math.min(1, s.fall + dt * 3);
        s.human.group.rotation.set(-s.fall * 1.5, s.yaw, 0);
        s.human.group.position.set(s.x, s.y + 0.14 * s.fall, s.z);
        if (s.deadT > 40) {
          this.group.remove(g);
          disposeHuman(s.human);
          this.sentinels.splice(this.sentinels.indexOf(s), 1);
        }
      } else if (Math.random() < dt * 4) {
        game.fx.fire(s.x, s.y + 1.2, s.z, 0.8);
        game.fx.smoke(s.x, s.y + 1.8, s.z, 0.08, 1.2);
      }
      return;
    }
    if (dF > 260) return;
    const dx = pp.x - s.x,
      dz = pp.z - s.z;
    const d = Math.hypot(dx, dz);
    const range = turret ? 105 : s.def.look === "robot" ? 48 : 62;
    s.losT -= dt;
    if (s.losT <= 0) {
      s.losT = 0.35 + Math.random() * 0.2;
      s.seen = !game.player.dead && !game.stealth() && d < range && game.canSee(s.x, s.y + (turret ? 2.2 : 1.55), s.z, pp.x, py, pp.z);
    }
    s.fireCd -= dt;
    const want = Math.atan2(dx, dz);
    if (turret) {
      const head = s.head!;
      s.yaw += clamp(wrapAngle((s.seen ? want : s.yaw + 0.3) - s.yaw), -1.4 * dt, 1.4 * dt);
      head.rotation.y = s.yaw;
      head.rotation.x = s.seen ? -clamp(Math.atan2(py - (s.y + 2.1), Math.max(8, d)), -0.1, 0.45) : 0;
      s.recoil = Math.max(0, s.recoil - dt * 1.4);
      head.children[0].position.z = -s.recoil;
      if (s.seen && s.fireCd <= 0 && Math.abs(wrapAngle(want - s.yaw)) < 0.12) {
        s.fireCd = 6 + Math.random() * 1.5;
        s.recoil = 0.5;
        const o = new THREE.Vector3(s.x + Math.sin(s.yaw) * 4.6, s.y + 2.2, s.z + Math.cos(s.yaw) * 4.6);
        const spread = 3 + d * 0.05;
        const lead = d / 52;
        const dir = new THREE.Vector3(pp.x + pp.vx * lead + (Math.random() - 0.5) * spread - o.x, py - o.y, pp.z + pp.vz * lead + (Math.random() - 0.5) * spread - o.z).normalize();
        game.spawnShell(o, dir);
        game.fx.muzzle(o.x, o.y, o.z, dir.x, dir.y, dir.z, 2.2);
        game.sfxAt("rpg", s.x, s.z, 0.9);
      }
      return;
    }
    const m = s.human!;
    let aimOn = false;
    if (s.seen) {
      aimOn = true;
      s.yaw += wrapAngle(want - s.yaw) * Math.min(1, dt * 10);
    } else s.yaw += Math.sin(game.time * 0.4 + s.phase) * 0.2 * dt;
    s.aim = damp(s.aim, aimOn ? 1 : 0, 10, dt);
    if (s.seen && s.fireCd <= 0 && s.aim > 0.7) {
      const rob = s.def.look === "robot";
      s.fireCd = (rob ? 1.1 : 1.5) + Math.random() * (rob ? 0.7 : 0.9);
      m.group.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      if (m.muzzle) m.muzzle.getWorldPosition(v);
      else v.set(s.x, s.y + 1.4, s.z);
      game.enemyLaser(v.x, v.y, v.z, 0.36, rob ? 3 : 3.8, BEAM[s.def.look]);
    }
    animateHuman(m, 0, 0, s.aim, { pitch: 0.05, t: game.time });
    placeHuman(m, s.x, s.y, s.z, s.yaw, 0);
  }
}
