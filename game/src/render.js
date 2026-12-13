// Canvas rendering: terrain, move/attack overlays, unit silhouettes with HP
// bars, cursor, floating combat numbers, win/lose banners.
import { COLS, ROWS, TILE, CLASSES, MAP_ROWS } from './config.js';
import { activeUnit } from './state.js';
import { key } from './path.js';

const TERRAIN_FILL = {
  '.': '#8fae5a', F: '#5d8148', H: '#b3a06b', '~': '#3d7ea6',
  '=': '#c9b280', '#': '#7a7f87', B: '#a8bf6e',
};

// Deterministic per-tile decoration so the meadow does not look flat.
function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return (h % 1000) / 1000;
}

export function drawBoard(ctx, view) {
  const { state, moveTiles, attackTiles, mendTiles, cursor, hover, floaters, time } = view;
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      drawTerrain(ctx, MAP_ROWS[y][x], x, y, time);
    }
  }
  // Move range (blue) under attack range (red) so both read at once.
  if (moveTiles) {
    for (const t of moveTiles.values()) {
      ctx.fillStyle = 'rgba(64, 140, 255, 0.42)';
      ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160, 205, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x * TILE + 3, t.y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (attackTiles) {
    for (const k of attackTiles) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(255, 62, 48, 0.34)';
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255, 120, 100, 0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
    }
  }
  if (mendTiles) {
    for (const k of mendTiles) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(80, 230, 140, 0.4)';
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  // Grid lines last of the ground layers: the board must always read as a grid.
  ctx.strokeStyle = 'rgba(30, 40, 25, 0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, ROWS * TILE); ctx.stroke(); }
  for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(COLS * TILE, y * TILE + 0.5); ctx.stroke(); }

  const active = activeUnit(state);
  for (const unit of state.units) {
    if (!unit.dead) drawUnit(ctx, unit, unit === active, time);
  }
  if (hover && (hover.x !== cursor.x || hover.y !== cursor.y)) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(hover.x * TILE + 2, hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  // Keyboard cursor: bold corner brackets.
  ctx.strokeStyle = '#ffe14d';
  ctx.lineWidth = 4;
  const cx = cursor.x * TILE, cy = cursor.y * TILE, L = 16;
  for (const [sx, sy, dx, dy] of [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * TILE + dx * 3, cy + sy * TILE + dy * (L + 3));
    ctx.lineTo(cx + sx * TILE + dx * 3, cy + sy * TILE + dy * 3);
    ctx.lineTo(cx + sx * TILE + dx * (L + 3), cy + sy * TILE + dy * 3);
    ctx.stroke();
  }
  for (const f of floaters) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.fillStyle = f.colour;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  if (state.phase === 'won' || state.phase === 'lost') drawEndBanner(ctx, state);
}

function drawTerrain(ctx, code, x, y, time) {
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = TERRAIN_FILL[code];
  ctx.fillRect(px, py, TILE, TILE);
  const h = tileHash(x, y);
  if (code === '.' || code === 'B') {
    ctx.fillStyle = h > 0.5 ? 'rgba(255,255,220,0.16)' : 'rgba(40,70,30,0.14)';
    ctx.fillRect(px + 8 + h * 36, py + 10 + h * 30, 12, 5);
    ctx.fillRect(px + 34 - h * 18, py + 42 - h * 14, 10, 4);
  }
  if (code === 'F') {
    for (const [ox, oy, s] of [[18, 40, 1], [38, 30, 1.25], [30, 50, 0.85]]) {
      ctx.fillStyle = '#5a4028';
      ctx.fillRect(px + ox - 2, py + oy, 4, 9);
      ctx.fillStyle = '#2e5d33';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 26 * s);
      ctx.lineTo(px + ox - 13 * s, py + oy + 2);
      ctx.lineTo(px + ox + 13 * s, py + oy + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3c7a42';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 26 * s);
      ctx.lineTo(px + ox - 8 * s, py + oy - 6);
      ctx.lineTo(px + ox + 8 * s, py + oy - 6);
      ctx.closePath(); ctx.fill();
    }
  }
  if (code === 'H') {
    ctx.fillStyle = 'rgba(120,95,55,0.55)';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + 52); ctx.lineTo(px + 32, py + 16); ctx.lineTo(px + 58, py + 52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,246,220,0.8)';
    ctx.beginPath();
    ctx.moveTo(px + 24, py + 27); ctx.lineTo(px + 32, py + 16); ctx.lineTo(px + 40, py + 27);
    ctx.closePath(); ctx.fill();
  }
  if (code === '~') {
    ctx.strokeStyle = 'rgba(220,245,255,0.75)';
    ctx.lineWidth = 3;
    const wob = Math.sin(time / 500 + x + y) * 3;
    for (const oy of [20, 38]) {
      ctx.beginPath();
      ctx.moveTo(px + 8, py + oy + wob);
      ctx.quadraticCurveTo(px + 22, py + oy - 6 + wob, px + 36, py + oy + wob);
      ctx.quadraticCurveTo(px + 46, py + oy + 5 + wob, px + 56, py + oy + wob);
      ctx.stroke();
    }
  }
  if (code === '=') {
    ctx.fillStyle = 'rgba(150,125,80,0.7)';
    for (const [ox, oy] of [[12, 16], [34, 28], [18, 44], [44, 48]]) {
      ctx.beginPath(); ctx.ellipse(px + ox, py + oy, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (code === '#') {
    ctx.fillStyle = '#5c6169';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 54); ctx.lineTo(px + 22, py + 18); ctx.lineTo(px + 40, py + 12);
    ctx.lineTo(px + 54, py + 34); ctx.lineTo(px + 54, py + 54);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(px + 22, py + 18); ctx.lineTo(px + 40, py + 12); ctx.lineTo(px + 34, py + 30);
    ctx.closePath(); ctx.fill();
  }
  if (code === 'B') {
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(px + 30, py + 8, 4, 44);
    ctx.fillStyle = '#f2b33d';
    ctx.beginPath();
    ctx.moveTo(px + 34, py + 8); ctx.lineTo(px + 56, py + 15); ctx.lineTo(px + 34, py + 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#93350f';
    ctx.beginPath(); ctx.arc(px + 41, py + 15, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

// One unit: shadow, coloured body disc with class silhouette marks, team ring,
// HP bar with numbers, status pips (burning, rallied, aimed).
function drawUnit(ctx, unit, isActive, time) {
  const c = CLASSES[unit.cls];
  const cx = (unit.px + 0.5) * TILE;
  const bob = isActive ? Math.sin(time / 220) * 2.5 : 0;
  const cy = (unit.py + 0.5) * TILE + bob;
  const acted = unit.side === 'player' && state_orderPassed(unit);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 19, 6, 0, 0, Math.PI * 2); ctx.fill();

  if (isActive) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, 27 + Math.sin(time / 200) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = unit.flash > 0.4 ? '#ffffff' : c.colour;
  ctx.strokeStyle = unit.side === 'player' ? '#14406e' : '#4d0d08';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(cx, cy, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c.dark;
  ctx.beginPath(); ctx.arc(cx, cy + 8, 15, 0, Math.PI); ctx.fill(); // cloak/body shade
  drawClassMark(ctx, unit.cls, cx, cy, unit.side);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.lineWidth = 4;
  ctx.strokeText(c.glyph, cx, cy + 6);
  ctx.fillText(c.glyph, cx, cy + 6);

  // HP bar + numbers: readable at thumbnail size.
  const w = 46, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,10,10,0.78)';
  ctx.fillRect(cx - w / 2 - 1, cy - 36, w + 2, 13);
  ctx.fillStyle = frac > 0.5 ? '#57d95e' : frac > 0.25 ? '#ffb02e' : '#ff4b3e';
  ctx.fillRect(cx - w / 2, cy - 35, w * frac, 11);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, cx, cy - 25.5);

  let pip = '';
  if (unit.burning > 0) pip += '🔥';
  if (unit.bonusDamage > 0) pip += '⚑';
  if (unit.aimed || unit.nova) pip += '◎';
  if (pip) {
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(pip, cx + 22, cy - 18);
  }
  if (acted) {
    ctx.fillStyle = 'rgba(20,25,35,0.45)';
    ctx.beginPath(); ctx.arc(cx, cy, 21, 0, Math.PI * 2); ctx.fill();
  }
}

// Filled by main.js each frame: ids that already acted this round.
let passedIds = new Set();
export function setPassed(ids) { passedIds = ids; }
function state_orderPassed(unit) { return passedIds.has(unit.id); }

function drawClassMark(ctx, cls, cx, cy, side) {
  ctx.strokeStyle = side === 'player' ? '#14406e' : '#4d0d08';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 3;
  if (cls === 'knight' || cls === 'brute') { // shield / horned helm
    ctx.beginPath();
    ctx.moveTo(cx - 17, cy - 14); ctx.lineTo(cx - 17, cy + 4); ctx.lineTo(cx - 8, cy + 12); ctx.lineTo(cx - 8, cy - 14);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 12, cy - 16); ctx.lineTo(cx + 20, cy - 22); ctx.stroke();
  } else if (cls === 'archer' || cls === 'asharcher') { // bow arc
    ctx.beginPath(); ctx.arc(cx + 13, cy - 2, 13, -1.2, 1.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 17, cy - 14); ctx.lineTo(cx + 17, cy + 10); ctx.stroke();
  } else if (cls === 'mage' || cls === 'hexer') { // staff + orb
    ctx.beginPath(); ctx.moveTo(cx + 15, cy + 14); ctx.lineTo(cx + 19, cy - 14); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 19, cy - 17, 5, 0, Math.PI * 2); ctx.fill();
  } else if (cls === 'mender') { // satchel cross
    ctx.fillRect(cx + 11, cy - 3, 10, 10);
  } else if (cls === 'scout' || cls === 'raider') { // twin daggers
    ctx.beginPath(); ctx.moveTo(cx - 14, cy + 10); ctx.lineTo(cx - 20, cy - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 10); ctx.lineTo(cx + 20, cy - 4); ctx.stroke();
  }
}

function drawEndBanner(ctx, state) {
  const won = state.phase === 'won';
  ctx.fillStyle = 'rgba(12, 16, 28, 0.72)';
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = won ? '#ffd94d' : '#ff6b5e';
  ctx.fillText(won ? 'VICTORY!' : 'THE BANNER FALLS', (COLS * TILE) / 2, 240);
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const survivors = state.units.filter((u) => !u.dead && u.side === 'player').length;
  ctx.fillText(
    won
      ? `Warband broken in ${state.round} rounds — ${survivors} of 5 bannerfolk standing.`
      : `The raiders overrun the ford in round ${state.round}.`,
    (COLS * TILE) / 2, 292,
  );
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Press R or the Restart button to play again.', (COLS * TILE) / 2, 336);
}

export { key };
