// The key screen: every vital good, how much of it still comes from Earth, and how long it lasts.
import { useMemo } from 'react';
import { FAR, forecast, goodOf, monthName, nextPossibleLanding, percentFromEarth, shortMonth, type GameData, type GameState, type Plan, type Stock, type World } from '../../sim';
import { data } from '../data';
import { More } from '../parts';
import { PlasticsLine } from './Lake';
import { WaitingLine } from './Staff';

export function Needs({ game: s, world, rules, plan }: { game: GameState; world: World; rules: GameData; plan: Plan }) {
  const c = s.colonies[world.id];
  const look = useMemo(() => forecast(data, s, world, { flights: s.flights }), [s, world]);
  const help = nextPossibleLanding(world, s);
  if (c.people === 0) {
    const flight = s.flights.find(f => f.world === world.id);
    return (
      <section className="card needs">
        <h2>{flight ? (flight.road ? 'The first people are on the road' : 'The first ship is on its way') : c.deaths > 0 ? 'Nobody is left here' : 'Nobody lives here yet'}</h2>
        <p>{flight ? `${flight.road ? 'They arrive' : 'It lands'} in ${monthName(data, flight.lands)}.` : 'This card will show every good people need to live, and how much of it still comes from Earth.'}</p>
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
              <details>
                <summary>
                  <b>{g.name}</b>
                  <small>{short ? `${Math.max(1, Math.round((100 * flow.missing) / flow.need))}% short now` : out === null ? `lasts ${FAR / 12}+ years` : `until ${shortMonth(data, out)}`}</small>
                  <strong>{percent}%</strong>
                  <span className="bar" aria-hidden="true"><i style={{ width: `${percent}%` }} /></span>
                </summary>
                <p>{percent === 0 ? 'Nothing came from Earth this month.' : `${percent}% of what they used this month came from Earth.`} {out === null ? `With no more ships it lasts more than ${FAR / 12} years.` : `With no more ships it lasts until ${monthName(data, out)}.`}{kept >= 0.5 ? ` In store: ${g.eachPersonNeeds > 0 ? `${months} ${months === 1 ? 'month' : 'months'}` : `${Math.round(kept)} ${g.unit}`}.` : ''}</p>
              </details>
            </li>
          );
        })}
      </ul>
      <PlasticsLine game={s} world={world} />
      <More>
        <WaitingLine rules={rules} plan={plan} />
        <Shared shared={c.shared} wire={c.wire} />
        <p>The next ship you could send lands in {monthName(data, help)}.</p>
      </More>
    </section>
  );
}

/** What other towns gave this one last month, or got from it. */
export function Shared({ shared, wire }: { shared: Record<string, number>; /** power that comes from other towns */ wire?: Stock }) {
  const list = Object.entries(shared).filter(([, n]) => Math.abs(n) >= 0.05).map(([id, n]) => {
    const g = goodOf(data, id);
    const much = Math.abs(n) >= 10 ? Math.round(Math.abs(n)) : Math.round(Math.abs(n) * 10) / 10;
    return { gets: n > 0, words: g.eachPersonNeeds > 0 ? `${g.name.toLowerCase()} for ${Math.max(1, Math.round(Math.abs(n) / g.eachPersonNeeds))} people` : `${much} ${g.unit} of ${g.name.toLowerCase()}` };
  });
  if (wire && wire.local + wire.earth > 0) list.push({ gets: true, words: `${wire.local + wire.earth} kW of power` });
  if (list.length === 0) return null;
  const say = (gets: boolean) => list.filter(x => x.gets === gets).map(x => x.words).join(' and ');
  return (
    <p className="line shared">
      {say(true) && <span>From other towns: <b>{say(true)}</b></span>}
      {say(false) && <span>To other towns: <b>{say(false)}</b></span>}
    </p>
  );
}
