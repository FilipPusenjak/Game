// The cards beside the town on Titan: how warm its buildings stand, the lake with its boats, and where the tankers go.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  airOf, bearsAt, blipOf, boatsAt, cargoOf, goesTo, midSentence, monthName, mouldedTowns, onOrIn, opensAgain, rulesFor, sailPlan, sailsAlone, shopsUse, shoreOf, shortMonth, standing, tankerPlan, tankersOpen, tideAt, townName, warmthNow, whyWaits, worldOf,
  type GameState, type SailWay, type World,
} from '../../sim';
import { data } from '../data';
import { money, More } from '../parts';
import { LakeChart, LOADS, PlaceMark, TideTable } from '../scene/LakeChart';
import { Boat, boatPaint, ColdAndWarm, WARM } from '../scene/ShoreTown';
import type { Play } from '../useGame';

const months = (n: number) => `${n} ${n === 1 ? 'month' : 'months'}`;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `\u2212${-n}` : '0');
const material = (id: string) => data.materials.find(m => m.id === id)!;
const WATER = ['Low water', 'Usual water', 'High water'];

/** How warm every building stands, on one scale from too cold to too warm. */
export function WarmthCard({ play, world: plain, shown, show, look }: { play: Play; world: World; /** every number is on the map */ shown: boolean; show: (on: boolean) => void; /** points at a building on the map */ look: (spot: number) => void }) {
  const s = play.game;
  const rules = useMemo(() => rulesFor(data, s, plain.id), [s, plain]);
  const heat = worldOf(rules, plain.id).heat!;
  const all = useMemo(() => warmthNow(data, s, plain.id), [s, plain]);
  const cold = all.filter(x => x.feels === 'frozen');
  const melts = all.filter(x => x.feels === 'melts');
  // The scale shows at least a little on both sides of what is good.
  const low = Math.min(heat.cold - 3, ...all.filter(x => !cargoOf(rules, x.machine.cargo).hardy).map(x => x.points));
  const high = Math.max(heat.hot + 4, ...all.map(x => x.points));
  const place = (n: number) => `${(100 * (n - low + 0.5)) / (high - low + 1)}%`;
  const many = new Map<number, number>();
  // Whatever can stand any cold is counted only when it is too warm.
  const tender = all.filter(x => !cargoOf(rules, x.machine.cargo).hardy || x.feels === 'melts');
  for (const x of tender) many.set(x.points, (many.get(x.points) ?? 0) + 1);
  const warms = rules.cargo.filter(k => k.warms && goesTo(k, plain) && (all.some(x => x.machine.cargo === k.id) || Math.abs(k.warms) >= 2)).sort((a, b) => b.warms! - a.warms!);
  return (
    <section className="card warmcard">
      <h2>{melts.length > 0 ? `${count(melts.length, 'building sinks', 'buildings sink')}` : cold.length > 0 ? `${count(cold.length, 'building is', 'buildings are')} frozen` : 'Warm, and not too warm'}</h2>
      <div className="warmscale" role="img" aria-label={`Below ${heat.cold} things freeze, above ${heat.hot} the ground melts. ${all.length - cold.length - melts.length} buildings stand well.`}>
        <span className="zones"><i style={{ width: place(heat.cold - 0.5), background: WARM.frozen }} /><i style={{ flex: 1, background: WARM.fine }} /><i style={{ width: `${100 - parseFloat(place(heat.hot + 0.5))}%`, background: WARM.melts }} /></span>
        <span className="heads">{[...many].map(([n, k]) => <b key={n} style={{ left: place(n) }}>{k}</b>)}</span>
        <span className="ticks">{Array.from({ length: high - low + 1 }, (_, i) => low + i).map(n => <small key={n} style={{ left: place(n) }}>{n < 0 ? `\u2212${-n}` : n}</small>)}</span>
        <span className="names"><small style={{ left: 0 }}>freezes</small><small style={{ left: place((heat.cold + heat.hot) / 2), transform: 'translateX(-50%)' }}>good</small><small style={{ right: 0 }}>melts</small></span>
      </div>
      {melts.length + cold.length > 0 && (
        <ul className="warmlist">
          {[...melts, ...cold].slice(0, 5).map(x => (
            <li key={x.machine.id}>
              <button type="button" onClick={() => look(x.machine.spot!)}>
                <em style={{ background: WARM[x.feels] }}>{x.points < 0 ? `\u2212${-x.points}` : x.points}</em>
                <b>{cargoOf(data, x.machine.cargo).name}</b>
                <small>{x.feels === 'melts' ? `gone in ${months(Math.max(1, heat.sinksIn - x.sunk))}` : cargoOf(data, x.machine.cargo).beds ? 'cold beds' : 'stands still'}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {heat.outside !== 0 && <p className="skynews">The weather makes everything {Math.abs(heat.outside)} {Math.abs(heat.outside) === 1 ? 'point' : 'points'} {heat.outside < 0 ? 'colder' : 'warmer'} now.</p>}
      <label className="tick"><input type="checkbox" checked={shown} onChange={() => show(!shown)} /> Show every number on the map</label>
      <More label="What gives warmth?">
        <div className="warmths">{warms.map(k => <span key={k.id}><em style={{ background: k.warms! > 0 ? '#c65a1e' : WARM.frozen }}>{signed(k.warms!)}</em>{k.name}</span>)}</div>
        <p>A building gets its own warmth, and that of everything beside it. Below {heat.cold} it freezes and stands still. In frozen homes people still sleep, but very badly. Above {heat.hot} the ground under it melts, and it sinks. After {months(heat.sinksIn)} it is gone.</p>
        <p>{Object.entries(heat.bears).map(([g, n]) => `${data.terrain.find(t => t.id === g)!.name} bears ${n} more: nothing melts there up to ${bearsAt(heat, g)}.`).join(' ')} {Object.entries(heat.grounds).filter(([, n]) => n !== 0).map(([g, n]) => `${data.terrain.find(t => t.id === g)!.name} gives ${signed(n)}.`).join(' ')}</p>
        <p>Something broken, or at rest, gives no warmth to its neighbours. {all.length - tender.length > 0 && `${count(all.length - tender.length, 'building here stands', 'buildings here stand')} any cold, and ${all.length - tender.length === 1 ? 'is' : 'are'} not on the scale.`}</p>
        <ColdAndWarm />
      </More>
    </section>
  );
}

/** The lake: a chart, the tides, and every boat with its order. */
export function LakeCard({ play, world: plain }: { play: Play; world: World }) {
  const s = play.game;
  const c = s.colonies[plain.id];
  const lake = c.lake!;
  const rules = useMemo(() => rulesFor(data, s, plain.id), [s, plain]);
  const world = worldOf(rules, plain.id);
  const water = world.lake!;
  const [spot, setSpot] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const card = useRef<HTMLElement>(null);
  const houses = standing(c).filter(m => cargoOf(data, m.cargo).boats);
  const house = data.cargo.find(k => k.boats)!;
  const home = boatsAt(rules, c, s.month);
  const ruled = !!s.mayors[plain.id];
  const alone = sailsAlone(s, plain.id);
  const chosen = spot !== null && (lake.places.some(p => p.spot === spot) || lake.blip?.spot === spot) ? spot : null;
  useEffect(() => { if (chosen === null && spot !== null) setSpot(null); }, [chosen, spot]);
  const plans = useMemo(() => (chosen === null ? null : { quick: sailPlan(water, s, plain.id, chosen, 'quick'), careful: sailPlan(water, s, plain.id, chosen, 'careful') }), [s, chosen, water, plain]);
  if (houses.length === 0) return (
    <section className="card lakecard"><h2>A lake of fuel</h2><p>It is as wide as a country, and it moves every day. A {midSentence(data, house.name)} on the shore sends out the first boat.</p></section>
  );
  const name = (id: string) => water.names[houses.findIndex(m => m.id === id) % water.names.length];
  const at = (id: string) => home.find(h => h.machine.id === id)?.home ?? 0;
  const boat = houses.find(m => m.id === picked) ?? houses.find(m => !lake.orders[m.id] && at(m.id) > 0) ?? houses.find(m => at(m.id) > 0) ?? houses[0];
  const called = (to: number) => { const p = lake.places.find(x => x.spot === to); return p ? shoreOf(water, p.place).name : lake.blip?.spot === to ? blipOf(water, lake.blip.find).name : 'Home'; };
  const tide = tideAt(water, s.month);
  const air = airOf(data, s, plain.id);
  const list = Array.from({ length: water.tides.length }, (_, i) => s.month + i).map((m, i) => ({ month: m, name: shortMonth(data, m), tide: tideAt(water, m, i === 0), weather: air && m >= air.starts && m < air.ends ? air.kind.name : null, sure: i === 0 }));
  const place = lake.places.find(p => p.spot === chosen);
  const about = place ? shoreOf(water, place.place) : null;
  const find = chosen !== null && lake.blip?.spot === chosen ? blipOf(water, lake.blip.find) : null;
  const open = chosen === null ? null : opensAgain(water, lake, s.month, chosen);
  const send = (way: SailWay) => play.act({ do: 'sail', world: plain.id, from: boat.id, to: chosen, way });
  const out = lake.trips.length;
  return (
    <section ref={card} className="card lakecard">
      <h2>{chosen !== null ? called(chosen) : 'The lake'}<small>{chosen !== null ? (about ? `${Math.floor(place!.has)} of ${about.most} t of ${midSentence(data, material(about.of).name)}` : `It is gone in ${monthName(data, lake.blip!.ends)}`) : `${WATER[tide]}${out > 0 ? `, ${count(out, 'boat is', 'boats are')} out` : ''}`}</small></h2>
      <LakeChart game={s} rules={water} worldId={plain.id} chosen={chosen} choose={i => setSpot(x => (x === i ? null : i))} plans={alone ? null : plans} boats={houses.map(m => m.id)} />
      <TideTable months={list} />
      {air && <p className={air.kind.good ? 'skynews good' : 'skynews'}><b>{air.kind.name}</b>{air.here ? ` until ${monthName(data, air.ends)}` : ` from ${monthName(data, air.starts)}`}</p>}
      {chosen !== null && (
        <div className="lakespot">
          <p>{about?.note ?? find?.note}</p>
          {alone ? null : !plans!.quick && !plans!.careful ? <p className="problem">The water is too low to get there now.{open ? ` It opens in ${monthName(data, open)}.` : ''}</p> : (
            <div className="sailways">
              {(['quick', 'careful'] as const).map(way => {
                const plan = plans![way];
                const order = lake.orders[boat.id];
                const on = order?.to === chosen && order.way === way;
                return (
                  <button key={way} type="button" className={on ? 'on' : ''} disabled={!plan} aria-pressed={on} onClick={() => send(way)}>
                    <b><i className={way} />{way === 'quick' ? 'Quick' : 'Careful'}</b>
                    <span>{plan ? months(plan.months) : ''}</span><span className={plan && plan.risk >= 20 ? 'bad' : ''}>{plan ? `${plan.risk}% trouble` : 'No way'}</span>{plan?.of && <span>{plan.tonnes} t</span>}
                  </button>
                );
              })}
              <small>{name(boat.id)} {find ? 'goes there once.' : 'goes there again and again, until you say something else.'}</small>
            </div>
          )}
        </div>
      )}
      <ul className="fleet">
        {houses.map((m, i) => {
          const trip = lake.trips.find(t => t.from === m.id);
          const order = lake.orders[m.id];
          const waits = !trip && order ? whyWaits(water, s, plain.id, order) : null;
          const can = !alone && houses.length > 1;
          const words = trip ? `${s.month - trip.left < (trip.back - trip.left) / 2 ? 'To' : 'Home from'} ${called(trip.to)}, back in ${monthName(data, trip.back).replace(/ \d+$/, '')}` : at(m.id) === 0 ? 'Nobody can sail it now' : waits ? `Waits. ${waits}` : order ? `Leaves for ${called(order.to)}` : alone ? 'At home' : 'Has nothing to do';
          return (
            <li key={m.id} className={can && m.id === boat.id ? 'on' : ''}>
              <button type="button" disabled={!can} aria-pressed={can ? m.id === boat.id : undefined} onClick={() => setPicked(m.id)}>
                <svg width={46} height={34} viewBox="-30 -33 58 46" aria-hidden="true"><Boat paint={boatPaint(i)} lamp={false} /></svg>
                <span><b>{name(m.id)}</b><small className={!alone && (waits || (!trip && !order)) ? 'bad' : ''}>{words}</small></span>
                {trip?.of && <em style={{ background: LOADS[trip.of] }}>{trip.tonnes} t</em>}
              </button>
              {!alone && order && <button type="button" className="x" aria-label={`Call ${name(m.id)} home`} title="No more orders" onClick={() => play.act({ do: 'sail', world: plain.id, from: m.id, to: null, way: order.way })}>×</button>}
            </li>
          );
        })}
      </ul>
      {ruled ? <p className="note">{s.mayors[plain.id].name} sends the boats.</p> : <label className="tick"><input type="checkbox" checked={lake.auto} onChange={() => play.act({ do: 'captains', world: plain.id, auto: !lake.auto })} /> The captains choose where to go</label>}
      <More label="How does the lake work?">
        <div className="lakekey"><span><svg width={30} height={30} viewBox="-20 -20 40 40" aria-hidden="true"><PlaceMark of="tar" n={40} full={1} /></svg> Tar, for the refinery</span><span><svg width={30} height={30} viewBox="-20 -20 40 40" aria-hidden="true"><PlaceMark of="fuel" n={40} full={1} /></svg> Fuel</span></div>
        <p>The ring shows how full a place is. It fills up again by itself.</p>
        <p>The quick way goes straight on, through storms if it must. The careful way goes round them: it takes longer, and half as much goes wrong. A boat in trouble loses half of its load and has to be mended.</p>
        <p>White swirls are storms of this month. Dotted ones are where they will be next month. Spotted ground lies dry until the water comes back.</p>
        <p>A question mark is something that nobody has an explanation for. It is gone again after a few months.</p>
      </More>
    </section>
  );
}

/** Where the tankers go: plastics for the moulding shops, fuel for the ports, and the rest for strangers. */
export function TankerCard({ play, world }: { play: Play; world: World }) {
  const s = play.game;
  const c = s.colonies[world.id];
  const plan = useMemo(() => tankerPlan(data, s), [s]);
  const { done, all } = useMemo(() => mouldedTowns(data, s), [s]);
  if (!tankersOpen(data, s)) return null;
  const station = data.cargo.find(k => k.pours)!;
  const shop = data.cargo.find(k => k.moulds)!;
  const { first, feeds, fills } = data.tankers;
  const now = c.lake!.first ?? first[0].id;
  const stops = plan.stops.filter(x => x.wants > 0 || x.gets > 0);
  const short = stops.filter(x => x.gets < x.wants).length;
  const town = (id: string) => { const w = data.worlds.find(x => x.id === id)!; return townName(w); };
  return (
    <section className="card tankercard">
      <h2>Tankers<small>{plan.pours > 0 ? `${plan.pours} t can leave every month` : standing(c).some(m => m.cargo === station.id) ? 'The filling station stands still' : `A ${midSentence(data, station.name)} sends them`}</small></h2>
      <fieldset className="whofirst">
        <legend>Who comes first?</legend>
        {first.map(f => <button key={f.id} type="button" className={f.id === now ? 'on' : ''} aria-pressed={f.id === now} title={f.note} onClick={() => play.act({ do: 'tankers', world: world.id, first: f.id })}>{f.name}</button>)}
      </fieldset>
      {(stops.length > 0 || plan.sold > 0) && (
        <ul className="tankerlist">
          {stops.map(x => (
            <li key={x.id + x.of} className={x.gets === 0 ? 'none' : ''}>
              <i style={{ background: x.of === feeds ? '#f0a03c' : LOADS[fills] }} /><span>{town(x.id)}</span><small>{material(x.of).name}</small><strong>{x.gets} <small>of {x.wants} t</small></strong>
            </li>
          ))}
          {plan.sold > 0 && <li><i style={{ background: LOADS[fills] }} /><span>Strangers</span><small>{material(fills).name}</small><strong>{plan.sold} t <small>{signedMoney(plan.pays)}</small></strong></li>}
        </ul>
      )}
      {plan.pours > 0 && short > 0 && plan.stops.some(x => x.of === fills && x.gets < x.wants) && <p className="note">One more {midSentence(data, station.name)} or more fuel would fill them all.</p>}
      <div className="moulded"><p><b>{done} of {all}</b> towns make their own spare parts</p><span className="bar tall" aria-hidden="true"><i style={{ width: `${(100 * done) / Math.max(1, all)}%` }} /></span></div>
      <More label="What is this for?">
        <p>Plastics end the need for Earth. A {midSentence(data, shop.name)} can stand in every town. It needs {shop.burns![feeds]} t of plastics a month and makes spare parts and building kits.</p>
        <p>Fuel fills the tanks of your ships at their ports, and helps the docks and rocket yards there. Strangers pay for the rest, and less for every further tonne.</p>
        {Object.keys(s.colonies).filter(id => id !== world.id && s.colonies[id].people > 0 && shopsUse(data, s.colonies[id]) > 0).length === 0 && <p>No town has a {midSentence(data, shop.name)} yet. Load one on a ship, or make one out of building kits.</p>}
      </More>
    </section>
  );
}
const signedMoney = (x: number) => `+${money(x)}`;

/** One line for other towns with a moulding shop: how long its plastics last. */
export function PlasticsLine({ game: s, world }: { game: GameState; world: World }) {
  const c = s.colonies[world.id];
  const use = shopsUse(data, c);
  if (use === 0 || world.lake) return null;
  const { feeds } = data.tankers;
  const left = Math.floor(c.materials[feeds] / use);
  const from = data.worlds.find(w => w.lake)!;
  return <p className={left === 0 ? 'problem' : 'ready'}>{left === 0 ? `The ${midSentence(data, data.cargo.find(k => k.moulds)!.name)} waits for plastics. Tankers bring them from ${from.name}.` : `Plastics ${onOrIn(world)} last for ${months(left)}.`}</p>;
}
