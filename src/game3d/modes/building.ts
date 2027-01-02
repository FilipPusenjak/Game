// Placing buildings. On the first day there is a tray of crates, and later there is Uma's bench with four boxes in front of it.
// Everything is decided in rules/game.ts. This file holds a game, shows it, and turns clicks into changes of it.
import type * as THREE from 'three';
import { play as sound } from '../../ui/sound/player';
import {
  benchToday, canGoBack, enough, giveBack, golden, householdOf, lift, mayTake, newGame, openBench, peopleOf, peopleSoon, place, take, takeUp, whyNot,
  type Box, type Game,
} from '../rules/game';
import { change, tell, type Change, type Line } from '../rules/tell';
import {
  BUILDINGS, buildingOf, givesAt, GOODS, isBeside, middle, same, SQUARES, spotAt, sums, wishes, YARDS, yards,
  type Soil, type Spot, type Stands, type Wishes, type Yard,
} from '../rules/town';
import { bestBox, bestSpot, nextBox } from '../rules/uma';
import { BENCH } from '../scene/bench';
import { makeCrate } from '../scene/models';
import { PlainYards, Signs, type Hint } from '../scene/signs';
import type { Play } from '../play';
import type { Card, Tip } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';
import { Orbit } from './orbit';

export interface Site {
  /** the chapter that is being played. Without one it is the first day, with nothing but boxes */
  game?: Game;
  /** Uma's bench may be opened, if she has anything today */
  bench?: boolean;
  /** called after every change, so that whoever keeps the game has the newest one */
  change?: (g: Game) => void;
  /** first day: what has to be placed, one word for each crate */
  boxes?: string[];
  people?: number;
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

/** What the houses may be able to do by themselves. Whatever is not there yet is left out, or drawn in a simple way. */
interface Houses {
  hover?(id: string | null, s: Spot | null, good: boolean, time: number, more?: { n?: number; red?: boolean; wishes?: Wishes | null }): void;
  golden?(ns: number[]): void; wishes?(n: number, w: Wishes | null): void; yards?(list: Yard[], ghosts?: Yard[]): void;
}

/** Shows a game as it is: every building, the ground, the yards and the golden windows. For a saved game and for a new morning. */
export function showGame(p: Play, g: Game) {
  const w = p.world;
  w.town.clear();
  w.stands = g.town;
  for (const s of g.town) w.town.add(s, null);
  w.soil.show(g.soil);
  const houses = w.town as Houses;
  houses.yards?.(yards(g.town));
  houses.golden?.(golden(g));
}

/** A view of the whole town, from further away when it is bigger. The cards cover the left and the lower edge, so the town stands a little beside the middle. */
function overTown(town: Stands[]): Orbit {
  const many = Math.max(1, town.length);
  const mean = (f: (t: Stands) => number) => town.reduce((a, t) => a + f(t), 0) / many;
  return new Orbit(-0.36, 0.92, Math.min(142, 102 + many * 1.25), { x: mean(t => middle(t).x) * 0.8 - 7, z: mean(t => middle(t).z) * 0.8 + 7 });
}

const NONE: Wishes = { quiet: false, green: false, yard: false };

export class Building extends Mode<'done'> {
  game: Game;
  orbit: Orbit;
  /** at the bench with the four boxes, or over the town */
  at: 'bench' | 'town' = 'town';
  /** the n of what one holds */
  held: number | null = null;
  /** where it stood before, when it was lifted out of the town */
  private was: Spot | null = null;
  private spot: Spot | null = null;
  private crates: { g: THREE.Group; n: number }[] = [];
  private signs: Signs;
  private plain: PlainYards | null;
  /** Uma is at work: seconds until her next step */
  private uma: number | null = null;
  /** seconds until the camera leaves the bench by itself */
  private leaves: number | null = null;
  private seen = '';
  private what: Change | null = null;
  private standing = '';
  private first: boolean;

  constructor(p: Play, public site: Site) {
    super(p);
    this.first = !site.game;
    this.game = site.game ?? { ...newGame(), waiting: (site.boxes ?? []).map((id, n) => ({ id, n })), next: site.boxes?.length ?? 0 };
    this.orbit = this.first ? new Orbit(-0.42, 0.8, 96, { x: 0, z: -4 }) : overTown(this.game.town);
    this.signs = new Signs(p.world.land);
    this.plain = (p.world.town as Houses).yards ? null : new PlainYards(p.world.land);
  }

  begin() {
    const w = this.w;
    w.scene.add(this.signs.group);
    if (this.plain) w.scene.add(this.plain.group);
    if (!this.first) {
      if (this.site.bench) this.set(openBench(this.game));
      if (this.game.bench && this.site.bench && mayTake(this.game) > 0) this.toBench();
    }
    this.pile();
    this.showYards();
    this.refresh();
  }
  end() {
    for (const c of this.crates) this.w.scene.remove(c.g);
    this.crates = [];
    const w = this.w;
    w.town.showSquares(false, []);
    w.town.hover(null, null, false, 0);
    w.soil.ghost(null, null);
    for (const t of w.stands) (w.town as Houses).wishes?.(t.n, null);
    w.scene.remove(this.signs.group);
    if (this.plain) w.scene.remove(this.plain.group);
    w.bench.over = null;
    if (this.shown) w.bench.clear();
    w.person('uma').free = true;
    w.stage.renderer.domElement.style.cursor = '';
  }

  // ---------- the game, and what one sees of it ----------

  private get boxes() { return this.game.waiting; }
  private get box(): Box | null { return this.boxes.find(b => b.n === this.held) ?? null; }
  /** The word for what one holds. */
  get picked() { return this.box?.id ?? null; }

  /** Takes over a new game and changes the town on the screen wherever it differs. */
  private set(next: Game, from: THREE.Vector3 | null = null) {
    const w = this.w;
    for (const s of w.stands) if (!next.town.includes(s)) w.town.remove(s);
    const fresh = next.town.filter(s => !w.stands.includes(s));
    w.stands = next.town;
    for (const s of fresh) w.town.add(s, from);
    w.soil.show(next.soil, true);
    this.game = next;
    this.seen = '';
    this.site.change?.(next);
  }
  /** A crate on the ground for everything that waits. On the first day they stand beside the ship. */
  private pile() {
    const w = this.w;
    const onBench = new Set(this.game.bench?.taken ?? []);
    const wanted = this.boxes.filter(b => !onBench.has(b.n) && b.n !== this.held);
    for (const c of this.crates) if (!wanted.some(b => b.n === c.n)) w.scene.remove(c.g);
    this.crates = this.crates.filter(c => c.g.parent);
    const ship = w.shipTurn + 1.1;
    wanted.forEach((b, i) => {
      if (this.crates.some(c => c.n === b.n)) return;
      const g = makeCrate(buildingOf(b.id).wrap);
      if (this.first) {
        const a = ship + i * 0.3;
        g.position.copy(w.ground(w.f.x + Math.sin(a) * 14, w.f.z + Math.cos(a) * 14));
      } else {
        const side = 9.5 + (i % 4) * 3.8;
        const back = Math.floor(i / 4) * 3.8 - 1;
        g.position.copy(w.ground(BENCH.x + Math.cos(BENCH.turn) * side + Math.sin(BENCH.turn) * back, BENCH.z - Math.sin(BENCH.turn) * side + Math.cos(BENCH.turn) * back));
      }
      g.rotation.y = i * 0.7;
      w.scene.add(g);
      this.crates.push({ g, n: b.n });
    });
  }
  /** Yards unfold when the last house around them stands. */
  private showYards() {
    const up = this.w.town.houses.filter(h => h.done).map(h => h.s);
    const key = up.map(s => `${s.n}:${s.i}:${s.j}`).join();
    if (key === this.standing) return;
    const before = this.standing;
    this.standing = key;
    if (this.first) return;
    const houses = this.w.town as Houses;
    const all = yards(up);
    this.drawYards(up);
    const gold = golden({ ...this.game, town: up });
    if (before) {
      const g = this.game;
      const won = gold.filter(n => !this.gold.includes(n) && !this.cheered.has(n));
      const yard = all.find(y => !this.stood.some(q => same(q, y)) && !g.soil.ice.some(q => same(q, y) && y.kind !== 'rink'));
      if (won.length) this.cheer(won);
      else if (yard && this.held === null) this.say(`${YARDS[yard.kind].name}. It was empty here a minute ago`);
    }
    this.stood = all;
    this.gold = gold;
    houses.golden?.(gold);
  }
  private gold: number[] = [];
  private stood: Yard[] = [];
  /** each home is cheered for once, and not again after every move */
  private cheered = new Set<number>();
  /** Three wishes came true: golden sparks over the roof, and everybody is glad. */
  private cheer(won: number[]) {
    const w = this.w;
    for (const n of won) this.cheered.add(n);
    sound('idea');
    w.everybody('cheer', 1.6);
    for (const t of w.stands.filter(s => won.includes(s.n))) {
      const { x, z } = middle(t);
      w.dust.puff({ at: w.ground(x, z, 5), n: 46, spread: 5, speed: V(0, 5, 0), size: 0.45, grows: 0.2, life: 1.7, color: '#ffcf5c', a: 0.95, drag: 1.2 });
    }
    const who = won.map(n => householdOf(this.game, n)?.name).filter(Boolean);
    this.say(who.length === 1 ? `Golden windows for ${who[0]}` : `Golden windows for ${won.length} homes`);
  }
  /** Good news, for a few seconds in the line at the top. */
  private news: { text: string; left: number } | null = null;
  private say(text: string) { this.news = { text, left: 3.6 }; }
  /** The lamps over the homes, the marks on the ground and the ghosts of yards. Only when something has changed. */
  private refresh() {
    const { game: g, box, spot, w } = this;
    const good = !!box && !!spot && !whyNot(g, box.id, spot);
    const key = `${box?.n},${good ? `${spot!.i},${spot!.j}` : ''},${this.at},${this.standing}`;
    if (key === this.seen) return;
    const held = this.seen.split(',')[0] !== String(box?.n) || !this.seen;
    this.seen = key;
    this.what = good ? change(g, box!, spot!) : null;
    if (this.first) return;
    const all = yards(g.town);
    const stands = new Set(w.town.houses.filter(h => h.done).map(h => h.s));
    const homes = g.town.filter(t => t.id === 'home' && stands.has(t)).map(t => {
      const now = wishes(t, g.town, all);
      return { n: t.n, spot: t, now, then: this.what?.homes.find(h => h.n === t.n)?.then ?? now };
    });
    this.signs.lamps(this.at === 'bench' ? [] : homes);
    for (const h of homes) (w.town as Houses).wishes?.(h.n, h.then);
    this.drawYards([...stands]);
    if (!held) return;
    this.signs.hints(box ? this.hints(box) : []);
    const loud = box?.id === 'home' ? g.town.filter(t => buildingOf(t.id).loud) : [];
    this.signs.noise(loud);
  }
  /** The yards that are there, and those that would be. The place that a building has just left stays open while it is in the hand. */
  private drawYards(up: Stands[]) {
    const { was, spot, what } = this;
    const all = yards(up);
    const left = was && all.find(y => same(y, was));
    const ghosts = what ? [...what.comes, ...(left && !same(spot!, left) ? [left] : [])] : [];
    const houses = this.w.town as Houses;
    const real = all.filter(y => y !== left);
    if (houses.yards) houses.yards(real, ghosts);
    else this.plain?.show(real, ghosts);
  }
  /** What the free squares are worth for this box. */
  private hints(box: Box): Hint[] {
    const { game: g } = this;
    const b = buildingOf(box.id);
    return SQUARES.filter(s => !whyNot(g, box.id, s)).flatMap((spot): Hint[] => {
      if (box.id === 'home') return [{ spot, lamps: change(g, box, spot).own ?? NONE }];
      if (b.loud && g.town.some(t => t.id === 'home' && isBeside(t, spot) && wishes(t, g.town).quiet && !wishes(t, [...g.town, { ...box, ...spot }]).quiet)) return [{ spot, tone: 'bad' }];
      if (b.lays) return g.town.some(t => same(t, spot) && buildingOf(t.id).on?.ground === b.lays) ? [{ spot, tone: 'good' }] : [];
      const { why } = givesAt(box.id, spot, g.town, g.soil);
      const helps = b.helps?.some(w => g.town.some(t => t.id === 'home' && isBeside(t, spot) && !wishes(t, g.town)[w]));
      return why.length || helps || b.needs ? [{ spot, tone: 'good' }] : [];
    });
  }

  // ---------- at the bench ----------

  /** Uma stands behind the table and opens the boxes. */
  toBench = () => {
    const { bench } = this.game;
    const w = this.w;
    if (!bench) return;
    this.drop();
    if (this.at !== 'bench') this.t = 0;
    this.at = 'bench';
    this.leaves = null;
    this.seen = '';
    const now = bench.boxes.join() + bench.round + this.game.day;
    w.bench.group.visible = true;
    if (this.shown !== now) {
      this.shown = now;
      w.bench.fill(bench.boxes, this.game.seed + this.game.day * 7 + bench.round);
      w.bench.onOpen = () => sound('ding', { loud: 0.7 });
    }
    w.bench.open(-1.5);
    const uma = w.person('uma');
    uma.free = false;
    const [s, c] = [Math.sin(BENCH.turn), Math.cos(BENCH.turn)];
    uma.put(BENCH.x + c * 7.1 + s * 0.2, BENCH.z - s * 7.1 + c * 0.2, BENCH.turn - 0.3);
    uma.do('wave', 2);
    this.refresh();
    this.p.look();
  };
  private shown = '';
  toTown = () => {
    if (this.at === 'town') return;
    this.at = 'town';
    this.t = 0;
    this.leaves = null;
    this.w.bench.over = null;
    this.w.person('uma').free = true;
    this.hold(this.onBench()[0] ?? this.boxes[0] ?? null);
    this.refresh();
    this.p.look();
  };
  /** Boxes that came from the bench today and are still in their paper. */
  private onBench() { return this.boxes.filter(b => this.game.bench?.taken.includes(b.n)); }
  /** Takes one of the four, or puts it back. */
  choose = (k: number) => {
    const { bench } = this.game;
    if (this.at !== 'bench' || !bench || !this.w.bench.isOpen || this.uma !== null) return;
    const next = take(this.game, k);
    if (next === this.game) { if (!mayTake(this.game)) sound('fewer'); return; }
    const took = next.waiting.length > this.game.waiting.length;
    sound(took ? 'choose' : 'fewer');
    if (took) this.w.person('uma').do('cheer', 1.2);
    this.set(next);
    this.leaves = mayTake(next) ? null : 1.1;
    this.refresh();
    this.p.look();
  };

  // ---------- in the town ----------

  private hold(b: Box | null) {
    this.held = b?.n ?? null;
    if (b) sound('tap');
  }
  /** The button puts a crate down again on the second click. The key always takes it. */
  pick = (id: string, always = false) => {
    const b = this.boxes.find(x => x.id === id);
    if (!b || this.uma !== null) return;
    if (this.p.talk.queue.length) this.p.talk.clear();
    if (this.was) this.putBack();
    this.hold(this.picked === id && !always ? null : b);
    this.refresh();
    this.p.look();
  };
  private can(s: Spot | null, id = this.picked) { return !!s && !!id && whyNot(this.game, id, s) === null; }
  private put(box: Box, s: Spot) {
    const w = this.w;
    const crate = this.crates.find(c => c.n === box.n);
    const k = this.game.bench?.taken.indexOf(box.n) ?? -1;
    const at = middle(s);
    const from = this.was && box.n === this.held ? w.ground(middle(this.was).x, middle(this.was).z) : crate ? crate.g.position.clone() : k >= 0 ? w.bench.at(k) : w.ground(w.f.x + 12, w.f.z);
    const moved = !!this.was;
    this.was = null;
    this.held = null;
    this.set(place(this.game, box.n, s), from);
    sound(buildingOf(box.id).lays ? 'splash' : 'drive');
    // The next one of the same kind, or whatever is left.
    if (this.uma === null && !moved) this.hold(this.boxes.find(b => b.id === box.id) ?? (this.first ? null : this.boxes[0] ?? null));
    this.pile();
    [...w.people.values()].filter(p => p.free && p.model.visible).slice(0, 3)
      .forEach((p, i) => p.go(at.x + Math.cos(i * 2 + 1) * 8, at.z + Math.sin(i * 2 + 1) * 8, () => { p.face(at.x, at.z); p.do('work', 3); }));
    this.again();
    this.judge();
    this.refresh();
    this.p.look();
  }
  place(id: string, s: Spot) {
    const b = this.boxes.find(x => x.id === id);
    if (b && this.can(s, id)) this.put(b, s);
  }
  private judge() { this.site.judge?.(this.w.stands, this.boxes.map(b => b.id)); }
  /** On the day of the list Uma fills the boxes again as soon as the last two stand. */
  private again() {
    if (!this.site.bench) return;
    const next = openBench(this.game);
    if (next !== this.game) this.set(next);
  }
  private take(s: Stands, hold = true) {
    const w = this.w;
    const at = w.ground(middle(s).x, middle(s).z, 1);
    this.set(lift(this.game, s.n));
    w.dust.puff({ at, n: 24, spread: 7, size: 2.5, grows: 4, life: 1, color: '#e0986a', a: 0.4, drag: 2 });
    sound('crate');
    if (hold) { this.held = s.n; this.was = { i: s.i, j: s.j }; }
    this.judge();
    this.refresh();
  }
  /** Back to where it stood. */
  private putBack() {
    const b = this.box;
    if (!b || !this.was) return;
    const from = this.w.ground(middle(this.was).x, middle(this.was).z, 5);
    const next = place(this.game, b.n, this.was);
    this.was = null;
    this.held = null;
    this.set(next, from);
  }
  /** Only later than the first day, and only what nobody would miss. */
  private get mayGoBack() {
    const { box, game: g } = this;
    if (this.first || !box || !canGoBack(box.id)) return false;
    return !enough(g).some(({ good }) => buildingOf(box.id)[good]) && (this.was !== null || !g.bench?.taken.includes(box.n));
  }
  /** Gives a box from the bench back to Uma, for a town that is full. */
  back = () => {
    const b = this.box;
    if (!b || !this.mayGoBack) return;
    this.was = null;
    this.held = null;
    this.set(giveBack(this.game, b.n));
    sound('fewer');
    this.again();
    this.judge();
    this.refresh();
    this.p.look();
  };

  /** Whoever would rather not build lets Uma do it. */
  helper = () => {
    const { plan } = this.site;
    this.drop();
    this.p.talk.clear();
    if (plan) {
      for (const s of [...this.w.stands]) this.take(s, false);
      plan.forEach((s, i) => this.p.later(i * 0.45, () => { if (this.p.mode === this) this.place(s.id, s); }));
      return;
    }
    if (!this.first) this.uma = this.at === 'bench' && !this.w.bench.isOpen ? 1.6 : 0.3;
  };
  /** One step of hers: first two boxes from the bench, then everything that waits, one after the other. */
  private umaWorks() {
    const k = this.at === 'bench' ? bestBox(this.game) : null;
    if (k !== null) {
      this.set(take(this.game, k));
      this.w.person('uma').do('cheer', 1);
      sound('choose');
      this.refresh();
      return mayTake(this.game) ? 0.8 : 1;
    }
    if (this.at === 'bench') { this.toTown(); this.held = null; return 1.1; }
    const box = nextBox(this.game);
    if (!box) return null;
    const s = bestSpot(this.game, box);
    if (s) this.put(box, s);
    else if (canGoBack(box.id)) this.set(giveBack(this.game, box.n));
    else return null;
    return this.boxes.length ? 0.55 : null;
  }

  get enough() { return sums(this.w.stands, this.people, this.game.soil).enough; }
  get people() { return this.site.people ?? peopleOf(this.game); }
  get ready() {
    if (!this.first) return this.uma === null && !(this.site.strict && enough(this.game).length > 0);
    return !this.w.town.busy && !(this.site.strict && (this.boxes.length > 0 || !this.enough));
  }
  finish = () => {
    if (!this.ready) return;
    this.drop();
    this.answer = 'done';
  };

  press(code: string) {
    if (code === 'KeyB' && !this.first) { this.finish(); return; }
    const n = Number(code.replace('Digit', ''));
    if (this.at === 'bench') {
      if (n >= 1 && n <= 4) this.choose(n - 1);
      if (code === 'Space' || code === 'Enter') this.toTown();
      return;
    }
    const shown = this.kinds();
    if (n >= 1 && n <= shown.length) this.pick(shown[n - 1], true);
  }
  /** Escape puts down what one holds, then leaves. On the first day it stops the game instead. */
  drop() {
    if (this.held !== null) {
      if (this.was) this.putBack();
      this.held = null;
      this.pile();
      this.refresh();
      this.p.look();
      return true;
    }
    return false;
  }
  escape() {
    if (this.drop()) return true;
    if (this.first) return false;
    if (this.ready) this.answer = 'done';
    return this.ready;
  }

  click(x: number, y: number) {
    if (this.uma !== null) return;
    if (this.at === 'bench') {
      const k = this.boxAt(x, y);
      if (k !== null) this.choose(k);
      return;
    }
    const w = this.w;
    const at = w.hit(x, y);
    const s = at && spotAt(at.x, at.z);
    if (this.box) {
      if (s && this.can(s)) this.put(this.box, s);
      else sound('fewer');
      return;
    }
    const who = w.whoAt(x, y);
    if (who) { this.p.chat(who); return; }
    const there = s && w.stands.find(t => same(t, s));
    if (there && (!this.first || !w.town.busy)) this.take(there);
    else if (s && !this.first) {
      // Ice and warm water can be taken up again while nothing stands on them.
      const next = takeUp(this.game, s);
      if (next === this.game) return;
      this.set(next);
      this.hold(next.waiting[next.waiting.length - 1]);
      sound('splash');
      this.refresh();
    }
  }
  drag(dx: number, dy: number) { if (this.at === 'town') this.orbit.drag(dx, dy); }
  wheel(dy: number) { if (this.at === 'town') this.orbit.wheel(dy); }

  /** Which box lies under a point of the screen. */
  private boxAt(x: number, y: number): number | null {
    const { bench } = this.w;
    let best: { k: number; d: number } | null = null;
    bench.presents.forEach((_, k) => {
      const [a, b] = [this.w.onScreen(bench.at(k, 0.9)), this.w.onScreen(bench.at(k, -0.1))];
      if (!a || !b) return;
      const r = Math.abs(a.y - b.y) * 1.25;
      const d = Math.hypot(x - a.x, (y - a.y) * 0.8);
      if (d < r && (!best || d < best.d)) best = { k, d };
    });
    return (best as { k: number } | null)?.k ?? null;
  }

  // ---------- every moment ----------

  move(dt: number): Noise {
    const { w, hands: h } = this;
    const { mouse } = h;
    this.signs.move(dt, w.time);
    if (this.news && (this.news.left -= dt) <= 0) this.news = null;
    this.plain?.move(w.time);
    this.showYards();
    if (this.uma !== null) {
      this.uma -= dt;
      if (this.uma <= 0 && (this.at === 'town' || w.bench.isOpen)) this.uma = this.umaWorks();
    }
    const { bench } = this.game;
    w.bench.move(dt, w.time, bench?.taken.map(n => n !== null) ?? []);
    if (this.at === 'bench') {
      if (this.leaves !== null && (this.leaves -= dt) <= 0) this.toTown();
      w.bench.over = mouse.inside && !h.held && this.uma === null ? this.boxAt(mouse.x, mouse.y) : this.tag;
      w.town.showSquares(false, []);
      w.stage.renderer.domElement.style.cursor = w.bench.over === null ? '' : 'pointer';
      return {};
    }
    // Nobody sees the bench from up here, and it costs time to draw.
    if (this.t > 1.6) w.bench.group.visible = false;
    this.orbit.move(dt, h);
    this.spot = null;
    if (mouse.inside && !h.dragging) {
      const at = w.hit(mouse.x, mouse.y);
      const s = at ? spotAt(at.x, at.z) : null;
      if (s && Math.hypot(s.i, s.j) <= 6) this.spot = s;
    }
    const { box, spot } = this;
    const lays = box ? buildingOf(box.id).lays : undefined;
    // Squares where it cannot stand are not drawn.
    const shut = box ? SQUARES.filter(s => whyNot(this.game, box.id, s)).map((s): Stands => ({ ...s, id: '', n: -1 })) : w.stands;
    w.town.showSquares(!!box, shut);
    (w.town as Houses).hover?.(lays ? null : this.picked, spot, this.can(spot), w.time, { n: box?.n, red: box?.red, wishes: this.what?.own });
    w.soil.ghost(lays ?? null, lays && this.can(spot) ? spot : null);
    const there = spot && w.stands.find(t => same(t, spot));
    w.stage.renderer.domElement.style.cursor = this.uma !== null ? '' : box ? (this.can(spot) ? 'pointer' : 'not-allowed') : there ? 'grab' : '';
    this.refresh();
    return {};
  }
  /** the box whose card the mouse is on */
  tag: number | null = null;

  shoot(shot: Shot) {
    if (this.at === 'bench') {
      const [s, c] = [Math.sin(BENCH.turn), Math.cos(BENCH.turn)];
      const sway = Math.sin(this.w.time * 0.3) * 0.25;
      // A little to the left, because the card with the four goods stands there.
      const left = -1.1;
      shot.eye = this.w.ground(BENCH.x + s * 14 + c * (left + sway), BENCH.z + c * 14 - s * (left + sway), 5.6);
      shot.aim = this.w.ground(BENCH.x - s * 1.5 + c * left, BENCH.z - c * 1.5 - s * left, 2.05);
      shot.wide = 41;
      shot.speed = this.t < 1.2 ? 3 : 5;
      shot.model = 0.75;
      shot.shadows = 34;
      shot.light = V(BENCH.x, 0, BENCH.z);
      return;
    }
    this.orbit.shoot(shot, this.w);
    shot.speed = this.t < 1.6 ? 2.6 : 6;
    shot.model = 0.55;
  }

  // ---------- what the cards show ----------

  private tip(): Tip | null {
    const { x, y, inside } = this.hands.mouse;
    const { w, spot, box, game: g } = this;
    if (!inside || !spot || this.hands.dragging || this.at === 'bench' || this.uma !== null) return null;
    const here = w.stands.find(t => same(t, spot));
    if (!box) return here ? this.about(here, x, y) : this.aboutSquare(spot, x, y);
    const b = buildingOf(box.id);
    const no = whyNot(g, box.id, spot);
    if (no) return { x, y, title: { steep: 'Too steep', taken: 'Something stands here', cold: 'It needs warm ground', already: 'This ground is special already' }[no], lines: [], good: false };
    const c = this.what ?? change(g, box, spot);
    const lives = householdOf(g, box.n);
    const title = lives && !this.first ? `${b.name} of ${lives.name}` : b.name;
    return { x, y, title, lines: this.first ? plainLines(c) : tell(g, box, c), good: true, lamps: this.first ? undefined : c.own ?? undefined };
  }
  /** A building that stands. */
  private about(s: Stands, x: number, y: number): Tip {
    const g = this.game;
    const { gives, why } = givesAt(s.id, s, g.town, g.soil);
    const lines: Line[] = GOODS.filter(k => gives[k] > 0 && (this.first || k !== 'beds')).map(k => ({ text: `${gives[k]} ${k}` }));
    lines.push(...why.map((text): Line => ({ text, tone: 'plus' })), { text: 'Click to move it' });
    const lives = householdOf(g, s.n);
    return { x, y, title: lives && !this.first ? `Home of ${lives.name}` : buildingOf(s.id).name, lines, good: true, lamps: s.id === 'home' && !this.first ? wishes(s, g.town) : undefined };
  }
  private aboutSquare(s: Spot, x: number, y: number): Tip | null {
    if (this.first) return null;
    const yard = yards(this.game.town).find(q => same(q, s));
    if (yard) return { x, y, title: YARDS[yard.kind].name, lines: [{ text: yard.kind === 'orchard' ? 'A yard, and something green, for every home beside it' : 'A yard for every home beside it' }], good: true };
    const own = (k: keyof Soil) => this.game.soil[k].some(q => same(q, s));
    const ground = own('ice') ? 'Ice' : own('warm') ? 'Warm ground' : null;
    return ground ? { x, y, title: ground, lines: [{ text: 'Click to take it up again' }], good: true } : null;
  }

  /** Every kind of box that waits, in the order of the data file. On the first day also those that were used up. */
  private every: string[] = [];
  private kinds() {
    const now = this.boxes.filter(b => !this.was || b.n !== this.held).map(b => b.id);
    if (this.first) for (const id of now) if (!this.every.includes(id)) this.every.push(id);
    const list = this.first ? this.every : now;
    return BUILDINGS.map(b => b.id).filter(id => list.includes(id));
  }
  goal() {
    if (this.at === 'bench') return ['Everything is chosen', 'One more', 'Four boxes. Two of them are yours'][mayTake(this.game)] ?? null;
    if (this.news) return this.news.text;
    if (this.first || this.boxes.length) return this.boxes.length ? this.site.goal : 'Is everybody happy here?';
    const gaps = enough(this.game);
    return gaps.length ? `More ${gaps[0].good === 'air' ? 'air and water' : gaps[0].good}, please` : 'Is everybody happy here?';
  }
  card(): Card {
    const { site, w, game: g } = this;
    const { bench } = g;
    const atBench = this.at === 'bench' && bench;
    const all = this.first ? [] : g.town.filter(t => t.id === 'home');
    return {
      kind: 'build', sums: sums(w.stands, this.people, g.soil), people: this.people, soon: this.first ? this.people : peopleSoon(g), picked: this.picked, tip: this.tip(),
      tray: this.kinds().map(id => ({ id, n: this.boxes.filter(b => b.id === id && !(this.was && b.n === this.held)).length })),
      left: this.boxes.length, ready: this.ready, done: site.done, helper: this.first ? !!site.plan : this.uma === null && (this.boxes.length > 0 || (!!atBench && mayTake(g) > 0)), first: this.first, uma: this.uma !== null,
      homes: all.map(h => this.gold.includes(h.n)),
      moves: this.was !== null, back: this.mayGoBack,
      toBench: !this.first && !!site.bench && !!bench && this.at === 'town' && (mayTake(g) > 0 || this.onBench().length > 0) ? mayTake(g) : null,
      bench: atBench && w.bench.isOpen && this.t > 0.9 ? bench.boxes.map((id, k) => {
        const at = w.onScreen(w.bench.at(k, -0.32, 1.2)) ?? { x: 0, y: 0 };
        return { id, x: at.x, y: at.y, taken: bench.taken[k] !== null, most: k === bench.most };
      }) : null,
      atBench: !!atBench,
    };
  }
  /** the bench can be opened today */
  static benchOpen = (g: Game) => benchToday(g) && (!g.bench || mayTake(g) > 0);
}

/** The label of the first day: what it gives, and why. */
function plainLines(c: Change): Line[] {
  const more = GOODS.filter(k => c.others[k] > 0);
  return [
    ...GOODS.filter(k => c.gives[k] > 0).map(k => ({ text: `${c.gives[k]} ${k}` })),
    ...c.why.map((text): Line => ({ text, tone: 'plus' })),
    ...more.map((k): Line => ({ text: `+${c.others[k]} ${k} for a neighbour`, tone: 'plus' })),
  ];
}
