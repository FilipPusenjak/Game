// The Moon: earn money, prove machines, make rocket fuel. Nobody lives there.
import { useState } from 'react';
import { cargoFor, cargoOf, colonyMoney, flightPrice, freePads, gameData, loadTonnes, met, monthName, rulesFor, shipsNeeded, stillNeeds, whyNot, type GameState, type Load, type World } from '../../sim';
import { CargoRow } from '../CargoRow';
import { money, Tag } from '../parts';
import type { Play } from '../useGame';

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

export function MoonScreen({ play, world }: { play: Play; world: World }) {
  const s = play.game;
  const data = rulesFor(gameData, s, world.id);
  const [load, setLoad] = useState<Load>({});
  const here = s.colonies[world.id];
  const proves = world.provesMachines;
  const canProve = !!proves && met(s, proves.needs);
  const items = cargoFor(data, s, world);
  const standing = (id: string) => here.machines.filter(m => m.cargo === id).length;
  const buildings = items.filter(c => c.onlyTo.includes(world.id));
  const tests = items.filter(c => !c.onlyTo.includes(world.id) && c.type === 'machine' && c.partsEachMonth);
  const locked = data.cargo.filter(c => c.onlyTo.includes(world.id) && !items.includes(c));
  const ships = shipsNeeded(data, world, load);
  const price = flightPrice(data, world, load);
  const empty = loadTonnes(data, load) === 0;
  const action = { do: 'launch' as const, world: world.id, load };
  const problem = whyNot(gameData, s, action);
  const { income } = colonyMoney(data, world, here);
  const flying = s.flights.filter(f => f.world === world.id);
  const wantsTests = tests.some(t => (load[t.id] ?? 0) > 0);

  return (
    <>
      <section>
        <MoonPicture game={s} world={world} />
        <h2 className="headline">{here.machines.length === 0 ? 'The Moon is three days away. Mars is seven months away.' : `The Moon earns you ${money(income)} a month.`}</h2>
        <p className="lead">
          You can fly here any month, and ships are never lost. Each carries {world.ship.carriesTonnes} tonnes for {money(world.ship.priceMillions)} and uses one launch pad for a month. Nobody lives here, so nobody needs feeding.
        </p>
        {flying.length > 0 && <p className="busy">Ships land in {monthName(data, flying[0].lands)}.</p>}
      </section>

      <section className="cargo">
        <h2>Buildings</h2>
        {buildings
          .filter(c => standing(c.id) < (c.atMost ?? 99))
          .map(c => (
            <CargoRow key={c.id} data={data} item={c} load={load} setLoad={setLoad} onMoon />
          ))}
        {buildings
          .filter(c => standing(c.id) >= (c.atMost ?? 99))
          .map(c => (
            <article key={c.id}>
              <div>
                <h3>{c.name}</h3>
                <p>{c.note}</p>
              </div>
              <Tag tone="good">Working</Tag>
            </article>
          ))}
        {locked.map(c => (
          <p key={c.id} className="note">
            {c.name}: {c.note} Needs {stillNeeds(data, s, c.needs)} first.
          </p>
        ))}
      </section>

      {proves && (
        <section className="cargo">
          <h2>Test your machines here first</h2>
          <p className="lead">
            Run one real machine on the Moon for {proves.afterMonths} months. Its whole group then breaks down {proves.breakdownsTimes === 0.5 ? 'half as often' : 'less often'} on Mars.
            {!canProve && ` You need ${stillNeeds(data, s, proves.needs)} first, so that someone can look after them.`}
          </p>
          {canProve &&
            tests.map(c => {
              const proven = s.proven.includes(c.group ?? '');
              const running = here.machines.filter(m => cargoOf(data, m.cargo).group === c.group);
              const ready = running.length ? Math.min(...running.map(m => m.arrived)) + proves.afterMonths : null;
              return (
                <CargoRow
                  key={c.id}
                  data={data}
                  item={c}
                  load={load}
                  setLoad={setLoad}
                  onMoon
                  tag={
                    proven ? (
                      <Tag tone="good">{cap(c.group!)} proven</Tag>
                    ) : ready !== null ? (
                      <Tag>
                        {cap(c.group!)} proven in {monthName(data, ready)}
                      </Tag>
                    ) : (
                      <Tag>Tests all {c.group}</Tag>
                    )
                  }
                />
              );
            })}
        </section>
      )}

      {!empty && (
        <section className="manifest">
          <h2>
            {loadTonnes(data, load)} of {ships * world.ship.carriesTonnes} tonnes on {ships} {ships === 1 ? 'ship' : 'ships'}
          </h2>
          <div className="weight">
            <i style={{ width: `${(100 * loadTonnes(data, load)) / (ships * world.ship.carriesTonnes)}%` }} />
          </div>
          <p>
            This needs {ships} free {ships === 1 ? 'pad' : 'pads'}. You have {freePads(s).length}. It counts as an investment, so investors do not see it as a loss.
          </p>
          {wantsTests && !canProve && <p className="no">Machines are only tested once the base is there.</p>}
          <button
            type="button"
            disabled={!!problem}
            onClick={() => {
              play.act(action);
              setLoad({});
            }}
          >
            Launch to {world.name} for {money(price)}
          </button>{' '}
          {problem && <small>{problem}</small>}
        </section>
      )}
    </>
  );
}

function MoonPicture({ game, world }: { game: GameState; world: World }) {
  const machines = game.colonies[world.id].machines;
  return (
    <svg className="skyline moon" viewBox="0 0 800 150" preserveAspectRatio="xMidYMax slice" role="img" aria-label={`${cap(world.name)}: ${machines.length} buildings and machines`}>
      <rect width="800" height="150" className="sky" />
      <circle cx="520" cy="44" r="20" className="planet" />
      <path d="M0 112c120-22 220 4 360-8s300-14 440 6v40H0z" className="near" />
      <circle cx="290" cy="130" r="9" className="crater" />
      <circle cx="520" cy="136" r="6" className="crater" />
      {machines.map((m, i) => (
        <path
          key={m.id}
          transform={`translate(${400 - machines.length * 22 + i * 44} 76)`}
          d={cargoOf(gameData, m.cargo).onlyTo.length ? 'M0 36a18 18 0 0136 0zM15 18V4h6v14z' : 'M6 36V20h22v16zM12 20v-8h10v8z'}
          className={cargoOf(gameData, m.cargo).onlyTo.length ? 'home' : 'fromEarth'}
        />
      ))}
    </svg>
  );
}
