// The town from above, with too little sun. One clicks on a house and its windows go dark. Whoever lives there takes a lamp,
// walks through the tunnels, and is let in next door. The rules are in rules/dark.ts.
import * as THREE from 'three';
import people from '../data/people.json';
import { pop, puff, welcome } from '../darkSound';
import type { Line } from '../flow';
import { ding, layers } from '../music';
import type { Play } from '../play';
import { allLamps, allLit, dusk, evening, goesTo, guestsIn, lampsOf, needs, netOf, olga, onWay, out, whyLit, type Evening, type Move, type Net } from '../rules/dark';
import { HOUSEHOLDS } from '../rules/game';
import { CELL } from '../rules/land';
import { clamp, smooth } from '../rules/noise';
import { buildingOf, middle, type Stands } from '../rules/town';
import type { Darkness } from '../scene/darkness';
import { Lights } from '../scene/lights';
import { familyOf } from '../story/home';
import { call, goal, today } from '../story/words';
import type { Card, LampTip } from '../view';
import { V } from '../world';
import { Mode, type Noise, type Shot } from './mode';
import { Orbit } from './orbit';

/** What somebody says when the lamp of this building goes out. */
const SAYS: Record<string, string> = { greenhouse: 'greenhouse', iceWorks: 'ice', school: 'school', clinic: 'clinic', radioMast: 'mast', kiln: 'kiln', shipHouse: 'own' };
const homesOf = people.households as unknown as { id: string; dark?: Line[]; takesIn?: Line[] }[];
/** One lantern for each household, each a little different, so that one can see who sleeps where. */
const LANTERNS = ['#ffb35c', '#ffd27a', '#ff9a66', '#ffc0a0', '#ffe08a', '#ff8f4a', '#ffcf9a', '#ffaa7a', '#fff0b8'];
const FILE = 4;
const APART = 2.5;
const LIGHTS = HOUSEHOLDS.length * (FILE + 1) + 24;
/** How long a walk through a tunnel may take at most. */
const LONGEST = 4.2;

interface Walk { who: string; to: number; line: THREE.Vector3[]; far: number[]; long: number; on: number; speed: number; outside: boolean }

export class LampsOut extends Mode<Evening> {
  e: Evening;
  private net: Net;
  private orbit = new Orbit(0.3, 0.8, 148, { x: 2, z: 0 }, 2);
  private lights = new Lights(LIGHTS, 3.5);
  private walks: Walk[] = [];
  private seen = new Map<string, THREE.Vector3>();
  private over: number | null = null;
  private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private ring2: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private dots: THREE.Vector3[] = [];
  private lines: Line[] = [];
  /** seconds since somebody last spoke. Between two lines there is a pause, because one is busy. */
  private quiet = 0;
  /** the next line cannot wait */
  private now = false;
  private said = new Set<string>();
  private next = 2.2;
  private moved = 0;
  private sinceOut = 0;
  private leaves = 0;
  private wasFuse = false;
  constructor(p: Play, private d: Darkness) {
    super(p);
    const g = p.game!;
    this.net = netOf(g, p.world.land);
    this.e = evening(this.net, allLit(g, this.net));
    const all = this.net.town.map(middle);
    const most = (f: (q: { x: number; z: number }) => number) => (Math.min(...all.map(f)) + Math.max(...all.map(f))) / 2;
    this.orbit.mid = { x: most(q => q.x), z: most(q => q.z) };
    const make = (color: string) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(CELL * 0.6, CELL * 0.67, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
      m.visible = false;
      m.renderOrder = 4;
      return m;
    };
    [this.ring, this.ring2] = [make('#fff1d6'), make('#ffb35c')];
  }

  begin() {
    const w = this.w;
    for (const s of w.people.values()) s.hide();
    w.pilot.visible = false;
    w.rover.visible = true;
    for (const s of this.net.town) { w.town.light(s.n, lampsOf(s.id) ? 1 : 0); w.town.wishes(s.n, null); }
    for (const [id, n] of Object.entries(this.e.lit.home)) this.seen.set(id, this.hook(id, n));
    this.d.own(this.lights.mesh, () => this.lights.remove());
    this.d.own(this.ring);
    this.d.own(this.ring2);
    this.d.set(0.12, 0);
    this.say('round1');
    this.p.cutTo();
  }
  end() {
    this.ring.visible = this.ring2.visible = false;
    this.dots = [];
    this.draw(0);
  }

  // ---------- who lives where ----------

  private name(n: number): string {
    const s = this.net.town.find(t => t.n === n)!;
    const who = s.id === 'home' && HOUSEHOLDS.find(h => this.p.game!.homes[h.id] === n);
    if (who) return who.name;
    const { name } = buildingOf(s.id);
    return /^(The|Your) /.test(name) ? name[0].toLowerCase() + name.slice(1) : `the ${name.toLowerCase()}`;
  }
  private high(x: number, z: number, up: number) { return this.w.ground(x, z, up); }
  /** Where the lantern of this household hangs: beside the door of whoever took them in, next to all the others. */
  private hook(who: string, n: number): THREE.Vector3 {
    const d = this.w.town.door(n);
    const all = [...HOUSEHOLDS].map(h => h.id).filter(id => this.e.lit.home[id] === n);
    const k = Math.max(0, all.indexOf(who));
    const side = (Math.ceil(k / 2) * (k % 2 ? 1 : -1)) * 1.5;
    return this.high(d.x + Math.cos(d.turn) * side, d.z - Math.sin(d.turn) * side, 3.3 + 0.35 * Math.cos(k * 2));
  }
  /** Words come one after the other, and never more than one waits: what is said late is said about something else. */
  private say(key: string, line: Line | null = call(this.p, key)) {
    if (!line || this.said.has(key)) return;
    this.said.add(key);
    if (key.startsWith('round') || key.startsWith('fuse')) { this.lines = [line]; this.now = true; }
    else if (this.lines.length < 1) this.lines.push(line);
  }

  // ---------- a lamp goes out ----------

  private put(n: number) {
    const s = this.net.town.find(t => t.n === n)!;
    if (this.e.fuse > 0 || this.e.done) return;
    const why = whyLit(this.net, this.e.lit, n);
    if (why === 'dark') return;
    if (why) { if (why === 'salma') this.say(`notThat${Math.floor(this.t / 12)}`, call(this.p, 'notThat')); ding('no'); return; }
    const o = out(this.net, this.e.lit, n);
    this.e = { ...this.e, lit: o.lit };
    this.sinceOut = 0;
    puff(this.net.town.length - this.e.lit.on.length);
    ding('lampOff');
    if (SAYS[s.id]) this.say(SAYS[s.id]);
    this.go(o.moves);
    const c = middle(s);
    this.w.dust.puff({ at: this.high(c.x, c.z, 6), n: 8, spread: 2.5, size: 0.7, grows: 1.5, life: 1.3, a: 0.25, color: '#8a6a78', speed: V(0.6, 1.4, 0) });
  }
  private go(moves: Move[]) {
    const { w } = this;
    moves.forEach((m, i) => {
      const home = homesOf.find(h => h.id === m.who);
      if (home?.dark && !this.said.has(m.who)) { this.said.add(m.who); if (this.lines.length < 1) this.lines.push(...home.dark.slice(0, 1)); }
      if (++this.moved === 3) this.say('blankets');
      const from = w.town.door(m.from);
      const to = w.town.door(m.to);
      const line = m.way ? m.way.map(s => { const c = middle(s); return this.high(c.x, c.z, 3); }) : [V(from.x, 0, from.z), V(to.x, 0, to.z)];
      if (m.way) { line[0] = this.high(from.x, from.z, 2); line.push(this.high(to.x, to.z, 2)); }
      const far = [0];
      for (let k = 1; k < line.length; k++) far.push(far[k - 1] + line[k].distanceTo(line[k - 1]));
      const long = far[far.length - 1];
      if (!m.way) {
        // No tunnel leads there. They take their lamps and run through the dust.
        familyOf(m.who).slice(0, FILE).forEach((id, k) => {
          const s = w.person(id);
          s.put(from.x + (k % 2 ? 1 : -1), from.z + 0.6 + k * 0.7, from.turn + Math.PI);
          s.free = false;
          s.hurry = true;
          s.holds = 'lamp';
          s.go(to.x + (k - 1.5) * 0.5, to.z + 0.4, () => s.hide());
        });
      }
      this.walks.push({ who: m.who, to: m.to, line, far, long, on: -i * 3, speed: m.way ? Math.max(9, long / LONGEST) : 99, outside: !m.way });
    });
  }
  private along(k: Walk, d: number): THREE.Vector3 {
    const s = clamp(d, 0, k.long);
    let i = 0;
    while (i + 2 < k.line.length && k.far[i + 1] < s) i++;
    return k.line[i].clone().lerp(k.line[i + 1], clamp((s - k.far[i]) / Math.max(0.01, k.far[i + 1] - k.far[i])));
  }

  // ---------- every moment ----------

  move(dt: number): Noise {
    const { p } = this;
    this.orbit.move(dt, this.hands);
    this.sinceOut += dt;
    if (this.pilot && !this.e.done && needs(this.net, this.e.lit) > this.e.target && (this.next -= dt) < 0) {
      this.next = 1.5;
      const n = olga(this.net, this.e.lit);
      if (n !== null) this.put(n);
    }
    const before = this.e;
    const r = dusk(this.net, this.e, dt);
    this.e = r.e;
    if (r.moves.length) this.go(r.moves);
    if (before.fuse > 0 && this.e.fuse === 0) this.say(`fuse${before.fuses}`, before.fuses === 1 ? call(p, 'fuse') : null);
    if (before.round !== this.e.round) {
      this.say(`round${this.e.round + 1}`);
      layers(1 - this.e.round * 0.3);
      ding('lampOff');
    }
    // The jars of the town get empty too.
    this.w.town.charge(1 - 0.9 * (this.e.round + clamp(this.e.t / 34)) / 3);
    const deep = [0.12, 0.42, 0.7][this.e.round] + [0.3, 0.28, 0.2][this.e.round] * clamp(this.e.t / 34);
    this.d.set(this.e.fuse > 0 ? 1 : deep, 0, this.e.fuse > 0 ? 0.15 : 1.2);
    this.windows();
    for (const k of this.walks) {
      const was = k.on;
      k.on += dt * (k.outside ? 1 : k.speed);
      const end = k.outside ? 2.5 + k.long / 7 : k.long;
      if (was < end && k.on >= end) this.arrive(k);
      if (k.on < 0) continue;
      const at = k.outside ? null : this.along(k, k.on);
      if (at) this.seen.set(k.who, at);
    }
    this.walks = this.walks.filter(k => k.on < (k.outside ? 2.5 + k.long / 7 : k.long + FILE * APART));
    // Lanterns swing to where they belong.
    for (const [id, n] of Object.entries(this.e.lit.home)) if (!this.walks.some(k => k.who === id)) this.seen.get(id)!.lerp(this.hook(id, n), Math.min(1, dt * 4));
    if (this.e.round === 2 && this.e.t > 7) this.leaves += dt;
    this.quiet = p.talk.line ? 0 : this.quiet + dt;
    if (this.quiet > (this.now ? 0.1 : 1.6) && this.lines.length) { const l = this.lines.shift()!; this.now = false; p.talk.call(l, 2.2 + l[1].length * 0.034); }
    this.hover();
    this.draw(1);
    if (this.e.done && !this.walks.length) this.answer = this.e;
    return { wind: 0.25 + 0.15 * this.e.round };
  }
  private arrive(k: Walk) {
    const host = k.to;
    this.w.town.guests(host, clamp((guestsIn(this.e.lit, host).length - 1) / 3 + 0.05));
    welcome(guestsIn(this.e.lit, host).length);
    ding('door');
    const takes = homesOf.find(h => this.p.game!.homes[h.id] === host)?.takesIn;
    if (takes && !this.said.has(`in${host}`) && this.lines.length < 1) { this.said.add(`in${host}`); this.lines.push(...takes.slice(0, 1)); }
  }
  /** Every window says what the rules say. */
  private windows() {
    const { w, e } = this;
    const black = e.fuse > 0;
    if (black && !this.wasFuse) { pop(); w.shake = Math.max(w.shake, 0.35); layers(0); }
    if (!black && this.wasFuse) layers(1 - e.round * 0.3);
    this.wasFuse = black;
    // When it is too much, every lamp in the town begins to tremble.
    const hard = smooth(0.4, 4, e.over);
    for (const s of this.net.town) {
      if (!lampsOf(s.id)) continue;
      const on = e.lit.on.includes(s.n);
      if (black) { w.town.light(s.n, 0, true); continue; }
      const shakes = hard > 0 && Math.sin(this.t * 23 + s.n * 2.1) * Math.sin(this.t * 9.7 + s.n) > 0.55 - hard * 0.75;
      if (on && shakes) w.town.light(s.n, 1 - 0.75 * hard, true);
      // Plants sleep better with a very small lamp.
      else w.town.light(s.n, on ? 1 : s.id === 'greenhouse' ? 0.07 : 0);
    }
    const all = allLamps(this.net);
    w.town.yardLight = black ? 0 : smooth(0.1, 0.9, needs(this.net, e.lit) / all) * (hard > 0.3 && Math.sin(this.t * 19) > 0.3 ? 0.4 : 1);
  }
  private draw(k: number) {
    const time = this.w.time;
    let i = 0;
    const set = (v: THREE.Vector3, color: string, bright: number, size: number) => this.lights.set(i++, v.x, v.y, v.z, color, bright * k, size);
    const names = HOUSEHOLDS.map(h => h.id);
    for (const [id, at] of this.seen) {
      const c = LANTERNS[names.indexOf(id) % LANTERNS.length];
      const n = this.e.lit.home[id];
      const walk = this.walks.find(q => q.who === id);
      const q = 0.85 + 0.15 * Math.sin(time * 5 + names.indexOf(id) * 2);
      if (!walk) { set(at, c, (this.e.fuse > 0 ? 1.5 : this.e.lit.on.includes(n) ? 1 : 0) * q, 2.6); continue; }
      if (walk.outside) continue;
      for (let m = 0; m < FILE; m++) {
        const d = walk.on - m * APART;
        if (d > 0 && d < walk.long) set(this.along(walk, d).add(V(0, 0.12 * Math.sin(time * 9 + m * 2), 0)), '#ffa238', 1.9 * q, m ? 2 : 2.7);
      }
    }
    this.dots.forEach((v, m) => set(v, '#ffe2b0', 0.5 + 0.5 * smooth(0.4, 1, Math.sin(time * 7 - m * 0.9)), 1));
    // Somebody leaves the town with a small lamp and a rope. Nobody says anything about it.
    if (this.leaves > 0 && this.leaves < 26) {
      const at = onWay(this.leaves * 2.3 - 1);
      set(this.high(at.x, at.z, 1.3), '#ffd08a', smooth(0, 1, this.leaves) * smooth(25, 14, this.leaves) * (0.8 + 0.2 * Math.sin(time * 8)), 2.2);
    }
    while (i < LIGHTS) this.lights.set(i++, 0, 0, 0, '#000', 0);
    this.lights.show(this.w.stage);
  }

  // ---------- the mouse ----------

  /** The building under this point of the screen: the first one whose walls the line from the eye goes through. */
  private pick(x: number, y: number): Stands | null {
    const ray = this.w.ray(x, y);
    const at = ray.origin.clone();
    const step = ray.direction.clone().multiplyScalar(0.7);
    for (let i = 0; i < 500; i++) {
      at.add(step);
      const ground = this.w.land.at(at.x, at.z);
      if (at.y < ground) return null;
      if (at.y > ground + 6.5) continue;
      const s = this.net.town.find(t => { const c = middle(t); return Math.max(Math.abs(at.x - c.x), Math.abs(at.z - c.z)) < 5.4; });
      if (s && lampsOf(s.id) && at.y < ground + (s.id === 'greenhouse' ? 4.5 : 6.5)) return s;
    }
    return null;
  }
  private hover() {
    const { mouse, dragging } = this.hands;
    const s = mouse.inside && !dragging && !this.pilot && !this.e.fuse && !this.e.done ? this.pick(mouse.x, mouse.y) : null;
    this.over = s?.n ?? null;
    this.dots = [];
    this.ring.visible = s !== null && this.e.lit.on.includes(s.n);
    this.ring2.visible = false;
    if (!s || !this.ring.visible) return;
    const c = middle(s);
    this.ring.position.copy(this.high(c.x, c.z, 0.45));
    const free = !whyLit(this.net, this.e.lit, s.n);
    this.ring.material.color.set(free ? '#fff1d6' : '#ff7a4a');
    if (!free || !guestsIn(this.e.lit, s.n).length) return;
    const to = goesTo(this.net, this.e.lit, s.n);
    if (!to) return;
    const h = middle(this.net.town.find(t => t.n === to.to)!);
    this.ring2.visible = true;
    this.ring2.position.copy(this.high(h.x, h.z, 0.45));
    const line = to.way ? to.way.map(q => middle(q)) : [c, h];
    for (let k = 1; k < line.length; k++) for (let q = 1; q <= 5; q++) {
      if (this.dots.length >= 22) return;
      const t = q / 5;
      const [x, z] = [line[k - 1].x + (line[k].x - line[k - 1].x) * t, line[k - 1].z + (line[k].z - line[k - 1].z) * t];
      this.dots.push(this.high(x, z, to.way ? 2.2 : 1));
    }
  }
  click(x: number, y: number) { const s = this.pick(x, y); if (s) { this.pilot = false; this.put(s.n); } }
  drag(dx: number, dy: number) { this.orbit.drag(dx, dy); }
  wheel(dy: number) { this.orbit.wheel(dy); }
  press(code: string) { if (code === 'Space' || code === 'Enter') this.say('round1'); }

  // ---------- the camera and the card ----------

  shoot(shot: Shot, dt: number) {
    if (!this.hands.dragging && !this.hands.is('KeyQ', 'KeyE')) this.orbit.yaw += 0.00012;
    if (this.e.done) {
      // One goes nearer to the few windows that are left.
      const o = this.orbit;
      const lit = this.net.town.filter(s => this.e.lit.on.includes(s.n) && lampsOf(s.id)).map(middle);
      const k = 1 - Math.exp(-0.45 * dt);
      const to = (f: (q: { x: number; z: number }) => number) => lit.reduce((a, q) => a + f(q), 0) / Math.max(1, lit.length);
      if (lit.length) o.mid = { x: o.mid.x + (to(q => q.x) - o.mid.x) * k, z: o.mid.z + (to(q => q.z) - o.mid.z) * k };
      o.far += (88 - o.far) * k;
      o.pitch += (0.6 - o.pitch) * k;
    }
    this.orbit.shoot(shot, this.w);
    shot.speed = 5;
    shot.model = 0.85;
    shot.wide = 44;
  }
  goal() { return this.e.done ? null : goal(this.p, 'lamps'); }
  private tip(): LampTip | null {
    const s = this.net.town.find(t => t.n === this.over);
    if (!s || !this.e.lit.on.includes(s.n)) return null;
    const { x, y } = this.hands.mouse;
    const say = today(this.p).tips as Record<string, string>;
    const why = whyLit(this.net, this.e.lit, s.n);
    const who = guestsIn(this.e.lit, s.n);
    const title = this.name(s.n).replace(/^./, c => c.toUpperCase());
    if (why) return { x, y, title, text: why === 'salma' ? say.salma : say.always, lamps: 0 };
    const to = who.length ? goesTo(this.net, this.e.lit, s.n) : null;
    const text = to ? (to.way ? say.tunnel : say.outside).replace('{to}', this.name(to.to)) : s.id === 'greenhouse' ? say.plants : s.id === 'shipHouse' ? say.own : say.nobody;
    return { x, y, title, text, lamps: lampsOf(s.id), guests: who.length > 1 ? who.length - 1 : 0 };
  }
  card(): Card {
    const say = today(this.p).tips as Record<string, string>;
    const uses = needs(this.net, this.e.lit);
    return {
      kind: 'dark', at: 'lamps', uses, gets: this.e.gets, all: allLamps(this.net) + 2, much: this.e.over > 0.5 && !this.e.fuse, out: this.e.fuse > 0, rounds: this.e.round + (this.e.done ? 1 : 0), quiet: this.e.done,
      tip: this.tip(), auto: today(this.p).auto ?? '', pilot: this.pilot, words: say,
    };
  }
}
