import SamJs from "sam-js";
import type { Sfx } from "./audio";

/** Spoken reactions. Uses the phone's own text-to-speech voices when there are any; otherwise the bundled
 *  offline synthesiser (SAM) speaks the words, so every character always has a real voice – even with no internet. */
export const PAIN_LINES = ["Ahh!", "Ohh no!", "Stop it, please!", "Ahh! Ohh no!", "Please, stop it!", "Ohh no, stop it!", "Ouch! That hurts!"];
export const DEATH_LINES = ["Ahhhh...", "Ohh no...", "Aaahh!", "Ohh noo...", "Help me..."];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const FEMALE = /female|woman|zira|samantha|victoria|karen|moira|tessa|fiona|susan|hazel|allison|ava|kate|serena|joanna|salli|kimberly|ivy|emma|amy|heera/i;
const MALE = /\bmale\b|david|daniel|alex|fred|mark|george|james|tom|oliver|guy|matthew|joey|brian|russell|ravi|hemant/i;

export class Speech {
  ok: boolean;
  enabled = true;
  lastDur = 1;
  private voices: SpeechSynthesisVoice[] = [];
  private sfx: Sfx | null = null;
  private samUntil = 0;
  private samSrc: AudioBufferSourceNode | null = null;
  private cache = new Map<string, AudioBuffer>();

  constructor() {
    this.ok = typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
    if (this.ok) {
      const load = () => {
        try {
          this.voices = window.speechSynthesis.getVoices();
        } catch {
          this.voices = [];
        }
      };
      load();
      try {
        window.speechSynthesis.addEventListener("voiceschanged", load);
      } catch {
        /* ignore */
      }
    }
  }

  attach(s: Sfx) {
    this.sfx = s;
  }

  private pool() {
    if (!this.ok) return [];
    const en = this.voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
    const local = en.filter((v) => v.localService);
    if (local.length) return local;
    return typeof navigator !== "undefined" && navigator.onLine ? en : [];
  }

  /** true when something can speak (device voices, or the bundled synthesiser once audio is unlocked) */
  get available() {
    return this.pool().length > 0 || !!this.sfx?.ctx;
  }

  busy() {
    let b = false;
    if (this.ok) {
      try {
        b = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      } catch {
        b = false;
      }
    }
    const c = this.sfx?.ctx;
    return b || (!!c && c.currentTime < this.samUntil);
  }

  private pickVoice(pool: SpeechSynthesisVoice[], pitch: number, seed: number) {
    let list = pool;
    const pref = pitch >= 1.45 ? pool.filter((v) => FEMALE.test(v.name)) : pitch <= 1.05 ? pool.filter((v) => MALE.test(v.name) && !FEMALE.test(v.name)) : [];
    if (pref.length) list = pref;
    return list[Math.abs(Math.floor(seed)) % list.length];
  }

  say(text: string, pitch: number, volume: number, seed = 0, urgent = false, rate = 1.05): boolean {
    if (!this.enabled) return false;
    if (this.busy() && !urgent) return false;
    const pool = this.pool();
    if (pool.length) {
      const s = window.speechSynthesis;
      try {
        if (s.speaking || s.pending) s.cancel();
        this.stopSam();
        const u = new SpeechSynthesisUtterance(text);
        const v = this.pickVoice(pool, pitch, seed);
        u.voice = v;
        u.lang = v.lang;
        u.pitch = clamp(pitch, 0.1, 2);
        u.rate = clamp(rate, 0.6, 1.5);
        u.volume = clamp(volume, 0, 1);
        this.lastDur = 0.5 + text.length * 0.07;
        s.speak(u);
        return true;
      } catch {
        /* fall through to the bundled voice */
      }
    }
    return this.sam(text, pitch, volume, seed, rate);
  }

  private stopSam() {
    try {
      this.samSrc?.stop();
    } catch {
      /* ignore */
    }
    this.samSrc = null;
    if (this.sfx?.ctx) this.samUntil = 0;
  }

  private sam(text: string, pitch: number, volume: number, seed: number, rate: number): boolean {
    const ctx = this.sfx?.ctx;
    const out = this.sfx?.master;
    if (!ctx || !out) return false;
    try {
      if (this.ok) window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
    this.stopSam();
    const sp = clamp(Math.round(64 / Math.max(0.3, pitch)), 26, 120);
    const mouth = 105 + (Math.abs(Math.floor(seed * 37)) % 50);
    const throat = 105 + (Math.abs(Math.floor(seed * 53)) % 50);
    const speed = clamp(Math.round(74 / rate), 44, 110);
    const key = `${text}|${sp}|${mouth}|${throat}|${speed}`;
    let buf = this.cache.get(key);
    if (!buf) {
      try {
        const data = new SamJs({ pitch: sp, speed, mouth, throat }).buf32(text) as unknown as Float32Array | false;
        if (!data || !data.length) return false;
        buf = ctx.createBuffer(1, data.length, 22050);
        buf.getChannelData(0).set(data);
      } catch {
        return false;
      }
      if (this.cache.size > 80) this.cache.delete(this.cache.keys().next().value as string);
      this.cache.set(key, buf);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = clamp(volume, 0, 1) * 0.95;
    src.connect(g);
    g.connect(out);
    src.start();
    this.samSrc = src;
    this.lastDur = buf.duration;
    this.samUntil = ctx.currentTime + buf.duration + 0.05;
    return true;
  }

  cancel() {
    this.stopSam();
    if (!this.ok) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }
}
