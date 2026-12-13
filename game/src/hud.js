// DOM side of the interface: turn-order strip, unit card, damage forecast,
// action buttons, battle log, phase banners and full-screen overlays.

import { CLASSES } from './config.js';
import { livingUnits } from './state.js';
import { CLASS_COLORS } from './sprites.js';

const $ = (id) => document.getElementById(id);
let callbacks = {};

export function initHud(cbs) {
  callbacks = cbs;
  for (const btn of document.querySelectorAll('#actions button')) {
    btn.addEventListener('click', () => callbacks.onAction(btn.dataset.action));
  }
  $('endTurnBtn').addEventListener('click', () => callbacks.onEndTurn());
  $('muteBtn').addEventListener('click', () => callbacks.onMute());
  $('helpBtn').addEventListener('click', () => callbacks.onHelp());
  $('restartBtn').addEventListener('click', () => callbacks.onRestart());
}

function chip(unit, state, view) {
  const el = document.createElement('div');
  el.className = 'chip' + (unit.team === 'enemy' ? ' foe' : '')
    + (unit.acted ? ' acted' : '')
    + (view.selected === unit || view.activeUnit === unit ? ' current' : '')
    + (!unit.alive ? ' dead' : '');
  el.style.borderColor = CLASS_COLORS[unit.classId];
  el.title = `${unit.name} — ${unit.title} (${unit.hp}/${unit.maxHp} HP)`;
  el.innerHTML = `<span class="chipGlyph" style="color:${CLASS_COLORS[unit.classId]}">${unit.glyph}</span>`
    + `<span class="chipHp">${unit.alive ? unit.hp : '✝'}</span>`;
  return el;
}

// The visible turn order: wardens act left-to-right, then the enemy force.
export function renderOrderStrip(state, view) {
  const strip = $('orderStrip');
  strip.replaceChildren();
  const label = document.createElement('span');
  label.className = 'stripLabel';
  label.textContent = 'TURN ORDER';
  strip.append(label);
  for (const u of state.units.filter((u) => u.team === 'player')) strip.append(chip(u, state, view));
  const vs = document.createElement('span');
  vs.className = 'stripVs';
  vs.textContent = '⚔';
  strip.append(vs);
  for (const u of state.units.filter((u) => u.team === 'enemy')) strip.append(chip(u, state, view));
}

export function renderUnitCard(unit, state) {
  const card = $('unitCard');
  if (!unit) {
    card.innerHTML = '<div class="cardHint">Select a warden to move and strike.<br>'
      + 'Click a foe to inspect its threat range.<br><b>Tab</b> next warden · <b>E</b> end turn</div>';
    return;
  }
  const c = CLASSES[unit.classId];
  const frac = Math.max(0, unit.hp / unit.maxHp) * 100;
  const terrain = state.terrain[unit.y][unit.x];
  const terrainName = { '.': 'Ember plain', f: 'Bamboo grove (cover)', '^': 'High ground (+2 atk)', s: 'Ember shrine (heals)', b: 'Bamboo bridge', '~': 'River', '#': 'Basalt rock' }[terrain];
  card.innerHTML = `
    <div class="cardHead">
      <span class="cardGlyph" style="background:${CLASS_COLORS[unit.classId]}">${unit.glyph}</span>
      <div>
        <div class="cardName">${unit.name}</div>
        <div class="cardTitle">${unit.title} · ${unit.team === 'player' ? 'Warden' : 'Enemy'} · ${terrainName}</div>
      </div>
    </div>
    <div class="hpBar"><div class="hpFill" style="width:${frac}%"></div>
      <span>${unit.hp} / ${unit.maxHp} HP</span></div>
    <div class="statRow">
      <span>⚔ ATK <b>${unit.atk}</b></span><span>🛡 DEF <b>${unit.def}</b></span>
      <span>👣 MOV <b>${unit.move}</b></span><span>◎ RNG <b>${unit.range[0]}–${unit.range[1]}</b></span>
      <span>✦ CRIT <b>${unit.crit}%</b></span>
    </div>
    <div class="cardBlurb">${c.blurb}</div>
    ${unit.abilityName ? `<div class="cardAbility">✦ <b>${unit.abilityName}</b> ${unit.cooldown > 0 ? `— ready in ${unit.cooldown} turn${unit.cooldown > 1 ? 's' : ''}` : '— READY'}</div>` : ''}`;
}

// forecastData: { attacker, defender, f, counterF } or null.
export function renderForecast(forecastData) {
  const box = $('forecast');
  if (!forecastData) {
    box.classList.add('hidden');
    return;
  }
  const { attacker, defender, f, counterF, label } = forecastData;
  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="fcTitle">${label || '⚔ FORECAST'}</div>
    <div class="fcRow"><span>${attacker.name} → ${defender.name}</span>
      <b class="${f.kills ? 'fcKill' : ''}">${f.damage} dmg${f.kills ? ' ☠ KILL' : ''}</b></div>
    <div class="fcRow small"><span>hit ${f.hit}% · crit ${f.crit}% (${f.critDamage})</span>
      <span>${defender.hp} → ${Math.max(0, defender.hp - f.damage)} HP</span></div>
    ${f.coverNote ? `<div class="fcNote">🌿 ${f.coverNote}</div>` : ''}
    ${f.highNote ? `<div class="fcNote">⛰ ${f.highNote}</div>` : ''}
    ${counterF ? `<div class="fcRow counter"><span>↩ counter</span><b>${counterF.damage} dmg · ${counterF.hit}%</b></div>`
      : '<div class="fcRow counter"><span>↩ no counter</span><b>safe</b></div>'}`;
}

export function renderActions(state, view, available) {
  for (const btn of document.querySelectorAll('#actions button')) {
    const action = btn.dataset.action;
    btn.disabled = !available[action];
    btn.classList.toggle('armed', view.mode === action);
    if (action === 'ability' && view.selected?.abilityName) {
      btn.textContent = `✦ ${view.selected.abilityName}`;
    } else if (action === 'ability') {
      btn.textContent = '✦ Ability';
    }
  }
  const end = $('endTurnBtn');
  const ready = livingUnits(state, 'player').filter((u) => !u.acted).length;
  end.disabled = state.phase !== 'player' || view.busy;
  end.textContent = ready > 0 ? `END TURN ▸ (${ready} ready)` : 'END TURN ▸';
  end.classList.toggle('pulse', ready === 0 && state.phase === 'player');
}

export function renderLog(state) {
  const log = $('log');
  log.innerHTML = state.log.slice(-6).map((line) => `<div>${line}</div>`).join('');
  log.scrollTop = log.scrollHeight;
}

export function renderHeader(state) {
  $('battleName').textContent = state.map.name;
  $('objective').textContent = `🎯 ${state.map.objective}`;
  const phaseText = state.phase === 'player' ? '☀ YOUR TURN'
    : state.phase === 'enemy' ? '🌑 ENEMY TURN' : '';
  $('phaseLabel').textContent = `Turn ${state.turn} · ${phaseText}`;
  $('phaseLabel').className = state.phase === 'enemy' ? 'enemyPhase' : 'playerPhase';
}

export function updateHud(state, view, forecastData, available) {
  renderHeader(state);
  renderOrderStrip(state, view);
  renderUnitCard(view.inspect || view.selected, state);
  renderForecast(forecastData);
  renderActions(state, view, available);
  renderLog(state);
}

let bannerTimer = null;
export function showBanner(text, sub = '', enemy = false) {
  const banner = $('banner');
  banner.innerHTML = `<div class="bannerMain">${text}</div>${sub ? `<div class="bannerSub">${sub}</div>` : ''}`;
  banner.className = enemy ? 'show enemy' : 'show';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { banner.className = ''; }, 1300);
}

export function showOverlay(html) {
  const overlay = $('overlay');
  overlay.innerHTML = html;
  overlay.classList.remove('hidden');
}

export function hideOverlay() {
  $('overlay').classList.add('hidden');
}
