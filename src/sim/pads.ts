// Launch pads. Customers, satellites and ships to other worlds all share them.
import type { GameState, Pad } from './types';

export const padIsBuilt = (s: GameState, pad: Pad) => pad.readyMonth <= s.month;
export const freePads = (s: GameState) => s.pads.filter(p => padIsBuilt(s, p) && p.job === null);

/** While somebody waits for help, the office leaves the next free pad for the rocket that could bring it. */
export const keptForHelp = (s: GameState): number => (s.special ? 1 : 0);

/** How many pads will be free when the window opens, if nothing more is signed. */
export const padsFreeBy = (s: GameState, month: number) => s.pads.filter(p => p.readyMonth <= month && (!p.job || p.job.endsMonth <= month)).length;
