// The town on rails on Mercury: its wagons and buildings, the land that rolls by, the sunrise behind it, and the light it sends.
import type { ReactNode } from 'react';
import { landRows, sectionCosts, type Colony, type GameState, type World } from '../../sim';
import { data } from '../data';
import { at, points, type Point, type Shades } from './iso';
import { Box, Shadow, type Draw } from './shapes';

const CREAM = '#fffaf4';
const INK = '#3a2230';
const RED = '#e4572e';
const GOLD = '#f4b429';
const IRON = '#6b6478';

/** One colour on the way to another, 0 to 1. */
function mix(a: string, b: string, t: number): string {
  const part = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2].map(i => Math.round(part(a, i) + (part(b, i) - part(a, i)) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join('')}`;
}
/** The sun stands behind the last wagon, and the night lies in front of the first one. */
const HEAT = [1.15, 0.9, 0.62, 0.3, 0.08];
const DARK = [0.06, 0.2, 0.42, 0.62, 0.8];
export const lit = (colour: string, x: number, lead: number, wide: number): string => {
  const t = (x + 0.5) / wide;
  const warm = mix(colour, '#ffa45c', Math.max(0, 0.55 - t) * HEAT[lead]);
  return mix(warm, '#1b1a38', Math.max(0, t - 0.3) * DARK[lead] + (lead > 3 ? 0.14 : 0));
};
/** "gone" is how much of it the night has swallowed already, 0 to 1. */
export const litShades = (c: Shades, x: number, lead: number, wide: number, gone = 0): Shades => c.map(k => mix(lit(k, x, lead, wide), '#221c3c', gone)) as Shades;

// ---------- wagons, rails and land ----------

const along = (x: number, y: number, z: number, long: number) => `M${at(x, y, z).join(' ')}L${at(x + long, y, z).join(' ')}`;

/** Two rails on sleepers, for one section. */
function Track({ x, y, z = 0 }: { x: number; y: number; z?: number }) {
  return (
    <g className="nohit">
      {[0.12, 0.37, 0.62, 0.87].map(k => <path key={k} d={`M${at(x + k, y + 0.12, z).join(' ')}L${at(x + k, y + 0.88, z).join(' ')}`} stroke="#5a4038" strokeWidth={5} />)}
      {[0.26, 0.74].map(k => <g key={k}><path d={along(x, y + k, z, 1)} stroke={INK} strokeWidth={4.4} /><path d={along(x, y + k, z + 1.6, 1)} stroke="#d9d2dd" strokeWidth={2} /></g>)}
    </g>
  );
}

const PAINT: Record<string, Shades> = { wagon: ['#f3e6d8', '#cf4b30', '#a83618'], sunWagon: ['#fbdd9c', '#d08a2c', '#a9681a'], landingSite: ['#e9dfe6', '#8a7f95', '#6b6478'] };
/** The floor of a wagon stands this high above the ground. */
export const FLOOR = 17;

/** One wagon, with rails below it. Buildings stand on its roof. */
export function Wagon({ kind, x, y, first, last, turns }: { kind: string; x: number; y: number; first: boolean; last: boolean; /** its wheels turn */ turns: boolean }) {
  const c = PAINT[kind] ?? PAINT.wagon;
  return (
    <>
      <Track x={x} y={y} />
      <Box x={x + 0.1} y={y + 0.16} w={0.8} d={0.68} z={2} h={5} c={['#4a4054', '#3a3044', '#2e2536']} />
      {[0.2, 0.42, 0.64, 0.86].map(k => { const [a, b] = at(x + k, y + 0.9, 5); return <g key={k}><circle cx={a} cy={b} r={5.4} fill={INK} /><circle cx={a} cy={b} r={3.4} fill="none" stroke="#d9d2dd" strokeWidth={1.8} strokeDasharray="3.6 3.5" className={turns ? 'wheel' : undefined} /></g>; })}
      {!last && <Box x={x + 0.94} y={y + 0.42} w={0.14} d={0.16} z={8} h={4} c={['#6b6478', '#4a4054', '#3a3044']} />}
      <Box x={x + 0.03} y={y + 0.07} w={0.94} d={0.86} z={7} h={FLOOR - 7} c={c} />
      <path d={along(x + 0.03, y + 0.93, FLOOR - 4, 0.94)} stroke={CREAM} strokeWidth={2.4} opacity={0.85} />
      {last && [0.28, 0.72].map(k => { const [a, b] = at(x + 0.97, y + k, 12); return <g key={k}><ellipse cx={a} cy={b} rx={4.4} ry={5} fill="#fff3b0" /><ellipse cx={a} cy={b} rx={4.4} ry={5} fill="none" stroke={INK} strokeWidth={1.6} /></g>; })}
      {first && <path d={points([at(x + 0.03, y + 0.07, FLOOR), at(x + 0.03, y + 0.93, FLOOR), at(x + 0.03, y + 0.93, FLOOR + 7), at(x + 0.03, y + 0.07, FLOOR + 7)]).replace(/^/, 'M').replace(/ /g, 'L') + 'z'} fill="#ffe9b0" stroke="#d08a2c" strokeWidth={1.4} />}
    </>
  );
}

/** What lies on a square of land, apart from its colour. */
export function LandMarks({ kind, x, y, z, n }: { kind: string; x: number; y: number; z: number; n: number }): ReactNode {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  switch (kind) {
    case 'dustPlain':
      return n % 3 === 0 ? <><ellipse cx={a - 6} cy={b + 2} rx={17} ry={8} fill={INK} opacity={0.17} /><path d={`M${a - 23} ${b + 2}a17 8 0 0 0 34 0`} fill="none" stroke="#fff" strokeWidth={2} opacity={0.35} /></> : n % 3 === 1 ? <ellipse cx={a + 12} cy={b - 3} rx={9} ry={4.4} fill={INK} opacity={0.15} /> : null;
    case 'glassPlain':
      return <><path d={`M${a - 34} ${b - 2}l22 -11M${a - 16} ${b + 6}l34 -17M${a + 12} ${b + 6}l16 -8`} stroke="#dff1ff" strokeWidth={3} strokeLinecap="round" opacity={0.75} /><path d={`M${a + 18} ${b - 12}l1.800 4.600 4.800 1.800 -4.800 1.800 -1.800 4.600 -1.800 -4.600 -4.800 -1.800 4.800 -1.800z`} fill="#fff" className="blink" style={{ animationDelay: `${-n * 0.7}s` }} /></>;
    case 'silverCliff': {
      const [p, q] = at(x + 0.5, y + 1, 0);
      return <><path d={`M${a - 30} ${b}l13 -9 9 5 14 -12 10 6 14 -3`} fill="none" stroke="#f7f9fd" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /><path d={`M${p - 12} ${q - 2}l7 -10 -3 -7M${p + 9} ${q + 7}l6 -12`} fill="none" stroke="#eef1f8" strokeWidth={3} strokeLinecap="round" /></>;
    }
    case 'hollowGround':
      return <>{[[-17, 0, 14], [13, -7, 10], [12, 9, 12]].map(([dx, dy, r]) => <g key={dy}><ellipse cx={a + dx} cy={b + dy} rx={r} ry={r * 0.5} fill="#3f93c0" /><ellipse cx={a + dx} cy={b + dy + r * 0.13} rx={r * 0.8} ry={r * 0.34} fill="#1f5f92" /><path d={`M${a + dx - r} ${b + dy}a${r} ${r * 0.5} 0 0 1 ${2 * r} 0`} fill="none" stroke="#e6faff" strokeWidth={2.4} /></g>)}</>;
    default:
      return null;
  }
}

/** The land in front of the train: as far as anybody can see it, and as many sections of rails as there is metal for. */
export function Ahead({ game: s, world, c, draw }: { game: GameState; world: World; c: Colony; /** draws one square of land */ draw: (kind: string, x: number, y: number, n: number, gone: number) => ReactNode }) {
  const r = c.rails!;
  const { wide, deep } = world.map;
  const rows = landRows(world);
  const rails = Math.floor(c.materials[world.rolls!.of] / sectionCosts(data, s, world.id) + 1e-6);
  const fades = [0.22, 0.5, 0.78];
  const seen = r.coming.slice(0, fades.length);
  const post = r.next.length > 0 && r.pick === null && r.way.left <= fades.length ? r.way.left : null;
  const [a, b] = at(wide + (post ?? 0) + 0.06, deep / 2, 0);
  return (
    <g className="nohit">
      {seen.map((column, k) => (
        <g key={k}>
          {Array.from({ length: deep }, (_, y) => {
            const i = rows.indexOf(y);
            if (i >= 0) return <g key={y}>{draw(column[i], wide + k, y, r.total + k + y, fades[k])}</g>;
            return <g key={y}>{draw('dustPlain', wide + k, y, 2, fades[k])}{k < rails ? <g opacity={1 - fades[k]}><Track x={wide + k} y={y} /></g> : [0.26, 0.74].map(q => <path key={q} d={along(wide + k, y + q, 0, 1)} stroke={CREAM} strokeWidth={2} strokeDasharray="2 7" opacity={0.8 - fades[k]} />)}</g>;
          })}
        </g>
      ))}
      {post !== null && (
        <g transform={`translate(${a} ${b})`}>
          <path d="M0 6v-66" stroke="#7a4a34" strokeWidth={6} strokeLinecap="round" />
          <path d="M-4 -62h34l10 8 -10 8h-34z" fill={GOLD} /><path d="M4 -43h-34l-10 8 10 8h34z" fill={CREAM} /><path d="M-4 -24h28l10 7 -10 7h-28z" fill={RED} />
          <circle cy={-76} r={13} fill={RED} /><text y={-70} textAnchor="middle" fontSize={18} fontWeight={800} fill="#fff">?</text>
        </g>
      )}
    </g>
  );
}

// ---------- the sky ----------

const STARS = Array.from({ length: 64 }, (_, i) => [((i * 397) % 1100) - 420, ((i * 233 + (i % 9) * 41) % 380) - 190, 1.1 + (i % 3) * 0.6]);
/** How far the sun stands above the edge of the land, and how large it is. */
const SUN: ([number, number] | null)[] = [[46, 128], [108, 122], [172, 116], null, null];

/** The sunrise behind the last wagon. The closer the sun, the larger it stands there. */
export function DawnSky({ lead, wide, deep }: { lead: number; wide: number; deep: number }) {
  const sun = SUN[lead];
  const x = -deep * 31;
  // A star is seen only where no land stands in front of it.
  const free = ([p, q]: number[]) => q < Math.abs(p) * 0.5 - 30 && (p > -120 || lead > 2) && p < wide * 53 + 150;
  return (
    <g className="nohit">
      <defs>
        <radialGradient id="corona"><stop offset="0.2" stopColor="#fff0b8" /><stop offset="0.48" stopColor="#ff9c3a" stopOpacity={0.62} /><stop offset="1" stopColor="#ff7a2a" stopOpacity={0} /></radialGradient>
      </defs>
      {STARS.filter(free).map(([p, q, r]) => <circle key={`${p}.${q}`} cx={p} cy={q} r={r} fill="#fff2c9" opacity={lead > 2 ? 0.95 : 0.35 + Math.max(0, p) / 900} />)}
      <ellipse cx={x} cy={sun ? sun[0] : 150} rx={[330, 300, 250, 200, 110][lead]} ry={[250, 220, 170, 104, 52][lead]} fill="url(#corona)" opacity={[1, 0.95, 0.82, 0.6, 0.36][lead]} />
      {sun && <><circle cx={x} cy={sun[0]} r={sun[1]} fill="#ffcf5a" /><circle cx={x} cy={sun[0]} r={sun[1] * 0.84} fill="#ffe9a0" /></>}
      {lead < 2 && [0, 1, 2].map(i => <path key={i} className="shimmer" d={`M${x - 110 + i * 26} ${16 + i * 30}q36 -13 72 0t72 0`} fill="none" stroke="#fff6d8" strokeWidth={5} strokeLinecap="round" opacity={0.75} style={{ animationDelay: `${-i * 0.9}s` }} />)}
    </g>
  );
}

/** A small picture of what it is like so many months in front of the sun. */
export function LeadPicture({ lead, here }: { lead: number; here: boolean }) {
  const r = [25, 20, 14, 7, 0][lead];
  const sky = [['#f6a23c', '#c9542c'], ['#e98a3a', '#7a3550'], ['#b4593a', '#33244e'], ['#54375a', '#1a1a3a'], ['#23213f', '#0e0e26']][lead];
  return (
    <svg className="heightpic" width={54} height={38} viewBox="0 0 54 38" aria-hidden="true">
      <defs><linearGradient id={`lead${lead}`}><stop stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient><clipPath id={`frame${lead}`}><rect width={54} height={38} rx={9} /></clipPath></defs>
      <g clipPath={`url(#frame${lead})`}>
        <rect width={54} height={38} fill={`url(#lead${lead})`} />
        {lead > 1 && [[40, 7], [48, 15], [31, 5], [25, 13], [44, 22]].slice(0, lead + 1).map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.1} fill="#fff2c9" />)}
        {r > 0 && <><circle cx={4} cy={29} r={r} fill="#ffcf5a" /><circle cx={4} cy={29} r={r * 0.78} fill="#ffeaa6" /></>}
        <path d="M0 29q27 -4 54 0v9H0z" fill={mix('#8f8078', '#1b1a38', lead * 0.16)} />
        <path d="M0 33.500h54" stroke="#d9d2dd" strokeWidth={1.4} />
        {here && <g transform="translate(20 23)"><rect width={13} height={8} rx={1.600} fill={RED} /><rect x={14.500} width={13} height={8} rx={1.600} fill={GOLD} /><path d="M0 2.600h27" stroke={CREAM} strokeWidth={1.500} />{[3, 10, 17.500, 24].map(x => <circle key={x} cx={x} cy={9} r={2} fill={INK} />)}</g>}
      </g>
    </svg>
  );
}

const sky = (a: string) => <rect width={96} height={58} fill={a} />;
const bed = (c: string) => <><path d="M0 44q48 -6 96 0v14H0z" fill={c} /><path d="M0 51h96" stroke="#d9d2dd" strokeWidth={2} /><path d="M6 51v4M20 51v4M34 51v4M48 51v4M62 51v4M76 51v4M90 51v4" stroke="#5a4038" strokeWidth={3} /></>;
const WAYS: Record<string, ReactNode> = {
  smoothPlain: <>{sky('#3b2a4a')}<path d="M0 34q48 -7 96 -2v20H0z" fill="#a3958d" />{bed('#8a7c75')}{[[20, 40], [58, 37], [78, 41]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx={8} ry={2.400} fill={INK} opacity={0.22} />)}</>,
  ironHills: <>{sky('#4a2c44')}<path d="M0 44L16 22l14 11 18 -24 20 20 10 -8 18 20v10H0z" fill="#8c6558" /><path d="M48 9l20 20 -6 15H50z" fill="#6f4a42" />{[[22, 36], [44, 26], [58, 38], [76, 36], [34, 41]].map(([x, y]) => <path key={x} d={`M${x} ${y}l5 -3 5 3 -5 3z`} fill={GOLD} />)}{bed('#7a5a50')}</>,
  darkCraters: <>{sky('#14142e')}<path d="M0 30q20 -10 34 2 20 8 34 -2 16 -6 28 2v20H0z" fill="#57505f" /><ellipse cx={50} cy={34} rx={32} ry={9} fill="#16142a" /><path d="M30 37l7 -7 9 6 8 -9 10 9 6 -3q-10 8 -40 4z" fill="#cfeef7" />{bed('#4a4452')}</>,
  glassFlats: <>{sky('#5a3a4a')}<path d="M0 30h96v24H0z" fill="#56657e" /><path d="M8 40l24 -9M30 44l30 -12M62 42l22 -9" stroke="#dff1ff" strokeWidth={3} strokeLinecap="round" /><circle cx={14} cy={28} r={9} fill="#ffcf5a" /><path d="M0 30h96v3H0z" fill="#8fa3c0" />{bed('#47556c')}</>,
  silverCliffs: <>{sky('#2a2646')}<path d="M0 46V18l12 -8 14 6 10 -10 20 4 10 10 14 -6 16 12v20z" fill="#8d8fa2" /><path d="M36 6l20 4 10 10 -6 26H42z" fill="#73758a" /><path d="M8 20l8 10 -4 12M44 12l6 12 -6 14M74 20l6 10 -4 12" fill="none" stroke="#f7f9fd" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />{bed('#5f6074')}</>,
  blueHollows: <>{sky('#2f2a52')}<path d="M0 30q48 -6 96 0v22H0z" fill="#8f8a98" />{[[20, 37, 14], [52, 34, 11], [76, 39, 13]].map(([x, y, r]) => <g key={x}><ellipse cx={x} cy={y} rx={r} ry={r * 0.36} fill="#5fc0e8" /><ellipse cx={x} cy={y + 1.400} rx={r * 0.72} ry={r * 0.2} fill="#1f5f92" /></g>)}{bed('#77717f')}</>,
};
/** What a kind of way looks like. */
export const WayPicture = ({ way, width = 96 }: { way: string; width?: number }) => (
  <svg className="waypic" width={width} height={(width * 58) / 96} viewBox="0 0 96 58" aria-hidden="true">{WAYS[way] ?? WAYS.smoothPlain}</svg>
);

// ---------- buildings ----------

/** A drill on a long arm. It leans over the side of the train, to the land that is nearer. */
const railDrill: Draw = (x, y, z) => {
  const back = y < 3;
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const [p, q] = back ? at(x + 0.5, y - 0.06, z + 30) : at(x + 0.5, y + 1, z + 26);
  const tip = back ? 26 : 34;
  const arm = <g><path d={`M${a} ${b - 26}L${(a + p) / 2} ${Math.min(b, q) - 46}L${p} ${q}`} fill="none" stroke="#8a5c10" strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" /><path d={`M${a} ${b - 27}L${(a + p) / 2} ${Math.min(b, q) - 47}L${p} ${q - 1}`} fill="none" stroke="#ffc440" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" /><circle cx={(a + p) / 2} cy={Math.min(b, q) - 46} r={4.400} fill={INK} /></g>;
  const bit = <g><path d={`M${p - 7} ${q - 4}h14v8h-14z`} fill={INK} /><path d={`M${p - 7} ${q + 4}h14l-3 9h1l-3 8h1l-3 ${tip - 21} -3 ${21 - tip}h1l-3 -8h1z`} fill="#cfc8d6" /><path d={`M${p} ${q + 4}h7l-3 9h1l-3 8h1l-3 ${tip - 21}z`} fill="#948ca0" /></g>;
  return (
    <>
      <Shadow p={[a, b]} r={34} />
      {back && <>{bit}{arm}</>}
      <Box x={x + 0.2} y={y + 0.2} w={0.6} d={0.6} z={z} h={17} c={['#ffd27a', '#dc9422', '#b87412']} />
      <Box x={x + 0.26} y={y + 0.3} w={0.34} d={0.4} z={z + 17} h={13} c={['#fff3dd', '#f0c987', '#d9a75a']} />
      <path d={points([at(x + 0.3, y + 0.7, z + 27), at(x + 0.56, y + 0.7, z + 27), at(x + 0.56, y + 0.7, z + 20), at(x + 0.3, y + 0.7, z + 20)]).replace(/^/, 'M').replace(/ /g, 'L') + 'z'} fill="#5d8fb0" />
      {!back && <>{arm}{bit}</>}
    </>
  );
};

const flake = (a: number, b: number, k: number, c = '#fff') => <path d={`M${a} ${b - k}v${2 * k}M${a - k * 0.87} ${b - k / 2}l${k * 1.74} ${k}M${a - k * 0.87} ${b + k / 2}l${k * 1.74} ${-k}`} stroke={c} strokeWidth={k * 0.28} strokeLinecap="round" />;
const iceCatcher: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const [p, q] = at(x + 0.72, y + 0.6, z);
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      <Box x={x + 0.12} y={y + 0.14} w={0.76} d={0.72} z={z} h={7} c={['#dfeff6', '#8fb6c9', '#749db2']} />
      {/* Cold nets, in which the frost grows. */}
      {[[0.24, 0.3], [0.42, 0.3]].map(([f, g], i) => {
        const [m, n] = at(x + f, y + g, z + 7);
        return <g key={f}><path d={`M${m} ${n}v-10`} stroke={IRON} strokeWidth={4} /><path d={`M${m - 15} ${n - 46}l30 -9v38l-30 9z`} fill="#eefaff" stroke="#6f9db5" strokeWidth={2.600} strokeLinejoin="round" /><path d={`M${m - 5} ${n - 49}v38M${m + 5} ${n - 52}v38M${m - 15} ${n - 34}l30 -9M${m - 15} ${n - 22}l30 -9`} stroke="#a9d3e4" strokeWidth={1.800} />{flake(m, n - 30, 7.500, i ? '#4fa9d8' : '#7fc4e6')}</g>;
      })}
      <path d={`M${p - 17} ${q}v-21a17 8 0 0 1 34 0v21a17 8 0 0 1 -34 0z`} fill="#5bb0d6" /><path d={`M${p + 4} ${q + 7.500}q13 -1 13 -7.500v-21h-13z`} fill="#3f8fb8" />
      <path d={`M${p - 17} ${q - 21}a17 15 0 0 1 34 0a17 8 0 0 1 -34 0z`} fill="#eaf8fd" /><path d={`M${p - 11} ${q - 26}a11 9 0 0 1 8 -6`} stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" />
      {flake(p - 5, q - 5, 7)}
    </>
  );
};

const mirrorWagon: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.52, y + 0.52, z);
  const [p, q] = at(x + 0.78, y + 0.7, z);
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      <Box x={x + 0.22} y={y + 0.22} w={0.56} d={0.56} z={z} h={8} c={['#f1e4ea', '#a99bb5', '#8a7c98']} />
      <path d={`M${a} ${b - 6}L${a + 1} ${b - 34}`} stroke={IRON} strokeWidth={7} strokeLinecap="round" /><circle cx={a + 1} cy={b - 34} r={6} fill={INK} />
      {/* It looks back over the last wagon, at the sun. */}
      <g transform={`translate(${a - 4} ${b - 42}) rotate(-26)`}>
        <ellipse rx={31} ry={37} fill="#a8700f" /><ellipse cx={-2.600} cy={-1} rx={29} ry={35} fill="#ffe7a3" />
        <path d="M-29 8a29 35 0 0 1 20 -42l18 2q-30 24 -33 56z" fill="#fff" opacity={0.85} /><path d="M6 32q24 -18 20 -48q6 30 -20 48z" fill="#f2a93a" />
        <path d="M-2.600 -36v70M-31 -1h57" stroke="#d99a2c" strokeWidth={1.800} opacity={0.8} />
      </g>
      <path d={`M${p - 11} ${q + 2}v-17a11 5.500 0 0 1 22 0v17a11 5.500 0 0 1 -22 0z`} fill={RED} /><path d={`M${p + 3} ${q + 7}q8 -1 8 -5v-17h-8z`} fill="#bf3f1c" /><ellipse cx={p} cy={q - 15} rx={11} ry={5.500} fill="#f58a63" /><circle cx={p} cy={q - 2} r={4} fill={CREAM} /><path d={`M${p} ${q - 2}l2 -2.500`} stroke={INK} strokeWidth={1.500} />
    </>
  );
};

const sunCannon: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={38} />
      <path d={`M${a - 32} ${b + 2}v-9a32 16 0 0 1 64 0v9a32 16 0 0 1 -64 0z`} fill="#4f4a78" /><path d={`M${a + 8} ${b + 17}q24 -2 24 -15v-9h-24z`} fill="#3c3862" /><ellipse cx={a} cy={b - 7} rx={32} ry={16} fill="#7a74a8" /><ellipse cx={a} cy={b - 8} rx={23} ry={11} fill="#5b5588" />
      <path d={`M${a - 15} ${b - 8}v-16q15 -12 30 0v16q-15 9 -30 0z`} fill={CREAM} /><path d={`M${a + 3} ${b - 31}q7 1 12 7v16q-5 3 -12 4z`} fill="#dccfc8" />
      <g transform={`translate(${a} ${b - 26}) rotate(24)`}>
        <path d="M-10 10v-46h20v46q-10 7 -20 0z" fill="#8d86bd" /><path d="M3 -36h7v46q-3 3 -7 3.500z" fill="#6a639a" />
        {[-4, -16, -28].map(h => <path key={h} d={`M-13 ${h}h26v6h-26z`} fill={GOLD} />)}{[-4, -16, -28].map(h => <path key={h} d={`M4 ${h}h9v6h-9z`} fill="#cf8f14" />)}
        <path d="M-15 -36h30l-3 -9h-24z" fill={INK} /><ellipse cy={-45} rx={13} ry={5.500} fill="#fff3b0" /><ellipse cy={-45} rx={7} ry={2.800} fill="#fff" />
      </g>
    </>
  );
};

const railCrane: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.4, y + 0.42, z);
  const [p, q] = at(x + 0.86, y + 0.56, z + 62);
  const [m, n] = at(x + 0.16, y + 0.34, z + 52);
  return (
    <>
      <Shadow p={at(x + 0.5, y + 0.5, z)} r={38} />
      <Box x={x + 0.14} y={y + 0.16} w={0.56} d={0.58} z={z} h={13} c={['#ffd98a', '#d98e22', '#b56f14']} />
      <path d={`M${a - 8} ${b - 10}V${b - 62}M${a + 8} ${b - 10}V${b - 62}M${a - 8} ${b - 14}l16 -12 -16 -12 16 -12 -16 -12`} fill="none" stroke="#e39a1c" strokeWidth={3.600} strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${m} ${n}L${a} ${b - 66}L${p} ${q}M${a} ${b - 84}L${p - 8} ${q - 2}M${a} ${b - 84}L${m} ${n}M${a} ${b - 62}V${b - 84}`} fill="none" stroke="#c97f12" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      <path d={`M${m - 9} ${n - 3}l15 -6v13l-15 6z`} fill={INK} />
      <g className="sways" style={{ transformOrigin: `${p}px ${q}px` }}>
        <path d={`M${p} ${q}v22l-22 14M${p} ${q + 22}l16 -6`} fill="none" stroke={INK} strokeWidth={2} />
        <path d={`M${p - 32} ${q + 42}l54 -27`} stroke="#5a4038" strokeWidth={9} strokeDasharray="5 6" /><path d={`M${p - 34} ${q + 39}l56 -28M${p - 30} ${q + 46}l56 -28`} stroke="#d9d2dd" strokeWidth={3} strokeLinecap="round" />
      </g>
      <Box x={x + 0.24} y={y + 0.52} w={0.26} d={0.24} z={z + 13} h={15} c={['#fff3dd', '#7fb7cf', '#5f97b3']} />
    </>
  );
};

const silverDrill: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.46, y + 0.46, z);
  return (
    <>
      <Shadow p={[a, b + 4]} r={36} />
      <Box x={x + 0.1} y={y + 0.1} w={0.72} d={0.72} z={z} h={6} c={['#d8dbe6', '#8b90a8', '#6f748e']} />
      <path d={`M${a - 24} ${b - 6}L${a - 4} ${b - 80}M${a + 24} ${b - 6}L${a + 4} ${b - 80}M${a} ${b + 6}V${b - 80}`} stroke="#4f5470" strokeWidth={4} strokeLinecap="round" />
      <path d={`M${a - 19} ${b - 24}h38M${a - 14} ${b - 43}h28M${a - 9} ${b - 61}h18M${a - 19} ${b - 24}l33 -19M${a + 19} ${b - 24}l-33 -19`} stroke="#6f748e" strokeWidth={2.400} />
      <path d={`M${a - 5} ${b - 72}h10v50h-10z`} fill="#e9ecf5" /><path d={`M${a + 1} ${b - 72}h4v50h-4z`} fill="#aab0c6" /><path d={`M${a - 5} ${b - 22}h10l-5 24z`} fill="#c3c8da" />
      <circle cx={a} cy={b - 82} r={6.500} fill={RED} /><circle cx={a} cy={b - 82} r={2.600} fill={CREAM} />
      <Box x={x + 0.6} y={y + 0.6} w={0.3} d={0.3} z={z} h={9} c={['#eef1f8', '#a9aec4', '#8b90a8']} />
      {[[0.66, 0.7], [0.76, 0.66], [0.74, 0.8]].map(([f, g]) => { const [p, q] = at(x + f, y + g, z + 11); return <path key={f} d={`M${p - 5} ${q}l5 -5 5 5 -5 4z`} fill="#fff" stroke="#9aa0ba" strokeWidth={1.200} />; })}
    </>
  );
};

const iceBar: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  const [p, q] = at(x + 0.5, y + 0.86, z);
  return (
    <>
      <Shadow p={[a, b]} r={40} />
      <Box x={x + 0.14} y={y + 0.14} w={0.72} d={0.72} z={z} h={27} c={['#eefbff', '#9fd6ec', '#7fbedb']} />
      {[9, 18].map(h => <path key={h} d={`M${at(x + 0.14, y + 0.86, z + h).join(' ')}L${at(x + 0.86, y + 0.86, z + h).join(' ')}L${at(x + 0.86, y + 0.14, z + h).join(' ')}`} fill="none" stroke="#dff6ff" strokeWidth={2} />)}
      <path d={`M${p - 8} ${q + 1}v-15a8 9 0 0 1 16 8v15z`} fill="#3b6f93" /><path d={`M${p - 4} ${q - 1}v-11a5 6 0 0 1 9 5v11z`} fill="#ffcf6b" />
      {/* Icicles under the roof, and a sign that glows. */}
      <path d={`M${at(x + 0.14, y + 0.86, z + 27).join(' ')}l4 11 5 -6 5 13 5 -8 5 12 5 -8 5 13 5 -7 3 6`} fill="#fff" opacity={0.9} />
      <path d={`M${a - 3} ${b - 27}v-10h6v10z`} fill={INK} /><circle className="glow" cx={a} cy={b - 54} r={22} fill="#ff8fc0" opacity={0.3} />
      <path d={`M${a - 15} ${b - 68}h30l-13 15v12h6M${a - 2} ${b - 53}v12h-6`} fill="none" stroke="#ff6fae" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /><path d={`M${a - 9} ${b - 62}h18l-9 9z`} fill="#8fe3f4" /><circle cx={a + 11} cy={b - 70} r={5} fill={GOLD} />
    </>
  );
};

const sunWatch: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.52, y + 0.52, z);
  return (
    <>
      <Shadow p={[a, b]} r={40} />
      <Box x={x + 0.14} y={y + 0.14} w={0.74} d={0.74} z={z} h={12} c={['#efe2ee', '#8f7fa8', '#75668f']} />
      <path d={`M${a - 27} ${b - 12}a27 28 0 0 1 54 0a27 13 0 0 1 -54 0z`} fill="#4a3f68" /><path d={`M${a + 5} ${b + 1}q22 -2 22 -13a27 28 0 0 0 -19 -27q12 20 -3 40z`} fill="#382f52" /><path d={`M${a - 19} ${b - 22}a20 20 0 0 1 11 -12`} stroke="#a99bc9" strokeWidth={3.400} strokeLinecap="round" fill="none" />
      <g transform={`translate(${a - 8} ${b - 30}) rotate(-52)`}>
        <path d="M-10 6h20v-34h-20z" fill={CREAM} /><path d="M3 6h7v-34h-7z" fill="#dccfc8" /><path d="M-13 -28h26v-9h-26z" fill={RED} /><path d="M-10 -8h20v5h-20z" fill={GOLD} />
        <ellipse cy={-37} rx={13} ry={6} fill="#1a1428" /><circle cy={-37} r={4} fill="#ff9c3a" className="glow" />
      </g>
    </>
  );
};

const sunDish: Draw = (x, y, z) => {
  const [a, b] = at(x + 0.5, y + 0.5, z);
  return (
    <>
      <Shadow p={[a, b]} r={42} />
      <Box x={x + 0.34} y={y + 0.34} w={0.32} d={0.32} z={z} h={12} c={['#f1e4ea', '#a99bb5', '#8a7c98']} />
      <path d={`M${a - 38} ${b - 31}q38 46 76 0z`} fill="#a8700f" /><path d={`M${a + 6} ${b - 9}q20 -4 32 -22h-34z`} fill="#8a5a08" />
      <ellipse cx={a} cy={b - 31} rx={38} ry={16} fill="#ffe7a3" /><ellipse cx={a} cy={b - 29} rx={31} ry={12} fill="#f9c75a" />
      {[-0.66, 0, 0.66].map(k => <path key={k} d={`M${a + 36 * k} ${b - 31 - 15 * (1 - k * k * 0.9)}Q${a + 20 * k} ${b - 26} ${a + 34 * k} ${b - 31 + 15 * (1 - k * k * 0.9)}`} fill="none" stroke="#d99a2c" strokeWidth={1.800} />)}
      <path d={`M${a - 25} ${b - 25}L${a} ${b - 56}L${a + 25} ${b - 25}M${a} ${b - 20}V${b - 56}`} fill="none" stroke={IRON} strokeWidth={2.600} /><circle cx={a} cy={b - 57} r={6.500} fill={RED} /><circle cx={a - 1.500} cy={b - 58.500} r={2.200} fill="#ffd0bd" />
    </>
  );
};

export const RAIL_DRAWINGS: Record<string, Draw> = { railDrill, iceCatcher, mirrorWagon, sunCannon, railCrane, silverDrill, iceBar, sunWatch, sunDish };

/** Light that leaves a sun cannon, or that falls into a power dish. */
export function LightBeam({ p: [a, b], up }: { p: Point; up: boolean }) {
  const [dx, dy] = up ? [102, -230] : [-58, -300];
  const [near, far] = up ? [9, 15] : [26, 12];
  return (
    <g className="nohit beam" opacity={0.85}>
      <path d={`M${a - near} ${b}L${a + dx - far} ${b + dy}h${2 * far}L${a + near} ${b}z`} fill="#fff0a8" opacity={0.3} />
      <path d={`M${a - near * 0.4} ${b}L${a + dx - far * 0.4} ${b + dy}h${far * 0.8}L${a + near * 0.4} ${b}z`} fill="#fffbe0" opacity={0.6} />
      <path className={up ? 'beam-up' : 'beam-down'} d={`M${a} ${b}l${dx} ${dy}`} stroke="#fff" strokeWidth={up ? 4 : 5} strokeDasharray="16 44" strokeLinecap="round" />
    </g>
  );
}

// ---------- the big project, and the train of the rival ----------

/** A flower of mirrors on a tall stem. Its middle is at 0, 0. */
export const flower = () => (
  <>
    <path d="M-5 24q-8 60 -2 128h16q-8 -66 0 -128z" fill="#5c8f4a" /><path d="M2 24q-5 64 -1 128h8q-8 -66 0 -128z" fill="#437338" />
    <path d="M-4 96q-36 -6 -48 -32q36 -2 48 32zM6 120q32 -4 44 -26q-34 -4 -44 26z" fill="#6fa65a" />
    {Array.from({ length: 16 }, (_, i) => <g key={i} transform={`rotate(${i * 22.5})`}><path d="M0 -24q-17 -24 0 -54q17 30 0 54z" fill={i % 2 ? '#ffd866' : '#f4b429'} /><path d="M0 -24q-17 -24 0 -54q-4 30 0 54z" fill="#fff" opacity={0.5} /></g>)}
    <circle r={29} fill="#a8700f" /><circle r={25} fill="#6b3f1c" />
    {[[0, 0], [-10, -6], [10, -6], [-10, 7], [10, 7], [0, 13], [0, -13]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={4} fill="#ffe08a" className="blink" style={{ animationDelay: `${-(x + y) * 0.13}s` }} />)}
  </>
);

/** Three wagons with curtains, all in violet. */
export const VioletTrain = ({ paint, dark, gold }: { paint: string; dark: string; gold: string }) => (
  <g>
    <path d="M-78 9l156 80" stroke={INK} strokeWidth={4} /><path d="M-78 6l156 80" stroke="#d9d2dd" strokeWidth={2} />
    {[0, 1, 2].map(i => (
      <g key={i} transform={`translate(${-58 + i * 50} ${8 + i * 25.700})`}>
        <path d="M-22 -12l44 22.600v-22l-44 -22.600z" fill={paint} /><path d="M-22 -34l14 -7 44 22.600 -14 7z" fill="#cdb6ec" /><path d="M22 10.600l14 -7v-22l-14 7z" fill={dark} />
        {[-14, 0].map(x => <path key={x} d={`M${x} ${x * 0.51 - 15}l9 4.600v9l-9 -4.600z`} fill="#fff3b0" />)}{[-14, 0].map(x => <path key={x} d={`M${x} ${x * 0.51 - 15}l3.400 1.800 -3.400 6z`} fill={gold} />)}
        {[-14, 10].map(x => <circle key={x} cx={x} cy={x * 0.51 + 1} r={4.600} fill={INK} />)}
      </g>
    ))}
  </g>
);
