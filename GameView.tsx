import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { Game, type Profile } from "../game/Game";
import { patchSave } from "../game/save";
import type { HeroId } from "../game/heroes";
import { INITIAL_HUD, type HudState, type Quality } from "../game/types";
import Hud from "./Hud";
import TouchControls from "./TouchControls";
import MapOverlay from "./MapOverlay";

interface Props {
  quality: Quality;
  sound: boolean;
  profile: Profile;
  visible: boolean;
  onExit: () => void;
}

export default function GameView({ quality, sound, profile, visible, onExit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const miniRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [settled, setSettled] = useState(false);
  const [error, setError] = useState("");
  const [mapOpen, setMapOpen] = useState(false);
  const [portrait, setPortrait] = useState(window.innerHeight > window.innerWidth);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let game: Game | null = null;
    const t = window.setTimeout(() => {
      try {
        game = new Game(canvas, quality, (h) => setHud(h), profile);
        gameRef.current = game;
        (window as unknown as { __game?: Game }).__game = game;
        game.setSound(sound);
        game.setMinimap(miniRef.current);
        game.unlockAudio();
      } catch (e) {
        console.error(e);
        setError("Could not start the 3D engine on this device (WebGL is required).");
      }
    }, 60);
    return () => {
      window.clearTimeout(t);
      game?.dispose();
      gameRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the game keeps running in the background while you are in the lobby / store: pause it and hide it
  useEffect(() => {
    const g = gameRef.current;
    if (!g) return;
    g.hidden = !visible;
    if (visible) {
      g.applyProfile(profile);
      g.setPaused(mapOpen);
      g.unlockAudio();
    } else {
      g.setPaused(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    gameRef.current?.setSound(sound);
  }, [sound]);

  useEffect(() => {
    if (!hud.ready) return;
    const t = window.setTimeout(() => setSettled(true), 1300);
    return () => window.clearTimeout(t);
  }, [hud.ready]);

  useEffect(() => {
    if (hud.ready && visible) patchSave({ coins: hud.money });
  }, [hud.money, hud.ready, visible]);
  useEffect(() => {
    if (hud.ready && visible) patchSave({ selected: hud.hero as HeroId });
  }, [hud.hero, hud.ready, visible]);

  useEffect(() => {
    const f = () => setPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);

  // coins & hero are written to the save before we leave, so the lobby and the store are always up to date
  const exit = useCallback(() => {
    const g = gameRef.current;
    if (g) patchSave({ coins: g.player.money, selected: g.player.hero as HeroId });
    onExit();
  }, [onExit]);

  useEffect(() => {
    if (!visible) return;
    const k = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "KeyP") exit();
      if (e.code === "KeyM") openMap();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, exit]);

  const setMini = useCallback((c: HTMLCanvasElement | null) => {
    miniRef.current = c;
    gameRef.current?.setMinimap(c);
  }, []);

  const openMap = () => {
    gameRef.current?.setPaused(true);
    setMapOpen(true);
  };
  const closeMap = () => {
    setMapOpen(false);
    gameRef.current?.setPaused(false);
  };

  return (
    <div className={`fixed inset-0 touch-none select-none overflow-hidden bg-black ${visible ? "" : "hidden"}`} onPointerDown={() => gameRef.current?.unlockAudio()} onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {settled && (
        <>
          {/* the pause button next to the clock goes straight back to the lobby – the game stays alive */}
          <Hud hud={hud} minimapRef={setMini} onPause={exit} onMap={openMap} />
          <TouchControls hud={hud} />
        </>
      )}

      {mapOpen && gameRef.current && <MapOverlay game={gameRef.current} onClose={closeMap} />}

      {!settled && !error && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#1b1030] via-[#3a1c47] to-[#ff7a3c]">
          <div className="px-4 text-center text-3xl font-black italic leading-tight tracking-tight text-white drop-shadow-lg sm:text-6xl">
            WELCOME
            <br />
            GANGSTER CITY
          </div>
          <div className="mt-6 h-1.5 w-56 overflow-hidden rounded-full bg-white/20">
            <div className="h-full w-1/2 animate-[load_1.1s_ease-in-out_infinite] rounded-full bg-amber-300" />
          </div>
          <div className="mt-3 text-xs font-semibold tracking-[0.3em] text-white/80">BUILDING THE CITY…</div>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black p-8 text-center text-white">
          <div className="text-lg font-bold">{error}</div>
          <button className="rounded-full bg-amber-400 px-6 py-2 font-black text-black" onClick={exit}>
            BACK
          </button>
        </div>
      )}

      {settled && portrait && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-xs font-semibold text-white">
          <RotateCw size={14} /> Rotate your phone to landscape for the best experience
        </div>
      )}
    </div>
  );
}
