import { useCallback, useState } from "react";
import Splash from "./components/Splash";
import Lobby from "./components/Lobby";
import Store from "./components/Store";
import GameView from "./components/GameView";
import type { Quality } from "./game/types";
import type { HeroId } from "./game/heroes";
import { HEROES } from "./game/heroes";
import { loadSave, writeSave, type Save } from "./game/save";

type Phase = "splash" | "lobby" | "store" | "play";

export default function App() {
  const [phase, setPhase] = useState<Phase>("splash");
  const [quality, setQuality] = useState<Quality>("high");
  const [sound, setSound] = useState(true);
  const [session, setSession] = useState(0);
  const [gameAlive, setGameAlive] = useState(false);
  const [save, setSaveState] = useState<Save>(loadSave);

  const setSave = (s: Save) => {
    writeSave(s);
    setSaveState(s);
  };
  const onSplashDone = useCallback(() => setPhase("lobby"), []);
  const backToLobby = useCallback(() => {
    setSaveState(loadSave());
    setPhase("lobby");
  }, []);

  const buy = (id: HeroId) => {
    const price = HEROES[id].price;
    if (save.owned.includes(id) || save.coins < price) return;
    setSave({ ...save, coins: save.coins - price, owned: [...save.owned, id], selected: id });
  };
  const select = (id: HeroId) => {
    if (save.owned.includes(id)) setSave({ ...save, selected: id });
  };

  const goFullscreen = () => {
    const el = document.documentElement;
    try {
      if (!document.fullscreenElement && el.requestFullscreen) {
        void el
          .requestFullscreen()
          .then(() => {
            const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
            return o?.lock?.("landscape");
          })
          .catch(() => undefined);
      }
    } catch {
      /* ignore */
    }
  };

  // PLAY resumes the running game (if any); NEW GAME starts a fresh one with the same coins & heroes
  const play = () => {
    goFullscreen();
    if (!gameAlive) {
      setSession((s) => s + 1);
      setGameAlive(true);
    }
    setPhase("play");
  };
  const newGame = () => {
    goFullscreen();
    setSaveState(loadSave());
    setSession((s) => s + 1);
    setGameAlive(true);
    setPhase("play");
  };

  return (
    <>
      {gameAlive && (
        <GameView
          key={session}
          quality={quality}
          sound={sound}
          profile={{ money: save.coins, owned: save.owned, hero: save.selected, settings: save.settings }}
          visible={phase === "play"}
          onExit={backToLobby}
        />
      )}
      {phase === "splash" && <Splash onDone={onSplashDone} />}
      {phase === "lobby" && (
        <Lobby save={save} setSave={setSave} quality={quality} setQuality={setQuality} sound={sound} setSound={setSound} onPlay={play} onNew={newGame} hasGame={gameAlive} onStore={() => setPhase("store")} onSelect={select} />
      )}
      {phase === "store" && <Store save={save} onBack={() => setPhase("lobby")} onBuy={buy} onSelect={select} />}
    </>
  );
}
