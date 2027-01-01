// Everything that is drawn for guests and settlers: what there is to see, the stars of a tour, and the groups with what they carry.
import type { ReactNode } from 'react';
import { bodyOf, type GameState, type World } from '../../sim';
import { data } from '../data';
import { Building } from './Building';
import { Liner, suitcase } from './Liner';
import { Person } from './moving';
import { ProjectPicture } from './Projects';
import { WareIcon } from './Wares';
import { WorldPicture } from './SolarSystem';

const INK = '#3a2230';
const CREAM = '#fffaf4';

/** The liner in front of the stars, for cards. */
export function LinerPicture({ cabin, small }: { cabin: string; small?: boolean }) {
  return (
    <svg className="linerpic" viewBox={small ? '-90 -40 170 66' : '-130 -58 260 106'} aria-hidden="true">
      {!small && <><rect x={-130} y={-58} width={260} height={106} rx={16} fill="#2b1f45" />{[[-112, -40, 1.3], [-80, 30, 1], [-36, -46, 1], [22, 38, 1.4], [70, -42, 1.2], [108, -12, 1], [96, 34, 1.3], [-104, 6, 1]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff2c9" />)}</>}
      <Liner cabin={cabin} />
    </svg>
  );
}

// ---------- what there is to see ----------

/** One wonder as a small round picture. It borrows what the game has drawn already. */
/** The real one covers the whole map, so the small picture is a dome over three houses. */
const GlassCity = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 48 48">
    <ellipse cx="24" cy="36" rx="19" ry="5" fill="#dd7a48" />
    <path d="M12 35v-7l4 -3 4 3v7zM28 35v-7l4 -3 4 3v7z" fill="#fff" /><path d="M19 36v-11l5 -4 5 4v11z" fill="#ffe9d6" />
    <path d="M14 30h3v3h-3zM31 30h3v3h-3zM22.500 27h3v4h-3z" fill="#3a6ea5" />
    <path d="M5 36a19 23 0 0 1 38 0z" fill="#8fd3ea" fillOpacity="0.38" stroke="#5aa9c8" strokeWidth="1.600" /><path d="M24 13v23M11 20q13 6 26 0" fill="none" stroke="#5aa9c8" strokeWidth="1" opacity="0.7" />
  </svg>
);

export function WonderIcon({ id, size = 46 }: { id: string; size?: number }) {
  const inside = (): ReactNode => {
    if (id === 'work:glassCity') return <GlassCity size={size} />;
    if (id.startsWith('work:')) return <ProjectPicture id={id.slice(5)} width={size * 0.86} />;
    if (id.startsWith('group:')) return <GroupMark id={id.slice(6)} size={size * 0.72} />;
    const w = data.tours.wonders.find(x => x.id === id);
    if (w?.first) return <svg width={size * 0.86} height={size * 0.86} viewBox="-56 -56 112 112"><Building kind="habitat" x={0} y={0} z={0} /></svg>;
    if (w?.has) return <svg width={size * 0.86} height={size * 0.86} viewBox="-56 -56 112 112"><Building kind={w.has} x={0} y={0} z={0} /></svg>;
    if (w?.job) return <WareIcon id={data.townJobs.find(j => j.id === w.job)!.ware!} size={size * 0.7} />;
    if (w?.land) return <LandPicture id={w.land} size={size} />;
    return <WorldPicture id={data.solarSystem.places.find(p => p.world === w?.at)?.id ?? 'earthPlace'} size={size * 0.74} />;
  };
  return <span className="wonder" style={{ width: size, height: size }} aria-hidden="true">{inside()}</span>;
}

const LAND: Record<string, ReactNode> = {
  canyons: <><path d="M0 0h48v48H0z" fill="#f0a078" /><path d="M0 16l14 2 4 30H0zM48 14l-16 4 -2 30h18z" fill="#c4623f" /><path d="M18 20l4 28h6l4 -28q-7 4 -14 0z" fill="#5a1f1c" /></>,
  craters: <><path d="M0 0h48v48H0z" fill="#e59a72" /><path d="M0 24h48v24H0z" fill="#cd6c49" /><ellipse cx={24} cy={32} rx={17} ry={8} fill="#eb9a74" /><ellipse cx={24} cy={33} rx={13} ry={5.5} fill="#bfe8f2" /></>,
  hills: <><path d="M0 0h48v48H0z" fill="#f3b48a" /><circle cx={15} cy={11} r={4} fill={CREAM} /><circle cx={33} cy={16} r={2.4} fill={CREAM} /><path d="M0 36q10 -18 20 -12t28 2v22H0z" fill="#c4623f" /></>,
  flatLand: <><path d="M0 0h48v48H0z" fill="#f6c8a4" /><path d="M0 34h48v14H0z" fill="#dc7a4c" /><path d="M17 36q-9 -12 2 -17t-4 -12h19q-7 7 0 14t-10 15z" fill="#e59a72" /></>,
};
const LandPicture = ({ id, size }: { id: string; size: number }) => <svg width={size} height={size} viewBox="0 0 48 48">{LAND[id]}</svg>;

/** Stars from 0 to 5, filled as far as they go. */
export function Stars({ n, size = 22 }: { n: number; size?: number }) {
  const star = 'M12 1.500l3.200 6.700 7.300 0.900 -5.400 5 1.400 7.300 -6.500 -3.600 -6.500 3.600 1.400 -7.300 -5.400 -5 7.300 -0.900z';
  return (
    <span className="starline" role="img" aria-label={`${n.toFixed(1)} of 5 stars`}>
      <svg width={size * 5} height={size} viewBox="0 0 120 24" aria-hidden="true">
        {[0, 1, 2, 3, 4].map(i => (
          <g key={i} transform={`translate(${i * 24} 0)`}>
            <path d={star} fill="#ead7c6" />
            {n > i && <svg width={Math.min(1, n - i) * 24} height={24} viewBox={`0 0 ${Math.min(1, n - i) * 24} 24`}><path d={star} fill="#f2a51f" /></svg>}
          </g>
        ))}
      </svg>
    </span>
  );
}

// ---------- settlers ----------

/** What every group brings along. A group that is not on this list gets a suitcase. */
const MARK: Record<string, ReactNode> = {
  beeKeepers: <><ellipse cx={24} cy={27} rx={13} ry={10} fill="#f2b02a" /><path d="M18 18.500v17M25 17v20M32 19v16" stroke={INK} strokeWidth={3.4} /><ellipse cx={19} cy={14} rx={8} ry={5} fill="#dff1f6" transform="rotate(-24 19 14)" /><ellipse cx={30} cy={13} rx={8} ry={5} fill="#dff1f6" transform="rotate(20 30 13)" /><circle cx={37} cy={25} r={1.6} fill={INK} /></>,
  clockMakers: <><circle cx={24} cy={25} r={16} fill="#8a6a45" /><circle cx={24} cy={25} r={12.500} fill={CREAM} /><path d="M24 25V16M24 25l7 4" stroke={INK} strokeWidth={3} strokeLinecap="round" /><path d="M19 8h10" stroke="#8a6a45" strokeWidth={4} strokeLinecap="round" /></>,
  nightBakers: <><path d="M6 27q0 -12 18 -12t18 12q0 9 -6 9H12q-6 0 -6 -9z" fill="#cf8a3e" /><path d="M15 20l4 6M23 19l4 6M31 20l4 6" stroke="#8a5320" strokeWidth={3} strokeLinecap="round" /></>,
  oldChoir: <><path d="M17 36V13l18 -4v23" fill="none" stroke="#8a4b8f" strokeWidth={4} /><path d="M17 13l18 -4v6l-18 4z" fill="#8a4b8f" /><ellipse cx={12.500} cy={36} rx={6} ry={4.600} fill="#8a4b8f" /><ellipse cx={30.500} cy={32} rx={6} ry={4.600} fill="#8a4b8f" /></>,
  footballClub: <><circle cx={24} cy={25} r={15} fill={CREAM} stroke={INK} strokeWidth={2.400} /><path d="M24 17l7 5 -3 8h-8l-3 -8z" fill={INK} /><path d="M24 17v-7M31 22l7 -2M28 30l4 7M20 30l-4 7M17 22l-7 -2" stroke={INK} strokeWidth={2.400} /></>,
  silentHouse: <><path d="M10 40V21l14 -12 14 12v19z" fill="#8fa9c0" /><path d="M8 22l16 -14 16 14" fill="none" stroke="#5f7f9c" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /><path d="M24 20v14" stroke={CREAM} strokeWidth={4.500} strokeLinecap="round" /></>,
  nightNurses: <><path d="M9 20h25v9q0 10 -12 10T9 29z" fill="#3a93a8" /><path d="M34 22q8 0 7 6t-9 5" fill="none" stroke="#3a93a8" strokeWidth={3.600} /><path d="M16 15q-3 -4 0 -8M24 15q-3 -4 0 -8" stroke="#a9a0b0" strokeWidth={2.600} fill="none" strokeLinecap="round" /><path d="M21.500 24v9M17 28.500h9" stroke="#fff" strokeWidth={3} /></>,
  islandGardeners: <><path d="M15 34h18l-3 9H18z" fill="#c9552f" /><path d="M24 34V20" stroke="#7a5a3a" strokeWidth={3.400} /><path d="M24 22q-15 1 -14 -12 13 -1 14 12zM24 18q0 -12 13 -12 0 13 -13 12z" fill="#3f8a3a" /></>,
  circusPeople: <><path d="M6 40q3 -14 18 -25 15 11 18 25z" fill={CREAM} /><path d="M6 40q3 -14 18 -25 -6 12 -8 25zM24 15q3 12 4 25h14q-3 -14 -18 -25z" fill="#cf4520" /><path d="M24 15V6l9 3.500 -9 3.500" fill="#f2b02a" stroke={INK} strokeWidth={1.600} /></>,
  mineFamilies: <><path d="M14 40L29 14" stroke="#a9773f" strokeWidth={4.600} strokeLinecap="round" /><path d="M11 18Q24 4 42 17q-9 -4 -15 -2 -8 0 -16 3z" fill="#6b6480" /><circle cx={36} cy={34} r={5} fill="#7fd0e0" /></>,
  tinyUniversity: <><path d="M5 14q10 -5 19 1 9 -6 19 -1v23q-10 -4 -19 2 -9 -6 -19 -2z" fill={CREAM} stroke="#3c3f8f" strokeWidth={2.800} /><path d="M24 15v24M10 20q5 -1 9 1M10 26q5 -1 9 1M29 21q5 -2 9 -1M29 27q5 -2 9 -1" stroke="#3c3f8f" strokeWidth={2} fill="none" /></>,
  wholeVillage: <><path d="M12 34q3 -3 3 -12 0 -10 9 -10t9 10q0 9 3 12z" fill="#d99a1c" /><path d="M29 13q4 3 4 9 0 9 3 12h-7q2 -11 0 -21z" fill={INK} opacity={0.18} /><circle cx={24} cy={37.500} r={3.600} fill="#8a5320" /><path d="M24 12V7" stroke="#8a5320" strokeWidth={4} strokeLinecap="round" /></>,
};
export const GroupMark = ({ id, size = 44 }: { id: string; size?: number }) => <svg className="icon" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">{MARK[id] ?? suitcase}</svg>;

/** A group that stands on the red dust and waves. */
export function GroupPicture({ id, people }: { id: string; people: number }) {
  const g = data.newcomers.groups.find(x => x.id === id)!;
  const n = Math.min(11, 4 + Math.round(people / 7));
  return (
    <svg className="grouppic" viewBox="0 0 300 120" aria-hidden="true">
      <rect width={300} height={120} fill="#f6c8a4" />
      <circle cx={248} cy={26} r={13} fill="#fffaf4" opacity={0.85} />
      <path d="M0 74q60 -20 130 -6t170 -8v60H0z" fill="#dd8a5e" /><path d="M0 92q90 -14 170 -2t130 -6v36H0z" fill="#cb6b40" />
      {Array.from({ length: n }, (_, i) => {
        const back = i % 2 === 1;
        return <g key={i} transform={`translate(${92 + (i * 190) / n + (back ? 6 : 0)} ${back ? 92 : 107}) scale(${back ? 1.5 : 1.85})`}><Person look={i * 3 + id.length} /></g>;
      })}
      <path d="M50 108V26" stroke="#8a5a3c" strokeWidth={5} strokeLinecap="round" />
      <rect x={18} y={16} width={64} height={54} rx={12} fill="#fffaf4" stroke={g.colour} strokeWidth={5} />
      <svg x={26} y={19} width={48} height={48} viewBox="0 0 48 48">{MARK[id] ?? suitcase}</svg>
    </svg>
  );
}

// ---------- seen from a town ----------

/** Whether a liner calls at this town. */
const calls = (s: GameState, world: World) => s.tours.liners.find(l => l.ready <= s.month && l.stops.includes(world.id));

/** A liner that comes past with its lights on. */
export function LinerBy({ game: s, world, still }: { game: GameState; world: World; still: boolean }) {
  const liner = calls(s, world);
  if (!liner) return null;
  const { wide, deep } = world.map;
  const [left, right] = [-deep * 53 - 110, wide * 53 + 110];
  const high = bodyOf(world) === world.id ? -58 : -50;
  if (still) return <g className="nohit" transform={`translate(${(left + right) / 2 - 90} ${high}) scale(0.72)`}><Liner cabin={liner.cabin} /></g>;
  return (
    <g className="nohit" opacity={0}>
      <animateMotion dur="74s" begin="-3s" repeatCount="indefinite" path={`M${left} ${high + 26}Q${(left + right) / 2} ${high - 30} ${right} ${high + 8}`} rotate="auto" keyPoints="0;1;1" keyTimes="0;0.6;1" calcMode="linear" />
      <animate attributeName="opacity" dur="74s" begin="-3s" repeatCount="indefinite" calcMode="discrete" values="1;0" keyTimes="0;0.6" />
      <g transform="scale(0.72)"><Liner cabin={liner.cabin} /></g>
    </g>
  );
}
