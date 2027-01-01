// The tech tree. The player taps an idea, near or far, and the researchers work their way there.
import { useState, type CSSProperties } from 'react';
import { answersFor, answersForAll, met, midSentence, openIdeas, rivalOf, roadTo, rowsNow, sciencePerMonth, scienceSources, techOf, whenReady, whyNot, type Cargo, type GameState, type Project, type RocketPart, type Tech } from '../../sim';
import { data } from '../data';
import { Panel } from '../parts';
import { BuildingIcon } from '../scene/Building';
import { FindPicture } from '../scene/Finds';
import { ProjectPicture } from '../scene/Projects';
import type { Play } from '../useGame';

const FLASK = 'M5 1h6M6 1v5L2 14a1.5 1.5 0 0 0 1.3 2h9.4a1.5 1.5 0 0 0 1.3 -2L10 6V1M4 11h8';
/** A jar with something in it: an answer from the deep. */
export const Jar = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true"><path d="M3.500 5h9v8q0 2 -2 2h-5q-2 0 -2 -2z" fill="#bff3e2" stroke="#1f6f5a" strokeWidth={1.400} /><path d="M4 1.500h8v3H4z" fill="#1f6f5a" /><path d="M4.200 9.500h7.600v3.300q0 1.500 -1.500 1.500H5.700q-1.500 0 -1.500 -1.500z" fill="#2fb58c" /></svg>
);
export const Flask = ({ size = 16 }: { size?: number }) => (
  <svg className="flask" width={size} height={size} viewBox="0 0 16 17" aria-hidden="true"><path d={FLASK} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" /></svg>
);
const PART: Record<string, string> = {
  nose: 'M14 3c5 5 6 11 6 18H8c0 -7 1 -13 6 -18z',
  tank: 'M8 4h12v20H8zM8 11h12M8 17h12',
  engines: 'M9 4h10l2 10H7zM11 17v3M14 17v7M17 17v3',
  shield: 'M5 9a12 12 0 0 0 18 0v5a13 13 0 0 1 -18 0z',
  legs: 'M10 4h8v8h-8zM10 12l-5 11M18 12l5 11M3 24h5M20 24h5',
};
const HELP = 'M14 4a7 7 0 0 1 4 13v4h-8v-4a7 7 0 0 1 4 -13zM11 24h6';

const wants = (x: Cargo | RocketPart | Project, id: string) => x.needs.some(n => 'tech' in n && n.tech === id);
/** What an idea makes possible: a building, a rocket part, a big project, or none of them. */
export const unlocked = (id: string) => ({ building: data.cargo.find(c => wants(c, id)), part: data.rocketParts.find(p => wants(p, id)), great: data.projects.find(p => wants(p, id)) });

function IdeaIcon({ id, size }: { id: string; size: number }) {
  const { building, part, great } = unlocked(id);
  if (techOf(data, id).great) return size > 40 ? <FindPicture id={id} width={112} /> : <span className="icon jarred"><Jar size={24} /></span>;
  if (great) return size > 40 ? <ProjectPicture id={great.id} width={112} /> : <svg className="icon" width={size} height={size} viewBox="0 0 28 28" aria-hidden="true"><path d="M14 2l3.4 8 8.6.7 -6.6 5.6 2 8.5L14 20l-7.4 4.8 2 -8.5L2 10.7l8.6 -.7z" fill="currentColor" /></svg>;
  if (building) return <BuildingIcon kind={building.id} size={size} />;
  return <svg className="icon" width={size} height={size} viewBox="0 0 28 28" aria-hidden="true"><path d={part ? PART[part.slot] : HELP} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" /></svg>;
}

interface Placed { tech: Tech; column: number; lane: number }
/** Where every idea of a row stands. It follows from what comes before what, so new ideas find their own place. */
function layOut(row: string, s: GameState): { list: Placed[]; lanes: number } {
  const list = data.technology.filter(t => t.row === row && (!t.great || met(s, data.science.great.opens)));
  const depth = (t: Tech): number => (t.after.length ? 1 + Math.max(...t.after.map(a => depth(techOf(data, a)))) : 0);
  const columns = new Map<number, Tech[]>();
  for (const t of list) columns.set(depth(t), [...(columns.get(depth(t)) ?? []), t]);
  const lanes = Math.max(2, ...[...columns.values()].map(x => x.length));
  return { lanes, list: [...columns].flatMap(([column, techs]) => techs.map((tech, i) => ({ tech, column, lane: (lanes - techs.length) / 2 + i }))) };
}

const HIGH = 50; // one lane on a computer, in pixels
const STEP = 66; // one step down on a phone

/** The lines between ideas: from left to right on a computer, and from top to bottom on a phone. */
function Lines({ list, lanes, columns, colour }: { list: Placed[]; lanes: number; columns: number; colour: string }) {
  const pairs = list.flatMap(b => b.tech.after.flatMap(a => { const from = list.find(p => p.tech.id === a); return from ? [{ a: from, b }] : []; }));
  const across = pairs.map(({ a, b }) => {
    const [x1, y1, x2, y2] = [a.column * 100 + 84, (a.lane + 0.5) * HIGH, b.column * 100, (b.lane + 0.5) * HIGH];
    return `M${x1} ${y1}H${x2 - 8}V${y2}H${x2}`;
  });
  const down = pairs.map(({ a, b }) => {
    const [x1, y1, x2, y2] = [(a.lane + 0.5) * 100, a.column * STEP + 52, (b.lane + 0.5) * 100, b.column * STEP];
    return `M${x1} ${y1}V${y2 - 7}H${x2}V${y2}`;
  });
  return (
    <>
      <svg className="lines wide-lines" viewBox={`0 0 ${columns * 100} ${lanes * HIGH}`} preserveAspectRatio="none" aria-hidden="true">{across.map(d => <path key={d} d={d} stroke={colour} />)}</svg>
      <svg className="lines tall-lines" viewBox={`0 0 ${lanes * 100} ${columns * STEP}`} preserveAspectRatio="none" aria-hidden="true">{down.map(d => <path key={d} d={d} stroke={colour} />)}</svg>
    </>
  );
}

const about = (months: number) => (months === 1 ? 'next month' : `in about ${months} months`);
const names = (ids: string[]) => ids.map((id, i) => (i ? midSentence(data, techOf(data, id).name) : techOf(data, id).name)).join(', ');

export function Research({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const [chosen, setChosen] = useState<string | null>(null);
  const [through, setThrough] = useState<string[]>([]);
  const [row, setRow] = useState(techOf(data, s.tech.plan[0] ?? data.technology[0].id).row);
  const rows = rowsNow(data, s).map(r => ({ ...r, ...layOut(r.id, s) })).filter(r => r.list.length > 0);
  const columns = 1 + Math.max(...rows.flatMap(r => r.list.map(p => p.column)));
  const look = (id: string) => {
    setChosen(id === chosen ? null : id);
    setThrough([]);
  };
  const sources = scienceSources(data, s);
  const [where, setWhere] = useState(false);
  const ready = openIdeas(data, s).map(t => t.id);
  return (
    <Panel wide title="Research" onClose={close} note={<><b className="pot"><Flask />{Math.floor(s.science.points)} science</b>{(s.science.answers > 0 || s.tech.plan.some(id => techOf(data, id).answers)) && <> and <b className="pot"><Jar />{Math.floor(s.science.answers)} answers</b></>}, +{Math.round(10 * sciencePerMonth(data, s)) / 10} a month. {where ? `${sources.map(x => `${x.words}: ${x.points < 0 ? '\u2212' : ''}${Math.abs(x.points)}`).join('. ')}. Labs, telescopes, rover trips and new rocket parts bring more.` : <button type="button" className="link" onClick={() => setWhere(true)}>Where from?</button>}</>}>
      <nav className="branches" aria-label="Rows of the tree">
        {rows.map(r => <button key={r.id} type="button" className={r.id === row ? 'on' : ''} aria-pressed={r.id === row} style={{ '--row': r.colour } as CSSProperties} onClick={() => { setRow(r.id); setChosen(null); }}>{r.name}</button>)}
      </nav>
      <div className="tree">
        {rows.map(r => (
          <section key={r.id} className={r.id === row ? 'branch on' : 'branch'} style={{ '--row': r.colour, '--lanes': r.lanes, '--columns': columns } as CSSProperties}>
            <h3>{r.name}</h3>
            <div className="ideas">
              <Lines list={r.list} lanes={r.lanes} columns={columns} colour={r.colour} />
              {r.list.map(p => <Idea key={p.tech.id} game={s} at={p} ready={ready.includes(p.tech.id)} on={chosen === p.tech.id} way={chosen ? roadTo(data, s, chosen, through)?.steps ?? [] : []} choose={() => look(p.tech.id)} />)}
              {r.list.filter((p, i) => p.tech.fork && r.list[i - 1]?.tech.fork === p.tech.fork).map(p => <i key={p.tech.id} className="or" style={{ '--c': p.column, '--l': p.lane } as CSSProperties}>or</i>)}
            </div>
          </section>
        ))}
      </div>
      <footer className="study">{chosen ? <Chosen play={play} tech={techOf(data, chosen)} through={through} setThrough={setThrough} done={() => setChosen(null)} /> : <Working game={s} />}</footer>
    </Panel>
  );
}

function Idea({ game: s, at: { tech: t, column, lane }, ready, on, way, choose }: { game: GameState; at: Placed; /** nothing is missing for it */ ready: boolean; on: boolean; way: string[]; choose: () => void }) {
  const done = s.tech.done.includes(t.id);
  const turn = s.tech.plan.indexOf(t.id);
  const lost = !!rivalOf(data, s, t);
  const { building, part, great } = unlocked(t.id);
  const answers = answersFor(data, s, t);
  const state = done ? 'known' : lost ? 'closed' : turn === 0 ? 'current' : turn > 0 ? 'planned' : ready ? 'ready' : '';
  const said = done ? 'finished' : lost ? 'closed' : turn === 0 ? 'your researchers work on it now' : turn > 0 ? 'planned' : `${t.science} science${answers ? ` and ${answers} answers` : ''}`;
  return (
    <button type="button" className={`idea ${state} ${t.great ? 'gives-find' : great ? 'gives-great' : building ? 'gives-building' : part ? 'gives-part' : ''} ${on ? 'picked' : ''} ${way.includes(t.id) ? 'way' : ''}`} style={{ '--c': column, '--l': lane } as CSSProperties} aria-pressed={on} aria-label={`${t.name}, ${said}`} onClick={choose}>
      {turn === 0 && <i className="fill" style={{ width: `${Math.min(100, (100 * s.science.points) / t.science)}%` }} />}
      <IdeaIcon id={t.id} size={30} />
      <b>{t.name}</b>
      <small className={answers && !done && !lost && turn <= 0 ? 'two' : undefined}>{done ? '\u2713' : lost ? '\u00d7' : turn > 0 ? <u>{turn + 1}</u> : <><span><Flask size={11} />{t.science}</span>{answers > 0 && <span><Jar size={11} />{answers}</span>}</>}</small>
    </button>
  );
}

/** What the researchers do now, while nothing is chosen. */
function Working({ game: s }: { game: GameState }) {
  const [now, ...later] = whenReady(data, s);
  if (!now) return <p><b>Your researchers have no goal.</b> Tap an idea, even one far away. They work their way there by themselves.</p>;
  const t = techOf(data, now.id);
  return (
    <p>
      <b>Now: {t.name.toLowerCase()}</b>, {Math.floor(Math.min(s.science.points, t.science))} of {t.science} science, ready {about(now.months)}.{' '}
      {later.length > 0 ? `Then: ${later.map(x => `${midSentence(data, techOf(data, x.id).name)} (${about(x.months)})`).join(', ')}.` : 'After that they need a new goal.'} Tap any idea to change the plan.
    </p>
  );
}

/** What a great discovery changes. */
export const BeforeAndNow = ({ tech: t, done }: { tech: Tech; done: boolean }) => (
  <dl className="changes"><div><dt>{done ? 'Before' : 'Now'}</dt><dd>{t.great!.before}</dd></div><div className="new"><dt>{done ? 'Now' : 'Then'}</dt><dd>{t.great!.now}</dd></div></dl>
);

function Chosen({ play, tech: t, through, setThrough, done }: { play: Play; tech: Tech; through: string[]; setThrough: (x: string[]) => void; done: () => void }) {
  const s = play.game;
  const { building, part, great } = unlocked(t.id);
  const kind = t.great ? 'Great discovery' : great ? 'Big project' : building ? 'New building' : part ? 'New rocket part' : 'Help';
  const finished = s.tech.done.includes(t.id);
  const lost = rivalOf(data, s, t);
  const way = roadTo(data, s, t.id, through);
  const problem = whyNot(data, s, { do: 'research', tech: t.id, through });
  const after = s.tech.plan.length > 0 && !whyNot(data, s, { do: 'research', tech: t.id, through, then: true });
  const sum = way ? way.steps.reduce((n, id) => n + techOf(data, id).science, 0) : 0;
  const jars = way ? answersForAll(data, s, way.steps) : 0;
  const months = Math.max(1, Math.ceil((sum - s.science.points) / sciencePerMonth(data, s)));
  const other = t.fork && data.technology.find(x => x !== t && x.fork === t.fork);
  const asked = way?.forks[0];
  const uses = great ? Object.entries(great.uses ?? {}).map(([id, n]) => ` and ${n} t of ${data.materials.find(m => m.id === id)!.name.toLowerCase()}`).join('') : '';
  const act = (then: boolean) => {
    play.act({ do: 'research', tech: t.id, ...(through.length ? { through } : {}), ...(then ? { then } : {}) });
    done();
  };
  return (
    <>
      <IdeaIcon id={t.id} size={64} />
      <div>
        <h3>{t.name} <small>{kind}</small></h3>
        <p>{t.note}{great && ` It takes ${great.months} months, for $${great.millionsEachMonth}M${uses} a month.`}</p>
        {t.great && <BeforeAndNow tech={t} done={finished} />}
        {finished ? <p className="fine">Finished.</p> : lost ? <p className="note">Closed, because you chose {midSentence(data, lost.name)}.</p> : (
          <p className="note">
            {way && way.steps.length > 1 ? `First: ${names(way.steps.slice(0, -1))}. ` : ''}{sum} science{jars > 0 ? ` and ${jars} answers` : ''}{way && way.steps.length > 1 ? ' in all' : ''}, ready {about(months)}.
            {other && <b className="problem"> It closes {midSentence(data, other.name)} for ever.</b>}
          </p>
        )}
      </div>
      {!finished && !lost && (
        <div className="do">
          {asked ? (
            <div className="fork">
              <b>On the way, which one?</b>
              {[asked.chosen, asked.other].sort((a, b) => (a.id < b.id ? -1 : 1)).map(x => <button key={x.id} type="button" className="btn quiet" title={x.note} onClick={() => setThrough([...through, x.id])}>{x.name}</button>)}
            </div>
          ) : (
            <div className="fork">
              <button type="button" className="btn" disabled={!!problem} onClick={() => act(false)}>Make it the goal</button>
              {after && <button type="button" className="btn quiet" onClick={() => act(true)}>After the others</button>}
            </div>
          )}
          {problem && !asked && <small>{problem}</small>}
        </div>
      )}
    </>
  );
}
