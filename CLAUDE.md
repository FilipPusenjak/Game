# Missed Window: agreed design

A browser prototype of a space company management game. The owner cannot code:
explain every decision in plain English, in chat and in commit messages.

## Where everything stands
This file is read at the start of every chat, so it stays short. Everything else has its own file. **Read one only when the work touches it.**

| File | What is in it | Read it when |
|---|---|---|
| `docs/next-mission.md` | What the next mission has to do, and how to build a mission | Building the next mission |
| `docs/epic-missions.md` | The missions that are built (`/epic`): every part, every number, what was found | Changing one of them, or building the next |
| `docs/mars-toy-chapter.md` | The first Mars chapter in the toy look (`/3d`) | Changing `src/game3d` |
| `docs/old-game.md` | The whole old game (`/`): all eight worlds, rules, balance, measurements | Changing `src/sim`, `src/ui`, `src/data` or `src/bots`, or looking for what a world is about |
| `scripts/epic/README.md` | Tools that play the page, take pictures and try slow hands | Building or checking a mission |

Three pages are online at https://missed-window.vercel.app: the old game at `/`, the toy chapter at `/3d`, and **the new one that is being built at `/epic`**.

## How to work here
- **One chat for one mission or one list of mistakes.** At most two chats at the same time, and only one of them puts things online at a time.
- **Online is the branch `claude/laughing-allen-puznf2`.** Every push to it builds the website by itself. When the owner says "put it online", the work has to end up on that branch: bring in what is new there first, never force it. Without that the owner cannot play it. If a chat may only push to another branch, say so at once.
- Small playable steps, one commit for each, in plain English. Run `npm run check` before every commit (types and all tests), then `npm run build`, push, and `npm run online`.
- The project is public on GitHub. Nothing private goes into it.
- Everything is made by the code: no pictures, sounds or models from elsewhere, and no new packages without asking.
- Saved games should keep opening. If a step would break them, tell the owner before.
- When an agreed design changes or a mission is done, write it down: the plan here, the details in `docs`.
- Ask the owner only what they can decide: what it should feel like, what is fun, what matters. Everything technical is decided here.

## The main idea: every world has its own job
The owner's rule, above everything else in this file: **every celestial body plays its own role and has a purpose. It is never just another place to put people.**
- Before a world is built, one sentence must say what it is *for*, and another what the other worlds would miss without it. If the answer is only "more people", the world is not ready.
- A world does one thing better than all the others, and cannot do something else, so that it needs them. Together they make one chain, and in the end that chain lives without Earth.
- Its rules, buildings and ideas follow from its job. Playing it should feel different from playing the world before it.

| World | Its job | What the others get from it | What it needs from them |
|---|---|---|---|
| Earth | The bank | Customers, money and whatever nobody else can make | |
| The Moon | The shipyard | Big ships for Mars, without a launch pad | A supply ship from Earth every month |
| Mars | The home | People and food. The only place that can live without Earth | Ships, until it passes its test |
| Ceres | The port | Fuel from ice, and the way to everything beyond | Food and people from Mars |
| Venus | The balcony | Holidays for everybody: happier towns everywhere, and guests who pay | Everything solid, food too |
| Mercury | The power station | Power for all other towns, and silver | Food, and people for short stays |
| Jupiter's moons | The laboratory | Seas under the ice: great research | Shelter from radiation, and fuel from Ceres |
| Titan | The filling station | Lakes of fuel, and the plastics that end the need for Earth | Power and warmth |

All eight are agreed and built.

## The new game in 3D (agreed after all eight worlds were built)
The owner had seen everything and said: by the end it is cluttered, one stops understanding it, it is not interactive enough and not fun enough, and it should be 3D: "a really cool game that's like a multi day rewarding experience". So a **new game** is being built beside the old one. This section is about the new one. "The main idea" holds for both.

**The idea.** The player works on **one world at a time**: build its town, play its big moments by hand, and finish with a finale. Then that world runs by itself and helps the next one. A chapter takes an hour or two, the whole game several days.

| Chapter | What the player does by hand | The finale |
|---|---|---|
| The Moon | Stack a giant ship with a crane | Launch it to Mars |
| Mars | Land ships, drive a rover through canyons | 26 months with no help from Earth |
| Ceres | Dock ships with almost no gravity | Open the port to everything beyond |
| Venus | Steer a floating town through clouds | Ride out the great storm |
| Mercury | Drive the train and throw the switches | Outrun the sunrise |
| Europa | Pilot a submarine in the dark | Meet what lives down there |
| Titan | Sail through fuel rain | Bring the tanker home in a storm |
| The long silence | Fly between all the worlds | Every telephone rings |

After Ceres the player chooses the order of the next four.
- **What stays:** building towns, the special trick of each world, the crew, hard choices, and Augusta Vane. The crew become people whom one sees and talks to in the town, not cards that pop up.
- **What goes:** contracts, drawing rockets, satellites, the market, trade routes, tours, the shop, and most sliders. Research shrinks from 131 ideas to about 30, and nine menus to two or three.
- **Any moment that is played by hand can also be played by an autopilot**, so nobody gets stuck on it.
- **Look:** handmade miniature models with real light and shadows, not photographs. Made for a computer with a mouse, in the browser. A phone version may come later.
- **The old game stays online** at the same address with its saves, and is no longer changed except for mistakes. The new one stands at `/3d` and starts afresh.
- **Steps:** 1. a playable piece of Mars: land a ship, place a few buildings, drive a rover. 2. the whole Mars chapter. 3. the Moon, crew and Vane. 4. Ceres, and flying between worlds. 5. Venus and Mercury. 6. Europa and Titan. 7. the long silence and the ending. 8. sound, difficulty and polish.
- Step 1 is done. The owner played it, liked it, and asked for the whole Mars chapter, "as good looking and as fun to play as possible". That was step 2, see `docs/mars-toy-chapter.md`.

### The change of style (agreed after the owner played the Mars chapter)
The owner called the Mars chapter "a ton of fun" and the right direction, but also "slice of life animal crossing on mars". What was wrong: the toy look, the cozy mood, what one does, and that nothing is really dangerous. What it should be: **a big space epic**, "huge ships, dangerous landings, vast landscapes and a serious story, more like Interstellar", and **serious but stylised**: normal body shapes, proper space suits, worn metal, calmer colours. It still has to run well on a laptop. Where this disagrees with the toy chapter, this counts.
- **The player commands the first fleet.** Big missions take the place of the village days:

| Mission | What the player does by hand |
|---|---|
| The fall | Bring a huge ship through the air of Mars. The ship beside it breaks apart |
| First night | Get a reactor out of the wreck and running before people freeze |
| Water | Drive down into a canyon kilometres deep and drill for ice |
| The dark | A dust storm hides the sun for weeks. Choose what keeps its power |
| The fleet | Land several ships in one window. One is damaged. Choose the order |
| The cave | Go down into a cavern big enough for a city |
| The missed window | 26 months without help from Earth, and then the city lights up |

- **Danger is real.** People with names can die, and stay dead. One can replay a mission, or live with what happened. Air, power, water and heat really run out.
- **Between missions** the player builds the base and decides what the next ships bring. It grows from a dozen people to a city.
- **What goes:** toy people, suppers, wishes, most of the small talk. **What stays:** landing, driving, towing, the cave, storms, and that every world has its own job.
- The chapter that is online now stays there until the new one is better. Its saved game cannot go on in the new chapter. The owner knows.
- **Steps:** 1. a look test: pictures of a suit, a ship and the land. 2. one playable piece: the fall and the first night. 3. the rest, a mission or two at a time. Step 1 is done, and the owner said "I think this is the look". Step 2 is done. The owner played it: "It ran smoothly, it feels like the space epic", but "the driving with the reactor was kinda weirdly hard" (mended, see `docs/epic-missions.md`). Step 3 has begun: the water and the dark (the storm) are done. The owner played both and sent a list of mistakes. Everything on it that could not wait is mended (see `docs/epic-missions.md`). The big graphics round (horizon, the coming storm, everything sharper and richer) is put off and written down in `docs/next-mission.md`. Next is the fleet: its plan and its rules are done (`docs/next-mission.md`), its pictures are not. After the fleet comes building the base, as a step of its own (the owner decided this).
- **Mars is the first chapter of this epic, not the whole of it.** The owner asked, and the answer is yes: the plan of chapters in the table further up still stands, one world after the other up to the long silence, every world with its own job, and all of them in this style.
- **The look test** is in `src/epic`, with a page of its own (`look/index.html`, `vite.look.config.ts`). `npm run build` leaves it out, so nobody meets it in the game. `scripts/look.cjs` takes its five pictures. Nothing in it is a photograph or a painting: the land (36 km wide, worn down by rain that the computer lets fall), the ship, the suit, the fire and the light are all worked out by the code. Its land took 15 seconds to make. In the game it is made once, when the page is built (see below).

**What is built so far** (everything about it is in `docs/epic-missions.md`)

| Mission | Minutes | In one line | The owner |
|---|---|---|---|
| The fall, the first night | 20 | Two ships, the Resolute and the Amity. The Amity breaks apart. Tow its reactor home before the cold takes people | "It feels like the space epic" |
| The water | 13 | Down a canyon on a rope, drill for ice, race out of it. One tank or two? | Too blurry, rough cuts, rocks from nowhere. Mended, not played again yet |
| The dark | 15 | Batteries before the storm, a switch box with too little power, the line, the search, the black start | The coming storm does not look good enough (later). The talk was clunky (mended) |

**Rules for every mission**
- The computer can play it (T), and always gets through with everybody. So nobody is ever stuck.
- **Measure with clumsy hands.** Whatever is played by hand is also tried with a pretend player who has only keys that are up or down, sees everything a third to half a second late, and brakes late.
- Every mission gets a "Skip ahead to ..." button on the first page (`keep.ts`). Every part of it is a place to begin again.
- People with names can die and stay dead. Every job in the story goes to somebody who is still alive (`castOf`), and it has to work with everybody dead but the player.
- There is one real choice in it, with a price that the player sees before.
- **No clicks, no jumps, nothing from nowhere.** Every press of E is a movement that one sees (`doing.ts`), no hard cut between two places, and whatever falls is seen from its start.
- **People talk like a real crew**: short, "don't" and "it's", hardly any "Commander", no counting of people.
- No life on Mars. Nothing cozy, nothing that looks like a toy. Real Mars: thin air, no flames outside, nobody without a helmet.
- At most about 1.4 million triangles in the heaviest moment.
- `air.ts`, `noise.ts`, `paints.ts`, `relief.ts`, `suit.ts`, `bake.ts` and `pack.ts` are part of the land that is made beforehand. Changing one of them costs 40 seconds at the next build.

**How its code is organised** (`src/epic`, with its page in `epic/index.html` and its own `vite.epic.config.ts`)

| Part | What is in it |
|---|---|
| `rules` | The fire, the landing, walking, driving, the rope, the cold, the reactor, where everything lies, and the computer that plays. For the water: `deep.ts` (the canyon), `hang.ts` (the rover on the winch), `drill.ts` (drill and pump) and `water.ts` (the whole mission). For the storm: `power.ts` (switch box and black start) and `dark.ts` (the whole mission). No pictures, no browser, no clock, no chance |
| `missions` | `fall.ts`, `night.ts`, `water.ts` and `dark.ts` show the rules and tell the story. `camp.ts` is everything that stands around on the first night, `below.ts` everything in the canyon, `haven.ts` everything in the storm |
| `data` | `crew.json` (the 24 people, and in which order the cold takes them), `words.json` (every word that is spoken or shown), `deep.json` (the shape of the canyon), `dark.json` (the switches and the days of the storm) |
| `engine.ts`, `air.ts`, `ground.ts`, `carve.ts`, `pebbles.ts`, `lens.ts`, `chase.ts`, `pace.ts` | The picture: camera and lamps, sun, dust and fog, the land around the camera, the canyon that is cut into it, the stones, the last touches, the camera that follows the rover in the canyon, and how sharp the picture can be (`pace.ts`). `FINES` in `engine.ts` holds the four levels |
| `ship.ts`, `suit.ts`, `gait.ts` (how people move), `doing.ts` (what one sees when E is pressed), `things.ts`, `posts.ts`, `wall.ts`, `fx.ts`, `smoke.ts`, `space.ts` | What one sees: ships, people, rover and reactor, the things of the camp in the storm, the wall of dust, fire, dust, Mars from outside |
| `game.ts`, `script.ts`, `hud.ts`, `menu.ts`, `keys.ts`, `keep.ts`, `sound.ts` | What all missions share: the clock, the story as a list of steps, the display, the pages, the keys, the saved game and the sound |
| `bake.ts`, `pack.ts`, `scripts/bake.ts` | The land, the patterns and the suits take half a minute to work out. So they are made when the page is built, and lie beside it as one file of 6 MB (`world.bin`). If nothing that they depend on has changed, the file is taken from `node_modules/.cache/epic` |

- The saved game is under `missed-window-fleet` in the browser: how the ship came down, how the night ended, how much water came home and who did not, how the storm ended, and the wishes. Whoever plays an earlier mission again has to play the later ones again too.
- With `#test` at the end of the address, the page does not run by itself. `window.tick(ms, times)` moves it, `window.go` opens a mission, `window.from('race', 800)` begins the water at any part, `window.storm('black')` the storm, `window.game` is everything.
- People are drawn with a middle number of corners, and a much simpler figure throws their shadow. Before that, the camp on the first night had nearly 4 million triangles in every picture. Now it has about one million.
- `tests/epic.test.ts` checks the rules, the words and the saved game, and plays all four missions with the computer, and the water and the storm with slow hands too.
