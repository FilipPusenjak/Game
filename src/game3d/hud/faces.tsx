// The pictures of whoever speaks, and small pictures for goods and buildings.
import type { ReactNode } from 'react';
import looks from '../data/looks.json';
import mars from '../data/mars.json';
import people from '../data/people.json';
import { Face } from '../../ui/scene/Face';

const INK = '#3a2230';
const VIOLET = '#7b3fc4';
const GOLD = '#ffc54a';

function Round({ name, back, size, children }: { name: string; back: string; size: number; children: ReactNode }) {
  return (
    <svg className="face" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={name}>
      <clipPath id={`r-${name.slice(0, 3)}`}><circle cx={50} cy={50} r={50} /></clipPath>
      <circle cx={50} cy={50} r={50} fill={back} />
      <g clipPath={`url(#r-${name.slice(0, 3)})`}>{children}</g>
    </svg>
  );
}

const Vane = ({ size }: { size: number }) => (
  <Round name="Augusta Vane" back="#dccdf0" size={size}>
    <path d="M17 58C5 30 22 5 49 5c30 0 45 24 34 53 -3 8 -9 13 -14 14L31 72c-6 -1 -11 -6 -14 -14z" fill="#e9e4ee" />
    <path d="M24 26C30 10 44 6 54 9c-12 2 -20 9 -24 22z" fill={VIOLET} />
    <path d="M10 106c2 -24 17 -32 40 -32s38 8 40 32z" fill={VIOLET} />
    <path d="M33 77l17 21 17 -21 -7 -3H40z" fill="#fffaf4" /><path d="M29 78l21 28 -28 0zM71 78l-21 28 28 0z" fill="#53268c" />
    <path d="M42 64h16v13a8 7 0 0 1 -16 0z" fill="#d49d6d" />
    <path d="M28 42c0 -16 9 -23 22 -23s22 7 22 23c0 18 -9 30 -22 30S28 60 28 42z" fill="#efc6a0" />
    <path d="M27 45c-2 -20 9 -30 24 -30 14 0 24 9 23 28 -5 -10 -11 -15 -19 -16 -9 9 -20 10 -28 18z" fill="#f5f1f8" />
    <circle cx={27} cy={56} r={3.6} fill={GOLD} /><path d="M27 58l3 9h-6z" fill={GOLD} /><circle cx={73} cy={56} r={3.6} fill={GOLD} /><path d="M73 58l3 9h-6z" fill={GOLD} />
    <ellipse cx={41} cy={48} rx={3} ry={3.2} fill={INK} /><ellipse cx={59} cy={48} rx={3} ry={3.2} fill={INK} />
    <path d="M34 41q6 -3 11 0M55 37q6 -6 11 0" stroke="#8d8394" strokeWidth={2.6} fill="none" strokeLinecap="round" />
    <path d="M42 60q9 8 16 -2" stroke="#a3265f" strokeWidth={3.2} fill="none" strokeLinecap="round" />
    <circle cx={50} cy={91} r={4} fill={GOLD} />
  </Round>
);
const Biscuit = ({ size }: { size: number }) => (
  <Round name="Biscuit" back="#cfeaf0" size={size}>
    <path d="M66 26V13" stroke={INK} strokeWidth={3} /><circle cx={66} cy={11} r={5} fill="#e4572e" />
    <rect x={18} y={26} width={64} height={40} rx={20} fill="#fffaf4" stroke="#e5d2c0" strokeWidth={2} />
    <circle cx={50} cy={46} r={15} fill={INK} /><circle cx={50} cy={46} r={8.5} fill="#5fdcff" /><circle cx={53} cy={43} r={2.8} fill="#fff" />
    <rect x={44} y={66} width={12} height={9} fill="#a9a5a8" /><rect x={22} y={73} width={56} height={34} rx={9} fill="#ffb52e" /><rect x={22} y={82} width={56} height={6} fill="#fffaf4" />
  </Round>
);
const Percival = ({ size }: { size: number }) => (
  <Round name="Percival" back="#eadff7" size={size}>
    <rect x={30} y={4} width={40} height={24} rx={3} fill={INK} /><rect x={30} y={21} width={40} height={6} fill={GOLD} /><rect x={20} y={27} width={60} height={6} rx={3} fill={INK} />
    <circle cx={50} cy={52} r={24} fill={VIOLET} />
    <circle cx={41} cy={50} r={5} fill="#ffe9a8" /><circle cx={60} cy={50} r={5} fill="#ffe9a8" /><circle cx={60} cy={50} r={10} fill="none" stroke={GOLD} strokeWidth={3} /><path d="M69 55l6 18" stroke={GOLD} strokeWidth={2} />
    <path d="M43 64h13" stroke="#dccdf0" strokeWidth={3} strokeLinecap="round" />
    <path d="M34 106l4 -30h24l4 30z" fill={VIOLET} /><rect x={35} y={76} width={30} height={5} rx={2.5} fill={GOLD} />
  </Round>
);

/** A rover that has stood here since long before anybody came. */
const Aunt = ({ size }: { size: number }) => (
  <Round name="The Great-Aunt" back="#f3dcc4" size={size}>
    <path d="M50 74V34" stroke="#8d8790" strokeWidth={6} />
    <rect x={28} y={14} width={44} height={24} rx={7} fill="#f4efe6" stroke="#cdb9a2" strokeWidth={2} />
    <circle cx={41} cy={26} r={7.5} fill={INK} /><circle cx={41} cy={26} r={3} fill="#9fd4e4" /><circle cx={60} cy={26} r={5} fill={INK} /><circle cx={60} cy={26} r={2} fill="#9fd4e4" />
    <path d="M16 76h68v14H16z" fill="#e9e2d6" stroke="#cdb9a2" strokeWidth={2} /><path d="M20 72q14 -9 30 -3t32 2v6H20z" fill="#d98a5a" />
    <circle cx={26} cy={98} r={9} fill="#6b5a5c" /><circle cx={50} cy={98} r={9} fill="#6b5a5c" /><circle cx={74} cy={98} r={9} fill="#6b5a5c" />
  </Round>
);
/** The voice of the ship. It is always almost ready. */
const Computer = ({ size }: { size: number }) => (
  <Round name="The computer" back="#dce9ee" size={size}>
    <rect x={22} y={26} width={56} height={46} rx={9} fill="#3a2b38" /><rect x={28} y={32} width={44} height={30} rx={5} fill="#1d4a52" />
    <path d="M36 42v6M52 42v6" stroke="#8ff0d8" strokeWidth={4} strokeLinecap="round" /><path d="M36 55h18" stroke="#8ff0d8" strokeWidth={3} strokeLinecap="round" />
    <circle cx={70} cy={67} r={2.4} fill={GOLD} /><path d="M50 72v14M34 88h32" stroke="#8d8790" strokeWidth={6} strokeLinecap="round" />
  </Round>
);
/** Somebody in the last ship, seen only through a helmet. */
const Young = ({ size }: { size: number }) => (
  <Round name="Ship five" back="#d8e4f2" size={size}>
    <path d="M22 106c0 -22 12 -32 28 -32s28 10 28 32z" fill="#f4efe6" /><path d="M30 92h40" stroke="#1f8a9c" strokeWidth={6} />
    <circle cx={50} cy={48} r={29} fill="#fffaf4" /><rect x={28} y={34} width={44} height={31} rx={14} fill="#2b4058" /><path d="M35 42q8 -6 18 -4" stroke="#bfe6f2" strokeWidth={4} fill="none" strokeLinecap="round" />
  </Round>
);
const Child = ({ size }: { size: number }) => (
  <Round name="Somebody new" back="#fbe3c0" size={size}>
    <path d="M22 62c0 -24 14 -36 28 -36s28 12 28 36 -12 40 -28 40 -28 -16 -28 -40z" fill="#fffaf4" stroke="#e7cdb2" strokeWidth={2} />
    <circle cx={50} cy={52} r={18} fill="#c98d68" /><path d="M41 53q3 3 6 0M54 53q3 3 6 0M47 60q3 2.500 6 0" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" /><path d="M50 34q-4 -7 3 -8" stroke={INK} strokeWidth={2.400} fill="none" strokeLinecap="round" />
    <path d="M24 74q26 14 52 -2" stroke="#e4572e" strokeWidth={4} fill="none" />
  </Round>
);

const crew = { ...people.speakers, ...mars.crew } as Record<string, { name: string; job: string }>;
export const nameOf = (id: string) => crew[id]?.name ?? id;
export const jobOf = (id: string) => crew[id]?.job ?? '';
export function Portrait({ who, size = 76 }: { who: string; size?: number }) {
  if (who === 'vane') return <Vane size={size} />;
  if (who === 'biscuit') return <Biscuit size={size} />;
  if (who === 'percival') return <Percival size={size} />;
  if (who === 'aunt') return <Aunt size={size} />;
  if (who === 'computer') return <Computer size={size} />;
  if (who === 'young') return <Young size={size} />;
  if (who === 'child') return <Child size={size} />;
  return <Face look={(looks as unknown as Record<string, { look: number }>)[who]?.look ?? 3} size={size} />;
}

const PICTURES: Record<string, ReactNode> = {
  beds: <><path d="M3 20V7M3 16h18v4M21 16v-3a3 3 0 0 0 -3 -3h-7v6" stroke={INK} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx={7} cy={12} r={2.2} fill="#e4572e" /></>,
  air: <path d="M12 2.5c4 5 6.5 8.2 6.5 12A6.5 6.5 0 0 1 12 21a6.5 6.5 0 0 1 -6.5 -6.5c0 -3.8 2.5 -7 6.5 -12z" fill="#3fa9c9" />,
  food: <><path d="M12 21c-5 0 -8 -3.6 -8 -7.6S7 7 12 8c5 -1 8 1.4 8 5.4S17 21 12 21z" fill="#e4572e" /><path d="M12 8c0 -3 1.5 -5 4.5 -5.4C16.6 6 14.6 8 12 8z" fill="#4f9a3f" /></>,
  power: <path d="M13.5 2L5 13.6h5.6L9.4 22 19 9.8h-6.2z" fill="#ffb52e" stroke="#d98a12" strokeWidth={0.8} strokeLinejoin="round" />,
  home: <><path d="M3 19a9 9.5 0 0 1 18 0z" fill="#fffaf4" stroke="#d9bfa8" /><path d="M3 15.5h18" stroke="#e4572e" strokeWidth={2} /><path d="M9.5 19a2.5 3.2 0 0 1 5 0z" fill={INK} /><circle cx={7} cy={12.2} r={1.3} fill="#ffb45e" /><circle cx={17} cy={12.2} r={1.3} fill="#ffb45e" /></>,
  iceWorks: <><rect x={3} y={9} width={7} height={11} rx={3} fill="#8fd0e2" /><path d="M13 20L15.5 5h2L20 20M14 14h5M14.8 9.5h3.4" stroke="#e4572e" strokeWidth={1.7} fill="none" /><path d="M16.5 8v13" stroke="#8d8790" strokeWidth={1.8} /></>,
  greenhouse: <><path d="M2.5 19v-4a9.5 9.5 0 0 1 19 0v4z" fill="#d5f2f7" stroke="#8fb9c4" /><path d="M6 19c-1 -4 1 -6 2.4 -6S11 15 10 19zM13 19c-1 -5 1 -8 3 -8s3 4 2 8z" fill="#4f9a3f" /><path d="M2.5 19.4h19" stroke="#b98d6c" strokeWidth={2} /></>,
  solarField: <><path d="M5 5h14l3 11H2z" fill="#1f4583" stroke="#fffaf4" /><path d="M9.5 5L8 16M14.5 5L16 16M3.6 10.3h16.8" stroke="#8fb4ea" strokeWidth={1} /><path d="M12 16v5" stroke="#8d8790" strokeWidth={2} /></>,
  radioMast: <><path d="M8 21L11.3 7h1.4L16 21M9.4 15.5h5.2" stroke="#e4572e" strokeWidth={1.8} fill="none" /><circle cx={12} cy={5.5} r={2} fill="#ff3a1e" /><path d="M7 9.5a6 6 0 0 1 0 -8M17 9.5a6 6 0 0 0 0 -8" stroke={INK} strokeWidth={1.6} fill="none" strokeLinecap="round" /></>,
  canteen: <><path d="M4 20v-6c0 -6 3.5 -10.500 8 -12 4.500 1.500 8 6 8 12v6z" fill="#ffc54a" stroke="#d98a12" strokeWidth={0.8} /><path d="M4.300 12.500h15.400" stroke="#7b3fc4" strokeWidth={2} /><path d="M7 20.500a5 5 0 0 1 10 0z" fill={INK} /><path d="M10 9.500c-1.200 -1.400 1.200 -2 0 -3.500M14 9.500c-1.200 -1.400 1.200 -2 0 -3.500" stroke="#fffaf4" strokeWidth={1.3} fill="none" strokeLinecap="round" /></>,
  kiln: <><path d="M3.500 20.500c0 -7 2.500 -11.500 6 -12.500V3h5v5c3.500 1 6 5.500 6 12.500z" fill="#b5402a" /><path d="M5 14h14M7 10.500h10M12 8v2.500M9 10.500V14M15 10.500V14" stroke="#e58b6b" strokeWidth={0.9} /><path d="M8 20.500a4 4.600 0 0 1 8 0z" fill={INK} /><path d="M12 20.500c-2.400 0 -2.600 -2 -1.200 -3.300 .2 .8 .7 .8 .8 0 .1 -1 .7 -1.500 1.300 -1.900 -.1 1.200 1.700 2 1.700 3.400 0 1.200 -1.100 1.800 -2.600 1.800z" fill="#ffb52e" /></>,
  school: <><path d="M3 20.500V11l9 -5.500L21 11v9.500z" fill="#fffaf4" stroke="#d9bfa8" /><path d="M2.200 11.800L12 5.500l9.800 6.300" stroke="#a3265f" strokeWidth={2.200} fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M12 5.500V1.800h4.500l-1.400 1.400 1.400 1.400H12" fill="#ffb52e" /><path d="M10 20.500v-5h4v5z" fill={INK} /><rect x={5.300} y={13.500} width={2.800} height={2.800} fill="#ffb45e" /><rect x={15.900} y={13.500} width={2.800} height={2.800} fill="#ffb45e" /></>,
  clinic: <><path d="M3 20.500v-7a9 7.500 0 0 1 18 0v7z" fill="#fffaf4" stroke="#d9bfa8" /><path d="M12 8.500v7M8.500 12h7" stroke="#e4572e" strokeWidth={2.800} strokeLinecap="round" /><path d="M3 18.500h18" stroke="#1f8a9c" strokeWidth={1.800} /></>,
  bathHouse: <><path d="M3.500 13h17l-1.600 5.800a2.400 2.400 0 0 1 -2.300 1.700H7.400a2.400 2.400 0 0 1 -2.300 -1.700z" fill="#1f8a9c" /><path d="M2.500 12.700h19" stroke="#fffaf4" strokeWidth={2.400} strokeLinecap="round" /><path d="M7.500 9.500C6 7.800 9 6.800 7.500 4.500M12 9.500c-1.500 -1.700 1.500 -2.700 0 -5M16.500 9.500c-1.500 -1.700 1.500 -2.700 0 -5" stroke="#ff9d5c" strokeWidth={1.800} fill="none" strokeLinecap="round" /></>,
  powerBank: <><rect x={4} y={6} width={16} height={14.500} rx={3} fill="#fffaf4" stroke="#d9bfa8" /><rect x={7} y={3.500} width={3.500} height={3} rx={1} fill={INK} /><rect x={13.500} y={3.500} width={3.500} height={3} rx={1} fill={INK} /><rect x={4} y={15.500} width={16} height={5} rx={2.500} fill="#4f9a3f" /><path d="M13 7.500l-4.600 6.200h3.200l-.8 4.300 4.800 -6.200h-3.200z" fill="#ffb52e" stroke="#d98a12" strokeWidth={0.7} strokeLinejoin="round" /></>,
  henHouse: <><path d="M5.500 12.500c0 -4 2.500 -6.500 5 -6.500 0 3.500 2 5 5 5h4.500c0 5 -3 8 -7.200 8s-7.300 -2.500 -7.300 -6.500z" fill="#fffaf4" stroke="#d9bfa8" /><path d="M7.500 6.300c-.6 -1.800 .4 -2.800 1.300 -2.200 .2 -1.300 1.900 -1.300 2 0 1 -.3 1.700 .9 .8 2.200z" fill="#e4572e" /><path d="M5.700 9.800l-3 1.100 3 1z" fill="#ffb52e" /><circle cx={8.300} cy={8.900} r={0.900} fill={INK} /><path d="M11 13.500c1.500 2.300 4.200 2.300 6 .4" stroke="#d9a878" strokeWidth={1.300} fill="none" strokeLinecap="round" /><path d="M10.500 19v2.500M14 19v2.500" stroke="#ffb52e" strokeWidth={1.300} strokeLinecap="round" /></>,
  bellTower: <><path d="M5 21.500V5.500M19 21.500V5.500M3.500 5h17" stroke="#c98d57" strokeWidth={2} strokeLinecap="round" /><path d="M12 5.500v2" stroke={INK} strokeWidth={1.600} /><path d="M7.500 17c1.500 -1.500 1.200 -9.500 4.500 -9.500S15 15.500 16.500 17z" fill="#4c4656" /><circle cx={12} cy={18.300} r={1.500} fill="#ffb52e" /></>,
  shipHouse: <><path d="M7 20.500V11c0 -4.500 2.300 -7.500 5 -9 2.700 1.500 5 4.500 5 9v9.500z" fill="#fffaf4" stroke="#d9bfa8" /><path d="M7.800 7.500C8.800 5 10.300 3 12 2c1.700 1 3.200 3 4.200 5.500z" fill="#e4572e" /><circle cx={12} cy={11.300} r={1.900} fill="#ffb45e" stroke="#e4572e" /><path d="M10 20.500v-3.200a2 2 0 0 1 4 0v3.200z" fill={INK} /><path d="M7 15l-3 5.500h3M17 15l3 5.500h-3" fill="#e4572e" /></>,
  iceGround: <><path d="M12 3.500l9.500 5.500 -9.500 5.500L2.500 9z" fill="#e6f7fd" stroke="#8fd0e2" strokeWidth={0.8} /><path d="M2.500 9v6l9.500 5.500v-6z" fill="#a9dcec" /><path d="M21.500 9v6L12 20.500v-6z" fill="#8fd0e2" /><path d="M9 7.500l3 1.600 -1 2" stroke="#a9dcec" strokeWidth={1} fill="none" /></>,
  warmGround: <><ellipse cx={12} cy={15} rx={10} ry={5.800} fill="#c0562f" /><ellipse cx={12} cy={15} rx={8} ry={4.500} fill="#f0963a" /><ellipse cx={12} cy={15} rx={6} ry={3.300} fill="#f6da82" /><ellipse cx={12} cy={15} rx={4.400} ry={2.300} fill="#2aa4b4" /><path d="M8.500 9C7 7.300 10 6.300 8.500 4M15.500 9c-1.500 -1.700 1.500 -2.700 0 -5" stroke="#8fb9c4" strokeWidth={1.600} fill="none" strokeLinecap="round" /></>,
  panel: <g><path d="M4 5h17l-3 12H1z" fill="#2f63b8" stroke="#1f3f78" strokeWidth={1.2} strokeLinejoin="round" /><path d="M9.700 5l-3 12M15.300 5l-3 12M2.500 11h17" stroke="#9fd0ff" strokeWidth={1} /><path d="M10 17v4" stroke="#8a5a3c" strokeWidth={2} /></g>,
  stone: <path d="M12 2l5 8 -5 12 -5 -12z" fill="#4fc3ff" stroke="#1f8ac0" strokeWidth={0.8} />,
};
export const Small = ({ of, size = 24 }: { of: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{PICTURES[of]}</svg>;

export const Stars = ({ n, size = 26 }: { n: number; size?: number }) => (
  <span className="stars" role="img" aria-label={`${n} of 3 stars`}>
    {[1, 2, 3].map(i => <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1 .9 -5.2 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3 1.8 9.3l7.1 -.9z" fill={i <= n ? '#ffb52e' : 'rgba(58,34,48,.16)'} /></svg>)}
  </span>
);
