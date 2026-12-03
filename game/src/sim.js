// Rimba Colony — the simulation: named colonists with jobs, the day
// and season clock, and the village economy. No drawing here; the
// renderer reads this state and paints it.

import {
  ARRIVAL_EVERY_DAYS, ARRIVAL_FOOD, BUILDINGS, DAY_SECONDS, FOOD_PER_COLONIST_PER_DAY,
  FOUNDERS, ARRIVALS, JOBS, MARKET_FOOD, MARKET_FOOD_KEEP, MARKET_GOLD,
  SEASONS, SEASON_DAYS, START_RES, WALK_SPEED, WORK_SECONDS, WORKSHOP_GOLD, WORKSHOP_WOOD,
  seasonYield,
} from './config.js';
import {
  buildingAt, countBuilt, farmNodes, housing, nodesOf, placeBuilding,
  placementCheck, quarryNodes, regrow, tileCenter,
} from './world.js';

// Colonist states: walk to a node, work it, carry the yield home.
export const C_IDLE = 'idle';
export const C_WALK = 'walk';
export const C_WORK = 'work';
export const C_CARRY = 'carry';

export function createSim(rng) {
  const state = {
    res: { ...START_RES },
    day: 1,
    dayTime: 0, // seconds into the current day
    speed: 1,
    paused: false,
    colonists: [],
    log: [],
    selected: null, // colonist object or null
    buildChoice: null, // building type being placed, or null
    ghost: null, // { col, row } tile under the mouse while placing
    muted: false,
    score: 0,
    arrivalsLeft: [...ARRIVALS],
    daysSinceArrival: 0,
    events: [], // one-frame event flags the main loop turns into sounds
  };

  const stockpile = () => ({ x: 9, y: 5 });

  function log(msg) {
    state.log.unshift(msg);
    if (state.log.length > 4) state.log.pop();
  }

  function season() {
    return SEASONS[Math.floor((state.day - 1) / SEASON_DAYS) % SEASONS.length];
  }

  function spawnColonist(def, atStockpile) {
    const c = tileCenter(9, 5);
    const colonist = {
      name: def.name,
      job: def.job,
      shirt: def.shirt,
      x: c.x + (rng() - 0.5) * 30,
      y: c.y + (rng() - 0.5) * 30,
      tx: c.x, ty: c.y,
      state: C_IDLE,
      workLeft: 0,
      carry: 0,
      carryRes: null,
      node: null,
      bob: rng() * Math.PI * 2,
      facing: 1,
    };
    state.colonists.push(colonist);
    return colonist;
  }

  function reset(world) {
    state.res = { ...START_RES };
    state.day = 1;
    state.dayTime = 0;
    state.speed = 1;
    state.paused = false;
    state.colonists = [];
    state.log = [];
    state.selected = null;
    state.buildChoice = null;
    state.ghost = null;
    state.score = 0;
    state.arrivalsLeft = [...ARRIVALS];
    state.daysSinceArrival = 0;
    state.events = [];
    for (const f of FOUNDERS) spawnColonist(f, true);
    log('Welcome to Rimba Colony! Six settlers found a village.');
    log('Open the Build menu (B) and raise a Farm Plot.');
  }

  // Pick the nearest workable node of a kind for a colonist.
  function nearestNode(world, kind, from) {
    const nodes = kind === 'farm' ? farmNodes(world) : nodesOf(world, kind);
    if (nodes.length === 0) return null;
    let best = null;
    let bestD = Infinity;
    for (const n of nodes) {
      const c = tileCenter(n.col, n.row);
      const d = (c.x - from.x) ** 2 + (c.y - from.y) ** 2;
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  function stockpileCenter() {
    return tileCenter(stockpile().x, stockpile().y);
  }

  // One colonist's step. `dt` is real seconds already scaled by speed.
  function stepColonist(world, c, dt) {
    c.bob += dt * 6;
    const job = JOBS[c.job];
    if (c.state === C_IDLE) {
      if (c.job === 'builder') {
        // Builders walk to the nearest scaffold and raise it.
        const scaffold = world.buildings.find((b) => b.progress < 1);
        if (scaffold) {
          const p = tileCenter(scaffold.col, scaffold.row);
          c.tx = p.x; c.ty = p.y + 26;
          c.node = { building: scaffold };
          c.state = C_WALK;
        }
        return;
      }
      if (!job || !job.node) return;
      let node = nearestNode(world, job.node, c);
      // Miners work the quarry once the wild rocks run out.
      if (!node && c.job === 'miner') {
        const quarries = quarryNodes(world);
        if (quarries.length > 0) {
          let best = null;
          let bestD = Infinity;
          for (const q of quarries) {
            const p = tileCenter(q.col, q.row);
            const d = (p.x - c.x) ** 2 + (p.y - c.y) ** 2;
            if (d < bestD) { bestD = d; best = q; }
          }
          node = best;
        }
      }
      if (!node) {
        // No node of this kind: farmers fall back to gathering berries.
        if (c.job === 'farmer') {
          const berry = nearestNode(world, 'berry', c);
          if (berry) {
            const p = tileCenter(berry.col, berry.row);
            c.tx = p.x; c.ty = p.y;
            c.node = berry;
            c.state = C_WALK;
            c.fallback = true;
            return;
          }
        }
        return; // nothing to work on: wait by the stockpile
      }
      const p = tileCenter(node.col, node.row);
      c.tx = p.x; c.ty = p.y;
      c.node = node;
      c.fallback = false;
      c.state = C_WALK;
      return;
    }

    if (c.state === C_WALK) {
      const dx = c.tx - c.x;
      const dy = c.ty - c.y;
      const dist = Math.hypot(dx, dy);
      const stepLen = WALK_SPEED * dt;
      if (dist <= Math.max(stepLen, 4)) {
        c.x = c.tx; c.y = c.ty;
        c.state = C_WORK;
        c.workLeft = WORK_SECONDS;
      } else {
        c.x += (dx / dist) * stepLen;
        c.y += (dy / dist) * stepLen;
        c.facing = dx >= 0 ? 1 : -1;
      }
      return;
    }

    if (c.state === C_WORK) {
      c.workLeft -= dt;
      if (c.workLeft > 0) return;
      // The work cycle finished.
      if (c.job === 'builder' && c.node && c.node.building) {
        const b = c.node.building;
        b.progress = Math.min(1, b.progress + 0.34);
        state.events.push({ type: 'build' });
        if (b.progress >= 1) {
          log(`${c.name} finished the ${BUILDINGS[b.type].name}!`);
          state.events.push({ type: 'place' });
        }
        c.state = C_IDLE;
        c.node = null;
        return;
      }
      const node = c.node;
      if (!node || !node.tile) { c.state = C_IDLE; return; }
      const base = c.fallback ? JOBS.gatherer.yield : job.yield;
      const amount = seasonYield(season(), base);
      c.carry = amount;
      c.carryRes = c.fallback ? 'food' : job.res;
      // Deplete the node; a tree falls, a rock crumbles, berries regrow.
      if (node.tile.kind === 'tree' || node.tile.kind === 'rock') {
        node.tile.amount -= 1;
        if (node.tile.amount <= 0) {
          const kind = node.tile.kind;
          node.tile.kind = 'grass';
          node.tile.amount = 0;
          if (kind === 'tree') state.events.push({ type: 'chop' });
        }
      } else if (node.tile.kind === 'berry') {
        node.tile.amount -= 1;
        if (node.tile.amount <= 0) {
          node.tile.kind = 'grass';
          node.tile.amount = 0;
        }
      }
      state.events.push({ type: 'work' });
      const home = stockpileCenter();
      c.tx = home.x + (rng() - 0.5) * 24;
      c.ty = home.y + (rng() - 0.5) * 24;
      c.node = null;
      c.state = C_CARRY;
      return;
    }

    if (c.state === C_CARRY) {
      const dx = c.tx - c.x;
      const dy = c.ty - c.y;
      const dist = Math.hypot(dx, dy);
      const stepLen = WALK_SPEED * dt;
      if (dist <= Math.max(stepLen, 4)) {
        c.x = c.tx; c.y = c.ty;
        if (c.carryRes) {
          state.res[c.carryRes] = (state.res[c.carryRes] || 0) + c.carry;
          state.score += c.carry;
          if (c.carryRes === 'wood') state.events.push({ type: 'coin' });
        }
        c.carry = 0;
        c.carryRes = null;
        c.state = C_IDLE;
      } else {
        c.x += (dx / dist) * stepLen;
        c.y += (dy / dist) * stepLen;
        c.facing = dx >= 0 ? 1 : -1;
      }
    }
  }

  // End-of-day bookkeeping: eating, production, arrivals, seasons.
  function endDay(world) {
    const n = state.colonists.length;
    const eaten = n * FOOD_PER_COLONIST_PER_DAY;
    state.res.food = Math.max(0, state.res.food - eaten);
    if (state.res.food === 0) log('The village is out of food! Grow more.');
    // Workshop turns wood into gold; market sells surplus food.
    const workshops = countBuilt(world, 'workshop');
    for (let i = 0; i < workshops; i++) {
      if (state.res.wood >= WORKSHOP_WOOD) {
        state.res.wood -= WORKSHOP_WOOD;
        state.res.gold += WORKSHOP_GOLD;
      }
    }
    const markets = countBuilt(world, 'market');
    for (let i = 0; i < markets; i++) {
      if (state.res.food > MARKET_FOOD_KEEP + MARKET_FOOD) {
        state.res.food -= MARKET_FOOD;
        state.res.gold += MARKET_GOLD;
        state.events.push({ type: 'coin' });
      }
    }
    // Wells add a little food every day.
    const wells = countBuilt(world, 'well');
    if (wells > 0) state.res.food += wells;
    // A new settler arrives when there is food and a free bed.
    state.daysSinceArrival += 1;
    if (
      state.daysSinceArrival >= ARRIVAL_EVERY_DAYS &&
      state.res.food >= ARRIVAL_FOOD &&
      state.colonists.length < housing(world) &&
      state.arrivalsLeft.length > 0
    ) {
      const name = state.arrivalsLeft.shift();
      const shirt = ['#e2574c', '#3d7ac9', '#7fae4c', '#8d97a3', '#d8a24a', '#b06a8a'][state.colonists.length % 6];
      const job = state.colonists.length % 3 === 0 ? 'farmer' : state.colonists.length % 3 === 1 ? 'lumberjack' : 'gatherer';
      spawnColonist({ name, job, shirt }, true);
      log(`${name} joined the colony as a ${JOBS[job].name}!`);
      state.events.push({ type: 'place' });
      state.daysSinceArrival = 0;
    }
    // Season change note, and slow tree regrowth.
    state.day += 1;
    const newSeason = season();
    regrow(world, rng, newSeason);
    if ((state.day - 1) % SEASON_DAYS === 0) {
      log(`Day ${state.day} — ${newSeason} begins.`);
    }
  }

  // Advance the whole simulation by `dt` real seconds.
  function step(world, dt) {
    if (state.paused) return;
    const scaled = dt * state.speed;
    state.dayTime += scaled;
    while (state.dayTime >= DAY_SECONDS) {
      state.dayTime -= DAY_SECONDS;
      endDay(world);
    }
    for (const c of state.colonists) stepColonist(world, c, scaled);
    // Scaffolds with no builder still creep along, slowly.
    for (const b of world.buildings) {
      if (b.progress < 1) b.progress = Math.min(1, b.progress + scaled * 0.01);
    }
  }

  // Player actions -------------------------------------------------------

  function tryPlace(world, type, col, row) {
    const problem = placementCheck(world, state.res, type, col, row);
    if (problem) {
      log(problem);
      state.events.push({ type: 'error' });
      return false;
    }
    const b = placeBuilding(world, state.res, type, col, row);
    if (b) {
      log(`${BUILDINGS[type].name} started — a Builder will finish it.`);
      state.events.push({ type: 'place' });
      state.score += 5;
      return true;
    }
    return false;
  }

  function assignJob(colonist, job) {
    if (!JOBS[job]) return;
    colonist.job = job;
    colonist.state = C_IDLE;
    colonist.node = null;
    colonist.carry = 0;
    colonist.carryRes = null;
    log(`${colonist.name} is now a ${JOBS[job].name}.`);
  }

  function population() {
    return state.colonists.length;
  }

  return {
    state, reset, step, season, log, tryPlace, assignJob, population,
    stockpileCenter,
  };
}
