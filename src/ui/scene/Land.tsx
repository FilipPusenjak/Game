// The land around a town: white spots, what has been found, and the rovers on their way.
import { bodyOf, canHaveTowns, canReach, findOf, landMap, onOrIn, townName, townSpot, type GameState, type World } from '../../sim';
import { data } from '../data';
import { Box, Building } from './Building';
import { at, points, TILE, type Shades } from './iso';
import { Rover } from './moving';

interface Look { tops: string[]; sides: [string, string]; dark: string; light: string; high: number }
const LOOK: Record<string, Record<string, Look>> = {
  mars: {
    flatLand: { tops: ['#dc7a4c', '#d87447', '#df8154'], sides: ['#a9482c', '#93391f'], dark: '#b85a34', light: '#f0a078', high: 0 },
    craters: { tops: ['#cd6c49', '#c96645', '#d1724f'], sides: ['#9c4029', '#86331d'], dark: '#86331d', light: '#eb9a74', high: 0 },
    hills: { tops: ['#e58c5c', '#e28656', '#e89464'], sides: ['#b4512f', '#9c3f22'], dark: '#b4512f', light: '#f6b48c', high: 12 },
    canyons: { tops: ['#c4623f', '#c05d3b', '#c86845'], sides: ['#93391f', '#7d2d17'], dark: '#5a1f1c', light: '#e58c5c', high: 0 },
  },
  moon: {
    flatLand: { tops: ['#c9c6cf', '#c4c1ca', '#cfccd5'], sides: ['#8f8b99', '#7b7786'], dark: '#a5a1ae', light: '#e7e5ea', high: 0 },
    craters: { tops: ['#bab6c2', '#b6b2be', '#bfbbc6'], sides: ['#837f8d', '#716d7b'], dark: '#6f6a7a', light: '#e3e0e6', high: 0 },
    hills: { tops: ['#dad7de', '#d6d3da', '#dedbe2'], sides: ['#a39fad', '#8d8998'], dark: '#a39fad', light: '#f5f3f7', high: 12 },
    canyons: { tops: ['#aeaab7', '#aaa6b3', '#b2aebb'], sides: ['#78748a', '#666278'], dark: '#45405a', light: '#d4d1da', high: 0 },
  },
};

function Form({ form, look, a, b }: { form: string; look: Look; a: number; b: number }) {
  const bend = (d: string, c: string, w: number) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
  if (form === 'craters') return (
    <>
      <ellipse cx={a} cy={b} rx={33} ry={15} fill={look.light} /><ellipse cx={a} cy={b + 1.5} rx={28} ry={12} fill={look.dark} />
      <path d={`M${a - 27} ${b + 3}a28 12 0 0 0 54 0q-27 10 -54 0z`} fill={look.light} opacity={0.35} />
      <ellipse cx={a - 34} cy={b + 10} rx={7} ry={3.4} fill={look.dark} opacity={0.7} />
    </>
  );
  if (form === 'hills') return (
    <>
      {[[-19, 4, 22, 25], [16, 6, 26, 33], [0, 12, 18, 16]].map(([dx, dy, w, h]) => (
        <g key={dx}><path d={`M${a + dx - w} ${b + dy}q${w * 0.6} ${-h * 0.4} ${w} ${-h}q${w * 0.4} ${h * 0.6} ${w} ${h}q${-w} ${h * 0.3} ${-2 * w} 0z`} fill={look.dark} /><path d={`M${a + dx - w} ${b + dy}q${w * 0.6} ${-h * 0.4} ${w} ${-h}q${-w * 0.1} ${h * 0.7} ${w * 0.1} ${h * 1.12}q${-w * 0.7} 0 ${-w * 1.1} ${-h * 0.12}z`} fill={look.light} /></g>
      ))}
    </>
  );
  if (form === 'canyons') return (
    <>
      {bend(`M${a - 42} ${b - 3}l18 7 13 -9 17 8 14 -6 20 6`, look.light, 17)}
      {bend(`M${a - 42} ${b - 1}l18 7 13 -9 17 8 14 -6 20 6`, look.dark, 11)}
    </>
  );
  return <>{bend(`M${a - 26} ${b - 5}q10 -7 22 0M${a + 2} ${b + 8}q11 -7 23 0`, look.dark, 2.5)}<ellipse cx={a + 18} cy={b - 6} rx={4} ry={2.4} fill={look.dark} /></>;
}

const ICON: Record<string, [string, string]> = {
  drop: ['#2f8fb5', 'M0 -9q9 10 5.5 14.5a7 7 0 0 1 -11 0q-3.5 -4.5 5.5 -14.5z'],
  metal: ['#b8720b', 'M0 -8l9 5v7l-9 5 -9 -5v-7z'],
  tunnel: ['#5a2a2e', 'M-9 8v-7a9 9 0 0 1 18 0v7h-5v-6a4 4 0 0 0 -8 0v6z'],
  leaf: ['#3f8a3a', 'M-8 8q-3 -15 16 -16q1 17 -12 15l-3 3z'],
  steam: ['#cf4520', 'M-6 8q-4 -4 0 -8t0 -8h3q4 4 0 8t0 8zM3 8q-4 -4 0 -8t0 -8h3q4 4 0 8t0 8z'],
  lander: ['#3a5a78', 'M-5 -8h10l3 9h4v3h-3l3 5h-4l-3 -5h-10l-3 5h-4l3 -5h-3v-3h4z'],
  star: ['#d98a00', 'M0 -10l3 6.5 7 .8 -5.2 4.800 1.4 7 -6.2 -3.5 -6.2 3.5 1.4 -7 -5.2 -4.800 7 -.8z'],
  view: ['#1f8a9c', 'M-11 0q11 -13 22 0q-11 13 -22 0zM0 -4.5a4.5 4.5 0 1 0 .01 0z'],
  box: ['#8d5a2b', 'M-8 -7h16v5h-16zM-8 0h16v8h-16z'],
  stone: ['#a8323e', 'M-9 6l2 -11 8 -4 8 6 1 9z'],
};
export function FindMark({ find, size = 34 }: { find: string; size?: number }) {
  const [colour, d] = ICON[findOf(data, find).icon] ?? ICON.star;
  return <svg width={size} height={size} viewBox="-17 -17 34 34" aria-hidden="true"><circle r={16} fill="#fffaf4" stroke={colour} strokeWidth={2} /><path d={d} fill={colour} fillRule="evenodd" /></svg>;
}

export function LandMap({ game: s, world, chosen, choose }: { game: GameState; world: World; chosen: number | null; choose: (spot: number) => void }) {
  const c = s.colonies[world.id];
  const { wide, deep } = landMap(data, world.id);
  const home = townSpot({ wide, deep });
  const looks = LOOK[bodyOf(world)] ?? LOOK.mars;
  const towns = s.towns.filter(t => t.of === world.id);
  /** once new towns can begin, every place that a rover has seen is worth a look */
  const settling = canHaveTowns(data, s, world.id);
  const lookAt = (i: number) => looks[c.land[i].form] ?? looks.flatLand;
  const reach = new Set(canReach(data, s, world.id));
  const order = c.land.map((_, i) => i).sort((a, b) => (a % wide) + Math.floor(a / wide) - (b % wide) - Math.floor(b / wide) || a - b);
  const middleOf = (i: number) => at((i % wide) + 0.5, Math.floor(i / wide) + 0.5, lookAt(i).high);
  const width = ((wide + deep) * TILE.w) / 2;
  const height = ((wide + deep) * TILE.h) / 2;
  const [ha, hb] = middleOf(home);
  return (
    <svg className="map land" viewBox={`${(-deep * TILE.w) / 2 - 6} -46 ${width + 12} ${height + 46 + 34}`} role="group" aria-label={`The land around the town ${onOrIn(world)}`}>
      {order.map(i => {
        const x = i % wide;
        const y = Math.floor(i / wide);
        const { form, seen, find } = c.land[i];
        const look = lookAt(i);
        const z = look.high;
        const shades: Shades = [look.tops[(x * 7 + y * 13) % 3], ...look.sides];
        const face = points([at(x, y, z), at(x + 1, y, z), at(x + 1, y + 1, z), at(x, y + 1, z)]);
        const [a, b] = middleOf(i);
        const town = i === home ? townName(world) : towns.find(t => t.spot === i)?.name;
        const can = reach.has(i) || (seen && !!find) || (settling && seen);
        const name = data.exploring.landforms.find(f => f.id === form)!.name;
        return (
          <g
            key={i}
            className={can ? 'tile can' : 'tile'}
            role={can ? 'button' : undefined}
            tabIndex={can ? 0 : undefined}
            aria-label={can ? `${town && settling ? town : seen && find ? findOf(data, find).name : name}, row ${y + 1}, square ${x + 1}` : undefined}
            onClick={() => can && choose(i)}
            onKeyDown={e => {
              if (can && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                choose(i);
              }
            }}
          >
            <Box x={x} y={y} w={1} d={1} z={-30} h={30 + z} c={shades} />
            <polygon points={face} fill="none" stroke="#fff" strokeOpacity={0.12} />
            {town ? (
              <><path d={`M${a - 40} ${b + 8}q40 16 80 0`} fill="none" stroke={look.dark} strokeWidth={2} strokeDasharray="3 6" /><Building kind="habitat" x={x} y={y} z={z} /><path d={`M${a + 30} ${b}v-34`} stroke="#fffaf4" strokeWidth={3} strokeLinecap="round" /><path d={`M${a + 31} ${b - 34}l16 5 -16 6z`} fill={i === home ? '#e4572e' : '#2f8fb5'} /></>
            ) : <Form form={form} look={look} a={a} b={b} />}
            {!seen && (
              <g className="unknown">
                <polygon points={face} fill="#fff" opacity={reach.has(i) ? 0.16 : 0.34} />
                {!reach.has(i) && [[-20, 3, 22], [14, -3, 25], [4, 9, 20]].map(([dx, dy, r]) => <ellipse key={dx} cx={a + dx} cy={b + dy} rx={r} ry={r * 0.42} fill="#fff" opacity={0.42} />)}
              </g>
            )}
            {reach.has(i) && <polygon points={points([at(x + 0.07, y + 0.07, z), at(x + 0.93, y + 0.07, z), at(x + 0.93, y + 0.93, z), at(x + 0.07, y + 0.93, z)])} className="open" />}
            {chosen === i && <polygon points={face} className="picked" />}
            {seen && find && !town && <g transform={`translate(${a - 17} ${b - 42})`} className="nohit"><FindMark find={find} /></g>}
          </g>
        );
      })}
      {towns.length > 0 && [{ spot: home, name: townName(world) }, ...towns].map(t => {
        const [a, b] = middleOf(t.spot);
        const long = t.name.length * 7.4 + 20;
        return <g key={t.name} transform={`translate(${a} ${b + 21})`} className="nohit"><rect x={-long / 2} y={-11} width={long} height={22} rx={11} fill="#3a2230" opacity={0.88} /><text y={4.5} textAnchor="middle" fontSize={13} fontWeight={800} fill="#fffaf4">{t.name}</text></g>;
      })}
      {c.trips.map(t => {
        const [a, b] = middleOf(t.spot);
        const gone = (s.month - t.left) / (t.back - t.left);
        const part = Math.min(1, gone <= 0.5 ? gone * 2 : 2 - gone * 2);
        const back = gone > 0.5;
        return (
          <g key={t.machine} className="nohit">
            <path d={`M${ha} ${hb}L${a} ${b}`} stroke="#fffaf4" strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
            <g className="drives" style={{ transform: `translate(${ha + (a - ha) * Math.max(0.22, part)}px, ${hb + (b - hb) * Math.max(0.22, part)}px)` }}>
              <g transform={`scale(${(a >= ha) === back ? -1.3 : 1.3} 1.3)`}><Rover /></g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
