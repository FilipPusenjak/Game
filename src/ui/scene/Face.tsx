// A face for everybody with a name. The number decides the skin, the hair and the clothes.
import type { ReactNode } from 'react';

const SKIN = [['#f6d3b3', '#e8b78f'], ['#e9b88c', '#d49d6d'], ['#c98d5f', '#b07547'], ['#9a6240', '#824f31'], ['#6e4530', '#5a3624']];
const HAIR = ['#3a2230', '#6b3e26', '#a4582b', '#d9a441', '#c9c3bd', '#1f2733', '#b3402a'];
const SHIRT = ['#e4572e', '#1f8a9c', '#ffb52e', '#a3265f', '#3f8a3a', '#46506e'];

/** Hair behind the head, and hair in front of it. */
const STYLES: ((c: string) => [ReactNode, ReactNode])[] = [
  c => [null, <path key="f" d="M26 47C22 22 38 14 52 15c16 0 26 10 23 32 -4 -8 -7 -13 -12 -16 -9 6 -24 6 -31 4 -3 3 -5 7 -6 12z" fill={c} />],
  c => [<path key="b" d="M21 78C16 40 24 14 50 14s34 26 29 64z" fill={c} />, <path key="f" d="M27 46c1 -16 8 -22 23 -22s22 6 23 22c-6 -4 -11 -9 -13 -14 -8 8 -22 13 -33 14z" fill={c} />],
  c => [<circle key="b" cx={50} cy={34} r={29} fill={c} />, <path key="f" d="M28 40c4 -14 12 -17 22 -17s18 3 22 17c-12 -7 -32 -7 -44 0z" fill={c} />],
  c => [<g key="b" fill={c}><circle cx={50} cy={12} r={10} /></g>, <path key="f" d="M26 46c-1 -19 9 -28 24 -28s25 9 24 28c-3 -9 -8 -15 -13 -17 -7 2 -15 2 -22 0 -5 2 -10 8 -13 17z" fill={c} />],
  () => [null, null],
  c => [<g key="b" fill={c}><circle cx={24} cy={40} r={12} /><circle cx={76} cy={40} r={12} /></g>, <path key="f" d="M26 44c-1 -18 10 -26 24 -26s25 8 24 26c-7 -10 -14 -14 -24 -14s-17 4 -24 14z" fill={c} />],
  c => [null, <path key="f" d="M27 40l-3 -14 9 3 3 -12 10 8 8 -11 6 11 11 -6 0 12 8 1 -6 9c-12 -8 -32 -10 -46 -1z" fill={c} />],
];

export function Face({ look, size = 64, dead }: { look: number; size?: number; dead?: boolean }) {
  const pick = <T,>(list: T[], step: number) => list[Math.floor(look / step) % list.length];
  const [skin, shade] = pick(SKIN, 1);
  const hair = pick(HAIR, 5);
  const [behind, front] = pick(STYLES, 35)(hair);
  const shirt = pick(SHIRT, 245);
  const extra = Math.floor(look / 1470) % 5;
  return (
    <svg className="icon face" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={dead ? { filter: 'grayscale(1)', opacity: 0.7 } : undefined}>
      <circle cx={50} cy={50} r={50} fill="#f7d2b4" />
      <clipPath id={`face${look}`}><circle cx={50} cy={50} r={50} /></clipPath>
      <g clipPath={`url(#face${look})`}>
        {behind}
        <path d="M14 104c2 -22 16 -30 36 -30s34 8 36 30z" fill={shirt} />
        <path d="M41 62h18v14a9 7 0 0 1 -18 0z" fill={shade} />
        <circle cx={26} cy={49} r={5.5} fill={shade} /><circle cx={74} cy={49} r={5.5} fill={shade} />
        <path d="M27 42c0 -16 10 -22 23 -22s23 6 23 22c0 18 -9 29 -23 29s-23 -11 -23 -29z" fill={skin} />
        <circle cx={41} cy={48} r={3.1} fill="#3a2230" /><circle cx={59} cy={48} r={3.1} fill="#3a2230" />
        <path d="M43 59q7 6 14 0" stroke="#3a2230" strokeWidth={2.6} fill="none" strokeLinecap="round" />
        <circle cx={35} cy={56} r={4} fill="#e4572e" opacity={0.18} /><circle cx={65} cy={56} r={4} fill="#e4572e" opacity={0.18} />
        {extra === 1 && <g fill="none" stroke="#3a2230" strokeWidth={2.6}><circle cx={41} cy={48} r={8} /><circle cx={59} cy={48} r={8} /><path d="M49 48h2" /></g>}
        {extra === 2 && <path d="M30 54c2 18 10 21 20 21s18 -3 20 -21c-4 6 -9 3 -20 3s-16 3 -20 -3z" fill={hair} />}
        {extra === 2 && <path d="M43 62q7 4 14 0" stroke="#fffaf4" strokeWidth={2.6} fill="none" strokeLinecap="round" />}
        {front}
        {extra === 3 && <path d="M25 36c3 -14 13 -20 25 -20s22 6 25 20l10 3c-18 -6 -52 -6 -60 -3z" fill={shirt} />}
      </g>
    </svg>
  );
}
