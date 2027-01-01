// How the computer players get ready for a great crisis.
import { couldLead, crisisAhead, crisisOf, harmAt, hitAt, hungryWords, measuresNow, met, priceOf, readiness, tryTo, whyNot, type GameData, type GameState, type Measure } from '../sim';

/** Good players pay for whatever brings the most points for its price. Careless ones begin anything, now and then. */
export function getReady(data: GameData, s: GameState, careless: boolean, cushion: number, pick: (n: number) => number): void {
  const now = crisisAhead(s);
  if (!now) return;
  const price = (m: Measure) => priceOf(data, s, m) + (m.science ?? 0) * 0.8 - (m.now?.confidence ?? 0) * 2 - (m.now?.mood ?? 0) * 2;
  const open = () => measuresNow(data, s).filter(m => !whyNot(data, s, { do: 'prepare', measure: m.id }));
  if (careless) {
    const list = open();
    if (list.length > 0 && pick(6) === 0) tryTo(data, s, { do: 'prepare', measure: list[pick(list.length)].id });
    return;
  }
  if (!now.leader) {
    const free = s.crew.filter(p => !p.job && !p.flying).sort((a, b) => couldLead(data, s, b.id) - couldLead(data, s, a.id));
    const best = s.crew.filter(p => !p.flying).sort((a, b) => couldLead(data, s, b.id) - couldLead(data, s, a.id))[0];
    const who = best && now.strikes - s.month <= data.crises.leaderMonths ? best : free[0];
    if (who) tryTo(data, s, { do: 'lead', person: who.id });
  }
  // What it would cost to be hit, against what it costs to be ready.
  const kind = crisisOf(data, now.id);
  const harm = harmAt(data, s, kind, hitAt(now.force, 0));
  const pain = harm.dead * 6 + harm.breaks * 5 + harm.loses * 25 + harm.satellites * 25 + harm.cash + harm.confidence * 1.5 + harm.months * (kind.grounds ? 14 : (kind.blow.effects ?? []).filter(e => met(s, e.needs ?? [])).length * 6);
  const begun = kind.measures.reduce((n, m) => n + (now.done[m.id] && now.done[m.id].ready > s.month ? m.points : 0), 0);
  let ready = readiness(data, s) + begun;
  // A crew that would run out of air comes first.
  const stores = kind.grounds && hungryWords(data, s, harm.months).length > 0 ? open().find(m => m.fills) : undefined;
  if (stores && s.month + (stores.months ?? 0) + 3 >= now.strikes && tryTo(data, s, { do: 'prepare', measure: stores.id })) ready += stores.points;
  for (const m of open().sort((a, b) => price(a) / a.points - price(b) / b.points)) {
    if (ready >= 100) return;
    if (price(m) > (pain * m.points) / 100 || s.cash - priceOf(data, s, m) < cushion) continue;
    if (tryTo(data, s, { do: 'prepare', measure: m.id })) ready += m.points;
  }
}
