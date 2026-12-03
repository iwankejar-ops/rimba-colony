// Rimba Colony — boot and the one loop: the sim advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), the
// renderer paints what is there, and sim events become sounds. The
// game moves between two screens: title and play (pause is a flag on
// the sim, not a screen).
//
// ?seed=N fixes the village layout. ?shot=start|build|work|village
// (with &seed=N) stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.

import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createSim } from './sim.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const world = createWorld(rng);
const sim = createSim(rng);
const audio = createAudio();
const renderer = createRenderer(canvas);

sim.reset(world);

// The playtest hook: the CDP driver reads and drives the game through it.
window.__colony = {
  sim, world,
  state: () => ({
    day: sim.state.day,
    season: sim.season(),
    res: { ...sim.state.res },
    pop: sim.state.colonists.length,
    buildings: world.buildings.map((b) => `${b.type}@${b.col},${b.row}:${b.progress.toFixed(2)}`),
    colonists: sim.state.colonists.map((c) => `${c.name}/${c.job}/${c.state}`),
    paused: sim.state.paused,
    log: [...sim.state.log],
  }),
};

function drainEvents() {
  const events = sim.state.events.splice(0, sim.state.events.length);
  for (const e of events) audio.play(e.type);
}

function runShot(name) {
  const scene = stageShot(name, sim, world);
  let painted = 0;
  function paint() {
    renderer.draw(sim, world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = 'title';
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sim.reset(world);
    screen = 'play';
    announce('Playing Rimba Colony. Build a farm, then a hut.');
  }

  // A click on the title screen starts the game; it runs before the
  // input handler so the same click cannot also place a building.
  canvas.addEventListener('pointerdown', (event) => {
    if (screen !== 'title') return;
    event.stopImmediatePropagation();
    audio.unlock();
    startGame();
  }, true);
  window.addEventListener('keydown', (event) => {
    if (screen === 'title' && (event.code === 'Space' || event.code === 'Enter')) {
      event.preventDefault();
      startGame();
    }
  });

  createInput(canvas, sim, world, renderer.view, audio);

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === 'play') {
      while (accumulator >= STEP) {
        sim.step(world, STEP);
        accumulator -= STEP;
      }
      drainEvents();
    } else {
      accumulator = 0;
    }
    renderer.draw(sim, world, screen);
  }

  // Leaving the tab pauses a running game rather than letting days pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      sim.state.paused = true;
      announce('Paused.');
    }
  });

  announce('Rimba Colony. Click to found the colony.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
