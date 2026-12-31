import { useEffect, useMemo, useRef, useState } from 'react';
import {
  bedsIn, checkData, crates, freePads, monthName, cashAhead, needsYou, nextWindow, openIdeas, planMonth, rulesFor, shortMonth, windowOpen, worldOf,
  type Idle,
} from '../sim';
import { data } from './data';
import { Ahead, Floating } from './panels/Ahead';
import { AlarmCard, AlarmOver } from './panels/Alarm';
import { BuildingCard, CrateTray, PlaceCard, type Placing } from './panels/Base';
import { Company } from './panels/Company';
import { Decision, StillGoing, type Answered } from './panels/Decision';
import { EarthCard } from './panels/Earth';
import { HoldPanel, OnTheirOwn, TheEnd } from './panels/Hold';
import { freshDraft, Launch, type Draft } from './panels/Launch';
import { Menu } from './panels/Menu';
import { OutpostCard } from './panels/Moon';
import { MoodCard, Town } from './panels/Town';
import { Explore, ExploreCard } from './panels/Explore';
import { Welcome } from './panels/Welcome';
import { Needs } from './panels/Needs';
import { ProjectCard } from './panels/Projects';
import { Research } from './panels/Research';
import { Crew } from './panels/Crew';
import { Missions } from './panels/Missions';
import { Workshop, type Tab } from './panels/Workshop';
import { money, signed } from './parts';
import { Spaceport, useLeaving } from './scene/Spaceport';
import { WorldMap } from './scene/WorldMap';
import { useGame, type Play } from './useGame';

const HOME = data.worlds[0].id;
/** The launch site. It is a place to look at, not a world with rules of its own. */
const EARTH = 'earth';
const mistakes = checkData(data);

export type Screen = 'missions' | 'crew' | 'company' | 'workshop' | 'load' | 'research' | 'hold' | 'menu' | 'send' | 'town' | 'explore';

export function App() {
  if (mistakes.length > 0) {
    return (
      <main className="mistakes card">
        <h1>The data files have {mistakes.length === 1 ? 'a mistake' : `${mistakes.length} mistakes`}</h1>
        <ul>{mistakes.map(m => <li key={m}>{m}</li>)}</ul>
      </main>
    );
  }
  return <Game />;
}

function Game() {
  const play = useGame();
  const s = play.game;
  const rules = rulesFor(data, s, HOME);
  const world = worldOf(rules, HOME);
  const [screen, setScreen] = useState<Screen | null>(null);
  const [draft, setDraft] = useState<Draft>(() => freshDraft(0, HOME));
  const [placing, setPlacing] = useState<Placing | null>(null);
  const [spot, setSpot] = useState<number | null>(null);
  const [bench, setBench] = useState<Tab>('rockets');
  /** the world on the map */
  const [place, setPlace] = useState(s.month < worldOf(data, HOME).windows.firstMonth ? EARTH : HOME);
  const earth = place === EARTH;
  /** the luck number of the game whose opening card was closed */
  const [welcomed, setWelcomed] = useState('');
  const [answered, setAnswered] = useState<Answered | null>(null);
  /** the month of the decision that the player wants to think about */
  const [waitWith, setWaitWith] = useState(0);
  const view = worldOf(data, earth ? HOME : place);
  const c = s.colonies[view.id];
  const viewRules = rulesFor(data, s, view.id);
  const leaving = useLeaving(s);
  const plan = useMemo(() => planMonth(viewRules, c, s.month), [viewRules, c, s.month]);
  const idle = useMemo(() => new Map<string, Idle>(plan.idle.map(i => [i.machine.id, i.why])), [plan]);
  const canLoad = !s.outcome && s.hold?.world !== HOME && windowOpen(world, s.month) && !s.flights.some(f => f.world === HOME && f.launched === s.month);
  const clear = () => {
    setPlacing(null);
    setSpot(null);
  };
  const open = (x: Screen) => {
    clear();
    setScreen(screen === x ? null : x);
  };
  const shut = () => setScreen(null);
  const waiting = Object.values(s.colonies).reduce((n, x) => n + crates(x).length, 0);
  const visit = (id: string) => {
    shut();
    clear();
    setPlace(id);
  };
  // In an emergency, look at the town where it happens.
  const alarmAt = s.alarm?.world;
  useEffect(() => {
    if (alarmAt) visit(alarmAt);
  }, [alarmAt]);
  const alarm = s.alarm && s.alarm.world === place && !play.running ? s.alarm : null;
  // When a ship lands, look at the place where it lands.
  const last = useRef(s);
  useEffect(() => {
    const old = last.current;
    last.current = s;
    if (s.month !== old.month + 1) return;
    const there = data.worlds.find(w => s.colonies[w.id].parked?.landed === s.month && old.colonies[w.id].parked?.landed !== s.month);
    if (there) visit(there.id);
  });
  // A building that was just placed or moved away is no longer waiting for a square.
  const active = placing && c.machines.some(m => m.id === placing.machine) ? placing : null;
  const looking = !alarm && !active && spot !== null ? c.machines.find(m => m.spot === spot) : undefined;

  const next = () => {
    const more = crates(c).filter(m => m.id !== active?.machine);
    const same = more.find(m => m.cargo === active?.cargo);
    setSpot(null);
    setPlacing(same ? { machine: same.id, cargo: same.cargo } : null);
  };

  return (
    <div className={`app at-${place} ${screen ? 'covered' : ''} ${alarm ? 'alarmed' : ''}`}>
      <TopBar play={play} rules={rules} canLoad={canLoad} openLoad={() => open('load')} waiting={waiting} busy={!!alarm && !screen} calls={s.alarm ? 'Emergency' : 'Decide'} decide={s.alarm ? () => { visit(s.alarm!.world); } : s.card && !answered ? () => { shut(); setWaitWith(0); } : null} />
      <Rail screen={screen} open={open} canLoad={canLoad} free={freePads(s).length} hiring={s.applicants.length > 0} wish={s.suggested.length > 0} home={() => (earth || place === HOME ? shut() : visit(HOME))} idleLab={s.tech.plan.length === 0 && openIdeas(data, s).length > 0} />
      <main>
        <nav className="planets" aria-label="Worlds">
          <button type="button" className={earth ? 'on' : ''} aria-pressed={earth} onClick={() => visit(EARTH)}><i className="blue" />Earth</button>
          {[...data.worlds].reverse().map(w => (
            <button key={w.id} type="button" className={w.id === place ? 'on' : ''} aria-pressed={w.id === place} onClick={() => visit(w.id)}>
              <i style={{ background: w.colour }} />{w.name[0].toUpperCase() + w.name.slice(1)}
              {crates(s.colonies[w.id]).length > 0 && w.id !== place && <b className="count" aria-label="crates to unpack">{crates(s.colonies[w.id]).length}</b>}
            </button>
          ))}
        </nav>
        <Ahead game={s} />
        <Floating game={s} />
        {earth ? <Spaceport game={s} leaving={leaving} choose={() => open('missions')} /> : <WorldMap game={s} world={view} idle={idle} placing={active} chosen={active || looking || (alarm && spot !== null && alarm.at[spot]) ? spot : null} onChoose={i => { if (!active && spot === i) setSpot(null); else setSpot(i); }} />}
        {!earth && !alarm && <CrateTray game={s} world={view} placing={active} choose={p => { shut(); setSpot(null); setPlacing(p); }} />}
      </main>
      <aside>
        {alarm ? (
          <AlarmCard key={s.month} play={play} spot={spot} choose={setSpot} />
        ) : active ? (
          <PlaceCard play={play} world={view} rules={viewRules} placing={active} spot={spot} done={next} cancel={clear} show={setSpot} />
        ) : looking ? (
          <BuildingCard play={play} world={view} rules={viewRules} plan={plan} machine={looking} why={idle.get(looking.id)} move={() => { setPlacing({ machine: looking.id, cargo: looking.cargo }); setSpot(null); }} close={() => setSpot(null)} />
        ) : null}
        {s.hold && <OnTheirOwn game={s} world={world} />}
        {earth && <EarthCard play={play} jobs={() => open('missions')} satellite={() => { setBench('satellites'); setScreen('workshop'); }} />}
        {!earth && !alarm && view.peopleLiveHere && <MoodCard game={s} world={view} plan={plan} open={() => open('town')} />}
        {!earth && !alarm && view.peopleLiveHere && <ExploreCard game={s} world={view} open={() => open('explore')} />}
        {earth || alarm ? null : view.supplyLine ? <OutpostCard game={s} world={view} plan={plan} send={() => open('send')} plans={canLoad ? 1 : 0} /> : view.peopleLiveHere ? <Needs game={s} world={world} rules={rules} plan={plan} /> : null}
        {!earth && !alarm && <ProjectCard play={play} world={view} />}
        <News play={play} />
      </aside>
      <AlarmOver play={play} />
      {!play.running && !s.outcome && !s.alarm && (answered || (s.card && !screen && waitWith !== s.month)) && <Decision play={play} answered={answered} setAnswered={setAnswered} wait={() => setWaitWith(s.month)} />}
      {welcomed !== s.luck && s.month === 1 && play.moves.length === 0 && <Welcome play={play} close={() => setWelcomed(s.luck)} />}
      {s.outcome && !screen ? <TheEnd play={play} /> : null}
      {screen === 'company' && <Company play={play} close={shut} />}
      {screen === 'missions' && <Missions play={play} close={shut} draw={() => { setBench('rockets'); setScreen('workshop'); }} />}
      {screen === 'workshop' && <Workshop play={play} close={shut} tab={bench} setTab={setBench} />}
      {screen === 'crew' && <Crew play={play} close={shut} />}
      {screen === 'research' && <Research play={play} close={shut} />}
      {screen === 'hold' && <HoldPanel play={play} world={world} close={shut} />}
      {screen === 'send' && !earth && view.id !== HOME && <Launch play={play} world={worldOf(viewRules, view.id)} draft={draft.month === s.month && draft.world === view.id ? draft : freshDraft(s.month, view.id)} setDraft={setDraft} close={shut} />}
      {screen === 'town' && !earth && c.people > 0 && <Town play={play} world={view} close={shut} />}
      {screen === 'explore' && !earth && c.people > 0 && <Explore play={play} world={view} close={shut} />}
      {screen === 'menu' && <Menu play={play} close={shut} />}
      {screen === 'load' && canLoad && <Launch play={play} world={world} draft={draft.month === s.month && draft.world === HOME ? draft : freshDraft(s.month, HOME)} setDraft={setDraft} close={shut} />}
    </div>
  );
}

function TopBar({ play, rules, canLoad, openLoad, waiting, busy, calls, decide }: { busy: boolean; calls: string; play: Play; rules: typeof data; canLoad: boolean; openLoad: () => void; waiting: number; decide: (() => void) | null }) {
  const s = play.game;
  const world = data.worlds[0];
  const c = s.colonies[HOME];
  const { eachMonth, nextPay, runsOut } = useMemo(() => cashAhead(data, s), [s]);
  const open = windowOpen(world, s.month);
  const wait = nextWindow(world, s.month) - s.month;
  const beds = bedsIn(rules, c);
  const [asking, setAsking] = useState(0);
  const missed = canLoad && freePads(s).length > 0;
  const go = () => {
    if (missed && asking !== s.month) setAsking(s.month);
    else {
      setAsking(0);
      play.go();
    }
  };
  return (
    <header className="top">
      <div className="card facts">
        <h1>{monthName(data, s.month)}</h1>
        <div className={s.cash < 0 || runsOut !== null ? 'worry' : ''}>
          <b>{money(s.cash)}</b>
          <span>{signed(eachMonth)} a month</span>
          {runsOut !== null && s.cash >= 0 ? <span className="pay worry">Runs out in {shortMonth(data, runsOut)}</span> : nextPay && <span className="pay">+{money(nextPay.millions)} in {shortMonth(data, nextPay.month)}</span>}
        </div>
        <div>
          <b>{open ? 'Open now' : `${wait} ${wait === 1 ? 'month' : 'months'}`}</b>
          <span>{open ? `${world.name} window` : `to the ${world.name} window`}</span>
        </div>
        <div>
          <b>{c.people} {c.people === 1 ? 'person' : 'people'}</b>
          <span className={beds < c.people ? 'worry' : ''}>{beds < c.people ? `only ${beds} beds` : `${beds - c.people} ${beds - c.people === 1 ? 'bed' : 'beds'} free`}</span>
        </div>
      </div>
      {!busy && <div className="go">
        {asking === s.month && missed ? (
          <div className="card ask">
            <p>The {world.name} window closes this month.</p>
            <button type="button" className="btn" onClick={() => { setAsking(0); openLoad(); }}>Load ships</button>
            <button type="button" className="btn quiet" onClick={go}>Send nothing</button>
          </div>
        ) : decide && !play.running ? (
          <button type="button" className="btn big" onClick={decide}>{calls}</button>
        ) : play.running ? (
          <>
            <button type="button" className="btn big" onClick={play.pause}>Pause</button>
            <button type="button" className="link" aria-pressed={play.fast} onClick={() => play.setFast(!play.fast)}>{play.fast ? 'Slower' : 'Faster'}</button>
          </>
        ) : (
          <>
            <button type="button" className="btn big" disabled={!!s.outcome} onClick={go}>Go on</button>
            <button type="button" className="link" disabled={!!s.outcome} onClick={play.oneMonth}>Just one month</button>
          </>
        )}
        {waiting > 0 && asking !== s.month && <small>{waiting} {waiting === 1 ? 'crate is' : 'crates are'} still packed</small>}
      </div>}
    </header>
  );
}

const ICONS: Record<string, string> = {
  home: 'M3 20a11 11 0 0 1 22 0zM11 20v-6h6v6',
  load: 'M14 2c5 4 6 9 6 14l3 4v5h-6l-3 3 -3 -3H5v-5l3 -4C8 11 9 6 14 2zM14 9a2.5 2.5 0 1 0 .01 0',
  company: 'M4 25V9h9v16M13 25V3h11v22M17 8h3M17 13h3M17 18h3M7 14h3M7 19h3M2 25h24',
  missions: 'M14 3v15M9 8l5 -5 5 5M4 25h20M8 25l3 -7h6l3 7',
  workshop: 'M17 4l7 7 -4 1 -9 9 -4 1 1 -4 9 -9zM4 24l4 -4M15 9l4 4',
  crew: 'M14 4a5.5 5.5 0 1 0 .01 0M4 25a10 9 0 0 1 20 0z',
  research: 'M10 3h8M12 3v8L5 23a2 2 0 0 0 2 3h14a2 2 0 0 0 2 -3L16 11V3M8 18h12',
  hold: 'M14 3l10 4v7c0 6 -4 10 -10 12C8 24 4 20 4 14V7zM9 14l4 4 7 -8',
  menu: 'M4 7h20M4 14h20M4 21h20',
};

function Rail({ screen, open, home, canLoad, free, hiring, wish, idleLab }: { screen: Screen | null; open: (s: Screen) => void; home: () => void; canLoad: boolean; free: number; hiring: boolean; wish: boolean; idleLab: boolean }) {
  const item = (id: Screen | 'home', name: string, dot = false, disabled = false) => (
    <button key={id} type="button" className={(id === 'home' ? screen === null : screen === id) ? 'on' : ''} disabled={disabled} aria-pressed={id === 'home' ? screen === null : screen === id} onClick={() => (id === 'home' ? home() : open(id))}>
      <svg width={28} height={28} viewBox="0 0 28 28" aria-hidden="true"><path d={ICONS[id]} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" /></svg>
      {name}
      {dot && <i className="dot" role="img" aria-label="needs you" />}
    </button>
  );
  return (
    <nav className="card rail">
      {item('home', 'Map')}
      {item('load', 'Load', canLoad, !canLoad)}
      {item('missions', 'Missions', free > 0)}
      {item('workshop', 'Workshop')}
      {item('crew', 'Crew', hiring)}
      {item('research', 'Research', idleLab)}
      {item('company', 'Company', wish)}
      {item('hold', 'Final test')}
      {item('menu', 'Game')}
    </nav>
  );
}

function News({ play }: { play: Play }) {
  const s = play.game;
  const list = s.news.filter(n => n.month >= play.since).slice(-7).reverse();
  const needs = s.outcome || play.running ? [] : needsYou(data, s).filter(n => n.urgent);
  return (
    <section className="card news" aria-live="polite">
      {needs.length > 0 && (
        <>
          <h2>Watch out</h2>
          <ul>{needs.map(n => <li key={n.id} className="bad">{n.text}</li>)}</ul>
        </>
      )}
      <h2>What happened</h2>
      {list.length === 0 ? <p>{s.month === 1 ? `Welcome. ${data.worlds[0].name} is empty, and its first window opens in ${monthName(data, data.worlds[0].windows.firstMonth)}. Hire somebody, put your launch pads to work, then press Go on.` : 'A quiet time.'}</p> : (
        <ul>{list.map((n, i) => <li key={`${n.month}${n.title}${i}`} className={n.tone}><b>{n.title}</b> {n.text}</li>)}</ul>
      )}
      <StillGoing game={s} />
    </section>
  );
}
