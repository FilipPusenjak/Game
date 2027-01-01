// The card beside the map while something is going wrong in a town. Time stands still, and the player sends teams.
import { useEffect, useRef, useState } from 'react';
import { builtOn, cargoOf, dangerOf, emergencyOf, threatened, troubled, whyNot, worldOf, type Order, onOrIn, townName } from '../../sim';
import { data } from '../data';
import { BuildingIcon } from '../scene/Building';
import type { Play } from '../useGame';

const HOW = ['', 'small', 'big', 'out of control'];

export function AlarmCard({ play, spot, choose }: { play: Play; spot: number | null; choose: (spot: number | null) => void }) {
  const s = play.game;
  const a = s.alarm!;
  const e = emergencyOf(data, a.id);
  const world = worldOf(data, a.world);
  /** the hour in which the player first asked the crew to do it alone */
  const [asked, setAsked] = useState(0);
  const mayor = s.mayors[a.world];
  const spots = troubled(a);
  const at = spot !== null && a.at[spot] ? spot : null;
  const on = (i: number) => s.colonies[a.world].machines.find(m => m.spot === i);
  const reach = threatened(data, a, builtOn(data, s, a.world));
  // The same words twice need only one line.
  const says = [...new Set(a.says)].map(x => ({ x, n: a.says.filter(y => y === x).length }));
  const worst = e.wrecks ? 'A building where it is out of control is lost if it grows once more.' : '';

  const order = (id: Order) => {
    const x = a.at[at!];
    const danger = dangerOf(data, s, at!, id);
    const inside = `${x.trapped} ${x.trapped === 1 ? 'person is' : 'people are'}`;
    const note = {
      fight: x.strength === 1 ? 'It is over here after this' : `It gets one step smaller: ${HOW[x.strength - 1]}`,
      rescue: x.trapped > 0 ? `${inside} inside` : '',
      seal: `${e.sealNote}${x.trapped > 0 ? `. ${inside} still inside and would die` : ''}`,
    }[id];
    const problem = whyNot(data, s, { do: 'order', spot: at!, order: id });
    if ((id === 'rescue' && x.trapped === 0) || (id === 'seal' && !e.sealNote)) return null;
    return (
      <button key={id} type="button" className={id === 'seal' && x.trapped > 0 ? 'order grim' : 'order'} disabled={!!problem} onClick={() => play.act({ do: 'order', spot: at!, order: id })}>
        <b>{e.orders[id]}</b>
        <span>{note}</span>
        {danger > 0 && <small>A team loses somebody {danger} times in 100</small>}
      </button>
    );
  };

  return (
    <section className="card alarm" role="dialog" aria-label={`${e.name} ${onOrIn(world)}`}>
      <header>
        <h2>{e.title}</h2>
        <span className="hour">{(world.of || world.town) && `${townName(world)}, `}Hour {a.hour}</span>
      </header>
      {a.hour === 1 && a.teams === a.teamsEachHour && at === null ? <p>{e.text} {worst}</p> : a.says.length > 0 ? <ul className="says">{says.map(({ x, n }) => <li key={x}>{x}{n > 1 && <b> {n} times</b>}</li>)}</ul> : at === null && a.teams > 0 ? <p>Choose a building on the map.</p> : null}
      <p className="teams" aria-label={`${a.teams} of ${a.teamsEachHour} teams free`}>
        {Array.from({ length: a.teamsEachHour }, (_, i) => <Team key={i} busy={i >= a.teams} />)}
        <b>{a.teams === 0 ? 'Every team is busy. Let an hour pass.' : `${a.teams} ${a.teams === 1 ? 'team' : 'teams'} free`}</b>
      </p>
      {at !== null ? (
        <div className="target">
          <h3><BuildingIcon kind={on(at)!.cargo} size={40} /> {cargoOf(data, on(at)!.cargo).name}: {HOW[a.at[at].strength]}</h3>
          <div className="orders">{(['fight', 'rescue', 'seal'] as Order[]).map(order)}</div>
        </div>
      ) : (
        <ul className="spots">
          {spots.map(i => (
            <li key={i}><button type="button" onClick={() => choose(i)}>
              <BuildingIcon kind={on(i)!.cargo} size={34} />
              <span><b>{cargoOf(data, on(i)!.cargo).name}</b> {HOW[a.at[i].strength]}{a.at[i].trapped > 0 && `, ${a.at[i].trapped} inside`}</span>
            </button></li>
          ))}
        </ul>
      )}
      {at !== null && spots.length > 1 && <button type="button" className="link" onClick={() => choose(null)}>All {spots.length} buildings</button>}
      {reach.size > 0 && <p className="note">The numbers on the map show how likely it is to jump there within the hour.</p>}
      {e.drains && <p className="note">Every hour {spots.reduce((n, i) => n + a.at[i].strength, 0) * e.drains.each} t of {data.goods.find(g => g.id === e.drains!.good)!.name.toLowerCase()} is lost.</p>}
      <footer>
        {mayor ? <button type="button" className="btn quiet" onClick={() => play.act({ do: 'handOver' })}>Let {mayor.name.split(' ')[0]} lead</button> : asked === a.hour ? <button type="button" className="link" onClick={() => play.act({ do: 'handOver' })}>Yes, they decide everything</button> : <button type="button" className="link" onClick={() => setAsked(a.hour)}>Let the crew handle it</button>}
      </footer>
    </section>
  );
}

/**
 * Stands where "Go on" usually stands. The card can be longer than the screen, and on a phone it begins
 * below the map, so the way forward must never be hidden at its end.
 */
export function NextStep({ play, find }: { play: Play; /** shows the building that needs a team most */ find: () => void }) {
  const hour = () => play.act({ do: 'nextHour' });
  return (
    <div className="go">
      {play.game.alarm!.teams === 0 ? <button type="button" className="btn big" onClick={hour}>An hour passes</button> : (
        <>
          <button type="button" className="btn big" onClick={find}>Send a team</button>
          <button type="button" className="link" onClick={hour}>Let an hour pass</button>
        </>
      )}
    </div>
  );
}

const Team = ({ busy }: { busy: boolean }) => (
  <svg width={26} height={30} viewBox="0 0 26 30" aria-hidden="true" opacity={busy ? 0.25 : 1}>
    <path d="M4 29v-11a9 9 0 0 1 18 0v11z" fill="#e4572e" /><circle cx={13} cy={9} r={8.5} fill="#fffaf4" stroke="#3a2230" strokeWidth={1.5} /><path d="M8 6h9v7H8a3.5 3.5 0 0 1 0 -7z" fill="#3a5a78" />
  </svg>
);

/** Shows how it ended, once. The last news of the emergency says it. */
export function AlarmOver({ play }: { play: Play }) {
  const s = play.game;
  const before = useRef(s.alarm);
  const [over, setOver] = useState<{ title: string; text: string; good: boolean; month: number } | null>(null);
  useEffect(() => {
    const was = before.current;
    before.current = s.alarm;
    if (s.alarm) setOver(null);
    else if (was) {
      const said = [...s.news].reverse().find(n => n.title === emergencyOf(data, was.id).over);
      if (said && said.month === s.month) setOver({ title: said.title, text: said.text, good: said.tone === 'good', month: s.month });
    }
  }, [s]);
  if (!over || over.month !== s.month || s.outcome) return null;
  return (
    <section className={`card decision over ${over.good ? 'fine' : ''}`} role="dialog" aria-label={over.title}>
      <h2>{over.title}</h2>
      <p className="story">{over.text}</p>
      <div className="row stay"><button type="button" className="btn" autoFocus onClick={() => setOver(null)}>All right</button></div>
    </section>
  );
}
