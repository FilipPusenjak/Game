// A great crisis: the line under the big goal, the screen where the player gets ready, and the card when it is over.
import { useMemo } from 'react';
import {
  couldLead, crisisAhead, crisisHere, crisisOf, harmAt, harmWords, hitAt, hungryWords, leaderPoints, lostWindows, measuresNow, monthName, pointsOf, priceOf, progress, readiness, shortMonth, whyNot,
  type Crisis as Kind, type CrisisOver, type GameState, type Harm, type Measure, type Result,
} from '../../sim';
import { data } from '../data';
import { After, Do, money, More, Panel } from '../parts';
import { Face } from '../scene/Face';
import { Picture } from '../scene/Picture';
import type { Play } from '../useGame';

const months = (n: number) => `${n} ${n === 1 ? 'month' : 'months'}`;

const Dot = ({ kind }: { kind: Kind }) => <i className="crisisdot" style={{ borderColor: kind.colour }} aria-hidden="true"><Picture art={kind.art} /></i>;
function Ready({ percent, tall }: { percent: number; tall?: boolean }) {
  return <span className={`bar ready ${tall ? 'tall' : ''} ${percent < data.crises.badBelow ? 'low' : percent >= data.crises.wellFrom ? 'high' : ''}`} role="img" aria-label={`${percent}% ready`}><i style={{ width: `${percent}%` }} /></span>;
}

/** One line in "What now?": what is coming and how ready you are, or how long it still lasts. */
export function CrisisStrip({ game: s, open }: { game: GameState; open: () => void }) {
  if (!s.crisis) return null;
  const kind = crisisOf(data, s.crisis.id);
  const here = crisisHere(s);
  const ready = readiness(data, s);
  const left = (here ? here.ends! : s.crisis.strikes) - s.month;
  return (
    <button type="button" className={`crisisstrip ${here ? 'here' : ''}`} onClick={open}>
      <Dot kind={kind} />
      <span>
        <b>{kind.short}: {here ? `${months(left)} more` : `in ${months(left)}`}</b>
        {!here && <Ready percent={ready} />}
        <small className={!here && left <= 4 && ready < 50 ? 'soon' : ''}>{here ? (here.grounds ? `No launches until ${shortMonth(data, here.ends!)}` : `Until ${shortMonth(data, here.ends!)}`) : `You are ${ready}% ready`}</small>
      </span>
    </button>
  );
}

const Tags = ({ words, good, soft }: { words: string[]; good?: boolean; soft?: boolean }) => <span className={soft ? 'tags softly' : 'tags'}>{words.map(x => <i key={x} className={good ? 'ok' : 'no'}>{x}</i>)}</span>;
function brings(r: Result | undefined): { text: string; good: boolean }[] {
  return [['confidence', r?.confidence ?? 0], ['mood everywhere', r?.mood ?? 0], ['science', r?.science ?? 0]].filter(([, n]) => n).map(([x, n]) => ({ text: `${(n as number) > 0 ? '+' : '\u2212'}${Math.abs(n as number)} ${x}`, good: (n as number) > 0 }));
}

/** Something the player begins. */
function Begin({ play, m }: { play: Play; m: Measure }) {
  const s = play.game;
  const now = s.crisis!;
  const mine = now.done[m.id];
  const price = priceOf(data, s, m);
  const cost = [...(price > 0 ? [money(price)] : []), ...(m.science ? [`${m.science} science`] : [])].join(' and ');
  const action = { do: 'prepare', measure: m.id } as const;
  return (
    <li className={mine ? 'begun' : ''}>
      <b className="points">+{m.points}</b>
      <div>
        <h4>{m.name}</h4>
        <p>{m.note}</p>
        {brings(m.now).length > 0 && <span className="tags">{brings(m.now).map(x => <i key={x.text} className={x.good ? 'ok' : 'no'}>{x.text}</i>)}</span>}
      </div>
      {mine ? <strong>{mine.ready <= s.month ? 'Done' : `Ready in ${shortMonth(data, mine.ready)}`}</strong> : <Do play={play} action={action} quiet>{cost || 'Free'}<small>{m.months ? months(m.months) : 'at once'}</small></Do>}
      {!mine && <After play={play} action={action} onlyBad />}
    </li>
  );
}

/** Something that counts for as long as it is true. */
function Counts({ s, m }: { s: GameState; m: Measure }) {
  const p = progress(data, s, m.have!);
  const got = pointsOf(data, s, m);
  return (
    <li className={got >= m.points ? 'begun' : got === 0 ? 'none' : ''}>
      <b className="points">{got}<small>/{m.points}</small></b>
      <div>
        <h4>{m.name}</h4>
        <p>{m.note}</p>
      </div>
      <strong>{p.unit ? `${Math.min(p.now, p.of)} of ${p.of}${p.unit === 't' ? ' t' : ` ${p.unit}`}` : p.share >= 1 ? 'Yes' : 'No'}</strong>
    </li>
  );
}

function Leader({ play, kind }: { play: Play; kind: Kind }) {
  const s = play.game;
  const now = s.crisis!.leader;
  const people = s.crew.filter(p => !p.flying).sort((a, b) => couldLead(data, s, b.id) - couldLead(data, s, a.id));
  const job = data.crew.jobs.find(j => j.id === kind.leader)!;
  if (people.length === 0) return null;
  return (
    <section>
      <h3>Who leads it?</h3>
      <p className="note">A good {job.name.toLowerCase()} is best. It counts in full after {months(data.crises.leaderMonths)}. Their own work rests until then.</p>
      <div className="leaders">
        {people.map(p => {
          const on = now?.person === p.id;
          const work = p.job ? data.crew.jobs.find(j => j.id === p.job)!.name.toLowerCase() : null;
          return (
            <button key={p.id} type="button" className={on ? 'on' : ''} aria-pressed={on} disabled={!on && !!whyNot(data, s, { do: 'lead', person: p.id })} onClick={() => play.act({ do: 'lead', person: on ? null : p.id })}>
              <Face look={p.look} size={42} />
              <span><b>{p.name}</b><small>{on ? `Leads it: +${leaderPoints(data, s)} now` : work ? `Your ${work}` : 'No job now'}</small></span>
              <em>+{couldLead(data, s, p.id)}</em>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Before({ kind }: { kind: Kind }) {
  return <div className="crisistop"><div className="scenery"><Picture art={kind.art} /></div></div>;
}

export function Crisis({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const now = s.crisis;
  const seen = useMemo(() => {
    if (!now || now.ends !== null) return null;
    const kind = crisisOf(data, now.id);
    const [harm, worst] = [harmAt(data, s, kind, hitAt(now.force, readiness(data, s))), harmAt(data, s, kind, hitAt(now.force, 0))];
    return { harm, worst, hungry: kind.grounds ? [...hungryWords(data, s, harm.months), ...lostWindows(data, s, now.strikes, harm.months)] : [] };
  }, [s]);
  const over = s.crisesOver.slice().reverse();
  if (!now) {
    return (
      <Panel wide title="Great crises" onClose={close}>
        <p>All is quiet. Something big happens every few years, and you always hear of it a year before.</p>
        <Past list={over} />
      </Panel>
    );
  }
  const kind = crisisOf(data, now.id);
  const ahead = crisisAhead(s);
  const ready = readiness(data, s);
  const list = measuresNow(data, s);
  const hungryNow = !ahead && now.grounds ? [...hungryWords(data, s, now.ends! - s.month), ...lostWindows(data, s, s.month, now.ends! - s.month)] : [];
  return (
    <Panel wide title={kind.name} onClose={close}>
      <div className="crisishead" style={{ borderColor: kind.colour }}>
        <Before kind={kind} />
        <div>
          <p>{ahead ? kind.warning : kind.strikes}</p>
          <p className="bigdate"><b>{ahead ? months(now.strikes - s.month) : `${months(now.ends! - s.month)} more`}</b> {ahead ? `It comes in ${monthName(data, now.strikes)}` : `It ends in ${monthName(data, now.ends!)}`}</p>
        </div>
      </div>
      {ahead && seen ? (
        <>
          <section className="howready">
            <h3>You are {ready}% ready</h3>
            <Ready percent={ready} tall />
            <p><b>If it came today:</b></p>
            {seen.harm.months === 0 && harmWords(seen.harm, !!kind.grounds).length === 0 ? <Tags good words={['It would do nothing to you']} /> : <Tags words={[...harmWords(seen.harm, !!kind.grounds), ...seen.hungry, ...(kind.closes ? ['investors give nothing'] : [])]} />}
            {ready > 0 && <><p className="note">With no preparation at all:</p><Tags soft words={harmWords(seen.worst, !!kind.grounds)} /></>}
          </section>
          <section>
            <h3>Begin something</h3>
            <ul className="measures">{list.filter(m => !m.have).map(m => <Begin key={m.id} play={play} m={m} />)}</ul>
          </section>
          <section>
            <h3>Counts by itself</h3>
            <ul className="measures">{list.filter(m => m.have).map(m => <Counts key={m.id} s={s} m={m} />)}</ul>
          </section>
          <Leader play={play} kind={kind} />
          <More label="How a crisis works">
            <ul className="plain-list">
              <li>All points together are how ready you are. At 100 nothing happens to you.</li>
              <li>What you begin has to be finished on the day it comes.</li>
              <li>What counts by itself is counted on that day. So keep your towns in order until then.</li>
              <li>Crises become stronger as the years go by, and getting ready for them becomes dearer.</li>
              <li>With {data.crises.wellFrom}% or more everybody is impressed. Below {data.crises.badBelow}% everybody is angry.</li>
              <li>Nothing new begins during the final test, and what is coming waits until it is over.</li>
            </ul>
          </More>
        </>
      ) : now.harm && now.worst && (
        <section className="howready">
          <h3>You were {now.ready}% ready</h3>
          <Ready percent={now.ready} tall />
          <p><b>What it did:</b></p>
          <Tags words={[...harmWords(now.harm, now.grounds), ...hungryNow, ...(now.closes ? ['investors give nothing'] : [])]} />
          <p className="note">With no preparation at all:</p>
          <Tags soft words={harmWords(now.worst, now.grounds)} />
        </section>
      )}
      <Past list={over} />
    </Panel>
  );
}

const Past = ({ list }: { list: CrisisOver[] }) => (list.length === 0 ? null : (
  <section>
    <h3>Crises that are over</h3>
    <ul className="racelist">{list.map(x => <li key={x.struck}><Dot kind={crisisOf(data, x.id)} /><span><b>{crisisOf(data, x.id).name}</b><small>{monthName(data, x.struck)}, {x.ready}% ready{x.harm.dead > 0 ? `, ${x.harm.dead} dead` : ''}</small></span></li>)}</ul>
  </section>
));

/** What the preparation saved, in numbers. */
export function saved(harm: Harm, worst: Harm): string[] {
  const n = (x: number, one: string, many: string) => (x > 0 ? [`${x} ${x === 1 ? one : many}`] : []);
  return [
    ...n(worst.dead - harm.dead, 'life', 'lives'),
    ...n(worst.loses - harm.loses, 'building', 'buildings'),
    ...n(worst.breaks - harm.breaks, 'machine', 'machines'),
    ...n(worst.satellites - harm.satellites, 'satellite', 'satellites'),
    ...n(worst.months - harm.months, 'month', 'months'),
    ...(worst.cash > harm.cash ? [money(worst.cash - harm.cash)] : []),
  ];
}
/** The crisis that ended this month. */
export const crisisEnded = (s: GameState): CrisisOver | null => s.crisesOver.find(x => x.ended === s.month) ?? null;

export function CrisisReport({ game: s, close }: { game: GameState; close: () => void }) {
  const it = crisisEnded(s)!;
  const kind = crisisOf(data, it.id);
  const { wellFrom, badBelow, well, badly } = data.crises;
  const verdict = it.ready >= wellFrom ? well : it.ready < badBelow ? badly : null;
  const nothing = it.struck === it.ended;
  const kept = saved(it.harm, it.worst);
  const words = harmWords(it.harm, !!kind.grounds);
  return (
    <section className={`card decision crisisover ${it.ready >= badBelow ? 'ours' : ''}`} role="dialog" aria-label={kind.name}>
      <div className="scenery"><Picture art={kind.art} /></div>
      <h2>{nothing ? `${kind.name} did nothing to you` : `${kind.name} is over`}</h2>
      <p className="story">{nothing ? 'It came, it looked at your company, and it went away again.' : kind.over}</p>
      <div className="howready">
        <h3>You were {it.ready}% ready</h3>
        <Ready percent={it.ready} tall />
        {words.length > 0 && !nothing && <><p><b>What it did</b></p><Tags words={words} /></>}
        {kept.length > 0 && <><p><b>What you saved</b></p><Tags good words={kept} /></>}
      </div>
      {verdict && <div className="judged"><p>{verdict.says}</p><span className="tags">{brings(verdict).map(x => <i key={x.text} className={x.good ? 'ok' : 'no'}>{x.text}</i>)}</span></div>}
      <div className="row stay"><button type="button" className="btn" autoFocus onClick={close}>{it.ready >= wellFrom ? 'Well done, everybody' : 'On with it'}</button></div>
    </section>
  );
}
