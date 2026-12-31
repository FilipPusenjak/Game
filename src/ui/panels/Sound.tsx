// The button that turns the sound off, and the settings in the Game menu.
import { useStill } from '../scene/moving';
import { play, type Settings } from '../sound/player';
import { useSettings } from '../useStage';

export function MuteButton() {
  const [{ on }, change] = useSettings();
  const name = on ? 'Turn the sound off' : 'Turn the sound on';
  return (
    <button type="button" className="mute" data-quiet aria-label={name} title={name} onClick={() => change({ on: !on })}>
      <svg width={26} height={26} viewBox="0 0 28 28" aria-hidden="true">
        <path d="M4 11h5l7 -6v18l-7 -6H4z" fill="currentColor" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
        <path d={on ? 'M20 10.500q2.500 3.500 0 7M23 7q5 7 0 14' : 'M20 11l6 6M26 11l-6 6'} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
      </svg>
    </button>
  );
}

const SHOWS: [Settings['shows'], string][] = [['big', 'Every window'], ['first', 'Only the first'], ['never', 'Never']];

export function SoundSettings() {
  const [set, change] = useSettings();
  const still = useStill();
  const level = (id: 'music' | 'sounds', name: string) => (
    <>
      <label htmlFor={`level-${id}`}>{name}</label>
      <input id={`level-${id}`} type="range" min={0} max={10} value={set[id]} onChange={e => { change({ [id]: Number(e.target.value) }); if (id === 'sounds') play('ding'); }} />
    </>
  );
  return (
    <div className="sounds">
      <label className="switch">
        <input type="checkbox" role="switch" checked={set.on} onChange={() => change({ on: !set.on })} />
        <span><b>Sound</b></span>
      </label>
      {set.on && <div className="levels">{level('music', 'Music')}{level('sounds', 'Sounds')}</div>}
      <div>
        <b id="shows">Watch ships leave and land</b>
        {still ? <p className="note">Your computer asks for less movement, so these scenes are not shown.</p> : (
          <div className="howhard" role="group" aria-labelledby="shows">
            {SHOWS.map(([id, name]) => <button key={id} type="button" className={set.shows === id ? 'on' : ''} aria-pressed={set.shows === id} onClick={() => change({ shows: id })}>{name}</button>)}
          </div>
        )}
      </div>
    </div>
  );
}
