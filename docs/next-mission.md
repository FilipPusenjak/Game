# The next mission: the fleet

## What is agreed
- **In one line:** land several ships in one window. One is damaged. Choose the order.
- **What came before:** on day ten of the storm Earth said that four ships are on their way, which cannot turn round. `kept.dark.heard` says whether the player heard it. Whoever had the radio off is surprised by them, and that has to be felt: less time to get ready, or fewer choices.
- **What is carried over** (`src/epic/keep.ts`): where the Resolute stands, who is alive, how much water there is, if the garden lives.
- **What comes after it:** the cave (a cavern big enough for a city), then the missed window (26 months without help). Between missions the player will build the base and choose what the next ships bring. That is agreed but not built, and the fleet is the natural place for it to begin, because from here on there are more than a dozen people.
- All "Rules for every mission" in `CLAUDE.md` hold.

## What is not decided yet
Work these out first, and show the owner a short plan in plain English before building. These are ideas, not promises:
- What one does by hand that is new. Landing was played in the fall, so four more of the same would be dull. Each ship should need something else: one with a dead engine, one in the dark, one that has to come down on a beacon that somebody must set up on the ground first.
- What makes the order a real choice: fuel that runs out in orbit, who and what is on board, and a pad that a crash would block for the others.
- Where one stands: in the ships, on the ground with lamps and a radio, or both.
- How many can be saved by somebody who plays well. The computer must always save everybody.

## How a mission was built until now
It went well twice in this order. Each step is a commit that runs.
1. **Rules first**, without pictures: `src/epic/rules/<name>.ts`, with its numbers in `src/epic/data`. One state, one function that moves it on by a moment, one that plays it (`helper`), `castOf`, and `startOf` for every part. They use no browser, no clock and no chance.
2. **Measure it**: a copy of `scripts/epic/storms.ts`. First the computer, from many landing places and with many people dead, then slow hands (0.4 seconds late).
3. **Pictures**: what stands around goes into a file like `missions/haven.ts`, the telling into one like `missions/dark.ts`. Take pictures at twice the size, look at each of them, and mend what looks cheap.
4. **Story and sound**: every word in `data/words.json`, two lines at most for anybody. Every sad line has a dry one right behind it, and nobody says what a scene means.
5. **Around it**: the first page with "Skip ahead to ...", the saved game with its check, the last card, and the way on from the storm (its card says "This is as far as the story goes for now").
6. **Try it in the real page**: the computer to the end, slow hands with real keys, all missions opened once, triangles in every part.
7. **Tests** in `tests/epic.test.ts` like those of the storm, then the details in `docs/epic-missions.md`, the table in `CLAUDE.md`, and this file for the mission after it.

Good examples to copy from: `rules/dark.ts`, `missions/dark.ts`, `missions/haven.ts`, and for the landing `rules/descent.ts` and `missions/fall.ts`.

## Later: the big graphics round
The owner played everything up to the storm and sent a list. What could be mended at once is done (see "The owner's first list" in `epic-missions.md`). These were put off on purpose, in the owner's words "a lateer". They are one job of their own, for all missions together, and not part of the next mission:
- **The horizon is too low poly.** The far land (36 km, `ground.ts`, `relief.ts`) needs finer shapes and a better edge.
- **The coming storm does not look good enough** (`wall.ts`): the wall of dust in the field, before it arrives. It should be darker, deeper and always moving, with a foot that swallows the ground.
- **Everything should look better in general**: light, ground close by, metal, faces of rock. Keep under 1.4 million triangles, and try it on a laptop.
- A faint bright line at the very top of the gully, when one looks up from the rope to the edge.

## Rules that came out of that list
- Nobody presses E and it has simply happened. Every new action gets a short movement in `ACTS` (`doing.ts`).
- No hard jump from one place to another. Something has to be seen between them, or the picture goes dark for a moment and says how much time has passed.
- Whatever falls or comes has to be seen from where it starts.
- People speak like a crew: short, with "don't" and "it's", hardly any "Commander", no numbers of people being counted, nothing that sounds like a saying. Read every line aloud.
