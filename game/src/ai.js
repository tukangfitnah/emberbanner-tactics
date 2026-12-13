// Enemy AI: each raider scores every tile it can reach by the best attack it
// could make from there (kills first, then damage, then soft targets, then
// cover), and advances on the banner when nothing is in reach.
import { reachableTiles, manhattan, key } from './path.js';
import { previewAttack } from './combat.js';
import { terrainAt, living } from './state.js';

// Plan one enemy turn: { path, target|null } — move along path, then attack.
export function planEnemyTurn(state, unit) {
  const tiles = reachableTiles(state, unit);
  const players = living(state, 'player');
  let best = null;

  for (const tile of tiles.values()) {
    for (const target of players) {
      const d = manhattan(tile.x, tile.y, target.x, target.y);
      if (d < unit.range[0] || d > unit.range[1]) continue;
      const p = previewAttack(state, unit, target, tile.x, tile.y);
      let score = p.damage * (p.hitChance / 100);
      if (p.lethal) score += 40;                       // finish a unit off
      if (target.cls === 'mender') score += 6;         // hunt the healer
      if (target.cls === 'mage' || target.cls === 'archer') score += 3;
      score -= p.counterDamage * 0.7;                  // respect counterattacks
      score += (terrainAt(tile.x, tile.y)?.defence || 0) * 1.5; // prefer cover
      score -= tile.cost * 0.1;
      if (!best || score > best.score) best = { score, path: tile.path, target };
    }
  }
  if (best) return { path: best.path, target: best.target };

  // Nothing in reach: close on the nearest player, preferring covered tiles.
  let advance = null;
  for (const tile of tiles.values()) {
    const nearest = Math.min(...players.map((p) => manhattan(tile.x, tile.y, p.x, p.y)));
    const score = -nearest * 10 + (terrainAt(tile.x, tile.y)?.defence || 0) * 2 - tile.cost * 0.1;
    if (!advance || score > advance.score) advance = { score, path: tile.path };
  }
  return { path: advance ? advance.path : [[unit.x, unit.y]], target: null };
}

export { key };
