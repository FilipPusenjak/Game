// Opens a game that an older version saved, when only a few things have been added since.
import { met, placesOn } from './conditions';
import { refreshContracts } from './contracts';
import { freshFloats } from './floats';
import { freshHeat } from './heat';
import { freshIce } from './ice';
import { freshLake } from './lake';
import { freshRails } from './rails';
import { freshSea } from './sea';
import { freshShift } from './shifts';
import { copyGame, newGame } from './game';
import { marketOpen } from './market';
import { restOfMorning } from './month';
import { tell } from './news';
import { begin } from './race';
import { withTowns } from './towns';
import type { GameData, GameState } from './types';

/** Fills in what the older version did not know. A game that was won back then goes on where it stopped. */
export function openOld(data: GameData, saved: GameState): GameState {
  const usual = newGame(data, saved.luck);
  // Worlds that came later are still empty.
  const s = copyGame({ ...usual, ...saved, colonies: { ...usual.colonies, ...saved.colonies } });
  for (const w of data.worlds) {
    const c = s.colonies[w.id];
    const train = freshRails(w, s.luck);
    if (train && !c.rails) Object.assign(c, { map: train.map, rails: train.rails, materials: { ...c.materials, ...train.materials } });
    if (!c.shift) Object.assign(c, freshShift(w));
    const frozen = c.ice ? null : freshIce(w, s.luck);
    if (frozen) Object.assign(c, frozen);
    const sea = c.sea ? null : freshSea(w, s.luck);
    if (sea) c.sea = sea;
    if (!c.heat) Object.assign(c, freshHeat(w));
    const lake = c.lake ? null : freshLake(w, s.luck);
    if (lake) c.lake = lake;
  }
  for (const w of data.worlds) if (w.floats) Object.assign(s.colonies[w.id], { ...freshFloats(w), ...(saved.colonies[w.id]?.floats ? { floats: saved.colonies[w.id].floats } : {}) });
  for (const c of Object.values(s.colonies)) {
    c.shared ??= {};
    c.worn ??= 0;
    c.dug ??= {};
    c.wares ??= [];
    c.talk ??= [];
    c.beams ??= 0;
    c.materials = { ...Object.fromEntries(data.materials.map(x => [x.id, 0])), ...c.materials };
  }
  s.investors.bought ??= 0;
  if (s.science.answers === undefined) s.science = { ...s.science, answers: 0 };
  s.science.found ??= {};
  if (!saved.market && marketOpen(data, s)) {
    // The market came later. Ships that landed since the last window still stand there, and can take the first metal home.
    for (const w of data.worlds) {
      if (!w.freight || w.freight.eachShip === 0) continue;
      const landed = placesOn(s, w.id).filter(id => (s.colonies[id].parked?.landed ?? -99) > s.month - w.windows.everyMonths).length;
      if (landed > 0) s.market.empties[w.id] = Math.min(data.market.mostShips, 2 * landed);
    }
  }
  if (!saved.contracts) {
    // Long contracts and special missions came later. The first customers are there at once.
    s.contractOffers = [];
    s.nextSpecial = s.month + 3;
    refreshContracts(withTowns(data, s), s);
  }
  if (!saved.rival) {
    // The other company came later. What the player has done already is theirs, and the races that are open begin now.
    const all = withTowns(data, s);
    s.rival = { ...usual.rival, nextCard: s.month + 8, nextLuck: s.month + data.rival.luckLow };
    if (s.month < data.rival.from) s.coming = [...s.coming.filter(c => c.card !== data.rival.hello), ...usual.coming];
    else {
      begin(all, s);
      const done = data.rival.races.filter(r => s.rival.ready[r.id] !== undefined && met(s, r.needs));
      s.rival.over = Object.fromEntries(done.map(r => [r.id, { first: 'you' as const, month: 0 }]));
      if (done.length === 0) s.coming = [...s.coming, { month: s.month + 2, card: data.rival.hello, who: null, says: '' }];
      else tell(s, 'plain', `A neighbour: ${data.rival.name}`, `${data.rival.boss} has bought the hill across the road, and wants to be first everywhere from now on.`, false);
    }
  }
  if (saved.crisis === undefined) {
    // Great crises came later. The first warning leaves a little time to settle in.
    s.crisis = null;
    s.crisesOver = [];
    s.nextCrisis = Math.max(usual.nextCrisis, s.month + 8);
  }
  const end = s.outcome as { kind: string; month: number; why: string[] } | null;
  if (end?.kind !== 'won') return s;
  const world = data.worlds.find(w => w.independence)!;
  const alive = s.colonies[world.id].people;
  s.outcome = null;
  s.passed = [{ world: world.id, month: end.month, alive, of: Math.max(alive, Number(/ of (\d+) /.exec(end.why[0] ?? '')?.[1] ?? alive)) }];
  restOfMorning(withTowns(data, s), s);
  return s;
}
