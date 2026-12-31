// A rocket, drawn from the parts it is made of. Its base stands at 0, 0.
import type { ReactNode } from 'react';

/** Paint jobs: body, its shaded side, and stripes. */
export const PAINTS: { name: string; body: string; shade: string; stripe: string }[] = [
  { name: 'Ember', body: '#fffaf4', shade: '#ecdccd', stripe: '#e4572e' },
  { name: 'Lagoon', body: '#fffaf4', shade: '#dbe6e6', stripe: '#1f8a9c' },
  { name: 'Sunflower', body: '#ffe08a', shade: '#f0c04f', stripe: '#3a2230' },
  { name: 'Berry', body: '#f7d7e3', shade: '#e5b3c7', stripe: '#a3265f' },
  { name: 'Meadow', body: '#e5f3d4', shade: '#c6dfab', stripe: '#3f8a3a' },
  { name: 'Midnight', body: '#46506e', shade: '#333b55', stripe: '#ffd36b' },
];
/** The colour of the other company. Nobody else can choose it. */
const THEIRS = { name: 'Vane', body: '#8a4fd0', shade: '#6a35ab', stripe: '#ffc54a' };

const TANK: Record<string, number> = { shortTank: 78, mediumTank: 112, longTank: 150, giantTank: 176 };
const HALF = 24;

function nose(kind: string, y: number, paint: (typeof PAINTS)[0]): ReactNode {
  const { body, shade, stripe } = paint;
  if (kind === 'wideNose' || kind === 'greatCabin') {
    const windows = kind === 'greatCabin';
    return (
      <>
        <path d={`M${-HALF} ${y}l-10 -14v-34C-34 ${y - 78} -14 ${y - 94} 0 ${y - 100}C14 ${y - 94} 34 ${y - 78} 34 ${y - 48}v34l-10 14z`} fill={body} />
        <path d={`M4 ${y - 98}C16 ${y - 92} 34 ${y - 78} 34 ${y - 48}v34l-10 14H9z`} fill={shade} />
        <path d={`M-34 ${y - 26}h68v12h-68z`} fill={stripe} />
        {windows && [-16, 0, 16].map(x => <circle key={x} cx={x} cy={y - 46} r={6} fill="#69c3dd" stroke="#3a2230" strokeWidth={2.5} />)}
      </>
    );
  }
  if (kind === 'foldingNose') {
    return (
      <>
        <path d={`M${-HALF} ${y}l-8 -12v-28h64v28l-8 12z`} fill={body} />
        <path d={`M8 ${y}v-40h24v28l-8 12z`} fill={shade} />
        <path d={`M-32 ${y - 40}C-32 ${y - 72} -13 ${y - 92} -2 ${y - 98}V${y - 40}z`} fill={body} />
        <path d={`M32 ${y - 40}C32 ${y - 72} 13 ${y - 92} 2 ${y - 98}V${y - 40}z`} fill={shade} />
        <path d={`M-32 ${y - 40}h64M0 ${y - 98}v58M-17 ${y - 40}q-1 -26 10 -46M17 ${y - 40}q1 -26 -10 -46`} fill="none" stroke={stripe} strokeWidth={4} strokeLinecap="round" />
        {[-14, 14].map(x => <circle key={x} cx={x} cy={y - 23} r={6} fill="#69c3dd" stroke="#3a2230" strokeWidth={2.5} />)}
      </>
    );
  }
  if (kind === 'crewCabin') {
    return (
      <>
        <path d={`M${-HALF} ${y}v-24C${-HALF} ${y - 58} -10 ${y - 74} 0 ${y - 76}C10 ${y - 74} ${HALF} ${y - 58} ${HALF} ${y - 24}v24z`} fill={body} />
        <path d={`M4 ${y - 75}C13 ${y - 72} ${HALF} ${y - 56} ${HALF} ${y - 24}v24H8z`} fill={shade} />
        <circle cx={0} cy={y - 40} r={10} fill="#69c3dd" stroke="#3a2230" strokeWidth={3} />
        <circle cx={-13} cy={y - 14} r={4.5} fill="#69c3dd" stroke="#3a2230" strokeWidth={2} />
        <circle cx={13} cy={y - 14} r={4.5} fill="#69c3dd" stroke="#3a2230" strokeWidth={2} />
      </>
    );
  }
  return (
    <>
      <path d={`M${-HALF} ${y}C${-HALF} ${y - 44} -8 ${y - 74} 0 ${y - 86}C8 ${y - 74} ${HALF} ${y - 44} ${HALF} ${y}z`} fill={body} />
      <path d={`M3 ${y - 81}C11 ${y - 68} ${HALF} ${y - 42} ${HALF} ${y}H8z`} fill={shade} />
    </>
  );
}

function engines(kind: string): ReactNode {
  const bell = (x: number, w: number, h: number, fill: string) => <path key={x} d={`M${x - w * 0.55} 0h${w * 1.1}l${w * 0.35} ${h}h${-w * 1.8}z`} fill={fill} />;
  if (kind === 'hydrogen') return bell(0, 24, 22, '#5b7f95');
  if (kind === 'methane') return [-15, 0, 15].map(x => bell(x, 10, 14, '#6b5360'));
  if (kind === 'atomic') return [<rect key="r" x={-14} y={0} width={28} height={9} fill="#ffd36b" />, <path key="b" d="M-10 9h20l8 18h-36z" fill="#4d5a46" />];
  if (kind === 'plasma') return [<path key="a" d="M-18 0h36l-5 12h-26z" fill="#46506e" />, <path key="b" d="M-13 12h26l3 6h-32z" fill="#8fa0c8" />, <path key="c" d="M-10 18h20l-10 14z" fill="#6fd6ff" />, <path key="d" d="M-5 18h10l-5 8z" fill="#fff" />];
  return [-17, -6, 6, 17].map(x => bell(x, 7, 9, '#8a5a3c'));
}

function legs(kind: string, stripe: string): ReactNode {
  if (kind === 'simpleLegs') return <path d="M-22 -6l-18 24M22 -6l18 24" stroke="#6b5360" strokeWidth={6} strokeLinecap="round" />;
  if (kind === 'strongLegs') return <path d="M-22 -34l-22 50h-10M22 -34l22 50h10M-22 -6l-20 14M22 -6l20 14" stroke="#6b5360" strokeWidth={7} strokeLinecap="round" fill="none" />;
  if (kind === 'homingLegs') return <path d="M-22 0l-22 14v-44l22 -26zM22 0l22 14v-44l-22 -26z" fill={stripe} />;
  return null;
}

const NOSE_TALL: Record<string, number> = { slimNose: 86, wideNose: 100, crewCabin: 76, greatCabin: 100, foldingNose: 98 };

export function rocketHeight(parts: Record<string, string>): number {
  return (TANK[parts.tank] ?? 112) + (NOSE_TALL[parts.nose] ?? 86);
}

export function Rocket({ parts, paint }: { parts: Record<string, string>; paint: number }) {
  const p = paint === PAINTS.length ? THEIRS : PAINTS[paint % PAINTS.length];
  const tall = TANK[parts.tank] ?? 112;
  const shield = parts.shield === 'thickShield' ? 13 : parts.shield === 'thinShield' ? 7 : 0;
  return (
    <>
      {legs(parts.legs, p.stripe)}
      {engines(parts.engines)}
      {shield > 0 && <path d={`M${-HALF} 0v${-tall}h${shield}v${tall}z`} transform={`translate(${-shield + 3} 0)`} fill="#3a3340" />}
      {parts.shield === 'airBrakes' && [-1, 1].map(k => <path key={k} d={`M${k * HALF} ${-tall * 0.62}l${k * 17} -20v26l${-k * 17} 16zM${k * HALF} ${-tall * 0.3}l${k * 17} -14v24l${-k * 17} 10z`} fill={k < 0 ? '#8d94a8' : '#6d7488'} />)}
      <rect x={-HALF} y={-tall} width={HALF * 2} height={tall} fill={p.body} />
      <rect x={8} y={-tall} width={HALF - 8} height={tall} fill={p.shade} />
      <rect x={-HALF} y={-tall + 8} width={HALF * 2} height={12} fill={p.stripe} />
      <rect x={-HALF} y={-22} width={HALF * 2} height={8} fill={p.stripe} />
      {nose(parts.nose, -tall, p)}
    </>
  );
}

export function RocketPicture({ parts, paint, height }: { parts: Record<string, string>; paint: number; height: number }) {
  // Every rocket is drawn to the same scale, so a big one looks big.
  const full = 312;
  return (
    <svg className="icon" height={height} width={(height * 116) / full} viewBox={`-58 ${-full + 32} 116 ${full}`} aria-hidden="true">
      <Rocket parts={parts} paint={paint} />
    </svg>
  );
}
