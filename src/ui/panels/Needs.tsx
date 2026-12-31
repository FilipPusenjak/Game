// The key screen: every vital good, how much of it still comes from Earth, and how long it lasts.
import { useMemo } from 'react';
import { FAR, forecast, monthName, nextPossibleLanding, percentFromEarth, type GameData, type GameState, type Plan, type World } from '../../sim';
import { data } from '../data';
import { WaitingLine } from './Staff';

export function Needs({ game: s, world, rules, plan }: { game: GameState; world: World; rules: GameData; plan: Plan }) {
  const c = s.colonies[world.id];
  const look = useMemo(() => forecast(data, s, world, { flights: s.flights }), [s, world]);
  const help = nextPossibleLanding(world, s);
  if (c.people === 0) {
    const flight = s.flights.find(f => f.world === world.id);
    return (
      <section className="card needs">
        <h2>{flight ? `The first ship is on its way` : `Nobody lives here yet`}</h2>
        <p>{flight ? `It lands in ${monthName(data, flight.lands)}.` : 'This card will show every good people need to live, and how much of it still comes from Earth.'}</p>
      </section>
    );
  }
  return (
    <section className="card needs">
      <h2>Still from Earth</h2>
      <ul>
        {rules.goods.map(g => {
          const flow = plan.flows[g.id];
          const percent = percentFromEarth(flow);
          const short = flow.need > 0 && flow.missing / flow.need > 0.02;
          const out = look.runsOut[g.id];
          const danger = short || (out !== null && out < help);
          const store = c.stores[g.id];
          const kept = world.stores[g.id] ? store.earth + store.local : 0;
          const months = g.eachPersonNeeds > 0 ? Math.floor(kept / (g.eachPersonNeeds * c.people)) : 0;
          return (
            <li key={g.id} className={danger ? 'danger' : ''}>
              <b>{g.name}</b>
              <strong>{percent}%</strong>
              <span className="bar" aria-hidden="true"><i style={{ width: `${percent}%` }} /></span>
              <small>
                {short
                  ? `${Math.max(1, Math.round((100 * flow.missing) / flow.need))}% short this month`
                  : out === null
                    ? `Lasts more than ${FAR / 12} years with no more ships`
                    : `Lasts until ${monthName(data, out)}`}
                {kept >= 0.5 && <span className="kept">. In store: {g.eachPersonNeeds > 0 ? `${months} ${months === 1 ? 'month' : 'months'}` : `${Math.round(kept)} ${g.unit}`}</span>}
              </small>
            </li>
          );
        })}
      </ul>
      <WaitingLine rules={rules} plan={plan} />
      <p className="help">Next ship you could send lands in {monthName(data, help)}.</p>
    </section>
  );
}
