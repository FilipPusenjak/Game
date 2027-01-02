// How sharp the picture can be on this computer. It is measured while one plays, and it goes both ways:
// sharper as soon as there is time for it, and simpler only if that really helps.
/** One rung of the ladder: which level (see FINES), and which part of its points. */
export const RUNGS: { fine: number; share: number }[] = [{ fine: 2, share: 1 }, { fine: 2, share: 0.7 }, { fine: 2, share: 0.5 }, { fine: 1, share: 1 }, { fine: 1, share: 0.7 }, { fine: 0, share: 1 }, { fine: 0, share: 0.7 }];
const SLOW = 24, FAST = 18.6, LOOK = 1500, REST = 800;
export class Pace {
  rung = 0;
  /** milliseconds between two pictures, as an average */
  now = 16;
  private sum = 0; private n = 0;
  /** the first moments after a change say nothing */
  private rest = 2500;
  /** how long it has been quick enough, and how long that has to last before something sharper is tried */
  private good = 0; private wait = 9000;
  /** it does not get simpler for so long, because that was no use */
  private hold = 0;
  private from?: { rung: number; pace: number };
  private tried = 0;
  /** One picture took so long. Says which rung is right now, if that has changed. */
  add(ms: number): number | undefined {
    if (ms > 250) return;
    this.now += (ms - this.now) * 0.05;
    this.hold = Math.max(0, this.hold - ms);
    this.tried = Math.max(0, this.tried - ms);
    if (this.rest > 0) { this.rest -= ms; return; }
    // One long picture, when something new is loaded, does not count for much.
    this.sum += Math.min(ms, 70); this.n++;
    if (this.sum < LOOK) return;
    const pace = this.sum / this.n;
    this.sum = this.n = 0;
    if (pace > SLOW) {
      this.good = 0;
      // The sharper picture was too much after all.
      if (this.tried > 0) { this.tried = 0; this.wait = Math.min(120000, this.wait * 2.5); return this.to(this.rung + 1); }
      if (this.hold > 0) return;
      this.from ??= { rung: this.rung, pace };
      // Two steps down and not quicker: then it is not the painting. A browser that saves power paints 30 times a second, however little there is to do.
      if (this.rung >= this.from.rung + 2 && pace > this.from.pace * 0.9) { const back = this.from.rung; this.from = undefined; this.hold = 90000; return this.to(back); }
      if (this.rung >= this.from.rung + 2) this.from = { rung: this.rung, pace };
      return this.to(this.rung + 1);
    }
    this.from = undefined;
    this.good = pace < FAST ? this.good + LOOK : 0;
    // Only the sharpness comes back while one plays. Another level would mean that the land is built again.
    if (this.good >= this.wait && this.rung > 0 && RUNGS[this.rung - 1].fine === RUNGS[this.rung].fine) { this.tried = 6000; return this.to(this.rung - 1); }
  }
  /** A new mission begins: one more try. */
  again() { this.rest = 2500; this.sum = this.n = this.good = 0; this.from = undefined; if (this.rung > 0) { this.rung--; this.tried = 9000; } return this.rung; }
  private to(rung: number) { this.good = 0; this.rest = REST; const r = Math.max(0, Math.min(RUNGS.length - 1, rung)); if (r === this.rung) { this.hold = 30000; return; } return (this.rung = r); }
}
