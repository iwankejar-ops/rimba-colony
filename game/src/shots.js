// The screenshot scenes behind ?shot=start|build|work|village. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps — the autopilot places buildings the way a player would — and
// the frame is stable because shot mode paints the staged state without
// running the loop, so every screenshot is a real render of the game's
// own code, and the same seed always gives the same frame.

import { DAY_SECONDS } from './config.js';

const STEP = 1 / 60;

// Run the sim forward `days` game-days (speed 1: each step is 1/60 s
// of game time, so the count below is exact).
function fastForward(sim, world, days) {
  const steps = Math.round((days * DAY_SECONDS) / STEP);
  for (let i = 0; i < steps; i++) sim.step(world, STEP);
}

// The autopilot's build order: farms first, then production, then homes.
const BUILD_ORDER = [
  ['farm', 7, 6],
  ['farm', 11, 6],
  ['lumber', 7, 4],
  ['quarry', 12, 7],
  ['hut', 8, 6],
  ['hut', 11, 4],
  ['well', 9, 7],
  ['workshop', 12, 5],
  ['market', 7, 7],
  ['farm', 13, 6],
  ['hut', 10, 7],
];

function autopilotBuild(sim, world, count) {
  // Give the scene the stock a thriving village would have earned, then
  // spend it through the game's own placement rules.
  sim.state.res.wood += 200;
  sim.state.res.stone += 120;
  sim.state.res.food += 60;
  for (let i = 0; i < count && i < BUILD_ORDER.length; i++) {
    const [type, col, row] = BUILD_ORDER[i];
    sim.tryPlace(world, type, col, row);
  }
  // Let builders finish the scaffolds.
  fastForward(sim, world, 0.5);
}

// Set `sim`/`world` to the named scene and return the screen to draw.
export function stageShot(name, sim, world) {
  sim.reset(world);
  if (name === 'build') {
    autopilotBuild(sim, world, 5);
    fastForward(sim, world, 2);
    sim.state.buildChoice = 'market';
    sim.state.ghost = { col: 7, row: 7 };
    sim.state.ghostOk = true;

    sim.log('Place the Market where the villagers gather.');
    return { screen: 'play' };
  }
  if (name === 'work') {
    autopilotBuild(sim, world, 7);
    fastForward(sim, world, 7);
    sim.state.buildChoice = 'hut';

    return { screen: 'play' };
  }
  if (name === 'village') {
    autopilotBuild(sim, world, 11);
    fastForward(sim, world, 15);

    return { screen: 'play' };
  }
  // start: a fresh morning, build menu open with a hut ghosted.
  fastForward(sim, world, 0.15);
  sim.state.buildChoice = 'hut';
  sim.state.ghost = { col: 8, row: 6 };
  sim.state.ghostOk = true;
  return { screen: 'play' };
}
