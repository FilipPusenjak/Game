// Research. Most questions have two answers, and choosing one closes the other.
import { monthName, researchMonths, rivalOf, techOf, type Tech } from '../../sim';
import { data } from '../data';
import { Do, money, Panel } from '../parts';
import type { Play } from '../useGame';

export function Research({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const { done, current } = s.tech;
  const questions = [...new Set(data.technology.map(t => t.fork ?? t.id))].map(q => ({ q, list: data.technology.filter(t => (t.fork ?? t.id) === q) }));
  const tile = (t: Tech) => {
    const finished = done.includes(t.id);
    const working = current?.id === t.id;
    const lost = rivalOf(data, s, t);
    return (
      <article key={t.id} className={finished || working ? 'chosen' : lost ? 'lost' : ''}>
        <h4>{t.name}</h4>
        <p>{t.note}</p>
        {finished ? <p className="fine">Finished</p>
          : working ? <p className="fine">Ready in {monthName(data, current!.endsMonth)}</p>
          : lost ? <small>Closed</small>
          : <Do play={play} action={{ do: 'research', tech: t.id }}>{researchMonths(data, s, t)} months, {money(t.priceMillions)}</Do>}
      </article>
    );
  };
  return (
    <Panel wide title="Research" note={current ? `Your researchers are working on ${techOf(data, current.id).name.toLowerCase()} until ${monthName(data, current.endsMonth)}.` : 'For each question you can choose one answer. The other one closes for ever.'} onClose={close}>
      <div className="questions">
        {questions.map(({ q, list }) => (
          <section key={q} className="question">
            <h3>{list.length > 1 ? q : 'One more idea'}</h3>
            <div className="pair">{list.map(tile)}</div>
          </section>
        ))}
      </div>
    </Panel>
  );
}
