import { HERO_ORDER, type HeroId } from "./heroes";

export interface Settings {
  npcTalk: boolean; // people talking on/off
  playerVoice: boolean; // the player's own voice on/off
  sens: number; // look sensitivity 0.4 .. 2.0
  sfx: number; // sound-effect volume 0 .. 1
  music: number; // background music volume 0 .. 1
}

export interface Save {
  coins: number;
  owned: HeroId[];
  selected: HeroId;
  settings: Settings;
  ver: number;
}

const KEY = "mgc_save_v1";
export const DEFAULT_SETTINGS: Settings = { npcTalk: false, playerVoice: true, sens: 1, sfx: 0.8, music: 0.6 };
const SAVE_VER = 3;
const DEFAULT: Save = { coins: 5000, owned: ["gangster", "spider"], selected: "gangster", settings: DEFAULT_SETTINGS, ver: SAVE_VER };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function normSettings(raw: Partial<Settings> | undefined): Settings {
  const r = { ...DEFAULT_SETTINGS, ...(raw ?? {}) };
  return {
    npcTalk: !!r.npcTalk,
    playerVoice: !!r.playerVoice,
    sens: clamp(Number(r.sens) || 1, 0.4, 2),
    sfx: clamp(Number(r.sfx) || 0, 0, 1),
    music: clamp(Number(r.music) || 0, 0, 1),
  };
}

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, owned: [...DEFAULT.owned], settings: { ...DEFAULT_SETTINGS } };
    const s = JSON.parse(raw) as Partial<Save>;
    const owned = (s.owned ?? DEFAULT.owned).filter((x): x is HeroId => HERO_ORDER.includes(x as HeroId));
    for (const f of DEFAULT.owned) if (!owned.includes(f)) owned.push(f);
    const selected = owned.includes(s.selected as HeroId) ? (s.selected as HeroId) : "gangster";
    return {
      coins: Math.max(0, Math.floor(s.coins ?? DEFAULT.coins)),
      owned,
      selected,
      settings: s.ver === SAVE_VER ? normSettings(s.settings) : { ...normSettings(s.settings), npcTalk: false }, // people talking starts switched off
      ver: SAVE_VER,
    };
  } catch {
    return { ...DEFAULT, owned: [...DEFAULT.owned], settings: { ...DEFAULT_SETTINGS } };
  }
}

export function writeSave(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

export function patchSave(p: Partial<Save>) {
  const s = { ...loadSave(), ...p, settings: normSettings((loadSave().settings as Partial<Settings>) ?? undefined) };
  writeSave(s);
  return s;
}

/** the promo code is kept encoded so it never appears as readable text anywhere */
const CODE_KEY = "Y2hpbm1veTEyMzQ=";
const BONUS = 20000;

export function redeem(code: string, save: Save): { ok: boolean; msg: string; save: Save } {
  let target = "";
  try {
    target = atob(CODE_KEY).toLowerCase();
  } catch {
    return { ok: false, msg: "Invalid code.", save };
  }
  if (!code.trim() || code.trim().toLowerCase() !== target) return { ok: false, msg: "Invalid code.", save };
  const next: Save = { ...save, coins: save.coins + BONUS };
  writeSave(next);
  return { ok: true, msg: `Code accepted! +$${BONUS.toLocaleString("en-US")} coins added.  Total: $${next.coins.toLocaleString("en-US")}`, save: next };
}
