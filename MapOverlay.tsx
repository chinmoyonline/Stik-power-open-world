import { useEffect, useRef, useState } from "react";
import { X, MapPinOff, MapPin, ZoomIn, ZoomOut, LocateFixed } from "lucide-react";
import type { Game } from "../game/Game";
import { drawFullMap, toWorld, type MapView } from "../game/fullmap";
import { PLACES } from "../game/world";

const EXTS = [250, 500, 1000, 2000, 4000];

export default function MapOverlay({ game, onClose }: { game: Game; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<MapView>(() => {
    const i = game.getMapInfo();
    return { cx: i.px, cz: i.pz, ext: 1000 };
  });
  const [tick, setTick] = useState(0);
  const [size] = useState(() => Math.floor(Math.min(window.innerHeight - 20, window.innerWidth * 0.66)));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const info = game.getMapInfo();
  const dist = info.wp ? Math.round(Math.hypot(info.wp.x - info.px, info.wp.z - info.pz)) : -1;
  const drag = useRef<{ id: number; x: number; y: number; cx: number; cz: number; moved: number } | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (cv) drawFullMap(cv, game.getMapInfo(), view);
  }, [view, tick, game, size]);

  const zoom = (dir: number) => {
    const i = Math.max(0, Math.min(EXTS.length - 1, EXTS.indexOf(view.ext) + dir));
    setView({ ...view, ext: EXTS[i] });
  };

  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center gap-3 bg-black/85 p-2 text-white backdrop-blur-sm" onPointerDown={(e) => e.stopPropagation()}>
      <div className="relative shrink-0">
        <canvas
          ref={ref}
          width={size * dpr}
          height={size * dpr}
          style={{ width: size, height: size }}
          className="touch-none rounded-xl border-2 border-white/30 shadow-2xl"
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: view.cx, cz: view.cz, moved: 0 };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || d.id !== e.pointerId) return;
            const r = e.currentTarget.getBoundingClientRect();
            const mpp = (2 * view.ext) / r.width;
            const dx = e.clientX - d.x,
              dy = e.clientY - d.y;
            d.moved = Math.max(d.moved, Math.hypot(dx, dy));
            if (d.moved > 6) setView({ ...view, cx: d.cx - dx * mpp, cz: d.cz - dy * mpp });
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            drag.current = null;
            if (!d || d.moved > 6) return;
            const r = e.currentTarget.getBoundingClientRect();
            const w = toWorld((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, view);
            game.setWaypoint(w.x, w.z);
            setTick((t) => t + 1);
          }}
        />
        <div className="absolute right-2 top-2 flex flex-col gap-1.5">
          {[
            { f: () => zoom(-1), i: <ZoomIn size={16} /> },
            { f: () => zoom(1), i: <ZoomOut size={16} /> },
            { f: () => setView({ cx: info.px, cz: info.pz, ext: view.ext }), i: <LocateFixed size={16} /> },
          ].map((b, k) => (
            <button key={k} onClick={b.f} className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/40 bg-black/70 active:scale-90">
              {b.i}
            </button>
          ))}
        </div>
      </div>
      <div className="flex w-[min(34vw,240px)] min-w-[160px] flex-col gap-2 self-stretch py-1">
        <div className="text-lg font-black italic tracking-tight">CITY MAP</div>
        <div className="flex items-start gap-1.5 rounded-lg bg-white/10 p-2 text-[10.5px] leading-snug text-white/85">
          <MapPin size={14} className="mt-0.5 shrink-0 text-red-400" /> Drag to move the map • tap anywhere to mark a destination • the world never ends!
        </div>
        {dist >= 0 && <div className="rounded-lg bg-red-500/25 px-2 py-1 text-center text-sm font-black text-red-200">DESTINATION: {dist} m</div>}
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
          {PLACES.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                game.setWaypoint(p.cx, p.cz);
                setView({ cx: p.cx, cz: p.cz, ext: view.ext });
                setTick((t) => t + 1);
              }}
              className="flex w-full items-center gap-1.5 rounded-md bg-white/10 px-1.5 py-1 text-left text-[10.5px] font-bold active:scale-95"
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm border border-black/50" style={{ background: p.color }} />
              <span className="min-w-0 flex-1 truncate">{p.name}</span>
              <span className="text-[9px] text-amber-300">GO</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            game.clearWaypoint();
            setTick((t) => t + 1);
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-white/15 py-2 text-xs font-black tracking-widest active:scale-95"
        >
          <MapPinOff size={14} /> CLEAR MARKER
        </button>
        <button onClick={onClose} className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 py-2.5 text-sm font-black tracking-widest text-black active:scale-95">
          <X size={16} /> CLOSE
        </button>
      </div>
    </div>
  );
}
