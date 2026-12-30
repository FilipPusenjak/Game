import { gameData as data, monthName, researchMonths, techOf } from '../../sim';
import { Do, money, Panel } from '../parts';
import type { Play } from '../useGame';

export function Research({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const { done, current } = s.tech;
  return (
    <Panel title="Research" note={current ? `Your researchers are working on ${techOf(data, current.id).name.toLowerCase()} until ${monthName(data, current.endsMonth)}.` : 'Your researchers have nothing to do.'} onClose={close}>
      <div className="offers">
        {data.technology.map(t => (
          <article key={t.id} className={done.includes(t.id) ? 'done' : ''}>
            <h4>{t.name}</h4>
            <p>{t.note}</p>
            {done.includes(t.id) ? <p className="makes">Finished</p> : <Do play={play} action={{ do: 'research', tech: t.id }}>{researchMonths(data, s, t)} months, {money(t.priceMillions)}</Do>}
          </article>
        ))}
      </div>
    </Panel>
  );
}
