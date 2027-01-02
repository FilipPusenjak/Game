# The missions that are built (`/epic`)

Moved here from CLAUDE.md, word for word. The plan, the rules for every mission and the map of the code are in [CLAUDE.md](../CLAUDE.md).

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
- The heaviest moment has 1.2 million triangles.

## The owner's first list, after playing all of it
| What the owner saw | Why it was so | What is done |
|---|---|---|
| The reactor can be knocked away by driving into it | Only the rope knew about its bands | While the bands hold, it stands like a rock. Loose, but not on the rope, it stops the rover (`haul` in `tow.ts`) |
| The rover flies at the first ledge | Holding S fed the rope faster than the rover could fall, so it swung up to 80 m away from the wall | Only a kick (Space) leaves the wall. Otherwise the rope lays the rover back on the rock within a moment (`leaps` in `hang.ts`) |
| Shadows jump in the gully | The ground around the camera changes its shape as one drives, and this ground also threw the shadows | The shadows of the land come from a ground of their own, which never changes (`cast` in `ground.ts`) |
| Once at the rope, one is on the wall at once | A cut | Somebody hooks the rope on, the winch pulls the rover up the gully, and it goes dark for a moment: three hours later |
| Rocks in the race come from nowhere | They began close by, in the air | They break out of the wall more than 100 m up, with a crack and dust, and need seven seconds to come down |
| No last pull over the edge | It was left out | The winch pulls the rover over the edge on to the plain, and then the talk begins |
| Blurred | The picture got simpler at every stutter, and never sharper again | It goes both ways now (`pace.ts`), draws more points, and is sharpened a little at the end (`lens.ts`) |
| Actions are only clicks | The rules change in one moment | `doing.ts` stands between the keys and the rules: first the movement, then what happens. The door of the rover opens, and one climbs in and out. The camera glides along |
| Running is strange, above all the hands | The arms were turned outwards by a wrong sign, and the steps were short and quick as on Earth | Long slow steps with a flight between them (`stride` in `foot.ts`), arms close to the body, and hands that really hold what they carry (`gait.ts`) |
| The talk is clunky, with all the counting, and "Air of Luis" | Written too carefully | Every line is new |
