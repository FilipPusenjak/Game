import type { GameData, World } from './types';

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 1 for January to 12 for December. */
export function calendarMonth(data: GameData, month: number): number {
  return ((data.settings.start.calendarMonth - 1 + month - 1) % 12) + 1;
}

export function yearOf(data: GameData, month: number): number {
  return data.settings.start.year + Math.floor((data.settings.start.calendarMonth - 1 + month - 1) / 12);
}

export function monthName(data: GameData, month: number): string {
  return `${NAMES[calendarMonth(data, month) - 1]} ${yearOf(data, month)}`;
}

export function shortMonth(data: GameData, month: number): string {
  return `${NAMES[calendarMonth(data, month) - 1].slice(0, 3)} ${yearOf(data, month)}`;
}

export function isJanuary(data: GameData, month: number): boolean {
  return calendarMonth(data, month) === 1;
}

/** How many Januaries have come since the game began. */
export function januariesSoFar(data: GameData, month: number): number {
  return yearOf(data, month) - data.settings.start.year;
}

export function windowOpen(world: World, month: number): boolean {
  return month >= world.windows.firstMonth && (month - world.windows.firstMonth) % world.windows.everyMonths === 0;
}

/** The first window at or after this month. */
export function nextWindow(world: World, month: number): number {
  const { firstMonth, everyMonths } = world.windows;
  if (month <= firstMonth) return firstMonth;
  return firstMonth + Math.ceil((month - firstMonth) / everyMonths) * everyMonths;
}
