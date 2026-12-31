// How the computer players sign long contracts and answer calls for help.
import { arrival, contractLeaves, contractOf, contractPlan, freePads, isFlying, missionOf, monthsFor, nextBigWindow, openRaces, outbidPrice, padsAreForShips, padsFreeBy, rocketFor, rocketStats, slack, specialOf, specialRisk, tryTo, whyNot, type GameData, type GameState } from '../sim';
import { worth } from './choices';

/** Signs whatever leaves the most for each month on a launch pad, if it can be done in time, and sends the next rockets. */
export function signContracts(data: GameData, s: GameState, ships: number, careless: boolean, pick: (n: number) => number): void {
  while (s.contracts.length < data.contracts.most && signOne(data, s, ships, careless, pick));
  for (const c of s.contracts) {
    // A better rocket may have been drawn meanwhile.
    const best = rocketFor(data, s, c.kind);
    if (best && best.id !== c.design && !careless) tryTo(data, s, { do: 'contractRocket', contract: c.id, design: best.id });
  }
  // The pads for the ships at the next window stay free.
  if (padsAreForShips(data, s)) return;
  const opens = nextBigWindow(data, s);
  for (const c of s.contracts.slice().sort((a, b) => a.until - b.until)) {
    const ends = s.month + monthsFor(data, s, missionOf(data, contractOf(data, c.kind).mission));
    while ((ends <= opens || padsFreeBy(s, opens) > ships) && tryTo(data, s, { do: 'contractFly', contract: c.id }));
  }
}

function signOne(data: GameData, s: GameState, ships: number, careless: boolean, pick: (n: number) => number): boolean {
  let open = s.contractOffers.flatMap(offer => {
    const design = rocketFor(data, s, offer.kind);
    if (!design || whyNot(data, s, { do: 'contract', offer: offer.id, design: design.id })) return [];
    const kind = contractOf(data, offer.kind);
    const ends = contractPlan(data, s, offer, ships)[offer.id];
    const each = (contractLeaves(data, s, offer, design) + worth(data, kind.done)) / (kind.flights * missionOf(data, kind.mission).months);
    // One that the other company wants as well is worth a little more, because it will not wait.
    return [{ offer, design, each: each * (offer.wanted === undefined ? 1 : 1.15), inTime: ends !== null && ends <= s.month + kind.months - 3 }];
  });
  if (careless) open = open.length > 0 && pick(3) > 0 ? [open[pick(open.length)]] : [];
  else open = open.filter(x => x.inTime && x.each > data.settings.pads.smallJobsMillions * 3).sort((a, b) => b.each - a.each);
  return open.length > 0 && tryTo(data, s, { do: 'contract', offer: open[0].offer.id, design: open[0].design.id });
}

/** Buys away what the other company needs, if a few months decide the next race and there is plenty of money. */
export function holdThemBack(data: GameData, s: GameState): void {
  const race = openRaces(data, s).find(r => !isFlying(data, s, r));
  if (!race || s.cash < 5 * outbidPrice(data, s)) return;
  const spare = slack(data, s, race);
  const enough = spare === null ? arrival(data, s, race) - s.month < 18 : spare < data.rival.outbid.months && arrival(data, s, race) - s.month < 30;
  if (enough) tryTo(data, s, { do: 'outbid' });
}

/** Sends help if there is a rocket and a pad for it: the safest way, and the cheapest rocket that fits. The ships for the next window come first. */
export function sendHelp(data: GameData, s: GameState, ships: number, careless: boolean, pick: (n: number) => number): void {
  if (!s.special || freePads(s).length === 0) return;
  const kind = specialOf(data, s.special.id);
  const able = s.designs.filter(d => !whyNot(data, s, { do: 'special', way: kind.ways[0].id, design: d.id, who: null })).sort((a, b) => rocketStats(data, s, a.build).price - rocketStats(data, s, b.build).price);
  if (able.length === 0) return;
  const value = (way: (typeof kind.ways)[number]) => (way.helps ?? 0) - 2 * specialRisk(data, s, way, able[0].build);
  const opens = nextBigWindow(data, s);
  const ways = kind.ways.filter(w => s.month + w.months <= opens || padsFreeBy(s, opens) > ships);
  if (ways.length === 0) return;
  const way = careless ? ways[pick(ways.length)] : ways.reduce((a, b) => (value(b) > value(a) ? b : a));
  tryTo(data, s, { do: 'special', way: way.id, design: able[0].id, who: null });
}
