// A satellite, drawn from the parts it is made of, floating above the Earth.
import type { ReactNode } from 'react';

const HEIGHT: Record<string, number> = { lowOrbit: 176, middleOrbit: 128, highOrbit: 84 };

function body(job: string): ReactNode {
  if (job === 'phoneDish') return (
    <>
      <rect x={-17} y={-18} width={34} height={36} rx={5} fill="#fffaf4" />
      <rect x={3} y={-18} width={14} height={36} rx={5} fill="#e3d4c4" />
      <path d="M-20 24a20 12 0 0 0 40 0z" fill="#ffd36b" />
      <path d="M0 36v10" stroke="#3a2230" strokeWidth={4} strokeLinecap="round" />
    </>
  );
  if (job === 'earthCamera') return (
    <>
      <rect x={-19} y={-16} width={38} height={32} rx={6} fill="#d8efe0" />
      <rect x={4} y={-16} width={15} height={32} rx={6} fill="#b4d9c2" />
      <rect x={-10} y={16} width={20} height={12} fill="#3a2230" />
      <circle cx={0} cy={31} r={8} fill="#69c3dd" stroke="#3a2230" strokeWidth={4} />
    </>
  );
  if (job === 'bigMirror') return (
    <>
      <path d="M-15 -36h30v62h-30z" fill="#dfe5f2" />
      <path d="M3 -36h12v62h-12z" fill="#bcc7de" />
      <path d="M-15 -36l-12 -10M15 -36h-30v-8h30z" stroke="#3a2230" strokeWidth={4} fill="#3a2230" />
      <path d="M-15 0h30v6h-30z" fill="#e4572e" />
    </>
  );
  return (
    <>
      <circle r={20} fill="#fffaf4" />
      <path d="M4 -19.6A20 20 0 0 1 4 19.6 28 28 0 0 0 4 -19.6z" fill="#e3d4c4" />
      <path d="M-20 -3h40v7h-40z" fill="#cf4520" />
      <path d="M0 -20v-16M-6 -36h12" stroke="#fffaf4" strokeWidth={4} strokeLinecap="round" />
    </>
  );
}

function wings(power: string): ReactNode {
  if (power === 'tinyReactor') return (
    <>
      <path d="M18 0h32" stroke="#fffaf4" strokeWidth={5} />
      <rect x={48} y={-13} width={26} height={26} rx={5} fill="#ffb52e" />
      <path d="M54 -13v26M61 -13v26M68 -13v26" stroke="#3a2230" strokeWidth={2.5} />
    </>
  );
  const w = power === 'bigPanels' ? 54 : 26;
  const h = power === 'bigPanels' ? 30 : 20;
  return [-1, 1].map(side => (
    <g key={side} transform={`scale(${side} 1)`}>
      <path d="M16 0h12" stroke="#fffaf4" strokeWidth={4} />
      <rect x={26} y={-h / 2} width={w} height={h} rx={3} fill="#3e6fae" />
      <path d={Array.from({ length: Math.round(w / 13) - 1 }, (_, i) => `M${26 + 13 * (i + 1)} ${-h / 2}v${h}`).join('') + `M26 0h${w}`} stroke="#9cc3ea" strokeWidth={2} />
    </g>
  ));
}

export function SatellitePicture({ build, height = 300 }: { build: Record<string, string>; height?: number }) {
  const y = HEIGHT[build.orbit] ?? 128;
  const stars = [[24, 30], [182, 22], [160, 66], [40, 108], [188, 140], [96, 16], [14, 176], [70, 60]];
  return (
    <svg className="icon" height={height} viewBox="0 0 210 300" aria-hidden="true">
      <rect width={210} height={300} rx={20} fill="#2b2347" />
      {stars.map(([x, sy]) => <circle key={x} cx={x} cy={sy} r={1.8} fill="#fff" opacity={0.75} />)}
      <path d={`M-60 ${y + 74}Q105 ${y - 74} 270 ${y + 74}`} fill="none" stroke="#ffd9b8" strokeOpacity={0.35} strokeWidth={2} strokeDasharray="5 7" />
      <circle cx={105} cy={430} r={190} fill="#3f94c4" />
      <path d="M20 262q28 -18 52 -8t40 0q-8 26 -34 24t-30 22h-40zM140 256q26 2 44 18v26h-40q-18 -20 -4 -44z" fill="#6fbf73" />
      <circle cx={105} cy={430} r={190} fill="none" stroke="#bfe6f5" strokeOpacity={0.5} strokeWidth={7} />
      <g transform={`translate(105 ${y}) rotate(-9)`}>{wings(build.power)}{body(build.job)}</g>
    </svg>
  );
}
