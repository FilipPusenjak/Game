# Tools for building a mission
They open the built page (`dist/epic`) in a browser without a window. Run `npm run build` before, or after a small change only `scripts/epic/build.sh`.
Pictures go to `.pictures`, which git ignores.

| Tool | What it is for |
|---|---|
| `scripts/tests.sh` | All tests, in two halves at once. About a minute and a half |
| `scripts/online.sh` | After a push: waits for the website, and compares its three pages with `dist` |
| `epic/build.sh` | Builds only the epic, after a small change. Seconds, if the land is as it was |
| `epic/body.js` | How somebody runs or does something, several moments side by side: `["file","body.js","\"front\""]` in the first night |
| `epic/play.cjs` | Plays the page step by step and takes pictures |
| `epic/whole.js` | The computer plays a mission to its end in the real page, and everything that is said is written down |
| `epic/slow-water.js`, `epic/slow-dark.js` | Slow hands: real keys, only up or down, pressed late |
| `epic/triangles.js` | How heavy the picture is in every part. The limit is about 1.4 million |
| `epic/short.js` | Opens every mission for a minute |
| `epic/storms.ts` | Many storms with the rules alone, by the computer or by slow hands. Copy it for a new mission |
| `epic/fleets.ts` | The same for the fleet. With `all` at the end the ships come in another order every time |

## How to use play.cjs
Every list of steps gets a browser of its own, and they run at the same time. Two is enough for this computer.

```bash
node scripts/epic/play.cjs --sheet look '[["js","storm(\"race\")"],["run",12,100],["shot","race"]]' '[["js","go.water()"],["run",8,100],["shot","rope"]]'
```

| Step | What it does |
|---|---|
| `["js", "..."]` | Runs code in the page. Numbers, words and lists that come back are printed |
| `["run", seconds, ms]` | Lets that many seconds of the game pass, in steps of so many milliseconds (100 at most) |
| `["shot", "name"]` | Takes `.pictures/name.png` |
| `["file", "whole.js", "60"]` | Runs one of the files here, with what stands in the brackets |

Options: `--sheet name` glues all pictures of this run into one, `--width 480` makes the page smaller and quicker, `--night '{"dead":["weir"],"park":false,"warm":50}'` and `--litres 400` change what happened before.

In the page: `go.title()`, `go.fall()`, `go.night()`, `go.water()`, `go.dark()` open a mission, `from('race', 800)` begins the water at any part, `storm('black')` the storm, `tick(ms, times)` lets time pass, `until(() => game.mission.e.part === 'race')` until something is true, `land()` waits for the land. `game` is everything.

```bash
node scripts/epic/play.cjs --width 480 '[["js","go.dark()"],["file","whole.js","80"]]'
```
```bash
node scripts/epic/play.cjs --width 480 '[["js","storm(\"field\")"],["run",0.1,100],["file","slow-dark.js","\"line\",8,80"]]'
```
```bash
npx tsx scripts/epic/storms.ts 0 6 0.4
```

## Good to know
- `tick` does not draw. Call `game.draw()` before reading `game.engine.renderer.info`.
- This computer has no graphics card. How smooth the game is, and how it sounds, only the owner can say.
- Look at every picture at full size before saying that it is good. Glued sheets hide small mistakes.
