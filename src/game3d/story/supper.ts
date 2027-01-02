// The evening, always the same: the bell, the table, the count, the ladder, and one window after the other.
// Then the sky turns, and months have passed.
import type { Line, Scene } from '../flow';
import { Film, type Shot } from '../modes/mode';
import { ding, layers, tune } from '../music';
import type { Play } from '../play';
import { endDay, enough, golden, monthOf, type Game } from '../rules/game';
import { mix, smooth } from '../rules/noise';
import { yards } from '../rules/town';
import { V } from '../world';
import { bed, CAMP, houseOf, keep, seats, tableAt } from './home';
import { asks, roam, type Deed } from './roam';
import { lines, today, words } from './words';

/** The orange lamp is at the bell, and whoever rings it ends the day. */
export function* bell(p: Play): Scene {
  const ring = (): Deed[] => {
    const tower = houseOf(p.game!, 'bellTower');
    if (tower) return [{ id: 'bell', ...p.world.town.door(tower.n), r: 4.4, high: 9, lamp: 'orange', says: words.labels.bell, last: true, go: () => rung(p) }];
    return [asks(p, 'tom', function* () { /* he has the ladle in his hand already */ }, { says: words.labels.table, id: 'bell' })];
  };
  yield* roam(p, { goal: today(p).goals.bell, deeds: ring });
}
function* rung(p: Play): Scene {
  ding('bell');
  const tower = houseOf(p.game!, 'bellTower');
  if (tower) p.world.town.ring();
  yield 1.1;
}

/** Something that is new in the town, told once in the whole game, by somebody at the table. */
function news(p: Play): Line[] {
  const g = p.game!;
  const homes = g.town.filter(s => s.id === 'home').length;
  const gold = golden(g).length;
  const is: [string, boolean][] = [
    ['short', enough(g).some(e => e.good !== 'beds')],
    ['aunt', g.wishes.includes('aunt')], ['ice', g.wishes.includes('ice')], ['soup', g.wishes.includes('soup')], ['rim', g.wishes.includes('rim')],
    [`${g.choices.thrown}Home`, g.wishes.includes('thrown')], ['hensHome', g.wishes.includes('hens')],
    ['golden', gold > 0], ['red', g.town.some(s => s.red && s.id === 'home')], ['yard', yards(g.town).length > 0],
    ['goldenHalf', gold * 2 >= homes && homes > 3], ['goldenAll', gold === homes && homes > 3],
    [g.choices.thrown ?? '', g.day > 5 && g.day < 8], [g.choices.percival ?? '', g.day > 1],
  ];
  const found = is.find(([k, yes]) => yes && words.evenings[k] && !g.choices[`told ${k}`]);
  if (!found) return [];
  p.game = { ...g, choices: { ...g.choices, [`told ${found[0]}`]: 'yes' } };
  return lines(p, words.evenings[found[0]]);
}

/** Supper: everybody sits down, somebody says something, and Uma counts. More words can be added, and other cases named. */
export function* table(p: Play, ...more: string[]): Scene {
  const w = p.world;
  p.leave = null;
  tune('night');
  layers(0.35 + Math.min(0.65, p.game!.town.length / 36));
  const t = tableAt(p);
  const places = seats(p);
  const all = [...w.people.values()].filter(s => s.model.visible && s.id !== 'percival' && s.id !== 'biscuit');
  w.pilot.visible = false;
  w.rover.visible = false;
  p.enter(new Film(p, (shot: Shot, time: number) => {
    const a = t.turn + 0.5 - time * 0.03;
    shot.eye = w.ground(t.x + Math.sin(a) * (t.inside ? 27 : 13), t.z + Math.cos(a) * (t.inside ? 27 : 13), t.inside ? 5.6 : 3.6);
    shot.aim = V(t.x, w.land.at(t.x, t.z) + (t.inside ? 2.6 : 1.3), t.z);
    shot.wide = 44;
    shot.speed = 2;
    shot.model = 0.8;
  }));
  p.cutTo();
  w.hour(Math.max(18.4, w.stage.hour));
  w.hour(19, 9);
  all.forEach((s, i) => {
    const q = places[i % places.length];
    s.free = false;
    s.holds = null;
    // Whoever is far away is already on the way when the picture opens.
    if (Math.hypot(s.x - q.x, s.z - q.z) > 24) s.put(q.x + Math.sin(i * 2.4) * 15, q.z + Math.cos(i * 2.4) * 15, 0);
    s.go(q.x, q.z, () => { s.turn = q.turn; s.do(q.sits ? 'sit' : ''); });
  });
  yield 3;
  const d = today(p);
  yield* p.say([...lines(p, d.supper, ...more), ...news(p)]);
  yield 0.4;
  yield* p.say(lines(p, d.count, ...more));
  yield 0.6;
}

/** The ladder, and the windows: one after the other, and the pilot's last. */
export function* lightsOn(p: Play): Scene {
  const w = p.world;
  const g = p.game!;
  const t = tableAt(p);
  const last = bed(p);
  for (const s of w.people.values()) if (s.id !== 'percival') s.hide();
  for (const s of g.town) w.town.light(s.n, 0);
  last.light(0);
  w.hour(21.2, 1.5);
  p.enter(new Film(p, (shot, time) => {
    const k = smooth(0, 8, time);
    const a = 2.6 - k * 0.45;
    shot.eye = V(mix(t.x * 0.3, -18, k) + Math.sin(a) * 92, 30, Math.cos(a) * 92);
    shot.aim = V(-22, 3, 4);
    shot.wide = 48;
    shot.speed = 1.4;
    shot.model = 0.9;
  }));
  p.cutTo();
  yield 1;
  const order = g.town.filter(s => s.id !== 'shipHouse' && s.id !== 'solarField').sort((a, b) => a.n - b.n);
  for (const s of order) {
    w.town.light(s.n, 1);
    ding('lampOn');
    yield Math.min(0.3, 4 / order.length);
  }
  yield 1;
  last.light(1);
  ding('lampOn');
  yield 1.4;
  yield* p.say(lines(p, today(p).night));
  yield 0.5;
}
/** The whole evening. */
export function* supper(p: Play, ...more: string[]): Scene {
  yield* p.may((function* () {
    yield* table(p, ...more);
    yield* lightsOn(p);
  })());
}

/** The sky turns quickly, and it is another season. The game is kept. */
export function* months(p: Play): Scene {
  const w = p.world;
  p.game = endDay(p.game!);
  keep(p);
  const g: Game = p.game;
  p.caption = { big: today(p).later, small: `Month ${monthOf(g)}` };
  let hour = w.stage.hour;
  const stop = w.also(dt => { hour += dt * 15; w.hour(hour % 24); });
  yield 3.2;
  yield* p.dark(1.4);
  stop();
  p.caption = null;
}
export { CAMP };
