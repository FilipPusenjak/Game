# Missed Window: agreed design

A browser prototype of a space company management game. The owner cannot code:
explain every decision in plain English, in chat and in commit messages.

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
The owner had seen everything and said: by the end it is cluttered, one stops understanding it, it is not interactive enough and not fun enough, and it should be 3D: "a really cool game that's like a multi day rewarding experience". So a **new game** is being built beside the old one. This section is about the new one. Everything further down describes the old game, except "The main idea", which holds for both.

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
- Step 1 is done. The owner played it, liked it, and asked for the whole Mars chapter, "as good looking and as fun to play as possible". That is step 2, see "The Mars chapter" below.

### The change of style (agreed after the owner played the Mars chapter)
The owner called the Mars chapter "a ton of fun" and the right direction, but also "slice of life animal crossing on mars". What was wrong: the toy look, the cozy mood, what one does, and that nothing is really dangerous. What it should be: **a big space epic**, "huge ships, dangerous landings, vast landscapes and a serious story, more like Interstellar", and **serious but stylised**: normal body shapes, proper space suits, worn metal, calmer colours. It still has to run well on a laptop. Where this disagrees with "The Mars chapter" below, this counts.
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
- **Steps:** 1. a look test: pictures of a suit, a ship and the land. 2. one playable piece: the fall and the first night. 3. the rest, a mission or two at a time. Step 1 is done, and the owner said "I think this is the look". Step 2 is done. The owner played it: "It ran smoothly, it feels like the space epic", but "the driving with the reactor was kinda weirdly hard" (mended, see below). Step 3 has begun: the water and the dark (the storm) are done, and the owner has played neither yet. Next is the fleet.
- **Mars is the first chapter of this epic, not the whole of it.** The owner asked, and the answer is yes: the plan of chapters in the table further up still stands, one world after the other up to the long silence, every world with its own job, and all of them in this style.
- **The look test** is in `src/epic`, with a page of its own (`look/index.html`, `vite.look.config.ts`). `npm run build` leaves it out, so nobody meets it in the game. `scripts/look.cjs` takes its five pictures. Nothing in it is a photograph or a painting: the land (36 km wide, worn down by rain that the computer lets fall), the ship, the suit, the fire and the light are all worked out by the code. Its land took 15 seconds to make. In the game it is made once, when the page is built (see below).

**The fall and the first night (step 2).** At `/epic`, about twenty minutes. It is called *The First Fleet*. Two ships, the Resolute and the Amity, with twelve people in each. The player commands the Resolute.
- **The fall.** Three parts: the last quiet minute in space (Enter skips it), the fire (64 seconds), and the landing. In the fire the player keeps the ship inside rings with W A S D. Outside them the skin gets too hot and the hull burns away. After 25 seconds the Amity breaks apart, and its pieces cross the way. Then the ship falls flat like a leaf. Space turns it upright and burns. A line on the screen shows from where on one must burn. Below 430 m the computer turns the ship by itself.
- **How it touches down** decides the night. Slower than 5.5 m/s is a good landing. Up to 9.5 is a hard one, and costs a battery. Faster, sideways or on a slope breaks the ship, and one tries again at once. A hull with holes loses its warmth sooner.
- **The first night.** The ship has warmth for ten minutes at most, and its decks go dark one after the other. The reactor was on the Amity, and lies 1.7 km away, beside the tail of the wreck. One drives there, opens three bands on foot, and tows it home on a rope. Meanwhile a dust storm comes. Then one plugs it in and starts it by hand: pull the rods, keep the needle in the green for three seconds.
- **The voice.** Yuna Park of the Amity sits alive against its nose, with air for seven minutes. She is not on the way. Whoever fetches her has less time for the ship.
- **People really die.** When the warmth is gone, the first of the eleven dies after 12 seconds, and then one more every 26. The morning shows who is alive, with names. One can live with it, or play the night again.
- **The computer can play it** (T), and it always gets home with everybody. Measured from four different landing places: 210 to 269 seconds straight home, 241 to 309 with Yuna Park. So somebody with hands has about twice the time that the computer needs.
- **Towing was too hard, and why.** The computer pulled softly and braked early, but a player has only keys, and the computer's easy drives hid the trouble. The reactor slid about as if on ice, swung the rover round (one second of steering ended in more than half a turn), ran into it, caught on every stone, and could not even be seen, because it hung below the picture in the dark. Now it follows like a trailer: its runners hold it in the track, and it brakes by itself when the rope is loose. The rope is shorter, 7.2 m, and comes off only after a very hard jerk. The rover pulls harder, its wheels climb over small rocks, the camera stands further back and higher, and a lamp at the back lights the reactor, which has a lamp of its own.
- **Measure with clumsy hands.** Whatever is played by hand is also tried with a pretend player who has only keys that are up or down, sees everything a third to half a second late, and brakes late. Home from the wreck that player needs about 145 to 155 seconds now, and needed about 180 before.
- **Known from the owner:** it runs smoothly on a real computer. **Not known yet:** how it sounds. The picture becomes simpler by itself when the computer is too slow. Settings has four levels, and can show the number of pictures a second.

**The water (step 3, first mission).** Day six. The ship has water for nine more days. Ice was seen from orbit, two kilometres down in a canyon. About thirteen minutes, and it opens when the first night is over. Whoever has not finished the night can skip ahead from the first page (`ahead` in `keep.ts`): what was not played counts as gone well. The owner could not find the water without that button, so **every new mission gets one**.

| Part | What one does | What is dangerous |
|---|---|---|
| The rope | Let the rover down a wall on a winch, more than 500 m, and stop before every ledge | A rope that runs too fast, and stones from above |
| The gully | Drive three kilometres down through loose stones, into the fog | Speed. Brakes bite late |
| The floor | Find the ice with a radar that shows how deep it lies | The clock: 350 seconds until the sun reaches the wall |
| The drill | Push and lift, through sand, gravel, rock and a pocket of gas | Whoever only pushes gets stuck |
| The pump | On foot: thaw the joints of the hose when they freeze | Staying too long |
| The race | The frost that held the wall is gone, and the wall comes down. Two kilometres along the river bed | The wall behind, and rocks that roll across the way |
| The way up | On the rope again, with the water. Rest on the ledges | The bolts at the edge, which two full tanks pull out |

- **The real choice is one tank or two.** One full tank is safe. Two take longer at the pump and are nearly too heavy for the bolts: whoever pulls without a rest tears them out, and the person who stands at the winch dies. One can also drop a tank on the way. 400 litres last twelve people for 41 days, and 800 for 83.
- **Who comes along** depends on who is still alive (`castOf` in `rules/water.ts`): a guide, somebody at the winch, and somebody who watches from above. In `words.json` such lines belong to `guide`, `rig` and `eyes`, and whoever does that job speaks them. Whoever drives off without the guide leaves them behind, and they stay dead.
- **Beginning again:** every part is a place to begin again. The rover starts it with at least 60%, and nobody comes back to life except by playing the mission from the beginning.
- **The land has a canyon cut into it** (`rules/deep.ts`, with its numbers in `data/deep.json`): the wall with its ledges, the gully, the river bed and the shelf of ice. The rules, the picture and the computer that plays all ask the same function for the height.
- **The wall falls close behind, not far away.** At first it began so far back that nobody saw it. Now it begins 190 m behind the rover, comes nearer to whoever is slow, and waits a few seconds for whoever is stuck (`RUN`).
- **Measured.** The computer needs about twelve and a half minutes, and got out of the race in 80 of 80 tries with other falls of rock. A pretend player with slow hands (a quarter to half a second late) managed it at the first try in 15 of 18. In the real page that player came home too.
- **Found while building this:** whoever hammered on E in a panic got in and fell out of the rover again. Now one sits for a second and a half before E means "out". The glow of the sun stood in the fog like a white pillar, because looking down showed the sky above it.
- **For the next mission:** at the end there is a brown line in the west. That is the storm.

**The dark (step 3, second mission).** The storm. About fifteen minutes. It opens when the water is over, or with "Skip ahead to the storm" on the first page (`further` in `keep.ts`).

| Part | Day | What one does | What is dangerous |
|---|---|---|---|
| The field | 1 | Ten solar sails stand 1.2 km from the ship, with a battery under each. Fetch as many as there is time for, with two others | The wall of dust comes in 132 seconds. Whoever stays too long sees a sail tear, and somebody lies under it |
| The race | 1 | Drive home along posts with lamps. The wall catches everybody half way | One sees two lamps far. Dust stops the motors after 165 seconds |
| The switch box | 2, 8, 11 | Seven switches, and not enough power for all. Choose what goes dark, and let the days pass | See below |
| The line | 8 | On foot, along a rope, to the reactor, and brush the dust off its four fins | Warmth for 205 seconds. Running charges the suit. When the posts glow blue, a flash is coming: one hand on the ground (Space) |
| The search | 11 | Somebody went out to mend the line, and it tore. Look for them on a rope of 42 m. When the rope touches something, follow it | Their air, and one's own warmth. One may give up, and then they are dead |
| The night | 13 | A flash hits the line, and everything goes out. Push the reactor (Space) and switch on one thing after the other | Who pushes too hard trips it. Without air somebody dies after 62 seconds, and then one more every 14 |
| The sun | 20 | Look at it | |

- **The switch box is the heart of it** (`rules/power.ts`, its numbers in `data/dark.json`). The reactor gives 36 kW on day two, and every day less, because dust chokes it. Everything together needs 43.

| Switch | kW | Without it |
|---|---|---|
| Air | 12 | Cannot be switched off |
| Sick bay | 5 | Whoever was hurt dies on the first day |
| Heater of the water tank | 4 | The tank splits after three days, and half of the water is gone |
| Garden | 9 | Dead after two days |
| Radio | 4 | Earth calls on day ten, and only then |
| Warm beds | 6 | The suits begin colder: 50 seconds less outside |
| Lamps outside | 3 | The posts are nearly dark |

- Batteries fill the gap. The card says before every choice what will be lost, and on which day the fuse goes. A test checks that exactly this happens. With eight batteries everything that matters can be saved by somebody who changes the switches on the right days. With none the garden dies.
- **Who does what** depends on who is alive (`castOf` in `rules/dark.ts`): somebody who helps in the field, somebody who gets hurt there, somebody who gets lost, one at the reactor and a doctor. In `words.json` such lines belong to `mate`, `hurt`, `lost`, `watt` and `doc`. Also somebody who is completely alone can play it to the end.
- **The story goes on:** Earth says that four ships are on their way, which cannot turn round. That is the fleet. Whoever had the radio off on day ten hears nothing, and is surprised by them.
- **Measured.** The computer came through in all of 11 storms without losing anybody, in about six and a half minutes, also when 5 to 11 people had died before. A pretend player with slow hands (0.4 to 0.5 seconds late) managed it at the first try in 17 of 17, eight of them with somebody to cut free. In the real page too.
- **Found while building this:** the wall of dust first looked like a painted cliff. It needed soft round clouds, light from the side, and wings that get lost in the haze. And when nobody was left who could get lost, the computer planned with one stop too many, and the fuse blew.
- The heaviest moment has 1.27 million triangles.

**How its code is organised** (`src/epic`, with its page in `epic/index.html` and its own `vite.epic.config.ts`)

| Part | What is in it |
|---|---|
| `rules` | The fire, the landing, walking, driving, the rope, the cold, the reactor, where everything lies, and the computer that plays. For the water: `deep.ts` (the canyon), `hang.ts` (the rover on the winch), `drill.ts` (drill and pump) and `water.ts` (the whole mission). For the storm: `power.ts` (switch box and black start) and `dark.ts` (the whole mission). No pictures, no browser, no clock, no chance |
| `missions` | `fall.ts`, `night.ts`, `water.ts` and `dark.ts` show the rules and tell the story. `camp.ts` is everything that stands around on the first night, `below.ts` everything in the canyon, `haven.ts` everything in the storm |
| `data` | `crew.json` (the 24 people, and in which order the cold takes them), `words.json` (every word that is spoken or shown), `deep.json` (the shape of the canyon), `dark.json` (the switches and the days of the storm) |
| `engine.ts`, `air.ts`, `ground.ts`, `carve.ts`, `pebbles.ts`, `lens.ts`, `chase.ts` | The picture: camera and lamps, sun, dust and fog, the land around the camera, the canyon that is cut into it, the stones, the last touches, and the camera that follows the rover in the canyon. `FINES` in `engine.ts` holds the four levels |
| `ship.ts`, `suit.ts`, `things.ts`, `posts.ts`, `wall.ts`, `fx.ts`, `smoke.ts`, `space.ts` | What one sees: ships, people, rover and reactor, the things of the camp in the storm, the wall of dust, fire, dust, Mars from outside |
| `game.ts`, `script.ts`, `hud.ts`, `menu.ts`, `keys.ts`, `keep.ts`, `sound.ts` | What all missions share: the clock, the story as a list of steps, the display, the pages, the keys, the saved game and the sound |
| `bake.ts`, `pack.ts`, `scripts/bake.ts` | The land, the patterns and the suits take half a minute to work out. So they are made when the page is built, and lie beside it as one file of 6 MB (`world.bin`). If nothing that they depend on has changed, the file is taken from `node_modules/.cache/epic` |

- The saved game is under `missed-window-fleet` in the browser: how the ship came down, how the night ended, how much water came home and who did not, how the storm ended, and the wishes. Whoever plays an earlier mission again has to play the later ones again too.
- With `#test` at the end of the address, the page does not run by itself. `window.tick(ms, times)` moves it, `window.go` opens a mission, `window.from('race', 800)` begins the water at any part, `window.storm('black')` the storm, `window.game` is everything.
- People are drawn with a middle number of corners, and a much simpler figure throws their shadow. Before that, the camp on the first night had nearly 4 million triangles in every picture. Now it has about one million.
- `tests/epic.test.ts` checks the rules, the words and the saved game, and plays all four missions with the computer, and the water and the storm with slow hands too.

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

## The brief
- The player runs a private space company making humanity multiplanetary. The full game
  spans the solar system and ends when it survives without Earth. **This prototype is Moon and Mars only.**
- Each turn is one month. Money comes from flying things for customers and from satellites. Mars windows open every 26 months.
- The player chooses cargo within a mass limit: people, food, reactors, spare parts, factories, life support.
- Investors want profit; colonies lose money for years.
- **Key screen:** every vital good, and the % still coming from Earth.
- **Win:** Mars survives one missed launch window. **Lose:** bankruptcy, or the Mars colony dies.
- Simple visuals. No Ceres, Jupiter, Saturn or rivals yet. (Ceres and one rival have come since then, see below.)

## The owner's decisions
1. The player chooses when to miss a window, by holding every ship back on purpose.
2. The Moon is a stepping stone. It earns money, proves equipment and makes rocket fuel. It is not a second colony: nobody there needs feeding or can die.
3. Unhappy investors stop giving money. They never end the game themselves.
4. One game takes about an hour: 8 to 10 Mars windows, about 20 game years. A button skips quiet months.

## The redesign (agreed after the first version)
The owner found the first version dull to look at and thin on real choices. These replace anything above or below that disagrees.
- **Look: Miniature Mars.** A small 3D model of the base fills the screen, with rounded cream cards around it. As few tables as possible.
- **The player designs four things:** the Mars base, rockets, satellites and missions, and the crew. A game still takes about an hour.
- **Mars base.** Every building is placed on a map of squares. Ice, metal ground, high ground, warm ground (Mars only) and neighbours change how well it works. Every luck number draws a different map. Only squares that share a side are neighbours.
- **Rockets** are made of a nose, a tank, engines, a heat shield and legs, with a name and a colour. Parts that have never flown are riskier. People need seats, and big buildings need a wide nose.
- **Missions.** Two small jobs are always waiting (three before the long contracts came). Each job asks for something: tonnes, seats, a wide nose, legs, a heat shield, low risk or well-tried parts. The player picks the job and the rocket. Half is paid at once and half when it flies. A lost rocket loses the second half, and 15 points of confidence if people were on board. A cheap rocket that just fits leaves the most money, so drawing rockets pays.
- **Empty pads** earn $1M a month from small jobs.
- **Own satellites** are drawn from a job, a power source and an orbit. Phones earn most but each extra one earns less. Earth pictures please investors. A telescope speeds up research. A Mars weather watch softens dust storms.
- **Crew.** Three people ask to join in month 1, month 5 and then every 26 months, and the player keeps one. Each is great at one job, fair at another, and has a flaw. There are three jobs on Earth and four on Mars. Great brings the whole effect, fair brings half. Doing a job for three years teaches it.
- Named crew are some of the people on a ship, not extra. Going to Mars is for ever. They can die with a ship or with the colony, and are remembered.
- **Hard choices.** Every 9 to 15 months something happens and time stops until the player decides. Two or three answers each. Sure costs and the chance of luck are shown; what may come back later is only hinted at. Some answers change the rules for a while or for ever, and some come back months later. The last answer on a card is always possible. None come during the final test, so the odds shown stay true.
- **Either-or research.** Some ideas answer a question that has two answers. Choosing one closes the other for ever.
- **Food and spare parts pack themselves.** The player chooses people and buildings, and whether to pack enough to outlast a lost ship. That means the next one, and also any one of the ships that leave now: if the crew for a new greenhouse is lost, the others still have food.
- **People need beds.** Whoever has no bed cannot work.
- **Crop disease** starts in one greenhouse and spreads only to greenhouses beside it.
- **Time runs by itself** after "Go on" and stops only when there is something to decide.
- Steps: 1. the Mars base. 2. the rocket workshop. 3. missions and satellites. 4. crew. 5. hard choices and either-or research. 6. the Moon, investors and the final test in the new look. 7. balance, phone check, guides. All seven are done.
- **The Moon** is a second, smaller map, one tap away. Nobody lives there. Rockets need legs, and can go in any month. Four buildings: fuel works (every rocket carries more, and much more if it stands on ice), hotels (money, best on high ground, each further one earns less), a telescope (faster research, investors like the pictures) and a test yard (after a year, fewer breakdowns on Mars). Good squares are few, so they compete.
- **Investor goals.** From month 20, every 26 months, investors suggest three goals. The player promises one or none. Doing it brings money and confidence, missing it costs confidence only. The final test ends a promise without punishment.
- **The final test** has its own screen: the odds, and how many of the 26 months each vital good would last.

## More fun (agreed after the second version)
The owner played it: a good start, but too easy, too much waiting, choices too small, not alive enough. These replace anything above or below that disagrees.
- **In the end** the game will cover the whole solar system and a big tech tree. Order: Moon and Mars fun first, then the tech tree, then new worlds one at a time.
- Steps: 1. a living map and fewer stops. 2. the Moon as the road to Mars. 3. happy people and town rules. 4. emergencies on the map. 5. exploring with rovers. 6. Easy, Normal and Hard, and balance. All six are done.
- **A living map.** People walk, rovers drive, chimneys smoke, rockets are seen landing and leaving. The launch site on Earth is a place to look at, beside the Moon and Mars. Whoever asks their computer for less movement gets a still map.
- **The clock stops only when the player is needed**, about 40 times a game instead of 100 (about 67 since emergencies, rovers and Moon ships were added). Small news floats past and stays in the list. A line over the map shows what is coming before the next window.
- **Sales office.** It sends the rockets of long contracts for nothing, and picks small jobs for 4% of the pay. The player says how many pads small jobs must leave free, and how many must be free at the next window, or sends it to sleep and sends every rocket.
- **The Moon gets a small crew** (10 to 30 people) who need air, food and power and can die. That hurts badly but does not end the game. Flying straight from Earth stays possible, but on the long way to Mars a rocket from Earth carries a quarter less and can use only six in ten of its seats.
- **How the Moon works.** A supply ship brings the air, food and parts that the crew does not make, every month, for a price. It stops when cash is below zero. A mine digs metal, a fuel works makes fuel, and a factory turns metal into building kits. A rocket yard builds one ship for each window out of 60 t of metal and 80 t of fuel. That ship needs no launch pad, carries 2.5 times as much and has twice the seats. Buildings made from kits cost nothing. What the next ship needs is never used for kits. Hotels, the telescope and the test yard need a crew too. Fuel works no longer help every rocket.
- **Taking care of the towns:** emergencies, happy people, rovers that explore, and the town's own rules.
- **Mood.** Each town has a mood from 0 to 100. Every month it moves a little towards the sum of its reasons, and the player sees every reason with its points: town size, beds, shortages, fresh food, club houses, garden domes, what stands beside the homes, the town rules, and people who died. Four levels: miserable, grumpy, content, happy. They change how much work gets done and how often things break. A miserable Mars town goes on strike, but never during the final test.
- **Three town rules** for each town: working hours, meals and days off. Each trades work, food or breakdowns against the mood. They can be changed at any time, also during the final test.
- **Emergencies.** Every year or so something goes wrong in a town of 12 or more people and time stands still: fire, holes in the walls, a short circuit, and moonquakes on the Moon. It is played on the map, hour by hour. The player sends teams (two, one more for every 45 people, one more for a rescue station or a commander). Each team does one thing an hour: make the trouble one step smaller, bring people out, or shut the building off, which ends the trouble there but kills whoever is still inside and leaves a big repair. After every hour the trouble grows and jumps to buildings beside it. All chances are shown, on the map too. A building where a fire grows past its worst is lost for ever. "Let the crew handle it" is always possible, and usually worse. None during the final test.
- **Exploring.** Around each town lies unknown land (24 places on Mars, 14 on the Moon), drawn from the luck number. A rover, which comes on a ship, takes 3 people out for 3 to 6 months, and they cannot work meanwhile. Teams go only to places beside land that is known. The player sees the kind of land, how long it takes and the chance of trouble: flat land is safe and dull, canyons are dangerous and hide the best things. Dust storms double the danger. Small finds bring something at once. Big finds are a card with two or three answers, mostly a lasting help for money against quick money. A team in trouble is a card too: send another rover, let them walk, or let them dig. A button lets the teams choose for themselves, always the safest place. Everybody comes home for the final test.
- **Easy, Normal and Hard** are chosen on the opening card. The data files describe Normal. `levels.json` lists the few numbers that Easy and Hard change, and nothing else is different. A game keeps its level, also in its code. Numbers in this file are those of Normal.
- **Six in ten people on Mars can run machines.** The others cook, heal, teach and mend. On the Moon nearly everybody works. Without this, a town had twice the workers it needed, and mood, robots and working hours changed nothing.
- **Earth has room for four launch pads** (six on Easy). This makes ships from the Moon, which need no pad, worth having. The screen says so when all are built, and the map draws only as many places as there are. Measured on Normal (60 games each): with five pads the careful player wins 93 in 100 and the everyday player 63. With six it is 90 and 80, and the Moon hardly matters any more.
- **A happy town also earns more** (TV), and a grumpy one less.
- **The final test keeps its rules.** Ships from the Moon are held back too, so that Mars is truly alone.

## The tech tree (agreed after "More fun")
These replace anything above or below that disagrees.
- **Science, not money.** The office on Earth earns a little every month. A **lab** (a building for Mars or the Moon) earns more, and so do the Moon telescope and a satellite telescope. Labs like interesting neighbours. Places that rovers see, new rocket parts on their first flight, some customer jobs and other firsts give some at once. Points nobody uses are kept.
- **Pick a goal, near or far.** The player taps any idea and the researchers walk there by themselves, finishing everything on the way. More goals can wait behind it. The clock stops only when there is no goal left. If a question lies on the way, the player answers it first.
- **Six rows:** Rockets, Power, Food and water, People, Machines, the Moon. A line means that the idea before it is needed. If two lines lead to an idea, either one is enough.
- **One question in each row** has two answers, and choosing one closes the other for ever. Everything else stays open.
- **Big projects** stand at the end of each row. They also need an idea from another row, cost a lot, and are seen growing on the map. Most won games finish one.
- About 45 ideas. White gloves and Quick pads are gone. Where an idea stands on the screen follows from what comes before what, so a new idea in the data file finds its own place.

| Row | First | Then, the question | Then | Then | Last | Big project |
|---|---|---|---|---|---|---|
| Rockets | Air brakes | Rockets that fly home *or* Giant tanks | Great cabins, Filling up in orbit | Folding nose, Atomic engines | Plasma engines | The Mars Express (needs Big dock) |
| Power | Power bank | Bright panels *or* Light reactors | Dust brushes, Heat well | Fusion plant | | The second sun (needs Filling up in orbit) |
| Food and water | Recycling, Fish ponds | Better crops *or* Hardy crops | Deep drill | Glass forest | | The green valley (needs Heat well) |
| People | Clinic, School | Homes of red rock *or* Flat packs | Town square | Underground homes | | The glass city (needs Steelworks) |
| Machines | Clever rovers, Print shop | Robots *or* Tough machines | Deep stores | Steelworks | Mars electronics | The giant printer (needs Fusion plant) |
| The Moon | Moon holidays | Big diggers *or* Light hulls | Catapult, Big dock | Helium mine | | The Moon lift (needs Print shop) |

- Steps: 1. science, the lab and the tree screen, with the ideas that were there before. 2. the other new buildings. 3. the new rocket parts and the remaining ideas. 4. the six big projects. 5. balance, phone check, guides. All five are done.
- **New kinds of building rules.** A school or a clinic changes the rules of its own town only (`helpsHere`). A steelworks turns rock into building kits, and the player taps it to make a building without a ship (`builds`, and the decision `make`). A catapult sends goods to Mars every month and rests during the final test (`throws`). Underground homes are safe from every emergency (`safe`). `says` holds words for the card where the numbers do not explain themselves.
- **Big projects** are in `projects.json`. When its idea is finished, a card beside the map lets the player begin. It is paid every month (Moon projects also use up metal), needs a number of people who live there, and takes 12 to 15 months. Only one is built at a time. It may rest, and nothing built is lost. No work is done during the final test. When it is finished, investors, people and researchers all enjoy it. The Mars Express is chosen on the loading screen: one ship at every window, 40 people and 30 t of cargo, never lost, and it needs no launch pad. The flight is free, what is on board is not. (People weigh a tonne each, so it lifts 70 t. At first it lifted 30 t in all, and could never fly full.) It comes late, around month 140, so it flies about once a game, and lifting 70 t instead of 30 did not change how often a computer player wins (19 and 20 in 100). The usual computer players never build it, so their win rates say nothing about it. What a project does is written as `effects` on its own world, or as `digs`, `builds`, `earnsMillions` or `ship`.

## Beyond Mars (agreed after the tech tree)
These replace anything above or below that disagrees. "Moon and Mars only" was for the prototype.
- **One long game**, played over several evenings: the Moon and Mars (the first hour stays as it is), then Ceres, then wherever the player wants, at their own pace.
- **Passing the Mars test does not end the game.** It is celebrated, and the same game goes on. After it, a town that dies hurts badly but does not end the game. Only bankruptcy does, or nobody left alive away from Earth.
- **Several towns on one world.** They open after the Mars test. A rover finds a good place, and a new town can begin there, with its own map. Every town has one main job: mining, food, factories, tourists or science.
- **Mayors.** Any town can get one, who builds, repairs and handles small emergencies. The player says what the town is for and can take over at any time.
- **Big money** from four sides: rare metals sold on Earth (selling a lot of one kind lowers its price), trade routes between towns, tourists and settlers who pay, and rockets and ideas sold to others. After Mars the player can buy out the investors once, and then nobody takes unused cash any more.
- **After Ceres the player chooses** where to go on a map of the solar system. Every world has one big problem, one treasure and its own ideas in the tech tree:

| World | Problem | Treasure |
|---|---|---|
| Ceres | Weak sunlight, hardly any gravity | Water and metals |
| Venus | No safe ground, so towns float in the clouds | Tourists and sunlight |
| Mercury | Burning days, freezing nights | Power and metals |
| Jupiter's moons | Far away, dangerous radiation | Seas under the ice, full of answers |
| Titan (Saturn) | Very cold and dark | Lakes of fuel |

- **The last test:** Earth goes silent for five years, but ships between the player's own worlds still fly. The player chooses when, sees the odds, and can play on afterwards.
- Steps: 1. the game goes on after Mars, several towns on one world. 2. mayors. 3. Ceres. 4. mining, selling, buying out the investors. 5. trade routes. 6. tourists, settlers, rockets and ideas for sale. 7. the map of the solar system, Venus and Mercury. 8. Jupiter's moons and Titan. 9. the last test. 10. balance, phone check, guides. After steps 3 and 6 the owner plays for a while first.
- Saved games should keep opening. If a step would break them, tell the owner before.
- Steps 1 to 9 are done. Next is step 10, balance, phone check and guides. Between step 3 and step 4 came the six steps of "Better before bigger" below.
- The company's bills rise every January without end. In a test of 25 years after the Mars test they reached $42M a month. Since step 4, metal can carry that for a company that looks after its mines.

**How several towns work (step 1).**
- **The test is passed, and the month goes on.** A card celebrates it and says what is new. Investors, people and researchers enjoy it (`prize` in `worlds.json`). An unused window costs no confidence any more. If everybody in a town dies it costs confidence, and the game ends only when nobody lives away from Earth and nobody is on the way.
- **For the rules, a town that the player founds is a world of its own**: a copy of Mars with its own map, name and main job, but the same windows, storms, research and prices. `withTowns` in `src/sim/towns.ts` adds these copies to the data. So whatever works for the first town works for every other one, and nothing had to be written twice. What belongs to the whole world (storms, cards, crew, conditions, goals) looks at `bodyOf`.
- **Beginning a town** needs a place that a rover has seen, at least two steps from every other town. Twelve people leave the first town with a home, an air maker, a reactor and a greenhouse, for about $92M, and arrive after two months. Mars has room for four towns.
- **The land decides the map:** flat land is large and plain, craters have ice, hills have sun and metal, canyons are small but warm, and people love the view (`town` in `exploring.json`).
- **Main jobs** are in `townJobs.json`: food, factories, mining, tourists, science. They change the rules of one town only. A new town knows its job at once. Changing it takes six months. The first town can have one too.
- **Towns share by themselves** every month: whoever has plenty of food, air or spare parts in store sends some to a town that has little. Power cannot be sent. What came from Earth still counts as coming from Earth.
- **Lorries** take people and buildings in crates to another town for $2M. Machines that wear out (air makers, reactors) cannot move.
- **Ships** can go to any town, one load for each town in every window. Named crew count for all of Mars, wherever they live.
- Only the first town sends rovers out. The Moon still has one town. The rules allow more there later (`towns` in `worlds.json`).
- The computer players stop when the test is passed, so the win rates still describe the first hour. The first hour was not changed: games played with the old and the new rules were the same, month by month.

**How mayors work (step 2).**
- **Any town can get a mayor after the Mars test**, the Moon too. There are four kinds, in `mayors.json`: a builder (grows fast, people work more, things break more often), a careful one (two of everything, fewer breakdowns), a kind one (a high mood, a little less work) and a thrifty one (people cost less and grumble). Each costs $1M a month and changes the rules of that town only. The candidates have a name and a face that belong to the luck number.
- **What a mayor does:** puts crates on good squares, sends for ships, orders buildings from a steelworks, sets the three town rules and leads the teams in emergencies. The rules are in `src/sim/mayors.ts`. A mayor uses the same helpers and the same rules as the player, so nothing is cheaper or easier.
- **What the player says:** the main job of the town, how much money the mayor may spend at every window (nothing, $100M, $200M or $350M), whether big emergencies should call the player, and who sets the town rules. If the player changes one town rule, the mayor leaves all of them alone until told otherwise. What the player packs into crates stays packed.
- **Ships.** The mayor orders at the end of a month with an open window, so the player can always go first. Whoever has sent a ship to a town that month gets no second one from the mayor. The town that lacks the most goes first, and the launch pads are shared fairly. The loading screen says what the mayor is going to send (`mayorsPlan` plays it on a copy). $60M always stay in the company, and the cash of the coming year must never fall below zero. On the Moon a mayor orders about twice a year and keeps the crew as big as it is.
- **What a mayor buys:** beds, air, food, power and parts first, with a margin, also for a dust storm and for the case that the next ship is lost. Then people, a few at a time and only with everything they need. Then things that lift the mood or help the main job. A rocket has to be worth its price.
- **Town rules** are thought over every three months. The mayor compares all mixes in the month when the mood has settled. (At first a mayor made people work long hours without days off, because so many machines waited for workers, and the Moon became miserable.)
- **Emergencies** below a certain size (`smallAlarm`) are over before the player hears of them. `bestOrder` in `alarms.ts` leads the teams, for mayors and computer players alike.
- **The clock** does not stop for landings and breakdowns in a town with a mayor. It still stops when a ship is lost. A warning comes half a year before a window if there are fewer free pads than mayors who want a ship.
- **Measured** over ten years, with three towns that the player never touched (two luck numbers for each kind, $200M a window): nobody lost a town or the company. The builder's towns grew to about 110, 70 and 50 people, the others to about 85, 35 and 30. Most of the people who died were on ships that crashed. In an old save where three small towns died within four years, all of them lived with mayors.

**How Ceres works (step 3).**
- **Its job is the port.** The Moon builds the ships, Mars gives people and food, Ceres fills the tanks and sends them on. Without Ceres nobody gets beyond Mars. Without Mars nobody on Ceres eats.
- **It opens when Mars has passed its test** (`opens` in `worlds.json`; `isOpen` in the rules). Before that nothing on the screen speaks of it, and the first hour plays exactly as before. Windows every 15 months, 9 months on the way, and a rocket carries six tenths of what it carries to Mars.
- **Its people leave Mars** (`peopleFrom`), and 8 always stay in every town there. Nothing grows on Ceres, and it has no solar fields, labs, schools, rovers or workshops. A monthly ship brings food and parts: cheap ones from Mars, as long as Mars makes all it needs and keeps six months in store, or else dear ones from Earth (`supplyLine.partner`).
- **Its buildings:** the ice works (fuel), the gravity wheel (without it people are weak and unhappy), the dock (burns fuel, sells it to passing ships, and looks after one explorer at a time), the explorer ship, and later the tanker station (rockets from Earth carry more to far worlds) and the lighthouse (explorers are lost half as often).
- **Explorers** (`voyages.ts`, `solarSystem.json`). Venus, Mercury, Jupiter's moons and Titan can be reached, from 12 to 28 months away. Robots only: cheaper, and the ship stays there. Six people: twice the science and safer, and the ship comes home, but they can die and are away for years. The screen shows fuel, months, danger and science before anybody leaves. Every arrival is a card with three answers that belongs to the job of that world: tourists on Venus, power on Mercury, science at Jupiter, fuel and plastics on Titan.
- **Reaching a world does not settle it.** `reached` remembers it, and a world can ask for it in `opens`.
- **The map of the solar system** is a place beside Earth, the Moon, Mars and Ceres, called "Beyond". Every world on it shows its job, its treasure and its problem. It is there from step 3, so step 7 only has to add the worlds.
- **A seventh row of ideas** (seven of them, with the question "Open port" *or* "Port of explorers") and a seventh big project, the great harbour. The row is hidden until Ceres opens, also from the computer players.
- **Rocket yards** on the Moon now also get their crew when a Ceres window opens, and a mayor on the Moon digs what the next ship needs before anything else (`shipsFirst`). Before, a Moon with a mayor sometimes ran out of fuel for years.
- **Measured** with a scripted player and three saved games over eleven years: Ceres grew to 45 people, earned about $16M a month and cost about $5M, ate only food from Mars, and all four worlds were reached after about seven years. Whoever spends everything on Ceres at once while losing money every month still goes bankrupt, and the screen warns of it. With a mayor and no player, Ceres stayed alive and stood still.

**How the big money works (step 4).** Everything here opens when Mars has passed its test.
- **Every piece of land has its own metal** (`vein` in `worlds.json` and `exploring.json`), so that every town has a purpose: lithium under the first town and under flat land, iridium in craters, gold in hills, cobalt in canyons. Little ships bring platinum from the asteroids to Ceres, and that is possible only from there. The screen says what lies under a place before a town begins.

| Metal | Usual price of a tonne | Where |
|---|---|---|
| Lithium | $2M | First town, flat land |
| Cobalt | $2.5M | Canyons |
| Gold | $3M | Hills |
| Platinum | $4M | Ceres |
| Iridium | $7M | Craters, very little of it |

- **Veins run out.** A rare metal mine empties its square in 40 months, and then finds only a fifth as much until it moves. Good squares for it are therefore worth something again. At most two in a town.
- **The way home.** On Mars the ships that landed wait for the next window, and then take 50 t each to Earth. On Ceres 6 t leave every month, because it is the port. All rules are in `market.ts`.
- **The market** (`market.json`). Every tonne that is sold lowers the price of that metal, and it comes back slowly (8% of the way each month). Prices swing a little by themselves, and every few months there is news that moves one of them. So several kinds of metal earn more than much of one kind.
- **Selling:** the player sells by hand, or the sales office does it for 5%: as long as the price is good, or at once. Each sell button shows what comes in and where it leaves the price.
- **Buying back the company** (`buyOut` in `investors.json`). Five parts, each dearer than the one before, and dearer with every year and every person away from Earth. With every part investors take a fifth less of the unused cash, and also give a fifth less. Whoever owns all five has no investors: nobody takes cash, nobody suggests goals, nobody helps out. It is one of the big goals, after the four worlds.
- **The main job "mining"** now means rare metal mines that dig 60% more. The fixed income for ordinary ore fell from $0.12M to $0.08M a month for each of the first 60 people.
- **An eighth row of ideas, Metals** (seven ideas, with the question "Steady buyers" *or* "Auction house") and an eighth big project, the Mars cannon, which shoots 12 t of metal to Earth every month without a ship. The row is hidden until the Mars test is passed.
- Three new cards belong to mines. A card about a building now speaks of the town where that building stands. The great crash also halves what metal is worth.
- **Hard:** metal pays 15% less, and people away from Earth cost 60% from the test on instead of 50%. **Easy:** a part of the company costs about twice as much, because companies there get so rich.
- **The computer players** make the first town a mining town, sell at a good price, and buy parts of the company when they can spare the money.
- **Old saved games** open. Ships that landed in the last years count as waiting on Mars, and can carry metal.
- **The first hour did not change:** 48 of 48 games with the old and the new rules were the same, month by month.

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 8% (0%) | 0% (0%) | 33% (27%) |
| Easygoing | 33% (0%) | 36% (23%) | 53% (40%) |
| Lazy | 33% (0%) | 59% (36%) | 67% (53%) |

- Measured with 24 games on Normal, 32 on Hard (about half of them pass the test) and 12 on Easy. All three are inside their aims on Normal (keen under 10%, easygoing 20 to 50%, lazy more than half). The clock stops 48 times in ten late years, as before.

**How trade routes work (step 5).** Everything here opens when Mars has passed its test.
- **Every world and every main job makes one ware that nobody else makes** (`ware` in `worlds.json` and `townJobs.json`, the wares in `trade.json`). So a town with the same job as its neighbour has nothing to sell to it, and the choice of a main job matters for everybody else too.

| Who | Ware |
|---|---|
| The Moon | Moon glass |
| Ceres | Old water |
| A town without a main job | Red pots |
| Food | Mars cheese |
| Factories | Good tools |
| Mining | Miners' rings |
| Tourists | Dust globes |
| Science | Star charts |

- **Routes** join two places: a road between towns on one world, a ship line between worlds. Each has three sizes (lorries, railway, tube train; one freighter, three freighters, a fleet), and the bigger ones need ideas. A route costs money once, takes 3 to 10 months to build, and then a little every month. It carries goods both ways, up to its tonnes.
- **Goods travel on** over as many routes as they need, so a place in the middle earns its keep as a junction, and a full route holds up everybody behind it. Every place has room for two routes, and Ceres, the port, for four. Ship lines that touch Ceres cost half as much to run.
- **The Moon builds the freighters.** A rocket yard that works takes $75M off a ship line, out of its own metal and fuel. While nobody may launch from Earth, that is the only way to begin one.
- **What it brings.** A tonne pays most on another world. People are happier for every ware from elsewhere (2 points each, once they get 30% of what they want). As soon as goods can travel from Mars to the Moon, over any number of stops, Mars feeds the Moon too, and cheaply.
- **Worn and unhappy towns make and buy less** (`wornTimes`, `tradeSpirit`). Without this, routes built once paid for a company that did nothing else for ever.
- **Wishes.** Every 9 to 15 months one town wishes for a ware that it does not get, for two and a half years. Whoever brings it gets $30M, a better mood and some confidence. Nobody is punished for a wish that is forgotten.
- **What stands in its way:** dust storms slow the roads, the solar storm slows the ships, the fever the roads, and the fuel crisis makes ship lines dear.
- **The screen** is the second part of Market: a map of all places and routes. Tap a place, then tap where its route should go. Price, tonnes and monthly gain are shown before anything is built (`routeGives`), and a test checks that exactly this comes. Lorries, trains and freighters are seen on the towns, in the sky and on the map of the solar system.
- **A ninth row of ideas, Trade** (seven ideas, with the question "Robot drivers" *or* "Shop windows") and a ninth big project, the grand station on Mars. Seven new cards, a race against Vane (three routes), and a big goal after the company is bought back: every place has every ware.
- **For later:** the last test lets ships between the player's own worlds fly on. These routes are those ships.
- **The computer players** build the route that pays for itself soonest, and the next one when they can spare the money.
- **Old saved games** open, without any routes.
- **The first hour did not change:** 48 of 48 games with the old and the new rules were the same, month by month.

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 17% (0%) | 2% (0%) | 13% (7%) |
| Easygoing | 17% (0%) | 40% (19%) | 53% (53%) |
| Lazy | 42% (0%) | 50% (33%) | 53% (40%) |

- Measured with 48 games on Normal (42 passed the test), 32 on Hard (15 passed) and 12 on Easy, so on Easy and Hard one company more or less moves a number by 7 or 8 points. On Normal keen and easygoing are inside their aims, and lazy is just at its aim of half. The version before trade gave 0%, 29% and 50% in the same 48 games. With `wornTimes` at 0.35 instead of 0.05 the lazy player came down to 40%: a worn town has to lose nearly all its trade. The clock stops 48 times in ten late years, as before (counted in a company that builds no routes; no news about trade stops it).
- Trade made a keen company richer, not poorer (about $3,400M at the end instead of $2,900M on Normal). Step 6 turned that round a little, see below.

**Agreed with the owner before step 7.** The step is built in two parts, Venus first.
- **Venus is for holidays.** The player shares out the hotel beds between guests from Earth, who bring money, and people from the other towns, who come home happier. Money alone would only make the pile of late money bigger. Without Venus, people far from Earth slowly get tired of it.
- **The town on Venus hangs from balloons, and the player chooses its height.** Every building makes it heavier. High up there is more sun and a better view, but it can carry less. Low down it can carry more, but acid rain eats the buildings. Too much weight makes it sink.
- **Mercury is for power.** It is the only world that can send power to other towns, so they need fewer reactors. Crews stay for one shift and then go home.
- **The town on Mercury is a train that always follows the dawn**, between the burning day and the freezing night. New land rolls in from the front. At each junction the player chooses the way: metal, ice or a safe plain. Whoever runs out of rails is caught by the sun.

**How Venus works (step 7, first half).**
- **It opens when Mars has passed its test and an explorer has been there.** Windows every 19 months, 4 months on the way, and every rocket needs a heat shield. The whole first flight lands safely (`withAllOthers`), on Ceres too: a crew whose crates are lost would die there without anything the player could do. Its people come from Mars, and so does its food. Nothing solid comes from Venus, so every building has to be brought.
- **Everything has a weight** (`floats` in `worlds.json`, rules in `floats.ts`). A building weighs what it weighed on the ship, or what `weighs` says: homes full of air weigh little, a hotel with its guests a lot. The town itself carries 20 t, and every balloon 25 t more, or 38 t on a mast.
- **Five heights**, from the brown clouds to the blue sky. Each changes four things at once: what the balloons carry, the sun, the air from the stills, and how fast acid eats the buildings. The view is different too, and holidays are worth as much as the view. No height is the best for everything, and a test guards that.
- **The town moves one level a month.** Whoever is too heavy sinks one level a month. At the very bottom the crew cuts something loose: first what makes nothing, then what there are two of. Homes and balloons stay, and the last air maker goes last. New ships never sink the town in the month they land, so the player can always hang up balloons first. The loading screen shows what the town will weigh.
- **Weather** of five kinds is known two months ahead. Three kinds are bad and two are good, and most reach only some of the heights. The captain steers round the bad kind and dives to fill the air tanks. The player can take the wheel.
- **Holidays** (`holidays.json`, `holidays.ts`). One slider shares out the hotel beds. Guests from Earth pay, but every further one pays less. Your own people cost a little, and lift the mood in every other town by up to 12 points. That town needs beds for a sixth of its people, or fewer with a good view. From the fifth year after the Mars test on, people without holidays get tired: one point a year, up to 8.
- **The map is round and has an edge.** Hotels want to stand at the edge, away from balloons, and balloons on the five masts. Only some buildings can go there at all.
- **An eleventh row of ideas, Venus** (nine ideas, with the question "Short breaks" *or* "Silver spoons") and an eleventh big project, the silver whale, a balloon that carries 120 t. A race against Vane, an emergency (acid in the walls), four cards, four wonders for tours, and a ware (bottled sunsets).
- **On the screen:** a round floor under balloons, a sky that changes with the height, clouds, wind, fog and round rainbows. Two cards: one for the height, with what every level would change, and one for the beds. Venus has its own music and its own landing scene.
- **Old saved games** open, without a town there.
- **The first hour did not change:** 48 of 48 games with the old and the new rules were the same, month by month. Win rates on Normal (100 games): careful 94, everyday 34, beginner 0.

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 8% (0%) | 2% (2%) | 20% (13%) |
| Easygoing | 8% (0%) | 45% (40%) | 53% (53%) |
| Lazy | 33% (0%) | 90% (88%) | 93% (93%) |

- Measured with 48 games on Normal (42 passed the test), 32 on Hard (15 passed) and 12 on Easy. On Normal all three are inside their aims. People who get tired hurt a company that has stopped caring, and that is what lazy companies now feel (90% instead of 71%).
- A keen company on Normal now ends with about $2,200M instead of $3,200M, because Venus costs more than it brings. A company that was left alone with a town there stopped the clock about four times a year, as before.
- **For whoever adds such a world:** any world with `floats` in the data hangs in the sky, and any building with `guestBeds` takes part in the holidays. `map.shape` cuts squares out of a map.

**How Mercury works (step 7, second half).**
- **It opens when Mars has passed its test and an explorer has been there.** A window every 4 months, 4 months on the way. The whole first flight lands safely. People come from Mars, and so does their food.
- **The town is a train** (`rolls` in `worlds.json`, rules in `rails.ts`). Its map has three rows of wagons, and two rows of land on each side. The wagons stand still on the screen, and the land rolls by: one new column for every section of rails. What a building gets from the land beside it therefore changes every month. Buildings stand on wagons only, and the last two wagons are the best place for mirrors.
- **Every month the sun comes one section closer.** One section of rails takes about 10 t of metal. Laying one a month keeps the train where it is, two bring it forward, none lets it fall back. The player says how far in front it should be:

| | Power from mirrors | Air | Breakdowns |
|---|---|---|---|
| Sunrise, 1 month in front | 35% more | 15% less | more than twice as many |
| Dawn, 2 months | as usual | as usual | as usual |
| Twilight, 3 months | 35% less | 15% more | fewer |
| Deep night, 4 months | 70% less | 30% more | a few more |

- **Without metal the train stands still**, and the sun catches it. Nobody is killed at once: things break five times as often, and the mood falls by 25. Then the crew takes a building apart for its metal and drives on over it, first what makes nothing and what there are two of.
- **Junctions.** Every 9 to 14 months the rails split into three ways: smooth plain (cheap and dull), iron hills (metal), dark craters (ice, little light), glass flats (more breaks), silver cliffs (dear rails), blue hollows (science). One of the three is always an easy one. The screen shows for each way how much metal is left over, and how much air and power there will be, worked out with the same rules (`rideOn`). Whoever does not choose gets what a good foreman would take, and the foreman can do it always. The land of the next three months is seen in front of the train.
- **Power travels as light** (`beams.json`, `beams.ts`). A sun cannon turns 90 kW into 80 kW of light. A power dish in any town on the Moon, Mars, Ceres or Venus turns 80 kW of light into power again: it weighs 5 t and costs $9M, where a reactor weighs 12 t and costs $25M. Every town gets light for one dish before any town gets it for two. Light works in every month, also in dust storms and at night. Earth buys what is left, and pays less for every further kilowatt. When the train stands dark, so do the dishes.
- **Crews stay for one shift** (`shifts`, `shifts.ts`): 4, 8 or 12 months. A new crew is 10 points happier, and loses a point and a half every month. Changing it costs $4M and half a million for each person. Below zero cash nobody comes, and the old crew has to stay. So short shifts mean a happy, dear train.
- **Mayors** keep the train running: metal and air first, then mirrors, then sun cannons for dishes that stand in the dark. They choose the ways too. Mayors of other towns buy dishes when there is light to spare.
- **Nothing here pays for the whole.** A big train earns about $3M a month from Earth and costs more than that. What it gives is power everywhere else.
- **A twelfth row of ideas, Mercury** (nine ideas, with the question "Second-hand rails" *or* "Bigger mirrors") and a twelfth big project, the sunflower: power dishes make twice as much. A new metal (silver, from silver drills), a ware (pocket suns), a race against Vane, an emergency (hot axles), four cards, four wonders for tours, and a big goal: light for every town.
- **On the screen:** a train with the sun behind it and the night in front, land that slides by, rails that are laid as far as there is metal, and beams of light that leave Mercury and come down on the dishes. Four cards: which way, how far in front of the sun, who gets the light, and how long a shift is. Mercury has its own music and its own landing scene.
- **Found while building this:** a mayor never bought a sun cannon, because nothing told it that light is worth something, and then left the cannon without a worker.
- **Old saved games** open, without a town there.
- **The first hour did not change:** 48 of 48 games with the old and the new rules were the same, month by month. Win rates on Normal (100 games): careful 94, everyday 34, beginner 0.

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 0% (0%) | 2% (2%) | 20% (13%) |
| Easygoing | 17% (8%) | 50% (45%) | 67% (60%) |
| Lazy | 42% (0%) | 90% (88%) | 93% (93%) |

- Measured with 48 games on Normal (42 passed the test), 32 on Hard (15 passed) and 12 on Easy. On Normal keen and lazy are inside their aims, and easygoing is just at its upper limit of 50%. If an easygoing company should have it easier, look here first.
- A keen company on Normal now ends with about $1,400M instead of $2,200M. A rich company with towns on Venus and Mercury that is left completely alone is bankrupt after four to eight years, and the clock stops about five times a year. Twenty small trains with the suggested first load, never looked after, were all alive after eight years.
- **For whoever adds such a world:** any world with `rolls` is a train, any with `shifts` changes its crew, any building with `beams` sends light, and any with `catches` needs it.

**Agreed with the owner before step 8.** The step is built in three parts: Jupiter's moons, the great discoveries, Titan.
- **Jupiter's moons are the laboratory.** The town is dug into the ice of Europa, and the player sees it from the side, like a slice. Near the top it is cheap, but the radiation makes people ill. Deeper is safer, and every level costs work and power. At the bottom lies a dark sea, which submarines explore bit by bit.
- **Something small and strange lives in that sea.** The player finds it out step by step over several years, from odd chemistry to something that glows. It is the biggest moment of the game, and the player decides what to do with it.
- **Titan is the filling station, and it is two things at once** (the owner liked both ideas). On land every building warms those beside it: too cold, and pipes and people freeze; too warm, and the ground melts and the building sinks. On the lakes a fleet of boats fetches fuel and plastics through storms, tides and fog.
- **Great discoveries.** Besides a row of ideas for each new world, every old row of the tree grows by one or two very big ideas at its end. Only Jupiter's laboratory makes them possible, and each one changes a rule of the game.

**How Jupiter's moons work (step 8, first part).**
- **It opens when Mars has passed its test and an explorer has been there.** A window every 13 months, 10 months on the way, and every ship needs legs. The whole first flight lands safely. On the way **every ship fills its tanks at Ceres** (`refuels` in `worlds.json`), with 30 t of fuel: without the port nobody gets to Jupiter. People come from Mars, and so does their food.
- **The town is a slice through the ice** (`ice` in `worlds.json`, rules in `ice.ts`). Every row of the map lies deeper than the one before, from the surface down to the roof of the sea. Drills melt rooms, one square after the other, and the player says in which order. Every level takes more work, and a lift needs power for every level. Clear ice shields better but takes longer, salty ice is quick but things break there, warm ice helps the ice melter, old ice helps the labs. What is melted becomes air.
- **Radiation** falls with every level: 100 on the surface, 50, 30, 16, 5, 1, and 0 at the bottom. People get what reaches them where they sleep and where they work. Up to 12 nobody falls ill, and above that fewer and fewer people can work. From 60 on some die. Walls of water stop almost half. Every one or two years **Io is angry**: for two or three months there is more than twice as much, known two months ahead, and everybody can sleep on the floor of the deepest room instead of working near the top.
- **The dark sea** (`sea`, `sea.ts`) is a second map under the first, five rows deep. Submarines leave from docks at the bottom of the ice and light it up square by square. The water gets warmer near a spring, so finding the four warm springs is a game of hot and cold. Every luck number has another sea.
- **Answers** are a second kind of science, and only this laboratory makes them. A submarine brings jars of water from a spring, which has to rest between two visits, and a wet lab turns them into answers. The great discoveries will cost answers.
- **The life in the sea** is found in five steps (`story`), from odd chemistry to gardens of light that talk to each other. Each step needs springs and jars, and brings a card with a real choice. The third step, "It is alive", has a big scene of its own. The last card is the one that the owner asked for: open a window for everybody, leave them alone for ever, or bring a little of it home.
- **Nine new buildings**: melt drill, ice melter, wall of water, deep lab, submarine dock, wet lab, spring turbine (90 kW for ever, one for each spring), glass bell and Jupiter telescope.
- **A thirteenth row of ideas, Europa** (eleven ideas, with the question "Long batteries" *or* "Two to a dock") and a thirteenth big project, the garden of lamps. A ware (red salt), a race against Vane, four wonders for tours, and a big goal: find out what lives in the sea.
- **Mayors** melt their way down to the sea, keep everybody below the safe line, grow the crew to 26, and buy docks and wet labs when they can pay for everything those need.
- **On the screen:** the slice, with Jupiter in the sky, a lift, and lamps in the water. Three cards: what is melted next, how much radiation people get, and the sea. Europa has its own music, its own landing scene and a mark for radiation storms on the line of months.
- **Found while building this:** a mayor never bought submarines, because nothing told it that answers are worth something; and two labs took all the hands that the drills needed.
- **Old saved games** open, without a town there.
- **The first hour did not change:** 48 of 48 games with the old and the new rules were the same, month by month. Win rates on Normal (100 games): careful 94, everyday 34, beginner 0.

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 8% (0%) | 5% (5%) | 20% (13%) |
| Easygoing | 25% (17%) | 50% (45%) | 67% (60%) |
| Lazy | 42% (0%) | 90% (88%) | 93% (93%) |

- Measured with 48 games on Normal (42 passed the test), 32 on Hard (15 passed) and 12 on Easy. On Normal keen and lazy are inside their aims, and easygoing is just at its upper limit of 50%, as before. A keen company on Normal now ends with about $800M instead of $1,400M, because the laboratory costs far more than it brings: it pays in answers. A rich company with towns on every world that is left completely alone is bankrupt after about five years, and the clock stops about five times a year, as before.
- **For whoever adds such a world:** any world with `ice` is a slice that is melted out, any with `sea` has dark water below it, any with `refuels` needs fuel on the way. An idea or a project with `answers` costs answers, and a need with `life` waits for a step of the story.

**How the great discoveries work (step 8, second part).** They show what Jupiter's job is for the other worlds: answers from the sea change the rules everywhere else.
- **Fifteen of them**, at the end of every row but Europa's own. Each costs science and answers, and each one that is found makes the next one an answer dearer. So nobody gets all of them soon, and the order matters. Nobody sees them before an explorer has been at Jupiter.
- **Each one changes a rule**, not a number a little. The card shows the rule before and after:

| Row | Discovery | What changes |
|---|---|---|
| Rockets | The back door | A Mars window every 13 months instead of 26 |
| Rockets | Torch ships | Every long journey takes half as long |
| Power | Reactors for ever | Reactors never wear out, and no longer count as coming from Earth |
| Power | The long wire | Towns on one world share their power |
| Food and water | Light bread | Greenhouses need no power and never fall ill |
| People | Star children | Children are born in happy towns on Mars with a free bed |
| Machines | Walls that heal | Towns no longer get old, and old ones get young again |
| Machines | Machines that think | Two people do the work of three |
| The Moon | Ships that grow | A rocket yard builds two ships for every window |
| Ceres | The sling | Explorers and ships for Europa need no fuel |
| Metals | Hungry dust | Veins never run out |
| Trade | Recipes by radio | One crate of a ware is enough to please a town |
| Guests | Glowing cabins | Wonders never get old |
| Venus | The air loom | A building that makes buildings out of air |
| Mercury | The ring closes | Rails cost a tenth |

- **Some need the life in the sea** (light bread, star children, hungry dust, glowing cabins), because they come from it.
- **The day it is found** is a big day: a card with a picture, the clock stops, and investors, people and researchers enjoy it. "What now?" says when there are enough answers for the next one. Two big goals were added: the first five, and all of them.
- **Nobody can buy a great discovery**, and Vane cannot ask for one.
- **For whoever adds one:** `great` holds the words before and after, `answers` its price, `everywhere` what it changes in the data for every world and every screen (also windows and journeys, which the usual `effects` cannot reach), and `notes` new words for buildings. `science.great` says when they appear and how much dearer each one gets. The rules are in `great.ts`.
- **Found while building this:** after its short wish list, the keen computer player never answered another question of the tree. So since Ceres came, every measurement of the long game was played by somebody who stopped at about 40 ideas. Now it answers them all (only after the Mars test, so the win rates stay comparable), and both versions were measured again with the same player:

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 0% (0%) | 2% (2%) | 0% (0%) |
| Easygoing | 17% (0%) | 39% (24%) | 47% (27%) |
| Lazy | 50% (0%) | 63% (39%) | 53% (53%) |

- Measured with 48 games on Normal (46 passed the test), 32 on Hard (15 passed) and 12 on Easy. The version without the great discoveries gave the same nine numbers with the same player. On Normal all three are inside their aims.
- **What this does not say:** how much the discoveries are worth. The keen player made some of them in 6 of 11 games, between one and seven, and the first one only about 14 years after the Mars test. So they hardly had time to change anything.
- **Late money piles up again.** A keen company on Normal now ends with about $3,500M, not $800M, because it has all the ideas that earn money. The earlier tables made the late game look poorer than it is for somebody who plays well. This belongs to step 10 (balance).
- Win rates on Normal (100 games): careful 94, everyday 34, beginner 0, as before, and 48 of 48 games in the first hour were the same with the old and the new rules. The clock stops about five times a year in a rich company that is left alone, as before.
- **Old saved games** open. Nothing is found in them yet.

**How Titan works (step 8, third part).** Its job is the filling station: what it makes is for everybody else, and its plastics end the need for Earth.
- **It opens when Mars has passed its test and an explorer has been there.** A window every 12 months, 14 months on the way. Every ship needs a heat shield, and fills its tanks at Ceres, with 40 t of fuel. The whole first flight lands safely. People come from Mars, and so does their food.
- **Warm, and not too warm** (`heat` in `worlds.json`, `warms` in `cargo.json`, rules in `heat.ts`). Every building has a number: its own warmth, plus that of the four squares beside it, plus the ground. From 2 to 5 is good. Below 2 it freezes and stands still (in frozen homes people still sleep, and are very unhappy). Above 5 the ground melts under it, and after 5 months in a row it is gone. What cools down in time comes up again.

| Gives warmth | Takes warmth | Stands any cold |
|---|---|---|
| Reactor 3, stove 3, refinery 2, steam house 2, and 1 from homes, club house, garden dome, clinic, rescue station, print shop, ice melter and moulding shop | Cooling fins 3, ice rink 2, filling station 1 | Reactor, stove, boat house, lake pump, filling station, power dish, cooling fins, ice rink, wing tower |

- **The ground matters too:** old hard ice carries 3 points more, dune sand gives one, and the shore takes one. Something broken or at rest gives no warmth, so one breakdown can freeze a whole corner. Before anything is placed, the screen shows the number on every free square, and what would freeze or melt beside it. A test checks that exactly this happens.
- **The lake** (`lake` in `worlds.json`, rules in `lake.ts`) is a chart of 11 by 7 squares, and every luck number draws another one. A long ridge cuts it in two. It has three gaps: the Throat, which is always open and dangerous, and two that need middle or high water. The water rises and falls in eight months, and the card shows that in advance. Lake pumps at the shore work only at the right tide.
- **Boats.** Each boat house has one boat. The player taps a place on the chart and picks the quick or the careful way. Both show months, danger and tonnes. The boat goes there again and again until told otherwise, and it waits by itself when the water is too low. Two places near home have little. Two of fuel and two of tar lie behind the ridge and have much. Places fill up again slowly. A boat in trouble loses half of its load and has to be mended, and nobody dies. "The captains choose" does it all alone.
- **Weather** of four kinds is known a month before (three with an idea): fuel rain (a point colder, higher water, one storm more), orange fog (boats half as fast), warm wind (a point warmer, lower water) and Saturn nights, when everybody is happier. Now and then something strange shows up on the lake for five months, and a boat can have a look.
- **Plastics end the need for Earth.** Only boats bring tar, and a refinery cooks 8 t of it into 6 t of plastics. A **moulding shop** in any town turns 1.5 t of plastics a month into up to 2 t of spare parts and 1.5 t of building kits. So spare parts, the last thing that had to come from Earth, can be made in every town. This matters for the last test (step 9).
- **Tankers** (`tankers.json`, `tankers.ts`) leave the filling station every month with 24 t. The player says who comes first: plastics for the towns, fuel for the ports (Ceres, the Moon), or strangers, who pay, and less for every further tonne.
- **Ten new buildings:** lake pump, boat house, refinery, filling station, stove, cooling fins, steam house, ice rink, wing tower and moulding shop.
- **A fourteenth row of ideas, Titan** (twelve ideas, with the question "Big boats" *or* "Quick boats") and a fourteenth big project, the long hose: every ship to Mars and beyond carries a third more. A sixteenth great discovery, **cold sleep**: every rocket has room for three times as many people. A ware (amber beads), a race against Vane, an emergency (burst pipes), four cards, four wonders for tours, one more way to get ready for the fuel crisis, and a big goal: plastics for every town.
- **Mayors** put things where they are warm enough, leave a little room for bad weather, buy boats, refineries and filling stations one after the other, and moulding shops for every town when there are plastics to spare.
- **What the first explorer learns about pumps** on Titan now helps the lake pumps there as well.
- **On the screen:** a lake that rises and falls in front of the town, icicles on what is frozen, leaning buildings in puddles, Saturn in the sky, rain as slow as snow. Three cards: warmth, the lake with its chart, and the tankers. Titan has its own music, its own landing scene and a splash when a boat leaves. The map of trade routes is taller now, because eight places did not fit.
- **Found while building this:** every building that waited for anything was said to be "waiting for fuel". Now the screen names what is missing, also on Europa. The Moon's card listed jars of sea water that cannot be there.
- **Old saved games** open, without a town there.
- **The first hour did not change:** 48 of 48 games with the old and the new rules were the same, month by month. Win rates on Normal (100 games): careful 94, everyday 34, beginner 0.

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 0% (0%) | 7% (2%) | 0% (0%) |
| Easygoing | 17% (0%) | 37% (24%) | 47% (27%) |
| Lazy | 50% (0%) | 65% (41%) | 53% (53%) |

- Measured with 48 games on Normal (46 passed the test), 32 on Hard (15 passed) and 12 on Easy. On Normal all three are inside their aims. A keen company on Normal now ends with about $3,000M instead of $3,500M, and 7% instead of 2% get into trouble.
- **What this does not say:** how Titan changes the game in the long run. The keen player settled Titan in 10 of 11 games, but only 12 to 15 years after the Mars test, so the measurement ends one to four years later. By then one to six of its eight or nine towns had a moulding shop (none in one game). Nobody lost the town on Titan.
- A rich company with a town on Titan that is left completely alone is bankrupt after about five years, and the clock stops four to five times a year, as before.
- **For whoever adds such a world:** any world with `heat` is a town on frozen ground, any with `lake` has a chart and tides. In `cargo.json`, `warms` is warmth, `hardy` stands any cold, `tidal` needs the right water, `boats` sends boats, `usesUp` eats a material, `pours` sends tankers, and `moulds` needs what the tankers bring.

**Agreed with the owner before step 9.** The last test is called **the long silence**.
- **The player keeps playing.** For five years Earth neither calls nor answers. Earth was the bank, so money stands still: nothing is paid and nothing can be bought. Only things count: food, air, fuel, spare parts, building kits and people. A fleet of freighters shares them out between the worlds, and the player says how many fly to each. Now and then something goes wrong that they have to decide.
- **Every world lives.** The test is passed if people still live on every world that was settled when it began, and if at least three in four of all people are alive. If not, the player can try again later. This is the owner's own rule turned into a test: every world has its job, and the chain holds only if all of them do it.
- **A test that turns real.** The player asks Earth not to call. In the third year even the emergency line goes dead, and nobody can call the test off any more. At the end they learn why, and now it is their worlds that can help Earth. Afterwards the game goes on.

**How the last test works (step 9).** It is called the long silence. All eight worlds are built, so this is the question they were built for: does the chain hold without Earth?
- **Before it** (`needs`, `worlds` and `people` in `silence.json`, rules in `silence.ts`): the first test is passed, people live on five worlds, and 150 people live away from Earth. It never begins with debts, during a crisis, or while an explorer is on its way. The page "The long silence" is behind a button on the Towns screen, and it is a big goal in "What now?".
- **Getting ready.** The page shows who does their job in the chain, food, air and spare parts for all worlds together (what is needed, what is made, how long the stores last), what would help, and which machines wear out before the end. The player buys freighters ($60M each, or a yard on the Moon builds them out of its own metal and fuel, 24 at most), fills every store, and can tell the mayors to get ready: then the ones on Mars grow food for everybody. That takes several Mars windows, because greenhouses come by ship.
- **The odds are rehearsals.** Ten times the next five years are played with other luck and the last answer on every card (`silenceTrial`). The dial shows how many were passed, and who died where. The game's real luck is never used.
- **Five years without Earth** (60 months). Money stands still: nothing is paid and nothing can be bought. Whatever waits for an answer from Earth waits exactly as long (contracts, Vane, crises, settlers, prices). Rockets that are on their way still land. Research, town rules, mayors, emergencies and trade routes go on. Rovers stay at home, big projects rest, and every bed on Venus is for your own people. Old towns are mended with spare parts.
- **The fleet** (`fleet.ts`). Every freighter brings a number of loads a month: three to the Moon, Mars, Ceres and Venus, two and a half to Mercury, two to Europa, one and a half to Titan. A load is 12 of air, 12 of food or a tonne of spare parts. Each ship burns 1.5 t of fuel a month, first from Ceres, then from Titan, then from the Moon. The player says how many fly to each world and how much everybody keeps for themselves (one, three or six months), or the harbour master does it. The screen shows what every ship will bring, and a test checks that exactly this comes. A special trip takes 12 people or 30 t of buildings made from kits to another world. Ships of trade routes count too.
- **Every world has its part in it** (`chain`): Mars gives food and people, the Moon ships and kits, Ceres fuel, Venus holidays (people miss Earth a little more every five months), Mercury light, Europa good advice (15 points better odds on every card of the silence; an ordinary lab will do too), Titan the plastics for spare parts. Without one of them it is harder, and the page says why.
- **It turns real.** In month 30 the emergency line goes dead, and nobody can call the test off any more. Before that, calling Earth costs 10 points of confidence. From then on the music and the sky change. Seventeen new cards tell the story and bring the troubles, and none of them costs money. At the end every telephone rings, Earth says what happened, and the player chooses how to help: light, parts or open doors. Each helps the company for ever.
- **Passed** if somebody lives on every world that was settled on the first day, and at least three in four people are alive. That brings 40 points of confidence, a better mood everywhere and 300 science. If not, the player can settle what was lost and try again after a year. The last page tells what became of each world, and the game goes on.
- **The clock** stops about 15 times in these five years in a company that is ready, and about 26 times in one that is not. Shortages and deaths stop it only now and then (`warned`), because whoever knows it already needs time to mend it. At first they stopped it nearly every month.
- **On the screen:** the page with its ring of worlds, a strip under the big goal, "Fleet" instead of the screens that need Earth, a dark Earth on the map of the solar system with freighters between the worlds, freighters in the sky of every town, three big scenes (Earth hangs up, the line goes dead, every telephone rings), three sounds and a piece of music.
- **How hard it is,** tried with one big company of 488 people on seven worlds that got ready in different ways: with mayors who were told to get ready years before it passed 22 of 22 rehearsals, without any preparation 4 of 10, and without it but with full stores and everybody keeping only one month 9 of 10. So the last test rewards planning, and food is what most companies lack.
- **The freighters never stop again** (`fleetFlies`). From the first silence on they fly for ever, also if it was lost or called off, and the page keeps their controls. The fleet costs no money, only fuel.
- **Found while building this:** machines wear out in the silence and cannot be replaced, so the page names them before. And at first the freighters stopped on the day Earth called: worlds that lived on the air they brought were empty a few months later, in 8 of 16 long games of the keen player. Since they fly on, in none.
- **Old saved games** open, without freighters.
- **The first hour did not change:** 48 of 48 games with the old and the new rules were the same, month by month. Win rates on Normal (100 games): careful 94, everyday 34, beginner 0.

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 0% (0%) | 2% (2%) | 0% (0%) |
| Easygoing | 17% (0%) | 37% (24%) | 47% (27%) |
| Lazy | 42% (0%) | 63% (39%) | 53% (53%) |

- Measured with 48 games on Normal (46 passed the test), 32 on Hard (15 passed) and 12 on Easy. On Normal all three are inside their aims.
- **How the keen player does in it:** it gets ready, and begins when three rehearsals out of three go well and the food lasts. That is 11 to 15 years after the Mars test on Normal, so most silences are still going on when the 16 years of the measurement end (89% began one, 11% had passed it). Played for 22 years, 15 of 15 companies passed, and ten other rehearsals on the first day had said 9 or 10 of 10. So the odds on the screen are honest.
- A keen company on Normal now ends with about $1,200M instead of $3,000M. That is mostly because its money stands still in the last years of the measurement, so late money still belongs to step 10.
- **For whoever adds such a world:** `silence.json` needs three things for it: how many loads a freighter brings there (`fleet.loads`), what it gives to the others (`chain`), and its last words (`endings`). `npm run check-data` says so if one is missing. A card with `silent` comes only during the silence.

**How guests, settlers and sales work (step 6).** Everything here opens when Mars has passed its test. Every world keeps its own job: **tours** run through every place worth seeing, **settlers** go to Mars, the home, **rockets** for sale come from the Moon, the shipyard, and **ideas** are sold on Earth, the bank.
- **Passenger liners** (`tours.json`, `tours.ts`). The player buys a liner for $280M, or $200M if a rocket yard on the Moon builds it. They name it, choose up to five stops, and one of three kinds of cabins. Two liners at most, three with an idea.
- **Wonders.** Every place has things to see: the world itself, its land, its main job, its best buildings, big projects, and settlers who feel at home there. Each counts once on a tour. Six points make a star, five stars are the most. Far places make the trip longer, so a long tour is not always the best one.
- **Wonders get old** while a liner shows them, and come back while nobody does. So a tour has to be changed now and then. New stops cost $6M, other cabins nothing.
- **Cabins:** bunks fill up on any decent tour, pay little, and cheer up every town on the way. Suites fill only on the very best tours, pay the most, and annoy people. A test guards that each of the three is the best for some tour.
- **Settlers** (`newcomers.json`, `newcomers.ts`). Twelve groups with a name, such as the beekeepers, the football club or a whole village, ask for a home about every 10 to 16 months. Each wants certain things in its town: a building, a mood or a main job. The player picks the town, and sees what is missing there. Beds, air and food always stand first on the list, because people die without them.
- **Settlers pay half at once, and half when nothing is missing.** They come at the next window in a ship of their own, which needs no launch pad. From then on they cost money every month, like everybody on Mars, and a little more. What they bring lasts for ever: more food, fewer breakdowns, more science, better pay for tours. As long as something is missing, their town is unhappier. Saying no costs nothing, but Vane asks them next, and they may ask again after three years.
- **This is what late money is for.** They pay once, and the bills never stop. Whoever welcomes everybody has a big, happy, expensive Mars.
- **Two things keep that from being a trap.** The card says what an average month looks like after they have come, and whether the company can still pay for that in ten years, because its own bills grow every January (`monthWith`). And word gets round: while two groups still wait for what they were promised, nobody new asks (`mostWaiting`). Without both, every easygoing company in the measurements went bankrupt.
- **The shop for rockets** (`sales.json`, `sales.ts`). One drawing from the workshop stands in the window. Buyers have a taste that changes about every two years (heavy loads, many seats, cheap, safe, and so on), and no rocket is best for all of them. The player sets one of three prices. Fewer people buy a rocket that has stood there for long, and a new one costs $18M to show. A rocket yard on the Moon makes each one a quarter cheaper, out of its own metal and fuel.
- **Ideas for sale.** Every 9 to 15 months somebody asks for an idea that the company has finished. Selling brings cash, but investors dislike it and Vane gets faster. Giving it to everybody brings confidence and science. Nothing is ever lost: the company keeps the idea.
- **A new building and project:** the grand hotel (at most two in each town) earns money and is a wonder, and the sky hotel over the Moon is the tenth big project. **A tenth row of ideas, Guests** has the question "Travel books" *or* "Famous guests".
- Eight new cards, a race against Vane (the first liner), and a new goal: a home for all twelve groups. A grounding, the fever and the crash hit guests and buyers too.
- **On the screen:** Market now has four parts (Metal, Routes, Tours, Shop), and Towns has two (Towns, Settlers). Liners fly over the towns and on the map of the solar system. There are big scenes for the first flight of a liner, and for settlers who leave and land.
- **The money shown is the money that moves:** tests compare tours, settlers and the shop with the real accounts, and the cash forecast knows all three.
- **The computer players:** the keen one buys liners, changes tours, welcomes settlers only where there is room, and sells rockets and ideas.
- **Found while building this:** settlers who all moved into the first town killed about 200 people in a game, because it ran out of air. Since then air and food are on the list, and the screen warns in red.
- **Old saved games** open, without liners, settlers or a shop.
- **The first hour did not change:** 48 of 48 games with the old and the new rules were the same, month by month.

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 8% (0%) | 2% (2%) | 20% (13%) |
| Easygoing | 17% (8%) | 40% (40%) | 47% (40%) |
| Lazy | 42% (0%) | 71% (67%) | 67% (60%) |

- Measured with 48 games on Normal (42 passed the test), 32 on Hard (15 passed) and 12 on Easy. On Normal all three are inside their aims (keen under 10%, easygoing 20 to 50%, lazy more than half). Win rates in the first hour are as before: careful 94, everyday 34, beginner 0 in 100 on Normal. The clock stops 50 times in ten late years instead of 48. Random button pressing and 16 older saved games found no errors.
- **Still open:** a keen company on Normal ends with about $3,200M instead of $3,400M, and with about 370 people on Mars. So settlers slow the pile of money down, but do not stop it. (When they cost more, keen companies ended with $2,100M, but every easygoing one went bankrupt.) The new worlds of steps 7 and 8 must do the rest.

## Better before bigger (agreed after the owner beat the game)
The owner reached all four worlds beyond Ceres and called it "a good start" that "needs a lot of work": too easy, repetitive, cluttered, and without much look, feel and sound. So the game gets better first. Step 4 of "Beyond Mars" begins after step 6 here. These replace anything above that disagrees.

| Step | What changes | What it mends |
|---|---|---|
| 1. A clear screen | One "What now?" card, about half the words, fewer stops | Confusing, repetitive |
| 2. Sound and feel | Soft music, sounds for launches, building and alarms, a mute button, launches and landings worth watching | Look, feel and sound |
| 3. Fewer, bigger jobs | Long contracts and special missions, such as a rescue, replace most of the small repeated jobs | Repetitive |
| 4. A rival company | It races the player to new worlds, takes customers and tries to hire the crew. The first brief said no rivals yet. The owner has now agreed to one | No tension |
| 5. Great crises | Every few years something big hits several worlds at once, such as a huge solar storm or a year without ships from Earth. About a year of warning, and preparation decides how bad it gets | No tension, too easy |
| 6. Balance | All three levels again, the late game too. A company that does nothing has to get into real trouble | Too easy |

- All six steps are done.
- **What was found before step 1:** a company with Mars, the Moon and Ceres, left almost alone for ten years, survived 14 times out of 14 with more than $500M. The clock stopped about 80 times before the Mars test, often only for a report. Most screens showed 250 to 750 words.

**How the clear screen works (step 1).**
- **"What now?"** (`Now.tsx`) stands at the top beside the map. It shows the big goal with a bar, why the clock stopped, and at most three things that wait, each with one button that leads to the right place. What is urgent comes first and in red. "Not now" puts a thing off for a year. Several towns with the same trouble share one line. While time runs, the card stands still.
- `needsYou` in `advice.ts` makes the list and its order. Every line has a `title` of a few words and a longer `text`. `bigGoal` names the next big goal: 100 people on Mars, the final test, a first crew on Ceres, the four worlds beyond, all big projects.
- **Words wait behind a tap.** `More` in `parts.tsx` folds them away. A new screen shows only names, numbers and buttons, and what is dangerous. It explains the rest behind a tap. Danger is never hidden.
- Mood, mayor and rovers share one card with three small pictures (`Strip.tsx`).
- **The clock stops for a decision, a death or a loss, not for a report.** Breakdowns, crop disease, worn-out machines, a wish of the investors and explorers coming home float past and stay in the list. Landings stop it only if there is something to unpack. People who want a job stop it only while the company has fewer than three people with a name. New: it stops when a good will run out before help can come.
- **Measured:** half the words on a screen (Mars 312 to 143, Missions 575 to 278, Towns 730 to 281). The clock stops 67 times instead of 79 before the Mars test, and 28 times instead of 40 in ten late years.
- A job that earns less than an empty pad says so.

**How sound and feel works (step 2).**
- **Nothing is recorded.** The game makes every note and noise itself, in the browser (`src/ui/sound`), so it stays one small file. `tunes.ts` writes the music, `effects.ts` holds the instruments and all sounds, `player.ts` is the loudspeaker with its settings, and `listen.ts` decides what is heard when.
- **The music is slow and soft, and rests often.** Earth, the Moon, Mars, Ceres and the map of the solar system each have their own. An emergency, the final test and the end of a game change it. The melody steps aside when it would rub against the chord. A test guards that.
- **At most three sounds for one month or decision**, the most important first. An emergency drowns out everything else. Music becomes softer under loud sounds. Browsers allow sound only after the first tap, so the opening card is silent.
- **Big scenes** (`scene/Show.tsx`) fill the screen for about eight seconds, and any tap or key ends them. `scene/shows.ts` decides when: ships that leave for Mars or Ceres and ships that land there, once for each window, the first flight to the Moon, explorers that leave and arrive, and lost ships. Towns with a mayor show only their first landing and lost ships. The ship that breaks up on the screen is always the one that the rules lost (`neverArrives` in `flights.ts`).
- **Small movements on the maps:** rockets leave smoke behind, new buildings come down with a bounce, and money that is spent or earned floats up beside the cash.
- **The loudspeaker button** at the top turns all sound off. The Game menu has the volume of music and of sounds, and a choice for the big scenes: every window, only the first, or never. These wishes stay in the browser under their own key, not in the saved game.
- Whoever asks their computer for less movement gets no big scenes and still maps, but keeps the sound.
- The loudness was measured, not heard, by the one who built it. The owner's ears decide.

**How contracts and special missions work (step 3).**
- **Long contracts** (`contracts.json`, `contracts.ts`) replace most small jobs. A customer with a name asks for three to eight flights of the same kind. The player signs once, chooses the rocket once, and the sales office sends the next one whenever a launch pad is free. It leaves the pads that the player wants at the next window. The pay for each flight stays the same, also when prices fall. (For a while customers offered the price they expected halfway through. That held nobody back, and left contracts worth almost nothing in some older games.)
- **At the end waits a bonus and a help that lasts** (`done`): phones earn more, rockets carry more, people work more, or investors trust the company more. The same contract can come back later, but its help counts only once. Some contracts open others (`needs` with `contract`), so a customer grows with the company. The biggest ones, and most special missions, come only to a company with at least four people on Mars. Without that, ignoring Mars paid off.
- Two are always on offer and at most two run at the same time. The first offer of a new company always fits a rocket it has, and can be finished in time with two launch pads. A test guards both.
- **Too late or walking away** costs the bonus and 6 points of confidence. A lost rocket does not count, and another one may fly. The card shows the month when all would be done (`contractPlan`), and says in red when that is too late.
- **Special missions** (`specials.json`, `specials.ts`) come every 13 to 21 months, each only once in a game, and never during the final test. There are ten, such as four people in a broken space station, a fever on Mars, a rock on its way to Earth or a president who wants to fly. The player chooses the way (fast and risky, or slow and safe), the rocket and perhaps a leader from the crew, who makes the odds better and can die. Saying no is always possible and shows its price first.
- **When the rocket arrives, a card asks what to do up there.** These cards are in `choices.json` with `often` 0, so nothing else brings them. The way and the leader add to their chances (`help` on the card).
- While a special mission waits, the office keeps the next free pad for it. If no pad gets free in time, the player can call off a job. A hard choice never comes in the same months.
- **Small jobs are still there** for a pad that would stay empty, folded away while the office picks them.
- **Measured** (computer players on Normal): the careful one flies about 7 small jobs a game instead of 35, and about 35 rockets for 8 contracts. A pad earns nearly the same as before. The clock stops 70 to 75 times before the Mars test (67 before) and 35 times in ten late years (28 before), because special missions ask for decisions.

**How the rival works (step 4).**
- **Vane Rockets** (`rival.json`, `rival.ts`, `race.ts`) belongs to Augusta Vane, who is vain, funny and never cruel. She buys the hill across the road in month 7 and brings a card. Before that nothing speaks of her. Everything of hers is violet.
- **Races.** Both companies want to be first: people on Mars, 10 people on the Moon, 50 people on Mars, a town that lives without Earth, and after that Ceres, the four worlds beyond, three towns, 250 and 500 people on Mars and 40 on Ceres. Whoever is first gets the prize. If it is Vane, confidence falls and customers pay a little less for about two years. Nothing is closed to the player for being second.
- **She waits for windows like everybody else** (`window`, `lands`). Her date is always shown, and so are the months she can lose before she misses a window. A few months can therefore cost her 26, which is the game's own joke turned round. A ship that has left can be neither held up nor hurried. In a tie the player was first.
- **What moves her date:** customers and crew she wins (faster), losing a race (4 months faster, so she never falls hopelessly behind), winning one (2 months slower), the answers on her cards, luck every 9 to 15 months, and the player, who can buy the engines she needs once a year, dearer every time (`outbid`).
- **Customers.** She wants about half of the new contracts too (`wanted`), one at a time. The offer has a violet ribbon with the month in which she signs. Then that customer flies with her for three years, and offers the player nothing. Walking away from a contract, or being late, sends the customer to her as well.
- **Crew.** Four cards try to hire somebody away. Paying always works. Whoever goes is not lost: they stand on the Crew screen under her name, and may ask to come home.
- **Her cards** (`rival` in `choices.json`) have their own pace, about every two years, and take the place of another card, so the clock does not stop more often. The last answer is always possible and costs no money. A truce keeps her away from customers and crew, but the races go on. Conditions about her are `rivalOn`, `rivalHired`, `rivalFirst` and `racing`; results are `slows`, `truce`, `bet`, `people`, and `who` with `crosses` or `returns`.
- **On the screen:** a strip with two small rockets under the big goal, her own screen behind it, a card when a race is over, her hill beside the launch site, her town behind yours on every world she has reached, her flags and ships on the map of the solar system, a big scene when she lands first, and a sound that is a little too pleased with itself.
- The dates were set by measuring when the computer players get there. On Easy she is slower and on Hard faster (`rival.speedTimes`).
- **Measured** (computer players on Normal, 24 games each): the careful one is nearly always first on Mars and with 50 people, and wins the race to the Moon about half the time. The everyday one loses the Moon every time, wins 15 of 24 races to 50 people and 9 of 21 to live without Earth. She takes about one customer a game and brings about five cards. In ten late years a company that does almost nothing still won most races there, because the save had a long lead. The clock stops 71 times before the Mars test and 37 times in ten late years (70 to 75 and 35 before).
- **Old saved games** open. She arrives there too. What was done before she came is no race and counts for nobody.

**How the great crises work (step 5).**
- **Six of them**, in `crises.json`. `crisis.ts` holds what the screen and the rules both need, `crises.ts` what happens every month:

| Crisis | What it does | Best leader |
|---|---|---|
| The great solar storm | Kills, breaks machines, burns satellites | Engineer |
| A year on the ground | Nobody may launch from Earth, and no supply ship leaves it | Head of sales |
| The great fever | Kills, and half the work stays undone | Doctor |
| The fuel crisis | Rockets cost more than twice as much | Engineer |
| The great crash | Takes cash, new jobs pay little, investors give nothing | Head of sales |
| The rain of rocks | Kills, and buildings are lost for ever | Commander |

- **The first is announced in month 44**, and strikes a year later. After each one it is quiet for 26 to 38 months. Those that have not come yet come first. About halfway through the year the news changes once: it comes two months sooner or later, or stronger or weaker than they said.
- **Ready from 0 to 100.** Every measure has points, and at 100 nothing happens. Some are begun (money or science, and a few months). Others count by themselves as long as they are true: a power bank in every town, spare parts in store, confidence, a rocket yard on the Moon. All points of one crisis together make 100 (a few more for the storm and the fuel crisis), so being fully ready is rare. Somebody from the crew can lead it, for up to 20 points on top. That grows over six months, and their own job rests until then.
- **The screen shows the harm in numbers before it comes** ("If it came today"), and what no preparation would mean. A test checks for every crisis that exactly this happens. Chance decides only who is hit, never how much.
- **It grows** (`force`): 70% of the numbers in the file at first, 4 points more every year, and another 4 for every year since the Mars test, at most 200. Prices grow with the years and with the people. Easy takes 0.7 of it, Hard 1.2.
- **Nobody is punished for something they could not help.** Somebody always lives in every town. While nobody may launch, contracts, promises, special missions and Vane wait as long as the player does. Ships built on other worlds still fly, so the rocket yard on the Moon is suddenly the most important building there is. A crew without a farm must have its stores filled before, and the screen says for how many months they last.
- **On the day it comes** a card asks one question (`often` 0, only the crisis brings it). At the end a card shows what it did and what the preparation saved. 75% ready or more pleases everybody, less than 30% annoys everybody.
- **The final test:** nothing new is announced, and a crisis that is on its way waits until the test is over, so the odds shown stay true.
- **Vane** is hit too, and loses a few months.
- **On the screen:** a strip under the big goal, its own screen, a mark on the line over the map, tape round the launch pads, northern lights or falling stones over the towns, a big scene for each of the six, and three new sounds.
- The cash forecast knows about a grounding: empty pads earn nothing until then, and supply ships cost money again after it.
- **Old saved games** open. Their first crisis is announced after eight months at the earliest.
- **Measured:** the clock stops 75 times before the Mars test and 44 times in ten late years (71 and 37 before): the warning, the day it comes, its card, and what follows from it. In ten late years (8 games each) 48 people died without any crisis, 81 with crises and no preparation, and 60 with preparation. Confidence ended at 56, 18 and 37.

**How the long game stays tense (step 6).**
- **Towns get old** (`wear` in `settings.json`, `wear.ts`), from the Mars test on, in about 10 years. A town that is completely worn does 30% less work, its things break two and a half times as often, and people are 15 points unhappier. It counts in steps of ten. The player renovates a town for up to $3M a building. The more worn it is, the more it costs. Mayors never do it: looking after old towns is the player's job.
- "What now?" speaks of it from 40%, in red from 70%. The clock stops once, at 70%. The Towns screen has one button for all old towns. The map shows rust, loose boards and sand.
- **A pile of cash no longer protects from everything.** What investors leave alone stops growing at 100 people on Mars.
- **Great crises grow twice as fast** after the Mars test.
- **Passing the test brings $150M**, because the years right after it are the hardest. On Hard everybody away from Earth also costs half from then on (`thenCostsTimes`). Before that, all 21 companies on Hard that passed the test (of 40) went bankrupt within about seven years, also with the rules before step 6 and however well they were led.
- **Three computer players for the long game** (`src/bots/later.ts`, `npm run late`). Keen looks after everything. Easygoing has kind mayors, prepares for no crisis and renovates late. Lazy plays like the keen one for six years and then only presses "Go on".

| In trouble within 16 years after the Mars test (bankrupt) | Easy | Normal | Hard |
|---|---|---|---|
| Keen | 5% (0%) | 5% (5%) | 42% (16%) |
| Easygoing | 25% (0%) | 50% (32%) | 53% (37%) |
| Lazy | 30% (0%) | 86% (77%) | 63% (37%) |

- These were the numbers after step 6. The newest stand in "How guests, settlers and sales work". "In trouble" means bankrupt, a town lost, or three in ten people gone. Aims on Normal: keen under 10%, easygoing 20 to 50%, lazy more than half.
- **"Doing nothing survives" was true only for a rich company with many towns.** A company that is left alone right after the test was already bankrupt within four years (11 out of 11), before anything was changed. The rich one of the earlier tests, left alone for ten years, now ends with $237M instead of $422M, 92 dead instead of 81, and confidence at 4. 1 or 2 of 8 such companies go bankrupt, where all 8 survived before.
- **Easy stays as it is.** The everyday player still wins about 95 in 100 there, above the aim of 90. Everything that held them back (five launch pads, less work, more emergencies) hurt beginners more.
- **What each part is worth** to the careful player on Normal (60 games each, 95 in 100 with everything): without research 78, without own rockets 76, without the Moon 48, without good squares 90, without a happy town 93. The owner wanted the Moon to matter, so it stays. Squares and happy towns still matter less than they should.
- **The clock** stops 73 times before the Mars test and 48 times in ten late years (75 and 44 before).
- **Old saved games** open. Their towns start as good as new. A company with more than $400M loses the rest to its investors in the next January.

## The way forward is always in sight
The owner could not go on during a short circuit on Ceres. Four buildings were in trouble and every team was busy, so the card had grown longer than the screen. "An hour passes" stood below its edge, and "Go on" is not there during an emergency.
- **In the place of "Go on" there is always a button that leads on.** In an emergency it says "Send a team" (and shows the building that needs one most) or "An hour passes". On another screen it says "Emergency" or "Decide". When a game is over it says "How it ended". It is never grey without a reason.
- **The buttons that end a long card stay at its lower edge** (`stay` in `style.css`), however low the screen is. A shadow shows that there is more above or below.
- An emergency always shows its own town first, also when a ship lands somewhere else in the same month.
- `tests/screen.test.ts` opens the real screen, and plays three emergencies with only the buttons that stand there.

## Agreed rules
- **Shared launch pads.** Customers, satellites, Moon ships and Mars ships all need a free pad. A pad that is busy cannot launch for Mars, so every offer shows whether it ends before the next window.
- **Four vital goods:** air and water (one row, because the same machines make both), food, power, spare parts.
- **"% from Earth"** is the share of this month's full need that was met by something only a ship can replace: packed supplies, reactors with sealed fuel, and life support units that wear out. What Mars made earlier and stored is shown separately. Always rounded up, never averaged across goods. Each row also shows how long it lasts with no more ships.
- **Workers and power go where they are needed.** First nobody goes short this month (if power is short, homes go dark before the machines that make air and food), then whatever the player put first in line gets its crew, then every need is met without using up the stores, then whatever Mars makes least of gets the next machine. A machine with no crew is shown as "not needed now" if Mars already makes enough of that good.
- **The player has a say.** Every building that needs workers or power can be "first in line", "as usual" or at "rest". Resting frees its crew, uses nothing and cannot break. Homes cannot rest. The owner sent people to the Moon who never went to the rocket yard, because hotels, labs and mines came before it.
- **A rocket yard gets its crew by itself** in the month a Mars window opens, right after air and food. In every other month those people work elsewhere, and the yard is not shown as waiting. The card says who is waiting and why, in numbers.
- **Repairs** go first to machines whose good Mars cannot make enough of, then to those first in line, then to the most important ones.
- **The Moon's supply ship also brings what broken buildings wait for.** Until this was fixed it kept exactly 3 t, daily wear took a little, and a serious repair needs 3 t. So every serious breakdown on the Moon lasted for ever, and a third of all yards stood broken when a window opened. `tests/staff.test.ts` guards it.
- **Breakdowns are gentler** than they were: 2% a month instead of 2.8%, and three times as often instead of five when spare parts run out. Room on a Mars ship that would fly empty is filled with more spare parts, up to twice the usual need (`packUpTo`), and a town that stands already always gets the parts for one serious repair on top (`packPlus`), because the usual need is only an average and a machine without parts waits for months, sometimes for years.
- **Spare parts leave Earth last.** Mars workshops can cover at most 75% of any repair until a late research project (Mars electronics). This keeps the final gamble real.
- **The first 60 people on Mars earn a little** (TV and research), as much as each person costs. Everything else Mars needs still costs money, so it loses money for years. (With the tech tree Mars had become a gold mine, and nearly every game was won.)
- **Moon flights and the Moon town use the same code as Mars**, with different numbers and their own buildings. Only a world with a final test (`independence` in `worlds.json`) can end the game when everybody there dies. Fame, and the cash investors let you keep, count people on Mars only.
- **What is true on one world only.** The Moon has no air, so it has no wind, no dust storms and no dusty solar fields. The owner found texts that said otherwise. In the data files `only`, `noteOn`, `wordsOn` and `saysOn` give a world its own rules and words, and `on` ties a card, or what it changes, to one world. A test looks for storms where there are none.
- **Luck:** customer launches fail, Mars ships are lost, machines break, crops get diseased, great dust storms hit. The first Mars ship always lands. Storms and disease are in `events.json`.
- **Passing the test:** hold every ship back with 100 or more people on Mars, and have 75 or more alive when the next window opens. Fewer than 75 but more than none: the game continues, and the player can try again. After passing, the same game goes on.
- **Lose:** cash below zero at the end of three months in a row, or everyone on Mars dead. After passing the test: nobody left alive away from Earth.
- The odds of surviving a hold are worked out by playing the next 26 months many times with different luck, company money included. The real luck is never revealed.
- Helpers do sums and give warnings. The player chooses factories, people, projects and when to hold.
- **The money shown is the money that moves.** Customers pay half at the end of a job, so a company with a rocket on every pad still loses cash each month until one flies. The owner went bankrupt before the second window while the screen showed a plus, because it spread that payment over the months. Now the number under the cash is this month's real change, with the next payment beside it. `cashAhead` in `src/sim/cash.ts` plays the coming year: it warns when cash runs out within twelve months, stops the clock at six, and every big purchase shows what it leaves. `usualMonthlyNet` is the average, and only the computer players use it.
- **Waiting costs money, and Mars makes you famous** (added while balancing, because without it a company that ignored Mars always won). Customer prices hold for four years, then fall by a tenth of the first price every January, down to a tenth. Every person living on Mars wins back 1.6%, so 57 people keep the full price for ever. (Until the owner played after Ceres, they fell by a fifth. With few people on Mars, a contract of nine months then left $3M, less than an empty pad earns. The owner asked for a slower fall.)
- **Unused cash belongs to investors.** From the fourth January they take all cash above $150M, and every person on Mars raises that limit by $2.5M, up to 100 people ($400M). While nobody lives on Mars the limit is only $80M, because a company that ignored Mars won too often. They give nothing to a company with $300M or more. After the Mars test the player can buy the company back, part by part.
- **Mars electronics** needs 100 people first, so the first hold is still a gamble. A player who prepares very well can still bring the odds close to 100%. The owner decided to keep it that way, as the reward for good planning.
- **Help for a new player:** an opening card tells the goal and the first four things to do. The loading screen suggests a first load (`firstShip` in `worlds.json`), and packs enough to outlast a lost ship unless the player changes that.
- **Left out for now:** return trips. Children came with the great discoveries, and only on Mars, the home.

## How the code is organised
This table is about the old game. The new one is described in "The new game in 3D".

| Folder | What is in it |
|---|---|
| `src/data` | Easy, Normal and Hard, worlds, ground, light from Mercury, tankers from Titan, the long silence, town rules, main jobs of towns, mayors, the solar system, emergencies, exploring, materials, cargo and buildings, rocket parts, satellite parts, missions, long contracts, special missions, the rival, great crises, the metal market, trade routes, tours for guests, holidays, settlers, the shop for rockets and ideas, crew, choices, technology, big projects, science, goods, events and settings, as plain JSON files |
| `src/sim` | The rules of the game. No React, no browser, no clock, no `Math.random` |
| `src/ui` | The screens (React). They only show the game and send it the player's decisions. They read all numbers from `src/ui/data.ts`, which follows the level of the open game, never from `gameData`. `scene` draws the map, buildings, rockets and big scenes; `panels` are the cards; `sound` makes the music and all sounds |
| `src/bots` | Computer players. They use the same decisions a person has |
| `scripts` | `npm run bots` (win rates), `npm run late` (how companies do after the Mars test) and `npm run check-data` (finds mistakes in the data files) |
| `tests` | Automatic checks, run with `npm test` |

## Rules for whoever works on this
- Nothing in `src/sim` may import React, touch the browser, or use the clock or `Math.random`. A test enforces it.
- **No name from the data files may appear in `src/sim`.** The rules read behaviour from the data, so new worlds, cargo and tech need no code. A test enforces it.
- All luck comes from `src/sim/luck.ts`: each roll is worked out from the luck number, the event, the month and the permanent name of the thing. There is no running sequence, so one decision never shifts unrelated luck.
- In `src/sim` use only + - x / and rounding, so every browser gets the same answer.
- When a change to the code makes the same decisions play out differently, raise `RULES` in `src/sim/replay.ts` by one. That, or changing a data file, throws away the game a player has saved in their browser, so say so to the owner. After a small change, old games may stay: add the version before it to `STILL_OPEN` in the same file, and test it with a game saved by the old version. Such a game can go back in time only if its decisions still play out the same. Empty the list when old games would break.
- Player, bots, tests and replays all go through the same `apply` and `advance` functions.
- Run `npm test` before every commit. After any rule or number change, run `npm run bots` and put the win rates in the commit message. If it changes the game after the Mars test, run `npm run late` too.
- Build in small playable steps, with one commit per step.

## Balance targets
| Player | Easy | Normal | Hard |
|---|---|---|---|
| Careful (does everything well) | 90% or more | 70% or more | 35 to 55% |
| Everyday (good work, no plan for the town) | 70 to 90% | 25 to 45% | under 15% |
| Beginner (picks at random) | 40 to 60% | under 15% | about 0% |

On Normal, a company that ignores Mars until late wins under 30%. Stockpiling without factories, or never holding: about 0%. Every game must end. For the careful player, leaving out one part of the game (the Moon, good squares, own rockets, research, a happy town) should cost about 5 to 25 points. Measured differences below 10 points are often only chance.

Measured after step 6 of "Better before bigger" (Normal 100 games, Easy and Hard 40; Easy, Normal, Hard): careful 98, 94, 48. Everyday 95, 34, 0. Beginner 40 on Easy and 0 on Normal. A company that ignores Mars until late wins 15 in 100 (48 games) instead of 38, because investors leave it only $80M. So everything is inside the targets, except the everyday player on Easy, the worth of the Moon (more than 25 points), and the worth of good squares and a happy town (less than 5 or just there). How companies do after the Mars test stands in "How the long game stays tense".
Measured after the great crises came (Normal 100 games, Easy and Hard 40; Easy, Normal, Hard): careful 98, 94, 53. Everyday 95, 34, 0. Beginner 40 on Easy and 0 on Normal. A company that ignores Mars until late wins 38 in 100 (48 games), as before. So the everyday player on Normal (25 to 45) and the careful player on Hard (35 to 55) are inside their targets again. Still outside: the everyday player on Easy (95 instead of 90 at most), and whoever ignores Mars (38 instead of under 30). In ten late years a company that does nothing about any crisis loses more people and its good name, but all 8 out of 8 companies survived.
Measured after the rival came (Normal 100 games, Easy and Hard 40; Easy, Normal, Hard): careful 98, 97, 63. Everyday 95, 55, 5. Beginner on Normal 1. A company that ignores Mars until late wins 38 in 100 (48 games), instead of 52. The rival makes the game tenser, and a little harder for whoever is slow, but not for whoever plays well. Step 6 of "Better before bigger" still has to do that.
Measured after the long contracts and special missions came (Easy and Hard 40 games, Normal 100; Easy, Normal, Hard): careful 98, 96, 68. Everyday 98, 63, 8. Beginner on Normal 2. The everyday player on Normal wins a little more than before (55), because signing a contract is easier than picking small jobs well. A company that ignores Mars until late wins 52 in 100 instead of 40 (the same 48 games with the old and the new rules; the 30 measured earlier were only 30 games). It should be under 30. Step 6 of "Better before bigger" has to mend both.
Measured after prices began to fall half as fast (Normal, 100 games each): careful 94, everyday 55, beginner 2. A company that ignores Mars until late wins 30 (30 games). On Hard the careful player wins 65 instead of 53 (40 games each) and the everyday player still 0. So the everyday player on Normal and the careful player on Hard are now above their targets. The owner asked for the slower fall. If the game feels too easy, look here first.
Measured after the Moon was mended (Normal 100 games, the others 60; Easy, Normal, Hard): careful 97, 94, 57. Everyday 98, 38, 0. Beginner on Normal 1.
The broken Moon had done much of the work of making the game hard. On Hard a person on the Moon now costs more, which brought the careful player back from 93 to 57. On Normal nothing that was tried (a weaker or dearer Moon ship, cheaper hotels, dearer people on the Moon, less unused cash) held the careful player back without hurting the everyday player more. **The owner decided to keep Normal as it is**, because the game will go on past the Moon and Mars: Mars does not have to be the hardest part. The upper limit of 85% for the careful player is gone. Look at the difficulty of Normal again when the first new world is added.
Before that, on Normal the careful player fell from 71 to 54 without the Moon, 53 with a neglected town, 45 with only the first rockets, and 21 without research. This was not measured again.
Still outside the targets: the everyday player on Easy (98, should be 90 at most), research (it matters more than 25 points), and good squares (they matter too little).
It finishes about 26 of the 45 ideas.

## Build steps
1. The company. 2. First Mars ship and the key screen. 3. Things go wrong. 4. Made on Mars. 5. Hold the ships, and the bot script.
6. Investors. 7. The Moon. 8. Storms and crop disease. 9. Help for beginners. 10. Balance, then the owner adds a technology by copying a block (guide in README.md).
All ten are done. The steps of the redesign are listed above.
