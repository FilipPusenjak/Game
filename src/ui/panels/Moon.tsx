// Building on worlds where nobody lives: what stands there, what it gives, and sending more.
import { useState } from 'react';
import { asBuilt, cargoFor, colonyMoney, gameData as data, givesHere, helpsNow, monthName, rocketStats, rulesFor, standing, whyNotShip, type Cargo, type Effect, type GameState, type World } from '../../sim';
import { Do, money, Panel } from '../parts';
import { BuildingIcon } from '../scene/Building';
import { RocketPicture } from '../scene/Rocket';
import type { Play } from '../useGame';

/** Says in plain words what a change to the rules means for the player. */
function inWords(e: Effect): string {
  const percent = e.times === undefined ? 0 : Math.round(Math.abs(1 - e.times) * 100);
  if (e.change === 'settings.rocket.extraTonnes') return `Every rocket carries ${e.plus} t more`;
  if (e.change === 'settings.research.monthsTimes') return `Research takes ${percent}% less time`;
  if (e.change === 'settings.breakdowns.percentEachMonth') return `${percent}% fewer breakdowns on Mars`;
  return e.change;
}

/** The card beside the map. */
export function OutpostCard({ game: s, world, send }: { game: GameState; world: World; send: () => void }) {
  const c = s.colonies[world.id];
  const { income } = colonyMoney(rulesFor(data, s, world.id), world, c, s.month);
  const lines: { text: string; later?: string }[] = income > 0 ? [{ text: `Hotels earn ${money(income)} a month` }] : [];
  for (const m of standing(c)) {
    const kind = data.cargo.find(x => x.id === m.cargo)!;
    const ready = Math.max(m.outUntil, m.arrived + (kind.helpsAfterMonths ?? 0));
    for (const e of givesHere(kind, m.perks)) lines.push({ text: inWords(e), later: helpsNow(kind, m, s.month) ? undefined : monthName(data, ready) });
  }
  return (
    <section className="card needs">
      <h2>{world.name[0].toUpperCase() + world.name.slice(1)}</h2>
      {lines.length === 0 ? <p>Empty and very quiet. What you build here helps your company and Mars. There are few good squares, so choose well.</p> : (
        <ul className="gives">{lines.map((l, i) => <li key={i} className={l.later ? 'later' : ''}>{l.text}{l.later && <small>from {l.later}</small>}</li>)}</ul>
      )}
      <button type="button" className="btn" onClick={send}>Send a building</button>
    </section>
  );
}

/** Choosing a building and the rocket that takes it there. */
export function SendPanel({ play, world, close }: { play: Play; world: World; close: () => void }) {
  const s = play.game;
  const rules = rulesFor(data, s, world.id);
  return (
    <Panel wide title={`Build on ${world.name}`} note={`Rockets need legs to land here. They arrive after ${world.travelMonths === 1 ? 'one month' : `${world.travelMonths} months`}, and then you choose the square.`} onClose={close}>
      <div className="jobs">{cargoFor(rules, s, world).map(c => <Offer key={c.id} play={play} world={world} item={c} />)}</div>
    </Panel>
  );
}

function Offer({ play, world, item }: { play: Play; world: World; item: Cargo }) {
  const s = play.game;
  const [chosen, setChosen] = useState<number | null>(null);
  const load = { [item.id]: 1 };
  const rockets = s.designs.map(d => ({ d, stats: rocketStats(data, s, d.build), problem: whyNotShip(data, s, world, { design: d.id, load }) }));
  const able = rockets.filter(r => !r.problem).sort((a, b) => a.stats.price - b.stats.price);
  const pick = rockets.find(r => r.d.id === chosen) ?? able[0] ?? rockets[0];
  const here = standing(s.colonies[world.id]).filter(m => m.cargo === item.id).length;
  return (
    <article className="job">
      <header><BuildingIcon kind={item.id} size={92} /><h4>{item.name}{here > 0 && <small className="has">You have {here}</small>}</h4></header>
      <p>{item.note}</p>
      <ul className="perks">
        {!!item.earnsMillions && <li>Earns {money(asBuilt(data, { cargo: item.id, perks: '' }).earnsMillions!)} a month</li>}
        {item.spots!.map(r => <li key={r.words} className={r.bad ? 'bad' : ''}>{r.words}</li>)}
      </ul>
      <div className="pick" role="group" aria-label="Rocket">
        {rockets.map(({ d, problem }) => (
          <button key={d.id} type="button" className={`${d.id === pick.d.id ? 'on' : ''} ${problem ? 'unfit' : ''}`} aria-pressed={d.id === pick.d.id} title={problem ?? d.name} onClick={() => setChosen(d.id)}>
            <RocketPicture parts={d.build} paint={d.paint} height={48} />
            <span>{d.name}</span>
          </button>
        ))}
      </div>
      <p className="note">{item.tonnes} t. {money(item.priceMillions)}, and {money(pick.stats.price)} for {pick.d.name}.</p>
      <Do play={play} action={{ do: 'launch', world: world.id, ships: [{ design: pick.d.id, load }] }}>Send it for {money(item.priceMillions + pick.stats.price)}</Do>
    </article>
  );
}

