import { useState } from 'react';
import { gameData as data, monthName, monthsOfCash, nextWindow, usualMonthlyNet, windowOpen } from '../sim';
import { money, signed } from './parts';
import { Company } from './screens/Company';
import { useGame, type Play } from './useGame';

export function App() {
  const play = useGame();
  const s = play.game;
  return (
    <>
      <TopBar play={play} />
      <main>
        <div className="screen">{s.outcome ? <TheEnd play={play} /> : <Company play={play} />}</div>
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
              {signed(net)} a month{left !== null && `, gone in ${left} months`}
            </small>
          </div>
          <div>
            <dt>{world.name} window</dt>
            <dd>{open ? 'Open now' : `${wait} ${wait === 1 ? 'month' : 'months'}`}</dd>
            <small>{open ? `next ${monthName(data, nextWindow(world, s.month + 1))}` : monthName(data, nextWindow(world, s.month))}</small>
          </div>
        </dl>
        <div className="go">
          <button type="button" disabled={!!s.outcome} onClick={play.next}>
            Next month
          </button>
          <button type="button" className="quiet" disabled={!!s.outcome} onClick={play.skipAhead}>
            Skip until something needs me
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
      <p className="lead">{monthName(data, end.month)}</p>
      {end.why.map(w => (
        <p key={w}>{w}</p>
      ))}
      <button type="button" onClick={() => play.restart(play.game.luck)}>
        Try again with the same luck
      </button>
    </section>
  );
}
