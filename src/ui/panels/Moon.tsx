// The card beside the map of a world that is close to Earth: its crew, what it digs up, and the ships it can build.
import { asBuilt, bedsIn, cargoOf, colonyMoney, givesHere, helpsNow, isCrewed, monthName, nextWindow, percentFromEarth, portOf, rulesFor, standing, supplyBill, type Effect, type GameState, type Plan, type World } from '../../sim';
import { data } from '../data';
import { money } from '../parts';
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
    return n + (kind.digs?.[id] ?? 0) - (kind.usesUp?.[id] ?? 0);
  }, 0));
}

export function OutpostCard({ game: s, world, plan, send, plans }: { game: GameState; world: World; plan: Plan; send: () => void; plans: number }) {
  const c = s.colonies[world.id];
  const rules = rulesFor(data, s, world.id);
  const name = world.name[0].toUpperCase() + world.name.slice(1);
  const flight = s.flights.find(f => f.world === world.id);
  if (c.people === 0) {
    const yard = data.cargo.find(x => x.port)!.port!;
    return (
      <section className="card needs">
        <h2>{flight ? 'The first crew is on its way' : c.deaths > 0 ? 'Nobody is left here' : `${name} is empty`}</h2>
        <p>{flight ? `They land in ${monthName(data, flight.lands)}.` : `A small crew here can dig metal and make fuel. With a rocket yard they build ships too. A ship from ${world.name} carries ${yard.carriesTimes} times as much to ${data.worlds[0].name} and needs no launch pad.`}</p>
        {!flight && <button type="button" className="btn" onClick={send}>Send the first crew</button>}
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
  const opens = nextWindow(data.worlds[0], s.month);
  const power = plan.flows[data.goods.find(g => g.whenShort.rule === 'machinesStop')!.id];
  const dark = plan.idle.filter(i => i.why === 'noPower').length;
  const lines: { text: string; later?: string }[] = income > 0 ? [{ text: `Hotels earn ${money(income)} a month` }] : [];
  for (const m of standing(c)) {
    const kind = cargoOf(data, m.cargo);
    if (!kind.whileRunning || !isCrewed(kind, c, m)) continue;
    const at = Math.max(m.outUntil, m.arrived + (kind.helpsAfterMonths ?? 0));
    const later = helpsNow(kind, m, s.month) ? undefined : monthName(data, at);
    for (const text of kind.says ?? givesHere(kind, m.perks).map(inWords)) if (!lines.some(l => l.text === text)) lines.push({ text, later });
  }
  const bought = rules.goods.filter(g => world.supplyLine?.priceMillions[g.id] !== undefined);
  return (
    <section className="card needs outpost">
      <h2>{c.people} people on {world.name}</h2>
      <p className={beds < c.people ? 'problem' : 'note'}>{beds < c.people ? `Only ${beds} have a bed. The others cannot work.` : `${beds - c.people} beds free.`} {dark > 0 && power.need > 0 ? `${dark} ${dark === 1 ? 'machine has' : 'machines have'} no power.` : ''}</p>
      <WaitingLine rules={rules} plan={plan} />
      <ul className="stocks">
        {data.materials.map(x => {
          const have = Math.round(c.materials[x.id]);
          const more = change(s, world, plan, x.id);
          const need = port?.uses[x.id];
          return (
            <li key={x.id} title={x.note}>
              <b>{x.name}</b>
              <strong>{have} t</strong>
              <span className="bar" aria-hidden="true">
                <i style={{ width: `${(100 * have) / x.most}%`, background: COLOURS[x.id] }} />
                {need !== undefined && <em style={{ left: `${(100 * need) / x.most}%` }} />}
              </span>
              <small>{more === 0 ? 'Nothing more comes in' : `${more > 0 ? '+' : '−'}${Math.abs(more)} t a month`}{need !== undefined ? `. A ship takes ${need} t` : ''}</small>
            </li>
          );
        })}
      </ul>
      {standingYards > 0 && (
        <p className={ready > 0 ? 'ready ok' : 'ready'}>
          {yards === 0 ? yardTrouble : ready === 0 ? 'Not enough metal and fuel for a ship yet.' : `${ready === 1 ? 'One ship can' : `${ready} ships can`} leave from here when the ${data.worlds[0].name} window opens in ${monthName(data, opens)}.`}
          {plans > 0 && ready > 0 ? ' Choose it on the Load screen.' : ''}
        </p>
      )}
      {lines.length > 0 && <ul className="gives">{lines.map((l, i) => <li key={i} className={l.later ? 'later' : ''}>{l.text}{l.later && <small>from {l.later}</small>}</li>)}</ul>}
      <p className="line">
        Supplies from Earth: <b>{money(bill)} a month</b>
        <small>{bought.map(g => `${g.name} ${percentFromEarth(plan.flows[g.id])}%`).join(', ')} from Earth</small>
      </p>
      <button type="button" className="btn" onClick={send}>Send a ship here</button>
    </section>
  );
}
