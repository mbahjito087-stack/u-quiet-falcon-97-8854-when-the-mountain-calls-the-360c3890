// world.js — the seeded mountain pass: nine connected ASCII regions (3x3),
// their terrain, gear spots, enemies, and how the pass changes on return.
import { rngFor, randInt, pick, chance } from './random.js';

export const RW = 35; // tiles across one region
export const RH = 21; // tiles down one region
export const START_REGION = 6; // Trailhead Camp, south-west corner

// Index = row*3+col, row 0 is the high north of the pass.
export const REGIONS = [
  { name: 'Icefall Crown',    biome: 'ice',   hazard: 'ice + storm' },
  { name: 'Howling Saddle',   biome: 'storm', hazard: 'storm' },
  { name: "Beast's Hollow",   biome: 'ice',   hazard: 'ice' },
  { name: 'Pinewood Steps',   biome: 'pine',  hazard: 'wolves' },
  { name: 'Chasm Crossing',   biome: 'chasm', hazard: 'chasm' },
  { name: 'Sunless Gallery',  biome: 'dark',  hazard: 'darkness' },
  { name: 'Trailhead Camp',   biome: 'camp',  hazard: 'safe' },
  { name: 'Riverbend Ford',   biome: 'river', hazard: 'cold river' },
  { name: 'Old Shrine Steps', biome: 'pine',  hazard: 'bandits' },
];

export const GEAR = {
  crampons: { glyph: 'c', name: 'crampons',   region: 3, use: 'grip on ice (*)' },
  rope:     { glyph: 'R', name: 'climbing rope', region: 7, use: 'cross chasms (O)' },
  lantern:  { glyph: 'L', name: 'lantern',    region: 8, use: 'light the dark + flash foes' },
  cloak:    { glyph: 'k', name: 'warm cloak', region: 5, use: 'weather the storm' },
};

const ENEMY_KINDS = {
  w: { name: 'snow wolf', hp: 6, atk: 2 },
  b: { name: 'pass bandit', hp: 8, atk: 3 },
  W: { name: 'storm wraith', hp: 9, atk: 3 },
};
export { ENEMY_KINDS };

function scatter(rng, grid, glyph, count) {
  for (let n = 0; n < count; n++) {
    const x = randInt(rng, 1, RW - 2), y = randInt(rng, 1, RH - 2);
    if (grid[y][x] === '.') grid[y][x] = glyph;
  }
}

function carveRoad(grid, x0, y0, x1, y1) {
  let x = x0, y = y0;
  while (x !== x1) { grid[y][x] = '='; x += Math.sign(x1 - x); }
  while (y !== y1) { grid[y][x] = '='; y += Math.sign(y1 - y); }
  grid[y][x] = '=';
}

function buildRegion(seed, idx) {
  const rng = rngFor(seed, 100 + idx);
  const def = REGIONS[idx];
  const grid = Array.from({ length: RH }, () => Array(RW).fill('.'));
  for (let x = 0; x < RW; x++) { grid[0][x] = '#'; grid[RH - 1][x] = '#'; }
  for (let y = 0; y < RH; y++) { grid[y][0] = '#'; grid[y][RW - 1] = '#'; }

  // Biome terrain first; roads are carved over it afterwards so the pass
  // is always walkable, but shortcuts off-road are where gear matters.
  if (def.biome === 'ice') { scatter(rng, grid, '*', 150); scatter(rng, grid, '#', 26); }
  if (def.biome === 'storm') { scatter(rng, grid, '*', 60); scatter(rng, grid, '#', 40); }
  if (def.biome === 'pine') { scatter(rng, grid, 'T', 95); scatter(rng, grid, '#', 18); }
  if (def.biome === 'dark') { scatter(rng, grid, '#', 85); scatter(rng, grid, 'T', 20); }
  if (def.biome === 'river') {
    for (let y = 1; y < RH - 1; y++) {
      const bend = Math.round(Math.sin(y / 3.1) * 3);
      for (let dx = -1; dx <= 1; dx++) grid[y][17 + bend + dx] = '~';
    }
    scatter(rng, grid, 'T', 45);
  }
  if (def.biome === 'chasm') {
    for (let y = 1; y < RH - 1; y++) {
      const bend = Math.round(Math.cos(y / 2.7) * 4);
      for (let dx = -2; dx <= 2; dx++) grid[y][17 + bend + dx] = 'O';
    }
    scatter(rng, grid, '#', 30);
  }
  if (def.biome === 'camp') { scatter(rng, grid, 'T', 52); scatter(rng, grid, '^', 7); scatter(rng, grid, '#', 10); }

  const cx = (RW - 1) / 2, cy = (RH - 1) / 2;
  const col = idx % 3, row = Math.floor(idx / 3);
  const exits = {};
  if (row > 0) exits.n = { x: cx, y: 0, to: idx - 3 };
  if (row < 2) exits.s = { x: cx, y: RH - 1, to: idx + 3 };
  if (col > 0) exits.w = { x: 0, y: cy, to: idx - 1 };
  if (col < 2) exits.e = { x: RW - 1, y: cy, to: idx + 1 };
  for (const e of Object.values(exits)) {
    grid[e.y][e.x] = '+';
    carveRoad(grid, Math.min(Math.max(e.x, 1), RW - 2),
      Math.min(Math.max(e.y, 1), RH - 2), cx, cy);
  }
  grid[cy][cx] = '=';
  return { idx, def, grid, exits, enemies: [], items: [] };
}

function freeRoadTile(rng, region, taken) {
  for (let tries = 0; tries < 300; tries++) {
    const x = randInt(rng, 3, RW - 4), y = randInt(rng, 3, RH - 4);
    const key = x + ',' + y;
    if (!taken.has(key) && region.grid[y][x] === '=') { taken.add(key); return { x, y }; }
  }
  return { x: 17, y: 10 };
}

export function buildWorld(seed, quest) {
  const regions = REGIONS.map((_, i) => buildRegion(seed, i));
  const rng = rngFor(seed, 7);
  const taken = regions.map(() => new Set(['17,10']));

  // Home camp marker where the run starts and must end.
  regions[START_REGION].grid[10][17] = 'H';

  for (const [id, gear] of Object.entries(GEAR)) {
    const spot = freeRoadTile(rng, regions[gear.region], taken[gear.region]);
    regions[gear.region].items.push({ ...spot, kind: 'gear', id, glyph: gear.glyph });
  }
  // A few ration caches reward detours (and pay bribes).
  for (const idx of [3, 4, 8, 1]) {
    const spot = freeRoadTile(rng, regions[idx], taken[idx]);
    regions[idx].items.push({ ...spot, kind: 'ration', glyph: 'o' });
  }
  // The quest objective sits in a far northern region.
  const qSpot = freeRoadTile(rng, regions[quest.region], taken[quest.region]);
  regions[quest.region].items.push({ ...qSpot, kind: 'quest', glyph: quest.glyph });

  for (const region of regions) {
    if (region.idx === START_REGION) continue;
    const kinds = region.def.biome === 'dark' || region.def.biome === 'storm'
      ? ['W', 'w'] : region.idx === 8 ? ['b', 'w'] : ['w', 'b'];
    const count = region.idx === quest.region ? 3 : randInt(rng, 1, 2);
    for (let i = 0; i < count; i++) {
      const spot = freeRoadTile(rng, region, taken[region.idx]);
      const glyph = pick(rng, kinds);
      region.enemies.push({ ...spot, glyph, ...ENEMY_KINDS[glyph], maxHp: ENEMY_KINDS[glyph].hp });
    }
  }
  return { regions, changed: false, blocked: new Set() };
}

// After the quest: avalanche seals two passes, storm spreads, wraiths rise.
// A way home always remains (west along the crown, down the pinewood).
export function changePassForReturn(world, seed) {
  world.changed = true;
  world.blocked = new Set(['1-4', '2-5']);
  const rng = rngFor(seed, 99);
  for (const region of world.regions) {
    scatter(rng, region.grid, '%', region.idx <= 5 ? 26 : 8);
    if (region.idx !== START_REGION && chance(rng, 0.85)) {
      const taken = new Set(region.enemies.map(e => e.x + ',' + e.y));
      const spot = freeRoadTile(rng, region, taken);
      region.enemies.push({ ...spot, glyph: 'W', ...ENEMY_KINDS.W, maxHp: ENEMY_KINDS.W.hp });
    }
  }
}
