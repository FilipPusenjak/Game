# Missed Window

You run a private space company. Grow a colony on Mars until it can live through 26 months without a single ship from Earth.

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

The agreed design is in [CLAUDE.md](CLAUDE.md).
