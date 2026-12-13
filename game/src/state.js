// Game state: units, turn order, round flow. Pure logic, no drawing.
import { CLASSES, MAP_ROWS, PLAYER_START, ENEMY_START, TERRAIN, COLS, ROWS } from './config.js';

let nextId = 1;

export function makeUnit(cls, name, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y,
    hp: c.hp, maxHp: c.hp, move: c.move, range: [...c.range],
    damage: c.damage, speed: c.speed,
    moved: false, acted: false, abilityUsed: false,
    bonusDamage: 0, aimed: false, nova: false, burning: 0,
    px: x, py: y, // pixel-space position for animation (in tiles)
    flash: 0, dead: false,
  };
}

export function newGame(seed = 12345) {
  nextId = 1;
  const units = [
    ...PLAYER_START.map(([cls, name, x, y]) => makeUnit(cls, name, 'player', x, y)),
    ...ENEMY_START.map(([cls, name, x, y]) => makeUnit(cls, name, 'enemy', x, y)),
  ];
  const state = {
    units,
    round: 1,
    order: [],        // unit ids in initiative order for this round
    turnIndex: 0,
    phase: 'player',  // 'player' | 'enemy' | 'won' | 'lost'
    log: [],
    rngState: seed >>> 0,
    kills: 0,
    totalEnemies: ENEMY_START.length,
  };
  startRound(state);
  return state;
}

// Small deterministic RNG so a battle can be replayed from its seed.
export function rand(state) {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 4294967296;
}

export function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return MAP_ROWS[y][x];
}

export function terrainAt(x, y) {
  const t = tileAt(x, y);
  return t ? TERRAIN[t] : null;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
}

export function living(state, side) {
  return state.units.filter((u) => !u.dead && u.side === side);
}

export function activeUnit(state) {
  const id = state.order[state.turnIndex];
  return state.units.find((u) => u.id === id) || null;
}

// Initiative: fastest first; the player's unit wins ties.
export function startRound(state) {
  state.order = state.units
    .filter((u) => !u.dead)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1))
    .map((u) => u.id);
  state.turnIndex = 0;
  for (const u of state.units) {
    u.moved = false; u.acted = false; u.abilityUsed = false;
    u.bonusDamage = 0; u.aimed = false; u.nova = false;
  }
  beginTurn(state);
}

export function beginTurn(state) {
  const u = activeUnit(state);
  if (!u) return;
  state.phase = u.side;
  if (u.burning > 0) {
    u.hp -= 3;
    u.burning -= 1;
    pushLog(state, `${u.name} burns for 3 (cinder curse).`);
    if (u.hp <= 0) killUnit(state, u, 'the cinder curse');
  }
}

export function pushLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 30) state.log.pop();
}

export function killUnit(state, u, cause) {
  u.hp = 0;
  u.dead = true;
  pushLog(state, `${u.name} falls to ${cause}.`);
  if (u.side === 'enemy') state.kills += 1;
  checkEnd(state);
}

export function checkEnd(state) {
  if (state.phase === 'won' || state.phase === 'lost') return true;
  if (living(state, 'enemy').length === 0) { state.phase = 'won'; return true; }
  if (living(state, 'player').length === 0) { state.phase = 'lost'; return true; }
  return false;
}

// Advance to the next living unit in the order; wrap into a new round.
export function advanceTurn(state) {
  if (checkEnd(state)) return;
  do {
    state.turnIndex += 1;
    if (state.turnIndex >= state.order.length) {
      state.round += 1;
      startRound(state);
      pushLog(state, `— Round ${state.round} —`);
      // The first unit of the new round may have died to its burning curse
      // in beginTurn: never hand the turn to a dead unit, keep advancing
      // (checkEnd inside killUnit already set won/lost if a side wiped).
      if (activeUnit(state)?.dead && !checkEnd(state)) advanceTurn(state);
      return;
    }
  } while (activeUnit(state)?.dead);
  beginTurn(state);
  // A burning unit may have died at the start of its turn: keep advancing.
  if (activeUnit(state)?.dead && !checkEnd(state)) advanceTurn(state);
}
