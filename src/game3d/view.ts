// What the cards on the screen show. The game fills this in about twenty times a second.
import type { Choice } from './flow';
import type { Line } from './rules/tell';
import type { Sums, Wishes } from './rules/town';

export interface Tip { x: number; y: number; title: string; lines: Line[]; good: boolean; /** the three lamps of a home, if it stood there */ lamps?: Wishes }
/** What happens if this lamp goes out: how many lamps it saves, and how many households are guests here. */
export interface LampTip { x: number; y: number; title: string; text: string; lamps: number; guests?: number }
/** One of Uma's four boxes, and where it is on the screen. */
export interface OnBench { id: string; x: number; y: number; taken: boolean; most: boolean }
/** What hangs on the rope, and how. */
export interface Tow { tight: number; out: number; ahead: boolean; /** it is quicker than the rover */ comes: boolean; winds: boolean; stuck: boolean; name: string }
/** The soup: how full and how hot it is, 0 to 1, how it stands in the pot, and whether some of it has just gone over the edge. */
export interface Pot { full: number; hot: number; lean: number; side: number; spills: number }
export type Card =
  | {
    kind: 'flight'; high: number; sink: number; side: number; off: number; fuel: number; burn: boolean; pilot: boolean;
    /** a gust that blows, or comes in a second: to the right and up on the screen */
    wind?: { x: number; y: number; now: boolean } | null;
    /** seconds in the air, and how many seconds one is ahead of one's own best flight */
    time?: number; lead?: number | null;
    /** something has to be thrown out: three cards, and how much of the time is left, 0 to 1 */
    cargo?: { left: number; cards: Choice[] } | null;
    /** flown from a small screen on the ground. After a crash it shows only snow. */
    remote?: 'on' | 'snow';
    /** only height and speed, because nobody knows where the ring is */
    bare?: boolean;
    /** the keys are known by now, and the picture needs the room */
    still?: boolean;
    /** who else could fly it */
    helper?: string;
  }
  | {
    kind: 'build'; sums: Sums; people: number; tray: { id: string; n: number }[]; left: number; picked: string | null; tip: Tip | null; ready: boolean; done: string; helper: boolean;
    first: boolean; /** people when the next ship is here */ soon: number; /** one for each home: golden or not */ homes: boolean[];
    /** a building that stood already is in the hand */ moves: boolean; /** it may go back to Uma */ back: boolean;
    atBench: boolean; bench: OnBench[] | null; /** how many boxes may still be taken, for the way back to the bench */ toBench: number | null; uma: boolean;
  }
  | {
    kind: 'drive'; speed: number; power: number | null; far: number | null; to: string; stones: number; all: number; behind: number | null; pilot: boolean | null; stuck: boolean; free: boolean;
    /** something can be hooked from here, or only if one turned round */ hook: 'yes' | 'front' | null; rope: Tow | null; /** seconds in the air, after a good jump */ air: number | null;
    /** who else could drive, such as "Let Noor drive" */ helper?: string; /** stones that were found do not stand against all there are, but bring stars */ stars?: number; /** what is counted, a stone if nothing else is said */ icon?: string; /** the keys point to where it should go, and the mouse turns the view */ drag?: boolean;
    /** an open pot of soup on the roof */ soup?: Pot | null;
  }
  | {
    /** holding on to something that wants to throw one off: -1 to 1, and how much is done */
    kind: 'hold'; lean: number; done: number; /** the key that helps now: -1 left, 1 right */ press: number; pilot: boolean; helper: string; off: boolean;
  }
  | {
    kind: 'race'; state: 'up' | 'count' | 'race' | 'done'; round: number; rounds: number; first: boolean; /** metres between the two */ gap: number; time: number; best: number | null;
    /** where both are, for the small map */ me: [number, number]; her: [number, number]; ghost: [number, number] | null;
    /** what the hands could do now, until one knows it */ tip: 'gas' | 'left' | 'right' | 'hold' | 'go' | 'spin' | null;
    /** how ripe the slide is: its colour, and how much of the way to blue */ level: number; charge: number; push: boolean;
    wrong: boolean; off: boolean; pilot: boolean; helper: string | null; toast: { text: string; small: string; n: number } | null; learnt: boolean;
  }
  /** the long dark: too many lamps, a rope in the wind, and a slow walk */
  | {
    kind: 'dark'; at: 'lamps'; uses: number; gets: number; all: number; /** the fuse gets warm, or has gone */ much: boolean; out: boolean; rounds: number; quiet: boolean;
    tip: LampTip | null; auto: string; pilot: boolean; words: Record<string, string>;
  }
  | { kind: 'dark'; at: 'rope'; /** a gust comes, or blows */ gust: 'soon' | 'now' | null; firm: boolean; /** on the way home: which hand comes next, and whether that is still new */ hand: 'left' | 'right' | null; learns: boolean; keys: boolean; pilot: boolean; words: Record<string, string> }
  | { kind: 'dark'; at: 'walk'; keys: boolean; pilot: boolean }
  | { kind: 'dark'; at: 'do' }
  /** something small that one does with one's hands: which keys, how far it is, and who else could do it */
  | { kind: 'hand'; hints: [key: string, what: string][]; bar: number | null; pilot: boolean | null; helper: string; mine: string; /** other buttons: a key, and its words */ buttons?: [code: string, key: string, label: string][] }
  | { kind: 'look' }
  /** hanging under an umbrella */
  | { kind: 'sail'; pilot: boolean; keys: boolean }
  /** one thing to do in a picture. hold: how far it is, 0 to 1, if the key has to be held. count: the steps of a ladder */
  | { kind: 'press'; key: string; says: string; hold: number | null; held: boolean; count: string | null; pilot: boolean | null; helper: string }
  /** the dance at the feast. now: this is the moment to press. learns: the keys are still new */
  | { kind: 'dance'; high: number; best: number; now: boolean; learns: boolean; pilot: boolean }
  /** keys: which of them somebody has tried already, while they are shown */
  | { kind: 'walk'; rover: boolean; pilot: boolean | null; keys: { walk: boolean; run: boolean; jump: boolean; look: boolean } | null };
export type CardOf<K extends Card['kind']> = Extract<Card, { kind: K }>;

/** The lamp of something one can do: on the screen, or at its edge, pointing there. */
export interface Mark { x: number; y: number; kind: 'orange' | 'blue'; far: number; edge: number | null }

/** A page in the middle of the screen, with buttons. */
export interface Page {
  title: string;
  /** a line with stars, or with a word behind it */
  rows?: { name: string; note?: string; stars?: number }[];
  text?: string;
  /** a field to type a name in, with a suggestion that is taken if nobody types */
  input?: { most: number; empty: string };
  /** it lies at the lower edge, because there is something to look at behind it */
  low?: boolean;
  /** the last page: what has become of everybody, and some numbers */
  fates?: { people: { who: string; name: string; text: string }[]; numbers: { n: string; of: string }[] };
  buttons: { id: string; label: string; quiet?: boolean }[];
}

export interface View {
  /** the first page: what is kept, and which moments can be played again */
  front: { kept: string | null; open: { id: string; name: string; stars: number | null }[] } | null;
  /** the first page is open */
  title: boolean;
  paused: boolean;
  say: { who: string; /** how the town calls them */ name: string; text: string; shown: number; waits: boolean } | null;
  choices: Choice[] | null;
  page: Page | null;
  goal: string | null;
  card: Card | null;
  marks: Mark[];
  /** the words behind the E key */
  hint: string | null;
  /** the best stars so far */
  best: Record<string, number>;
  /** the words on the small button that ends what one is doing */
  leave: string | null;
  caption: { big: string; small: string; low?: boolean } | null;
  /** this scene can be skipped */
  skip: boolean;
  /** the picture was made simpler for a slow computer */
  simple: boolean;
}
