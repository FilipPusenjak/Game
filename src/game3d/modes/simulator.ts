// Jun's simulator: a landing in its purest form, against the clock and against oneself.
import words from '../data/landings.json';
import type { Play } from '../play';
import type { KeptFlight } from '../save';
import { heightOver, type Flight } from '../rules/flight';
import { gustNow, keepPlace, placeAt, practiceStars, SIMULATOR, TRACE, whenAt, type Kind, type Practice } from '../rules/landings';
import { PAD } from '../rules/land';
import { smooth } from '../rules/noise';
import { Ghost } from '../scene/ghost';
import type { Night } from '../scene/night';
import { Threads } from '../scene/veil';
import { V } from '../world';
import { Landing } from './landing';
import type { Noise, Shot } from './mode';
import { Radio, type Says } from './says';

export class Simulator extends Landing {
  /** where the ship was, ten times a second */
  trace: number[] = [];
  /** one pressed R, or Escape */
  private practice: Practice;
  private ghost: Ghost | null = null;
  private sand: Threads | null = null;
  private radio: Radio;
  private lead: number | null = null;
  private far = 9;
  constructor(p: Play, private kind: Kind, private best: KeptFlight | null, private night: Night | null, private first: boolean, told: { goal?: string; during?: Says } = {}) {
    super(p, { pad: SIMULATOR[kind].pad, from: SIMULATOR[kind].from, goal: told.goal ?? words.simulator.goal });
    this.practice = SIMULATOR[kind];
    this.radio = new Radio(p.talk, { ...words.simulator.during, ...told.during });
  }
  begin() {
    super.begin();
    const w = this.w;
    if (this.best) {
      this.ghost = new Ghost();
      w.scene.add(this.ghost.ship);
    }
    if (this.kind === 'wind') {
      this.sand = new Threads(w.land, PAD, 420, '#fff0df', 2.2);
      w.scene.add(this.sand.mesh);
    }
    if (this.night) { w.target.visible = false; this.night.ring.on = 1; }
  }
  end() {
    super.end();
    this.ghost?.remove();
    this.sand?.remove();
  }
  protected stars(hit: NonNullable<Flight['hit']>, time: number) { return practiceStars(this.kind, hit, time); }
  protected every(f: Flight) {
    if (this.trace.length / TRACE.size <= f.time / TRACE.step || f.how !== 'flying') keepPlace(this.trace, f);
  }
  press(code: string) { if (code === 'KeyR' && !this.answer) this.answer = { how: 'broken', stars: 0, speed: 0, off: 0, time: -1 }; }

  move(dt: number): Noise {
    const noise = super.move(dt);
    const w = this.w;
    const f = w.f;
    if (this.first && this.t > 0.4) this.radio.say(this.kind, 3.6);
    if (this.best && this.ghost) {
      const last = this.best.trace.length / TRACE.size - 1;
      const at = placeAt(this.best.trace, Math.min(f.time, (last - 0.01) * TRACE.step));
      if (at) {
        this.far += (Math.hypot(at.x - f.x, at.y - f.y, at.z - f.z) - this.far) * Math.min(1, dt * 6);
        this.ghost.set(at, w.shipTurn, smooth(62, 30, at.y), w.time, this.far, w.stage.camera.position.distanceTo(V(at.x, at.y + 9, at.z)));
        this.ghost.ship.visible = f.how === 'flying' || this.far > 6;
      }
      if (f.how === 'flying' && f.time > 1) {
        const lead = whenAt(this.best.trace, f.y) - f.time;
        this.lead = lead;
        if (f.time > 7 && heightOver(f, w.land) > 25 && this.radio.quiet) {
          if (lead > 0.8) this.radio.say('ghost', 2.6);
          if (lead < -1.5) this.radio.say('behind', 3);
        }
      }
    }
    const g = gustNow(this.practice.gusts, f.time);
    this.sand?.move(dt, w.time, {
      at: V(f.x, 0, f.z), half: V(70, 34, 70), wind: V(g?.x ?? 1, 0, g?.z ?? 0).multiplyScalar(g ? 24 : 2),
      much: g && f.how === 'flying' ? 0.95 * smooth(g.at - 1.1, g.at - 0.5, f.time) * (1 - smooth(g.at + g.long - 0.5, g.at + g.long, f.time)) : 0,
    }, 1);
    // Whole clouds of it, from the side where the wind comes from.
    if (g && f.how === 'flying' && Math.random() < dt * 55) {
      const s = (Math.random() - 0.5) * 110;
      w.dust.puff({ at: w.ground(f.x - g.x * 45 - g.z * s, f.z - g.z * 45 + g.x * s, 1 + Math.random() * 16), speed: V(g.x * 46, 1.5, g.z * 46), n: 2, spread: 4, size: 3, grows: 9, life: 1.9, a: 0.3, color: '#f0b98e', drag: 0.1 });
    }
    return { ...noise, wind: Math.max(noise.wind ?? 0, g ? 0.85 : 0) };
  }
  shoot(shot: Shot, dt: number) {
    super.shoot(shot, dt);
    // The ship stays below the words at the top of the screen.
    shot.aim.y += 13 * smooth(20, 90, heightOver(this.w.f, this.w.land));
  }
  card() {
    const c = super.card();
    const f = this.w.f;
    const g = gustNow(this.practice.gusts, f.time);
    // Whoever has done it once has to know by themselves when to brake.
    return { ...c, burn: c.burn && !this.best, time: f.time, lead: this.lead, wind: g ? { ...this.onScreen(g.x, g.z), now: f.time > g.at } : null };
  }
}
