// Enemy brain: one greedy, readable decision per unit. It scores every tile
// it can reach by the best shot from that tile — expected damage, a kill
// bonus, a premium on fragile high-value wardens — plus terrain safety, and
// otherwise advances on the nearest warden. No randomness: same board, same
// plan, so a careful player can bait it.

import { forecast } from './combat.js';
import { pathTo, reachableTiles, targetsInRange } from './pathfinding.js';
import { livingUnits, terrainAt } from './state.js';

const TARGET_VALUE = { healer: 7, mage: 5, bow: 4, spear: 2, blade: 1 };

function shotScore(state, unit, target) {
  const f = forecast(state, unit, target);
  const expected = (f.damage * f.hit) / 100;
  let score = expected * 2 + (TARGET_VALUE[target.classId] || 0);
  if (f.kills) score += 14;
  if (target.hp <= f.damage + 3) score += 4; // nearly dead: finish them
  // Expected counterattack damage counts against the shot.
  const d = Math.abs(unit.x - target.x) + Math.abs(unit.y - target.y);
  if (!f.kills && d >= target.range[0] && d <= target.range[1]) {
    const back = forecast(state, target, unit, 0, true);
    score -= (back.damage * back.hit) / 100;
  }
  return score;
}

function tileSafety(state, unit, x, y) {
  const t = terrainAt(state, x, y);
  let score = t.cover / 10 + t.atkBonus;
  // Standing in a crowd of wardens invites a beating next phase.
  for (const p of livingUnits(state, 'player')) {
    const d = Math.abs(p.x - x) + Math.abs(p.y - y);
    if (d === 1) score -= 1.2;
  }
  return score;
}

// Returns { path, target } — path includes the start tile; target may be null
// when the unit can only advance this turn.
export function planEnemyMove(state, unit) {
  const reachable = reachableTiles(state, unit);
  const home = { x: unit.x, y: unit.y };
  let best = null;
  for (const node of reachable.values()) {
    unit.x = node.x;
    unit.y = node.y;
    let target = null;
    let score = tileSafety(state, unit, node.x, node.y) - node.cost * 0.05;
    for (const candidate of targetsInRange(state, unit)) {
      const s = shotScore(state, unit, candidate);
      if (target === null || s > score - tileSafety(state, unit, node.x, node.y)) {
        if (s + tileSafety(state, unit, node.x, node.y) > score) {
          score = s + tileSafety(state, unit, node.x, node.y);
          target = candidate;
        }
      }
    }
    if (target === null) {
      // No shot from here: reward closing the distance to the nearest warden.
      let nearest = Infinity;
      for (const p of livingUnits(state, 'player')) {
        nearest = Math.min(nearest, Math.abs(p.x - node.x) + Math.abs(p.y - node.y));
      }
      score += Math.max(0, 12 - nearest) * 0.55;
      // Ranged units keep a respectful gap instead of hugging the front line.
      if (unit.range[0] >= 2 && nearest < 2) score -= 6;
    }
    if (best === null || score > best.score) {
      best = { score, x: node.x, y: node.y, target };
    }
  }
  unit.x = home.x;
  unit.y = home.y;
  return { path: pathTo(reachable, best.x, best.y), target: best.target };
}
