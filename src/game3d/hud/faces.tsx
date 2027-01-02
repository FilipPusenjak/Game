// The pictures of whoever speaks, and small pictures for goods and buildings.
import type { ReactNode } from 'react';
import mars from '../data/mars.json';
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

const crew = mars.crew as Record<string, { name: string; job: string; look: number }>;
export const nameOf = (id: string) => crew[id]?.name ?? id;
export const jobOf = (id: string) => crew[id]?.job ?? '';
export function Portrait({ who, size = 76 }: { who: string; size?: number }) {
  if (who === 'vane') return <Vane size={size} />;
  if (who === 'biscuit') return <Biscuit size={size} />;
  if (who === 'percival') return <Percival size={size} />;
  return <Face look={crew[who]?.look ?? 3} size={size} />;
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
  stone: <path d="M12 2l5 8 -5 12 -5 -12z" fill="#4fc3ff" stroke="#1f8ac0" strokeWidth={0.8} />,
};
export const Small = ({ of, size = 24 }: { of: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{PICTURES[of]}</svg>;

export const Stars = ({ n, size = 26 }: { n: number; size?: number }) => (
  <span className="stars" role="img" aria-label={`${n} of 3 stars`}>
    {[1, 2, 3].map(i => <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1 .9 -5.2 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3 1.8 9.3l7.1 -.9z" fill={i <= n ? '#ffb52e' : 'rgba(58,34,48,.16)'} /></svg>)}
  </span>
);
