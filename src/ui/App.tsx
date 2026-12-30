import { useState } from 'react';
import { checkData, gameData, rulesFor, worldOf, monthName, monthsOfCash, nextWindow, usualMonthlyNet, windowOpen, type Load } from '../sim';
import { money, signed } from './parts';
import { Company } from './screens/Company';
import { LoadShips } from './screens/LoadShips';
import { MoonScreen } from './screens/Moon';
import { Research } from './screens/Research';
import { WorldScreen } from './screens/World';
import { useGame, type Play } from './useGame';

type Tab = 'world' | 'company' | 'moon' | 'research' | 'load';
const data = gameData;
const HOME = data.worlds[0].id;
/** The other world in this prototype. */
const STEPPING_STONE = data.worlds.find(w => !w.peopleLiveHere)?.id;
const mistakes = checkData(data);

export function App() {
  const play = useGame();
  const s = play.game;
  const world = worldOf(rulesFor(data, s, HOME), HOME);
  const [tab, setTab] = useState<Tab>('company');
  const [load, setLoad] = useState<{ month: number; load: Load }>({ month: 0, load: {} });
  const canLoad = !s.outcome && s.hold?.world !== world.id && windowOpen(world, s.month) && !s.flights.some(f => f.world === world.id && f.launched === s.month);
  const showing: Tab = tab === 'load' && !canLoad ? 'world' : tab;
  const tabs: [Tab, string][] = [['world', world.name], ['company', 'Company']];
  if (STEPPING_STONE) tabs.push(['moon', worldOf(data, STEPPING_STONE).name.replace('the ', '')]);
  tabs.push(['research', 'Research']);
  if (canLoad) tabs.push(['load', 'Load the ships']);

  if (mistakes.length > 0) {
    return (
      <main className="mistakes">
        <h1>The data files have {mistakes.length === 1 ? 'a mistake' : `${mistakes.length} mistakes`}</h1>
        <ul>
          {mistakes.map(m => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </main>
    );
  }

  return (
    <>
      <TopBar play={play} />
      {!s.outcome && (
        <nav>
          {tabs.map(([id, name]) => (
            <button key={id} type="button" className={showing === id ? 'on' : ''} aria-current={showing === id ? 'page' : undefined} onClick={() => setTab(id)}>
              {name}
            </button>
          ))}
        </nav>
      )}
      <main>
        <div className="screen">
          {s.outcome ? (
            <TheEnd play={play} />
          ) : showing === 'company' ? (
            <Company play={play} />
          ) : showing === 'moon' && STEPPING_STONE ? (
            <MoonScreen play={play} world={worldOf(rulesFor(data, s, STEPPING_STONE), STEPPING_STONE)} />
          ) : showing === 'research' ? (
            <Research play={play} />
          ) : showing === 'load' ? (
            <LoadShips play={play} world={world} load={load.month === s.month ? load.load : {}} setLoad={l => setLoad({ month: s.month, load: l })} onLaunched={() => setTab('world')} />
          ) : (
            <WorldScreen play={play} world={world} onLoad={() => setTab('load')} />
          )}
        </div>
        <aside>
          <NewsList play={play} />
          <LuckNumber play={play} />
        </aside>
      </main>
    </>
  );
}

function TopBar({ play }: { play: Play }) {
  const s = play.game;
  const world = data.worlds[0];
  const net = usualMonthlyNet(data, s);
  const left = monthsOfCash(data, s);
  const open = windowOpen(world, s.month);
  const wait = nextWindow(world, s.month) - s.month;
  return (
    <header className="top">
      <Horizon />
      <div className="topline">
        <h1>{monthName(data, s.month)}</h1>
        <dl>
          <div className={s.cash < 0 || (left !== null && left <= 12) ? 'worry' : ''}>
            <dt>Cash</dt>
            <dd>{money(s.cash)}</dd>
            <small>
              {signed(net)} a month
              {left !== null && (
                <>
                  <br />
                  gone in {left} months
                </>
              )}
            </small>
          </div>
          <div>
            <dt>{world.name} window</dt>
            <dd>{open ? 'Open now' : `${wait} ${wait === 1 ? 'month' : 'months'}`}</dd>
            <small>{open ? `next ${monthName(data, nextWindow(world, s.month + 1))}` : monthName(data, nextWindow(world, s.month))}</small>
          </div>
          <div>
            <dt>People on {world.name}</dt>
            <dd>{s.colonies[world.id].people}</dd>
          </div>
        </dl>
        <div className="go">
          <button type="button" disabled={!!s.outcome} onClick={play.next}>
            Next month
          </button>
          <button type="button" className="quiet" disabled={!!s.outcome} onClick={play.skipAhead}>
            Skip quiet months
          </button>
        </div>
      </div>
    </header>
  );
}

function Horizon() {
  return (
    <svg className="horizon" viewBox="0 0 1200 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle cx="960" cy="44" r="20" className="sun" />
      <path d="M0 92 130 62l90 18 150-44 120 40 130-24 170 34 140-46 160 42 110-20v58H0z" className="far" />
      <path d="M0 104l220-12 260 10 240-14 260 12 220-10v30H0z" className="near" />
    </svg>
  );
}

function NewsList({ play }: { play: Play }) {
  const items = play.game.news.slice(-8).reverse();
  return (
    <section className="news">
      <h2>News</h2>
      {items.length === 0 && <p>You run a private space company with {money(play.game.cash)} and two launch pads. Start by finding a customer for the empty one.</p>}
      <ol>
        {items.map((n, i) => (
          <li key={play.game.news.length - i} className={n.tone}>
            <strong>{n.title}</strong>
            <span>{monthName(data, n.month)}</span>
            <p>{n.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function LuckNumber({ play }: { play: Play }) {
  const [text, setText] = useState('');
  return (
    <section className="luck">
      <h2>Luck number {play.game.luck}</h2>
      <p>The same number and the same decisions give exactly the same game.</p>
      <form
        onSubmit={e => {
          e.preventDefault();
          play.restart(text);
          setText('');
        }}
      >
        <label htmlFor="luck">New game with luck number</label>
        <input id="luck" value={text} onChange={e => setText(e.target.value)} placeholder="random" maxLength={24} />
        <button type="submit" className="quiet">
          Start new game
        </button>
      </form>
    </section>
  );
}

function TheEnd({ play }: { play: Play }) {
  const end = play.game.outcome!;
  return (
    <section className="end">
      <h2>{end.title}</h2>
      <p className="lead">
        {monthName(data, end.month)}
        {end.kind === 'won' && '. You won.'}
      </p>
      {end.why.map(w => (
        <p key={w}>{w}</p>
      ))}
      <button type="button" onClick={() => play.restart(play.game.luck)}>
        Try again with the same luck
      </button>
    </section>
  );
}
