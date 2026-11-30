export type Quality = "low" | "medium" | "high";

export interface QualityPreset {
  radius: number;
  pixelRatio: number;
  shadow: number;
  cars: number;
  peds: number;
  texSize: number;
  groundTex: number;
  antialias: boolean;
}

export const QUALITY_PRESETS: Record<Quality, QualityPreset> = {
  low: { radius: 2, pixelRatio: 1.0, shadow: 1024, cars: 9, peds: 12, texSize: 512, groundTex: 1024, antialias: false },
  medium: { radius: 3, pixelRatio: 1.25, shadow: 1024, cars: 14, peds: 18, texSize: 1024, groundTex: 2048, antialias: false },
  high: { radius: 3, pixelRatio: 2.0, shadow: 2048, cars: 18, peds: 24, texSize: 1024, groundTex: 3072, antialias: true },
};

export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  h: number;
  walk?: boolean;
  cb?: boolean;
}

export interface HudState {
  ready: boolean;
  health: number;
  armor: number;
  money: number;
  wanted: number;
  weaponName: string;
  weaponId: string;
  mag: number;
  reserve: number;
  reloading: boolean;
  inCar: boolean;
  speedKmh: number;
  carHealth: number;
  hour: number;
  minute: number;
  district: string;
  canEnter: boolean;
  dead: boolean;
  message: string;
  messageId: number;
  hit: number;
  paused: boolean;
  hero: string;
  heroName: string;
  attackName: string;
  altName: string;
  altReady: number;
  canFly: boolean;
  flying: boolean;
  swinging: boolean;
  vehicle: "" | "car" | "tank" | "heli";
  altText: string;
  waypointDist: number;
  subtitle: string;
  subId: number;
}

export const INITIAL_HUD: HudState = {
  ready: false,
  health: 100,
  armor: 0,
  money: 2500,
  wanted: 0,
  weaponName: "PISTOL",
  weaponId: "pistol",
  mag: 12,
  reserve: 60,
  reloading: false,
  inCar: false,
  speedKmh: 0,
  carHealth: 100,
  hour: 9,
  minute: 0,
  district: "NAWABGANJ CENTRAL",
  canEnter: false,
  dead: false,
  message: "",
  messageId: 0,
  hit: 0,
  paused: false,
  hero: "gangster",
  heroName: "",
  attackName: "FIRE",
  altName: "",
  altReady: 1,
  canFly: false,
  flying: false,
  swinging: false,
  vehicle: "",
  altText: "",
  waypointDist: -1,
  subtitle: "",
  subId: 0,
};
