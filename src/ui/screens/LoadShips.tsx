// Choosing cargo within the weight limit. Only used while a window is open.
import {
  calmRules, cargoFor, checkLosses, expectedCash, flightPrice, forecast, freePads, gameData, goodOf, loadPrice, loadTonnes, monthName, mostShips, nextWindow, outlookAfter, packEssentials, percentFromEarth,
  planMonth, shipsNeeded, stillNeeds, usualMonthlyNet, whyNot, type Cargo, type GameData, type Load, type World,
} from '../../sim';
import { CargoRow } from '../CargoRow';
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
  const data = calmRules(gameData, s, world.id);
  const items = cargoFor(data, s, world);
  const locked = data.cargo.filter(c => !items.includes(c) && (c.onlyTo.length === 0 || c.onlyTo.includes(world.id)));
  const people = items.find(c => c.type === 'people');
  const ships = shipsNeeded(data, world, load);
  const pads = freePads(s).length;
  const most = Math.min(pads, mostShips(world, s.colonies[world.id]));
  const room = ships * world.ship.carriesTonnes;
  const price = flightPrice(data, world, load);
  const action = { do: 'launch' as const, world: world.id, load };
  const problem = whyNot(data, s, action);
  const monthly = usualMonthlyNet(data, s);
  const next = nextWindow(world, s.month + 1);
  const ending = s.pads.filter(p => p.job?.kind === 'contract' && p.job.endsMonth < next).length;
  const cashThen = expectedCash(data, s, next) - price;
  const firstEver = s.colonies[world.id].flightsSent === 0;
  const groups: [string, Cargo[]][] = [
    ['People', items.filter(c => c.type === 'people')],
    ['Things that keep working on their own', items.filter(c => c.type === 'machine' && !c.wearsOutAfterMonths)],
    ['Things that wear out or get used up', items.filter(c => c.type === 'supplies' || c.wearsOutAfterMonths)],
  ];

  return (
    <>
      <section>
        <h2>Load the ships for {world.name}</h2>
        <p className="lead">
          Each ship costs {money(world.ship.priceMillions)} and carries {world.ship.carriesTonnes} tonnes. You can send up to {most} {most === 1 ? 'ship' : 'ships'} this time ({pads} free {pads === 1 ? 'pad' : 'pads'}). They land in{' '}
          {monthName(data, s.month + world.travelMonths)}. The next window after this one is {monthName(data, nextWindow(world, s.month + 1))}.
        </p>
        {firstEver && people && (
          <button type="button" className="quiet" onClick={() => setLoad(packEssentials(data, s, world, { [people.id]: data.settings.packing.firstFlightPeople }))}>
            Pack a good first ship for me
          </button>
        )}
      </section>

      <section className="cargo">
        {groups.map(([title, list]) => (
          <div key={title}>
            <h2>{title}</h2>
            {list.map(item => (
              <CargoRow key={item.id} data={data} item={item} load={load} setLoad={setLoad} />
            ))}
          </div>
        ))}
        {locked.length > 0 && (
          <p className="note">
            Not available yet: {locked.map(c => `${c.plural.toLowerCase()} (need ${stillNeeds(data, s, c.needs)})`).join(', ')}.
          </p>
        )}
        <button type="button" className="quiet" onClick={() => setLoad(packEssentials(data, s, world, load))}>
          Pack the essentials
        </button>
        <p className="note">Works out the food, spare parts, life support and reactors that these people and machines need. You choose the people and the factories.</p>
      </section>

      <section className="manifest">
        <h2>
          {Math.round(loadTonnes(data, load) * 10) / 10} of {room} tonnes on {ships} {ships === 1 ? 'ship' : 'ships'}
        </h2>
        <div className="weight">
          <i style={{ width: `${Math.min(100, (100 * loadTonnes(data, load)) / room)}%` }} />
        </div>
        <p>
          Ships {money(ships * world.ship.priceMillions)} + cargo {money(loadPrice(data, load))} = <strong>{money(price)}</strong>. That leaves {money(s.cash - price)}.
        </p>
        <p className={cashThen < 0 ? 'no' : ''}>
          If nothing else changes, you will have about {money(cashThen)} when the next window opens in {monthName(data, next)}. Your company is {monthly < 0 ? 'losing' : 'making'} about {money(Math.abs(monthly))} a month
          {ending > 0 && `, and ${ending} ${ending === 1 ? 'contract ends' : 'contracts end'} before then`}.
        </p>
        <After play={play} data={data} world={world} load={load} />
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

/** What this load would do to the key screen, and what happens if a ship is lost. */
function After({ play, data, world, load }: { play: Play; data: GameData; world: World; load: Load }) {
  const s = play.game;
  const colony = s.colonies[world.id];
  const people = colony.people + data.cargo.reduce((n, c) => n + (c.type === 'people' ? (load[c.id] ?? 0) : 0), 0);
  if (people === 0) return null;
  const after = outlookAfter(data, s, world, load);
  const help = nextWindow(world, s.month + 1) + world.travelMonths;
  const lands = s.month + world.travelMonths;
  const flight = { id: 'planned', world: world.id, launched: s.month, lands, ships: [load] };
  const onArrival = forecast(gameData, s, world, { months: world.travelMonths + 1, flights: [...s.flights, flight] }).end;
  const plan = planMonth(data, onArrival, lands);
  const noWorkers = plan.idle.filter(i => i.why === 'noWorkers').length;
  const noPower = plan.idle.filter(i => i.why === 'noPower').length;
  const loss = checkLosses(data, s, world, load, help);
  const wasted = Object.entries(after.wasted).filter(([, n]) => n >= 1);
  const odds = `About 1 ship in ${Math.round(100 / world.ship.lostPercent)} is lost at landing.`;
  return (
    <>
      <table className="sums">
        <caption>
          After landing, {people} people have to last until the next ship can land in {monthName(data, help)}
        </caption>
        <tbody>
          {data.goods.map(g => {
            const out = after.runsOut[g.id];
            const bad = out !== null && out < help;
            return (
              <tr key={g.id}>
                <td>{g.name}</td>
                <td>{percentFromEarth(plan.flows[g.id])}% from Earth</td>
                <td className={bad ? 'no' : 'yes'}>{out === null ? 'lasts more than 10 years' : `${bad ? 'runs out in' : 'lasts until'} ${monthName(data, out)}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className={noWorkers > 0 ? 'no' : ''}>
        {noWorkers > 0 ? `${noWorkers} ${noWorkers === 1 ? 'machine' : 'machines'} would stand idle, because there are not enough people to run ${noWorkers === 1 ? 'it' : 'them'}.` : `${plan.jobs} of ${people} people would have a job running machines.`}
      </p>
      {noPower > 0 && (
        <p className="no">
          {noPower} {noPower === 1 ? 'machine' : 'machines'} would stand idle, because there is not enough power.
        </p>
      )}
      <p>
        {loss.safe
          ? 'The first ship always lands. Later ships can be lost.'
          : loss.good
            ? `${odds} Lose the worst one here and ${goodOf(data, loss.good).name.toLowerCase()} would run out in ${monthName(data, loss.month!)}, before help could land.`
            : `${odds} Losing any one of these would not leave anyone short before help could land.`}
      </p>
      {wasted.map(([id, n]) => (
        <p key={id} className="no">
          Too much {goodOf(data, id).name.toLowerCase()}: {Math.round(n)} {goodOf(data, id).unit} would not fit in the store and would be wasted.
        </p>
      ))}
    </>
  );
}
