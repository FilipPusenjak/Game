// The words of the Mars chapter: everybody who speaks is known, nobody talks too long, nothing is missing, and nobody says the same thing twice.
import { describe, expect, it } from 'vitest';
import chapter from '../src/game3d/data/chapter.json';
import mars from '../src/game3d/data/mars.json';
import people from '../src/game3d/data/people.json';
import story from '../src/game3d/data/story.json';

type Line = [who: string, text: string];
type Tree = { [key: string]: unknown };
const crew = Object.keys(mars.crew);
const newcomers = Object.keys(people.speakers);
const known = new Set([...crew, ...newcomers]);
const isLine = (x: unknown): x is Line => Array.isArray(x) && x.length === 2 && x.every(y => typeof y === 'string');

/** Every line in a piece of the data, with the place where it stands. What lies in `skip` is no line but a list of words. */
function linesIn(x: unknown, at: string, skip: string[] = []): [at: string, line: Line][] {
  if (isLine(x)) return [[at, x]];
  if (Array.isArray(x)) return x.flatMap((y, i) => linesIn(y, `${at}.${i}`, skip));
  if (x && typeof x === 'object') return Object.entries(x).flatMap(([k, y]) => skip.includes(k) ? [] : linesIn(y, `${at}.${k}`, skip));
  return [];
}
const chats: [string, Line][] = [chapter.chat, chapter.chatIf].flatMap(all => Object.entries(all as Record<string, Record<string, string[]>>)
  .flatMap(([who, by]) => Object.entries(by).flatMap(([k, texts]) => texts.map((t, i): [string, Line] => [`chat.${who}.${k}.${i}`, [who, t]]))));
const said = [...linesIn(chapter, 'chapter', ['chat', 'chatIf', 'texts', 'spoken', 'homes', 'members']), ...linesIn(people, 'people', ['members']), ...chats];

/** Is there something to say at this place of a day? Used with a list of everything that the plan needs. */
const filled = (x: unknown) => (Array.isArray(x) && x.length > 0) || (typeof x === 'string' && x.length > 0);
function missing(from: unknown, name: string, keys: string): string[] {
  return keys.split(' ').filter(k => !filled((from as Tree | undefined)?.[k])).map(k => `${name}: ${k}`);
}

// What the plan needs, day by day: what is called over the radio, and the scenes.
const NEEDS: Record<number, { during?: string; scenes?: string; after?: string; supper?: string; night?: string }> = {
  0: { supper: 'all friend battery warm' },
  1: { during: 'see hooked ropeTight loadOvertakes bump ropeOff stuck home', scenes: 'legs orange bench tom back canteen', after: 'all friend battery warm' },
  2: { during: 'see hooked hole out loadOvertakes home', scenes: 'olga ring', after: 'all' },
  3: { during: 'into first outside front every end', scenes: 'blue', after: 'all many few' },
  4: { during: 'breath jump high late breathIn fall chimney warmWater', scenes: 'enter hall table sat jar out warm', after: 'all' },
  5: { during: 'tooHeavy piano pianoDown hens present wind windows nearly', scenes: 'ramp sami homes keptPresent', after: '1 2 3' },
  6: { during: 'near jet first second blown slow', after: 'all', night: 'all present kept' },
  7: { during: 'follows tooFar caught first last nearWashing washing', after: 'all clean blown', supper: 'clean blown' },
  8: { during: 'start salt bump ahead behind spin last', after: 'all won lost', supper: 'all won lost' },
  9: { scenes: 'news now told gone bench', supper: 'now later' },
  10: { during: 'high low wave down club bees nurses engineers', scenes: 'homes window late children seat there list sign named house chair' },
  11: { during: 'beds air food power done' },
  12: { during: 'letGo gone answer', scenes: 'rings silence deal' },
  13: { during: 'quiet climb cold first second third blown sky landed', after: 'all' },
  14: {
    during: 'round1 round2 round3 blankets notThat greenhouse mast kiln done out gust half lost turn',
    scenes: 'soup nobodyCounts where rope one two door flicker empty offered walkOut broom slow window plug voice name named pepper asleep',
  },
  15: { during: 'first half allOut', scenes: 'green suitcase stones' },
  16: { during: 'dark rosa uma ben ada tom noor jun olga many gap gapAnswer wind fast faces', scenes: 'call one seat hatch broom kneel wake awake bowl allIn', after: '1 2 3' },
};

describe('the words of the Mars chapter', () => {
  it('only known people speak, and the pilot never does', () => {
    expect(said.filter(([, [who]]) => !known.has(who))).toEqual([]);
    expect(known.has('pilot')).toBe(false);
    expect(crew.filter(c => newcomers.includes(c))).toEqual([]);
    for (const [, [who, text]] of said) expect(text.trim().length, who).toBeGreaterThan(0);
  });

  it('nobody talks longer than 130 letters, even in a town with a long name', () => {
    const full = (t: string) => t.replaceAll('{town}', 'New Much Wenlock').replaceAll('{child}', 'Bartholomew');
    expect(said.filter(([, [, text]]) => full(text).length > 130)).toEqual([]);
  });

  it('there are at most three lines in a row before the player does something again', () => {
    const lists = (x: unknown, at: string): string[] => {
      if (isLine(x)) return [];
      if (Array.isArray(x) && x.length && x.every(isLine)) return x.length > 3 ? [at] : [];
      return x && typeof x === 'object' ? Object.entries(x).flatMap(([k, y]) => lists(y, `${at}.${k}`)) : [];
    };
    for (const part of [chapter.days, chapter.wishes, chapter.evenings, chapter.afterwards, chapter.calls, people.households]) expect(lists(part, '')).toEqual([]);
  });

  it('no day lacks a word that the plan needs', () => {
    expect(chapter.days).toHaveLength(17);
    expect(chapter.days.map(d => d.month)).toEqual([0, 5, 10, 15, 20, 26, 31, 36, 41, 46, 52, 65, 78, 83, 90, 97, 104]);
    const gaps = chapter.days.flatMap((d, i) => {
      const need = NEEDS[i];
      const none = Object.values(d.goals).some(g => !g) || !Object.keys(d.goals).length ? [`day ${i}: goals`] : [];
      if (i && !d.morning.length) none.push(`day ${i}: morning`);
      if (!filled((d.count as Tree)[i === 16 ? 'homes' : 'all'])) none.push(`day ${i}: count`);
      // Day 14 ends with the count, and day 16 with the last page.
      if (i && i !== 14 && i !== 16 && !filled(d.night.all)) none.push(`day ${i}: night`);
      return [...none, ...(['during', 'scenes', 'after', 'supper', 'night'] as const).flatMap(part => need[part] ? missing(d[part], `day ${i} ${part}`, need[part]) : [])];
    });
    expect(gaps).toEqual([]);
    expect(missing(chapter.days[14].spare, 'spare', 'friend battery warm')).toEqual([]);
    expect(missing(chapter.days[14].offer, 'offer', 'friend battery warm')).toEqual([]);
    expect(Object.keys(chapter.days[10].goodnight ?? {})).toEqual(expect.arrayContaining(crew.filter(c => c !== 'vane')));
    expect(chapter.days[5].choices?.map(c => c.id)).toEqual(['piano', 'hens', 'present']);
    expect(chapter.days[9].choices?.map(c => c.id)).toEqual(['now', 'later']);
  });

  it('every wish has a beginning, a middle and an end', () => {
    const w = chapter.wishes;
    expect(Object.keys(w).sort()).toEqual(['aunt', 'hens', 'ice', 'rim', 'simulator', 'soup', 'thrown']);
    for (const [id, x] of Object.entries({ aunt: w.aunt, ice: w.ice, hens: w.hens, simulator: w.simulator, soup: w.soup, rim: w.rim, piano: w.thrown.piano, present: w.thrown.present })) {
      expect(x.begin.length, `${id} begins`).toBeGreaterThan(0);
      expect(Object.keys(x.during).length, `${id} goes on`).toBeGreaterThan(0);
      expect(linesIn(x.end, id).length, `${id} ends`).toBeGreaterThan(0);
    }
    expect(Object.keys(w.simulator.kinds)).toEqual(['calm', 'wind', 'night']);
  });

  it('every evening can answer to what happened', () => {
    expect(missing(chapter.evenings, 'evenings', 'friend battery warm golden goldenHalf goldenAll yard red short piano pianoHome hens hensHome present presentHome aunt ice soup rim')).toEqual([]);
    expect(missing(chapter.town, 'town', 'beds air food power yard orchard table playground rink washing golden moved')).toEqual([]);
    for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) expect(filled((chapter.radio as Tree)[d]), `radio on day ${d}`).toBe(true);
    for (const d of [2, 3, 4, 6, 7, 8, 9, 11, 12]) expect(filled((chapter.bench as Tree)[d]), `bench on day ${d}`).toBe(true);
    expect(chapter.flags.texts).toHaveLength(10);
  });

  it('nine households of four, and every neighbour has a job, a home and something behind the door', () => {
    expect(people.households.map(h => h.id)).toEqual(['rosa', 'uma', 'haddads', 'quartet', 'lindqvists', 'football', 'bees', 'night', 'engineers']);
    const all = people.households.flatMap(h => h.members);
    expect(new Set(all).size).toBe(36);
    for (const h of people.households) {
      expect(missing(h, h.id, 'name who first golden dark takesIn ring')).toEqual([]);
      expect(filled(h.digging.thing) && filled(h.digging.says) && h.members.includes(h.digging.who), h.id).toBe(true);
      for (const m of h.members) expect(known.has(m), m).toBe(true);
    }
    for (const [id, s] of Object.entries(people.speakers)) {
      expect(filled(s.name) && filled(s.job) && filled(s.who), id).toBe(true);
      if ('home' in s) expect(people.households.find(h => h.id === s.home)?.members, id).toContain(id);
    }
  });

  it('everybody has something to say when one stops beside them, and more as the years pass', () => {
    const chat = chapter.chat as Record<string, Record<string, string[]>>;
    const count = (who: string) => Object.values(chat[who] ?? {}).flat().length;
    for (const c of crew.filter(x => x !== 'vane')) expect(count(c), c).toBeGreaterThanOrEqual(6);
    for (const m of people.households.flatMap(h => h.members).filter(x => !crew.includes(x))) expect(count(m), m).toBeGreaterThanOrEqual(2);
    for (const by of Object.values(chat)) for (const k of Object.keys(by)) expect(Number(k)).toBeLessThanOrEqual(17);
  });

  it('the last page has a word about everybody', () => {
    const ids = chapter.last.rows.map(r => r.id);
    expect(ids).toEqual(expect.arrayContaining([...crew, ...people.households.slice(2).map(h => h.id), 'aunt', 'piano', 'present', 'cup', 'gerald', 'child', 'young', 'you']));
    expect(ids.at(-1)).toBe('you');
    for (const r of chapter.last.rows) for (const text of Object.values(r)) expect(text.length, r.id).toBeLessThanOrEqual(90);
  });

  it('no line is used twice, except the words of the first minute, which come back in the last call', () => {
    const plain = (t: string) => t.toLowerCase().replace(/[^a-z]/g, '');
    const before = [...linesIn(story, 'story', ['chat']), ...Object.entries(story.chat).flatMap(([who, texts]) => texts.map((t, i): [string, Line] => [`story.chat.${who}.${i}`, [who, t]]))];
    const echo = new Set(story.intro.map(l => plain(l[1])));
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const [at, [, text]] of [...before, ...said]) {
      const k = plain(text);
      if (seen.has(k) && !(echo.has(k) && at.startsWith('chapter.days.16'))) twice.push(`${at} and ${seen.get(k)}: ${text}`);
      seen.set(k, at);
    }
    // Words as short as "Yes." belong to everybody.
    expect(twice.filter(t => plain(t.split(': ').slice(1).join(': ')).length > 10)).toEqual([]);
    expect(chapter.days[16].scenes.call?.[0][1]).toBe(story.intro[0][1]);
  });

  it('Uma counts right', () => {
    const now = chapter.days.map(d => (d.count as Tree).all as Line[]).map(ls => ls.map(l => l[1]).join(' '));
    const words: [number, number, string][] = [[0, 4, 'Eight'], [5, 9, 'Twenty'], [10, 11, 'Thirty-six'], [12, 13, 'Thirty-seven'], [14, 15, 'Thirty-eight']];
    for (const [from, to, word] of words) for (let d = from; d <= to; d++) expect(now[d], `day ${d}`).toContain(word);
    for (let d = 0; d <= 8; d++) expect(now[d], `day ${d}`).toMatch(/[Aa]nd the pilot is in the ship\./);
    // At the feast she counts in the middle of the last leap.
    expect(now[9]).toMatch(/and the pilot is in the air\./i);
    expect(chapter.days[16].count.homes).toHaveLength(people.households.length);
  });

  it('one knows by the words who is speaking: the stiff ones never shorten them, and nobody shouts all the time', () => {
    const stiff = said.filter(([, [who]]) => ['biscuit', 'percival', 'vane', 'aunt', 'computer'].includes(who));
    expect(stiff.filter(([, [, t]]) => /n't\b|\b(I|you|we|they|it|that|there)'(m|ll|re|ve|d|s)\b/i.test(t))).toEqual([]);
    expect(said.filter(([, [, t]]) => t.includes('!')).length / said.length).toBeLessThan(0.05);
    expect(said.filter(([, [, t]]) => /!!|\p{Extended_Pictographic}|[;:] ?[)(]/u.test(t))).toEqual([]);
  });
});
