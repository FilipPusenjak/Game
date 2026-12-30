# Missed Window: agreed design

A browser prototype of a space company management game. The owner cannot code:
explain every decision in plain English, in chat and in commit messages.

## The brief
- The player runs a private space company making humanity multiplanetary. The full game
  spans the solar system and ends when it survives without Earth. **This prototype is Moon and Mars only.**
- Each turn is one month. Money comes from launch contracts and satellites. Mars windows open every 26 months.
- The player chooses cargo within a mass limit: people, food, reactors, spare parts, factories, life support.
- Investors want profit; colonies lose money for years.
- **Key screen:** every vital good, and the % still coming from Earth.
- **Win:** Mars survives one missed launch window. **Lose:** bankruptcy, or the Mars colony dies.
- Simple visuals. No Ceres, Jupiter, Saturn or rivals yet.

## The owner's decisions
1. The player chooses when to miss a window, by holding every ship back on purpose.
2. The Moon is a stepping stone. It earns money, proves equipment and makes rocket fuel. It is not a second colony: nobody there needs feeding or can die.
3. Unhappy investors stop giving money. They never end the game themselves.
4. One game takes about an hour: 8 to 10 Mars windows, about 20 game years. A button skips quiet months.

## Agreed rules
- **Shared launch pads.** Customers, satellites, Moon ships and Mars ships all need a free pad. A pad on a contract cannot launch for Mars, so every offer shows whether it ends before the next window.
- **Four vital goods:** air and water (one row, because the same machines make both), food, power, spare parts.
- **"% from Earth"** is the share of this month's full need that was met by something only a ship can replace: packed supplies, reactors with sealed fuel, and life support units that wear out. What Mars made earlier and stored is shown separately. Always rounded up, never averaged across goods. Each row also shows how long it lasts with no more ships.
- **Workers and power go where they are needed.** First nobody goes short this month, then every need is met without using up the stores, then whatever Mars makes least of gets the next machine. A machine with no crew is shown as "not needed now" if Mars already makes enough of that good.
- **Repairs** go first to machines whose good Mars cannot make enough of, then to the most important ones.
- **Spare parts leave Earth last.** Mars workshops can cover at most 60% of any repair until a late research project (Mars electronics). This keeps the final gamble real.
- **The first 20 people on Mars earn a little** (TV and research). Mars still loses money for years.
- **Moon flights use the same code and cargo as Mars**, with different numbers. A machine that has run on the Moon for a year breaks down half as often on Mars.
- **Luck:** customer launches fail, Mars ships are lost, machines break, crops get diseased, great dust storms hit. The first Mars ship always lands. Storms and disease are in `events.json`.
- **Win:** hold every ship back with 100 or more people on Mars, and have 75 or more alive when the next window opens. Fewer than 75 but more than none: the game continues.
- **Lose:** cash below zero at the end of three months in a row, or everyone on Mars dead.
- The odds of surviving a hold are worked out by playing the next 26 months many times with different luck, company money included. The real luck is never revealed.
- Helpers do sums and give warnings. The player chooses factories, people, projects and when to hold.
- **Waiting costs money** (added while balancing, because without it a company that ignored Mars always won). Customer prices hold for ten years, then fall every January. Each January investors take half of any cash above $300M.
- **Mars electronics** needs 100 people first, so the first hold is still a gamble.
- **Left out for now:** births, return trips, difficulty levels, sound, animation.

## How the code is organised
| Folder | What is in it |
|---|---|
| `src/data` | Worlds, cargo, technology, goods, contracts, events and settings, as plain JSON files |
| `src/sim` | The rules of the game. No React, no browser, no clock, no `Math.random` |
| `src/ui` | The screens (React). They only show the game and send it the player's decisions |
| `src/bots` | Computer players. They use the same decisions a person has |
| `scripts` | `npm run bots` (win rates) and `npm run check-data` (finds mistakes in the data files) |
| `tests` | Automatic checks, run with `npm test` |

## Rules for whoever works on this
- Nothing in `src/sim` may import React, touch the browser, or use the clock or `Math.random`. A test enforces it.
- **No name from the data files may appear in `src/sim`.** The rules read behaviour from the data, so new worlds, cargo and tech need no code. A test enforces it.
- All luck comes from `src/sim/luck.ts`: each roll is worked out from the luck number, the event, the month and the permanent name of the thing. There is no running sequence, so one decision never shifts unrelated luck.
- In `src/sim` use only + - x / and rounding, so every browser gets the same answer.
- When a change to the code makes the same decisions play out differently, raise `RULES` in `src/sim/replay.ts` by one. That, or changing a data file, throws away the game a player has saved in their browser, so say so to the owner.
- Player, bots, tests and replays all go through the same `apply` and `advance` functions.
- Run `npm test` before every commit. After any rule or number change, run `npm run bots` and put the win rates in the commit message.
- Build in small playable steps, with one commit per step.

## Balance targets
Careful player 75 to 90% wins. Beginner 40 to 60%. A company that ignores Mars until late: under 30%. Stockpiling without factories, or never holding: about 0%. Contract pay 10% lower should not cost the beginner more than about 20 points. Every game must end.

## Build steps
1. The company. 2. First Mars ship and the key screen. 3. Things go wrong. 4. Made on Mars. 5. Hold the ships, and the bot script.
6. Investors. 7. The Moon. 8. Storms and crop disease. 9. Help for beginners. 10. Balance, then the owner adds a technology by copying a block (guide in README.md).
