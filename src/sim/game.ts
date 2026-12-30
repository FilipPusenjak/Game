import type { GameData, GameState } from './types';

export function newGame(data: GameData, luck: string): GameState {
  const { start, pads } = data.settings;
  const s: GameState = {
    luck,
    quiet: false,
    month: 1,
    cash: start.cashMillions,
    monthsBelowZero: 0,
    pads: [],
    satellites: [],
    satellitesEver: 0,
    money: [],
    lastMoney: [],
    history: [],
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
    money: s.money.map(l => ({ ...l })),
    history: s.history.slice(),
    news: s.news.slice(),
  };
}
