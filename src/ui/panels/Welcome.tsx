// The first card of a new game: the goal, and what to do first.
import { gameData as data, monthName } from '../../sim';
import { Picture } from '../scene/Picture';

export function Welcome({ close }: { close: () => void }) {
  const home = data.worlds[0];
  const { aliveToWin } = home.independence!;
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
        Build a town on {home.name} that can live without Earth. One day you will hold every ship back for {home.windows.everyMonths} months. If {aliveToWin} people are alive after that, you win.
      </p>
      <p className="note">You lose if the money runs out, or if everybody on {home.name} dies.</p>
      <ul className="steps">{steps.map(([name, words]) => <li key={name}><b>{name}</b><span>{words}</span></li>)}</ul>
      <button type="button" className="btn big" autoFocus onClick={close}>Start</button>
    </section>
  );
}
