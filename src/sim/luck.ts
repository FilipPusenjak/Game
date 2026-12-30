// Every piece of luck in the game comes from here.
//
// Each roll is worked out from four things joined together: the game's luck
// number, the kind of event, the month, and the permanent name of the thing it
// happens to. There is no running sequence, so changing one decision never
// shifts luck that has nothing to do with it, and the same luck number with the
// same decisions always gives exactly the same game.

/** A number from 0 up to (not including) 1. */
export function roll(luck: string, event: string, month: number, name: string): number {
  const text = luck + '|' + event + '|' + month + '|' + name;
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  a = Math.imul(a ^ (a >>> 15), 2246822507) ^ (b >>> 7);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}

/** True this many times in a hundred. */
export function happens(percent: number, luck: string, event: string, month: number, name: string): boolean {
  return percent > 0 && roll(luck, event, month, name) * 100 < percent;
}

/** A whole number from low to high, both included. */
export function wholeNumber(low: number, high: number, luck: string, event: string, month: number, name: string): number {
  return low + Math.floor(roll(luck, event, month, name) * (high - low + 1));
}
