// People with a name: who wants to join, who does what, and who is waiting.
import { crewAt, flawOf, holderOf, jobOf, levelAt, monthName, onOrIn, placesOn, worldOf, type CrewJob, type GameState, type Person } from '../../sim';
import { data } from '../data';
import { Do, More, Panel } from '../parts';
import { Face } from '../scene/Face';
import type { Play } from '../useGame';

/** "Great at mending", best first. */
export function talents(p: Person): string[] {
  return Object.entries(p.skills).filter(([, level]) => level > 0).sort((a, b) => b[1] - a[1]).map(([job, level]) => `${level > 1 ? 'Great' : 'Fair'} at ${jobOf(data, job).skill}`);
}

export function Crew({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const world = data.worlds[0];
  const flying = s.crew.filter(p => p.flying);
  const places = [null, ...new Set(data.crew.jobs.map(j => j.on).filter((x): x is string => x !== null))];
  return (
    <Panel wide title="Crew" note="★★ is great at a job, ★ is fair. People learn a job in three years." onClose={close}>
      {s.applicants.length > 0 && !s.silence && (
        <>
          <h3>They want to join. Choose one.</h3>
          <div className="jobs">
            {s.applicants.map(p => (
              <article key={p.id} className="job person">
                <Who p={p} />
                <Do play={play} action={{ do: 'hire', person: p.id }}>Hire {p.name.split(' ')[0]}</Do>
              </article>
            ))}
          </div>
        </>
      )}
      {places.map(place => {
        const here = place === null ? crewAt(s, null) : placesOn(s, place).flatMap(id => crewAt(s, id));
        const name = place === null ? 'On Earth' : `On ${data.worlds.find(w => w.id === place)!.name}`;
        const spare = here.filter(p => !p.job);
        return (
          <section key={name}>
            <h3>{name}</h3>
            {here.length === 0 ? <p className="note">{place === null ? 'Nobody with a name works for you yet.' : `None of your crew live there yet. Send them with a ship when a window opens.`}</p> : (
              <>
                <div className="posts">{data.crew.jobs.filter(j => j.on === place).map(j => <Post key={j.id} play={play} job={j} here={here} />)}</div>
                {spare.length > 0 && <More label={`${spare.length} without a job here`}><ul className="spare">{spare.map(p => <li key={p.id}><Face look={p.look} size={40} /><span><b>{p.name}</b><small>{talents(p).join(', ')}. {flawOf(data, p.flaw).name}</small></span></li>)}</ul></More>}
              </>
            )}
          </section>
        );
      })}
      {flying.length > 0 && <p className="flying">{flying.map(p => <Face key={p.id} look={p.look} size={40} />)} On the way to {world.name}: {flying.map(p => p.name).join(', ')}</p>}
      {s.rival.hired.length > 0 && (
        <section>
          <h3>They work for {data.rival.short} now</h3>
          <ul className="fallen">{s.rival.hired.map(p => <li key={p.id}><Face look={p.look} size={44} /><span><b>{p.name}</b><small>Since {monthName(data, p.since)}. They may want to come back one day.</small></span></li>)}</ul>
        </section>
      )}
      {s.fallen.length > 0 && (
        <section>
          <h3>In memory</h3>
          <ul className="fallen">{s.fallen.map(f => <li key={f.name + f.month}><Face look={f.look} size={44} dead /><span><b>{f.name}</b><small>{monthName(data, f.month)}. {f.how}</small></span></li>)}</ul>
        </section>
      )}
    </Panel>
  );
}

function Who({ p }: { p: Person }) {
  const flaw = flawOf(data, p.flaw);
  return (
    <>
      <header><Face look={p.look} size={76} /><h4>{p.name}</h4></header>
      <ul className="perks">
        {talents(p).map(t => <li key={t}>{t}</li>)}
        <li className="bad"><b>{flaw.name}.</b> {flaw.note}</li>
      </ul>
    </>
  );
}

const effect = (level: number) => (level > 1 ? 'Full effect' : level === 1 ? 'Half the effect' : 'No effect yet');

function Post({ play, job, here }: { play: Play; job: CrewJob; here: Person[] }) {
  const s = play.game;
  const who = holderOf(s, job.id);
  const others = here.filter(p => p !== who).sort((a, b) => levelAt(b, job.id) - levelAt(a, job.id));
  return (
    <article className="post">
      <div className="posttop">
        {who ? <Face look={who.look} size={58} /> : <span className="nobody">?</span>}
        <div>
          <h4>{job.name}</h4>
          <p>{who ? <><b>{who.name}</b>{who.where !== null && s.towns.length > 0 && worldOf(data, who.where).peopleLiveHere && <> {onOrIn(worldOf(data, who.where))}</>}<br /><span className={levelAt(who, job.id) ? 'fine' : 'late'}>{effect(levelAt(who, job.id))}</span></> : 'Nobody'}</p>
        </div>
      </div>
      <p title={who ? `${flawOf(data, who.flaw).name}: ${flawOf(data, who.flaw).note}` : undefined}>{job.note}</p>
      {others.length > 0 && (
        <div className="pick" role="group" aria-label={`Give the job of ${job.name.toLowerCase()} to`}>
          {others.map(p => (
            <button key={p.id} type="button" disabled={!!s.outcome} title={`${p.name}. ${talents(p).join('. ')}${busy(s, p)}`} aria-label={`${p.name}, ${effect(levelAt(p, job.id)).toLowerCase()}`} onClick={() => play.act({ do: 'assign', person: p.id, job: job.id })}>
              <Face look={p.look} size={34} />
              <span>{p.name.split(' ')[0]}{levelAt(p, job.id) > 0 ? (levelAt(p, job.id) > 1 ? ' ★★' : ' ★') : ''}</span>
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
const busy = (s: GameState, p: Person) => (p.job ? `. Now ${s.crew.includes(p) ? jobOf(data, p.job).name.toLowerCase() : ''}` : '');
