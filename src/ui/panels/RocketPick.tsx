// What a job asks of a rocket, and the row of rockets to choose from. Single jobs, long contracts and special missions share it.
import { checkFit, type Design, type Fit } from '../../sim';
import { data } from '../data';
import { RocketPicture } from '../scene/Rocket';
import type { Play } from '../useGame';

const ICONS: Record<string, string> = {
  phoneSatellites: 'M11 11h8v8h-8zM2 12h7v6H2zM21 12h7v6h-7zM15 19v6M10 25h10',
  studentSatellites: 'M4 6h8v8H4zM17 4h8v8h-8zM8 18h8v8H8zM21 17h6v6h-6z',
  stationSupplies: 'M4 9l11 -5 11 5v12l-11 5 -11 -5zM4 9l11 5 11 -5M15 14v12',
  stationRoom: 'M5 9h20v12H5zM2 12v6M28 12v6M11 9v12M19 9v12',
  moonTourists: 'M20 4a11 11 0 1 0 6 16A9 9 0 0 1 20 4z',
  spaceTelescope: 'M3 17l17 -9 4 8 -17 9zM20 8l5 -2 3 7 -4 3M12 21l-3 7M14 20l5 8',
  moonLander: 'M9 8h12v9H9zM15 8V3M9 17l-5 9M21 17l5 9M2 26h5M23 26h5M12 21h6',
  governmentAstronauts: 'M15 4a9 9 0 1 0 .01 0M9 12h12v5a6 3 0 0 1 -12 0zM8 22l-3 6M22 22l3 6',
  spaceJunk: 'M6 9h18l-2 18H8zM3 9h24M12 9V5h6v4M12 14v8M18 14v8',
  secretBox: 'M5 12h20v14H5zM10 12V9a5 5 0 0 1 10 0v3M15 17v4',
  rushJob: 'M17 2L6 17h8l-2 11 12 -16h-9z',
  sunProbe: 'M15 9a6 6 0 1 0 .01 0M15 2v3M15 25v3M2 15h3M25 15h3M6 6l2 2M22 22l2 2M24 6l-2 2M8 22l-2 2',
  spaceMedicine: 'M12 4h6v6h6v8h-6v6h-6v-6H6v-8h6z',
  hotelGuests: 'M4 7v17M4 19h22v5M26 19a7 5 0 0 0 -7 -5h-7v5M8 12a2 2 0 1 0 .01 0',
  beltDrill: 'M10 3h10v9H10zM10 12h10l-2 5h-6zM12 17h6l-1 5h-4zM13 22h4l-2 6z',
  filmCrew: 'M3 9h16v13H3zM19 14l8 -5v13l-8 -5M8 5a2 2 0 1 0 .01 0M14 5a2 2 0 1 0 .01 0',
};
const plain = 'M15 4a11 11 0 1 0 .01 0';

export const JobIcon = ({ id }: { id: string }) => <svg width={44} height={44} viewBox="0 0 30 30" aria-hidden="true"><path d={ICONS[id] ?? plain} fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinejoin="round" strokeLinecap="round" /></svg>;

/** Everything the job needs, and in red what this rocket lacks. */
export function Asks({ play, kind, design }: { play: Play; kind: { fit: Fit }; design: Design }) {
  return (
    <ul className="asks" aria-label={`What the job needs, compared with ${design.name}`}>
      {checkFit(data, play.game, kind, design.build).map(c => <li key={c.words} className={c.ok ? '' : 'no'}>{c.words}</li>)}
    </ul>
  );
}

export function RocketPick({ play, kind, chosen, choose }: { play: Play; kind: { fit: Fit }; chosen: number; choose: (id: number) => void }) {
  return (
    <div className="pick" role="group" aria-label="Rocket">
      {play.game.designs.map(d => {
        const fine = checkFit(data, play.game, kind, d.build).every(c => c.ok);
        return (
          <button key={d.id} type="button" className={`${d.id === chosen ? 'on' : ''} ${fine ? '' : 'unfit'}`} aria-pressed={d.id === chosen} title={fine ? d.name : `${d.name} does not fit`} onClick={() => choose(d.id)}>
            <RocketPicture parts={d.build} paint={d.paint} height={48} />
            <span>{d.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** There is no rocket for it yet. */
export const DrawOne = ({ draw }: { draw: () => void }) => <span className="do"><button type="button" className="btn quiet" onClick={draw}>Draw a rocket for it</button><small>None of your rockets can do this.</small></span>;
