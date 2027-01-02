# The first Mars chapter, in the toy look (`/3d`)

Moved here from CLAUDE.md, word for word. It stays online until the new chapter at `/epic` is better, and is not changed any more.

**How the first day works (step 1).** About ten minutes, in one go or as three parts from the first page, with up to three stars each.
- **Landing.** The ship falls, Space burns, W A S D lean it as seen from the camera. A landing slower than 5 in the middle of the ring is a good one, 9.5 breaks the ship. A crash was "only a rehearsal", and one tries again at once. Near the ground the ship stands itself up, because in the measurements 22 of 60 slow-handed computer pilots tipped over. Now none of them does.
- **The town.** Six crates for eight people. The ground matters: ice, high ground and neighbours. Before a building is placed, a label shows what it gives there and why. Drones carry the crates, and the buildings unfold. Everything can be moved. Homes beside the loud ice works cost a star, and homes beside the greenhouse earn one.
- **Evening and night.** The blue sunset of Mars, and a call from Vane, who was first and has lost a robot.
- **The drive.** Seven crystals in the canyon, and at its end Percival, Vane's robot, and ground that breathes. A dust storm comes. One of three choices: take Percival along (slower), take his battery (quicker), or measure the warm air first (3 seconds lost).
- **The race home.** The storm moves at 11.2 m a second, and stands 84 m behind at the start. A good driver stays 40 to 80 m ahead, a slow one gets caught and is fetched by Uma with a rope. Nobody dies.
- Afterwards one can walk the camera round the town, talk to everybody, and drive about.

**The Mars chapter (step 2).** Chosen out of five designs and three critics.
- **In one sentence:** you are the pilot; eight people have eight beds and none is yours, because you are to fly home at the next window; the chapter ends when your window is lit too. So the missed window of the title is the player's own.
- **Over and over:** wake up, get out, play one big thing by hand, choose two of four boxes and place them, ring the supper bell. Everybody sits down, Uma counts ("Eight. And the pilot is in the ship."), windows light up, and five months pass. Time never passes by itself. Every evening saves the game. About two to two and a half hours.
- **Mars has no air, and one sees it.** Nothing burns outside, and nobody is out there without a helmet. (The owner did not like the camp fire, "because it's not at all realistic".) Up to ten people eat round Tom's electric cooker under a heat lamp, with warm flasks that have a hose to the helmet. Later they sit in the golden nose, and from about a dozen people on in a see-through hall full of air (`scene/hall.ts`), which is blown up for the evening and has a door with a lock. At the feast it stands over the dance floor until the dance begins.
- **Four signs to read, and no more:** an orange lamp (the next big thing, exactly one), a blue lamp (a wish one may fulfil, two at most), golden windows (a home where all three wishes are true), a red house (made on Mars; cream ones came from Earth). No money, no science, no mood numbers. Nobody dies on Mars, and nobody leaves.
- **The town:** homes want three things, always the same: quiet, something green, a yard. An empty square with buildings on three sides gets a glass roof by itself, and its neighbours decide what it becomes (orchard, long table, playground, ice rink, washing yard). Moving a building is always free. One of the four boxes is always what the town lacks most.
- **The same keys everywhere:** W A S D, Shift runs, Space jumps, brakes or burns, E does what stands on the screen, F in and out of the rover, B builds.

| Day | Month | The big thing by hand |
|---|---|---|
| 0 | 0 | The first day: land, build, race the storm |
| 1 | 5 | Learn to walk and jump; tow the golden nose of the wreck home, it becomes the canteen |
| 2 | 10 | Tow an iron star out of its crater; it becomes the supper bell, and the kiln makes red houses |
| 3 | 15 | Drive inside the shadow of a moon and collect stones that shine only in the dark |
| 4 | 20 | The Lung: down into the cave that breathes |
| 5 | 26 | Land ship two at night, too heavy: throw one thing out |
| 6 | 31 | Stones at night: find and patch the holes, on foot |
| 7 | 36 | Lead a dust devil over the solar fields with one's own tracks |
| 8 | 41 | Race against Vane, whose car has already driven the race |
| 9 | 46 | The feast, and bad news for Tom |
| 10 | 52 | Ship three, and the window home. "Where to?" "Home." Nothing starts. "You are there." |
| 11 | 65 | The list: is there enough for everybody, without help? |
| 12 | 78 | "Do not come" |
| 13 | 83 | The ground does not breathe. Down, and blown out of the ground |
| 14 | 90 | The long dark: lamps out house by house, Uma on the rope, Percival's battery, a birth |
| 15 | 97 | Sun. Digging out |
| 16 | 104 | Land the last ship with the keys of the first minute, in a ring of people with lamps. Vane. "Have you eaten?" The last count: "All in." |

- **Rules of taste:** every sad line has a dry one right behind it. Nobody ever says what a scene means. Nothing may look like a list of errands. From the open hatch to the last curtain at most five minutes.
- **For Europa:** in the cave there is a warm lake and a flat stone like a laid table, and no life. Nothing there may look as if somebody lived there, or Europa loses its big moment.

**How its code is organised** (`src/game3d`, with its page in `3d/index.html` and its own `vite.3d.config.ts`; `npm run build` makes all three pages)

| Folder | What is in it |
|---|---|
| `rules` | The land, the flight, walking, driving, the rope, the town, the boxes, and the rules of every big moment. No pictures, no browser, no clock, no chance. Everything by hand and every autopilot goes through the same functions. `game.ts` holds the chapter as it is saved |
| `data` | `mars.json` (buildings, yards, boxes, who arrives when), `people.json` (the 36 people, their small talk), `chapter.json` (every word of the days 1 to 16), `story.json` (the first day), `looks.json` (faces, suits, sizes), and words for landings and the rope |
| `story` | What happens when. `main.ts` is the first page, a new game and going on. `days.ts` has one small script for each day. `moments` holds the big things by hand, `wishes` the blue ones, `supper.ts` the evening, `roam.ts` being free between them, `bench.ts` the four boxes, `home.ts` who stands where |
| `modes` | Ways of playing: walking, driving, building, landing, and those that belong to one moment. Each has its keys, its camera and its card |
| `scene` | The pictures, with three.js: stage (camera, sun, sky, last touches), ground, places, houses, people, rope, dust, lights |
| `hud` | The cards over the picture (React) |
| `tones`, `music.ts`, `sound.ts` | The music as notes, the instruments, short sounds, lasting sounds and voices. `tune()` picks the music, `layers()` how many people play it, `ding()` makes a short sound, `speak()` lets somebody talk |
| `play.ts`, `world.ts`, `flow.ts` | The director, everything that exists on Mars, and how a script can wait, ask, play and go on |
| `tryouts` | Single parts that can be opened alone: `#try=day4` at the end of the address, or `#try=sounds`. `robot.ts` plays the whole chapter to test it |

- A script of the story is a list of steps (`function*`): `yield 1.2` waits, `yield* p.say(...)` lets somebody speak, `yield* p.play(new Walking(...))` lets the player play. It ends cleanly when somebody goes back to the first page.
- Anything that is told "in a moment" goes through `later()`, which follows the clock of the game, so a pause or a new start cannot mix up the story.
- Models are glued together, or the picture gets slow. All houses of the town are drawn in one go (`Pile` in `clay.ts`). The picture becomes simpler by itself on a slow computer (`pace`).
- With `#test` at the end of the address, the page does not run by itself, and a script can play it step by step (`window.play`).
- The game is kept every evening and after every big thing, under `missed-window-3d` in the browser. `check` in `rules/game.ts` refuses a broken one. A big moment that is played again from the first page changes nothing but the stars.
- `tests/game3d*.test.ts` check the rules, the words (nobody speaks longer than two lines, everybody has something to say), the buildings and the sounds.
