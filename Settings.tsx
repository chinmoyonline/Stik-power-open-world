import { useState } from "react";
import { X, Users, User, Gauge, Volume2, Sliders, Gift } from "lucide-react";
import { redeem, type Save, type Settings } from "../game/save";

interface Props {
  save: Save;
  setSave: (s: Save) => void;
  onClose: () => void;
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!on)}
      className={`relative h-7 w-14 shrink-0 rounded-full border-2 transition-colors ${on ? "border-amber-300 bg-amber-400/80" : "border-white/30 bg-white/10"}`}
      aria-pressed={on}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-8" : "left-0.5"}`} />
      <span className={`absolute inset-0 flex items-center justify-center text-[9px] font-black ${on ? "text-black/70" : "text-white/60"}`}>{on ? "ON" : "OFF"}</span>
    </button>
  );
}

function Slider({ value, min, max, step, onChange }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return <input type="range" className="h-6 w-full accent-amber-400" value={value} min={min} max={max} step={step} onChange={(e) => onChange(parseFloat(e.target.value))} />;
}

function Row({ icon, title, sub, children }: { icon: React.ReactNode; title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-amber-300">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-black tracking-wide">{title}</div>
        <div className="text-[10.5px] leading-snug text-white/55">{sub}</div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function SettingsPanel({ save, setSave, onClose }: Props) {
  const s = save.settings;
  const upd = (p: Partial<Settings>) => setSave({ ...save, settings: { ...s, ...p } });
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const doRedeem = () => {
    const r = redeem(code, save);
    setMsg({ ok: r.ok, text: r.msg });
    if (r.ok) {
      setSave(r.save);
      setCode("");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" onPointerDown={onClose}>
      <div
        className="flex max-h-[94vh] w-[min(94vw,440px)] flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#14141c]/97 text-white shadow-2xl"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="text-lg font-black italic tracking-tight">SETTINGS</div>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 active:scale-90" aria-label="Close settings">
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
          <Row icon={<Users size={17} />} title="PEOPLE TALKING" sub="Citizens, police and soldiers speak (with subtitles)">
            <Toggle on={s.npcTalk} onChange={(v) => upd({ npcTalk: v })} />
          </Row>
          <Row icon={<User size={17} />} title="YOUR VOICE" sub="Your character grunts when hurt">
            <Toggle on={s.playerVoice} onChange={(v) => upd({ playerVoice: v })} />
          </Row>
          <Row icon={<Gauge size={17} />} title="LOOK SENSITIVITY" sub={`How fast the camera turns — ${s.sens.toFixed(2)}×`}>
            <div className="w-32">
              <Slider value={s.sens} min={0.4} max={2} step={0.05} onChange={(v) => upd({ sens: v })} />
            </div>
          </Row>
          <Row icon={<Volume2 size={17} />} title="SOUND VOLUME" sub={`Gunshots, engines, crashes — ${Math.round(s.sfx * 100)}%`}>
            <div className="w-32">
              <Slider value={s.sfx} min={0} max={1} step={0.05} onChange={(v) => upd({ sfx: v })} />
            </div>
          </Row>
          <Row icon={<Sliders size={17} />} title="MUSIC VOLUME" sub={`Background / disco music — ${Math.round(s.music * 100)}%`}>
            <div className="w-32">
              <Slider value={s.music} min={0} max={1} step={0.05} onChange={(v) => upd({ music: v })} />
            </div>
          </Row>


          <div className="rounded-xl border border-amber-300/25 bg-amber-400/5 p-3">
            <div className="mb-1.5 flex items-center gap-2 text-[13px] font-black tracking-wide text-amber-300">
              <Gift size={16} /> PROMO CODE
            </div>
            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setMsg(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") doRedeem();
                }}
                spellCheck={false}
                autoCapitalize="none"
                autoComplete="off"
                placeholder="Enter your code"
                className="min-w-0 flex-1 rounded-lg border border-white/25 bg-black/50 px-3 py-2 text-sm font-bold tracking-wider text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-white/35 focus:border-amber-300 focus:outline-none "
              />
              <button
                onClick={doRedeem}
                disabled={!code.trim()}
                className="rounded-lg bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-2 text-sm font-black tracking-widest text-black active:scale-95 disabled:from-white/20 disabled:to-white/10 disabled:text-white/50"
              >
                REDEEM
              </button>
            </div>
            {msg && <div className={`mt-2 text-[11.5px] font-bold ${msg.ok ? "text-emerald-300" : "text-red-300"}`}>{msg.text}</div>}
          </div>
        </div>

        <div className="border-t border-white/10 p-3">
          <button onClick={onClose} className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-black tracking-widest text-black active:scale-95">
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
