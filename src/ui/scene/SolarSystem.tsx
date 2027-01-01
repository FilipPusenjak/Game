// The map of the solar system: the sun, every world with its job, the roads between them and the explorers on their way.
import type { ReactNode } from 'react';
import { arrival, bodyOf, fleetPlan, flyingLiners, isFlying, joinsTowns, leaves, unfinished, docksOn, monthName, peopleOn, type GameState, type Place, type Voyage } from '../../sim';
import { data } from '../data';
import { FlyingExplorer } from './PortBuildings';
import { THEIR_PAINT, THEIR_ROCKET, VaneFlag } from './Vane';
import { Liner } from './Liner';
import { useMemo } from 'react';
import { useStill } from './moving';
import { Rocket } from './Rocket';
import { Traveller } from './TradeNet';
import { Freighter } from './Wares';

type Point = [number, number];
interface Look { at: Point; r: number; draw: ReactNode }

const crater = (x: number, y: number, r: number, c: string) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx={r} ry={r * 0.8} fill={c} />;
/** The side that looks away from the sun is dark. The sun stands on the left. */
const night = (r: number) => <path d={`M${r * 0.1} ${-r}a${r} ${r} 0 0 1 0 ${2 * r}q${r * 0.75} ${-r} 0 ${-2 * r}z`} fill="#1a1233" opacity={0.3} />;
const ball = (r: number, c: string) => <circle r={r} fill={c} />;

/** How each place is drawn. One that is not on this list still gets a ball in its own colour. */
const LOOKS: Record<string, Look> = {
  mercury: { at: [152, 226], r: 21, draw: <>{ball(21, '#b3937a')}{crater(-8, -6, 5, '#94745c')}{crater(4, 8, 6, '#94745c')}{crater(7, -9, 3, '#94745c')}{night(21)}</> },
  venus: { at: [246, 448], r: 32, draw: <>{ball(32, '#e6bd6e')}<path d="M-25 -9q12 -8 24 -2t26 -3M-28 5q16 -7 28 0t27 -1M-21 18q10 -6 21 -1t20 -3" fill="none" stroke="#f8e0a8" strokeWidth={6} strokeLinecap="round" />{night(32)}</> },
  earthPlace: { at: [358, 222], r: 35, draw: <>{ball(35, '#4f9fd6')}<path d="M-26 -14q10 -14 24 -12t8 12 -10 8 -4 12 -10 -2 -8 -18zM4 8q12 -8 20 0t-4 20 -14 -4 -2 -16zM10 -26q8 0 12 8l-8 2z" fill="#6fae58" /><path d="M-14 -31q14 -6 28 0" stroke="#fff" strokeWidth={5} strokeLinecap="round" fill="none" />{night(35)}</> },
  moonPlace: { at: [424, 168], r: 14, draw: <>{ball(14, '#cfccd5')}{crater(-4, -4, 3.4, '#a5a1ae')}{crater(4, 5, 3, '#a5a1ae')}{night(14)}</> },
  marsPlace: { at: [476, 462], r: 29, draw: <>{ball(29, '#d9663c')}<path d="M-26 6q14 -9 26 0t24 -3q-2 12 -14 16t-26 -1 -10 -12z" fill="#b54a28" /><path d="M-10 -27q10 -4 20 0q-3 7 -10 7t-10 -7z" fill="#fff" />{night(29)}</> },
  ceresPlace: { at: [604, 252], r: 26, draw: <>{ball(26, '#8797aa')}{crater(-9, -9, 6, '#6b7a8e')}{crater(9, 10, 7, '#6b7a8e')}<path d="M-6 6l4 -4 5 2 0 5 -6 2zM7 -11l4 -2 2 4 -4 2z" fill="#eefaff" />{night(26)}</> },
  jupiterMoons: {
    at: [748, 456], r: 64, draw: (
      <>
        {ball(64, '#e3b88c')}<path d="M-57 -28q56 10 114 0l5 13q-62 12 -124 0zM-64 4q64 12 128 0l-3 16q-60 12 -122 0zM-51 38q50 9 102 0l-12 12q-38 8 -78 0z" fill="#c4875a" /><ellipse cx={20} cy={13} rx={14} ry={8} fill="#cf4e34" />{night(64)}
        {([[-92, -26, 8, '#e8d27a'], [-78, 46, 10, '#dff0f6'], [88, -34, 11, '#a89a8e'], [96, 30, 9, '#7f7a86']] as [number, number, number, string][]).map(([x, y, r, c]) => <g key={x} transform={`translate(${x} ${y})`}>{ball(r, c)}{night(r)}</g>)}
      </>
    ),
  },
  titan: {
    at: [880, 196], r: 52, draw: (
      <>
        <path d="M-88 22a92 25 -14 0 1 176 -44" fill="none" stroke="#c9a262" strokeWidth={11} />
        {ball(48, '#ecd08e')}<path d="M-46 -12q46 -2 90 -22M-48 6q50 -2 95 -22M-42 24q44 -4 84 -20" stroke="#d8b468" strokeWidth={6} fill="none" />{night(48)}
        <path d="M-88 22a92 25 -14 0 0 176 -44" fill="none" stroke="#f3dfae" strokeWidth={11} />
        <g transform="translate(-58 56)">{ball(17, '#e08a2e')}<path d="M-13 3q12 -6 26 0" stroke="#f6bd70" strokeWidth={4} fill="none" strokeLinecap="round" />{night(17)}</g>
      </>
    ),
  },
};
const lookOf = (p: Place, i: number): Look => LOOKS[p.id] ?? { at: [120 + i * 100, i % 2 ? 450 : 230], r: 28, draw: <>{ball(28, p.colour)}{night(28)}</> };

const SUN: Point = [-14, 336];
/** The road from one place to another is a bow. It bends away from the sun on the way out, and towards it on the way in. */
function road([a, b]: Point, [c, d]: Point) {
  const bend: Point = [(a + c) / 2 + (d - b) * 0.16, (b + d) / 2 - (c - a) * 0.22];
  const along = (t: number): Point => [a * (1 - t) * (1 - t) + 2 * bend[0] * t * (1 - t) + c * t * t, b * (1 - t) * (1 - t) + 2 * bend[1] * t * (1 - t) + d * t * t];
  const heading = (t: number) => (Math.atan2((1 - t) * (bend[1] - b) + t * (d - bend[1]), (1 - t) * (bend[0] - a) + t * (c - bend[0])) * 180) / Math.PI;
  return { path: `M${a} ${b}Q${bend[0]} ${bend[1]} ${c} ${d}`, back: `M${c} ${d}Q${bend[0]} ${bend[1]} ${a} ${b}`, along, heading };
}

/** How far an explorer is on its way there, or on its way home. */
export function howFar(s: GameState, v: Voyage): { home: boolean; part: number } {
  const home = v.arrives <= s.month;
  return { home, part: home ? (s.month - v.arrives) / Math.max(1, (v.back ?? s.month) - v.arrives) : (s.month - v.left) / (v.arrives - v.left) };
}

/** Whether somebody lives there, or an explorer has seen it. */
export const isKnown = (s: GameState, p: Place) => !p.trip || s.reached[p.id] !== undefined;

const STARS = Array.from({ length: 46 }, (_, i) => [(i * 379) % 1000, (i * 211 + (i % 7) * 37) % 620, 1 + (i % 3) * 0.6]);

export function SolarSystem({ game: s, port, chosen, choose }: { game: GameState; /** the place where explorers leave */ port: string; chosen: string; choose: (id: string) => void }) {
  const { places } = data.solarSystem;
  const still = useStill();
  const looks = new Map(places.map((p, i) => [p.id, lookOf(p, i)]));
  const where = (id: string) => looks.get(id)!.at;
  const lived = places.filter(p => !p.trip && (!p.world || peopleOn(s, p.world) > 0) && !p.around);
  const from = places.find(p => p.world === port)!;
  const docks = docksOn(data, s, port).all;
  const orbits = places.filter(p => !p.around).map(p => {
    const [x, y] = where(p.id);
    const [dx, dy] = [x - SUN[0], y - SUN[1]];
    return { id: p.id, r: Math.sqrt(dx * dx + (dy * dy) / 0.6) };
  });
  // Ship lines between worlds. Several towns on one world share a lane.
  const lanes = s.silence ? [] : s.trade.routes.filter(r => r.level > 0 && !joinsTowns(s, r.ends)).map(r => {
    const [a, b] = r.ends.map(e => where(places.find(p => p.world === bodyOf(data.worlds.find(w => w.id === e)!))!.id));
    return { id: r.id, level: r.level, right: b[0] >= a[0], way: road(a, b) };
  });
  // A liner goes from Earth to every world on its tour, one after the other, and home again.
  const cruises = (s.silence ? [] : flyingLiners(s)).map(l => {
    const ids = [places[places.findIndex(p => !p.world && !p.trip)].id, ...new Set(l.stops.map(id => places.find(p => p.world === bodyOf(data.worlds.find(w => w.id === id)!))!.id))];
    const spots = ids.map(where);
    return { id: l.id, cabin: l.cabin, n: spots.length, way: [...spots, spots[0]].slice(1).reduce((d, to, i) => `${d}${road(spots[i], to).path.replace(/^M[^Q]*/, '')}`, `M${spots[0].join(' ')}`), half: road(spots[0], spots[1] ?? spots[0]) };
  });
  // While Earth is silent: who sends what to whom this month.
  const fleet = useMemo(() => {
    if (!s.silence) return [];
    const plan = fleetPlan(data, s);
    const body = (id: string) => bodyOf(data.worlds.find(w => w.id === id)!);
    const loads = new Map<string, number>();
    for (const m of plan.moves) if (body(m.from) !== body(m.to)) loads.set(`${body(m.from)}>${body(m.to)}`, (loads.get(`${body(m.from)}>${body(m.to)}`) ?? 0) + m.amount);
    return [...loads].map(([key]) => {
      const [a, b] = key.split('>').map(id => where(places.find(p => p.world === id)!.id));
      return { key, right: b[0] >= a[0], way: road(a, b), ships: Math.min(2, Math.max(1, Math.round((plan.stops.find(x => x.world === key.split('>')[1])?.busy ?? 1) / 3))) };
    });
  }, [s]);
  return (
    <svg className="map system" viewBox="0 0 1000 620" role="group" aria-label="Map of the solar system">
      {STARS.map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#fff2c9" opacity={0.7} />)}
      {orbits.map(o => <ellipse key={o.id} cx={SUN[0]} cy={SUN[1]} rx={o.r} ry={o.r * Math.sqrt(0.6)} fill="none" stroke="#fff" strokeOpacity={o.id === chosen ? 0.42 : 0.16} strokeWidth={2} />)}
      <circle className="glow-sun" cx={SUN[0]} cy={SUN[1]} r={124} fill="#ffb52e" opacity={0.22} />
      <circle cx={SUN[0]} cy={SUN[1]} r={92} fill="#ffc54a" /><circle cx={SUN[0]} cy={SUN[1]} r={74} fill="#ffe08a" />
      {lived.slice(1).map((p, i) => <path key={p.id} d={road(where(lived[i].id), where(p.id)).path} className="link-road" />)}
      {places.filter(p => p.trip && (isKnown(s, p) || p.id === chosen)).map(p => <path key={p.id} d={road(from ? where(from.id) : where(p.id), where(p.id)).path} className={isKnown(s, p) ? 'link-road seen' : 'link-road plan'} />)}
      {lanes.map(l => <path key={l.id} d={l.way.path} className="link-road trade" />)}
      {places.map(p => {
        const { at: [x, y], r, draw } = looks.get(p.id)!;
        const known = isKnown(s, p);
        const on = p.id === chosen;
        const small = !!p.around;
        const ring = p === from && docks > 0;
        return (
          <g key={p.id} transform={`translate(${x} ${y})`} className={`world ${on ? 'on' : ''} ${known ? '' : 'unseen'}`} role="button" tabIndex={0} aria-pressed={on} aria-label={`${p.name}, ${p.job.toLowerCase()}${known ? '' : s.rival.places.includes(p.id) ? `, ${data.rival.short} is there` : ', nobody has been there'}`} onClick={() => choose(p.id)} onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              choose(p.id);
            }
          }}>
            <circle r={small ? 30 : Math.max(r + 14, 56)} fill="transparent" />
            {on && <circle className="halo" r={r + (p.id === 'titan' ? 44 : 13)} />}
            <g className={s.silence && !p.world && !p.trip ? 'disc hushed' : 'disc'}>{draw}</g>
            {s.silence && !p.world && !p.trip && <path d={`M${-r * 0.5} ${r * 0.1}h${r}`} stroke="#fffaf4" strokeWidth={6} strokeLinecap="round" opacity={0.85} />}
            {ring && <><ellipse rx={r + 17} ry={(r + 17) * 0.34} fill="none" stroke="#fffaf4" strokeWidth={5} strokeDasharray="17 7" transform="rotate(-14)" /><path d={`M${-r} 0a${r} ${r} 0 0 1 ${2 * r} 0z`} fill="#8797aa" transform="rotate(-14)" /></>}
            {!known && <text y={9} textAnchor="middle" className="mark">?</text>}
            {known && p.trip && <g transform={`translate(${r * 0.2} ${-r * 0.9})`}><path d="M0 4v-34" stroke="#fffaf4" strokeWidth={4} strokeLinecap="round" /><path d="M2 -30l24 7 -24 8z" fill="#e4572e" /></g>}
            {(s.rival.places.includes(p.id) || (p.world && s.rival.places.includes(p.world))) && <g transform={`translate(${-r * 0.55} ${-r * 0.78})`}><VaneFlag size={small ? 0.62 : 0.86} /></g>}
            <text x={small ? 22 : 0} y={small ? 3 : r + 36} textAnchor={small ? 'start' : 'middle'} className={small ? 'name small' : 'name'}>{p.name}</text>
            {!small && <text y={r + 60} textAnchor="middle" className="job">{p.job}</text>}
          </g>
        );
      })}
      {lanes.map((l, i) => (
        <g key={l.id} className="nohit">
          {still ? <g transform={`translate(${l.way.along(0.5).join(' ')}) scale(0.42)`}><Freighter /></g> : Array.from({ length: l.level }, (_, k) => <Traveller key={k} way={l.way.path} back={l.way.back} right={l.right} seconds={34} later={i * 9 + k * 11}><g transform="scale(0.42)"><Freighter /></g></Traveller>)}
        </g>
      ))}
      {fleet.map((l, i) => (
        <g key={l.key} className="nohit">
          <path d={l.way.path} className="link-road trade" />
          {still ? <g transform={`translate(${l.way.along(0.5).join(' ')}) scale(0.42)`}><Freighter paint="#e4572e" /></g> : Array.from({ length: l.ships }, (_, k) => <Traveller key={k} way={l.way.path} back={l.way.back} right={l.right} seconds={16 + (i % 3) * 4} later={i * 3 + k * 8}><g transform="scale(0.42)"><Freighter paint="#e4572e" /></g></Traveller>)}
        </g>
      ))}
      {cruises.map((l, i) => (
        <g key={l.id} className="nohit">
          <path d={l.way} className="link-road tour" />
          <g transform={still ? `translate(${l.half.along(0.45).join(' ')})` : undefined}>
            {!still && <animateMotion dur={`${14 * l.n}s`} begin={`${-i * 9}s`} repeatCount="indefinite" path={l.way} />}
            <g transform="scale(0.4)"><Liner cabin={l.cabin} /></g>
          </g>
        </g>
      ))}
      {unfinished(data, s).filter(r => r.place && isFlying(data, s, r)).map(r => {
        // Their ships leave from Earth.
        const to = places.find(p => p.id === r.place || p.world === r.place);
        if (!to) return null;
        const [left, comes] = [leaves(data, s, r), arrival(data, s, r)];
        const way = road(where(places[places.findIndex(p => !p.world && !p.trip)].id), where(to.id));
        const t = 0.12 + (0.72 * (s.month - left)) / Math.max(1, comes - left);
        const [x, y] = way.along(t);
        return (
          <g key={r.id} className="nohit">
            <path d={way.path} className="link-road theirs" />
            <g className="sails" style={{ transform: `translate(${x}px, ${y}px)` }}>
              <title>{`${data.rival.short} arrives in ${monthName(data, comes)}`}</title>
              <circle r={22} fill="#b99be0" opacity={0.25} />
              <g transform={`rotate(${way.heading(t) + 90}) translate(0 26) scale(0.3)`}><Rocket parts={THEIR_ROCKET} paint={THEIR_PAINT} /></g>
            </g>
          </g>
        );
      })}
      {s.voyages.map(v => {
        const { home, part } = howFar(s, v);
        const way = road(where(from.id), where(v.to));
        const t = 0.12 + 0.72 * (home ? 1 - part : part);
        const [x, y] = way.along(t);
        const place = places.find(p => p.id === v.to)!;
        return (
          <g key={v.id} className="nohit">
            {!isKnown(s, place) && v.to !== chosen && <path d={way.path} className="link-road plan" />}
            <g className="sails" style={{ transform: `translate(${x}px, ${y}px)` }}>
              <title>{home ? `Home in ${monthName(data, v.back!)}` : `Arrives in ${monthName(data, v.arrives)}`}</title>
              <circle r={25} fill="#fffaf4" opacity={0.16} />
              <g transform={`rotate(${way.heading(t) + (home ? 180 : 0)})`}><FlyingExplorer size={0.36} /></g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** One world on its own, for its card. */
export function WorldPicture({ id, size }: { id: string; size: number }) {
  const i = data.solarSystem.places.findIndex(p => p.id === id);
  const { r, draw } = lookOf(data.solarSystem.places[i], i);
  const half = id === 'titan' ? 98 : id === 'jupiterMoons' ? 110 : r + 4;
  return <svg className="icon" width={size} height={size} viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`} aria-hidden="true">{draw}</svg>;
}
