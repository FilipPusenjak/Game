// Something happened, and the player has to say what to do about it.
import { cardOf, chanceOf, crisisHere, crisisOf, harmWords, flawOf, goodOf, sureCash, onOrIn, whyNot, withName, worldOf, type CardOption, type GameState } from '../../sim';
import { data } from '../data';
import { money, More } from '../parts';
import { Face } from '../scene/Face';
import { Picture } from '../scene/Picture';
import type { Play } from '../useGame';
import { talents } from './Crew';

export interface Answered {
  card: string;
  month: number;
  who: number | null;
  /** the face, kept because they may have left */
  look: number | null;
  title: string;
}

/** What is sure about a choice. What is not sure stays a surprise. */
export function sure(o: CardOption, percent = o.chance?.percent ?? 0): { text: string; good: boolean }[] {
  const list: { text: string; good: boolean }[] = [];
  const cash = sureCash(o);
  if (cash) list.push({ text: `${cash > 0 ? '+' : ''}${money(cash)}`, good: cash > 0 });
  const { confidence = 0, goods = {}, mood = 0, science = 0 } = o.now ?? {};
  if (science) list.push({ text: `+${science} science`, good: true });
  if (mood) list.push({ text: `${mood > 0 ? '+' : '\u2212'}${Math.abs(mood)} mood`, good: mood > 0 });
  if (confidence) list.push({ text: `${confidence > 0 ? '+' : '\u2212'}${Math.abs(confidence)} confidence`, good: confidence > 0 });
  for (const [good, n] of Object.entries(goods)) list.push({ text: `${n > 0 ? '+' : '\u2212'}${Math.abs(n)} ${goodOf(data, good).name.toLowerCase()}`, good: n > 0 });
  const { moodEverywhere = 0, freighters = 0, forAll = {} } = o.now ?? {};
  if (moodEverywhere) list.push({ text: `${moodEverywhere > 0 ? '+' : '\u2212'}${Math.abs(moodEverywhere)} mood everywhere`, good: moodEverywhere > 0 });
  if (freighters) list.push({ text: `${freighters > 0 ? '+' : '\u2212'}${Math.abs(freighters)} ${Math.abs(freighters) === 1 ? 'freighter' : 'freighters'}`, good: freighters > 0 });
  for (const [good, n] of Object.entries(forAll)) list.push({ text: `${n > 0 ? '+' : '\u2212'}${Math.abs(n)} ${goodOf(data, good).eachPersonNeeds > 0 ? `${Math.abs(n) === 1 ? 'month' : 'months'} of ${goodOf(data, good).name.toLowerCase()}` : `t of ${goodOf(data, good).name.toLowerCase()}`} for every town`, good: n > 0 });
  const { slows = 0, truce = 0, people = 0, bet } = o.now ?? {};
  if (slows) list.push({ text: `${data.rival.short} ${Math.abs(slows)} ${Math.abs(slows) === 1 ? 'month' : 'months'} ${slows > 0 ? 'later' : 'faster'}`, good: slows > 0 });
  if (truce) list.push({ text: `${truce / 12 === 1 ? '1 year' : `${truce / 12} years`} of truce`, good: true });
  if (people) list.push({ text: `+${people} people`, good: true });
  const { shortens = 0, fills = 0, materials = {} } = o.now ?? {};
  if (shortens) list.push({ text: `over ${shortens} ${shortens === 1 ? 'month' : 'months'} sooner`, good: true });
  if (fills) list.push({ text: `${fills} months of food and air`, good: true });
  for (const x of Object.values(materials)) for (const [m, n] of Object.entries(x)) list.push({ text: `${n > 0 ? '+' : '\u2212'}${Math.abs(n)} t of ${data.materials.find(y => y.id === m)!.name.toLowerCase()}`, good: n > 0 });
  if (bet) list.push({ text: `win or lose ${money(bet.millions)}`, good: true });
  if (o.now?.who === 'crosses') list.push({ text: `${data.rival.short} ${data.rival.hireMonths} months faster`, good: false });
  if (o.now?.dead) list.push({ text: `${o.now.dead} dead`, good: false });
  if (o.chance) list.push({ text: `goes well ${percent} times in 100`, good: percent >= 50 });
  return list;
}

export function Decision({ play, answered, setAnswered, wait }: { play: Play; answered: Answered | null; setAnswered: (a: Answered | null) => void; wait: () => void }) {
  const s = play.game;
  if (answered) {
    const said = s.news[s.news.length - 1];
    return (
      <section className="card decision" role="dialog" aria-label={answered.title}>
        <Top art={cardOf(data, answered.card).art} look={answered.look} />
        <h2>{answered.title}</h2>
        <p className="story">{said?.text}</p>
        <div className="row stay"><button type="button" className="btn" autoFocus onClick={() => setAnswered(null)}>All right</button></div>
      </section>
    );
  }
  const card = cardOf(data, s.card!.id);
  const crisis = crisisHere(s);
  /** what the crisis did this month, above the question that it brings */
  const did = crisis?.harm && crisis.strikes === s.month && crisisOf(data, crisis.id).card === card.id ? harmWords(crisis.harm, crisis.grounds) : null;
  const person = [...s.crew, ...s.rival.hired].find(p => p.id === s.card!.who);
  const title = withName(s, card.title);
  const where = s.card!.world && (s.towns.length > 0 || s.card!.world !== data.worlds[0].id) ? onOrIn(worldOf(data, s.card!.world)) : '';
  return (
    <section className="card decision" role="dialog" aria-label={title}>
      <Top art={card.art} look={person?.look ?? null} />
      {did && <div className="didit"><b>{crisisOf(data, crisis!.id).name}. You were {crisis!.ready}% ready.</b><span className="tags">{did.map(x => <i key={x} className="no">{x}</i>)}</span></div>}
      <h2>{title}</h2>
      {where && <p className="note">{where[0].toUpperCase() + where.slice(1)}</p>}
      <p className="story">{withName(s, card.text)}</p>
      {person && <p className="note">{!(card.title + card.text).includes('{') && `${person.name} is there. `}{talents(person).map((t, i) => (i ? t.toLowerCase() : t)).join(', ')}. {flawOf(data, person.flaw).name}.{person.job ? ` Works as ${data.crew.jobs.find(j => j.id === person.job)!.name.toLowerCase()}.` : ''}</p>}
      <div className="answers">
        {card.options.map((o, i) => {
          const problem = whyNot(data, s, { do: 'choose', option: i });
          return (
            <button key={o.label} type="button" disabled={!!problem} onClick={() => { setAnswered({ card: card.id, month: s.month, who: person?.id ?? null, look: person?.look ?? null, title }); play.act({ do: 'choose', option: i }); }}>
              <b>{withName(s, o.label)}</b>
              <span>{withName(s, o.note)}</span>
              {sure(o).length > 0 && <span className="tags">{sure(o, chanceOf(data, s, o)).map(x => <i key={x.text} className={x.good ? 'ok' : 'no'}>{x.text}</i>)}</span>}
              {problem && <small>{problem}</small>}
            </button>
          );
        })}
      </div>
      <button type="button" className="link" onClick={wait}>Look around first</button>
    </section>
  );
}

function Top({ art, look }: { art: string; look: number | null }) {
  return <div className="scenery">{art === 'person' ? <div className="portrait" /> : <Picture art={art} />}{look !== null && <Face look={look} size={86} />}</div>;
}

/** Decisions that still change the rules. */
export function StillGoing({ game: s }: { game: GameState }) {
  if (s.changes.length === 0) return null;
  return (
    <More label={`${s.changes.length} ${s.changes.length === 1 ? 'thing is' : 'things are'} still going on`}>
      <ul className="going">{s.changes.map(x => <li key={x.name}>{x.name}{x.ends === null ? '' : `, ${x.ends - s.month} more ${x.ends - s.month === 1 ? 'month' : 'months'}`}</li>)}</ul>
    </More>
  );
}
