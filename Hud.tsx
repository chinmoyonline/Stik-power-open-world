import { useEffect, useRef, useState } from "react";
import { Pause, Star, Maximize2, MapPin } from "lucide-react";
import type { HudState } from "../game/types";
import { useUnit } from "./TouchControls";

interface Props {
  hud: HudState;
  minimapRef: (c: HTMLCanvasElement | null) => void;
  onPause: () => void;
  onMap: () => void;
}

function Bar({ value, color, w }: { value: number; color: string; w: number }) {
  return (
    <div className="h-[7px] overflow-hidden rounded-sm border border-black/60 bg-black/50" style={{ width: w }}>
      <div className="h-full transition-[width] duration-150" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}

export default function Hud({ hud, minimapRef, onPause, onMap }: Props) {
  const u = useUnit();
  const mm = Math.round(u * 0.36);
  const [toast, setToast] = useState("");
  const [show, setShow] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (!hud.message) return;
    setToast(hud.message);
    setShow(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setShow(false), 3600);
  }, [hud.messageId, hud.message]);

  useEffect(() => {
    if (hud.wanted <= 0) return;
    const t = window.setInterval(() => setFlash((f) => !f), 350);
    return () => window.clearInterval(t);
  }, [hud.wanted]);

  const time = `${String(hud.hour).padStart(2, "0")}:${String(hud.minute).padStart(2, "0")}`;
  const money = hud.money.toLocaleString("en-US");
  const lowHp = hud.health < 30;

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none font-sans text-white">
      {/* damage vignette */}
      <div
        className="absolute inset-0"
        style={{
          opacity: Math.min(1, hud.hit * 0.9 + (lowHp && !hud.dead ? 0.25 : 0)),
          background: "radial-gradient(ellipse at center, rgba(255,0,0,0) 45%, rgba(190,0,0,0.75) 100%)",
        }}
      />

      {/* minimap + bars */}
      <div className="absolute" style={{ left: `max(${u * 0.025}px, env(safe-area-inset-left))`, top: `max(${u * 0.025}px, env(safe-area-inset-top))` }}>
        <div
          className="pointer-events-auto relative rounded-full shadow-[0_4px_18px_rgba(0,0,0,0.6)] active:scale-95"
          style={{ width: mm, height: mm }}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onMap();
          }}
        >
          <canvas ref={minimapRef} width={280} height={280} className="h-full w-full rounded-full" />
          <div className="absolute left-1/2 top-1 -translate-x-1/2 text-[9px] font-black text-white/80 drop-shadow">N</div>
          <div className="absolute bottom-0.5 right-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/60 bg-black/70">
            <Maximize2 size={12} />
          </div>
        </div>
        <div className="mt-1.5 flex flex-col gap-1">
          <Bar value={hud.health} color="linear-gradient(90deg,#b91c1c,#ef4444)" w={mm} />
          <Bar value={hud.armor} color="linear-gradient(90deg,#1d4ed8,#60a5fa)" w={mm} />
        </div>
        <div className="mt-1 text-[10px] font-extrabold tracking-[0.15em] text-amber-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">{hud.district}</div>
        {hud.waypointDist >= 0 && (
          <div className="mt-0.5 flex items-center gap-1 text-[10px] font-black tracking-wider text-red-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
            <MapPin size={11} /> {hud.waypointDist} m
          </div>
        )}
      </div>

      {/* money / time / stars */}
      <div className="absolute flex flex-col items-end gap-1" style={{ right: `max(${u * 0.03}px, env(safe-area-inset-right))`, top: `max(${u * 0.025}px, env(safe-area-inset-top))` }}>
        <div className="flex items-center gap-2">
          <div className="rounded-md bg-black/45 px-2 py-0.5 text-[11px] font-bold tabular-nums tracking-wider text-white/85 backdrop-blur-sm">{time}</div>
          <button
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/60 bg-black/60 backdrop-blur-sm active:scale-90 active:bg-white/30"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onPause();
            }}
            aria-label="Pause"
            title="Back to lobby"
          >
            <Pause size={18} />
          </button>
        </div>
        <div className="text-right font-black italic tabular-nums tracking-wide text-emerald-400 drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]" style={{ fontSize: Math.max(20, u * 0.07) }}>
          ${money}
        </div>
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((i) => {
            const on = i <= hud.wanted;
            return (
              <Star
                key={i}
                size={Math.max(16, u * 0.05)}
                strokeWidth={1.5}
                className={on ? (flash ? "fill-amber-300 text-amber-200" : "fill-red-500 text-red-300") : "fill-black/40 text-white/30"}
              />
            );
          })}
        </div>
      </div>

      {/* crosshair */}
      {!hud.inCar && !hud.dead && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="relative h-7 w-7">
            <div className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_3px_#000]" />
            <div className="absolute left-0 top-1/2 h-px w-2.5 bg-white/90 shadow-[0_0_2px_#000]" />
            <div className="absolute right-0 top-1/2 h-px w-2.5 bg-white/90 shadow-[0_0_2px_#000]" />
            <div className="absolute left-1/2 top-0 h-2.5 w-px bg-white/90 shadow-[0_0_2px_#000]" />
            <div className="absolute bottom-0 left-1/2 h-2.5 w-px bg-white/90 shadow-[0_0_2px_#000]" />
          </div>
        </div>
      )}

      {/* speedometer */}
      {hud.inCar && !hud.dead && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center rounded-xl bg-black/40 px-4 py-1 backdrop-blur-sm" style={{ bottom: `max(${u * 0.04}px, env(safe-area-inset-bottom))` }}>
          <div className="flex items-baseline gap-1">
            <span className="font-black italic tabular-nums" style={{ fontSize: Math.max(22, u * 0.09) }}>
              {hud.speedKmh}
            </span>
            <span className="text-[10px] font-bold tracking-widest text-white/70">KM/H</span>
          </div>
          <Bar value={hud.carHealth} color={hud.carHealth > 35 ? "linear-gradient(90deg,#16a34a,#4ade80)" : "linear-gradient(90deg,#b91c1c,#f97316)"} w={Math.max(90, u * 0.3)} />
        </div>
      )}

      {/* subtitles for spoken lines */}
      {hud.subtitle &&
        (() => {
          const [who, ...rest] = hud.subtitle.split("|");
          const col = who === "Police" ? "text-sky-300" : who === "Soldier" ? "text-lime-300" : who === "Ghost" ? "text-fuchsia-300" : who === "Dispatch" ? "text-amber-300" : "text-white";
          return (
            <div key={hud.subId} className="absolute left-1/2 top-[70%] max-w-[46%] -translate-x-1/2 rounded-lg bg-black/60 px-3 py-1.5 text-center text-[13px] font-bold leading-snug backdrop-blur-sm">
              <span className={`mr-1.5 text-[10px] font-black uppercase tracking-widest ${col}`}>{who}</span>
              <span className="text-white">{rest.join("|")}</span>
            </div>
          );
        })()}

      {/* toast */}
      <div
        className={`absolute left-1/2 top-[14%] max-w-[70%] -translate-x-1/2 rounded-lg border border-white/15 bg-black/60 px-4 py-2 text-center text-[13px] font-semibold tracking-wide backdrop-blur-md transition-all duration-300 ${show ? "translate-y-0 opacity-100" : "-translate-y-3 opacity-0"}`}
      >
        {toast}
      </div>

      {hud.canEnter && !hud.inCar && !hud.dead && (
        <div className="absolute left-1/2 top-[62%] -translate-x-1/2 animate-pulse rounded-full bg-amber-400/90 px-4 py-1 text-xs font-black tracking-widest text-black shadow-lg">TAP ENTER TO GET IN</div>
      )}

      {/* wasted */}
      {hud.dead && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 backdrop-grayscale">
          <div className="font-black italic tracking-tight text-red-600 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]" style={{ fontSize: Math.max(48, u * 0.2) }}>
            WASTED
          </div>
          <div className="text-xs font-semibold tracking-[0.3em] text-white/70">RESPAWNING AT HOSPITAL…</div>
        </div>
      )}
    </div>
  );
}
