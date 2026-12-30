// How the computer players hire people and send them to Mars.
import { crewAt, flawOf, levelAt, peopleIn, tryTo, type GameData, type GameState, type ShipPlan } from '../sim';
import { MARS } from './fleet';

/** The jobs in the order they matter most to these players. */
const WANTED = ['engineer', 'farmer', 'mechanic', 'foreman', 'seller', 'commander', 'scientist', 'doctor'];

/** Hires whoever is great at the most important job that nobody is great at yet. */
export function hireSomebody(data: GameData, s: GameState, careless: boolean): void {
  if (s.applicants.length === 0) return;
  const rank = (skills: Record<string, number>) => {
    const i = WANTED.findIndex(job => skills[job] === 2);
    return s.crew.some(p => levelAt(p, WANTED[i]) === 2) ? i + 10 : i;
  };
  const best = careless ? s.applicants[0] : s.applicants.reduce((a, b) => (rank(b.skills) < rank(a.skills) ? b : a));
  tryTo(data, s, { do: 'hire', person: best.id });
}

/** Everybody who is best at a job on Mars gets a seat on the first ship that has one. */
export function boardCrew(data: GameData, s: GameState, ships: ShipPlan[]): ShipPlan[] {
  const going = crewAt(s, null).filter(p => !flawOf(data, p.flaw).staysOnEarth && data.crew.jobs.some(j => j.on === MARS && levelAt(p, j.id) === 2)).map(p => p.id);
  return ships.map(ship => {
    const crew = going.splice(0, peopleIn(data, ship.load));
    return crew.length ? { ...ship, crew } : ship;
  });
}
