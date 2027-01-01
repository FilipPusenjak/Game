// Small pictures of what towns and worlds make for each other, and of the lorries, trains and freighters that carry it.
import type { ReactNode } from 'react';
import { data } from '../data';

const INK = '#3a2230';
const shade = (d: string) => <path d={d} fill={INK} opacity={0.18} />;

/** How each ware is drawn. One that is not on this list still gets a crate in its own colour. */
const ART: Record<string, ReactNode> = {
  redPots: <><path d="M12 17h24l-2 5c5 4 6 12 1 18H13c-5 -6 -4 -14 1 -18z" fill="#c9552f" />{shade('M30 17h6l-2 5c5 4 6 12 1 18h-7c6 -7 6 -16 2 -23z')}<path d="M12 14h24v4H12z" fill="#e0764f" /><path d="M10 29q7 5 14 0t14 0" fill="none" stroke="#ffe0c4" strokeWidth={2.6} /></>,
  marsCheese: <><path d="M5 30L30 12q11 3 13 18z" fill="#f8d27a" /><path d="M5 30h38v10H5z" fill="#f0b53c" />{shade('M5 36h38v4H5z')}<circle cx={27} cy={23} r={3.4} fill="#e39a25" /><circle cx={16} cy={35} r={2.6} fill="#d88c1c" /><circle cx={34} cy={34} r={3.2} fill="#d88c1c" /></>,
  redTools: <><path d="M10 40L29 19l4 4L15 44z" fill="#a9773f" /><path d="M22 14l8 -6q8 2 12 10l-5 1 -3 6 -12 -11z" fill="#5f7f9c" />{shade('M30 8q8 2 12 10l-5 1 -3 6 -5 -5z')}<path d="M9 12a7 7 0 0 1 9 -3l-4 5 3 3 5 -3a7 7 0 0 1 -6 9l17 17 -4 4 -17 -18a7 7 0 0 1 -3 -14z" fill="#8fa9c0" /></>,
  minerRings: <><circle cx={24} cy={31} r={12} fill="none" stroke="#d4a017" strokeWidth={5} /><path d="M14 37a12 12 0 0 0 20 0" fill="none" stroke="#a87810" strokeWidth={5} /><path d="M17 12h14l5 6 -12 12 -12 -12z" fill="#7fd0e0" /><path d="M17 12l7 6 7 -6M12 18h24M24 18v12" stroke="#fff" strokeWidth={1.8} fill="none" opacity={0.85} /></>,
  snowGlobes: <><circle cx={24} cy={21} r={15} fill="#dff1f6" /><path d="M11 28a15 15 0 0 0 26 0q-13 -5 -26 0z" fill="#d9663c" /><path d="M20 27v-7l4 -4 4 4v7z" fill="#fffaf4" /><path d="M19 20l5 -5 5 5z" fill="#c86fa0" /><path d="M12 34h24l3 8H9z" fill="#8a4b8f" />{[[16, 15], [31, 14], [33, 22], [15, 23]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.5} fill="#f0b48c" />)}</>,
  starCharts: <><path d="M8 11h30v26H8z" fill="#3c3f8f" /><path d="M6 9q-3 2 0 5h4V9zM38 34q5 1 5 5h-5z" fill="#c9cdf0" /><path d="M14 18l7 5 6 -6 6 10 -11 4z" fill="none" stroke="#c9cdf0" strokeWidth={1.6} />{[[14, 18], [21, 23], [27, 17], [33, 27], [22, 31]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.2} fill="#ffe08a" />)}</>,
  moonGlass: <><path d="M10 8h20l8 7v26H18l-8 -7z" fill="#8fc6d6" /><path d="M10 8h20v26H10z" fill="#c9ecf5" /><path d="M14 27L25 12M18 30L28 17" stroke="#fff" strokeWidth={3} strokeLinecap="round" /></>,
  bottledSunsets: <><path d="M19 8h10v8l7 7v17H12V23l7 -7z" fill="#ffe2a6" /><path d="M12 27h24v13H12z" fill="#e4572e" /><path d="M12 25h24v6H12z" fill="#f4a03c" /><path d="M17 31a7 7 0 0 1 14 0z" fill="#fff3b0" /><path d="M12 35h24M15 38h18" stroke="#ffb52e" strokeWidth={1.6} />{shade('M30 17l6 6v17h-6z')}<path d="M18 5h12v4H18z" fill={INK} /></>,
  pocketSuns: <><path d="M10 24q0 -8 6 -10h16q6 2 6 10l2 12q0 6 -6 6H14q-6 0 -6 -6z" fill="#8a4b8f" />{shade('M31 14q7 2 7 10l2 12q0 6 -6 6h-7q6 -14 4 -28z')}<path d="M15 15q9 5 18 0l2 -8q-11 5 -22 0z" fill="#a968ad" /><circle cx={24} cy={27} r={10.5} fill="#ffe08a" /><circle cx={24} cy={27} r={7} fill="#f4a03c" /><path d="M24 12v4M24 38v4M9.500 27h3M35.500 27h3" stroke="#ffe9a8" strokeWidth={2.6} strokeLinecap="round" /><path d="M13 15h22" stroke="#ffb52e" strokeWidth={3} strokeLinecap="round" /></>,
  redSalt: <><path d="M14 14h20l3 6v20q0 3 -3 3H14q-3 0 -3 -3V20z" fill="#f3e2d6" /><path d="M11 27q7 -4 13 0t13 0v13q0 3 -3 3H14q-3 0 -3 -3z" fill="#c4553f" />{shade('M30 14h4l3 6v20q0 3 -3 3h-6z')}<path d="M15 5h18v10H15z" fill="#8a5a2c" /><circle cx={20} cy={9} r={1.3} fill="#fffaf4" /><circle cx={24} cy={9} r={1.3} fill="#fffaf4" /><circle cx={28} cy={9} r={1.3} fill="#fffaf4" />{[[16, 33], [23, 37], [30, 32], [26, 30]].map(([x, y]) => <path key={x} d={`M${x} ${y}l2.5 -2.5 2.5 2.5 -2.5 2.5z`} fill="#f0a08c" />)}</>,
  amberBeads: <><path d="M10 17a14 15 0 1 0 28 0" fill="none" stroke={INK} strokeWidth={1.8} />{[[10, 18, 4], [11.5, 26, 4.6], [17, 32.500, 5], [24, 35.500, 6.2], [31, 32.500, 5], [36.500, 26, 4.6], [38, 18, 4]].map(([x, y, r], i) => <g key={x}><circle cx={x} cy={y} r={r} fill={i % 2 ? '#f0a52c' : '#d9781a'} /><circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.32} fill="#ffe9b8" /></g>)}<path d="M10 14l3 -6h22l3 6" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" /></>,
  oldWater: <><path d="M20 7h8v6l5 8v20H15V21l5 -8z" fill="#bfe3f6" /><path d="M15 25q5 -3 9 0t9 0v16H15z" fill="#4f8fd0" />{shade('M28 20l5 5v16h-5z')}<path d="M19 5h10v4H19z" fill={INK} /><circle cx={20} cy={34} r={1.8} fill="#dff1ff" /><circle cx={25} cy={30} r={1.5} fill="#dff1ff" /></>,
};

export function WareIcon({ id, size = 34, pale = false }: { id: string; size?: number; pale?: boolean }) {
  const ware = data.trade.wares.find(w => w.id === id);
  return (
    <svg className={`icon ware ${pale ? 'pale' : ''}`} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <ellipse cx={24} cy={42} rx={17} ry={3.4} fill={INK} opacity={0.13} />
      {ART[id] ?? <><path d="M9 14h30v26H9z" fill={ware?.colour ?? '#a9773f'} /><path d="M9 14l30 26M39 14L9 40" stroke="#fff" strokeWidth={2.4} opacity={0.6} /></>}
    </svg>
  );
}

/** A round and patient ship that carries crates from world to world. It flies to the right. */
export const Freighter = ({ paint = '#1f8a9c' }: { paint?: string }) => (
  <g>
    <path d="M-25 -3l-13 -5v16l13 -5z" fill="#ffb52e" className="fl" />
    <path d="M-25 -9h8v18h-8z" fill="#6f6579" />
    {[-13, 1].map((x, i) => <g key={x}><rect x={x - 3} y={-11} width={13} height={22} rx={2.5} fill={i ? '#e4572e' : '#ffb52e'} /><path d={`M${x - 3} 3h13v5.500a2.500 2.500 0 0 1 -2.500 2.500h-8a2.500 2.500 0 0 1 -2.500 -2.500z`} fill={INK} opacity={0.18} /></g>)}
    <path d="M-17 -2.500h32v5h-32z" fill="#cbc4d2" />
    <path d="M13 -9h7q10 2 11 9 -1 7 -11 9h-7z" fill="#fffaf4" /><path d="M21 -5q5 1 6 5h-6z" fill={paint} />
  </g>
);

/** One lorry with a trailer, seen from the side. It drives to the right. */
export const Lorry = ({ paint = '#e4572e' }: { paint?: string }) => (
  <g>
    <rect x={-26} y={-17} width={32} height={15} rx={2.5} fill={paint} /><path d="M-26 -7h32v5h-32z" fill={INK} opacity={0.16} />
    <path d="M8 -14h9l6 7v5H8z" fill="#fffaf4" /><path d="M13 -12h3.500l4 5h-7.500z" fill="#3a5a78" />
    {[-20, -8, 13].map(x => <g key={x}><circle cx={x} cy={-1} r={4.2} fill={INK} /><circle cx={x} cy={-1} r={1.7} fill="#cbc4d2" /></g>)}
  </g>
);

/** An engine and three wagons. */
export const Train = ({ fast = false }: { fast?: boolean }) => (
  <g>
    {[-58, -34, -10].map((x, i) => <g key={x}><rect x={x - 11} y={-16} width={22} height={13} rx={fast ? 5 : 2} fill={['#1f8a9c', '#ffb52e', '#3f8a3a'][i]} /><path d={`M${x - 11} -7h22v4h-22z`} fill={INK} opacity={0.16} /><path d={`M${x + 11} -7h3`} stroke={INK} strokeWidth={2.4} /></g>)}
    {fast ? <path d="M4 -17h14q12 3 15 14H4z" fill="#e4572e" /> : <path d="M4 -20h11v6h12q4 1 4 11H4z" fill="#e4572e" />}
    <path d={fast ? 'M17 -14q6 2 9 6h-9z' : 'M6 -17h6v5H6z'} fill="#dff1f6" />
    {[-64, -52, -40, -28, -16, -4, 9, 24].map(x => <circle key={x} cx={x} cy={-1} r={3} fill={INK} />)}
  </g>
);

/** What drives or flies on a route of this size. */
export const Carrier = ({ road, level }: { road: boolean; level: number }) => (!road ? <Freighter /> : level >= 2 ? <Train fast={level >= 3} /> : <Lorry />);
