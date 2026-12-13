// Movement ranges and paths. Dijkstra over terrain move costs; a unit may
// pass through allies but never through foes, and may only stop on a free tile.

import { COLS, ROWS } from './config.js';
import { inBounds, terrainAt, unitAt } from './state.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const tileKey = (x, y) => y * COLS + x;

// Map of tileKey -> {x, y, cost, prev} for every tile `unit` can stop on
// within its move points, including its own tile at cost 0.
export function reachableTiles(state, unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  best.set(tileKey(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > best.get(tileKey(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(state, nx, ny).moveCost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.team !== unit.team) continue; // foes block passage
      const cost = cur.cost + step;
      if (cost > unit.move) continue;
      const key = tileKey(nx, ny);
      if (!best.has(key) || cost < best.get(key).cost) {
        const node = { x: nx, y: ny, cost, prev: cur };
        best.set(key, node);
        frontier.push(node);
      }
    }
  }
  // Stopping tiles must be unoccupied (own tile excepted).
  for (const [key, node] of best) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(key);
  }
  return best;
}

// Tile list from the unit's start to (x, y) inclusive, or null if unreachable.
export function pathTo(reachable, x, y) {
  let node = reachable.get(tileKey(x, y));
  if (!node) return null;
  const path = [];
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.prev;
  }
  return path;
}

// Every tile a unit could attack from its current position with [min,max]
// range — the red overlay. Pure Manhattan ring, terrain does not block shots.
export function attackTilesFrom(x, y, range) {
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= range[0] && d <= range[1]) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

// Enemies `unit` can strike right now from where it stands.
export function targetsInRange(state, unit, range = unit.range) {
  return state.units.filter((u) => {
    if (!u.alive || u.team === unit.team) return false;
    const d = Math.abs(u.x - unit.x) + Math.abs(u.y - unit.y);
    return d >= range[0] && d <= range[1];
  });
}
