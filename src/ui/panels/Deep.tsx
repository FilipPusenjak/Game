// The cards beside a town in the ice: what the drills melt, how much radiation people get, and what the submarines look for in the sea.
import { useEffect, useMemo, useRef } from 'react';
import {
  answersEachMonth, cargoOf, deepest, depthAt, digsAlone, diveMonths, diveRisk, divesAlone, docksAt, doseNow, drillsDo, freeRooms, isMeasured, jarsFrom, midSentence, monthName, planMonth, refuelsFor, rulesFor,
  seaLevel, springsFound, springsLeft, standing, stepsDown, storyNeeds, warmWords, waterOf, whyNot, workAt, worldOf, type GameState, type World,
} from '../../sim';
import { data } from '../data';
import { More } from '../parts';
import { IcePicture, radiationColour, SeaPicture } from '../scene/DeepTown';
import type { Play } from '../useGame';

const months = (n: number) => `${n} ${n === 1 ? 'month' : 'months'}`;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const round = (n: number) => Math.round(n * 10) / 10;

/** The drills, and the list of squares that they melt. */
export function DrillCard({ play, world: plain }: { play: Play; world: World }) {
  const s = play.game;
  const c = s.colonies[plain.id];
  const ice = c.ice!;
  const world = useMemo(() => worldOf(rulesFor(data, s, plain.id), plain.id), [s, plain]);
  const rate = drillsDo(data, c);
  const ruled = !!s.mayors[world.id];
  const alone = digsAlone(s, world.id);
  const free = freeRooms(data, world, c).length;
  const at = deepest(world, c);
  const left = world.map.deep - 1 - at;
  const level = world.ice!.levels[at];
  let sum = -ice.done;
  const list = ice.queue.map(spot => {
    sum += workAt(world, c, spot);
    return { spot, kind: c.map[spot], name: data.terrain.find(t => t.id === c.map[spot])!.name, ready: rate > 0 ? Math.max(1, Math.ceil(sum / rate)) : null };
  });
  return (
    <section className="card drillcard">
      <h2>{left === 0 ? 'The town reaches the sea' : `${count(left, 'level', 'levels')} to the sea`}<small>Deepest room: {midSentence(data, level.name)}</small></h2>
      {rate === 0 ? <p className="problem">No melt drill works here.</p> : list.length === 0 ? <p className="skynews">The drills have nothing to do. Tap the ice beside an open room.</p> : (
        <ol className="melts">
          {list.map(({ spot, kind, name, ready }, i) => (
            <li key={spot}>
              <IcePicture kind={kind} size={40} /><span><b>{name}</b><small>{world.ice!.levels[depthAt(world, spot)].name}</small></span><strong>{ready === null ? '' : months(ready)}</strong>
              {!alone && <button type="button" className="x" aria-label={`Leave number ${i + 1}`} onClick={() => play.act({ do: 'melt', world: world.id, spot })}>×</button>}
            </li>
          ))}
        </ol>
      )}
      <p className="note">{count(free, 'empty room', 'empty rooms')} under the ice.</p>
      {!ruled && <label className="tick"><input type="checkbox" checked={ice.auto} onChange={() => play.act({ do: 'iceRules', world: world.id, auto: !ice.auto, hide: ice.hide })} /> The foreman chooses what to melt</label>}
      <More label="What kind of ice?">
        {world.ice!.kinds.map(k => { const made = data.terrain.find(t => t.id === k.becomes)!; return <p key={k.id} className="icekind"><IcePicture kind={k.id} size={40} /><span><b>{data.terrain.find(t => t.id === k.id)!.name}.</b> {made.note} One drill needs {months(k.work)} for it, and longer further down.</span></p>; })}
        <p>Every square that melts leaves some water and air behind. Lifts and pumps need more power with every level.</p>
      </More>
    </section>
  );
}

/** How much radiation people get, and how many of them are ill from it. */
export function RadiationCard({ play, world: plain }: { play: Play; world: World }) {
  const s = play.game;
  const c = s.colonies[plain.id];
  const ice = c.ice!;
  const world = useMemo(() => worldOf(rulesFor(data, s, plain.id), plain.id), [s, plain]);
  const { radiation, storms } = world.ice!;
  const now = useMemo(() => doseNow(data, s, plain.id), [s, plain]);
  const then = useMemo(() => doseNow(data, s, plain.id, true), [s, plain]);
  const { storm } = ice;
  const raging = !!storm && s.month >= storm.starts;
  return (
    <section className={raging ? 'card radcard raging' : 'card radcard'}>
      <h2>{raging ? storms.name : 'Radiation'}{raging && <small>for {months(storm!.ends - s.month)} more</small>}</h2>
      {storm && !raging && <p className="problem">{storms.name} in {monthName(data, storm.starts)}, for {months(storm.ends - storm.starts)}.</p>}
      <div className="dose">
        <b style={{ background: radiationColour(now.dose, radiation.safe) }}>{Math.round(now.dose)}</b>
        <span>{now.dose <= radiation.safe ? <strong className="fine">Nobody gets ill</strong> : <strong className="bad">{now.illPercent} in 100 get ill</strong>}<small>{ice.ill > 0 ? `${ice.ill} of ${c.people} cannot work now` : `Up to ${radiation.safe} is safe`}</small></span>
      </div>
      <dl className="figures">
        <div><dt>Where they sleep</dt><dd style={{ color: radiationColour(now.sleep, radiation.safe) }}>{Math.round(now.sleep)}</dd></div>
        <div><dt>Where they work</dt><dd style={{ color: radiationColour(now.work, radiation.safe) }}>{Math.round(now.work)}</dd></div>
        {!raging && <div><dt>In a storm</dt><dd style={{ color: radiationColour(then.dose, radiation.safe) }}>{Math.round(then.dose)}</dd></div>}
      </dl>
      {now.dyingPercent > 0 && <p className="problem">This kills {now.dyingPercent} people in 100 every month.</p>}
      <label className="tick"><input type="checkbox" checked={ice.hide} onChange={() => play.act({ do: 'iceRules', world: world.id, auto: ice.auto, hide: !ice.hide })} /> In a storm everybody goes below</label>
      <More label="How does this work?">
        <p>Jupiter throws radiation at everything around it. Ice keeps it out: the numbers on the left of the map say how much gets through on each level.</p>
        <p>What counts is where people sleep and where they work. Homes far down help most. A {midSentence(data, cargoOf(data, 'waterWall').name)} beside a building keeps almost half of it out.</p>
        <p>{storms.note} Whoever goes below is safe, and the buildings near the top stand empty until it is over.</p>
      </More>
    </section>
  );
}

/** The sea: its submarines, the jars they bring, and what has been found out. */
export function SeaCard({ play, world: plain, spot, choose }: { play: Play; world: World; /** the square that the player has tapped */ spot: number | null; choose: (spot: number | null) => void }) {
  const s = play.game;
  const c = s.colonies[plain.id];
  const sea = c.sea!;
  const card = useRef<HTMLElement>(null);
  // Whoever taps the sea wants to read about that place, wherever the cards have been moved to.
  useEffect(() => { if (spot !== null) card.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [spot]);
  const rules = useMemo(() => rulesFor(data, s, plain.id), [s, plain]);
  const world = worldOf(rules, plain.id);
  const plan = useMemo(() => planMonth(rules, c, s.month), [rules, c, s.month]);
  const docks = docksAt(rules, c, s.month);
  const some = standing(c).some(m => cargoOf(data, m.cargo).dives);
  const at = deepest(world, c);
  if (!some) return at < seaLevel(world) ? null : (
    <section className="card seacard"><h2>Black water</h2><p>It is a hundred kilometres deep, and nobody has ever seen it. A {midSentence(data, data.cargo.find(k => k.dives)!.name)} can stand on {midSentence(data, world.ice!.levels[seaLevel(world)].name)}.</p></section>
  );
  const needs = storyNeeds(world, c);
  const jars = Math.floor(c.materials[world.sea!.of]);
  const each = answersEachMonth(data, s, world.id, plan);
  const home = docks.reduce((n, d) => n + d.home, 0);
  const ruled = !!s.mayors[world.id];
  const found = springsFound(c);
  return (
    <section ref={card} className="card seacard">
      {spot !== null ? <SeaSpot play={play} world={world} spot={spot} close={() => choose(null)} /> : (
        <>
          <h2>{found === 0 ? 'The dark sea' : `${found} of ${world.sea!.springs} warm springs`}<small>{home > 0 ? `${count(home, 'submarine', 'submarines')} at home` : sea.dives.length > 0 ? 'All submarines are out' : 'Nobody is at the dock'}</small></h2>
          {sea.dives.length > 0 && <ul className="outthere">{sea.dives.map(d => <li key={`${d.from}${d.spot}`}><SeaPicture x={{ ...sea.spots[d.spot], seen: sea.spots[d.spot].seen }} size={54} /><span>{sea.spots[d.spot].seen !== null ? `Water from ${sea.spots[d.spot].name}` : 'Into the dark'}</span><strong>back in {monthName(data, d.back).replace(/ \d+$/, '')}</strong></li>)}</ul>}
          {home > 0 && !divesAlone(s, world.id) && <p className="skynews">Tap a square with a question mark to send a submarine.</p>}
        </>
      )}
      <dl className="figures">
        <div className={jars === 0 && each > 0 ? 'short' : ''}><dt>Jars of sea water</dt><dd>{jars}</dd></div>
        <div><dt>Answers</dt><dd>{Math.floor(s.science.answers)} <small>+{round(each)} a month</small></dd></div>
      </dl>
      <Story world={world} step={sea.step} />
      {needs && sea.step + found > 0 && <p className="note">{needs.springs > 0 || needs.studied > 0 ? `For the next step: ${[needs.springs > 0 && `${count(needs.springs, 'more spring', 'more springs')}`, needs.studied > 0 && `${Math.ceil(needs.studied)} more jars in the lab`].filter(Boolean).join(', ')}` : 'Something is about to happen'}</p>}
      {!ruled && <label className="tick"><input type="checkbox" checked={sea.roaming} onChange={() => play.act({ do: 'divers', world: world.id, on: !sea.roaming })} /> The captains choose where to go</label>}
      <More label="How does this work?">
        <p>A submarine goes to one dark square beside a place that you know. It measures how warm the water is. Where it gets warmer, a spring is near.</p>
        <p>A first visit to a spring brings {world.sea!.jars.first} jars. After {world.sea!.jars.restMonths} months of rest it gives {world.sea!.jars.rested} again, before that only {world.sea!.jars.tired}.</p>
        <p>Wet labs turn every jar into {world.sea!.answersEach} answers. Your researchers need answers for the greatest ideas, in any row of the tree.</p>
      </More>
    </section>
  );
}

/** What has been found out about the life down there, as a row of lights. */
const Story = ({ world, step }: { world: World; step: number }) => (
  <p className="story" aria-label={`${step} of ${world.sea!.story.length} steps of the story`}>{world.sea!.story.map((x, i) => <i key={x.card} className={i < step ? 'lit' : ''} title={i < step ? data.choices.find(k => k.id === x.card)!.title : undefined} />)}<span>{step === 0 ? 'Is anybody there?' : data.choices.find(k => k.id === world.sea!.story[step - 1].card)!.title}</span></p>
);

function SeaSpot({ play, world, spot, close }: { play: Play; world: World; spot: number; close: () => void }) {
  const s = play.game;
  const c = s.colonies[world.id];
  const x = c.sea!.spots[spot];
  const known = x.seen !== null;
  const kind = waterOf(world, x.kind);
  const all = standing(c).filter(m => cargoOf(data, m.cargo).dives);
  const can = all.filter(m => !whyNot(data, s, { do: 'dive', world: world.id, from: m.id, spot }));
  // The nearest submarine goes. If none can, say why the nearest one cannot.
  const [dock] = (can.length > 0 ? can : all).sort((a, b) => stepsDown(world, a, spot) - stepsDown(world, b, spot));
  const problem = whyNot(data, s, { do: 'dive', world: world.id, from: dock.id, spot });
  const going = c.sea!.dives.find(d => d.spot === spot);
  const gives = jarsFrom(world, x, s.month + diveMonths(world, stepsDown(world, dock, spot)));
  const spring = known && x.far === 0;
  const turbine = data.cargo.find(k => k.springFed)!;
  return (
    <div className="seaspot">
      <header><SeaPicture x={x} /><div><h2>{spring ? x.name : known ? kind.name : 'The dark'}</h2><button type="button" className="link" onClick={close}>Close</button></div></header>
      <p>{spring ? 'Hot water from a crack in the rock.' : known ? kind.note : 'Nobody has ever been here.'} {(known || isMeasured(world, c, spot)) && !spring && warmWords(world, x)}</p>
      {going ? <p className="skynews">A submarine is out there. It is back in {monthName(data, going.back)}.</p> : (!known || (spring && world.sea!.closed === 0)) && (
        <>
          <dl className="figures">
            <div><dt>There and back</dt><dd>{months(diveMonths(world, stepsDown(world, dock, spot)))}</dd></div>
            <div><dt>Comes home with a dent</dt><dd>{diveRisk(world, c, spot)} in 100</dd></div>
            {spring && <div className={gives < world.sea!.jars.rested ? 'short' : ''}><dt>Jars it brings</dt><dd>{gives}{gives < world.sea!.jars.rested && <small> it has to rest until {monthName(data, x.taken! + world.sea!.jars.restMonths)}</small>}</dd></div>}
          </dl>
          <div className="row"><button type="button" className="btn" disabled={!!problem} onClick={() => { play.act({ do: 'dive', world: world.id, from: dock.id, spot }); close(); }}>{spring ? 'Fetch water' : 'Look there'}</button>{problem && <small>{problem}</small>}</div>
        </>
      )}
      {spring && springsLeft(data, c) > 0 && <p className="note">{springsLeft(data, c) === 1 ? 'One spring has' : `${springsLeft(data, c)} springs have`} no {midSentence(data, turbine.name)} yet. Each would give {turbine.makes!.power} kW.</p>}
    </div>
  );
}

/** Whether there is enough fuel on the way for the ships to this world. */
export function FuelLine({ game: s, world, ships }: { game: GameState; world: World; ships: number }) {
  const stop = world.refuels;
  if (!stop) return null;
  if (stop.tonnes === 0) return <p className="skynews">✓ {worldOf(data, stop.world).name} throws every ship, so nobody has to fill a tank.</p>;
  const name = midSentence(data, data.materials.find(m => m.id === stop.of)!.name);
  const have = Math.floor(s.colonies[stop.world].materials[stop.of]);
  const n = refuelsFor(s, world);
  return <p className={n < ships ? 'problem' : 'skynews'}>{n < ships ? '' : '\u2713 '}Every ship fills its tanks at {worldOf(data, stop.world).name}, with {stop.tonnes} t. There are {have} t of {name}{n < ships ? `, enough for ${n === 0 ? 'none' : n}` : ''}.</p>;
}
