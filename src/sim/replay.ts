// A run is its luck number plus the list of decisions, so any game can be played again exactly.
import { apply } from './actions';
import { newGame } from './game';
import { advance } from './month';
import type { Action, GameData, GameState, Load, Move } from './types';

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
 * play out differently. 2: workers, power and repairs go where they are needed.
 */
const RULES = 2;

/** A short number that changes whenever the data files or the rules change. Older saves and codes are then refused. */
export function fingerprint(data: GameData): string {
  const text = JSON.stringify(data) + Object.keys(newGame(data, '')).join() + RULES;
  let n = 7;
  for (let i = 0; i < text.length; i++) n = (n * 31 + text.charCodeAt(i)) % 1000000007;
  return String(n);
}

// A game code is plain text, such as:
//   MW1/1034223/7421/31/5 sign 2 smallSatellites/10 launch mars settler=4 reactor=1
// which is: version, data fingerprint, luck number, month reached, then one decision after another.

const safe = (x: string) => encodeURIComponent(x);

export function toCode(data: GameData, s: GameState, moves: Move[]): string {
  // A finished game stopped partway through its last month, so the code has to run past it.
  const until = s.outcome ? s.month + 1 : s.month;
  return ['MW1', fingerprint(data), safe(s.luck), until, ...moves.map(({ month, action: a }) => `${month} ${words(a)}`)].join('/');
}

function words(a: Action): string {
  switch (a.do) {
    case 'sign':
      return `sign ${a.pad} ${a.contract}`;
    case 'breakContract':
      return `breakContract ${a.pad}`;
    case 'launch':
      return `launch ${a.world} ${Object.entries(a.load).filter(([, n]) => n > 0).map(([id, n]) => `${id}=${n}`).join(' ')}`;
    case 'research':
      return `research ${a.tech}`;
    case 'hold':
      return `hold ${a.world}`;
    default:
      return a.do;
  }
}

/** Turns a code back into a game, or says in plain English what is wrong with it. */
export function fromCode(data: GameData, code: string): { game: GameState; moves: Move[] } | { problem: string } {
  const [version, print, luck, month, ...rest] = code.trim().split('/');
  if (version !== 'MW1' || !month) return { problem: 'That is not a game code. A code starts with MW1.' };
  if (print !== fingerprint(data)) return { problem: 'That code was made with a different version of the game, so it would not play the same way.' };
  try {
    const moves = rest.map(readMove);
    let game = replay(data, decodeURIComponent(luck), moves, Number(month));
    if (!game.outcome) for (const m of moves) if (m.month === game.month) game = apply(data, game, m.action);
    return { game, moves };
  } catch {
    return { problem: 'Part of that code is missing or changed. Copy the whole code and try again.' };
  }
}

function readMove(text: string): Move {
  const [month, what, ...rest] = text.split(' ');
  const action = ((): Action => {
    switch (what) {
      case 'sign':
        return { do: 'sign', pad: Number(rest[0]), contract: rest[1] };
      case 'breakContract':
        return { do: 'breakContract', pad: Number(rest[0]) };
      case 'launch': {
        const load: Load = {};
        for (const pair of rest.slice(1)) load[pair.split('=')[0]] = Number(pair.split('=')[1]);
        return { do: 'launch', world: rest[0], load };
      }
      case 'research':
        return { do: 'research', tech: rest[0] };
      case 'hold':
        return { do: 'hold', world: rest[0] };
      case 'buildPad':
      case 'launchSatellites':
      case 'askInvestors':
        return { do: what };
      default:
        throw new Error('unknown decision');
    }
  })();
  return { month: Number(month), action };
}
