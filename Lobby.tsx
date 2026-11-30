import { useState } from "react";
import { Settings2 } from "lucide-react";
import SettingsPanel from "./Settings";
import { Play, Volume2, VolumeX, ShoppingBag, ChevronLeft, ChevronRight, Coins, Smartphone, Crosshair, Car, Siren } from "lucide-react";
import type { Quality } from "../game/types";
import { HEROES, HERO_ORDER, type HeroId } from "../game/heroes";
import type { Save } from "../game/save";
import HeroPreview from "./HeroPreview";
import Skyline from "./Skyline";

interface Props {
  save: Save;
  setSave: (s: Save) => void;
  quality: Quality;
  setQuality: (q: Quality) => void;
  sound: boolean;
  setSound: (v: boolean) => void;
  onPlay: () => void;
  onNew: () => void;
  hasGame: boolean;
  onStore: () => void;
  onSelect: (id: HeroId) => void;
}

const Q: { id: Quality; label: string }[] = [
  { id: "low", label: "LOW" },
  { id: "medium", label: "MEDIUM" },
  { id: "high", label: "HIGH" },
];

export default function Lobby({ save, setSave, quality, setQuality, sound, setSound, onPlay, onNew, hasGame, onStore, onSelect }: Props) {
  const [showSettings, setShowSettings] = useState(false);
  const owned = HERO_ORDER.filter((h) => save.owned.includes(h));
  const idx = Math.max(0, owned.indexOf(save.selected));
  const hero = HEROES[save.selected];
  const step = (d: number) => onSelect(owned[(idx + d + owned.length) % owned.length]);

  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#1a0f2e] text-white">
      <div className="absolute inset-0 bg-gradient-to-b from-[#120a28] via-[#4a1d5e] via-45% to-[#ff8a3d]" />
      <div className="absolute left-1/2 top-[38%] h-44 w-44 -translate-x-1/2 rounded-full bg-gradient-to-b from-yellow-200 to-orange-500 opacity-80 blur-[2px] sm:h-72 sm:w-72" />
      <Skyline />
      <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-black to-transparent" />

      <div className="relative z-10 mx-auto grid min-h-full w-full max-w-6xl grid-cols-1 items-center gap-3 px-4 py-3 landscape:grid-cols-[1.15fr_1fr] md:grid-cols-[1.15fr_1fr]">
        {/* left column */}
        <div className="flex flex-col gap-2.5 sm:gap-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-bold tracking-[0.45em] text-amber-300/90">CHINMOY OFFICIAL PRESENTS</div>
              <div className="flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-black/50 px-3 py-1 text-sm font-black tabular-nums text-amber-300 backdrop-blur">
                <Coins size={15} /> ${save.coins.toLocaleString("en-US")}
              </div>
            </div>
            <h1 style={{ fontSize: "clamp(26px, 10.5vh, 76px)" }} className="mt-1 bg-gradient-to-b from-white to-amber-200 bg-clip-text pr-3 font-black italic leading-[0.95] tracking-tighter text-transparent drop-shadow-[0_6px_20px_rgba(0,0,0,0.6)]">
              WELCOME
              <br />
              GANGSTER CITY
            </h1>
            <div className="mt-1.5 text-[11px] font-semibold text-white/80 sm:text-sm">Endless open world • cars • tanks • helicopters • dragons • disco • superheroes • 100% offline</div>
          </div>

          <div className="flex gap-2.5">
            <button
              onClick={onPlay}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 py-3 text-lg font-black italic tracking-widest text-black shadow-[0_8px_30px_rgba(255,170,0,0.45)] transition active:scale-95 sm:py-4 sm:text-2xl"
            >
              <Play className="fill-black" size={22} /> {hasGame ? "RESUME" : "PLAY"}
            </button>
            <button
              onClick={onStore}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-white/30 bg-gradient-to-b from-fuchsia-500/80 to-purple-700/80 py-3 text-base font-black italic tracking-widest shadow-lg transition active:scale-95 sm:py-4 sm:text-xl"
            >
              <ShoppingBag size={20} /> HERO STORE
            </button>
          </div>
          <div className="-mt-1 flex gap-2.5">
            <button
              onClick={() => setShowSettings(true)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/30 bg-black/50 py-2.5 text-sm font-black tracking-widest text-white active:scale-95"
            >
              <Settings2 size={17} /> SETTINGS
            </button>
            {hasGame && (
              <button onClick={onNew} className="flex-1 rounded-xl border border-white/25 bg-black/40 py-2.5 text-[11px] font-bold tracking-[0.2em] text-white/80 active:scale-95">
                START A NEW GAME
              </button>
            )}
          </div>
          {showSettings && <SettingsPanel save={save} setSave={setSave} onClose={() => setShowSettings(false)} />}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-white/15 bg-black/45 p-2.5 backdrop-blur-md">
              <div className="mb-1.5 text-[10px] font-bold tracking-[0.25em] text-amber-300">GRAPHICS</div>
              <div className="grid grid-cols-3 gap-1">
                {Q.map((q) => (
                  <button key={q.id} onClick={() => setQuality(q.id)} className={`rounded-lg border py-1.5 text-[10px] font-black tracking-wider active:scale-95 ${quality === q.id ? "border-amber-300 bg-amber-400 text-black" : "border-white/20 bg-white/5"}`}>
                    {q.label}
                  </button>
                ))}
              </div>
              <button onClick={() => setSound(!sound)} className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/5 py-1.5 text-[10px] font-bold tracking-widest active:scale-95">
                {sound ? <Volume2 size={13} /> : <VolumeX size={13} />} SOUND {sound ? "ON" : "OFF"}
              </button>
            </div>
            <div className="rounded-xl border border-white/15 bg-black/45 p-2.5 text-[10.5px] leading-snug text-white/85 backdrop-blur-md">
              <div className="mb-1 text-[10px] font-bold tracking-[0.25em] text-amber-300">CONTROLS</div>
              <div className="flex gap-1.5"><Smartphone size={12} className="mt-0.5 shrink-0 text-amber-300" />Left stick move (always running) • drag right to look</div>
              <div className="flex gap-1.5"><Crosshair size={12} className="mt-0.5 shrink-0 text-red-400" />FIRE shoots / uses hero power</div>
              <div className="flex gap-1.5"><Car size={12} className="mt-0.5 shrink-0 text-emerald-400" />ENTER appears next to cars, tanks &amp; helicopters • tap the mini-map for the big map</div>
              <div className="flex gap-1.5"><Siren size={12} className="mt-0.5 shrink-0 text-blue-400" />Crime = police chase • top button = lobby</div>
            </div>
          </div>
        </div>

        {/* right column – hero card */}
        <div className="rounded-3xl border border-white/20 bg-black/40 p-3 backdrop-blur-md">
          <div className="relative h-[210px] sm:h-[300px] landscape:h-[min(46vh,300px)]">
            <div className={`absolute inset-x-6 bottom-2 top-8 rounded-full bg-gradient-to-b ${hero.accent} opacity-30 blur-2xl`} />
            <HeroPreview heroId={save.selected} />
            <button onClick={() => step(-1)} className="absolute left-0 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 active:scale-90" aria-label="Previous hero">
              <ChevronLeft />
            </button>
            <button onClick={() => step(1)} className="absolute right-0 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 active:scale-90" aria-label="Next hero">
              <ChevronRight />
            </button>
          </div>
          <div className="mt-1 text-center">
            <div className="text-[10px] font-bold tracking-[0.3em] text-amber-300">YOUR CHARACTER</div>
            <div className="text-xl font-black italic tracking-tight sm:text-2xl">{hero.name}</div>
            <div className="text-[11px] text-white/70">{hero.tagline}</div>
            <div className="mt-1.5 flex flex-wrap justify-center gap-1">
              {hero.powers.map((p) => (
                <span key={p} className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[9.5px] font-semibold text-white/90">{p}</span>
              ))}
            </div>
            <div className="mt-2 flex justify-center gap-1.5">
              {owned.map((h) => (
                <button key={h} onClick={() => onSelect(h)} className={`h-2 rounded-full transition-all ${h === save.selected ? "w-6 bg-amber-300" : "w-2 bg-white/35"}`} aria-label={HEROES[h].name} />
              ))}
            </div>
            <div className="mt-1 text-[10px] text-white/50">Unlock {HERO_ORDER.length - owned.length} more heroes in the store</div>
          </div>
        </div>
      </div>
    </div>
  );
}
