// A simple picture of the colony. It gains a building for everything that lands.
import { cargoOf, gameData as data, type GameState, type World } from '../sim';

const SHAPES: Record<string, string> = {
  'life support': 'M2 40V26h16v14zM5 26V18h4v8zM11 26V14h4v12z',
  reactors: 'M3 40l3-18h8l3 18zM7 20h6V8H7z',
  factories: 'M1 40V24l8-6v6l8-6v22z',
  greenhouse: 'M0 40V28a10 10 0 0120 0v12z',
  solar: 'M2 40h2l4-12h10l-4 12h2L20 26H8z',
};

export function Skyline({ game, world }: { game: GameState; world: World }) {
  const colony = game.colonies[world.id];
  const domes = Math.ceil(colony.people / 10);
  const things: { shape: string; kind: string }[] = [];
  for (let i = 0; i < domes; i++) things.push({ shape: 'M0 40a14 14 0 0128 0z', kind: 'home' });
  for (const m of colony.machines) {
    const kind = cargoOf(data, m.cargo);
    const makes = Object.keys(kind.makes ?? {})[0];
    const shape = SHAPES[kind.group ?? ''] && kind.group !== 'factories' ? SHAPES[kind.group!] : makes === 'food' ? SHAPES.greenhouse : makes === 'power' ? SHAPES.solar : SHAPES.factories;
    things.push({ shape, kind: kind.wearsOutAfterMonths ? 'fromEarth' : 'local' });
  }
  // Rows of up to ten, the back row highest, so that a big colony still fits on a phone.
  const inRow = 10;
  const rows = Math.ceil(things.length / inRow);
  const spot = (i: number) => {
    const row = Math.floor(i / inRow);
    const count = Math.min(inRow, things.length - row * inRow);
    return `translate(${400 - (count * 32) / 2 + (i % inRow) * 32 + (row % 2) * 9} ${100 - (rows - 1 - row) * 9})`;
  };
  return (
    <svg className="skyline" viewBox="0 0 800 150" preserveAspectRatio="xMidYMax slice" role="img" aria-label={`${world.name}: ${colony.people} people and ${colony.machines.length} machines`}>
      <rect width="800" height="150" className="sky" />
      <circle cx="660" cy="40" r="13" className="sun" />
      <path d="M0 108 120 72l90 22 130-40 110 36 140-26 100 24 110-20v82H0z" className="far" />
      <path d="M0 122c160-10 300 6 460-2s240-8 340 0v30H0z" className="near" />
      {things.map((t, i) => (
        <path key={i} d={t.shape} className={t.kind} transform={spot(i)} />
      ))}
    </svg>
  );
}
