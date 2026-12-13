// Emberfall Tactics — static tables: board size, terrain rules, unit classes.
// Every number the battle rules use lives here so maps and AI stay declarative.

export const COLS = 11;
export const ROWS = 8;
export const TILE = 76;

// Terrain keyed by the character used in map strings.
// moveCost Infinity = impassable. cover subtracts from an attacker's hit chance
// when the defender stands here; atkBonus/hitBonus help a unit attacking from here.
export const TERRAIN = {
  '.': { name: 'Ember plain', moveCost: 1, cover: 0, atkBonus: 0, hitBonus: 0 },
  f: { name: 'Bamboo grove', moveCost: 2, cover: 20, atkBonus: 0, hitBonus: 0 },
  '^': { name: 'High ground', moveCost: 2, cover: 10, atkBonus: 2, hitBonus: 10 },
  '~': { name: 'River', moveCost: Infinity, cover: 0, atkBonus: 0, hitBonus: 0 },
  '#': { name: 'Basalt rock', moveCost: Infinity, cover: 0, atkBonus: 0, hitBonus: 0 },
  s: { name: 'Ember shrine', moveCost: 1, cover: 10, atkBonus: 1, hitBonus: 0, heal: 4 },
  b: { name: 'Bamboo bridge', moveCost: 1, cover: 0, atkBonus: 0, hitBonus: 0 },
};

// Unit classes. range is [min, max] in Manhattan tiles. ability names the
// special move resolved in combat.js; cooldown is in that unit's own turns.
export const CLASSES = {
  blade: {
    title: 'Kris Blade', glyph: '⚔', hp: 27, move: 4, atk: 9, def: 3, range: [1, 1], crit: 12,
    ability: 'whirlwind', abilityName: 'Whirlwind', cooldown: 3,
    blurb: 'Front-line duelist. Whirlwind strikes every adjacent foe.',
  },
  spear: {
    title: 'Tombak Spear', glyph: '♆', hp: 25, move: 4, atk: 8, def: 2, range: [1, 2], crit: 10,
    ability: 'pierce', abilityName: 'Piercing Line', cooldown: 3,
    blurb: 'Reach fighter. Piercing Line skewers a straight row of foes.',
  },
  bow: {
    title: 'Busur Bow', glyph: '➶', hp: 20, move: 4, atk: 8, def: 1, range: [2, 3], crit: 15,
    ability: 'volley', abilityName: 'Ember Volley', cooldown: 3,
    blurb: 'Long-range archer. Ember Volley reaches 4 tiles with +3 damage.',
  },
  mage: {
    title: 'Bara Mage', glyph: '✦', hp: 19, move: 3, atk: 10, def: 0, range: [1, 2], crit: 8,
    ability: 'blast', abilityName: 'Ember Blast', cooldown: 4,
    blurb: 'Glass cannon. Ember Blast burns a 3×3 patch of ground.',
  },
  healer: {
    title: 'Dukun Healer', glyph: '✚', hp: 21, move: 4, atk: 5, def: 1, range: [1, 1], crit: 5,
    ability: 'mend', abilityName: 'Mass Mend', cooldown: 4, heal: 11, healRange: [1, 2],
    blurb: 'Keeps the wardens standing. Mass Mend heals every ally.',
  },
  husk: {
    title: 'Ash Husk', glyph: '♟', hp: 16, move: 4, atk: 7, def: 1, range: [1, 1], crit: 5,
    blurb: 'A burnt shell that still walks.',
  },
  stalker: {
    title: 'Gloom Stalker', glyph: '♞', hp: 14, move: 6, atk: 6, def: 0, range: [1, 1], crit: 25,
    blurb: 'Fast, fragile, and fond of healers.',
  },
  brute: {
    title: 'Cinder Brute', glyph: '♜', hp: 34, move: 3, atk: 11, def: 3, range: [1, 1], crit: 5,
    blurb: 'A wall of slag with fists.',
  },
  spitter: {
    title: 'Ember Spitter', glyph: '♝', hp: 15, move: 3, atk: 7, def: 0, range: [2, 3], crit: 8,
    blurb: 'Lobs burning coals from the back line.',
  },
  warden: {
    title: 'Dusk Warden', glyph: '♛', hp: 50, move: 4, atk: 12, def: 3, range: [1, 2], crit: 12,
    blurb: 'The gatekeeper who fell to the dark.',
  },
};

// Difficulty scales enemy bodies only; the player's tools never change.
export const DIFFICULTIES = {
  story: { label: 'Story', enemyHp: 0.8, enemyAtk: -1 },
  normal: { label: 'Normal', enemyHp: 1, enemyAtk: 0 },
  hard: { label: 'Hard', enemyHp: 1.2, enemyAtk: 1 },
};

export const BASE_HIT = 90;
export const COUNTER_ATK_PENALTY = 2;
