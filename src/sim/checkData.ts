// Finds mistakes in the data files and says in plain English how to fix them.
import { sureCash } from './choices';
import { findPlace } from './rules';
import type { Condition, Effect, Fit, GameData, Result } from './types';

export function checkData(data: GameData): string[] {
  const problems: string[] = [];
  const lists: [string, { id: string; name: string }[]][] = [
    ['worlds.json', data.worlds],
    ['goods.json', data.goods],
    ['materials.json', data.materials],
    ['cargo.json', data.cargo],
    ['technology.json', data.technology],
    ['science.json', data.science.rows],
    ['science.json', data.science.firsts],
    ['missions.json', data.missions],
    ['contracts.json', data.contracts.customers],
    ['contracts.json', data.contracts.list],
    ['specials.json', data.specials.list],
    ['rival.json', data.rival.races],
    ['rival.json', data.rival.luck],
    ['crises.json', data.crises.list],
    ['crises.json', data.crises.twists],
    ['crises.json', data.crises.list.flatMap(x => x.measures)],
    ['specials.json', data.specials.list.flatMap(x => x.ways)],
    ['market.json', data.market.news.list.map(n => ({ id: n.id, name: n.title }))],
    ['trade.json', data.trade.wares],
    ['tours.json', data.tours.cabins],
    ['tours.json', data.tours.wonders],
    ['newcomers.json', data.newcomers.groups],
    ['sales.json', data.sales.models.prices],
    ['sales.json', data.sales.models.tastes],
    ['satelliteParts.json', data.satelliteParts],
    ['choices.json', data.choices.map(c => ({ id: c.id, name: c.title }))],
    ['crew.json', data.crew.jobs],
    ['crew.json', data.crew.flaws],
    ['events.json', data.events],
    ['worlds.json', data.worlds.flatMap(w => w.floats?.weather ?? [])],
    ['worlds.json', data.worlds.flatMap(w => w.rolls?.ways ?? [])],
    ['worlds.json', data.worlds.flatMap(w => w.shifts?.options ?? [])],
    ['terrain.json', data.terrain],
    ['rocketParts.json', data.rocketParts],
    ['townRules.json', data.townRules],
    ['townJobs.json', data.townJobs],
    ['mayors.json', data.mayors.styles],
    ['emergencies.json', data.emergencies],
    ['exploring.json', data.exploring.landforms],
    ['exploring.json', data.exploring.finds],
    ['solarSystem.json', data.solarSystem.places],
    ['solarSystem.json', data.solarSystem.ways],
  ];
  const ids = (list: { id: string }[]) => list.map(x => x.id);
  const say = (file: string, thing: string, words: string) => problems.push(`${file}, "${thing}": ${words}`);

  const seen = new Map<string, string>();
  for (const [file, list] of lists) {
    for (const x of list) {
      if (!x.id) say(file, x.name ?? '?', 'it has no "id".');
      else if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(x.id)) say(file, x.id, 'the "id" may only contain letters and numbers, with no spaces.');
      if (!x.name) say(file, x.id, 'it has no "name".');
      if (seen.has(x.id)) say(file, x.id, `the "id" is already used in ${seen.get(x.id)}. Every id must be different.`);
      seen.set(x.id, file);
    }
  }

  const mustExist = (file: string, thing: string, id: string, list: { id: string }[], what: string) => {
    if (!ids(list).includes(id)) say(file, thing, `there is no ${what} called "${id}".${closest(id, ids(list))}`);
  };
  const number = (file: string, thing: string, holder: object, key: string, least = 0) => {
    const x = (holder as Record<string, unknown>)[key];
    if (typeof x !== 'number' || Number.isNaN(x)) say(file, thing, `"${key}" must be a number.`);
    else if (x < least) say(file, thing, `"${key}" must be ${least} or more. It is ${x}.`);
  };
  const needs = (file: string, thing: string, list: Condition[]) => {
    if (!Array.isArray(list)) return say(file, thing, '"needs" is missing. Write [] if it needs nothing.');
    for (const n of list) {
      if ('tech' in n) mustExist(file, thing, n.tech, data.technology, 'technology');
      else if ('people' in n) mustExist(file, thing, n.on, data.worlds, 'world');
      else if ('mood' in n) mustExist(file, thing, n.on, data.worlds, 'world');
      else if ('towns' in n) mustExist(file, thing, n.on, data.worlds, 'world');
      else if ('passed' in n) mustExist(file, thing, n.passed, data.worlds, 'world');
      else if ('running' in n) {
        mustExist(file, thing, n.running, data.cargo, 'cargo');
        if (n.on) mustExist(file, thing, n.on, data.worlds, 'world');
      }
      else if ('crew' in n) mustExist(file, thing, n.crew, data.crew.jobs, 'crew job');
      else if ('seen' in n) mustExist(file, thing, n.seen, data.solarSystem.places, 'place');
      else if ('rivalOn' in n) mustExist(file, thing, n.rivalOn, [...data.worlds, ...data.solarSystem.places], 'world');
      else if ('contract' in n) mustExist(file, thing, n.contract, data.contracts.list, 'long contract');
      else if ('material' in n) {
        mustExist(file, thing, n.material, data.materials, 'material');
        mustExist(file, thing, n.on, data.worlds, 'world');
      }
      else if ('routes' in n) {
        if (n.between !== undefined && !['towns', 'worlds'].includes(n.between)) say(file, thing, '"between" must be "towns" or "worlds".');
      }
      else if ('life' in n || 'springs' in n) {
        if (!data.worlds.some(w => w.sea)) say(file, thing, 'no world has a "sea", so this can never come true.');
      }
      else if (!('after' in n) && !('helpers' in n) && !('jobs' in n) && !('satellites' in n) && !('reached' in n) && !('rivalHired' in n) && !('rivalFirst' in n) && !('racing' in n) && !('tours' in n) && !('welcomed' in n) && !('rocketsSold' in n) && !('ideasSold' in n)) say(file, thing, 'a "needs" entry must use "tech", "people", "mood" or "towns" with "on", "running", "passed", "reached", "crew", "jobs", "satellites", "routes", "after" or "helpers".');
    }
  };
  /** "on" says for which world a path that begins with "world." is meant, if it is not the first one */
  const effects = (file: string, thing: string, list: Effect[], on = data.worlds[0]?.id) => {
    if (!Array.isArray(list)) return say(file, thing, 'its list of effects is missing. Write [] if it has none.');
    for (const e of list) {
      // "to": null means never, and is good only for something that wears out.
      const never = e.to === null && e.change.endsWith('.wearsOutAfterMonths');
      if ([e.to, e.times, e.plus].filter(x => typeof x === 'number').length !== (never ? 0 : 1)) say(file, thing, `the change to "${e.change}" needs exactly one of "to", "times" or "plus", with a number.`);
      if (!findPlace(data, String(e.change), on)) say(file, thing, `"${e.change}" does not point at a number in the data files.${closest(String(e.change), allPlaces(data))}`);
    }
  };

  const rocket = (file: string, thing: string, fit: Fit | undefined) => {
    number(file, thing, fit ?? {}, 'tonnes');
    for (const x of fit?.can ?? []) if (!data.rocketParts.some(p => p.can.includes(x))) say(file, thing, `no rocket part has "${x}" in its "can" list.`);
  };
  /** what a choice, a contract or a special mission brings */
  const result = (file: string, thing: string, r: Result, label: string) => {
    effects(file, thing, r.effects ?? []);
    if (r.on) mustExist(file, thing, r.on, data.worlds, 'world');
    if (r.effects && !r.name) say(file, thing, `${label} changes the rules, so it needs a "name".`);
    for (const g of Object.keys({ ...r.goods, ...r.goodsTimes })) mustExist(file, thing, g, data.goods, 'good');
    for (const x of [r.stops?.cargo, r.destroys?.cargo]) if (x !== undefined) mustExist(file, thing, x, data.cargo, 'cargo');
    if (r.later) mustExist(file, thing, r.later.card, data.choices, 'choice');
    for (const [w, list] of Object.entries(r.materials ?? {})) {
      mustExist(file, thing, w, data.worlds, 'world');
      for (const m of Object.keys(list)) mustExist(file, thing, m, data.materials, 'material');
    }
    if (r.bet?.race) mustExist(file, thing, r.bet.race, data.rival.races, 'race');
    if (r.ends && !JSON.stringify(data.choices).includes(`"name":${JSON.stringify(r.ends)}`)) say(file, thing, `nothing is called "${r.ends}", so it cannot end.`);
  };

  for (const k of ['most', 'offered', 'openMonthsLow', 'openMonthsHigh', 'payPercent']) number('contracts.json', k, data.contracts, k, 1);
  for (const k of ['againTimes', 'lateConfidence']) number('contracts.json', k, data.contracts, k);
  for (const c of data.contracts.list) {
    for (const k of ['flights', 'atOnce', 'months']) number('contracts.json', c.id, c, k, 1);
    for (const k of ['bonusMillions', 'often']) number('contracts.json', c.id, c, k);
    mustExist('contracts.json', c.id, c.customer, data.contracts.customers, 'customer');
    mustExist('contracts.json', c.id, c.mission, data.missions, 'job');
    needs('contracts.json', c.id, c.needs);
    if (!c.done?.gives) say('contracts.json', c.id, '"done" needs "gives", a few words that say what the player gets.');
    result('contracts.json', c.id, c.done, 'its reward');
    const job = data.missions.find(m => m.id === c.mission);
    const least = job ? Math.ceil(c.flights / c.atOnce) * job.months : 0;
    if (least > c.months) say('contracts.json', c.id, `${c.flights} flights of ${job!.months} months, ${c.atOnce} at a time, take ${least} months. It allows only ${c.months}.`);
  }
  for (const k of ['first', 'gapLow', 'gapHigh', 'leaderHelps']) number('specials.json', k, data.specials, k);
  for (const x of data.specials.list) {
    for (const k of ['payMillions', 'often']) number('specials.json', x.id, x, k);
    number('specials.json', x.id, x, 'openMonths', 1);
    rocket('specials.json', x.id, x.fit);
    needs('specials.json', x.id, x.needs);
    mustExist('specials.json', x.id, x.card, data.choices, 'choice');
    if (x.to !== 'sky') mustExist('specials.json', x.id, x.to, data.solarSystem.places, 'place');
    if (!x.ways?.length) say('specials.json', x.id, 'it needs at least one entry in "ways".');
    for (const w of x.ways ?? []) number('specials.json', w.id, w, 'months', 1);
    for (const [r, label] of [[x.lost, '"lost"'], [x.missed, '"missed"']] as const) {
      if (!r?.says) say('specials.json', x.id, `${label} must say what happens.`);
      else result('specials.json', x.id, r, label);
    }
  }
  for (const k of ['from', 'firstCard', 'gapLow', 'gapHigh', 'luckLow', 'luckHigh', 'hireMonths', 'angryMonths', 'proudMonths']) number('rival.json', k, data.rival, k);
  number('rival.json', 'speedTimes', data.rival, 'speedTimes', 0.1);
  for (const k of ['wantsPercent', 'waitLow', 'waitHigh', 'most', 'keepMonths', 'months']) number('rival.json', 'customers', data.rival.customers, k);
  for (const k of ['millions', 'timesEachTime', 'months', 'everyMonths']) number('rival.json', 'outbid', data.rival.outbid, k, 1);
  mustExist('rival.json', 'hello', data.rival.hello, data.choices, 'choice');
  for (const x of data.rival.luck) {
    number('rival.json', x.id, x, 'often');
    number('rival.json', x.id, x, 'months', -60);
  }
  for (const r of data.rival.races) {
    number('rival.json', r.id, r, 'months', 1);
    needs('rival.json', r.id, r.needs);
    needs('rival.json', r.id, r.starts);
    if (r.window) mustExist('rival.json', r.id, r.window, data.worlds, 'world');
    if (r.lands && !r.window) say('rival.json', r.id, 'it "lands", so it needs a "window".');
    if (r.place) mustExist('rival.json', r.id, r.place, [...data.worlds, ...data.solarSystem.places], 'place');
    for (const [x, label] of [[r.won, '"won"'], [r.lost, '"lost"']] as const) {
      if (!x?.says) say('rival.json', r.id, `${label} must say what happens.`);
      else result('rival.json', r.id, x, label);
    }
  }
  for (const k of ['first', 'gapLow', 'gapHigh', 'leaderMonths', 'wellFrom', 'badBelow', 'twistLow', 'twistHigh']) number('crises.json', k, data.crises, k);
  number('crises.json', 'warnMonths', data.crises, 'warnMonths', 3);
  for (const k of ['start', 'eachYear', 'eachYearAfterTest', 'most', 'times']) number('crises.json', 'force', data.crises.force, k);
  for (const [r, label] of [[data.crises.well, '"well"'], [data.crises.badly, '"badly"']] as const) result('crises.json', label, r, label);
  for (const x of data.crises.twists) number('crises.json', x.id, x, 'often');
  for (const c of data.crises.list) {
    number('crises.json', c.id, c, 'often');
    number('crises.json', c.id, c, 'months', 1);
    number('crises.json', c.id, c.rival, 'months');
    needs('crises.json', c.id, c.needs);
    mustExist('crises.json', c.id, c.card, data.choices, 'choice');
    mustExist('crises.json', c.id, c.leader, data.crew.jobs, 'crew job');
    if (c.blow.effects) {
      effects('crises.json', c.id, c.blow.effects);
      for (const e of c.blow.effects) needs('crises.json', c.id, e.needs ?? []);
      if (c.blow.effects.some(e => !e.says)) say('crises.json', c.id, 'everything in "effects" needs "says", a few words for the player.');
    }
    if (c.measures.reduce((n, m) => n + m.points, 0) < 100) say('crises.json', c.id, 'the points of all measures together must reach 100, or nobody could ever be ready.');
    for (const m of c.measures) {
      number('crises.json', m.id, m, 'points', 1);
      needs('crises.json', m.id, [...(m.needs ?? []), ...(m.shows ?? [])]);
      if (m.now) result('crises.json', m.id, m.now, '"now"');
      if ((m.months ?? 0) >= data.crises.warnMonths) say('crises.json', m.id, 'it takes longer than everybody knows about the crisis.');
      const { have } = m;
      if (!have) continue;
      if ('building' in have) mustExist('crises.json', m.id, have.building, data.cargo, 'cargo');
      if ('good' in have) mustExist('crises.json', m.id, have.good, data.goods, 'good');
      if ('material' in have) mustExist('crises.json', m.id, have.material, data.materials, 'material');
      if ('satellite' in have) mustExist('crises.json', m.id, have.satellite, data.satelliteParts, 'satellite part');
      if ('tech' in have) for (const t of have.tech) mustExist('crises.json', m.id, t, data.technology, 'technology');
      if ('met' in have) needs('crises.json', m.id, have.met);
    }
  }
  for (const m of data.missions) {
    for (const k of ['payMillions', 'often']) number('missions.json', m.id, m, k);
    number('missions.json', m.id, m, 'months', 1);
    rocket('missions.json', m.id, m.fit);
    needs('missions.json', m.id, m.needs);
  }
  for (const c of data.choices) {
    if (!c.title || !c.text) say('choices.json', c.id, 'it needs a "title" and a "text".');
    needs('choices.json', c.id, c.needs);
    if (c.who !== undefined && c.who !== 'earth' && c.who !== 'rival') mustExist('choices.json', c.id, c.who, data.worlds, 'world');
    if (c.about !== undefined) mustExist('choices.json', c.id, c.about, data.worlds, 'world');
    const last = c.options[c.options.length - 1];
    if (!last || last.needs?.length || sureCash(last) < 0) say('choices.json', c.id, 'the last choice must always be possible, so it may not cost money or need anything.');
    for (const o of c.options) {
      needs('choices.json', c.id, o.needs ?? []);
      if (!o.now && !o.chance) say('choices.json', c.id, `"${o.label}" needs "now" or "chance".`);
      for (const r of [o.now, o.chance?.good, o.chance?.bad]) if (r) result('choices.json', c.id, r, `"${o.label}"`);
    }
  }
  for (const j of data.crew.jobs) {
    if (j.on !== null) mustExist('crew.json', j.id, j.on, data.worlds, 'world');
    effects('crew.json', j.id, j.effects);
  }
  for (const f of data.crew.flaws) effects('crew.json', f.id, f.effects);
  if (data.crew.names.length < data.crew.jobs.length * 2) say('crew.json', 'names', 'there are too few names.');
  for (const p of data.satelliteParts) {
    number('satelliteParts.json', p.id, p, 'priceMillions');
    needs('satelliteParts.json', p.id, p.needs);
    effects('satelliteParts.json', p.id, p.effects);
    if (!data.settings.satellites.slots.includes(p.slot)) say('satelliteParts.json', p.id, `"slot" must be one of ${data.settings.satellites.slots.join(', ')}.`);
  }
  for (const g of data.goods) {
    if (!['peopleDie', 'machinesStop', 'machinesBreak'].includes(g.whenShort?.rule)) say('goods.json', g.id, '"whenShort" needs a "rule" of "peopleDie", "machinesStop" or "machinesBreak".');
    number('goods.json', g.id, g, 'eachPersonNeeds');
    number('goods.json', g.id, g, 'localAtMostPercent');
    if (g.packWith) mustExist('goods.json', g.id, g.packWith, data.cargo, 'cargo');
  }
  for (const c of data.cargo) {
    number('cargo.json', c.id, c, 'tonnes', 0.001);
    number('cargo.json', c.id, c, 'priceMillions');
    needs('cargo.json', c.id, c.needs);
    effects('cargo.json', c.id, c.whileRunning ?? []);
    // A building that can stand on only one world may change what there is on that world alone.
    effects('cargo.json', c.id, c.helpsHere ?? [], c.onlyTo?.length === 1 ? c.onlyTo[0] : undefined);
    for (const k of ['lifts', 'weighs', 'guestBeds', 'beams', 'catches', 'melts', 'dives', 'studies'] as const) if (c[k] !== undefined) number('cargo.json', c.id, c, k);
    for (const w of [...(c.onlyTo ?? []), ...Object.keys({ ...c.noteOn, ...c.saysOn })]) mustExist('cargo.json', c.id, w, data.worlds, 'world');
    for (const r of c.spots ?? []) {
      effects('cargo.json', c.id, r.gives ?? []);
      if (!r.words) say('cargo.json', c.id, 'every entry in "spots" needs "words" that explain it.');
      for (const w of [...(r.only ? [r.only] : []), ...Object.keys(r.wordsOn ?? {})]) mustExist('cargo.json', c.id, w, data.worlds, 'world');
      for (const where of [r.on, r.notOn]) if (where !== undefined) mustExist('cargo.json', c.id, where, data.terrain, 'kind of ground');
      if (r.beside !== undefined) mustExist('cargo.json', c.id, r.beside, [...data.terrain, ...data.cargo], 'ground or building');
    }
    if (!['people', 'supplies', 'machine'].includes(c.type)) say('cargo.json', c.id, '"type" must be "people", "supplies" or "machine".');
    for (const good of Object.keys({ ...c.brings, ...c.makes, ...c.throws?.brings })) mustExist('cargo.json', c.id, good, data.goods, 'good');
    for (const x of Object.keys({ ...c.digs, ...c.usesUp, ...c.burns, ...c.port?.uses, ...c.throws?.uses, ...(c.builds ? { [c.builds]: 1 } : {}), ...(c.port ? { [c.port.madeOf]: 1 } : {}) })) mustExist('cargo.json', c.id, x, data.materials, 'material');
    if (c.type === 'machine') for (const k of ['workers', 'powerKw', 'partsEachMonth', 'priority']) number('cargo.json', c.id, c, k);
    if (c.digsVein) for (const k of ['times', 'lastsMonths', 'thenTimes']) number('cargo.json', c.id, c.digsVein, k);
  }
  for (const j of data.townJobs) {
    if (!j.note) say('townJobs.json', j.id, '"note" must tell the player what it does.');
    effects('townJobs.json', j.id, j.effects);
  }
  for (const m of data.mayors.styles) {
    if (!m.note) say('mayors.json', m.id, '"note" must tell the player what this mayor is like.');
    for (const k of ['margin', 'upTo']) number('mayors.json', m.id, m, k, 1);
    for (const k of ['grows', 'moodGoal', 'inStorm', 'lasting']) number('mayors.json', m.id, m, k);
    effects('mayors.json', m.id, m.effects);
  }
  if (!data.mayors.budgets.includes(data.mayors.usualBudget)) say('mayors.json', 'usualBudget', 'it must be one of the "budgets".');
  if (data.crew.names.length < data.mayors.styles.length) say('crew.json', 'names', 'there are too few names for the mayors.');
  for (const w of data.worlds) {
    if (!w.towns) continue;
    for (const k of ['most', 'apart', 'people', 'stay', 'millions', 'months']) number('worlds.json', w.id, w.towns, k);
    for (const x of Object.keys(w.towns.load)) mustExist('worlds.json', w.id, x, data.cargo, 'cargo');
    const beds = Object.entries(w.towns.load).reduce((n, [id, count]) => n + (data.cargo.find(c => c.id === id)?.beds ?? 0) * count, 0);
    if (beds < w.towns.people) say('worlds.json', w.id, `a new town begins with ${w.towns.people} people and only ${beds} beds.`);
    if (w.towns.names.length < w.towns.most) say('worlds.json', w.id, 'there are too few names for its towns.');
    for (const f of data.exploring.landforms) if (!f.town) say('exploring.json', f.id, `towns can begin on ${w.name}, so it needs "town" with "words" and a "map".`);
  }
  for (const f of data.exploring.landforms) for (const x of Object.keys(f.town?.map.ground ?? {})) mustExist('exploring.json', f.id, x, data.terrain, 'kind of ground');
  // Towns in the sky: every height and every kind of weather needs its numbers, and the first ship must not be too heavy.
  for (const w of data.worlds) {
    const { shape, around, wide, deep } = w.map;
    if (shape && (shape.length !== deep || shape.some(row => row.length !== wide))) say('worlds.json', w.id, `its "shape" needs ${deep} rows with ${wide} signs each.`);
    if (shape && !around && !w.rolls && !w.ice && !w.heat) say('worlds.json', w.id, 'a map with a "shape" needs "around", the kind of ground where nothing is.');
    if (around) mustExist('worlds.json', w.id, around, data.terrain, 'kind of ground');
    const loads = Object.entries(w.firstShip ?? {}).map(([id, n]) => ({ kind: data.cargo.find(c => c.id === id), n }));
    /** what the first ship brings, all together */
    const total = (of: (c: (typeof data.cargo)[number]) => number) => loads.reduce((n, l) => n + (l.kind ? of(l.kind) * l.n : 0), 0);
    const { floats, rolls, shifts, ice, sea, refuels, heat, lake } = w;
    if (refuels) {
      mustExist('worlds.json', w.id, refuels.world, data.worlds, 'world');
      mustExist('worlds.json', w.id, refuels.of, data.materials, 'material');
      number('worlds.json', w.id, refuels, 'tonnes');
    }
    if (ice) {
      if (!shape) say('worlds.json', w.id, 'a town in the ice needs a "shape" that says which rooms are open.');
      for (const k of ['staysPercent', 'queue', 'workTimes', 'liftKw']) number('worlds.json', w.id, ice, k);
      for (const k of ['times', 'safe', 'illEachPoint', 'illMost', 'deadly', 'dyingPercent', 'mood']) number('worlds.json', w.id, ice.radiation, k);
      for (const k of ['times', 'warnMonths', 'gapLow', 'gapHigh', 'monthsLow', 'monthsHigh', 'hideAbove']) number('worlds.json', w.id, ice.storms, k);
      if (ice.storms.gapLow > ice.storms.gapHigh || ice.storms.gapLow <= ice.storms.warnMonths) say('worlds.json', w.id, '"gapLow" must be more than "warnMonths", and not more than "gapHigh".');
      if (ice.levels.length !== deep) say('worlds.json', w.id, `its "ice" needs ${deep} "levels", one for each row of the map.`);
      for (const l of ice.levels) for (const k of ['radiation', 'work']) number('worlds.json', l.name, l, k);
      for (const k of Object.values(ice.floors)) mustExist('worlds.json', w.id, k, data.terrain, 'kind of ground');
      for (const k of ice.kinds) {
        for (const x of [k.id, k.becomes]) mustExist('worlds.json', w.id, x, data.terrain, 'kind of ground');
        for (const x of ['work', 'often']) number('worlds.json', k.id, k, x, 0.01);
        if (data.terrain.find(t => t.id === k.id)?.build) say('terrain.json', k.id, 'nothing can stand in solid ice, so "build" must be false.');
        if (!data.terrain.find(t => t.id === k.becomes)?.build) say('terrain.json', k.becomes, 'it is a room, so "build" must be true.');
      }
      for (let y = 1; y < deep; y++) if (!ice.kinds.some(k => y >= k.from && y <= k.to)) say('worlds.json', w.id, `no kind of ice can be on level ${y}.`);
      for (const g of Object.keys(ice.leaves)) mustExist('worlds.json', w.id, g, data.goods, 'good');
      if (!data.cargo.some(c => c.melts && c.onlyTo?.includes(w.id))) say('worlds.json', w.id, 'nothing that can go there "melts" ice.');
      if (w.firstShip && total(c => c.melts ?? 0) === 0) say('worlds.json', w.id, 'the first ship brings nothing that melts ice.');
    }
    if (sea) {
      if (!ice) say('worlds.json', w.id, 'a "sea" lies under the ice, so the world needs "ice" too.');
      for (const k of ['deep', 'springs', 'apart', 'range', 'monthsFixed', 'monthsEachStep', 'riskTimes', 'fetchRiskTimes', 'sonar', 'answersEach', 'closed', 'listens']) number('worlds.json', w.id, sea, k);
      for (const k of ['first', 'rested', 'tired', 'restMonths']) number('worlds.json', w.id, sea.jars, k);
      mustExist('worlds.json', w.id, sea.of, data.materials, 'material');
      if (sea.risk.length !== sea.deep) say('worlds.json', w.id, `"risk" needs ${sea.deep} numbers, one for each row of the sea.`);
      if (sea.names.length < sea.springs) say('worlds.json', w.id, 'there are too few names for the springs.');
      for (const k of sea.water) {
        for (const x of ['count', 'riskTimes', 'science']) number('worlds.json', k.id, k, x);
        if (!(k.from >= 0 && k.from <= k.to && k.to < sea.deep)) say('worlds.json', k.id, '"from" and "to" must be rows of the sea, the upper one first.');
        if (k.card) mustExist('worlds.json', k.id, k.card, data.choices, 'card');
      }
      for (const [i, x] of sea.story.entries()) {
        for (const k of ['springs', 'studied', 'science']) number('worlds.json', x.card, x, k);
        mustExist('worlds.json', w.id, x.card, data.choices, 'card');
        if (x.springs > sea.springs) say('worlds.json', x.card, `there are only ${sea.springs} springs.`);
        if (i > 0 && x.studied < sea.story[i - 1].studied) say('worlds.json', x.card, 'it may not need fewer jars than the step before it.');
      }
      for (const [k, what] of [['dives', 'sends out submarines'], ['studies', 'studies jars']] as const) if (!data.cargo.some(c => c[k] && c.onlyTo?.includes(w.id))) say('worlds.json', w.id, `nothing that can go there ${what}.`);
    }
    if (heat) {
      if (!shape) say('worlds.json', w.id, 'a town on frozen ground needs a "shape" that says where the special ground is.');
      for (const k of ['cold', 'hot', 'sinksIn', 'mood']) number('worlds.json', w.id, heat, k);
      for (const k of [...Object.values(heat.floors), ...Object.keys(heat.grounds), ...Object.keys(heat.bears)]) mustExist('worlds.json', w.id, k, data.terrain, 'kind of ground');
      if (heat.cold + 2 > heat.hot) say('worlds.json', w.id, '"hot" must be at least 2 more than "cold", or else no building can stand anywhere.');
      const kinds = data.cargo.filter(c => c.warms && c.onlyTo?.includes(w.id)).map(c => c.warms!);
      if (!kinds.some(n => n > 1) || !kinds.some(n => n < -1)) say('worlds.json', w.id, 'the town needs a building that "warms" a lot, and another one that cools ("warms" below zero).');
    }
    if (lake) {
      if (!heat) say('worlds.json', w.id, 'a "lake" lies beside a town on frozen ground, so the world needs "heat" too.');
      for (const k of ['wide', 'deep', 'islands', 'storms', 'stormRisk', 'riskMost', 'riskTimes', 'tideFree', 'warnMonths', 'gapLow', 'gapHigh']) number('worlds.json', w.id, lake, k);
      for (const k of ['holds', 'speed', 'worthIt']) number('worlds.json', w.id, lake, k, 1);
      for (const k of ['speedTimes', 'riskTimes']) number('worlds.json', w.id, lake.careful, k, 0.01);
      for (const k of ['gapLow', 'gapHigh', 'lasts']) number('worlds.json', w.id, lake.blips, k, 1);
      if (lake.gapLow > lake.gapHigh || lake.blips.gapLow > lake.blips.gapHigh) say('worlds.json', w.id, '"gapLow" must not be more than "gapHigh".');
      if (lake.tides.length === 0 || lake.tides.some(n => n !== 0 && n !== 1 && n !== 2)) say('worlds.json', w.id, '"tides" is a list of 0 (low), 1 (usual) and 2 (high).');
      for (const [k, at] of Object.entries(lake.shores)) {
        mustExist('worlds.json', w.id, k, data.terrain, 'kind of ground');
        if (!at.some(n => lake.tides.includes(n))) say('worlds.json', k, 'a pump could never work there, because that tide never comes.');
      }
      if (lake.waters[0]?.land || lake.waters[0]?.tide || lake.waters[1]?.land || lake.waters.filter(x => x.land).length !== 3) say('worlds.json', w.id, 'its "waters" begin with the open lake, then shallow water, and three of them are "land": the coast, islands and the ridge.');
      for (const x of lake.waters) number('worlds.json', x.id, x, 'risk');
      for (const g of lake.gaps) mustExist('worlds.json', w.id, g, lake.waters.filter(x => !x.land), 'kind of water');
      if (!lake.gaps.some(g => !lake.waters.find(x => x.id === g)?.tide)) say('worlds.json', w.id, 'one of the "gaps" must always be open.');
      for (const p of lake.places) {
        mustExist('worlds.json', p.id, p.of, data.materials, 'material');
        for (const k of ['most', 'refills']) number('worlds.json', p.id, p, k, 0.1);
      }
      for (const x of lake.weather) {
        for (const k of ['often', 'monthsLow', 'monthsHigh']) number('worlds.json', x.id, x, k, 1);
        if (x.monthsLow > x.monthsHigh) say('worlds.json', x.id, '"monthsLow" must not be more than "monthsHigh".');
        if (!x.note || !x.over) say('worlds.json', x.id, 'it needs a "note", and words for when it is "over".');
        effects('worlds.json', x.id, x.effects, w.id);
      }
      for (const f of lake.blips.finds) {
        if (f.card) mustExist('worlds.json', f.id, f.card, data.choices, 'card');
        else if (!f.says) say('worlds.json', f.id, 'it needs "says", or a "card".');
        needs('worlds.json', f.id, f.needs ?? []);
      }
      for (const [k, what] of [['boats', 'sends out boats'], ['pours', 'sends out tankers']] as const) if (!data.cargo.some(c => c[k] && c.onlyTo?.includes(w.id))) say('worlds.json', w.id, `nothing that can go there ${what}.`);
      if (lake.names.length < 4) say('worlds.json', w.id, 'there are too few names for the boats.');
    }
    if (shifts) {
      for (const k of ['fixedMillions', 'perPersonMillions', 'fresh', 'eachMonth']) number('worlds.json', w.id, shifts, k);
      for (const o of shifts.options) number('worlds.json', o.id, o, 'months', 1);
      if (!shifts.options.some(o => o.id === shifts.start)) say('worlds.json', w.id, '"start" must be the id of one of the options of "shifts".');
    }
    if (rolls) {
      if (!shape) say('worlds.json', w.id, 'a town on rails needs a "shape" that says where the train is.');
      for (const k of ['tonnes', 'startTonnes', 'room', 'start', 'ahead', 'legLow', 'legHigh', 'staysPercent']) number('worlds.json', w.id, rolls, k);
      for (const k of [...Object.values(rolls.floors), ...rolls.ways.flatMap(x => Object.keys(x.land))]) mustExist('worlds.json', w.id, k, data.terrain, 'kind of ground');
      mustExist('worlds.json', w.id, rolls.of, data.materials, 'material');
      if (rolls.legLow > rolls.legHigh || rolls.legLow <= rolls.ahead) say('worlds.json', w.id, '"legLow" must be more than "ahead", and not more than "legHigh".');
      if (!rolls.leads[rolls.start] || rolls.start < 1) say('worlds.json', w.id, '"start" must be the number of one of its "leads", and not the first one.');
      if (rolls.ways.length < 4) say('worlds.json', w.id, 'it needs at least four "ways", because three are offered at every junction.');
      if (rolls.ways.filter(x => x.mild).length < 2) say('worlds.json', w.id, 'at least two "ways" must be "mild", so that there is always one at a junction.');
      if (rolls.names.length < 6) say('worlds.json', w.id, 'it needs at least six "names" for the places it passes.');
      for (const l of rolls.leads) {
        number('worlds.json', l.name, l, 'mood', -100);
        effects('worlds.json', l.name, l.effects, w.id);
      }
      for (const x of rolls.ways) effects('worlds.json', x.id, x.effects, w.id);
      for (const x of rolls.ways) for (const [k, n] of Object.entries(x.land)) if (!(n > 0)) say('worlds.json', x.id, `"${k}" in "land" must be more than 0.`);
      if (!data.cargo.some(c => c.digs?.[rolls.of] && c.onlyTo?.includes(w.id))) say('worlds.json', w.id, `nothing that can go there digs "${rolls.of}", so the train would stop for ever.`);
      if (w.firstShip && total(c => c.digs?.[rolls.of] ?? 0) === 0) say('worlds.json', w.id, 'the first ship brings nothing that digs metal for the rails.');
    }
    if (!floats) continue;
    for (const k of ['lifts', 'personTonnes', 'liftTimes', 'view', 'start', 'warnMonths', 'gapLow', 'gapHigh']) number('worlds.json', w.id, floats, k);
    if (floats.gapLow > floats.gapHigh) say('worlds.json', w.id, '"gapLow" must not be more than "gapHigh".');
    if (!floats.levels[floats.start]) say('worlds.json', w.id, '"start" must be the number of one of its "levels".');
    for (const l of floats.levels) {
      for (const k of ['km', 'lift']) number('worlds.json', l.name, l, k, 0.01);
      number('worlds.json', l.name, l, 'mood', -100);
      effects('worlds.json', l.name, l.effects, w.id);
    }
    for (const x of floats.weather) {
      for (const k of ['often', 'monthsLow', 'monthsHigh']) number('worlds.json', x.id, x, k, 1);
      if (x.monthsLow > x.monthsHigh) say('worlds.json', x.id, '"monthsLow" must not be more than "monthsHigh".');
      if (!(x.from >= 0 && x.from <= x.to && x.to < floats.levels.length)) say('worlds.json', x.id, '"from" and "to" must be levels, the lower one first.');
      if (!x.note || !x.over) say('worlds.json', x.id, 'it needs a "note", and words for when it is "over".');
      effects('worlds.json', x.id, x.effects, w.id);
    }
    const weight = total(c => (c.type === 'people' ? floats.personTonnes : c.type === 'machine' ? c.weighs ?? c.tonnes : 0));
    if (weight > (floats.lifts + total(c => c.lifts ?? 0)) * (floats.levels[floats.start]?.lift ?? 1)) say('worlds.json', w.id, 'the first ship is so heavy that the town would sink at once. Pack more balloons.');
  }
  for (const c of data.cargo) if (c.levels && !(c.levels[0] >= 0 && c.levels[0] <= c.levels[1])) say('cargo.json', c.id, '"levels" must be two levels, the upper one first.');
  // Tankers from Titan.
  needs('tankers.json', 'needs', data.tankers.needs);
  for (const k of ['shopMonths', 'portTonnes', 'tonneMillions', 'tonnesMost']) number('tankers.json', k, data.tankers, k);
  for (const k of ['feeds', 'fills'] as const) mustExist('tankers.json', k, data.tankers[k], data.materials, 'material');
  for (const k of ['shops', 'ports', 'sale'] as const) if (data.tankers.first.filter(f => f.serves === k).length !== 1) say('tankers.json', 'first', `exactly one entry must serve "${k}".`);
  for (const c of data.cargo) {
    for (const k of c.standsOn ?? []) mustExist('cargo.json', c.id, k, data.terrain, 'kind of ground');
    if (c.warms !== undefined) number('cargo.json', c.id, c, 'warms', -9);
    for (const k of ['boats', 'pours'] as const) if (c[k] !== undefined) number('cargo.json', c.id, c, k);
    if (c.moulds && !c.burns?.[data.tankers.feeds]) say('cargo.json', c.id, `a building that "moulds" also "burns" ${data.tankers.feeds}.`);
    if (c.tidal && !c.standsOn) say('cargo.json', c.id, 'a building that is "tidal" needs "standsOn", so that it stands at the water.');
  }
  for (const t of data.technology) {
    if (t.answers !== undefined) number('technology.json', t.id, t, 'answers', 1);
    if (t.everywhere) effects('technology.json', t.id, t.everywhere);
    for (const id of Object.keys(t.notes ?? {})) mustExist('technology.json', t.id, id, [...data.cargo, ...data.worlds], 'building or world');
    if (t.great && !(t.great.before && t.great.now)) say('technology.json', t.id, 'a great discovery needs "before" and "now", a sentence each about the rule that it changes.');
  }
  for (const k of ['more', 'confidence', 'cheers'] as const) number('science.json', 'great', data.science.great, k);
  needs('science.json', 'great', data.science.great.opens);
  for (const w of data.worlds) if (w.births) for (const k of ['perThousand', 'moodAtLeast', 'peopleAtLeast'] as const) number('worlds.json', w.id, w.births, k);
  // Holidays.
  needs('beams.json', 'needs', data.beams.needs);
  for (const k of ['kwMillions', 'kwMost']) number('beams.json', k, data.beams, k);
  for (const c of data.cargo) if (c.catches && !Object.keys(c.makes ?? {}).length) say('cargo.json', c.id, 'a building that "catches" light also has to "make" something from it.');
  const quiet = data.silence;
  needs('silence.json', 'needs', quiet.needs);
  effects('silence.json', 'effects', quiet.effects);
  for (const k of ['worlds', 'people', 'months', 'aliveOf100', 'again', 'deadAt', 'callCosts']) number('silence.json', k, quiet, k, 1);
  if (quiet.deadAt >= quiet.months) say('silence.json', 'deadAt', 'the line has to go dead before the silence is over.');
  const bodies = data.worlds.filter(w => !w.of).map(w => w.id);
  for (const id of bodies) {
    number('silence.json', 'fleet.loads', quiet.fleet.loads, id, 0.1);
    if (quiet.chain.filter(x => x.world === id).length !== 1) say('silence.json', 'chain', `needs exactly one entry for "${id}", which says what everybody else gets from it.`);
    if (!quiet.endings[id]?.lived || !quiet.endings[id]?.gone) say('silence.json', 'endings', `needs "lived" and "gone" for "${id}".`);
  }
  const { fuel: tanks } = quiet.fleet;
  for (const id of [...Object.keys(quiet.fleet.loads), ...tanks.from, ...quiet.chain.map(x => x.world), ...Object.keys(quiet.endings)]) mustExist('silence.json', 'worlds', id, data.worlds, 'world');
  for (const id of [...Object.keys(quiet.fleet.unit), ...Object.keys(quiet.stores.millions), ...quiet.larder, quiet.renovate.good]) mustExist('silence.json', 'goods', id, data.goods, 'good');
  for (const id of [tanks.of, quiet.fleet.trip.of]) mustExist('silence.json', 'fleet', id, data.materials, 'material');
  for (const id of [...quiet.advice.running, ...quiet.chain.flatMap(x => ('running' in x.shows ? x.shows.running : []))]) mustExist('silence.json', 'running', id, data.cargo, 'cargo');
  for (const k of ['millions', 'most', 'fills', 'loadsTimes']) number('silence.json', 'fleet', quiet.fleet, k, 0.1);
  for (const k of ['first', 'low', 'high']) number('silence.json', 'troubles', quiet.troubles, k, 1);
  if (quiet.fleet.keeps.length === 0) say('silence.json', 'fleet.keeps', 'there must be at least one rule.');
  for (const id of [...quiet.story.map(x => x.card), quiet.deadCard, quiet.after]) {
    const card = data.choices.find(c => c.id === id);
    mustExist('silence.json', 'cards', id, data.choices, 'card');
    if (card && card.often > 0) say('choices.json', id, 'the long silence brings this card, so "often" must be 0.');
    if (card && id !== quiet.after && !card.silent) say('choices.json', id, 'it belongs to the long silence, so it needs "silent": true.');
  }
  const troubles = data.choices.filter(c => c.silent && c.often > 0);
  if (troubles.length * quiet.troubles.low < quiet.months - quiet.troubles.first) say('choices.json', 'silent', 'there are too few cards with "silent" and "often" above 0 for the whole silence.');
  for (const c of data.choices) if (c.silent) for (const o of c.options) for (const r of [o.now, o.chance?.good, o.chance?.bad]) if (r?.cash || r?.confidence) say('choices.json', c.id, 'while Earth is silent there is neither money nor confidence.');
  needs('holidays.json', 'needs', data.holidays.needs);
  for (const k of ['everyMonths', 'cheers', 'restsEachMonth', 'forgetsEachMonth', 'guestMillions', 'guestsTimes', 'guestsMost', 'ownMillions']) number('holidays.json', k, data.holidays, k, 0.01);
  for (const k of ['afterMonths', 'eachYear', 'most']) number('holidays.json', 'tired', data.holidays.tired, k);
  if (!data.holidays.words.rested || !data.holidays.words.tired) say('holidays.json', 'words', 'it needs words for "rested" and for "tired".');
  // Rare metals: what lies where must be something that Earth buys.
  const sold = data.materials.filter(m => m.sells);
  const vein = (file: string, thing: string, v: { of: string; tonnes: number } | undefined) => {
    if (!v) return;
    mustExist(file, thing, v.of, sold, 'material with "sells" in materials.json');
    number(file, thing, v, 'tonnes');
  };
  for (const f of data.exploring.landforms) vein('exploring.json', f.id, f.town?.vein);
  for (const w of data.worlds) {
    vein('worlds.json', w.id, w.vein);
    if (w.freight) for (const k of ['eachShip', 'eachMonth', 'months']) number('worlds.json', w.id, w.freight, k);
  }
  for (const m of sold) {
    for (const k of ['millions', 'depth']) number('materials.json', m.id, m.sells!, k, 0.01);
    for (const k of ['recoversPercent', 'swing']) number('materials.json', m.id, m.sells!, k);
    if (!/^#[0-9a-f]{6}$/i.test(m.colour ?? '')) say('materials.json', m.id, 'a metal that is sold needs a "colour" such as "#e2a91c".');
  }
  needs('market.json', 'needs', data.market.needs);
  for (const n of data.market.news.list) {
    mustExist('market.json', n.id, n.ore, sold, 'material that Earth buys');
    needs('market.json', n.id, n.needs ?? []);
    for (const k of ['times', 'months']) number('market.json', n.id, n, k);
    if (!n.text) say('market.json', n.id, 'it has no "text".');
  }
  if (data.market.news.low > data.market.news.high) say('market.json', 'news', '"low" must not be more than "high".');
  // Trade: every place where people live needs something to sell, and every size of a route its numbers.
  needs('trade.json', 'needs', data.trade.needs);
  for (const k of ['payTimes', 'makesTimes', 'wantsEach', 'enough', 'wornTimes', 'cheers', 'routesEach', 'yardSaves']) number('trade.json', k, data.trade, k);
  for (const x of data.trade.wares) {
    for (const k of ['makesEach', 'near', 'far']) number('trade.json', x.id, x, k, 0.001);
    if (!/^#[0-9a-f]{6}$/i.test(x.colour ?? '')) say('trade.json', x.id, 'it needs a "colour" such as "#c9552f".');
    if (!x.note || !x.wish || !/\{[iI]n\}/.test(x.wish)) say('trade.json', x.id, 'it needs a "note", and a "wish" with {in} or {In} where the place goes.');
  }
  for (const [id, kind] of Object.entries(data.trade.kinds)) {
    for (const k of ['most', 'carriesTimes', 'runsTimes']) number('trade.json', id, kind, k, 0.01);
    for (const size of kind.sizes) for (const k of ['millions', 'carries', 'months']) number('trade.json', size.name, size, k, 1);
  }
  const { low: soonest, high: latest, prize: gift, ...wishing } = data.trade.wishes;
  if (soonest > latest) say('trade.json', 'wishes', '"low" must not be more than "high".');
  for (const k of ['first', 'lasts']) number('trade.json', 'wishes', wishing, k, 1);
  for (const k of ['cash', 'mood', 'confidence']) number('trade.json', 'wishes', gift, k);
  for (const w of data.worlds) {
    if (w.peopleLiveHere && !w.ware) say('worlds.json', w.id, 'people live here, so it needs a "ware" from trade.json that they make.');
    if (w.ware) mustExist('worlds.json', w.id, w.ware, data.trade.wares, 'ware');
    const { routePartner } = w.supplyLine ?? {};
    if (routePartner) mustExist('worlds.json', w.id, routePartner.world, data.worlds, 'world');
    for (const g of Object.keys(routePartner?.priceMillions ?? {})) if (w.supplyLine!.priceMillions[g] === undefined) say('worlds.json', w.id, `its partner sends "${g}", so the supply line needs a price for it too.`);
  }
  for (const j of data.townJobs) if (j.ware) mustExist('townJobs.json', j.id, j.ware, data.trade.wares, 'ware');
  // Guests: every wonder must point at something that exists.
  const { tours, newcomers, sales } = data;
  needs('tours.json', 'needs', tours.needs);
  for (const k of ['payTimes', 'guestsTimes', 'runsTimes', 'starPoints', 'most', 'mostStops', 'stopMonths']) number('tours.json', k, tours, k, 0.01);
  for (const k of ['homeMonths', 'changeMillions', 'greatWork', 'hotelMillions']) number('tours.json', k, tours, k);
  for (const k of ['millions', 'nextTimes', 'months', 'runs', 'yardSaves', 'sellsFor']) number('tours.json', 'liner', tours.liner, k);
  for (const k of ['eachMonth', 'backEachMonth', 'most']) number('tours.json', 'old', tours.old, k);
  for (const c of tours.cabins) {
    for (const k of ['guests', 'ticket', 'full']) number('tours.json', c.id, c, k, 0.01);
    if (c.full <= c.from) say('tours.json', c.id, '"full" must be more than "from".');
  }
  for (const w of tours.wonders) {
    number('tours.json', w.id, w, 'points', 0.1);
    if (w.at) mustExist('tours.json', w.id, w.at, data.worlds, 'world');
    if (w.land) mustExist('tours.json', w.id, w.land, data.exploring.landforms, 'kind of land');
    if (w.job) mustExist('tours.json', w.id, w.job, data.townJobs, 'main job');
    if (w.has) mustExist('tours.json', w.id, w.has, data.cargo, 'cargo');
    if (!w.at && !w.land && !w.job && !w.has) say('tours.json', w.id, 'it needs "at", "land", "job" or "has", so that it is somewhere.');
  }
  // Settlers: whatever they ask for must be possible on the world where they want to live.
  needs('newcomers.json', 'needs', newcomers.needs);
  mustExist('newcomers.json', 'to', newcomers.to, data.worlds, 'world');
  if (newcomers.low > newcomers.high) say('newcomers.json', 'groups', '"low" must not be more than "high".');
  for (const g of newcomers.groups) {
    for (const k of ['people', 'millions']) number('newcomers.json', g.id, g, k, 1);
    number('newcomers.json', g.id, g, 'eachMonth');
    needs('newcomers.json', g.id, g.needs);
    effects('newcomers.json', g.id, g.gives.effects);
    if (!g.gives.words || !g.home || !g.one) say('newcomers.json', g.id, 'it needs "one", "home", and "words" for what it gives.');
    for (const w of g.wants) {
      if ('has' in w) {
        mustExist('newcomers.json', g.id, w.has, data.cargo, 'cargo');
        const kind = data.cargo.find(c => c.id === w.has);
        if (kind && kind.onlyTo.length > 0 && !kind.onlyTo.includes(newcomers.to)) say('newcomers.json', g.id, `"${w.has}" cannot be built where they want to live.`);
      } else if ('job' in w) mustExist('newcomers.json', g.id, w.job, data.townJobs, 'main job');
      else if ('ware' in w) mustExist('newcomers.json', g.id, w.ware, data.trade.wares, 'ware');
      else if (!('mood' in w) && !('atMost' in w)) say('newcomers.json', g.id, 'a wish must use "has", "mood", "job", "ware" or "atMost".');
    }
  }
  // The shop: every look must be a number that rockets have.
  needs('sales.json', 'needs', sales.needs);
  for (const k of ['payTimes', 'ordersEach', 'showMillions', 'oldEachMonth', 'least', 'yardSaves', 'lacksTimes']) number('sales.json', k, sales.models, k);
  for (const id of Object.keys(sales.models.yardUses)) mustExist('sales.json', 'yardUses', id, data.materials, 'material');
  for (const t of sales.models.tastes) {
    if (t.looks.length === 0) say('sales.json', t.id, 'it needs at least one entry in "looks".');
    for (const x of t.looks) if (!['carries', 'price', 'seats', 'risk', 'landRisk'].includes(x.stat) || x.from === x.to) say('sales.json', t.id, 'each look needs a "stat" (carries, price, seats, risk or landRisk), and "from" and "to" must differ.');
    for (const x of t.can ?? []) if (!data.rocketParts.some(p => p.can.includes(x))) say('sales.json', t.id, `no rocket part has "${x}" in its "can" list.`);
  }
  for (const x of sales.models.prices) for (const k of ['times', 'from', 'orders']) number('sales.json', x.id, x, k);
  if (sales.ideas.low > sales.ideas.high) say('sales.json', 'ideas', '"low" must not be more than "high".');
  if (sales.ideas.buyers.length === 0) say('sales.json', 'ideas', 'somebody has to ask for them.');
  const { buyOut } = data.investors;
  needs('investors.json', 'buyOut', buyOut.needs);
  for (const k of ['shares', 'millions', 'nextTimes']) number('investors.json', 'buyOut', buyOut, k, 1);
  for (const k of ['perPerson', 'eachYear', 'confidence', 'cheers', 'science']) number('investors.json', 'buyOut', buyOut, k);

  for (const p of data.projects) {
    for (const k of ['months', 'millionsEachMonth', 'people', 'confidence', 'cheers', 'science']) number('projects.json', p.id, p, k);
    mustExist('projects.json', p.id, p.world, data.worlds, 'world');
    needs('projects.json', p.id, p.needs);
    effects('projects.json', p.id, p.effects);
    if (!Array.isArray(p.says) || p.says.length === 0) say('projects.json', p.id, '"says" must tell the player what it does.');
    for (const x of Object.keys({ ...p.uses, ...p.digs, ...(p.builds ? { [p.builds]: 1 } : {}) })) mustExist('projects.json', p.id, x, data.materials, 'material');
    const person = data.cargo.find(c => c.type === 'people');
    if (p.ship && person && p.ship.seats * person.tonnes > p.ship.carries) say('projects.json', p.id, `its ship has ${p.ship.seats} seats but carries only ${p.ship.carries} t. People weigh ${person.tonnes} t each, so it could never fly full.`);
    for (const [slot, id] of Object.entries(p.ship?.build ?? {})) if (!data.rocketParts.some(x => x.id === id && x.slot === slot)) say('projects.json', p.id, `its ship has no such ${slot}: "${id}".`);
  }
  for (const w of data.worlds) {
    number('worlds.json', w.id, w, 'travelMonths', 1);
    number('worlds.json', w.id, w.windows ?? {}, 'everyMonths', 1);
    for (const k of ['wide', 'deep']) number('worlds.json', w.id, w.map ?? {}, k, 3);
    for (const k of Object.keys(w.map.ground ?? {})) mustExist('worlds.json', w.id, k, data.terrain, 'kind of ground');
    if (w.opens) needs('worlds.json', w.id, w.opens);
    if (w.opens && w.independence) say('worlds.json', w.id, 'a world that has to pass the final test must be open from the start.');
    for (const x of [w.peopleFrom, w.supplyLine?.partner?.world]) if (x !== undefined) mustExist('worlds.json', w.id, x, data.worlds, 'world');
    for (const g of Object.keys(w.supplyLine?.partner?.priceMillions ?? {})) if (w.supplyLine!.priceMillions[g] === undefined) say('worlds.json', w.id, `its partner sends "${g}", so the supply line needs a price for it too.`);
    for (const x of w.road?.steps ?? []) mustExist('worlds.json', w.id, x.cargo, data.cargo, 'cargo');
    for (const x of w.ship.mustHave) if (!data.rocketParts.some(p => p.can.includes(x))) say('worlds.json', w.id, `no rocket part has "${x}" in its "can" list.`);
    for (const good of Object.keys({ ...w.stores, ...w.eachPersonBrings, ...w.supplyLine?.priceMillions, ...w.supplyLine?.keeps })) mustExist('worlds.json', w.id, good, data.goods, 'good');
    effects('worlds.json', w.id, w.localEffects);
    if (!['cost', 'investment'].includes(w.spendingIs)) say('worlds.json', w.id, '"spendingIs" must be "cost" or "investment".');
  }
  for (const t of data.technology) {
    number('technology.json', t.id, t, 'science', 1);
    mustExist('technology.json', t.id, t.row, data.science.rows, 'row in science.json');
    if (!Array.isArray(t.after)) say('technology.json', t.id, '"after" is missing. Write [] if nothing comes before it.');
    for (const a of t.after ?? []) mustExist('technology.json', t.id, a, data.technology, 'technology');
    if (goesRound(data, t.id)) say('technology.json', t.id, 'it comes after itself, so nobody could ever reach it. Check "after" and "needs".');
    needs('technology.json', t.id, t.needs);
    effects('technology.json', t.id, t.effects);
    if (t.on !== undefined) mustExist('technology.json', t.id, t.on, data.worlds, 'world');
  }
  for (const k of ['officeEachMonth', 'times', 'placeExplored', 'newPart']) number('science.json', k, data.science, k);
  for (const r of data.science.rows) if (r.opens) needs('science.json', r.id, r.opens);
  for (const p of data.solarSystem.places) {
    for (const k of ['job', 'note', 'problem', 'treasure'] as const) if (!p[k]) say('solarSystem.json', p.id, `it needs a "${k}".`);
    if (p.world !== undefined) mustExist('solarSystem.json', p.id, p.world, data.worlds, 'world');
    if (p.around !== undefined) mustExist('solarSystem.json', p.id, p.around, data.solarSystem.places, 'place');
    if (!p.trip) continue;
    for (const k of ['months', 'millions', 'risk', 'science', 'confidence']) number('solarSystem.json', p.id, p.trip, k, k === 'months' ? 1 : 0);
    mustExist('solarSystem.json', p.id, p.trip.card, data.choices, 'choice');
    for (const x of Object.keys(p.trip.uses)) mustExist('solarSystem.json', p.id, x, data.materials, 'material');
    if (!p.trip.postcard || !p.trip.arrives) say('solarSystem.json', p.id, 'its trip needs a "postcard" and words for when it "arrives".');
  }
  for (const w of data.solarSystem.ways) for (const k of ['people', 'fuelTimes', 'riskTimes', 'scienceTimes']) number('solarSystem.json', w.id, w, k);
  for (const f of data.science.firsts) {
    number('science.json', f.id, f, 'science');
    needs('science.json', f.id, f.needs);
  }
  for (const e of data.events) {
    for (const k of ['percentEachGap', 'monthsLow', 'monthsHigh']) number('events.json', e.id, e, k);
    mustExist('events.json', e.id, e.world, data.worlds, 'world');
    needs('events.json', e.id, e.needs);
    effects('events.json', e.id, e.effects);
    if (e.hits) mustExist('events.json', e.id, e.hits.cargo, data.cargo, 'cargo');
    if (e.ifWatched) {
      mustExist('events.json', e.id, e.ifWatched.by, data.satelliteParts, 'satellite part');
      effects('events.json', e.id, e.ifWatched.effects);
    }
  }
  const { slots, firstDesigns } = data.settings.rocket;
  for (const p of data.rocketParts) {
    for (const k of ['priceMillions', 'risk']) number('rocketParts.json', p.id, p, k);
    number('rocketParts.json', p.id, p, 'tonnes', -100);
    needs('rocketParts.json', p.id, p.needs);
    if (!Array.isArray(p.can)) say('rocketParts.json', p.id, '"can" is missing. Write [] if it makes nothing special possible.');
    if (!slots.includes(p.slot)) say('rocketParts.json', p.id, `"slot" must be one of ${slots.join(', ')}.`);
  }
  for (const d of firstDesigns) for (const slot of slots) if (!data.rocketParts.some(p => p.id === d.build[slot] && p.slot === slot)) say('settings.json', d.name, `its ${slot} is not a part in rocketParts.json.`);
  for (const m of data.investors.milestones) {
    number('investors.json', m.id, m, 'points');
    needs('investors.json', m.id, m.needs);
    if (m.world !== undefined) mustExist('investors.json', m.id, m.world, data.worlds, 'world');
  }
  for (const g of data.investors.goals.list) {
    for (const k of ['rewardMillions', 'up', 'down']) number('investors.json', g.id, g, k);
    needs('investors.json', g.id, g.needs);
    if (g.world !== undefined) mustExist('investors.json', g.id, g.world, data.worlds, 'world');
    if (g.good !== undefined) mustExist('investors.json', g.id, g.good, data.goods, 'good');
    if (!['people', 'fromEarth', 'satellites', 'buildings', 'jobs', 'losses'].includes(g.measure)) say('investors.json', g.id, '"measure" must be people, fromEarth, satellites, buildings, jobs or losses.');
    if (['people', 'fromEarth', 'buildings'].includes(g.measure) && !g.world) say('investors.json', g.id, 'it needs a "world".');
    if (g.measure === 'fromEarth' && !g.good) say('investors.json', g.id, 'it needs a "good".');
  }
  for (const e of data.emergencies) {
    for (const k of ['often', 'growsPercent', 'spreadPercent']) number('emergencies.json', e.id, e, k);
    for (const k of ['low', 'high', 'onePerPeople', 'strengthLow', 'strengthHigh']) number('emergencies.json', e.id, e.starts ?? {}, k, 1);
    for (const w of e.worlds) mustExist('emergencies.json', e.id, w, data.worlds, 'world');
    for (const g of [e.drains?.good, e.starts.makes]) if (g !== undefined) mustExist('emergencies.json', e.id, g, data.goods, 'good');
    needs('emergencies.json', e.id, e.needs);
    if (e.risk?.length !== 3) say('emergencies.json', e.id, '"risk" needs three numbers, for strength 1, 2 and 3.');
    if (!['flames', 'jets', 'sparks', 'rubble'].includes(e.look)) say('emergencies.json', e.id, '"look" must be flames, jets, sparks or rubble.');
  }
  mustExist('exploring.json', 'stuckCard', data.exploring.stuckCard, data.choices, 'choice');
  for (const l of data.exploring.landforms) number('exploring.json', l.id, l, 'riskTimes');
  for (const l of data.exploring.lands) mustExist('exploring.json', 'lands', l.world, data.worlds, 'world');
  for (const f of data.exploring.finds) {
    mustExist('exploring.json', f.id, f.world, data.worlds, 'world');
    for (const k of ['from', 'count']) number('exploring.json', f.id, f, k, 1);
    for (const on of f.on) mustExist('exploring.json', f.id, on, data.exploring.landforms, 'landform');
    if (f.card) mustExist('exploring.json', f.id, f.card, data.choices, 'choice');
    if (!f.card === !f.brings) say('exploring.json', f.id, 'it needs either a "card" or "brings".');
    for (const g of Object.keys(f.brings?.goods ?? {})) mustExist('exploring.json', f.id, g, data.goods, 'good');
  }
  const { wear } = data.settings;
  for (const k of ['years', 'step', 'millionsForEachBuilding', 'asksAt', 'badAt']) number('settings.json', 'wear', wear, k, 1);
  for (const k of ['workTimes', 'breaksTimes']) number('settings.json', 'wear/worst', wear.worst, k);
  for (const k of ['cashAboveMillions', 'ifNobodyLivesThereMillions', 'moreForEachPersonMillions', 'mostPeople']) number('investors.json', 'payout', data.investors.payout, k);
  for (const w of data.worlds) if (w.independence) {
    number('worlds.json', `${w.id}/prize`, w.independence.prize, 'millions');
    number('worlds.json', w.id, w.independence, 'thenCostsTimes');
  }
  const { levels, strike } = data.settings.mood;
  if (levels[0]?.from !== 0) say('settings.json', 'mood', 'the first level must start "from" 0.');
  for (const l of levels) effects('settings.json', l.id, l.effects);
  for (const l of data.levels) effects('levels.json', l.id, l.effects);
  if (!data.levels.some(l => l.effects?.length === 0)) say('levels.json', 'effects', 'one level must have no effects, because the other files describe it.');
  mustExist('settings.json', 'mood', strike.world, data.worlds, 'world');
  mustExist('settings.json', 'mood', strike.card, data.choices, 'choice');
  for (const r of data.townRules) {
    if (!r.options.some(o => o.id === r.usual)) say('townRules.json', r.id, '"usual" must be the id of one of its options.');
    for (const o of r.options) {
      number('townRules.json', `${r.id}/${o.id}`, o, 'mood', -100);
      effects('townRules.json', `${r.id}/${o.id}`, o.effects);
    }
  }
  mustExist('settings.json', 'start', data.settings.start.firstMission.mission, data.missions, 'job');
  return problems;
}

/** Every "thing.number" that an effect could change, for spelling suggestions. */
function allPlaces(data: GameData): string[] {
  const out: string[] = [];
  const walk = (x: unknown, path: string) => {
    if (typeof x === 'number') out.push(path);
    else if (x && typeof x === 'object' && !Array.isArray(x)) for (const [k, v] of Object.entries(x)) walk(v, `${path}.${k}`);
  };
  for (const list of [data.cargo, data.goods, data.worlds, data.missions, data.rocketParts, data.satelliteParts, data.events] as { id: string }[][]) for (const x of list) walk(x, x.id);
  walk(data.settings, 'settings');
  walk(data.market, 'market');
  walk(data.trade, 'trade');
  walk(data.tours, 'tours');
  walk(data.newcomers, 'newcomers');
  walk(data.sales, 'sales');
  walk(data.holidays, 'holidays');
  walk(data.beams, 'beams');
  walk(data.tankers, 'tankers');
  return out;
}

function closest(word: string, list: string[]): string {
  let best = '';
  let least = Infinity;
  for (const x of list) {
    const d = distance(word.toLowerCase(), x.toLowerCase());
    if (d < least) [best, least] = [x, d];
  }
  return best && least <= Math.max(3, word.length / 3) ? ` Did you mean "${best}"?` : '';
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** True if an idea can only be reached by finishing it first. */
function goesRound(data: GameData, id: string): boolean {
  const reached = new Set<string>();
  for (let more = true; more; ) {
    more = false;
    for (const t of data.technology) {
      if (reached.has(t.id)) continue;
      const before = (t.after ?? []).length === 0 || t.after.some(a => reached.has(a));
      if (!before || !(t.needs ?? []).every(n => !('tech' in n) || reached.has(n.tech))) continue;
      reached.add(t.id);
      more = true;
    }
  }
  return !reached.has(id);
}
