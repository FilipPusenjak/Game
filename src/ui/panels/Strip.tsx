// Three small doors beside the map of a town: how people feel, who looks after it, and the rovers.
import type { ReactNode } from 'react';
import { atHome, levelOf, moodReasons, moodTarget, ofTown, onOrIn, rulesFor, vehicles, worldOf, type GameState, type Plan, type World } from '../../sim';
import { data } from '../data';
import { Face } from '../scene/Face';
import { RoverPicture } from './Explore';
import { firstName, NoFace } from './Mayor';
import { MoodFace } from './Town';

function Tile({ picture, name, words, label, open }: { picture: ReactNode; name: string; words: string; label: string; open: () => void }) {
  return (
    <button type="button" onClick={open} aria-label={label}>
      <span className="pic">{picture}</span>
      <b>{name}</b>
      <small>{words}</small>
    </button>
  );
}

export function Strip({ game: s, world, plan, town, mayor, explore }: { game: GameState; world: World; plan: Plan; town: () => void; mayor: () => void; explore: () => void }) {
  const c = s.colonies[world.id];
  if (c.people === 0) return null;
  const rules = rulesFor(data, s, world.id);
  const level = levelOf(data, c);
  const target = moodTarget(moodReasons(rules, worldOf(rules, world.id), c, s.month, plan));
  const going = target - c.mood >= 2 ? ', going up' : c.mood - target >= 2 ? ', going down' : '';
  const m = s.mayors[world.id];
  const all = vehicles(data, c).length;
  const home = s.hold || c.roaming ? 0 : atHome(data, c).length;
  const known = c.land.filter(x => x.seen).length - 1;
  const places = c.land.length - 1;
  return (
    <nav className="card strip" aria-label={`Life ${onOrIn(world)}`}>
      <Tile picture={<MoodFace level={level.id} size={44} />} name={level.name[0].toUpperCase() + level.name.slice(1)} words={`Mood ${Math.round(c.mood)}${going}`} label={`People ${onOrIn(world)} are ${level.name}. Open the town rules`} open={town} />
      {s.passed.length > 0 && <Tile picture={m ? <Face look={m.look} size={44} /> : <NoFace size={44} />} name={m ? firstName(m) : 'No mayor'} words={m ? 'Mayor' : 'Choose one'} label={m ? `${m.name} is mayor ${ofTown(world)}` : 'Choose a mayor for this town'} open={mayor} />}
      {places > 0 && <Tile picture={<RoverPicture size={50} />} name={known >= places ? 'All explored' : all === 0 ? 'No rover' : home > 0 ? `${home} ${home === 1 ? 'rover' : 'rovers'} free` : `${c.trips.length} ${c.trips.length === 1 ? 'team' : 'teams'} out`} words={`${known} of ${places} places`} label={`Explore the land around the town ${onOrIn(world)}`} open={explore} />}
    </nav>
  );
}
