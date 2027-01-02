// How the town looks when a part of a day begins: who is there, where they stand, where one eats, and where the pilot sleeps.
import { showGame } from '../modes/building';
import { Walking } from '../modes/walking';
import type { Scene } from '../flow';
import type { Play } from '../play';
import { golden, peopleOf, type Game } from '../rules/game';
import { PAD } from '../rules/land';
import { lampPlaces } from '../rules/shadow';
import { luck } from '../rules/noise';
import { middle, wishes, yards } from '../rules/town';
import { benchToday, openBench } from '../rules/game';
import { keepGame, keepStars } from '../save';
import { dustyMorning } from '../scene/broom';
import { putSign } from '../scene/sign';
import { BENCH } from '../scene/bench';
import { CAMP, ROUND } from '../scene/camp';
import { CREW } from '../world';
import { clean } from './title';
import { SPEAKERS } from './words';
import { showWishes } from './wishes';

export const houseOf = (g: Game, id: string) => g.town.find(s => s.id === id) ?? null;

/** Everybody who lives here now, without the robots and without the pilot. */
export const everybody = (g: Game): string[] => [...CREW, ...Object.keys(SPEAKERS).filter(id => SPEAKERS[id].home && !CREW.includes(id) && g.here.includes(SPEAKERS[id].home!))];
/** Those who live in the house of this household. */
export const familyOf = (home: string) => Object.keys(SPEAKERS).filter(id => SPEAKERS[id].home === home);

export interface Place { x: number; z: number; turn: number }
/** Where everybody eats: round the pot, later in the Golden Nose. "turn" looks from there to those who sit outside. */
export function tableAt(p: Play): Place & { inside: boolean } {
  const house = houseOf(p.game!, 'canteen');
  if (!house) return { ...CAMP.pot, turn: ROUND.turn, inside: false };
  return { ...middle(house), turn: 0, inside: true };
}
/** Who sits beside whom. At first every house sits together. With the years they mix, and nobody has planned it. */
export function atTable(g: Game): string[] {
  const all = everybody(g);
  const roll = luck(g.seed * 13 + g.day);
  for (let k = 0; k < Math.max(0, g.day - 5) * 3; k++) {
    const [a, b] = [Math.floor(roll() * all.length), Math.floor(roll() * all.length)];
    [all[a], all[b]] = [all[b], all[a]];
  }
  return all;
}
/** Where the pilot sleeps: in front of this door, and this is how its window is lit. */
export function bed(p: Play): Place & { light(level: number | null): void } {
  const w = p.world;
  const house = houseOf(p.game!, 'shipHouse');
  if (house) return { ...w.town.door(house.n), light: l => w.town.light(house.n, l) };
  const a = w.shipTurn;
  return { x: w.f.x + Math.sin(a) * 11.5, z: w.f.z + Math.cos(a) * 11.5, turn: a + Math.PI, light: l => { w.shipLight(l); w.camp.light(l); } };
}

/** Yards, golden windows and door lamps, as the town stands now. */
export function dress(p: Play) {
  const g = p.game!;
  const t = p.world.town;
  p.world.stands = g.town;
  t.yards(yards(g.town));
  t.golden(golden(g));
  for (const s of g.town) if (s.id === 'home') t.wishes(s.n, g.day >= 5 ? wishes(s, g.town) : null);
}

/** The whole world as it is on this day, behind a dark curtain. */
export function setUp(p: Play) {
  const w = p.world;
  const g = p.game!;
  clean(p);
  p.title = false;
  showGame(p, g);
  dress(p);
  for (const s of g.town) w.town.light(s.n, null);
  w.target.visible = true;
  // The stones of the little night, on their poles.
  w.town.posts(lampPlaces(Number(g.choices.lamps ?? 0)));
  // Dust on the solar fields, until the devil has been there.
  if (g.day === 7 && !g.choices.devil) dustyMorning(w, g.town);
  w.landShip(CAMP.ship.x, CAMP.ship.z);
  w.shipLight(null);
  w.ship.visible = !houseOf(g, 'shipHouse');
  // Since it has a name, one reads it at the entrance.
  if (g.name) putSign(w, g.name);
  w.wreck.visible = g.day < 1 || (g.day === 1 && !g.did);
  parkRover(p);
  showCamp(p);
  placeEverybody(p);
}
/** The camp, Uma's bench with today's boxes, and what stands at Rosa's door. */
function showCamp(p: Play) {
  const w = p.world;
  const g = p.game!;
  const rosa = g.homes.rosa ?? g.town.find(s => s.id === 'home')?.n;
  const packed = g.day < 15 || (g.day === 15 && !g.did);
  const d = rosa === undefined || !packed ? null : w.town.door(rosa);
  w.camp.show(g.day, g.did, d && { x: d.x + Math.cos(d.turn) * 1.5, z: d.z - Math.sin(d.turn) * 1.5, turn: d.turn + Math.PI });
  const today = benchToday(g) ? openBench(g).bench : null;
  const left = today && !today.taken.some(n => n !== null) ? today.boxes : [];
  w.bench.fill(left, g.seed + g.day * 7 + (today?.round ?? 0));
}
export function parkRover(p: Play, at: { x: number; z: number } = CAMP.rover, turn = 2.2) {
  const w = p.world;
  w.r = { ...w.r, x: at.x, z: at.z, y: w.land.at(at.x, at.z), turn, speed: 0, slide: 0, power: 1 };
  w.rover.visible = true;
  w.tracks.lift();
}

/** Everybody is where one would look for them. */
export function placeEverybody(p: Play) {
  const w = p.world;
  const g = p.game!;
  w.camp.clear();
  for (const s of w.people.values()) s.hide();
  const doors = g.town.filter(s => s.id !== 'solarField').map(s => w.town.door(s.n));
  everybody(g).forEach((id, i) => {
    const s = w.person(id);
    const d = doors[(i * 5 + g.day) % Math.max(1, doors.length)] ?? { x: -40, z: 16, turn: 0 };
    s.put(d.x + Math.sin(i * 2.4) * 2.2, d.z + Math.cos(i * 2.4) * 2.2, i);
    s.free = true;
    s.holds = null;
    s.do('');
  });
  // Those whom one needs every day have their own places.
  const at = (id: string, x: number, z: number, turn: number) => { const s = w.person(id); s.put(x, z, turn); s.free = false; return s; };
  const [s, c] = [Math.sin(BENCH.turn), Math.cos(BENCH.turn)];
  at('uma', BENCH.x + c * 7.1 + s * 0.2, BENCH.z - s * 7.1 + c * 0.2, BENCH.turn - 0.3);
  at('tom', CAMP.pot.x + 1.4, CAMP.pot.z - 1.5, -0.75);
  const robot = w.person('biscuit');
  robot.put(CAMP.stones.x + 2.6, CAMP.stones.z - 2.4, -0.8);
  robot.free = true;
  // Percival sweeps the landing ring. Nobody has asked him to. If only his battery was taken, he still sits where he was.
  if (g.day > 1 || g.did || g.choices.percival !== 'battery') {
    const s = at('percival', PAD.x + 21, PAD.z + 13, -2.4);
    s.holds = 'broom';
    s.do('sweep');
  }
  showWishes(p);
}

/** Behind a curtain, the pilot is back between the ship and the town, and it is this hour. */
export function* backHome(p: Play, hour = 15.5, at: Place = { x: -58, z: 12, turn: 1.8 }): Scene {
  yield* p.dark();
  p.world.hour(hour);
  parkRover(p);
  placeEverybody(p);
  p.world.standUp(at.x, at.z, at.turn);
  // Or one would still look at the place from which one has just come.
  p.enter(new Walking(p, { noBuild: true }));
  p.light();
}
/** The big thing of this day is done. From now on a game that is opened again goes on from here. */
export function done(p: Play) {
  p.game = { ...p.game!, did: true };
  keep(p);
}
export function keep(p: Play) {
  // Stars belong to the browser and not to this one game, so a moment that is only played again brings them too.
  for (const [part, n] of Object.entries(p.game?.stars ?? {})) if (n > (p.best[part] ?? 0)) { p.best[part] = n; keepStars(part, n); }
  if (p.keeps) keepGame(p.game);
}
export { CAMP, peopleOf };
