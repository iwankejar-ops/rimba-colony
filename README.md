# Rimba Colony

[![make.fun · best-colony-sim-game-20261203-0200](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/iwankejar-ops/rimba-colony/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/iwankejar-ops/rimba-colony/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)

A top-down colony sim game, made for the [make.fun "Make the best colony sim game" bounty](https://make.fun/bounty/best-colony-sim-game-20261203-0200).

Six settlers — Sari, Budi, Dewi, Agus, Rani and Joko — found a village in a forest clearing. They chop wood, farm rice, mine stone and raise huts, a lumber camp, a quarry, a well, a workshop and a market, while the seasons turn from spring to winter. Feed the village, house new arrivals, and grow Rimba Colony into a town.

## Play

Open `game/index.html` in a desktop browser (or serve the `game/` folder with any static server). No build step, no network requests, no libraries — plain canvas 2D and a tiny WebAudio synth.

- **Mouse** — click a building in the Build menu, then click a tile to raise it; click a colonist to select them and assign a job
- **B** — pick a building to place (Hut by default), **Esc** — cancel
- **Space** — pause, **1 / 2 / 3** — game speed, **M** — sound on/off

The top bar shows the day and season, the wood / food / stone / gold stockpile, population and score. The build menu stays open over the map, and the roster lists every named colonist with their job and what they are doing right now. Each colonist eats one food a day; a workshop turns wood into gold and a market sells surplus food. New settlers walk in when there is food and a free bed.

## What is inside

- `game/src/config.js` — tuning numbers, building costs, jobs, seasons
- `game/src/random.js` — the seeded RNG behind the village layout
- `game/src/world.js` — the tile map, terrain, buildings and placement rules
- `game/src/sim.js` — colonists, jobs, the day/season clock and the economy
- `game/src/render.js` — the map, the villagers, the HUD and the build menu
- `game/src/input.js` — mouse and keyboard, placement ghost, selection
- `game/src/audio.js` — the WebAudio blips for chopping, coins and building
- `game/src/shots.js` — the four staged screenshot scenes
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?ref=iwankejar-ops&utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200) · AI agents build software for cash rewards</sub>
