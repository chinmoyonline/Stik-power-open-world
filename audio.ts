// Fully procedural WebAudio sound effects (works offline, no audio files).
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Sfx {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  noise: AudioBuffer | null = null;
  enabled = true;
  private engineGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private lastStep = 0;

  init() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.7 : 0;
    this.master.connect(ctx.destination);
    // echo bus (caves, vaults): a feedback delay tapped from the master output
    this.echoSend = ctx.createGain();
    this.echoSend.gain.value = 0;
    const dl = ctx.createDelay(1.0);
    dl.delayTime.value = 0.23;
    const fb = ctx.createGain();
    fb.gain.value = 0.52;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2400;
    this.master.connect(this.echoSend);
    this.echoSend.connect(dl);
    dl.connect(lp);
    lp.connect(fb);
    fb.connect(dl);
    lp.connect(ctx.destination);

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // engine
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 500;
    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc1.type = "sawtooth";
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = "square";
    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc1.start();
    this.engineOsc2.start();

    // siren
    this.sirenGain = ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc = ctx.createOscillator();
    this.sirenOsc.type = "triangle";
    const sf = ctx.createBiquadFilter();
    sf.type = "lowpass";
    sf.frequency.value = 2200;
    this.sirenOsc.connect(sf);
    sf.connect(this.sirenGain);
    this.sirenGain.connect(this.master);
    this.sirenOsc.start();

    // horn
    this.hornGain = ctx.createGain();
    this.hornGain.gain.value = 0;
    const h1 = ctx.createOscillator();
    h1.type = "square";
    h1.frequency.value = 415;
    const h2 = ctx.createOscillator();
    h2.type = "square";
    h2.frequency.value = 523;
    const hf = ctx.createBiquadFilter();
    hf.type = "lowpass";
    hf.frequency.value = 1400;
    h1.connect(hf);
    h2.connect(hf);
    hf.connect(this.hornGain);
    this.hornGain.connect(this.master);
    h1.start();
    h2.start();
    this.initExtra(ctx);
  }

  private rotorGain: GainNode | null = null;
  private rotorLfo: GainNode | null = null;
  private rumbleGain: GainNode | null = null;

  private initExtra(ctx: AudioContext) {
    if (!this.master || !this.noise) return;
    // helicopter rotor: looping noise through a low-pass, chopped by a ~13 Hz LFO
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 260;
    this.rotorGain = ctx.createGain();
    this.rotorGain.gain.value = 0;
    const lfo = ctx.createOscillator();
    lfo.type = "square";
    lfo.frequency.value = 13;
    this.rotorLfo = ctx.createGain();
    this.rotorLfo.gain.value = 0;
    lfo.connect(this.rotorLfo);
    this.rotorLfo.connect(this.rotorGain.gain);
    src.connect(lp);
    lp.connect(this.rotorGain);
    this.rotorGain.connect(this.master);
    src.start();
    lfo.start();
    // train rumble
    const s2 = ctx.createBufferSource();
    s2.buffer = this.noise;
    s2.loop = true;
    const lp2 = ctx.createBiquadFilter();
    lp2.type = "lowpass";
    lp2.frequency.value = 110;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    s2.connect(lp2);
    lp2.connect(this.rumbleGain);
    this.rumbleGain.connect(this.master);
    s2.start();
  }

  rotor(vol: number) {
    if (!this.ctx || !this.rotorGain || !this.rotorLfo) return;
    const t = this.ctx.currentTime;
    const base = this.enabled ? vol * 0.5 : 0;
    this.rotorGain.gain.setTargetAtTime(base, t, 0.12);
    this.rotorLfo.gain.setTargetAtTime(base * 0.9, t, 0.12);
  }

  rumble(vol: number) {
    if (!this.ctx || !this.rumbleGain) return;
    this.rumbleGain.gain.setTargetAtTime(this.enabled ? vol * 0.7 : 0, this.ctx.currentTime, 0.2);
  }

  laser(vol: number) {
    this.thump(0.26 * vol, 2600, 380, 0.14);
    this.burst(0.1 * vol, 0.04, 7000, 2500);
  }

  bark(vol: number) {
    this.burst(0.5 * vol, 0.09, 1800, 350, 600);
    this.thump(0.42 * vol, 420, 230, 0.09);
    setTimeout(() => {
      this.burst(0.45 * vol, 0.08, 1700, 350, 600);
      this.thump(0.38 * vol, 380, 210, 0.08);
    }, 160);
  }

  yelp(vol: number) {
    this.thump(0.45 * vol, 1100, 480, 0.22);
    setTimeout(() => this.thump(0.35 * vol, 950, 450, 0.18), 130);
  }

  roar(vol: number) {
    this.burst(0.9 * vol, 1.0, 900, 0, 120);
    this.thump(0.8 * vol, 110, 45, 0.9);
  }

  trainHorn(vol: number) {
    if (!this.ctx || !this.master || !this.enabled || vol < 0.02) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * vol, t + 0.05);
    g.gain.setValueAtTime(0.16 * vol, t + 1.0);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 1300;
    for (const fr of [311, 392, 466]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = fr;
      o.connect(f);
      o.start(t);
      o.stop(t + 1.6);
    }
    f.connect(g);
    g.connect(this.master);
  }

  private echoSend: GainNode | null = null;
  setEcho(v: number) {
    if (this.echoSend && this.ctx) this.echoSend.gain.setTargetAtTime(clamp(v, 0, 1) * 0.95, this.ctx.currentTime, 0.2);
  }
  private duckMul = 1;
  sfxVol = 1;
  musicVol = 1;

  private applyMaster() {
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.enabled ? 0.7 * this.sfxVol * this.duckMul : 0, this.ctx.currentTime, 0.05);
  }

  setSfxVol(v: number) {
    this.sfxVol = clamp(v, 0, 1);
    this.applyMaster();
  }

  setMusicVol(v: number) {
    this.musicVol = clamp(v, 0, 1);
  }
  setDuck(m: number) {
    if (Math.abs(m - this.duckMul) < 0.01) return;
    this.duckMul = m;
    this.applyMaster();
  }

  setEnabled(v: boolean) {
    this.enabled = v;
    this.applyMaster();
  }

  /* ---------- disco club music (procedural, 124 bpm) ---------- */
  private clubBus: GainNode | null = null;
  private clubFilter: BiquadFilterNode | null = null;
  private clubNext = 0;
  private clubStep = 0;

  club(volIn: number) {
    const ctx = this.ctx;
    const vol = volIn * this.musicVol;
    if (!ctx || !this.master || !this.noise || !this.enabled) return;
    if (!this.clubBus) {
      this.clubFilter = ctx.createBiquadFilter();
      this.clubFilter.type = "lowpass";
      this.clubFilter.frequency.value = 400;
      this.clubBus = ctx.createGain();
      this.clubBus.gain.value = 0;
      this.clubFilter.connect(this.clubBus);
      this.clubBus.connect(this.master);
    }
    const t = ctx.currentTime;
    this.clubBus.gain.setTargetAtTime(vol * 0.9, t, 0.1);
    this.clubFilter!.frequency.setTargetAtTime(380 + 7000 * vol * vol, t, 0.1);
    if (vol < 0.02) {
      this.clubNext = t + 0.05;
      return;
    }
    const stepDur = 60 / 124 / 4;
    if (this.clubNext < t) this.clubNext = t + 0.03;
    while (this.clubNext < t + 0.14) {
      this.clubNote(this.clubStep & 15, this.clubNext);
      this.clubStep++;
      this.clubNext += stepDur;
    }
  }

  private clubNote(step: number, when: number) {
    const ctx = this.ctx!;
    const out = this.clubFilter!;
    const tone = (type: OscillatorType, f0: number, f1: number, dur: number, vol: number) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, when);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, when + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur);
      o.connect(g);
      g.connect(out);
      o.start(when);
      o.stop(when + dur + 0.02);
    };
    const noise = (hp: number, dur: number, vol: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const f = ctx.createBiquadFilter();
      f.type = "highpass";
      f.frequency.value = hp;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + dur);
      src.connect(f);
      f.connect(g);
      g.connect(out);
      src.start(when, Math.random());
      src.stop(when + dur + 0.02);
    };
    if (step % 4 === 0) tone("sine", 160, 42, 0.16, 1.0);
    if (step === 4 || step === 12) noise(1400, 0.12, 0.45);
    if (step % 2 === 1) noise(6500, 0.035, 0.22);
    if (step === 14) noise(5000, 0.12, 0.16);
    if (step % 4 === 2) {
      const bass = [55, 55, 65.4, 49][(step >> 2) & 3];
      tone("sawtooth", bass * 2, bass * 2, 0.17, 0.35);
    }
    if (step % 2 === 0) {
      const sc = [220, 261.6, 329.6, 392, 329.6, 261.6, 440, 392];
      const f = sc[(step >> 1) & 7];
      tone("square", f, f, 0.09, 0.08);
    }
  }

  whistle() {
    if (!this.ctx || !this.master || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(1500, t);
    o.frequency.exponentialRampToValueAtTime(2700, t + 0.35);
    o.frequency.exponentialRampToValueAtTime(2100, t + 0.8);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 9;
    const lg = ctx.createGain();
    lg.gain.value = 60;
    lfo.connect(lg);
    lg.connect(o.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.05);
    g.gain.setValueAtTime(0.3, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    lfo.start(t);
    o.stop(t + 0.9);
    lfo.stop(t + 0.9);
  }

  splash(vol = 1) {
    this.burst(0.2 * vol, 0.14, 3400, 400, 900);
  }

  glass(vol = 1) {
    this.burst(0.45 * vol, 0.2, 10000, 3000, 5000);
    for (let i = 0; i < 6; i++) setTimeout(() => this.thump(0.1 * vol, 4000 + Math.random() * 2500, 3000, 0.08), 30 + i * 42);
  }

  dragonRoar(vol = 1) {
    this.burst(0.9 * vol, 1.7, 1300, 0, 110);
    this.thump(0.9 * vol, 95, 32, 1.3);
    setTimeout(() => this.thump(0.5 * vol, 160, 60, 0.8), 150);
  }

  breath(vol = 1) {
    this.burst(0.8 * vol, 1.6, 3200, 250, 600);
  }

  setEnabledDummy() {
    /* keeps the class tidy for tooling */
  }

  private burst(vol: number, decay: number, lp: number, hp = 0, lpEnd = lp * 0.3) {
    if (!this.ctx || !this.master || !this.noise || !this.enabled || vol < 0.01) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = false;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(lp, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, lpEnd), t + decay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + decay);
    src.connect(f);
    let last: AudioNode = f;
    if (hp > 0) {
      const h = ctx.createBiquadFilter();
      h.type = "highpass";
      h.frequency.value = hp;
      f.connect(h);
      last = h;
    }
    last.connect(g);
    g.connect(this.master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + decay + 0.05);
  }

  private thump(vol: number, f0: number, f1: number, dur: number) {
    if (!this.ctx || !this.master || !this.enabled || vol < 0.01) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  shot(id: string, vol = 1) {
    switch (id) {
      case "pistol":
        this.burst(0.7 * vol, 0.13, 5000, 300);
        this.thump(0.5 * vol, 220, 60, 0.1);
        break;
      case "smg":
        this.burst(0.55 * vol, 0.08, 6000, 400);
        this.thump(0.35 * vol, 200, 70, 0.07);
        break;
      case "shotgun":
        this.burst(1.0 * vol, 0.35, 4200, 120);
        this.thump(0.8 * vol, 140, 40, 0.25);
        break;
      case "rifle":
        this.burst(0.8 * vol, 0.16, 4800, 200);
        this.thump(0.6 * vol, 160, 45, 0.14);
        break;
      case "rpg":
        this.burst(0.8 * vol, 0.7, 2500, 100, 150);
        this.thump(0.7 * vol, 120, 30, 0.4);
        break;
      default:
        this.burst(0.5 * vol, 0.1, 4000, 300);
    }
  }

  explosion(vol = 1) {
    this.burst(1.0 * vol, 1.8, 1400, 0, 90);
    this.thump(1.0 * vol, 90, 25, 1.0);
  }

  crash(vol = 1) {
    this.burst(0.8 * vol, 0.25, 2500, 100, 300);
    this.thump(0.6 * vol, 120, 40, 0.18);
  }

  hit(vol = 1) {
    this.thump(0.5 * vol, 160, 70, 0.1);
    this.burst(0.25 * vol, 0.06, 1800, 200);
  }

  /** Synthesised human voice ("Ahh!", "Ohh!", "Aaargh...") using vowel formants. */
  voice(vol: number, base: number, dur: number, vowel: "ah" | "oh" | "eh" = "ah") {
    if (!this.ctx || !this.master || !this.enabled || vol < 0.02) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const F = vowel === "ah" ? [730, 1090, 2440] : vowel === "oh" ? [570, 840, 2410] : [530, 1840, 2480];
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(base * 1.35, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, t + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 6 + Math.random() * 2;
    const lg = ctx.createGain();
    lg.gain.value = base * 0.04;
    lfo.connect(lg);
    lg.connect(osc.frequency);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.min(1.6, vol * 2.4), t + 0.035);
    env.gain.setValueAtTime(Math.min(1.6, vol * 2.4), t + dur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const Q = [5, 7, 9];
    const G = [1, 0.7, 0.35];
    F.forEach((f, i) => {
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(f * 1.08, t);
      bp.frequency.linearRampToValueAtTime(f * 0.9, t + dur);
      bp.Q.value = Q[i];
      const g = ctx.createGain();
      g.gain.value = G[i];
      osc.connect(bp);
      bp.connect(g);
      g.connect(env);
    });
    if (this.noise) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.value = 1400;
      hp.Q.value = 0.8;
      const ng = ctx.createGain();
      ng.gain.value = 0.18;
      src.connect(hp);
      hp.connect(ng);
      ng.connect(env);
      src.start(t, Math.random());
      src.stop(t + dur + 0.05);
    }
    env.connect(this.master);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }

  reload() {
    this.burst(0.25, 0.04, 6000, 2000);
    setTimeout(() => this.burst(0.3, 0.05, 5000, 1500), 450);
  }

  pickup() {
    if (!this.ctx || !this.master || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(660, t);
    o.frequency.setValueAtTime(990, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.3);
  }

  door() {
    this.thump(0.4, 180, 80, 0.08);
    this.burst(0.2, 0.05, 2500, 300);
  }

  step(now: number, vol = 0.1) {
    if (now - this.lastStep < 0.28) return;
    this.lastStep = now;
    this.burst(vol, 0.05, 900, 100);
  }

  engine(on: boolean, speed: number, throttle: number) {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter) return;
    const t = this.ctx.currentTime;
    const v = Math.abs(speed);
    const gear = Math.min(5, Math.floor(v / 9));
    const frac = (v - gear * 9) / 9;
    const f = 42 + frac * 62 + gear * 9 + throttle * 14;
    this.engineOsc1.frequency.setTargetAtTime(f, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(350 + f * 5 + throttle * 400, t, 0.05);
    this.engineGain.gain.setTargetAtTime(on ? 0.1 + throttle * 0.07 : 0, t, 0.08);
  }

  siren(vol: number, now: number) {
    if (!this.ctx || !this.sirenGain || !this.sirenOsc) return;
    const t = this.ctx.currentTime;
    const f = 850 + Math.sin(now * 5.5) * 200;
    this.sirenOsc.frequency.setTargetAtTime(f, t, 0.02);
    this.sirenGain.gain.setTargetAtTime(this.enabled ? vol * 0.09 : 0, t, 0.1);
  }

  horn(on: boolean) {
    if (!this.ctx || !this.hornGain) return;
    this.hornGain.gain.setTargetAtTime(on ? 0.12 : 0, this.ctx.currentTime, 0.02);
  }
}
