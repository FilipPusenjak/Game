// The little portrait of somebody in the town. It reads the same lines of data/looks.json as the figure, so that one knows them again outside.
import { lookOf, read } from '../scene/looks';

const INK = '#3a2230';
const WHITE = '#fffaf4';

/** A colour made darker (below 0) or lighter (above 0). */
function tone(hex: string, much: number) {
  const n = parseInt(hex.slice(1), 16);
  const part = (at: number) => { const v = (n >> at) & 255; return Math.round(much < 0 ? v * (1 + much) : v + (255 - v) * much); };
  return `rgb(${part(16)},${part(8)},${part(0)})`;
}
/** A pale disc behind everybody, in the colour of their suit. A white suit would vanish on it, so then the other colour counts. */
const bright = (hex: string) => [1, 3, 5].every(i => parseInt(hex.slice(i, i + 2), 16) > 220);
const paper = (suit: string, trim: string) => tone(bright(suit) ? trim : suit, 0.66);

/** Hair behind the head. */
function Behind({ style, c }: { style: string; c: string }) {
  if (style === 'long') return <path d="M19 78C13 36 24 15 50 15s37 21 31 63q-6 7 -14 4H33q-8 3 -14 -4z" fill={c} />;
  if (style === 'cloud') return <g fill={c}><circle cx={50} cy={26} r={20} /><circle cx={29} cy={33} r={16} /><circle cx={71} cy={33} r={16} /><circle cx={22} cy={49} r={11} /><circle cx={78} cy={49} r={11} /></g>;
  if (style === 'bun') return <circle cx={50} cy={13} r={11} fill={c} />;
  if (style === 'puffs') return <g fill={c}><circle cx={21} cy={37} r={13} /><circle cx={79} cy={37} r={13} /></g>;
  return null;
}
/** Hair in front of it. */
function Front({ style, c }: { style: string; c: string }) {
  if (style === 'bald') return null;
  if (style === 'spiky') return <path d="M25 46l-3 -15 9 2 2 -13 11 7 7 -11 7 11 11 -7 2 13 8 -2 -4 15c-5 -8 -12 -12 -25 -12s-20 4 -25 12z" fill={c} />;
  if (style === 'short') return <path d="M24 48C20 24 35 16 51 16c17 0 29 9 25 32 -3 -8 -6 -12 -10 -15 -10 5 -23 6 -32 3 -5 3 -8 6 -10 12z" fill={c} />;
  return <path d="M24 48c-1 -21 9 -31 26 -31s27 10 26 31c-4 -9 -8 -13 -14 -16 -8 3 -16 3 -24 0 -6 3 -10 7 -14 16z" fill={c} />;
}
/** What one knows them by. The same things as on the figure, without the helmet. */
function Thing({ thing, trim }: { thing?: string; trim: string }) {
  switch (thing) {
    case 'cook': return <g><g fill={WHITE} stroke="#e7d6c6" strokeWidth={1.2}><circle cx={32} cy={15} r={11} /><circle cx={68} cy={15} r={11} /><circle cx={50} cy={10} r={13} /><path d="M29 19h42v12q-21 -6 -42 0z" /></g><path d="M30 17h40v8H30z" fill={WHITE} /></g>;
    case 'pick': return <g><path d="M24 33q26 -9 52 0" stroke={trim} strokeWidth={5} fill="none" strokeLinecap="round" /><circle cx={50} cy={29} r={6} fill="#ffe9a8" stroke={INK} strokeWidth={2} /></g>;
    case 'radio': return <g><path d="M22 48C18 8 82 8 78 48" stroke={INK} strokeWidth={4.5} fill="none" /><rect x={15} y={42} width={11} height={19} rx={5} fill={INK} /><rect x={74} y={42} width={11} height={19} rx={5} fill={INK} /></g>;
    case 'mask': return <g><path d="M29 7h42q5 0 6 6l2 13q-29 -9 -58 0l2 -13q1 -6 6 -6z" fill={trim} /><rect x={38} y={11} width={24} height={7} rx={2.5} fill="#ffb52e" /></g>;
    case 'bees': return <g><ellipse cx={50} cy={26} rx={37} ry={6.5} fill="#e4cb8c" /><path d="M30 25C30 3 70 3 70 25q-20 5 -40 0z" fill="#efd9a0" /><path d="M30 22q20 6 40 0v4q-20 5 -40 0z" fill={trim} /></g>;
    case 'tools': return <path d="M77 38l8 -13" stroke={trim} strokeWidth={4.5} strokeLinecap="round" />;
    default: return null;
  }
}
/** What they wear below the chin. */
function Chest({ thing, trim, suit }: { thing?: string; trim: string; suit: string }) {
  switch (thing) {
    case 'cook': return <path d="M36 80q14 7 28 0l3 26H33z" fill={WHITE} />;
    case 'stripes': return <path d="M24 84l-5 20M76 84l5 20" stroke={trim} strokeWidth={4} />;
    case 'cross': return <path d="M58 86h11M63.5 80.5v11" stroke={trim} strokeWidth={4} />;
    case 'bees': return <path d="M19 90q31 9 62 0M16 99q34 9 68 0" stroke={trim} strokeWidth={4} fill="none" />;
    case 'scarf': return <path d="M31 76q19 11 38 0v8q-19 11 -38 0z" fill={trim} />;
    case 'plant': return <path d="M31 92q-7 -3 -6 -11 8 1 6 11zM31 92q7 -4 6 -12 -8 2 -6 12z" fill="#a5d66a" />;
    default: return <path d="M34 77q16 9 32 0" stroke={tone(suit, -0.25)} strokeWidth={3.5} fill="none" strokeLinecap="round" />;
  }
}

export function Likeness({ who, size }: { who: string; size: number }) {
  const l = lookOf(who);
  const { skin, hair, style, glasses, beard, trim, age } = read(l);
  const c = age > 62 && !l.hair ? '#d8d3ce' : hair;
  const shade = tone(skin, -0.14);
  const id = `like-${who}`;
  // Children have bigger eyes, further down.
  const eye = l.child ? 52 : 49;
  const big = l.child ? 4.3 : 3.5;
  return (
    <svg className="face" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <clipPath id={id}><circle cx={50} cy={50} r={50} /></clipPath>
      <circle cx={50} cy={50} r={50} fill={paper(l.suit, trim)} />
      <g clipPath={`url(#${id})`}>
        <g transform={l.child ? 'translate(5 12) scale(0.9)' : 'translate(0 4)'}>
          <Behind style={l.thing === 'bees' && style === 'cloud' ? 'puffs' : style} c={tone(c, -0.12)} />
          <path d="M14 108c2 -25 16 -33 36 -33s34 8 36 33z" fill={l.suit} />
          <Chest thing={l.thing} trim={trim} suit={l.suit} />
          <path d="M42 66h16v11a8 6 0 0 1 -16 0z" fill={shade} />
          <circle cx={24} cy={50} r={5} fill={shade} /><circle cx={76} cy={50} r={5} fill={shade} />
          <path d="M24 46c0 -19 11 -27 26 -27s26 8 26 27 -11 28 -26 28 -26 -9 -26 -28z" fill={skin} />
          <circle cx={34} cy={57} r={5} fill="#e4572e" opacity={0.2} /><circle cx={66} cy={57} r={5} fill="#e4572e" opacity={0.2} />
          {beard && <path d="M25 52c2 17 10 27 25 27s23 -10 25 -27c-5 6 -12 5 -25 5s-20 1 -25 -5z" fill={c} />}
          <ellipse cx={40} cy={eye} rx={big} ry={big * 1.15} fill={INK} /><ellipse cx={60} cy={eye} rx={big} ry={big * 1.15} fill={INK} />
          <circle cx={41.3} cy={eye - 1.5} r={1.15} fill="#fff" /><circle cx={61.3} cy={eye - 1.5} r={1.15} fill="#fff" />
          <path d={beard ? 'M44 64q6 4 12 0' : 'M43 61q7 6 14 0'} stroke={beard ? WHITE : INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
          {age > 66 && <path d="M31 61q-1 3 1 5M69 61q1 3 -1 5" stroke={shade} strokeWidth={2} fill="none" strokeLinecap="round" />}
          <Front style={style} c={c} />
          {glasses && <g fill="none" stroke={INK} strokeWidth={2.4}><circle cx={40} cy={eye} r={8.5} /><circle cx={60} cy={eye} r={8.5} /><path d="M48.5 49h3" transform={`translate(0 ${eye - 49})`} /></g>}
          <Thing thing={l.thing} trim={trim} />
        </g>
      </g>
    </svg>
  );
}
