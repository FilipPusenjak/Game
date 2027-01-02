// Jun's simulator: at the radio mast one may land again, against oneself. As often as one likes.
import type { Line } from '../../flow';
import { Film } from '../../modes/mode';
import type { Play } from '../../play';
import { smooth } from '../../rules/noise';
import { middle, yards } from '../../rules/town';
import { SimDesk } from '../../scene/simDesk';
import { V } from '../../world';
import { bed, houseOf } from '../home';
import { simulator, type SimWords } from '../landings';
import { until } from '../tidy';
import { words, lines } from '../words';
import type { Wish } from './index';

interface Desk { x: number; z: number; /** from the desk to where the eye is */ turn: number }
/** From the desk: so far to the right, and so far to the front. */
const beside = (d: Desk, right: number, front: number) => ({ x: d.x + Math.cos(d.turn) * right + Math.sin(d.turn) * front, z: d.z - Math.sin(d.turn) * right + Math.cos(d.turn) * front });
/** As near to the mast as there is room, with the mast behind it. Without a mast it stands beside the ship. Every town is another one, so it looks for a place where nothing stands in the picture. */
function desk(p: Play): Desk {
  const w = p.world;
  const mast = houseOf(p.game!, 'radioMast');
  const mid = mast ? middle(mast) : bed(p);
  const walls = w.walls().filter(o => Math.hypot(o.x - mid.x, o.z - mid.z) < 45);
  // Under the roof of a yard there is washing, and children.
  const roofs = yards(p.game!.town).map(middle);
  let best: Desk = { ...mid, turn: 0 };
  let least = Infinity;
  for (let far = 4; far <= 20; far += 2) for (let k = 0; k < 8; k++) {
    const turn = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 4);
    const d = { x: mid.x + Math.sin(turn) * far, z: mid.z + Math.cos(turn) * far, turn };
    const y = w.land.at(d.x, d.z);
    let cost = far + k * 0.4;
    for (let front = -1; front <= 8; front += 0.75) for (let right = -2.6; right <= 2.6; right += 0.65) {
      const q = beside(d, right, front);
      const ground = w.land.at(q.x, q.z);
      cost += Math.max(0, Math.abs(ground - y) - 0.25) * 2;
      if (roofs.some(o => Math.max(Math.abs(q.x - o.x), Math.abs(q.z - o.z)) < 6.2)) cost += 4;
      for (const o of walls) if (Math.hypot(q.x - o.x, q.z - o.z) < o.r && (o.top?.(q.x, q.z) ?? o.high) > 0.3) cost += 4;
    }
    if (cost < least) { least = cost; best = d; }
  }
  return best;
}

export const wish: Wish = {
  again: true,
  *go(p) {
    const w = p.world;
    const told = words.wishes.simulator;
    const one = (x: unknown): Line | undefined => (x as Line[] | undefined)?.[0];
    const end = told.end as Record<string, Line[]>;
    const says = { ...told, goal: told.goals.fly, end: { better: one(end.better), worse: one(end.worse), first: one(end.first) } } as unknown as SimWords;
    const jun = w.person('jun');
    const at = desk(p);
    const on = (right: number, front: number) => beside(at, right, front);
    const y = w.land.at(at.x, at.z) + 0.2;
    const hour = w.stage.hour;
    const was = { x: jun.x, z: jun.z, turn: jun.turn, free: jun.free };
    let away = () => {};
    // Whoever stands in the picture is asked to stand somewhere else for a moment.
    const near = [...w.people.values()].filter(s => s !== jun && s.model.visible && Math.hypot(s.x - on(0, 3).x, s.z - on(0, 3).z) < 8);
    near.forEach(s => s.hide());
    const back = until(() => near.forEach(s => { s.model.visible = true; }));
    const sitDown = () => {
      const d = new SimDesk();
      d.group.position.set(at.x, y, at.z);
      d.group.rotation.y = at.turn + 0.12;
      w.scene.add(d.group);
      const stops = w.also((_, time) => d.move(time));
      away = until(() => { stops(); d.remove(); });
      const [me, she, aim] = [on(1.3, 1.3), on(-1.35, 1.35), on(-0.1, 0)];
      w.standUp(me.x, me.z, at.turn + Math.PI - 0.25);
      w.pilot.do('hold', 999);
      jun.sit(she.x, she.z, at.turn + 2.3, 0.72);
      jun.free = false;
      jun.holds = null;
      p.enter(new Film(p, (shot, t) => {
        const k = smooth(0, 7, t);
        const q = on(1 - k * 0.7, 6.1 - k * 0.6);
        shot.eye = V(q.x, y + 2.3, q.z);
        shot.aim = V(aim.x, y + 1.75, aim.z);
        shot.speed = 30;
        shot.wide = 40;
        shot.model = 1;
        shot.shadows = 30;
      }));
    };
    yield* p.cut(sitDown);
    yield 0.9;
    yield* p.say(told.sit as Line[]);
    w.pilot.visible = false;
    const stars = yield* simulator(p, says);
    const all = Object.values(stars).reduce((a, b) => a + b, 0);
    yield* p.cut(() => {
      away();
      w.hour(hour);
      w.ship.visible = !houseOf(p.game!, 'shipHouse');
      sitDown();
      jun.do('wave', 2);
    });
    yield 0.6;
    yield* p.say(lines(p, (all >= 9 ? told.stars : told.done) as Line[]));
    yield* p.cut(() => {
      away();
      back();
      jun.put(was.x, was.z, was.turn);
      jun.free = was.free;
      w.standUp(on(0.9, 2.6).x, on(0.9, 2.6).z, at.turn);
    });
    return true;
  },
};
