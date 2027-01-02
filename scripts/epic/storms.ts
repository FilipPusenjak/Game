// Plays many storms with the rules alone, without pictures, each from another landing place. Needs the land: run "npm run build" before.
// npx tsx scripts/epic/storms.ts <first> <last> [seconds that the hands are late, such as 0.4] [1 to stay long enough for somebody to get hurt]
// For a new mission, copy this file: who is late, and how the keys are only up or down, stays the same.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../../src/epic/bake';
import crew from '../../src/epic/data/crew.json';
import * as D from '../../src/epic/rules/dark';
import { Around } from '../../src/epic/rules/field';
import * as P from '../../src/epic/rules/place';

const b = gunzipSync(readFileSync(new URL('../../dist/epic/world.bin', import.meta.url)));
const relief = unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer).relief;
function placeAt(ship: { x: number; z: number }): D.Place {
  for (const l of [...P.LEVEL, { ...ship, r: 24 }]) relief.level(l.x, l.z, l.r);
  const at = D.spotsOf(ship), a = new Around((x, z, f) => relief.height(x, z, f), D.freeOf(at, P.freeOf(ship)));
  return { at, land: { at: (x, z) => relief.height(x, z, 0.25), stones: (x, z, k) => a.near(x, z, k), solids: [...P.camp(ship).solids, ...D.solidsOf(at)] } };
}
const [lo = 0, hi = 5, late = 0, stay = 0] = process.argv.slice(2).map(Number);
const sgn = (x: number) => (Math.abs(x) < 0.25 ? 0 : Math.sign(x));
for (let n = lo; n < hi; n++) {
  const p = placeAt({ x: 200 + ((n * 137) % 700) - 350, z: -500 + ((n * 251) % 600) - 300 });
  const all = crew.resolute.map(c => c.id); const dead = n % 5 === 4 ? all.filter((_, i) => (i * 7 + n) % 11 < 4 + (n % 7)) : [];
  let e = D.newDark(p, D.castOf(dead), n * 17 + 3, crew.cold.filter(x => !dead.includes(x))); let t = 0; const log: string[] = []; let part = e.part, at = 0; const times: string[] = []; const old: D.Dark[] = []; let cool = 0;
  while (e.part !== 'sun' && t < 1100) {
    t += 1 / 60; old.push(e); if (old.length > late * 60 + 1) old.shift();
    const see = old[0].part === e.part && !['box', 'black'].includes(e.part) ? old[0] : e; let m = D.helper(late ? { ...see, was: e.was } : e, p, t);
    if (late) { if (m.press || m.pick) { if (t < cool) m = { ...m, press: false, pick: 0 }; else if (m.press || m.pick) cool = t + (e.part === 'black' ? 0.75 : 0.7); } m = { ...m, drive: { ahead: sgn(m.drive.ahead), side: sgn(m.drive.side), burn: m.drive.burn } }; const a = Math.round(Math.atan2(m.go.x, m.go.z) / (Math.PI / 8)) * Math.PI / 8; const g = Math.hypot(m.go.x, m.go.z); m.go = { ...m.go, x: g > 0.1 ? Math.sin(a) : 0, z: g > 0.1 ? Math.cos(a) : 0 }; }
    if (stay && e.part === 'field' && e.t < 97 && m.press && D.offer(e, p)?.what === 'call') m = D.REST;
    const [q, ev] = D.act(e, m, p, 1 / 60); e = D.held(q, m);
    for (const x of ev) if (['left', 'hurtDead', 'stalled', 'frozen', 'lostDead', 'dies', 'lostIt', 'fuse', 'spark', 'trip', 'rescued', 'torn', 'free', 'hurtIn'].includes(x)) log.push(`${t.toFixed(0)}${x}`);
    if (e.part !== part) { if (!['box', 'days'].includes(part)) times.push(`${part} ${(t - at).toFixed(0)}${part === 'field' ? `/${D.stowed(e)}` : part === 'race' ? `/${e.clog.toFixed(0)}` : part === 'lost' ? `/${e.left.toFixed(0)}` : ''}`); part = e.part; at = t; }
    if (ev.includes('stalled') || ev.includes('frozen') || ev.includes('dark')) { times.push('LOST ' + ev); break; }
  }
  console.log(n, `-${dead.length}`, e.part === 'sun' ? 'ok' : 'STUCK ' + e.part, t.toFixed(0), times.join(' '), '| dead', e.dead.join() || '-', 'gone', e.power.gone.join() || '-', e.power.heard ? '' : 'UNHEARD', '|', log.join(' ').slice(0, 300));
}
