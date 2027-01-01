// The big scenes that fill the screen for a few seconds. A tap or a key ends them.
// The pictures follow the same clock as the sounds (LAUNCH and LANDING in sound/effects.ts).
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { play } from '../sound/player';
import { CRISIS, GLOW, LANDING, LAUNCH, SILENCE } from '../sound/effects';
import { Building } from './Building';
import { CrisisScene } from './Crises';
import { Liner } from './Liner';
import { Flame, Person } from './moving';
import { Explorer, FlyingExplorer } from './PortBuildings';
import { Jupiter } from './DeepTown';
import { Rocket } from './Rocket';
import type { Show, ShowShip } from './shows';
import { Boat, Saturn } from './ShoreTown';
import { SilenceScene } from './Silence';
import { WorldPicture } from './SolarSystem';
import { VIOLET } from './Vane';

interface Look { sky: [string, string]; far: string; ground: string; dark: string; dust: string; air: boolean; /** a lake of fuel in front, and a planet with rings in the haze */ lake?: boolean; /** no ground at all: ships come and go from a floor in the clouds */ clouds?: boolean; /** a town on wheels: the flat wagon where ships land, its rails, and the sun behind the hills */ rails?: boolean; /** Jupiter hangs over the hills */ planet?: boolean }
const LOOKS: Record<string, Look> = {
  earth: { sky: ['#7cc3e6', '#dff0ee'], far: '#a5cf98', ground: '#8abb74', dark: '#6b9a58', dust: '#fffaf4', air: true },
  mars: { sky: ['#d9805a', '#fbdcbd'], far: '#dd8a5e', ground: '#cb6b40', dark: '#a9482c', dust: '#f3bd98', air: true },
  moon: { sky: ['#17142a', '#37314e'], far: '#9b97a8', ground: '#c6c3cd', dark: '#96919f', dust: '#e6e4ea', air: false },
  venusSky: { sky: ['#e0a548', '#fdeccb'], far: '#f3d79a', ground: '#f7e2ae', dark: '#e0b765', dust: '#fffaf0', air: true, clouds: true },
  dawnTrain: { sky: ['#17122c', '#a8502c'], far: '#6f625c', ground: '#a3958d', dark: '#756960', dust: '#d9cbbd', air: false, rails: true },
  europa: { sky: ['#0f0c22', '#33335e'], far: '#7f9fc0', ground: '#dcedf5', dark: '#9fc2d6', dust: '#f4fbfd', air: false, planet: true },
  kraken: { sky: ['#a8622a', '#f0bd6c'], far: '#c48f4c', ground: '#d9b778', dark: '#a67c44', dust: '#f2d7a6', air: true, lake: true },
  ceres: { sky: ['#101828', '#2a3850'], far: '#66748a', ground: '#8c98a8', dark: '#6b788b', dust: '#dcebf3', air: false },
};
/** Where the ground begins, and where a rocket stands. */
const FLOOR = 462;
const STARS = Array.from({ length: 70 }, (_, i) => [(i * 397) % 1000, (i * 233 + (i % 9) * 41) % 620, 1.2 + (i % 3) * 0.7]);

const after = (s: number, more: Record<string, string> = {}) => ({ animationDelay: `${s}s`, ...more }) as CSSProperties;

/** Smoke or dust that rolls away on both sides. */
const Billows = ({ fill, from, far }: { fill: string; from: number; far: number }) => (
  <g>{Array.from({ length: 16 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const x = side * (90 + ((i * 53) % far));
    return <circle key={i} className="billow" cx={500} cy={FLOOR + 6 - (i % 4) * 7} r={34 + ((i * 17) % 30)} fill={fill} opacity={0.95} style={after(from + (i % 5) * 0.13, { '--x': `${x}px`, '--y': `${-((i * 29) % 46)}px` })} />;
  })}</g>
);

/** Row upon row of clouds, and a floor that hangs in them. */
function CloudScenery({ look, children }: { look: Look; children?: ReactNode }) {
  const row = (y: number, k: number, fill: string, shift: number) => <g fill={fill}>{Array.from({ length: 9 }, (_, i) => <path key={i} transform={`translate(${-120 + shift + i * 150} ${y + ((i * 37) % 5) * 7}) scale(${k})`} d="M-88 14a26 20 0 0 1 20 -30 34 30 0 0 1 58 -14 36 30 0 0 1 62 12 25 20 0 0 1 24 32q-80 16 -164 0z" />)}<path d={`M-200 ${y + 6}H1200V1500H-200z`} /></g>;
  return (
    <>
      {row(392, 1.1, look.far, 0)}
      {row(446, 1.3, look.ground, 60)}
      <path d="M180 -60L120 462M820 -60L880 462M420 -140L330 462M580 -140L670 462" stroke="#7a5a3c" strokeWidth={4} />
      {children}
      <path d={`M40 ${FLOOR + 6}q40 -18 460 -20t460 20v44q-60 26 -460 28t-460 -28z`} fill="#f3dfbb" /><path d={`M40 ${FLOOR + 48}q60 26 460 28t460 -28v22q-60 28 -460 30t-460 -30z`} fill="#a06f38" />
      {[250, 420, 590, 760].map(x => <path key={x} d={`M${x} ${FLOOR - 10}l${(x - 500) * 0.12} 84`} stroke="#dcc294" strokeWidth={4} />)}
      {row(600, 1.5, look.dark, 20)}
      {row(668, 1.8, look.ground, -40)}
      <ellipse cx={500} cy={FLOOR + 10} rx={136} ry={20} fill="#fffaf4" /><ellipse cx={500} cy={FLOOR + 10} rx={112} ry={14} fill="none" stroke="#e4572e" strokeWidth={5} />
    </>
  );
}

function Scenery({ at, look, children }: { at: string; look: Look; children?: ReactNode }) {
  if (look.clouds) return <CloudScenery look={look}>{children}</CloudScenery>;
  return (
    <>
      {look.lake && <g transform="translate(800 140) scale(2.1)" opacity={0.6}><Saturn /></g>}
      {look.planet && <Jupiter x={770} y={150} r={190} />}
      {look.rails && <><circle cx={150} cy={430} r={150} fill="#ffcf5a" opacity={0.35} /><circle cx={150} cy={430} r={104} fill="#ffe08a" /></>}
      <path d="M-200 432q120 -58 250 -30t230 -22 240 26 230 -30 250 30 220 -14V700H-200z" fill={look.far} />
      {children}
      <path d={`M-200 ${FLOOR - 8}q350 -16 700 -4t700 0V1500H-200z`} fill={look.ground} />
      <path d={`M-200 ${FLOOR + 74}q300 -22 640 6t760 -14V1500H-200z`} fill={look.dark} opacity={0.55} />
      {at === 'earth' && (
        <>
          <path d={`M-200 ${FLOOR + 22}q210 -12 330 22t70 170H-200z`} fill="#4fb0d0" />
          {[[300, 1], [338, 0.8], [690, 0.9], [728, 1.2], [780, 0.8], [858, 1.1]].map(([x, k]) => <g key={x} transform={`translate(${x} ${FLOOR + 6}) scale(${k * 1.7})`}><path d="M-2 0h4v-8h-4z" fill="#8a5a3c" /><path d="M0 -36l12 29h-24z" fill="#4c8a3c" /><path d="M0 -36l12 29H0z" fill="#3f7731" /></g>)}
          <path d={`M590 ${FLOOR + 2}v-62q34 -26 68 0v62z`} fill="#fffaf4" /><path d={`M602 ${FLOOR + 2}v-46h44v46z`} fill="#1f8a9c" />
        </>
      )}
      {at !== 'earth' && [[330, 30, 1], [676, 42, 1.4], [604, 88, 0.8], [402, 96, 1.2]].map(([x, y, k]) => <path key={x} transform={`translate(${x} ${FLOOR + y}) scale(${k})`} d="M-20 6l6 -18 14 -8 14 7 8 15 -8 7h-28z" fill={look.dark} />)}
      {look.lake && <><path d={`M-200 ${FLOOR + 84}q200 -16 420 2t460 -8 540 4V1500H-200z`} fill="#4c2c42" /><path d={`M-200 ${FLOOR + 84}q200 -16 420 2t460 -8 540 4`} stroke="#ffcf8a" strokeWidth={5} fill="none" /><g transform={`translate(196 ${FLOOR + 112}) scale(1.7)`}><Boat /></g>{[[420, 116], [690, 128], [850, 108]].map(([x, y]) => <path key={x} d={`M${x} ${FLOOR + y}q16 -7 32 0t32 0`} stroke="#e39a4c" strokeWidth={4} fill="none" strokeLinecap="round" />)}</>}
      {look.rails && <>
        {Array.from({ length: 44 }, (_, i) => <path key={i} d={`M${-190 + i * 32} ${FLOOR + 37}l-9 24h12l9 -24z`} fill="#4d3a36" />)}
        <path d={`M-200 ${FLOOR + 41}H1200M-200 ${FLOOR + 56}H1200`} stroke="#d9d2dd" strokeWidth={4} />
        {[-190, 322, 834].map(x => <g key={x}>
          {[40, 84, 272, 316].map(d => <g key={d}><circle cx={x + d} cy={FLOOR + 43} r={13} fill="#3b2430" /><circle cx={x + d} cy={FLOOR + 43} r={5} fill="#d9d2dd" /></g>)}
          <path d={`M${x + 356} ${FLOOR + 24}h156`} stroke="#3b2430" strokeWidth={8} />
          <path d={`M${x} ${FLOOR - 14}h356v46h-356z`} fill="#e4572e" /><path d={`M${x} ${FLOOR + 20}h356v12h-356z`} fill="#b93c19" /><path d={`M${x} ${FLOOR - 14}h356v9h-356z`} fill="#fffaf4" />
          {x !== 322 && <><path d={`M${x + 24} ${FLOOR - 14}v-62q0 -14 14 -14h280q14 0 14 14v62z`} fill="#fffaf4" /><path d={`M${x + 24} ${FLOOR - 26}h308v12h-308z`} fill="#dccfc8" />{[0, 1, 2, 3, 4].map(k => <rect key={k} x={x + 46 + k * 56} y={FLOOR - 70} width={38} height={26} rx={6} fill="#ffe08a" />)}</>}
        </g>)}
      </>}
      <ellipse cx={500} cy={FLOOR + 10} rx={136} ry={20} fill="#efe6dc" /><ellipse cx={500} cy={FLOOR + 10} rx={112} ry={14} fill="none" stroke="#e4572e" strokeWidth={5} />
    </>
  );
}

const PLACES: Record<number, { x: number[]; k: number }> = { 1: { x: [500], k: 1.24 }, 2: { x: [446, 554], k: 1.02 }, 3: { x: [404, 500, 596], k: 0.86 } };
const Ship = ({ ship }: { ship: ShowShip }) => (ship.liner ? <g transform="translate(0 -150) rotate(-90) scale(2)"><Liner cabin={ship.liner} /></g> : ship.explorer ? <g transform="scale(1.5)"><Explorer /></g> : <Rocket parts={ship.build} paint={ship.paint} />);

function Launching({ show }: { show: Show & { kind: 'launch' } }) {
  const look = LOOKS[show.from] ?? LOOKS.earth;
  const { x: spots, k } = PLACES[show.ships.length] ?? PLACES[3];
  return (
    <>
      <rect width={1000} height={620} fill="url(#show-sky)" />
      {look.air && <rect className="night" width={1000} height={620} fill="#17142a" />}
      <g className={look.air ? 'stars late' : 'stars'}>{STARS.map(([x, y, r]) => <circle key={`${x}.${y}`} cx={x} cy={y} r={r} fill="#fff2c9" />)}</g>
      {show.to && show.to !== 'earthPlace' && <g className="goal-world"><g transform="translate(530 60)"><WorldPicture id={show.to} size={118} /></g></g>}
      <g className="limb">
        <circle cx={500} cy={1560} r={1010} fill={look.air ? '#9fdcf2' : look.dust} opacity={0.22} />
        <circle cx={500} cy={1560} r={990} fill={show.from === 'earth' ? '#4fa9d8' : look.ground} />
        {show.from === 'earth' ? <path d="M330 588q80 -34 150 -10t60 40 90 26 -40 50H300zM610 584q60 -6 130 26l-30 24q-70 -10 -100 -50z" fill="#8abb74" /> : <g fill={look.dark} opacity={0.6}><ellipse cx={430} cy={606} rx={46} ry={10} /><ellipse cx={590} cy={598} rx={26} ry={6} /></g>}
      </g>
      <g className="rumble">
        <g className="falls-away">
          <Scenery at={show.from} look={look} />
          {look.air && <path d={`M${spots[0] - 62} ${FLOOR + 6}v-250M${spots[0] - 40} ${FLOOR + 6}v-250${[0, 1, 2, 3, 4, 5].map(i => `M${spots[0] - 62} ${FLOOR - 30 - i * 38}l22 18M${spots[0] - 40} ${FLOOR - 30 - i * 38}l-22 18`).join('')}M${spots[0] - 40} ${FLOOR - 170}h20`} stroke="#c9503a" strokeWidth={6} fill="none" />}
          {spots.map(x => <ellipse key={x} className="fire-light" cx={x} cy={FLOOR + 8} rx={150} ry={30} fill="#ffb52e" />)}
          <Billows fill={look.dust} from={LAUNCH.fire} far={330} />
        </g>
        {look.air && <g className="clouds-by">{[[300, 40, 1.5], [660, -90, 1.9], [420, -260, 1.3], [600, -420, 2.1], [360, -560, 1.7]].map(([x, y, s]) => <g key={y} transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity={0.85}><ellipse rx={62} ry={17} /><ellipse cx={-18} cy={-13} rx={30} ry={18} /><ellipse cx={22} cy={-9} rx={25} ry={14} /></g>)}</g>}
        {show.ships.map((ship, i) => (
          <g key={i} className="climbs" style={after(LAUNCH.off + i * 0.16)}>
            <g className="turns-away" style={after(LAUNCH.sky, { transformOrigin: `${500}px ${FLOOR - 120}px` })}>
              <g transform={`translate(${spots[i] ?? 500} ${FLOOR}) scale(${k})`}>
                <g className="burns"><circle cy={44} r={62} fill="#ffcf7a" opacity={0.4} /><g transform="scale(1.3 2)"><Flame /></g></g>
                <Ship ship={ship} />
              </g>
            </g>
          </g>
        ))}
      </g>
    </>
  );
}

function Landing({ show }: { show: Show & { kind: 'landing' } }) {
  const look = LOOKS[show.at] ?? LOOKS.moon;
  const { x: spots, k } = PLACES[show.ships.length] ?? PLACES[3];
  const safe = show.ships.some(x => !x.lost);
  const beside = [372, 634, 298, 712, 220, 792, 142, 872];
  return (
    <>
      <rect width={1000} height={620} fill="url(#show-sky)" />
      {!look.air && <g className="stars">{STARS.map(([x, y, r]) => <circle key={`${x}.${y}`} cx={x} cy={y} r={r} fill="#fff2c9" />)}</g>}
      {show.at === 'moon' && <g transform="translate(596 150)"><WorldPicture id="earthPlace" size={96} /></g>}
      {look.air && <g className="wind">{[[240, 640], [470, 760], [610, 880], [380, 1000], [700, 1080]].map(([x, y]) => <path key={x} d={`M${x} ${y}v150`} stroke="#fff" strokeWidth={5} strokeLinecap="round" opacity={0.35} />)}</g>}
      <g className="touch">
        <g className="comes-up">
          <Scenery at={show.at} look={look}>
            {show.town.map((kind, i) => <g key={kind} transform={`translate(${beside[i]} ${FLOOR - 52 + (i % 3) * 8}) scale(${i < 2 ? 0.8 : 0.9})`}><Building kind={kind} x={0} y={0} z={0} /></g>)}
          </Scenery>
          {safe && <Billows fill={look.dust} from={LANDING.down - 0.75} far={300} />}
          {safe && show.first && <g className="flag-up" transform={`translate(588 ${FLOOR + 22})`}><g><path d="M0 0v-92" stroke="#fffaf4" strokeWidth={6} strokeLinecap="round" /><path d="M3 -90h52l-12 17 12 17H3z" fill={show.theirs ? VIOLET : '#e4572e'} />{show.theirs && <path d="M14 -82l9 17 9 -17" fill="none" stroke="#ffc54a" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />}</g></g>}
        </g>
        {show.ships.map((ship, i) => (
          <g key={i} className={ship.lost ? 'comes-down lost' : 'comes-down'} style={{ transformOrigin: `${spots[i] ?? 500}px ${FLOOR}px` }}>
            <g transform={`translate(${spots[i] ?? 500} ${FLOOR}) scale(${k})`}>
              {look.air && <g className="glows"><ellipse cy={6} rx={74} ry={56} fill="#ff8a3c" opacity={0.5} /><ellipse cy={8} rx={48} ry={36} fill="#ffe0a0" opacity={0.8} /></g>}
              {!ship.lost && <g className="brakes"><circle cy={34} r={56} fill="#ffcf7a" opacity={0.4} /><g transform="scale(1.2 1.35)"><Flame /></g></g>}
              <Ship ship={ship} />
            </g>
          </g>
        ))}
        {safe && Array.from({ length: Math.min(6, show.people) }, (_, i) => (
          <g key={i} className="walks-out" style={after(LANDING.out + i * 0.26, { '--x': `${(i % 2 ? 1 : -1) * (62 + i * 19)}px` })}><g transform={`translate(${spots[Math.floor(spots.length / 2)]} ${FLOOR + 26 + (i % 3) * 11}) scale(2.6)`}><Person look={i} /></g></g>
        ))}
        {show.ships.map((ship, i) => ship.lost && (
          <g key={i} transform={`translate(${(spots[i] ?? 500) - 30} 190)`}>
            <g className="flash"><circle r={74} fill="#ffb52e" /><circle r={44} fill="#fff2c9" /></g>
            {[[-150, 190], [-70, 250], [30, 270], [110, 220], [170, 150], [-20, 200]].map(([x, y], n) => <path key={n} className="piece" d="M-9 -5l15 -4 5 9 -13 8z" fill={n % 2 ? '#fffaf4' : '#8a7a78'} style={after(1.6 + n * 0.03, { '--x': `${x}px`, '--y': `${y}px` })} />)}
            {[0, 1, 2, 3].map(n => <circle key={n} className="soot" cx={(n - 1.5) * 34} cy={(n % 2) * 24} r={30} fill="#5a4a50" style={after(1.7 + n * 0.1)} />)}
          </g>
        ))}
      </g>
    </>
  );
}

const Arriving = ({ to }: { to: string }) => (
  <>
    <rect width={1000} height={620} fill="url(#show-sky)" />
    <g className="stars">{STARS.map(([x, y, r]) => <circle key={`${x}.${y}`} cx={x} cy={y} r={r} fill="#fff2c9" />)}</g>
    <g className="grows"><g transform="translate(330 40)"><WorldPicture id={to} size={460} /></g></g>
    <g className="flies-in"><FlyingExplorer size={1.05} /></g>
  </>
);

/** A shelf of jars at night. The lamp goes out, and then one jar after the other begins to glow. */
const JARS = [[150, 0.72, 4], [290, 0.9, 1], [438, 1.06, 6], [600, 1.2, 0], [756, 0.94, 3], [892, 0.78, 5]];
const GLOWS = ['#8ff5d2', '#c9b4ff', '#8fd8ff'];
const Glowing = () => (
  <>
    <rect width={1000} height={620} fill="#0a1222" /><path d="M0 430h1000v190H0z" fill="#131d33" /><path d="M0 430h1000v12H0z" fill="#25345a" />
    {JARS.map(([x, k, n]) => {
      const c = GLOWS[n % 3];
      return (
        <g key={x} transform={`translate(${x} 430) scale(${k})`}>
          <g className="wakes" style={after(GLOW.dark + 0.7 + n * 0.34)}><circle cy={-78} r={128} fill={c} opacity={0.12} /><circle cy={-78} r={86} fill={c} opacity={0.14} /></g>
          <path d="M-50 0v-128q0 -18 18 -18h64q18 0 18 18V0z" fill="#9fc6d6" opacity={0.16} /><path d="M-38 -168h76v24h-76z" fill="#3a3a62" />
          <g className="wakes" style={after(GLOW.dark + 0.7 + n * 0.34)}>
            {[-1, 1].map(d => <g key={d} transform={`translate(${d * 17} 0)`}><path d={`M0 -12q${-14 * d} -28 0 -52t${4 * d} -48`} fill="none" stroke={c} strokeWidth={4} strokeLinecap="round" />{[[0, -12], [-8 * d, -36], [2 * d, -60], [8 * d, -84], [4 * d, -110]].map(([a, b], i) => <path key={i} className="alive" d={`M${a - 9} ${b + 6}a9 11 0 0 1 18 0z`} fill="#effff9" style={{ animationDelay: `${-i * 0.5}s` }} />)}</g>)}
          </g>
        </g>
      );
    })}
    <g className="lamp-off"><rect width={1000} height={620} fill="#e8eef0" /><path d="M0 430h1000v190H0z" fill="#b9c9d2" /><path d="M0 430h1000v12H0z" fill="#fff" /><path d="M0 110h1000v14H0z" fill="#cfdbe0" />
      {JARS.map(([x, k]) => <g key={x} transform={`translate(${x} 430) scale(${k})`}><path d="M-50 0v-128q0 -18 18 -18h64q18 0 18 18V0z" fill="#fff" opacity={0.8} /><path d="M-45 -4v-92h90v92z" fill="#a9d3dc" /><path d="M-38 -168h76v24h-76z" fill="#54507a" /><path d="M-26 -66h52v34h-52z" fill="#fffaf4" /><path d="M-18 -54h30M-18 -44h36" stroke="#8d97a3" strokeWidth={4} /></g>)}
    </g>
  </>
);

const LONG = { glow: GLOW.end, silence: SILENCE.end, launch: LAUNCH.end, landing: LANDING.end, arrival: 7.4, crisis: CRISIS.end };

export function BigShow({ show, end }: { show: Show; end: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(end);
  done.current = end;
  const allLost = show.kind === 'landing' && show.ships.every(x => x.lost);
  useEffect(() => {
    box.current?.focus();
    const stop = play(show.kind === 'launch' ? 'bigLaunch' : show.kind === 'arrival' ? 'bigArrival' : show.kind === 'crisis' ? 'bigCrisis' : show.kind === 'glow' ? 'bigGlow' : show.kind === 'silence' ? ({ begins: 'bigQuiet', dead: 'bigDead', calls: 'bigCalls' } as const)[show.art] : allLost ? 'bigLoss' : 'bigLanding');
    const loss = show.kind === 'launch' && show.ships[0].lost ? play('loss', { after: LAUNCH.sky + 0.8 }) : show.kind === 'landing' && !allLost && show.ships.some(x => x.lost) ? play('loss', { after: 1.6 }) : null;
    const timer = setTimeout(() => done.current(), LONG[show.kind] * 1000);
    return () => {
      clearTimeout(timer);
      stop();
      loss?.();
    };
  }, [show.key]);
  const hurt = show.kind === 'landing' && show.ships.some(x => x.lost);
  const clock = { '--hit': `${show.kind === 'silence' ? SILENCE.hit : CRISIS.hit}s`, '--fire': `${show.kind === 'launch' ? LAUNCH.fire : LANDING.fire}s`, '--off': `${LAUNCH.off}s`, '--sky': `${LAUNCH.sky}s`, '--down': `${LANDING.down}s`, '--out': `${LANDING.out}s`, '--words': `${show.kind === 'launch' ? LAUNCH.sky + 0.4 : show.kind === 'crisis' ? CRISIS.hit + 0.5 : show.kind === 'arrival' ? 2.9 : show.kind === 'glow' ? GLOW.dark + 0.5 : show.kind === 'silence' ? SILENCE.hit + 0.5 : hurt ? 2.6 : LANDING.out - 0.2}s` } as CSSProperties;
  const look = show.kind === 'arrival' || show.kind === 'crisis' || show.kind === 'glow' || show.kind === 'silence' ? { sky: ['#17142a', '#2b2440'] } : LOOKS[show.kind === 'launch' ? show.from : show.at] ?? LOOKS.moon;
  return (
    <div
      ref={box}
      className={`show ${show.kind}`}
      role="dialog"
      aria-label={show.title}
      tabIndex={-1}
      style={clock}
      onClick={end}
      onKeyDown={e => {
        if (e.key === 'Tab' || e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        e.stopPropagation();
        end();
      }}
    >
      <svg viewBox="0 0 1000 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="show-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={look.sky[0]} /><stop offset="0.8" stopColor={look.sky[1]} /></linearGradient></defs>
        {show.kind === 'launch' ? <Launching show={show} /> : show.kind === 'landing' ? <Landing show={show} /> : show.kind === 'crisis' ? <CrisisScene art={show.art} hit={CRISIS.hit} /> : show.kind === 'glow' ? <Glowing /> : show.kind === 'silence' ? <SilenceScene art={show.art} worlds={show.worlds} hit={SILENCE.hit} /> : <Arriving to={show.to} />}
      </svg>
      {show.kind === 'launch' && <div className="countdown" aria-hidden="true">{[3, 2, 1].map((n, i) => <b key={n} style={after(0.15 + i * 0.5)}>{n}</b>)}</div>}
      <div className="show-words">
        <h2>{show.title}</h2>
        <p>{show.words}</p>
      </div>
      <button type="button" className="btn quiet small" data-quiet>Skip</button>
    </div>
  );
}
