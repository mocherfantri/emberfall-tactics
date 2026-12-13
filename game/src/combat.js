// Combat maths and resolution: the forecast the player reads before
// committing, hit/miss/crit rolls, counterattacks, healing and abilities.
// Resolution returns event objects; main.js turns them into animation + sound.

import { BASE_HIT, COUNTER_ATK_PENALTY } from './config.js';
import { randInt } from './rng.js';
import { livingUnits, manhattan, pushLog, terrainAt, unitAt } from './state.js';

// Damage and hit chance if `attacker` struck `defender` from the attacker's
// current tile. `bonus` adds flat damage (abilities); `counter` weakens atk.
export function forecast(state, attacker, defender, bonus = 0, counter = false) {
  const from = terrainAt(state, attacker.x, attacker.y);
  const on = terrainAt(state, defender.x, defender.y);
  const atk = attacker.atk + from.atkBonus + bonus - (counter ? COUNTER_ATK_PENALTY : 0);
  const damage = Math.max(1, atk - defender.def);
  const hit = Math.max(5, Math.min(100, BASE_HIT + from.hitBonus - on.cover));
  const critDamage = Math.ceil(damage * 1.5);
  return {
    damage,
    critDamage,
    hit,
    crit: attacker.crit,
    kills: damage >= defender.hp,
    coverNote: on.cover > 0 ? `${terrainName(state, defender)} cover −${on.cover}%` : '',
    highNote: from.atkBonus > 0 ? 'high ground +2' : '',
  };
}

function terrainName(state, unit) {
  return terrainAt(state, unit.x, unit.y).name;
}

// One strike. Mutates hp/alive and returns an event describing what happened.
export function strike(state, attacker, defender, bonus = 0, counter = false) {
  const f = forecast(state, attacker, defender, bonus, counter);
  const roll = randInt(state.rng, 1, 100);
  const event = {
    kind: 'strike', attacker, defender, counter,
    hit: roll <= f.hit, crit: false, damage: 0, killed: false, missReason: '',
  };
  if (!event.hit) {
    event.missReason = f.coverNote ? `MISS — ${f.coverNote}` : 'MISS';
    pushLog(state, `${attacker.name} swings at ${defender.name}… ${event.missReason.toLowerCase()}.`);
    return event;
  }
  event.crit = randInt(state.rng, 1, 100) <= f.crit;
  event.damage = (event.crit ? f.critDamage : f.damage) + randInt(state.rng, 0, 2);
  defender.hp -= event.damage;
  defender.flash = 0.35;
  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.alive = false;
    event.killed = true;
    if (defender.team === 'enemy') state.kills++;
    else state.losses++;
    pushLog(state, `${attacker.name} fells ${defender.name} (${event.damage}${event.crit ? ' CRIT' : ''})!`);
  } else {
    pushLog(state, `${attacker.name} hits ${defender.name} for ${event.damage}${event.crit ? ' CRIT' : ''} (${defender.hp}/${defender.maxHp} HP).`);
  }
  return event;
}

// A full exchange: attacker strikes, then a surviving defender counterattacks
// if the attacker stands inside the defender's own range.
export function exchange(state, attacker, defender, bonus = 0) {
  const events = [strike(state, attacker, defender, bonus, false)];
  if (defender.alive) {
    const d = manhattan(attacker, defender);
    if (d >= defender.range[0] && d <= defender.range[1]) {
      events.push(strike(state, defender, attacker, 0, true));
    }
  }
  return events;
}

export function healAlly(state, healer, ally) {
  const amount = Math.min(healer.heal, ally.maxHp - ally.hp);
  ally.hp += amount;
  pushLog(state, `${healer.name} mends ${ally.name} for ${amount} HP.`);
  return { kind: 'heal', healer, ally, amount };
}

// --- Abilities -------------------------------------------------------------
// Each returns { events, targets } and assumes main.js validated the target.

export function abilityTargets(state, unit) {
  // Tiles the player may click to aim this unit's ability.
  switch (unit.ability) {
    case 'whirlwind':
    case 'mend':
      return [{ x: unit.x, y: unit.y }]; // self-centred, click the unit
    case 'pierce':
      return pierceTiles(state, unit);
    case 'volley':
      return livingUnits(state, 'enemy')
        .filter((e) => { const d = manhattan(unit, e); return d >= 2 && d <= 4; })
        .map((e) => ({ x: e.x, y: e.y }));
    case 'blast': {
      const tiles = [];
      for (let y = 0; y < state.terrain.length; y++) {
        for (let x = 0; x < state.terrain[0].length; x++) {
          const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
          if (d >= 1 && d <= 3) tiles.push({ x, y });
        }
      }
      return tiles;
    }
    default:
      return [];
  }
}

function pierceTiles(state, unit) {
  const tiles = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let step = 1; step <= 3; step++) {
      const x = unit.x + dx * step;
      const y = unit.y + dy * step;
      if (x < 0 || y < 0 || x >= state.terrain[0].length || y >= state.terrain.length) break;
      if (terrainAt(state, x, y).moveCost === Infinity) break;
      tiles.push({ x, y });
    }
  }
  return tiles;
}

export function useAbility(state, unit, targetTile) {
  unit.cooldown = unit.cooldownMax;
  const events = [];
  if (unit.ability === 'whirlwind') {
    for (const foe of livingUnits(state, 'enemy')) {
      if (manhattan(unit, foe) === 1) events.push(strike(state, unit, foe, 1));
    }
    pushLog(state, `${unit.name} spins — Whirlwind!`);
  } else if (unit.ability === 'pierce') {
    const dx = Math.sign(targetTile.x - unit.x);
    const dy = Math.sign(targetTile.y - unit.y);
    for (let step = 1; step <= 3; step++) {
      const foe = unitAt(state, unit.x + dx * step, unit.y + dy * step);
      if (foe && foe.team === 'enemy') events.push(strike(state, unit, foe, 2));
    }
    pushLog(state, `${unit.name} drives the tombak through the line!`);
  } else if (unit.ability === 'volley') {
    const foe = unitAt(state, targetTile.x, targetTile.y);
    if (foe) events.push(strike(state, unit, foe, 3));
    pushLog(state, `${unit.name} looses an Ember Volley!`);
  } else if (unit.ability === 'blast') {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const foe = unitAt(state, targetTile.x + dx, targetTile.y + dy);
        if (foe && foe.team === 'enemy') events.push(strike(state, unit, foe, 2));
      }
    }
    pushLog(state, `${unit.name} calls down an Ember Blast!`);
  } else if (unit.ability === 'mend') {
    for (const ally of livingUnits(state, 'player')) {
      const amount = Math.min(6, ally.maxHp - ally.hp);
      if (amount > 0) {
        ally.hp += amount;
        events.push({ kind: 'heal', healer: unit, ally, amount });
      }
    }
    pushLog(state, `${unit.name} chants — Mass Mend restores the wardens.`);
  }
  return events;
}

// Shrine blessing at the start of a unit's phase.
export function shrineHeal(state, unit) {
  const t = terrainAt(state, unit.x, unit.y);
  if (t.heal && unit.hp < unit.maxHp) {
    const amount = Math.min(t.heal, unit.maxHp - unit.hp);
    unit.hp += amount;
    pushLog(state, `The shrine mends ${unit.name} (+${amount} HP).`);
    return amount;
  }
  return 0;
}
