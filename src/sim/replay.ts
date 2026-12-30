// A run is its luck number plus the list of decisions, so any game can be played again exactly.
import { apply } from './actions';
import { newGame } from './game';
import { advance } from './month';
import type { GameData, GameState, Move } from './types';

/** Plays the decisions back up to the start of the given month. */
export function replay(data: GameData, luck: string, moves: Move[], untilMonth: number): GameState {
  let s = newGame(data, luck);
  let next = 0;
  while (true) {
    while (next < moves.length && moves[next].month === s.month && s.month < untilMonth) s = apply(data, s, moves[next++].action);
    if (s.month >= untilMonth || s.outcome) return s;
    s = advance(data, s);
  }
}
