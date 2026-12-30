// How the computer players send out their rovers.
import { atHome, canReach, landformOf, tripRisk, tryTo, type GameData, type GameState } from '../sim';

/** Careful players go where the danger is small for what may be there. Careless ones let the teams choose. */
export function sendRovers(data: GameData, s: GameState, careless: boolean): void {
  if (s.hold) return;
  for (const { id } of data.worlds) {
    const c = s.colonies[id];
    if (careless) {
      if (!c.roaming && atHome(data, c).length > 0) tryTo(data, s, { do: 'roam', world: id, on: true });
      continue;
    }
    for (const m of atHome(data, c)) {
      const bad = (spot: number) => tripRisk(data, s, id, spot) - 4 * landformOf(data, c.land[spot].form).riskTimes;
      const [spot] = canReach(data, s, id).sort((a, b) => bad(a) - bad(b) || a - b);
      if (spot !== undefined && tripRisk(data, s, id, spot) <= 30) tryTo(data, s, { do: 'explore', world: id, machine: m.id, spot });
    }
  }
}
