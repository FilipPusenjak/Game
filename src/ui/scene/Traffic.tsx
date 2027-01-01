// What a town sees of its trade routes: lorries and trains on a ledge below the town, and a freighter in the sky.
import { bodyOf, fleetFlies, joinsTowns, routesAt, type GameState, type World } from '../../sim';
import { at, type Shades } from './iso';
import { LinerBy } from './Guests';
import { useStill } from './moving';
import { Box } from './shapes';
import { Carrier, Freighter } from './Wares';

/** The largest route of each kind that works and ends here. */
const best = (s: GameState, world: World, road: boolean) => Math.max(0, ...routesAt(s, world.id).filter(r => joinsTowns(s, r.ends) === road).map(r => r.level));

const LOW = -33;
/** The road runs along the front of the town, out of one tunnel and into another. */
export function LedgeRoad({ game: s, world, ground }: { game: GameState; world: World; ground: Shades }) {
  const still = useStill();
  const level = best(s, world, true);
  if (level === 0) return null;
  const { wide, deep } = world.map;
  const long = (wide - 0.8) * 53;
  const [x, y] = at(0.4, deep + 0.16, LOW + 4);
  const id = `ledge-${world.id}`;
  const size = level === 1 ? 0.6 : 0.56;
  return (
    <g className="nohit">
      <Box x={0.3} y={deep} w={wide - 0.6} d={0.3} z={LOW - 4} h={8} c={ground} />
      {/* On this side of the town a step to the right is also a step down. */}
      <g transform={`matrix(1 0.5189 0 1 ${x} ${y})`}>
        <path d={`M0 -2H${long}`} stroke={level === 1 ? '#5b3540' : '#4a3a48'} strokeWidth={7} opacity={0.9} />
        {level === 1 ? <path d={`M6 -2H${long - 6}`} stroke="#ffdf9e" strokeWidth={1.4} strokeDasharray="8 8" /> : <path d={`M4 -2H${long - 4}`} stroke="#cbc4d2" strokeWidth={6} strokeDasharray="2 6" />}
        <clipPath id={id}><rect x={0} y={-30} width={long} height={34} /></clipPath>
        <g clipPath={`url(#${id})`}>
          <g transform={still ? `translate(${long * 0.42} -2)` : undefined}>
            {!still && <animateTransform attributeName="transform" type="translate" from="-46 -2" to={`${long + 50} -2`} dur={`${[17, 12, 7][level - 1]}s`} repeatCount="indefinite" />}
            <g transform={`scale(${size})`}><Carrier road level={level} /></g>
          </g>
        </g>
        {level >= 3 && <><rect x={4} y={-17} width={long - 8} height={17} rx={8} fill="#a9e2f0" opacity={0.28} /><path d={`M12 -13H${long - 12}`} stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.6} /></>}
        {[0, long].map(u => <path key={u} d={`M${u - 11} 2v-13a11 11 0 0 1 22 0v13z`} fill="#2b1622" stroke={ground[0]} strokeWidth={3} />)}
      </g>
    </g>
  );
}

/** Freighters and liners cross the sky behind the town from time to time. */
export function SkyLine({ game: s, world }: { game: GameState; world: World }) {
  const still = useStill();
  return <><Freighters game={s} world={world} still={still} />{!s.silence && <LinerBy game={s} world={world} still={still} />}</>;
}

function Freighters({ game: s, world, still }: { game: GameState; world: World; still: boolean }) {
  // While Earth is silent, the fleet is what one sees in the sky. Afterwards it flies beside the ships of the trade routes.
  const fleet = fleetFlies(s) ? Math.min(3, s.fleet.at[bodyOf(world)] ?? 0) : 0;
  const level = s.silence ? fleet : Math.max(fleet, best(s, world, false));
  if (level === 0) return null;
  const { wide, deep } = world.map;
  const [left, right] = [-deep * 53 - 60, wide * 53 + 60];
  const way = `M${left} 6Q${(left + right) / 2} -84 ${right} -46`;
  return (
    <g className="nohit">
      {still ? <g transform={`translate(${(left + right) / 2 + 60} -66) rotate(-6) scale(0.8)`}><Freighter /></g> : Array.from({ length: Math.min(3, level) }, (_, i) => (
        <g key={i} opacity={0}>
          <animateMotion dur="46s" begin={`${-i * 15 - 6}s`} repeatCount="indefinite" path={way} rotate="auto" keyPoints="0;1;1" keyTimes="0;0.62;1" calcMode="linear" />
          <animate attributeName="opacity" dur="46s" begin={`${-i * 15 - 6}s`} repeatCount="indefinite" calcMode="discrete" values="1;0" keyTimes="0;0.62" />
          <g transform="scale(0.8)"><Freighter /></g>
        </g>
      ))}
    </g>
  );
}
