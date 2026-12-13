// Emberbanner Tactics — static data: terrain, unit classes, the Ashen Ford map.
// Everything original: names, numbers and layout were invented for this game.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;

// Terrain codes used by the map rows below.
//   .  meadow      plain ground
//   F  pinewood    +2 defence, attackers lose 20% hit chance, costs 2 to enter
//   H  hill        +1 defence, +2 damage for ranged attacks made from it, costs 2 to enter
//   ~  river       impassable
//   =  ford        shallow crossing, plain ground
//   #  crag        impassable rock
//   B  banner post the Emberbanner camp tile (plain ground, decorative)
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, defence: 0, cover: 0, passable: true },
  F: { name: 'Pinewood', cost: 2, defence: 2, cover: 20, passable: true },
  H: { name: 'Hill', cost: 2, defence: 1, cover: 0, passable: true, highGround: true },
  '~': { name: 'River', cost: 99, defence: 0, cover: 0, passable: false },
  '=': { name: 'Ford', cost: 1, defence: 0, cover: 0, passable: true },
  '#': { name: 'Crag', cost: 99, defence: 0, cover: 0, passable: false },
  B: { name: 'Banner post', cost: 1, defence: 0, cover: 0, passable: true },
};

export const MAP_ROWS = [
  '....F..~..F.',
  '.F...H.~.F..',
  '....#..~....',
  '..F....=..H.',
  'B......=....',
  '..H....~..F.',
  '....F..~.#..',
  '.F.....~....',
  '....H..~..F.',
];

// Unit classes. range is [min, max] in Manhattan tiles. speed sets turn order.
export const CLASSES = {
  knight: {
    title: 'Banner Knight', glyph: 'K', hp: 38, move: 4, range: [1, 1], damage: 11,
    speed: 5, colour: '#f2b33d', dark: '#8a5a12',
    ability: 'Rally', abilityText: 'Rally: adjacent allies deal +3 damage this round.',
    blurb: 'Armoured front line. Holds the ford.',
  },
  archer: {
    title: 'Longbow', glyph: 'A', hp: 24, move: 3, range: [2, 3], damage: 9,
    speed: 7, colour: '#7ec850', dark: '#3d6b24',
    ability: 'Aimed Shot', abilityText: 'Aimed Shot: next attack +4 damage and never misses.',
    blurb: 'Shoots over the river from the hills.',
  },
  mage: {
    title: 'Ember Mage', glyph: 'M', hp: 22, move: 3, range: [1, 2], damage: 10,
    speed: 6, colour: '#ff7a45', dark: '#93350f',
    ability: 'Ember Nova', abilityText: 'Ember Nova: attack also splashes 4 damage to enemies beside the target.',
    blurb: 'Burns clustered raiders.',
  },
  mender: {
    title: 'Field Mender', glyph: '✚', hp: 24, move: 4, range: [1, 2], damage: 4,
    speed: 8, colour: '#f6f0e0', dark: '#9a8a5f',
    ability: 'Mend', abilityText: 'Mend: heal an ally in range for 12 HP instead of attacking.',
    blurb: 'Keeps the banner standing.',
  },
  scout: {
    title: 'Swift Scout', glyph: 'S', hp: 26, move: 6, range: [1, 1], damage: 8,
    speed: 10, colour: '#4fc3d9', dark: '#1f6b7d',
    ability: 'Dash', abilityText: 'Dash: +3 movement this turn. Ignores pinewood cost.',
    blurb: 'First to move, first to flank.',
  },
  brute: {
    title: 'Ash Brute', glyph: 'B', hp: 26, move: 3, range: [1, 1], damage: 8,
    speed: 4, colour: '#c0392b', dark: '#6e1a12',
    ability: '—', abilityText: '', blurb: 'A wall of ash and iron.',
  },
  raider: {
    title: 'Ash Raider', glyph: 'R', hp: 16, move: 5, range: [1, 1], damage: 6,
    speed: 9, colour: '#e0563a', dark: '#7d2a18',
    ability: '—', abilityText: '', blurb: 'Fast, and hits the soft targets.',
  },
  asharcher: {
    title: 'Ash Archer', glyph: 'a', hp: 14, move: 3, range: [2, 3], damage: 6,
    speed: 7, colour: '#a93226', dark: '#5e1a12',
    ability: '—', abilityText: '', blurb: 'Picks at you from the far bank.',
  },
  hexer: {
    title: 'Cinder Hexer', glyph: 'H', hp: 14, move: 3, range: [1, 2], damage: 6,
    speed: 6, colour: '#8e44ad', dark: '#4d2266',
    ability: '—', abilityText: '', blurb: 'Curses leave burning wounds.',
  },
};

// Starting forces: [class, name, x, y]
export const PLAYER_START = [
  ['knight', 'Ser Brann', 3, 4],
  ['archer', 'Wren', 2, 2],
  ['mage', 'Ilse', 2, 6],
  ['mender', 'Tomas', 1, 4],
  ['scout', 'Pell', 4, 3],
];

export const ENEMY_START = [
  ['brute', 'Ghor the Ashen', 9, 4],
  ['raider', 'Raider Vex', 8, 2],
  ['raider', 'Raider Sarn', 8, 6],
  ['asharcher', 'Ash Archer', 10, 1],
  ['asharcher', 'Ash Archer', 10, 7],
  ['hexer', 'Hexer Morv', 10, 4],
  ['brute', 'Brute Karg', 11, 4],
];

export const OBJECTIVE = 'Defeat the Ashen warband — all 7 raiders — before they break the banner.';
