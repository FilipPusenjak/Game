import { newColony } from './colony';
import type { Colony, GameData, GameState, Stock } from './types';

export function newGame(data: GameData, luck: string): GameState {
  const { start, pads, rocket } = data.settings;
  const s: GameState = {
    luck,
    quiet: false,
    month: 1,
    cash: start.cashMillions,
    monthsBelowZero: 0,
    pads: [],
    satellites: [],
    satellitesEver: 0,
    flights: [],
    colonies: Object.fromEntries(data.worlds.map(w => [w.id, newColony(data, w, luck)])),
    investors: { confidence: data.investors.startAt, lastAsked: null, reached: [], profit: 0, deathsCounted: 0, log: [] },
    hold: null,
    tech: { done: [], current: null },
    events: [],
    designs: rocket.firstDesigns.map((d, i) => ({ id: i + 1, name: d.name, paint: d.paint, build: { ...d.build } })),
    flown: { ...rocket.flownAtStart },
    money: [],
    lastMoney: [],
    history: [],
    bigSpends: [],
    warnings: [],
    news: [],
    outcome: null,
  };
  for (let id = 1; id <= pads.atStart; id++) s.pads.push({ id, readyMonth: 1, job: null });
  const first = start.firstContract;
  s.pads[0].job = { kind: 'contract', contract: first.contract, pay: first.payMillions, signed: 1, endsMonth: 1 + first.monthsLeft };
  return s;
}

/** A separate copy, so that trying something out never changes the real game. */
export function copyGame(s: GameState): GameState {
  return {
    ...s,
    pads: s.pads.map(p => ({ ...p, job: p.job ? { ...p.job } : null })),
    satellites: s.satellites.map(b => ({ ...b })),
    flights: s.flights.slice(), // a flight never changes once it has left
    colonies: Object.fromEntries(Object.entries(s.colonies).map(([id, c]) => [id, copyColony(c)])),
    investors: { ...s.investors },
    hold: s.hold && { ...s.hold },
    tech: { done: s.tech.done.slice(), current: s.tech.current && { ...s.tech.current } },
    events: s.events.slice(),
    designs: s.designs.slice(), // a design is replaced, never changed
    money: s.money.map(l => ({ ...l })),
    history: s.history.slice(),
    bigSpends: s.bigSpends.slice(),
    warnings: s.warnings.slice(),
    news: s.news.slice(),
  };
}

export function copyColony(c: Colony): Colony {
  const stores: Record<string, Stock> = {};
  for (const id in c.stores) stores[id] = { earth: c.stores[id].earth, local: c.stores[id].local };
  return { ...c, stores, machines: c.machines.map(m => ({ ...m, repair: m.repair && { ...m.repair } })), arrivals: { ...c.arrivals }, shortMonths: { ...c.shortMonths } };
}
