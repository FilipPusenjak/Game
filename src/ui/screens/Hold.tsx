// Holding every ship back: the decision, and the 26 months that follow.
import { useEffect, useState } from 'react';
import { gameData, goodOf, monthName, nextWindow, rehearseHold, shortMonth, whyNot, type GameState, type Rehearsal, type World } from '../../sim';
import { Tag } from '../parts';
import type { Play } from '../useGame';

const TRIALS = 200;

/** Shown while a window is open and the colony is big enough to try. */
export function HoldBox({ play, world, weak }: { play: Play; world: World; weak: string[] }) {
  const s = play.game;
  const [sure, setSure] = useState(false);
  const test = world.independence;
  const action = { do: 'hold' as const, world: world.id };
  const odds = useOdds(s, world, !whyNot(gameData, s, action));
  if (!test) return null;
  if (whyNot(gameData, s, action)) return <Goal game={s} world={world} weak={weak} />;
  const until = nextWindow(world, s.month + 1);
  return (
    <section className="hold">
      <h2>Are they ready to be alone?</h2>
      <p>
        You can hold every ship back this time. {world.name} then gets nothing until the next window in {monthName(gameData, until)}. If {test.aliveToWin} or more people are alive on that day, you win. If not, the game goes on, and
        you can send help.
      </p>
      {odds ? <Odds odds={odds} /> : <p className="lead">Playing the next {until - s.month} months {TRIALS} times to work out the odds.</p>}
      {sure ? (
        <p className="sure">
          <button type="button" onClick={() => play.act(action)}>
            Yes, hold every ship
          </button>{' '}
          <button type="button" className="quiet" onClick={() => setSure(false)}>
            Not yet
          </button>
        </p>
      ) : (
        <button type="button" onClick={() => setSure(true)}>
          Hold every ship back
        </button>
      )}
    </section>
  );
}

/** What winning takes, and how much of it is ready. */
function Goal({ game: s, world, weak }: { game: GameState; world: World; weak: string[] }) {
  const { peopleToHold, aliveToWin } = world.independence!;
  const { people } = s.colonies[world.id];
  const tick = (done: boolean) => (done ? 'done' : '');
  return (
    <section>
      <h2>To win</h2>
      <ol className="steps">
        <li className={tick(people >= peopleToHold)}>
          <strong>{peopleToHold} people on {world.name}.</strong> {people >= peopleToHold ? <Tag tone="good">Ready</Tag> : `There are ${people}.`}
        </li>
        <li className={tick(weak.length === 0)}>
          <strong>Enough of all four vital goods to last them through a missed window.</strong> {weak.length === 0 ? <Tag tone="good">Ready</Tag> : `Not yet: ${weak.join(', ')}.`}
        </li>
        <li>
          <strong>Hold every ship back when a window opens.</strong> You win if {aliveToWin} are alive at the next one, in {world.windows.everyMonths} months.
        </li>
      </ol>
    </section>
  );
}

function Odds({ odds }: { odds: Rehearsal }) {
  const share = Math.round((100 * odds.won) / odds.trials);
  const failed = odds.trials - odds.won;
  return (
    <>
      <p className="percent">
        {share}% <small>chance of making it</small>
      </p>
      <div className="weight" aria-hidden="true">
        <i style={{ width: `${share}%` }} />
      </div>
      <p className="note">
        This comes from playing the months ahead {odds.trials} times with different luck.
        {failed > 0 && odds.weakest && ` When it failed, the trouble usually started with ${goodOf(gameData, odds.weakest.good).name.toLowerCase()}.`}
        {odds.bankrupt > 0 && ` Your company went bankrupt in ${odds.bankrupt} of them.`}
      </p>
    </>
  );
}

/** Works the odds out just after the screen appears, so that the page never freezes on opening. */
function useOdds(s: GameState, world: World, wanted: boolean): Rehearsal | null {
  const [odds, setOdds] = useState<Rehearsal | null>(null);
  useEffect(() => {
    setOdds(null);
    if (!wanted) return;
    const timer = setTimeout(() => setOdds(rehearseHold(gameData, s, world.id, TRIALS)), 60);
    return () => clearTimeout(timer);
  }, [s, world.id, wanted]);
  return odds;
}

/** Shown during the months alone. */
export function OnTheirOwn({ game: s, world }: { game: GameState; world: World }) {
  const hold = s.hold!;
  const months = hold.ends - hold.started;
  const alive = s.colonies[world.id].people;
  const need = world.independence!.aliveToWin;
  const gone = s.month - hold.started;
  return (
    <section className="hold">
      <h2>On their own</h2>
      <p className="percent">
        {alive} alive <small>of {hold.peopleAtStart}. They need {need} on the day.</small>
      </p>
      <ol className="months" aria-label={`${gone} of ${months} months done`}>
        {Array.from({ length: months }, (_, i) => {
          const month = hold.started + i;
          const people = s.history.find(h => h.month === month)?.people;
          return (
            <li key={month} className={month < s.month ? 'done' : month === s.month ? 'now' : ''} title={shortMonth(gameData, month)}>
              {month < s.month ? people : ''}
            </li>
          );
        })}
      </ol>
      <p>
        {months - gone} {months - gone === 1 ? 'month' : 'months'} to go. No ship can reach them before {monthName(gameData, hold.ends + world.travelMonths)}.
      </p>
    </section>
  );
}
