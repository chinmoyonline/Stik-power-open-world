import { useMemo } from "react";

export default function Skyline() {
  const bars = useMemo(() => {
    let s = 7;
    const r = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
    return Array.from({ length: 46 }, (_, i) => ({ i, w: 18 + r() * 40, h: 40 + r() * 190 * (1 - Math.abs(i - 23) / 40), tone: 0.12 + r() * 0.1 }));
  }, []);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-[55%] items-end justify-center gap-[2px] overflow-hidden">
      {bars.map((b) => (
        <div
          key={b.i}
          className="shrink-0 rounded-t-[2px]"
          style={{
            width: b.w,
            height: b.h,
            background: `linear-gradient(180deg, rgba(${30 + b.tone * 80},${20 + b.tone * 40},${50 + b.tone * 60},1), #0b0614), repeating-linear-gradient(0deg, transparent 0 9px, rgba(255,200,120,0.28) 9px 11px)`,
            backgroundBlendMode: "screen",
          }}
        />
      ))}
    </div>
  );
}
