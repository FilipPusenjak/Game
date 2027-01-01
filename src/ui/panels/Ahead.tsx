// What is coming: a line of the months until the next window, and news that floats past.
import { useEffect, useRef, useState } from 'react';
import { crisisHere, crisisOf, matters, monthsBuilt, placeOf, nextWindow, onOrIn, projectOf, shortMonth, techOf, whenReady, whyStill, worldOf, type GameState, type News } from '../../sim';
import { data } from '../data';

interface Mark { month: number; icon: string; words: string; tone: string }
const ICON = {
  window: 'M7 1l5 5v6H2V6z',
  ship: 'M7 0c3 3 3 7 3 9l2 4H2l2 -4c0 -2 0 -6 3 -9z',
  tech: 'M5 1h4v4l4 7a1 1 0 0 1 -1 1H2a1 1 0 0 1 -1 -1l4 -7z',
  great: 'M7 0l2 5 5 .4 -4 3.4 1.4 5.2 -4.4 -3 -4.4 3 1.4 -5.2 -4 -3.4 5 -.4z',
  goal: 'M2 0h2v13H2zM4 1h8l-2 3 2 3H4z',
  crisis: 'M7 0l7 13H0zM6 4.5h2v4H6zM6 9.6h2v2H6z',
};

export function Ahead({ game: s }: { game: GameState }) {
  const home = data.worlds[0];
  // While Earth is silent, nothing matters as much as the month in which it speaks again.
  const opens = s.silence?.ends ?? nextWindow(home, s.month);
  const from = s.silence?.started ?? opens - home.windows.everyMonths;
  const start = Math.max(1, from);
  const long = opens - start || 1;
  const marks: Mark[] = [{ month: opens, icon: ICON.window, words: s.silence ? 'Earth speaks again' : `${home.name} window`, tone: 'window' }];
  for (const w of data.worlds) if (!s.silence && !w.of && w !== home && w.windows.everyMonths > 1 && matters(s, w)) marks.push({ month: nextWindow(w, s.month), icon: ICON.window, words: `${w.name} window`, tone: 'window other' });
  for (const v of s.voyages) marks.push(v.arrives > s.month ? { month: v.arrives, icon: ICON.ship, words: `An explorer reaches ${placeOf(data, v.to)!.name}`, tone: 'ship' } : { month: v.back ?? v.arrives, icon: ICON.ship, words: 'Explorers come home', tone: 'ship' });
  for (const f of s.flights) marks.push({ month: f.lands, icon: ICON.ship, words: `${f.group ? 'Settlers land' : f.road ? 'Lorries arrive' : f.ships.length === 1 ? 'A ship lands' : `${f.ships.length} ships land`} ${onOrIn(worldOf(data, f.world))}`, tone: 'ship' });
  for (const x of whenReady(data, s)) marks.push({ month: s.month + x.months, icon: ICON.tech, words: `Research done: ${techOf(data, x.id).name}`, tone: 'tech' });
  if (s.projects.now && !whyStill(data, s)) {
    const p = projectOf(data, s.projects.now);
    marks.push({ month: s.month + p.months - monthsBuilt(s, p.id), icon: ICON.great, words: `${p.name} is finished`, tone: 'great' });
  }
  if (s.goal && !s.silence) marks.push({ month: s.goal.due, icon: ICON.goal, words: 'Your promise is due', tone: 'goal' });
  if (s.crisis && !s.silence) marks.push(crisisHere(s) ? { month: s.crisis.ends!, icon: ICON.crisis, words: `${crisisOf(data, s.crisis.id).name} is over`, tone: 'crisis' } : { month: s.crisis.strikes, icon: ICON.crisis, words: crisisOf(data, s.crisis.id).name, tone: 'crisis' });
  // A radiation storm is seen coming, and it ends again.
  for (const w of data.worlds) {
    const storm = s.colonies[w.id]?.ice?.storm;
    if (storm && w.ice) marks.push({ month: storm.starts > s.month ? storm.starts : storm.ends, icon: ICON.crisis, words: `${w.ice.storms.name}${storm.starts > s.month ? '' : ': over'}`, tone: 'crisis' });
  }
  const place = (m: number) => `${(100 * Math.min(long, Math.max(0, m - start))) / long}%`;
  return (
    <div className="ahead" role="img" aria-label={marks.map(m => `${m.words}: ${shortMonth(data, m.month)}`).join('. ')}>
      <i className="gone" style={{ width: place(s.month) }} />
      <b className="now" style={{ left: place(s.month) }} />
      {marks.filter(m => m.month >= s.month && m.month <= opens).map(m => (
        <span key={m.words + m.month} className={`mark ${m.tone}`} style={{ left: place(m.month) }} title={`${m.words}, ${shortMonth(data, m.month)}`}>
          <svg width={14} height={14} viewBox="0 0 14 14"><path d={m.icon} fill="currentColor" fillRule="evenodd" /></svg>
        </span>
      ))}
    </div>
  );
}

interface Bubble { key: number; news: News }

/** Small news rises over the map and goes away by itself. All of it stays in the list beside the map. */
export function Floating({ game: s }: { game: GameState }) {
  const seen = useRef(new Set(s.news));
  const count = useRef(0);
  const [list, setList] = useState<Bubble[]>([]);
  useEffect(() => {
    const fresh = s.news.filter(n => !seen.current.has(n) && !n.stop && n.month >= s.month - 1);
    seen.current = new Set(s.news);
    if (fresh.length === 0) return;
    const more = fresh.map(news => ({ key: ++count.current, news }));
    setList(l => [...l, ...more].slice(-3));
    setTimeout(() => setList(l => l.filter(b => !more.includes(b))), 4200);
  }, [s]);
  return <ul className="floating" aria-hidden="true">{list.map(b => <li key={b.key} className={b.news.tone}>{b.news.title}</li>)}</ul>;
}
