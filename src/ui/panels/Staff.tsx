// Who works where: the choice on a building's card, and who still waits for a crew.
import { asBuilt, monthName, nextFar, peopleOut, whyNot, yardsThen, type Cargo, type GameData, type GameState, type Idle, type Machine, type Plan, type Wish, type World } from '../../sim';
import { data } from '../data';
import type { Play } from '../useGame';

const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;
const workers = (n: number) => `${n} ${n === 1 ? 'worker' : 'workers'}`;

/** Why nobody is free, in numbers the player can check. */
export function whyNoCrew(rules: GameData, s: GameState, world: World, plan: Plan, kind: Cargo): string {
  const c = s.colonies[world.id];
  const free = plan.hands - plan.jobs;
  const noBed = c.people - peopleOut(rules, c) - plan.beds;
  const who = `${plan.hands > c.people ? `The ${people(c.people)} here do the work of ${plan.hands}` : `${plan.hands} of the ${people(c.people)} here can run machines`}, and ${free === 0 ? 'all of them are busy' : `only ${free} ${free === 1 ? 'is' : 'are'} free`}.`;
  return `It waits for ${workers(kind.workers ?? 0)}. ${who}${noBed > 0 ? ` ${people(noBed)} cannot work, because there is no bed for them.` : ''}`;
}

/** What the yard will do when the next window opens. */
export function yardNews(s: GameState, world: World): { ready: number; text: string } {
  const { world: far, month: opens } = nextFar(data, s.month);
  const { working, idle } = yardsThen(data, s, world.id, opens);
  if (working.length > 0) return { ready: working.length, text: '' };
  const kind = idle[0] && data.cargo.find(x => x.id === idle[0].machine.cargo)!;
  if (!kind) return { ready: 0, text: '' };
  const name = `The ${kind.name.toLowerCase()}`;
  const why: Record<Idle, string> = {
    broken: `${name} is broken.`,
    noWorkers: `${name} needs ${workers(kind.workers ?? 0)} when the ${far.name} window opens, and there are not enough. Send more people, or let another building rest.`,
    noPower: `${name} will have no power when the ${far.name} window opens.`,
    stopped: `${name} was moved and stands still.`,
    resting: `${name} is resting, because you asked for it.`,
    spare: '',
    empty: `${name} has nothing to work with.`,
    hiding: `Everybody hides from the radiation, and ${name.toLowerCase()} stands empty.`,
    frozen: `${name} is frozen.`,
    tide: `${name} waits for the tide.`,
  };
  return { ready: 0, text: why[idle[0].why] };
}

/** One line for the card beside the map. Nothing if every building has the people it wants. */
export function WaitingLine({ rules, plan }: { rules: GameData; plan: Plan }) {
  const waiting = plan.idle.filter(i => i.why === 'noWorkers').map(i => asBuilt(rules, i.machine));
  if (waiting.length === 0) return null;
  const names = [...new Set(waiting.map(k => k.id))].map(id => {
    const n = waiting.filter(k => k.id === id).length;
    const kind = waiting.find(k => k.id === id)!;
    return n === 1 ? kind.name.toLowerCase() : `${n} ${kind.plural.toLowerCase()}`;
  });
  return (
    <p className="line waiting">
      Waiting for workers: <b>{names.join(', ')}</b>
      <small>Tap a building to put it first in line, or to let it rest.</small>
    </p>
  );
}

const CHOICES: { wish: Wish | null; name: string }[] = [
  { wish: 'first', name: 'First in line' },
  { wish: null, name: 'As usual' },
  { wish: 'rest', name: 'Rest' },
];

export function StaffChoice({ play, world, kind, machine }: { play: Play; world: World; kind: Cargo; machine: Machine }) {
  const s = play.game;
  const now = machine.wish ?? null;
  const act = (wish: Wish | null) => ({ do: 'staff' as const, world: world.id, machine: machine.id, wish });
  if (whyNot(data, s, act(null))) return null;
  const crew = kind.workers ? 'its crew, power and repairs' : 'power and repairs';
  const usual = kind.port
    ? `The crew comes by itself in the month the ${nextFar(data, s.month).world.name} window opens. Until then those people work elsewhere.`
    : kind.workers ? 'It gets a crew when there are enough people.' : 'It gets power when there is enough.';
  const words = now === 'first' ? `It gets ${crew} before the others. Only air and food for everybody come before it.` : now === 'rest' ? `${kind.workers ? 'Its crew works elsewhere. ' : ''}It uses no power and no spare parts, and cannot break.` : usual;
  return (
    <fieldset className="staff">
      <legend>{kind.workers ? 'Who gets workers first?' : 'Who gets power first?'}</legend>
      <div className="origin">
        {CHOICES.map(o => {
          const problem = o.wish === now ? null : whyNot(data, s, act(o.wish));
          return <button key={o.name} type="button" className={o.wish === now ? 'on' : ''} aria-pressed={o.wish === now} disabled={!!problem} title={problem ?? undefined} onClick={() => o.wish !== now && play.act(act(o.wish))}>{o.name}</button>;
        })}
      </div>
      <small>{words}</small>
    </fieldset>
  );
}

/** For a yard in a quiet month. */
export const yardWaits = (s: GameState) => `Nobody works here now, because no ship can leave. The crew comes by itself in ${monthName(data, nextFar(data, s.month).month)}.`;
