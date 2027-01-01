// The final test: holding every ship back, the odds, the months alone, and how a game ends.
import { useEffect, useMemo, useState } from 'react';
import { crewAt, forecast, goodOf, monthName, peopleOn, placesOn, racesWon, rehearseHold, rivalIsHere, whyNot, type GameState, type Rehearsal, type World } from '../../sim';
import { data } from '../data';
import { Panel } from '../parts';
import { Face } from '../scene/Face';
import { Picture } from '../scene/Picture';
import type { Play } from '../useGame';
import { EarlierWindows } from './Menu';

const TRIALS = 200;

export function HoldPanel({ play, world, close }: { play: Play; world: World; close: () => void }) {
  const s = play.game;
  const { peopleToHold, aliveToWin } = world.independence!;
  const months = world.windows.everyMonths;
  const action = { do: 'hold' as const, world: world.id };
  const problem = whyNot(data, s, action);
  const odds = useOdds(s, world, !problem);
  const { people } = s.colonies[world.id];
  const look = useMemo(() => forecast(data, s, world, { flights: s.flights }), [s, world]);
  const share = odds ? Math.floor((100 * odds.won) / odds.trials) : 0;
  return (
    <Panel wide title="The final test" note={`When a window opens, send nothing. ${world.name} is then alone for ${months} months. If ${aliveToWin} people are alive when the next window opens, ${world.name} has passed, and the game goes on with more towns.`} onClose={close}>
      <div className="halves">
        <section className="dials">
          {problem ? (
            <Dial share={(100 * people) / peopleToHold} big={`${people}`} small={`of ${peopleToHold} people`} />
          ) : odds ? (
            <Dial share={share} big={`${share}%`} small="chance of making it" tone={share >= 75 ? 'fine' : share >= 40 ? 'so' : 'poor'} />
          ) : (
            <Dial share={0} big="..." small={`playing it ${TRIALS} times`} />
          )}
          {!problem && odds && <Advice odds={odds} />}
          {problem && <p className="note">{problem}</p>}
        </section>
        <section>
          <h3>If the ships stopped today</h3>
          {people === 0 ? <p>Nobody lives on {world.name} yet.</p> : (
            <ul className="alonelist">
              {data.goods.map(g => {
                const out = look.runsOut[g.id];
                const lasts = out === null ? months : Math.min(months, out - s.month);
                return (
                  <li key={g.id} className={lasts >= months ? 'ok' : ''}>
                    <b>{g.name}</b>
                    <span className="bar tall" aria-hidden="true"><i style={{ width: `${(100 * lasts) / months}%` }} /></span>
                    <small>{lasts >= months ? `Lasts all ${months} months` : lasts <= 0 ? 'Short already' : `Runs short after ${lasts} of ${months} months`}</small>
                  </li>
                );
              })}
            </ul>
          )}
          {people > 0 && <p className="note">With ordinary luck. Storms, disease and many breakdowns at once can still spoil it.</p>}
        </section>
      </div>
      <button type="button" className="btn big" disabled={!!problem} onClick={() => { play.act(action); close(); }}>Hold every ship back</button>
    </Panel>
  );
}

export function Dial({ share, big, small, tone = 'so' }: { share: number; big: string; small: string; tone?: string }) {
  const round = 2 * Math.PI * 84;
  return (
    <svg className={`icon dial ${tone}`} viewBox="0 0 200 200" role="img" aria-label={`${big} ${small}`}>
      <circle cx={100} cy={100} r={84} fill="none" stroke="#f0dfd0" strokeWidth={18} />
      <circle cx={100} cy={100} r={84} fill="none" className="arc" strokeWidth={18} strokeLinecap="round" strokeDasharray={`${(round * Math.max(0, Math.min(100, share))) / 100} ${round}`} transform="rotate(-90 100 100)" visibility={share > 0 ? 'visible' : 'hidden'} />
      <text x={100} y={108} textAnchor="middle" className="bigtext">{big}</text>
      <text x={100} y={132} textAnchor="middle" className="smalltext">{small}</text>
    </svg>
  );
}

const Advice = ({ odds }: { odds: Rehearsal }) => (
  <p className="note">
    This comes from playing the months ahead {odds.trials} times with different luck.
    {odds.won < odds.trials && odds.weakest && ` When it failed, the trouble usually started with ${goodOf(data, odds.weakest.good).name.toLowerCase()}.`}
    {odds.bankrupt > 0 && ` Your company went bankrupt in ${odds.bankrupt} of them.`}
  </p>
);

/** Works the odds out just after the panel appears, so that the page never freezes on opening. */
function useOdds(s: GameState, world: World, wanted: boolean): Rehearsal | null {
  const [odds, setOdds] = useState<Rehearsal | null>(null);
  useEffect(() => {
    setOdds(null);
    if (!wanted) return;
    const timer = setTimeout(() => setOdds(rehearseHold(data, s, world.id, TRIALS)), 60);
    return () => clearTimeout(timer);
  }, [s, world.id, wanted]);
  return odds;
}

/** Shown on the map during the months alone. */
export function OnTheirOwn({ game: s, world }: { game: GameState; world: World }) {
  const hold = s.hold!;
  const months = hold.ends - hold.started;
  const gone = s.month - hold.started;
  return (
    <section className="card alone">
      <h2>On their own</h2>
      <p className="makes">{s.colonies[world.id].people} alive of {hold.peopleAtStart}. They need {world.independence!.aliveToWin}.</p>
      <span className="bar tall" aria-hidden="true"><i style={{ width: `${(100 * gone) / months}%` }} /></span>
      <p className="note">{months - gone} {months - gone === 1 ? 'month' : 'months'} to go, until {monthName(data, hold.ends)}.</p>
    </section>
  );
}

/** The last card of a game: what happened, and what the player built. */
export function TheEnd({ play }: { play: Play }) {
  const s = play.game;
  const end = s.outcome!;
  const home = data.worlds[0];
  const places = placesOn(s, home.id);
  const deaths = places.reduce((n, id) => n + s.colonies[id].deaths, 0);
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const years = Math.floor(end.month / 12);
  const facts: [string | number, string][] = [
    [years, years === 1 ? 'year' : 'years'],
    [peopleOn(s, home.id), `people on ${home.name}`],
    [s.tally.jobs, 'jobs flown'],
    [s.tally.rocketsLost, s.tally.rocketsLost === 1 ? 'rocket lost' : 'rockets lost'],
    [deaths, deaths === 1 ? 'death' : 'deaths'],
    ...(rivalIsHere(data, s) ? [[`${racesWon(s, 'you')} : ${racesWon(s, 'they')}`, `races against ${data.rival.short}`] as [string, string]] : []),
  ];
  const there = places.flatMap(id => crewAt(s, id));
  return (
    <section className={`card decision end ${end.kind}`} role="dialog" aria-label={end.title}>
      <div className="scenery"><Picture art={end.kind} /></div>
      <h2>{end.title}</h2>
      <p className="note">{monthName(data, end.month)}, {data.levels.find(l => l.id === s.level)!.name.toLowerCase()} game</p>
      {end.why.map(w => <p key={w}>{w}</p>)}
      <ul className="facts">{facts.map(([n, words]) => <li key={words}><b>{n}</b><span>{words}</span></li>)}</ul>
      {there.length > 0 && <p className="flying">{there.map(p => <Face key={p.id} look={p.look} size={44} />)} {there.map(p => p.name.split(' ')[0]).join(', ')} {there.length === 1 ? 'lives' : 'live'} there.</p>}
      <div className="row">
        <button type="button" className="btn" onClick={() => play.restart()}>New game</button>
        <button type="button" className="btn quiet" onClick={() => setHidden(true)}>Look around</button>
      </div>
      <EarlierWindows play={play} />
    </section>
  );
}
