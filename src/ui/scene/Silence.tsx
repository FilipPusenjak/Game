// How the long silence looks: the pictures on its cards, its three big scenes, the ring of worlds, and Earth without lights.
import type { CSSProperties, ReactNode } from 'react';
import { data } from '../data';
import { Rocket } from './Rocket';
import { pictureOf } from './shows';
import { WorldPicture } from './SolarSystem';
import { Freighter } from './Wares';

const INK = '#3a2230';
const line = (d: string, c = INK, w = 3) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const stars = (list: number[][]) => list.map(([x, y]) => <circle key={`${x}.${y}`} cx={x} cy={y} r={1.7} fill="#fff2c9" />);
const SKY = [[18, 20], [52, 44], [88, 14], [132, 30], [170, 12], [206, 38], [226, 16], [34, 76], [214, 78]];
const PLAIN = { nose: 'slimNose', tank: 'mediumTank', engines: 'kerosene', shield: 'noShield', legs: 'noLegs' };

/** An old telephone with a dial. "off" lays the handset beside it. */
const Phone = ({ colour = '#cf4520', off }: { colour?: string; off?: boolean }) => (
  <g>
    <path d="M-52 40q4 -44 32 -52h40q28 8 32 52z" fill={colour} />
    <path d="M10 -12h10q28 8 32 52h-20q-2 -40 -22 -52z" fill="#000" opacity={0.14} />
    <circle cy={16} r={19} fill="#fffaf4" /><circle cy={16} r={6} fill={colour} />
    {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <circle key={i} cx={[0, 9, 13, 9, 0, -9, -13, -9][i]} cy={[3, 7, 16, 25, 29, 25, 16, 7][i]} r={2.7} fill={INK} />)}
    {off ? (
      <g transform="translate(78 30) rotate(14)"><path d="M-30 4q0 -14 12 -14h6q5 0 5 7h14q0 -7 5 -7h6q12 0 12 14v6h-16v-6h-28v6h-16z" fill={colour} /></g>
    ) : (
      <path d="M-56 -18q0 -18 16 -18h10q6 0 6 9h48q0 -9 6 -9h10q16 0 16 18v8h-24v-8h-64v8h-24z" fill={colour} />
    )}
    {off && line('M50 34q16 12 2 18t16 4', INK, 3)}
  </g>
);
const Waves = ({ c = '#fff2c9' }: { c?: string }) => <g className="rings">{[22, 36, 50].map((r, i) => <path key={r} d={`M${r * 0.7} ${-r * 0.7}a${r} ${r} 0 0 1 0 ${r * 1.4}M${-r * 0.7} ${-r * 0.7}a${r} ${r} 0 0 0 0 ${r * 1.4}`} fill="none" stroke={c} strokeWidth={4} strokeLinecap="round" opacity={1 - i * 0.28} />)}</g>;
const LAND = 'M-62 -34q24 -34 58 -28t18 28 -22 20 -10 28 -24 -4 -20 -44zM10 20q28 -20 48 0t-10 46 -34 -10 -4 -36zM24 -62q20 0 28 18l-18 6z';
/** Earth at night, with the lights of its towns, or without any. */
const Earth = ({ r, lights }: { r: number; lights?: boolean }) => (
  <g transform={`scale(${r / 84})`}>
    <circle r={90} fill="#8fd0f0" opacity={0.18} /><circle r={84} fill="#1d3b66" /><path d={LAND} fill="#2c4f45" />
    {lights && LIGHTS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.6 + (i % 3)} fill="#ffdf8a" />)}
    <path d="M10 -84a84 84 0 0 1 0 168q62 -84 0 -168z" fill="#0c0f24" opacity={0.45} />
  </g>
);
const LIGHTS = [[-46, -30], [-34, -46], [-20, -28], [-6, -48], [4, -30], [-30, -12], [-22, 6], [24, 30], [36, 22], [46, 34], [30, 46], [44, 54], [36, -50], [-44, -16], [14, 44]];

/** The pictures on cards, 240 by 140. */
export const SILENCE_PICTURES: Record<string, [string, ReactNode]> = {
  lastRocket: ['#3a2c5a', <>{stars(SKY)}<g transform="translate(196 132)"><Earth r={58} lights /></g><path d="M0 124q70 -16 130 -6t110 0v24H0z" fill="#2b2040" /><g transform="translate(104 122) scale(0.72)"><Rocket parts={PLAIN} paint={0} /></g>{[[24, 118, '#e4572e'], [44, 121, '#ffb52e'], [150, 120, '#5bb8d4']].map(([x, y, c]) => <g key={x as number} transform={`translate(${x} ${y})`}><path d="M-9 0v-13h18V0z" fill={c as string} /><path d="M-9 -7h18M0 -13V0" stroke="#fffaf4" strokeWidth={2} /></g>)}<g transform="translate(40 52) rotate(-8)"><path d="M-22 -28h44v58h-44z" fill="#fffaf4" />{[-16, -6, 4, 14].map(y => <g key={y}>{line(`M-9 ${y}h24`, '#8c98a4', 3)}<path d={`M-17 ${y - 3}h5v6h-5z`} fill="#cf4520" /></g>)}</g></>],
  deadPhone: ['#2a2140', <><path d="M0 96h240v44H0z" fill="#6a4434" /><path d="M0 96h240v7H0z" fill="#8a5c46" /><path d="M156 10h62v58h-62z" fill="#15122b" stroke="#8a5c46" strokeWidth={7} />{stars([[170, 24], [196, 20], [206, 48], [178, 56]])}<circle cx={190} cy={38} r={7} fill="#26446a" /><g transform="translate(92 76) scale(0.92)"><Phone off /></g><path d="M18 46h18l6 0 6 0 6 0h22" stroke="#9d8ec0" strokeWidth={4} fill="none" strokeLinecap="round" />{line('M26 28q0 -9 9 -9t9 8 -9 12M35 62v.1', '#9d8ec0', 4)}</>],
  hillFires: ['#15132e', <>{stars(SKY)}<path d="M0 78q60 -44 122 -20t118 -12v94H0z" fill="#1f2f2c" /><path d="M0 112q80 -24 150 -8t90 -4v40H0z" fill="#17231f" />{[[34, 84], [46, 78], [58, 74], [34, 96], [46, 92], [84, 68], [84, 80], [84, 92], [96, 66], [96, 78], [96, 91], [122, 68], [134, 72], [146, 72], [122, 82], [134, 84], [122, 95], [134, 97], [146, 96], [172, 70], [184, 67], [172, 82], [184, 80], [172, 94], [196, 64], [196, 90], [208, 88]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><circle r={7} fill="#ff9a2e" opacity={0.25} /><path d="M0 -7q5 5 4 8t-4 3 -4 -3 1 -3 3 -5z" fill={i % 3 ? '#ffb52e' : '#ff7a2e'} /></g>)}</>],
  faintRadio: ['#23253f', <>{stars(SKY)}<path d="M0 104q120 -24 240 0v36H0z" fill="#a5a1ae" /><path d="M0 118q120 -16 240 2v22H0z" fill="#8f8b9a" /><g transform="translate(74 100)"><path d="M-36 0v-46a8 8 0 0 1 8 -8h56a8 8 0 0 1 8 8V0z" fill="#d98a3a" /><path d="M14 -54h14a8 8 0 0 1 8 8V0H14z" fill="#000" opacity={0.1} /><circle cx={-12} cy={-24} r={15} fill={INK} /><circle cx={-12} cy={-24} r={9} fill="#6b4a5a" /><circle cx={22} cy={-36} r={5} fill="#fffaf4" /><circle cx={22} cy={-18} r={5} fill="#fffaf4" />{line('M24 -54L44 -88', '#d8cfc6', 3.4)}<circle cx={45} cy={-90} r={4} fill="#e4572e" /></g>{['1', '2', '3'].map((n, i) => <text key={n} x={138 + i * 32} y={72 - i * 14} fontSize={30 - i * 5} fontWeight={800} fill="#ffdf8a" opacity={1 - i * 0.26} fontFamily="Fredoka, sans-serif">{n}</text>)}</>],
  earthCalls: ['#1d1838', <>{stars(SKY)}<g transform="translate(64 84)"><Earth r={52} /><path d="M0 -32q9 11 7 18t-7 7 -7 -7 2 -8 5 -10z" fill="#ffb52e" /><path d="M-4 -6h8v17h-8z" fill="#fffaf4" /><circle cy={-16} r={24} fill="#ffdf8a" opacity={0.2} /></g><path d="M112 128h128v14H112z" fill="#6a4434" /><g transform="translate(172 92) scale(0.86)"><Phone /><g transform="translate(0 -6)"><Waves /></g></g></>],
  badFuel: ['#211a3c', <>{stars(SKY)}<g transform="translate(150 50) rotate(168) scale(1.2)"><Freighter /></g><g transform="translate(70 92) rotate(-8) scale(1.35)"><Freighter paint="#8a4b8f" /></g>{[[22, 102, 11], [8, 92, 8], [6, 112, 6], [196, 46, 9], [212, 36, 7], [214, 54, 6]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#8fa9b8" opacity={0.75} />)}<text x={112} y={28} fontSize={20} fontWeight={800} fill="#ffdf8a" fontFamily="Fredoka, sans-serif" transform="rotate(-10 112 28)">achoo!</text></>],
  spoonRadio: ['#f3b48a', <><path d="M0 102h240v38H0z" fill="#b9744e" /><path d="M0 102h240v7H0z" fill="#d08e66" /><path d="M76 104V58a8 8 0 0 1 8 -8h62a8 8 0 0 1 8 8v46z" fill="#7a4a34" /><path d="M132 50h14a8 8 0 0 1 8 8v46h-22z" fill="#000" opacity={0.12} />{[[92, 62, 0], [104, 58, 8], [116, 62, -6], [128, 57, 4]].map(([x, y, a]) => <g key={x} transform={`translate(${x} ${y}) rotate(${a})`}><path d="M-2 0h4v34h-4z" fill="#cfd6dc" /><ellipse cy={-4} rx={7} ry={10} fill="#e6ebef" /><ellipse cx={-2} cy={-6} rx={2.4} ry={4} fill="#fff" /></g>)}<path d="M154 66q26 -4 30 -32" stroke="#8c98a4" strokeWidth={4} fill="none" strokeLinecap="round" /><ellipse cx={187} cy={26} rx={9} ry={13} fill="#e6ebef" transform="rotate(14 187 26)" /><circle cx={42} cy={76} r={17} fill="#8a5636" /><path d="M24 74q-2 -24 18 -24t18 22q-8 -12 -18 -12t-18 14z" fill="#2c1a22" /><path d="M26 104q0 -14 16 -14t16 14z" fill="#1f8a9c" /><path d="M36 78v.1M47 78v.1" stroke="#2c1a22" strokeWidth={4} strokeLinecap="round" />{line('M37 84q5 4 9 0', '#2c1a22', 2)}<g transform="translate(206 74) scale(0.5)">{line('M0 -14v22a7 7 0 1 1 -6 -6M0 -14l20 -6v22a7 7 0 1 1 -6 -6', INK, 5)}</g></>],
  lanterns: ['#3a2448', <>{stars(SKY)}<path d="M0 30q60 34 120 20t120 6" fill="none" stroke="#fffaf4" strokeWidth={2.4} />{[[26, 42, '#ffb52e'], [66, 55, '#e4572e'], [108, 53, '#5bb8d4'], [150, 49, '#ffb52e'], [192, 51, '#7fb069']].map(([x, y, c]) => <g key={x as number} transform={`translate(${x} ${y})`}><circle cy={12} r={19} fill={c as string} opacity={0.2} /><path d="M-9 4q0 -5 9 -5t9 5v14q0 5 -9 5t-9 -5z" fill={c as string} /><path d="M-9 8h18M-9 14h18" stroke="#000" strokeOpacity={0.14} strokeWidth={2} /></g>)}<path d="M0 112q120 -16 240 0v28H0z" fill="#8797aa" />{[[102, '#fffaf4', '#8a5636'], [138, INK, '#e0ac86']].map(([x, c, f], i) => <g key={x as number} transform={`translate(${x} 116)`}><path d={i ? 'M-10 0v-24q0 -8 10 -8t10 8V0z' : 'M-17 0q4 -32 17 -32t17 32z'} fill={c as string} /><circle cy={-40} r={9} fill={f as string} />{i === 0 && <path d="M-10 -40q0 -13 10 -13t10 13l7 24q-10 -4 -11 -22 -6 -6 -12 0z" fill="#fffaf4" opacity={0.8} />}</g>)}<path d="M120 80c-9 -6 -9 -14 -4 -14 2 0 3 1 4 3 1 -2 2 -3 4 -3 5 0 5 8 -4 14z" fill="#e4572e" /></>],
  sacks: ['#e8c48f', <><path d="M0 104h240v36H0z" fill="#a87648" /><path d="M0 104h240v6H0z" fill="#c08f5e" />{[[44, 108, 1], [84, 110, 1.05], [196, 110, 1]].map(([x, y, k]) => <g key={x} transform={`translate(${x} ${y}) scale(${k})`}><path d="M-20 0q-8 -24 8 -38l-4 -8h32l-4 8q16 14 8 38z" fill="#d9b27c" /><path d="M4 -38l4 -8h8l-4 8q16 14 8 38H6q8 -22 -2 -38z" fill="#000" opacity={0.1} />{line('M-9 -37h18', '#8a5c36', 4)}</g>)}<g transform="translate(140 108)"><path d="M-26 0q-6 -18 8 -24h36q14 6 8 24z" fill="#d9b27c" /><path d="M-15 -22q0 -28 15 -28t15 28z" fill="#fffaf4" /><circle cy={-58} r={11} fill="#8a5636" /><path d="M-12 -62q-8 -18 4 -19 2 -9 12 -5 11 -2 10 9 6 6 -2 15z" fill="#fffaf4" />{line('M-5 -54q5 -4 10 0', '#2c1a22', 2)}<path d="M-4 -59v.1M5 -59v.1" stroke="#2c1a22" strokeWidth={3} strokeLinecap="round" /></g><g transform="translate(206 42) rotate(7)"><path d="M-20 -26h40v50h-40z" fill="#fffaf4" />{line('M-11 -14v9M-4 -14v9M3 -14v9M-13 -6l20 -7M-11 4v9M-4 4v9', INK, 2.6)}<text x={12} y={18} fontSize={17} fontWeight={800} fill="#cf4520" textAnchor="middle">?</text></g></>],
};

/* ---------- the big scenes, 1000 by 620 ---------- */

/** When things happen, in seconds. The sounds follow the same clock (SILENCE in sound/effects.ts). */
const after = (s: number, more: Record<string, string | number> = {}) => ({ animationDelay: `${s}s`, ...more }) as CSSProperties;
const NIGHT = Array.from({ length: 80 }, (_, i) => <circle key={i} cx={(i * 397) % 1000} cy={(i * 233 + (i % 9) * 41) % 620} r={1.1 + (i % 3) * 0.7} fill="#fff2c9" />);

/** All settled worlds in a bow, from the sun outwards. */
function Bow({ worlds, children }: { worlds: string[]; children: (id: string, i: number) => ReactNode }) {
  return <>{worlds.map((id, i) => {
    const t = worlds.length === 1 ? 0.5 : i / (worlds.length - 1);
    return <g key={id} transform={`translate(${110 + t * 780} ${178 - 300 * (t - t * t)})`}>{children(id, i)}</g>;
  })}</>;
}
const Ball = ({ id, size }: { id: string; size: number }) => <g transform={`translate(${-size / 2} ${-size / 2})`}><WorldPicture id={pictureOf(id)} size={size} /></g>;

/** "begins": Earth hangs up. "dead": the line goes flat and the lights go out. "calls": one candle, and then every telephone rings. */
export function SilenceScene({ art, worlds, hit }: { art: 'begins' | 'dead' | 'calls'; worlds: string[]; hit: number }) {
  return (
    <>
      <rect width={1000} height={620} fill="#14112b" />
      {NIGHT}
      <g transform="translate(500 560)">
        <Earth r={250} />
        <g transform="scale(2.976)">
          {LIGHTS.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={1.6 + (i % 3) * 0.7} fill="#ffdf8a" className={art === 'dead' ? 'city out' : art === 'calls' ? 'city in' : 'city'} style={after(art === 'dead' ? hit + (i * 7 % 15) * 0.09 : hit - 0.9 + i * 0.16)} />
          ))}
          {art === 'calls' && <g className="candle" style={after(0.5)}><circle r={20} fill="#ffdf8a" opacity={0.25} /><path d="M-2 2h4v12h-4z" fill="#fffaf4" /><path d="M0 -8q5 6 4 9t-4 3 -4 -3 1 -4 3 -5z" fill="#ffb52e" /></g>}
        </g>
      </g>
      {art === 'dead' && (
        <g fill="none" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" stroke="#7fe0b0">
          <path className="hum" d="M60 250h90l18 -34 26 76 28 -110 30 128 24 -84 18 24h80l18 -34 26 76 28 -110 30 128 24 -84 18 24h80l18 -34 26 76 28 -110 30 128 24 -84 18 24h130" />
          <path className="flat" d="M60 250h880" />
        </g>
      )}
      {art !== 'dead' && (
        <Bow worlds={worlds}>{(id, i) => (
          <>
            {art === 'calls' && <g className="rings-out" style={after(hit + i * 0.16)}>{[46, 62].map(r => <circle key={r} r={r} fill="none" stroke="#fff2c9" strokeWidth={5} strokeDasharray="26 20" />)}</g>}
            <Ball id={id} size={70} />
            {art === 'begins' && <path className="thread" pathLength={1} style={after(0.5 + i * 0.28)} d={`M0 40Q${(500 - (110 + (worlds.length === 1 ? 0.5 : i / (worlds.length - 1)) * 780)) * 0.3} 130 ${(500 - (110 + (worlds.length === 1 ? 0.5 : i / (worlds.length - 1)) * 780)) * 0.72} 190`} fill="none" stroke="#8fd0f0" strokeWidth={4} />}
          </>
        )}</Bow>
      )}
      {art === 'begins' && <g transform="translate(500 330) scale(1.7)"><g className="hangs-up" style={after(hit)}><Phone /></g></g>}
      {art === 'calls' && <g transform="translate(500 330) scale(1.7)"><g className="phone-rings" style={after(hit)}><Phone /></g></g>}
    </>
  );
}

/** One world in the ring, with a mark that says whether it does its job today. */
export function RingWorld({ id, state }: { id: string; state: 'works' | 'rests' | 'nobody' }) {
  return (
    <span className={`ringworld ${state}`}>
      <WorldPicture id={pictureOf(id)} size={58} />
      <i role="img" aria-label={state === 'works' ? 'does its job' : state === 'rests' ? 'does not do its job now' : 'nobody lives there'}>{state === 'works' ? '\u2713' : state === 'rests' ? '!' : '\u00d7'}</i>
    </span>
  );
}

export const shipIcon = <svg width={34} height={20} viewBox="-40 -14 76 28" aria-hidden="true"><Freighter /></svg>;
/** The colour that belongs to a world. */
export const colourOf = (id: string) => data.worlds.find(w => w.id === id)?.colour ?? '#8797aa';
