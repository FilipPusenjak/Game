// The cards beside the town that hangs in the clouds: how high it should be, and who sleeps in the holiday beds.
import { useMemo, useState } from 'react';
import { asIfAt, holidayMood, holidayPlan, holidaysOpen, liftAt, midSentence, monthName, onWorld, planMonth, rulesFor, skyOf, tiredNow, weightOf, worldOf, type GameState, type World } from '../../sim';
import { data } from '../data';
import { money, More, signed } from '../parts';
import { HeightPicture } from '../scene/CloudTown';
import type { Play } from '../useGame';

/** What a month is like at one height, with the same rules as the real one. */
function lifeAt(s: GameState, world: World, level: number) {
  const then = asIfAt(s, world.id, level);
  const rules = rulesFor(data, then, world.id);
  const { flows } = planMonth(rules, then.colonies[world.id], s.month);
  const local = rules.goods.filter(g => world.supplyLine?.priceMillions[g.id] === undefined).map(g => ({ id: g.id, name: g.name, unit: g.unit === 'kW' ? ' kW' : '', made: Math.round(flows[g.id].made), need: Math.round(flows[g.id].need) }));
  return { carries: liftAt(data, s, world.id, level), local, breaks: rules.settings.breakdowns.percentEachMonth, view: worldOf(rules, world.id).floats!.view, holidays: holidaysOpen(data, s) ? holidayPlan(data, then).net : 0 };
}

export function HeightCard({ play, world }: { play: Play; world: World }) {
  const s = play.game;
  const c = s.colonies[world.id];
  const f = c.floats!;
  const floats = world.floats!;
  const [look, setLook] = useState<number | null>(null);
  const level = look ?? f.goal;
  const lives = useMemo(() => floats.levels.map((_, l) => lifeAt(s, world, l)), [s, world]);
  const weight = weightOf(data, world, c);
  const here = lives[f.at];
  const life = lives[level];
  const heavy = weight > here.carries;
  const sky = skyOf(data, s, world.id);
  const steer = (to: number, captain: boolean) => { play.act({ do: 'height', world: world.id, level: to, captain }); setLook(null); };
  const months = Math.abs(level - f.at);
  return (
    <section className="card heightcard">
      <h2>{floats.levels[f.at].name}, {floats.levels[f.at].km} km up</h2>
      <div className={heavy ? 'weight danger' : 'weight'}>
        <b>{weight} t</b><small>the balloons carry {here.carries} t</small>
        <span className="bar tall" aria-hidden="true"><i style={{ width: `${Math.min(100, (100 * weight) / Math.max(1, here.carries))}%` }} /></span>
      </div>
      {heavy && <p className="problem">Too heavy. {f.at > 0 ? 'The town sinks one level every month.' : 'The crew will cut something loose and let it fall.'}</p>}
      <div className="heights" role="group" aria-label="How high should the town hang?">
        {floats.levels.map((x, l) => ({ x, l })).reverse().map(({ x, l }) => (
          <button key={l} type="button" className={`${l === level ? 'on' : ''} ${weight > lives[l].carries ? 'cannot' : ''}`} aria-pressed={l === level} onClick={() => setLook(l)}>
            <HeightPicture level={l} here={l === f.at} />
            <b>{x.name}</b>
            <small>{weight > lives[l].carries ? `carries only ${lives[l].carries} t` : `carries ${lives[l].carries} t`}</small>
            {l === f.goal && <i>{l === f.at ? 'here' : 'on the way'}</i>}
          </button>
        ))}
      </div>
      <dl className="figures">
        {life.local.map(g => <div key={g.id} className={g.made < g.need ? 'short' : ''}><dt>{g.name}</dt><dd>{g.made} <small>of {g.need}{g.unit}</small></dd></div>)}
        <div><dt>View</dt><dd>{Math.round(life.view * 100)}%</dd></div>
        {holidaysOpen(data, s) && <div><dt>Holidays</dt><dd>{signed(life.holidays)} <small>a month</small></dd></div>}
        <div><dt>Breaks each month</dt><dd>{life.breaks.toFixed(1)} in 100</dd></div>
      </dl>
      {look !== null && look !== f.goal && (
        <div className="row">
          <button type="button" className="btn" onClick={() => steer(level, f.captain)}>Steer there</button>
          {months > 0 && <small>{months} {months === 1 ? 'month' : 'months'}</small>}
        </div>
      )}
      {sky && <p className={sky.kind.good ? 'skynews good' : 'skynews'}><b>{sky.kind.name}</b> {sky.starts > s.month ? `from ${monthName(data, sky.starts)} to ${monthName(data, sky.ends - 1)}` : `until ${monthName(data, sky.ends - 1)}`}, {reach(floats.levels.slice(sky.kind.from, sky.kind.to + 1).map(x => midSentence(data, x.name)), floats.levels.length)}.</p>}
      <label className="tick"><input type="checkbox" checked={f.captain} onChange={() => steer(f.goal, !f.captain)} /> The captain steers round bad weather{f.filling ? ', and is filling the air tanks now' : ''}</label>
      <More label="How does this work?">
        <p>{floats.levels[level].note}</p>
        <p>The town rises or falls by one level a month. Every building and every person makes it heavier. High up there is more sun and a better view, but balloons carry less and the stills find little air. Low down balloons carry more, but acid eats the buildings.</p>
        {sky && <p>{sky.kind.note}</p>}
      </More>
    </section>
  );
}
const reach = (names: string[], all: number) => (names.length === all ? 'at every height' : `in the ${names.length > 2 ? `${names.slice(0, -1).join(', the ')} and the ${names[names.length - 1]}` : names.join(' and the ')}`);

export function HolidayCard({ play, world }: { play: Play; world: World }) {
  const s = play.game;
  const [wish, setWish] = useState<number | null>(null);
  const own = wish ?? s.holidays.own;
  const plan = useMemo(() => holidayPlan(data, s, own), [s, own]);
  const [rested, tired] = useMemo(() => {
    const then = holidayMood(data, { ...s, holidays: { own, rested: plan.rested } });
    return [then.find(x => x.points > 0)?.points ?? 0, then.find(x => x.points < 0)?.points ?? 0];
  }, [s, own, plan]);
  if (!holidaysOpen(data, s)) return null;
  const done = () => {
    if (wish !== null && wish !== s.holidays.own) play.act({ do: 'holidays', own: wish });
    setWish(null);
  };
  if (plan.beds === 0) return <section className="card holidaycard"><h2>No beds for guests</h2><p>A hotel with a crew opens the holidays {onWorld(world)}.</p></section>;
  return (
    <section className="card holidaycard">
      <h2>Who gets the {plan.beds} beds?</h2>
      <div className="share">
        <div><b>{plan.guests}</b><span>guests from Earth</span><strong className="in">{signed(plan.pays)}</strong></div>
        <div><b>{plan.own}</b><span>of your own people</span><strong className="out">{signed(-plan.costs)}</strong></div>
      </div>
      <input type="range" min={0} max={100} step={10} value={own} aria-label="Share of the beds for your own people" aria-valuetext={`${plan.own} of ${plan.beds} beds for your own people`} onChange={e => setWish(Number(e.target.value))} onPointerUp={done} onKeyUp={done} onBlur={done} />
      <dl className="figures">
        <div><dt>Rested</dt><dd>{Math.round(s.holidays.rested)}%{plan.rested !== Math.round(s.holidays.rested) && <small> going to {plan.rested}%</small>}</dd></div>
        <div><dt>Mood in your other towns</dt><dd>{rested + tired > 0 ? '+' : rested + tired < 0 ? '\u2212' : ''}{Math.abs(rested + tired)}</dd></div>
      </dl>
      <More label="How does this work?">
        <p>{plan.people} people live in your other towns. {plan.wanted} beds would give everybody a month of holiday every {data.holidays.everyMonths} months, with the view you have now.</p>
        <p>The view decides how much guests pay and how well people rest. The first guests pay the most: after about {data.holidays.guestsMost} beds more guests bring nothing.</p>
        {tiredNow(data, s) > 0 ? <p>Without any holiday, people far from Earth are {tiredNow(data, s)} points unhappier by now, and a little more every year.</p> : <p>People who live far from Earth for years without a holiday slowly get tired of it.</p>}
        <p>One bed costs you {money(data.holidays.ownMillions)} a month if one of your own people sleeps in it.</p>
      </More>
    </section>
  );
}
