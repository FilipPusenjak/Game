// The cards beside the town on rails: how far it should be in front of the sun, which way to go, who gets its light, and how long a shift is.
import { useMemo, useState } from 'react';
import { asIfOn, awayFor, beamPlan, beamsOpen, midSentence, monthName, picksAlone, planMonth, railsLast, rideOn, rulesFor, shiftMood, spareLight, swapCosts, swapIn, townName, type GameState, type World } from '../../sim';
import { data } from '../data';
import { money, More, signed } from '../parts';
import { LeadPicture, WayPicture } from '../scene/RailTown';
import type { Play } from '../useGame';

const months = (n: number) => `${n} ${n === 1 ? 'month' : 'months'}`;
const plus = (n: number) => `${n > 0 ? '+' : n < 0 ? '\u2212' : ''}${Math.abs(Math.round(n * 10) / 10)}`;

/** What a month is like so far in front of the sun, with the same rules as the real one. */
function lifeAt(s: GameState, world: World, lead: number) {
  const then = asIfOn(s, world.id, { lead });
  const rules = rulesFor(data, then, world.id);
  const { flows } = planMonth(rules, then.colonies[world.id], s.month);
  const local = rules.goods.filter(g => world.supplyLine?.priceMillions[g.id] === undefined).map(g => ({ id: g.id, name: g.name, unit: g.unit === 'kW' ? ' kW' : '', made: Math.round(flows[g.id].made), need: Math.round(flows[g.id].need) }));
  return { local, light: beamPlan(data, then), breaks: rules.settings.breakdowns.percentEachMonth };
}

export function TrainCard({ play, world }: { play: Play; world: World }) {
  const s = play.game;
  const c = s.colonies[world.id];
  const r = c.rails!;
  const rolls = world.rolls!;
  const [look, setLook] = useState<number | null>(null);
  const lead = look ?? r.goal;
  const lives = useMemo(() => rolls.leads.map((_, l) => lifeAt(s, world, l)), [s, world]);
  const ride = useMemo(() => rideOn(data, s, world.id, r.way.id), [s, world]);
  const way = rolls.ways.find(w => w.id === r.way.id)!;
  const metal = Math.floor(c.materials[rolls.of]);
  const last = railsLast(data, s, world.id);
  const short = last !== null && last <= 4;
  const name = midSentence(data, data.materials.find(m => m.id === rolls.of)!.name);
  const drive = (goal: number, auto: boolean) => { play.act({ do: 'train', world: world.id, goal, auto }); setLook(null); };
  const ruled = !!s.mayors[world.id];
  return (
    <section className="card traincard">
      <h2>{rolls.leads[r.lead].name}{r.lead > 0 && <small> {months(r.lead)} in front of the sun</small>}</h2>
      {r.stood !== null && <p className="problem">The train stands still. There is not enough {name} for a section of rails.</p>}
      {r.lead === 0 && <p className="problem">The sun has caught the train. Things break five times as often.</p>}
      <div className={short ? 'weight danger' : 'weight'}>
        <b>{metal} t</b><small>{last === null ? `of ${name} for rails, and it grows` : last > 60 ? `of ${name} for rails` : `of ${name}, rails for ${months(last)}`}</small>
        <span className="bar tall" aria-hidden="true"><i style={{ width: `${Math.min(100, (100 * metal) / rolls.room)}%` }} /></span>
        <small className="wideline">The drills dig {ride.digs} t a month here. One section takes {ride.rails} t.</small>
      </div>
      <div className="heights leads" role="group" aria-label="How far in front of the sun?">
        {rolls.leads.map((x, l) => ({ x, l })).filter(({ l }) => l > 0 || r.lead === 0).map(({ x, l }) => (
          <button key={l} type="button" className={l === lead ? 'on' : ''} aria-pressed={l === lead} onClick={() => setLook(l)}>
            <LeadPicture lead={l} here={l === r.lead} />
            <b>{x.name}</b>
            <small>{l === 0 ? 'no place to stay' : `${months(l)} in front`}</small>
            {l === r.goal && <i>{l === r.lead ? 'here' : 'on the way'}</i>}
          </button>
        ))}
      </div>
      <dl className="figures">
        {lives[lead].local.map(g => <div key={g.id} className={g.made < g.need ? 'short' : ''}><dt>{g.name}</dt><dd>{g.made} <small>of {g.need}{g.unit}</small></dd></div>)}
        {lives[lead].light.most > 0 && <div className={lives[lead].light.sent < lives[lead].light.most ? 'short' : ''}><dt>Light for other towns</dt><dd>{lives[lead].light.sent} <small>of {lives[lead].light.most} kW</small></dd></div>}
        <div><dt>Breaks each month</dt><dd>{lives[lead].breaks.toFixed(1)} in 100</dd></div>
        {rolls.leads[lead].mood !== 0 && <div><dt>Mood</dt><dd>{plus(rolls.leads[lead].mood)}</dd></div>}
      </dl>
      {look !== null && look !== r.goal && look > 0 && (
        <div className="row">
          <button type="button" className="btn" onClick={() => drive(lead, r.auto)}>Drive there</button>
          {lead > r.lead && <small>{months(lead - r.lead)}, with two sections a month</small>}
          {lead < r.lead && <small>Stand still for {months(r.lead - lead)}</small>}
        </div>
      )}
      <div className="nowhere"><WayPicture way={way.id} width={84} /><p><b>{way.name}</b><br />past {r.way.name}, {months(r.way.left)} more</p></div>
      {!ruled && <label className="tick"><input type="checkbox" checked={r.auto} onChange={() => drive(r.goal, !r.auto)} /> The foreman chooses the way</label>}
      <More label="How does this work?">
        <p>{rolls.leads[lead].note}</p>
        <p>Every month the sun comes one section closer. So the train lays one section of rails a month just to stay where it is, and two to get ahead. Without {name} it stands still.</p>
        <p>Close to the sun the mirrors make more power, and more things break. Far in front there is more ice in the air, and little light.</p>
        <p>{way.note} If the train runs out of rails in the sun, the crew takes a building apart and drives on over it.</p>
      </More>
    </section>
  );
}

/** Three ways that go on behind the next junction. */
export function JunctionCard({ play, world }: { play: Play; world: World }) {
  const s = play.game;
  const r = s.colonies[world.id].rails!;
  const rolls = world.rolls!;
  const rides = useMemo(() => r.next.map(leg => rideOn(data, s, world.id, leg.id)), [s, world]);
  if (r.next.length === 0 || (picksAlone(s, world.id) && s.mayors[world.id])) return null;
  const ore = world.vein && data.materials.find(m => m.id === world.vein!.of)!;
  const vital = data.goods.filter(g => world.supplyLine?.priceMillions[g.id] === undefined);
  return (
    <section className={r.pick === null ? 'card junction open' : 'card junction'}>
      <h2>{r.pick === null ? 'Which way?' : 'The next way'}<small> The rails split in {months(r.way.left)}</small></h2>
      <div className="threeways" role="group" aria-label="Three ways">
        {r.next.map((leg, i) => {
          const way = rolls.ways.find(w => w.id === leg.id)!;
          const ride = rides[i];
          const gain = ride.digs - ride.rails;
          return (
            <button key={leg.name} type="button" className={r.pick === i ? 'on' : ''} aria-pressed={r.pick === i} title={way.note} onClick={() => play.act({ do: 'way', world: world.id, pick: i })}>
              <WayPicture way={leg.id} width={78} />
              <b>{way.name}</b>
              <small>past {leg.name}, {months(leg.left)}</small>
              <span className="tells">
                <em className={gain < 0 ? 'bad' : 'good'}>{plus(gain)} t of rails</em>
                {vital.map(g => ride.makes[g.id] !== undefined && <em key={g.id}>{g.name} {Math.round(ride.makes[g.id])}{g.unit === 'kW' ? ' kW' : ''}</em>)}
                {ore && ride.ore > 0 && <em className="good">{ride.ore} t of {midSentence(data, ore.name)}</em>}
                {way.science && <em className="good">{way.science} science</em>}
                {ride.breaks > rides[(i + 1) % 3].breaks * 1.2 && ride.breaks > rides[(i + 2) % 3].breaks * 1.2 && <em className="bad">breaks more</em>}
              </span>
            </button>
          );
        })}
      </div>
      <More label="What do the numbers mean?"><p>An average month on that way, with the buildings you have now. {plus(-3)} t of rails means that the train lays 3 t more than its drills dig.</p>{r.next.map(leg => <p key={leg.name}><b>{rolls.ways.find(w => w.id === leg.id)!.name}.</b> {rolls.ways.find(w => w.id === leg.id)!.note}</p>)}</More>
    </section>
  );
}

/** Where the light goes. */
export function LightCard({ game: s, world }: { game: GameState; world: World }) {
  const plan = useMemo(() => beamPlan(data, s), [s]);
  if (!beamsOpen(data, s)) return null;
  const dish = data.cargo.find(k => k.catches)!;
  const cannon = data.cargo.find(k => k.beams)!;
  const spare = spareLight(data, s);
  if (plan.most === 0) return <section className="card lightcard"><h2>No light yet</h2><p>A {cannon.name.toLowerCase()} sends power to your other towns, as light.</p></section>;
  return (
    <section className="card lightcard">
      <h2>{plan.sent} kW of light<small>{plan.sent < plan.most ? ` ${plan.most} kW with power and a crew for every cannon` : ''}</small></h2>
      <ul>
        {plan.towns.map(t => (
          <li key={t.id} className={t.gets < t.could ? 'dark' : ''}>
            <span aria-hidden="true">{Array.from({ length: Math.min(6, Math.round(t.could / dish.catches!)) }, (_, i) => <i key={i} className={t.gets >= (i + 1) * dish.catches! - 1 ? 'lit' : t.gets > i * dish.catches! ? 'half' : ''} />)}</span>
            <b>{townName(data.worlds.find(w => w.id === t.id)!)}</b><strong>{Math.round(t.gets)} <small>of {Math.round(t.could)} kW</small></strong>
          </li>
        ))}
        {plan.sold > 0 && <li><span aria-hidden="true"><i className="earth" /></span><b>Sold to Earth</b><strong>{plan.sold} kW <small>{signed(plan.pays)}</small></strong></li>}
      </ul>
      {spare >= dish.catches! && <p className="skynews">Light for {Math.floor(spare / dish.catches!)} more {Math.floor(spare / dish.catches!) === 1 ? midSentence(data, dish.name) : midSentence(data, dish.plural)} in your other towns.</p>}
      <More label="How does this work?">
        <p>{cannon.note}</p>
        <p>{dish.note} Send {midSentence(data, dish.plural)} to {data.worlds.filter(w => dish.onlyTo.includes(w.id)).map(w => w.name).join(', ').replace(/, ([^,]*)$/, ' or $1')} like any other building. One costs {money(dish.priceMillions)}.</p>
        <p>Every town gets light for one dish before any town gets it for two. Earth buys what is left, and the more it gets, the less it pays.</p>
      </More>
    </section>
  );
}

/** How long a crew stays before the next one comes. */
export function ShiftCard({ play, world }: { play: Play; world: World }) {
  const s = play.game;
  const c = s.colonies[world.id];
  const shifts = world.shifts!;
  const cost = swapCosts(world, c.people);
  const away = awayFor(c, s.month);
  const now = shiftMood(world, away);
  return (
    <section className="card shiftcard">
      <h2>{c.shift!.late ? 'Nobody came to take over' : `New crew in ${monthName(data, Math.max(s.month, swapIn(world, c)))}`}</h2>
      {c.shift!.late && <p className="problem">A new crew costs {money(cost)}, and your cash is below zero.</p>}
      <div className="pills" role="group" aria-label="How long is a shift?">
        {shifts.options.map(o => <button key={o.id} type="button" className={o.id === c.shift!.id ? 'on' : ''} aria-pressed={o.id === c.shift!.id} title={o.note} onClick={() => play.act({ do: 'shift', world: world.id, option: o.id })}>{o.name}<small>{money(cost / o.months)} a month</small></button>)}
      </div>
      <p className="note">{away === 0 ? 'They have just come' : `They have been there for ${months(away)}`}: {plus(now)} points of mood.</p>
      <More label="How does this work?"><p>Nobody can live there for ever. At the end of a shift everybody goes home, and others take over. A new crew is {plus(shifts.fresh)} points happier, and loses {shifts.eachMonth} points with every month. Bringing {c.people} people home and others here costs {money(cost)} each time.</p></More>
    </section>
  );
}

/** How many power dishes the crates on this map could still use, in one line for the loading screen. */
export function LightLine({ game: s, world }: { game: GameState; world: World }) {
  const dish = data.cargo.find(k => k.catches)!;
  const n = dish.onlyTo.includes(world.of ?? world.id) ? Math.floor(spareLight(data, s) / dish.catches!) : 0;
  return n > 0 ? <p className="skynews">Light for {n} more {n === 1 ? midSentence(data, dish.name) : midSentence(data, dish.plural)}.</p> : null;
}
