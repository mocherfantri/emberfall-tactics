// Emberfall Tactics — game flow controller. Owns the campaign, the current
// battle, selection/mode state, animation timing, and every screen change.
// Rules live in combat.js / ai.js / pathfinding.js; this file conducts them.

import { DIFFICULTIES, TILE } from './config.js';
import { abilityTargets, exchange, forecast, healAlly, shrineHeal, useAbility } from './combat.js';
import { planEnemyMove } from './ai.js';
import { initAudio, sfx, toggleMute } from './audio.js';
import { hideOverlay, initHud, showBanner, showOverlay, updateHud } from './hud.js';
import { initInput } from './input.js';
import { attackTilesFrom, pathTo, reachableTiles, targetsInRange, tileKey } from './pathfinding.js';
import { drawBoard } from './render.js';
import { seedFromUrl, makeRng } from './rng.js';
import { drawUnitFigure } from './sprites.js';
import { battleOutcome, createBattle, livingUnits, manhattan, pushLog, unitAt } from './state.js';
import { MAPS } from './maps.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const campaign = {
  difficulty: DIFFICULTIES.normal,
  difficultyId: 'normal',
  mapIndex: 0,
  carryHp: null,
  totalTurns: 0,
  started: false,
};

let state = null;
const view = {
  selected: null, inspect: null, activeUnit: null, mode: null,
  moveTiles: null, reachable: null, targetTiles: null, threatTiles: null,
  path: null, blastPreview: null, hover: null, cursor: null,
  busy: false, shake: 0,
};
const effects = { floaters: [], projectiles: [], rings: [], ghosts: [] };
let undoSnapshot = null;
let startTime = performance.now();

// --- small async helpers ----------------------------------------------------
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const tweens = [];
function tween(duration, onUpdate) {
  return new Promise((resolve) => {
    tweens.push({ t: 0, duration, onUpdate, resolve });
  });
}

function floater(x, y, text, color, big = false) {
  effects.floaters.push({ x, y, text, color, big, t: 0, life: 1.15 });
}
function ring(x, y, color, big = false) {
  effects.rings.push({ x, y, color, big, t: 0, dur: 0.55 });
}

// --- selection and modes ----------------------------------------------------
function clearSelection() {
  view.selected = null;
  view.mode = null;
  view.moveTiles = null;
  view.reachable = null;
  view.targetTiles = null;
  view.path = null;
  view.blastPreview = null;
  undoSnapshot = null;
}

function refreshTargets() {
  const u = view.selected;
  if (!u) return;
  if (view.mode === 'ability') {
    view.targetTiles = abilityTargets(state, u);
    view.moveTiles = null;
  } else if (view.mode === 'heal') {
    view.targetTiles = livingUnits(state, 'player')
      .filter((a) => a !== u && manhattan(u, a) >= u.healRange[0] && manhattan(u, a) <= u.healRange[1])
      .map((a) => ({ x: a.x, y: a.y }));
    view.moveTiles = null;
  } else {
    view.mode = 'move';
    view.reachable = u.moved ? null : reachableTiles(state, u);
    view.moveTiles = view.reachable
      ? [...view.reachable.values()].filter((t) => !(t.x === u.x && t.y === u.y))
      : null;
    view.targetTiles = targetsInRange(state, u).map((e) => ({ x: e.x, y: e.y }));
  }
}

function selectUnit(unit) {
  view.selected = unit;
  view.inspect = null;
  view.threatTiles = null;
  view.cursor = { x: unit.x, y: unit.y };
  undoSnapshot = null;
  refreshTargets();
  sfx.select();
  refreshHud();
}

function inspectUnit(unit) {
  view.inspect = unit;
  if (unit.team === 'enemy') {
    // Threat = every tile this foe could strike after moving.
    const reach = reachableTiles(state, unit);
    const seen = new Set();
    view.threatTiles = [];
    for (const node of reach.values()) {
      for (const t of attackTilesFrom(node.x, node.y, unit.range)) {
        const key = tileKey(t.x, t.y);
        if (!seen.has(key)) {
          seen.add(key);
          view.threatTiles.push(t);
        }
      }
    }
  } else {
    view.threatTiles = null;
  }
  refreshHud();
}

function availableActions() {
  const u = view.selected;
  const ready = state && state.phase === 'player' && !view.busy && u && !u.acted;
  return {
    attack: !!(ready && targetsInRange(state, u).length > 0),
    ability: !!(ready && u.ability && u.cooldown === 0),
    heal: !!(ready && u.heal > 0),
    wait: !!ready,
    undo: !!(ready && undoSnapshot),
  };
}

function currentForecast() {
  const u = view.selected;
  if (!u || !view.hover || state.phase !== 'player') return null;
  const target = unitAt(state, view.hover.x, view.hover.y);
  if (!target || target.team !== 'enemy') return null;
  if (view.mode === 'ability' && u.ability === 'volley') {
    const f = forecast(state, u, target, 3);
    return { attacker: u, defender: target, f, counterF: null, label: '✦ EMBER VOLLEY' };
  }
  if (view.mode !== 'move') return null;
  const d = manhattan(u, target);
  if (d < u.range[0] || d > u.range[1]) return null;
  const f = forecast(state, u, target);
  const counterF = !f.kills && d >= target.range[0] && d <= target.range[1]
    ? forecast(state, target, u, 0, true) : null;
  return { attacker: u, defender: target, f, counterF };
}

function refreshHud() {
  if (!state) return;
  updateHud(state, view, currentForecast(), availableActions());
}

// --- animation of resolved events -------------------------------------------
async function animateStrike(event) {
  const { attacker, defender } = event;
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  attacker.lungeDir = [dx, dy];
  attacker.lunge = 0.28;
  const ranged = manhattan(attacker, defender) > 1;
  if (attacker.classId === 'bow' || attacker.classId === 'spitter') sfx.bow();
  else if (attacker.classId === 'mage' || attacker.classId === 'warden') sfx.magic();
  else sfx.sword();
  if (ranged) {
    effects.projectiles.push({
      x0: attacker.x, y0: attacker.y, x1: defender.x, y1: defender.y,
      t: 0, dur: 0.34, color: attacker.team === 'player' ? '#ffd166' : '#c9b8ff',
      kind: attacker.classId === 'mage' ? 'magic' : 'arrow',
    });
    await sleep(340);
  } else {
    await sleep(170);
  }
  if (!event.hit) {
    floater(defender.x, defender.y, event.missReason, '#d9cdea');
    sfx.miss();
  } else {
    floater(defender.x, defender.y,
      event.crit ? `${event.damage} CRIT!` : `−${event.damage}`,
      event.crit ? '#ff6b5e' : '#ffd166', event.crit);
    ring(defender.x, defender.y, event.crit ? '#ff6b5e' : '#ffb347');
    if (event.crit) { sfx.crit(); view.shake = 0.7; } else sfx.hit();
  }
  if (event.killed) {
    effects.ghosts.push({ unit: defender, t: 0 });
    floater(defender.x, defender.y, '☠ FELLED', '#ff8c42', true);
    sfx.death();
    view.shake = Math.max(view.shake, 0.5);
  }
  refreshHud();
  await sleep(300);
}

async function animateEvents(events) {
  for (const event of events) {
    if (event.kind === 'strike') await animateStrike(event);
    else if (event.kind === 'heal') {
      floater(event.ally.x, event.ally.y, `+${event.amount} HP`, '#8be28b');
      ring(event.ally.x, event.ally.y, '#8be28b');
      sfx.heal();
      refreshHud();
      await sleep(280);
    }
  }
}

async function moveAlongPath(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const from = { x: unit.rx, y: unit.ry };
    const to = path[i];
    sfx.moveStep();
    await tween(0.15, (t) => {
      unit.rx = from.x + (to.x - from.x) * t;
      unit.ry = from.y + (to.y - from.y) * t;
    });
    unit.x = to.x;
    unit.y = to.y;
    unit.rx = to.x;
    unit.ry = to.y;
  }
}

// --- player actions -----------------------------------------------------------
async function finishUnitTurn(unit) {
  unit.acted = true;
  clearSelection();
  refreshHud();
  if (await checkOutcome()) return;
  const next = livingUnits(state, 'player').find((u) => !u.acted);
  if (next) {
    selectUnit(next);
  } else if (state.phase === 'player') {
    await sleep(550);
    if (state.phase === 'player' && !view.busy) endPlayerTurn();
  }
}

async function playerMove(unit, x, y) {
  const path = pathTo(view.reachable, x, y);
  if (!path || path.length < 2) return;
  view.busy = true;
  undoSnapshot = { unit, x: unit.x, y: unit.y };
  view.path = null;
  view.moveTiles = null;
  view.targetTiles = null;
  refreshHud();
  await moveAlongPath(unit, path);
  unit.moved = true;
  view.busy = false;
  refreshTargets();
  refreshHud();
}

async function playerAttack(unit, target) {
  view.busy = true;
  view.targetTiles = null;
  view.moveTiles = null;
  refreshHud();
  const events = exchange(state, unit, target);
  await animateEvents(events);
  view.busy = false;
  await finishUnitTurn(unit);
}

async function playerAbility(unit, tile) {
  view.busy = true;
  view.targetTiles = null;
  view.blastPreview = null;
  refreshHud();
  if (unit.ability === 'blast') {
    ring(tile.x, tile.y, '#ff8c42', true);
    view.shake = 0.8;
    sfx.magic();
    await sleep(260);
  }
  const events = useAbility(state, unit, tile);
  if (events.length === 0) pushLog(state, `${unit.abilityName} finds no target.`);
  await animateEvents(events);
  view.busy = false;
  await finishUnitTurn(unit);
}

async function playerHeal(unit, ally) {
  view.busy = true;
  view.targetTiles = null;
  refreshHud();
  await animateEvents([healAlly(state, unit, ally)]);
  view.busy = false;
  await finishUnitTurn(unit);
}

function onTile(x, y) {
  initAudio();
  if (!state || view.busy || state.phase !== 'player' || campaign.started === false) return;
  view.cursor = { x, y };
  const clicked = unitAt(state, x, y);
  const u = view.selected;

  if (u && view.mode === 'ability') {
    if (view.targetTiles?.some((t) => t.x === x && t.y === y)) {
      playerAbility(u, { x, y });
    } else {
      view.mode = 'move';
      refreshTargets();
      sfx.cancel();
      refreshHud();
    }
    return;
  }
  if (u && view.mode === 'heal') {
    if (clicked && clicked.team === 'player' && clicked !== u
      && view.targetTiles?.some((t) => t.x === x && t.y === y)) {
      playerHeal(u, clicked);
    } else {
      view.mode = 'move';
      refreshTargets();
      sfx.cancel();
      refreshHud();
    }
    return;
  }
  if (clicked && clicked.team === 'enemy' && u && !u.acted) {
    const d = manhattan(u, clicked);
    if (d >= u.range[0] && d <= u.range[1]) {
      playerAttack(u, clicked);
      return;
    }
  }
  if (clicked && clicked.team === 'player' && !clicked.acted) {
    selectUnit(clicked);
    return;
  }
  if (u && !u.moved && view.reachable?.has(tileKey(x, y)) && !(x === u.x && y === u.y)) {
    playerMove(u, x, y);
    return;
  }
  if (clicked) {
    clearSelection();
    inspectUnit(clicked);
    return;
  }
  clearSelection();
  view.inspect = null;
  view.threatTiles = null;
  refreshHud();
}

function onHover(tile) {
  view.hover = tile;
  const u = view.selected;
  view.path = null;
  view.blastPreview = null;
  if (u && tile && state?.phase === 'player' && !view.busy) {
    if (view.mode === 'move' && !u.moved && view.reachable?.has(tileKey(tile.x, tile.y))) {
      view.path = pathTo(view.reachable, tile.x, tile.y);
    }
    if (view.mode === 'ability' && u.ability === 'blast'
      && view.targetTiles?.some((t) => t.x === tile.x && t.y === tile.y)) {
      view.blastPreview = tile;
    }
  }
  refreshHud();
}

function onAction(action) {
  initAudio();
  const u = view.selected;
  if (!u || view.busy || state.phase !== 'player') return;
  if (action === 'wait') {
    pushLog(state, `${u.name} holds position.`);
    sfx.confirm();
    finishUnitTurn(u);
  } else if (action === 'undo' && undoSnapshot) {
    u.x = undoSnapshot.x;
    u.y = undoSnapshot.y;
    u.rx = u.x;
    u.ry = u.y;
    u.moved = false;
    undoSnapshot = null;
    view.mode = 'move';
    refreshTargets();
    sfx.cancel();
    refreshHud();
  } else if (action === 'ability' && u.ability && u.cooldown === 0) {
    view.mode = view.mode === 'ability' ? 'move' : 'ability';
    refreshTargets();
    sfx.select();
    refreshHud();
  } else if (action === 'heal' && u.heal > 0) {
    view.mode = view.mode === 'heal' ? 'move' : 'heal';
    refreshTargets();
    sfx.select();
    refreshHud();
  } else if (action === 'attack') {
    view.mode = 'move';
    refreshTargets();
    sfx.select();
    refreshHud();
  }
}

// --- enemy phase --------------------------------------------------------------
async function endPlayerTurn() {
  if (state.phase !== 'player' || view.busy) return;
  clearSelection();
  view.inspect = null;
  view.threatTiles = null;
  state.phase = 'enemy';
  for (const u of livingUnits(state, 'player')) u.acted = true;
  showBanner('🌑 ENEMY TURN', 'The ash moves…', true);
  sfx.enemyTurn();
  refreshHud();
  await sleep(750);
  for (const enemy of livingUnits(state, 'enemy')) {
    if (state.phase !== 'enemy') return;
    view.activeUnit = enemy;
    refreshHud();
    const plan = planEnemyMove(state, enemy);
    if (plan.path && plan.path.length > 1) {
      view.busy = true;
      await moveAlongPath(enemy, plan.path);
      view.busy = false;
    }
    if (plan.target && plan.target.alive) {
      const d = manhattan(enemy, plan.target);
      if (d >= enemy.range[0] && d <= enemy.range[1]) {
        view.busy = true;
        await animateEvents(exchange(state, enemy, plan.target));
        view.busy = false;
      }
    }
    enemy.acted = true;
    refreshHud();
    if (await checkOutcome()) return;
    await sleep(160);
  }
  view.activeUnit = null;
  state.turn++;
  campaign.totalTurns++;
  state.phase = 'player';
  for (const u of state.units) {
    u.acted = false;
    u.moved = false;
    if (u.cooldown > 0) u.cooldown--;
  }
  for (const u of livingUnits(state, 'player')) {
    const healed = shrineHeal(state, u);
    if (healed > 0) floater(u.x, u.y, `+${healed} shrine`, '#8be28b');
  }
  showBanner(`☀ TURN ${state.turn}`, state.map.objective);
  sfx.turn();
  const first = livingUnits(state, 'player')[0];
  if (first) selectUnit(first);
  refreshHud();
}

// --- outcomes and screens -----------------------------------------------------
async function checkOutcome() {
  const outcome = battleOutcome(state);
  if (!outcome) return false;
  state.phase = outcome;
  clearSelection();
  view.activeUnit = null;
  refreshHud();
  await sleep(650);
  if (outcome === 'lost') {
    sfx.defeat();
    showOverlay(`
      <div class="sheet">
        <h1>🌑 THE GATE FALLS</h1>
        <p>Every warden is down on turn ${state.turn} of ${state.map.name}.
        The ember shrine dims — but a story can be retold.</p>
        <div class="diffRow">
          <button class="primary" id="retryBtn">↻ Retry this battle</button>
          <button id="menuBtn">Main menu</button>
        </div>
      </div>`);
    document.getElementById('retryBtn').addEventListener('click', () => startBattle(campaign.mapIndex));
    document.getElementById('menuBtn').addEventListener('click', showStartScreen);
    return true;
  }
  sfx.victory();
  if (campaign.mapIndex < MAPS.length - 1) {
    showOverlay(`
      <div class="sheet">
        <h1>🔥 BATTLE WON</h1>
        <h2>${state.map.name.toUpperCase()} CLEARED IN ${state.turn} TURNS</h2>
        <p>The wardens catch their breath by the shrine (half their wounds mended,
        fallen wardens rise at 40% HP) and march on.</p>
        <div class="statTable">Foes felled: ${state.kills} · Wardens lost: ${state.losses}</div>
        <div class="diffRow"><button class="primary" id="nextBtn">March to ${MAPS[campaign.mapIndex + 1].name} ▸</button></div>
      </div>`);
    document.getElementById('nextBtn').addEventListener('click', () => {
      campaign.carryHp = {};
      for (const u of state.units.filter((w) => w.team === 'player')) {
        campaign.carryHp[u.classId] = u.alive ? Math.min(1, u.hp / u.maxHp + 0.5) : 0.4;
      }
      startBattle(campaign.mapIndex + 1);
    });
  } else {
    showVictoryScreen();
  }
  return true;
}

function showVictoryScreen() {
  const par = MAPS.reduce((sum, m) => sum + m.par, 0);
  const stars = campaign.totalTurns <= par ? 3 : campaign.totalTurns <= par + 6 ? 2 : 1;
  showOverlay(`
    <div class="sheet">
      <h1>🌅 DAWN AT THE GATE</h1>
      <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <p>The Dusk Warden crumbles to warm ash. Sinta relights the gate shrine,
      and the archipelago wakes under a clean sky.</p>
      <div class="statTable">
        Campaign turns: ${campaign.totalTurns} (par ${par})<br>
        Difficulty: ${campaign.difficulty.label}
      </div>
      <div class="diffRow"><button class="primary" id="againBtn">↻ Play again</button></div>
    </div>`);
  document.getElementById('againBtn').addEventListener('click', showStartScreen);
}

function showHelp() {
  showOverlay(`
    <div class="sheet">
      <h1 style="font-size:38px">HOW TO PLAY</h1>
      <p>Each turn, every warden may <b>move</b> (blue tiles) and take <b>one action</b>:
      attack (red tiles), use an ability ✦, heal, or wait. Then the enemy force moves.
      Rout every foe on all three maps to relight the Dusk Gate.</p>
      <div class="howGrid">
        <div class="howCell"><span class="big">🌿</span><b>Bamboo grove</b><br>−20% to be hit, costs 2 to enter</div>
        <div class="howCell"><span class="big">⛰</span><b>High ground</b><br>+2 attack, +10% hit from the hill</div>
        <div class="howCell"><span class="big">🔥</span><b>Ember shrine</b><br>Heals 4 HP at your turn's start</div>
        <div class="howCell"><span class="big">↩</span><b>Counterattack</b><br>Survivors strike back if you are in their range</div>
      </div>
      <p>Hover a foe for the exact damage forecast. Click a foe to see its threat range.
      Keys: <b>Tab</b> next warden · <b>E</b> end turn · <b>Q</b> ability · <b>H</b> heal ·
      arrows/WASD + Enter to command by keyboard · Esc cancels / undoes a move.</p>
      <div class="diffRow"><button class="primary" id="closeHelpBtn">Back to battle</button></div>
    </div>`);
  document.getElementById('closeHelpBtn').addEventListener('click', hideOverlay);
}

function showStartScreen() {
  campaign.started = false;
  startBattle(0, true);
  showOverlay(`
    <div class="sheet">
      <h1>🔥 EMBERFALL</h1>
      <h2>TACTICS · WARDENS OF THE DUSK GATE</h2>
      <p>Ash husks march on the last ember shrine of the archipelago.
      Command five wardens — blade, spear, bow, mage and healer — across
      three turn-based battles. Positioning is everything: bamboo hides you,
      hills empower you, and every strike can be answered.</p>
      <div class="howGrid">
        <div class="howCell"><span class="big">⚔</span>Move + strike<br>each warden, each turn</div>
        <div class="howCell"><span class="big">◎</span>Exact forecasts<br>damage, hit %, counter</div>
        <div class="howCell"><span class="big">✦</span>Five abilities<br>whirlwind to ember blast</div>
        <div class="howCell"><span class="big">🌑</span>A foe that hunts<br>your healer first</div>
      </div>
      <div class="diffRow">
        <button data-diff="story">🌱 Story</button>
        <button data-diff="normal" class="primary">🔥 Normal — Start</button>
        <button data-diff="hard">💀 Hard</button>
      </div>
      <p style="font-size:13.5px;color:#a893c9">Mouse, touch, or keyboard · sound on for ember crackle</p>
    </div>`);
  for (const btn of document.querySelectorAll('[data-diff]')) {
    btn.addEventListener('click', () => {
      initAudio();
      campaign.difficultyId = btn.dataset.diff;
      campaign.difficulty = DIFFICULTIES[btn.dataset.diff];
      campaign.carryHp = null;
      campaign.totalTurns = 1;
      campaign.started = true;
      hideOverlay();
      startBattle(0);
      showBanner('☀ TURN 1', MAPS[0].objective);
      sfx.turn();
    });
  }
}

function startBattle(mapIndex, backdropOnly = false) {
  campaign.mapIndex = mapIndex;
  const rng = makeRng(seedFromUrl() + mapIndex * 7919);
  state = createBattle(mapIndex, campaign.difficulty, rng, campaign.carryHp);
  clearSelection();
  view.inspect = null;
  view.threatTiles = null;
  view.activeUnit = null;
  view.busy = false;
  effects.floaters.length = 0;
  effects.projectiles.length = 0;
  effects.rings.length = 0;
  effects.ghosts.length = 0;
  hideOverlay();
  if (!backdropOnly) {
    const first = livingUnits(state, 'player')[0];
    if (first) selectUnit(first);
  }
  refreshHud();
}

// --- keyboard -------------------------------------------------------------------
function onKey(action) {
  initAudio();
  if (!state) return;
  if (action === 'end-turn') { endPlayerTurn(); return; }
  if (action === 'next-unit') {
    const ready = livingUnits(state, 'player').filter((u) => !u.acted);
    if (ready.length > 0) {
      const idx = view.selected ? ready.indexOf(view.selected) : -1;
      selectUnit(ready[(idx + 1) % ready.length]);
    }
    return;
  }
  if (action === 'cancel') {
    if (view.mode === 'ability' || view.mode === 'heal') {
      view.mode = 'move';
      refreshTargets();
      refreshHud();
    } else if (undoSnapshot) onAction('undo');
    else {
      clearSelection();
      view.inspect = null;
      view.threatTiles = null;
      refreshHud();
    }
    return;
  }
  if (action === 'attack' || action === 'ability' || action === 'heal') {
    onAction(action);
    return;
  }
  if (action.startsWith('cursor-')) {
    if (!view.cursor) view.cursor = { x: 2, y: 3 };
    const delta = {
      'cursor-up': [0, -1], 'cursor-down': [0, 1],
      'cursor-left': [-1, 0], 'cursor-right': [1, 0],
    }[action];
    view.cursor.x = Math.max(0, Math.min(10, view.cursor.x + delta[0]));
    view.cursor.y = Math.max(0, Math.min(7, view.cursor.y + delta[1]));
    onHover({ ...view.cursor });
    return;
  }
  if (action === 'confirm' && view.cursor) onTile(view.cursor.x, view.cursor.y);
}

// --- screenshot staging (real states, arranged for the camera) ------------------
function stageShot() {
  campaign.started = true;
  campaign.totalTurns = 17;
  if (shotMode === 'start') {
    campaign.started = false;
    showStartScreen();
    return;
  }
  if (shotMode === 'cover') {
    startBattle(1);
    const byClass = (id) => state.units.find((u) => u.classId === id);
    const place = (u, x, y, hp) => { u.x = x; u.y = y; u.rx = x; u.ry = y; if (hp) u.hp = hp; };
    place(byClass('blade'), 6, 3, 21);
    place(byClass('spear'), 6, 4, 25);
    place(byClass('bow'), 4, 2, 16);
    place(byClass('mage'), 4, 5, 19);
    place(byClass('healer'), 3, 4, 18);
    place(byClass('stalker'), 6, 2, 9);
    place(byClass('husk'), 7, 3, 12);
    state.turn = 3;
    pushLog(state, 'Larass looses an arrow — Gloom Stalker −5 (9/14 HP).');
    pushLog(state, 'Sinta crosses the bridge and faces two foes. Your move, warden.');
    selectUnit(byClass('blade'));
    onHover({ x: 6, y: 2 });
    return;
  }
  if (shotMode === 'boss') {
    startBattle(2);
    const byClass = (id) => state.units.find((u) => u.classId === id);
    const place = (u, x, y, hp) => { u.x = x; u.y = y; u.rx = x; u.ry = y; if (hp) u.hp = hp; };
    place(byClass('blade'), 6, 4, 14);
    place(byClass('spear'), 6, 3, 19);
    place(byClass('bow'), 4, 2, 20);
    place(byClass('mage'), 5, 4, 12);
    place(byClass('healer'), 4, 5, 21);
    place(byClass('warden'), 8, 3, 31);
    place(byClass('brute'), 7, 4, 18);
    state.turn = 6;
    pushLog(state, 'Bimo drives the tombak through the line!');
    pushLog(state, 'Dusk Warden hits Sinta for 9 (14/27 HP).');
    selectUnit(byClass('mage'));
    onAction('ability');
    onHover({ x: 8, y: 3 });
    floater(7, 4, '−8', '#ffd166');
    floater(6, 4, '−9', '#ff6b5e', true);
    return;
  }
  if (shotMode === 'victory') {
    startBattle(2);
    showVictoryScreen();
  }
}

// --- main loop --------------------------------------------------------------------
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const time = (now - startTime) / 1000;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    tw.onUpdate(Math.min(1, tw.t / tw.duration));
    if (tw.t >= tw.duration) {
      tweens.splice(i, 1);
      tw.resolve();
    }
  }
  for (const list of [effects.floaters, effects.projectiles, effects.rings, effects.ghosts]) {
    for (let i = list.length - 1; i >= 0; i--) {
      list[i].t += dt;
      const life = list[i].life ?? list[i].dur ?? 0.6;
      if (list[i].t >= life) list.splice(i, 1);
    }
  }
  if (state) {
    for (const u of state.units) {
      if (u.flash > 0) u.flash -= dt;
      if (u.lunge > 0) u.lunge -= dt;
    }
    view.shake = Math.max(0, view.shake - dt * 2.2);
    drawBoard(ctx, state, view, effects, time);
    for (const ghost of effects.ghosts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.85 - ghost.t * 1.4);
      drawUnitFigure(ctx, ghost.unit,
        ghost.unit.x * TILE + TILE / 2, ghost.unit.y * TILE + TILE / 2 - ghost.t * 26,
        TILE * 0.92, time);
      ctx.restore();
    }
  }
  requestAnimationFrame(frame);
}

// --- boot ---------------------------------------------------------------------------
initHud({
  onAction,
  onEndTurn: () => { initAudio(); endPlayerTurn(); },
  onMute: () => {
    const muted = toggleMute();
    document.getElementById('muteBtn').textContent = muted ? '🔇' : '🔊';
  },
  onHelp: showHelp,
  onRestart: () => { if (campaign.started) startBattle(campaign.mapIndex); },
});
initInput(canvas, {
  onTile,
  onHover,
  onKey,
  attackArmed: () => !!view.selected && view.mode === 'move',
});

if (shotMode) stageShot();
else showStartScreen();
requestAnimationFrame(frame);

// Hooks for the headless playtest: drive the same handlers a player uses.
window.__ember = {
  get state() { return state; },
  get view() { return view; },
  get campaign() { return campaign; },
  clickTile: onTile,
  hoverTile: onHover,
  pressKey: onKey,
  action: onAction,
  endTurn: endPlayerTurn,
  startCampaign(difficultyId = 'normal') {
    campaign.difficultyId = difficultyId;
    campaign.difficulty = DIFFICULTIES[difficultyId];
    campaign.carryHp = null;
    campaign.totalTurns = 1;
    campaign.started = true;
    hideOverlay();
    startBattle(0);
  },
};
