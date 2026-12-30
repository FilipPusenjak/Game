// Holding every ship back: the decision, and the months that follow.
import { useEffect, useState } from 'react';
import { gameData as data, goodOf, monthName, nextWindow, rehearseHold, whyNot, type GameState, type Rehearsal, type World } from '../../sim';
import { Panel } from '../parts';
import type { Play } from '../useGame';

const TRIALS = 200;

export function HoldPanel({ play, world, close }: { play: Play; world: World; close: () => void }) {
  const s = play.game;
  const { peopleToHold, aliveToWin } = world.independence!;
  const action = { do: 'hold' as const, world: world.id };
  const problem = whyNot(data, s, action);
  const odds = useOdds(s, world, !problem);
  const people = s.colonies[world.id].people;
  return (
    <Panel title="The final test" onClose={close}>
      <p>When a window opens, hold every ship back. {world.name} then gets nothing for {world.windows.everyMonths} months. If {aliveToWin} people are alive when the next window opens, you win.</p>
      <p className="makes">{people} of {peopleToHold} people</p>
      <span className="bar tall" aria-hidden="true"><i style={{ width: `${Math.min(100, (100 * people) / peopleToHold)}%` }} /></span>
      {!problem && (odds ? <Odds odds={odds} /> : <p>Playing the next {nextWindow(world, s.month + 1) - s.month} months {TRIALS} times to work out the odds.</p>)}
      <button type="button" className="btn" disabled={!!problem} onClick={() => { play.act(action); close(); }}>Hold every ship back</button>
      {problem && <p className="note">{problem}</p>}
    </Panel>
  );
}

function Odds({ odds }: { odds: Rehearsal }) {
  // Never says 100% if even one of the trials failed.
  const share = Math.floor((100 * odds.won) / odds.trials);
  return (
    <>
      <p className="odds"><b>{share}%</b> chance of making it</p>
      <p className="note">
        This comes from playing the months ahead {odds.trials} times with different luck.
        {odds.won < odds.trials && odds.weakest && ` When it failed, the trouble usually started with ${goodOf(data, odds.weakest.good).name.toLowerCase()}.`}
        {odds.bankrupt > 0 && ` Your company went bankrupt in ${odds.bankrupt} of them.`}
      </p>
    </>
  );
}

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
