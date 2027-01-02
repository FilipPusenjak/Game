// Everything one hears. Nothing is recorded: noise, strings and voices of an organ are worked out while the game runs.
type Loop = { g: GainNode; f?: BiquadFilterNode; f2?: BiquadFilterNode; o?: OscillatorNode[] };
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Slow chords, each four bars long. The bass, and what lies over it. */
const TUNES: Record<string, { beat: number; chords: number[][]; runs: boolean }> = {
  space: { beat: 1.5, runs: false, chords: [[38, 57, 62, 65, 69], [34, 58, 62, 65, 70], [41, 57, 60, 65, 69], [36, 55, 60, 64, 67]] },
  fall: { beat: 0.36, runs: true, chords: [[38, 50, 57, 62, 65], [38, 50, 58, 62, 65], [34, 50, 58, 62, 67], [33, 49, 57, 61, 64]] },
  grief: { beat: 1.7, runs: false, chords: [[38, 57, 62, 64, 69], [36, 55, 62, 64, 67], [34, 53, 58, 62, 69], [33, 52, 57, 61, 64]] },
  night: { beat: 0.62, runs: true, chords: [[38, 50, 57, 60, 65], [38, 50, 55, 60, 64], [34, 46, 57, 62, 65], [31, 50, 55, 58, 62]] },
  late: { beat: 0.34, runs: true, chords: [[38, 57, 62, 65, 69], [39, 58, 62, 67, 70], [34, 58, 62, 65, 70], [33, 57, 61, 64, 69]] },
  deep: { beat: 1.25, runs: false, chords: [[31, 50, 55, 58, 65], [29, 48, 53, 60, 64], [34, 50, 53, 58, 65], [26, 45, 50, 57, 64]] },
  dawn: { beat: 0.9, runs: true, chords: [[38, 57, 62, 66, 69], [43, 59, 62, 67, 71], [35, 54, 59, 62, 66], [33, 57, 61, 64, 69]] },
};
export class Sound {
  private c?: AudioContext;
  private out!: GainNode;
  private fx!: GainNode;
  private music!: GainNode;
  private hall!: ConvolverNode;
  private white!: AudioBuffer;
  private loops = new Map<string, Loop>();
  private tune = '';
  private bar = 0;
  private next = 0;
  private force = 0.5;
  volume = 0.8;
  /** Browsers allow sound only after the first click. */
  wake() {
    if (this.c) { void this.c.resume(); return; }
    const c = (this.c = new AudioContext());
    const squeeze = c.createDynamicsCompressor();
    squeeze.threshold.value = -14; squeeze.ratio.value = 5; squeeze.attack.value = 0.004; squeeze.release.value = 0.25;
    this.out = c.createGain(); this.out.gain.value = this.volume;
    this.fx = c.createGain(); this.music = c.createGain(); this.music.gain.value = 0.55;
    this.white = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.white.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A very large room
    const r = c.createBuffer(2, c.sampleRate * 3.6, c.sampleRate);
    for (let k = 0; k < 2; k++) { const q = r.getChannelData(k); let low = 0; for (let i = 0; i < q.length; i++) { const t = i / q.length; low += (Math.random() * 2 - 1 - low) * (0.5 - 0.42 * t); q[i] = low * (1 - t) ** 2.6; } }
    this.hall = c.createConvolver(); this.hall.buffer = r;
    const wet = c.createGain(); wet.gain.value = 0.85;
    this.hall.connect(wet).connect(squeeze);
    this.music.connect(squeeze); this.music.connect(this.hall); this.fx.connect(squeeze); squeeze.connect(this.out).connect(c.destination);
    this.loop('roar', 'noise', 420, 'lowpass'); this.loop('rumble', 'noise', 90, 'lowpass'); this.loop('wind', 'noise', 500, 'bandpass', 0.7); this.loop('hiss', 'noise', 3200, 'bandpass', 0.5);
    this.loop('motor', 'saw', 260, 'lowpass'); this.loop('grit', 'noise', 900, 'bandpass', 0.6); this.loop('breath', 'noise', 900, 'bandpass', 1.1); this.loop('hum', 'hum', 400, 'lowpass');
  }
  setVolume(v: number) { this.volume = v; if (this.c) this.out.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }
  sleep(on: boolean) { if (this.c) void (on ? this.c.suspend() : this.c.resume()); }
  private loop(name: string, kind: 'noise' | 'saw' | 'hum', f: number, type: BiquadFilterType, q = 0.4) {
    const c = this.c!;
    const g = c.createGain(); g.gain.value = 0;
    const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
    const l: Loop = { g, f: b };
    if (kind === 'noise') { const s = c.createBufferSource(); s.buffer = this.white; s.loop = true; s.playbackRate.value = name === 'rumble' ? 0.5 : 1; s.connect(b); s.start(0, Math.random() * 2); }
    else { l.o = (kind === 'saw' ? [46, 46.7, 92.4] : [50, 100, 150.3]).map((n, i) => { const o = c.createOscillator(); o.type = kind === 'saw' ? 'sawtooth' : 'sine'; o.frequency.value = n; const a = c.createGain(); a.gain.value = [0.5, 0.4, 0.2][i]; o.connect(a).connect(b); o.start(); return o; }); }
    b.connect(g).connect(this.fx);
    this.loops.set(name, l);
  }
  /** A lasting sound: how loud, and how high. */
  hold(name: string, loud: number, f?: number, slow = 0.12) {
    const l = this.loops.get(name);
    if (!l || !this.c) return;
    l.g.gain.setTargetAtTime(Math.max(0, loud), this.c.currentTime, slow);
    if (f) { if (l.o) l.o.forEach((o, i) => o.frequency.setTargetAtTime(f * [1, 1.013, 2.01][i], this.c!.currentTime, 0.08)); else l.f!.frequency.setTargetAtTime(f, this.c.currentTime, slow); }
  }
  still() { for (const k of this.loops.keys()) this.hold(k, 0); }
  private burst(loud: number, long: number, f: number, to = f, type: BiquadFilterType = 'lowpass', q = 0.5, wait = 0, hall = false) {
    if (!this.c) return;
    const t = this.c.currentTime + wait;
    const s = this.c.createBufferSource(); s.buffer = this.white; s.loop = true;
    const b = this.c.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + long);
    const g = this.c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + Math.min(0.012, long * 0.2)); g.gain.exponentialRampToValueAtTime(0.0006, t + long);
    s.connect(b).connect(g).connect(this.fx); if (hall) g.connect(this.hall);
    s.start(t, Math.random() * 2); s.stop(t + long + 0.05);
  }
  private tone(loud: number, long: number, f: number, to = f, type: OscillatorType = 'sine', wait = 0, hall = false) {
    if (!this.c) return;
    const t = this.c.currentTime + wait;
    const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(18, to), t + long);
    const g = this.c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + Math.min(0.01, long * 0.2)); g.gain.exponentialRampToValueAtTime(0.0006, t + long);
    o.connect(g).connect(this.fx); if (hall) g.connect(this.hall);
    o.start(t); o.stop(t + long + 0.05);
  }
  /** The radio opens or closes, with a voice that one cannot make out behind the words. */
  click(on: boolean, who = '', long = 0) {
    if (who === 'none') return;
    this.burst(0.05, 0.09, 2600, 1500, 'bandpass', 1.2);
    this.tone(0.035, 0.13, on ? 2525 : 2475, on ? 2525 : 2475, 'sine', 0.05);
    if (!on || !this.c) return;
    this.burst(0.012, long, 2000, 2100, 'bandpass', 0.8);
  }
  boom(size = 1) { this.tone(0.7 * size, 1.9, 74, 24, 'sine', 0, true); this.burst(0.75 * size, 2.6, 900, 60, 'lowpass', 0.5, 0, true); this.burst(0.4 * size, 0.5, 3000, 300, 'lowpass', 0.5); }
  thud(size = 1) { this.tone(0.5 * size, 0.28, 95, 36); this.burst(0.42 * size, 0.24, 700, 110); }
  clank(size = 1) { for (const [f, l] of [[412, 0.5], [1003, 0.32], [1610, 0.2], [2390, 0.13]]) this.tone((0.07 * size * 400) / (f ** 0.9 * 0.55 + 100), l, f, f * 0.995, 'triangle', 0, true); this.burst(0.16 * size, 0.05, 3000, 1200, 'bandpass', 0.8); }
  step(soft = 1) { this.burst(0.1 * soft, 0.11, 620 + Math.random() * 250, 220, 'lowpass', 0.6); this.burst(0.035 * soft, 0.07, 2400, 1500, 'bandpass', 0.8, 0.02); }
  beep(f = 980, loud = 0.06, long = 0.09) { this.tone(loud, long, f, f, 'sine'); }
  alarm() { for (const i of [0, 1]) { this.tone(0.075, 0.16, 740, 740, 'square', i * 0.22); } }
  ping() { this.tone(0.045, 1.1, 1318, 1318, 'sine', 0, true); }
  whoosh(size = 1) { this.burst(0.5 * size, 0.9, 300, 2200, 'bandpass', 0.7); this.burst(0.45 * size, 1.5, 1700, 130, 'bandpass', 0.6, 0.35, true); }
  /** A spark jumps, close by. */
  crack(size = 1) { this.burst(0.8 * size, 0.07, 6500, 1800, 'highpass', 0.4); for (let i = 1; i < 6; i++) this.burst(0.3 * size * Math.random(), 0.03, 4000 + Math.random() * 3000, 2000, 'bandpass', 0.9, i * 0.035 + Math.random() * 0.03); this.burst(0.7 * size, 1.9, 1200, 70, 'lowpass', 0.5, 0.05, true); this.tone(0.5 * size, 1.1, 90, 30, 'sine', 0.05, true); }
  /** The air is charged: small ticks, close to the ear. */
  tick(loud = 1) { this.burst(0.07 * loud, 0.018, 5200 + Math.random() * 2500, 3000, 'bandpass', 1.4); }
  /** A heavy switch. */
  lever(on: boolean) { this.burst(0.3, 0.035, 2600, 900, 'bandpass', 0.8); this.tone(0.2, 0.12, on ? 190 : 130, on ? 120 : 60, 'triangle', 0.01); this.burst(0.2, 0.05, 1500, 500, 'bandpass', 0.8, 0.06); }
  /** A breaker falls, and a deck goes dark. */
  dark() { this.tone(0.3, 1.6, 62, 30, 'sine', 0, true); this.burst(0.3, 0.07, 1800, 500); this.tone(0.1, 2.4, 196, 92, 'triangle', 0.05, true); }
  light() { this.burst(0.2, 0.05, 2200, 800); this.tone(0.14, 1.3, 98, 146.8, 'triangle', 0.02, true); this.tone(0.06, 2.2, 293.7, 293.7, 'sine', 0.1, true); }

  /** Which music, and how strongly it is played (0 to 1). */
  play(tune: string, force = 0.5) { this.force = force; if (tune === this.tune) return; this.tune = tune; this.bar = 0; if (this.c) this.next = Math.max(this.next, this.c.currentTime + 0.1); }
  get playing() { return this.tune; }
  /** One pipe of the organ. */
  private pipe(n: number, at: number, long: number, loud: number, soft: number, pan = 0) {
    const c = this.c!;
    const g = c.createGain(); const p = c.createStereoPanner(); p.pan.value = pan;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + soft); g.gain.setValueAtTime(loud, at + Math.max(soft, long * 0.6)); g.gain.linearRampToValueAtTime(0, at + long);
    const f = hz(n);
    for (const [k, a] of [[1, 1], [2, 0.46], [3, 0.16], [4, 0.13], [6, 0.04]]) { const o = c.createOscillator(); o.frequency.value = f * k * (1 + (k - 1) * 0.0004); const q = c.createGain(); q.gain.value = a; o.connect(q).connect(g); o.start(at); o.stop(at + long + 0.05); }
    g.connect(p).connect(this.music);
  }
  /** Writes the music a little ahead. Call it all the time. */
  score() {
    const c = this.c;
    if (!c || c.state !== 'running') return;
    const t = TUNES[this.tune];
    if (!t) return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    if (this.next > c.currentTime + 0.6) return;
    const chord = t.chords[this.bar % t.chords.length];
    const beats = t.runs ? 16 : 4;
    const long = t.beat * beats;
    const f = this.force;
    const at = this.next;
    this.pipe(chord[0], at, long * 1.12, 0.13 * (0.5 + f * 0.6), t.runs ? 0.25 : 1.2);
    if (f > 0.45) this.pipe(chord[0] - 12, at, long * 1.1, 0.12 * f, 0.5);
    chord.slice(1).forEach((n, i) => this.pipe(n, at + (t.runs ? 0 : i * 0.05), long * 1.15, 0.026 * (0.5 + f * 0.5), long * 0.3, (i - 1.5) * 0.35));
    if (t.runs) {
      const order = [1, 3, 2, 4, 3, 2, 4, 1, 3, 4, 2, 3, 4, 3, 2, 3];
      for (let i = 0; i < beats; i++) { if (f < 0.35 && i % 2) continue; const n = chord[order[i]] + (f > 0.7 && i % 4 === 3 ? 12 : 0) + (this.bar % 8 > 3 && i % 8 === 6 ? 12 : 0); this.pipe(n + 12, at + i * t.beat, t.beat * 1.9, 0.034 * (0.35 + f) * (i % 4 ? 0.8 : 1.1), 0.02, Math.sin(i * 1.3) * 0.4); }
      if (f > 0.75) for (let i = 0; i < beats; i += 4) { const w = at + i * t.beat - c.currentTime; this.tone(0.2 * f, 0.5, 58, 34, 'sine', Math.max(0, w)); }
    } else if (f > 0.3) { const n = [chord[4], chord[3] + 12, chord[2] + 12, chord[4]][this.bar % 4]; this.pipe(n + 12, at + t.beat, t.beat * 2.6, 0.03 * f, 0.5, 0.2); }
    this.bar++;
    this.next = at + long;
  }
}
