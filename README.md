# Missed Window

You run a private space company. Grow a colony on Mars until it can live through 26 months without a single ship from Earth.

## Playing it
The game is at https://missed-window.vercel.app. Every change pushed to GitHub is put online there by itself, about a minute later. Your saved game stays in your own browser.

## How to play, in one minute
1. **Crew.** Hire one of the three people who want to join.
2. **Workshop.** Draw a cheap rocket that just fits the small jobs.
3. **Missions.** Put a job on every free pad. Look at the green or red line: it says whether the pad is free again before the next Mars window.
4. **Go on.** Time runs until there is something to decide.
5. **Load.** When the Mars window opens, send people, homes, air, power and food. The game suggests a first load.
6. **Map.** Unpack the crates and choose the squares. Ice, metal ground, high ground and neighbours all matter.
7. **The Moon.** Send a small crew in any month. A mine, a fuel works and a rocket yard can build ships there. A ship from the Moon carries 2.5 times as much to Mars and needs no launch pad.
8. **Final test.** With 100 people on Mars, watch the dial. When you like the odds, hold every ship back.

Do not leave Mars empty for long. Customers pay less every year after the fourth, unless people live on Mars. From the fourth January, investors take the cash you do not use.

## Playing it on your own computer
You need [Node.js](https://nodejs.org) (the "LTS" version). Then, in this folder:

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints. To make a single file you can open or share, run `npm run build` and use `dist/index.html`.

## Other commands
| Command | What it does |
|---|---|
| `npm test` | Checks that the rules still work |
| `npm run check-data` | Finds mistakes in the data files and says how to fix them |
| `npm run bots` | Seven computer players play 1,000 games each and report how often they win |
| `npm run bots -- 100 careful beginner` | The same with 100 games, for only the players you name |
| `npm run bots -- 1000 --pay=0.9` | The same with customers paying 10% less |

## Is it fair?
Seven computer players, 1,000 games each (step 7 of the redesign):

| Player | Wins | What it does |
|---|---|---|
| Careful | 88% | Grows people and factories together |
| People first | 86% | Sends people quickly, factories just in time |
| Gambler | 82% | Takes the final test as soon as it can |
| Beginner | 53% | Picks jobs at random, builds anywhere |
| Business first | 9% | Ignores Mars for nine years |
| Stockpiler | 0% | Never builds a factory on Mars |
| Never holds | 0% | Never dares to take the final test |

## Add a technology yourself
You only need to copy a block of text. No programming.

1. Open `src/data/technology.json`. On GitHub, click the pencil to edit it.
2. Find the very first line, which is just `[`. Paste this block straight after it, including the last comma:

```json
  {
    "id": "betterPanels",
    "name": "Better solar panels",
    "note": "Every solar field makes a quarter more power.",
    "priceMillions": 70,
    "months": 12,
    "needs": [{ "people": 1, "on": "mars" }],
    "effects": [{ "change": "solarField.makes.power", "times": 1.25 }]
  },
```

3. Save. The new project appears on the Research screen by itself.
4. Run `npm run check-data`, or ask Claude to. If something is misspelt, it says what and where.

What each line means:

| Line | Meaning |
|---|---|
| `id` | A short name the game uses inside. Letters and numbers only, and different from every other id |
| `name`, `note` | What the player reads |
| `priceMillions`, `months` | The cost, and how long it takes |
| `needs` | What must be true first: people on a world, another technology `{ "tech": "betterCrops" }`, or a working machine `{ "running": "greenhouse" }`. Write `[]` for nothing |
| `fork` | Not needed. If two technologies have the same question here, the player can only choose one of them |
| `effects` | Which number changes. `to` sets it, `times` multiplies it, `plus` adds to it |

Some numbers you can change with `effects`:

| Write this | It changes |
|---|---|
| `greenhouse.makes.food` | People fed by one greenhouse |
| `reactor.wearsOutAfterMonths` | How long a reactor lasts |
| `settler.tonnes` | The weight of one person and their things |
| `habitat.beds` | Beds in one building of homes |
| `mars.stores.parts` | Room for spare parts on Mars |
| `settings.breakdowns.percentEachMonth` | How often machines break |

After a change like this, run `npm run bots` to see whether the game became too easy or too hard.

## Where the numbers are
All in `src/data`: `worlds.json`, `terrain.json` (the ground on the map), `goods.json`, `cargo.json` (people, supplies and buildings, and what they gain from where they stand), `rocketParts.json`, `satelliteParts.json`, `missions.json` (what customers ask for), `crew.json` (jobs, flaws and names), `choices.json` (things that happen and ask for a decision), `technology.json`, `investors.json` (also the goals they suggest), `events.json` (storms and disease) and `settings.json`.

The agreed design is in [CLAUDE.md](CLAUDE.md).
