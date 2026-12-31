// How the great crises look: a picture for each card, a big scene on the day they come, and what they do to the sky over a town.
// "art" in crises.json says which one belongs to which crisis.
import type { CSSProperties, ReactNode } from 'react';
import { Rocket } from './Rocket';

const INK = '#3a2230';
const line = (d: string, c = INK, w = 3) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
const stars = (list: number[][]) => list.map(([x, y]) => <circle key={`${x}.${y}`} cx={x} cy={y} r={1.7} fill="#fff2c9" />);
const land = (a: string, b: string) => <><path d="M0 92q50 -22 110 -6t130 -8v62H0z" fill={a} /><path d="M0 108q70 -18 130 -2t110 -6v40H0z" fill={b} /></>;
const dome = (x: number, y: number, r: number) => <g><path d={`M${x - r} ${y}a${r} ${r} 0 0 1 ${2 * r} 0z`} fill="#fffaf4" /><path d={`M${x} ${y - r}a${r} ${r} 0 0 1 ${r} ${r}h${-r * 0.5}q0 ${-r * 0.7} ${-r * 0.5} ${-r}z`} fill="#000" opacity={0.08} /><path d={`M${x - r * 0.2} ${y}v${-r * 0.45}h${r * 0.4}v${r * 0.45}z`} fill="#e4572e" /></g>;
/** A rocket that looks like one of the player's first. */
const PLAIN = { nose: 'crewCabin', tank: 'mediumTank', engines: 'kerosene', shield: 'noShield', legs: 'noLegs' };

const Tape = ({ d, w }: { d: string; w: number }) => <g fill="none" strokeWidth={w}><path d={d} stroke="#fffaf4" /><path d={d} stroke="#d3301f" strokeDasharray={`${w * 1.3} ${w * 1.3}`} /></g>;
const Rock = ({ k = 1 }: { k?: number }) => <g transform={`scale(${k})`}><path d="M-17 3l5 -15 14 -5 13 7 4 12 -10 13 -16 1z" fill="#6b4a3f" /><path d="M-17 3l5 -15 14 -5 -5 14 -8 10z" fill="#8d6a5b" /><circle cx={6} cy={2} r={3.4} fill="#4a3029" /></g>;
const Coin = ({ r }: { r: number }) => <g><circle r={r} fill="#ffb52e" /><circle r={r * 0.7} fill="#ffd27a" />{line(`M${r * 0.24} ${-r * 0.32}q${-r * 0.4} ${-r * 0.18} ${-r * 0.44} ${r * 0.1}t${r * 0.26} ${r * 0.22} ${r * 0.18} ${r * 0.3} ${-r * 0.44} ${r * 0.04}M0 ${-r * 0.5}v${r}`, '#a86a10', r * 0.14)}</g>;
const Drop = ({ k = 1, c = '#8a63b8' }: { k?: number; c?: string }) => <path transform={`scale(${k})`} d="M0 -14q14 17 14 24a14 14 0 0 1 -28 0q0 -7 14 -24z" fill={c} />;
const Sock = () => <g><path d="M-14 -34h28v34l22 18q8 9 -2 17t-22 -1L-12 16q-3 -4 -2 -10z" fill="#e4572e" /><path d="M-14 -34h28v10h-28zM22 22l14 -4q8 9 -2 17t-20 0z" fill="#fffaf4" /></g>;
const Fever = ({ part }: { part: number }) => (
  <g>
    <path d="M-13 -76a13 13 0 0 1 26 0V22a24 24 0 1 1 -26 0z" fill="#fffaf4" stroke={INK} strokeWidth={4} />
    <circle cy={40} r={15} fill="#d3301f" />
    <path className="mercury" d="M-5 40V-72h10V40z" fill="#d3301f" style={{ '--part': part } as CSSProperties} />
    {line('M14 -58h12M14 -36h8M14 -14h12M14 8h8', INK, 3.4)}
  </g>
);
const Gauge = ({ empty }: { empty?: boolean }) => (
  <g>
    <path d="M-60 6a60 60 0 0 1 120 0z" fill="#fffaf4" stroke={INK} strokeWidth={5} />
    <path d="M-46 4a46 46 0 0 1 14 -33l10 11a32 32 0 0 0 -9 22z" fill="#d3301f" />
    <g className={empty ? 'needle empty' : 'needle'}>{line('M0 0V-44', INK, 5)}</g>
    <circle r={8} fill={INK} />
    <text x={-39} y={27} fontSize={19} fontWeight={800} textAnchor="middle" fill="#d3301f">0</text>
    <text x={39} y={27} fontSize={19} fontWeight={800} textAnchor="middle" fill={INK}>1</text>
  </g>
);

/** The pictures on cards, 240 by 140. */
export const CRISIS_PICTURES: Record<string, [string, ReactNode]> = {
  solarStorm: ['#1c1734', <>{stars([[96, 20], [130, 44], [160, 16], [208, 30], [228, 70], [120, 84]])}<circle cx={18} cy={62} r={66} fill="#ffb52e" opacity={0.25} /><circle cx={12} cy={62} r={52} fill="#ff9a2e" /><circle cx={8} cy={62} r={42} fill="#ffcf5a" /><ellipse cx={30} cy={48} rx={8} ry={5} fill="#a8481c" /><path d="M58 40q34 -32 52 -4t-14 26 2 26q20 14 -14 22t-34 -22" fill="#ff7a2e" opacity={0.85} /><path d="M112 46q30 -14 62 -2M118 64q36 -10 74 4M110 84q30 2 58 16" fill="none" stroke="#ffcf5a" strokeWidth={4} strokeLinecap="round" strokeDasharray="14 9" /><g transform="translate(196 58) rotate(16)"><path d="M-8 -9h16v18h-16z" fill="#fffaf4" /><path d="M-34 -6h22v12h-22zM12 -6h22v12h-22z" fill="#5a7fc4" /><path d="M2 -24l-7 11h7l-5 12 14 -15h-7l5 -8z" fill="#ffe08a" /></g><path d="M100 140q60 -34 144 -22v22z" fill="#c25f38" /><path d="M96 104q30 -20 60 -4t88 -14v12q-46 22 -88 12t-60 6z" fill="#6fe0a0" opacity={0.55} /></>],
  grounded: ['#c7dbe6', <>{land('#8dbd72', '#6fa65a')}<path d="M84 118h72l10 9H74z" fill="#cfc6bd" /><g transform="translate(120 119) scale(0.62)"><Rocket parts={PLAIN} paint={0} /></g><path d="M44 126V82M196 126V82" stroke={INK} strokeWidth={5} strokeLinecap="round" /><Tape d="M44 88q76 18 152 0" w={9} /><Tape d="M44 106q76 16 152 0" w={9} /><g transform="translate(198 40)"><circle r={24} fill="#fffaf4" stroke="#d3301f" strokeWidth={7} /><path d="M0 -14c5 5 5 11 5 15l4 7h-18l4 -7c0 -4 0 -10 5 -15z" fill={INK} /><path d="M-17 17L17 -17" stroke="#d3301f" strokeWidth={6} /></g></>],
  fever: ['#cfe3cc', <><path d="M0 112h240v28H0z" fill="#a9c7a4" /><g transform="translate(66 74) scale(0.82) rotate(10)"><Fever part={0.86} /></g><g transform="translate(156 82) scale(1.05)"><Sock /></g>{[[118, 34, 8], [204, 40, 11], [130, 104, 7], [216, 92, 6], [96, 22, 5]].map(([x, y, r]) => <g key={x} fill="#5da05c"><circle cx={x} cy={y} r={r} />{[0, 60, 120, 180, 240, 300].map(a => <circle key={a} cx={x} cy={y - r - 3} r={2.2} transform={`rotate(${a} ${x} ${y})`} />)}</g>)}</>],
  fuelCrisis: ['#d8cfe6', <><path d="M0 112h240v28H0z" fill="#b3a5cb" /><path d="M36 116V40a8 8 0 0 1 8 -8h50a8 8 0 0 1 8 8v76z" fill="#6b5b95" /><path d="M78 32h16a8 8 0 0 1 8 8v76H78z" fill="#000" opacity={0.12} /><path d="M46 44h46v30H46z" fill="#fffaf4" /><path d="M50 60h10M66 60h10M82 60h6" stroke="#d3301f" strokeWidth={6} />{line('M102 58h12q8 0 8 9v28q0 9 9 9t9 -9V62l-12 -14', INK, 5)}<path d="M30 114h78v8H30z" fill={INK} /><g transform="translate(186 74) scale(0.72)"><Gauge empty /></g><g transform="translate(186 112) scale(0.62)"><Drop /></g></>],
  crash: ['#cfe0f0', <><path d="M0 118h240v22H0z" fill="#9fb8d2" />{[[20, 60], [52, 82], [164, 74], [196, 54]].map(([x, h]) => <g key={x}><path d={`M${x} 120v${-h}h26v${h}z`} fill="#8aa3bf" />{[0, 1, 2].map(i => <path key={i} d={`M${x + 5} ${132 - h + i * 14}h6v7h-6zM${x + 15} ${132 - h + i * 14}h6v7h-6z`} fill="#fffaf4" opacity={0.7} />)}</g>)}{line('M16 34l34 -10 28 12 26 -14 26 40 20 -8 38 52', '#d3301f', 8)}<path d="M206 118l-26 -5 17 -18z" fill="#d3301f" />{[[92, 92, 13], [122, 108, 16], [148, 128, 12], [80, 124, 11]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y})`}><Coin r={r} /></g>)}</>],
  rocks: ['#6d3b4a', <>{stars([[20, 18], [70, 12], [128, 24], [226, 14]])}{land('#c96a44', '#a84e2c')}{[[176, 34, 1.1, 1], [96, 30, 0.7, 2], [214, 72, 0.6, 3], [44, 58, 0.55, 4]].map(([x, y, k, i]) => <g key={i}><path d={`M${x + 8 * k} ${y - 13 * k}l${44 * k} ${-46 * k} ${-26 * k} ${56 * k}z`} fill="#ffb52e" /><path d={`M${x + 6 * k} ${y - 10 * k}l${28 * k} ${-28 * k} ${-16 * k} ${36 * k}z`} fill="#fff2c9" /><g transform={`translate(${x} ${y})`}><Rock k={k} /></g></g>)}{dome(78, 118, 24)}{dome(136, 122, 30)}<path d="M36 116Q110 46 186 120M58 98q52 34 108 2M80 82l-6 40M110 74v50M142 82l10 42" fill="none" stroke="#fffaf4" strokeWidth={2.4} opacity={0.8} /></>],
};

/* ---------- the big scenes, 1000 by 620 ---------- */

const FLOOR = 470;
const Ground = ({ a, b }: { a: string; b: string }) => <><path d="M-200 442q120 -48 250 -26t230 -18 240 22 230 -26 250 26 220 -12V700H-200z" fill={a} /><path d={`M-200 ${FLOOR}q350 -16 700 -4t700 0V1500H-200z`} fill={b} /></>;
const after = (s: number, more: Record<string, string | number> = {}) => ({ animationDelay: `${s}s`, ...more }) as CSSProperties;
const Town = () => <g>{[[250, 1.5], [390, 2], [560, 1.7], [710, 2.2], [850, 1.4]].map(([x, k]) => <g key={x} transform={`translate(${x} ${FLOOR + 14}) scale(${k})`}>{dome(0, 0, 28)}</g>)}</g>;
const Night = () => <g>{Array.from({ length: 60 }, (_, i) => <circle key={i} cx={(i * 397) % 1000} cy={(i * 233 + (i % 9) * 41) % 520} r={1.2 + (i % 3) * 0.7} fill="#fff2c9" />)}</g>;

/** Everything happens around the second in which it strikes (CRISIS.hit in sound/effects.ts, "--hit" here). */
export function CrisisScene({ art, hit }: { art: string; hit: number }) {
  if (art === 'solarStorm') {
    return (
      <>
        <rect width={1000} height={620} fill="#17122c" />
        <Night />
        <g className="sun-swells"><circle cx={40} cy={220} r={330} fill="#ff8a2e" opacity={0.2} /><circle cx={20} cy={220} r={250} fill="#ff9a2e" /><circle cx={6} cy={220} r={205} fill="#ffcf5a" /><ellipse cx={130} cy={150} rx={34} ry={19} fill="#a8481c" /><ellipse cx={86} cy={300} rx={20} ry={11} fill="#c9661c" /></g>
        {[0, 1, 2, 3].map(i => <circle key={i} className="sun-ring" cx={40} cy={220} r={250} fill="none" stroke={i % 2 ? '#ffcf5a' : '#ff7a2e'} strokeWidth={22 - i * 3} style={after(hit - 0.7 + i * 0.34)} />)}
        <Ground a="#8a4030" b="#6e3128" /><Town />
        <g className="northlight">{[['M-60 330q200 -120 420 -20t700 -60v70q-320 120 -620 40t-500 40z', '#6fe0a0'], ['M-60 250q260 -90 480 10t640 -70v46q-320 110 -600 40t-520 20z', '#8fd6f0'], ['M-60 410q240 -70 460 -6t660 -50v34q-330 80 -600 30t-520 30z', '#c98cf0']].map(([d, c]) => <path key={c} d={d} fill={c} opacity={0.42} />)}</g>
        <g className="satellite-dies" transform="translate(690 130)"><g><path d="M-22 -26h44v52h-44z" fill="#fffaf4" /><path d="M-108 -17h76v34h-76zM32 -17h76v34h-76z" fill="#5a7fc4" /><path d="M-70 -17v34M70 -17v34" stroke="#dfe9f8" strokeWidth={3} /><circle r={9} fill="#e4572e" /></g></g>
        <g className="bolt" transform="translate(700 90)"><path d="M10 -70l-36 56h28l-22 62 66 -80h-34l24 -38z" fill="#ffe08a" /></g>
      </>
    );
  }
  if (art === 'grounded') {
    return (
      <>
        <rect width={1000} height={620} fill="#bfe0ea" />
        {[[180, 110, 1.4], [620, 80, 1.8], [880, 170, 1.2]].map(([x, y, k]) => <g key={x} transform={`translate(${x} ${y}) scale(${k})`} fill="#fff" opacity={0.85}><ellipse rx={62} ry={17} /><ellipse cx={-18} cy={-13} rx={30} ry={18} /><ellipse cx={24} cy={-10} rx={24} ry={14} /></g>)}
        <Ground a="#a5cf98" b="#8abb74" />
        {[300, 500, 700].map((x, i) => <g key={x}><ellipse cx={x} cy={FLOOR + 12} rx={84} ry={15} fill="#efe6dc" /><g transform={`translate(${x} ${FLOOR}) scale(${i === 1 ? 1.35 : 1.05})`}><Rocket parts={PLAIN} paint={i} /></g></g>)}
        {[170, 830].map(x => <path key={x} className="post" d={`M${x} ${FLOOR + 60}V${FLOOR - 130}`} stroke={INK} strokeWidth={16} strokeLinecap="round" />)}
        {[0, 1].map(i => <g key={i} className="tape-in" style={after(hit - 0.2 + i * 0.35)}><Tape d={`M170 ${FLOOR - 112 + i * 74}q330 60 660 0`} w={26} /></g>)}
        <g transform="translate(500 190)"><g className="stamp"><circle r={104} fill="#fffaf4" stroke="#d3301f" strokeWidth={28} /><path d="M0 -62c22 22 22 48 22 66l18 31h-80l18 -31c0 -18 0 -44 22 -66z" fill={INK} /><path d="M-73 73L73 -73" stroke="#d3301f" strokeWidth={24} /></g></g>
      </>
    );
  }
  if (art === 'fever') {
    return (
      <>
        <rect width={1000} height={620} fill="#dfe9c8" />
        <Ground a="#dd8a5e" b="#cb6b40" /><Town />
        {Array.from({ length: 16 }, (_, i) => <g key={i} className="germ" style={after(hit - 0.8 + (i % 6) * 0.3, { '--x': `${(i % 2 ? 1 : -1) * (30 + ((i * 37) % 90))}px` })}><g transform={`translate(${80 + ((i * 263) % 850)} ${FLOOR - 10 - ((i * 71) % 130)}) scale(${0.8 + (i % 4) * 0.35})`} fill="#5da05c"><circle r={22} />{[0, 45, 90, 135, 180, 225, 270, 315].map(a => <path key={a} d="M-3 -20h6v-12h-6z" transform={`rotate(${a})`} />)}<circle cx={-7} cy={-4} r={3.4} fill={INK} /><circle cx={7} cy={-4} r={3.4} fill={INK} /><path d="M-7 8q7 -7 14 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" /></g></g>)}
        <g transform="translate(500 250) scale(2.1)"><g className="thermometer"><Fever part={0.92} /></g></g>
      </>
    );
  }
  if (art === 'fuelCrisis') {
    return (
      <>
        <rect width={1000} height={620} fill="#cfc4e2" />
        <Ground a="#a596c4" b="#8e7db2" />
        {[190, 330].map((x, i) => <g key={x} transform={`translate(${x} ${FLOOR + 10}) scale(${i ? 1.1 : 0.9})`}><path d="M-52 0v-170a14 14 0 0 1 14 -14h76a14 14 0 0 1 14 14V0z" fill="#6b5b95" /><path d="M-34 -164h68v44h-68z" fill="#fffaf4" /><path d="M-26 -142h14M-6 -142h14M14 -142h14" stroke="#d3301f" strokeWidth={9} />{line('M52 -120h16q12 0 12 14v52q0 14 -14 14', INK, 8)}</g>)}
        <g transform={`translate(760 ${FLOOR}) scale(1.2)`}><Rocket parts={PLAIN} paint={2} /></g>
        <g transform="translate(540 260) scale(2.5)"><Gauge /></g>
        <g transform="translate(540 330) scale(2.6)"><g className="last-drop"><Drop /></g></g>
      </>
    );
  }
  if (art === 'crash') {
    return (
      <>
        <rect width={1000} height={620} fill="#c3d8ec" />
        <Ground a="#a9c1d8" b="#8aa6c2" />
        {[[90, 210], [210, 300], [330, 180], [640, 250], [760, 330], [880, 200]].map(([x, h]) => <g key={x}><path d={`M${x - 48} ${FLOOR + 20}v${-h}h96v${h}z`} fill="#7f99b6" /><path d={`M${x + 14} ${FLOOR + 20}v${-h}h34v${h}z`} fill="#000" opacity={0.08} />{Array.from({ length: Math.floor(h / 44) }, (_, i) => <path key={i} className="light-out" style={after(hit + ((i * 7 + x) % 9) * 0.12)} d={`M${x - 34} ${FLOOR + 40 - h + i * 42}h20v22h-20zM${x + 10} ${FLOOR + 40 - h + i * 42}h20v22h-20z`} fill="#ffe08a" />)}</g>)}
        <path className="falls-line" pathLength={100} d="M60 170l120 -50 110 60 120 -90 110 60 90 190 80 -40 130 230" fill="none" stroke="#d3301f" strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" />
        {Array.from({ length: 18 }, (_, i) => <g key={i} transform={`translate(${70 + ((i * 197) % 880)} 0)`}><g className="coin-rain" style={after(hit + (i % 7) * 0.16, { '--y': `${470 + ((i * 53) % 110)}px` })}><Coin r={18 + (i % 3) * 5} /></g></g>)}
      </>
    );
  }
  return (
    <>
      <rect width={1000} height={620} fill="#5d3040" />
      <Night />
      <g className="quakes"><Ground a="#c96a44" b="#a84e2c" /><Town /></g>
      {Array.from({ length: 13 }, (_, i) => {
        const [x, y, k] = [60 + ((i * 311) % 900), FLOOR - 40 + ((i * 47) % 120), 0.8 + (i % 4) * 0.55];
        const at = i === 0 ? hit : hit - 0.9 + (i % 8) * 0.36;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g className="meteor" style={after(at - 0.55)}><path d="M10 -16l190 -260 -120 276z" transform={`scale(${k * 0.75})`} fill="#ffb52e" opacity={0.9} /><path d="M6 -10l110 -150 -70 160z" transform={`scale(${k * 0.75})`} fill="#fff2c9" /><Rock k={k * 1.2} /></g>
            <circle className="impact" r={46 * k} fill="#f3bd98" style={after(at)} />
          </g>
        );
      })}
    </>
  );
}

/** What hangs over a town while the crisis lasts. */
export function CrisisSky({ art, middle, width, height }: { art: string; middle: number; width: number; height: number }) {
  if (art === 'solarStorm') {
    return (
      <g className="aurora nohit">
        {[[0.02, '#6fe0a0', 30], [0.13, '#8fd6f0', 20], [0.24, '#c98cf0', 14]].map(([y, c, w], i) => <path key={i} d={`M${middle - width * 0.5} ${height * (y as number)}q${width * 0.25} ${i % 2 ? 60 : -60} ${width * 0.5} 0t${width * 0.5} 0`} fill="none" stroke={c as string} strokeWidth={w as number} strokeLinecap="round" opacity={0.6} />)}
      </g>
    );
  }
  if (art === 'rocks') {
    return (
      <g className="nohit">
        {Array.from({ length: 9 }, (_, i) => <g key={i} transform={`translate(${middle - width * 0.42 + ((i * 0.317) % 0.84) * width} ${height * (0.16 + ((i * 0.23) % 0.62))})`}><g className="shooting" style={{ animationDelay: `${-((i * 1.7) % 5)}s` }}><path d="M3 -5l46 -62 -30 68z" fill="#ffb52e" opacity={0.85} /><Rock k={0.42} /></g></g>)}
      </g>
    );
  }
  return null;
}

/** Red and white tape around a place where nothing may leave. */
export const Barrier = ({ x, y }: { x: number; y: number }) => <g className="nohit" transform={`translate(${x} ${y})`}><path d="M-44 4v-24M44 4v-24M0 26v-24" stroke={INK} strokeWidth={4} strokeLinecap="round" /><Tape d="M-44 -16L0 6 44 -16" w={7} /></g>;
