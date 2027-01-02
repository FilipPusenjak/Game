// How the town looks when a part of a day begins: who is there, where they stand, where one eats, and where the pilot sleeps.
import { showGame } from '../modes/building';
import type { Scene } from '../flow';
import type { Play } from '../play';
import { golden, peopleOf, type Game } from '../rules/game';
import { PAD } from '../rules/land';
import { middle, wishes, yards } from '../rules/town';
import { keepGame } from '../save';
import { CREW } from '../world';
import { clean } from './title';
import { SPEAKERS } from './words';

/** Between the town and the landing ring, where nobody builds: the pot, the bench with the boxes, the rover, the ship. */
export const CAMP = { pot: { x: -66, z: 20 }, bench: { x: -67, z: 2 }, rover: { x: -60, z: 33 }, ship: { x: PAD.x + 4, z: PAD.z - 3 } };
export const houseOf = (g: Game, id: string) => g.town.find(s => s.id === id) ?? null;

/** Everybody who lives here now, without the robots and without the pilot. */
export const everybody = (g: Game): string[] => [...CREW, ...Object.keys(SPEAKERS).filter(id => SPEAKERS[id].home && !CREW.includes(id) && g.here.includes(SPEAKERS[id].home!))];
/** Those who live in the house of this household. */
export const familyOf = (home: string) => Object.keys(SPEAKERS).filter(id => SPEAKERS[id].home === home);

export interface Place { x: number; z: number; turn: number }
/** Where everybody eats: round the pot, later in the Golden Nose. */
export function tableAt(p: Play): Place & { inside: boolean } {
  const house = houseOf(p.game!, 'canteen');
  if (!house) return { ...CAMP.pot, turn: 0.4, inside: false };
  return { ...middle(house), turn: p.world.town.door(house.n).turn + Math.PI, inside: true };
}
/** Places to sit or stand round the table, the best ones first. */
export function seats(p: Play): (Place & { sits: boolean })[] {
  const t = tableAt(p);
  const all: (Place & { sits: boolean })[] = [];
  const ring = (r: number, n: number, from: number, to: number, sits: boolean) => {
    for (let i = 0; i < n; i++) {
      const a = t.turn + from + ((to - from) * (i + 0.5)) / n;
      all.push({ x: t.x + Math.sin(a) * r, z: t.z + Math.cos(a) * r, turn: a + Math.PI, sits });
    }
  };
  if (t.inside) {
    ring(8.6, 9, -0.9, 0.9, false);
    ring(10.4, 13, -1.1, 1.1, false);
    ring(12.2, 16, -1.2, 1.2, false);
  } else ring(3.6, 10, -2.6, 2.6, true);
  return all;
}
/** Where the pilot sleeps: in front of this door, and this is how its window is lit. */
export function bed(p: Play): Place & { light(level: number | null): void } {
  const w = p.world;
  const house = houseOf(p.game!, 'shipHouse');
  if (house) return { ...w.town.door(house.n), light: l => w.town.light(house.n, l) };
  const a = w.shipTurn;
  return { x: w.f.x + Math.sin(a) * 11.5, z: w.f.z + Math.cos(a) * 11.5, turn: a + Math.PI, light: l => w.shipLight(l) };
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
  w.landShip(CAMP.ship.x, CAMP.ship.z);
  w.shipLight(null);
  w.ship.visible = !houseOf(g, 'shipHouse');
  w.wreck.visible = g.day < 1 || (g.day === 1 && !g.did);
  parkRover(p);
  placeEverybody(p);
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
  at('uma', CAMP.bench.x + 1.5, CAMP.bench.z + 2.4, -1.3);
  at('tom', CAMP.pot.x - 2, CAMP.pot.z - 1.6, 1);
  const robot = w.person('biscuit');
  robot.put(-50, 26, 1);
  robot.free = true;
  // Percival sweeps the landing ring. Nobody has asked him to. If only his battery was taken, he still sits where he was.
  if (g.day > 1 || g.did || g.choices.percival !== 'battery') {
    const s = at('percival', PAD.x + 21, PAD.z + 13, -2.4);
    s.holds = 'broom';
    s.do('sweep');
  }
}

/** Behind a curtain, the pilot is back between the ship and the town, and it is this hour. */
export function* backHome(p: Play, hour = 15.5, at: Place = { x: -58, z: 12, turn: 1.8 }): Scene {
  yield* p.dark();
  p.world.hour(hour);
  parkRover(p);
  placeEverybody(p);
  p.world.standUp(at.x, at.z, at.turn);
  p.light();
}
/** The big thing of this day is done. From now on a game that is opened again goes on from here. */
export function done(p: Play) {
  p.game = { ...p.game!, did: true };
  keep(p);
}
export function keep(p: Play) { if (p.keeps) keepGame(p.game); }
export { peopleOf };
