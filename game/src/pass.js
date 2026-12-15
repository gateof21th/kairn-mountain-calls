// pass.js — lays out the seeded mountain: nine connected regions in a 3x3
// snake, gate doors between them, gear placed before the gate it opens,
// creatures by altitude, one quest and a clue that is always true.

import { makeRng } from './rng.js';
import { MAP_W, MAP_H, REGION_CELL, REGIONS, GEAR, CREATURES } from './regions.js';

const CELL_W = 17, CELL_H = 10, WALL_X = [17, 35], WALL_Y = [10, 21];

export function cellOrigin(region) {
  const [cx, cy] = REGION_CELL[region];
  return { x: cx * (CELL_W + 1), y: cy * (CELL_H + 1) };
}
export function regionAt(x, y) {
  for (let r = 1; r <= 9; r++) {
    const o = cellOrigin(r);
    if (x >= o.x && x < o.x + CELL_W && y >= o.y && y < o.y + CELL_H) return r;
  }
  return 0; // a wall band between regions
}
export function regionCenter(region) {
  const o = cellOrigin(region);
  return { x: o.x + (CELL_W >> 1), y: o.y + (CELL_H >> 1) };
}

const key = (x, y) => x + ',' + y;

// Doors on the shared wall between two neighbouring regions.
// [regionA, regionB, glyph] — the glyph is the gate that guards the pass.
const DOORS = [
  [1, 2, '+'], [2, 3, '+'], [3, 4, 'F'], [4, 5, 'v'],
  [5, 6, 'd'], [6, 7, 'B'], [7, 8, 'I'], [8, 9, '+'],
  [2, 5, '%'], // avalanche-sealed shortcut, opens on the way back
  [5, 8, '%'], // ditto: the return journey is a different pass
];

function doorSpot(rng, a, b) {
  const oa = cellOrigin(a), ob = cellOrigin(b);
  if (oa.y === ob.y) { // side by side: door in the vertical wall
    const wx = Math.max(oa.x, ob.x) - 1;
    return { x: wx, y: oa.y + rng.int(2, CELL_H - 3), horizontal: true };
  }
  const wy = Math.max(oa.y, ob.y) - 1;
  return { x: oa.x + rng.int(2, CELL_W - 3), y: wy, horizontal: false };
}

export function generatePass(seed) {
  const rng = makeRng('mountain:' + seed);
  const grid = Array.from({ length: MAP_H }, () => Array(MAP_W).fill('#'));

  // Carve each region: open floor, then scatter rock and zone terrain.
  for (let r = 1; r <= 9; r++) {
    const o = cellOrigin(r), zone = REGIONS[r].zone;
    for (let y = o.y; y < o.y + CELL_H; y++)
      for (let x = o.x; x < o.x + CELL_W; x++) grid[y][x] = '.';
    const scatter = (glyph, n) => {
      for (let i = 0; i < n; i++) {
        const x = o.x + rng.int(1, CELL_W - 2), y = o.y + rng.int(1, CELL_H - 2);
        if (grid[y][x] === '.') grid[y][x] = glyph;
      }
    };
    scatter('#', rng.int(7, 11));                       // rock outcrops
    if (zone === 'pines') scatter('T', rng.int(10, 15));
    if (zone === 'scree') { scatter(',', 22); scatter('T', 4); }
    if (zone === 'ice') scatter('~', 26);
    if (zone === 'wind') { scatter(',', 12); scatter('~', 8); }
    if (zone === 'dark') scatter('#', 8);
    if (zone === 'storm') { scatter('~', 14); scatter(',', 10); }
    if (zone === 'summit') { scatter('~', 16); scatter('#', 5); }
    const c = regionCenter(r);                          // keep the heart clear
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) grid[c.y + dy][c.x + dx] = '.';
  }

  // Cut the doors, and clear a path from each region's heart to its doors so
  // the whole pass is always connected.
  const doors = [];
  for (const [a, b, glyph] of DOORS) {
    const spot = doorSpot(rng, a, b);
    grid[spot.y][spot.x] = glyph;
    doors.push({ a, b, glyph, x: spot.x, y: spot.y });
    for (const r of [a, b]) {
      const c = regionCenter(r);
      let x = c.x, y = c.y;
      const tx = spot.horizontal ? (regionAt(spot.x - 1, spot.y) === r ? spot.x - 1 : spot.x + 1) : spot.x;
      const ty = spot.horizontal ? spot.y : (regionAt(spot.x, spot.y - 1) === r ? spot.y - 1 : spot.y + 1);
      while (x !== tx) { grid[y][x] = '.'; x += Math.sign(tx - x); }
      while (y !== ty) { grid[y][x] = '.'; y += Math.sign(ty - y); }
      grid[y][x] = '.';
    }
  }

  // Reachable floor per region (flood from the heart, doors excluded).
  const reachable = (r) => {
    const c = regionCenter(r), seen = new Set([key(c.x, c.y)]), queue = [c], out = [];
    while (queue.length) {
      const { x, y } = queue.pop();
      out.push({ x, y });
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (regionAt(nx, ny) !== r || seen.has(key(nx, ny))) continue;
        if (grid[ny][nx] === '#') continue;
        seen.add(key(nx, ny)); queue.push({ x: nx, y: ny });
      }
    }
    return out;
  };
  const taken = new Set();
  const freeTile = (r, minFromCenter = 3) => {
    const c = regionCenter(r);
    const options = rng.shuffle(reachable(r).filter((t) =>
      grid[t.y][t.x] === '.' && !taken.has(key(t.x, t.y)) &&
      Math.abs(t.x - c.x) + Math.abs(t.y - c.y) >= minFromCenter));
    const t = options[0] || c;
    taken.add(key(t.x, t.y));
    return t;
  };

  // Trailhead and campfires: warmth you can plan a route around.
  const start = regionCenter(1);
  grid[start.y][start.x - 3] = '<';
  taken.add(key(start.x, start.y)); taken.add(key(start.x - 3, start.y));
  for (const r of [1, 3, 5, 7]) {
    const t = freeTile(r, 2);
    grid[t.y][t.x] = '*';
  }

  // Gear: every gate's key sits in an earlier region than the gate.
  const items = [];
  for (const [id, def] of Object.entries(GEAR)) {
    const t = freeTile(def.region, 4);
    items.push({ kind: 'gear', id, x: t.x, y: t.y, region: def.region });
  }
  for (let r = 1; r <= 8; r++) { // food and throwing stones, the soft currency
    const f = freeTile(r, 2); items.push({ kind: 'food', x: f.x, y: f.y, region: r });
    const s = freeTile(r, 2); items.push({ kind: 'stones', x: s.x, y: s.y, region: r });
  }

  // One quest per seed, and a clue that tells the truth about it.
  const questKind = ['relic', 'curse', 'beast'][rng.int(0, 2)];
  const quest = { kind: questKind, done: false, bells: [] };
  let clue = '';
  if (questKind === 'relic') {
    const t = freeTile(9, 3);
    items.push({ kind: 'relic', x: t.x, y: t.y, region: 9 });
    const c = regionCenter(9);
    const dir = t.x < c.x - 2 ? 'west' : t.x > c.x + 2 ? 'east' : t.y < c.y ? 'north' : 'south';
    clue = `Carved at the trailhead: "The Sun Relic ($) sleeps ${dir} of the summit cairn, region 9. The ice axe (region 2) opens the Frozen Falls."`;
  } else if (questKind === 'curse') {
    for (const r of [7, 8, 9]) {
      const t = freeTile(r, 3);
      quest.bells.push({ x: t.x, y: t.y, region: r, rung: false });
      grid[t.y][t.x] = 'O';
    }
    clue = 'Carved at the trailhead: "Three curse bells (O) hang in regions 7, 8 and 9. Ring each by stepping to it. Crampons (region 7) climb the Summit Ice."';
  } else {
    clue = 'Carved at the trailhead: "The Pale Shepherd (Y) dens on the summit, region 9. It stalks before it lunges — brace, or be somewhere else."';
  }

  // Creatures by altitude band, never on the trailhead heart.
  const creatures = [];
  for (let r = 1; r <= 9; r++) {
    const kinds = Object.entries(CREATURES)
      .filter(([id, def]) => id !== 'shepherd' && def.regions.includes(r))
      .map(([id]) => id);
    const count = r === 1 ? 1 : rng.int(2, 3);
    for (let i = 0; i < count && kinds.length; i++) {
      const t = freeTile(r, 5);
      creatures.push({ kind: rng.pick(kinds), x: t.x, y: t.y, home: r });
    }
  }
  if (questKind === 'beast') {
    const t = freeTile(9, 3);
    creatures.push({ kind: 'shepherd', x: t.x, y: t.y, home: 9, boss: true });
  }

  return { seed, grid, doors, items, creatures, quest, clue, start };
}
