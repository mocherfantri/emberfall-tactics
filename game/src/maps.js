// The three battles of the campaign. Terrain rows use the characters from
// config.js TERRAIN; spawns are [classId, x, y]. Player wardens always enter
// from the west so the eye reads the advance left-to-right.

export const WARDEN_NAMES = {
  blade: 'Sinta',
  spear: 'Bimo',
  bow: 'Larass',
  mage: 'Bara',
  healer: 'Nyi Rara',
};

export const MAPS = [
  {
    name: 'Battle 1 — Ember Shore',
    objective: 'Rout the ash husks before they reach the shrine.',
    par: 6,
    terrain: [
      '...........',
      '..f....f...',
      '....^^.....',
      '.f..^^..#..',
      '.....s.....',
      '..f.....f..',
      '....#......',
      '...........',
    ],
    players: [
      ['blade', 2, 3], ['spear', 2, 4], ['bow', 1, 2], ['mage', 1, 5], ['healer', 0, 4],
    ],
    enemies: [
      ['husk', 8, 3], ['husk', 8, 5], ['husk', 9, 6], ['stalker', 9, 2], ['spitter', 10, 4],
    ],
  },
  {
    name: 'Battle 2 — Bamboo Crossing',
    objective: 'Cross the river bridges and break the cinder brute.',
    par: 8,
    terrain: [
      '....f~.....',
      '..f..~..f..',
      '.....b..#..',
      '.^^..~.....',
      '.^^..~..f..',
      '.....b.....',
      '..f..~..^^.',
      '.....~.....',
    ],
    players: [
      ['blade', 2, 3], ['spear', 2, 4], ['bow', 1, 2], ['mage', 1, 5], ['healer', 0, 4],
    ],
    enemies: [
      ['stalker', 6, 1], ['stalker', 6, 6], ['husk', 7, 3], ['husk', 8, 5],
      ['brute', 8, 4], ['spitter', 10, 2], ['spitter', 10, 6],
    ],
  },
  {
    name: 'Battle 3 — Gate of Dusk',
    objective: 'Fell the Dusk Warden and relight the gate shrine.',
    par: 10,
    terrain: [
      '....f#.....',
      '..f..#..f..',
      '.....#.....',
      '.^^........',
      '.^^..s.....',
      '.....#..f..',
      '..f..#.....',
      '....f#.....',
    ],
    players: [
      ['blade', 2, 3], ['spear', 2, 4], ['bow', 1, 2], ['mage', 1, 5], ['healer', 0, 4],
    ],
    enemies: [
      ['stalker', 6, 3], ['husk', 7, 2], ['husk', 7, 5], ['brute', 8, 4],
      ['spitter', 10, 1], ['spitter', 10, 6], ['warden', 9, 3],
    ],
  },
];
