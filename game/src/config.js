// Rimba Colony — configuration: every number the game balances on.
// A top-down colony sim in a forest clearing: six named colonists gather
// wood, food and stone, build huts and workshops, and grow a village
// through four seasons. All art is drawn in code; all sound is a tiny
// WebAudio synth. No network request, no library.

export const VIEW = { w: 1280, h: 720 };

// Map: 20 x 12 tiles of 48 px, drawn from (8, 72). The build panel floats
// over the map's right edge so the menu is open over the map itself.
export const TILE = 48;
export const MAP = { cols: 20, rows: 12, x: 8, y: 72 };
export const PANEL = { x: 896, y: 72, w: 376, h: 576 };
export const TOPBAR = { x: 8, y: 8, w: 1264, h: 56 };
export const INFOBAR = { x: 8, y: 656, w: 1264, h: 56 };

// One game day lasts this long in real seconds at speed 1.
export const DAY_SECONDS = 40;
export const SEASON_DAYS = 3;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

// What each building costs and what it does. Costs are paid in resources
// the moment a colonist starts building it.
export const BUILDINGS = {
  hut:       { name: 'Hut',        cost: { wood: 10 },                 desc: '+2 housing',    homes: 2, w: 1, h: 1 },
  farm:      { name: 'Farm Plot',  cost: { wood: 5 },                  desc: 'Grows food',    w: 1, h: 1 },
  lumber:    { name: 'Lumber Camp',cost: { wood: 8, stone: 4 },        desc: 'Wood +1 / trip', w: 1, h: 1 },
  quarry:    { name: 'Quarry',     cost: { wood: 6, stone: 2 },        desc: 'Stone +1 / trip',w: 1, h: 1 },
  well:      { name: 'Well',       cost: { stone: 6 },                 desc: 'Food +1 / day',  w: 1, h: 1 },
  workshop:  { name: 'Workshop',   cost: { wood: 12, stone: 8 },       desc: 'Wood → gold',    w: 1, h: 1 },
  market:    { name: 'Market',     cost: { wood: 15, stone: 10 },      desc: 'Sells food',     w: 1, h: 1 },
  stockpile: { name: 'Stockpile',  cost: {},                           desc: 'Drop-off point', w: 1, h: 1 },
};

// Jobs a colonist can hold. Each job names the resource node it works.
export const JOBS = {
  lumberjack: { name: 'Lumberjack', node: 'tree',  res: 'wood',  yield: 2, color: '#c98a3d' },
  farmer:     { name: 'Farmer',     node: 'farm',  res: 'food',  yield: 2, color: '#7fae4c' },
  miner:      { name: 'Miner',      node: 'rock',  res: 'stone', yield: 2, color: '#8d97a3' },
  builder:    { name: 'Builder',    node: null,    res: null,    yield: 0, color: '#b06a8a' },
  gatherer:   { name: 'Gatherer',   node: 'berry', res: 'food',  yield: 1, color: '#d8a24a' },
};

// Starting colonists, in the order they join the village.
export const FOUNDERS = [
  { name: 'Sari',  job: 'farmer',     shirt: '#e2574c' },
  { name: 'Budi',  job: 'lumberjack', shirt: '#3d7ac9' },
  { name: 'Dewi',  job: 'farmer',     shirt: '#7fae4c' },
  { name: 'Agus',  job: 'miner',      shirt: '#8d97a3' },
  { name: 'Rani',  job: 'gatherer',   shirt: '#d8a24a' },
  { name: 'Joko',  job: 'builder',    shirt: '#b06a8a' },
];
export const ARRIVALS = ['Putri', 'Slamet', 'Wulan', 'Bambang', 'Lestari', 'Darma', 'Kirana', 'Bagus'];

// Starting stockpile.
export const START_RES = { wood: 24, food: 18, stone: 12, gold: 0 };

// How far a colonist walks per second (pixels), and how long one work
// cycle takes once they reach their node.
export const WALK_SPEED = 55;
export const WORK_SECONDS = 3.0;

// A colonist eats this much food at the end of each day.
export const FOOD_PER_COLONIST_PER_DAY = 1;

// A new colonist walks in when food is plentiful and a bed is free.
export const ARRIVAL_FOOD = 20;
export const ARRIVAL_EVERY_DAYS = 2;

// Workshop: every WORKSHOP_WOOD wood becomes WORKSHOP_GOLD gold per day.
export const WORKSHOP_WOOD = 5;
export const WORKSHOP_GOLD = 1;
// Market: sells MARKET_FOOD food for MARKET_GOLD gold per day, when food
// is above MARKET_FOOD_KEEP.
export const MARKET_FOOD = 10;
export const MARKET_GOLD = 2;
export const MARKET_FOOD_KEEP = 30;

// Winter halves farm yield; autumn trees drop leaves (visual only).
export function seasonYield(season, base) {
  if (season === 'Winter') return Math.max(1, Math.floor(base / 2));
  return base;
}

// Colours for the four seasons, used by the renderer for grass and trees.
export const SEASON_COLORS = {
  Spring: { grass: '#79b657', grass2: '#6da84e', tree: '#3f8f3a', tree2: '#57a844' },
  Summer: { grass: '#6fae4e', grass2: '#64a047', tree: '#2f7d2e', tree2: '#4c9a3c' },
  Autumn: { grass: '#a8a04e', grass2: '#9c9548', tree: '#c97a2e', tree2: '#d89a3a' },
  Winter: { grass: '#c9d4c2', grass2: '#bcc9b6', tree: '#7d8f7a', tree2: '#93a28f' },
};
