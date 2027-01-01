// A run is its luck number plus the list of decisions, so any game can be played again exactly.
import { apply } from './actions';
import { newGame } from './game';
import { atLevel, levelNamed } from './levels';
import { advance } from './month';
import { withoutTowns } from './towns';
import type { Action, GameData, GameState, Move } from './types';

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

/**
 * Raise this by one whenever a change to the code (not the data files) makes the same decisions
 * play out differently. 2: workers, power and repairs go where they are needed. 3 and 4: the redesign.
 */
const RULES = 36;

/** A short number that changes whenever the data files or the rules change. Older saves and codes are then refused. */
export function fingerprint(data: GameData): string {
  const text = JSON.stringify(withoutTowns(data)) + Object.keys(newGame(data, '')).join() + RULES;
  let n = 7;
  for (let i = 0; i < text.length; i++) n = (n * 31 + text.charCodeAt(i)) % 1000000007;
  return String(n);
}

/**
 * Versions before this one whose saved games still open, because only small things have changed since.
 * Empty this list when a change would break them: new goods, new kinds of decisions, or other names.
 */
export const STILL_OPEN = ['614446538', '29801502', '542310616', '726240332', '323156960', '290029178', '950361361', '391637900', '39408062', '705519830', '342840987', '255039185', '485200215', '482268258', '538802617', '676777654', '956054448', '936606479', '464421582', '670531827'];

/** Whether playing the decisions back ends in this very game. If not, it cannot go back in time or be shared as a code. */
export function playsTheSame(data: GameData, game: GameState, moves: Move[]): boolean {
  const shape = (s: GameState) => JSON.stringify([s.month, s.cash, s.science.points, s.tech.done, s.card?.id, s.investors.confidence, Object.values(s.colonies).map(c => [c.people, c.mood, c.stores, c.machines.length])]);
  try {
    let s = replay(data, game.luck, moves, game.month);
    if (!s.outcome) for (const m of moves) if (m.month === s.month) s = apply(data, s, m.action);
    return shape(s) === shape(game);
  } catch {
    return false;
  }
}

// A game code is plain text: a version, the data fingerprint, the level, the luck number, the month reached,
// and then every decision in the order it was made.

const MARK = 'MW4';

export function toCode(data: GameData, s: GameState, moves: Move[]): string {
  // A finished game stopped partway through its last month, so the code has to run past it.
  const until = s.outcome ? s.month + 1 : s.month;
  return [MARK, fingerprint(atLevel(data, s.level)), s.level, encodeURIComponent(s.luck), until, encodeURIComponent(JSON.stringify(moves.map(m => [m.month, m.action])))].join('/');
}

/** Turns a code back into a game, or says in plain English what is wrong with it. */
export function fromCode(files: GameData, code: string): { game: GameState; moves: Move[] } | { problem: string } {
  const [mark, print, level, luck, month, decisions] = code.trim().split('/');
  if (mark !== MARK || !month || !decisions) return { problem: `That is not a game code. A code starts with ${MARK}.` };
  const data = levelNamed(files, level) ? atLevel(files, level) : files;
  if (print !== fingerprint(data)) return { problem: 'That code was made with a different version of the game, so it would not play the same way.' };
  try {
    const moves = (JSON.parse(decodeURIComponent(decisions)) as [number, Action][]).map(([m, action]) => ({ month: m, action }));
    let game = replay(data, decodeURIComponent(luck), moves, Number(month));
    if (!game.outcome) for (const m of moves) if (m.month === game.month) game = apply(data, game, m.action);
    return { game, moves };
  } catch {
    return { problem: 'Part of that code is missing or changed. Copy the whole code and try again.' };
  }
}
