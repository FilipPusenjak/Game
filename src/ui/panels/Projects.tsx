// The card beside the map for big projects: what one costs and brings, how far it is, and what is finished.
import { isFinished, monthsBuilt, projectsOn, rulesFor, whyNot, whyStill, type GameState, type Project, type World } from '../../sim';
import { data } from '../data';
import { After, money } from '../parts';
import { ProjectPicture } from '../scene/Projects';
import type { Play } from '../useGame';
import { MakeList } from './Base';

/** What a month of work takes, in plain words. */
const eachMonth = (p: Project) => [money(p.millionsEachMonth), ...Object.entries(p.uses ?? {}).map(([id, n]) => `${n} t of ${data.materials.find(m => m.id === id)!.name.toLowerCase()}`)].join(' and ');

export function ProjectCard({ play, world }: { play: Play; world: World }) {
  const s = play.game;
  const list = projectsOn(data, s, world.id);
  if (list.length === 0) return null;
  const open = list.filter(p => !isFinished(s, p)).sort((a, b) => Number(b.id === s.projects.now) - Number(a.id === s.projects.now));
  const done = list.filter(p => isFinished(s, p));
  const rules = rulesFor(data, s, world.id);
  return (
    <section className="card great-card">
      <h2>{list.length === 1 ? 'A big project' : 'Big projects'}</h2>
      {open.map(p => <Open key={p.id} play={play} project={p} />)}
      {done.map(p => (
        <details key={p.id}>
          <summary><ProjectPicture id={p.id} width={64} /><span><b>{p.name}</b><small>{p.builds ? 'Finished. Tap to print a building' : 'Finished'}</small></span></summary>
          <ul className="gives">{p.says.map(x => <li key={x}>{x}</li>)}</ul>
          {p.builds && <MakeList play={play} world={world} rules={rules} material={p.builds} />}
        </details>
      ))}
    </section>
  );
}

function Open({ play, project: p }: { play: Play; project: Project }) {
  const s = play.game;
  const built = monthsBuilt(s, p.id);
  const now = s.projects.now === p.id;
  const still = now ? whyStill(data, s) : null;
  const left = p.months - built;
  const other = s.projects.now && !now ? data.projects.find(x => x.id === s.projects.now)! : null;
  const people = s.colonies[p.world].people;
  return (
    <article className="great-one">
      <ProjectPicture id={p.id} width={150} />
      <h3>{p.name}</h3>
      {built === 0 && <p>{p.note}</p>}
      <ul className="gives">{p.says.map(x => <li key={x}>{x}</li>)}</ul>
      {built > 0 && <span className="bar tall" role="img" aria-label={`${built} of ${p.months} months done`}><i style={{ width: `${(100 * built) / p.months}%` }} /></span>}
      <p className={still ? 'problem' : 'note'}>
        {still ? `The work stands still. ${still}` : `${built > 0 ? `${left} more ${left === 1 ? 'month' : 'months'}` : `${p.months} months`} of work, ${eachMonth(p)} a month: ${money(left * p.millionsEachMonth)} in all.`}
        {built === 0 && people < p.people ? ` It needs ${p.people} people who live here. There are ${people}.` : ''}
      </p>
      {now ? (
        <button type="button" className="btn quiet" onClick={() => play.act({ do: 'project', project: null })}>Let the work rest</button>
      ) : (
        <button type="button" className="btn" disabled={!!whyNot(data, s, { do: 'project', project: p.id })} onClick={() => play.act({ do: 'project', project: p.id })}>{built > 0 ? 'Go on building' : 'Begin'}</button>
      )}
      {!now && <After play={play} action={{ do: 'project', project: p.id }} />}
      {other && <small className="note">{other.name} rests meanwhile. Only one is built at a time.</small>}
    </article>
  );
}

/** Finished projects that are ships of their own and can be chosen on the loading screen. */
export const ownShips = (s: GameState) => data.projects.filter(p => p.ship && isFinished(s, p));
