// Guests from Earth: which places a passenger liner shows them, which cabins it has, and what the tour brings.
import { useMemo, useState } from 'react';
import {
  bodyOf, changeCosts, flyingLiners, grounded, linerPrice, midSentence, monthName, tourMoney, tourPlaces, tourPlan, tourRules, townName, whyNot, wondersAt, worldOf, yardForRoute,
  type Action, type GameState, type Liner, type World,
} from '../../sim';
import { data } from '../data';
import { After, money, More, Panel, signed } from '../parts';
import { LinerPicture, Stars, WonderIcon } from '../scene/Guests';
import { Liner as LinerShip } from '../scene/Liner';
import { useStill } from '../scene/moving';
import { WorldPicture } from '../scene/SolarSystem';
import type { Play } from '../useGame';
import { MarketTabs, type MarketPart } from './Market';

const nameOf = (id: string) => townName(worldOf(data, id)).replace(/^the /, 'The ');
const placeId = (w: World) => data.solarSystem.places.find(p => p.world === bodyOf(w))?.id ?? 'earthPlace';
/** $0.3M for one ticket, $1M, $5.2M */
const perGuest = (x: number) => `$${x < 1 ? x.toFixed(2) : x.toFixed(1)}M`;

/** The whole trip as a row of stamps on the night sky, from Earth and back to it. */
function Trip({ game: s, stops, cabin, drop }: { game: GameState; stops: string[]; cabin: string; drop: (id: string) => void }) {
  const still = useStill();
  const n = stops.length + 2;
  const wide = 720;
  const spots = Array.from({ length: n }, (_, i): [number, number] => [56 + (i * (wide - 112)) / (n - 1), i === 0 || i === n - 1 ? 104 : i % 2 ? 62 : 84]);
  const way = spots.slice(1).reduce((d, [x, y], i) => `${d}Q${(spots[i][0] + x) / 2} ${Math.min(spots[i][1], y) - 34} ${x} ${y}`, `M${spots[0][0]} ${spots[0][1]}`);
  return (
    <svg className="trip" viewBox={`0 0 ${wide} 168`} role="group" aria-label={stops.length > 0 ? `The tour: ${stops.map(nameOf).join(', then ')}` : 'No stops yet'}>
      <rect width={wide} height={168} rx={18} fill="#2b1f45" />
      {Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 211) % wide} cy={(i * 67 + (i % 5) * 31) % 160} r={1 + (i % 3) * 0.5} fill="#fff2c9" opacity={0.7} />)}
      <path d={way} fill="none" stroke="#f3a9c4" strokeWidth={3.4} strokeDasharray="2 10" strokeLinecap="round" />
      {spots.map(([x, y], i) => {
        const last = i === 0 || i === n - 1;
        const w = last ? null : worldOf(data, stops[i - 1]);
        return (
          <g key={i} transform={`translate(${x} ${y})`} className={w ? 'stamp' : ''} {...(w && { role: 'button', tabIndex: 0, 'aria-label': `Take ${nameOf(w.id)} off the tour`, onClick: () => drop(w.id), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drop(w.id); } } })}>
            <circle r={w ? 33 : 25} fill="#2b1f45" stroke={w ? '#f3a9c4' : '#9fd8e6'} strokeWidth={3} />
            <svg x={w ? -24 : -18} y={w ? -24 : -18} width={w ? 48 : 36} height={w ? 48 : 36}><WorldPicture id={w ? placeId(w) : 'earthPlace'} size={w ? 48 : 36} /></svg>
            {w && <g transform="translate(23 -24)"><circle r={11} fill="#fffaf4" /><path d="M-4 -4l8 8M4 -4l-8 8" stroke="#b3261a" strokeWidth={2.8} strokeLinecap="round" /></g>}
            <text y={w ? 54 : 46} textAnchor="middle">{w ? nameOf(w.id) : i === 0 ? 'Earth' : 'Home'}</text>
          </g>
        );
      })}
      {stops.length > 0 && !still && !grounded(s) && (
        <g>
          <animateMotion dur="16s" repeatCount="indefinite" path={way} rotate="auto" />
          <g transform="scale(0.36)"><LinerShip cabin={cabin} /></g>
        </g>
      )}
    </svg>
  );
}

/** One place with what there is to see. A tap puts it on the tour or takes it off. */
function Stop({ s, world, on, full, tap, seen }: { s: GameState; world: World; on: boolean; full: boolean; tap: () => void; /** what is left of every wonder on this tour */ seen: Map<string, number> }) {
  const list = wondersAt(tourRules(data, s), s, world.id).sort((a, b) => b.points - a.points);
  const old = (id: string) => s.tours.old[id] ?? 0;
  const worth = list.reduce((n, x) => n + x.points * (1 - old(x.id) / 100), 0) / data.tours.starPoints;
  return (
    <li className={on ? 'stop on' : 'stop'}>
      <button type="button" aria-pressed={on} disabled={full && !on} onClick={tap}>
        <WorldPicture id={placeId(world)} size={40} />
        <span><b>{nameOf(world.id)}</b><small>{list.length === 0 ? 'nothing to see' : `up to ${worth.toFixed(1)} stars`}</small></span>
        <i aria-hidden="true">{on ? '\u2713' : '+'}</i>
      </button>
      <details>
        <summary aria-label={`What there is to see ${nameOf(world.id)}`}>{list.slice(0, 7).map(x => <span key={x.id} title={x.name} style={{ opacity: 1 - old(x.id) / 75 }}><WonderIcon id={x.id} size={40} /></span>)}</summary>
        <ul className="wonders">
          {list.map(x => (
            <li key={x.id}>
              <WonderIcon id={x.id} size={44} />
              <span><b>{x.name}</b><small>{x.note}</small></span>
              <span className={old(x.id) >= 20 ? 'late' : ''}>{(x.points / data.tours.starPoints).toFixed(1)} {'\u2605'}{old(x.id) >= 5 && <small>{Math.round(old(x.id))}% old</small>}{on && seen.has(x.id) && seen.get(x.id) === 0 && <small>shown elsewhere</small>}</span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

export function Tours({ play, tab, close }: { play: Play; tab: (x: MarketPart) => void; close: () => void }) {
  const s = play.game;
  const rules = useMemo(() => tourRules(data, s), [s]);
  const places = tourPlaces(data, s);
  const { liners } = s.tours;
  const names = data.tours.names.filter(n => !liners.some(l => l.name === n));
  /** the liner on the screen, or "new" */
  const [id, setId] = useState<number | 'new'>(liners[0]?.id ?? 'new');
  const liner: Liner | undefined = liners.find(l => l.id === id);
  const [name, setName] = useState(names[0] ?? 'Liner');
  const [draft, setDraft] = useState<{ for: number | 'new'; stops: string[]; cabin: string } | null>(null);
  const mine = draft?.for === (liner?.id ?? 'new') ? draft : null;
  const stops = (mine?.stops ?? liner?.stops ?? places.slice(0, 1).map(w => w.id)).filter(x => places.some(w => w.id === x));
  const cabin = mine?.cabin ?? liner?.cabin ?? data.tours.cabins[0].id;
  const edit = (x: Partial<{ stops: string[]; cabin: string }>) => setDraft({ for: liner?.id ?? 'new', stops, cabin, ...x });
  const tap = (x: string) => edit({ stops: stops.includes(x) ? stops.filter(y => y !== x) : [...stops, x] });
  const plan = tourPlan(data, s, stops, cabin);
  const seen = new Map(plan.sights.map(x => [x.id, x.now]));
  const changed = !liner || stops.join() !== liner.stops.join() || cabin !== liner.cabin;
  const earns = tourMoney(data, s);
  const ready = flyingLiners(s).length;
  const yard = yardForRoute(data, s);
  const order = (from?: string): Action => ({ do: 'liner', name, stops, cabin, ...(from && { yard: from }) });
  const change: Action = { do: 'tour', liner: liner?.id ?? 0, stops, cabin };
  const Press = ({ action, label, note }: { action: Action; label: string; note?: string }) => {
    const why = whyNot(data, s, action);
    return (
      <div className="buildway">
        <button type="button" className={`btn ${note ? 'quiet' : ''}`} disabled={!!why} onClick={() => { play.act(action); setDraft(null); if (action.do === 'liner') { setId(s.tours.nextId); setName(names[1] ?? 'Liner'); } }}>{label}</button>
        {why ? <small className="problem">{why}</small> : note ? <small>{note}</small> : null}
      </div>
    );
  };
  return (
    <Panel wide title="Market" note={ready > 0 ? `Your liners ${earns < 0 ? 'cost' : 'bring'} ${money(Math.abs(earns))} a month. ${Math.round(s.tours.guests).toLocaleString('en-US')} guests have come so far.` : 'People on Earth would pay to see your worlds.'} onClose={close}>
      <MarketTabs now="tours" go={tab} />
      <div className="tradeview">
        <div>
          <Trip game={s} stops={stops} cabin={cabin} drop={tap} />
          <ul className="stops">{places.map(w => <Stop key={w.id} s={s} world={w} on={stops.includes(w.id)} full={stops.length >= data.tours.mostStops} tap={() => tap(w.id)} seen={seen} />)}</ul>
          <More label="How do tours work?">
            <p>Every place has things to see, and each of them counts once on a tour. {data.tours.starPoints} points make a star. Buildings, main jobs, big projects and settlers add more.</p>
            <p>What guests have seen month after month gets old, and after some rest it is new again. So change the tour from time to time.</p>
            <p>A trip takes as long as the way to the farthest world, and one more month for every stop. A worn or unhappy town has less to show.</p>
            <p>A hotel at a stop earns up to {money(data.tours.hotelMillions)} a month more, as full as the liner is.</p>
          </More>
        </div>
        <section className="tradecard linercard">
          {(liners.length > 0) && (
            <div className="pills" role="group" aria-label="Your liners">
              {liners.map(l => <button key={l.id} type="button" className={l.id === liner?.id ? 'on' : ''} aria-pressed={l.id === liner?.id} onClick={() => setId(l.id)}>{l.name}</button>)}
              {liners.length < rules.tours.most && <button type="button" className={!liner ? 'on' : ''} aria-pressed={!liner} onClick={() => setId('new')}>Another one</button>}
            </div>
          )}
          <LinerPicture cabin={cabin} />
          {liner ? <h3>{liner.name}</h3> : (
            <div className="row name">
              <input aria-label="Name of the liner" value={name} maxLength={18} onChange={e => setName(e.target.value)} />
              {names.length > 1 && <button type="button" className="btn quiet small" onClick={() => setName(names[(names.indexOf(name) + 1) % names.length])}>Another name</button>}
            </div>
          )}
          {liner && liner.ready > s.month && <p className="line">It is being built, and leaves in {monthName(data, liner.ready)}.</p>}
          <div className="rated"><Stars n={plan.stars} size={28} /><span><b>{plan.stars.toFixed(1)} stars</b>{plan.fresh - plan.stars >= 0.2 && <small>{plan.fresh.toFixed(1)} if nobody had seen it</small>}</span></div>
          <div className="cabins" role="group" aria-label="Cabins">
            {rules.tours.cabins.map(c => {
              const p = tourPlan(data, s, stops, c.id);
              return (
                <button key={c.id} type="button" className={c.id === cabin ? 'on' : ''} aria-pressed={c.id === cabin} title={c.note} onClick={() => edit({ cabin: c.id })}>
                  <LinerPicture cabin={c.id} small /><b>{c.name}</b>
                  <small>{p.guests} of {Math.round(c.guests * rules.tours.guestsTimes)} guests</small>
                  <small>{perGuest(p.ticket)} each</small>
                </button>
              );
            })}
          </div>
          {(() => { const c = rules.tours.cabins.find(x => x.id === cabin)!; return <p className="note">{c.note}{c.mood !== 0 && <b className={c.mood > 0 ? 'good' : 'poor'}> Mood {c.mood > 0 ? '+' : '\u2212'}{Math.abs(c.mood)} at every stop.</b>}{plan.full === 0 && !grounded(s) && stops.length > 0 && <b className="poor"> Nobody books below {c.from.toFixed(1)} stars.</b>}</p>; })()}
          <dl className="trio">
            <div><dt>A trip takes</dt><dd>{plan.months} months</dd></div>
            <div><dt>Running it</dt><dd>{money(plan.runs)}</dd></div>
            <div><dt>It brings</dt><dd className={plan.net > 0 ? 'good' : 'poor'}>{signed(plan.net)}<small> a month</small></dd></div>
          </dl>
          {grounded(s) !== null && <p className="problem">Nobody may launch from Earth, so no guests come until {monthName(data, grounded(s)!)}.</p>}
          {plan.hotels > 0 && <small>{money(plan.hotels)} of it from your hotels.</small>}
          {!liner && (
            <>
              <Press action={order()} label={`Build it for ${money(linerPrice(rules, s))}`} />
              {yard && <Press action={order(yard.world)} label={`Build it ${worldOf(data, yard.world).name === 'the Moon' ? 'on the Moon' : `on ${worldOf(data, yard.world).name}`} for ${money(linerPrice(rules, s, yard.world))}`} note={`Your rocket yard takes ${Object.entries(yard.uses).map(([m, n]) => `${n} t of ${midSentence(data, data.materials.find(x => x.id === m)!.name)}`).join(' and ')}.`} />}
              <After play={play} action={order()} onlyBad />
              <p className="note">Ready after {rules.tours.liner.months} months.{plan.net > 0 ? ` It pays for itself in about ${Math.max(1, Math.round(linerPrice(rules, s) / plan.net / 12))} ${Math.round(linerPrice(rules, s) / plan.net / 12) <= 1 ? 'year' : 'years'}, if the tour stays this good.` : ''}</p>
            </>
          )}
          {liner && changed && <Press action={change} label={changeCosts(rules, s, liner.id, stops) > 0 ? `Change the tour for ${money(changeCosts(rules, s, liner.id, stops))}` : 'Change it'} />}
          {liner && !changed && <p className="note">Tap the places to change the tour. New stops cost {money(rules.tours.changeMillions)}, other cabins nothing.</p>}
          {liner && liner.ready <= s.month && (
            <More label="Sell this liner">
              <p>A company for school trips would pay {money(data.tours.liner.sellsFor)}. It would be painted yellow.</p>
              <button type="button" className="btn quiet" onClick={() => { play.act({ do: 'sellLiner', liner: liner.id }); setId(liners.find(l => l !== liner)?.id ?? 'new'); }}>Sell {liner.name}</button>
            </More>
          )}
        </section>
      </div>
    </Panel>
  );
}
