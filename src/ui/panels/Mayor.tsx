// Choosing a mayor for a town, telling them what they may do, and reading what they did.
import { useMemo, useState } from 'react';
import { candidate, freePads, loadInWords, mayorsPlan, monthName, nextWindow, ofTown, padsFreeBy, styleOf, windowOpen, worldOf, yardsOn, type Action, type GameState, type MayorsOrder, type World } from '../../sim';
import { data } from '../data';
import { money, Panel } from '../parts';
import { Face } from '../scene/Face';
import type { Play } from '../useGame';

type Wish = Extract<Action, { do: 'mayor' }>;
export const firstName = (m: { name: string }) => m.name.split(' ')[0];
const near = (world: World) => world.windows.everyMonths === 1;
/** a crew that a supply line looks after stays as big as it is */
const small = (world: World) => !!world.supplyLine;

/** What the mayors would send if the player pressed "Go on" now. */
export function useMayorsPlan(s: GameState): Record<string, MayorsOrder> {
  return useMemo(() => (Object.values(s.mayors).some(m => m.budget > 0) && !s.outcome && !s.alarm ? mayorsPlan(data, s) : {}), [s]);
}

/** One sentence about the ships a mayor will send this month. */
export function orderInWords(name: string, order: MayorsOrder): string {
  if ('why' in order) return `${name} will send for nothing. ${order.why}`;
  return `At the end of this month ${name} sends for ${loadInWords(data, order.list)}, for ${money(order.price)}.`;
}

/** Who looks after this town, beside the map. */
export function MayorCard({ game: s, world, open }: { game: GameState; world: World; open: () => void }) {
  const m = s.mayors[world.id];
  if (s.passed.length === 0 || s.colonies[world.id].people === 0) return null;
  const last = m?.diary[m.diary.length - 1];
  return (
    <button type="button" className="card feeling mayor" onClick={open} aria-label={m ? `${m.name} is mayor ${ofTown(world)}` : `Choose a mayor for this town`}>
      {m ? <Face look={m.look} size={52} /> : <NoFace size={52} />}
      <span>
        <b>{m ? `Mayor ${m.name}` : 'No mayor yet'}</b>
        <small>{!m ? <>A mayor builds, orders ships and handles small emergencies. <u>Choose one</u></> : last ? <>{monthName(data, last.month)}: {last.text}</> : `${styleOf(data, m.style).name}. ${firstName(m)} is looking around.`}</small>
      </span>
    </button>
  );
}

export const NoFace = ({ size }: { size: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
    <circle cx={50} cy={50} r={47} fill="none" stroke="#b79a86" strokeWidth={5} strokeDasharray="12 9" />
    <circle cx={50} cy={40} r={15} fill="#dcc6b4" /><path d="M22 82a28 24 0 0 1 56 0z" fill="#dcc6b4" />
  </svg>
);

export function MayorPanel({ play, world, close }: { play: Play; world: World; close: () => void }) {
  const s = play.game;
  const now = s.mayors[world.id];
  const [others, setOthers] = useState(false);
  const title = now ? `${now.name}, mayor ${ofTown(world)}` : `A mayor ${/^of /.test(ofTown(world)) ? `for ${ofTown(world).slice(3)}` : ofTown(world)}`;
  const note = now ? styleOf(data, now.style).note : `They do what you would do: unpack and build, order ships, set the town rules and lead the teams in small emergencies. Each costs ${money(data.mayors.salaryMillions)} a month. You still say what the town is for, and can step in at any time.`;
  return (
    <Panel wide title={title} note={note} onClose={close}>
      {now && !others ? <Settings play={play} world={world} change={() => setOthers(true)} /> : <Candidates play={play} world={world} done={() => setOthers(false)} />}
    </Panel>
  );
}

function Candidates({ play, world, done }: { play: Play; world: World; done: () => void }) {
  const s = play.game;
  const now = s.mayors[world.id];
  return (
    <>
      <div className="townlist">
        {data.mayors.styles.map(style => {
          const who = now?.style === style.id ? now : candidate(data, s, world.id, style.id);
          const action: Wish = { do: 'mayor', world: world.id, style: style.id, budget: now?.budget ?? data.mayors.usualBudget, calls: now?.calls ?? true, rules: true };
          return (
            <article key={style.id} className="job towncard">
              <header>
                <Face look={who.look} size={64} />
                <div><h4>{style.name}</h4><p className="note">{who.name}</p></div>
              </header>
              <p>{style.note}</p>
              <ul className="perks">
                <li>{small(world) ? 'Keeps the crew as big as it is' : `Up to ${style.grows} new people with every window, until ${style.upTo} live there`}</li>
                <li>Wants a mood of {style.moodGoal} or better</li>
              </ul>
              {now?.style === style.id ? <button type="button" className="btn quiet" onClick={done}>Keep {firstName(who)}</button> : <button type="button" className="btn" onClick={() => { play.act(action); done(); }}>Choose {firstName(who)}</button>}
            </article>
          );
        })}
      </div>
      {now && <button type="button" className="link" onClick={done}>Back</button>}
    </>
  );
}

function Settings({ play, world, change }: { play: Play; world: World; change: () => void }) {
  const s = play.game;
  const m = s.mayors[world.id];
  const plan = useMayorsPlan(s)[world.id];
  const name = firstName(m);
  const set = (x: Partial<Wish>) => play.act({ do: 'mayor', world: world.id, style: m.style, budget: m.budget, calls: m.calls, rules: m.rules, ...x });
  const Pills = <T,>({ label, value, options, choose }: { label: string; value: T; options: [T, string][]; choose: (x: T) => void }) => (
    <div className="pills" role="group" aria-label={label}>
      {options.map(([x, words]) => <button key={words} type="button" className={x === value ? 'on' : ''} aria-pressed={x === value} onClick={() => x !== value && choose(x)}>{words}</button>)}
    </div>
  );
  return (
    <div className="mayorset">
      <section className="whois">
        <Face look={m.look} size={120} />
        <p><b>{styleOf(data, m.style).name}</b><br />Mayor since {monthName(data, m.since)}</p>
        <div className="row">
          <button type="button" className="btn quiet" onClick={change}>Somebody else</button>
          <button type="button" className="link" onClick={() => play.act({ do: 'mayor', world: world.id, style: null, budget: 0, calls: true, rules: true })}>No mayor</button>
        </div>
      </section>
      <section>
        <h3>Money for ships</h3>
        <Pills label="Money for ships" value={m.budget} options={data.mayors.budgets.map(b => [b, b === 0 ? 'None' : `${money(b)}`])} choose={budget => set({ budget })} />
        <small>{m.budget === 0 ? 'You send every ship to this town yourself.' : `${near(world) ? 'The most for one order, about twice a year.' : `The most for one ${worldOf(data, world.of ?? world.id).name} window. The mayor orders at the end of that month, so you can always go first.`} ${money(data.mayors.leavesMillions)} always stays in the company.`}</small>
        <h3>Emergencies</h3>
        <Pills label="Emergencies" value={m.calls} options={[[true, 'Call me for the big ones'], [false, 'Handle all of them']]} choose={calls => set({ calls })} />
        <small>{m.calls ? 'Small ones are over before you hear of them.' : 'Time never stops for an emergency here.'} {name} leads the teams well, but does not work wonders.</small>
        <h3>Town rules</h3>
        <Pills label="Town rules" value={m.rules} options={[[true, `${name} chooses`], [false, 'I choose']]} choose={rules => set({ rules })} />
        <small>{m.rules ? 'Working hours, meals and days off, thought over every few months.' : 'They stay as you set them.'}</small>
      </section>
      <section>
        {plan && <><h3>This month</h3><p>{orderInWords(name, plan)}</p></>}
        <h3>What {name} did</h3>
        {m.diary.length === 0 ? <p className="note">Nothing yet.</p> : <ul className="diary">{[...m.diary].reverse().map((d, i) => <li key={i}><b>{monthName(data, d.month)}</b> {d.text}</li>)}</ul>}
      </section>
    </div>
  );
}

/** Whether there will be room for the ships that the mayors want to send. */
export function MayorsPads({ game: s, home }: { game: GameState; home: World }) {
  const who = Object.keys(s.mayors).filter(id => s.mayors[id].budget > 0 && data.worlds.some(w => w.id === id && (w.of ?? w.id) === home.id));
  if (who.length === 0) return null;
  const open = windowOpen(home, s.month);
  const pads = open ? freePads(s).length : padsFreeBy(s, nextWindow(home, s.month));
  const yards = data.worlds.reduce((n, w) => n + (w.id === home.id || w.of ? 0 : yardsOn(data, s, w.id).length), 0);
  return (
    <p className={pads + yards < who.length ? 'problem' : 'note'}>
      {who.length === 1 ? 'One mayor wants a ship' : `${who.length} mayors want a ship each`} at {open ? 'this' : 'the next'} window. {open ? 'Now' : 'Then'} {pads} {pads === 1 ? 'launch pad is' : 'launch pads are'} free{yards > 0 ? `, and ${yards} ${yards === 1 ? 'ship' : 'ships'} can come from the Moon` : ''}.{pads + yards < who.length ? ' Tell your sales office to keep more pads free, or some towns get nothing.' : ''}
    </p>
  );
}
