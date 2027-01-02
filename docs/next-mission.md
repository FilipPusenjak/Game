# The next mission: the fleet

## What is agreed
- **In one line:** land several ships in one window. One is damaged. Choose the order.
- **What came before:** on day ten of the storm Earth said that four ships are on their way, which cannot turn round. `kept.dark.heard` says whether the player heard it. Whoever had the radio off is surprised by them, and that has to be felt: less time to get ready, or fewer choices.
- **What is carried over** (`src/epic/keep.ts`): where the Resolute stands, who is alive, how much water there is, if the garden lives.
- **What comes after it:** the cave (a cavern big enough for a city), then the missed window (26 months without help). Between missions the player will build the base and choose what the next ships bring. That is agreed but not built, and the fleet is the natural place for it to begin, because from here on there are more than a dozen people.
- All "Rules for every mission" in `CLAUDE.md` hold.

## The plan (the owner has seen it, and decided: **building the base is a step of its own after the fleet**)
The player stands on the ground in a suit, and ships as tall as towers come down above them. About fifteen minutes. The last page shows who and what has arrived, and nothing is built in this mission.

| Part | What one does |
|---|---|
| The ground | Push the stones off two more landing places with a blade on the rover, and set up their beacons on foot. Whoever heard Earth on day ten has time for both, and whoever did not has time for one |
| The board | Fuel, people, cargo and damage of every ship. Choose who comes next, or let all of them go round once more to clear the other place. Every round costs every ship fuel |
| Tern | Nobody aboard, a second reactor. Its computer is dead: steered from below, looking up at it, and the longer it waits, the later it obeys |
| Halcyon | 14 people. Its pilot sees only dust: hold a light on it, say when to burn, and run before the fire arrives |
| Meridian | 10 people. One engine is dead and its pilot is hurt: flown by radio, and every burn pushes it to one side. It loses the most fuel while it waits |
| Anselm | 8 people and hardly any fuel: it lights its engines once |
| The last ship | There is no good place left. It leans, and one holds it with the winch of the rover while people climb out |

- **The real choice is who goes last**, to the raw ground: people, who can die there, or the reactor that the city will need. Whoever crashes on a good place blocks it for the others.
- **Step 1 is done, the rules** (`rules/fleet.ts`, `arrive.ts`, `plough.ts`, `lean.ts`, `data/fleet.json`, `tests/fleet.test.ts`, measured with `scripts/epic/fleets.ts`). The computer brings everybody down from every landing place and in every order of the ships. Slow hands (0.4 seconds late) do too. Half a second late, and with the ships in a bad order, it can go wrong when one lets them go round again and again: then the Meridian and the Anselm run dry. The board has to say that clearly.
- **Found while measuring:** the Halcyon first landed well without any light, so the lamp was no use. And at first there was time for both places even without having heard Earth, so it cost nothing.
- **What the repair chat said about this plan**, and what follows from it:
  - Four kinds of landing and a finale may be too much to learn in fifteen minutes. The owner has been asked if the Anselm should come down by itself, as something to watch. Its fuel still counts at the board.
  - Pushing stones must not be a slow beginning: fewer stones, and a ship in the sky from the first moment.
  - From below it is hard to judge where a ship will land: a light on the ground shows it, with a line up to the ship and its height.
  - Why a rover can hold a ship: it is nearly empty, weighs a third on Mars, and stands almost upright. At six degrees, two tons of pull at its nose are enough. The rover needs an anchor in the ground, and one has to see that.
- **From what the owner said about the water and the storm:** one sees every job being done and does not only press a key. Nothing comes out of nowhere: a ship is a point of light long before it is above one. No hard cuts between the board, the ground and the ships. The last ship gets a proper ending, upright and propped up. Nobody counts aloud all the time, and labels are written the way people talk (never "air of Luis"). Pictures must be sharp.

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
