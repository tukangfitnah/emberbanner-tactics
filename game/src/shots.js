// Screenshot staging (?shot=start|select|mid|victory): puts the real game
// into a representative mid-battle state so the maker's screenshots show the
// grid, ranges, turn order and objective exactly as a player sees them.
// Not used in normal play.
import { pushLog } from './state.js';

function byName(state, name) {
  return state.units.find((u) => u.name === name);
}

function place(state, name, x, y, hp = null) {
  const u = byName(state, name);
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp !== null) u.hp = hp;
  return u;
}

function makeActive(state, name) {
  const u = byName(state, name);
  state.order = state.units.filter((v) => !v.dead).map((v) => v.id);
  // Keep initiative order, but rotate so the staged unit is acting now and
  // everyone before it in speed order shows as already acted.
  state.order.sort((a, b) => {
    const ua = state.units.find((v) => v.id === a);
    const ub = state.units.find((v) => v.id === b);
    return ub.speed - ua.speed;
  });
  state.turnIndex = state.order.indexOf(u.id);
  state.phase = 'player';
  return u;
}

export function applyShot(state, shot) {
  if (shot === 'start') {
    // Opening position, Swift Scout (fastest) to move: blue move tiles and
    // the red attack band both on screen, full turn order, 7 raiders.
    const scout = makeActive(state, 'Pell');
    return { state, cursor: { x: scout.x, y: scout.y }, inspectId: scout.id };
  }
  if (shot === 'select') {
    // Round 2 at the ford: knight selected beside a raider, damage preview
    // showing, archer on the hill, mage's nova armed.
    state.round = 2;
    place(state, 'Ser Brann', 6, 4, 24);
    place(state, 'Raider Vex', 7, 4, 13);
    place(state, 'Pell', 5, 3, 22);
    place(state, 'Wren', 5, 1, 20);
    place(state, 'Ilse', 4, 6, 18);
    place(state, 'Tomas', 4, 4, 20);
    place(state, 'Ghor the Ashen', 9, 4, 26);
    place(state, 'Raider Sarn', 8, 6, 16);
    const knight = makeActive(state, 'Ser Brann');
    knight.bonusDamage = 0;
    byName(state, 'Ilse').nova = true;
    state.log = [];
    pushLog(state, 'Wren shoots Raider Vex for 8 (high ground +2).');
    pushLog(state, 'Pell hits Raider Vex for 7.');
    pushLog(state, '— Round 2 —');
    return {
      state,
      cursor: { x: 7, y: 4 },
      hover: { x: 7, y: 4 },
      inspectId: knight.id,
    };
  }
  if (shot === 'mid') {
    // Round 4: two raiders down, bannerfolk hurt, mender about to act,
    // burning knight, cursed hexer closing in.
    state.round = 4;
    state.kills = 2;
    place(state, 'Ser Brann', 7, 4, 14);
    place(state, 'Wren', 5, 1, 12);
    place(state, 'Ilse', 6, 6, 9);
    place(state, 'Tomas', 6, 4, 16);
    place(state, 'Pell', 8, 3, 8);
    place(state, 'Ghor the Ashen', 9, 4, 19);
    place(state, 'Hexer Morv', 9, 5, 11);
    place(state, 'Brute Karg', 10, 4, 21);
    place(state, 'Ash Archer', 10, 1, 14);
    const deadRaider = byName(state, 'Raider Vex');
    deadRaider.dead = true; deadRaider.hp = 0;
    const deadRaider2 = byName(state, 'Raider Sarn');
    deadRaider2.dead = true; deadRaider2.hp = 0;
    // Second Ash Archer is the duplicate name: wound the far one instead.
    const archers = state.units.filter((u) => u.name === 'Ash Archer');
    archers[1].x = 10; archers[1].y = 7; archers[1].px = 10; archers[1].py = 7; archers[1].hp = 6;
    byName(state, 'Ser Brann').burning = 1;
    const mender = makeActive(state, 'Tomas');
    state.log = [];
    pushLog(state, 'Hexer Morv hits Ser Brann for 8. Ser Brann is cursed and burning.');
    pushLog(state, 'Ilse hits Ghor the Ashen for 9. Ember Nova splashes Hexer Morv for 4.');
    pushLog(state, 'Raider Sarn falls to Wren.');
    pushLog(state, '— Round 4 —');
    return {
      state,
      cursor: { x: mender.x, y: mender.y },
      inspectId: mender.id,
      floaters: [{ text: '−9', x: 9.5 * 64, y: 4 * 64 + 6, colour: '#ffd94d', life: 9999 }],
    };
  }
  if (shot === 'victory') {
    state.round = 6;
    state.kills = state.totalEnemies;
    for (const u of state.units) {
      if (u.side === 'enemy') { u.dead = true; u.hp = 0; }
    }
    place(state, 'Ser Brann', 8, 4, 11);
    place(state, 'Pell', 9, 3, 8);
    place(state, 'Wren', 6, 1, 12);
    place(state, 'Ilse', 7, 6, 9);
    place(state, 'Tomas', 7, 4, 16);
    state.phase = 'won';
    state.log = [];
    pushLog(state, 'Brute Karg falls to Ser Brann.');
    pushLog(state, 'The Ashen warband is broken. The banner still flies!');
    return { state, cursor: { x: 8, y: 4 } };
  }
  return null;
}
