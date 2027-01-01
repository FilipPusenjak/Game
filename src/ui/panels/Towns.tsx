// After the final test: all towns of one world, what each is for, how they help each other, and the lorries between them.
import { useState } from 'react';
import { bedsIn, silenceNeeds, canHaveTowns, cargoOf, crates, levelOf, monthName, nextWindow, oldTowns, peopleOn, priceOfTown, raceOf, renovationParts, renovationPrice, rulesFor, townJobOf, townName, townsOn, whyNotHere, whyNotRenovate, wornNow, type GameState, type Load, type TownJob, type World, metalOf, midSentence, newcomersOpen, usualPrice,
} from '../../sim';
import { data } from '../data';
import { Ingot } from '../scene/Ingot';
import { perTonne } from './Market';
import { After, Do, money, More, Panel, Stepper } from '../parts';
import { Face } from '../scene/Face';
import { Confetti } from '../scene/moving';
import { Picture } from '../scene/Picture';
import { shipIcon } from '../scene/Silence';
import { FlagIcon } from '../scene/Vane';
import type { Play } from '../useGame';
import { firstName, MayorsPads, NoFace } from './Mayor';
import { Shared } from './Needs';
import { endedNow } from './Rival';
import { MoodFace } from './Town';
import { MadeHere } from './Trade';

/** One pill for every main job, with a sentence about the one that is chosen. */
export function JobChoice({ chosen, choose, disabled }: { chosen: string | null; choose: (id: string) => void; disabled?: boolean }) {
  const now = data.townJobs.find(j => j.id === chosen);
  return (
    <div className="jobchoice">
      <div className="pills" role="group" aria-label="Main job">
        {data.townJobs.map(j => <button key={j.id} type="button" className={j === now ? 'on' : ''} aria-pressed={j === now} disabled={disabled} onClick={() => choose(j.id)}>{j.name}</button>)}
      </div>
      <small>{now ? sayJob(now) : 'No main job yet. Choose what this town should be good at.'}</small>
    </div>
  );
}
const sayJob = (j: TownJob) => `${j.note} It makes ${midSentence(data, data.trade.wares.find(w => w.id === j.ware)!.name)}.${j.mood ? ` Mood ${j.mood.points > 0 ? '+' : '\u2212'}${Math.abs(j.mood.points)}.` : ''}`;

/** The towns, and the people who would like to live in one. */
export const TownTabs = ({ now, towns, settlers, asks }: { now: 'towns' | 'settlers'; towns: () => void; settlers: () => void; /** somebody waits for an answer */ asks: boolean }) => (
  <div className="tabs">
    <button type="button" className={now === 'towns' ? 'on' : ''} aria-pressed={now === 'towns'} onClick={towns}>Towns</button>
    <button type="button" className={now === 'settlers' ? 'on' : ''} aria-pressed={now === 'settlers'} onClick={settlers}>Settlers{asks && now !== 'settlers' && <i className="dot" role="img" aria-label="somebody asks" />}</button>
  </div>
);

export function Towns({ silence, play, home, visit, mayor, trade, explore, settlers, close }: { /** opens the last test */ silence: () => void; /** opens the groups who want to come */ settlers: () => void; trade: () => void; play: Play; home: World; visit: (id: string) => void; mayor: (id: string) => void; explore: () => void; close: () => void }) {
  const s = play.game;
  const towns = townsOn(data, s, home.id);
  const { most, people, stay } = home.towns!;
  const good = s.colonies[home.id].land.filter((_, i) => !whyNotHere(data, s, home.id, i)).length;
  const more = towns.length < most;
  /** places on other worlds where a crew lives */
  const elsewhere = data.worlds.filter(w => !w.of && w.id !== home.id && w.peopleLiveHere && s.colonies[w.id].people > 0);
  return (
    <Panel wide title={`Towns on ${home.name}`} note={`${peopleOn(s, home.id)} people. Towns share food, air and spare parts by themselves.`} onClose={close}>
      {newcomersOpen(data, s) && <TownTabs now="towns" towns={() => undefined} settlers={settlers} asks={!!s.newcomers.asking} />}
      {!s.silence && <MayorsPads game={s} home={home} />}
      <RenovateAll play={play} />
      <LastTest game={s} open={silence} />
      <div className="townlist">
        {[...towns, ...elsewhere].map(w => <TownCard key={w.id} play={play} world={w} visit={() => visit(w.id)} mayor={() => mayor(w.id)} trade={trade} />)}
        {more && !s.silence && (
          <article className="job newtown">
            <h4>A new town</h4>
            <p>{money(priceOfTown(data, home.id))}, and {people} people from your first town.{good === 0 ? ' A rover has to find a good place first.' : ''}</p>
            <button type="button" className="btn quiet" onClick={explore}>{good > 0 ? `Look at ${good === 1 ? 'the good place' : `${good} good places`}` : 'Explore'}</button>
            <More><p>They take a home, a greenhouse, a reactor and an air maker, and begin again somewhere else. At least {stay} stay behind. {home.name} has room for {most} towns.</p></More>
          </article>
        )}
      </div>
      {towns.filter(w => s.colonies[w.id].people > 0).length > 1 && <More label={<b>Send lorries to another town</b>}><Lorries play={play} towns={towns} /></More>}
    </Panel>
  );
}

/** The last test, and how far away it is. */
function LastTest({ game: s, open }: { game: GameState; open: () => void }) {
  const needs = silenceNeeds(data, s);
  const won = s.silences.some(x => x.won);
  return (
    <button type="button" className="crisisstrip silent lasttest" onClick={open}>
      <span className="shipdot" aria-hidden="true">{shipIcon}</span>
      <span><b>{s.silence ? 'The fleet' : data.silence.name}</b><small>{s.silence ? `Earth is silent until ${monthName(data, s.silence.ends)}` : won ? 'Passed. Your freighters fly on' : needs.find(n => !n.ok)?.words ?? 'Everything is there for the last test'}</small></span>
    </button>
  );
}

/** One button for every town that has become old, as far as the money goes. */
function RenovateAll({ play }: { play: Play }) {
  const s = play.game;
  const old = oldTowns(data, s);
  if (old.length < 2) return null;
  const price = old.reduce((n, w) => n + renovationPrice(data, s.colonies[w.id]), 0);
  if (s.silence) return null;
  return (
    <div className="row renovateall">
      <button type="button" className="btn" disabled={s.cash < price} onClick={() => old.forEach(w => play.act({ do: 'renovate', world: w.id }))}>Renovate {old.length} old towns for {money(price)}</button>
      {s.cash < price && <small>You have {money(Math.floor(Math.max(0, s.cash)))}.</small>}
    </div>
  );
}

function TownCard({ play, world, visit, mayor, trade }: { play: Play; world: World; visit: () => void; mayor: () => void; trade: () => void }) {
  const s = play.game;
  const c = s.colonies[world.id];
  const rules = rulesFor(data, s, world.id);
  const beds = bedsIn(rules, c);
  const job = townJobOf(data, s, world.id);
  const m = s.mayors[world.id];
  const jobs = canHaveTowns(data, s, world.of ?? world.id);
  const vein = world.vein && metalOf(data, world.vein.of);
  const [want, setWant] = useState<string | null>(null);
  const coming = s.flights.find(f => f.world === world.id && f.road);
  const packed = crates(c).length;
  const short = c.shortNow.map(id => data.goods.find(g => g.id === id)!.name.toLowerCase());
  const months = data.settings.towns.newJobMonths;
  const worn = c.people > 0 ? wornNow(data, c) : 0;
  const { asksAt, badAt } = data.settings.wear;
  return (
    <article className="job towncard">
      <header>
        <MoodFace level={levelOf(data, c).id} size={44} />
        <div>
          <h4>{world.of || world.town ? townName(world) : jobs ? 'Your first town' : world.name[0].toUpperCase() + world.name.slice(1)}</h4>
          <p className="note">{c.people === 0 ? (coming ? `The first people arrive in ${monthName(data, coming.lands)}` : 'Nobody lives here') : `${c.people} people, ${beds} beds, ${levelOf(data, c).name}`}</p>
        </div>
        {vein && <span className="townvein"><Ingot colour={vein.colour!} size={30} />{vein.name}</span>}
      </header>
      <MadeHere game={s} world={world} open={trade} />
      {short.length > 0 && c.people > 0 && <p className="problem">Short of {short.join(' and ')}</p>}
      {packed > 0 && c.people > 0 && !m && <p className="problem">{packed} {packed === 1 ? 'crate waits' : 'crates wait'} for a square</p>}
      {worn >= asksAt && (
        <div className="row">
          <span className={worn >= badAt ? 'problem' : 'note'}>{worn}% worn</span>
          <button type="button" className="btn quiet small" disabled={!!whyNotRenovate(data, s, world.id)} onClick={() => play.act({ do: 'renovate', world: world.id })}>{s.silence ? `Mend it with ${renovationParts(data, c).tonnes} t of parts` : `Renovate for ${money(renovationPrice(data, c))}`}</button>
        </div>
      )}
      <div className="row">
        <button type="button" className="btn quiet small" onClick={visit}>Go there</button>
        {c.people > 0 && <button type="button" className="themayor" onClick={mayor} aria-label={m ? `Talk to ${m.name}` : 'Choose a mayor'}>{m ? <Face look={m.look} size={34} /> : <NoFace size={34} />}<b>{m ? firstName(m) : 'No mayor'}</b></button>}
      </div>
      {jobs && (
        <More label={<>Main job: <b>{job ? job.name : 'none'}</b></>}>
          <JobChoice chosen={want ?? job?.id ?? null} choose={id => setWant(id === job?.id ? null : id)} />
          {want ? (
            <div className="row">
              <button type="button" className="btn quiet small" onClick={() => { play.act({ do: 'townJob', world: world.id, job: want }); setWant(null); }}>{`Make this the main job`}</button>
              <small>It takes {months} months to learn.{job ? ` Until then the town has no main job.` : ''}</small>
            </div>
          ) : job && job.from > s.month && <small className="note">They learn it until {monthName(data, job.from)}.</small>}
        </More>
      )}
      {Object.values(c.shared).some(n => Math.abs(n) >= 0.05) && <More label="What it gives and gets"><Shared shared={c.shared} /></More>}
    </article>
  );
}

/** People and crates can move by road. Everything that fills a store moves by itself. */
function Lorries({ play, towns }: { play: Play; towns: World[] }) {
  const s = play.game;
  const [ids, setIds] = useState<[string, string]>([towns[0].id, towns[1].id]);
  const [load, setLoad] = useState<Load>({});
  const [from, to] = ids.map(id => towns.find(w => w.id === id) ?? towns[0]);
  const c = s.colonies[from.id];
  const there = s.colonies[to.id];
  const settler = data.cargo.find(x => x.type === 'people')!;
  const waiting = [...new Set(crates(c).map(m => m.cargo))].filter(id => !cargoOf(data, id).wearsOutAfterMonths);
  const change = (id: string, n: number) => setLoad({ ...load, [id]: n });
  const pick = (which: 0 | 1, id: string) => {
    const other = ids[1 - which];
    // Choosing the town on the other side turns the lorries round.
    const next: [string, string] = other === id ? [ids[1], ids[0]] : which === 0 ? [id, other] : [other, id];
    setIds(next);
    setLoad({});
  };
  const real = Object.fromEntries(Object.entries(load).filter(([, n]) => n > 0));
  const action = { do: 'convoy' as const, from: from.id, to: to.id, load: real };
  const Choice = ({ which, label }: { which: 0 | 1; label: string }) => (
    <label>{label} <select value={ids[which]} onChange={e => pick(which, e.target.value)}>{towns.filter(w => s.colonies[w.id].people > 0).map(w => <option key={w.id} value={w.id}>{townName(w)}</option>)}</select></label>
  );
  return (
    <section className="lorries">
      <p className="note">People and crates, for {money(data.settings.towns.convoyMillions)}. They arrive next month. To move a building, tap it on the map and pack it first.</p>
      <div className="row"><Choice which={0} label="From" /><Choice which={1} label="to" /></div>
      <ul className="cargo">
        <li><span><b>{settler.plural}</b><small>{c.people} live in {townName(from)}. {townName(to)} has {Math.max(0, bedsIn(rulesFor(data, s, to.id), there) - there.people)} free beds</small></span><Stepper label={settler.plural} value={load[settler.id] ?? 0} most={c.people} onChange={n => change(settler.id, n)} /></li>
        {waiting.map(id => <li key={id}><span><b>{cargoOf(data, id).plural}</b><small>{crates(c).filter(m => m.cargo === id).length} in crates</small></span><Stepper label={cargoOf(data, id).name} value={load[id] ?? 0} most={crates(c).filter(m => m.cargo === id).length} onChange={n => change(id, n)} /></li>)}
      </ul>
      <Do play={play} action={action} then={() => setLoad({})}>Send them to {townName(to)}</Do>
    </section>
  );
}

/** What the player sees on the land map about beginning a town on a place. */
export function BeginTown({ play, home, spot, done }: { play: Play; home: World; spot: number; done: (id: string) => void }) {
  const s = play.game;
  const { names, people, months } = home.towns!;
  const free = names.filter(n => !s.towns.some(t => t.name === n));
  const [name, setName] = useState(free[0] ?? '');
  const [job, setJob] = useState<string | null>(null);
  const why = whyNotHere(data, s, home.id, spot);
  const form = data.exploring.landforms.find(f => f.id === s.colonies[home.id].land[spot].form)!;
  if (why) return <p className="note">{why}</p>;
  const ore = form.town!.vein && data.materials.find(m => m.id === form.town!.vein!.of);
  const action = { do: 'found' as const, world: home.id, spot, name, job };
  return (
    <div className="begin">
      <h3>Begin a town here?</h3>
      <p>{form.town!.words}</p>
      {ore && <p className="veinhere"><Ingot colour={ore.colour!} size={34} /><span><b>{ore.name}</b> lies under it: {perTonne(usualPrice(rulesFor(data, s), ore.id))} a tonne</span></p>}
      <label htmlFor="townname">Name</label>
      <div className="row">
        <input id="townname" value={name} maxLength={18} onChange={e => setName(e.target.value)} />
        {free.length > 1 && <button type="button" className="btn quiet" onClick={() => setName(free[(free.indexOf(name) + 1) % free.length])}>Another name</button>}
      </div>
      <JobChoice chosen={job} choose={id => setJob(id === job ? null : id)} />
      <Do play={play} action={action} then={() => done(`${home.id}-${s.towns.filter(t => t.of === home.id).length + 2}`)}>Begin it for {money(priceOfTown(data, home.id))}</Do>
      <small>{people} people leave {home.town ?? 'your first town'} and arrive after {months} months.</small>
      <After play={play} action={action} />
    </div>
  );
}

/** The great day: the final test is passed, and the game goes on. */
/** Who was first in the races that ended this month. */
function RaceLine({ s }: { s: GameState }) {
  const [id] = endedNow(s);
  if (!id) return null;
  const race = raceOf(data, id);
  return <p className="theirdate"><FlagIcon theirs={s.rival.over[id].first === 'they'} size={24} />{s.rival.over[id].first === 'you' ? `You were first, and ${data.rival.boss} says: “${race.sulk}”` : `${data.rival.short} was first.`}</p>;
}

export function Celebration({ game: s, towns, close }: { game: GameState; towns: () => void; close: () => void }) {
  const p = s.passed[s.passed.length - 1];
  const world = data.worlds.find(w => w.id === p.world)!;
  const years = Math.floor(p.month / 12);
  const cheaper = Math.round(100 * (1 - world.independence!.thenCostsTimes));
  const title = `${world.name} survived without Earth`;
  const facts: [string | number, string][] = [
    [p.alive, `of ${p.of} people alive`],
    [years, 'years'],
    [money(world.independence!.prize.millions), 'prize'],
    [s.tally.jobs, 'jobs flown'],
    [s.tally.rocketsLost, s.tally.rocketsLost === 1 ? 'rocket lost' : 'rockets lost'],
  ];
  return (
    <section className="card decision end won" role="dialog" aria-label={title}>
      <div className="scenery"><Picture art="won" /><Confetti /></div>
      <h2>{title}</h2>
      <p className="note">{monthName(data, p.month)}, {data.levels.find(l => l.id === s.level)!.name.toLowerCase()} game</p>
      <p>{world.windows.everyMonths} months without a single ship. Humanity has two homes now, and this is only the beginning.</p>
      <ul className="facts">{facts.map(([n, words]) => <li key={words}><b>{n}</b><span>{words}</span></li>)}</ul>
      <RaceLine s={s} />
      <h3>What is new</h3>
      <ul className="perks">
        {data.worlds.filter(w => w.opens?.some(n => 'passed' in n && n.passed === world.id)).map(w => <li key={w.id}><b>{w.name}.</b> {w.note} The first window opens in {monthName(data, nextWindow(w, p.month + 1))}.</li>)}
        {canHaveTowns(data, s, world.id) && <li><b>More towns.</b> Begin up to {world.towns!.most - 1} new ones on places that your rovers have seen. Every kind of land gives another map.</li>}
        <li><b>Rare metals.</b> Dig for {midSentence(data, metalOf(data, world.vein!.of).name)} here, and for others under new towns. Empty ships take them home, and you sell them on the Market screen.</li>
        <li><b>Settlers, guests and customers.</b> Groups of people ask for a home here and pay for it. Liners bring guests. Others buy your rockets and ideas.</li>
        <li><b>Your own company.</b> Buy it back from your investors, part by part. Then nobody takes your cash in January.</li>
        <li><b>Main jobs.</b> Every town can be best at one thing: {data.townJobs.map(j => j.name.toLowerCase()).join(', ')}.</li>
        <li><b>Mayors.</b> Every town can get one, who builds, orders ships and handles small emergencies, so that you have time for the rest.</li>
        <li><b>Less to fear.</b> Investors no longer mind a window without ships to {world.name}. The game ends only if you go bankrupt, or if nobody is left alive away from Earth.</li>
        {cheaper > 0 && <li><b>Life is cheaper.</b> Everybody who lives away from Earth costs you {cheaper}% less.</li>}
        <li><b>And more to look after.</b> From now on towns get old, and you renovate them. Great crises grow faster too.</li>
      </ul>
      <div className="row stay">
        <button type="button" className="btn" onClick={towns}>Plan a second town</button>
        <button type="button" className="btn quiet" onClick={close}>Look around</button>
      </div>
    </section>
  );
}
