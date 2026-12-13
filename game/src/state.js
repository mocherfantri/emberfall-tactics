// Battle state: units on the grid, whose phase it is, and the small queries
// every other module asks (who stands where, who is still standing).

import { CLASSES, COLS, ROWS, TERRAIN } from './config.js';
import { MAPS, WARDEN_NAMES } from './maps.js';

let nextUnitId = 1;

export function makeUnit(classId, team, x, y, difficulty) {
  const c = CLASSES[classId];
  const scaleHp = team === 'enemy' ? difficulty.enemyHp : 1;
  const maxHp = Math.max(1, Math.round(c.hp * scaleHp));
  return {
    id: nextUnitId++,
    classId,
    team,
    name: team === 'player' ? WARDEN_NAMES[classId] : c.title,
    title: c.title,
    glyph: c.glyph,
    x, y,
    // Render position in tile units; eases toward x,y for movement animation.
    rx: x, ry: y,
    hp: maxHp,
    maxHp,
    move: c.move,
    atk: c.atk + (team === 'enemy' ? difficulty.enemyAtk : 0),
    def: c.def,
    range: c.range,
    crit: c.crit,
    ability: c.ability || null,
    abilityName: c.abilityName || null,
    cooldownMax: c.cooldown || 0,
    cooldown: 0,
    heal: c.heal || 0,
    healRange: c.healRange || null,
    acted: false,
    moved: false,
    alive: true,
    flash: 0, // white hit-flash timer, seconds
    lunge: 0, // attack lunge timer, seconds
    lungeDir: [0, 0],
  };
}

// Fresh battle for map index. carryHp optionally maps classId -> hp fraction
// so wardens keep their wounds (partly mended) between battles.
export function createBattle(mapIndex, difficulty, rng, carryHp) {
  const map = MAPS[mapIndex];
  const units = [];
  for (const [classId, x, y] of map.players) {
    const u = makeUnit(classId, 'player', x, y, difficulty);
    if (carryHp && carryHp[classId] !== undefined) {
      u.hp = Math.max(1, Math.round(u.maxHp * carryHp[classId]));
    }
    units.push(u);
  }
  for (const [classId, x, y] of map.enemies) {
    units.push(makeUnit(classId, 'enemy', x, y, difficulty));
  }
  return {
    mapIndex,
    map,
    terrain: map.terrain.map((row) => row.split('')),
    units,
    turn: 1,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    rng,
    log: [`${map.name}. ${map.objective}`],
    kills: 0,
    losses: 0,
  };
}

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

export function terrainAt(state, x, y) {
  return TERRAIN[state.terrain[y][x]];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function livingUnits(state, team) {
  return state.units.filter((u) => u.alive && u.team === team);
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Win/lose check after any damage: returns 'won', 'lost', or null.
export function battleOutcome(state) {
  if (livingUnits(state, 'enemy').length === 0) return 'won';
  if (livingUnits(state, 'player').length === 0) return 'lost';
  return null;
}

export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}
