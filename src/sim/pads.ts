// Launch pads. Customers, satellites and ships to other worlds all share them.
import { monthName } from './calendar';
import type { GameData, GameState, Pad } from './types';

export const padIsBuilt = (s: GameState, pad: Pad) => pad.readyMonth <= s.month;
/** While a crisis or the long silence keeps every rocket on Earth: the month in which they may fly again. Otherwise null. */
export const grounded = (s: GameState): number | null => s.silence?.ends ?? (s.crisis?.grounds && s.crisis.ends !== null && s.month < s.crisis.ends ? s.crisis.ends : null);
export const freePads = (s: GameState) => (grounded(s) ? [] : s.pads.filter(p => padIsBuilt(s, p) && p.job === null));
/** Why there is no pad for a rocket now. */
export const noPad = (data: GameData, s: GameState): string => (grounded(s) ? `Nobody may launch from Earth until ${monthName(data, grounded(s)!)}.` : 'Every launch pad is busy.');

/** While somebody waits for help, the office leaves the next free pad for the rocket that could bring it. */
export const keptForHelp = (s: GameState): number => (s.special ? 1 : 0);

/** How many pads will be free when the window opens, if nothing more is signed. */
export const padsFreeBy = (s: GameState, month: number) => (month < (grounded(s) ?? 0) ? [] : s.pads.filter(p => p.readyMonth <= month && (!p.job || p.job.endsMonth <= month))).length;
