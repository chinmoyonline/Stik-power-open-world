import { useEffect } from "react";

/** Shows the publisher name for exactly 4 seconds, then hands over to the lobby. */
export default function Splash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 4000);
    return () => window.clearTimeout(t);
  }, [onDone]);

  return (
    <div className="splash-out fixed inset-0 flex flex-col items-center justify-center overflow-hidden bg-black">
      <div className="absolute left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,190,60,0.28),rgba(255,120,0,0.08)_45%,transparent_70%)]" />
      <div className="splash-in relative px-4 text-center">
        <div className="mb-3 text-[10px] font-bold tracking-[0.6em] text-white/50 sm:text-xs">PRESENTED BY</div>
        <h1 className="relative bg-gradient-to-b from-white via-amber-200 to-amber-500 bg-clip-text pr-2 text-4xl font-black uppercase tracking-[0.1em] text-transparent drop-shadow-[0_0_24px_rgba(255,170,0,0.45)] sm:text-7xl">
          Chinmoy Official
        </h1>
        <div className="mx-auto mt-4 h-px w-40 bg-gradient-to-r from-transparent via-amber-300 to-transparent sm:w-72" />
        <div className="mt-3 text-[10px] font-semibold tracking-[0.4em] text-white/40 sm:text-xs">WELCOME GANGSTER CITY</div>
      </div>
      <div className="absolute bottom-[8%] h-1 w-48 overflow-hidden rounded-full bg-white/10 sm:w-72">
        <div className="bar4 h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-500" />
      </div>
    </div>
  );
}
