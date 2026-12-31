// Special missions: somebody needs help, once, and there is not much time. The player chooses a rocket, a way of
// doing it and perhaps somebody with a name to lead it. What happens up there is a card in choices.json.
import { cardOf, carry, choose } from './choices';
import { met } from './conditions';
import { board, comeHome, lose, whyNotBoard } from './crew';
import { happens, roll, wholeNumber } from './luck';
import { cents, moveMoney } from './money';
import { checkFit } from './missions';
import { tell } from './news';
import { freePads } from './pads';
import { countFlight, designOf, rocketStats } from './rockets';
import type { GameData, GameState, Pad, SpecialMission, SpecialWay } from './types';

export const specialOf = (data: GameData, id: string): SpecialMission => {
  const kind = data.specials.list.find(x => x.id === id);
  if (!kind) throw new Error(`There is no special mission called "${id}".`);
  return kind;
};
const wayOf = (kind: SpecialMission, id: string) => kind.ways.find(w => w.id === id);

/** How many times in a hundred the rocket is lost. */
export const specialRisk = (data: GameData, s: GameState, way: SpecialWay, build: Record<string, string>): number => cents(Math.max(0, rocketStats(data, s, build).risk + (way.risk ?? 0)));
/** What the way and a leader add to the chances up there. */
export const specialHelp = (data: GameData, way: SpecialWay, who: number | null): number => (way.helps ?? 0) + (who === null ? 0 : data.specials.leaderHelps);

export function whyNotSpecial(data: GameData, s: GameState, wayId: string | null, designId: number, who: number | null): string | null {
  if (!s.special) return 'Nobody needs help now.';
  if (wayId === null) return null;
  const kind = specialOf(data, s.special.id);
  if (!wayOf(kind, wayId)) return 'There is no such way of doing it.';
  if (freePads(s).length === 0) return 'Every launch pad is busy.';
  const design = designOf(s, designId);
  if (!design) return 'That rocket does not exist.';
  const stats = rocketStats(data, s, design.build);
  const lacks = checkFit(data, s, kind, design.build, stats).filter(x => !x.ok);
  if (lacks.length) return `${design.name} does not fit. It needs: ${lacks.map(x => x.words).join(', ')}.`;
  if (who !== null) {
    if (stats.seats === 0) return `${design.name} has no seats, so nobody can lead it.`;
    const problem = whyNotBoard(data, s, [who], 1);
    if (problem) return problem;
  }
  return s.cash + kind.payMillions < stats.price ? `The rocket costs $${stats.price}M. You would have $${Math.floor(Math.max(0, s.cash + kind.payMillions))}M.` : null;
}

export function startSpecial(data: GameData, s: GameState, wayId: string | null, designId: number, who: number | null): void {
  const kind = specialOf(data, s.special!.id);
  s.special = null;
  if (wayId === null) return missed(data, s, kind);
  const way = wayOf(kind, wayId)!;
  const { name, paint, build } = designOf(s, designId)!;
  if (kind.payMillions) moveMoney(s, 'Special missions', kind.payMillions, 'income');
  moveMoney(s, 'Special missions', -rocketStats(data, s, build).price, 'cost');
  if (who !== null) board(s, [who]);
  freePads(s)[0].job = { kind: 'special', special: kind.id, way: way.id, who, rocket: { name, paint, build }, risk: specialRisk(data, s, way, build), signed: s.month, endsMonth: s.month + way.months };
}

function missed(data: GameData, s: GameState, kind: SpecialMission): void {
  carry(data, s, kind.missed, `missed${kind.id}`, null, undefined, kind.name);
  tell(s, 'bad', kind.name, kind.missed.says, !!kind.missed.dead);
}

/** The rocket has left: it gets there and a card asks what to do, or it is lost. */
export function finishSpecial(data: GameData, s: GameState, pad: Pad): void {
  const { job } = pad;
  if (job?.kind !== 'special') return;
  const kind = specialOf(data, job.special);
  countFlight(data, s, job.rocket.build);
  if (happens(job.risk, s.luck, 'specialFails', s.month, kind.id)) {
    s.tally.rocketsLost += 1;
    carry(data, s, kind.lost, `lost${kind.id}`, null, undefined, kind.name);
    tell(s, 'bad', `${job.rocket.name} was lost`, kind.lost.says, true);
    if (job.who !== null) lose(data, s, [job.who], `${job.rocket.name} was lost on a special mission.`);
    return;
  }
  if (job.who !== null) comeHome(data, s, job.who);
  const help = specialHelp(data, wayOf(kind, job.way)!, job.who);
  if (s.hold) {
    // Nothing asks for a decision during the months alone, so they do what is always possible.
    s.card = { id: kind.card, who: null, help };
    choose(data, s, cardOf(data, kind.card).options.length - 1);
  } else s.coming = [{ month: s.month, card: kind.card, who: job.who, says: '', help }, ...s.coming];
}

/** At the start of a month: somebody who waited too long is told no, and now and then somebody new needs help. */
export function specialsMonth(data: GameData, s: GameState): void {
  const { gapLow, gapHigh, list } = data.specials;
  if (s.hold) {
    s.special = null;
    return;
  }
  if (s.special && s.special.until < s.month) {
    const kind = specialOf(data, s.special.id);
    s.special = null;
    missed(data, s, kind);
  }
  if (s.special || s.month < s.nextSpecial || s.pads.some(p => p.job?.kind === 'special')) return;
  s.nextSpecial = s.month + wholeNumber(gapLow, gapHigh, s.luck, 'specialGap', s.month, 'gap');
  const open = list.filter(x => !s.specialsSeen.includes(x.id) && met(s, x.needs));
  if (open.length === 0) return;
  let left = roll(s.luck, 'special', s.month, 'pick') * open.reduce((n, x) => n + x.often, 0);
  const kind = open.find(x => (left -= x.often) < 0) ?? open[open.length - 1];
  s.special = { id: kind.id, until: s.month + kind.openMonths - 1 };
  s.specialsSeen = [...s.specialsSeen, kind.id];
  // Two stories at the same time are one too many.
  s.nextCard = Math.max(s.nextCard, s.month + 4);
  tell(s, 'plain', kind.name, kind.text, true);
}
