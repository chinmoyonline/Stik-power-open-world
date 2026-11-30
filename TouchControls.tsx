import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronsUp, ChevronsDown, Crosshair, Car, RefreshCw, Zap, Hand, Siren, LogOut, Swords, Users, Rocket } from "lucide-react";
import { input } from "../game/input";
import type { HudState } from "../game/types";

export function useUnit() {
  const get = () => Math.max(260, Math.min(window.innerHeight, window.innerWidth * 0.58));
  const [u, setU] = useState(get);
  useEffect(() => {
    const f = () => setU(get());
    window.addEventListener("resize", f);
    window.addEventListener("orientationchange", f);
    return () => {
      window.removeEventListener("resize", f);
      window.removeEventListener("orientationchange", f);
    };
  }, []);
  return u;
}

interface BtnProps {
  size: number;
  style: React.CSSProperties;
  onDown: () => void;
  onUp?: () => void;
  onLook?: (dx: number, dy: number) => void;
  children: ReactNode;
  label?: string;
  sub?: string;
  tone?: "white" | "red" | "amber" | "green";
  active?: boolean;
  pulse?: boolean;
}

function Btn({ size, style, onDown, onUp, onLook, children, label, sub, tone = "white", active, pulse }: BtnProps) {
  const id = useRef<number | null>(null);
  const last = useRef({ x: 0, y: 0 });
  const [down, setDown] = useState(false);
  const toneCls =
    tone === "red"
      ? "border-red-400/70 bg-red-500/25"
      : tone === "amber"
        ? "border-amber-300/70 bg-amber-400/25"
        : tone === "green"
          ? "border-emerald-300/70 bg-emerald-400/25"
          : "border-white/40 bg-white/10";
  return (
    <div
      className={`absolute z-30 flex touch-none select-none flex-col items-center justify-center rounded-full border-2 text-white backdrop-blur-[2px] transition-transform ${toneCls} ${down || active ? "scale-90 !bg-white/35" : ""} ${pulse ? "animate-pulse !border-amber-300 !bg-amber-400/40" : ""}`}
      style={{ width: size, height: size, ...style }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (id.current !== null) return;
        id.current = e.pointerId;
        last.current = { x: e.clientX, y: e.clientY };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        setDown(true);
        onDown();
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== id.current || !onLook) return;
        onLook(e.clientX - last.current.x, e.clientY - last.current.y);
        last.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        if (e.pointerId !== id.current) return;
        id.current = null;
        setDown(false);
        onUp?.();
      }}
      onPointerCancel={(e) => {
        if (e.pointerId !== id.current) return;
        id.current = null;
        setDown(false);
        onUp?.();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
      {label && <span className="mt-0.5 max-w-full whitespace-nowrap text-[8.5px] font-extrabold leading-none tracking-wide opacity-90">{label}</span>}
      {sub && <span className="text-[9px] font-black leading-none text-amber-200">{sub}</span>}
    </div>
  );
}

export default function TouchControls({ hud }: { hud: HudState }) {
  const u = useUnit();
  const R = u * 0.16;
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const joyId = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const lookId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  useEffect(
    () => () => {
      input.moveX = input.moveY = 0;
      input.fire = input.brake = input.up = input.down = input.web = false;
    },
    []
  );

  const setJoy = (cx: number, cy: number) => {
    const dx = cx - origin.current.x,
      dy = cy - origin.current.y;
    const d = Math.hypot(dx, dy);
    const k = d > R ? R / d : 1;
    const x = dx * k,
      y = dy * k;
    let mx = x / R,
      my = -y / R;
    const m = Math.hypot(mx, my);
    if (m < 0.1) {
      mx = 0;
      my = 0;
    } else {
      const s = (m - 0.1) / 0.9 / m;
      mx *= s;
      my *= s;
    }
    input.moveX = mx;
    input.moveY = my;
    if (knobRef.current) knobRef.current.style.transform = `translate(${x}px, ${y}px)`;
  };

  const resetJoy = () => {
    joyId.current = null;
    input.moveX = input.moveY = 0;
    if (baseRef.current) baseRef.current.style.opacity = "0";
    if (knobRef.current) knobRef.current.style.transform = "translate(0,0)";
  };

  const inVeh = hud.inCar;
  const veh = hud.vehicle;
  const isHero = hud.hero !== "gangster";
  const showEnter = hud.canEnter || inVeh; // ENTER only appears next to a vehicle
  const big = u * 0.27,
    mid = u * 0.185,
    small = u * 0.15;
  const pad = `max(${u * 0.04}px, env(safe-area-inset-right))`;
  const padB = `max(${u * 0.05}px, env(safe-area-inset-bottom))`;

  const fireLabel = veh === "car" ? "HORN" : veh === "tank" ? "CANNON" : veh === "heli" ? "ROCKETS" : isHero ? hud.attackName : "FIRE";

  return (
    <div className="pointer-events-none absolute inset-0 z-20 touch-none select-none">
      {/* joystick zone */}
      <div
        className="pointer-events-auto absolute bottom-0 left-0 top-[22%] w-[44%] touch-none"
        onPointerDown={(e) => {
          if (joyId.current !== null) return;
          joyId.current = e.pointerId;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
          origin.current = { x: e.clientX, y: e.clientY };
          if (baseRef.current) {
            baseRef.current.style.opacity = "1";
            baseRef.current.style.left = `${e.clientX - rect.left - R}px`;
            baseRef.current.style.top = `${e.clientY - rect.top - R}px`;
          }
          setJoy(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.pointerId === joyId.current) setJoy(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (e.pointerId === joyId.current) resetJoy();
        }}
        onPointerCancel={(e) => {
          if (e.pointerId === joyId.current) resetJoy();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="pointer-events-none absolute rounded-full border-2 border-white/25 bg-white/5" style={{ left: u * 0.13, bottom: u * 0.1, width: R * 2, height: R * 2 }}>
          <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold tracking-widest text-white/35">{inVeh ? "DRIVE" : "MOVE"}</div>
        </div>
        <div ref={baseRef} className="pointer-events-none absolute rounded-full border-2 border-white/50 bg-white/10 opacity-0" style={{ width: R * 2, height: R * 2 }}>
          <div ref={knobRef} className="absolute rounded-full border border-white/70 bg-white/40 shadow-lg" style={{ left: R - u * 0.06, top: R - u * 0.06, width: u * 0.12, height: u * 0.12 }} />
        </div>
      </div>

      {/* look zone */}
      <div
        className="pointer-events-auto absolute bottom-0 right-0 top-0 w-[56%] touch-none"
        onPointerDown={(e) => {
          if (lookId.current !== null) return;
          lookId.current = e.pointerId;
          lookLast.current = { x: e.clientX, y: e.clientY };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== lookId.current) return;
          input.lookDX += e.clientX - lookLast.current.x;
          input.lookDY += e.clientY - lookLast.current.y;
          lookLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          if (e.pointerId === lookId.current) lookId.current = null;
        }}
        onPointerCancel={(e) => {
          if (e.pointerId === lookId.current) lookId.current = null;
        }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* buttons */}
      <div className="pointer-events-auto">
        <Btn
          size={big}
          tone="red"
          style={{ right: pad, bottom: padB }}
          onDown={() => (input.fire = true)}
          onUp={() => (input.fire = false)}
          onLook={(dx, dy) => {
            input.lookDX += dx;
            input.lookDY += dy;
          }}
          label={fireLabel}
        >
          {veh === "car" ? <Siren size={big * 0.38} /> : veh === "heli" ? <Rocket size={big * 0.38} /> : <Crosshair size={big * 0.42} />}
        </Btn>

        {/* second action button: JUMP / FLY / DRIFT / UP */}
        {veh !== "tank" && (
          <Btn
            size={mid}
            style={{ right: `calc(${pad} + ${big + u * 0.025}px)`, bottom: `calc(${padB} - ${u * 0.01}px)` }}
            onDown={() => {
              if (veh === "car") input.brake = true;
              else if (veh === "heli") input.up = true;
              else input.jump = true;
            }}
            onUp={() => {
              input.brake = false;
              input.up = false;
            }}
            label={veh === "car" ? "DRIFT" : veh === "heli" ? "UP" : hud.canFly ? (hud.flying ? "NEECHE" : "UDAAN") : "JUMP"}
            tone={veh === "car" ? "amber" : veh === "heli" ? "green" : "white"}
          >
            {veh === "car" ? <Hand size={mid * 0.4} /> : <ChevronsUp size={mid * 0.45} />}
          </Btn>
        )}

        {/* ENTER / EXIT – only visible next to a vehicle (or while inside one) */}
        {showEnter && (
          <Btn
            size={mid}
            style={{ right: `calc(${pad} + ${big * 0.72}px)`, bottom: `calc(${padB} + ${big + u * 0.02}px)` }}
            onDown={() => (input.action = true)}
            label={inVeh ? "EXIT" : "ENTER"}
            tone={inVeh ? "green" : "amber"}
            pulse={!inVeh && hud.canEnter}
          >
            {inVeh ? <LogOut size={mid * 0.4} /> : <Car size={mid * 0.42} />}
          </Btn>
        )}

        {veh === "heli" && (
          <Btn
            size={mid * 1.05}
            style={{ right: `calc(${pad} + ${big + u * 0.12}px)`, bottom: `calc(${padB} + ${mid + u * 0.07}px)` }}
            onDown={() => (input.down = true)}
            onUp={() => (input.down = false)}
            label="DOWN"
            tone="amber"
          >
            <ChevronsDown size={mid * 0.45} />
          </Btn>
        )}

        {!inVeh && (
          <>
            {!isHero && (
              <Btn size={small} style={{ right: `calc(${pad} + ${u * 0.015}px)`, bottom: `calc(${padB} + ${big + u * 0.12}px)` }} onDown={() => (input.reload = true)} label="RELOAD">
                <RefreshCw size={small * 0.4} className={hud.reloading ? "animate-spin" : ""} />
              </Btn>
            )}
            <Btn
              size={mid * 1.05}
              style={{ right: `calc(${pad} + ${big + u * 0.12}px)`, bottom: `calc(${padB} + ${mid + u * 0.07}px)` }}
              onDown={() => {
                input.weaponNext = true;
                input.web = true;
              }}
              onUp={() => (input.web = false)}
              label={isHero ? hud.altName : hud.weaponName.split(" ").pop()}
              sub={isHero ? hud.altText : undefined}
              tone={isHero ? (hud.altReady < 1 ? "white" : "green") : "amber"}
            >
              {isHero ? <Zap size={mid * 0.36} /> : <Swords size={mid * 0.3} />}
              {!isHero && <span className="text-[10px] font-black leading-none">{hud.weaponId === "rpg" ? `${hud.mag + hud.reserve}` : `${hud.mag}/${hud.reserve}`}</span>}
            </Btn>
            <Btn size={small} style={{ left: `calc(${u * 0.13 + R * 2 + u * 0.03}px)`, bottom: padB }} onDown={() => (input.heroNext = true)} label="HERO" tone="amber">
              <Users size={small * 0.4} />
            </Btn>
          </>
        )}
      </div>
    </div>
  );
}
