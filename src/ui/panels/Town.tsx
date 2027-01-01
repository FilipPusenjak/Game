// How people in a town feel, why, and the rules the player sets for their days.
import { calmRules, levelOf, moodReasons, moodTarget, onOrIn, planMonth, renovationPrice, rulesFor, whyNoChildren, whyNot, wornHarm, wornNow, worldOf, type GameState, type Plan, type World } from '../../sim';
import { data } from '../data';
import { After, Do, money, More, Panel } from '../parts';
import type { Play } from '../useGame';
import { firstName } from './Mayor';

const MOUTH: Record<string, string> = { miserable: 'M33 70q17 -15 34 0', grumpy: 'M35 67q15 -6 30 0', content: 'M35 63q15 8 30 0', happy: 'M30 58q20 24 40 0z' };
const SKIN: Record<string, string> = { miserable: '#8fa6c9', grumpy: '#e9a15f', content: '#ffcf5c', happy: '#ffc22e' };

/** A round face that shows how a whole town feels. */
/** Children who were born here, or why there are none now. */
function Children({ game: s, world }: { game: GameState; world: World }) {
  const { children } = s.colonies[world.id];
  if (!worldOf(data, world.id).births?.perThousand) return null;
  const why = whyNoChildren(data, s, world);
  const all = children?.all ?? 0;
  return <p className="note"><b>{all === 0 ? 'No child was born here yet' : `${all} ${all === 1 ? 'child was' : 'children were'} born here`}</b>{all > 0 && children!.year > 0 ? `, ${children!.year} of them this year` : ''}.{why && ` None now: ${why}.`}</p>;
}

export function MoodFace({ level, size = 52 }: { level: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx={50} cy={50} r={46} fill={SKIN[level]} />
      <circle cx={35} cy={42} r={5.5} fill="#3a2230" /><circle cx={65} cy={42} r={5.5} fill="#3a2230" />
      {(level === 'miserable' || level === 'grumpy') && <path d={level === 'grumpy' ? 'M26 31l15 5M74 31l-15 5' : 'M27 34l13 -6M73 34l-13 -6'} stroke="#3a2230" strokeWidth={5} strokeLinecap="round" />}
      {level === 'miserable' && <path d="M69 52q-6 11 0 13q6 -2 0 -13z" fill="#d7f1f4" />}
      <path d={MOUTH[level]} fill={level === 'happy' ? '#7a2320' : 'none'} stroke="#3a2230" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MoodBar({ mood, target }: { mood: number; target: number }) {
  return (
    <span className="moodbar" aria-hidden="true">
      {data.settings.mood.levels.map((l, i, all) => <i key={l.id} style={{ width: `${(all[i + 1]?.from ?? 100) - l.from}%`, background: SKIN[l.id] }} />)}
      <b style={{ left: `${mood}%` }} />
      {Math.abs(target - mood) >= 2 && <em style={{ left: `${target}%` }} />}
    </span>
  );
}

function feel(s: GameState, world: World, plan: Plan) {
  const rules = rulesFor(data, s, world.id);
  const c = s.colonies[world.id];
  const reasons = moodReasons(rules, worldOf(rules, world.id), c, s.month, plan);
  return { c, level: levelOf(data, c), reasons, target: moodTarget(reasons) };
}
/** How old the town is, what that does to it, and the button that mends it. */
function Wear({ play, world, worn }: { play: Play; world: World; worn: number }) {
  const { workTimes, breaksTimes } = wornHarm(data, worn);
  const action = { do: 'renovate' as const, world: world.id };
  const { badAt, years } = data.settings.wear;
  return (
    <div className={`wear ${worn >= badAt ? "verybad" : ""}`}>
      <h3>The town is {worn}% worn</h3>
      <span className="bar tall" aria-hidden="true"><i style={{ width: `${worn}%` }} /></span>
      <p>{Math.round(100 * (1 - workTimes))}% less work gets done, and things break {Math.round(100 * (breaksTimes - 1))}% more often.</p>
      <Do play={play} action={action}>Renovate for {money(renovationPrice(data, play.game.colonies[world.id]))}</Do>
      <After play={play} action={action} onlyBad />
      <More><p>Every town gets old, in about {years} years. The longer you wait, the more it costs and the worse it works. Mayors build new things but never renovate: that is up to you.</p></More>
    </div>
  );
}

export function Town({ play, world, close }: { play: Play; world: World; close: () => void }) {
  const s = play.game;
  const plan = planMonth(calmRules(data, s, world.id), s.colonies[world.id], s.month);
  const { c, level, reasons, target } = feel(s, world, plan);
  const { levels } = data.settings.mood;
  const mayor = s.mayors[world.id];
  const most = Math.max(...reasons.map(r => Math.abs(r.points)));
  const worn = wornNow(data, c);
  return (
    <Panel title={`Life ${onOrIn(world)}`} note="Every month the mood moves a little towards what life is like now." onClose={close} wide>
      <div className="town">
        <section className="feel">
          <div className="big">
            <MoodFace level={level.id} size={84} />
            <div>
              <h3>{c.people} {c.people === 1 ? 'person' : 'people'}, {level.name}</h3>
              <MoodBar mood={c.mood} target={target} />
              <p>Mood {Math.round(c.mood)} of 100, going to {target}</p>
              <p className="note">{plan.hands > c.people ? `They get as much done as ${plan.hands} people, and ${plan.jobs} are needed.` : `${plan.hands} of them can run machines, and ${plan.jobs} do. The others cook, heal, teach and mend.`}</p>
              <Children game={s} world={world} />
            </div>
          </div>
          {worn > 0 && <Wear play={play} world={world} worn={worn} />}
          <ul className="levels">{[...levels].reverse().map(l => <li key={l.id} className={l.id === level.id ? 'now' : ''}><MoodFace level={l.id} size={24} /> <b>{l.name[0].toUpperCase() + l.name.slice(1)}</b> {l.note}</li>)}</ul>
        </section>
        <section>
          <h3>Why they feel this way</h3>
          <ul className="reasons">
            {reasons.map(r => (
              <li key={r.words} className={r.points > 0 ? 'lifts' : 'sinks'}>
                <span>{r.words}</span>
                <i aria-hidden="true" style={{ width: `${(100 * Math.abs(r.points)) / most}%` }} />
                <b>{r.points > 0 ? '+' : '\u2212'}{Math.abs(r.points)}</b>
              </li>
            ))}
          </ul>
          <p className="note">Club houses and garden domes lift the mood. They come on ships, like every building. People also notice what stands beside their homes.</p>
        </section>
        <section>
          <h3>Town rules</h3>
          {mayor && (mayor.rules ? <p className="note">{firstName(mayor)} chooses these. If you change one, you set all of them from then on.</p> : <p className="note">You set these yourself. <button type="button" className="link" onClick={() => play.act({ do: 'mayor', world: world.id, style: mayor.style, budget: mayor.budget, calls: mayor.calls, rules: true })}>Let {firstName(mayor)} choose again</button></p>)}
          {data.townRules.map(r => {
            const now = r.options.find(o => o.id === c.rules[r.id])!;
            return (
              <fieldset key={r.id}>
                <legend>{r.name}</legend>
                <div className="origin">
                  {r.options.map(o => <button key={o.id} type="button" className={o === now ? 'on' : ''} aria-pressed={o === now} disabled={o !== now && !!whyNot(data, s, { do: 'townRule', world: world.id, rule: r.id, option: o.id })} onClick={() => o !== now && play.act({ do: 'townRule', world: world.id, rule: r.id, option: o.id })}>{o.name}</button>)}
                </div>
                <small>{now.note}.{now.mood !== 0 && <b className={now.mood > 0 ? 'ok' : 'no'}> Mood {now.mood > 0 ? '+' : '\u2212'}{Math.abs(now.mood)}</b>}</small>
              </fieldset>
            );
          })}
        </section>
      </div>
    </Panel>
  );
}
