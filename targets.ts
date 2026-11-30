import type { Game } from "./Game";

/** Anything the player can shoot that is not a pedestrian or a car (soldiers, tanks, helicopters, animals). */
export interface Target {
  type: "soldier" | "tank" | "heli" | "dog" | "bear" | "dragon" | "ghost" | "sentinel";
  x: number;
  y: number; // base height
  z: number;
  alive: boolean;
  shape: "cyl" | "box" | "sph";
  r: number; // cylinder/sphere radius, box half width
  hl: number; // box half length
  h: number; // height
  heading: number;
  piloted?: boolean;
  hurt(game: Game, dmg: number, byPlayer: boolean, head: boolean, dx: number, dz: number): void;
}

/** Ray vs target. Returns distance or -1. */
export function rayTarget(t: Target, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number): number {
  if (t.shape === "cyl") {
    const rx = ox - t.x,
      rz = oz - t.z;
    const a = dx * dx + dz * dz;
    if (a < 1e-8) return -1;
    const b = 2 * (rx * dx + rz * dz);
    const c = rx * rx + rz * rz - t.r * t.r;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return -1;
    const s = Math.sqrt(disc);
    const tt = (-b - s) / (2 * a);
    if (tt < 0 || tt >= maxT) return -1;
    const y = oy + dy * tt;
    if (y < t.y || y > t.y + t.h) return -1;
    return tt;
  }
  if (t.shape === "sph") {
    const rx = ox - t.x,
      ry = oy - (t.y + t.h / 2),
      rz = oz - t.z;
    const b = rx * dx + ry * dy + rz * dz;
    const c = rx * rx + ry * ry + rz * rz - t.r * t.r;
    const disc = b * b - c;
    if (disc < 0) return -1;
    const tt = -b - Math.sqrt(disc);
    if (tt < 0 || tt >= maxT) return -1;
    return tt;
  }
  const fx = Math.sin(t.heading),
    fz = Math.cos(t.heading);
  const lx = fz,
    lz = -fx;
  const rx = ox - t.x,
    rz = oz - t.z;
  const o = [rx * lx + rz * lz, oy - t.y, rx * fx + rz * fz];
  const d = [dx * lx + dz * lz, dy, dx * fx + dz * fz];
  const lo = [-t.r, 0, -t.hl];
  const hi = [t.r, t.h, t.hl];
  let tmin = 0,
    tmax = maxT;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < lo[i] || o[i] > hi[i]) return -1;
    } else {
      let t1 = (lo[i] - o[i]) / d[i],
        t2 = (hi[i] - o[i]) / d[i];
      if (t1 > t2) {
        const x = t1;
        t1 = t2;
        t2 = x;
      }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return -1;
    }
  }
  return tmin > 0 ? tmin : -1;
}
