// The workshop: draw a rocket from parts, name it and paint it.
import { useState } from 'react';
import { partsFor, rocketStats, whyNot, type Design, type GameState, type RocketPart, type RocketStats } from '../../sim';
import { data } from '../data';
import { PAINTS, RocketPicture } from '../scene/Rocket';
import { money, Panel, signed } from '../parts';
import type { Play } from '../useGame';
import { Satellites } from './Satellites';

const { slots, mostDesigns } = data.settings.rocket;
const SLOT_NAMES: Record<string, string> = { nose: 'Nose', tank: 'Tank', engines: 'Engines', shield: 'Heat shield', legs: 'Legs' };
const NAMES = ['Stork', 'Falcon', 'Albatross', 'Swift', 'Raven', 'Condor', 'Puffin', 'Ibis'];
const same = (a: Design, b: Design) => a.name === b.name && a.paint === b.paint && slots.every(x => a.build[x] === b.build[x]);

export type Tab = 'rockets' | 'satellites';

/** The workshop has two benches. */
export function Workshop({ play, close, tab, setTab }: { play: Play; close: () => void; tab: Tab; setTab: (t: Tab) => void }) {
  return (
    <Panel
      wide
      title="Workshop"
      note={tab === 'rockets' ? 'Tap a part to change it. New parts are riskier until they have flown.' : 'Draw a satellite, and choose a rocket that can lift it.'}
      onClose={close}
    >
      <div className="tabs" role="tablist">
        {(['rockets', 'satellites'] as const).map(t => <button key={t} type="button" role="tab" aria-selected={t === tab} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t === 'rockets' ? 'Rockets' : 'Satellites'}</button>)}
      </div>
      {tab === 'rockets' ? <Rockets play={play} /> : <Satellites play={play} />}
    </Panel>
  );
}

function Rockets({ play }: { play: Play }) {
  const s = play.game;
  const [draft, setDraft] = useState<Design>(s.designs[0]);
  const saved = s.designs.find(d => d.id === draft.id);
  const stats = rocketStats(data, s, draft.build);
  const before = saved && rocketStats(data, s, saved.build);
  const action = { do: 'design' as const, ...draft };
  const problem = whyNot(data, s, action);
  const changed = !saved || !same(saved, draft);
  const fresh = () => {
    const id = Math.max(...s.designs.map(d => d.id)) + 1;
    const used = s.designs.map(d => d.name);
    setDraft({ ...draft, id, name: NAMES.find(n => !used.includes(n)) ?? `Rocket ${id}`, paint: id % PAINTS.length });
  };
  return (
    <>
      <div className="fleet">
        {s.designs.map(d => (
          <button key={d.id} type="button" className={d.id === draft.id ? 'kind on' : 'kind'} aria-pressed={d.id === draft.id} onClick={() => setDraft(d)}>
            <RocketPicture parts={d.build} paint={d.paint} height={74} />
            <span>{d.name}</span>
          </button>
        ))}
        {!saved && <span className="kind on"><RocketPicture parts={draft.build} paint={draft.paint} height={74} /><span>New</span></span>}
        {saved && s.designs.length < mostDesigns && <button type="button" className="kind" onClick={fresh}><b className="plus">+</b><span>New rocket</span></button>}
      </div>
      <div className="workshop">
        <div className="stand">
          <RocketPicture parts={draft.build} paint={draft.paint} height={330} />
          <label className="sr" htmlFor="rocketname">Name</label>
          <input id="rocketname" value={draft.name} maxLength={18} onChange={e => setDraft({ ...draft, name: e.target.value })} />
          <div className="paints" role="group" aria-label="Paint">
            {PAINTS.map((p, i) => (
              <button key={p.name} type="button" aria-label={p.name} title={p.name} aria-pressed={draft.paint === i} className={draft.paint === i ? 'on' : ''} style={{ background: `linear-gradient(135deg, ${p.body} 50%, ${p.stripe} 50%)` }} onClick={() => setDraft({ ...draft, paint: i })} />
            ))}
          </div>
        </div>
        <div className="slots">
          {slots.map(slot => (
            <fieldset key={slot}>
              <legend>{SLOT_NAMES[slot] ?? slot}</legend>
              <div>
                {partsFor(data, s, slot).map(p => (
                  <button key={p.id} type="button" className={draft.build[slot] === p.id ? 'part on' : 'part'} aria-pressed={draft.build[slot] === p.id} onClick={() => setDraft({ ...draft, build: { ...draft.build, [slot]: p.id } })}>
                    <b>{p.name}</b>
                    <small>{facts(p).join(', ')}</small>
                    {record(s, p) && <small className={(s.flown[p.id] ?? 0) === 0 ? 'untried' : ''}>{record(s, p)}</small>}
                  </button>
                ))}
              </div>
              <p className="note">{partsFor(data, s, slot).find(p => p.id === draft.build[slot])?.note}</p>
            </fieldset>
          ))}
        </div>
        <div className="verdict">
          <Stats now={stats} before={changed ? before : undefined} />
          <button type="button" className="btn" disabled={!!problem || !changed} onClick={() => play.act(action)}>{saved ? 'Save changes' : 'Add to the fleet'}</button>
          {problem ? <p className="problem">{problem}</p> : !changed ? <p className="note">Saved. Change a part, the name or the colour.</p> : saved && <button type="button" className="link" onClick={() => setDraft(saved)}>Undo changes</button>}
        </div>
      </div>
    </>
  );
}

function facts(p: RocketPart): string[] {
  const out: string[] = [];
  if (p.tonnes) out.push(p.tonnes > 0 ? `${p.tonnes} t` : `\u2212${-p.tonnes} t`);
  if (p.lift) out.push(`lifts ${Math.round(p.lift * 100)}%`);
  out.push(p.priceMillions ? money(p.priceMillions) : 'free');
  return out;
}

const record = (s: GameState, p: RocketPart) => {
  const n = s.flown[p.id] ?? 0;
  return n === 0 ? 'Never flown' : n >= data.settings.rocket.newPartRisk.length ? '' : `Flown ${n === 1 ? 'once' : `${n} times`}`;
};

function Stats({ now, before }: { now: RocketStats; before?: RocketStats }) {
  const mars = data.worlds[0];
  const lacks = mars.ship.mustHave.filter(x => !now.can.includes(x)).map(x => data.settings.rocket.words[x] ?? x);
  const diff = (a: number, b: number | undefined, say: (n: number) => string, lowIsGood = false) =>
    b !== undefined && a !== b ? <em className={a < b === lowIsGood ? 'up' : 'down'}>{say(Math.round((a - b) * 10) / 10)}</em> : null;
  const plus = (n: number) => (n > 0 ? `+${n}` : `\u2212${-n}`);
  return (
    <dl>
      <div><dt>Carries</dt><dd>{now.carries} t {diff(now.carries, before?.carries, plus)}</dd></div>
      {lacks.length === 0 && <div><dt>As far as {mars.name}</dt><dd>{Math.round(now.carries * mars.ship.carriesTimes)} t{now.seats > 0 && `, ${Math.round(now.seats * mars.ship.seatsTimes)} seats`}</dd></div>}
      <div><dt>Each flight costs</dt><dd>{money(now.price)} {diff(now.price, before?.price, signed, true)}</dd></div>
      <div><dt>Seats</dt><dd>{now.seats || 'None'} {diff(now.seats, before?.seats, plus)}</dd></div>
      <div><dt>Big buildings</dt><dd>{now.can.includes('big') ? 'Yes' : 'No'}</dd></div>
      <div><dt>Lost near Earth</dt><dd>{now.risk} in 100 {diff(now.risk, before?.risk, plus, true)}</dd></div>
      <div><dt>Lost on the way to {mars.name}</dt><dd>{lacks.length ? <span className="problem">Cannot land. Needs {lacks.join(' and ')}.</span> : <>{now.landRisk} in 100 {diff(now.landRisk, before?.landRisk, plus, true)}</>}</dd></div>
      {now.newness > 0 && <div><dt>Because parts are new</dt><dd>{now.newness} of those</dd></div>}
    </dl>
  );
}
