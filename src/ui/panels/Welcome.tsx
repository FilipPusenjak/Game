// The first card of a new game: how hard it should be, the goal, and what to do first.
import { monthName } from '../../sim';
import { data } from '../data';
import { Picture } from '../scene/Picture';
import type { Play } from '../useGame';

export function Welcome({ play, close }: { play: Play; close: () => void }) {
  const home = data.worlds[0];
  const { aliveToWin } = home.independence!;
  const { level, luck } = play.game;
  const steps: [string, string][] = [
    ['Crew', 'Hire one of three people. Everybody is great at something.'],
    ['Missions', 'Fly things for customers. That is where your money comes from.'],
    ['Workshop', 'Draw a cheaper rocket, and keep more of what they pay.'],
    ['Load', `Send people and buildings when the ${home.name} window opens. The first one is in ${monthName(data, home.windows.firstMonth)}.`],
  ];
  return (
    <section className="card decision" role="dialog" aria-label="A second home">
      <div className="scenery"><Picture art="won" /></div>
      <h2>A second home</h2>
      <p className="story">
        Build a town on {home.name} that can live without Earth. One day you will hold every ship back for {home.windows.everyMonths} months. If {aliveToWin} people are alive after that, you have done it, and the rest of {home.name} is yours to settle.
      </p>
      <p className="note">The game is lost if the money runs out, or if everybody on {home.name} dies.</p>
      <div className="howhard" role="group" aria-label="How hard should it be?">
        {data.levels.map(l => (
          <button key={l.id} type="button" className={l.id === level ? 'on' : ''} aria-pressed={l.id === level} onClick={() => play.restart(luck, l.id)}>{l.name}</button>
        ))}
      </div>
      <p className="note" role="status">{data.levels.find(l => l.id === level)!.note}</p>
      <ul className="steps">{steps.map(([name, words]) => <li key={name}><b>{name}</b><span>{words}</span></li>)}</ul>
      <div className="row stay"><button type="button" className="btn big" autoFocus onClick={close}>Start</button></div>
    </section>
  );
}
