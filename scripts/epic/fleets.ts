// Plays many fleets with the rules alone, without pictures, each from another landing place. Needs the land: run "npm run build" before.
// npx tsx scripts/epic/fleets.ts <first> <last> [seconds that the hands are late, such as 0.4] [order: own, or all for a new order every time]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../../src/epic/bake';
import crew from '../../src/epic/data/crew.json';
import { KINDS, type Kind } from '../../src/epic/rules/arrive';
import { Around } from '../../src/epic/rules/field';
import * as F from '../../src/epic/rules/fleet';
import * as P from '../../src/epic/rules/place';

const b = gunzipSync(readFileSync(new URL('../../dist/epic/world.bin', import.meta.url)));
const relief = unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer).relief;
function placeAt(ship: { x: number; z: number }): F.Place {
  const at = F.spotsOf(ship);
  for (const l of [...P.LEVEL, { ...ship, r: 24 }, ...F.levels(at)]) relief.level(l.x, l.z, l.r);
  const a = new Around((x, z, f) => relief.height(x, z, f), F.freeOf(at, P.freeOf(ship)));
  return { at, land: { at: (x, z) => relief.height(x, z, 0.25), stones: (x, z, k) => a.near(x, z, k), solids: P.camp(ship).solids } };
}
const [lo = 0, hi = 5, late = 0] = process.argv.slice(2, 5).map(Number);
const every = process.argv[5] === 'all';
const orders: Kind[][] = KINDS.flatMap(a => KINDS.filter(x => x !== a).flatMap(b => KINDS.filter(x => x !== a && x !== b).map(c => [a, b, c, KINDS.find(x => x !== a && x !== b && x !== c)!])));
const sgn = (x: number) => (Math.abs(x) < 0.25 ? 0 : Math.sign(x));
let good = 0;
for (let n = lo; n < hi; n++) {
  const p = placeAt({ x: 200 + ((n * 137) % 700) - 350, z: -500 + ((n * 251) % 600) - 300 });
  const ids = crew.resolute.map(c => c.id); const dead = n % 5 === 4 ? ids.filter((_, i) => (i * 7 + n) % 11 < 4 + (n % 8)) : [];
  let e = F.newFleet(p, F.castOf(dead), n * 17 + 3, n % 2 === 0); let t = 0, at = 0, part = e.part, cool = 0; const old: F.Fleet[] = [], log: string[] = [], times: string[] = [];
  const order = orders[(n * 7) % 24]; const jit = late ? (((n * 37) % 21) / 10 - 1) * 0.25 : 0;
  while (e.part !== 'done' && t < 1600) {
    t += 1 / 60; old.push(e); if (old.length > late * 60 + 1) old.shift();
    const see = old[0].part === e.part && e.part !== 'board' ? old[0] : e; let m = F.helper(late ? { ...see, was: e.was } : e, p, t, late + jit);
    if (every && e.part === 'board' && (m.pass || m.pick)) { const l = F.choices(e); const want = m.pass && l[e.pick] === 'clear' ? 'clear' : F.nextPad(e) < 0 && F.rough(e) >= 0 ? 'clear' : order.find(k => l.includes(k))!; m = l[e.pick] === want ? { ...F.REST, pass: true } : { ...F.REST, pick: 1 }; }
    if (late) { if (m.press || m.pick) { if (t < cool) m = { ...m, press: false, pick: 0 }; else cool = t + 0.7; } m = { ...m, drive: { ahead: sgn(m.drive.ahead), side: sgn(m.drive.side), burn: m.drive.burn } }; const a = Math.round(Math.atan2(m.go.x, m.go.z) / (Math.PI / 8)) * Math.PI / 8, g = Math.hypot(m.go.x, m.go.z); m.go = { ...m.go, x: g > 0.1 ? Math.sin(a) : 0, z: g > 0.1 ? Math.cos(a) : 0 }; }
    const [q, ev] = F.act(e, m, p, 1 / 60); e = F.held(q, m);
    for (const x of ev) if (['planted', 'time', 'called', 'again', 'dry', 'hard', 'crash', 'blocked', 'leans', 'burnt', 'falls', 'stands', 'rigDead'].includes(x)) log.push(`${t.toFixed(0)}${x === 'called' ? `${e.now}>${e.to}` : x}`);
    if (e.part !== part) { if (['ground', 'rush', 'hold'].includes(part)) times.push(`${part} ${(t - at).toFixed(0)}`); part = e.part; at = t; }
    if (ev.includes('burnt')) break;
  }
  const s = F.sum(e); const ok = e.part === 'done' && !e.lost.length && !e.dead.length && e.reactor; if (ok) good++;
  console.log(n, `-${dead.length}`, n % 2 ? 'unheard' : 'heard', ok ? 'ALL HOME' : e.part === 'done' ? 'LOSSES' : `STUCK ${e.part}`, t.toFixed(0), `${s.came}/${s.all}`, e.reactor ? '' : 'NO REACTOR', times.join(' '), '|', log.join(' '));
}
console.log(good, 'of', hi - lo);
