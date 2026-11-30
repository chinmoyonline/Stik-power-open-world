import { createHuman, type HumanModel, type HumanOpts } from "./human";

export type HeroId =
  | "gangster"
  | "spider"
  | "batman"
  | "flash"
  | "hulk"
  | "superman"
  | "ironman"
  | "shadow"
  | "glass"
  | "sound"
  | "mirror"
  | "shadowking"
  | "anaconda";

export const HERO_ORDER: HeroId[] = ["gangster", "spider", "batman", "flash", "hulk", "superman", "ironman", "shadow", "glass", "sound", "mirror", "shadowking", "anaconda"];

export type AttackKind = "gun" | "web" | "laser" | "lightning" | "repulsor" | "smash" | "batarang" | "bottle" | "darkbolt" | "shard" | "venom" | "sonic";
export type AltKind = "none" | "swing" | "slam" | "storm" | "missiles" | "clap" | "clone" | "shards" | "swallow" | "copy" | "army" | "snake";

export interface HeroDef {
  id: HeroId;
  name: string;
  tagline: string;
  price: number;
  accent: string;
  powers: string[];
  look: HumanOpts;
  scale: number;
  fat: number;
  fly: boolean;
  flySpeed: number;
  boost: number;
  flyStyle: "super" | "iron" | "none";
  speed: number;
  jump: number;
  dmgReduce: number;
  attack: AttackKind;
  attackName: string;
  rate: number;
  dmg: number;
  range: number;
  color: number;
  sound: string;
  alt: AltKind;
  altName: string;
  altCd: number;
  web: number;
  trail: [number, number, number] | null;
}

const base = {
  scale: 1,
  fat: 1,
  fly: false,
  flySpeed: 0,
  boost: 1,
  flyStyle: "none" as const,
  speed: 1,
  jump: 1,
  dmgReduce: 0,
  rate: 0.3,
  dmg: 0,
  range: 100,
  color: 0xffffff,
  sound: "pistol",
  alt: "none" as AltKind,
  altName: "-",
  altCd: 0,
  web: 0xffffff,
  trail: null,
};

export const HEROES: Record<HeroId, HeroDef> = {
  gangster: {
    ...base,
    id: "gangster",
    name: "Welcome Gangster",
    tagline: "Street boss with a full arsenal of guns.",
    price: 0,
    accent: "from-amber-400 to-orange-600",
    powers: ["Pistol • SMG • Shotgun • Rifle", "Steal any car, tank or helicopter", "Take the city"],
    look: { skin: 0xe0ac80, shirt: 0xd9d9d9, pants: 0x2a3550, hair: 0x2a1c12, shoes: 0x1a1a1a, jacket: true, glasses: true },
    attack: "gun",
    attackName: "FIRE",
  },
  spider: {
    ...base,
    id: "spider",
    name: "Makra",
    tagline: "Swings between buildings on a golden web line. (Free starter hero)",
    price: 0,
    accent: "from-yellow-300 to-zinc-900",
    powers: ["Jaal Dol – swing from house to house (hold)", "Jaal Gun stuns people & cars", "Super jump + fast runner"],
    look: { skin: 0xf2c200, shirt: 0xf2c200, pants: 0x151515, limb: 0xf2c200, hand: 0x151515, mask: 0xf2c200, lens: 0x151515, hair: 0, emblem: 0x151515, shoulders: 0x151515, shoes: 0x151515, belt: 0x151515 },
    jump: 1.5,
    speed: 1.25,
    attack: "web",
    attackName: "JAAL GUN",
    rate: 0.28,
    range: 70,
    color: 0xffe36b,
    alt: "swing",
    altName: "JAAL DOL",
    web: 0xffe36b,
    sound: "smg",
  },
  batman: {
    ...base,
    id: "batman",
    name: "Night Man",
    tagline: "Silent guardian of the night.",
    price: 15000,
    accent: "from-emerald-500 to-zinc-900",
    powers: ["Hook Run – grapple-swing across the city", "Shuriken throw", "Armored: 40% less damage"],
    look: { skin: 0x1f6b3a, shirt: 0x1f6b3a, pants: 0x111111, limb: 0x1f6b3a, hand: 0x111111, mask: 0x0d0d0d, lens: 0xffe14a, ears: "bat", hair: 0, cape: 0x0d0d0d, belt: 0xff8c1a, emblem: 0xff8c1a, emblem2: 0x0d0d0d, shoes: 0x111111 },
    jump: 1.25,
    speed: 1.1,
    dmgReduce: 0.4,
    attack: "batarang",
    attackName: "SHURIKEN",
    rate: 0.32,
    dmg: 34,
    range: 90,
    color: 0xc7ccd6,
    alt: "swing",
    altName: "HOOK RUN",
    web: 0x3a3a40,
    sound: "pistol",
  },
  flash: {
    ...base,
    id: "flash",
    name: "Speed Man",
    tagline: "Faster than anyone in town.",
    price: 20000,
    accent: "from-cyan-400 to-blue-600",
    powers: ["Super speed on foot", "Spark – rapid lightning bolts", "Bijli – storm strikes everything nearby"],
    look: { skin: 0x1ea7ff, shirt: 0x1ea7ff, pants: 0xf5f5f5, limb: 0x1ea7ff, hand: 0xf5f5f5, mask: 0x1ea7ff, lens: 0xffffff, ears: "wing", hair: 0, emblem: 0xffffff, emblem2: 0x1ea7ff, shoes: 0xf5f5f5, belt: 0xf5f5f5 },
    speed: 2.7,
    jump: 1.35,
    dmgReduce: 0.35,
    attack: "lightning",
    attackName: "SPARK",
    rate: 0.07,
    dmg: 16,
    range: 45,
    color: 0x7fe0ff,
    alt: "storm",
    altName: "BIJLI",
    altCd: 6,
    sound: "smg",
    trail: [0.35, 0.8, 1],
  },
  hulk: {
    ...base,
    id: "hulk",
    name: "Mota",
    tagline: "Big, round and unstoppable.",
    price: 25000,
    accent: "from-orange-400 to-blue-700",
    powers: ["Mega leap & ground-shaking landing", "Ghushi smashes cars and enemies", "Bhukamp earthquake shockwave"],
    look: { skin: 0xe8782a, shirt: 0xe8782a, pants: 0x2255cc, shin: 0xe8782a, hair: 0x2a1a0a, shoes: 0xe8782a, belt: 0x173a8a },
    scale: 1.3,
    fat: 1.38,
    speed: 1.35,
    jump: 2.3,
    dmgReduce: 0.8,
    attack: "smash",
    attackName: "GHUSHI",
    rate: 0.45,
    dmg: 130,
    range: 4,
    color: 0xcfc6a8,
    alt: "clap",
    altName: "BHUKAMP",
    altCd: 5,
    sound: "shotgun",
  },
  superman: {
    ...base,
    id: "superman",
    name: "Akash Man",
    tagline: "Master of the sky.",
    price: 35000,
    accent: "from-violet-500 to-amber-400",
    powers: ["Fly anywhere (tap UDAAN, push the stick fully = turbo)", "Eye Ray lasers", "Sky Crash shockwave • 90% damage resist"],
    look: { skin: 0xf1c8a5, shirt: 0x6a2bd1, pants: 0xf5f5f5, limb: 0x6a2bd1, hand: 0xf1c8a5, hair: 0x15110e, trunks: 0xf2a900, belt: 0xf2a900, emblem: 0xf2a900, emblem2: 0x6a2bd1, cape: 0xf2a900, shoes: 0x6a2bd1 },
    fly: true,
    flySpeed: 34,
    boost: 2.7,
    flyStyle: "super",
    speed: 1.4,
    jump: 1.6,
    dmgReduce: 0.9,
    attack: "laser",
    attackName: "EYE RAY",
    rate: 0.06,
    dmg: 11,
    range: 160,
    color: 0x57ff9a,
    alt: "slam",
    altName: "SKY CRASH",
    altCd: 4,
    sound: "smg",
    trail: [0.8, 0.6, 1],
  },
  ironman: {
    ...base,
    id: "ironman",
    name: "Loha Man",
    tagline: "Iron-clad armor with rockets.",
    price: 50000,
    accent: "from-slate-400 to-orange-500",
    powers: ["Jet flight (tap UDAAN, push fully = boost)", "Loha Beam blasts", "Agni Baan missiles • 60% damage resist"],
    look: { skin: 0x8b95a3, shirt: 0x8b95a3, pants: 0x2d3138, limb: 0x4a515c, hand: 0x1a1c20, shin: 0x4a515c, mask: 0xaab3c0, lens: 0xffa030, hair: 0, chest: 0xffa030, shoulders: 0x1a1c20, shoes: 0x1a1c20, belt: 0xffa030, trunks: 0x2d3138 },
    fly: true,
    flySpeed: 30,
    boost: 2.5,
    flyStyle: "iron",
    speed: 1.2,
    jump: 1.3,
    dmgReduce: 0.6,
    attack: "repulsor",
    attackName: "LOHA BEAM",
    rate: 0.2,
    dmg: 45,
    range: 150,
    color: 0xffa030,
    alt: "missiles",
    altName: "AGNI BAAN",
    altCd: 5,
    sound: "pistol",
    trail: [1, 0.6, 0.2],
  },

  /* ------------------------------ new heroes ------------------------------ */
  shadow: {
    ...base,
    id: "shadow",
    name: "Shadow",
    tagline: "Splits away from his own shadow.",
    price: 18000,
    accent: "from-slate-500 to-purple-900",
    powers: ["SPLIT – your shadow detaches and fights nearby people on its own", "Dark Bolt blasts", "Long black coat • 25% less damage"],
    look: { skin: 0xd9a98a, shirt: 0x6b6e74, hoodie: 0x6b6e74, coat: 0x0c0c10, coatLen: 0.52, sleeve: 0x0c0c10, pants: 0x1a1c1f, shin: 0x1a1c1f, hair: 0x15110e, shoes: 0x0d0d0f, belt: 0x2b2b30 },
    speed: 1.15,
    jump: 1.2,
    dmgReduce: 0.25,
    attack: "darkbolt",
    attackName: "DARK BOLT",
    rate: 0.22,
    dmg: 30,
    range: 120,
    color: 0x9b6bff,
    alt: "clone",
    altName: "SPLIT",
    altCd: 12,
    sound: "pistol",
  },
  glass: {
    ...base,
    id: "glass",
    name: "Glass Queen",
    tagline: "Elegant, barefoot and dangerous.",
    price: 22000,
    accent: "from-sky-200 to-indigo-400",
    powers: ["Throws glass bottles that shatter on impact", "SHARD STORM – a fan of 6 bottles", "Light and fast on bare feet"],
    look: { skin: 0xe8b896, shirt: 0xeef3ff, coat: 0xf2f6ff, coatLen: 0.3, sleeve: 0xeef3ff, pants: 0xf6f6fb, shin: 0xf6f6fb, hair: 0x1a1210, female: true, shoes: 0xe8b896, barefoot: true, belt: 0xc4ccd8 },
    speed: 1.2,
    jump: 1.15,
    attack: "bottle",
    attackName: "BOTTLE",
    rate: 0.55,
    dmg: 42,
    range: 70,
    color: 0xcfeee8,
    alt: "shards",
    altName: "SHARD STORM",
    altCd: 7,
    sound: "pistol",
  },
  sound: {
    ...base,
    id: "sound",
    name: "Sound Eater",
    tagline: "Swallows every noise, then lets it all out at once.",
    price: 28000,
    accent: "from-amber-600 to-stone-800",
    powers: ["SWALLOW – eats all sound around you and stores it", "RELEASE – the stored sound hits like an explosion", "Gunshots & blasts nearby charge it faster"],
    look: { skin: 0xc68642, shirt: 0x141416, coat: 0x6b4423, coatLen: 0, sleeve: 0x6b4423, pants: 0x2f5fa3, shin: 0x2f5fa3, torn: true, phones: 0x1a1a1d, hair: 0x1a1410, shoes: 0x3a2a1c },
    speed: 1.1,
    attack: "sonic",
    attackName: "RELEASE",
    rate: 0.7,
    dmg: 0,
    range: 60,
    color: 0xffd36b,
    alt: "swallow",
    altName: "SWALLOW",
    altCd: 0.6,
    sound: "shotgun",
  },
  mirror: {
    ...base,
    id: "mirror",
    name: "Mirror Man",
    tagline: "Becomes whoever he stands in front of.",
    price: 32000,
    accent: "from-zinc-200 to-cyan-400",
    powers: ["COPY – stand in front of anyone to become them: face, voice & powers", "While copied, soldiers & police stop attacking and your wanted level fades", "Mirror Shard blasts"],
    look: { skin: 0xcfd8e0, shirt: 0xc9d2dc, sleeve: 0xc9d2dc, limb: 0xc9d2dc, hand: 0x0b0b0e, pants: 0x0b0b0e, shin: 0x0b0b0e, mask: 0xdfe8f0, lens: 0xffffff, shards: true, hair: 0, shoes: 0x0b0b0e, belt: 0x8a949e },
    speed: 1.15,
    attack: "shard",
    attackName: "SHARD",
    rate: 0.16,
    dmg: 22,
    range: 110,
    color: 0xe8f4ff,
    alt: "copy",
    altName: "COPY",
    altCd: 2,
    sound: "smg",
  },
  shadowking: {
    ...base,
    id: "shadowking",
    name: "Shadow King",
    tagline: "Rules over every shadow – but only while the sun shines.",
    price: 45000,
    accent: "from-purple-600 to-yellow-500",
    powers: ["SHADOW ARMY – raises soldiers from people's shadows (daylight only)", "The army fights for 8 seconds, then vanishes", "Does NOT work at night • Royal Bolt"],
    look: { skin: 0xcfa183, shirt: 0x0b0b10, coat: 0x08080c, coatLen: 0.55, sleeve: 0x08080c, pants: 0x08080c, shin: 0x08080c, hair: 0x0a0a0a, belt: 0xd9a521, crown: 0x1c1033, trim: 0xd9a521, shoes: 0x050507 },
    speed: 1.1,
    dmgReduce: 0.3,
    attack: "darkbolt",
    attackName: "ROYAL BOLT",
    rate: 0.2,
    dmg: 34,
    range: 130,
    color: 0xb48cff,
    alt: "army",
    altName: "SHADOW ARMY",
    altCd: 20,
    sound: "pistol",
  },
  anaconda: {
    ...base,
    id: "anaconda",
    name: "Anaconda Boy",
    tagline: "Calls a monster from beneath the earth.",
    price: 40000,
    accent: "from-lime-500 to-emerald-900",
    powers: ["WHISTLE – touch the ground & whistle: a giant anaconda bursts out", "It bites everyone nearby for 7 seconds, then sinks away", "Venom spit • fang necklace"],
    look: { skin: 0xd1a07a, shirt: 0x2e7d32, jacket: true, scales: 0x1b5e20, sleeve: 0x2e7d32, pants: 0x0f0f12, shin: 0x0f0f12, hair: 0x0e1a0e, fangs: true, shoes: 0x1a1a1a, belt: 0x151515 },
    speed: 1.2,
    jump: 1.3,
    attack: "venom",
    attackName: "VENOM",
    rate: 0.2,
    dmg: 24,
    range: 90,
    color: 0x7dff3a,
    alt: "snake",
    altName: "WHISTLE",
    altCd: 14,
    sound: "smg",
  },
};

export function createHero(id: HeroId): HumanModel {
  const d = HEROES[id];
  const m = createHuman(d.look);
  m.style = d.flyStyle;
  if (d.scale !== 1 || d.fat !== 1) m.group.scale.set(d.scale * d.fat, d.scale, d.scale * d.fat);
  return m;
}
