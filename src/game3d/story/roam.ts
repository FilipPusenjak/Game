// Between the big moments the player is free: on foot, in the rover, or building. This lasts until something is done
// that ends it. Whatever one can do is a "deed": a place or a person, the words behind the E key, and a small scene.
import type { Scene } from '../flow';
import { Driving, type Trip } from '../modes/driving';
import { Walking, type Thing } from '../modes/walking';
import type { Play } from '../play';
import { findWay, follow, type Way } from '../rules/way';
import type { Feet, Rover } from '../rules/drive';
import type { Load } from '../rules/rope';
import { walkTo, type Steps, type Walker } from '../rules/walk';
import { playing, tune } from '../music';
import { build } from './bench';
import { wishDeeds } from './wishes';
import { fill, nameOf, words } from './words';

export interface Deed extends Thing {
  go: () => Scene<unknown>;
  /** after it, roaming is over */
  last?: boolean;
}
export interface Roam {
  goal: string | (() => string);
  deeds?: () => Deed[];
  /** over as soon as one gets there, on foot or in the rover. It has the orange lamp */
  to?: { x: number; z: number; r: number; name: string };
  /** what lies about and can be towed */
  loads?: Load[];
  /** where a load is wanted. When it comes there, "towed" says whether roaming is over */
  home?: { x: number; z: number; r: number; name?: string };
  towed?: (l: Load) => boolean;
  /** somebody else can drive */
  drives?: Trip['pilot'];
  /** one starts in the rover */
  drive?: boolean;
  /** nobody has time for anything else: no blue wishes, no building, no small talk */
  alone?: boolean;
  /** nobody is in a hurry: a part of the usual pace, unless one runs */
  slow?: number;
  /** the lamp on the chest. By night it is on without being asked */
  lamp?: boolean;
  /** called in every moment, wherever one is */
  more?: (at: { x: number; z: number }, dt: number, drives: boolean) => void;
  /** a small button that ends it, such as "Not now". The answer is then 'left' */
  leave?: string;
}

/** Answers with the id of the last deed, or 'there', 'towed' or 'left'. */
export function* roam(p: Play, o: Roam): Scene<string> {
  const w = p.world;
  let drives = o.drive ?? false;
  const deeds = (): Deed[] => [...(o.deeds?.() ?? []), ...(o.alone ? [] : wishDeeds(p))];
  // Nobody walks that far, and nobody tows on foot: then the lamp hangs over the rover first.
  const sign = (): Thing[] => {
    const t = o.to ?? (!drives && o.home ? o.loads?.[0] : null);
    if (!t) return [];
    const far = !drives && w.rover.visible && (!o.to || Math.hypot(t.x - w.me.x, t.z - w.me.z) > 90);
    return [far ? { id: 'rover', x: w.r.x, z: w.r.z, says: '', lamp: 'orange', high: 4.4, sign: true } : { id: 'to', x: t.x, z: t.z, says: '', lamp: 'orange', high: 6, sign: true }];
  };
  const goal = typeof o.goal === 'string' ? o.goal : o.goal();
  const at = () => (drives ? w.r : w.me);
  const more = (dt: number) => {
    o.more?.(at(), dt, drives);
    // The town's song stays in the town. Out in the land there is another one.
    const far = Math.hypot(at().x + 20, at().z);
    if (drives && far > 190 && playing() === 'town') tune('drive');
    if (far < 110 && playing() === 'drive') tune('town');
    if (o.to && Math.hypot(at().x - o.to.x, at().z - o.to.z) < o.to.r) p.nudge('there');
  };
  p.leave = o.leave ?? null;
  const end = (how: string) => { p.leave = null; return how; };
  for (;;) {
    if (drives) {
      w.pilot.visible = false;
      const how: string = yield* p.play(new Driving(p, {
        goal, free: true, loads: o.loads, home: o.home, pilot: o.drives ?? (o.loads && o.home ? undefined : driver(p, () => o.to ?? deeds().find(d => d.lamp === 'orange') ?? null)), more: (_, dt) => more(dt),
        things: () => [...deeds(), ...sign()], to: o.to,
      }));
      if (how === 'there' || how === 'left') return end(how);
      if (how === 'towed') {
        const l = o.loads!.find(x => Math.hypot(x.x - o.home!.x, x.z - o.home!.z) < o.home!.r + 3);
        if (l && (o.towed?.(l) ?? true)) return end('towed');
        continue;
      }
      getOut(p);
      drives = false;
      continue;
    }
    const used: string = yield* p.play(new Walking(p, {
      things: () => [...deeds(), ...sign()], goal, more: (_, dt) => more(dt), noBuild: o.alone, talk: !o.alone, slow: o.slow, lamp: o.lamp,
      pilot: p.robot ? me => toLamp(p, [...deeds(), ...sign()], me) : undefined,
    }));
    if (used === 'there' || used === 'left') return end(used);
    if (used === 'rover') { drives = true; continue; }
    if (used === 'build') { yield* build(p, false); continue; }
    const deed = deeds().find(d => d.id === used);
    if (!deed) continue;
    const was = p.leave;
    p.leave = null;
    yield* deed.go();
    if (deed.last) return end(deed.id);
    p.leave = was;
  }
}
/** Steps out of the rover on the side where the ground is most even. */
export function getOut(p: Play) {
  const { r, land } = p.world;
  const side = [1.57, -1.57, 3.14].map(a => ({ x: r.x + Math.sin(r.turn + a) * 3.4, z: r.z + Math.cos(r.turn + a) * 3.4 }))
    .sort((a, b) => Math.abs(land.at(a.x, a.z) - r.y) - Math.abs(land.at(b.x, b.z) - r.y))[0];
  p.world.standUp(side.x, side.z, r.turn);
}

/** Somebody else drives to where the orange lamp is, and stops there. */
function driver(p: Play, where: () => { x: number; z: number } | null): ((r: Rover) => Feet) | undefined {
  if (!where()) return undefined;
  let way: Way | null = null;
  let to = { x: 1e9, z: 1e9 };
  let since = 0;
  return r => {
    const t = where();
    if (!t || Math.hypot(t.x - r.x, t.z - r.z) < 6) return { gas: 0, turn: 0, brake: true };
    since += 1 / 60;
    if (Math.hypot(t.x - to.x, t.z - to.z) > 4 || since > 9) {
      to = { x: t.x, z: t.z };
      since = 0;
      way = findWay(p.world.land, r, to);
    }
    return way ? follow(r, way) : { gas: 0, turn: 0, brake: true };
  };
}

const ways = new WeakMap<Play, { id: string; go: (w: Walker) => Steps }>();
/** Only for the robot that plays the game to test it: straight to the orange lamp, and then it presses E. */
function toLamp(p: Play, all: Thing[], me: Walker): Steps {
  let t: { id: string; x: number; z: number } | undefined = all.find(d => d.lamp === 'orange' && !d.off) ?? all.find(d => !d.off);
  const { r, rover } = p.world;
  // With nowhere to go it runs up and down a little.
  if (!t) t = { id: 'legs', x: -60 + (me.x < -50 ? 24 : -24), z: 8 };
  // Nobody walks that far when there is a rover.
  if (t && rover.visible && Math.hypot(t.x - me.x, t.z - me.z) > 90) t = { id: 'rover', x: r.x, z: r.z };
  const key = t ? `${t.id}${Math.round(t.x)},${Math.round(t.z)}` : '';
  if (ways.get(p)?.id !== key) ways.set(p, { id: key, go: walkTo(t ?? me, p.world.floor, { run: true }) });
  return ways.get(p)!.go(me);
}

/** Somebody wants to tell something. They hold up the lamp. */
export function asks(p: Play, who: string, go: () => Scene<unknown>, o: { says?: string; lamp?: 'orange' | 'blue'; last?: boolean; id?: string } = {}): Deed {
  const s = p.world.person(who);
  s.holds = o.lamp ?? 'orange';
  return {
    id: o.id ?? `ask:${who}`, x: s.x, z: s.z, r: 3.4, high: who === 'biscuit' ? 2.6 : 3.6, lamp: o.lamp ?? 'orange',
    says: o.says ?? fill(p.game, words.labels.talk).replace('{name}', nameOf(who)), last: o.last ?? true,
    go: function* () { s.holds = null; s.face(p.world.me.x, p.world.me.z); return yield* go(); },
  };
}
