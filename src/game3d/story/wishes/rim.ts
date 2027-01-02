// A flat place high on the rim. Whoever climbs up there once finds a bench the next day. Olga says it was only left over.
import * as THREE from 'three';
import type { Line, Scene } from '../../flow';
import { Sitting } from '../../modes/sitting';
import type { Play } from '../../play';
import { BLUE, choose } from '../../rules/game';
import { PLACES } from '../../rules/land';
import { TRAIL } from '../../rules/rim';
import { COLOURS, glue, paint, put } from '../../scene/models';
import { ball, box, can } from '../../scene/shapes';
import { V } from '../../world';
import { everybody, parkRover } from '../home';
import { fill, lines, words } from '../words';
import type { Wish } from './index';
import { leave } from './left';
import { goalOf, say, star } from './ride';
import { sign } from './sign';

const AT = PLACES.bench;
const FOUND = 'rim found';
const HEARD = 'rim heard';
/** From here the town lies there, and the small blue star there. */
const TOWN = Math.atan2(-AT.x, -AT.z);
const STAR = Math.atan2(-0.72, 0.42);
const TURN = (TOWN + STAR) / 2;
const mine = words.wishes.rim as unknown as { end: Record<string, Line[]> };

/** Two halves of a tank, three planks from a crate, and a back that leans just as far as one likes to lean. */
export function makeBench(cups: boolean): THREE.Group {
  const g = new THREE.Group();
  const wood = paint('#c98f56', { rough: 0.8 });
  const dark = paint('#a5693f', { rough: 0.85 });
  const cream = paint(COLOURS.cream, { rough: 0.5 });
  for (const x of [-1.25, 1.25]) {
    put(g, can(0.44, 0.44, 0.3, 24), cream, { x, y: 0.2, rz: Math.PI / 2, s: [1, 1, 1] });
    put(g, can(0.3, 0.3, 0.33, 24), paint(COLOURS.orange), { x, y: 0.2, rz: Math.PI / 2 });
    put(g, box(0.14, 1.15, 0.12, 0.04), dark, { x, y: 1.05, z: -0.42, rx: -0.2 });
  }
  for (let i = 0; i < 3; i++) put(g, box(3.2, 0.1, 0.27, 0.04), i === 1 ? wood : dark, { y: 0.66, z: 0.28 - i * 0.3, rx: -0.03 });
  for (let i = 0; i < 2; i++) put(g, box(3.2, 0.25, 0.09, 0.04), i ? dark : wood, { y: 1.08 + i * 0.32, z: -0.38 - i * 0.065, rx: -0.2 });
  // Somebody has painted a small star on it.
  for (let i = 0; i < 2; i++) put(g, box(0.17, 0.17, 0.02, 0.01), paint('#57b6e8', { glow: 0.25 }), { x: 1.2, y: 1.41, z: -0.385, rx: -0.2, rz: i * 0.785 });
  if (cups) for (const [x, c] of [[-0.18, '#e4572e'], [0.16, '#1f8a9c']] as const) {
    put(g, can(0.11, 0.09, 0.2, 14), paint(c, { rough: 0.5 }), { x, y: 0.81, z: 0.05 });
    put(g, new THREE.TorusGeometry(0.06, 0.02, 6, 12), paint(c, { rough: 0.5 }), { x: x + 0.13, y: 0.81, z: 0.05 });
  }
  // A lamp that Jun can see from the mast.
  put(g, can(0.04, 0.05, 2.1, 8), dark, { x: 1.75, y: 1.05, z: -0.3 });
  put(g, ball(0.17, 14), paint('#ffd9a0', { glow: 1.3 }), { x: 1.75, y: 2.2, z: -0.3 });
  glue(g);
  return g;
}
/** Small lamps on crooked sticks, all the way up. At night one sees them from the town. */
function makeTrail(at: (x: number, z: number) => number): THREE.Group {
  const g = new THREE.Group();
  const stick = paint('#a5693f', { rough: 0.85 });
  const light = paint('#ffd9a0', { glow: 1.5 });
  const hat = paint(COLOURS.orange);
  const stone = paint(COLOURS.cream, { rough: 0.8 });
  TRAIL.forEach(([x, z], i) => {
    const y = at(x, z);
    const lean = (i % 3 - 1) * 0.09;
    put(g, can(0.05, 0.07, 1.5, 7), stick, { x, y: y + 0.7, z, rz: lean });
    put(g, ball(0.19, 12), light, { x: x - lean * 0.9, y: y + 1.5, z });
    put(g, can(0.03, 0.24, 0.16, 12), hat, { x: x - lean * 0.95, y: y + 1.72, z, rz: lean });
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + i; put(g, ball(0.16, 8), stone, { x: x + Math.sin(a) * 0.36, y: y + 0.03, z: z + Math.cos(a) * 0.36, s: [1, 0.7, 1] }); }
  });
  glue(g);
  return g;
}
let trail: THREE.Group | null = null;
/** It stands there from the day after somebody has been up. If nobody ever goes, Olga is not that patient. */
const stands = (p: Play) => { const g = p.game!; return g.day >= 6 || g.wishes.includes('rim') || Number(g.choices[FOUND] ?? 99) < g.day; };
/** Who sits there this evening. It is never somebody who waits for the pilot in the town. */
const TURNS = ['olga', 'ada', 'uma', 'rosa', 'ben', 'noor'];
function sitter(p: Play): string | null {
  const g = p.game!;
  if (!g.did || g.day === 9) return null;
  const lives = everybody(g);
  const waits = BLUE.filter(b => b.day <= g.day && !g.wishes.includes(b.id)).map(b => words.wishes[b.id]?.lamp);
  const can = TURNS.map((_, i) => TURNS[(i + g.day) % TURNS.length]).filter(id => lives.includes(id) && !waits.includes(id));
  const heard = (g.choices[HEARD] ?? '').split(' ');
  return can.find(id => !heard.includes(id)) ?? can[0] ?? null;
}
const place = (side: number, back = 0) => V(Math.cos(TURN) * side + Math.sin(TURN) * back, 0, -Math.sin(TURN) * side + Math.cos(TURN) * back).add(V(AT.x, 0, AT.z));
/** Brings whoever it is up here. They stay until the evening is over. */
function seat(p: Play) {
  const id = sitter(p);
  if (!id) return null;
  const s = p.world.person(id);
  const at = place(0.75, 0.05);
  const w = p.world;
  s.sit(at.x, at.z, TURN, 0.72, w.land.at(AT.x, AT.z) - w.land.at(at.x, at.z));
  s.holds = null;
  s.free = false;
  return id;
}

function* sit(p: Play): Scene<boolean> {
  const w = p.world;
  const g = p.game!;
  const evening = g.did;
  const at = place(-0.75, 0.1);
  const who = sitter(p);
  w.standUp(at.x, at.z, TURN);
  w.me = { ...w.me, y: w.land.at(AT.x, AT.z) + 0.4 };
  w.pilot.do('sit');
  // Nobody wants to look at the back of a rover. It waits behind them.
  if (w.rover.visible && Math.hypot(w.r.x - AT.x, w.r.z - AT.z) < 40) { const q = place(3, -11); parkRover(p, q, TURN + 0.9); }
  // The day goes down while one sits there.
  if (evening && w.stage.hour < 18.45) w.hour(18.45, 15);
  const mode = new Sitting(p, {
    x: AT.x, z: AT.z, turn: TURN, first: TOWN, second: STAR, rise: evening ? 0.11 : 0.02, quiet: evening ? 10 : 4,
    goal: m => goalOf('rim', 'best').replace('{m}', String(m)), far: () => say(p, 'rim', 'far', 5),
  });
  p.enter(mode);
  if (evening) yield () => mode.answer !== null || mode.t > 8.5; else yield () => mode.answer !== null || mode.t > 6;
  const shows = evening ? 'star' : 'day';
  if (mode.answer === null && !(`rim ${shows}` in p.game!.choices)) { say(p, 'rim', shows, 5.5); p.game = choose(p.game!, `rim ${shows}`, 'yes'); }
  yield () => mode.answer !== null || mode.t > (evening ? 15 : 12);
  const heard = (p.game!.choices[HEARD] ?? '').split(' ').filter(Boolean);
  if (mode.answer === null && who && !heard.includes(who)) {
    yield* p.say(lines(p, mine.end[who]));
    p.game = choose(p.game!, HEARD, [...heard, who].join(' '));
  }
  yield () => mode.answer !== null;
  const out = place(-0.75, 1.6);
  w.standUp(out.x, out.z, TURN);
  w.pilot.do('');
  return evening;
}

const shown = new Map<boolean, THREE.Group>();
export const wish: Wish = {
  go: sit,
  again: true,
  at: p => (stands(p) ? { ...AT, r: 3.2, says: words.labels.rim, lamp: p.game!.wishes.includes('rim') || p.game!.day === 9 ? undefined : 'blue' } : null),
  off: p => !stands(p),
  always: p => {
    const g = p.game;
    if (!g) return;
    const w = p.world;
    const y = w.land.at(AT.x, AT.z);
    if (!stands(p)) {
      // Nothing but a flat place and a view. Somebody down there has good eyes.
      leave(p, { move: () => {
        if (FOUND in p.game!.choices || !w.pilot.visible || p.talk.busy || Math.hypot(w.me.x - AT.x, w.me.z - AT.z) > 7) return;
        p.game = choose(p.game!, FOUND, String(p.game!.day));
        say(p, 'rim', 'found', 6);
      } });
      return;
    }
    const cups = g.wishes.includes('rim');
    const b = shown.get(cups) ?? makeBench(cups);
    shown.set(cups, b);
    b.position.set(AT.x, y - 0.02, AT.z);
    b.rotation.y = TURN;
    leave(p, { model: b, solid: 2 });
    const l = place(1.75, -0.3);
    star(p, l.x, y + 2.2, l.z, '#ffc987', 2.6);
    leave(p, { model: trail ??= makeTrail(w.land.at) });
    for (const [lx, lz] of TRAIL) star(p, lx, w.land.at(lx, lz) + 1.5, lz, '#ffc987', 1.5);
    const s = place(3.4, 0.4);
    sign(p, fill(g, (words.signs as Record<string, string>).bench), s.x, s.z, TURN + 2.7);
    seat(p);
  },
};
