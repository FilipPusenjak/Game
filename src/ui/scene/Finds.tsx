// A small picture for every great discovery. Something in each of them glows, because it comes from the sea under the ice.
import type { ReactNode } from 'react';

const GLOW = '#7ff0cf';
const PALE = '#d8fff1';
const CREAM = '#fff3dd';
const RED = '#e5552b';
const DARK = '#0c2b33';
const line = (d: string, c = GLOW, w = 3) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const stars = (list: [number, number][]) => list.map(([x, y]) => <circle key={`${x}.${y}`} cx={x} cy={y} r={1.3} fill="#fff" opacity={0.8} />);

/** A rocket that points up, with its feet at 0, 0. */
const Ship = ({ c = RED }: { c?: string }) => (
  <g>
    <path d="M-7 -6l-6 8v5h6zM7 -6l6 8v5h-6z" fill={c} />
    <path d="M-8 4v-24q0 -14 8 -22q8 8 8 22v24z" fill={CREAM} /><path d="M2 4v-44q6 8 6 20v24z" fill="#e0cdb4" />
    <path d="M-7.500 -24q1 -11 7.500 -18q6.500 7 7.500 18z" fill={c} /><circle cx={0} cy={-15} r={3.600} fill="#3f93b3" />
  </g>
);
const Dome = ({ x, c }: { x: number; c: string }) => (
  <g transform={`translate(${x} 66)`}><path d="M-15 0a15 15 0 0 1 30 0z" fill={c} /><path d="M-10 -5a11 11 0 0 1 7 -7" stroke="#fff" strokeWidth={2.500} strokeLinecap="round" fill="none" opacity={0.7} /><rect x={-4} y={-8} width={8} height={8} rx={2} fill={DARK} /><path d="M-17 0h34v4h-34z" fill="#c98f6a" /></g>
);
const Robot = ({ x, c }: { x: number; c: string }) => (
  <g transform={`translate(${x} 50)`}>
    <path d="M0 -18v-8" stroke={CREAM} strokeWidth={3} /><circle className="glows" cx={0} cy={-28} r={4} fill={GLOW} />
    <rect x={-15} y={-18} width={30} height={24} rx={7} fill={c} /><rect x={-11} y={-13} width={22} height={11} rx={5} fill={DARK} /><circle cx={-5} cy={-7.500} r={2.600} fill={PALE} /><circle cx={5} cy={-7.500} r={2.600} fill={PALE} />
    <path d="M-11 8h22v14h-22z" fill={c} opacity={0.75} /><path d="M-4 12h8v4h-8z" fill={DARK} />
  </g>
);

const FINDS: Record<string, ReactNode> = {
  backDoor: (
    <>
      {stars([[14, 16], [104, 62], [90, 12], [30, 74]])}
      <path d="M46 20h28v44h-28z" fill="#08222a" stroke={CREAM} strokeWidth={4} strokeLinejoin="round" />
      <circle cx={60} cy={46} r={15} fill="#f0b44c" /><path d="M46 42q14 -7 28 0M46 51q14 6 28 0" stroke="#fbdc9a" strokeWidth={3} fill="none" />
      <g className="glows">{line('M12 78q18 -12 28 -28q12 -24 28 -18q16 8 4 26q-4 8 -14 8')}</g>{line('M58 66q28 2 42 -28', GLOW, 3)}
      <circle cx={103} cy={30} r={9} fill={RED} /><path d="M97 28q5 -4 10 0" stroke="#ffb08f" strokeWidth={2} fill="none" /><circle cx={12} cy={78} r={6} fill="#4fa3d8" />
    </>
  ),
  torchShips: (
    <>
      {stars([[18, 18], [34, 58], [98, 70], [70, 12], [12, 46]])}
      <g transform="translate(66 40) rotate(58)"><path className="glows" d="M-7 6q-6 24 7 52q13 -28 7 -52z" fill={GLOW} /><path d="M-3.500 6q-3 16 3.500 34q6.500 -18 3.500 -34z" fill={PALE} /><Ship /></g>
    </>
  ),
  endlessReactor: (
    <>
      <ellipse cx={60} cy={74} rx={34} ry={8} fill="#08222a" />
      <path d="M36 34v34a24 8 0 0 0 48 0v-34z" fill="#8fa3b8" /><path d="M66 76q18 -1 18 -8v-34h-18z" fill="#6f8398" /><ellipse cx={60} cy={34} rx={24} ry={8} fill="#c6d3df" /><ellipse className="glows" cx={60} cy={34} rx={16} ry={5} fill={GLOW} />
      <path d="M50 26v-12M60 24v-16M70 26v-12" stroke={GLOW} strokeWidth={4} strokeLinecap="round" opacity={0.7} />
      {line('M60 54q-6 -9 -12 -5q-6 5 0 10q6 4 12 -5q6 -9 12 -5q6 5 0 10q-6 4 -12 -5', CREAM, 3.5)}
    </>
  ),
  longWire: (
    <>
      <path d="M0 66q30 -8 60 0t60 0v24h-120z" fill="#a8543a" />
      <Dome x={22} c="#f0a52c" /><Dome x={98} c="#4fa3b8" />
      <path d="M43 68v-34M77 68v-34M37 38h12M71 38h12" stroke="#8a5b3f" strokeWidth={4} strokeLinecap="round" />
      <g className="glows">{line('M22 50q8 -6 21 -14q17 12 34 0q13 8 21 14', GLOW, 3.5)}</g><circle cx={60} cy={44} r={4} fill={PALE} />
    </>
  ),
  lightBread: (
    <>
      <ellipse className="glows" cx={60} cy={38} rx={42} ry={30} fill={GLOW} opacity={0.22} />
      {[[34, -12, 0.86], [60, 0, 1.05], [86, 12, 0.86]].map(([x, turn, k]) => (
        <g key={x} transform={`translate(${x} 80) rotate(${turn}) scale(${k})`}>
          <path d="M0 0v-34" stroke="#9fd06a" strokeWidth={4} strokeLinecap="round" />
          {[0, 1, 2, 3].map(i => <g key={i}><ellipse cx={-6} cy={-30 - i * 9} rx={4.500} ry={7} fill="#ffe08a" transform={`rotate(-24 -6 ${-30 - i * 9})`} /><ellipse cx={6} cy={-30 - i * 9} rx={4.500} ry={7} fill={PALE} transform={`rotate(24 6 ${-30 - i * 9})`} /></g>)}
          <ellipse cx={0} cy={-66} rx={4.500} ry={7} fill="#fff6cf" />
        </g>
      ))}
    </>
  ),
  starBorn: (
    <>
      {stars([[12, 20], [108, 24], [20, 62], [104, 60], [60, 6]])}
      <path d="M60 8v10M36 18h48M36 18v8M84 18v8M60 18v5" stroke={CREAM} strokeWidth={2.500} strokeLinecap="round" /><circle cx={36} cy={30} r={5} fill={RED} /><circle cx={60} cy={28} r={5} fill="#c9c4d6" /><circle cx={84} cy={30} r={5} fill="#4fa3d8" />
      <ellipse className="glows" cx={60} cy={58} rx={38} ry={20} fill={GLOW} opacity={0.3} />
      <path d="M44 48q34 -8 46 10q2 12 -12 14q-30 4 -42 -10z" fill={CREAM} /><path d="M58 47l6 25M72 48l4 23" stroke="#e7b9a0" strokeWidth={3} /><circle cx={42} cy={55} r={12} fill="#f0c19a" /><path d="M36 54q2 3 4 0M44 54q2 3 4 0M39 61q3 3 6 0" stroke={DARK} strokeWidth={1.800} fill="none" strokeLinecap="round" /><path d="M38 44q6 -6 9 1" stroke="#8a4b2a" strokeWidth={3} fill="none" strokeLinecap="round" />
    </>
  ),
  healingWalls: (
    <>
      <path d="M18 14h84v62h-84z" fill="#c9764f" />{[14, 29.5, 45, 60.5].map((y, i) => <path key={y} d={`M18 ${y}h84M${i % 2 ? 39 : 53} ${y}v15.500M${i % 2 ? 74 : 88} ${y}v15.500`} stroke="#a8543a" strokeWidth={2.500} />)}
      <path d="M62 14l-9 14 11 12 -12 12 9 10 -5 14" stroke={DARK} strokeWidth={6} fill="none" strokeLinejoin="round" />
      <g className="glows">{line('M50 24l14 3M52 38l16 2M46 52l15 1M50 64l14 2', GLOW, 4)}</g>
    </>
  ),
  thinkingMachines: (
    <>
      <Robot x={30} c="#f0a52c" /><Robot x={90} c="#4fa3b8" />
      <g className="glows">{line('M40 22h6M54 22h3M64 22h10M78 22h2', GLOW, 4)}</g><path d="M52 34h16" stroke={CREAM} strokeWidth={3} strokeLinecap="round" strokeDasharray="1 6" />
    </>
  ),
  shipSeeds: (
    <>
      <path d="M36 62h48l-5 20h-38z" fill="#b9654a" /><path d="M32 56h56v9h-56z" fill="#d98a6a" /><ellipse className="glows" cx={60} cy={56} rx={25} ry={4} fill={GLOW} />
      <path d="M60 56q-18 -4 -24 -20q18 0 24 16M60 56q18 -4 24 -20q-18 0 -24 16" fill="#7fbf5a" />
      <g transform="translate(60 48) scale(0.95)"><Ship /></g>
    </>
  ),
  starSling: (
    <>
      {stars([[14, 14], [24, 70], [102, 74], [60, 10]])}
      <circle cx={46} cy={58} r={18} fill="#a8a2b5" /><circle cx={40} cy={54} r={4} fill="#8b859b" /><circle cx={52} cy={64} r={3} fill="#8b859b" /><circle cx={50} cy={50} r={2.500} fill="#fff" />
      <g className="glows">{line('M46 58L88 26', GLOW, 4)}</g><circle cx={46} cy={58} r={5} fill={CREAM} />
      <path d="M22 26a42 42 0 0 1 48 -8" stroke="#ffffff66" strokeWidth={2.500} fill="none" strokeDasharray="5 6" strokeLinecap="round" />
      <g transform="translate(90 25) rotate(30) scale(0.6)"><Ship /></g>
    </>
  ),
  hungryDust: (
    <>
      <path d="M8 90q6 -30 30 -32q24 -10 44 0q26 2 30 32z" fill="#7d6a62" />
      <path d="M44 56l10 -20 18 -4 12 14 -4 16 -20 6z" fill="#f0b43c" /><path d="M54 36l6 14 20 -4M60 50l0 18" stroke="#ffe08a" strokeWidth={2.500} fill="none" /><path d="M72 32l12 14 -4 16 -10 3z" fill="#cf8f1f" opacity={0.6} />
      {[[30, 46, 7], [38, 34, 5], [92, 44, 6], [98, 58, 8], [26, 62, 9], [62, 24, 4], [86, 68, 7], [46, 72, 8]].map(([x, y, r]) => <g key={`${x}.${y}`}><circle cx={x} cy={y} r={r} fill="#b9b2c0" /><circle className="glows" cx={x - r * 0.3} cy={y - 1} r={1.500} fill={DARK} /><circle cx={x + r * 0.35} cy={y - 1} r={1.500} fill={DARK} /></g>)}
    </>
  ),
  radioRecipes: (
    <>
      <path d="M30 66l44 -20 14 20v14h-58z" fill="#f6c14f" /><path d="M30 66h58v14h-58z" fill="#e0a22f" /><circle cx={44} cy={73} r={4} fill="#c98a1f" /><circle cx={64} cy={72} r={3} fill="#c98a1f" /><circle cx={66} cy={58} r={4} fill="#e0a22f" /><circle cx={78} cy={75} r={2.500} fill="#c98a1f" />
      <path d="M50 54v-22" stroke={CREAM} strokeWidth={3.500} strokeLinecap="round" /><circle cx={50} cy={28} r={4.500} fill={PALE} />
      <g className="glows">{line('M39 36a14 14 0 0 1 0 -17M61 36a14 14 0 0 0 0 -17M31 42a25 25 0 0 1 0 -29M69 42a25 25 0 0 0 0 -29', GLOW, 3.5)}</g>
    </>
  ),
  glowCabins: (
    <>
      <path d="M0 0h120v90h-120z" fill="#f2dfc4" /><path d="M0 70h120v20h-120z" fill="#c98f6a" />
      <circle cx={46} cy={38} r={29} fill="#8a5b3f" /><circle cx={46} cy={38} r={24} fill="#06222b" />
      <g className="glows"><path d="M34 38a12 12 0 0 1 24 0q-3 4 -6 0q-3 4 -6 0q-3 4 -6 0q-3 4 -6 0z" fill={GLOW} /></g>{line('M38 42q-3 7 1 13M46 42q2 7 -1 14M54 42q3 6 0 12', GLOW, 2.5)}<circle cx={60} cy={26} r={2} fill={PALE} /><circle cx={32} cy={52} r={1.600} fill={PALE} />
      <path d="M82 78v-16q0 -8 9 -8q9 0 9 8v16z" fill={RED} /><circle cx={91} cy={46} r={8} fill="#f0c19a" /><path d="M84 60l-10 -14" stroke={RED} strokeWidth={5} strokeLinecap="round" /><circle cx={73} cy={44} r={3.600} fill="#f0c19a" />
    </>
  ),
  airLoomIdea: (
    <>
      <path d="M0 0h120v90h-120z" fill="#e9a95c" /><path d="M4 30q0 -12 14 -12q4 -12 18 -8q14 -8 20 6q12 0 10 12q0 4 -6 4h-50q-6 0 -6 -2z" fill="#fff3dd" />
      <path d="M46 24v58M108 24v58M42 28h70M42 76h70" stroke="#8a5b3f" strokeWidth={5} strokeLinecap="round" />
      {[54, 62, 70, 78, 86, 94, 102].map(x => <path key={x} d={`M${x} 28v48`} stroke="#33303d" strokeWidth={2.500} />)}<path d="M50 56h56v17h-56z" fill="#33303d" />{[60, 66].map(y => <path key={y} d={`M50 ${y}h56`} stroke="#57526a" strokeWidth={2} strokeDasharray="4 4" />)}
      <g className="glows">{line('M16 32q-6 20 14 20h74', GLOW, 3)}</g>
    </>
  ),
  closedRing: (
    <>
      {stars([[16, 18], [102, 16], [20, 74], [104, 72]])}
      <path className="glows" d="M14 46a46 17 0 0 1 92 0" fill="none" stroke={GLOW} strokeWidth={4} /><circle cx={60} cy={45} r={27} fill="#a58d7c" /><path d="M60 18a27 27 0 0 1 0 54a34 34 0 0 0 0 -54z" fill="#6f5d55" /><circle cx={48} cy={38} r={5} fill="#8b7566" /><circle cx={56} cy={56} r={4} fill="#8b7566" />
      <path className="glows" d="M14 46a46 17 0 0 0 92 0" fill="none" stroke={GLOW} strokeWidth={4} />
      <g transform="translate(58 62) rotate(-3)"><rect x={-22} y={-9} width={13} height={9} rx={2} fill="#4fa3b8" /><rect x={-7} y={-9} width={13} height={9} rx={2} fill="#f0a52c" /><path d="M8 0v-9h8q5 2 5 9z" fill={RED} /></g>
    </>
  ),
  // Long drawers in a cold wall. One is open, and somebody sleeps in it with a hot water bottle.
  coldSleep: (
    <>
      <rect x={14} y={12} width={92} height={70} rx={8} fill="#bcd6df" /><path d="M14 74h92v4a8 8 0 0 1 -8 8h-76a8 8 0 0 1 -8 -8z" fill="#86a9b8" />
      {[0, 1, 2].map(r => [0, 1].map(k => (r === 1 && k === 1 ? null : <g key={`${r}${k}`}><rect x={19 + k * 42} y={17 + r * 20} width={40} height={17} rx={4} fill="#eaf6f9" /><circle cx={27 + k * 42} cy={25.5 + r * 20} r={3.600} fill={GLOW} className="glows" /><path d={`M${37 + k * 42} ${23 + r * 20}h16M${37 + k * 42} ${28 + r * 20}h10`} stroke="#86a9b8" strokeWidth={2.400} strokeLinecap="round" /></g>)))}
      <rect x={61} y={37} width={40} height={17} rx={4} fill={DARK} /><path d="M56 42h48l6 18h-60z" fill="#eaf6f9" /><path d="M50 60h60v9h-60z" fill="#a9c8d4" />
      <path d="M62 47h36l3 11h-42z" fill={RED} /><circle cx={63} cy={51} r={5} fill="#f0c19a" /><path d="M58 50a5 5 0 0 1 9 -3z" fill="#8a5a34" /><rect x={83} y={48} width={10} height={7} rx={3} fill="#ffb52e" />
      <path d="M68 34h6l-6 7h6M79 24h7.500l-7.500 8h7.500" fill="none" stroke={PALE} strokeWidth={2.600} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
};

export const FindPicture = ({ id, width = 120 }: { id: string; width?: number }) => (
  <svg className="find" width={width} height={(width * 90) / 120} viewBox="0 0 120 90" aria-hidden="true">
    <clipPath id={`find-${id}`}><rect width={120} height={90} rx={14} /></clipPath>
    <g clipPath={`url(#find-${id})`}><path d="M0 0h120v90h-120z" fill="#124650" /><circle cx={60} cy={44} r={44} fill="#1c6068" />{FINDS[id]}</g>
  </svg>
);
