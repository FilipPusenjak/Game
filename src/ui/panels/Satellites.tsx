// The satellite bench: choose what it does, how it gets power and how high it flies.
import { useState } from 'react';
import { rocketStats, satelliteEarnings, satellitePartsFor, satelliteStats, shortMonth, working, type GameState, type SatellitePart } from '../../sim';
import { data } from '../data';
import { After, Do, money } from '../parts';
import { RocketPicture } from '../scene/Rocket';
import { SatellitePicture } from '../scene/Satellite';
import type { Play } from '../useGame';

const { slots } = data.settings.satellites;
const SLOT_NAMES: Record<string, string> = { job: 'What it does', power: 'Power', orbit: 'How high it flies' };

/** What one more satellite like this would really earn, next to those already working. */
function extra(s: GameState, build: Record<string, string>): number {
  const sum = (list: Iterable<number>) => [...list].reduce((n, x) => n + x, 0);
  const all = working(s);
  return sum(satelliteEarnings(data, [...all, { id: 0, build, worksFrom: 0, endsMonth: 0 }]).values()) - sum(satelliteEarnings(data, all).values());
}

export function Satellites({ play }: { play: Play }) {
  const s = play.game;
  const [build, setBuild] = useState<Record<string, string>>(() => Object.fromEntries(slots.map((x, i) => [x, satellitePartsFor(data, s, x)[i === 1 ? 1 : 0].id])));
  const [chosen, setChosen] = useState<number | null>(null);
  const stats = satelliteStats(data, build);
  const rockets = s.designs.map(d => ({ d, rocket: rocketStats(data, s, d.build) }));
  const able = rockets.filter(r => r.rocket.carries >= stats.tonnes).sort((a, b) => a.rocket.price - b.rocket.price);
  const pick = rockets.find(r => r.d.id === chosen) ?? able[0] ?? rockets[0];
  const total = stats.price + pick.rocket.price;
  const earns = extra(s, build);
  const each = satelliteEarnings(data, working(s));
  return (
    <div className="workshop">
      <SatellitePicture build={build} />
      <div className="slots">
        {slots.map(slot => (
          <fieldset key={slot}>
            <legend>{SLOT_NAMES[slot] ?? slot}</legend>
            <div>
              {satellitePartsFor(data, s, slot).map(p => (
                <button key={p.id} type="button" className={build[slot] === p.id ? 'part on' : 'part'} aria-pressed={build[slot] === p.id} onClick={() => setBuild({ ...build, [slot]: p.id })}>
                  <b>{p.name}</b>
                  <span>{p.note}</span>
                  <small>{facts(p).join(', ')}</small>
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        <h3>In the sky</h3>
        {s.satellites.length === 0 ? <p className="note">None of yours yet.</p> : (
          <ul className="sky">
            {s.satellites.map(b => {
              const { job } = satelliteStats(data, b.build);
              const n = each.get(b.id) ?? 0;
              return <li key={b.id}><b>{job.name}</b> <small>{n > 0 ? `${money(n)} a month, ` : ''}until {shortMonth(data, b.endsMonth)}</small></li>;
            })}
          </ul>
        )}
      </div>
      <div className="verdict">
        <dl>
          <div><dt>The rocket must carry</dt><dd>{stats.tonnes} t</dd></div>
          <div><dt>It earns</dt><dd>{earns > 0 ? `${money(earns)} a month` : 'Nothing'}</dd></div>
          <div><dt>It works for</dt><dd>{stats.lasts} months</dd></div>
          {earns > 0 && <div><dt>Over its whole life, after costs</dt><dd>{money(earns * stats.lasts - total)}</dd></div>}
        </dl>
        <div className="pick" role="group" aria-label="Rocket">
          {rockets.map(({ d, rocket }) => (
            <button key={d.id} type="button" className={`${d.id === pick.d.id ? 'on' : ''} ${rocket.carries < stats.tonnes ? 'unfit' : ''}`} aria-pressed={d.id === pick.d.id} onClick={() => setChosen(d.id)}>
              <RocketPicture parts={d.build} paint={d.paint} height={48} />
              <span>{d.name}</span>
            </button>
          ))}
        </div>
        <p className="note">{money(stats.price)} for the satellite and {money(pick.rocket.price)} for {pick.d.name}. It takes a pad for {data.settings.satellites.buildMonths} months, and {pick.rocket.risk} in 100 are lost.</p>
        <Do play={play} action={{ do: 'satellite', build, design: pick.d.id }}>Build it for {money(total)}</Do>
        <After play={play} action={{ do: 'satellite', build, design: pick.d.id }} />
      </div>
    </div>
  );
}

function facts(p: SatellitePart): string[] {
  const out: string[] = [];
  const percent = (x: number) => `${Math.round(x * 100)}%`;
  if (p.tonnes) out.push(`${p.tonnes} t`);
  if (p.earnsMillions) out.push(`earns ${money(p.earnsMillions)}`);
  if (p.thinks) out.push(`${p.thinks} science a month`);
  if (p.earnsTimes) out.push(`earns ${percent(p.earnsTimes)}`);
  if (p.weightTimes && p.weightTimes !== 1) out.push(`weighs ${percent(p.weightTimes)}`);
  if (p.priceMillions) out.push(money(p.priceMillions));
  return out;
}
