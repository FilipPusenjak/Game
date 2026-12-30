import { gameData as data, monthName, stillNeeds, techOf } from '../../sim';
import { Do, money, Tag } from '../parts';
import type { Play } from '../useGame';

export function Research({ play }: { play: Play }) {
  const s = play.game;
  const { current, done } = s.tech;
  return (
    <section>
      <h2>Research</h2>
      <p className="lead">One project at a time, paid for when it starts.</p>
      {current && (
        <p className="busy">
          Your researchers are working on <strong>{techOf(data, current.id).name}</strong>. It is ready in {monthName(data, current.endsMonth)}.
        </p>
      )}
      <div className="offers">
        {data.technology.map(t => {
          const finished = done.includes(t.id);
          const missing = stillNeeds(data, s, t.needs);
          return (
            <article key={t.id} className="offer">
              <h3>{t.name}</h3>
              <p>{t.note}</p>
              {finished ? (
                <Tag tone="good">Finished</Tag>
              ) : current?.id === t.id ? (
                <Tag>Ready in {monthName(data, current.endsMonth)}</Tag>
              ) : (
                <>
                  <small>
                    {money(t.priceMillions)}, takes {t.months} months
                  </small>
                  {missing ? (
                    <small>Needs {missing} first.</small>
                  ) : (
                    <Do play={play} action={{ do: 'research', tech: t.id }}>
                      Start for {money(t.priceMillions)}
                    </Do>
                  )}
                </>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
