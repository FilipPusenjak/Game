// The card beside the map of a world with a small crew, such as the Moon or Ceres: what it digs up, the ships it can build and the explorers it can send.
import { asBuilt, bedsIn, cargoOf, colonyMoney, givesHere, goesTo, helpsNow, howMany, isCrewed, joinedTo, monthName, onWorld, nextFar, nextWindow, peopleToSpare, windowOpen, percentFromEarth, portOf, rulesFor, shortMonth, standing, supplyBill, type Effect, type GameState, type Plan, type World } from '../../sim';
import { data } from '../data';
import { money, More } from '../parts';
import { explorersInWords, PORT } from './Sky';
import { PlasticsLine } from './Lake';
import { WaitingLine, yardNews } from './Staff';

/** Says in plain words what a change to the rules means for the player. */
function inWords(e: Effect): string {
  const percent = e.times === undefined ? 0 : Math.round(Math.abs(1 - e.times) * 100);
  if (e.change === 'settings.breakdowns.percentEachMonth') return `${percent}% fewer breakdowns on Mars`;
  return e.change;
}

export const COLOURS: Record<string, string> = { metal: '#c58a26', fuel: '#e4572e', kits: '#1f8a9c' };

/** What the running machines add to and take from each store in a month. */
function change(s: GameState, world: World, plan: Plan, id: string): number {
  const rules = rulesFor(data, s, world.id);
  return Math.round(plan.running.reduce((n, m) => {
    const kind = asBuilt(rules, m);
    return n + (kind.digs?.[id] ?? 0) - (kind.usesUp?.[id] ?? 0) - (kind.burns?.[id] ?? 0);
  }, 0));
}

/** Materials that belong to this world: something there digs, burns or builds with them. Plastics come only to a town with a moulding shop. */
const belongs = (s: GameState, world: World) => data.materials.filter(x => !x.sells && (s.colonies[world.id].materials[x.id] > 0 || data.cargo.some(k => goesTo(k, world) && (k.moulds ? howMany(s, world, k.id) > 0 && !!k.burns?.[x.id] : !!(k.digs?.[x.id] || k.usesUp?.[x.id] || k.port?.uses[x.id] || k.builds === x.id)))));

/** Materials that something on this world digs up, or that lie there already. */
const kept = (s: GameState, world: World) => data.materials.filter(x => s.colonies[world.id].materials[x.id] > 0 || data.cargo.some(k => k.digs?.[x.id] && k.onlyTo.includes(world.id) && (k.onlyTo.length === 1 || howMany(s, world, k.id) > 0)));

/** What still has to be built, in the order that works best. */
function Steps({ game: s, world }: { game: GameState; world: World }) {
  const steps = world.road!.steps.map(x => ({ ...x, done: howMany(s, world, x.cargo) > 0 }));
  if (steps.every(x => x.done)) return null;
  return <><h3>{world.road!.title}</h3><ul className="ticks">{steps.map(x => <li key={x.cargo} className={x.done ? 'done' : ''}>{x.words}</li>)}</ul></>;
}

export function OutpostCard({ game: s, world, plan, send, sky }: { game: GameState; world: World; plan: Plan; send: () => void; /** opens the map of the solar system */ sky: () => void }) {
  const c = s.colonies[world.id];
  const rules = rulesFor(data, s, world.id);
  const name = world.name[0].toUpperCase() + world.name.slice(1);
  const flight = s.flights.find(f => f.world === world.id);
  const near = world.windows.everyMonths === 1;
  const isOpenNow = windowOpen(world, s.month);
  const next = `The next ${world.name} window opens in ${monthName(data, nextWindow(world, s.month + 1))}.`;
  const home = world.peopleFrom && data.worlds.find(w => w.id === world.peopleFrom);
  if (c.people === 0) {
    const yard = data.cargo.find(x => x.port)!.port!;
    return (
      <section className="card needs">
        <h2>{flight ? 'The first crew is on its way' : c.deaths > 0 ? 'Nobody is left here' : `${name} is empty`}</h2>
        <p>{flight ? `They land in ${monthName(data, flight.lands)}.` : !near ? `${world.note}${world.id === PORT ? ' From a dock here your explorers can reach every world beyond.' : ''}` : `A small crew here can dig metal and make fuel. With a rocket yard they build ships too. A ship from ${world.name} carries ${yard.carriesTimes} times as much to ${data.worlds[0].name} and needs no launch pad.`}</p>
        {!flight && home && <p>Its people come from {home.name}: {peopleToSpare(data, s, home.id)} could leave today. Food comes from there too, every month and for little money.</p>}
        {!near && !flight && <p className="line">{isOpenNow ? 'The window is open this month only.' : next}</p>}
        {!flight && (near || isOpenNow) && <button type="button" className="btn" onClick={send}>Send the first crew</button>}
      </section>
    );
  }
  const beds = bedsIn(rules, c);
  const { income } = colonyMoney(rules, world, c, s.month);
  const bill = supplyBill(rules, world, c, s.month);
  const port = portOf(data, s, world.id);
  const { ready: yards, text: yardTrouble } = yardNews(s, world);
  const standingYards = standing(c).filter(m => cargoOf(data, m.cargo).port).length;
  const enough = port ? Math.min(...Object.entries(port.uses).map(([id, n]) => Math.floor(c.materials[id] / n))) : 0;
  const ready = Math.min(yards, enough);
  const { world: far, month: opens } = nextFar(data, s.month);
  const power = plan.flows[data.goods.find(g => g.whenShort.rule === 'machinesStop')!.id];
  const dark = plan.idle.filter(i => i.why === 'noPower').length;
  const lines: { text: string; later?: string }[] = income > 0 ? [{ text: `${near ? 'Hotels earn' : world.id === PORT ? 'Ships that fill up here pay' : 'The town earns'} ${money(income)} a month` }] : [];
  for (const m of standing(c)) {
    const kind = cargoOf(data, m.cargo);
    if (!kind.whileRunning || !isCrewed(kind, c, m)) continue;
    const at = Math.max(m.outUntil, m.arrived + (kind.helpsAfterMonths ?? 0));
    const later = helpsNow(kind, m, s.month) ? undefined : monthName(data, at);
    for (const text of kind.says ?? givesHere(kind, m.perks).map(inWords)) if (!lines.some(l => l.text === text)) lines.push({ text, later });
  }
  const line = world.supplyLine?.routePartner;
  const joined = line && joinedTo(s, world.id, line.world) ? data.worlds.find(w => w.id === line.world)!.name : null;
  const bought = rules.goods.filter(g => world.supplyLine?.priceMillions[g.id] !== undefined);
  return (
    <section className="card needs outpost">
      <h2>{c.people} people {onWorld(world)}</h2>
      {beds < c.people && <p className="problem">{beds === 0 ? 'Nobody has a bed, so nobody can work.' : `Only ${beds} have a bed. The others cannot work.`}</p>}
      {dark > 0 && power.need > 0 && <p className="problem">{dark} {dark === 1 ? 'machine has' : 'machines have'} no power.</p>}
      <ul className="stocks">
        {(near ? belongs(s, world) : kept(s, world)).filter(x => x.id !== world.sea?.of).map(x => {
          const have = Math.round(c.materials[x.id]);
          const more = change(s, world, plan, x.id);
          const need = port?.uses[x.id];
          return (
            <li key={x.id} title={x.note}>
              <b>{x.name}</b>
              <small>{more === 0 ? '' : `${more > 0 ? '+' : '\u2212'}${Math.abs(more)} a month`}</small>
              <strong>{have} t</strong>
              <span className="bar" aria-hidden="true">
                <i style={{ width: `${(100 * have) / x.most}%`, background: x.colour ?? COLOURS[x.id] }} />
                {need !== undefined && <em style={{ left: `${(100 * need) / x.most}%` }} />}
              </span>
            </li>
          );
        })}
      </ul>
      <PlasticsLine game={s} world={world} />
      {standingYards > 0 && (
        <p className={ready > 0 ? 'ready ok' : 'ready'}>
          {yards === 0 ? yardTrouble : ready === 0 ? 'Not enough metal and fuel for a ship yet.' : `${ready === 1 ? 'One ship' : `${ready} ships`} ready for the ${far.name} window in ${shortMonth(data, opens)}.`}
        </p>
      )}
      {world.id === PORT && <p className="ready">{explorersInWords(s)} <button type="button" className="link" onClick={sky}>Choose a new world</button></p>}
      {!near && <Steps game={s} world={world} />}
      {near || isOpenNow ? <button type="button" className="btn quiet" onClick={send}>{near ? 'Send a ship here' : 'Load a ship'}</button> : <p className="note">Next {world.name} window: {monthName(data, nextWindow(world, s.month + 1))}.</p>}
      <More label={`Pays and helps, ${money(bill)} a month for supplies`}>
        {lines.length > 0 && <ul className="gives">{lines.map((l, i) => <li key={i} className={l.later ? 'later' : ''}>{l.text}{l.later && <small>from {l.later}</small>}</li>)}</ul>}
        <WaitingLine rules={rules} plan={plan} />
        <p>{home ? `${bought.map(g => `${g.name}: ${Math.round(100 * (c.freight?.[g.id] ?? 0))}% from ${home.name}`).join('. ')}. The rest comes from Earth and costs far more.` : `${bought.map(g => `${g.name} ${percentFromEarth(plan.flows[g.id])}%`).join(', ')} from Earth.`}{!home && joined && ` Trade routes also bring some from ${joined}.`}</p>
        {port && <p>A ship built here takes {Object.entries(port.uses).map(([id, n]) => `${n} t of ${data.materials.find(m => m.id === id)!.name.toLowerCase()}`).join(' and ')}. The black lines above show it.</p>}
        <p>{beds >= c.people ? `${beds - c.people} beds free.` : ''}</p>
      </More>
    </section>
  );
}
