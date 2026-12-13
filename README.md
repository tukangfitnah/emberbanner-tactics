# Emberbanner Tactics

![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![make.fun rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tukangfitnah/emberbanner-tactics/rank.svg)
![make.fun reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tukangfitnah/emberbanner-tactics/reward.svg)

An original turn-based tactics game for the browser, built for the
[make.fun "best turn-based tactics game" bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

The Ashen warband is crossing the river at the two fords. You command five
bannerfolk — Banner Knight, Longbow, Ember Mage, Field Mender and Swift Scout —
against seven raiders (Ash Brutes, Ash Raiders, Ash Archers and a Cinder Hexer)
on a 12×9 grid. Defeat the whole warband before they break the banner.

## How it plays

- **Turn order by speed.** Every unit, yours and theirs, acts in one visible
  initiative list, fastest first. The panel always shows who is acting, who is
  done, and who has fallen.
- **Move, then strike (or strike first).** Blue tiles are the movement range
  (terrain costs included), the red band is the attack range. Hovering a raider
  previews damage, hit chance, lethality and the counterattack before you commit.
- **Terrain changes the plan.** Pinewood gives +2 defence and a 20% miss chance
  (misses say why), hills give +1 defence and ranged units +2 damage, the river
  is impassable except at the two fords, and crags block movement outright.
- **One ability per hero per round.** Rally (+3 damage to adjacent allies),
  Aimed Shot (+4, never misses), Ember Nova (splash damage), Mend (heal 12 and
  douse curses), Dash (+3 movement; the Swift Scout always ignores pinewood
  and hill movement cost, not only while dashing). The Hexer's curse burns
  for 3 a turn.
- **An enemy that thinks.** Raiders score every reachable tile by expected
  damage, kills, soft targets (they hunt your Mender), counterattack risk and
  cover, then advance on the banner when nothing is in reach.
- **Complete battle.** Objective and raiders-remaining always on screen, combat
  log, floating damage numbers, procedural WebAudio sounds (no audio files),
  victory and defeat screens, instant restart.

## Controls

Mouse for everything. Keyboard: WASD/arrows move the cursor, Enter/Space
selects, Tab jumps to the next hero, Q ability, E wait/end turn, Esc cancels,
R restarts, M mutes.

## Running it

Static files, no build step, no network: serve `game/` with any static HTTP
server and open `game/index.html` in desktop Chrome. The hand-in program is
`main.ts` (Node 22): `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to `out/` and writes `out/dossier.json`.

Source layout: `game/src/config.js` (terrain, classes, map), `state.js`
(units, turn order), `path.js` (movement/attack ranges), `combat.js` (damage
preview, counterattacks, abilities), `ai.js` (enemy planning), `render.js`
(canvas board), `audio.js` (procedural sound), `main.js` (input and turn flow).

MIT licensed. All names, art, sounds and numbers are original to this game.
