import * as THREE from "three";
import type { Game } from "./Game";
import type { Target } from "./targets";
import { HAUNT, HAUNT_TRAPS } from "./world";
import { clamp } from "./util";

const GHOST_LINES = ["Get out of my house!", "You cannot escape...", "Hehehe... come closer.", "Leave this place, mortal!", "Nobody leaves alive..."];

class Ghost implements Target {
  type = "ghost" as const;
  shape = "sph" as const;
  r = 1.1;
  hl = 0;
  h = 2.2;
  heading = 0;
  x = 0;
  y = 0.6;
  z = 0;
  alive = true;
  health = 90;
  group = new THREE.Group();
  home: [number, number];
  phase = Math.random() * 6;
  wanderT = 0;
  tx: number;
  tz: number;
  dmgCd = 0;
  lineT = 2 + Math.random() * 4;
  fade = 1;
  voiceT = -10;
  mat: THREE.MeshBasicMaterial;
  body: THREE.Group;

  constructor(x: number, z: number) {
    this.x = x;
    this.z = z;
    this.tx = x;
    this.tz = z;
    this.home = [x, z];
    this.mat = new THREE.MeshBasicMaterial({ color: 0xd8fff0, transparent: true, opacity: 0.62, depthWrite: false });
    const dark = new THREE.MeshBasicMaterial({ color: 0x050808 });
    this.body = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.9, 12), this.mat);
    cone.rotation.x = Math.PI;
    cone.position.y = 0.55;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), this.mat);
    head.position.y = 1.5;
    this.body.add(cone, head);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), dark);
      eye.scale.set(1, 1.5, 0.6);
      eye.position.set(s * 0.17, 1.58, 0.38);
      const arm = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 6), this.mat);
      arm.position.set(s * 0.62, 0.9, 0.25);
      arm.rotation.set(-1.0, 0, -s * 0.8);
      this.body.add(eye, arm);
    }
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), dark);
    mouth.scale.set(1, 1.7, 0.5);
    mouth.position.set(0, 1.25, 0.41);
    this.body.add(mouth);
    this.group.add(this.body);
  }

  hurt(game: Game, dmg: number, byPlayer: boolean, _head: boolean, _dx: number, _dz: number) {
    if (!this.alive) return;
    this.health -= dmg;
    game.sfxAt("hit", this.x, this.z, 0.5);
    if (this.health <= 0) {
      this.alive = false;
      game.say(this.x, this.z, "Noooo... I will return!", 55, "Ghost", { urgent: true, rate: 0.85, range: 70 });
      if (byPlayer) {
        game.player.money += 150;
        game.notify("Ghost banished!  +$150");
      }
    }
  }
}

export class Haunted {
  group = new THREE.Group();
  shown = false;
  light: THREE.PointLight;
  ghosts: Ghost[] = [];
  private scene: THREE.Scene;
  private spikes: { x: number; z: number; g: THREE.Group; ph: number; hit: boolean }[] = [];
  private blades: { x: number; z: number; pivot: THREE.Group; ph: number; cd: number }[] = [];
  private jets: { x: number; z: number; ph: number }[] = [];
  private bears: { x: number; z: number; a: THREE.Group; b: THREE.Group; snapped: boolean; t: number }[] = [];
  private warnT = -100;
  private fogT = 0;
  private bladeLen = 5.2;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.light = new THREE.PointLight(0x66ff99, 0, 42, 1.6);
    this.light.position.set(HAUNT.hx, 4.5, HAUNT.hz);
    scene.add(this.light);
  }

  targets(out: Target[]) {
    for (const g of this.ghosts) if (g.alive) out.push(g);
  }

  show(game: Game, on: boolean) {
    if (on && !this.shown) {
      this.shown = true;
      this.build();
      this.scene.add(this.group);
    } else if (!on && this.shown) {
      this.shown = false;
      this.scene.remove(this.group);
      this.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          const mat = m.material as THREE.Material;
          mat.dispose();
        }
      });
      this.group.clear();
      this.spikes = [];
      this.blades = [];
      this.jets = [];
      this.bears = [];
      this.ghosts = [];
      this.light.intensity = 0;
    }
    void game;
  }

  private build() {
    const { hx, hz } = HAUNT;
    const steel = new THREE.MeshStandardMaterial({ color: 0xb8bcc8, metalness: 0.8, roughness: 0.35 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x2a2a30, metalness: 0.6, roughness: 0.5 });
    const coneG = new THREE.ConeGeometry(0.13, 1.1, 6);
    coneG.translate(0, 0.55, 0);
    for (const [dx, dz] of HAUNT_TRAPS.spikes) {
      const g = new THREE.Group();
      g.position.set(hx + dx, 0.12, hz + dz);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const c = new THREE.Mesh(coneG, steel);
        c.position.set(i * 0.9, 0, j * 0.9);
        c.castShadow = true;
        g.add(c);
      }
      g.scale.y = 0.02;
      this.group.add(g);
      this.spikes.push({ x: hx + dx, z: hz + dz, g, ph: this.spikes.length * 1.1, hit: false });
    }
    const L = this.bladeLen;
    for (const [dx, dz, ph] of HAUNT_TRAPS.blades) {
      const pivot = new THREE.Group();
      pivot.position.set(hx + dx, 6.3, hz + dz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, L, 0.12), iron);
      arm.position.y = -L / 2;
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.07, 18), steel);
      blade.rotation.x = Math.PI / 2;
      blade.position.y = -L;
      blade.castShadow = true;
      pivot.add(arm, blade);
      this.group.add(pivot);
      this.blades.push({ x: hx + dx, z: hz + dz, pivot, ph, cd: 0 });
    }
    HAUNT_TRAPS.jets.forEach(([dx, dz], i) => this.jets.push({ x: hx + dx, z: hz + dz, ph: i * 1.8 }));
    const jawG = new THREE.BoxGeometry(0.9, 0.05, 0.34);
    jawG.translate(0, 0, -0.17);
    const toothG = new THREE.ConeGeometry(0.035, 0.14, 4);
    for (const [dx, dz] of HAUNT_TRAPS.bears) {
      const g = new THREE.Group();
      g.position.set(hx + dx, 0, hz + dz);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.8), iron);
      plate.position.y = 0.03;
      g.add(plate);
      const mkJaw = (sd: number) => {
        const pv = new THREE.Group();
        pv.position.set(0, 0.07, sd * 0.04);
        pv.scale.z = -sd;
        const j = new THREE.Mesh(jawG, steel);
        pv.add(j);
        for (let k = -2; k <= 2; k++) {
          const t = new THREE.Mesh(toothG, steel);
          t.position.set(k * 0.18, 0.07, -0.33);
          pv.add(t);
        }
        g.add(pv);
        return pv;
      };
      const a = mkJaw(-1);
      const b = mkJaw(1);
      a.rotation.x = 1.15;
      b.rotation.x = 1.15;
      this.group.add(g);
      this.bears.push({ x: hx + dx, z: hz + dz, a, b, snapped: false, t: 0 });
    }
    for (const [gx, gz] of [[hx, hz + 6], [hx - 13, hz + 2], [hx + 12, hz - 6], [hx + 4, hz + 24]] as [number, number][]) {
      const gh = new Ghost(gx, gz);
      this.ghosts.push(gh);
      this.group.add(gh.group);
    }
  }

  update(game: Game, dt: number) {
    if (!this.shown) {
      this.light.intensity = 0;
      return;
    }
    const { hx, hz } = HAUNT;
    const t = game.time;
    const p = game.player;
    const pp = game.playerPos();
    const dist = Math.hypot(pp.x - hx, pp.z - hz);
    // flickering ghost-light
    if (dist < 80) {
      this.light.intensity = 38 + 34 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 2.1)) + (Math.random() < 0.04 ? 60 : 0);
      this.light.color.setHSL(0.36 + 0.24 * Math.sin(t * 0.6), 0.85, 0.55);
    } else this.light.intensity = 0;
    // creeping fog
    this.fogT -= dt;
    if (dist < 120 && this.fogT <= 0) {
      this.fogT = 0.1;
      const a = Math.random() * 6.28,
        r = Math.random() * 38;
      game.fx.particles.emit(HAUNT.cx + Math.cos(a) * r, 0.5 + Math.random() * 0.8, HAUNT.cz + Math.sin(a) * r, (Math.random() - 0.5) * 0.8, 0.05, (Math.random() - 0.5) * 0.8, 5, 4, 8, 0.62, 0.74, 0.68, 0.17, 0, 0, 0.05);
    }
    if (dist < 58 && t - this.warnT > 90 && !p.dead) {
      this.warnT = t;
      game.notify("HAUNTED HOUSE — watch out for spikes, blades, fire, bear traps & ghosts!");
    }
    const onFoot = !p.inCar && !p.mount && !p.dead && !p.flying && !p.swing && p.y < 2.5 && !p.slide;
    const inside = Math.abs(pp.x - hx) < 20 && Math.abs(pp.z - hz) < 15;

    for (const s of this.spikes) {
      const c = (t * 0.9 + s.ph) % 3.2;
      let up = 0;
      if (c < 0.3) up = c / 0.3;
      else if (c < 1.3) up = 1;
      else if (c < 1.6) up = 1 - (c - 1.3) / 0.3;
      else if (c > 2.6) up = 0.14 + 0.05 * Math.sin(t * 60);
      s.g.scale.y = Math.max(0.02, up);
      if (up < 0.1) s.hit = false;
      if (onFoot && up > 0.7 && !s.hit && Math.abs(p.x - s.x) < 1.7 && Math.abs(p.z - s.z) < 1.7) {
        s.hit = true;
        game.hurtPlayer(26);
        p.vy = 6.5;
        game.sfx.hit(0.9);
        game.fx.sparks(p.x, 0.4, p.z, 0, 1, 0, 8);
      }
    }
    for (const b of this.blades) {
      const ang = Math.sin(t * 1.6 + b.ph) * 1.05;
      b.pivot.rotation.z = ang;
      b.cd -= dt;
      const tipX = b.x + this.bladeLen * Math.sin(ang);
      const tipY = 6.3 - this.bladeLen * Math.cos(ang);
      if (onFoot && b.cd <= 0 && Math.abs(tipX - p.x) < 1.35 && Math.abs(p.z - b.z) < 1.2 && tipY < p.y + 2.1 && tipY > p.y - 0.6) {
        b.cd = 0.9;
        game.hurtPlayer(22);
        p.vx += Math.cos(ang) * 6;
        game.sfx.hit(1);
        game.fx.sparks(tipX, tipY, b.z, 0, 0.5, 0, 6);
      }
    }
    for (const j of this.jets) {
      const on = (t + j.ph) % 4.5 > 3.0;
      if (!on) continue;
      for (let i = 0; i < 3; i++) game.fx.fire(j.x + (Math.random() - 0.5) * 0.5, 0.2 + Math.random() * 1.8, j.z + (Math.random() - 0.5) * 0.5, 1.4);
      if (Math.random() < dt * 8) game.fx.smoke(j.x, 2.2, j.z, 0.1, 0.9);
      if (onFoot && Math.hypot(p.x - j.x, p.z - j.z) < 1.2 && p.y < 2.5) game.hurtPlayer(16 * dt);
    }
    for (const b of this.bears) {
      if (b.snapped) {
        b.t -= dt;
        if (b.t <= 0) {
          b.snapped = false;
          b.a.rotation.x = 1.15;
          b.b.rotation.x = 1.15;
        }
      } else if (onFoot && p.y < 0.7 && Math.hypot(p.x - b.x, p.z - b.z) < 0.85) {
        b.snapped = true;
        b.t = 7;
        b.a.rotation.x = 0;
        b.b.rotation.x = 0;
        game.hurtPlayer(18);
        p.stunT = 2.4;
        game.sfx.hit(1);
        game.fx.sparks(b.x, 0.3, b.z, 0, 1, 0, 8);
        game.notify("BEAR TRAP! You are stuck for a moment!");
      }
    }
    for (const g of this.ghosts) {
      if (!g.alive) {
        g.fade -= dt * 1.5;
        g.mat.opacity = Math.max(0, g.fade) * 0.62;
        if (g.fade <= 0) g.group.visible = false;
        continue;
      }
      const dx = pp.x - g.x,
        dz = pp.z - g.z;
      const pd = Math.hypot(dx, dz);
      const chase = pd < 24 && !p.dead && !game.stealth();
      let vx = 0,
        vz = 0;
      if (chase) {
        vx = (dx / (pd || 1)) * 3.1;
        vz = (dz / (pd || 1)) * 3.1;
      } else {
        g.wanderT -= dt;
        if (g.wanderT <= 0) {
          g.wanderT = 3 + Math.random() * 3;
          const a = Math.random() * 6.28,
            r = Math.random() * 12;
          g.tx = g.home[0] + Math.cos(a) * r;
          g.tz = g.home[1] + Math.sin(a) * r;
        }
        const wx = g.tx - g.x,
          wz = g.tz - g.z;
        const wd = Math.hypot(wx, wz);
        if (wd > 0.5) {
          vx = (wx / wd) * 1.1;
          vz = (wz / wd) * 1.1;
        }
      }
      g.x += vx * dt;
      g.z += vz * dt;
      g.y = 0.6 + Math.sin(t * 1.7 + g.phase) * 0.25;
      if (Math.hypot(vx, vz) > 0.2) g.heading += Math.atan2(Math.atan2(vx, vz) - g.heading, 1) * Math.min(1, dt * 4);
      g.group.position.set(g.x, g.y, g.z);
      g.group.rotation.y = chase ? Math.atan2(dx, dz) : g.heading;
      g.body.rotation.z = Math.sin(t * 2 + g.phase) * 0.1;
      g.mat.opacity = 0.5 + 0.18 * Math.sin(t * 3 + g.phase);
      g.dmgCd -= dt;
      g.lineT -= dt;
      if (pd < 1.7 && !p.dead && Math.abs(p.y + 1 - (g.y + 1.2)) < 2.2 && g.dmgCd <= 0 && !game.stealth()) {
        g.dmgCd = 0.7;
        game.hurtPlayer(7);
        game.fx.shake = Math.max(game.fx.shake, 0.2);
      }
      if (pd < 22 && g.lineT <= 0 && !p.dead && inside) {
        g.lineT = 8 + Math.random() * 6;
        game.say(g.x, g.z, GHOST_LINES[Math.floor(Math.random() * GHOST_LINES.length)], 55, "Ghost", { rate: 0.82, range: 38 });
      }
    }
    void clamp;
  }
}
