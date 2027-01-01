import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  aliveNeeded, everybody, foundNow, marketOpen, metalWaits, newcomersOpen, salesOpen, sentThisMonth, toursOpen, tradeOpen, bedsIn, bodyOf, buysForTown, cardOf, checkData, crates, freePads, monthName, cashAhead, isOpen, matters, nextFar, peopleOn, placeOf, placesOn, townName, townsOn, nextWindow, openIdeas, planMonth, rulesFor, shortMonth, troubled, windowOpen, worldOf,
  type GameState, type Idle, type Need,
} from '../sim';
import { data } from './data';
import { Ahead, Floating } from './panels/Ahead';
import { AlarmCard, AlarmOver, NextStep } from './panels/Alarm';
import { BuildingCard, CrateTray, PlaceCard, type Placing } from './panels/Base';
import { Company } from './panels/Company';
import { Crisis, crisisEnded, CrisisReport } from './panels/Crisis';
import { Decision, StillGoing, type Answered } from './panels/Decision';
import { EarthCard } from './panels/Earth';
import { HoldPanel, OnTheirOwn, TheEnd } from './panels/Hold';
import { freshDraft, Launch, type Draft } from './panels/Launch';
import { Market } from './panels/Market';
import { Menu } from './panels/Menu';
import { OutpostCard } from './panels/Moon';
import { Now } from './panels/Now';
import { Strip } from './panels/Strip';
import { Town } from './panels/Town';
import { Explore } from './panels/Explore';
import { Found } from './panels/Found';
import { Celebration, Towns } from './panels/Towns';
import { MayorPanel } from './panels/Mayor';
import { Welcome } from './panels/Welcome';
import { Needs } from './panels/Needs';
import { ProjectCard } from './panels/Projects';
import { Settlers } from './panels/Settlers';
import { EarthSleeps, Silence, silenceEnded, SilenceOver } from './panels/Silence';
import { Shop } from './panels/Shop';
import { Tours } from './panels/Tours';
import { Trade } from './panels/Trade';
import { HeightCard, HolidayCard } from './panels/Clouds';
import { DrillCard, RadiationCard, SeaCard } from './panels/Deep';
import { LakeCard, TankerCard, WarmthCard } from './panels/Lake';
import { JunctionCard, LightCard, ShiftCard, TrainCard } from './panels/Rails';
import { nextGoal, PORT, PortCard, SkyCard, skyIsOpen } from './panels/Sky';
import { Research } from './panels/Research';
import { endedNow, RaceOver, Rival } from './panels/Rival';
import { Special } from './panels/Special';
import { Crew } from './panels/Crew';
import { Missions } from './panels/Missions';
import { MuteButton } from './panels/Sound';
import { Workshop, type Tab } from './panels/Workshop';
import { money, signed } from './parts';
import { Face } from './scene/Face';
import { SolarSystem } from './scene/SolarSystem';
import { Spaceport, useLeaving } from './scene/Spaceport';
import { DeepTown } from './scene/DeepTown';
import { WorldMap } from './scene/WorldMap';
import { BigShow } from './scene/Show';
import { useGame, type Play } from './useGame';
import { useStage } from './useStage';

const HOME = data.worlds[0].id;
/** The launch site. It is a place to look at, not a world with rules of its own. */
const EARTH = 'earth';
/** The map of the solar system, which can be seen once the way to the port is open. */
const SKY = 'sky';
const mistakes = checkData(data);
/** Screens that need somebody on Earth, and what they are called. */
const NEEDS_EARTH: Partial<Record<Screen, string>> = { missions: 'Missions', special: 'Missions', workshop: 'Workshop', company: 'Company', market: 'Market', trade: 'Market', tours: 'Market', shop: 'Market', settlers: 'Settlers', rival: 'The other company', crisis: 'Great crises', load: 'Load ships', send: 'Load ships' };

export type Screen = 'missions' | 'crew' | 'company' | 'workshop' | 'load' | 'research' | 'hold' | 'menu' | 'send' | 'town' | 'explore' | 'towns' | 'mayor' | 'special' | 'rival' | 'crisis' | 'market' | 'trade' | 'tours' | 'shop' | 'silence' | 'settlers';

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
  /** the square of a sea that is chosen */
  const [sea, setSea] = useState<number | null>(null);
  /** every building on frozen ground shows how warm it is */
  const [warm, setWarm] = useState(false);
  const [bench, setBench] = useState<Tab>('rockets');
  /** the world on the map */
  const [chosen, setPlace] = useState(s.month < worldOf(data, HOME).windows.firstMonth ? EARTH : HOME);
  // Going back in time or starting again can take a town away.
  const place = chosen === EARTH || (chosen === SKY && skyIsOpen()) || data.worlds.some(w => w.id === chosen && isOpen(w)) ? chosen : HOME;
  const earth = place === EARTH;
  const sky = place === SKY;
  /** a place without a town to look after */
  const away = earth || sky;
  /** the world that is chosen on the map of the solar system */
  const [star, setStar] = useState<string | null>(null);
  const goal = placeOf(data, star ?? nextGoal(s))!;
  /** the luck number of the game whose opening card was closed */
  const [welcomed, setWelcomed] = useState('');
  const [reply, setAnswered] = useState<Answered | null>(null);
  // Whoever lets time go on has read enough.
  const answered = reply?.month === s.month ? reply : null;
  /** the month of the decision that the player wants to think about */
  const [waitWith, setWaitWith] = useState(0);
  /** the town whose mayor is on the screen */
  const [ruled, setRuled] = useState(HOME);
  /** the month in which the player closed the celebration */
  const [cheered, setCheered] = useState(0);
  const [admired, setAdmired] = useState(0);
  /** the month in which the player closed the card about a race */
  const [raced, setRaced] = useState(0);
  /** the end of a game that the player has put away, to look around */
  const [gone, setGone] = useState<GameState['outcome']>(null);
  /** the last page */
  const [read, setRead] = useState(0);
  /** and the card about a crisis that is over */
  const [reported, setReported] = useState(0);
  const view = worldOf(data, away ? HOME : place);
  const body = bodyOf(view);
  const sisters = townsOn(data, s, body);
  const homes = townsOn(data, s, HOME);
  const passed = s.passed.some(p => p.world === HOME);
  const c = s.colonies[view.id];
  const viewRules = rulesFor(data, s, view.id);
  const leaving = useLeaving(s);
  const [show, endShow] = useStage(play, away ? place : body);
  const plan = useMemo(() => planMonth(viewRules, c, s.month), [viewRules, c, s.month]);
  const idle = useMemo(() => new Map<string, Idle>(plan.idle.map(i => [i.machine.id, i.why])), [plan]);
  /** towns that no ship has left for in this window */
  const unsent = homes.filter(w => !sentThisMonth(s, w.id));
  const homeLoads = !s.outcome && s.hold?.world !== HOME && windowOpen(world, s.month) && unsent.length > 0;
  /** other far worlds whose window is open now */
  const others = s.outcome ? [] : data.worlds.filter(w => !w.of && w.id !== HOME && w.windows.everyMonths > 1 && isOpen(w) && windowOpen(w, s.month));
  const canLoad = !s.silence && (homeLoads || others.length > 0);
  const targets = [...(homeLoads ? homes : []), ...others];
  /** those that nobody but the player can send a ship to */
  const mine = homeLoads ? unsent.filter(w => !buysForTown(s, w.id)) : [];
  /** a crew on another far world that waits for a ship */
  const hungry = others.filter(w => peopleOn(s, w.id) > 0 && !buysForTown(s, w.id) && !s.flights.some(f => f.world === w.id && f.launched === s.month));
  /** the town that the loading screen is about: the one being loaded, the one on the map, or the first that still waits */
  const loading = targets.find(w => draft.month === s.month && draft.world === w.id) ?? (away ? undefined : targets.find(w => w.id === view.id && (w.windows !== world.windows || unsent.includes(w)))) ?? mine[0] ?? hungry[0] ?? (homeLoads ? unsent[0] : others[0]) ?? worldOf(data, HOME);
  const loadWorld = worldOf(rulesFor(data, s, loading.id), loading.id);
  const clear = () => {
    setPlacing(null);
    setSpot(null);
    setSea(null);
  };
  const open = (x: Screen) => {
    clear();
    setScreen(screen === x ? null : x);
  };
  const shut = () => setScreen(null);
  /** the loading screen for one far world */
  const load = (id: string) => {
    clear();
    if (draft.world !== id || draft.month !== s.month) setDraft(freshDraft(s.month, id));
    setScreen('load');
  };
  /** crates that wait for the player. A mayor unpacks those that came on a ship. */
  const waits = (id: string) => crates(s.colonies[id]).filter(m => !s.mayors[id] || m.outUntil > 0).length;
  const packed = (id: string) => placesOn(s, id).reduce((n, x) => n + waits(x), 0);
  const waiting = Object.keys(s.colonies).reduce((n, id) => n + waits(id), 0);
  const askMayor = (id: string) => {
    clear();
    setRuled(id);
    setScreen('mayor');
  };
  const visit = (id: string) => {
    shut();
    clear();
    setPlace(id);
  };
  /** From "What now?" to the place where something can be done about it. */
  const goTo = (n: Need) => {
    const id = n.world ?? HOME;
    if (n.where === 'load') load(id);
    else if (n.where === 'sky') visit(SKY);
    else if (n.where === 'world' || n.where === 'unpack' || n.where === 'town' || n.where === 'explore') {
      visit(id);
      const crate = crates(s.colonies[id]).find(m => !s.mayors[id] || m.outUntil > 0);
      if (n.where === 'unpack' && crate) setPlacing({ machine: crate.id, cargo: crate.cargo });
      if (n.where === 'town' || n.where === 'explore') setScreen(n.where);
      if (n.where === 'world') setTimeout(() => pointAt(CARDS[n.id.split('/')[0]] ?? '.needs') || pointAt('.needs'), 60);
    } else {
      clear();
      setScreen(n.where);
    }
  };
  // In an emergency, look at the town where it happens.
  const alarmAt = s.alarm?.world;
  useLayoutEffect(() => {
    if (alarmAt) visit(alarmAt);
  }, [alarmAt]);
  const alarm = s.alarm && s.alarm.world === place && !play.running ? s.alarm : null;
  /** The building that needs a team most, unless the player has chosen one. */
  const findTrouble = () => {
    const { at } = s.alarm!;
    if (spot === null || !at[spot]) setSpot(troubled(s.alarm!).sort((a, b) => at[b].strength - at[a].strength || at[b].trapped - at[a].trapped)[0]);
    setTimeout(() => pointAt('.alarm .target'), 60);
  };
  // When a ship lands, look at the place where it lands, unless a mayor unpacks it.
  const last = useRef(s);
  useEffect(() => {
    const old = last.current;
    last.current = s;
    if (s.month !== old.month + 1) return;
    // Somebody needs help. The card about it opens by itself, once.
    if (s.special && s.special.id !== old.special?.id && !s.alarm) {
      clear();
      setScreen('special');
      return;
    }
    const there = data.worlds.find(w => !s.mayors[w.id] && s.colonies[w.id].parked?.landed === s.month && old.colonies[w.id]?.parked?.landed !== s.month);
    // An emergency comes first.
    if (there && !s.alarm) visit(there.id);
  });
  // A building that was just placed or moved away is no longer waiting for a square.
  const active = placing && c.machines.some(m => m.id === placing.machine) ? placing : null;
  const looking = !alarm && !active && spot !== null ? c.machines.find(m => m.spot === spot) : undefined;

  const passedNow = s.passed.some(p => p.month === s.month);
  const lastPage = read !== s.month && silenceEnded(s) !== null;
  /** Nobody on Earth answers, so this screen has to wait. */
  const asleep = s.silence && screen ? NEEDS_EARTH[screen] : undefined;
  const find = admired !== s.month && !passedNow ? foundNow(data, s) : undefined;
  /** Somebody was first this month. When the test is passed, that card says it. */
  const raceEnded = raced !== s.month && !passedNow && !find && endedNow(s).length > 0;
  const crisisOver = !raceEnded && !find && !(cheered !== s.month && passedNow) && reported !== s.month && crisisEnded(s) !== null;
  const next = () => {
    const more = crates(c).filter(m => m.id !== active?.machine);
    const same = more.find(m => m.cargo === active?.cargo);
    setSpot(null);
    setPlacing(same ? { machine: same.id, cargo: same.cargo } : null);
  };

  return (
    <div className={`app at-${away ? place : body} ${!away && c.floats ? `high-${c.floats.at}` : ''} ${!away && c.rails ? `lead-${c.rails.lead}` : ''} ${screen ? 'covered' : ''} ${alarm ? 'alarmed' : ''} ${s.silence ? (s.silence.dead ? 'silent dead' : 'silent') : ''}`}>
      <TopBar play={play} canLoad={canLoad} sent={!homeLoads || mine.length === 0 || unsent.length < homes.length} openLoad={() => open('load')} waiting={waiting} help={alarm && !screen ? findTrouble : null} calls={s.outcome ? 'How it ended' : s.alarm ? 'Emergency' : 'Decide'} decide={s.outcome ? () => { shut(); setGone(null); } : s.alarm ? () => { visit(s.alarm!.world); } : s.card && !answered ? () => { shut(); setWaitWith(0); } : null} />
      <Rail silent={!!s.silence} screen={screen} passed={passed} full={metalWaits(data, s)} open={open} canLoad={canLoad} mustLoad={canLoad && mine.length + hungry.length > 0} free={freePads(s).length} hiring={s.applicants.length > 0 && !s.silence} wish={s.suggested.length > 0} home={() => (away || body === HOME ? shut() : visit(HOME))} idleLab={s.tech.plan.length === 0 && openIdeas(data, s).length > 0} />
      <main>
        <nav className="planets" aria-label="Worlds">
          <button type="button" className={earth ? 'on' : ''} aria-pressed={earth} onClick={() => visit(EARTH)}><i className="blue" />Earth</button>
          {data.worlds.filter(w => !w.of && isOpen(w)).sort((a, b) => a.travelMonths - b.travelMonths).map(w => (
            <button key={w.id} type="button" className={!away && w.id === body ? 'on' : ''} aria-pressed={!away && w.id === body} onClick={() => visit(w.id)}>
              <i style={{ background: w.colour }} />{w.name[0].toUpperCase() + w.name.slice(1)}
              {(away || w.id !== body) && packed(w.id) > 0 && <b className="count" aria-label="crates to unpack">{packed(w.id)}</b>}
            </button>
          ))}
          {skyIsOpen() && <button type="button" className={sky ? 'on' : ''} aria-pressed={sky} aria-label="The solar system" onClick={() => visit(SKY)}><i className="sun" />Beyond</button>}
        </nav>
        <Ahead game={s} />
        {!away && sisters.length > 1 && (
          <nav className="sisters" aria-label={`Towns on ${worldOf(data, body).name}`}>
            {sisters.map(w => {
              const x = s.colonies[w.id];
              const crowd = waits(w.id);
              return (
                <button key={w.id} type="button" className={w.id === place ? 'on' : ''} aria-pressed={w.id === place} onClick={() => visit(w.id)}>
                  {s.mayors[w.id] && <Face look={s.mayors[w.id].look} size={24} />}
                  {townName(w)} <small>{x.people}</small>
                  {x.people > 0 && x.shortNow.length > 0 && <i className="alert" role="img" aria-label="something runs short" />}
                  {crowd > 0 && x.people > 0 && w.id !== place && <b className="count" aria-label="crates to unpack">{crowd}</b>}
                </button>
              );
            })}
          </nav>
        )}
        <Floating game={s} />
        {earth ? <Spaceport game={s} leaving={leaving} choose={() => open(s.silence ? 'silence' : 'missions')} /> : sky ? <SolarSystem game={s} port={PORT} chosen={goal.id} choose={setStar} /> : view.ice ? (
          <DeepTown game={s} world={view} idle={idle} placing={active} chosen={active || looking || (alarm && spot !== null && alarm.at[spot]) ? spot : null} onChoose={i => { setSea(null); if (!active && spot === i) setSpot(null); else setSpot(i); }} onMelt={i => { if (!play.running) play.act({ do: 'melt', world: view.id, spot: i }); }} sea={sea} onSea={i => { setSpot(null); setSea(sea === i ? null : i); }} />
        ) : <WorldMap game={s} world={view} idle={idle} placing={active} chosen={active || looking || (alarm && spot !== null && alarm.at[spot]) ? spot : null} onChoose={i => { if (!active && spot === i) setSpot(null); else setSpot(i); }} warm={warm} />}
        {!away && !alarm && <CrateTray game={s} world={view} placing={active} choose={p => { shut(); setSpot(null); setPlacing(p); }} />}
      </main>
      <aside>
        {alarm ? (
          <AlarmCard key={s.month} play={play} spot={spot} choose={setSpot} />
        ) : active ? (
          <PlaceCard play={play} world={view} rules={viewRules} placing={active} spot={spot} done={next} cancel={clear} show={setSpot} />
        ) : looking ? (
          <BuildingCard play={play} world={view} rules={viewRules} plan={plan} machine={looking} why={idle.get(looking.id)} move={() => { setPlacing({ machine: looking.id, cargo: looking.cargo }); setSpot(null); }} close={() => setSpot(null)} sky={() => visit(SKY)} />
        ) : null}
        {s.hold && <OnTheirOwn game={s} world={world} />}
        {!alarm && !active && !looking && <Now key={s.luck} play={play} go={goTo} race={() => open('rival')} crisis={() => open('crisis')} silence={() => open('silence')} first={!play.running && s.card && !answered && waitWith === s.month ? { title: cardOf(data, s.card.id).title.replace('{who}', 'Somebody'), verb: 'Decide', act: () => { shut(); setWaitWith(0); } } : null} />}
        {sky && !alarm && <><SkyCard play={play} place={goal} visit={visit} />{goal.trip && <PortCard game={s} visit={() => visit(PORT)} />}</>}
        {earth && s.silence && !alarm && <section className="card earth"><h2>Earth does not answer</h2><p>{s.silence.dead ? 'Nobody has heard anything from there since the line went dead.' : 'Somebody sits beside the telephone, and is not allowed to touch it.'}</p><button type="button" className="btn" onClick={() => open('silence')}>Look after the fleet</button></section>}
        {earth && !s.silence && <EarthCard play={play} jobs={() => open('missions')} satellite={() => { setBench('satellites'); setScreen('workshop'); }} />}
        {!away && !alarm && view.peopleLiveHere && <Strip game={s} world={view} plan={plan} town={() => open('town')} mayor={() => askMayor(view.id)} explore={() => open('explore')} />}
        {!away && !alarm && !active && !looking && view.floats && c.people > 0 && <><HeightCard key={`h${s.luck}`} play={play} world={view} /><HolidayCard key={`b${s.luck}`} play={play} world={view} /></>}
        {!away && !alarm && !active && !looking && view.rolls && c.rails && c.people > 0 && <><JunctionCard key={`j${s.luck}`} play={play} world={view} /><TrainCard key={`t${s.luck}`} play={play} world={view} /><LightCard game={s} world={view} /><ShiftCard play={play} world={worldOf(viewRules, view.id)} /></>}
        {!away && !alarm && !active && !looking && view.ice && c.people > 0 && <>{sea !== null && <SeaCard key={`w${s.luck}`} play={play} world={view} spot={sea} choose={setSea} />}<DrillCard key={`i${s.luck}`} play={play} world={view} /><RadiationCard key={`r${s.luck}`} play={play} world={view} />{sea === null && <SeaCard key={`s${s.luck}`} play={play} world={view} spot={null} choose={setSea} />}</>}
        {!away && !alarm && !active && !looking && view.heat && c.people > 0 && <><WarmthCard key={`m${s.luck}`} play={play} world={view} shown={warm} show={setWarm} look={setSpot} />{view.lake && c.lake && <><LakeCard key={`l${s.luck}`} play={play} world={view} /><TankerCard play={play} world={view} /></>}</>}
        {away || alarm ? null : view.supplyLine ? <OutpostCard game={s} world={view} plan={plan} send={() => (view.windows.everyMonths > 1 ? load(view.id) : open('send'))} sky={() => visit(SKY)} /> : view.peopleLiveHere ? <Needs game={s} world={worldOf(viewRules, view.id)} rules={viewRules} plan={plan} /> : null}
        {!away && !alarm && <ProjectCard play={play} world={view} />}
        {!alarm && <News play={play} />}
      </aside>
      <AlarmOver play={play} />
      {!play.running && !s.outcome && !s.alarm && (answered || (s.card && !screen && waitWith !== s.month && !find && !raceEnded && !crisisOver && !lastPage && !(cheered !== s.month && passedNow))) && <Decision play={play} answered={answered} setAnswered={setAnswered} wait={() => setWaitWith(s.month)} />}
      {welcomed !== s.luck && s.month === 1 && play.moves.length === 0 && <Welcome play={play} close={() => setWelcomed(s.luck)} />}
      {s.outcome && !screen && gone !== s.outcome ? <TheEnd play={play} hide={() => setGone(s.outcome)} /> : null}
      {!s.outcome && !screen && !play.running && cheered !== s.month && passedNow && <Celebration game={s} towns={() => { setCheered(s.month); open('towns'); }} close={() => setCheered(s.month)} />}
      {!s.outcome && !s.alarm && !screen && !play.running && find && <Found key={find.id} game={s} tech={find} research={() => { setAdmired(s.month); open('research'); }} close={() => setAdmired(s.month)} />}
      {!s.outcome && !s.alarm && !screen && !play.running && raceEnded && <RaceOver game={s} close={() => setRaced(s.month)} look={() => { setRaced(s.month); open('rival'); }} />}
      {!s.outcome && !s.alarm && !screen && !play.running && crisisOver && <CrisisReport game={s} close={() => setReported(s.month)} />}
      {!s.outcome && !screen && !play.running && lastPage && <SilenceOver play={play} close={() => setRead(s.month)} />}
      {show && <BigShow key={show.key} show={show} end={endShow} />}
      {asleep && <EarthSleeps game={s} title={asleep} fleet={() => setScreen('silence')} close={shut} />}
      {screen === 'silence' && <Silence play={play} visit={visit} close={shut} />}
      {!asleep && <>
      {screen === 'company' && <Company play={play} close={shut} />}
      {screen === 'missions' && <Missions play={play} close={shut} draw={() => { setBench('rockets'); setScreen('workshop'); }} help={() => setScreen('special')} />}
      {screen === 'special' && s.special && !play.running && <Special key={s.special.id} play={play} close={shut} draw={() => { setBench('rockets'); setScreen('workshop'); }} pads={() => setScreen('missions')} />}
      {screen === 'workshop' && <Workshop play={play} close={shut} tab={bench} setTab={setBench} />}
      {screen === 'crew' && <Crew play={play} close={shut} />}
      {screen === 'rival' && <Rival play={play} close={shut} />}
      {screen === 'crisis' && <Crisis play={play} close={shut} />}
      {screen === 'market' && marketOpen(data, s) && <Market play={play} visit={id => { shut(); visit(id); }} tab={setScreen} close={shut} />}
      {screen === 'trade' && tradeOpen(data, s) && <Trade play={play} tab={setScreen} close={shut} />}
      {screen === 'tours' && toursOpen(data, s) && <Tours play={play} tab={setScreen} close={shut} />}
      {screen === 'shop' && salesOpen(data, s) && <Shop play={play} tab={setScreen} draw={() => { setBench('rockets'); setScreen('workshop'); }} close={shut} />}
      {screen === 'settlers' && newcomersOpen(data, s) && <Settlers play={play} visit={visit} towns={() => setScreen('towns')} close={shut} />}
      {screen === 'research' && <Research play={play} close={shut} />}
      {screen === 'towns' && passed && <Towns silence={() => setScreen('silence')} play={play} home={worldOf(data, HOME)} visit={visit} mayor={askMayor} trade={() => setScreen('trade')} settlers={() => setScreen('settlers')} explore={() => { visit(HOME); setScreen('explore'); }} close={shut} />}
      {screen === 'mayor' && passed && s.colonies[ruled] && <MayorPanel key={ruled} play={play} world={worldOf(data, ruled)} close={shut} />}
      {screen === 'hold' && !passed && <HoldPanel play={play} world={world} close={shut} />}
      {screen === 'send' && !away && body !== HOME && <Launch play={play} world={worldOf(viewRules, view.id)} draft={draft.month === s.month && draft.world === view.id ? draft : freshDraft(s.month, view.id)} setDraft={setDraft} close={shut} />}
      {screen === 'town' && !away && c.people > 0 && <Town play={play} world={view} close={shut} />}
      {screen === 'explore' && !away && c.people > 0 && c.land.length > 1 && <Explore play={play} world={view} visit={visit} close={shut} />}
      {screen === 'menu' && <Menu play={play} close={shut} />}
      {screen === 'load' && canLoad && <Launch key={loading.id} play={play} world={loadWorld} towns={targets} draft={draft.month === s.month && draft.world === loading.id ? draft : freshDraft(s.month, loading.id)} setDraft={setDraft} close={shut} />}
      </>}
    </div>
  );
}

/** Money that has just moved: what the player spent, or what a customer paid. It shows beside the cash for a moment. */
function useGain(s: GameState): { key: number; amount: number } | null {
  const before = useRef(s);
  const [gain, setGain] = useState<{ key: number; amount: number } | null>(null);
  useEffect(() => {
    const old = before.current;
    before.current = s;
    if (old.luck !== s.luck || old.level !== s.level) return;
    const paid = old.pads.reduce((n, p) => n + (p.job?.kind === 'mission' && p.job.endsMonth <= s.month && !s.news.some(x => x.month === s.month && x.title === `${p.job!.kind === 'mission' ? p.job!.rocket.name : ''} was lost`) ? p.job.toCome : 0), 0);
    const amount = s.month === old.month ? s.cash - old.cash : s.month === old.month + 1 && s.tally.jobs > old.tally.jobs ? paid : 0;
    if (Math.abs(amount) < 1) return;
    const key = performance.now();
    setGain({ key, amount });
    setTimeout(() => setGain(g => (g?.key === key ? null : g)), 1700);
  }, [s]);
  return gain;
}

function TopBar({ play, canLoad, sent, openLoad, waiting, help, calls, decide }: { /** during an emergency on the screen: looks for a building that needs a team */ help: (() => void) | null; calls: string; play: Play; canLoad: boolean; /** a ship has left in this window already, or mayors send all of them */ sent: boolean; openLoad: () => void; waiting: number; decide: (() => void) | null }) {
  const s = play.game;
  const { world } = nextFar(data, s.month, w => matters(s, w));
  const people = peopleOn(s, HOME);
  const { eachMonth, nextPay, runsOut } = useMemo(() => cashAhead(data, s), [s]);
  const open = windowOpen(world, s.month);
  const wait = nextWindow(world, s.month) - s.month;
  const beds = placesOn(s, HOME).reduce((n, id) => n + bedsIn(rulesFor(data, s, id), s.colonies[id]), 0);
  const [asking, setAsking] = useState(0);
  const gain = useGain(s);
  const missed = canLoad && !sent && freePads(s).length > 0;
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
        <div className={s.cash < 0 || runsOut !== null ? 'cash worry' : 'cash'}>
          {gain && <i key={gain.key} className={gain.amount > 0 ? 'gain up' : 'gain'} aria-hidden="true">{signed(gain.amount)}</i>}
          <b>{money(s.cash)}</b>
          <span>{s.silence ? 'stands still' : `${signed(eachMonth)} a month`}</span>
          {s.silence ? null : runsOut !== null && s.cash >= 0 ? <span className="pay worry">Runs out in {shortMonth(data, runsOut)}</span> : nextPay && <span className="pay">+{money(nextPay.millions)} in {shortMonth(data, nextPay.month)}</span>}
        </div>
        <div>
          <b>{s.silence ? `${s.silence.ends - s.month} ${s.silence.ends - s.month === 1 ? 'month' : 'months'}` : open ? 'Open now' : `${wait} ${wait === 1 ? 'month' : 'months'}`}</b>
          <span>{s.silence ? 'without Earth' : open ? `${world.name} window` : `to the ${world.name} window`}</span>
        </div>
        <div>
          <b>{s.silence ? everybody(s) : people} {people === 1 ? 'person' : 'people'}</b>
          <span className={beds < people && !s.silence ? 'worry' : ''}>{s.silence ? `${aliveNeeded(data, s.silence.people)} have to live` : beds < people ? `only ${beds} beds` : `${beds - people} ${beds - people === 1 ? 'bed' : 'beds'} free`}</span>
        </div>
        <MuteButton />
      </div>
      {help ? <NextStep play={play} find={help} /> : <div className="go">
        {asking === s.month && missed ? (
          <div className="card ask">
            <p>The {data.worlds[0].name} window closes this month.</p>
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
            <button type="button" className="btn big" onClick={go}>Go on</button>
            <button type="button" className="link" onClick={play.oneMonth}>Just one month</button>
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
  market: 'M3 21l4 -9h7l4 9zM14 12l3 -4h5l3 7 -7 6M4 25h20',
  hold: 'M14 3l10 4v7c0 6 -4 10 -10 12C8 24 4 20 4 14V7zM9 14l4 4 7 -8',
  towns: 'M2 25h24M4 25v-9l5 -5 5 5v9M14 13l5 -6 5 6v12M8 25v-4h2v4M18 25v-6h2v6',
  silence: 'M3 11h5v10H3zM10 9h6v14h-6zM17 10h4q5 2 5 6 0 4 -5 6h-4zM1 16h1',
  menu: 'M4 7h20M4 14h20M4 21h20',
};

function Rail({ silent, screen, passed, full, open, home, canLoad, mustLoad, free, hiring, wish, idleLab }: { /** nobody on Earth answers */ silent: boolean; /** metal lies on Earth, and nobody sells it */ full: boolean; screen: Screen | null; /** the final test is behind us */ passed: boolean; open: (s: Screen) => void; home: () => void; canLoad: boolean; /** a town waits for the player to send something */ mustLoad: boolean; free: number; hiring: boolean; wish: boolean; idleLab: boolean }) {
  const item = (id: Screen | 'home', name: string, dot = false) => (
    <button key={id} type="button" className={(id === 'home' ? screen === null : screen === id || (id === 'market' && ['trade', 'tours', 'shop'].includes(screen ?? '')) || (id === 'towns' && screen === 'settlers')) ? 'on' : ''} aria-pressed={id === 'home' ? screen === null : screen === id} onClick={() => (id === 'home' ? home() : open(id))}>
      <svg width={28} height={28} viewBox="0 0 28 28" aria-hidden="true"><path d={ICONS[id]} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" /></svg>
      {name}
      {dot && <i className="dot" role="img" aria-label="needs you" />}
    </button>
  );
  return (
    <nav className="card rail">
      {item('home', 'Map')}
      {canLoad && item('load', 'Load', mustLoad)}
      {!silent && item('missions', 'Missions', free > 0)}
      {!silent && item('workshop', 'Workshop')}
      {item('crew', 'Crew', hiring)}
      {item('research', 'Research', idleLab)}
      {!silent && item('company', 'Company', wish)}
      {passed && !silent && item('market', 'Market', full)}
      {passed ? item('towns', 'Towns') : item('hold', 'Final test')}
      {silent && item('silence', 'Fleet')}
      {item('menu', 'Game')}
    </nav>
  );
}

/** Brings a card beside the map into view, and lets it blink once. */
/** The card that a thing on the list "What now?" speaks of. Everything else is on the card about the town itself. */
const CARDS: Record<string, string> = { project: '.great-card', heavy: '.heightcard', rails: '.traincard', junction: '.junction', radiation: '.radcard', melt: '.drillcard', dive: '.seacard', jars: '.seacard', sinking: '.warmcard', frost: '.warmcard', sail: '.lakecard', blip: '.lakecard', cook: '.tankercard', tanks: '.tankercard' };
function pointAt(what: string): boolean {
  const card = document.querySelector(`aside ${what}`);
  if (!card) return false;
  card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  card.classList.add('look');
  setTimeout(() => card.classList.remove('look'), 1600);
  return true;
}

const NEWS = 4;
function News({ play }: { play: Play }) {
  const s = play.game;
  const [all, setAll] = useState(false);
  const list = s.news.filter(n => n.month >= play.since).reverse();
  const shown = list.slice(0, all ? 12 : NEWS);
  return (
    <section className="card news" aria-live="polite">
      <h2>What happened</h2>
      {list.length === 0 ? <p>{s.month === 1 ? `Welcome. The first ${data.worlds[0].name} window opens in ${monthName(data, data.worlds[0].windows.firstMonth)}.` : 'A quiet time.'}</p> : (
        <ul>{shown.map((n, i) => <li key={`${n.month}${n.title}${i}`} className={n.tone}><details><summary>{n.title}</summary><p>{n.text}</p></details></li>)}</ul>
      )}
      {list.length > NEWS && !all && <button type="button" className="link" onClick={() => setAll(true)}>Older news</button>}
      <StillGoing game={s} />
    </section>
  );
}
