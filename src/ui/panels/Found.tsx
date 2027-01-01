// The day of a great discovery: what it is, how the game was before, and how it is now.
import { discoveries, monthName, type GameState, type Tech } from '../../sim';
import { data } from '../data';
import { FindPicture } from '../scene/Finds';
import { Confetti } from '../scene/moving';
import { BeforeAndNow, unlocked } from './Research';

export function Found({ game: s, tech, research, close }: { game: GameState; tech: Tech; research: () => void; close: () => void }) {
  const all = discoveries(data, s);
  const { building } = unlocked(tech.id);
  return (
    <section className="card decision end won found" role="dialog" aria-label={`A great discovery: ${tech.name}`}>
      <div className="scenery"><FindPicture id={tech.id} width={250} /><Confetti /></div>
      <h2>{tech.name}</h2>
      <p className="note">A great discovery, {monthName(data, s.month)}. Number {Object.keys(s.science.found).length} of {all.length}</p>
      <p>{tech.note}</p>
      <BeforeAndNow tech={tech} done />
      {building && <p className="note">{building.name}: it comes on a ship, like every building.</p>}
      <div className="row stay">
        <button type="button" className="btn" onClick={close} autoFocus>Wonderful</button>
        <button type="button" className="btn quiet" onClick={research}>What next?</button>
      </div>
    </section>
  );
}
