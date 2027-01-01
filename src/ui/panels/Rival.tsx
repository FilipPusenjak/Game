// The other company: the race that is on now, their own screen, and the card when a race is over.
import { useMemo } from 'react';
import {
  apply, arrival, atPeace, customerOf, fliesWithThem, isFlying, leaves, monthName, openRaces, outbidPrice, racesWon, raceOf, rivalIsHere, shortMonth, slack, theirPart, whyNot, yourPart, worldOf,
  type GameState, type Race, type Result,
} from '../../sim';
import { data } from '../data';
import { After, Do, money, More, Panel } from '../parts';
import { Face } from '../scene/Face';
import { BossFace, FlagIcon, type Temper } from '../scene/Vane';
import type { Play } from '../useGame';
import { talents } from './Crew';

const { short, name, boss, quotes, customers } = data.rival;
/** So many races are seen at once. */
const MOST = 3;
const months = (n: number) => `${n} ${n === 1 ? 'month' : 'months'}`;
const score = (s: GameState) => ({ you: racesWon(s, 'you'), they: racesWon(s, 'they') });

export function temperOf(s: GameState): Temper {
  const { you, they } = score(s);
  return atPeace(s) ? 'truce' : they > you ? 'ahead' : they < you ? 'behind' : 'even';
}

/** How near everybody is, on one line with a flag at the end. */
function Track({ s, race }: { s: GameState; race: Race }) {
  const [you, they] = [yourPart(data, s, race), theirPart(data, s, race)];
  const Ship = ({ part, theirs }: { part: number; theirs: boolean }) => (
    <svg className={theirs ? 'racer theirs' : 'racer'} style={{ left: `${part * 100}%` }} viewBox="0 0 34 20" aria-hidden="true"><path d="M32 10C27 5 22 4 17 4h-7v12h7c5 0 10 -1 15 -6zM12 4L4 0v5zM12 16l-8 4v-5z" /></svg>
  );
  return (
    <span className="track" role="img" aria-label={`You are ${Math.round(you * 100)} in 100 of the way, ${short} ${Math.round(they * 100)} in 100`}>
      <i className="lane"><Ship part={you} theirs={false} /></i>
      <i className="lane"><Ship part={they} theirs /></i>
      <FlagIcon theirs={null} size={20} />
    </span>
  );
}

/** One line under the big goal: the race that they would win first. */
export function RaceStrip({ game: s, open }: { game: GameState; open: () => void }) {
  const [race] = openRaces(data, s);
  if (!race) return null;
  const left = arrival(data, s, race) - s.month;
  return (
    <button type="button" className="racestrip" onClick={open}>
      <span><b>Race: {race.name.replace(/^A /, 'a ').replace(/^The /, 'the ').replace(/^First /, 'first ')}</b></span>
      <Track s={s} race={race} />
      <small className={left <= 6 ? 'soon' : ''}>{short}: {shortMonth(data, arrival(data, s, race))}, in {months(left)}</small>
    </button>
  );
}

/** What the end of a race brings, in a few words. */
function worth(r: Result): { text: string; good: boolean }[] {
  const { confidence = 0, cash = 0, science = 0, effects = [] } = r;
  const pay = effects.find(e => 'times' in e) as { times: number } | undefined;
  return [
    ...(cash ? [{ text: `+${money(cash)}`, good: true }] : []),
    ...(confidence ? [{ text: `${confidence > 0 ? '+' : '\u2212'}${Math.abs(confidence)} confidence`, good: confidence > 0 }] : []),
    ...(science ? [{ text: `+${science} science`, good: true }] : []),
    ...(pay ? [{ text: `customers pay ${Math.round((1 - pay.times) * 100)}% less for ${months(r.months ?? 0)}`, good: false }] : []),
  ];
}
const Tags = ({ r }: { r: Result }) => <span className="tags">{worth(r).map(x => <i key={x.text} className={x.good ? 'ok' : 'no'}>{x.text}</i>)}</span>;

/** When they get there, and what a delay would do. */
function Date({ s, race }: { s: GameState; race: Race }) {
  const comes = arrival(data, s, race);
  const spare = slack(data, s, race);
  if (isFlying(data, s, race)) return <p className="when"><b>Their ship is on its way.</b> It gets there in {monthName(data, comes)}. Nothing can hold it up now.</p>;
  if (spare === null) return <p className="when"><b>They plan it for {monthName(data, comes)}.</b></p>;
  const world = worldOf(data, race.window!);
  return (
    <p className="when">
      <b>They plan it for {monthName(data, comes)}.</b> {race.lands ? `Their ship leaves in the ${world.name} window of ${shortMonth(data, leaves(data, s, race))}.` : `They begin in the ${world.name} window of ${shortMonth(data, leaves(data, s, race))}.`} <em>If they lose {months(spare + 1)}, they miss it and need {world.windows.everyMonths} more.</em>
    </p>
  );
}

function OneRace({ s, race }: { s: GameState; race: Race }) {
  const bet = s.rival.bet?.race === race.id ? s.rival.bet.millions : 0;
  return (
    <article className="job race">
      <h4>{race.name}</h4>
      <Track s={s} race={race} />
      <Date s={s} race={race} />
      <dl>
        <div><dt>You are first</dt><dd><Tags r={bet ? { ...race.won, cash: (race.won.cash ?? 0) + bet } : race.won} /></dd></div>
        <div><dt>{short} is first</dt><dd><Tags r={race.lost} />{bet > 0 && <span className="tags"><i className="no">you lose the bet: {money(-bet)}</i></span>}</dd></div>
      </dl>
    </article>
  );
}

export function Rival({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const races = openRaces(data, s);
  const done = data.rival.races.filter(r => s.rival.over[r.id]?.month > 0).sort((a, b) => s.rival.over[b.id].month - s.rival.over[a.id].month);
  const { you, they } = score(s);
  const temper = temperOf(s);
  const theirs = data.contracts.customers.filter(c => fliesWithThem(s, c.id));
  const buy = { do: 'outbid' } as const;
  const { outbid, hireMonths, angryMonths, proudMonths } = data.rival;
  /** the first race, before and after the engines are gone */
  const change = useMemo(() => {
    const race = openRaces(data, s).find(r => !isFlying(data, s, r));
    if (!race || whyNot(data, s, buy)) return null;
    const after = apply(data, s, buy);
    return { race, now: arrival(data, s, race), then: arrival(data, after, race), spare: slack(data, after, race) ?? 0 };
  }, [s]);
  return (
    <Panel wide title={name} onClose={close}>
      <div className="bosscard">
        <BossFace temper={temper} size={104} />
        <div>
          <p className="speech">{quotes[temper]}</p>
          <p className="note">{boss}</p>
        </div>
        <p className="score" aria-label={`Races won: you ${you}, ${short} ${they}`}><span><b>{you}</b>You</span><i>:</i><span className="theirs"><b>{they}</b>{short}</span></p>
      </div>
      {atPeace(s) && <p className="truce">Truce until {monthName(data, s.rival.truce)}: they leave your customers and your people alone. The races go on.</p>}

      {races.length > 0 ? <><h3>{races.length === 1 ? 'The race now' : 'The races now'}</h3><div className="jobs">{races.slice(0, MOST).map(r => <OneRace key={r.id} s={s} race={r} />)}</div>{races.length > MOST && <More label={`${races.length - MOST} more, later`}><div className="jobs">{races.slice(MOST).map(r => <OneRace key={r.id} s={s} race={r} />)}</div></More>}</> : <p className="note">No race is on now.</p>}

      {races.length > 0 && (
        <section className="holdback">
          <h3>Hold them up</h3>
          <p>{outbid.name}: <b>they lose {months(outbid.months)}</b>. Once a year, and dearer every time.</p>
          {change && (change.then === change.now
            ? <p className="note">{change.race.name}: still {shortMonth(data, change.now)}, but with only {months(change.spare)} to spare.</p>
            : <p className={change.then > change.now + outbid.months ? 'found' : 'note'}>{change.race.name}: {shortMonth(data, change.then)} instead of {shortMonth(data, change.now)}.{change.then > change.now + outbid.months ? ' They would miss the window!' : ''}</p>)}
          <Do play={play} action={buy}>Buy them for {money(outbidPrice(data, s))}</Do>
          <After play={play} action={buy} />
        </section>
      )}

      {(theirs.length > 0 || s.rival.hired.length > 0) && (
        <section>
          <h3>They took from you</h3>
          {theirs.length > 0 && <ul className="chips">{theirs.map(c => <li key={c.id} style={{ background: customerOf(data, c.id).colour, color: '#fff' }}>{c.name}, until {shortMonth(data, s.rival.customers[c.id])}</li>)}</ul>}
          {s.rival.hired.length > 0 && <ul className="spare">{s.rival.hired.map(p => <li key={p.id}><Face look={p.look} size={40} /><span><b>{p.name}</b><small>{talents(p).join(', ')}. Left in {monthName(data, p.since)}.</small></span></li>)}</ul>}
        </section>
      )}

      {done.length > 0 && (
        <section>
          <h3>Races that are over</h3>
          <ul className="racelist">{done.map(r => {
            const { first, month } = s.rival.over[r.id];
            return <li key={r.id}><FlagIcon theirs={first === 'they'} /><span><b>{r.name}</b><small>{first === 'you' ? 'You' : short}, {monthName(data, month)}</small></span></li>;
          })}</ul>
        </section>
      )}

      <More label="What makes them faster or slower">
        <ul className="plain-list">
          <li>A customer who waited too long and signed with them: {months(customers.months)} faster.</li>
          <li>Somebody from your crew who went over to them: {months(hireMonths)} faster.</li>
          <li>They lost a race: {months(angryMonths)} faster. They won one: {months(proudMonths)} slower.</li>
          <li>Your answers on the cards about them, and plain luck.</li>
          <li>A ship that has left can be neither held up nor hurried.</li>
          <li>If you both get there in the same month, you were first.</li>
        </ul>
      </More>
    </Panel>
  );
}

/** Races that ended this month. */
export const endedNow = (s: GameState): string[] => (rivalIsHere(data, s) ? Object.keys(s.rival.over).filter(id => s.rival.over[id].month === s.month) : []);

/** Somebody was first. */
export function RaceOver({ game: s, close, look }: { game: GameState; close: () => void; look: () => void }) {
  const races = endedNow(s).map(id => raceOf(data, id));
  const won = races.every(r => s.rival.over[r.id].first === 'you');
  const { you, they } = score(s);
  const title = races.length === 1 ? (won ? 'You were first!' : `${short} was first`) : 'Two races are over';
  const news = (r: Race) => s.news.find(n => n.month === s.month && n.title.endsWith(`first: ${r.name}`));
  return (
    <section className={`card decision raceover ${won ? 'ours' : ''}`} role="dialog" aria-label={title}>
      <div className="bosscard">
        <BossFace temper={won ? 'behind' : 'ahead'} size={96} />
        <p className="speech">{won ? races[0].sulk : races.find(r => s.rival.over[r.id].first === 'they')!.cheer}</p>
      </div>
      <h2>{title}</h2>
      {races.map(r => (
        <div key={r.id} className="ended">
          <FlagIcon theirs={s.rival.over[r.id].first === 'they'} size={34} />
          <div><h3>{r.name}</h3><p>{news(r)?.text}</p><Tags r={s.rival.over[r.id].first === 'you' ? r.won : r.lost} /></div>
        </div>
      ))}
      <p className="note">Races won: you {you}, {short} {they}</p>
      <div className="row stay">
        <button type="button" className="btn" autoFocus onClick={close}>{won ? 'Next!' : 'We will see about that'}</button>
        <button type="button" className="btn quiet" onClick={look}>Look at the races</button>
      </div>
    </section>
  );
}
