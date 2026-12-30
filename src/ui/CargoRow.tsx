// One line of cargo with its facts and plus and minus buttons. Used for Mars and the Moon.
import { goodOf, midSentence, type Cargo, type GameData, type Load } from '../sim';
import { money } from './parts';

interface Props {
  data: GameData;
  item: Cargo;
  load: Load;
  setLoad: (load: Load) => void;
  tag?: React.ReactNode;
  onMoon?: boolean;
}

export function CargoRow({ data, item, load, setLoad, tag, onMoon }: Props) {
  const n = load[item.id] ?? 0;
  const set = (to: number) => setLoad({ ...load, [item.id]: Math.max(0, Math.min(item.atMost ?? 999, Math.floor(to) || 0)) });
  const words = midSentence(data, item.plural);
  return (
    <article>
      <div>
        <h3>{item.atMost === 1 ? item.name : item.plural}</h3>
        {tag}
        <p>{item.note}</p>
        <small>{facts(data, item, onMoon)}</small>
      </div>
      <div className="stepper">
        <button type="button" className="quiet" aria-label={`Fewer ${words}`} onClick={() => set(n - 1)}>
          −
        </button>
        <input inputMode="numeric" aria-label={`Number of ${words}`} id={`load-${item.id}`} value={n} onChange={e => set(Number(e.target.value))} />
        <button type="button" className="quiet" aria-label={`More ${words}`} onClick={() => set(n + 1)}>
          +
        </button>
      </div>
    </article>
  );
}

function facts(data: GameData, item: Cargo, onMoon?: boolean): string {
  const list = [`${item.tonnes} t`, money(item.priceMillions)];
  if (item.earnsMillions) list.push(`earns ${money(item.earnsMillions)} a month`);
  if (!onMoon) {
    for (const [id, n] of Object.entries(item.makes ?? {})) {
      const good = goodOf(data, id);
      list.push(good.unit === 'person-months' ? `${good.name.toLowerCase()} for ${n} people` : `makes ${n} ${good.unit} of ${good.name.toLowerCase()}`);
    }
    if (item.powerKw) list.push(`uses ${item.powerKw} kW`);
    if (item.workers) list.push(`needs ${item.workers} workers`);
  }
  return list.join(' · ');
}
