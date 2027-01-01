// Beside the map of the solar system: what each world is for, and how an explorer gets there.
import { useState } from 'react';
import { arrival, openRaces, unfinished, docksOn, explorersOn, isOpen, monthName, outbound, peopleOn, placeOf, stillNeeds, voyagePlan, wayOf, whyNot, worldOf, type GameState, type Place } from '../../sim';
import { data } from '../data';
import { After, Do, money } from '../parts';
import { howFar, isKnown, WorldPicture } from '../scene/SolarSystem';
import { FlagIcon } from '../scene/Vane';
import type { Play } from '../useGame';

/** The world that explorers leave from: the one that can have docks. */
export const PORT = data.worlds.find(w => data.cargo.some(c => c.docks && c.onlyTo.includes(w.id)))!.id;
export const skyIsOpen = () => isOpen(worldOf(data, PORT));
/** The first world that nobody has seen and nobody is flying to. */
export const nextGoal = (s: GameState): string => {
  const trips = data.solarSystem.places.filter(p => p.trip).sort((a, b) => a.trip!.months - b.trip!.months);
  return (trips.find(p => !isKnown(s, p) && !outbound(s).some(v => v.to === p.id)) ?? trips[0]).id;
};

const materialName = (id: string) => data.materials.find(m => m.id === id)!.name.toLowerCase();
const count = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

/** One sentence about the explorers of the port, for its card and for the map. */
export function explorersInWords(s: GameState): string {
  const ready = explorersOn(data, s, PORT).length;
  const docks = docksOn(data, s, PORT);
  if (docks.all === 0) return 'Explorers leave from a dock that has a crew and fuel. None is working now.';
  const dock = `${count(docks.all, 'dock', 'docks')}, ${docks.free === 0 ? 'none' : docks.free === docks.all && docks.all > 1 ? 'all' : docks.all === 1 ? 'and it is' : docks.free} free for an explorer`;
  return `${dock}. ${ready === 0 ? 'No explorer ship stands ready.' : `${count(ready, 'explorer ship stands', 'explorer ships stand')} ready.`}`;
}

export function SkyCard({ play, place, visit }: { play: Play; place: Place; visit: (id: string) => void }) {
  const s = play.game;
  const world = place.world ? worldOf(data, place.world) : null;
  const people = world ? peopleOn(s, world.id) : 0;
  return (
    <section className="card skycard" aria-live="polite">
      <header>
        <WorldPicture id={place.id} size={64} />
        <div><h2>{place.name}</h2><p className="role">{place.job}</p></div>
      </header>
      <p>{place.note}</p>
      <dl>
        <div><dt>Treasure</dt><dd>{place.treasure}</dd></div>
        <div><dt>Problem</dt><dd>{place.problem}</dd></div>
      </dl>
      <TheirDate s={s} place={place} />
      {place.trip && !(world && isOpen(world)) ? <Trip key={place.id} play={play} place={place} /> : (
        <div className="row">
          <button type="button" className="btn" onClick={() => visit(world?.id ?? 'earth')}>Go there</button>
          {world && <small>{people > 0 ? `${people} people live there.` : 'Nobody lives there yet.'}</small>}
        </div>
      )}
    </section>
  );
}

/** The other company wants to go there, or is there already. */
function TheirDate({ s, place }: { s: GameState; place: Place }) {
  const there = s.rival.places.includes(place.id) || (!!place.world && s.rival.places.includes(place.world));
  const race = unfinished(data, s).find(r => r.place === place.id || (!!place.world && r.place === place.world));
  if (!there && !race) return null;
  const open = race && openRaces(data, s).includes(race);
  return <p className="theirdate"><FlagIcon theirs size={22} />{there ? `${data.rival.short} is there.` : `${data.rival.short} wants to be there in ${monthName(data, arrival(data, s, race!))}${open || !race || s.rival.over[race.id].month === 0 ? '' : '. You were first'}.`}</p>;
}

function Trip({ play, place }: { play: Play; place: Place }) {
  const s = play.game;
  const { ways } = data.solarSystem;
  const [way, setWay] = useState(ways[0].id);
  const there = s.voyages.find(v => v.to === place.id);
  if (there) {
    const { home, part } = howFar(s, there);
    return (
      <div className="onway">
        <p><b>{home ? 'The explorers are flying home' : 'An explorer is on its way'}</b></p>
        <span className="bar tall" aria-hidden="true"><i style={{ width: `${Math.round(part * 100)}%` }} /></span>
        <p className="note">{home ? `They land on ${worldOf(data, there.from).name} in ${monthName(data, there.back!)}.` : `It arrives in ${monthName(data, there.arrives)}. ${there.risk} in 100 are lost on such a trip.`} {there.people > 0 ? `${there.people} people are on board.` : 'Only robots are on board.'}</p>
      </div>
    );
  }
  if (s.reached[place.id] !== undefined) return <p className="found">Your explorer arrived in {monthName(data, s.reached[place.id])}. The road is open.{place.world ? '' : ' Building a town there comes in a later part of the game.'}</p>;
  const plan = voyagePlan(data, s, PORT, place.id, way)!;
  const action = { do: 'voyage' as const, world: PORT, to: place.id, way };
  const store = s.colonies[PORT].materials;
  const problem = whyNot(data, s, action);
  return (
    <>
      <div className="pills" role="group" aria-label="Who flies?">
        {ways.map(w => <button key={w.id} type="button" className={w.id === way ? 'on' : ''} aria-pressed={w.id === way} onClick={() => setWay(w.id)}>{w.name}</button>)}
      </div>
      <p className="note">{wayOf(data, way)!.note}</p>
      <dl className="figures">
        {Object.entries(plan.uses).map(([id, n]) => <div key={id} className={store[id] < n ? 'short' : ''}><dt>{materialName(id)[0].toUpperCase() + materialName(id).slice(1)}</dt><dd>{n} t <small>you have {Math.floor(store[id])}</small></dd></div>)}
        <div><dt>Arrives after</dt><dd>{count(plan.months, 'month', 'months')}</dd></div>
        {plan.back !== null && <div><dt>Home again after</dt><dd>{plan.back - s.month} months</dd></div>}
        <div><dt>Lost</dt><dd>{plan.risk} in 100</dd></div>
        <div><dt>Science</dt><dd>+{plan.science}</dd></div>
      </dl>
      <Do play={play} action={action}>Send an explorer for {money(plan.millions)}</Do>
      {!problem && <After play={play} action={action} />}
    </>
  );
}

/** What the port can do now, under the card of a world that waits for an explorer. */
export function PortCard({ game: s, visit }: { game: GameState; visit: () => void }) {
  const world = worldOf(data, PORT);
  const empty = peopleOn(s, PORT) === 0;
  const seen = Object.keys(s.reached).filter(id => placeOf(data, id)).length;
  const all = data.solarSystem.places.filter(p => p.trip).length;
  const needs = world.opens ? stillNeeds(data, s, world.opens) : null;
  return (
    <section className="card portcard">
      <h2>{seen === all ? 'Every road is open' : `${seen} of ${all} new worlds reached`}</h2>
      <p>{needs ? `${world.name} needs ${needs} first.` : empty ? `Every road to new worlds begins on ${world.name}, and nobody lives there yet.` : explorersInWords(s)}</p>
      <button type="button" className="btn quiet" onClick={visit}>Go to {world.name}</button>
    </section>
  );
}
