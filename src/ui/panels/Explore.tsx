// Sending rovers out to explore the land around a town.
import { useState } from 'react';
import { atHome, canHaveTowns, findOf, landformOf, onOrIn, rulesFor, townName, townSpot, landMap, tripMonths, tripRisk, vehicles, whyNot, type GameState, type World } from '../../sim';
import { data } from '../data';
import { Do, Panel } from '../parts';
import { FindMark, LandMap } from '../scene/Land';
import { Rover } from '../scene/moving';
import type { Play } from '../useGame';
import { BeginTown } from './Towns';

const RoverPicture = ({ size = 52 }: { size?: number }) => <svg width={size} height={size * 0.7} viewBox="-20 -28 42 34" aria-hidden="true"><Rover /></svg>;
const known = (s: GameState, id: string) => s.colonies[id].land.filter(x => x.seen).length - 1;

export function ExploreCard({ game: s, world, open }: { game: GameState; world: World; open: () => void }) {
  const c = s.colonies[world.id];
  if (c.land.length === 0 || c.people === 0) return null;
  const all = vehicles(data, c).length;
  const home = atHome(data, c).length;
  const done = c.land.every(x => x.seen);
  return (
    <button type="button" className="card feeling" onClick={open} aria-label={`Explore the land around the town ${onOrIn(world)}`}>
      <RoverPicture />
      <span>
        <b>{done ? 'The whole map is known' : all === 0 ? 'Nobody knows what is out there' : home > 0 && !c.roaming && !s.hold ? `${home} ${home === 1 ? 'rover is' : 'rovers are'} waiting` : `${c.trips.length} ${c.trips.length === 1 ? 'team is' : 'teams are'} out`}</b>
        <small>{all === 0 && !done ? 'Bring a rover on your next ship. ' : `${known(s, world.id)} of ${c.land.length - 1} places known. `}<u>{canHaveTowns(data, s, world.id) ? 'Explore, or begin a town' : 'Explore'}</u></small>
      </span>
    </button>
  );
}

export function Explore({ play, world, visit, close }: { play: Play; world: World; visit: (id: string) => void; close: () => void }) {
  const s = play.game;
  const c = s.colonies[world.id];
  const [spot, setSpot] = useState<number | null>(null);
  const { teamPeople } = rulesFor(data, s, world.id).settings.exploring;
  const all = vehicles(data, c);
  const free = atHome(data, c);
  const found = c.land.filter(x => x.seen && x.find).map(x => findOf(data, x.find!));
  const place = spot === null ? null : c.land[spot];
  const form = place && landformOf(data, place.form);
  const risk = spot !== null && place && !place.seen ? tripRisk(data, s, world.id, spot) : 0;
  const rover = free[0] ?? all[0];
  const settling = canHaveTowns(data, s, world.id);
  const home = townSpot(landMap(data, world.id));
  const town = spot === null ? undefined : spot === home ? { id: world.id, name: townName(world) } : s.towns.find(t => t.of === world.id && t.spot === spot);
  return (
    <Panel title={world.town ? `Around ${townName(world)}` : `Around the town ${onOrIn(world)}`} note={known(s, world.id) < c.land.length - 1 ? `${known(s, world.id)} of ${c.land.length - 1} places are known. White places are not.` : `All ${c.land.length - 1} places are known.`} onClose={close} wide>
      <div className="outside">
        <LandMap game={s} world={world} chosen={spot} choose={setSpot} />
        <div className="side">
          {town && form ? (
            <section className="goal">
              <h3>{town.name}</h3>
              <p>{s.colonies[town.id].people} people. {form.name}.</p>
              <button type="button" className="btn quiet" onClick={() => visit(town.id)}>Go there</button>
            </section>
          ) : place && form ? (
            <section className="goal">
              <h3>{place.seen && place.find ? findOf(data, place.find).name : form.name}</h3>
              {place.seen ? <><p>{form.name}. Your team has been here.</p>{settling && <BeginTown key={spot} play={play} home={world} spot={spot!} done={visit} />}</> : (
                <>
                  <p>{form.note}</p>
                  <p className="numbers"><b>{tripMonths(data, world.id, spot!)} months</b> there and back<br /><b className={risk >= 20 ? 'no' : ''}>{risk} times in 100</b> the team gets into trouble</p>
                  {rover ? <Do play={play} action={{ do: 'explore', world: world.id, machine: rover.id, spot: spot! }} then={() => setSpot(null)}>{teamPeople ? `Send ${teamPeople} people` : 'Send the rover'}</Do> : <p className="note">You need a rover. It fits on almost any ship to {world.name}.</p>}
                </>
              )}
            </section>
          ) : <p>{all.length === 0 ? `You need a rover to explore. Pack one the next time a ship goes to ${world.name}.` : settling ? 'Choose a place you know to begin a town there, or a place with a dashed edge to send a team.' : 'Choose a place with a dashed edge. A team can only go to places beside land that you know.'}</p>}
          {all.length > 0 && (
            <section>
              <h3>Your rovers</h3>
              <ul className="rovers">
                {all.map(m => {
                  const trip = c.trips.find(t => t.machine === m.id);
                  return <li key={m.id}><RoverPicture size={44} /><span>{m.repair ? 'Broken' : trip ? `${landformOf(data, c.land[trip.spot].form).name}, home in ${Math.max(1, trip.back - s.month)} ${trip.back - s.month <= 1 ? 'month' : 'months'}` : 'At home'}</span></li>;
                })}
              </ul>
              <p className="note">{teamPeople ? `The ${teamPeople} people on a team can not work in town while they are out.` : 'They drive alone, so everybody stays at work and nobody can be hurt.'}</p>
              <button type="button" className={c.roaming ? 'btn quiet on' : 'btn quiet'} aria-pressed={c.roaming} disabled={!!whyNot(data, s, { do: 'roam', world: world.id, on: !c.roaming })} onClick={() => play.act({ do: 'roam', world: world.id, on: !c.roaming })}>{c.roaming ? 'Stop choosing by yourselves' : 'Let the teams choose'}</button>
              <p className="note">{c.roaming ? 'They always take the safest place next.' : 'Then they leave by themselves, always to the safest place.'}</p>
            </section>
          )}
          {found.length > 0 && (
            <section>
              <h3>What you found</h3>
              <ul className="found">{found.map((f, i) => <li key={i}><FindMark find={f.id} size={28} /> {f.name}</li>)}</ul>
            </section>
          )}
        </div>
      </div>
    </Panel>
  );
}
