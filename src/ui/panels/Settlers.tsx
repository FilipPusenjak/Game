// Groups of people who want to live on Mars: who asks, what they need, and what they bring once they feel at home.
import { useState } from 'react';
import { comingTo, costsEachMonth, groupOf, groupsAtHome, halfPay, homesFor, leavesIn, midSentence, monthName, monthWith, rivalIsHere, townName, wantsIn, worldOf, type Asked, type GameState } from '../../sim';
import { data } from '../data';
import { After, money, More, Panel, signed } from '../parts';
import { BuildingIcon } from '../scene/Building';
import { GroupMark, GroupPicture } from '../scene/Guests';
import type { Play } from '../useGame';
import { TownTabs } from './Towns';

const Tick = ({ ok }: { ok: boolean }) => (
  <svg width={22} height={22} viewBox="0 0 22 22" aria-hidden="true"><circle cx={11} cy={11} r={11} fill={ok ? '#3f8a3a' : '#cf4520'} /><path d={ok ? 'M6 11l4 4 7 -8' : 'M7 7l8 8M15 7l-8 8'} fill="none" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** Everything they asked for, with a tick at what is there already. */
const Wanted = ({ list }: { list: Asked[] }) => (
  <ul className="wanted">{list.map(w => <li key={w.words} className={w.ok ? 'ok' : 'no'}><Tick ok={w.ok} />{w.building && <BuildingIcon kind={w.building} size={34} />}<span>{w.words}{!w.ok && w.lacks && w.lacks > 1 ? `, ${w.lacks} to go` : ''}{w.others ? <small> and {w.others} for the others who are coming</small> : null}</span></li>)}</ul>
);

function Asking({ play }: { play: Play }) {
  const s = play.game;
  const towns = homesFor(data, s);
  const best = [...towns].sort((a, b) => wantsIn(data, s, groupOf(data, s.newcomers.asking!.id), b.id).filter(x => x.ok).length - wantsIn(data, s, groupOf(data, s.newcomers.asking!.id), a.id).filter(x => x.ok).length)[0];
  const [pick, setPick] = useState(best?.id ?? '');
  const { asking } = s.newcomers;
  const town = towns.find(w => w.id === pick) ?? best;
  if (!asking || !town) return null;
  const g = groupOf(data, asking.id);
  const half = halfPay(data, s, g);
  const { now, then, rise, lasts } = monthWith(data, s, g, town.id);
  const wants = wantsIn(data, s, g, town.id);
  const missing = wants.filter(w => !w.ok).length;
  const action = { do: 'welcome' as const, town: town.id };
  return (
    <section className="tradecard asking">
      <div className="askwords">
        <GroupPicture id={g.id} people={g.people} />
        <h3>{g.name}</h3>
        <p>{g.people} {g.one} would like to live on {worldOf(data, data.newcomers.to).name}. {g.note}</p>
        <p className="gift"><b>Once they feel at home:</b> {g.gives.words}.</p>
      </div>
      <div className="askhome">
        {towns.length > 1 && <div className="pills" role="group" aria-label="Where should they live?">{towns.map(w => { const ok = wantsIn(data, s, g, w.id).filter(x => x.ok).length; return <button key={w.id} type="button" className={w === town ? 'on' : ''} aria-pressed={w === town} onClick={() => setPick(w.id)}>{townName(w)}<small>{ok} of {wants.length} ready</small></button>; })}</div>}
        <Wanted list={wants} />
        <dl className="trio">
          <div><dt>They pay now</dt><dd className="good">+{money(half)}</dd></div>
          <div><dt>When nothing is missing</dt><dd className="good">+{money(half)}</dd></div>
          <div><dt>They cost</dt><dd className="poor">{money(costsEachMonth(data, s, g, town.id, comingTo(data, s, town.id)))}<small> a month</small></dd></div>
        </dl>
        <p className={then < 0 ? 'problem' : 'note'}>Your usual month goes from {signed(Math.round(now))} to <b>{signed(Math.round(then))}</b>{s.newcomers.coming.length > 0 ? ', with everybody on the list' : ''}.{lasts ? '' : ` Your bills grow by ${money(rise)} every January, so in ten years you could not pay for them.`}</p>
        {missing > 0 && <p className={wants.slice(0, 2).some(w => !w.ok) ? 'problem' : 'note'}>{wants.slice(0, 2).some(w => !w.ok) ? `Without ${wants.slice(0, 2).filter(w => !w.ok).map(w => w.words.toLowerCase()).join(' and ')} people will suffer, or even die. ` : ''}They leave Earth in {monthName(data, leavesIn(data, s))}, so there is time until then.</p>}
        <div className="row">
          <button type="button" className="btn" onClick={() => play.act(action)}>Welcome them to {townName(town)}</button>
          <button type="button" className="btn quiet" onClick={() => play.act({ do: 'welcome', town: null })}>Not now</button>
        </div>
        <After play={play} action={action} onlyBad />
        <small>They wait until {monthName(data, asking.until)}.{rivalIsHere(data, s) ? ` If you say no, ${data.rival.short} asks them to dinner.` : ''}</small>
      </div>
    </section>
  );
}

/** One group on its way, or one that still waits for something. */
function Waiting({ s, id, town, lands, visit }: { s: GameState; id: string; town: string; /** null while they are still on Earth, undefined once they live here */ lands?: number | null; visit: (id: string) => void }) {
  const g = groupOf(data, id);
  const wants = wantsIn(data, s, g, town);
  const home = worldOf(data, town);
  return (
    <article className="job waitcard">
      <header><GroupMark id={id} size={52} /><div><h4>{g.name}</h4><p className="note">{g.people} people, {lands === undefined ? `in ${townName(home)}` : lands === null ? `leave for ${townName(home)} in ${monthName(data, leavesIn(data, s))}` : `land in ${townName(home)} in ${monthName(data, lands)}`}</p></div></header>
      <Wanted list={lands === undefined ? wants.filter(w => !w.ok) : wants} />
      <div className="row"><small>+{money(halfPay(data, s, g))} when nothing is missing</small><button type="button" className="btn quiet small" onClick={() => visit(town)}>Go there</button></div>
    </article>
  );
}

export function Settlers({ play, visit, towns, close }: { play: Play; visit: (id: string) => void; towns: () => void; close: () => void }) {
  const s = play.game;
  const { homes, coming, asking } = s.newcomers;
  const waiting = Object.entries(homes).filter(([, h]) => h.happy === null && s.colonies[h.town]?.people > 0);
  const happy = Object.entries(homes).filter(([, h]) => h.happy !== null && s.colonies[h.town]?.people > 0);
  const all = data.newcomers.groups.length;
  const mars = worldOf(data, data.newcomers.to).name;
  return (
    <Panel wide title={`Towns on ${mars}`} note={happy.length > 0 ? `${groupsAtHome(s)} of ${all} groups of settlers feel at home.` : `All over Earth people dream of living on ${mars}.`} onClose={close}>
      <TownTabs now="settlers" towns={towns} settlers={() => undefined} asks={!!asking} />
      {asking ? <Asking key={asking.id} play={play} /> : coming.length + waiting.length + happy.length === 0 ? <p>Nobody has asked yet. They will write to you soon.</p> : null}
      {coming.length + waiting.length > 0 && (
        <>
          <h3>{waiting.length > 0 ? 'Waiting for what you promised' : 'On their way'}</h3>
          <div className="jobs waits">
            {waiting.map(([id, h]) => <Waiting key={id} s={s} id={id} town={h.town} visit={visit} />)}
            {coming.map(x => <Waiting key={x.id} s={s} id={x.id} town={x.town} lands={x.lands} visit={visit} />)}
          </div>
        </>
      )}
      {happy.length > 0 && (
        <>
          <h3>At home</h3>
          <ul className="athome">
            {happy.map(([id, h]) => { const g = groupOf(data, id); return <li key={id} style={{ borderColor: g.colour }} title={g.home}><GroupMark id={id} size={44} /><span><b>{g.name}</b><small>{townName(worldOf(data, h.town))}: {midSentence(data, g.gives.words)}</small></span></li>; })}
          </ul>
        </>
      )}
      <More label="How do settlers work?">
        <p>Every group needs beds, air and food for everybody, and a few things of its own. They pay half when you say yes, and half when nothing is missing.</p>
        <p>They come in a ship of their own at the next {mars} window. It needs no launch pad. From then on they cost money every month, and they never go back.</p>
        <p>As long as something is missing, their town is unhappier. When they have everything, they bring something that lasts for ever. A mayor builds what they wait for, if there is money for it. Word gets round: while {data.newcomers.mostWaiting} groups still wait for what you promised, nobody new asks.</p>
      </More>
    </Panel>
  );
}
