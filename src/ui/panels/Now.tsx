// "What now?": the big goal, and at most three things that wait for the player, each with a button.
import { useMemo, useRef, useState } from 'react';
import { bigGoal, needsYou, townName, worldOf, type GameState, type Need, type News } from '../../sim';
import { data } from '../data';
import type { Play } from '../useGame';
import { CrisisStrip } from './Crisis';
import { RaceStrip } from './Rival';
import { SilenceStrip } from './Silence';

const MOST = 3;
/** Something the player put off comes back after this many months. */
const LATER = 12;
const VERB: Record<Need['where'], string> = { company: 'Look', crew: 'Choose', missions: 'Choose', special: 'Look', world: 'Show', load: 'Load', research: 'Choose', town: 'Look', towns: 'Look', sky: 'Choose', unpack: 'Unpack', explore: 'Look', rival: 'Look', crisis: 'Prepare', market: 'Sell', trade: 'Look', tours: 'Look', shop: 'Look', silence: 'Look', settlers: 'Look' };

/** A decision that the player wanted to think about. */
export interface Waiting { title: string; verb: string; act: () => void }

export function Now({ play, go, first, race, crisis, silence }: { /** opens the fleet */ silence: () => void; play: Play; go: (n: Need) => void; first: Waiting | null; /** opens the screen of the other company */ race: () => void; crisis: () => void }) {
  const s = play.game;
  const list = useMemo(() => needsYou(data, s), [s]);
  // While time runs, the list stands still, so that nothing jumps about.
  const kept = useRef(list);
  if (!play.running) kept.current = list;
  const [later, setLater] = useState<Record<string, number>>({});
  const [all, setAll] = useState(false);
  const due = together(kept.current.filter(n => n.urgent || (later[n.id] ?? 0) <= s.month));
  const shown = all ? due : due.slice(0, first ? MOST - 1 : MOST);
  const more = due.length - shown.length;
  if (s.outcome) return null;
  return (
    <section className={`card whatnow ${play.running ? 'asleep' : ''}`} aria-label="What now?" inert={play.running}>
      <Goal game={s} />
      {s.silence ? <SilenceStrip game={s} open={silence} /> : <><CrisisStrip game={s} open={crisis} /><RaceStrip game={s} open={race} /></>}
      {!play.running && <Stopped why={play.why} known={kept.current} />}
      <h2>What now?</h2>
      {shown.length === 0 && !first ? <p>Nothing needs you. Press Go on.</p> : (
        <ul>
          {first && <li className="urgent"><div><b>{first.title}</b></div><button type="button" className="btn small" onClick={first.act}>{first.verb}</button></li>}
          {shown.map(([n, ...same]) => {
            const title = same.length > 0 ? `${n.about} in ${same.length + 1} towns` : n.title;
            return (
              <li key={n.id} className={n.urgent ? 'urgent' : ''}>
                <details open={n.urgent}>
                  <summary>{title}</summary>
                  {same.length === 0 ? <p>{n.text}</p> : [n, ...same].map(x => <button key={x.id} type="button" className="link" title={x.text} onClick={() => go(x)}>{townName(worldOf(data, x.world ?? data.worlds[0].id))}</button>)}
                  {!n.urgent && <button type="button" className="link" onClick={() => setLater({ ...later, ...Object.fromEntries([n, ...same].map(x => [x.id, s.month + LATER])) })}>Not now</button>}
                </details>
                <button type="button" className={n.urgent ? 'btn small' : 'btn quiet small'} aria-label={`${VERB[n.where]}: ${title}`} onClick={() => go(n)}>{VERB[n.where]}</button>
              </li>
            );
          })}
        </ul>
      )}
      {more > 0 ? <button type="button" className="link" onClick={() => setAll(true)}>{more} more</button> : all && due.length > MOST && <button type="button" className="link" onClick={() => setAll(false)}>Show fewer</button>}
    </section>
  );
}

/** Several towns with the same trouble share one line. */
function together(list: Need[]): Need[][] {
  const lines: Need[][] = [];
  for (const n of list) {
    const line = n.about && lines.find(l => l[0].about === n.about && l[0].urgent === n.urgent);
    if (line) line.push(n);
    else lines.push([n]);
  }
  return lines;
}

/** What the company is working towards. */
function Goal({ game: s }: { game: GameState }) {
  const goal = bigGoal(data, s);
  if (!goal) return null;
  return (
    <div className="biggoal">
      <p><b>{goal.title}</b> {goal.of > 1 && <span>{goal.now} of {goal.of}</span>}</p>
      <span className="bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (100 * goal.now) / goal.of)}%` }} /></span>
    </div>
  );
}

/** Why the clock stands still, unless the list below says it already. */
function Stopped({ why, known }: { why: News[]; known: Need[] }) {
  const titles = why.map(n => n.title).filter(t => !known.some(k => k.title === t));
  return titles.length > 0 ? <p className="why">Time stopped: {[...new Set(titles)].slice(0, 2).join('. ')}.</p> : null;
}
