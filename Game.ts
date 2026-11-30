import * as THREE from "three";
import { Sky } from "./sky";
import { World, S, DISTRICT_NAMES, DISTRICT_COLORS, NEW_DISTRICTS, PLACES, SLIDES, districtOf, HOUSE, RAIL_MID, FAIR, WP, inLava, inWater, type Pickup, type Chunk } from "./world";
import { Speech } from "./speech";
import type { Settings } from "./save";
import { Rail } from "./rail";
import { MilSystem, type Tank, type Heli, type Soldier } from "./mil";
import { Animals } from "./animals";
import { Club } from "./club";
import { Powers } from "./powers";
import { Dragons } from "./dragons";
import { Haunted } from "./haunted";
import { ZoneFx } from "./zonefx";
import { waterLevelAt, zeroGAt, inMud, ZN } from "./zones";
import { rayTarget, type Target } from "./targets";
import { Fx } from "./fx";
import { Sfx } from "./audio";
import { input, readMove, readFire, readBrake, readWeb, readUp, readDown, consume, consumeLook, attachKeyboard, resetInput } from "./input";
import { equipGun } from "./models";
import { animateHuman, placeHuman, disposeHuman, createHuman, type HumanModel, type HumanOpts } from "./human";
import { HEROES, HERO_ORDER, createHero, type HeroId, type HeroDef } from "./heroes";
import {
  Car, createCar, randomKind, placeOnRoad, randomRoadSpot, updateCar, collideCars, damageCar, carNear, setHeadlights,
} from "./cars";
import { Ped, updatePed, pushOut, placePedAtCorner, randomCornerSpot } from "./peds";
import { PAIN_LINES, DEATH_LINES } from "./speech";
import { QUALITY_PRESETS, INITIAL_HUD, type HudState, type Quality, type Collider, type QualityPreset } from "./types";
import { clamp, damp, lerp, smoothstep, wrapAngle } from "./util";

interface WeaponDef {
  id: string;
  name: string;
  dmg: number;
  rate: number;
  mag: number;
  reload: number;
  spread: number;
  pellets: number;
  range: number;
  vol: number;
}
export const WEAPONS: WeaponDef[] = [
  { id: "pistol", name: "PISTOL", dmg: 26, rate: 0.27, mag: 12, reload: 1.2, spread: 0.012, pellets: 1, range: 140, vol: 0.9 },
  { id: "smg", name: "MICRO SMG", dmg: 13, rate: 0.075, mag: 30, reload: 1.6, spread: 0.032, pellets: 1, range: 120, vol: 0.9 },
  { id: "shotgun", name: "PUMP SHOTGUN", dmg: 12, rate: 0.85, mag: 6, reload: 2.1, spread: 0.075, pellets: 8, range: 55, vol: 1 },
  { id: "rifle", name: "ASSAULT RIFLE", dmg: 21, rate: 0.1, mag: 30, reload: 1.9, spread: 0.018, pellets: 1, range: 200, vol: 1 },
  { id: "rpg", name: "RPG", dmg: 0, rate: 1.6, mag: 1, reload: 2.4, spread: 0, pellets: 1, range: 300, vol: 1 },
];

interface AmmoState {
  mag: number;
  reserve: number;
  owned: boolean;
}

type Mount = { type: "tank"; t: Tank } | { type: "heli"; h: Heli };
interface Disguise {
  name: string;
  t: number;
  gun: number;
  pitch: number;
}

const CHAT: string[][] = [
  ["Hello! How are you?", "I'm fine, thank you. And you?", "Doing great, thanks for asking!", "Nice weather today, isn't it?", "Yes, it's a lovely day!"],
  ["Hey! Long time no see!", "Hi! Yes, how have you been?", "Good, good. How is your family?", "Everyone is doing well, thanks.", "That's great. See you around!", "Take care, bye!"],
  ["Excuse me, where is the railway station?", "Just follow the road south, you can't miss it.", "Thank you so much!", "No problem. Have a nice day!"],
  ["Have you seen the Chinmoy house? It is huge!", "Yes! That sign is amazing.", "Tonight I'm going to the disco club.", "Me too! Let's go together."],
  ["Are you going to the funfair?", "Yes, I love the Ferris wheel!", "Let's ride the carousel too.", "Great idea, come on!"],
  ["Did you hear about the dragons up north?", "No way! Is that true?", "They say they breathe fire.", "I'm never going there!"],
  ["Have you tried the water park?", "Yes, the slides are so much fun!", "I want to go again tomorrow.", "Bring a towel!"],
];
const CHAT_MORNING = ["Good morning!", "Good morning! How are you today?", "Very well, thank you. Going to work?", "Yes, see you later!", "Goodbye!"];
const CHAT_EVENING = ["Good evening!", "Good evening! How was your day?", "Pretty good, thanks. Just heading home.", "Me too. Have a nice night!", "You too, goodnight!"];
const COP_FOOT = ["Stop right there!", "Police! Freeze!", "Drop your weapon!", "Put your hands up!", "You are under arrest!", "Don't move!", "Get on the ground!", "Surrender now!"];
const COP_HIGH = ["Suspect is armed and dangerous!", "We need backup, now!", "Shoot him if he runs!", "He is heading this way!"];
const COP_CAR = ["This is the police! Pull over now!", "Stop the vehicle immediately!", "Pull over! Right now!", "You cannot escape!"];
const SOLDIER_LINES = ["Enemy spotted!", "Open fire!", "Intruder in the base!", "Get him!", "Target acquired!", "Don't let him escape!"];
const FLEE_LINES = ["Help! Help!", "Run! Run away!", "Oh no! He has a gun!", "Somebody call the police!", "Please, don't hurt me!", "Get out of the way!"];
const GREETINGS = ["Hello there!", "Hi! Nice day, isn't it?", "Good day!", "Hey, how are you?", "Excuse me!", "Nice outfit!"];

interface Conv {
  a: Ped;
  b: Ped;
  lines: string[];
  i: number;
  t: number;
  fixed: boolean;
  tries: number;
}

const HAND_ATK = new Set<string>(["web", "batarang", "bottle", "venom", "shard"]);

interface Player {
  x: number;
  z: number;
  y: number;
  vy: number;
  vx: number;
  vz: number;
  yaw: number;
  health: number;
  armor: number;
  money: number;
  model: HumanModel;
  inCar: Car | null;
  weapon: number;
  ammo: AmmoState[];
  fireCd: number;
  reloadT: number;
  lastShot: number;
  phase: number;
  dead: boolean;
  deadT: number;
  hitCd: number;
  aim: number;
  hero: HeroId;
  flying: boolean;
  swing: { ax: number; ay: number; az: number; len: number; t: number } | null;
  altCd: number;
  lastWeb: number;
  aimPitch: number;
  lean: number;
  atk: number;
  standCar: Car | null;
  mount: Mount | null;
  store: number;
  swallowT: number;
  disguise: Disguise | null;
  voice: number;
  stunT: number;
  slide: { i: number; t: number } | null;
}

export interface Profile {
  settings: Settings;
  money: number;
  owned: HeroId[];
  hero: HeroId;
}

interface Rocket {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  life: number;
  byPlayer: boolean;
  speed?: number;
  enemy?: boolean;
}

export interface RayHit {
  t: number;
  kind: "none" | "ground" | "wall" | "ped" | "car" | "player" | "target";
  target?: Target;
  ped?: Ped;
  car?: Car;
  head?: boolean;
  nx: number;
  ny: number;
  nz: number;
}

const _rb = { t: 0, axis: -1, sgn: 0 };
function rayBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number, maxT: number) {
  let tmin = 0,
    tmax = maxT;
  let axis = -1,
    sgn = 0;
  const o = [ox, oy, oz],
    d = [dx, dy, dz],
    lo = [minX, minY, minZ],
    hi = [maxX, maxY, maxZ];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < lo[i] || o[i] > hi[i]) return false;
    } else {
      let t1 = (lo[i] - o[i]) / d[i],
        t2 = (hi[i] - o[i]) / d[i];
      let s = -1;
      if (t1 > t2) {
        const tt = t1;
        t1 = t2;
        t2 = tt;
        s = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        axis = i;
        sgn = s;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return false;
    }
  }
  if (axis < 0) return false;
  _rb.t = tmin;
  _rb.axis = axis;
  _rb.sgn = sgn;
  return true;
}

const START_HOUR = 9.2;
const DAY_SECONDS = 80; // real seconds per game hour

export class Game {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  world!: World;
  sky = new Sky();
  fx!: Fx;
  sfx = new Sfx();
  speech = new Speech();
  rail!: Rail;
  mil!: MilSystem;
  animals!: Animals;
  targets: Target[] = [];
  q: QualityPreset;
  cars: Car[] = [];
  peds: Ped[] = [];
  rockets: Rocket[] = [];
  player!: Player;
  time = 0;
  hour = START_HOUR;
  camYaw = 0;
  camPitch = 0.12;
  lookOffYaw = 0;
  lookOffPitch = 0;
  lastLook = -10;
  focus = { x: 0, z: 0 };
  colTmp: Collider[] = [];
  colTmp2: Collider[] = [];
  wanted = 0;
  heat = 0;
  evadeT = 0;
  paused = false;
  ready = false;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private headlight: THREE.SpotLight;
  private raf = 0;
  private last = 0;
  private detach: () => void;
  private onHud: (h: HudState) => void;
  private hudT = 0;
  private miniT = 0;
  private hud: HudState = { ...INITIAL_HUD };
  private msgId = 0;
  private minimap: HTMLCanvasElement | null = null;
  private trafficT = 0;
  private pedT = 0;
  private copT = 0;
  private lastNight = -1;
  private shadowAcc = 0;
  private camSmooth = new THREE.Vector3();
  private fovCur = 65;
  private v1 = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private v3 = new THREE.Vector3();
  private canEnter = false;
  owned: HeroId[] = ["gangster", "spider"];
  private webMesh!: THREE.Mesh;
  private lastWebMsg = -10;
  private beamSnd = 0;
  club!: Club;
  haunted!: Haunted;
  zonefx!: ZoneFx;
  swimming = false;
  zeroG = false;
  private fogNear = 60;
  private fogFar = 280;
  convs: Conv[] = [];
  private pairT = 1;
  private greetT = 3;
  private subT = 0;
  private voiceCd = 3;
  private radioT = -100;
  private wading = false;
  npcTalk = true;
  playerVoice = true;
  policeOn = true;
  sens = 1;
  private wadeT = 0;
  powers!: Powers;
  dragons!: Dragons;
  hidden = false;
  waypoint: { x: number; z: number } | null = null;
  private wpMesh!: THREE.Mesh;
  private lastHudKey = "";
  private frameEma = 0.016;
  private adaptT = 0;
  private prCur = 1;
  private lastBuildT = 0;
  private lavaMsg = -10;
  colTmp3: Collider[] = [];
  private camDist = 4;
  private pVoiceT = -10;
  private shotCount = 0;
  private onResize: () => void;

  constructor(canvas: HTMLCanvasElement, quality: Quality, onHud: (h: HudState) => void, profile: Profile) {
    this.canvas = canvas;
    this.q = QUALITY_PRESETS[quality];
    this.onHud = onHud;
    const q = this.q;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q.antialias, powerPreference: "high-performance" });
    this.prCur = Math.min(window.devicePixelRatio || 1, q.pixelRatio);
    this.renderer.setPixelRatio(this.prCur);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(65, 1, 0.4, 1800);
    this.scene.add(this.camera);
    this.onResize = () => {
      const w = window.innerWidth,
        h = window.innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    this.onResize();
    window.addEventListener("resize", this.onResize);
    window.addEventListener("orientationchange", this.onResize);

    const far = q.radius * S * 0.94;
    this.scene.fog = new THREE.Fog(0xaec6e0, far * 0.2, far);
    this.fogNear = far * 0.2;
    this.fogFar = far;

    // sky + env
    this.scene.add(this.sky.mesh, this.sky.stars, this.sky.clouds);
    this.sky.update(START_HOUR, new THREE.Vector3(), 0);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const envSky = new Sky();
    envSky.update(11.5, new THREE.Vector3(), 0);
    envScene.add(envSky.mesh);
    const rt = pm.fromScene(envScene, 0, 0.1, 2000);
    this.scene.environment = rt.texture;
    pm.dispose();

    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x55524a, 0.4);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2dd, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(q.shadow, q.shadow);
    const sc = this.sun.shadow.camera;
    const ext = q.shadow >= 2048 ? 85 : 62;
    sc.left = -ext;
    sc.right = ext;
    sc.top = ext;
    sc.bottom = -ext;
    sc.near = 1;
    sc.far = 520;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.radius = 2;
    this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.sun, this.sun.target);

    this.headlight = new THREE.SpotLight(0xfff0cf, 0, 70, 0.6, 0.55, 1.2);
    this.scene.add(this.headlight, this.headlight.target);

    this.fx = new Fx(this.scene);
    this.world = new World(this.scene, q, Math.min(q.antialias ? 16 : 8, this.renderer.capabilities.getMaxAnisotropy()));
    this.rail = new Rail(this.scene);
    this.mil = new MilSystem(this.scene);
    this.animals = new Animals(this.scene);
    this.club = new Club(this.scene);
    this.powers = new Powers();
    this.dragons = new Dragons(this.scene);
    this.haunted = new Haunted(this.scene);
    this.zonefx = new ZoneFx(this.scene);
    this.speech.attach(this.sfx);
    this.applySettings(profile.settings);
    this.world.onChunk = (c) => {
      this.mil.onChunk(this, c);
      this.animals.onChunk(this, c);
      this.dragons.onChunk(this, c);
      if (c.district === "club") this.club.show(this, true);
      if (c.district === "haunted") this.haunted.show(this, true);
      this.zonefx.onChunk(this, c);
      this.spawnCrowd(c);
    };
    this.world.onUnload = (c) => {
      const k = c.bi + "," + c.bj;
      this.mil.removeChunk(k);
      this.animals.removeChunk(k);
      this.dragons.removeChunk(k);
      if (c.district === "club") this.club.show(this, false);
      if (c.district === "haunted") this.haunted.show(this, false);
      this.zonefx.removeChunk(k);
      this.convs = this.convs.filter((cv) => cv.a.keep !== k);
      for (const pd of [...this.peds]) if (pd.keep === k) this.removePed(pd);
    };

    // player
    const model = createHero("gangster");
    this.scene.add(model.group);
    this.player = {
      x: HOUSE.spawnX, z: HOUSE.spawnZ, y: 0, vy: 0, vx: 0, vz: 0, yaw: 0, health: 100, armor: 0, money: 2500, model,
      inCar: null, weapon: 0,
      ammo: [
        { mag: 12, reserve: 84, owned: true },
        { mag: 30, reserve: 150, owned: true },
        { mag: 6, reserve: 36, owned: true },
        { mag: 30, reserve: 150, owned: true },
        { mag: 1, reserve: 0, owned: false },
      ],
      fireCd: 0, reloadT: 0, lastShot: -10, phase: 0, dead: false, deadT: 0, hitCd: 0, aim: 0,
      hero: "gangster", flying: false, swing: null, altCd: 0, lastWeb: -10, aimPitch: 0, lean: 0, atk: 0, standCar: null,
      mount: null, store: 0, swallowT: 0, disguise: null, voice: 118, stunT: 0, slide: null,
    };
    equipGun(model, "pistol");
    this.owned = profile.owned.slice();
    this.player.money = profile.money;
    this.webMesh = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.webMesh.visible = false;
    this.webMesh.frustumCulled = false;
    this.scene.add(this.webMesh);
    this.wpMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 300, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })
    );
    this.wpMesh.visible = false;
    this.wpMesh.frustumCulled = false;
    this.scene.add(this.wpMesh);
    if (profile.hero !== "gangster" && this.owned.includes(profile.hero)) this.setHero(profile.hero, true);
    this.camYaw = 0;
    this.focus.x = this.player.x;
    this.focus.z = this.player.z;

    this.world.update(this.player.x, this.player.z, 9999);
    this.detach = attachKeyboard();
    resetInput();

    // parked starter cars on the plaza in front of the house
    const c1 = createCar("sports", 0xc1121c);
    c1.x = 34;
    c1.z = 27;
    c1.heading = Math.PI;
    c1.role = "parked";
    c1.driver = "none";
    this.addCar(c1);
    const c2 = createCar("suv", 0x1d3f8a);
    c2.x = 67;
    c2.z = 27;
    c2.heading = Math.PI;
    c2.role = "parked";
    c2.driver = "none";
    this.addCar(c2);

    this.updateCamera(0.016, true);
    this.populate();
    this.world.updateSignals(0);
    this.renderer.compile(this.scene, this.camera);
    this.ready = true;
    this.hud.ready = true;
    this.notify("Welcome to Gangster City! You are standing in front of the CHINMOY house.");
    this.emitHud();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  setMinimap(c: HTMLCanvasElement | null) {
    this.minimap = c;
  }

  setSound(on: boolean) {
    this.sfx.setEnabled(on);
    this.speech.enabled = on;
    if (!on) this.speech.cancel();
  }
  unlockAudio() {
    this.sfx.init();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.detach();
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("orientationchange", this.onResize);
    this.speech.cancel();
    try {
      this.sfx.setEnabled(false);
      void this.sfx.ctx?.close();
    } catch {
      /* ignore */
    }
    this.renderer.dispose();
    resetInput();
  }

  /* ------------------------------ helpers ------------------------------ */

  notify(msg: string) {
    this.hud.message = msg;
    this.hud.messageId = ++this.msgId;
  }

  voiceAt(p: Ped, dying: boolean) {
    this.cry(p.x, p.z, p.pitch, dying, p, p.cop ? "Police" : "Citizen");
  }

  /** a pain cry ("Ahh!", "Ohh no!", "Stop it, please!") */
  cry(x: number, z: number, pitch: number, dying: boolean, who: { voiceT: number }, label = "Citizen") {
    if (this.time - who.voiceT < 1.2 && !dying) return;
    who.voiceT = this.time;
    const lines = dying ? DEATH_LINES : PAIN_LINES;
    const line = lines[Math.floor(Math.random() * lines.length)];
    const ok = this.say(x, z, line, pitch, label, { urgent: dying, range: 70 });
    if (!ok && this.npcTalk && !this.speech.available) {
      const vol = Math.pow(clamp(1 - Math.hypot(x - this.focus.x, z - this.focus.z) / 90, 0, 1), 1.4);
      this.sfx.voice(vol, pitch * (0.92 + Math.random() * 0.16), dying ? 0.75 : 0.38, dying || Math.random() < 0.5 ? "oh" : "ah");
    }
  }

  subtitle(label: string, text: string) {
    this.hud.subtitle = label + "|" + text;
    this.hud.subId++;
    this.subT = 2.2 + text.length * 0.05;
  }

  /** a character says something: spoken with a real voice and shown as a subtitle */
  say(x: number, z: number, text: string, pitchHz: number, label: string, o: { urgent?: boolean; rate?: number; range?: number } = {}): boolean {
    if (!this.npcTalk) return false;
    const d = Math.hypot(x - this.focus.x, z - this.focus.z);
    const vol = clamp(1 - d / (o.range ?? 55), 0, 1);
    if (vol < 0.1) return false;
    const ok = this.speech.say(text, clamp(pitchHz / 125, 0.3, 2), Math.pow(vol, 0.6), Math.floor(pitchHz * 7), !!o.urgent, o.rate ?? 1.05);
    if (ok) this.subtitle(label, text);
    return ok;
  }

  radio(text: string) {
    if (!this.npcTalk) return;
    if (this.speech.say(text, 0.82, 0.8, 4242, true, 1.1)) this.subtitle("Dispatch", text);
  }

  startConv(a: Ped, b: Ped, fixed = false) {
    const h = this.hour;
    const r = Math.random();
    let lines: string[];
    if (r < 0.3 && h >= 5 && h < 12) lines = CHAT_MORNING;
    else if (r < 0.3 && (h >= 18 || h < 5)) lines = CHAT_EVENING;
    else lines = CHAT[Math.floor(Math.random() * CHAT.length)];
    a.state = "talk";
    b.state = "talk";
    a.partner = b;
    b.partner = a;
    this.convs.push({ a, b, lines, i: 0, t: 0.5 + Math.random(), fixed, tries: 0 });
  }

  private endConv(c: Conv) {
    this.convs.splice(this.convs.indexOf(c), 1);
    for (const pd of [c.a, c.b]) {
      if (pd.state === "talk") pd.state = "walk";
      pd.partner = null;
      pd.talkCd = 14 + Math.random() * 20;
    }
  }

  private updateConvs(dt: number) {
    this.pairT -= dt;
    if (this.pairT <= 0) {
      this.pairT = 1.1;
      const near: Ped[] = [];
      for (const pd of this.peds) if (pd.state === "walk" && !pd.cop && !pd.club && pd.talkCd <= 0 && Math.hypot(pd.x - this.focus.x, pd.z - this.focus.z) < 40) near.push(pd);
      for (let i = 0; i < near.length && this.convs.length < 6; i++)
        for (let j = i + 1; j < near.length; j++) {
          const a = near[i],
            b = near[j];
          if (a.state !== "walk" || b.state !== "walk") continue;
          if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 12 && Math.random() < 0.55) {
            this.startConv(a, b);
            break;
          }
        }
    }
    for (const c of [...this.convs]) {
      const bad = c.a.state !== "talk" || c.b.state !== "talk" || c.a.partner !== c.b || c.b.partner !== c.a;
      if (bad) {
        this.endConv(c);
        continue;
      }
      if (c.i >= c.lines.length) {
        if (c.fixed) {
          c.lines = CHAT[Math.floor(Math.random() * CHAT.length)];
          c.i = 0;
          c.t = 5 + Math.random() * 6;
        } else this.endConv(c);
        continue;
      }
      c.t -= dt;
      if (c.t > 0) continue;
      const speaker = c.i % 2 === 0 ? c.a : c.b;
      const text = c.lines[c.i];
      if (Math.hypot(speaker.x - this.focus.x, speaker.z - this.focus.z) < 28) {
        const ok = this.say(speaker.x, speaker.z, text, speaker.pitch, "Citizen", { range: 34 });
        if (!ok && c.tries++ < 8) {
          c.t = 0.5;
          continue;
        }
      }
      c.tries = 0;
      speaker.speakT = 0.6 + text.length * 0.065;
      c.t = 1.05 + text.length * 0.07;
      c.i++;
    }
    this.greetT -= dt;
    if (this.greetT <= 0) {
      this.greetT = 2.5;
      const p = this.player;
      if (!p.inCar && !p.mount && !p.dead && !this.speech.busy()) {
        for (const pd of this.peds) {
          if (pd.state !== "walk" || pd.cop || pd.greeted) continue;
          if (Math.hypot(pd.x - p.x, pd.z - p.z) < 3.2 && Math.random() < 0.4) {
            pd.greeted = true;
            this.say(pd.x, pd.z, GREETINGS[Math.floor(Math.random() * GREETINGS.length)], pd.pitch, "Citizen", { range: 20 });
            break;
          }
        }
      }
    }
  }

  /** police shouts, soldier battle-cries and the screams of fleeing citizens */
  private updateVoices(dt: number) {
    this.subT -= dt;
    if (this.subT <= 0 && this.hud.subtitle) this.hud.subtitle = "";
    this.updateConvs(dt);
    this.voiceCd -= dt;
    if (this.voiceCd > 0 || this.player.dead) return;
    const pp = this.playerPos();
    if (this.wanted > 0) {
      let best: { x: number; z: number; pitch: number; car: boolean } | null = null;
      let bd = 60;
      for (const pd of this.peds) {
        if (!pd.cop || pd.state === "dead") continue;
        const d = Math.hypot(pd.x - pp.x, pd.z - pp.z);
        if (d < bd) {
          bd = d;
          best = { x: pd.x, z: pd.z, pitch: pd.pitch, car: false };
        }
      }
      for (const c of this.cars) {
        if (c.role !== "police" || !c.chase || c.exploded) continue;
        const d = Math.hypot(c.x - pp.x, c.z - pp.z);
        if (d < bd * 0.85) {
          bd = d;
          best = { x: c.x, z: c.z, pitch: 100, car: true };
        }
      }
      if (best) {
        const pool = best.car || this.player.inCar ? COP_CAR : this.wanted >= 3 ? COP_FOOT.concat(COP_HIGH) : COP_FOOT;
        const ok = this.say(best.x, best.z, pool[Math.floor(Math.random() * pool.length)], best.pitch, "Police", { urgent: true, range: 70, rate: 1.0 });
        this.voiceCd = ok ? 3.8 + Math.random() * 2.5 : 0.8;
        return;
      }
    }
    if (this.mil.hostile) {
      let bs: Soldier | null = null;
      let bd = 95;
      for (const s of this.mil.soldiers) {
        if (!s.alive || s.alertT <= 0) continue;
        const d = Math.hypot(s.x - pp.x, s.z - pp.z);
        if (d < bd) {
          bd = d;
          bs = s;
        }
      }
      if (bs) {
        const ok = this.say(bs.x, bs.z, SOLDIER_LINES[Math.floor(Math.random() * SOLDIER_LINES.length)], bs.pitch, "Soldier", { range: 100, rate: 1.0 });
        this.voiceCd = ok ? 3.2 + Math.random() * 2 : 0.8;
        return;
      }
    }
    let fl: Ped | null = null;
    let fd = 32;
    for (const pd of this.peds) {
      if (pd.state !== "flee" || pd.cop) continue;
      const d = Math.hypot(pd.x - pp.x, pd.z - pp.z);
      if (d < fd) {
        fd = d;
        fl = pd;
      }
    }
    if (fl && !this.speech.busy()) {
      const ok = this.say(fl.x, fl.z, FLEE_LINES[Math.floor(Math.random() * FLEE_LINES.length)], fl.pitch, "Citizen", { range: 40 });
      this.voiceCd = ok ? 3.5 + Math.random() * 2 : 1;
      return;
    }
    this.voiceCd = 1;
  }

  /** friends chatting at the plaza, the funfair, the water park, the temple and the port */
  private spawnCrowd(c: Chunk) {
    const spots: Record<string, [number, number][]> = {
      plaza: [[24, 34], [76, 34], [40, 28]],
      fair: [[FAIR.cx - 3, FAIR.cz + 22], [FAIR.cx + 3, FAIR.cz + 8], [FAIR.cx - 20, FAIR.cz + 14], [FAIR.cx + 7, FAIR.cz - 4]],
      waterpark: [[WP.cx + 2, WP.cz - 12], [WP.cx - 6, WP.cz - 18], [WP.cx + 30, WP.cz + 16]],
      temple: [[-350 - 3, 450 + 33]],
      sunport: [[-450 + 14, -50 + 2]],
      neon: [[ZN.neon.cx - 6, ZN.neon.cz + 4], [ZN.neon.cx + 12, ZN.neon.cz + 8]],
      glassdome: [[ZN.dome.cx + 3, ZN.dome.cz + 10], [ZN.dome.cx - 12, ZN.dome.cz + 2]],
    };
    const list = spots[c.district];
    if (!list) return;
    const key = c.bi + "," + c.bj;
    for (const [x, z] of list) {
      const a = new Ped(false),
        b = new Ped(false);
      a.x = x - 0.8;
      b.x = x + 0.8;
      a.z = b.z = z;
      a.keep = b.keep = key;
      a.yaw = Math.PI / 2;
      b.yaw = -Math.PI / 2;
      this.addPed(a);
      this.addPed(b);
      this.startConv(a, b, true);
    }
  }

  isWater(x: number, z: number) {
    return waterLevelAt(x, z) >= 0;
  }

  playerY() {
    const p = this.player;
    if (p.mount) return p.mount.type === "heli" ? p.mount.h.y + 1.5 : 2.4;
    return p.inCar ? 1.0 : p.y + 1.2;
  }

  /** true while the player is disguised and has not fired recently – soldiers and police ignore them */
  stealth() {
    return !!this.player.disguise && this.time - this.player.lastShot > 3.5;
  }

  canSee(ox: number, oy: number, oz: number, tx: number, ty: number, tz: number) {
    const dx = tx - ox,
      dy = ty - oy,
      dz = tz - oz;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.5) return true;
    const h = this.castRay(ox, oy, oz, dx / d, dy / d, dz / d, d - 0.3, { staticOnly: true });
    return h.kind === "none";
  }

  /** hostile laser (soldiers, helicopters): hitscan with a visible beam, can miss or be blocked by buildings */
  enemyLaser(ox: number, oy: number, oz: number, acc: number, dmg: number, color: number) {
    const p = this.player;
    if (p.dead) return;
    const pp = this.playerPos();
    const ty = this.playerY();
    const d0 = Math.hypot(pp.x - ox, ty - oy, pp.z - oz) || 1;
    let chance = clamp(acc - d0 * 0.004, 0.06, acc);
    if (Math.hypot(pp.vx, pp.vz) > 8 || p.flying) chance *= 0.6;
    let hitIt = Math.random() < chance;
    const tx = pp.x + (hitIt ? 0 : (Math.random() - 0.5) * 5);
    const tz = pp.z + (hitIt ? 0 : (Math.random() - 0.5) * 5);
    const tyy = Math.max(0.2, ty + (hitIt ? 0 : (Math.random() - 0.3) * 2));
    const dd = Math.hypot(tx - ox, tyy - oy, tz - oz) || 1;
    const ux = (tx - ox) / dd,
      uy = (tyy - oy) / dd,
      uz = (tz - oz) / dd;
    const h = this.castRay(ox, oy, oz, ux, uy, uz, dd, { staticOnly: true });
    const end = new THREE.Vector3(tx, tyy, tz);
    if (h.kind !== "none") {
      hitIt = false;
      end.set(ox + ux * h.t, oy + uy * h.t, oz + uz * h.t);
    }
    this.fx.tracer(this.v1.set(ox, oy, oz), end, color, 2.4, 0.11);
    const c = new THREE.Color(color);
    this.fx.particles.emit(ox, oy, oz, 0, 0, 0, 0.12, 0.7, 0.2, c.r, c.g, c.b, 1, 1);
    this.sfxAt("laser", ox, oz, 0.8);
    if (hitIt) {
      this.hurtPlayer(dmg);
      if (p.inCar) damageCar(this, p.inCar, dmg * 0.7, false);
      this.fx.sparks(end.x, end.y, end.z, -ux, 0.3, -uz, 3);
    } else this.fx.sparks(end.x, end.y, end.z, -ux, 0.5, -uz, 2);
  }

  /** tank shell */
  spawnShell(o: THREE.Vector3, dir: THREE.Vector3) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.0, 8), new THREE.MeshBasicMaterial({ color: 0x7fffd4 }));
    mesh.geometry.rotateX(Math.PI / 2);
    this.scene.add(mesh);
    this.rockets.push({ mesh, x: o.x, y: o.y, z: o.z, dx: dir.x, dy: dir.y, dz: dir.z, life: 5, byPlayer: false, speed: 52, enemy: true });
  }

  playerPos() {
    const c = this.player.inCar;
    if (c) return { x: c.x, z: c.z, vx: c.vx, vz: c.vz };
    const mt = this.player.mount;
    if (mt) {
      const e = mt.type === "tank" ? mt.t : mt.h;
      return { x: e.x, z: e.z, vx: e.vx, vz: e.vz };
    }
    return { x: this.player.x, z: this.player.z, vx: this.player.vx, vz: this.player.vz };
  }

  inView(x: number, z: number, maxD: number) {
    const dx = x - this.camera.position.x,
      dz = z - this.camera.position.z;
    const d = Math.hypot(dx, dz);
    if (d > maxD) return false;
    if (d < 45) return true;
    this.camera.getWorldDirection(this.v3);
    return (dx * this.v3.x + dz * this.v3.z) / d > 0.3;
  }

  lineClear(x0: number, z0: number, x1: number, z1: number) {
    const cols = this.world.nearColliders((x0 + x1) / 2, (z0 + z1) / 2, this.colTmp2);
    const dx = x1 - x0,
      dz = z1 - z0;
    for (const c of cols) {
      if (c.h < 2.5) continue;
      if (rayBox(x0, 1, z0, dx, 0, dz, c.minX, c.maxX, 0, 10, c.minZ, c.maxZ, 1)) return false;
    }
    return true;
  }

  sfxAt(name: string, x: number, z: number, vol = 1) {
    const d = Math.hypot(x - this.focus.x, z - this.focus.z);
    const v = vol * Math.pow(clamp(1 - d / 170, 0, 1), 1.6);
    if (this.player.swallowT > 0) this.player.store = Math.min(1, this.player.store + v * 0.1);
    if (v < 0.02) return;
    if (name === "crash") this.sfx.crash(v);
    else if (name === "laser") this.sfx.laser(v);
    else if (name === "glass") this.sfx.glass(v);
    else if (name === "dragonroar") this.sfx.dragonRoar(v);
    else if (name === "breath") this.sfx.breath(v);
    else if (name === "bark") this.sfx.bark(v);
    else if (name === "yelp") this.sfx.yelp(v);
    else if (name === "roar") this.sfx.roar(v);
    else if (name === "trainhorn") this.sfx.trainHorn(v);
    else if (name === "explosion") this.sfx.explosion(v);
    else if (name === "hit") this.sfx.hit(v);
    else this.sfx.shot(name, v);
  }

  addCar(c: Car) {
    this.cars.push(c);
    this.scene.add(c.model.group);
    c.model.group.position.set(c.x, 0, c.z);
    c.model.group.rotation.y = c.heading;
  }
  removeCar(c: Car) {
    this.scene.remove(c.model.group);
    c.model.dispose();
    const i = this.cars.indexOf(c);
    if (i >= 0) this.cars.splice(i, 1);
  }
  addPed(p: Ped) {
    this.peds.push(p);
    this.scene.add(p.model.group);
  }
  removePed(p: Ped) {
    this.scene.remove(p.model.group);
    p.model.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
    });
    const i = this.peds.indexOf(p);
    if (i >= 0) this.peds.splice(i, 1);
  }

  /* ----------------------------- ray casting ----------------------------- */

  castRay(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number, o: { ignoreCar?: Car | null; ignorePed?: Ped | null; player?: boolean; staticOnly?: boolean } = {}): RayHit {
    const hit: RayHit = { t: maxT, kind: "none", nx: -dx, ny: -dy, nz: -dz };
    if (dy < -1e-6) {
      const t = -oy / dy;
      if (t > 0 && t < hit.t) {
        hit.t = t;
        hit.kind = "ground";
        hit.nx = 0;
        hit.ny = 1;
        hit.nz = 0;
      }
    }
    const testCols = (cols: Collider[]) => {
      for (const c of cols) {
        if (rayBox(ox, oy, oz, dx, dy, dz, c.minX, c.maxX, 0, c.h, c.minZ, c.maxZ, hit.t)) {
          if (_rb.t < hit.t) {
            hit.t = _rb.t;
            hit.kind = "wall";
            hit.nx = _rb.axis === 0 ? _rb.sgn : 0;
            hit.ny = _rb.axis === 1 ? _rb.sgn : 0;
            hit.nz = _rb.axis === 2 ? _rb.sgn : 0;
          }
        }
      }
    };
    testCols(this.world.nearColliders(ox, oz, this.colTmp2));
    if (maxT > 90) {
      const e = Math.min(maxT, 220);
      testCols(this.world.nearColliders(ox + dx * e, oz + dz * e, this.colTmp2));
    }
    if (o.staticOnly) return hit;

    for (const c of this.cars) {
      if (c === o.ignoreCar) continue;
      const rx = ox - c.x,
        rz = oz - c.z;
      if (rx * rx + rz * rz > (hit.t + 6) * (hit.t + 6)) continue;
      const fx = Math.sin(c.heading),
        fz = Math.cos(c.heading);
      const lx = fz,
        lz = -fx;
      if (rayBox(rx * lx + rz * lz, oy, rx * fx + rz * fz, dx * lx + dz * lz, dy, dx * fx + dz * fz, -c.spec.halfWid, c.spec.halfWid, 0.25, c.kind === "suv" || c.kind === "van" ? 2.2 : 1.55, -c.spec.halfLen, c.spec.halfLen, hit.t)) {
        if (_rb.t < hit.t) {
          hit.t = _rb.t;
          hit.kind = "car";
          hit.car = c;
          hit.ped = undefined;
          hit.nx = -dx;
          hit.ny = 0.3;
          hit.nz = -dz;
        }
      }
    }
    const cyl = (px: number, pz: number, r: number, h: number) => {
      const rx = ox - px,
        rz = oz - pz;
      const a = dx * dx + dz * dz;
      if (a < 1e-8) return -1;
      const b = 2 * (rx * dx + rz * dz);
      const c = rx * rx + rz * rz - r * r;
      const disc = b * b - 4 * a * c;
      if (disc < 0) return -1;
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t < 0 || t >= hit.t) return -1;
      const y = oy + dy * t;
      if (y < 0 || y > h) return -1;
      return t;
    };
    for (const p of this.peds) {
      if (p === o.ignorePed || p.state === "dead") continue;
      if ((p.x - ox) ** 2 + (p.z - oz) ** 2 > (hit.t + 2) ** 2) continue;
      const t = cyl(p.x, p.z, 0.4, 1.85);
      if (t >= 0) {
        hit.t = t;
        hit.kind = "ped";
        hit.ped = p;
        hit.car = undefined;
        hit.head = oy + dy * t > 1.5;
        hit.nx = -dx;
        hit.ny = 0;
        hit.nz = -dz;
      }
    }
    for (const tg of this.targets) {
      if (!tg.alive || tg.piloted) continue;
      if ((tg.x - ox) ** 2 + (tg.z - oz) ** 2 > (hit.t + 8) ** 2) continue;
      const t = rayTarget(tg, ox, oy, oz, dx, dy, dz, hit.t);
      if (t >= 0) {
        hit.t = t;
        hit.kind = "target";
        hit.target = tg;
        hit.ped = undefined;
        hit.car = undefined;
        hit.head = tg.type === "soldier" && oy + dy * t > tg.y + 1.5;
        hit.nx = -dx;
        hit.ny = 0.2;
        hit.nz = -dz;
      }
    }
    if (o.player && !this.player.dead && !this.player.inCar) {
      const t = cyl(this.player.x, this.player.z, 0.4, 1.85);
      if (t >= 0) {
        hit.t = t;
        hit.kind = "player";
      }
    }
    return hit;
  }

  /* ------------------------------ crime / damage ------------------------------ */

  crime(amount: number) {
    if (!this.policeOn) return;
    const before = this.wanted;
    this.heat += amount;
    this.wanted = this.heat <= 0 ? 0 : Math.min(5, 1 + Math.floor(this.heat / 45));
    this.evadeT = 0;
    if (this.wanted > before) {
      this.notify(this.wanted === 1 ? "WANTED! Police are after you." : `WANTED LEVEL ${this.wanted}!`);
      if (this.time - this.radioT > 14) {
        this.radioT = this.time;
        this.radio(before === 0 ? "Dispatch! Crime in progress. All units respond!" : "Dispatch! The suspect is still armed. We need more units!");
      }
    }
  }

  scare(x: number, z: number, r: number) {
    this.animals.scare(x, z, r);
    for (const p of this.peds) {
      if (p.cop || p.state === "dead" || p.state === "flee") continue;
      const dx = p.x - x,
        dz = p.z - z;
      const d = Math.hypot(dx, dz);
      if (d < r) {
        p.state = "flee";
        p.fleeT = 4 + Math.random() * 3;
        p.fdx = dx / (d || 1) + (Math.random() - 0.5) * 0.6;
        p.fdz = dz / (d || 1) + (Math.random() - 0.5) * 0.6;
      }
    }
  }

  hurtPed(p: Ped, dmg: number, byPlayer: boolean, head: boolean, vx = 0, vz = 0) {
    if (p.state === "dead") return;
    p.health -= head ? dmg * 3 : dmg;
    this.voiceAt(p, p.health <= 0);
    if (p.cop && byPlayer) this.crime(20);
    if (p.health <= 0) {
      p.state = "dead";
      p.deadT = 0;
      p.fall = 0;
      p.model.group.position.y = 0;
      this.sfxAt("hit", p.x, p.z, 1);
      if (byPlayer) {
        if (p.cop) {
          this.crime(55);
          this.player.money += 120;
          this.notify("Cop down!  +$120");
        } else {
          this.crime(32);
          const m = 40 + Math.floor(Math.random() * 160);
          this.player.money += m;
          this.notify(`+$${m}`);
        }
      }
      if (Math.hypot(vx, vz) > 3) p.yaw = Math.atan2(vx, vz) + Math.PI;
      this.scare(p.x, p.z, 32);
    } else if (!p.cop && p.state !== "flee") {
      const pp = this.playerPos();
      p.state = "flee";
      p.fleeT = 6;
      const dx = p.x - pp.x,
        dz = p.z - pp.z,
        d = Math.hypot(dx, dz) || 1;
      p.fdx = dx / d;
      p.fdz = dz / d;
      this.sfxAt("hit", p.x, p.z, 0.6);
    }
  }

  hurtPlayer(amount: number) {
    const p = this.player;
    if (p.dead) return;
    if (p.mount) {
      const e = p.mount.type === "tank" ? p.mount.t : p.mount.h;
      e.hurt(this, amount * 1.6, false, false, 0, 0);
      this.hud.hit = Math.max(this.hud.hit, 0.6);
      this.fx.shake = Math.max(this.fx.shake, 0.1);
      return;
    }
    let a = amount * (1 - HEROES[p.hero].dmgReduce);
    if (p.armor > 0) {
      const ab = Math.min(p.armor, a * 0.7);
      p.armor -= ab;
      a -= ab;
    }
    p.health -= a;
    this.hud.hit = 1;
    if (this.playerVoice && this.time - this.pVoiceT > 0.7 && a > 1) {
      this.pVoiceT = this.time;
      this.sfx.voice(0.8, p.voice, p.health <= 0 ? 0.8 : 0.36, p.health <= 0 ? "oh" : "ah");
    }
    this.fx.shake = Math.max(this.fx.shake, 0.12);
    if (p.health <= 0) this.killPlayer();
  }

  killPlayer() {
    const p = this.player;
    p.health = 0;
    p.dead = true;
    p.deadT = 0;
    p.flying = false;
    p.swing = null;
    p.lean = 0;
    this.webMesh.visible = false;
    if (p.mount) {
      const e = p.mount.type === "tank" ? p.mount.t : p.mount.h;
      e.piloted = false;
      p.mount = null;
      p.x = e.x;
      p.z = e.z;
    }
    if (p.inCar) {
      const c = p.inCar;
      c.driver = "none";
      c.role = c.exploded ? "wreck" : "parked";
      p.inCar = null;
      p.x = c.x;
      p.z = c.z;
      p.model.group.visible = true;
    }
    p.model.group.visible = true;
    this.hud.hit = 1;
  }

  respawn() {
    const p = this.player;
    p.x = HOUSE.spawnX + (Math.random() - 0.5) * 16;
    p.z = HOUSE.spawnZ;
    this.camYaw = 0;
    p.y = 0;
    p.vy = 0;
    p.vx = p.vz = 0;
    p.standCar = null;
    p.mount = null;
    if (p.disguise) this.endDisguise();
    p.flying = false;
    p.swing = null;
    p.lean = 0;
    p.health = 100;
    p.armor = 0;
    p.dead = false;
    p.deadT = 0;
    p.model.group.rotation.set(0, 0, 0);
    p.model.group.visible = true;
    const lost = Math.min(p.money, 300);
    p.money -= lost;
    this.heat = 0;
    this.wanted = 0;
    for (const pd of [...this.peds]) if (pd.cop) this.removePed(pd);
    for (const c of this.cars) if (c.role === "police") c.chase = false;
    this.notify(lost ? `Back home at the Chinmoy house.  -$${lost}` : "Back home at the Chinmoy house.");
  }

  explode(x: number, y: number, z: number, radius: number, dmg: number, byPlayer: boolean, src: Car | null = null, spare = false) {
    this.fx.explosion(x, y, z, radius / 9);
    const dcam = Math.hypot(x - this.camera.position.x, z - this.camera.position.z);
    this.fx.shake = this.fx.shake * clamp(1 - dcam / 120, 0.1, 1);
    this.sfxAt("explosion", x, z, 1);
    const R = radius * 1.4;
    for (const c of this.cars) {
      if (c === src) continue;
      const dx = c.x - x,
        dz = c.z - z;
      const d = Math.hypot(dx, dz);
      if (d > R) continue;
      const f = 1 - d / R;
      damageCar(this, c, dmg * f * 1.2, byPlayer);
      const l = d || 1;
      c.vx += (dx / l) * f * 14;
      c.vz += (dz / l) * f * 14;
    }
    for (const p of this.peds) {
      if (p.state === "dead") continue;
      const dx = p.x - x,
        dz = p.z - z;
      const d = Math.hypot(dx, dz);
      if (d > radius * 1.3) continue;
      const f = 1 - d / (radius * 1.3);
      this.hurtPed(p, dmg * f * 2, byPlayer, false, dx, dz);
    }
    for (const t of [...this.targets]) {
      if (!t.alive || t.piloted) continue;
      const dx = t.x - x,
        dz = t.z - z;
      const d = Math.hypot(dx, dz) - (t.shape === "box" ? 3 : 0);
      const rr = radius * 1.3;
      if (d > rr) continue;
      t.hurt(this, dmg * (1 - Math.max(0, d) / rr) * 2, byPlayer, false, dx, dz);
    }
    const pl = this.player;
    if (!pl.dead && !spare) {
      const pp = this.playerPos();
      const d = Math.hypot(pp.x - x, pp.z - z);
      if (pl.inCar && pl.inCar === src) this.hurtPlayer(130);
      else if (d < radius * 1.2) this.hurtPlayer(dmg * (1 - d / (radius * 1.2)) * 0.9);
    }
    if (byPlayer) this.crime(12);
    this.scare(x, z, 60);
  }

  copShoot(p: Ped, d: number) {
    const m = p.model;
    m.group.updateMatrixWorld(true);
    const mp = this.v1;
    if (m.muzzle) m.muzzle.getWorldPosition(mp);
    else mp.set(p.x, 1.3, p.z);
    const pp = this.playerPos();
    const ty = this.player.inCar ? 1.0 : 1.2;
    const chance = clamp(0.5 - d * 0.009, 0.1, 0.45) * (this.player.inCar && this.player.inCar.speed > 10 ? 0.5 : 1);
    const hitIt = Math.random() < chance;
    const end = this.v2.set(pp.x, ty, pp.z);
    if (!hitIt) end.add(this.v3.set((Math.random() - 0.5) * 3.5, (Math.random() - 0.3) * 1.5, (Math.random() - 0.5) * 3.5));
    this.fx.tracer(mp, end, 0xffd890);
    this.fx.muzzle(mp.x, mp.y, mp.z, end.x - mp.x, 0, end.z - mp.z, 0.5);
    this.sfxAt("pistol", p.x, p.z, 0.8);
    if (hitIt) this.hurtPlayer(4 + Math.random() * 4);
    else this.fx.sparks(end.x, Math.max(0.1, end.y), end.z, 0, 1, 0, 3);
  }

  /* --------------------------------- init --------------------------------- */

  private populate() {
    for (let i = 0; i < this.q.cars; i++) this.spawnTraffic(true);
    for (let i = 0; i < this.q.peds; i++) this.spawnPed(true);
  }

  private spawnTraffic(initial = false, police = false) {
    const spot = randomRoadSpot(this, initial ? 45 : police ? 130 : 100, initial ? this.q.radius * S * 0.8 : police ? 230 : this.q.radius * S * 0.9, initial);
    if (!spot) return null;
    const c = createCar(police ? "police" : randomKind());
    placeOnRoad(c, spot);
    c.vx = Math.sin(c.heading) * c.cruise;
    c.vz = Math.cos(c.heading) * c.cruise;
    if (police) {
      c.role = "police";
      c.chase = true;
      c.siren = true;
      c.cruise = 20;
    }
    this.addCar(c);
    return c;
  }

  private spawnPed(initial = false, cop = false, at?: { x: number; z: number }) {
    const p = new Ped(cop);
    if (at) {
      p.x = at.x;
      p.z = at.z;
    } else {
      const s = randomCornerSpot(this, initial ? 15 : 45, initial ? 120 : 135, initial);
      if (!s) {
        p.model.group.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
        });
        return null;
      }
      placePedAtCorner(p, s.u, s.v);
    }
    this.addPed(p);
    return p;
  }

  spawnCopsFromCar(car: Car) {
    const fx = Math.sin(car.heading),
      fz = Math.cos(car.heading);
    const lx = fz,
      lz = -fx;
    const count = this.peds.filter((p) => p.cop && p.state !== "dead").length;
    if (count > 9) return;
    for (const s of [1, -1]) {
      this.spawnPed(false, true, { x: car.x + lx * s * 1.9 - fx * 0.4, z: car.z + lz * s * 1.9 - fz * 0.4 });
    }
  }

  /* ------------------------------ player actions ------------------------------ */

  private tryEnterCar() {
    const p = this.player;
    const car = carNear(this, p.x, p.z, 3.2);
    if (!car || car.burning) return;
    if (car.driver === "ai") {
      const ped = this.spawnPed(false, false, { x: car.x + Math.cos(car.heading) * 2.2, z: car.z - Math.sin(car.heading) * 2.2 });
      if (ped) {
        ped.state = "flee";
        ped.fleeT = 6;
        ped.fdx = Math.cos(car.heading);
        ped.fdz = -Math.sin(car.heading);
      }
      if (car.role === "police") this.crime(45);
      else if (this.peds.length) this.crime(6);
    }
    if (car.role === "police") car.chase = false;
    car.driver = "player";
    car.role = "player";
    car.dismounted = true;
    car.panicT = 0;
    p.inCar = car;
    p.standCar = null;
    p.flying = false;
    p.swing = null;
    this.webMesh.visible = false;
    p.model.group.visible = false;
    this.lookOffYaw = 0;
    this.camYaw = car.heading;
    this.sfx.door();
    this.notify(`${car.spec.name} — drive with the stick. Handbrake to drift.`);
  }

  private exitCar() {
    const p = this.player;
    const car = p.inCar;
    if (!car) return;
    const lx = Math.cos(car.heading),
      lz = -Math.sin(car.heading);
    const tmp = { x: 0, z: 0 };
    let placed = false;
    for (const s of [1, -1]) {
      tmp.x = car.x + lx * s * (car.spec.halfWid + 1.0);
      tmp.z = car.z + lz * s * (car.spec.halfWid + 1.0);
      const ox = tmp.x,
        oz = tmp.z;
      pushOut(this.world.nearColliders(tmp.x, tmp.z, this.colTmp), tmp, 0.45);
      if (Math.abs(tmp.x - ox) < 0.05 && Math.abs(tmp.z - oz) < 0.05) {
        placed = true;
        break;
      }
    }
    if (!placed) {
      tmp.x = car.x + lx * (car.spec.halfWid + 1.0);
      tmp.z = car.z + lz * (car.spec.halfWid + 1.0);
    }
    const sp = car.speed;
    car.driver = "none";
    car.role = car.exploded ? "wreck" : "parked";
    car.throttle = 0;
    car.steerIn = 0;
    p.inCar = null;
    p.x = tmp.x;
    p.z = tmp.z;
    p.y = 0;
    p.vy = 0;
    p.standCar = null;
    this.camPitch = 0.12;
    p.yaw = car.heading;
    p.model.group.visible = true;
    this.camYaw = car.heading;
    this.sfx.door();
    this.sfx.horn(false);
    this.sfx.engine(false, 0, 0);
    if (sp > 9) this.hurtPlayer((sp - 8) * 1.8);
  }

  /* ------------------------ vehicles: tanks & helicopters ------------------------ */

  private nearestVehicle(): { kind: "car" | "tank" | "heli"; tank?: Tank; heli?: Heli } | null {
    const p = this.player;
    if (p.flying || p.swing || p.y > 2.5) return null;
    let best: { kind: "car" | "tank" | "heli"; tank?: Tank; heli?: Heli } | null = null;
    let bd = 3.4;
    const car = carNear(this, p.x, p.z, 3.4);
    if (car && !car.burning) best = { kind: "car" };
    for (const t of this.mil.tanks) {
      if (!t.alive || t.piloted) continue;
      const d = Math.hypot(t.x - p.x, t.z - p.z) - 2.6;
      if (d < 3.2 && d < bd) {
        best = { kind: "tank", tank: t };
        bd = d;
      }
    }
    for (const h of this.mil.helis) {
      if (!h.alive || h.piloted || h.state !== "parked") continue;
      const d = Math.hypot(h.x - p.x, h.z - p.z) - 2.0;
      if (d < 3.4 && d < bd) {
        best = { kind: "heli", heli: h };
        bd = d;
      }
    }
    return best;
  }

  private tryEnter() {
    const v = this.nearestVehicle();
    if (!v) return;
    if (v.kind === "car") {
      this.tryEnterCar();
      return;
    }
    const p = this.player;
    p.flying = false;
    p.swing = null;
    p.standCar = null;
    this.webMesh.visible = false;
    p.model.group.visible = false;
    if (v.kind === "tank" && v.tank) {
      v.tank.piloted = true;
      v.tank.key = "";
      v.tank.vf = 0;
      v.tank.turretYaw = v.tank.heading;
      p.mount = { type: "tank", t: v.tank };
      this.camYaw = v.tank.heading;
      this.camPitch = -0.22;
      this.notify("TANK — stick to drive, drag to aim the turret, CANNON to fire.");
    } else if (v.heli) {
      v.heli.piloted = true;
      v.heli.state = "piloted";
      v.heli.key = "";
      v.heli.vf = 0;
      v.heli.vy = 0;
      p.mount = { type: "heli", h: v.heli };
      this.lookOffYaw = 0;
      this.lookOffPitch = 0;
      this.camYaw = v.heli.heading;
      this.notify("HELICOPTER — stick: fly & turn • UP / DOWN: altitude • ROCKETS to fire.");
    }
    this.sfx.door();
  }

  private exitMount() {
    const p = this.player;
    const m = p.mount;
    if (!m) return;
    if (m.type === "heli" && m.h.y > 3.5) {
      this.notify("Land the helicopter before getting out!");
      return;
    }
    let ex: number, ez: number, yaw: number;
    if (m.type === "tank") {
      const t = m.t;
      ex = t.x + Math.cos(t.heading) * 3.8;
      ez = t.z - Math.sin(t.heading) * 3.8;
      yaw = t.heading;
      t.piloted = false;
      t.vf = 0;
      let bi = 0,
        bd = 1e9;
      t.route.forEach((w, i) => {
        const d = Math.hypot(w[0] - t.x, w[1] - t.z);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      });
      t.wp = bi;
    } else {
      const h = m.h;
      ex = h.x + Math.cos(h.heading) * 3.4;
      ez = h.z - Math.sin(h.heading) * 3.4;
      yaw = h.heading;
      h.piloted = false;
      h.vf = 0;
      h.vy = 0;
      h.y = 0.15;
      h.state = "parked";
    }
    const tmp = { x: ex, z: ez };
    pushOut(this.world.nearColliders(ex, ez, this.colTmp), tmp, 0.45);
    p.x = tmp.x;
    p.z = tmp.z;
    p.y = 0;
    p.vy = 0;
    p.vx = p.vz = 0;
    p.mount = null;
    p.model.group.visible = true;
    this.camPitch = 0.12;
    this.camYaw = yaw;
    p.yaw = yaw;
    this.sfx.door();
    this.sfx.engine(false, 0, 0);
  }

  private updateMount(dt: number) {
    const p = this.player;
    const m = p.mount!;
    const look = consumeLook(dt);
    const mv = readMove();
    if (m.type === "tank") this.tankStep(m.t, dt, look, mv);
    else this.heliStep(m.h, dt, look, mv);
    consume("jump");
    consume("weaponNext");
    consume("reload");
    consume("heroNext");
    const ent = m.type === "tank" ? m.t : m.h;
    p.x = ent.x;
    p.z = ent.z;
    p.y = m.type === "heli" ? ent.y : 0;
    this.focus.x = ent.x;
    this.focus.z = ent.z;
    if (!ent.alive) {
      ent.piloted = false;
      p.mount = null;
      p.model.group.visible = true;
      p.x = ent.x + 3.5;
      p.z = ent.z;
      p.y = 0;
      p.vy = 0;
      this.camPitch = 0.12;
      this.hurtPlayer(30);
      return;
    }
    if (consume("action")) this.exitMount();
  }

  private tankStep(t: Tank, dt: number, look: { dx: number; dy: number }, mv: { x: number; y: number }) {
    if (look.dx || look.dy) this.lastLook = this.time;
    this.camYaw -= look.dx * 0.0052;
    this.camPitch = clamp(this.camPitch - look.dy * 0.0042, -0.5, 0.45);
    const thr = Math.abs(mv.y) < 0.08 ? 0 : mv.y;
    const st = Math.abs(mv.x) < 0.08 ? 0 : mv.x;
    t.vf = damp(t.vf, thr > 0 ? thr * 9.5 : thr * 4.5, thr === 0 ? 3 : 1.6, dt);
    t.heading -= st * 1.05 * dt * (0.35 + Math.min(1, Math.abs(t.vf) / 3)) * (t.vf < -0.5 ? -1 : 1);
    const fx = Math.sin(t.heading),
      fz = Math.cos(t.heading);
    t.x += fx * t.vf * dt;
    t.z += fz * t.vf * dt;
    t.vx = fx * t.vf;
    t.vz = fz * t.vf;
    // solid buildings (poles and trees get flattened)
    const all = this.world.nearColliders(t.x, t.z, this.colTmp);
    const cols = this.colTmp3;
    cols.length = 0;
    for (const c of all) if (c.maxX - c.minX > 1.6 || c.maxZ - c.minZ > 1.6) cols.push(c);
    for (const o of [-2.4, 0, 2.4]) {
      const tmp = { x: t.x + fx * o, z: t.z + fz * o };
      const bx = tmp.x,
        bz = tmp.z;
      pushOut(cols, tmp, 2.1, 0);
      const ddx = tmp.x - bx,
        ddz = tmp.z - bz;
      if (ddx * ddx + ddz * ddz > 1e-6) {
        t.x += ddx;
        t.z += ddz;
        t.vf *= 0.7;
      }
    }
    t.x = t.x;
    t.z = t.z;
    // crush people, animals and cars
    if (Math.abs(t.vf) > 1.2) {
      for (const ped of [...this.peds]) {
        if (ped.state === "dead") continue;
        for (const o of [-2.4, 0, 2.4]) {
          const dx = ped.x - (t.x + fx * o),
            dz = ped.z - (t.z + fz * o);
          if (dx * dx + dz * dz < 2.7 * 2.7) {
            this.hurtPed(ped, 400, true, false, fx * 12, fz * 12);
            break;
          }
        }
      }
      for (const tg of [...this.targets]) {
        if (!tg.alive || tg.piloted || tg.type === "tank" || tg.type === "heli" || tg.type === "dragon") continue;
        const dx = tg.x - t.x,
          dz = tg.z - t.z;
        if (dx * dx + dz * dz < 3.6 * 3.6) tg.hurt(this, 300, true, false, fx * 12, fz * 12);
      }
    }
    for (const c of this.cars) {
      const dx = c.x - t.x,
        dz = c.z - t.z;
      if (dx * dx + dz * dz > 64) continue;
      for (const o of [-2.4, 0, 2.4]) {
        const ddx = c.x - (t.x + fx * o),
          ddz = c.z - (t.z + fz * o);
        const d = Math.hypot(ddx, ddz);
        const rr = 2.1 + c.spec.circleR;
        if (d >= rr) continue;
        const nx = ddx / (d || 1),
          nz = ddz / (d || 1);
        c.x += nx * (rr - d);
        c.z += nz * (rr - d);
        c.vx += nx * 4 + fx * t.vf * 0.8;
        c.vz += nz * 4 + fz * t.vf * 0.8;
        if (Math.abs(t.vf) > 1.5 && c.crashCd <= 0) {
          c.crashCd = 0.35;
          damageCar(this, c, Math.abs(t.vf) * 9, true);
          this.fx.sparks(c.x, 0.8, c.z, nx, 0.4, nz, 6);
          this.sfxAt("crash", c.x, c.z, 0.9);
          this.fx.shake = Math.max(this.fx.shake, 0.2);
        }
        break;
      }
    }
    // turret follows the camera, cannon fires along the crosshair
    t.turretYaw += clamp(wrapAngle(this.camYaw - t.turretYaw), -1.7 * dt, 1.7 * dt);
    t.fireCd -= dt;
    t.recoil = Math.max(0, t.recoil - dt * 1.4);
    if (readFire() && t.fireCd <= 0) {
      t.fireCd = 1.3;
      t.recoil = 0.5;
      const ty = t.turretYaw;
      const o = new THREE.Vector3(t.x + Math.sin(ty) * 6.2, 2.7, t.z + Math.cos(ty) * 6.2);
      const { point, cd } = this.aimPoint();
      const dir = point.clone().sub(o);
      if (dir.length() < 5) dir.copy(cd);
      dir.normalize();
      if (dir.x * Math.sin(ty) + dir.z * Math.cos(ty) < 0.2) dir.set(Math.sin(ty), 0.05, Math.cos(ty));
      this.spawnRocket(o, dir);
      this.fx.muzzle(o.x, o.y, o.z, dir.x, dir.y, dir.z, 2.6);
      this.sfx.shot("rpg", 1);
      this.fx.shake = Math.max(this.fx.shake, 0.45);
    }
    t.turret.rotation.y = t.turretYaw - t.heading;
    t.barrel.rotation.x = -clamp(this.camPitch * 0.6, -0.1, 0.45);
    t.barrel.position.z = 1.8 - t.recoil;
    t.group.position.set(t.x, 0, t.z);
    t.group.rotation.y = t.heading;
    this.sfx.engine(true, Math.abs(t.vf) * 2.2 + 2, Math.abs(thr));
  }

  private heliStep(h: Heli, dt: number, look: { dx: number; dy: number }, mv: { x: number; y: number }) {
    if (look.dx || look.dy) {
      this.lastLook = this.time;
      this.lookOffYaw -= look.dx * 0.005;
      this.lookOffPitch = clamp(this.lookOffPitch - look.dy * 0.004, -0.4, 0.7);
    }
    if (this.time - this.lastLook > 1.4) this.lookOffYaw = damp(this.lookOffYaw, 0, 2.5, dt);
    const thr = Math.abs(mv.y) < 0.08 ? 0 : mv.y;
    const st = Math.abs(mv.x) < 0.08 ? 0 : mv.x;
    const onGround = h.y <= 0.2;
    const vT = thr > 0 ? thr * 40 : thr * 14;
    h.vf = damp(h.vf, onGround && !readUp() ? clamp(vT, -4, 6) : vT, 1.1, dt);
    h.heading -= st * 1.25 * dt;
    const up = readUp() ? 1 : 0,
      down = readDown() ? 1 : 0;
    h.vy = damp(h.vy, (up - down) * 12, 2.4, dt);
    h.y = Math.max(0.15, h.y + h.vy * dt);
    const fx = Math.sin(h.heading),
      fz = Math.cos(h.heading);
    h.x += fx * h.vf * dt;
    h.z += fz * h.vf * dt;
    h.vx = fx * h.vf;
    h.vz = fz * h.vf;
    const tmp = { x: h.x, z: h.z };
    pushOut(this.world.nearColliders(h.x, h.z, this.colTmp), tmp, 3.0, h.y - 0.4);
    if (Math.abs(tmp.x - h.x) + Math.abs(tmp.z - h.z) > 0.02) {
      h.x = tmp.x;
      h.z = tmp.z;
      h.vf *= 0.4;
      this.fx.shake = Math.max(this.fx.shake, 0.25);
    }
    h.x = h.x;
    h.z = h.z;
    h.fireCd -= dt;
    if (readFire() && h.fireCd <= 0) {
      h.fireCd = 0.55;
      h.side = -h.side;
      const lx = Math.cos(h.heading),
        lz = -Math.sin(h.heading);
      const o = new THREE.Vector3(h.x + lx * 1.2 * h.side + fx * 1.8, h.y + 0.7, h.z + lz * 1.2 * h.side + fz * 1.8);
      const { point, cd } = this.aimPoint();
      const dir = point.clone().sub(o);
      if (dir.length() < 4) dir.copy(cd);
      dir.normalize();
      this.spawnRocket(o, dir);
      this.sfx.shot("rpg", 0.8);
    }
    const pitch = clamp(h.vf * 0.012, -0.22, 0.3);
    const roll = clamp(st * 0.35 * Math.min(1, Math.abs(h.vf) / 15), -0.35, 0.35);
    h.group.rotation.set(pitch, h.heading, roll);
    h.group.position.set(h.x, h.y, h.z);
  }

  /* ----------------------------- hero helper powers ----------------------------- */

  private swapModel(model: HumanModel) {
    const p = this.player;
    const old = p.model;
    const vis = old.group.visible;
    this.scene.remove(old.group);
    disposeHuman(old);
    model.group.visible = vis;
    this.scene.add(model.group);
    p.model = model;
    p.lean = 0;
  }

  private mirrorCopy() {
    const p = this.player;
    if (p.disguise) {
      this.endDisguise();
      p.altCd = 1;
      this.notify("You are yourself again.");
      return;
    }
    const fx = Math.sin(this.camYaw),
      fz = Math.cos(this.camYaw);
    let best: { opts: HumanOpts; name: string; gun: number; pitch: number; score: number; x: number; z: number } | null = null;
    const consider = (x: number, z: number, opts: HumanOpts, name: string, gun: number, pitch: number) => {
      const dx = x - p.x,
        dz = z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 9 || d < 0.2) return;
      const dot = (dx * fx + dz * fz) / d;
      if (dot < 0.5) return;
      const score = d - dot * 3;
      if (!best || score < best.score) best = { opts, name, gun, pitch, score, x, z };
    };
    for (const pd of this.peds) if (pd.state !== "dead" && pd.state !== "dance") consider(pd.x, pd.z, pd.opts, pd.cop ? "police officer" : "citizen", pd.cop ? 0 : -1, pd.pitch);
    for (const pd of this.peds) if (pd.state === "dance") consider(pd.x, pd.z, pd.opts, "dancer", -1, pd.pitch);
    for (const s of this.mil.soldiers) if (s.alive) consider(s.x, s.z, s.opts, "soldier", 3, s.pitch);
    const b = best as { opts: HumanOpts; name: string; gun: number; pitch: number; score: number; x: number; z: number } | null;
    if (!b) {
      p.altCd = 0;
      this.notify("Stand right in front of someone to copy them!");
      return;
    }
    this.swapModel(createHuman(b.opts));
    p.disguise = { name: b.name, t: 30, gun: b.gun, pitch: b.pitch };
    p.voice = b.pitch;
    if (b.gun >= 0) {
      p.weapon = b.gun;
      if (p.ammo[b.gun].mag <= 0) p.ammo[b.gun].mag = WEAPONS[b.gun].mag;
      equipGun(p.model, WEAPONS[b.gun].id);
    }
    for (let i = 0; i < 16; i++) this.fx.sparks(p.x, 0.5 + Math.random() * 1.6, p.z, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, 1);
    this.sfx.pickup();
    this.notify(`You are now a perfect copy of a ${b.name}${b.gun >= 0 ? " — with their weapon!" : "!"}  (30 s)`);
  }

  private endDisguise() {
    const p = this.player;
    p.disguise = null;
    p.voice = 118;
    this.swapModel(createHero(p.hero));
    p.weapon = 0;
  }

  private sonicRelease() {
    const p = this.player;
    const s = p.store;
    p.store = 0;
    p.yaw = this.camYaw;
    const fx = Math.sin(this.camYaw),
      fz = Math.cos(this.camYaw);
    if (s < 0.05) {
      this.explode(p.x + fx * 4, 1, p.z + fz * 4, 4, 18, true, null, true);
      this.notify("Weak shout… use SWALLOW first to store sound!");
      return;
    }
    const dist = 7 + s * 6;
    this.explode(p.x + fx * dist, 1, p.z + fz * dist, 5 + s * 11, 30 + s * 200, true, null, true);
    this.fx.shake = Math.max(this.fx.shake, 0.5 + s * 0.5);
    this.notify(`SONIC BLAST ${Math.round(s * 100)}%!`);
  }

  private nearCarForClimb(): Car | null {
    const p = this.player;
    let best: Car | null = null;
    let bd = 1e9;
    for (const c of this.cars) {
      if (c.exploded || c.speed > 5) continue;
      const dx = p.x - c.x,
        dz = p.z - c.z;
      if (dx * dx + dz * dz > 25) continue;
      const fx = Math.sin(c.heading),
        fz = Math.cos(c.heading);
      for (const o of c.spec.circles) {
        const d = Math.hypot(p.x - (c.x + fx * o), p.z - (c.z + fz * o));
        if (d < c.spec.circleR + 1.7 && d < bd) {
          bd = d;
          best = c;
        }
      }
    }
    return best;
  }

  private slideStep(dt: number) {
    const p = this.player;
    const s = p.slide!;
    const look = consumeLook(dt);
    this.camYaw -= look.dx * 0.0052;
    this.camPitch = clamp(this.camPitch - look.dy * 0.0042, -0.55, 0.95);
    s.t += dt / 2.8;
    const k = Math.min(1, s.t);
    const e = Math.pow(k, 1.45);
    const sl = SLIDES[s.i];
    p.x = sl.x;
    p.z = sl.z0 + (sl.z1 - sl.z0) * e;
    p.y = sl.sy + (sl.ey - sl.sy) * e + 0.25;
    p.vx = 0;
    p.vz = 6;
    p.vy = 0;
    p.yaw = 0;
    p.lean = damp(p.lean, -0.85, 10, dt);
    p.phase += dt * 4;
    animateHuman(p.model, p.phase, 0, 0, { pose: "air", t: this.time });
    placeHuman(p.model, p.x, p.y, p.z, p.yaw, p.lean);
    this.focus.x = p.x;
    this.focus.z = p.z;
    if (Math.random() < dt * 40) this.fx.particles.emit(p.x + (Math.random() - 0.5) * 1.4, p.y + 0.3, p.z - 0.5, (Math.random() - 0.5) * 2, 1.5, -2, 0.5, 0.18, 0.05, 0.75, 0.92, 1, 0.8, 0, 6, 0.2);
    if (k >= 1) {
      p.slide = null;
      p.vz = 7;
      p.y = sl.ey + 0.3;
      for (let i = 0; i < 30; i++) this.fx.particles.emit(p.x + (Math.random() - 0.5) * 1.5, 0.5, p.z + (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 7, 3 + Math.random() * 5, (Math.random() - 0.5) * 7, 0.9, 0.2, 0.06, 0.75, 0.92, 1, 0.9, 0, 16, 0.2);
      this.sfx.splash(1);
    }
  }

  private updateMisc(dt: number) {
    const p = this.player;
    if (this.wading && !p.dead) {
      this.wadeT -= dt;
      if (Math.hypot(p.vx, p.vz) > 1.5 && this.wadeT <= 0) {
        this.wadeT = 0.16;
        for (let i = 0; i < 4; i++) this.fx.particles.emit(p.x + (Math.random() - 0.5) * 0.6, 0.45, p.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 2.5, 2 + Math.random() * 2, (Math.random() - 0.5) * 2.5, 0.6, 0.12, 0.05, 0.75, 0.9, 1, 0.9, 0, 14, 0.2);
        this.sfx.splash(0.6);
      }
    }
    if (Math.hypot(this.focus.x - WP.cx, this.focus.z - WP.cz) < 110) {
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.28;
        this.fx.particles.emit(WP.cx + 9, 3.0, WP.cz + 26, Math.cos(a) * 1.8, 5 + Math.random() * 2.5, Math.sin(a) * 1.8, 1.2, 0.14, 0.06, 0.75, 0.92, 1, 0.9, 0, 12, 0.1);
      }
    }
    this.world.mats.lava.color.setScalar(0.82 + 0.18 * Math.sin(this.time * 3));
    if (!p.dead && !p.inCar && !p.mount && !p.flying && !p.swing && p.y < 0.5 && inLava(p.x, p.z)) {
      this.hurtPlayer(30 * dt);
      this.fx.particles.emit(p.x, 0.3, p.z, (Math.random() - 0.5) * 2, 2, (Math.random() - 0.5) * 2, 0.6, 0.5, 0.1, 1, 0.5, 0.1, 0.9, 1, 4);
      if (this.time - this.lavaMsg > 3) {
        this.lavaMsg = this.time;
        this.notify("LAVA! Get out!");
      }
    }
    if (p.swallowT > 0) {
      p.swallowT -= dt;
      p.store = Math.min(1, p.store + dt * 0.28);
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * 6.28;
        this.fx.particles.emit(p.x + Math.cos(a) * 5, p.y + 0.5 + Math.random() * 1.5, p.z + Math.sin(a) * 5, -Math.cos(a) * 9, 0, -Math.sin(a) * 9, 0.55, 0.45, 0.1, 1, 0.82, 0.35, 0.8, 1);
      }
      if (p.swallowT <= 0) {
        p.swallowT = 0;
        this.notify(`Stored sound: ${Math.round(p.store * 100)}% — tap RELEASE!`);
      }
    }
    this.sfx.setDuck(p.swallowT > 0 ? 0.08 : 1);
    if (p.disguise) {
      p.disguise.t -= dt;
      if (p.disguise.t <= 0) {
        this.endDisguise();
        this.notify("Your disguise wore off.");
      }
    }
    if (this.waypoint) {
      const pp = this.playerPos();
      const d = Math.hypot(this.waypoint.x - pp.x, this.waypoint.z - pp.z);
      (this.wpMesh.material as THREE.MeshBasicMaterial).opacity = 0.28 + 0.12 * Math.sin(this.time * 4);
      if (d < 14) {
        this.clearWaypoint();
        this.notify("You have arrived at your destination!");
      }
    }
  }

  private nextWeapon() {
    const p = this.player;
    for (let i = 1; i <= WEAPONS.length; i++) {
      const idx = (p.weapon + i) % WEAPONS.length;
      if (p.ammo[idx].owned) {
        p.weapon = idx;
        p.reloadT = 0;
        equipGun(p.model, WEAPONS[idx].id);
        this.notify(WEAPONS[idx].name);
        return;
      }
    }
  }

  private startReload() {
    const p = this.player;
    const w = WEAPONS[p.weapon];
    const a = p.ammo[p.weapon];
    if (p.reloadT > 0 || a.mag >= w.mag || a.reserve <= 0) return;
    p.reloadT = w.reload;
    this.sfx.reload();
  }

  private aimPoint() {
    const p = this.player;
    const cd = new THREE.Vector3();
    this.camera.getWorldDirection(cd);
    const cp = this.camera.position;
    const chestY = p.y + 1.35;
    const t0 = Math.max(0, (p.x - cp.x) * cd.x + (chestY - cp.y) * cd.y + (p.z - cp.z) * cd.z);
    const ox = cp.x + cd.x * t0,
      oy = cp.y + cd.y * t0,
      oz = cp.z + cd.z * t0;
    const ah = this.castRay(ox, oy, oz, cd.x, cd.y, cd.z, 220);
    let ax = ox + cd.x * ah.t,
      ay = oy + cd.y * ah.t,
      az = oz + cd.z * ah.t;
    let bestD = 1e9;
    for (const ped of this.peds) {
      if (ped.state === "dead") continue;
      const rx = ped.x - ox,
        ry = 1.2 - oy,
        rz = ped.z - oz;
      const along = rx * cd.x + ry * cd.y + rz * cd.z;
      if (along < 3 || along > 90 || along > ah.t + 3) continue;
      const px = rx - cd.x * along,
        py = ry - cd.y * along,
        pz = rz - cd.z * along;
      const dd = Math.hypot(px, py, pz);
      if (dd < 1.5 + along * 0.02 && dd < bestD) {
        bestD = dd;
        ax = ped.x;
        ay = 1.25;
        az = ped.z;
      }
    }
    return { point: new THREE.Vector3(ax, ay, az), cd };
  }

  private spawnRocket(mp: THREE.Vector3, dir: THREE.Vector3) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8), new THREE.MeshStandardMaterial({ color: 0x555a50, roughness: 0.5, metalness: 0.5 }));
    mesh.geometry.rotateX(Math.PI / 2);
    this.scene.add(mesh);
    this.rockets.push({ mesh, x: mp.x, y: mp.y, z: mp.z, dx: dir.x, dy: dir.y, dz: dir.z, life: 4, byPlayer: true });
  }

  private firePlayer() {
    const p = this.player;
    const w = WEAPONS[p.weapon];
    const a = p.ammo[p.weapon];
    if (p.reloadT > 0 || p.fireCd > 0) return;
    if (a.mag <= 0) {
      if (a.reserve > 0) this.startReload();
      p.fireCd = 0.2;
      return;
    }
    p.fireCd = w.rate;
    a.mag--;
    p.lastShot = this.time;
    this.shotCount++;

    const { point, cd } = this.aimPoint();
    if (p.aim < 0.6) {
      // snap into the aiming pose so the muzzle is in the right place on the first shot
      p.aim = 1;
      p.yaw = this.camYaw;
      p.aimPitch = clamp(this.camPitch * 0.9, -0.7, 0.9);
      animateHuman(p.model, p.phase, 0, 1, { pitch: p.aimPitch, t: this.time });
      placeHuman(p.model, p.x, p.y, p.z, p.yaw, 0);
    }
    p.model.group.updateMatrixWorld(true);
    const mp = new THREE.Vector3();
    if (p.model.muzzle) p.model.muzzle.getWorldPosition(mp);
    else mp.set(p.x, 1.4, p.z);
    const dir = point.clone().sub(mp);
    if (dir.length() < 2.5) dir.copy(cd);
    dir.normalize();

    this.sfx.shot(w.id, w.vol);
    this.scare(p.x, p.z, 38);
    if (w.id === "rpg") {
      this.spawnRocket(mp, dir);
      this.fx.muzzle(mp.x, mp.y, mp.z, -dir.x, -dir.y, -dir.z, 2);
      this.fx.shake = Math.max(this.fx.shake, 0.25);
    } else {
      this.fx.muzzle(mp.x, mp.y, mp.z, dir.x, dir.y, dir.z, w.id === "shotgun" ? 1.6 : 1);
      this.camPitch += w.id === "shotgun" ? 0.035 : 0.006;
      for (let i = 0; i < w.pellets; i++) {
        const d = dir.clone();
        d.x += (Math.random() - 0.5) * w.spread * 2;
        d.y += (Math.random() - 0.5) * w.spread * 2;
        d.z += (Math.random() - 0.5) * w.spread * 2;
        d.normalize();
        const h = this.castRay(mp.x, mp.y, mp.z, d.x, d.y, d.z, w.range);
        const end = new THREE.Vector3(mp.x + d.x * h.t, mp.y + d.y * h.t, mp.z + d.z * h.t);
        if (i < 3 || w.pellets === 1) this.fx.tracer(mp, end);
        if (h.kind === "ped" && h.ped) {
          this.hurtPed(h.ped, w.dmg, true, !!h.head, d.x * 5, d.z * 5);
          this.fx.sparks(end.x, end.y, end.z, -d.x, 0.3, -d.z, 2);
        } else if (h.kind === "target" && h.target) {
          h.target.hurt(this, w.dmg, true, !!h.head, d.x * 5, d.z * 5);
          this.fx.sparks(end.x, end.y, end.z, -d.x, 0.4, -d.z, h.target.type === "tank" || h.target.type === "heli" ? 6 : 2);
        } else if (h.kind === "car" && h.car) {
          damageCar(this, h.car, w.dmg * 0.55, true);
          this.fx.sparks(end.x, end.y, end.z, -d.x, 0.4, -d.z, 5);
          if (h.car.role === "police") this.crime(10);
        } else if (h.kind !== "none") {
          this.fx.sparks(end.x, end.y, end.z, h.nx, h.ny, h.nz, 4);
          if (h.kind === "wall") this.fx.dust(end.x, end.y, end.z, 1);
        }
      }
    }
  }

  /* ------------------------------- hero powers ------------------------------- */

  private heroAttack(h: HeroDef) {
    const p = this.player;
    if (p.fireCd > 0 || p.dead) return;
    p.fireCd = h.rate;
    p.lastShot = this.time;
    if (h.attack === "sonic") {
      this.sonicRelease();
      return;
    }
    const { point, cd } = this.aimPoint();
    const o = new THREE.Vector3(p.x, p.y + 1.55, p.z);
    if (HAND_ATK.has(h.attack)) {
      if (!p.flying) p.yaw = this.camYaw;
      p.atk = 1;
      animateHuman(p.model, p.phase, 0, 0, { pitch: p.aimPitch, pose: p.flying ? "fly" : "ground", t: this.time, atk: 1 });
      placeHuman(p.model, p.x, p.y, p.z, p.yaw, p.lean);
      this.handPos(o);
    } else if (p.flying) o.set(p.x + Math.sin(p.yaw) * 0.6, p.y + 0.95, p.z + Math.cos(p.yaw) * 0.6);
    const dir = point.clone().sub(o);
    if (dir.length() < 2) dir.copy(cd);
    dir.normalize();
    if (!p.flying && !HAND_ATK.has(h.attack)) {
      o.x += dir.x * 0.35;
      o.z += dir.z * 0.35;
    }
    this.scare(p.x, p.z, 30);
    if (h.attack === "smash") this.punch(h);
    else if (h.attack === "bottle") this.powers.throwBottle(this, o, dir);
    else this.beam(o, dir, h);
  }

  private beam(o: THREE.Vector3, dir: THREE.Vector3, h: HeroDef) {
    const d = dir.clone();
    if (h.attack === "lightning") {
      d.x += (Math.random() - 0.5) * 0.06;
      d.y += (Math.random() - 0.5) * 0.06;
      d.z += (Math.random() - 0.5) * 0.06;
      d.normalize();
    }
    const hit = this.castRay(o.x, o.y, o.z, d.x, d.y, d.z, h.range);
    const end = new THREE.Vector3(o.x + d.x * hit.t, o.y + d.y * hit.t, o.z + d.z * hit.t);
    this.fx.tracer(o, end, h.color, h.attack === "darkbolt" || h.attack === "venom" ? 2.4 : 1, h.attack === "darkbolt" ? 0.1 : 0.07);
    const col = new THREE.Color(h.color);
    if (h.attack === "laser") {
      const sx = d.z * 0.09,
        sz = -d.x * 0.09;
      this.fx.tracer(this.v1.set(o.x + sx, o.y, o.z + sz), end, h.color);
      this.fx.tracer(this.v1.set(o.x - sx, o.y, o.z - sz), end, h.color);
    }
    this.fx.particles.emit(o.x, o.y, o.z, 0, 0, 0, 0.1, 0.55, 0.15, col.r, col.g, col.b, 1, 1);
    if (this.time - this.beamSnd > (h.rate < 0.1 ? 0.2 : 0)) {
      this.beamSnd = this.time;
      this.sfx.shot(h.sound, 0.6);
    }
    if (hit.kind === "ped" && hit.ped) {
      if (h.attack === "web") {
        hit.ped.stunT = 8;
        hit.ped.vx = hit.ped.vz = 0;
        this.fx.sparks(end.x, end.y, end.z, 0, 0.5, 0, 5);
      } else this.hurtPed(hit.ped, h.dmg, true, !!hit.head, d.x * 5, d.z * 5);
    } else if (hit.kind === "target" && hit.target) {
      if (h.attack !== "web") hit.target.hurt(this, h.dmg, true, !!hit.head, d.x * 5, d.z * 5);
      this.fx.sparks(end.x, end.y, end.z, -d.x, 0.4, -d.z, 5);
    } else if (hit.kind === "car" && hit.car) {
      if (h.attack === "web") hit.car.stunT = 5;
      else damageCar(this, hit.car, h.dmg * 0.9, true);
      this.fx.sparks(end.x, end.y, end.z, -d.x, 0.4, -d.z, 5);
    } else if (hit.kind !== "none") {
      this.fx.sparks(end.x, end.y, end.z, hit.nx, hit.ny, hit.nz, h.attack === "repulsor" ? 10 : 4);
      if (h.attack === "repulsor") this.fx.particles.emit(end.x, end.y, end.z, 0, 0, 0, 0.25, 1.4, 0.2, col.r, col.g, col.b, 1, 1);
    }
  }

  private punch(h: HeroDef) {
    const p = this.player;
    p.yaw = this.camYaw;
    const fx = Math.sin(this.camYaw),
      fz = Math.cos(this.camYaw);
    const reach = 4.6;
    for (const t of [...this.targets]) {
      if (!t.alive || t.type === "heli") continue;
      const dx = t.x - p.x,
        dz = t.z - p.z;
      const big = t.shape === "box" ? 1 : 0;
      const fwd = dx * fx + dz * fz;
      const side = Math.abs(dx * fz - dz * fx);
      if (fwd > -0.5 && fwd < reach + big * 3 && side < 2.2 + big * 1.6) t.hurt(this, h.dmg, true, false, fx * 8, fz * 8);
    }
    for (const ped of [...this.peds]) {
      if (ped.state === "dead") continue;
      const dx = ped.x - p.x,
        dz = ped.z - p.z;
      const fwd = dx * fx + dz * fz;
      const side = Math.abs(dx * fz - dz * fx);
      if (fwd > -0.5 && fwd < reach && side < 2.2) this.hurtPed(ped, h.dmg, true, false, fx * 8, fz * 8);
    }
    for (const c of this.cars) {
      if (c.exploded) continue;
      const dx = c.x - p.x,
        dz = c.z - p.z;
      const fwd = dx * fx + dz * fz;
      const side = Math.abs(dx * fz - dz * fx);
      if (fwd > -0.5 && fwd < reach + 2.2 && side < 3) {
        damageCar(this, c, h.dmg * 0.7, true);
        c.vx += fx * 16;
        c.vz += fz * 16;
      }
    }
    this.fx.dust(p.x + fx * 2, 0.5, p.z + fz * 2, 6);
    this.fx.shake = Math.max(this.fx.shake, 0.3);
    this.sfx.hit(0.9);
  }

  private shockwave(x: number, z: number, r: number, dmg: number, push: number) {
    for (const t of [...this.targets]) {
      if (!t.alive || t.type === "heli") continue;
      const dx = t.x - x,
        dz = t.z - z;
      const d = Math.hypot(dx, dz);
      if (d < r) t.hurt(this, dmg * (1 - 0.6 * (d / r)), true, false, dx, dz);
    }
    for (const ped of [...this.peds]) {
      if (ped.state === "dead") continue;
      const dx = ped.x - x,
        dz = ped.z - z;
      const d = Math.hypot(dx, dz);
      if (d < r) this.hurtPed(ped, dmg * (1 - 0.6 * (d / r)), true, false, dx, dz);
    }
    for (const c of this.cars) {
      if (c.exploded || c === this.player.inCar) continue;
      const dx = c.x - x,
        dz = c.z - z;
      const d = Math.hypot(dx, dz);
      if (d > r * 1.2) continue;
      const f = 1 - d / (r * 1.2);
      damageCar(this, c, dmg * 0.6 * f, true);
      const l = d || 1;
      c.vx += (dx / l) * push * f;
      c.vz += (dz / l) * push * f;
    }
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      this.fx.particles.emit(x + Math.cos(a) * 1.5, 0.3, z + Math.sin(a) * 1.5, Math.cos(a) * r * 1.5, 1.5, Math.sin(a) * r * 1.5, 0.6, 1.2, 3.5, 0.6, 0.55, 0.5, 0.6, 0, 0, 2.5);
    }
    this.fx.shake = Math.max(this.fx.shake, 0.7);
    this.sfxAt("explosion", x, z, 0.6);
    this.scare(x, z, 50);
    this.crime(6);
  }

  private lightningStorm() {
    const p = this.player;
    const targets: { x: number; z: number; ped?: Ped; car?: Car; tg?: Target; d: number }[] = [];
    for (const ped of this.peds) {
      if (ped.state === "dead") continue;
      const d = Math.hypot(ped.x - p.x, ped.z - p.z);
      if (d < 50) targets.push({ x: ped.x, z: ped.z, ped, d });
    }
    for (const c of this.cars) {
      if (c.exploded || c === p.inCar) continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < 50) targets.push({ x: c.x, z: c.z, car: c, d });
    }
    for (const tg of this.targets) {
      if (!tg.alive) continue;
      const d = Math.hypot(tg.x - p.x, tg.z - p.z);
      if (d < 50) targets.push({ x: tg.x, z: tg.z, tg, d });
    }
    targets.sort((a, b) => a.d - b.d);
    for (let i = 0; i < 3; i++) targets.push({ x: p.x + (Math.random() - 0.5) * 30, z: p.z + (Math.random() - 0.5) * 30, d: 99 });
    for (const t of targets.slice(0, 9)) {
      const top = new THREE.Vector3(t.x + (Math.random() - 0.5) * 6, 70, t.z + (Math.random() - 0.5) * 6);
      const bot = new THREE.Vector3(t.x, 0.5, t.z);
      this.fx.tracer(top, bot, 0xfff2a0);
      this.fx.tracer(top.clone().add(new THREE.Vector3(0.3, 0, 0)), bot, 0xffd23a);
      this.fx.sparks(t.x, 0.6, t.z, 0, 1, 0, 10);
      if (t.ped) this.hurtPed(t.ped, 90, true, false, 0, 0);
      if (t.car) damageCar(this, t.car, 80, true);
      if (t.tg) t.tg.hurt(this, 90, true, false, 0, 0);
    }
    this.fx.shake = Math.max(this.fx.shake, 0.6);
    this.sfx.explosion(0.5);
    this.crime(10);
  }

  private heroAlt(h: HeroDef) {
    const p = this.player;
    if (p.altCd > 0) {
      this.notify(`${h.altName} recharging…`);
      return;
    }
    p.altCd = h.altCd;
    p.lastShot = this.time;
    switch (h.alt) {
      case "slam":
        this.shockwave(p.x, p.z, 17, 80, 16);
        break;
      case "clap":
        this.shockwave(p.x, p.z, 21, 120, 22);
        break;
      case "storm":
        this.lightningStorm();
        break;
      case "missiles": {
        const { point, cd } = this.aimPoint();
        for (let i = 0; i < 3; i++) {
          const o = new THREE.Vector3(p.x + (i - 1) * 0.5, p.y + (p.flying ? 1.0 : 1.7), p.z);
          const dir = point.clone().sub(o);
          if (dir.length() < 3) dir.copy(cd);
          dir.normalize();
          dir.x += (Math.random() - 0.5) * 0.08;
          dir.y += (Math.random() - 0.5) * 0.08;
          dir.z += (Math.random() - 0.5) * 0.08;
          dir.normalize();
          this.spawnRocket(o, dir);
        }
        this.sfx.shot("rpg", 1);
        break;
      }
      case "clone":
        this.powers.spawnShadows(this, 1, 10, 48, 8.5);
        break;
      case "army":
        if (this.sky.dayF < 0.5) {
          p.altCd = 0.8;
          this.notify("The shadows are too weak at night — wait for daylight!");
        } else this.powers.spawnShadows(this, 9, 8, 24, 7.5);
        break;
      case "snake":
        this.powers.summonSnake(this);
        break;
      case "shards": {
        const { point, cd } = this.aimPoint();
        const o = new THREE.Vector3();
        p.yaw = this.camYaw;
        this.handPos(o);
        const base = point.clone().sub(o);
        if (base.length() < 3) base.copy(cd);
        base.normalize();
        for (let i = 0; i < 6; i++) {
          const d = base.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (i - 2.5) * 0.13);
          this.powers.throwBottle(this, o, d);
        }
        break;
      }
      case "swallow":
        p.swallowT = 3.5;
        this.notify("Swallowing every sound around you…");
        break;
      case "copy":
        this.mirrorCopy();
        break;
      default:
        break;
    }
  }

  private heroTrail(h: HeroDef) {
    const p = this.player;
    if (!h.trail) return;
    const sp = Math.hypot(p.vx, p.vy, p.vz);
    const flashRun = h.id === "flash" && sp > 7 && p.y < 0.3;
    if (!p.flying && !flashRun) return;
    const [r, g, b] = h.trail;
    if (flashRun) {
      this.fx.particles.emit(p.x + (Math.random() - 0.5) * 0.7, p.y + 0.3 + Math.random() * 1.4, p.z + (Math.random() - 0.5) * 0.7, 0, 0, 0, 0.3, 0.45, 0.05, r, g, b, 1, 1);
    } else if (sp > 4) {
      const k = 1 / sp;
      this.fx.particles.emit(p.x - p.vx * k * 0.9, p.y + 0.5, p.z - p.vz * k * 0.9, -p.vx * 0.05, -p.vy * 0.05, -p.vz * 0.05, 0.45, h.id === "ironman" ? 0.55 : 0.4, 0.05, r, g, b, 0.85, 1);
    }
  }

  setHero(id: HeroId, silent = false) {
    const p = this.player;
    p.disguise = null;
    p.voice = 118;
    p.swallowT = 0;
    const old = p.model;
    const vis = old.group.visible;
    this.scene.remove(old.group);
    disposeHuman(old);
    const model = createHero(id);
    model.group.visible = vis;
    this.scene.add(model.group);
    p.model = model;
    p.hero = id;
    p.flying = false;
    p.swing = null;
    p.lean = 0;
    this.webMesh.visible = false;
    if (id === "gangster") equipGun(model, WEAPONS[p.weapon].id);
    const d = HEROES[id];
    (this.webMesh.material as THREE.MeshBasicMaterial).color.setHex(d.web || 0xffffff);
    if (!silent) {
      this.notify(d.name.toUpperCase() + (d.fly ? " — tap UDAAN to take off" : d.alt === "swing" ? " — hold the power button to swing" : ""));
      this.sfx.pickup();
      for (let i = 0; i < 18; i++) this.fx.sparks(p.x, 1 + Math.random(), p.z, (Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2, 1);
    }
  }

  private cycleHero() {
    const list = HERO_ORDER.filter((h) => this.owned.includes(h));
    const i = list.indexOf(this.player.hero);
    this.setHero(list[(i + 1) % list.length]);
  }

  private tryWeb() {
    const p = this.player;
    const oy = p.y + 1.5;
    for (const yo of [0, 0.35, -0.35, 0.7, -0.7]) {
      for (const a of [0.8, 1.0, 0.6, 1.2]) {
        const yaw = this.camYaw + yo;
        const dx = Math.sin(yaw) * Math.cos(a),
          dy = Math.sin(a),
          dz = Math.cos(yaw) * Math.cos(a);
        const h = this.castRay(p.x, oy, p.z, dx, dy, dz, 85, { staticOnly: true });
        if (h.kind !== "wall") continue;
        const hy = oy + dy * h.t;
        if (hy > p.y + 6 && h.t > 6) {
          const ax = p.x + dx * h.t,
            az = p.z + dz * h.t;
          const ay = Math.max(hy, p.y + 18);
          this.startSwing(ax, ay, az, dx, dz);
          return true;
        }
      }
    }
    if (p.y > 3) {
      // chain-swing: attach to a point above the rooftops ahead
      const dx = Math.sin(this.camYaw),
        dz = Math.cos(this.camYaw);
      this.startSwing(p.x + dx * 26, p.y + 24, p.z + dz * 26, dx, dz);
      return true;
    }
    if (this.time - this.lastWebMsg > 2.5) {
      this.lastWebMsg = this.time;
      this.notify("No building in range — look toward a tall building!");
    }
    return false;
  }

  private startSwing(ax: number, ay: number, az: number, dx: number, dz: number) {
    const p = this.player;
    p.swing = { ax, ay, az, len: Math.hypot(ax - p.x, ay - (p.y + 1.5), az - p.z), t: 0 };
    p.flying = false;
    p.y += 0.1;
    p.vx += dx * 9;
    p.vz += dz * 9;
    p.vy = Math.max(p.vy, 5);
    this.sfx.hit(0.4);
  }

  private releaseWeb() {
    const p = this.player;
    if (!p.swing) return;
    p.swing = null;
    this.webMesh.visible = false;
    p.vx *= 1.08;
    p.vz *= 1.08;
    p.vy += 2.5;
  }

  private swingStep(dt: number, ix: number, iz: number) {
    const p = this.player;
    const s = p.swing!;
    p.vy -= 25 * dt;
    p.vx += ix * 14 * dt;
    p.vz += iz * 14 * dt;
    const cap = Math.max(9, s.ay - 6);
    s.len = Math.max(9, s.len - (s.len > cap ? 22 : 3) * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const dx = p.x - s.ax,
      dy = p.y + 1.5 - s.ay,
      dz = p.z - s.az;
    const len = Math.hypot(dx, dy, dz) || 1;
    if (len > s.len) {
      const nx = dx / len,
        ny = dy / len,
        nz = dz / len;
      p.x = s.ax + nx * s.len;
      p.z = s.az + nz * s.len;
      p.y = s.ay + ny * s.len - 1.5;
      const vr = p.vx * nx + p.vy * ny + p.vz * nz;
      if (vr > 0) {
        p.vx -= nx * vr;
        p.vy -= ny * vr;
        p.vz -= nz * vr;
      }
    }
    const sp = Math.hypot(p.vx, p.vy, p.vz);
    if (sp > 50) {
      const k = 50 / sp;
      p.vx *= k;
      p.vy *= k;
      p.vz *= k;
    }
    s.t += dt;
    const fl = this.floorAt(p.x, p.z, p.y);
    if (p.y <= fl.h + 0.05 && p.vy <= 0) {
      p.y = fl.h;
      p.vy = 0;
      this.releaseWeb();
    }
  }

  /** world position of the character's right hand */
  private handPos(out: THREE.Vector3) {
    const m = this.player.model;
    m.group.updateMatrixWorld(true);
    return m.foreR.localToWorld(out.set(0, -0.33, 0));
  }

  private updateWebLine() {
    const p = this.player;
    const s = p.swing;
    const wm = this.webMesh;
    if (!s) {
      wm.visible = false;
      return;
    }
    const hp = this.handPos(this.v2);
    wm.visible = true;
    wm.position.set((hp.x + s.ax) / 2, (hp.y + s.ay) / 2, (hp.z + s.az) / 2);
    wm.lookAt(s.ax, s.ay, s.az);
    wm.scale.set(1, 1, Math.hypot(hp.x - s.ax, hp.y - s.ay, hp.z - s.az));
  }

  /** highest walkable surface under a point: ground, building roofs, car roofs */
  private floorAt(x: number, z: number, y: number): { h: number; car: Car | null } {
    let h = 0;
    let car: Car | null = null;
    const cols = this.world.nearColliders(x, z, this.colTmp2);
    for (const c of cols) {
      if (c.maxX - c.minX < 1.5 && c.maxZ - c.minZ < 1.5) continue;
      if (c.h > h && x > c.minX - 0.15 && x < c.maxX + 0.15 && z > c.minZ - 0.15 && z < c.maxZ + 0.15 && y >= c.h - 0.72) h = c.h;
    }
    for (const c of this.cars) {
      const dx = x - c.x,
        dz = z - c.z;
      if (dx * dx + dz * dz > 16) continue;
      const fx = Math.sin(c.heading),
        fz = Math.cos(c.heading);
      const lf = dx * fx + dz * fz,
        ll = dx * fz - dz * fx;
      const roof = c.spec.roof;
      if (roof > h && y >= roof - 0.6 && Math.abs(lf) < c.spec.halfLen - 0.15 && Math.abs(ll) < c.spec.halfWid - 0.05) {
        h = roof;
        car = c;
      }
    }
    return { h, car };
  }

  private flyStep(dt: number, mv: { x: number; y: number }, hero: HeroDef, boost: boolean, jump: boolean) {
    const p = this.player;
    const cp = Math.cos(this.camPitch),
      sp = Math.sin(this.camPitch);
    const fx = Math.sin(this.camYaw) * cp,
      fy = sp,
      fz = Math.cos(this.camYaw) * cp;
    const rx = -Math.cos(this.camYaw),
      rz = Math.sin(this.camYaw);
    const vmax = hero.flySpeed * (boost ? hero.boost : 1);
    let tx = 0,
      ty = 0,
      tz = 0;
    if (Math.hypot(mv.x, mv.y) > 0.08) {
      tx = (fx * mv.y + rx * mv.x * 0.7) * vmax;
      ty = fy * mv.y * vmax;
      tz = (fz * mv.y + rz * mv.x * 0.7) * vmax;
    }
    p.vx = damp(p.vx, tx, 2.6, dt);
    p.vy = damp(p.vy, ty, 2.6, dt);
    p.vz = damp(p.vz, tz, 2.6, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (boost && Math.hypot(p.vx, p.vy, p.vz) > 50) this.fx.shake = Math.max(this.fx.shake, 0.08);
    const fl = this.floorAt(p.x, p.z, p.y);
    if (p.y <= fl.h + 0.05 && p.vy <= 0.5) {
      p.y = fl.h;
      p.vy = 0;
      p.flying = false;
    }
    if (jump) p.flying = false;
  }

  private groundStep(dt: number, dx: number, dz: number, mag: number, hero: HeroDef, sprint: boolean, shootingGun: boolean, jump: boolean, gang: boolean) {
    const p = this.player;
    // swimming (Mist Isles, Sunken Sanctum, Rust Harbor, the river under the Frontier Span)
    this.swimming = false;
    const wl = waterLevelAt(p.x, p.z);
    if (wl >= 0 && !p.standCar && p.y < wl + 1.2 && this.floorAt(p.x, p.z, 0.2).h < 0.3) this.swimming = true;
    if (this.swimming) {
      const sp = 3.4 * hero.speed * mag;
      p.vx = damp(p.vx, dx * sp, 6, dt);
      p.vz = damp(p.vz, dz * sp, 6, dt);
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.y = damp(p.y, Math.max(-0.5, wl - 0.9), 7, dt);
      p.vy = 0;
      p.standCar = null;
      if (mag > 0.2 && Math.random() < dt * 9) this.fx.particles.emit(p.x + (Math.random() - 0.5) * 0.8, wl + 0.05, p.z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.5, 1.6, (Math.random() - 0.5) * 1.5, 0.6, 0.12, 0.05, 0.8, 0.92, 1, 0.8, 0, 10, 0.2);
      return;
    }
    // zero gravity
    this.zeroG = zeroGAt(p.x, p.z, p.y);
    if (this.zeroG) {
      const zf0 = this.floorAt(p.x, p.z, p.y);
      const zair = p.y > zf0.h + 0.05;
      const zb = (sprint ? 6.6 : 4.3) * hero.speed * mag;
      p.vx = damp(p.vx, dx * zb, zair ? 1.1 : 12, dt);
      p.vz = damp(p.vz, dz * zb, zair ? 1.1 : 12, dt);
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (jump) p.vy = Math.min(9, Math.max(p.vy, 0) + 5.2);
      p.vy -= 1.5 * dt;
      p.vy *= Math.exp(-0.25 * dt);
      p.y += p.vy * dt;
      const zf1 = this.floorAt(p.x, p.z, p.y);
      if (p.y <= zf1.h) {
        p.y = zf1.h;
        p.vy = 0;
        p.standCar = zf1.car;
      } else p.standCar = null;
      return;
    }
    if (p.standCar) {
      p.x += p.standCar.vx * dt;
      p.z += p.standCar.vz * dt;
    }
    const f0 = this.floorAt(p.x, p.z, p.y);
    const air = p.y > f0.h + 0.05;
    const mudSlow = inMud(p.x, p.z) && f0.h < 0.2 && !air ? 0.62 : 1;
    const base = (sprint ? 6.6 : shootingGun ? 3.2 : 4.3) * hero.speed * mag * (this.wading ? 0.6 : 1) * mudSlow;
    if (!air || mag > 0.1) {
      const k = air ? 2.4 : 12;
      p.vx = damp(p.vx, dx * base, k, dt);
      p.vz = damp(p.vz, dz * base, k, dt);
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    const f1 = this.floorAt(p.x, p.z, p.y);
    if (jump) {
      if (hero.fly) {
        p.flying = true;
        p.vy = 8;
        p.y += 0.2;
        p.standCar = null;
      } else if (!air) {
        const car = p.standCar ? null : this.nearCarForClimb();
        if (car) {
          // jump next to a car = leap onto its roof
          p.vy = Math.sqrt(2 * 19 * (car.spec.roof + 0.55));
          const cx = car.x - p.x,
            cz = car.z - p.z;
          const cl = Math.hypot(cx, cz) || 1;
          p.vx = (cx / cl) * 4.2;
          p.vz = (cz / cl) * 4.2;
        } else p.vy = 6.4 * hero.jump;
      }
    }
    const rise = f1.h - p.y;
    if (rise > 0.02 && rise <= 0.65 && p.vy <= 0 && !f1.car) {
      // smooth step-up (kerbs, platforms) instead of snapping
      p.y += Math.min(rise, Math.max(10, Math.hypot(p.vx, p.vz) * 1.1) * dt);
      p.vy = 0;
      p.standCar = null;
      return;
    }
    p.vy -= 19 * dt;
    p.y += p.vy * dt;
    if (p.y <= f1.h) {
      if (gang && p.vy < -17) this.hurtPlayer((-p.vy - 16) * 4);
      if (hero.id === "hulk" && p.vy < -12) this.shockwave(p.x, p.z, 10, 60, 10);
      p.y = f1.h;
      p.vy = 0;
      p.standCar = f1.car;
    } else p.standCar = null;
  }

  /* --------------------------------- update --------------------------------- */

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.shadowAcc += real;
    if (this.shadowAcc >= 1 / 24) {
      this.shadowAcc = 0;
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (!this.ready || this.hidden) return;
    if (this.paused) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    // adaptive resolution: keep the frame rate smooth on slow phones, sharpen again when there is headroom
    this.frameEma = this.frameEma * 0.92 + real * 0.08;
    this.adaptT += real;
    if (this.adaptT > 1.2) {
      this.adaptT = 0;
      const max = Math.min(window.devicePixelRatio || 1, this.q.pixelRatio);
      const min = Math.min(max, 0.65);
      let pr = this.prCur;
      if (this.frameEma > 0.028) pr = Math.max(min, pr - 0.12);
      else if (this.frameEma < 0.0185) pr = Math.min(max, pr + 0.06);
      if (Math.abs(pr - this.prCur) > 0.01) {
        this.prCur = pr;
        this.renderer.setPixelRatio(pr);
        this.onResize();
      }
    }
    const slow = this.player.dead ? 0.35 : 1;
    this.update(real * slow, real);
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number, real: number) {
    const p = this.player;
    this.time += dt;
    this.hour = (START_HOUR + this.time / DAY_SECONDS) % 24;

    this.targets.length = 0;
    this.mil.targets(this.targets);
    this.animals.targets(this.targets);
    this.dragons.targets(this.targets);
    this.haunted.targets(this.targets);
    this.zonefx.targets(this.targets);

    if (p.dead) this.updateDead(dt, real);
    else if (p.inCar) this.updateDriving(dt);
    else if (p.mount) this.updateMount(dt);
    else this.updateOnFoot(dt);

    p.fireCd -= dt;
    p.hitCd -= dt;
    const night = this.sky.nightF;

    // cars
    for (const c of this.cars) updateCar(this, c, dt, night);
    collideCars(this);
    for (const c of [...this.cars]) {
      if (c.role === "player") continue;
      const d = Math.hypot(c.x - this.focus.x, c.z - this.focus.z);
      const limit = c.role === "parked" ? 520 : 300;
      const vis = this.inView(c.x, c.z, 400);
      if (d > limit && !vis) this.removeCar(c);
      else if (c.exploded && c.wreckT > 60 && !vis) this.removeCar(c);
    }

    // peds
    for (const pd of [...this.peds]) {
      updatePed(this, pd, dt);
      const d = Math.hypot(pd.x - this.focus.x, pd.z - this.focus.z);
      if ((d > 230 && !pd.keep && !(pd.club && pd.state === "dance")) || (pd.state === "dead" && pd.deadT > 28) || (pd.cop && this.wanted === 0 && d > 60 && !this.inView(pd.x, pd.z, 200))) this.removePed(pd);
    }

    this.rail.update(this, dt);
    this.mil.update(this, dt);
    this.animals.update(this, dt);
    this.club.update(this, dt);
    this.dragons.update(this, dt);
    this.powers.update(this, dt);
    this.haunted.update(this, dt);
    this.zonefx.update(this, dt);
    this.world.animate(this.time, dt);
    this.updateVoices(dt);
    this.updateMisc(dt);
    this.world.updateRailLamps(this.rail.active, this.time);

    // rockets
    for (const r of [...this.rockets]) {
      r.life -= dt;
      const step = (r.speed ?? 58) * dt;
      const h = this.castRay(r.x, r.y, r.z, r.dx, r.dy, r.dz, step + 0.6, { ignoreCar: null });
      if (h.kind !== "none" || r.life <= 0) {
        const t = h.kind !== "none" ? h.t : 0;
        this.explode(r.x + r.dx * t, Math.max(0.5, r.y + r.dy * t), r.z + r.dz * t, r.enemy ? 7 : 11, r.enemy ? 60 : 150, r.byPlayer, null, !!this.player.mount && r.byPlayer && !r.enemy);
        this.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        (r.mesh.material as THREE.Material).dispose();
        this.rockets.splice(this.rockets.indexOf(r), 1);
        continue;
      }
      r.x += r.dx * step;
      r.y += r.dy * step;
      r.z += r.dz * step;
      r.mesh.position.set(r.x, r.y, r.z);
      r.mesh.lookAt(r.x + r.dx, r.y + r.dy, r.z + r.dz);
      this.fx.smoke(r.x - r.dx * 0.6, r.y - r.dy * 0.6, r.z - r.dz * 0.6, 0.55, 0.5);
      this.fx.fire(r.x - r.dx * 0.5, r.y - r.dy * 0.5, r.z - r.dz * 0.5, 0.5);
    }

    this.updatePickups(dt);
    this.updateManagers(dt);
    this.updateWanted(dt);

    // reloading
    if (p.reloadT > 0) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) {
        const w = WEAPONS[p.weapon];
        const a = p.ammo[p.weapon];
        const take = Math.min(w.mag - a.mag, a.reserve);
        a.mag += take;
        a.reserve -= take;
      }
    }

    let maxNew = p.flying || p.swing || p.mount ? 3 : 1;
    if (real > 0.04 && this.time - this.lastBuildT < 0.2) maxNew = 0;
    else this.lastBuildT = this.time;
    this.world.update(this.focus.x, this.focus.z, maxNew);
    this.world.updateSignals(this.time);
    this.updateEnvironment(night);
    this.updateCamera(dt, false);
    this.fx.update(dt, this.renderer, this.camera);
    this.updateAudio(real);

    this.hud.hit = Math.max(0, this.hud.hit - real * 1.6);
    this.hudT -= real;
    if (this.hudT <= 0) {
      this.hudT = 0.1;
      this.emitHud();
    }
    this.miniT -= real;
    if (this.miniT <= 0) {
      this.miniT = 0.066;
      this.drawMinimap();
    }
  }

  private updateEnvironment(night: number) {
    const sky = this.sky;
    sky.update(this.hour, this.camera.position, this.time);
    const e = sky.sunDir.y;
    const dayI = smoothstep(-0.02, 0.32, e);
    const useSun = e > 0.02;
    const L = useSun ? sky.sunDir : this.v1.copy(sky.sunDir).multiplyScalar(-1);
    const tx = this.focus.x,
      tz = this.focus.z;
    this.sun.target.position.set(tx, 0, tz);
    this.sun.position.set(tx + L.x * 220, Math.max(30, L.y * 220), tz + L.z * 220);
    this.sun.intensity = 3.0 * dayI + (useSun ? 0 : 0.5 * night);
    if (useSun) this.sun.color.copy(sky.sunColor);
    else this.sun.color.setRGB(0.5, 0.62, 1.0);
    this.hemi.intensity = 0.3 + 0.3 * sky.dayF;
    this.hemi.color.copy(sky.zenith).lerp(new THREE.Color(1, 1, 1), 0.4);
    this.scene.environmentIntensity = 0.16 + 0.74 * sky.dayF;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(sky.horizon);
    fog.near = this.fogNear;
    fog.far = this.fogFar;
    const za = this.zonefx.cur;
    if (za && this.zonefx.w > 0.01) {
      const w = this.zonefx.w;
      fog.color.lerp(this.zonefx.fogCol, w);
      fog.near = this.fogNear * lerp(1, za.near, w);
      fog.far = Math.max(fog.near + 20, this.fogFar * lerp(1, za.far, w));
      this.sun.intensity *= 1 - za.dark * w;
      this.hemi.intensity *= 1 - 0.5 * za.dark * w;
      this.scene.environmentIntensity *= 1 - 0.7 * za.dark * w;
    }
    if (Math.abs(night - this.lastNight) > 0.01) {
      this.lastNight = night;
      this.world.setNight(night);
      setHeadlights(night);
    }
    // player car headlight
    const c = this.player.inCar;
    if (c && night > 0.25) {
      const fx = Math.sin(c.heading),
        fz = Math.cos(c.heading);
      this.headlight.position.set(c.x + fx * 2.1, 0.9, c.z + fz * 2.1);
      this.headlight.target.position.set(c.x + fx * 20, 0, c.z + fz * 20);
      this.headlight.intensity = 260 * night;
    } else this.headlight.intensity = 0;
  }

  private updateOnFoot(dt: number) {
    const p = this.player;
    if (p.slide) {
      this.slideStep(dt);
      consume("jump");
      consume("action");
      consume("weaponNext");
      consume("reload");
      return;
    }
    let hero = HEROES[p.hero];
    let gang = p.hero === "gangster" || (!!p.disguise && p.disguise.gun >= 0);
    const look = consumeLook(dt);
    if (look.dx || look.dy) this.lastLook = this.time;
    this.camYaw -= look.dx * 0.0052;
    // dragging up looks up
    this.camPitch = clamp(this.camPitch - look.dy * 0.0042, -0.55, 0.95);

    const mv = readMove();
    if (p.stunT > 0) {
      p.stunT -= dt;
      mv.x = 0;
      mv.y = 0;
    }
    const mag = Math.min(1, Math.hypot(mv.x, mv.y));
    const firing = readFire();
    p.altCd = Math.max(0, p.altCd - dt);
    if (firing) {
      if (gang) this.firePlayer();
      else this.heroAttack(hero);
    }
    if (consume("weaponNext")) {
      if (p.hero === "gangster") this.nextWeapon();
      else if (hero.alt !== "swing") this.heroAlt(hero);
    }
    if (consume("heroNext")) {
      this.cycleHero();
      hero = HEROES[p.hero];
      gang = p.hero === "gangster" || (!!p.disguise && p.disguise.gun >= 0);
    }
    const shooting = this.time - p.lastShot < 1.3 || firing;
    const sprint = !(gang && shooting); // running is always on
    const boost = mag > 0.93; // push the stick fully to turbo-fly
    const wantWeb = hero.alt === "swing" && readWeb();
    if (wantWeb && !p.swing && this.time - p.lastWeb > 0.25) {
      p.lastWeb = this.time;
      this.tryWeb();
    }
    if (!wantWeb && p.swing) this.releaseWeb();
    const jump = consume("jump") && p.stunT <= 0;
    this.wading = !p.flying && !p.swing && p.y < 1.0 && inWater(p.x, p.z);
    const fx = Math.sin(this.camYaw),
      fz = Math.cos(this.camYaw);
    const dx = fx * mv.y - fz * mv.x,
      dz = fz * mv.y + fx * mv.x;
    const dl = Math.hypot(dx, dz) || 1;
    const ox0 = p.x,
      oz0 = p.z;

    if (p.swing) this.swingStep(dt, (dx / dl) * mag, (dz / dl) * mag);
    else if (p.flying) this.flyStep(dt, mv, hero, boost, jump);
    else this.groundStep(dt, dx / dl, dz / dl, mag, hero, sprint, shooting && gang, jump, gang);

    // fast movers (Flash, flying heroes) are checked in small steps so they cannot tunnel through thin walls
    const travelled = Math.hypot(p.x - ox0, p.z - oz0);
    if (travelled > 0.35) {
      const cols = this.world.nearColliders((p.x + ox0) / 2, (p.z + oz0) / 2, this.colTmp);
      const n = Math.ceil(travelled / 0.3);
      const sp = { x: 0, z: 0 };
      for (let k = 1; k < n; k++) {
        sp.x = ox0 + ((p.x - ox0) * k) / n;
        sp.z = oz0 + ((p.z - oz0) * k) / n;
        const bx = sp.x,
          bz = sp.z;
        pushOut(cols, sp, 0.42, p.y);
        if (Math.abs(sp.x - bx) + Math.abs(sp.z - bz) > 1e-4) {
          p.x = sp.x;
          p.z = sp.z;
          break;
        }
      }
    }
    // collisions with buildings / props (height aware)
    const tmp = { x: p.x, z: p.z };
    pushOut(this.world.nearColliders(p.x, p.z, this.colTmp), tmp, 0.42, p.y);
    if ((p.swing || p.flying) && Math.abs(tmp.x - p.x) + Math.abs(tmp.z - p.z) > 0.02) {
      p.vx *= 0.5;
      p.vz *= 0.5;
    }
    // cars (solid at your feet; walk into one to climb onto the roof)
    for (const c of this.cars) {
      const ddx = tmp.x - c.x,
        ddz = tmp.z - c.z;
      if (ddx * ddx + ddz * ddz > 36) continue;
      const cfx = Math.sin(c.heading),
        cfz = Math.cos(c.heading);
      for (const o of c.spec.circles) {
        const qx = tmp.x - (c.x + cfx * o),
          qz = tmp.z - (c.z + cfz * o);
        const d = Math.hypot(qx, qz);
        const rr = c.spec.circleR + 0.35;
        if (d < rr && p.y < c.spec.roof - 0.3) {
          const l = d || 1;
          tmp.x += (qx / l) * (rr - d);
          tmp.z += (qz / l) * (rr - d);
          if (c.speed > 4.5 && p.hitCd <= 0 && p.standCar !== c) {
            p.hitCd = 0.5;
            this.hurtPlayer(c.speed * 2.6);
            p.vx += c.vx * 0.4;
            p.vz += c.vz * 0.4;
          }
        }
      }
    }
    p.x = tmp.x;
    p.z = tmp.z;
    p.y = clamp(p.y, 0, 400);
    if (!p.slide && !p.flying && !p.swing && p.y > 5.5) {
      for (let i = 0; i < SLIDES.length; i++) {
        const sl = SLIDES[i];
        if (Math.abs(p.x - sl.x) < 2.0 && p.z > sl.z0 - 1.7 && p.z < sl.z0 + 1.5 && Math.abs(p.y - sl.sy) < 0.9) {
          p.slide = { i, t: 0 };
          this.notify("WHEEEE!");
          this.sfx.pickup();
          break;
        }
      }
    }

    // facing + pose
    const sp3 = Math.hypot(p.vx, p.vy, p.vz);
    const sp = Math.hypot(p.vx, p.vz);
    p.aimPitch = damp(p.aimPitch, clamp(this.camPitch * 0.9, -0.7, 0.9), 10, dt);
    const flNow = this.floorAt(p.x, p.z, p.y);
    const inAir = !p.swing && !p.flying && p.y > flNow.h + 0.12;
    let pose: "ground" | "fly" | "swing" | "air" | "swim" = "ground";
    let leanT = 0;
    if (p.swing) {
      pose = "swing";
      leanT = 0.5;
      p.yaw += wrapAngle(Math.atan2(p.vx, p.vz) - p.yaw) * Math.min(1, dt * 6);
    } else if (p.flying) {
      pose = "fly";
      leanT = 1.3 * clamp(sp3 / 8, 0, 1);
      const tgt = sp > 1.5 ? Math.atan2(p.vx, p.vz) : this.camYaw;
      p.yaw += wrapAngle(tgt - p.yaw) * Math.min(1, dt * 8);
    } else {
      if (inAir) pose = "air";
      const aimGun = gang && shooting;
      if (aimGun || (!gang && this.time - p.lastShot < 0.6)) p.yaw += wrapAngle(this.camYaw - p.yaw) * Math.min(1, dt * 14);
      else if (mag > 0.1) p.yaw += wrapAngle(Math.atan2(dx, dz) - p.yaw) * Math.min(1, dt * 10);
      p.aim = damp(p.aim, aimGun ? 1 : 0, 14, dt);
    }
    if (this.swimming && !p.swing && !p.flying) {
      pose = "swim";
      leanT = 1.1;
    }
    if (pose === "fly" || pose === "swing" || pose === "swim") p.aim = damp(p.aim, 0, 10, dt);
    const atkT = !gang && this.time - p.lastShot < 0.35 ? 1 : 0;
    p.atk = damp(p.atk, atkT, 18, dt);
    p.lean = damp(p.lean, leanT, 8, dt);
    if (pose === "ground") p.phase += dt * Math.min(20, sp * 1.8 + 0.001);
    const amt = pose === "ground" && sp > 0.25 ? clamp(sp / (6.6 * hero.speed), 0.12, 1) : 0;
    animateHuman(p.model, p.phase, amt, p.aim, { pitch: p.aimPitch, pose, t: this.time, atk: p.atk });
    placeHuman(p.model, p.x, p.y, p.z, p.yaw, p.lean);
    this.updateWebLine();
    if (sp > 2.2 && pose === "ground") this.sfx.step(this.time, sprint ? 0.12 : 0.07);
    this.heroTrail(hero);

    this.focus.x = p.x;
    this.focus.z = p.z;

    // interactions
    this.canEnter = !!this.nearestVehicle();
    if (consume("action") && !p.flying && !p.swing) this.tryEnter();
    if (consume("reload") && gang) this.startReload();
  }

  private updateDriving(dt: number) {
    const p = this.player;
    const car = p.inCar!;
    const look = consumeLook(dt);
    if (look.dx || look.dy) {
      this.lastLook = this.time;
      this.lookOffYaw -= look.dx * 0.005;
      this.lookOffPitch = clamp(this.lookOffPitch - look.dy * 0.004, -0.4, 0.7);
    }
    const mv = readMove();
    const thr = Math.abs(mv.y) < 0.08 ? 0 : mv.y;
    car.throttle = thr;
    car.steerIn = Math.abs(mv.x) < 0.06 ? 0 : mv.x;
    car.hand = readBrake();
    consume("jump");
    this.sfx.horn(readFire());
    if (this.time - this.lastLook > 1.4) this.lookOffYaw = damp(this.lookOffYaw, 0, 2.5, dt);
    p.x = car.x;
    p.z = car.z;
    this.focus.x = car.x;
    this.focus.z = car.z;
    consume("weaponNext");
    consume("reload");
    consume("heroNext");
    if (consume("action")) this.exitCar();
    if (car.exploded) {
      // player blew up with the car
    }
  }

  private updateDead(dt: number, real: number) {
    const p = this.player;
    p.deadT += real;
    p.model.group.rotation.x = -Math.min(1, p.deadT * 2.5) * 1.5;
    const fl = this.floorAt(p.x, p.z, p.y);
    p.vy -= 19 * dt;
    p.y += p.vy * dt;
    if (p.y <= fl.h) {
      p.y = fl.h;
      p.vy = 0;
    }
    p.model.group.position.set(p.x, p.y + 0.12, p.z);
    this.focus.x = p.x;
    this.focus.z = p.z;
    this.camPitch = damp(this.camPitch, 0.6, 1.5, dt);
    consumeLook(dt);
    consume("jump");
    consume("action");
    consume("reload");
    consume("weaponNext");
    p.vx = p.vz = 0;
    if (p.deadT > 3.6) this.respawn();
  }

  private updatePickups(dt: number) {
    const p = this.player;
    const pp = this.playerPos();
    const bi = Math.floor(pp.x / S),
      bj = Math.floor(pp.z / S);
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        const ch = this.world.getChunk(bi + di, bj + dj);
        if (!ch) continue;
        for (const pk of ch.pickups) {
          if (pk.taken) continue;
          pk.phase += dt * 2;
          pk.icon.rotation.y = pk.phase;
          pk.icon.position.y = 1.0 + Math.sin(pk.phase * 1.3) * 0.12;
          const d = Math.hypot(pk.x - pp.x, pk.z - pp.z);
          if (d < (p.inCar ? 3.2 : 1.7) && !p.dead && Math.abs((p.inCar || p.mount ? 0 : p.y) - pk.y) < 3.4) this.collect(pk);
        }
      }
  }

  private collect(pk: Pickup) {
    const p = this.player;
    pk.taken = true;
    pk.mesh.visible = false;
    this.sfx.pickup();
    switch (pk.type) {
      case "health":
        p.health = Math.min(100, p.health + 45);
        this.notify("Health +45");
        break;
      case "armor":
        p.armor = Math.min(100, p.armor + 50);
        this.notify("Body armor +50");
        break;
      case "ammo":
        for (let i = 0; i < 4; i++) p.ammo[i].reserve += Math.ceil(WEAPONS[i].mag * 1.5);
        this.notify("Ammo restocked");
        break;
      case "cash": {
        const m = 250 + Math.floor(Math.random() * 750);
        p.money += m;
        this.notify(`Cash +$${m}`);
        break;
      }
      case "rpg":
        p.ammo[4].owned = true;
        p.ammo[4].reserve += 3;
        if (p.ammo[4].mag <= 0) {
          p.ammo[4].mag = 1;
          p.ammo[4].reserve -= 1;
        }
        this.notify("RPG acquired! Switch weapons to use it.");
        break;
    }
  }

  private updateManagers(dt: number) {
    this.trafficT -= dt;
    if (this.trafficT <= 0) {
      this.trafficT = 0.35;
      const civ = this.cars.filter((c) => c.role === "traffic").length;
      if (civ < this.q.cars) this.spawnTraffic(false, this.policeOn && civ > 3 && Math.random() < 0.22);
    }
    this.pedT -= dt;
    if (this.pedT <= 0) {
      this.pedT = 0.5;
      const civ = this.peds.filter((p) => !p.cop && !p.club && !p.keep && p.state !== "dead").length;
      if (civ < this.q.peds) this.spawnPed();
    }
    this.copT -= dt;
    if (this.copT <= 0) {
      this.copT = 1.2;
      if (!this.policeOn) {
        for (const pd of [...this.peds]) if (pd.cop) this.removePed(pd);
        for (const c of [...this.cars]) if (c.role === "police" && c.driver !== "player") this.removeCar(c);
      } else if (this.wanted > 0) {
        const want = Math.min(6, this.wanted + 1);
        const have = this.cars.filter((c) => c.role === "police" && c.chase && !c.exploded).length;
        if (have < want) this.spawnTraffic(false, true);
        // on-foot cops for high wanted levels
        const copsFoot = this.peds.filter((p) => p.cop && p.state !== "dead").length;
        if (this.wanted >= 3 && copsFoot < this.wanted * 2 - 2) {
          const s = randomCornerSpot(this, 60, 120, false);
          if (s) {
            const cp = new Ped(true);
            placePedAtCorner(cp, s.u, s.v);
            this.addPed(cp);
          }
        }
      } else {
        for (const c of this.cars) if (c.role === "police" && c.chase) c.chase = false;
      }
    }
  }

  private updateWanted(dt: number) {
    if (!this.policeOn) {
      this.wanted = 0;
      this.heat = 0;
      return;
    }
    if (this.wanted <= 0) return;
    const pp = this.playerPos();
    let near = 1e9;
    for (const c of this.cars) if (c.role === "police" && c.chase && !c.exploded) near = Math.min(near, Math.hypot(c.x - pp.x, c.z - pp.z));
    for (const pd of this.peds) if (pd.cop && pd.state !== "dead") near = Math.min(near, Math.hypot(pd.x - pp.x, pd.z - pp.z));
    if (near > 95 || this.stealth()) this.evadeT += this.stealth() ? dt * 3 : dt;
    else this.evadeT = Math.max(0, this.evadeT - dt * 0.5);
    if (this.evadeT > 9) {
      this.wanted = 0;
      this.heat = 0;
      this.evadeT = 0;
      this.notify("Wanted level lost. You escaped!");
      this.radio("Dispatch. We lost the suspect. Stand down.");
    }
  }

  private updateAudio(real: number) {
    const p = this.player;
    const c = p.inCar;
    if (c) this.sfx.engine(!c.exploded && !c.burning, c.speed, Math.max(0, c.throttle));
    else if (!(p.mount && p.mount.type === "tank")) this.sfx.engine(false, 0, 0);
    let nearest = 1e9;
    for (const k of this.cars) if (k.role === "police" && (k.chase || k.siren) && !k.exploded) nearest = Math.min(nearest, Math.hypot(k.x - this.focus.x, k.z - this.focus.z));
    this.sfx.siren(this.wanted > 0 ? clamp(1 - nearest / 260, 0, 1) : 0, this.time);
    void real;
  }

  /* --------------------------------- camera --------------------------------- */

  private updateCamera(dt: number, snap: boolean) {
    const p = this.player;
    const car = p.inCar;
    const cam = this.camera;
    let yaw = this.camYaw;
    let pitch = this.camPitch;
    let dist: number;
    let tx: number, ty: number, tz: number;
    let fovT = 65;
    if (car && !p.dead) {
      const sp = car.speed;
      yaw = car.heading + this.lookOffYaw;
      this.camYaw = damp(wrapAngle(this.camYaw - yaw) + yaw, yaw, snap ? 100 : 4.5, dt);
      yaw = this.camYaw;
      pitch = clamp(-0.22 + this.lookOffPitch, -0.8, 0.5);
      this.camPitch = pitch;
      dist = 7.6 + sp * 0.06 + (car.kind === "van" || car.kind === "suv" ? 1.2 : 0);
      tx = car.x;
      ty = 1.3;
      tz = car.z;
      fovT = 66 + clamp(sp / 45, 0, 1) * 16;
    } else if (p.mount && !p.dead) {
      const m = p.mount;
      if (m.type === "tank") {
        yaw = this.camYaw;
        pitch = this.camPitch;
        dist = 13.5;
        tx = m.t.x;
        ty = 3.2;
        tz = m.t.z;
        fovT = 64;
      } else {
        const hh = m.h;
        yaw = hh.heading + this.lookOffYaw;
        this.camYaw = damp(wrapAngle(this.camYaw - yaw) + yaw, yaw, snap ? 100 : 3.2, dt);
        yaw = this.camYaw;
        pitch = clamp(-0.18 + this.lookOffPitch, -0.6, 0.8);
        this.camPitch = pitch;
        dist = 17 + Math.abs(hh.vf) * 0.08;
        tx = hh.x;
        ty = hh.y + 2.2;
        tz = hh.z;
        fovT = 70 + clamp(Math.abs(hh.vf) / 40, 0, 1) * 10;
      }
    } else {
      pitch = this.camPitch;
      dist = p.flying || p.swing ? 5.8 : 3.9;
      if (p.flying || p.swing) fovT = 66 + clamp(Math.hypot(p.vx, p.vy, p.vz) / 60, 0, 1) * 22;
      const rx = -Math.cos(yaw),
        rz = Math.sin(yaw);
      tx = p.x + rx * 0.8;
      ty = p.y + 1.6;
      tz = p.z + rz * 0.8;
      if (p.dead) dist = 5.5;
    }
    const cp = Math.cos(pitch),
      sp2 = Math.sin(pitch);
    const dx = Math.sin(yaw) * cp,
      dy = sp2,
      dz = Math.cos(yaw) * cp;
    // camera wall check
    const h = this.castRay(tx, ty, tz, -dx, -dy, -dz, dist + 0.3, { staticOnly: true });
    let d = dist;
    if (h.kind !== "none") d = Math.max(0.6, h.t - 0.3);
    this.camDist = snap ? d : d < this.camDist ? damp(this.camDist, d, 22, dt) : damp(this.camDist, d, 3.5, dt);
    d = this.camDist;
    let cx = tx - dx * d,
      cy = ty - dy * d,
      cz = tz - dz * d;
    const minY = (car || p.mount) && !p.dead ? 1.1 : 0.5;
    if (cy < minY) cy = minY;
    const shake = this.fx.shake;
    if (shake > 0) {
      cx += (Math.random() - 0.5) * shake * 0.5;
      cy += (Math.random() - 0.5) * shake * 0.5;
      cz += (Math.random() - 0.5) * shake * 0.5;
    }
    if (snap) this.camSmooth.set(cx, cy, cz);
    else {
      this.camSmooth.x = damp(this.camSmooth.x, cx, 22, dt);
      this.camSmooth.y = damp(this.camSmooth.y, cy, 22, dt);
      this.camSmooth.z = damp(this.camSmooth.z, cz, 22, dt);
    }
    cx = this.camSmooth.x;
    cy = Math.max(minY, this.camSmooth.y);
    cz = this.camSmooth.z;
    cam.position.set(cx, cy, cz);
    cam.lookAt(tx + dx * 10, ty + dy * 10, tz + dz * 10);
    this.fovCur = damp(this.fovCur, fovT, 4, dt);
    if (Math.abs(cam.fov - this.fovCur) > 0.05) {
      cam.fov = this.fovCur;
      cam.updateProjectionMatrix();
    }
  }

  /* ----------------------------------- HUD ----------------------------------- */

  private emitHud() {
    const p = this.player;
    const w = WEAPONS[p.weapon];
    const a = p.ammo[p.weapon];
    const car = p.inCar;
    const pp = this.playerPos();
    const h = this.hud;
    h.health = Math.max(0, Math.round(p.health));
    h.armor = Math.round(p.armor);
    h.money = p.money;
    h.wanted = this.wanted;
    h.weaponName = w.name;
    h.weaponId = w.id;
    h.mag = a.mag;
    h.reserve = a.reserve;
    h.reloading = p.reloadT > 0;
    const mt = p.mount;
    const ment = mt ? (mt.type === "tank" ? mt.t : mt.h) : null;
    h.inCar = !!car || !!mt;
    h.vehicle = car ? "car" : mt ? mt.type : "";
    h.speedKmh = car ? Math.round(car.speed * 3.6) : ment ? Math.round(Math.abs(ment.vf) * 3.6) : 0;
    h.carHealth = car ? Math.max(0, Math.round((car.health / car.spec.hp) * 100)) : ment && mt ? Math.max(0, Math.round((ment.health / (mt.type === "tank" ? 520 : 300)) * 100)) : 0;
    const hr = Math.floor(this.hour);
    h.hour = hr;
    h.minute = Math.floor((this.hour - hr) * 60);
    h.district = DISTRICT_NAMES[districtOf(Math.floor(pp.x / S), Math.floor(pp.z / S))];
    h.canEnter = this.canEnter && !car && !p.mount;
    h.dead = p.dead;
    h.paused = this.paused;
    const hd = HEROES[p.hero];
    h.hero = p.hero;
    h.heroName = hd.name;
    h.attackName = hd.attackName;
    h.altName = hd.altName;
    h.altReady = hd.altCd > 0 ? 1 - p.altCd / hd.altCd : 1;
    h.canFly = hd.fly;
    h.flying = p.flying;
    h.swinging = !!p.swing;
    let altText = "";
    if (hd.alt === "swallow") altText = p.swallowT > 0 ? "EATING…" : `${Math.round(p.store * 100)}%`;
    else if (p.disguise) altText = `${Math.ceil(p.disguise.t)}s`;
    else if (hd.altCd > 0 && p.altCd > 0) altText = `${Math.round((1 - p.altCd / hd.altCd) * 100)}%`;
    h.altText = altText;
    h.waypointDist = this.waypoint ? Math.round(Math.hypot(this.waypoint.x - pp.x, this.waypoint.z - pp.z)) : -1;
    const key = JSON.stringify(h);
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.onHud({ ...h });
  }

  private drawMinimap() {
    const cv = this.minimap;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    const W = cv.width;
    const C = W / 2;
    const scale = W / 280;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, W);
    g.save();
    g.beginPath();
    g.arc(C, C, C - 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = "#16384b";
    g.fillRect(0, 0, W, W);
    const th = this.camYaw;
    const fx = Math.sin(th),
      fz = Math.cos(th);
    const rx = -fz,
      rz = fx;
    const a = rx * scale,
      c = rz * scale,
      b = -fx * scale,
      d = -fz * scale;
    const px = this.focus.x,
      pz = this.focus.z;
    g.setTransform(a, b, c, d, C - a * px - c * pz, C - b * px - d * pz);
    g.fillStyle = "#3a4540";
    g.fillRect(px - 700, pz - 700, 1400, 1400);
    for (const ch of this.world.chunks.values()) {
      const x0 = ch.bi * S,
        z0 = ch.bj * S;
      if (Math.abs(x0 + 50 - px) > 190 || Math.abs(z0 + 50 - pz) > 190) continue;
      if (ch.district === "park") {
        g.fillStyle = "#35603a";
        g.fillRect(x0 + 12, z0 + 12, 76, 76);
      } else if (ch.district === "residential") {
        g.fillStyle = "#3d4d3b";
        g.fillRect(x0 + 12, z0 + 12, 76, 76);
      } else if (ch.district === "military") {
        g.fillStyle = "#56662f";
        g.fillRect(x0 + 12, z0 + 12, 76, 76);
      } else if (ch.district === "plaza") {
        g.fillStyle = "#8b7a3a";
        g.fillRect(x0 + 12, z0 + 12, 76, 76);
      } else if (NEW_DISTRICTS.has(ch.district)) {
        g.fillStyle = DISTRICT_COLORS[ch.district];
        g.fillRect(x0 + 12, z0 + 12, 76, 76);
      } else if (ch.district === "rail") {
        g.strokeStyle = "#f2f2f2";
        g.lineWidth = 3.5;
        g.beginPath();
        g.moveTo(x0, RAIL_MID);
        g.lineTo(x0 + 100, RAIL_MID);
        g.stroke();
      }
      g.fillStyle = ch.district === "downtown" ? "#5b6572" : "#4c545d";
      for (const col of ch.colliders) {
        if (col.maxX - col.minX < 4 || col.maxZ - col.minZ < 4) continue;
        g.fillRect(col.minX, col.minZ, col.maxX - col.minX, col.maxZ - col.minZ);
      }
    }
    g.strokeStyle = "#a7acb3";
    g.lineWidth = 16;
    g.beginPath();
    const i0 = Math.floor((px - 200) / S),
      i1 = Math.ceil((px + 200) / S);
    for (let i = i0; i <= i1; i++) {
      g.moveTo(i * S, pz - 220);
      g.lineTo(i * S, pz + 220);
    }
    const j0 = Math.floor((pz - 200) / S),
      j1 = Math.ceil((pz + 200) / S);
    for (let j = j0; j <= j1; j++) {
      g.moveTo(px - 220, j * S);
      g.lineTo(px + 220, j * S);
    }
    g.stroke();
    g.strokeStyle = "#d8b24a";
    g.lineWidth = 1.2 / scale;
    g.stroke();
    // cars & cops blips
    const blink = Math.floor(this.time * 6) % 2 === 0;
    for (const pl of PLACES) {
      if (Math.abs(pl.cx - px) > 280 || Math.abs(pl.cz - pz) > 280) continue;
      g.fillStyle = pl.color;
      g.fillRect(pl.cx - 6, pl.cz - 6, 12, 12);
    }
    for (const s of this.mil.soldiers) {
      if (!s.alive || s.alertT <= 0) continue;
      g.fillStyle = "#ff4040";
      g.beginPath();
      g.arc(s.x, s.z, 3, 0, 6.3);
      g.fill();
    }
    for (const t of this.mil.tanks) {
      if (!t.alive) continue;
      g.fillStyle = "#ff7a30";
      g.fillRect(t.x - 4, t.z - 4, 8, 8);
    }
    for (const hh of this.mil.helis) {
      if (hh.state === "wreck") continue;
      g.fillStyle = hh.army ? "#ff9a3a" : "#5aa0ff";
      g.beginPath();
      g.arc(hh.x, hh.z, 5, 0, 6.3);
      g.fill();
    }
    for (const k of this.cars) {
      if (k.exploded) continue;
      const police = k.role === "police" && (k.chase || k.siren);
      if (!police && k.role !== "parked" && k.role !== "player") continue;
      if (k.role === "player") continue;
      g.fillStyle = police ? (blink ? "#ff3030" : "#3a6bff") : "#c8ccd2";
      g.beginPath();
      g.arc(k.x, k.z, police ? 7 / scale * 0.55 : 4 / scale * 0.5, 0, Math.PI * 2);
      g.fill();
    }
    for (const pd of this.peds) {
      if (pd.cop && pd.state !== "dead") {
        g.fillStyle = blink ? "#ff3030" : "#3a6bff";
        g.beginPath();
        g.arc(pd.x, pd.z, 4 / scale * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.waypoint) {
      const wx = this.waypoint.x,
        wz = this.waypoint.z;
      let sx = a * wx + c * wz + (C - a * px - c * pz);
      let sy = b * wx + d * wz + (C - b * px - d * pz);
      const ddx = sx - C,
        ddy = sy - C;
      const dd = Math.hypot(ddx, ddy);
      const lim = C - 16;
      const edge = dd > lim;
      if (edge) {
        sx = C + (ddx / dd) * lim;
        sy = C + (ddy / dd) * lim;
      }
      g.fillStyle = "#ff3355";
      g.strokeStyle = "#ffffff";
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(sx, sy, edge ? 7 : 9, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(sx, sy, 2.6, 0, Math.PI * 2);
      g.fill();
    }
    // player arrow
    const heading = this.getHeading();
    g.save();
    g.translate(C, C);
    g.rotate(this.camYaw - heading);
    g.fillStyle = "#ffffff";
    g.strokeStyle = "#000";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -11);
    g.lineTo(8, 9);
    g.lineTo(0, 5);
    g.lineTo(-8, 9);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
    g.strokeStyle = "rgba(255,255,255,0.65)";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(C, C, C - 2, 0, Math.PI * 2);
    g.stroke();
  }

  /* ------------------------------- external API ------------------------------- */

  applySettings(s: Settings) {
    this.npcTalk = s.npcTalk;
    this.playerVoice = s.playerVoice;
    this.sens = s.sens;
    input.sens = s.sens;
    this.sfx.setSfxVol(s.sfx);
    this.sfx.setMusicVol(s.music);
  }

  applyProfile(profile: Profile) {
    this.owned = profile.owned.slice();
    this.player.money = profile.money;
    this.applySettings(profile.settings);
    if (profile.hero !== this.player.hero && this.owned.includes(profile.hero)) this.setHero(profile.hero, false);
  }

  getHeading() {
    const p = this.player;
    if (p.inCar) return p.inCar.heading;
    if (p.mount) return p.mount.type === "tank" ? p.mount.t.heading : p.mount.h.heading;
    return p.yaw;
  }

  getMapInfo() {
    const pp = this.playerPos();
    return { px: pp.x, pz: pp.z, heading: this.getHeading(), wp: this.waypoint };
  }

  setWaypoint(x: number, z: number) {
    this.waypoint = { x, z };
    this.wpMesh.position.set(x, 150, z);
    this.wpMesh.visible = true;
    this.notify("Destination marked — follow the red beacon!");
  }

  clearWaypoint() {
    this.waypoint = null;
    if (this.wpMesh) this.wpMesh.visible = false;
  }


  setPaused(v: boolean) {
    this.paused = v;
    if (v) this.speech.cancel();
    if (v) {
      this.sfx.engine(false, 0, 0);
      this.sfx.siren(0, 0);
      this.sfx.horn(false);
      this.sfx.rotor(0);
      this.sfx.rumble(0);
      this.sfx.club(0);
      this.sfx.setDuck(1);
    }
    this.emitHud();
  }
}
