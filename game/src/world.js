// Rimba Colony — the world: the tile map, its terrain, and the
// buildings standing on it. The village starts as a small clearing with
// a stockpile and two huts; the player grows it tile by tile.

import { MAP, TILE, BUILDINGS } from './config.js';

export function tileCenter(col, row) {
  return { x: MAP.x + col * TILE + TILE / 2, y: MAP.y + row * TILE + TILE / 2 };
}

export function tileAt(px, py) {
  const col = Math.floor((px - MAP.x) / TILE);
  const row = Math.floor((py - MAP.y) / TILE);
  if (col < 0 || col >= MAP.cols || row < 0 || row >= MAP.rows) return null;
  return { col, row };
}

// Build the starting map from a seed: a pond in the north-east, a ring
// of forest around the clearing, scattered rocks and berry bushes.
export function createWorld(rng) {
  const tiles = [];
  for (let row = 0; row < MAP.rows; row++) {
    const line = [];
    for (let col = 0; col < MAP.cols; col++) {
      line.push({ kind: 'grass', shade: rng(), amount: 0 });
    }
    tiles.push(line);
  }

  // The pond: a patch of water near the top-right corner.
  const pond = [
    [15, 1], [16, 1], [17, 1],
    [15, 2], [16, 2], [17, 2], [16, 0],
  ];
  for (const [c, r] of pond) tiles[r][c].kind = 'water';

  // Forest: trees hug the edges and fill two groves, leaving the
  // middle clearing open for building.
  for (let r = 0; r < MAP.rows; r++) {
    for (let c = 0; c < MAP.cols; c++) {
      const edge = c === 0 || r === 0 || c === MAP.cols - 1 || r === MAP.rows - 1;
      const groveA = c >= 1 && c <= 3 && r >= 7 && r <= 10;
      const groveB = c >= 12 && c <= 14 && r >= 8 && r <= 10;
      if (tiles[r][c].kind !== 'water' && (edge || groveA || groveB) && rng.chance(0.82)) {
        tiles[r][c].kind = 'tree';
        tiles[r][c].amount = rng.int(2, 5); // chops left before it falls
      }
    }
  }

  // Rocks: a small cluster south-west, a few singles elsewhere.
  const rocks = [[5, 9], [6, 9], [5, 10], [10, 10], [2, 4], [18, 8]];
  for (const [c, r] of rocks) {
    if (tiles[r][c].kind === 'grass') {
      tiles[r][c].kind = 'rock';
      tiles[r][c].amount = rng.int(3, 6);
    }
  }

  // Berry bushes feed the gatherer while no farm exists yet.
  const berries = [[8, 2], [9, 3], [4, 6], [13, 4], [17, 6], [11, 9]];
  for (const [c, r] of berries) {
    if (tiles[r][c].kind === 'grass') {
      tiles[r][c].kind = 'berry';
      tiles[r][c].amount = 4;
    }
  }

  // The stockpile sits in the middle of the clearing; two huts flank it.
  const buildings = [
    { type: 'stockpile', col: 9, row: 5, progress: 1 },
    { type: 'hut', col: 8, row: 5, progress: 1 },
    { type: 'hut', col: 10, row: 5, progress: 1 },
  ];
  return { tiles, buildings };
}

export function buildingAt(world, col, row) {
  return world.buildings.find((b) => b.col === col && b.row === row) || null;
}

// Can `type` be placed on this tile right now? Returns a reason when not.
export function placementCheck(world, res, type, col, row) {
  const def = BUILDINGS[type];
  if (!def) return 'Unknown building.';
  if (col < 0 || col >= MAP.cols || row < 0 || row >= MAP.rows) return 'Outside the village grounds.';
  const tile = world.tiles[row][col];
  if (tile.kind !== 'grass') return 'That ground cannot hold a building.';
  if (buildingAt(world, col, row)) return 'Something already stands there.';
  for (const [k, v] of Object.entries(def.cost)) {
    if ((res[k] || 0) < v) return `Need ${v} ${k} (have ${res[k] || 0}).`;
  }
  return null;
}

// Pay the cost and raise the building as a scaffold; colonists with the
// Builder job finish it. Returns the new building or null.
export function placeBuilding(world, res, type, col, row) {
  const problem = placementCheck(world, res, type, col, row);
  if (problem) return null;
  for (const [k, v] of Object.entries(BUILDINGS[type].cost)) res[k] -= v;
  const b = { type, col, row, progress: 0 };
  world.buildings.push(b);
  if (type === 'farm') world.tiles[row][col].kind = 'farm';
  return b;
}

// Count finished buildings of a type (scaffolds do not count yet).
export function countBuilt(world, type) {
  return world.buildings.filter((b) => b.type === type && b.progress >= 1).length;
}

// Housing capacity: every finished hut sleeps two colonists.
export function housing(world) {
  return countBuilt(world, 'hut') * 2;
}

// All tiles of a terrain kind, for job targeting.
export function nodesOf(world, kind) {
  const out = [];
  for (let row = 0; row < MAP.rows; row++) {
    for (let col = 0; col < MAP.cols; col++) {
      const t = world.tiles[row][col];
      if (t.kind === kind && t.amount > 0) out.push({ col, row, tile: t });
    }
  }
  return out;
}

// Finished farm plots double as food nodes for farmers.
export function farmNodes(world) {
  return world.buildings
    .filter((b) => b.type === 'farm' && b.progress >= 1)
    .map((b) => ({ col: b.col, row: b.row, tile: world.tiles[b.row][b.col] }));
}

// Finished quarries are permanent stone nodes for miners once the
// wild rocks run out.
export function quarryNodes(world) {
  return world.buildings
    .filter((b) => b.type === 'quarry' && b.progress >= 1)
    .map((b) => ({ col: b.col, row: b.row, tile: world.tiles[b.row][b.col] }));
}

// Trees regrow slowly in spring and summer; a felled tree leaves grass.
export function regrow(world, rng, season) {
  if (season === 'Winter') return;
  const spots = [];
  for (let row = 0; row < MAP.rows; row++) {
    for (let col = 0; col < MAP.cols; col++) {
      const t = world.tiles[row][col];
      if (t.kind === 'grass' && !buildingAt(world, col, row)) spots.push([col, row]);
    }
  }
  if (spots.length === 0) return;
  const chance = season === 'Spring' ? 0.5 : 0.25;
  if (!rng.chance(chance)) return;
  const [c, r] = rng.pick(spots);
  // Only regrow near the forest edge, so the clearing stays buildable.
  const nearEdge = c <= 2 || r <= 1 || c >= MAP.cols - 3 || r >= MAP.rows - 2;
  if (!nearEdge && !rng.chance(0.2)) return;
  world.tiles[r][c].kind = 'tree';
  world.tiles[r][c].amount = rng.int(2, 5);
  // Berry bushes sprout again too, so gatherers never run out of work.
  if (rng.chance(0.3) && spots.length > 1) {
    const [bc, br] = rng.pick(spots);
    if (!(bc === c && br === r) && !buildingAt(world, bc, br)) {
      world.tiles[br][bc].kind = 'berry';
      world.tiles[br][bc].amount = 4;
    }
  }
}
