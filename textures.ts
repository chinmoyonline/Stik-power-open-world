import * as THREE from "three";
import { mulberry32 } from "./util";

function mk(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function toTex(c: HTMLCanvasElement, aniso = 4, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  return t;
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, count: number, rnd: () => number, a0 = 0.03, a1 = 0.1, sz = 1.5) {
  for (let i = 0; i < count; i++) {
    const v = rnd() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${a0 + rnd() * (a1 - a0)})`;
    g.fillRect(rnd() * w, rnd() * h, sz, sz);
  }
}

/** One 100m x 100m tile centred on a 4-way intersection. */
export function makeGroundTexture(size: number, aniso: number) {
  const c = mk(size, size);
  const g = c.getContext("2d")!;
  const p = size / 100;
  const rnd = mulberry32(7);
  const X = (m: number) => (m + 50) * p;
  const R = (x0: number, z0: number, x1: number, z1: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(X(x0), X(z0), (x1 - x0) * p, (z1 - z0) * p);
  };
  R(-50, -50, 50, 50, "#75736d");
  R(-12, -50, 12, 50, "#b9b7af");
  R(-50, -12, 50, 12, "#b9b7af");
  R(-8, -50, 8, 50, "#232427");
  R(-50, -8, 50, 8, "#232427");

  // sidewalk slabs
  g.fillStyle = "rgba(80,78,72,0.45)";
  for (const sgn of [-1, 1]) {
    for (let t = -50; t < 50; t += 1.5) {
      if (Math.abs(t) < 12.2) continue;
      g.fillRect(X(sgn * 8), X(t), 4 * p * sgn, 0.05 * p + 0.6);
      g.fillRect(X(t), X(sgn * 8), 0.05 * p + 0.6, 4 * p * sgn);
    }
    g.fillRect(X(sgn * 10) - 0.5, 0, 1, size);
    g.fillRect(0, X(sgn * 10) - 0.5, size, 1);
  }
  speckle(g, size, size, (size * size) / 14, rnd, 0.03, 0.12, Math.max(1, p * 0.1));

  // curbs
  for (const sgn of [-1, 1]) {
    const a = sgn * 8;
    const b = sgn * 8.35;
    R(Math.min(a, b), -50, Math.max(a, b), -8, "#cfcdc6");
    R(Math.min(a, b), 8, Math.max(a, b), 50, "#cfcdc6");
    R(-50, Math.min(a, b), -8, Math.max(a, b), "#cfcdc6");
    R(8, Math.min(a, b), 50, Math.max(a, b), "#cfcdc6");
  }

  // tyre wear
  g.fillStyle = "rgba(0,0,0,0.16)";
  for (const lane of [-6, -2, 2, 6]) {
    for (const o of [-0.85, 0.85]) {
      g.fillRect(X(lane + o - 0.25), X(-50), 0.5 * p, 38 * p);
      g.fillRect(X(lane + o - 0.25), X(12), 0.5 * p, 38 * p);
      g.fillRect(X(-50), X(lane + o - 0.25), 38 * p, 0.5 * p);
      g.fillRect(X(12), X(lane + o - 0.25), 38 * p, 0.5 * p);
    }
  }

  const Y = "#e0b72a";
  const W = "#e9e9e4";
  // double yellow centre
  for (const o of [-0.2, 0.08]) {
    R(o, -50, o + 0.12, -12.4, Y);
    R(o, 12.4, o + 0.12, 50, Y);
    R(-50, o, -12.4, o + 0.12, Y);
    R(12.4, o, 50, o + 0.12, Y);
  }
  // lane dashes + edge lines
  for (const l of [-4, 4]) {
    for (let t = 14; t < 48; t += 8) {
      R(l - 0.075, t, l + 0.075, t + 3, W);
      R(l - 0.075, -t - 3, l + 0.075, -t, W);
      R(t, l - 0.075, t + 3, l + 0.075, W);
      R(-t - 3, l - 0.075, -t, l + 0.075, W);
    }
  }
  for (const e of [-7.6, 7.6]) {
    R(e - 0.07, -50, e + 0.07, -12.4, W);
    R(e - 0.07, 12.4, e + 0.07, 50, W);
    R(-50, e - 0.07, -12.4, e + 0.07, W);
    R(12.4, e - 0.07, 50, e + 0.07, W);
  }
  // crosswalks
  g.globalAlpha = 0.92;
  for (let t = -7.5; t < 7.5; t += 1.0) {
    R(t, 8.6, t + 0.5, 11.6, W);
    R(t, -11.6, t + 0.5, -8.6, W);
    R(8.6, t, 11.6, t + 0.5, W);
    R(-11.6, t, -8.6, t + 0.5, W);
  }
  g.globalAlpha = 1;
  // stop lines (right-hand traffic)
  R(-7.6, -12.9, -0.3, -12.3, W);
  R(0.3, 12.3, 7.6, 12.9, W);
  R(-12.9, 0.3, -12.3, 7.6, W);
  R(12.3, -7.6, 12.9, -0.3, W);
  // intersection grime
  g.fillStyle = "rgba(0,0,0,0.1)";
  g.beginPath();
  g.arc(X(0), X(0), 5.5 * p, 0, Math.PI * 2);
  g.fill();
  speckle(g, size, size, (size * size) / 30, rnd, 0.02, 0.07, Math.max(1, p * 0.12));
  return toTex(c, aniso);
}

const LIT = ["#ffd9a0", "#ffe9c0", "#ffcf8a", "#d9ecff", "#fff3d6", "#ffc680"];

/** 4 bays x 4 floors (16m x 14m) facade + emissive map */
export function makeFacade(kind: "glass" | "brick" | "concrete" | "stucco", size: number, aniso: number) {
  const map = mk(size, size);
  const em = mk(size, size);
  const g = map.getContext("2d")!;
  const e = em.getContext("2d")!;
  e.fillStyle = "#000";
  e.fillRect(0, 0, size, size);
  const B = size / 4;
  const rnd = mulberry32(kind.length * 977 + size);
  const lit = (x: number, y: number, w: number, h: number, chance: number) => {
    if (rnd() < chance) {
      e.globalAlpha = 0.55 + rnd() * 0.45;
      e.fillStyle = LIT[Math.floor(rnd() * LIT.length)];
      e.fillRect(x, y, w, h);
      e.globalAlpha = 1;
    }
  };

  if (kind === "glass") {
    g.fillStyle = "#31414f";
    g.fillRect(0, 0, size, size);
    for (let f = 0; f < 4; f++)
      for (let b = 0; b < 4; b++) {
        const x = b * B,
          y = f * B;
        const k = rnd();
        const grad = g.createLinearGradient(x, y, x + B, y + B * 0.8);
        grad.addColorStop(0, `rgb(${(95 + k * 35) | 0},${(140 + k * 30) | 0},${(172 + k * 30) | 0})`);
        grad.addColorStop(1, `rgb(${(30 + k * 20) | 0},${(66 + k * 20) | 0},${(98 + k * 20) | 0})`);
        g.fillStyle = grad;
        g.fillRect(x + 1, y + 1, B - 2, B * 0.78 - 1);
        g.fillStyle = "#222b33";
        g.fillRect(x, y + B * 0.78, B, B * 0.22);
        g.fillStyle = "#8b939a";
        g.fillRect(x, y + B * 0.78, B, Math.max(2, B * 0.02));
        g.fillStyle = "#b4bbc2";
        g.fillRect(x, y, Math.max(2, B * 0.02), B);
        lit(x + 3, y + 3, B - 6, B * 0.74, 0.24);
      }
  } else if (kind === "brick") {
    g.fillStyle = "#b9b2a6";
    g.fillRect(0, 0, size, size);
    const rowH = B / 12;
    const bw = B / 5.5;
    for (let r = 0; r * rowH < size; r++) {
      const off = (r % 2) * bw * 0.5;
      for (let x = -bw; x < size; x += bw) {
        g.fillStyle = `rgb(${(148 + rnd() * 38) | 0},${(66 + rnd() * 22) | 0},${(50 + rnd() * 18) | 0})`;
        g.fillRect(x + off + 1, r * rowH + 1, bw - 2, rowH - 2);
      }
    }
    for (let f = 0; f < 4; f++)
      for (let b = 0; b < 4; b++) {
        const wx = b * B + B * 0.2,
          wy = f * B + B * 0.16,
          ww = B * 0.6,
          wh = B * 0.62;
        g.fillStyle = "#dcd6c8";
        g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
        const grad = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
        grad.addColorStop(0, "#5d7088");
        grad.addColorStop(1, "#1d2733");
        g.fillStyle = grad;
        g.fillRect(wx, wy, ww, wh);
        g.fillStyle = "#e6e0d2";
        g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
        g.fillRect(wx, wy + wh * 0.4, ww, 4);
        g.fillStyle = "#cdc7b8";
        g.fillRect(wx - 9, wy + wh + 4, ww + 18, 7);
        lit(wx + 2, wy + 2, ww - 4, wh - 4, 0.3);
      }
  } else if (kind === "concrete") {
    g.fillStyle = "#bdbbb4";
    g.fillRect(0, 0, size, size);
    speckle(g, size, size, size * 40, rnd, 0.03, 0.09, 2);
    for (let f = 0; f < 4; f++) {
      const y = f * B;
      g.fillStyle = "#d4d2cb";
      g.fillRect(0, y, size, B * 0.1);
      g.fillStyle = "#99978f";
      g.fillRect(0, y + B * 0.1, size, 2);
      const grad = g.createLinearGradient(0, y, size, y + B);
      grad.addColorStop(0, "#556b80");
      grad.addColorStop(0.5, "#2c3947");
      grad.addColorStop(1, "#465b70");
      g.fillStyle = grad;
      g.fillRect(B * 0.04, y + B * 0.22, size - B * 0.08, B * 0.52);
      g.fillStyle = "#c7c5be";
      for (let m = 0; m <= 8; m++) g.fillRect((m * B) / 2 - 2, y + B * 0.22, 4, B * 0.52);
      for (let m = 0; m < 8; m++) lit((m * B) / 2 + 3, y + B * 0.24, B / 2 - 6, B * 0.48, 0.22);
    }
  } else {
    g.fillStyle = "#e3d9c3";
    g.fillRect(0, 0, size, size);
    speckle(g, size, size, size * 30, rnd, 0.03, 0.08, 2);
    const shutters = ["#4f6f8f", "#6d8b5e", "#8a4b3d", "#3e4d63"];
    for (let f = 0; f < 4; f++)
      for (let b = 0; b < 4; b++) {
        const wx = b * B + B * 0.3,
          wy = f * B + B * 0.2,
          ww = B * 0.4,
          wh = B * 0.52;
        const sc = shutters[(b + f) % shutters.length];
        g.fillStyle = sc;
        g.fillRect(wx - B * 0.14, wy, B * 0.12, wh);
        g.fillRect(wx + ww + B * 0.02, wy, B * 0.12, wh);
        g.fillStyle = "#f5f1e6";
        g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
        const grad = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
        grad.addColorStop(0, "#6f869d");
        grad.addColorStop(1, "#27323f");
        g.fillStyle = grad;
        g.fillRect(wx, wy, ww, wh);
        g.fillStyle = "#f5f1e6";
        g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
        g.fillRect(wx, wy + wh / 2 - 2, ww, 4);
        g.fillStyle = "#b9b09c";
        g.fillRect(wx - 6, wy + wh + 3, ww + 12, 6);
        lit(wx + 2, wy + 2, ww - 4, wh - 4, 0.28);
      }
  }
  // grime gradient (darker toward the bottom of each tile)
  const gr = g.createLinearGradient(0, 0, 0, size);
  gr.addColorStop(0, "rgba(255,255,255,0.03)");
  gr.addColorStop(1, "rgba(0,0,0,0.12)");
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return { map: toTex(map, aniso), emissive: toTex(em, aniso) };
}

/** Storefront base: 16m x 4.5m */
export function makeStoreTexture(size: number, aniso: number) {
  const w = size;
  const h = Math.round((size * 4.5) / 16);
  const map = mk(w, h);
  const em = mk(w, h);
  const g = map.getContext("2d")!;
  const e = em.getContext("2d")!;
  e.fillStyle = "#000";
  e.fillRect(0, 0, w, h);
  const rnd = mulberry32(4242);
  const bw = w / 4;
  const walls = ["#8d8478", "#6e7683", "#9a8f7c", "#5f6b62", "#a08a7a"];
  const signs = ["#e83a3a", "#2f7de1", "#f2b01e", "#25b36b", "#c038d6", "#ff7a2a", "#12b5c9"];
  for (let i = 0; i < 4; i++) {
    const x = i * bw;
    g.fillStyle = walls[Math.floor(rnd() * walls.length)];
    g.fillRect(x, 0, bw, h);
    const sc = signs[Math.floor(rnd() * signs.length)];
    g.fillStyle = "#1b1d21";
    g.fillRect(x + bw * 0.06, h * 0.03, bw * 0.88, h * 0.22);
    g.fillStyle = sc;
    g.fillRect(x + bw * 0.08, h * 0.05, bw * 0.84, h * 0.18);
    g.fillStyle = "rgba(255,255,255,0.85)";
    for (let k = 0; k < 6; k++) g.fillRect(x + bw * (0.14 + k * 0.12), h * 0.09, bw * 0.08, h * 0.1);
    e.fillStyle = sc;
    e.globalAlpha = 0.9;
    e.fillRect(x + bw * 0.08, h * 0.05, bw * 0.84, h * 0.18);
    e.globalAlpha = 1;
    const aw = signs[Math.floor(rnd() * signs.length)];
    for (let s = 0; s < 8; s++) {
      g.fillStyle = s % 2 ? "#f1ede4" : aw;
      g.fillRect(x + bw * 0.04 + (s * bw * 0.92) / 8, h * 0.28, (bw * 0.92) / 8, h * 0.1);
    }
    const grad = g.createLinearGradient(0, h * 0.4, 0, h * 0.92);
    grad.addColorStop(0, "#4e6478");
    grad.addColorStop(1, "#1a232c");
    g.fillStyle = grad;
    g.fillRect(x + bw * 0.08, h * 0.41, bw * 0.58, h * 0.5);
    g.fillStyle = "#cfcbc0";
    g.fillRect(x + bw * 0.08 + bw * 0.29 - 2, h * 0.41, 4, h * 0.5);
    const eg = e.createLinearGradient(0, h * 0.4, 0, h * 0.92);
    eg.addColorStop(0, "#ffe2a8");
    eg.addColorStop(1, "#b07a38");
    e.fillStyle = eg;
    e.globalAlpha = 0.7;
    e.fillRect(x + bw * 0.1, h * 0.43, bw * 0.54, h * 0.46);
    e.globalAlpha = 1;
    g.fillStyle = "#24282e";
    g.fillRect(x + bw * 0.72, h * 0.41, bw * 0.2, h * 0.59);
    e.fillStyle = "#6a5a40";
    e.fillRect(x + bw * 0.74, h * 0.44, bw * 0.16, h * 0.3);
    g.fillStyle = "#3a3a3a";
    g.fillRect(x, h * 0.93, bw, h * 0.07);
  }
  return { map: toTex(map, aniso), emissive: toTex(em, aniso) };
}

export function makeGlowTexture() {
  const c = mk(128, 128);
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.2, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.15)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeCloudTexture() {
  const c = mk(256, 128);
  const g = c.getContext("2d")!;
  const rnd = mulberry32(99);
  for (let i = 0; i < 18; i++) {
    const x = 50 + rnd() * 156;
    const y = 50 + rnd() * 30;
    const r = 18 + rnd() * 28;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.45)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeGrassTexture(aniso: number) {
  const c = mk(256, 256);
  const g = c.getContext("2d")!;
  const rnd = mulberry32(5);
  g.fillStyle = "#4d7a33";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const k = rnd();
    g.fillStyle = `rgba(${(50 + k * 50) | 0},${(95 + k * 60) | 0},${(30 + k * 30) | 0},0.5)`;
    g.fillRect(rnd() * 256, rnd() * 256, 2, 3);
  }
  for (let i = 0; i < 400; i++) {
    g.fillStyle = "rgba(110,90,50,0.15)";
    g.fillRect(rnd() * 256, rnd() * 256, 5, 4);
  }
  return toTex(c, aniso);
}

/** Ballast + sleepers tile: 2.5 m (x) by 4.4 m (z). */
export function makeRailTexture(aniso: number) {
  const c = mk(128, 224);
  const g = c.getContext("2d")!;
  const rnd = mulberry32(21);
  g.fillStyle = "#77736b";
  g.fillRect(0, 0, 128, 224);
  speckle(g, 128, 224, 5200, rnd, 0.12, 0.4, 2);
  for (let i = 0; i < 4; i++) {
    const x = i * 32 + 9;
    g.fillStyle = "#4a3a2b";
    g.fillRect(x, 45, 14, 134);
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.fillRect(x + 10, 45, 4, 134);
    speckle(g, 128, 224, 0, rnd);
  }
  return toTex(c, aniso);
}

const BOARDS = {
  fair: { t: "WELCOME FUNFAIR", s: "RIDES  •  GAMES  •  FUN FOR ALL", c1: "#ff2f8a", c2: "#ffb000", bd: "#ffffff", tc: "#fff6a8", sc: "#ffffff" },
  water: { t: "SPLASH WATER PARK", s: "SLIDES  •  WAVE POOL  •  KIDS ZONE", c1: "#0a8fd8", c2: "#18d6c8", bd: "#ffffff", tc: "#ffffff", sc: "#e8fbff" },
  port: { t: "SUNSET PORT", s: "CARGO  •  SHIPS  •  HARBOR", c1: "#ff7a2a", c2: "#7a1f5c", bd: "#ffe0a0", tc: "#fff3d0", sc: "#ffe0b0" },
  temple: { t: "TEMPLE HILL", s: "CLIMB THE STEPS", c1: "#a8541a", c2: "#5a2a0c", bd: "#ffd24a", tc: "#ffe9a0", sc: "#ffe0b0" },
  haunted: { t: "HAUNTED HOUSE", s: "ENTER IF YOU DARE • TRAPS INSIDE", c1: "#1b0f26", c2: "#0a1a10", bd: "#7dff6a", tc: "#9dff7a", sc: "#c8a8ff" },
  neon: { t: "NEON TRENCH", s: "NOODLES  •  SHOPS  •  OPEN 24H", c1: "#14031f", c2: "#05102a", bd: "#ff2fb8", tc: "#8ff3ff", sc: "#ff9ae6" },
  rustharbor: { t: "RUST HARBOR", s: "ABANDONED DOCKS  •  NO ENTRY AFTER DARK", c1: "#5a2e14", c2: "#2a1a10", bd: "#e0903a", tc: "#ffd2a0", sc: "#e8b27a" },
  glassdome: { t: "GLASSDOME CITY", s: "CLEAN AIR  •  CLEAN ENERGY", c1: "#bfe8ff", c2: "#e8f8ff", bd: "#3aa0d8", tc: "#0b3a5a", sc: "#1b5a80" },
  crystal: { t: "CRYSTAL WOODS", s: "THE FOREST OF LIGHT", c1: "#3a1a6a", c2: "#12304a", bd: "#c58bff", tc: "#ffffff", sc: "#e0c8ff" },
  ash: { t: "ASH WASTES", s: "BEWARE THE DUST", c1: "#2a2a2e", c2: "#141416", bd: "#aaaaaa", tc: "#e8e8e8", sc: "#bdbdbd" },
  echo: { t: "ECHO CAVERN", s: "Echo... echo... echo...", c1: "#0e3a44", c2: "#05181e", bd: "#35c9c0", tc: "#bffcf4", sc: "#7ae0d8" },
  mist: { t: "MIST ISLES", s: "TAKE A BOAT  •  OR SWIM", c1: "#9fb8c4", c2: "#e8f0f4", bd: "#ffffff", tc: "#103040", sc: "#2a5060" },
  ember: { t: "EMBER MARSH", s: "FLAMES BURST WITHOUT WARNING", c1: "#4a1406", c2: "#1a0804", bd: "#ff7a2a", tc: "#ffd27a", sc: "#ffa060" },
  sunken: { t: "SUNKEN SANCTUM", s: "SWIM  •  CLIMB  •  EXPLORE", c1: "#0e4a4a", c2: "#06242a", bd: "#3fd0b8", tc: "#d8fff4", sc: "#8ae8d8" },
  voidspire: { t: "VOID SPIRE", s: "CLIMB IF YOU DARE", c1: "#1a0a30", c2: "#050010", bd: "#8a4bff", tc: "#d8b8ff", sc: "#b08aff" },
  citadel: { t: "IRON CITADEL", s: "RESTRICTED - CANNONS ACTIVE", c1: "#3a424a", c2: "#1a1e22", bd: "#c8d0d8", tc: "#f0f4f8", sc: "#c0c8d0" },
  archive: { t: "FORGOTTEN ARCHIVE", s: "SILENCE  •  SECRETS  •  MACHINES", c1: "#5a3a14", c2: "#241408", bd: "#d9a24a", tc: "#ffe0a0", sc: "#e8c080" },
  frost: { t: "FROST VAULT", s: "ANCIENT BUNKER UNDER THE ICE", c1: "#1a4a6a", c2: "#0a1a2a", bd: "#a8e4ff", tc: "#ffffff", sc: "#c8f0ff" },
  zerog: { t: "ZERO-G RIFT", s: "WARNING: GRAVITY FAILURE", c1: "#2a0a4a", c2: "#0a0518", bd: "#b36bff", tc: "#f0d8ff", sc: "#d0a8ff" },
  foundry: { t: "AUTOMATON FOUNDRY", s: "ROBOTS IN PRODUCTION", c1: "#5a2a0a", c2: "#201008", bd: "#ff8a30", tc: "#ffe0b0", sc: "#ffb070" },
  gorge: { t: "CRIMSON GORGE", s: "AMBUSH PASS - STAY ALERT", c1: "#7a2a1a", c2: "#2a0e08", bd: "#e8452e", tc: "#ffe0d0", sc: "#ffb0a0" },
  market: { t: "SHADOW MARKET", s: "OPEN AT NIGHT  •  TUNNELS ALWAYS OPEN", c1: "#2a0a3a", c2: "#0e0418", bd: "#c04ad8", tc: "#f0c8ff", sc: "#d898f0" },
  span: { t: "FRONTIER SPAN", s: "THE GREAT BRIDGE", c1: "#6a5a3a", c2: "#2a2418", bd: "#e8d8a8", tc: "#fff4d0", sc: "#e8dcb0" },
  himalaya: { t: "HIMALAYAS", s: "BASE CAMP  •  HIGHEST PEAKS", c1: "#2a4a7a", c2: "#bcd8f0", bd: "#ffffff", tc: "#ffffff", sc: "#eaf4ff" },
};
type BoardKind = keyof typeof BOARDS;
export type SignKind = "chinmoy" | "station" | "army" | "club" | BoardKind;

export function makeSignTexture(kind: SignKind) {
  const big = kind === "chinmoy" || kind === "club";
  const W = big ? 2048 : 1024;
  const Hh = kind === "club" ? 512 : big ? 560 : 256;
  const map = mk(W, Hh);
  const em = mk(W, Hh);
  const g = map.getContext("2d")!;
  const e = em.getContext("2d")!;
  e.fillStyle = "#000";
  e.fillRect(0, 0, W, Hh);
  const F = '"Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';
  const fit = (c: CanvasRenderingContext2D, text: string, weight: string, maxW: number, start: number) => {
    c.font = `${weight} ${start}px ${F}`;
    const w = c.measureText(text).width;
    const s = w > maxW ? (start * maxW) / w : start;
    c.font = `${weight} ${Math.floor(s)}px ${F}`;
    return Math.floor(s);
  };
  if (kind === "chinmoy") {
    const bg = g.createLinearGradient(0, 0, 0, Hh);
    bg.addColorStop(0, "#8a1022");
    bg.addColorStop(1, "#2a050b");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, Hh);
    for (const c of [g, e]) {
      c.strokeStyle = "#ffd24a";
      c.lineWidth = 14;
      c.strokeRect(24, 24, W - 48, Hh - 48);
      c.lineWidth = 4;
      c.strokeRect(52, 52, W - 104, Hh - 104);
    }
    const pairs: [CanvasRenderingContext2D, boolean][] = [
      [g, false],
      [e, true],
    ];
    for (const [c, isEm] of pairs) {
      c.textAlign = "center";
      c.textBaseline = "middle";
      fit(c, "CHINMOY", "900", W * 0.86, 400);
      c.shadowColor = isEm ? "#ffb000" : "rgba(0,0,0,0.75)";
      c.shadowBlur = isEm ? 30 : 18;
      c.shadowOffsetY = isEm ? 0 : 10;
      const grad = c.createLinearGradient(0, Hh * 0.15, 0, Hh * 0.75);
      grad.addColorStop(0, "#fff6c8");
      grad.addColorStop(0.5, "#ffd24a");
      grad.addColorStop(1, "#d68a10");
      c.fillStyle = isEm ? "#ffe9a0" : grad;
      c.fillText("CHINMOY", W / 2, Hh * 0.44);
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;
      fit(c, "OFFICIAL  HOUSE", "700", W * 0.5, 84);
      c.fillStyle = isEm ? "#ffffff" : "#ffeaa8";
      c.fillText("OFFICIAL  HOUSE", W / 2, Hh * 0.84);
    }
  } else if (kind === "station") {
    g.fillStyle = "#0a3a86";
    g.fillRect(0, 0, W, Hh);
    for (const c of [g, e]) {
      c.strokeStyle = "#ffffff";
      c.lineWidth = 10;
      c.strokeRect(12, 12, W - 24, Hh - 24);
    }
    const pairs: [CanvasRenderingContext2D, boolean][] = [
      [g, false],
      [e, true],
    ];
    for (const [c] of pairs) {
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#ffffff";
      fit(c, "WELCOME JN", "900", W * 0.88, 150);
      c.fillText("WELCOME JN", W / 2, Hh * 0.42);
      fit(c, "RAILWAY STATION", "700", W * 0.6, 56);
      c.fillText("RAILWAY STATION", W / 2, Hh * 0.8);
    }
  } else if (kind === "club") {
    const bg = g.createLinearGradient(0, 0, W, Hh);
    bg.addColorStop(0, "#14041f");
    bg.addColorStop(0.5, "#2a0640");
    bg.addColorStop(1, "#06142a");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, Hh);
    e.fillStyle = "#0a0212";
    e.fillRect(0, 0, W, Hh);
    const pairs: [CanvasRenderingContext2D, boolean][] = [
      [g, false],
      [e, true],
    ];
    for (const [c, isEm] of pairs) {
      c.lineWidth = 12;
      c.strokeStyle = "#35e6ff";
      c.shadowColor = "#35e6ff";
      c.shadowBlur = isEm ? 40 : 22;
      c.strokeRect(22, 22, W - 44, Hh - 44);
      c.strokeStyle = "#ff2fb8";
      c.shadowColor = "#ff2fb8";
      c.lineWidth = 6;
      c.strokeRect(50, 50, W - 100, Hh - 100);
      c.textAlign = "center";
      c.textBaseline = "middle";
      fit(c, "DISCO CLUB", "900", W * 0.8, 290);
      c.shadowColor = "#ff2fb8";
      c.shadowBlur = isEm ? 55 : 30;
      c.fillStyle = "#ff7ad9";
      c.fillText("DISCO CLUB", W / 2, Hh * 0.42);
      c.lineWidth = 5;
      c.strokeStyle = "#ffffff";
      c.strokeText("DISCO CLUB", W / 2, Hh * 0.42);
      fit(c, "WELCOME  •  DANCE ALL NIGHT", "700", W * 0.62, 64);
      c.shadowColor = "#35e6ff";
      c.shadowBlur = isEm ? 30 : 16;
      c.fillStyle = "#9ff3ff";
      c.fillText("WELCOME  •  DANCE ALL NIGHT", W / 2, Hh * 0.82);
      c.shadowBlur = 0;
    }
  } else if (kind in BOARDS) {
    const cfg = BOARDS[kind as BoardKind];
    const bg = g.createLinearGradient(0, 0, W, Hh);
    bg.addColorStop(0, cfg.c1);
    bg.addColorStop(1, cfg.c2);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, Hh);
    e.fillStyle = "#000";
    e.fillRect(0, 0, W, Hh);
    const pairs: [CanvasRenderingContext2D, boolean][] = [
      [g, false],
      [e, true],
    ];
    for (const [c, isEm] of pairs) {
      c.strokeStyle = cfg.bd;
      c.lineWidth = 10;
      c.strokeRect(14, 14, W - 28, Hh - 28);
      c.textAlign = "center";
      c.textBaseline = "middle";
      fit(c, cfg.t, "900", W * 0.86, 150);
      c.shadowColor = isEm ? cfg.tc : "rgba(0,0,0,0.7)";
      c.shadowBlur = isEm ? 24 : 10;
      c.fillStyle = cfg.tc;
      c.fillText(cfg.t, W / 2, Hh * 0.4);
      c.shadowBlur = 0;
      fit(c, cfg.s, "700", W * 0.84, 46);
      c.fillStyle = cfg.sc;
      c.fillText(cfg.s, W / 2, Hh * 0.77);
    }
  } else {
    g.fillStyle = "#f2c200";
    g.fillRect(0, 0, W, Hh);
    g.fillStyle = "#151515";
    for (let x = -Hh; x < W + Hh; x += 70) {
      g.beginPath();
      g.moveTo(x, Hh);
      g.lineTo(x + 30, Hh);
      g.lineTo(x + 30 + 40, 0);
      g.lineTo(x + 40, 0);
      g.fill();
    }
    g.fillStyle = "#f2c200";
    g.fillRect(70, 50, W - 140, Hh - 100);
    e.fillStyle = "#3a2c00";
    e.fillRect(70, 50, W - 140, Hh - 100);
    const pairs: [CanvasRenderingContext2D, boolean][] = [
      [g, false],
      [e, true],
    ];
    for (const [c, isEm] of pairs) {
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = isEm ? "#ffcc00" : "#151515";
      fit(c, "ARMY BASE", "900", W * 0.7, 120);
      c.fillText("ARMY BASE", W / 2, Hh * 0.38);
      fit(c, "KEEP OUT - LASER DEFENSE ACTIVE", "700", W * 0.74, 40);
      c.fillText("KEEP OUT - LASER DEFENSE ACTIVE", W / 2, Hh * 0.7);
    }
  }
  return { map: toTex(map, 4), emissive: toTex(em, 4) };
}
