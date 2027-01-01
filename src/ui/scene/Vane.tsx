// Everything that belongs to the other company: its boss, its flag, its hill beside the launch site and its towns.
import type { ReactNode } from 'react';
import { isFlying, rivalIsHere, unfinished, type GameState } from '../../sim';
import { data } from '../data';
import { useStill } from './moving';
import { VioletTrain } from './RailTown';
import { Rocket } from './Rocket';

export const VIOLET = data.rival.colour;
const DARK = '#53268c';
const GOLD = '#ffc54a';
const INK = '#3a2230';
/** The rocket they fly, and its colour in PAINTS. */
export const THEIR_ROCKET = { nose: 'wideNose', tank: 'mediumTank', engines: 'methane', shield: 'thickShield', legs: 'strongLegs' };
export const THEIR_PAINT = 6;

export type Temper = 'ahead' | 'behind' | 'even' | 'truce';

/** The boss, on a square of 100. */
export function Boss({ temper }: { temper: Temper }) {
  const cross = temper === 'behind';
  const calm = temper === 'truce';
  return (
    <>
      <path d="M17 58C5 30 22 5 49 5c30 0 45 24 34 53 -3 8 -9 13 -14 14L31 72c-6 -1 -11 -6 -14 -14z" fill="#e9e4ee" />
      <path d="M24 26C30 10 44 6 54 9c-12 2 -20 9 -24 22z" fill={VIOLET} />
      <path d="M10 106c2 -24 17 -32 40 -32s38 8 40 32z" fill={VIOLET} />
      <path d="M33 77l17 21 17 -21 -7 -3H40z" fill="#fffaf4" /><path d="M29 78l21 28 -28 0zM71 78l-21 28 28 0z" fill={DARK} />
      <path d="M42 64h16v13a8 7 0 0 1 -16 0z" fill="#d49d6d" />
      <path d="M28 42c0 -16 9 -23 22 -23s22 7 22 23c0 18 -9 30 -22 30S28 60 28 42z" fill="#efc6a0" />
      <path d="M27 45c-2 -20 9 -30 24 -30 14 0 24 9 23 28 -5 -10 -11 -15 -19 -16 -9 9 -20 10 -28 18z" fill="#f5f1f8" />
      <circle cx={27} cy={56} r={3.6} fill={GOLD} /><path d="M27 58l3 9h-6z" fill={GOLD} /><circle cx={73} cy={56} r={3.6} fill={GOLD} /><path d="M73 58l3 9h-6z" fill={GOLD} />
      {calm ? <path d="M36 48q5 4 9 0M55 48q5 4 9 0" stroke={INK} strokeWidth={2.4} fill="none" strokeLinecap="round" /> : (
        <><ellipse cx={41} cy={48} rx={3} ry={cross ? 2.4 : 3.2} fill={INK} /><ellipse cx={59} cy={48} rx={3} ry={cross ? 2.4 : 3.2} fill={INK} /><path d="M34 46l-3 -3M66 46l3 -3" stroke={INK} strokeWidth={1.8} strokeLinecap="round" /></>
      )}
      <path d={cross ? 'M34 38l11 4M66 38l-11 4' : calm ? 'M35 40q5 -3 10 0M55 40q5 -3 10 0' : 'M34 41q6 -3 11 0M55 37q6 -6 11 0'} stroke="#8d8394" strokeWidth={2.6} fill="none" strokeLinecap="round" />
      <path d={cross ? 'M43 63q7 -5 14 0' : temper === 'even' ? 'M43 61q8 4 14 -1' : 'M42 60q9 8 16 -2'} stroke="#a3265f" strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <circle cx={50} cy={91} r={4} fill={GOLD} />
    </>
  );
}

export function BossFace({ temper, size }: { temper: Temper; size: number }) {
  return (
    <svg className="icon face boss" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={data.rival.boss}>
      <clipPath id="boss-round"><circle cx={50} cy={50} r={50} /></clipPath>
      <circle cx={50} cy={50} r={50} fill="#dccdf0" />
      <g clipPath="url(#boss-round)"><Boss temper={temper} /></g>
    </svg>
  );
}

/** Their flag, with its foot at 0, 0. */
export const VaneFlag = ({ size = 1 }: { size?: number }) => (
  <g transform={`scale(${size})`}><path d="M0 0v-40" stroke="#fffaf4" strokeWidth={4} strokeLinecap="round" /><path d="M2 -39h25l-6 8 6 8H2z" fill={VIOLET} /><path d="M7 -35l4 8 4 -8" fill="none" stroke={GOLD} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></g>
);
/** The same for cards. */
export const FlagIcon = ({ theirs, size = 26 }: { /** null while nobody has won it */ theirs: boolean | null; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 34 44" aria-hidden="true">
    <path d="M5 42V4" stroke={INK} strokeWidth={4} strokeLinecap="round" /><path d="M7 4h24l-6 9 6 9H7z" fill={theirs === null ? '#ffb52e' : theirs ? VIOLET : '#e4572e'} />{theirs && <path d="M12 9l4 8 4 -8" fill="none" stroke={GOLD} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
);

const VaneRocket = ({ size }: { size: number }) => <g transform={`scale(${size})`}><Rocket parts={THEIR_ROCKET} paint={THEIR_PAINT} /></g>;

/** The hill across the road from the launch site, behind everything else. */
export function TheirHill({ game: s }: { game: GameState }) {
  const still = useStill();
  if (!rivalIsHere(data, s)) return null;
  const busy = unfinished(data, s).some(r => !isFlying(data, s, r));
  return (
    <g className="nohit" transform="translate(236 40)">
      <title>{`${data.rival.name}, across the road`}</title>
      <path d="M-150 60q40 -70 130 -78t170 90z" fill="#7fae6e" /><path d="M-20 -18q110 6 170 90H30z" fill="#6b9a5c" />
      <path d="M-84 6v-34h52v26z" fill={VIOLET} /><path d="M-84 -28h52l-8 -10h-36z" fill={DARK} /><path d="M-66 -22l8 14 8 -14" fill="none" stroke={GOLD} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx={18} cy={-16} rx={30} ry={8} fill="#cfc6bd" />
      {busy && <><path d="M-6 -16v-74M2 -14v-74M-6 -34l8 6M-6 -54l8 6M-6 -74l8 6" stroke={DARK} strokeWidth={3} fill="none" /><g transform="translate(18 -16)"><VaneRocket size={0.42} /></g></>}
      {busy && !still && [0, 1].map(i => <circle key={i} className="puff" cx={26} cy={-22} r={6} fill="#fff" style={{ animationDelay: `${-i * 1.7}s` }} />)}
      <g transform="translate(70 -2)"><VaneFlag size={0.9} /></g>
    </g>
  );
}

const Dome = ({ x, y, r }: { x: number; y: number; r: number }) => <g transform={`translate(${x} ${y})`}><path d={`M${-r} 0a${r} ${r} 0 0 1 ${2 * r} 0z`} fill="#b99be0" /><path d={`M0 ${-r}a${r} ${r} 0 0 1 ${r} ${r}H${r * 0.35}q0 ${-r * 0.7} ${-r * 0.35} ${-r}z`} fill={DARK} opacity={0.35} /><path d={`M${-r * 0.3} 0v${-r * 0.42}h${r * 0.6}V0z`} fill={GOLD} /></g>;
const GROUND: Record<string, [string, string]> = { mars: ['#d98458', '#bd6238'], moon: ['#bdb9c6', '#9b96a6'], ceres: ['#97a3b3', '#76838f'], venusSky: ['#d9b47c', '#b98a4c'], dawnTrain: ['#a3958d', '#756960'], europa: ['#cfe4ee', '#8fb4ca'], kraken: ['#d9b778', '#a67c44'] };

/** Only the town, for a picture that brings its own ground. */
export const TheirDomes = (): ReactNode => <g className="nohit"><title>{`${data.rival.short}’s town`}</title><Dome x={-34} y={17} r={17} /><Dome x={0} y={12} r={12} /><Dome x={30} y={22} r={15} /><g transform="translate(62 34)"><VaneRocket size={0.26} /></g><g transform="translate(-62 26)"><VaneFlag size={0.78} /></g></g>;

/** Their town, far away behind yours. The edge of the map stands in front of it. */
export function TheirTown({ game: s, body, wide }: { game: GameState; body: string; wide: number }): ReactNode {
  if (!s.rival.places.includes(body)) return null;
  const [light, dark] = GROUND[body] ?? GROUND.mars;
  const floats = !!data.worlds.find(w => w.id === body)?.floats;
  const rolls = !!data.worlds.find(w => w.id === body)?.rolls;
  // It stands on a slope that runs along the edge of the map at the back.
  const k = wide / 9;
  const x = wide * 27;
  return (
    <g className="nohit" transform={`translate(${x} ${(x * 27.5) / 53 - 112 * k}) scale(${k})`}>
      <title>{`${data.rival.short}’s town`}</title>
      {rolls ? (
        <><path d="M-112 60q34 -56 96 -56 76 2 118 70 26 50 74 134z" fill={light} /><path d="M-16 4q76 2 118 70 26 50 74 134L30 134q2 -78 -46 -130z" fill={dark} /><g transform="translate(8 -2) scale(0.86)"><VioletTrain paint={VIOLET} dark={DARK} gold={GOLD} /></g></>
      ) : floats ? (
        <>
          {/* In the clouds there is no slope to stand on. */}
          <path d="M-52 20L-30 -52M52 32L30 -52" stroke={DARK} strokeWidth={2.4} /><path d="M-58 -62a58 26 0 0 1 116 0a58 22 0 0 1 -116 0z" fill="#b99be0" /><path d="M-58 -62a58 22 0 0 0 116 0q-58 16 -116 0z" fill={VIOLET} />
          <path d="M-88 22a82 24 0 0 1 172 6a86 24 0 0 1 -172 -6z" fill={light} /><path d="M-88 22a86 24 0 0 0 172 6l-40 34h-92z" fill={dark} />
        </>
      ) : (
        <><path d="M-112 60q34 -56 96 -56 76 2 118 70 26 50 74 134z" fill={light} /><path d="M-16 4q76 2 118 70 26 50 74 134L30 134q2 -78 -46 -130z" fill={dark} /></>
      )}
      {!rolls && <><Dome x={-34} y={17} r={17} /><Dome x={0} y={12} r={12} /><Dome x={30} y={22} r={15} /></>}
      <g transform="translate(62 34)"><VaneRocket size={0.26} /></g>
      <g transform="translate(-62 26)"><VaneFlag size={0.78} /></g>
    </g>
  );
}
