// The money: what investors want, how they feel, and what came in and went out last month.
import { expectedCash, goalNow, goalOf, goalWords, investorOffer, marketOpen, mayKeep, monthName, nextWindow, ownsItself, partPrice, payoutOn, theirShare, type GoalTaken } from '../../sim';
import { data } from '../data';
import { After, Do, money, More, Panel, signed } from '../parts';
import type { Play } from '../useGame';

export function Company({ play, close }: { play: Play; close: () => void }) {
  const s = play.game;
  const { confidence, log } = s.investors;
  const { giveMoneyAt, payout } = data.investors;
  const window = nextWindow(data.worlds[0], s.month + 1);
  const taken = payoutOn(data, s);
  const [good, bad] = [s.lastMoney.filter(l => l.amount > 0), s.lastMoney.filter(l => l.amount < 0)];
  const free = ownsItself(data, s);
  const most = Math.max(1, ...s.lastMoney.map(l => Math.abs(l.amount)));
  return (
    <Panel wide title="Company" note={`About ${money(expectedCash(data, s, window))} at the ${data.worlds[0].name} window in ${monthName(data, window)}, if you sign nothing more.`} onClose={close}>
      {s.suggested.length > 0 && (
        <section>
          <h3>Your investors have a wish. Take one, or none.</h3>
          <div className="jobs">
            {s.suggested.map(g => {
              const goal = goalOf(data, g.id);
              return (
                <article key={g.id} className="job">
                  <h4>{goal.name}</h4>
                  <p>{goalWords(goal, g.target, g.from)}, by {monthName(data, g.due)}.</p>
                  <ul className="perks">
                    <li>{money(goal.rewardMillions)} and {goal.up} points of confidence if you do it</li>
                    <li className="bad">{goal.down} points less if you do not</li>
                  </ul>
                  <Do play={play} action={{ do: 'goal', goal: g.id }}>Promise it</Do>
                </article>
              );
            })}
          </div>
        </section>
      )}
      <div className="halves">
        <section>
          {s.goal && <GoalCard play={play} goal={s.goal} />}
          {marketOpen(data, s) && <Shares play={play} />}
          {free ? <h3>How much people trust you</h3> : <h3>Investors</h3>}
          {!free && <Mood confidence={confidence} />}
          <div className="mood">
            <i className="bar tall"><i style={{ width: `${confidence}%` }} className={confidence < giveMoneyAt ? 'low' : ''} /><u style={{ left: `${giveMoneyAt}%` }} /></i>
            <p><b>{confidence}</b> out of 100.{free ? '' : ` Below ${giveMoneyAt} they give no money.`}</p>
          </div>
          {log.length > 0 && <ul className="log">{log.slice(-4).reverse().map((l, i) => <li key={i} className={l.points > 0 ? 'up' : 'down'}><b>{l.points > 0 ? '+' : '\u2212'}{Math.abs(l.points)}</b> {l.why}</li>)}</ul>}
          {!free && <><Do play={play} action={{ do: 'askInvestors' }}>Ask them for {money(investorOffer(data, s))}</Do>
          <p className="note">Asking costs {data.investors.askingCosts} points.{taken > 0 ? ` In January they take ${money(taken)} that you do not use.` : ''}</p>
          <More label="When do they take money?"><p>After your first {payout.firstYearsFree} years, they take {payout.sharePercent === 100 ? 'all' : `${payout.sharePercent}% of the`} cash above {money(mayKeep(data, s))} every January. {mayKeepMore(data.worlds[0].name)}</p></More></>}
        </section>
        <section>
          <h3>Last month</h3>
          {s.lastMoney.length === 0 ? <p className="note">Nothing yet.</p> : (
            <ul className="flows">
              {[...good, ...bad].map(l => <li key={l.label + l.kind} className={l.amount < 0 ? 'out' : ''}><span>{l.label}</span><b>{signed(l.amount)}</b><i style={{ width: `${(100 * Math.abs(l.amount)) / most}%` }} /></li>)}
            </ul>
          )}
        </section>
      </div>
    </Panel>
  );
}

/** The company in parts: those that are yours, and those that still belong to investors. */
function Shares({ play }: { play: Play }) {
  const s = play.game;
  const { shares, cheers } = data.investors.buyOut;
  const { bought } = s.investors;
  const left = Math.round(100 * theirShare(data, s));
  const next = Math.round((100 * (shares - bought - 1)) / shares);
  return (
    <div className={`promise shares ${bought === shares ? 'mine' : ''}`}>
      <h3>{bought === shares ? 'The company is yours' : `You own ${bought} of ${shares} parts`}</h3>
      <div className="parts" role="img" aria-label={`${bought} of ${shares} parts are yours`}>{Array.from({ length: shares }, (_, i) => <i key={i} className={i < bought ? 'yours' : ''}>{i < bought ? '\u2713' : ''}</i>)}</div>
      {bought === shares ? <p>Nobody takes your cash in January, and nobody asks for anything. Nobody helps you out either.</p> : (
        <>
          <p>{bought + 1 === shares ? `The last part. After it nobody takes your cash in January, and people everywhere are ${cheers} points happier.` : `After it investors take ${next}% of your unused cash instead of ${left}%. They also give less when you ask.`}</p>
          <Do play={play} action={{ do: 'buyPart' }}>Buy one part for {money(partPrice(data, s))}</Do>
          <After play={play} action={{ do: 'buyPart' }} />
          <small>It gets dearer every year, and with everybody who lives away from Earth.</small>
        </>
      )}
    </div>
  );
}

const mayKeepMore = (home: string) => {
  const { cashAboveMillions, ifNobodyLivesThereMillions, moreForEachPersonMillions, mostPeople } = data.investors.payout;
  return `While nobody lives on ${home}, you may keep only ${money(ifNobodyLivesThereMillions)}. After that it is ${money(cashAboveMillions)}, and ${money(moreForEachPersonMillions)} more for each person there, up to ${mostPeople} people. So the most is ${money(cashAboveMillions + moreForEachPersonMillions * mostPeople)}.`;
};

function GoalCard({ play, goal: g }: { play: Play; goal: GoalTaken }) {
  const goal = goalOf(data, g.id);
  const now = goalNow(data, play.game, goal);
  const limit = goal.atMost !== undefined || goal.atMostMore !== undefined;
  const words = goal.measure === 'losses' ? 'So far so good.' : goal.measure === 'fromEarth' ? `It is ${now}% now.` : `${Math.max(0, now - (goal.measure === 'jobs' ? g.from : 0))} of ${g.target - (goal.measure === 'jobs' ? g.from : 0)}.`;
  const share = limit ? (now <= g.target ? 100 : (100 * (100 - now)) / (100 - g.target)) : (100 * (now - (goal.measure === 'jobs' ? g.from : 0))) / (g.target - (goal.measure === 'jobs' ? g.from : 0));
  return (
    <div className="promise">
      <h3>Your promise: {goal.name.toLowerCase()}</h3>
      <p>{goalWords(goal, g.target, g.from)}, by {monthName(data, g.due)}. {words}</p>
      {goal.measure !== 'losses' && <span className="bar tall" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, share))}%` }} /></span>}
      <small>{money(goal.rewardMillions)} and {goal.up} points if you do it. {goal.down} points less if you do not.</small>
    </div>
  );
}

/** Three investors at a table. Their faces say how much they trust you. */
function Mood({ confidence }: { confidence: number }) {
  const smile = (confidence - 50) / 9;
  const people = [['#e9b88c', '#3a2230', '#46506e'], ['#9a6240', '#c9c3bd', '#a3265f'], ['#f6d3b3', '#a4582b', '#1f8a9c']];
  return (
    <svg className="icon table" viewBox="0 0 300 96" role="img" aria-label={confidence >= 65 ? 'They look happy' : confidence >= 50 ? 'They look calm' : confidence >= 25 ? 'They look worried' : 'They look angry'}>
      <rect width={300} height={96} rx={16} fill="#f7d9bd" />
      {people.map(([skin, hair, shirt], i) => (
        <g key={hair} transform={`translate(${62 + i * 88} 0)`}>
          <path d="M-32 96q2 -28 32 -28t32 28z" fill={shirt} />
          <circle cx={0} cy={44} r={23} fill={skin} />
          <path d={['M-24 42q-2 -26 24 -26t24 26q-10 -14 -24 -13t-24 13z', 'M-25 50q-6 -36 25 -36t25 36q-4 -20 -25 -22t-25 22z', 'M-23 38q4 -22 23 -22t23 22q-20 -9 -46 0z'][i]} fill={hair} />
          <circle cx={-8} cy={44} r={2.8} fill="#3a2230" /><circle cx={8} cy={44} r={2.8} fill="#3a2230" />
          {confidence < 50 && <path d={confidence < 25 ? 'M-13 36l8 3M13 36l-8 3' : 'M-13 38l8 -4M13 38l-8 -4'} stroke="#3a2230" strokeWidth={2.4} strokeLinecap="round" />}
          <path d={`M-8 ${55 - smile / 2}q8 ${smile * 1.6} 16 0`} fill="none" stroke="#3a2230" strokeWidth={2.6} strokeLinecap="round" />
        </g>
      ))}
      <rect y={84} width={300} height={12} fill="#a8623c" />
    </svg>
  );
}
