// Placing buildings: a tray of crates below, the ground above, and a label that says what a place is worth.
import * as THREE from 'three';
import { play as sound } from '../../ui/sound/player';
import { clamp } from '../rules/noise';
import { BUILDINGS, buildingOf, givesAt, GOODS, middle, spotAt, sums, type Spot, type Stands } from '../rules/town';
import { makeCrate } from '../scene/models';
import type { Play } from '../play';
import type { Card, Tip } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';
import { Orbit } from './orbit';

const WRAP: Record<string, string> = { home: '#e4572e', iceWorks: '#8fd0e2', greenhouse: '#4f9a3f', solarField: '#1f4583', radioMast: '#ffb52e' };

export interface Site {
  /** what still has to be placed, one word for each crate */
  boxes: string[];
  people: number;
  goal: string;
  /** what the last button says */
  done: string;
  /** one may only go on when everybody has enough of everything */
  strict?: boolean;
  /** a town that somebody else would build */
  plan?: Stands[];
  /** called after every change, when nothing flies about any more or when it was just placed */
  judge?: (town: Stands[], left: string[]) => void;
}

export class Building extends Mode<'done'> {
  picked: string | null = null;
  orbit = new Orbit(-0.42, 0.8, 96, { x: 0, z: -4 });
  private spot: Spot | null = null;
  private crates: { g: THREE.Group; id: string }[] = [];
  private static number = 10;
  constructor(p: Play, public site: Site) { super(p); }

  begin() {
    const w = this.w;
    const a0 = w.shipTurn + 1.1;
    this.site.boxes.forEach((id, i) => {
      const g = makeCrate(WRAP[id] ?? '#e4572e');
      const a = a0 + i * 0.3;
      g.position.copy(w.ground(w.f.x + Math.sin(a) * 14, w.f.z + Math.cos(a) * 14));
      g.rotation.y = i * 0.7;
      w.scene.add(g);
      this.crates.push({ g, id });
    });
  }
  end() {
    for (const c of this.crates) this.w.scene.remove(c.g);
    this.crates = [];
    this.w.town.showSquares(false, []);
    this.w.town.hover(null, null, false, 0);
  }

  // ---------- what one can do ----------

  /** The button puts a crate down again on the second click. The key always takes it. */
  pick = (id: string, always = false) => {
    if (!this.site.boxes.includes(id)) return;
    if (this.p.talk.queue.length) this.p.talk.clear();
    this.picked = this.picked === id && !always ? null : id;
    this.p.look();
  };
  private can(s: Spot | null) { return !!s && this.w.town.free.some(q => q.i === s.i && q.j === s.j) && !this.w.stands.some(t => t.i === s.i && t.j === s.j); }
  place(id: string, s: Spot) {
    const w = this.w;
    const it: Stands = { id, i: s.i, j: s.j, n: Building.number++ };
    const crate = this.crates.find(c => c.id === id);
    const from = crate ? crate.g.position.clone() : w.ground(w.f.x + 12, w.f.z);
    if (crate) {
      w.scene.remove(crate.g);
      this.crates = this.crates.filter(c => c !== crate);
    }
    this.site.boxes.splice(this.site.boxes.indexOf(id), 1);
    w.stands.push(it);
    w.town.add(it, from);
    sound('drive');
    if (!this.site.boxes.includes(id)) this.picked = null;
    const at = middle(s);
    [...w.people.values()].filter(p => p.free && p.model.visible).slice(0, 3)
      .forEach((p, i) => p.go(at.x + Math.cos(i * 2 + 1) * 8, at.z + Math.sin(i * 2 + 1) * 8, () => { p.face(at.x, at.z); p.do('work', 3); }));
    this.site.judge?.(w.stands, this.site.boxes);
    this.p.look();
  }
  private lift(s: Stands, hold = true) {
    const w = this.w;
    const at = w.town.remove(s);
    w.stands = w.stands.filter(t => t !== s);
    this.site.boxes.push(s.id);
    if (at) w.dust.puff({ at: at.add(V(0, 1, 0)), n: 24, spread: 7, size: 2.5, grows: 4, life: 1, color: '#e0986a', a: 0.4, drag: 2 });
    sound('crate');
    if (hold) this.picked = s.id;
    this.site.judge?.(w.stands, this.site.boxes);
  }
  /** Whoever would rather not build lets Uma do it. */
  helper = () => {
    const { plan } = this.site;
    if (!plan) return;
    this.picked = null;
    this.p.talk.clear();
    for (const s of [...this.w.stands]) this.lift(s, false);
    plan.forEach((s, i) => this.p.later(i * 0.45, () => { if (this.p.mode === this && this.can(s)) this.place(s.id, s); }));
  };
  get enough() { return sums(this.w.stands, this.site.people).enough; }
  get ready() { return !this.w.town.busy && !(this.site.strict && (this.site.boxes.length > 0 || !this.enough)); }
  finish = () => { if (this.ready) this.answer = 'done'; };

  press(code: string) {
    const shown = this.shown();
    const n = Number(code.replace('Digit', ''));
    if (n >= 1 && n <= shown.length) this.pick(shown[n - 1], true);
  }
  /** Escape puts the crate down before it stops the game. */
  drop() {
    if (!this.picked) return false;
    this.picked = null;
    return true;
  }
  click(x: number, y: number) {
    const w = this.w;
    const at = w.hit(x, y);
    const s = at && spotAt(at.x, at.z);
    if (this.picked) {
      if (s && this.can(s)) this.place(this.picked, s);
      return;
    }
    const who = w.whoAt(x, y);
    if (who) { this.p.chat(who); return; }
    const there = s && w.stands.find(t => t.i === s.i && t.j === s.j);
    if (there && !w.town.busy) this.lift(there);
  }
  drag(dx: number, dy: number) { this.orbit.drag(dx, dy); }
  wheel(dy: number) { this.orbit.wheel(dy); }

  // ---------- every moment ----------

  move(dt: number): Noise {
    const { w, hands: h } = this;
    this.orbit.move(dt, h);
    this.spot = null;
    if (h.mouse.inside && !h.dragging) {
      const at = w.hit(h.mouse.x, h.mouse.y);
      const s = at ? spotAt(at.x, at.z) : null;
      if (s && Math.hypot(s.i, s.j) <= 6) this.spot = s;
    }
    w.town.showSquares(!!this.picked, w.stands);
    w.town.hover(this.picked, this.spot, this.can(this.spot), w.time);
    return {};
  }
  shoot(shot: Shot) {
    this.orbit.shoot(shot, this.w);
    shot.speed = this.t < 1.6 ? 2.2 : 6;
    shot.model = 0.55;
  }

  private tip(): Tip | null {
    const { x, y, inside } = this.hands.mouse;
    const { w, spot } = this;
    if (!inside || !spot || this.hands.dragging) return null;
    const here = w.stands.find(t => t.i === spot.i && t.j === spot.j);
    const words = (id: string, others: Stands[]) => {
      const { gives, why } = givesAt(id, spot, others);
      return [...GOODS.filter(g => gives[g] > 0).map(g => `${gives[g]} ${g}`), ...why];
    };
    if (here && !this.picked) return { x, y, title: buildingOf(here.id).name, lines: [...words(here.id, w.stands.filter(t => t !== here)), 'Click to move it'], good: true };
    if (!this.picked) return null;
    if (!this.can(spot)) return { x, y, title: here ? 'Something stands here' : 'Too steep', lines: [], good: false };
    const say = words(this.picked, w.stands);
    // Neighbours can gain from it too.
    const now = sums(w.stands);
    const then = sums([...w.stands, { id: this.picked, ...spot, n: -1 }]);
    const own = givesAt(this.picked, spot, w.stands).gives;
    for (const g of GOODS) {
      const more = then.has[g] - now.has[g] - own[g];
      if (more > 0) say.push(`+${more} ${g} for a neighbour`);
    }
    return { x, y, title: buildingOf(this.picked).name, lines: say, good: true };
  }
  /** Every kind of crate that came with this load, also when the last one is placed. */
  private kinds: string[] = [];
  private shown() {
    for (const id of this.site.boxes) if (!this.kinds.includes(id)) this.kinds.push(id);
    return BUILDINGS.map(b => b.id).filter(id => this.kinds.includes(id));
  }
  goal() { return this.site.boxes.length ? this.site.goal : 'Is everybody happy here?'; }
  card(): Card {
    const { site, w } = this;
    return {
      kind: 'build', sums: sums(w.stands, site.people), people: site.people, picked: this.picked, tip: this.tip(),
      tray: this.shown().map(id => ({ id, n: site.boxes.filter(b => b === id).length })),
      left: site.boxes.length, ready: this.ready, done: site.done, helper: !!site.plan,
    };
  }
  hourFor(n: number) { return clamp(10 + n * 0.75, 0, 17); }
}
