// @vitest-environment jsdom
// Opens the real screen with a game in a certain state, and looks for the button that leads on.
// The owner once sat in front of an emergency whose only way forward was below the edge of the screen.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { begin } from '../src/sim/alarms';
import { emergencyOf, fingerprint, placeAll, troubled, withTowns, worldOf, type GameState, type Machine } from '../src/sim';
import { App } from '../src/ui/App';
import { data, playAt } from '../src/ui/data';
import { SAVE } from '../src/ui/useGame';
import { town } from './helpers';

beforeAll(() => {
  // A browser that knows nothing about scrolling, and somebody who wants no movement.
  window.matchMedia = (() => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = () => {};
});
beforeEach(() => playAt('normal'));
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const open = (game: GameState) => {
  localStorage.setItem(SAVE, JSON.stringify({ version: fingerprint(data), game, moves: [], older: true }));
  render(createElement(App));
};
const now = (): GameState => JSON.parse(localStorage.getItem(SAVE)!).game;
/** The buttons that stand where "Go on" stands, and can be pressed. */
const ahead = () => [...document.querySelectorAll<HTMLButtonElement>('.top .go button')].filter(b => !b.disabled).map(b => b.textContent);
const press = (name: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole('button', { name })));

/** A company with a town on Mars and a port on Ceres, where a cable has burned through and the dock is broken. */
const sparks = (id = 'shortCircuit'): GameState => {
  const s = town(80);
  s.passed = [{ world: 'mars', month: 180, alive: 110, of: 112 }];
  const rules = withTowns(data, s);
  const list = { habitat: 3, waterPlant: 2, reactor: 4, iceWorks: 2, gravityWheel: 1, dock: 2, explorer: 1 };
  const machines: Machine[] = Object.entries(list).flatMap(([cargo, n]) => Array.from({ length: n }, (_, i) => ({ id: `ceres/${cargo}/${i + 1}`, cargo, arrived: 185, spot: null, perks: '', outUntil: 0, hitBy: null, repair: cargo === 'dock' ? { tonnes: 3, months: 4 } : null })));
  const c = s.colonies.ceres;
  s.colonies.ceres = { ...c, people: 24, machines, flightsSent: 1 };
  placeAll(rules, worldOf(rules, 'ceres'), s.colonies.ceres);
  begin(rules, s, emergencyOf(rules, id), 'ceres');
  return s;
};

describe('the place where "Go on" stands', () => {
  test('always has a button that leads on, in an emergency too', async () => {
    for (const id of ['shortCircuit', 'fire', 'holes']) {
      open(sparks(id));
      let hours = 0;
      for (let i = 0; i < 90 && now().alarm; i++) {
        const { teams, hour } = now().alarm!;
        expect(ahead()[0]).toBe(teams > 0 ? 'Send a team' : 'An hour passes');
        // Nothing else is needed: this button, and the first thing that the chosen building offers.
        if (teams === 0) {
          await press('An hour passes');
          hours += 1;
          if (now().alarm) expect(now().alarm!.hour).toBe(hour + 1);
        } else {
          await press('Send a team');
          const order = document.querySelector<HTMLButtonElement>('.alarm .order:not([disabled])');
          expect(order).not.toBeNull();
          await act(async () => void fireEvent.click(order!));
          expect(now().alarm?.teams ?? -1).not.toBe(teams);
        }
      }
      expect(now().alarm).toBeNull();
      expect(hours).toBeLessThanOrEqual(data.settings.emergencies.mostHours);
      await press('All right');
      expect(ahead()).toEqual(['Go on', 'Just one month']);
      await press('Just one month');
      expect(now().month).toBe(193);
      cleanup();
    }
  });
  test('sends a team to the biggest trouble, unless the player has chosen a building', async () => {
    const s = sparks('holes');
    const spots = troubled(s.alarm!);
    spots.forEach((i, n) => (s.alarm!.at[i] = { strength: n === 1 ? 3 : 1, worst: 3, trapped: 0 }));
    open(s);
    await press('Send a team');
    expect(document.querySelector('.alarm .target h3')!.textContent).toMatch(/out of control$/);
    await press(/^All \d buildings$/);
    await act(async () => void fireEvent.click(document.querySelectorAll('.alarm .spots button')[0]));
    await press('Send a team');
    expect(document.querySelector('.alarm .target h3')!.textContent).toMatch(/small$/);
  });
  test('leads back to an emergency from everywhere, and nothing else on the way', async () => {
    open(sparks());
    await press('Mars');
    expect(ahead()).toEqual(['Emergency']);
    await press('Emergency');
    expect(ahead()[0]).toBe('Send a team');
  });
  test('shows again how a game ended, after a look around', async () => {
    const s = town(80);
    s.outcome = { kind: 'bankrupt', month: s.month, title: 'Your company is bankrupt', why: [] };
    open(s);
    await press('Look around');
    expect(screen.queryByRole('dialog', { name: 'Your company is bankrupt' })).toBeNull();
    expect(ahead()).toEqual(['How it ended']);
    await press('How it ended');
    expect(screen.queryByRole('dialog', { name: 'Your company is bankrupt' })).not.toBeNull();
  });
});
