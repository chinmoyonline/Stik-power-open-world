/* Pure data + helpers for the 18 extra locations. No imports, so every module can use it. */

const S2 = 100;
const C = (bi: number, bj: number) => ({ bi, bj, cx: (bi + 0.5) * S2, cz: (bj + 0.5) * S2 });
export const U = 37.4; // half size of the usable part of a block

export const ZN = {
  neon: C(-3, 1),
  rust: C(-6, -1),
  dome: C(5, 0),
  crystal: C(-5, -3),
  ash: C(7, 1),
  echo: C(-7, 3),
  mist: C(-8, -2),
  ember: C(3, 4),
  sunken: C(6, -4),
  spire: C(1, 6),
  citadel: C(8, -1),
  archive: C(-2, 5),
  frost: C(-1, -5),
  zerog: C(3, -6),
  foundry: C(7, 3),
  gorge: C(-8, 1),
  market: C(-2, 3),
};
export type ZoneId = keyof typeof ZN;
export const zkey = (id: ZoneId) => ZN[id].bi + "," + ZN[id].bj;

export type NewDistrict =
  | "neon" | "rustharbor" | "glassdome" | "crystal" | "ash" | "echo" | "mist" | "ember" | "sunken"
  | "voidspire" | "citadel" | "archive" | "frost" | "zerog" | "foundry" | "gorge" | "market" | "span";

/** frontier span: 3 blocks in a row, deck high above a river valley */
export const SPAN = { bj: -5, bi0: 2, bi1: 4, cx: 350, cz: -450, X0: 212.6, XM: 312.6, XM2: 387.4, X1: 487.4, rise: 0.55, n: 51, deckY: 51 * 0.55, half: 7 };

export const ZS = { night: 0 };

export interface NewPlace {
  id: string;
  district: NewDistrict;
  label: string;
  name: string;
  color: string;
  cx: number;
  cz: number;
  blocks: [number, number][];
}
const np = (id: string, district: NewDistrict, label: string, name: string, color: string, z: ZoneId): NewPlace => ({ id, district, label, name, color, cx: ZN[z].cx, cz: ZN[z].cz, blocks: [[ZN[z].bi, ZN[z].bj]] });
export const NEW_PLACES: NewPlace[] = [
  np("neon", "neon", "NEON TRENCH", "Neon Trench", "#d23cff", "neon"),
  np("rust", "rustharbor", "RUST HARBOR", "Rust Harbor", "#c0662a", "rust"),
  np("dome", "glassdome", "GLASSDOME", "Glassdome City", "#7fe0ff", "dome"),
  np("crystal", "crystal", "CRYSTAL WOODS", "Crystal Woods", "#c58bff", "crystal"),
  np("ash", "ash", "ASH WASTES", "Ash Wastes", "#9a9aa0", "ash"),
  np("echo", "echo", "ECHO CAVERN", "Echo Cavern", "#35c9c0", "echo"),
  np("mist", "mist", "MIST ISLES", "Mist Isles", "#cfe6f0", "mist"),
  np("ember", "ember", "EMBER MARSH", "Ember Marsh", "#ff6a2a", "ember"),
  np("sunken", "sunken", "SUNKEN SANCTUM", "Sunken Sanctum", "#3fd0b8", "sunken"),
  np("spire", "voidspire", "VOID SPIRE", "Void Spire", "#8a4bff", "spire"),
  np("citadel", "citadel", "IRON CITADEL", "Iron Citadel", "#aab4c0", "citadel"),
  np("archive", "archive", "ARCHIVE", "Forgotten Archive", "#d9a24a", "archive"),
  np("frost", "frost", "FROST VAULT", "Frost Vault", "#a8e4ff", "frost"),
  np("zerog", "zerog", "ZERO-G RIFT", "Zero-G Rift", "#b36bff", "zerog"),
  np("foundry", "foundry", "FOUNDRY", "Automaton Foundry", "#ff8a30", "foundry"),
  np("gorge", "gorge", "CRIMSON GORGE", "Crimson Gorge", "#e8452e", "gorge"),
  np("market", "market", "SHADOW MARKET", "Shadow Market", "#c04ad8", "market"),
  {
    id: "span", district: "span", label: "FRONTIER SPAN", name: "Frontier Span", color: "#d8c8a0", cx: SPAN.cx, cz: SPAN.cz,
    blocks: [[SPAN.bi0, SPAN.bj], [SPAN.bi0 + 1, SPAN.bj], [SPAN.bi1, SPAN.bj]],
  },
];

export const NEW_DISTRICT_NAMES: Record<NewDistrict, string> = {
  neon: "NEON TRENCH", rustharbor: "RUST HARBOR", glassdome: "GLASSDOME CITY", crystal: "CRYSTAL WOODS", ash: "ASH WASTES",
  echo: "ECHO CAVERN", mist: "MIST ISLES", ember: "EMBER MARSH", sunken: "SUNKEN SANCTUM", voidspire: "VOID SPIRE - DANGER!",
  citadel: "IRON CITADEL - DANGER!", archive: "FORGOTTEN ARCHIVE", frost: "FROST VAULT", zerog: "ZERO-G RIFT", foundry: "AUTOMATON FOUNDRY",
  gorge: "CRIMSON GORGE", market: "SHADOW MARKET", span: "FRONTIER SPAN",
};
export const NEW_DISTRICT_COLORS: Record<NewDistrict, string> = {
  neon: "#6a2aa8", rustharbor: "#8a4a2a", glassdome: "#8fd8f0", crystal: "#a070e0", ash: "#4a4a50", echo: "#2e5560", mist: "#a8c8d8",
  ember: "#7a2a10", sunken: "#2f9a8a", voidspire: "#2a1a4a", citadel: "#6a6a72", archive: "#9a6a2a", frost: "#bfe6f8", zerog: "#a05cf0",
  foundry: "#c0602a", gorge: "#b83a2a", market: "#6a2a7a", span: "#9a8a7a",
};

/* ----------------------------- water / swimming ----------------------------- */

export interface SwimZone { x0: number; x1: number; z0: number; z1: number; level: number }
export const SWIM: SwimZone[] = [
  { x0: ZN.rust.cx - U, x1: ZN.rust.cx + 4, z0: ZN.rust.cz - U, z1: ZN.rust.cz + U, level: 0.4 },
  { x0: ZN.mist.cx - U, x1: ZN.mist.cx + U, z0: ZN.mist.cz - U, z1: ZN.mist.cz + U, level: 0.45 },
  { x0: ZN.sunken.cx - U, x1: ZN.sunken.cx + U, z0: ZN.sunken.cz - U, z1: ZN.sunken.cz + U, level: 1.6 },
  { x0: SPAN.XM, x1: SPAN.XM2, z0: SPAN.cz - U, z1: SPAN.cz + U, level: 0.3 },
];
export function waterLevelAt(x: number, z: number) {
  for (const s of SWIM) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return s.level;
  return -1;
}

/** [dx, dz, w, d] island rectangles (relative to the Mist Isles centre) */
export const ISLANDS: [number, number, number, number][] = [
  [-22, -20, 22, 16], [10, -24, 12, 10], [26, -6, 14, 18], [-4, 2, 18, 14], [-26, 14, 10, 12], [8, 26, 16, 10], [27, 27, 9, 9],
];

/* ------------------------------ hot / mud / zero-g ------------------------------ */

export const FOUNDRY_MELT: [number, number, number, number][] = [[ZN.foundry.cx - 34, ZN.foundry.cx + 34, ZN.foundry.cz - 8, ZN.foundry.cz - 4]];
export function inMelt(x: number, z: number) {
  for (const [x0, x1, z0, z1] of FOUNDRY_MELT) if (x > x0 && x < x1 && z > z0 && z < z1) return true;
  return false;
}
export function inMud(x: number, z: number) {
  return Math.abs(x - ZN.ember.cx) < U && Math.abs(z - ZN.ember.cz) < U;
}
export function zeroGAt(x: number, z: number, y: number) {
  return Math.abs(x - ZN.zerog.cx) < U + 2 && Math.abs(z - ZN.zerog.cz) < U + 2 && y < 95;
}

/* ------------------------------- ember vents ------------------------------- */

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const EMBER_VENTS: { x: number; z: number; ph: number }[] = (() => {
  const r = lcg(77);
  const out: { x: number; z: number; ph: number }[] = [];
  let tries = 0;
  while (out.length < 14 && tries++ < 600) {
    const dx = (r() - 0.5) * 64,
      dz = (r() - 0.5) * 64;
    if (Math.abs(dx) < 4.8 && dz > -14) continue;
    if (Math.hypot(dx + 22, dz + 18) < 9) continue;
    if (out.some((o) => Math.hypot(o.x - ZN.ember.cx - dx, o.z - ZN.ember.cz - dz) < 8)) continue;
    out.push({ x: ZN.ember.cx + dx, z: ZN.ember.cz + dz, ph: r() * 6 });
  }
  return out;
})();

/* ---------------------------------- spire ---------------------------------- */

export const SP = { R: 11.8, T: 9.8, rise: 0.5, n: 21, faces: 9 };
export function spireFace(k: number) {
  const R = SP.R;
  const cs: [number, number][] = [[-R, R], [R, R], [R, -R], [-R, -R]];
  const f = k % 4;
  const a = cs[f],
    b = cs[(f + 1) % 4];
  return { sx: a[0], sz: a[1], ex: b[0], ez: b[1], dx: Math.sign(b[0] - a[0]), dz: Math.sign(b[1] - a[1]), h0: 0.5 + k * SP.n * SP.rise };
}
export const SPIRE_TOP = 0.5 + SP.faces * SP.n * SP.rise;

/* --------------------------------- gorge --------------------------------- */

export const gorgeX = (z: number) => ZN.gorge.cx + 9 * Math.sin((6 * Math.round((z - ZN.gorge.cz) / 6)) / 12); // constant per 6 m wall segment

/* --------------------------------- citadel --------------------------------- */

export const CIT = { levels: 40, rise: 0.55, s0: 37, ds: 0.575 };
export const citS = (i: number) => CIT.s0 - CIT.ds * i;
export const CIT_TOP = CIT.levels * CIT.rise;

/* ---------------------------- traps / enemies / boats ---------------------------- */

export interface TrapDef { kind: "laser" | "spike" | "flame" | "press"; zone: ZoneId | "span"; x: number; y: number; z: number; axis: 0 | 1; len: number; ph: number }
export const TRAPS: TrapDef[] = [];
for (let k = 1; k <= 8; k++) {
  const f = spireFace(k);
  const i = 10;
  const x = ZN.spire.cx + f.sx + f.dx * (1.9 + i),
    z = ZN.spire.cz + f.sz + f.dz * (1.9 + i);
  TRAPS.push({ kind: "laser", zone: "spire", x, y: f.h0 + (i + 1) * SP.rise + 0.95, z, axis: f.dx !== 0 ? 1 : 0, len: 2.6, ph: k * 0.9 });
}
for (const v of EMBER_VENTS) TRAPS.push({ kind: "flame", zone: "ember", x: v.x, y: 0, z: v.z, axis: 0, len: 0, ph: v.ph });
for (const dx of [-21, -7, 7, 21]) TRAPS.push({ kind: "press", zone: "foundry", x: ZN.foundry.cx + dx, y: 0.9, z: ZN.foundry.cz + 15, axis: 0, len: 0, ph: (dx + 21) / 14 * 0.8 });
for (const [dx, dz, ax, len] of [[0, 14, 0, 12], [0, -12, 0, 12], [22, -6, 1, 8]] as [number, number, 0 | 1, number][]) TRAPS.push({ kind: "laser", zone: "archive", x: ZN.archive.cx + dx, y: 1.0, z: ZN.archive.cz + dz, axis: ax, len, ph: dx * 0.2 + dz * 0.1 });
for (const [dx, dz] of [[-2.5, 20], [2.5, 26], [-2.5, 30], [0, 2]] as [number, number][]) TRAPS.push({ kind: "spike", zone: "frost", x: ZN.frost.cx + dx, y: 0, z: ZN.frost.cz + dz, axis: 0, len: 0, ph: dz * 0.3 });

export interface SentDef { kind: "guard" | "turret"; look: "void" | "citadel" | "robot" | "bandit"; zone: ZoneId; x: number; y: number; z: number; yaw: number }
export const SENTRIES: SentDef[] = [];
{
  const s = ZN.spire;
  for (let k = 1; k <= 7; k++) {
    const f = spireFace(k);
    SENTRIES.push({ kind: "guard", look: "void", zone: "spire", x: s.cx + f.ex, y: 0.5 + (k + 1) * 10.5, z: s.cz + f.ez, yaw: 0 });
  }
  SENTRIES.push({ kind: "guard", look: "void", zone: "spire", x: s.cx - 16, y: 0, z: s.cz + 22, yaw: 0 }, { kind: "guard", look: "void", zone: "spire", x: s.cx + 16, y: 0, z: s.cz + 22, yaw: 0 });
  SENTRIES.push({ kind: "guard", look: "void", zone: "spire", x: s.cx - 4, y: SPIRE_TOP, z: s.cz - 4, yaw: 0 }, { kind: "guard", look: "void", zone: "spire", x: s.cx + 4, y: SPIRE_TOP, z: s.cz + 4, yaw: 0 });
  const c = ZN.citadel;
  for (const [dx, dz] of [[-12, -12], [12, -12], [-12, 12], [12, 12]] as [number, number][]) SENTRIES.push({ kind: "turret", look: "citadel", zone: "citadel", x: c.cx + dx, y: CIT_TOP + 11, z: c.cz + dz, yaw: 0 });
  const s14 = citS(14) - 1.6,
    h14 = 15 * CIT.rise;
  for (const [dx, dz] of [[s14, 0], [-s14, 0], [0, s14], [0, -s14]] as [number, number][]) SENTRIES.push({ kind: "turret", look: "citadel", zone: "citadel", x: c.cx + dx, y: h14, z: c.cz + dz, yaw: 0 });
  for (const [dx, dz] of [[-6, -4], [6, -4], [-6, 5], [6, 5], [-3, 12], [3, 12]] as [number, number][]) SENTRIES.push({ kind: "guard", look: "citadel", zone: "citadel", x: c.cx + dx, y: CIT_TOP, z: c.cz + dz, yaw: 0 });
  const f = ZN.foundry;
  for (const [dx, dz] of [[-24, 21], [-8, 22], [10, 21], [26, 22], [0, -14]] as [number, number][]) SENTRIES.push({ kind: "guard", look: "robot", zone: "foundry", x: f.cx + dx, y: 0, z: f.cz + dz, yaw: 0 });
  const g = ZN.gorge;
  [-30, -18, -6, 6, 18, 30].forEach((z, i) => {
    const px = gorgeX(g.cz + z);
    const side = i % 2 ? 1 : -1;
    SENTRIES.push({ kind: "guard", look: "bandit", zone: "gorge", x: px + side * 5.6, y: i % 3 === 0 ? 24 : 12, z: g.cz + z, yaw: 0 });
  });
  for (const z of [-24, -4, 14, 28]) SENTRIES.push({ kind: "guard", look: "bandit", zone: "gorge", x: gorgeX(g.cz + z) + 2.5, y: 0, z: g.cz + z + 2, yaw: 0 });
}

export const BOATS: { zone: ZoneId | "span"; x: number; z: number; h: number; c: number }[] = [
  { zone: "mist", x: ZN.mist.cx - 6, z: ZN.mist.cz - 12, h: 1.2, c: 0xd9a521 },
  { zone: "mist", x: ZN.mist.cx + 16, z: ZN.mist.cz + 10, h: 3.9, c: 0xe8e8e8 },
  { zone: "mist", x: ZN.mist.cx - 16, z: ZN.mist.cz + 2, h: 0.4, c: 0x2c6e9a },
  { zone: "rust", x: ZN.rust.cx - 22, z: ZN.rust.cz - 28.5, h: 1.57, c: 0x8a3b1a },
  { zone: "rust", x: ZN.rust.cx - 22, z: ZN.rust.cz - 37 + 12, h: 1.57, c: 0x3a5a7a },
  { zone: "sunken", x: ZN.sunken.cx - 14, z: ZN.sunken.cz + 22, h: 0.6, c: 0xd9a521 },
  { zone: "sunken", x: ZN.sunken.cx + 24, z: ZN.sunken.cz + 8, h: 2.4, c: 0xe8e8e8 },
  { zone: "span", x: SPAN.cx, z: SPAN.cz + 10, h: 0, c: 0xc0302a },
];

/* ---------------------------------- ambience ---------------------------------- */

export interface Atmo {
  id: ZoneId;
  r0: number;
  r1: number;
  fog: [number, number, number];
  near: number;
  far: number;
  dark: number;
  light: [number, number, number];
  li: number;
  echo: number;
  fx: "none" | "smoke" | "sparkle" | "ash" | "spore" | "ember" | "snow" | "mote" | "spark" | "dust";
}
const A = (id: ZoneId, r0: number, r1: number, fog: [number, number, number], near: number, far: number, dark: number, light: [number, number, number], li: number, echo: number, fx: Atmo["fx"]): Atmo => ({ id, r0, r1, fog, near, far, dark, light, li, echo, fx });
export const ATMOS: Atmo[] = [
  A("neon", 50, 120, [0.12, 0.05, 0.2], 0.2, 0.45, 0.7, [1, 0.2, 0.8], 120, 0, "smoke"),
  A("rust", 55, 125, [0.45, 0.3, 0.2], 0.3, 0.6, 0.25, [1, 0.6, 0.3], 40, 0, "none"),
  A("dome", 50, 115, [0.8, 0.9, 1], 1, 1.4, 0, [1, 1, 1], 0, 0, "none"),
  A("crystal", 55, 120, [0.5, 0.4, 0.7], 0.3, 0.6, 0.35, [0.8, 0.5, 1], 110, 0, "sparkle"),
  A("ash", 70, 150, [0.3, 0.28, 0.27], 0.1, 0.4, 0.3, [1, 0.5, 0.25], 30, 0, "ash"),
  A("echo", 50, 110, [0.05, 0.1, 0.12], 0.1, 0.35, 0.85, [0.3, 0.9, 0.9], 90, 0.8, "spore"),
  A("mist", 55, 130, [0.85, 0.9, 0.92], 0.02, 0.24, 0.1, [1, 1, 1], 0, 0, "none"),
  A("ember", 55, 130, [0.35, 0.12, 0.05], 0.15, 0.5, 0.35, [1, 0.45, 0.1], 100, 0, "ember"),
  A("sunken", 55, 120, [0.25, 0.5, 0.5], 0.2, 0.55, 0.25, [0.4, 1, 0.9], 60, 0, "none"),
  A("spire", 60, 150, [0.15, 0.08, 0.25], 0.3, 0.7, 0.45, [0.7, 0.3, 1], 90, 0, "none"),
  A("citadel", 60, 140, [0.55, 0.6, 0.65], 0.5, 1, 0.1, [1, 1, 1], 0, 0, "none"),
  A("archive", 50, 100, [0.2, 0.14, 0.08], 0.15, 0.4, 0.75, [1, 0.7, 0.35], 100, 0.25, "none"),
  A("frost", 55, 120, [0.75, 0.88, 0.98], 0.2, 0.55, 0.2, [0.5, 0.8, 1], 60, 0.15, "snow"),
  A("zerog", 55, 120, [0.3, 0.12, 0.45], 0.25, 0.6, 0.35, [0.8, 0.3, 1], 110, 0, "mote"),
  A("foundry", 55, 125, [0.28, 0.14, 0.08], 0.25, 0.6, 0.3, [1, 0.5, 0.15], 90, 0, "spark"),
  A("gorge", 55, 120, [0.55, 0.22, 0.15], 0.3, 0.7, 0.15, [1, 0.4, 0.2], 30, 0, "dust"),
  A("market", 55, 115, [0.18, 0.08, 0.25], 0.2, 0.5, 0.55, [1, 0.55, 0.9], 90, 0, "none"),
];

export interface Emitter { zone: ZoneId; kind: "smoke" | "fire" | "spark"; x: number; y: number; z: number; rate: number; size: number }
export const EMITTERS: Emitter[] = [
  ...([[-30, -4], [30, -4], [-14, 28], [14, 28]] as [number, number][]).map(([dx, dz]) => ({ zone: "neon" as ZoneId, kind: "smoke" as const, x: ZN.neon.cx + dx, y: 2.4, z: ZN.neon.cz + dz, rate: 7, size: 1.4 })),
  ...([[-28, -26], [28, -26], [0, -31]] as [number, number][]).map(([dx, dz]) => ({ zone: "foundry" as ZoneId, kind: "smoke" as const, x: ZN.foundry.cx + dx, y: 31, z: ZN.foundry.cz + dz, rate: 8, size: 2.2 })),
  { zone: "ash", kind: "smoke", x: ZN.ash.cx + 22, y: 41, z: ZN.ash.cz - 22, rate: 10, size: 3 },
  { zone: "rust", kind: "fire", x: ZN.rust.cx + 16, y: 1.0, z: ZN.rust.cz - 6, rate: 10, size: 0.8 },
  { zone: "rust", kind: "smoke", x: ZN.rust.cx + 16, y: 1.4, z: ZN.rust.cz - 6, rate: 4, size: 1.1 },
];
