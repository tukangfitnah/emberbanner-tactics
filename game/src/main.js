// Emberbanner Tactics — controller: input (mouse + keyboard), turn flow,
// enemy sequencing, side panel (turn order, unit card, preview, log).
import { COLS, ROWS, TILE, CLASSES, OBJECTIVE } from './config.js';
import {
  newGame, activeUnit, advanceTurn, living, unitAt, terrainAt, pushLog, checkEnd,
} from './state.js';
import { reachableTiles, attackTilesFrom, targetsInRange, mendTargets, key, manhattan } from './path.js';
import { previewAttack, resolveAttack, resolveMend, useAbility } from './combat.js';
import { planEnemyTurn } from './ai.js';
import { drawBoard, setPassed } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const el = (id) => document.getElementById(id);

let state = newGame(seedFromUrl());
let cursor = { x: 4, y: 3 };
let hover = null;
let dashBonus = 0;
let mendArmed = false;
let busy = false;            // animating / enemy acting: input locked
let floaters = [];
let inspectId = null;        // unit shown in the card when not the active one

function seedFromUrl() {
  const s = new URLSearchParams(location.search).get('seed');
  return s ? Number(s) >>> 0 : 20261213;
}

function currentMoveTiles() {
  const u = activeUnit(state);
  if (!u || u.dead || state.phase !== 'player' || u.moved || busy) return null;
  return reachableTiles(state, u, dashBonus);
}

function currentAttackTiles() {
  const u = activeUnit(state);
  if (!u || u.dead || state.phase !== 'player' || u.acted || busy || mendArmed) return null;
  return attackTilesFrom(u, u.x, u.y);
}

function currentMendTiles() {
  const u = activeUnit(state);
  if (!u || u.dead || !mendArmed || busy) return null;
  return new Set(mendTargets(state, u).map((a) => key(a.x, a.y)));
}

// ---------- animation helpers ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function animatePath(unit, path) {
  for (const [x, y] of path.slice(1)) {
    const fromX = unit.px, fromY = unit.py;
    const steps = 7;
    for (let i = 1; i <= steps; i++) {
      unit.px = fromX + ((x - fromX) * i) / steps;
      unit.py = fromY + ((y - fromY) * i) / steps;
      await wait(22);
    }
    unit.x = x; unit.y = y;
  }
  unit.px = unit.x; unit.py = unit.y;
}

function showEvents(events) {
  for (const e of events) {
    const x = (e.unit.px + 0.5) * TILE;
    const y = e.unit.py * TILE + 6;
    if (e.type === 'hit' || e.type === 'splash') floaters.push({ text: `−${e.amount}`, x, y, colour: '#ffd94d', life: 60 });
    if (e.type === 'counter') floaters.push({ text: `counter −${e.amount}`, x, y, colour: '#ff9d5c', life: 60 });
    if (e.type === 'heal') floaters.push({ text: `+${e.amount} HP`, x, y, colour: '#6dffa8', life: 60 });
    if (e.type === 'miss') floaters.push({ text: `MISS (${e.why})`, x, y, colour: '#cfe8ff', life: 70 });
    if (e.type === 'burn') floaters.push({ text: 'BURNING!', x, y, colour: '#ff7a45', life: 60 });
  }
}

function attackSound(unit) {
  if (unit.cls === 'archer' || unit.cls === 'asharcher') sfx.bow();
  else if (unit.cls === 'mage' || unit.cls === 'hexer') sfx.ember();
  else sfx.sword();
}

// ---------- turn flow ----------
async function finishUnitTurn() {
  dashBonus = 0;
  mendArmed = false;
  inspectId = null;
  advanceTurn(state);
  refreshPanel();
  await runEnemyTurns();
  refreshPanel();
}

async function runEnemyTurns() {
  while (state.phase === 'enemy' && !checkEnd(state)) {
    busy = true;
    const unit = activeUnit(state);
    if (!unit || unit.dead) { advanceTurn(state); continue; }
    refreshPanel();
    await wait(420);
    const plan = planEnemyTurn(state, unit);
    if (plan.path.length > 1) { sfx.move(); await animatePath(unit, plan.path); }
    unit.moved = true;
    if (plan.target && !plan.target.dead) {
      attackSound(unit);
      const events = resolveAttack(state, unit, plan.target);
      showEvents(events);
      if (events.some((e) => e.type === 'miss')) sfx.miss();
      else if (plan.target.dead) sfx.fall();
      else sfx.hurt();
      await wait(560);
    } else {
      pushLog(state, `${unit.name} advances toward the banner.`);
      await wait(240);
    }
    unit.acted = true;
    advanceTurn(state);
    refreshPanel();
  }
  busy = false;
  if (state.phase === 'won') sfx.horn();
  if (state.phase === 'lost') sfx.defeat();
  const u = activeUnit(state);
  if (u && state.phase === 'player') cursor = { x: u.x, y: u.y };
}

// ---------- player actions ----------
async function playerMoveTo(tile) {
  const u = activeUnit(state);
  busy = true;
  sfx.move();
  await animatePath(u, tile.path);
  u.moved = true;
  busy = false;
  cursor = { x: u.x, y: u.y };
  refreshPanel();
}

async function playerAttack(target) {
  const u = activeUnit(state);
  busy = true;
  attackSound(u);
  const events = resolveAttack(state, u, target);
  showEvents(events);
  if (events.some((e) => e.type === 'miss')) sfx.miss();
  else if (target.dead) sfx.fall();
  u.acted = true;
  await wait(520);
  busy = false;
  await finishUnitTurn();
}

async function playerMend(ally) {
  const u = activeUnit(state);
  busy = true;
  sfx.mend();
  showEvents(resolveMend(state, u, ally));
  u.acted = true;
  await wait(460);
  busy = false;
  await finishUnitTurn();
}

function playerAbility() {
  const u = activeUnit(state);
  if (!u || u.dead || state.phase !== 'player' || busy || u.abilityUsed) return;
  const result = useAbility(state, u);
  if (!result) return;
  if (result.kind === 'dash') {
    dashBonus = 3;
    if (u.moved) { u.moved = false; } // dashing after a move grants a second move
    sfx.rally();
  } else if (result.kind === 'arm-mend') {
    mendArmed = true;
    sfx.mend();
  } else {
    sfx.rally();
  }
  refreshPanel();
}

async function playerWait() {
  const u = activeUnit(state);
  if (!u || u.dead || state.phase !== 'player' || busy) return;
  pushLog(state, `${u.name} holds position.`);
  u.acted = true;
  await finishUnitTurn();
}

function restart() {
  state = newGame(seedFromUrl());
  dashBonus = 0; mendArmed = false; busy = false; floaters = []; inspectId = null;
  const u = activeUnit(state);
  cursor = { x: u.x, y: u.y };
  pushLog(state, 'The Ashen warband crosses the ford. Hold the banner!');
  refreshPanel();
}

// ---------- tile activation (shared by mouse and keyboard) ----------
async function activateTile(x, y) {
  if (busy || state.phase !== 'player') return;
  const u = activeUnit(state);
  if (!u || u.dead) return;
  cursor = { x, y };
  const clicked = unitAt(state, x, y);

  if (mendArmed) {
    if (clicked && mendTargets(state, u).includes(clicked)) { await playerMend(clicked); return; }
    mendArmed = false;
    refreshPanel();
    return;
  }
  if (clicked && clicked.side === 'enemy' && !u.acted
      && manhattan(u.x, u.y, x, y) >= u.range[0] && manhattan(u.x, u.y, x, y) <= u.range[1]) {
    await playerAttack(clicked);
    return;
  }
  if (!u.moved) {
    const tiles = reachableTiles(state, u, dashBonus);
    const tile = tiles.get(key(x, y));
    if (tile && (x !== u.x || y !== u.y)) { await playerMoveTo(tile); return; }
  }
  if (clicked) {
    inspectId = clicked.id;
    sfx.select();
  } else {
    inspectId = null;
  }
  refreshPanel();
}

// ---------- side panel ----------
function refreshPanel() {
  const enemiesLeft = living(state, 'enemy').length;
  el('hud').innerHTML =
    `<span class="hud-title">⚑ EMBERBANNER TACTICS</span>` +
    `<span>Round <b>${state.round}</b></span>` +
    `<span>Raiders left <b>${enemiesLeft}/${state.totalEnemies}</b></span>` +
    `<span>Bannerfolk <b>${living(state, 'player').length}/5</b></span>` +
    `<span class="hud-objective">${OBJECTIVE}</span>`;

  const active = activeUnit(state);
  const orderHtml = state.order.map((id, i) => {
    const u = state.units.find((v) => v.id === id);
    if (!u) return '';
    const cls = ['order-row', u.side, i === state.turnIndex ? 'active' : '', u.dead ? 'dead' : '', i < state.turnIndex ? 'done' : ''].join(' ');
    const mark = u.dead ? '✝' : i === state.turnIndex ? '▶' : i < state.turnIndex ? '✓' : '·';
    return `<div class="${cls}"><span class="order-mark">${mark}</span>` +
      `<span class="order-chip" style="background:${CLASSES[u.cls].colour}">${CLASSES[u.cls].glyph}</span>` +
      `<span class="order-name">${u.name}</span><span class="order-hp">${u.dead ? 'fallen' : `${u.hp}/${u.maxHp} HP`}</span></div>`;
  }).join('');
  el('order').innerHTML = `<h2>TURN ORDER — round ${state.round}</h2>${orderHtml}`;

  const shown = state.units.find((u) => u.id === inspectId && !u.dead) || active;
  if (shown) {
    const c = CLASSES[shown.cls];
    const terr = terrainAt(shown.x, shown.y);
    el('card').innerHTML =
      `<h2><span class="order-chip" style="background:${c.colour}">${c.glyph}</span> ${shown.name} — ${c.title}</h2>` +
      `<div class="card-stats">HP <b>${shown.hp}/${shown.maxHp}</b> · Move <b>${shown.move}</b> · ` +
      `Range <b>${shown.range[0]}–${shown.range[1]}</b> · Damage <b>${shown.damage + shown.bonusDamage}</b> · Speed <b>${shown.speed}</b></div>` +
      `<div class="card-sub">Standing on ${terr.name}${terr.defence ? ` (+${terr.defence} defence)` : ''}${terr.cover ? `, ${terr.cover}% cover` : ''}. ${c.blurb}</div>` +
      (shown.side === 'player' ? `<div class="card-ability">${c.abilityText}</div>` : '') +
      (shown.burning ? `<div class="card-warn">Burning: −3 HP at the start of its turn.</div>` : '');
  }

  // Damage preview for the tile under the cursor/hover.
  const focus = hover || cursor;
  const target = unitAt(state, focus.x, focus.y);
  let preview = '';
  if (active && state.phase === 'player' && target && target.side === 'enemy' && !active.acted) {
    const d = manhattan(active.x, active.y, target.x, target.y);
    if (d >= active.range[0] && d <= active.range[1]) {
      const p = previewAttack(state, active, target);
      preview = `<b>${active.name} → ${target.name}:</b> ${p.damage} damage, ${p.hitChance}% to hit` +
        `${p.lethal ? ' — <b>LETHAL</b>' : ''}${p.canCounter ? `, counter ${p.counterDamage}` : ', no counter'}` +
        `${p.notes.length ? `<br><span class="card-sub">${p.notes.join(' · ')}</span>` : ''}<br>Click / Enter to attack.`;
    } else {
      preview = `${target.name} is ${d} tiles away — ${active.name}'s range is ${active.range[0]}–${active.range[1]}. Move into the red band first.`;
    }
  } else if (active && state.phase === 'player') {
    preview = active.moved
      ? `<b>${active.name}</b> moved. Attack a raider in the red band, use ${CLASSES[active.cls].ability}, or Wait (E).`
      : `<b>${active.name}'s turn.</b> Blue tiles = move, red band = attack range. Click a blue tile to move, or a raider in range to attack now.`;
  } else if (state.phase === 'enemy' && active) {
    preview = `Enemy turn: <b>${active.name}</b> is acting…`;
  } else if (state.phase === 'won') {
    preview = '<b>Victory!</b> The ford is held. Press R to play again.';
  } else if (state.phase === 'lost') {
    preview = '<b>Defeat.</b> Press R to try the battle again.';
  }
  el('preview').innerHTML = preview;

  el('log').innerHTML = state.log.slice(0, 7).map((line) => `<div>${line}</div>`).join('');

  const canAct = state.phase === 'player' && !busy && active;
  el('btn-ability').disabled = !(canAct && !active.abilityUsed);
  el('btn-ability').textContent = active && active.side === 'player'
    ? `★ ${CLASSES[active.cls].ability} (Q)` : '★ Ability (Q)';
  el('btn-wait').disabled = !canAct;
  el('btn-mute').textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
}

// ---------- input ----------
function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * COLS);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * ROWS);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

canvas.addEventListener('mousemove', (event) => {
  hover = tileFromEvent(event);
  refreshPanel();
});
canvas.addEventListener('mouseleave', () => { hover = null; refreshPanel(); });
canvas.addEventListener('click', (event) => {
  const t = tileFromEvent(event);
  if (t) activateTile(t.x, t.y);
});

document.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  const moves = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (moves[k]) {
    cursor.x = Math.max(0, Math.min(COLS - 1, cursor.x + moves[k][0]));
    cursor.y = Math.max(0, Math.min(ROWS - 1, cursor.y + moves[k][1]));
    hover = null;
    event.preventDefault();
    refreshPanel();
  } else if (k === 'enter' || k === ' ') {
    event.preventDefault();
    activateTile(cursor.x, cursor.y);
  } else if (k === 'escape') {
    mendArmed = false;
    inspectId = null;
    refreshPanel();
  } else if (k === 'tab') {
    event.preventDefault();
    // Jump the cursor to the next bannerfolk unit in the turn order.
    const players = state.order
      .map((id) => state.units.find((u) => u.id === id))
      .filter((u) => u && !u.dead && u.side === 'player');
    if (players.length) {
      const idx = players.findIndex((u) => u.x === cursor.x && u.y === cursor.y);
      const next = players[(idx + 1) % players.length];
      cursor = { x: next.x, y: next.y };
      inspectId = next.id;
      refreshPanel();
    }
  } else if (k === 'q') {
    playerAbility();
  } else if (k === 'e') {
    playerWait();
  } else if (k === 'r') {
    restart();
  } else if (k === 'm') {
    setMuted(!isMuted());
    refreshPanel();
  }
});

el('btn-ability').addEventListener('click', playerAbility);
el('btn-wait').addEventListener('click', playerWait);
el('btn-restart').addEventListener('click', restart);
el('btn-mute').addEventListener('click', () => { setMuted(!isMuted()); refreshPanel(); });

// ---------- render loop ----------
function frame(time) {
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - 0.04);
  floaters = floaters.filter((f) => (f.life -= 1) > 0);
  for (const f of floaters) f.y -= 0.55;
  const passed = new Set(state.order.slice(0, state.turnIndex));
  setPassed(passed);
  drawBoard(ctx, {
    state,
    moveTiles: currentMoveTiles(),
    attackTiles: currentAttackTiles(),
    mendTiles: currentMendTiles(),
    cursor, hover, floaters, time,
  });
  requestAnimationFrame(frame);
}

// ---------- boot (and screenshot staging via ?shot=) ----------
pushLog(state, 'The Ashen warband crosses the ford. Hold the banner!');
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  const staged = applyShot(state, shot);
  if (staged) {
    state = staged.state;
    cursor = staged.cursor;
    hover = staged.hover || null;
    inspectId = staged.inspectId || null;
    if (staged.floaters) floaters = staged.floaters;
  }
}
const first = activeUnit(state);
if (!shot && first) cursor = { x: first.x, y: first.y };
refreshPanel();
requestAnimationFrame(frame);
if (state.phase === 'enemy' && !shot) runEnemyTurns().then(refreshPanel);
