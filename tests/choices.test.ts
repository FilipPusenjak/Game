import { describe, expect, test } from 'vitest';
import { advance, apply, cardOf, checkData, gameData as data, newGame, rulesFor, whyNot, type GameState, type Person } from '../src/sim';
import { hasDrawing } from '../src/ui/scene/Building';
import { hasPicture } from '../src/ui/scene/Picture';
import { calm, change, go, town } from './helpers';

const somebody = (where: string | null): Person => ({ id: 1, name: 'Ada Berg', look: 1, skills: { doctor: 2, mechanic: 2 }, flaw: 'snores', where, flying: false, job: null, since: 1, joined: 1 });
/** A big town with this card on the table. */
function facing(id: string, d = calm): GameState {
  const { who } = data.choices.find(c => c.id === id)!;
  return { ...town(), cash: 900, crew: who ? [somebody(who === 'earth' ? null : who)] : [], card: { id, who: who ? 1 : null }, nextCard: 9999, designs: newGame(d, 'a').designs };
}
const full = { ...calm, choices: data.choices };
const pick = (id: string, option: number, s = facing(id)) => apply(full, s, { do: 'choose', option });

describe('decisions', () => {
  test('every choice on every card can be carried out, and leaves a game that goes on', () => {
    for (const card of data.choices) card.options.forEach((_, option) => {
      for (const luck of ['a', 'b', 'c']) {
        const s = facing(card.id);
        for (const p of s.crew) p.job = null;
        s.luck = luck;
        if (whyNot(full, s, { do: 'choose', option })) continue;
        const after = apply(full, s, { do: 'choose', option });
        expect(after.card).toBeNull();
        const told = after.news[after.news.length - 1];
        expect(told.text.length, `${card.id} ${option}`).toBeGreaterThan(5);
        expect(told.title + told.text).not.toMatch(/[{}]|undefined/);
        for (const [good, store] of Object.entries(after.colonies.mars.stores)) {
          expect(Math.min(store.earth, store.local)).toBeGreaterThanOrEqual(0);
          expect(store.earth + store.local).toBeLessThanOrEqual(Math.max(data.worlds[0].stores[good] ?? 0, Object.values(s.colonies.mars.stores[good]).reduce((a, b) => a + b)) + 1e-6);
        }
        rulesFor(full, after, 'mars');
        go(full, after, 3);
      }
    });
  });
  test('every building has a drawing of its own', () => {
    for (const kind of data.cargo.filter(c => c.type === 'machine')) expect(hasDrawing(kind.id), kind.id).toBe(true);
  });
  test('every card has a picture', () => {
    for (const card of data.choices) expect(card.art === 'person' || hasPicture(card.art), card.art).toBe(true);
  });
  test('a change lasts as long as it says, and then the rules are as before', () => {
    const work = (s: GameState) => rulesFor(full, s, 'mars').settings.work.handsTimes;
    const hands = (s: GameState) => work(s) / work({ ...s, changes: [] });
    const s = pick('dustyPanels', 0);
    expect(hands(s)).toBeCloseTo(0.9);
    expect(hands(go(full, s, 2))).toBeCloseTo(0.9);
    expect(hands(go(full, s, 3))).toBe(1);
    expect(go(full, pick('school', 0), 40).changes.map(x => x.name)).toContain('Swings');
  });
  test('an old decision comes back, and can be put right', () => {
    let s = pick('cave', 0);
    const beds = (x: GameState) => rulesFor(full, x, 'mars').cargo.find(c => c.id === 'habitat')!.beds;
    expect(beds(s)).toBe(14);
    s.coming = [{ month: s.month + 1, card: 'caveFloods', who: null, says: '' }];
    s = advance(full, s);
    expect(s.card?.id).toBe('caveFloods');
    s = apply(full, s, { do: 'choose', option: 1 });
    expect(beds(s)).toBe(12);
  });
  test('money you do not have and people you do not employ close a choice', () => {
    expect(whyNot(full, { ...facing('crack'), cash: 5 }, { do: 'choose', option: 0 })).toMatch(/costs \$28M/);
    expect(whyNot(full, facing('cough'), { do: 'choose', option: 0 })).toMatch(/good doctor/);
    expect(whyNot(full, { ...facing('cough'), crew: [{ ...somebody('mars'), job: 'doctor' }] }, { do: 'choose', option: 0 })).toBeNull();
  });
  test('somebody who takes another job is gone', () => {
    expect(pick('jobOffer', 2).crew).toEqual([]);
    expect(pick('jobOffer', 0).crew).toHaveLength(1);
  });
  test('without an answer the last choice is taken', () => {
    const s = advance(full, facing('village'));
    expect(s.card).toBeNull();
    expect(s.news.map(n => n.text).join()).toMatch(/You did not answer/);
  });
  test('they come every few months, never twice, and never while Mars is alone', () => {
    let s = newGame(data, 'k');
    const seen: string[] = [];
    for (let i = 0; i < 90 && !s.outcome; i++) {
      s = advance(data, { ...s, cash: 500 });
      if (s.card && cardOf(data, s.card.id).often > 0) seen.push(s.card.id);
    }
    expect(seen.length).toBeGreaterThan(6);
    expect(new Set(seen).size).toBe(seen.length);
    let alone = apply(data, town(), { do: 'hold', world: 'mars' });
    alone.nextCard = alone.month;
    for (let i = 0; i < 20 && !alone.outcome; i++) {
      alone = advance(data, alone);
      if (alone.hold) expect(alone.card).toBeNull();
    }
  });
  test('mistakes in the file are found', () => {
    const wrong = change(d => { d.choices[0].options[0].now!.effects![0].change = 'habitat.bads'; d.choices[1].options.reverse(); });
    expect(checkData(wrong).join('\n')).toMatch(/choices\.json/);
  });
});

describe('either-or research', () => {
  test('choosing one answer closes the other for ever', () => {
    let s: GameState = { ...newGame(calm, 'a'), cash: 900 };
    s = apply(calm, s, { do: 'research', tech: 'betterCrops' });
    s = go(calm, s, 36);
    expect(s.tech.done).toContain('betterCrops');
    expect(whyNot(calm, s, { do: 'research', tech: 'hardyCrops' })).toMatch(/better crops instead/);
    expect(whyNot(calm, s, { do: 'research', tech: 'boosters' })).toBeNull();
  });
  test('every question has two answers', () => {
    const forks = data.technology.flatMap(t => t.fork ?? []);
    for (const f of new Set(forks)) expect(forks.filter(x => x === f)).toHaveLength(2);
  });
});
