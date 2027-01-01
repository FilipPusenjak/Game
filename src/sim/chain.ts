// What all worlds together need and make, as if Earth were silent: who feeds whom, and what is still missing.
import { isCrewed, planMonth } from './colony';
import { bodyOf, cargoOf } from './data';
import { buysForTown } from './conditions';
import { standing } from './map';
import { rulesFor } from './rules';
import { withTowns } from './towns';
import { yardForRoute } from './trade';
import type { ChainLink, GameData, GameState } from './types';

/** The same game, as if Earth had just fallen silent: no supply ships, no rockets, no crisis. */
export const asIfSilent = (s: GameState): GameState =>
  s.silence ? s : { ...s, crisis: null, events: [], silence: { started: s.month, ends: s.month + 1, worlds: [], people: 0, nextTrouble: Infinity, warned: {}, dead: false } };

export interface ChainPlace { id: string; need: number; makes: number; have: number }
export interface ChainRow { good: string; need: number; makes: number; have: number; places: ChainPlace[] }

const tidy = (x: number) => Math.round(x * 10) / 10;

/** One line for every good that freighters carry: what everybody needs in a month, and what everybody makes. */
export function chainNow(files: GameData, now: GameState): ChainRow[] {
  const s = asIfSilent(now);
  const data = withTowns(files, s);
  const rows: ChainRow[] = Object.keys(files.silence.fleet.unit).map(good => ({ good, need: 0, makes: 0, have: 0, places: [] }));
  for (const w of data.worlds) {
    const c = s.colonies[w.id];
    if (!c || c.people === 0) continue;
    const { flows } = planMonth(rulesFor(data, s, w.id), c, s.month);
    for (const row of rows) {
      const f = flows[row.good];
      const place = { id: w.id, need: f.need, makes: f.made + f.spareLocal + f.earth - f.crates + f.spareEarth, have: c.stores[row.good].earth + c.stores[row.good].local };
      row.places.push(place);
      row.need = tidy(row.need + place.need);
      row.makes = tidy(row.makes + place.makes);
      row.have = tidy(row.have + place.have);
    }
  }
  return rows;
}

/** While everybody gets ready, towns on the home world grow what nobody else can. This is the share of one town. */
export function forOthers(files: GameData, s: GameState, id: string): Record<string, number> {
  const home = files.worlds.find(w => w.independence)!.id;
  const towns = files.worlds.filter(w => bodyOf(w) === home && s.colonies[w.id].people > 0 && buysForTown(s, w.id)).length;
  if (!s.fleet.ready || towns === 0 || bodyOf(files.worlds.find(w => w.id === id)!) !== home) return {};
  const share: Record<string, number> = {};
  for (const { good, places } of chainNow(files, s)) {
    if (!files.silence.larder.includes(good)) continue;
    let missing = 0;
    for (const p of places) {
      const there = bodyOf(files.worlds.find(w => w.id === p.id)!) === home;
      if (!there) missing += Math.max(0, p.need - p.makes);
      else if (!buysForTown(s, p.id)) missing -= Math.max(0, p.makes - p.need);
    }
    share[good] = Math.max(0, missing / towns);
  }
  return share;
}

/** Whether a world does for the others today what it is there for. */
export function worldWorks(files: GameData, s: GameState, link: ChainLink, rows: ChainRow[]): 'works' | 'rests' | 'nobody' {
  const places = files.worlds.filter(w => bodyOf(w) === link.world && s.colonies[w.id].people > 0);
  if (places.length === 0) return 'nobody';
  const { shows } = link;
  const runs = (kind: (id: string) => boolean) => places.some(w => standing(s.colonies[w.id]).some(m => kind(m.cargo) && !m.repair && m.outUntil <= s.month && isCrewed(cargoOf(files, m.cargo), s.colonies[w.id], m)));
  const works =
    'good' in shows ? places.some(w => rows.find(r => r.good === shows.good)?.places.some(p => p.id === w.id && p.makes > p.need))
      : 'running' in shows ? runs(id => shows.running.includes(id))
        : 'light' in shows ? runs(id => !!cargoOf(files, id).beams)
          : 'holidays' in shows ? runs(id => !!cargoOf(files, id).guestBeds)
            : 'yard' in shows ? yardForRoute(files, s)?.world === link.world || runs(id => !!cargoOf(files, id).port)
              : places.some(w => (s.colonies[w.id].materials[shows.material] ?? 0) > 0);
  return works ? 'works' : 'rests';
}

/** How many more buildings of one kind, on one world, would make what is still missing. */
export function wouldHelp(files: GameData, s: GameState, row: ChainRow): { cargo: string; world: string; more: number } | null {
  const missing = row.need - row.makes;
  if (missing <= 0.5) return null;
  let best: { cargo: string; world: string; each: number } | null = null;
  for (const p of row.places) {
    const rules = rulesFor(files, s, p.id);
    for (const m of standing(s.colonies[p.id])) {
      const each = cargoOf(rules, m.cargo).makes?.[row.good] ?? 0;
      if (cargoOf(files, m.cargo).wearsOutAfterMonths) continue;
      if (!best || each > best.each) best = { cargo: m.cargo, world: bodyOf(files.worlds.find(w => w.id === p.id)!), each };
    }
  }
  return best && best.each > 0 ? { cargo: best.cargo, world: best.world, more: Math.ceil(missing / best.each) } : null;
}

/** Machines that wear out before a silence would be over. Nobody away from Earth can build new ones. */
export function wearsOutSoon(files: GameData, s: GameState): { world: string; cargo: string; n: number }[] {
  const ends = s.silence?.ends ?? s.month + files.silence.months;
  const list: { world: string; cargo: string; n: number }[] = [];
  for (const w of files.worlds) {
    const c = s.colonies[w.id];
    if (c.people === 0) continue;
    const rules = rulesFor(files, s, w.id);
    for (const m of standing(c)) {
      const k = cargoOf(rules, m.cargo);
      if (!k.wearsOutAfterMonths || k.kit || m.arrived + k.wearsOutAfterMonths >= ends) continue;
      const same = list.find(x => x.world === w.id && x.cargo === m.cargo);
      if (same) same.n += 1;
      else list.push({ world: w.id, cargo: m.cargo, n: 1 });
    }
  }
  return list;
}
