// Movement ranges (Dijkstra over terrain costs) and attack ranges.
import { COLS, ROWS } from './config.js';
import { terrainAt, unitAt } from './state.js';

export const key = (x, y) => `${x},${y}`;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every tile `unit` can reach this turn, with the cheapest path to each.
// Enemies block movement entirely; allies can be passed through, not stopped on.
export function reachableTiles(state, unit, extraMove = 0) {
  const budget = unit.move + extraMove;
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const parent = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = queue.shift();
    if (d > dist.get(key(x, y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const terr = terrainAt(nx, ny);
      if (!terr.passable) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      let cost = terr.cost;
      if (unit.cls === 'scout') cost = 1; // Swift Scout ignores pinewood/hill cost
      const nd = d + cost;
      if (nd > budget) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        parent.set(key(nx, ny), key(x, y));
        queue.push([nd, nx, ny]);
      }
    }
  }
  const tiles = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(state, x, y);
    if (occupant && occupant.id !== unit.id) continue; // cannot stop on anyone
    tiles.set(k, { x, y, cost: d, path: pathTo(parent, unit, x, y) });
  }
  return tiles;
}

function pathTo(parent, unit, x, y) {
  const path = [[x, y]];
  let k = key(x, y);
  while (parent.has(k)) {
    k = parent.get(k);
    const [px, py] = k.split(',').map(Number);
    path.unshift([px, py]);
  }
  if (path.length === 1) return [[unit.x, unit.y]];
  return path;
}

// Tiles `unit` could attack from (fx, fy): its range band, by Manhattan distance.
export function attackTilesFrom(unit, fx, fy) {
  const tiles = new Set();
  const [min, max] = unit.range;
  for (let x = 0; x < COLS; x++) {
    for (let y = 0; y < ROWS; y++) {
      const d = manhattan(fx, fy, x, y);
      if (d >= min && d <= max) tiles.add(key(x, y));
    }
  }
  return tiles;
}

// Enemies `unit` can hit right now, standing where it stands.
export function targetsInRange(state, unit) {
  const [min, max] = unit.range;
  return state.units.filter((u) => {
    if (u.dead || u.side === unit.side) return false;
    const d = manhattan(unit.x, unit.y, u.x, u.y);
    return d >= min && d <= max;
  });
}

// Allies the mender can mend from where she stands (range band, not full HP).
export function mendTargets(state, unit) {
  const [min, max] = unit.range;
  return state.units.filter((u) => {
    if (u.dead || u.side !== unit.side || u.hp >= u.maxHp) return false;
    const d = manhattan(unit.x, unit.y, u.x, u.y);
    return d >= min && d <= max;
  });
}
