import { useState } from "react";
import { ArrowLeft, Coins, Lock, Check, Zap } from "lucide-react";
import { HEROES, HERO_ORDER, type HeroId } from "../game/heroes";
import type { Save } from "../game/save";
import HeroPreview from "./HeroPreview";

interface Props {
  save: Save;
  onBack: () => void;
  onBuy: (id: HeroId) => void;
  onSelect: (id: HeroId) => void;
}

export default function Store({ save, onBack, onBuy, onSelect }: Props) {
  const firstLocked = HERO_ORDER.find((h) => !save.owned.includes(h));
  const [focus, setFocus] = useState<HeroId>(firstLocked ?? save.selected);
  const [flash, setFlash] = useState("");
  const hero = HEROES[focus];
  const owned = save.owned.includes(focus);
  const equipped = save.selected === focus;
  const can = save.coins >= hero.price;

  const buy = () => {
    if (owned || !can) return;
    onBuy(focus);
    setFlash(`${hero.name.toUpperCase()} UNLOCKED!`);
    window.setTimeout(() => setFlash(""), 2200);
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-[#0d0820] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(168,85,247,0.35),transparent_60%),radial-gradient(ellipse_at_80%_80%,rgba(255,138,61,0.25),transparent_55%)]" />

      <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-2">
        <button onClick={onBack} className="flex items-center gap-1.5 rounded-full border border-white/25 bg-black/50 px-3 py-1.5 text-xs font-black tracking-widest active:scale-95">
          <ArrowLeft size={15} /> LOBBY
        </button>
        <div className="text-base font-black italic tracking-tight sm:text-xl">HERO STORE</div>
        <div className="flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-black/50 px-3 py-1.5 text-sm font-black tabular-nums text-amber-300">
          <Coins size={15} /> ${save.coins.toLocaleString("en-US")}
        </div>
      </div>

      <div className="relative z-10 grid min-h-0 flex-1 grid-cols-1 gap-3 px-3 pb-[68px] landscape:grid-cols-[1fr_1.1fr] md:grid-cols-[1fr_1.1fr]">
        {/* preview */}
        <div className="relative hidden min-h-0 flex-col rounded-3xl border border-white/15 bg-black/35 p-3 backdrop-blur-md landscape:flex md:flex">
          <div className="relative min-h-0 flex-1">
            <div className={`absolute inset-x-8 bottom-2 top-6 rounded-full bg-gradient-to-b ${hero.accent} opacity-30 blur-2xl`} />
            <HeroPreview heroId={focus} />
          </div>
          <div className="text-center">
            <div className="text-xl font-black italic">{hero.name}</div>
            <div className="text-[11px] text-white/70">{hero.tagline}</div>
          </div>
        </div>

        {/* list */}
        <div className="min-h-0 space-y-2 overflow-y-auto pr-1">
          {HERO_ORDER.map((id) => {
            const h = HEROES[id];
            const isOwned = save.owned.includes(id);
            const sel = focus === id;
            return (
              <button
                key={id}
                onClick={() => setFocus(id)}
                className={`relative flex w-full items-stretch gap-3 overflow-hidden rounded-2xl border p-2.5 text-left transition active:scale-[0.99] ${sel ? "border-amber-300 bg-white/15" : "border-white/15 bg-black/40"}`}
              >
                <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${h.accent} text-2xl font-black shadow-inner`}>
                  {isOwned ? h.name[0] : <Lock size={22} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate text-sm font-black tracking-wide">{h.name}</div>
                    {isOwned ? (
                      <span className="flex items-center gap-1 rounded-full bg-emerald-500/25 px-2 py-0.5 text-[10px] font-black tracking-wider text-emerald-300">
                        <Check size={11} /> {save.selected === id ? "EQUIPPED" : "OWNED"}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs font-black text-amber-300">
                        <Coins size={12} /> ${h.price.toLocaleString("en-US")}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 space-y-0.5">
                    {h.powers.map((p) => (
                      <div key={p} className="flex items-start gap-1 text-[10.5px] leading-tight text-white/75">
                        <Zap size={10} className="mt-[1px] shrink-0 text-amber-300" /> {p}
                      </div>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
          <div className="h-2" />
        </div>
      </div>

      {/* action bar */}
      <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-white/15 bg-black/80 px-4 py-2 backdrop-blur-md">
        <div className="min-w-0">
          <div className="truncate text-sm font-black italic">{hero.name}</div>
          <div className="truncate text-[10px] text-white/60">{owned ? "Unlocked — equip it and jump into the city" : can ? "Tap UNLOCK to buy this hero" : `Need $${(hero.price - save.coins).toLocaleString("en-US")} more — earn cash in the city`}</div>
        </div>
        {owned ? (
          <button
            disabled={equipped}
            onClick={() => onSelect(focus)}
            className={`rounded-xl px-6 py-2.5 text-sm font-black tracking-widest active:scale-95 ${equipped ? "bg-white/15 text-white/60" : "bg-emerald-400 text-black"}`}
          >
            {equipped ? "EQUIPPED" : "EQUIP"}
          </button>
        ) : (
          <button
            disabled={!can}
            onClick={buy}
            className={`flex items-center gap-1.5 rounded-xl px-6 py-2.5 text-sm font-black tracking-widest active:scale-95 ${can ? "bg-gradient-to-b from-amber-300 to-amber-500 text-black" : "bg-white/10 text-white/40"}`}
          >
            <Lock size={14} /> UNLOCK ${hero.price.toLocaleString("en-US")}
          </button>
        )}
      </div>

      {flash && (
        <div className="pointer-events-none absolute left-1/2 top-1/3 z-30 -translate-x-1/2 animate-bounce rounded-2xl border-2 border-amber-300 bg-black/85 px-6 py-3 text-center text-xl font-black italic tracking-wide text-amber-300 shadow-[0_0_40px_rgba(255,190,0,0.5)]">
          {flash}
        </div>
      )}
    </div>
  );
}
