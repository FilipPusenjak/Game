// The map of trade: every world as a round island in the dark, its towns, and everything that moves between them.
import { bodyOf, joinsTowns, townName, type GameState, type Route, type TradePlan, type World } from '../../sim';
import { data } from '../data';
import { useStill } from './moving';
import { Carrier, WareIcon } from './Wares';

type Point = [number, number];
interface Island { at: Point; r: number; fill: string; dark: string }
const WIDE = 680;
const DEEP = 500;
const ISLANDS: Record<string, Island> = {
  moon: { at: [122, 116], r: 84, fill: '#c9c6cf', dark: '#a5a1ae' },
  mars: { at: [316, 322], r: 172, fill: '#d9663c', dark: '#b54a28' },
  ceres: { at: [566, 132], r: 86, fill: '#8797aa', dark: '#6b7a8e' },
  venusSky: { at: [88, 420], r: 62, fill: '#e6bd6e', dark: '#c99a48' },
  dawnTrain: { at: [574, 412], r: 62, fill: '#b3937a', dark: '#8f7059' },
};
/** Where the towns of one world stand, for one town, two, three and four. */
const SPOTS: Point[][] = [[[0, 0]], [[-74, -14], [78, 10]], [[-82, -50], [82, -26], [-14, 84]], [[-84, -62], [78, -66], [-80, 62], [82, 64]]];
/** With towns beyond Ceres the map is taller, and everybody moves up a little. */
const FAR: Record<string, [Point, number]> = { moon: [[108, 104], 80], mars: [[300, 326], 158], ceres: [[568, 104], 80], venusSky: [[86, 556], 62], dawnTrain: [[304, 564], 58], europa: [[602, 312], 62], kraken: [[548, 556], 68] };
const FAR_DEEP = 650;
const STARS = Array.from({ length: 34 }, (_, i) => [(i * 379) % WIDE, (i * 211 + (i % 7) * 37) % DEEP, 0.8 + (i % 3) * 0.5]);

function layOut(places: World[]): { deep: number; islands: (Island & { id: string })[]; where: Map<string, Point> } {
  const bodies = [...new Set(places.map(bodyOf))];
  const far = bodies.some(b => !ISLANDS[b]);
  const islands = bodies.map(id => {
    const island: Island = ISLANDS[id] ?? { at: [600, 290], r: 62, fill: data.worlds.find(w => w.id === id)?.colour ?? '#8797aa', dark: '#3a2230' };
    return far && FAR[id] ? { id, ...island, at: FAR[id][0], r: FAR[id][1] } : { id, ...island };
  });
  const where = new Map<string, Point>();
  for (const i of islands) {
    const towns = places.filter(p => bodyOf(p) === i.id);
    const spots = SPOTS[Math.min(towns.length, SPOTS.length) - 1];
    towns.forEach((t, k) => where.set(t.id, [i.at[0] + spots[k % spots.length][0], i.at[1] + spots[k % spots.length][1]]));
  }
  return { deep: far ? FAR_DEEP : DEEP, islands, where };
}

/** A bow from one town to another. */
function bow([a, b]: Point, [c, d]: Point, bent: number) {
  const mid: Point = [(a + c) / 2 + (d - b) * bent, (b + d) / 2 - (c - a) * bent];
  const along = (t: number): Point => [a * (1 - t) * (1 - t) + 2 * mid[0] * t * (1 - t) + c * t * t, b * (1 - t) * (1 - t) + 2 * mid[1] * t * (1 - t) + d * t * t];
  return { path: `M${a} ${b}Q${mid[0]} ${mid[1]} ${c} ${d}`, back: `M${c} ${d}Q${mid[0]} ${mid[1]} ${a} ${b}`, along };
}

/** Something that travels there and back for ever. It always looks where it is going. */
export function Traveller({ way, back, right, seconds, later, children }: { way: string; back: string; right: boolean; seconds: number; later: number; children: React.ReactNode }) {
  const half = (path: string, first: boolean) => (
    <g opacity={0}>
      <animateMotion dur={`${seconds}s`} begin={`${-later}s`} repeatCount="indefinite" calcMode="linear" path={path} keyTimes={first ? '0;0.5;1' : '0;0.5;1'} keyPoints={first ? '0;1;1' : '0;0;1'} />
      <animate attributeName="opacity" calcMode="discrete" dur={`${seconds}s`} begin={`${-later}s`} repeatCount="indefinite" keyTimes="0;0.5" values={first ? '1;0' : '0;1'} />
      <g transform={first === right ? undefined : 'scale(-1 1)'}>{children}</g>
    </g>
  );
  return <>{half(way, true)}{half(back, false)}</>;
}

export function TradeNet({ game: s, places, plan, from, to, tap, pick }: { game: GameState; places: World[]; plan: TradePlan; from: string; to: string | null; tap: (id: string) => void; pick: (r: Route) => void }) {
  const still = useStill();
  const { deep, islands, where } = layOut(places);
  const routes = s.trade.routes.filter(r => r.ends.every(e => where.has(e)));
  const bent = (r: { ends: [string, string] }) => (joinsTowns(s, r.ends) ? 0.1 : 0.16);
  const asked = to && where.has(from) && where.has(to) && !routes.some(r => r.ends.includes(from) && r.ends.includes(to)) ? bow(where.get(from)!, where.get(to)!, 0.12) : null;
  const press = (act: () => void) => ({ role: 'button', tabIndex: 0, onClick: act, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } } });
  return (
    <svg className="tradenet" viewBox={`0 0 ${WIDE} ${deep}`} role="group" aria-label="Map of your trade routes">
      {STARS.map(([x, y, r]) => <circle key={`${x}.${y}`} cx={x} cy={(y * deep) / DEEP} r={r} fill="#fff2c9" opacity={0.65} />)}
      {islands.map(i => (
        <g key={i.id} transform={`translate(${i.at[0]} ${i.at[1]})`}>
          <circle r={i.r} fill={i.fill} />
          {[[-0.55, 0.5, 0.17], [0.3, -0.62, 0.12], [0.62, 0.42, 0.14], [-0.2, -0.78, 0.08], [0.05, 0.78, 0.1]].map(([x, y, r]) => <ellipse key={x} cx={x * i.r} cy={y * i.r} rx={r * i.r} ry={r * i.r * 0.72} fill={i.dark} opacity={0.5} />)}
          <path d={`M${i.r * 0.25} ${-i.r * 0.968}a${i.r} ${i.r} 0 0 1 0 ${i.r * 1.936}q${i.r * 0.75} ${-i.r * 0.968} 0 ${-i.r * 1.936}z`} fill="#1a1233" opacity={0.2} />
          {places.filter(p => bodyOf(p) === i.id).length > 1 && <text y={i.r + 24 > deep - i.at[1] ? i.r - 12 : i.r + 20} textAnchor="middle" className="island">{data.worlds.find(w => w.id === i.id)!.name}</text>}
        </g>
      ))}
      {asked && <path d={asked.path} className="lane asked" />}
      {routes.map((r, n) => {
        const [a, b] = r.ends.map(e => where.get(e)!) as [Point, Point];
        const way = bow(a, b, bent(r));
        const road = joinsTowns(s, r.ends);
        const on = to !== null && r.ends.includes(from) && r.ends.includes(to);
        const full = r.level > 0 && plan.used[r.id] >= plan.room[r.id] - 0.05;
        const [x, y] = way.along(0.5);
        const words = r.level === 0 ? 'being built' : `${Math.round(plan.used[r.id])} of ${Math.round(plan.room[r.id])} t`;
        return (
          <g key={r.id} className={`way ${on ? 'on' : ''}`} aria-label={`Route ${r.ends.map(e => townName(data.worlds.find(w => w.id === e)!)).join(' to ')}, ${words}${full ? ', full' : ''}`} {...press(() => pick(r))}>
            <path d={way.path} stroke="transparent" strokeWidth={34} fill="none" />
            <path d={way.path} className={`lane ${road ? 'road' : 'sea'} size${Math.max(1, r.level)} ${r.level === 0 ? 'soon' : ''}`} />
            {road && r.level > 0 && <path d={way.path} className={`lane stripes size${r.level}`} />}
            {r.level > 0 && !still && plan.used[r.id] > 0 && <g transform="scale(1)">{Array.from({ length: r.level === 3 && !road ? 2 : 1 }, (_, k) => <Traveller key={k} way={way.path} back={way.back} right={b[0] >= a[0]} seconds={road ? 18 - 4 * r.level : 26 - 3 * r.level} later={n * 5 + k * 7}><g transform={`scale(${road ? 0.62 : 0.72})`}><Carrier road={road} level={r.level} /></g></Traveller>)}</g>}
            <g transform={`translate(${x} ${y})`} className={`tag ${full ? 'full' : ''}`}><rect x={-38} y={-12} width={76} height={24} rx={12} /><text y={5} textAnchor="middle">{r.level === 0 ? 'building' : words}</text></g>
          </g>
        );
      })}
      {places.map(p => {
        const [x, y] = where.get(p.id)!;
        const on = p.id === from || p.id === to;
        const wishes = s.trade.wish?.place === p.id;
        return (
          <g key={p.id} transform={`translate(${x} ${y})`} className={`stop ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`${townName(p)}, makes ${data.trade.wares.find(w => w.id === p.ware)!.name}`} {...press(() => tap(p.id))}>
            <circle r={31} className="disc" />
            <g transform="translate(-21 -21)"><WareIcon id={p.ware!} size={42} /></g>
            <text y={48} textAnchor="middle" className="town">{townName(p).replace(/^the /, 'The ')}</text>
            {wishes && <g transform="translate(26 -26)"><path d="M0 11C-16 1 -12 -12 -4 -11q3 0 4 4 1 -4 4 -4c8 -1 12 12 -4 22z" fill="#e4572e" stroke="#fffaf4" strokeWidth={2} /></g>}
          </g>
        );
      })}
    </svg>
  );
}
