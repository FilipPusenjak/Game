// Choosing cargo within the weight limit. Only used while a window is open.
import {
  cargoFor, checkLosses, flightPrice, goodOf, freePads, gameData as data, loadPrice, loadTonnes, monthName, mostShips, nextWindow, outlookAfter, packEssentials, shipsNeeded, usualMonthlyNet, whyNot,
  type Load, type World,
} from '../../sim';
import { money } from '../parts';
import type { Play } from '../useGame';

interface Props {
  play: Play;
  world: World;
  load: Load;
  setLoad: (load: Load) => void;
  onLaunched: () => void;
}

export function LoadShips({ play, world, load, setLoad, onLaunched }: Props) {
  const s = play.game;
  const items = cargoFor(data, s, world);
  const people = items.find(c => c.type === 'people');
  const tonnes = loadTonnes(data, load);
  const ships = shipsNeeded(data, world, load);
  const pads = freePads(s).length;
  const most = Math.min(pads, mostShips(world, s.colonies[world.id]));
  const room = ships * world.ship.carriesTonnes;
  const price = flightPrice(data, world, load);
  const action = { do: 'launch' as const, world: world.id, load };
  const problem = whyNot(data, s, action);
  const monthly = usualMonthlyNet(data, s);
  const firstEver = s.colonies[world.id].flightsSent === 0;
  const set = (id: string, n: number) => setLoad({ ...load, [id]: Math.max(0, Math.min(999, Math.floor(n) || 0)) });
  const next = nextWindow(world, s.month + 1);

  return (
    <>
      <section>
        <h2>Load the ships for {world.name}</h2>
        <p className="lead">
          Each ship costs {money(world.ship.priceMillions)} and carries {world.ship.carriesTonnes} tonnes. You can send up to {most} {most === 1 ? 'ship' : 'ships'} this time ({pads} free {pads === 1 ? 'pad' : 'pads'}). They land in{' '}
          {monthName(data, s.month + world.travelMonths)}. The next window after this one is {monthName(data, next)}.
        </p>
        {firstEver && people && (
          <button type="button" className="quiet" onClick={() => setLoad(packEssentials(data, s, world, { [people.id]: data.settings.packing.firstFlightPeople }))}>
            Pack a good first ship for me
          </button>
        )}
      </section>

      <section className="cargo">
        {items.map(item => (
          <article key={item.id}>
            <div>
              <h3>{item.plural}</h3>
              <p>{item.note}</p>
              <small>
                {item.tonnes} t and {money(item.priceMillions)} each
              </small>
            </div>
            <div className="stepper">
              <button type="button" className="quiet" aria-label={`Fewer ${item.plural.toLowerCase()}`} onClick={() => set(item.id, (load[item.id] ?? 0) - 1)}>
                −
              </button>
              <input inputMode="numeric" aria-label={`Number of ${item.plural.toLowerCase()}`} id={`load-${item.id}`} value={load[item.id] ?? 0} onChange={e => set(item.id, Number(e.target.value))} />
              <button type="button" className="quiet" aria-label={`More ${item.plural.toLowerCase()}`} onClick={() => set(item.id, (load[item.id] ?? 0) + 1)}>
                +
              </button>
            </div>
          </article>
        ))}
        <button type="button" className="quiet" onClick={() => setLoad(packEssentials(data, s, world, load))}>
          Pack the essentials
        </button>
        <small>Works out the life support, power, food and parts for the people you chose. You can change any number afterwards.</small>
      </section>

      <section className="manifest">
        <h2>
          {Math.round(tonnes * 10) / 10} of {room} tonnes on {ships} {ships === 1 ? 'ship' : 'ships'}
        </h2>
        <div className="weight">
          <i style={{ width: `${Math.min(100, (100 * tonnes) / room)}%` }} />
        </div>
        <p>
          Ships {money(ships * world.ship.priceMillions)} + cargo {money(loadPrice(data, load))} = <strong>{money(price)}</strong>. That leaves {money(s.cash - price)}. Your company is {monthly < 0 ? 'losing' : 'making'} about {money(Math.abs(monthly))} a month.
        </p>
        <After play={play} world={world} load={load} />
        <button
          type="button"
          disabled={!!problem}
          onClick={() => {
            play.act(action);
            onLaunched();
          }}
        >
          Launch for {money(price)}
        </button>{' '}
        {problem && <small>{problem}</small>}
      </section>
    </>
  );
}

function After({ play, world, load }: { play: Play; world: World; load: Load }) {
  const s = play.game;
  const people = s.colonies[world.id].people + Object.entries(load).reduce((n, [id, k]) => n + (data.cargo.find(c => c.id === id)?.type === 'people' ? k : 0), 0);
  if (people === 0) return null;
  const items = data.cargo;
  const after = outlookAfter(data, s, world, load);
  const help = nextWindow(world, s.month + 1) + world.travelMonths;
  const loss = checkLosses(data, s, world, load, help);
  const loadedOnPurpose = (good: string) => items.some(i => i.type === 'supplies' && (load[i.id] ?? 0) > 0 && i.brings?.[good]);
  const wasted = Object.entries(after.wasted).filter(([good, n]) => n >= 1 && loadedOnPurpose(good));
  return (
    <>
      <table className="sums">
        <caption>
          If you launch this, {people} people have to last until the next ship can land in {monthName(data, help)}
        </caption>
        <tbody>
          {data.goods.map(g => {
            const out = after.runsOut[g.id];
            const bad = out !== null && out < help;
            return (
              <tr key={g.id}>
                <td>{g.name}</td>
                <td className={bad ? 'no' : 'yes'}>{out === null ? 'more than 10 years' : `${bad ? 'runs out in' : 'until'} ${monthName(data, out)}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        {loss.safe
          ? 'The first ship always lands. Later ships can be lost.'
          : loss.good
            ? `About 1 ship in ${Math.round(100 / world.ship.lostPercent)} is lost at landing. Lose the worst one here and ${goodOf(data, loss.good).name.toLowerCase()} would run out in ${monthName(data, loss.month!)}, before help could land.`
            : `About 1 ship in ${Math.round(100 / world.ship.lostPercent)} is lost at landing. Losing any one of these would not leave anyone short before help could land.`}
      </p>
      {wasted.map(([id, n]) => (
        <p key={id} className="no">
          Too much {goodOf(data, id).name.toLowerCase()}: {Math.round(n)} {goodOf(data, id).unit} would not fit in the store and would be wasted.
        </p>
      ))}
    </>
  );
}
