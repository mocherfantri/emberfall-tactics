# 🔥 Emberfall Tactics — Wardens of the Dusk Gate

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mocherfantri/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mocherfantri/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game in the browser, built for the
[make.fun "best turn-based tactics game" bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Ash husks march on the last ember shrine of the archipelago — command five
wardens (kris blade, tombak spear, busur bow, bara mage, dukun healer) across
three battles and relight the Dusk Gate.

## How it plays

- **Grid tactics**: 11×8 maps, blue move range, red strike range, a visible
  turn-order strip, and an enemy phase driven by a greedy AI that scores every
  reachable tile (expected damage, kill bonus, a premium on your healer,
  terrain safety) — readable enough to bait, mean enough to punish.
- **Terrain matters**: bamboo groves give cover (−20% to be hit, cost 2 to
  enter), high ground grants +2 attack and +10% hit, rivers force bridge
  fights, and ember shrines heal whoever holds them.
- **Exact forecasts**: hover any foe to see damage, hit %, crit, the kill
  marker, cover/high-ground notes, and the counterattack you would eat.
  Misses explain themselves ("MISS — Bamboo grove cover −20%").
- **Five abilities** on cooldowns: Whirlwind, Piercing Line, Ember Volley,
  3×3 Ember Blast, and Mass Mend — plus a dedicated heal action and undo-move.
- **Campaign**: three escalating battles (Ember Shore, Bamboo Crossing, Gate
  of Dusk with its horned boss), wounds carried between battles, three
  difficulties, star rating against par turns.
- **Feel**: path preview, lunge/projectile/damage-number feedback, procedural
  WebAudio (dusk pad, sword, bow, ember magic), mouse + touch + full keyboard
  control (Tab, arrows/WASD, Enter, Q/H/E, Esc).

## Run it

Static files, no build step, no network requests, no libraries:

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server. Add `?seed=7` for a
deterministic battle (same hit rolls every time).

Hand-in program (writes `game/`, `screenshots/` and `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

| File | Job |
| --- | --- |
| `game/src/config.js` | Board, terrain and class tables |
| `game/src/maps.js` | The three battles |
| `game/src/state.js` | Battle state and queries |
| `game/src/pathfinding.js` | Dijkstra move ranges and paths |
| `game/src/combat.js` | Forecasts, strikes, counters, abilities |
| `game/src/ai.js` | Enemy decision scoring |
| `game/src/sprites.js` | Code-drawn unit silhouettes and terrain |
| `game/src/render.js` | Board, overlays, effects |
| `game/src/hud.js` | Turn-order strip, unit card, forecast, log |
| `game/src/input.js` | Pointer and keyboard |
| `game/src/audio.js` | Procedural WebAudio |
| `game/src/main.js` | Campaign and turn-flow controller |
| `main.ts` | make.fun hand-in (dossier via `vendor/makefun-game.ts`) |

MIT licensed. Original names, art, and sound; any resemblance to real
wardens of dusk gates is purely ember-lit.
