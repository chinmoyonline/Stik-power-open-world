import * as THREE from "three";
import type { Game } from "./Game";
import { Ped } from "./peds";
import { CLUB } from "./world";
import { clamp } from "./util";

function checker(inv: boolean) {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 320;
  const g = c.getContext("2d")!;
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 10; j++)
      if (((i + j) & 1) === (inv ? 1 : 0)) {
        g.fillStyle = "#ffffff";
        g.fillRect(i * 32 + 1, j * 32 + 1, 30, 30);
      }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Animated parts of the night club: light-up dance floor, disco ball, moving beams, music and dancers. */
export class Club {
  group = new THREE.Group();
  light: THREE.PointLight;
  shown = false;
  inside = false;
  private mA: THREE.MeshBasicMaterial;
  private mB: THREE.MeshBasicMaterial;
  private ball: THREE.Mesh;
  private beams: { g: THREE.Group; m: THREE.MeshBasicMaterial; sp: number; ph: number }[] = [];
  private dancers: Ped[] = [];
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    // lights must always exist (adding a light later would recompile every shader)
    this.light = new THREE.PointLight(0xff40c0, 0, 50, 1.5);
    this.light.position.set(CLUB.cx, 5.5, CLUB.cz - 2);
    scene.add(this.light);

    const { cx, cz, H } = CLUB;
    const fz = cz - 2;
    this.mA = new THREE.MeshBasicMaterial({ map: checker(false), transparent: true, depthWrite: false, fog: false });
    this.mB = new THREE.MeshBasicMaterial({ map: checker(true), transparent: true, depthWrite: false, fog: false });
    const gA = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), this.mA);
    gA.rotation.x = -Math.PI / 2;
    gA.position.set(cx, 0.06, fz);
    const gB = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), this.mB);
    gB.rotation.x = -Math.PI / 2;
    gB.position.set(cx, 0.07, fz);
    this.group.add(gA, gB);

    // disco ball
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), new THREE.MeshBasicMaterial({ color: 0x777777 }));
    cord.position.set(cx, H - 0.8, fz);
    this.group.add(cord);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe8e8f0, metalness: 1, roughness: 0.18, flatShading: true, envMapIntensity: 2.2 }));
    this.ball.position.set(cx, H - 2.1, fz);
    this.group.add(this.ball);

    // sweeping light cones
    const coneGeo = new THREE.CylinderGeometry(0.05, 1.7, 11, 14, 1, true);
    coneGeo.translate(0, -5.5, 0);
    const spots: [number, number][] = [[-18, -8], [-9, 6], [0, -8], [9, 6], [18, -8], [-4, 10], [5, -2]];
    spots.forEach(([px, pz], i) => {
      const m = new THREE.MeshBasicMaterial({ color: 0xff40c0, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const g = new THREE.Group();
      g.position.set(cx + px, H - 0.6, cz + pz);
      const cone = new THREE.Mesh(coneGeo, m);
      cone.rotation.z = 0.55;
      g.add(cone);
      this.group.add(g);
      this.beams.push({ g, m, sp: 0.6 + (i % 3) * 0.35, ph: i * 0.9 });
    });
  }

  show(game: Game, on: boolean) {
    if (on && !this.shown) {
      this.shown = true;
      this.scene.add(this.group);
      this.spawnDancers(game);
    } else if (!on && this.shown) {
      this.shown = false;
      this.scene.remove(this.group);
      for (const p of this.dancers) game.removePed(p);
      this.dancers = [];
      this.light.intensity = 0;
    }
  }

  private spawnDancers(game: Game) {
    const cols = 6,
      rows = 4;
    const fz = CLUB.cz - 2;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const p = new Ped(false);
        p.state = "dance";
        p.club = true;
        p.x = CLUB.cx - 10 + c * 4 + (Math.random() - 0.5) * 1.6;
        p.z = fz - 8 + r * 5 + (Math.random() - 0.5) * 1.6;
        p.home = [p.x, p.z];
        p.yaw = Math.random() * 6;
        game.addPed(p);
        this.dancers.push(p);
      }
    const dj = new Ped(false, { skin: 0xc68642, shirt: 0x15151a, pants: 0x20202a, hair: 0x111111, phones: 0x222226, shoes: 0x111111, glasses: true });
    dj.state = "dance";
    dj.club = true;
    dj.x = CLUB.cx;
    dj.z = CLUB.z1 - 9.2;
    dj.home = [dj.x, dj.z];
    dj.yaw = Math.PI;
    game.addPed(dj);
    this.dancers.push(dj);
  }

  update(game: Game, dt: number) {
    const pp = game.playerPos();
    const dist = Math.hypot(pp.x - CLUB.cx, pp.z - CLUB.cz);
    this.inside = Math.abs(pp.x - CLUB.cx) < (CLUB.x1 - CLUB.x0) / 2 && Math.abs(pp.z - CLUB.cz) < (CLUB.z1 - CLUB.z0) / 2 && game.playerY() < 7;
    if (!this.shown) {
      this.light.intensity = 0;
      game.sfx.club(0);
      return;
    }
    const t = game.time;
    this.mA.color.setHSL((t * 0.25) % 1, 1, 0.55);
    this.mB.color.setHSL((t * 0.25 + 0.5) % 1, 1, 0.5);
    this.ball.rotation.y += dt * 0.9;
    for (const b of this.beams) {
      b.g.rotation.y = t * b.sp + b.ph;
      b.g.rotation.x = Math.sin(t * 0.8 + b.ph) * 0.25;
      b.m.color.setHSL((t * 0.2 + b.ph * 0.15) % 1, 1, 0.55);
    }
    const near = dist < 95;
    this.light.color.setHSL((t * 0.25) % 1, 1, 0.6);
    this.light.intensity = near ? 150 + 60 * Math.abs(Math.sin(t * 6.5)) : 0;
    const vol = this.inside ? 1 : Math.pow(clamp(1 - (dist - 24) / 120, 0, 1), 1.6) * 0.7;
    game.sfx.club(vol);
  }
}
