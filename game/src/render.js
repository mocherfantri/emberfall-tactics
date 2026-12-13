// Board rendering: terrain, range overlays that never hide the tiles beneath,
// units with HP bars, and the transient effects (floaters, projectiles, rings).

import { COLS, ROWS, TILE } from './config.js';
import { drawTerrainTile, drawUnitFigure } from './sprites.js';

export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

function overlayTile(ctx, x, y, fill, stroke) {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = fill;
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
  }
}

function drawOverlays(ctx, view, time) {
  const pulse = 0.16 + Math.sin(time * 5) * 0.05;
  if (view.moveTiles) {
    for (const t of view.moveTiles) {
      overlayTile(ctx, t.x, t.y, `rgba(84,160,255,${pulse + 0.08})`, 'rgba(140,200,255,0.55)');
      ctx.fillStyle = 'rgba(190,225,255,0.85)';
      ctx.beginPath();
      ctx.arc(t.x * TILE + TILE / 2, t.y * TILE + TILE / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (view.threatTiles) {
    // Enemy threat preview when inspecting a foe: faint violet wash.
    for (const t of view.threatTiles) {
      overlayTile(ctx, t.x, t.y, 'rgba(150,110,230,0.13)', null);
    }
  }
  if (view.targetTiles) {
    const colors = {
      attack: ['rgba(255,70,60,0.34)', 'rgba(255,120,105,0.9)'],
      ability: ['rgba(255,150,50,0.36)', 'rgba(255,190,90,0.95)'],
      heal: ['rgba(90,220,140,0.32)', 'rgba(150,255,190,0.9)'],
    }[view.mode] || ['rgba(255,70,60,0.34)', 'rgba(255,120,105,0.9)'];
    for (const t of view.targetTiles) overlayTile(ctx, t.x, t.y, colors[0], colors[1]);
  }
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,200,0.95)';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const cx = p.x * TILE + TILE / 2;
      const cy = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (view.blastPreview) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = view.blastPreview.x + dx;
        const y = view.blastPreview.y + dy;
        if (x >= 0 && y >= 0 && x < COLS && y < ROWS) {
          overlayTile(ctx, x, y, 'rgba(255,110,40,0.45)', 'rgba(255,200,110,0.95)');
        }
      }
    }
  }
}

function drawUnit(ctx, unit, view, time) {
  const cx = unit.rx * TILE + TILE / 2;
  const cy = unit.ry * TILE + TILE / 2;
  const selected = view.selected === unit;
  const active = view.activeUnit === unit;
  // Team ring under the figure.
  ctx.strokeStyle = unit.team === 'player' ? 'rgba(255,209,102,0.9)' : 'rgba(184,169,224,0.9)';
  ctx.lineWidth = selected || active ? 4 : 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy + TILE * 0.4, TILE * 0.34, TILE * 0.13, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (selected) {
    const r = TILE * (0.46 + Math.sin(time * 6) * 0.03);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.save();
  if (unit.acted && unit.team === 'player') ctx.globalAlpha = 0.55;
  const lungeT = unit.lunge > 0 ? Math.sin((0.28 - unit.lunge) / 0.28 * Math.PI) : 0;
  const lx = unit.lungeDir[0] * lungeT * TILE * 0.32;
  const ly = unit.lungeDir[1] * lungeT * TILE * 0.32;
  drawUnitFigure(ctx, unit, cx + lx, cy + ly, TILE * 1.0, time);
  ctx.restore();
  // HP bar with numbers — readable even on the shrunk contact sheet.
  const bw = TILE * 0.78;
  const bx = cx - bw / 2;
  const by = cy + TILE * 0.44;
  ctx.fillStyle = 'rgba(12,8,18,0.78)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 11);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#f2b134' : '#e4572e';
  ctx.fillRect(bx, by, bw * frac, 9);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, cx, by + 8.5);
  if (unit.acted && unit.team === 'player') {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('✓', cx + TILE * 0.34, cy - TILE * 0.3);
  }
  if (unit.cooldown > 0 && unit.team === 'player') {
    ctx.fillStyle = 'rgba(255,190,90,0.95)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`✦${unit.cooldown}`, cx - TILE * 0.34, cy - TILE * 0.3);
  }
}

function drawEffects(ctx, effects) {
  for (const p of effects.projectiles) {
    const t = Math.min(1, p.t / p.dur);
    const x = (p.x0 + (p.x1 - p.x0) * t) * TILE + TILE / 2;
    const arc = Math.sin(t * Math.PI) * TILE * 0.5;
    const y = (p.y0 + (p.y1 - p.y0) * t) * TILE + TILE / 2 - arc;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.kind === 'magic' ? 9 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,160,0.5)';
    ctx.beginPath();
    ctx.arc(x, y, p.kind === 'magic' ? 16 : 9, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of effects.rings) {
    const t = Math.min(1, r.t / r.dur);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(r.x * TILE + TILE / 2, r.y * TILE + TILE / 2, 8 + t * TILE * (r.big ? 1.4 : 0.6), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const f of effects.floaters) {
    const t = f.t / f.life;
    const x = f.x * TILE + TILE / 2;
    const y = f.y * TILE + TILE * 0.18 - t * TILE * 0.55;
    ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    ctx.font = `900 ${f.big ? 30 : 21}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(16,8,20,0.9)';
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
    ctx.globalAlpha = 1;
  }
}

// view: { selected, activeUnit, mode, moveTiles, targetTiles, threatTiles,
//         path, blastPreview, hover, cursor, shake }
export function drawBoard(ctx, state, view, effects, time) {
  ctx.save();
  if (view.shake > 0) {
    const m = view.shake * 7;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      drawTerrainTile(ctx, state.terrain[y][x], x * TILE, y * TILE, TILE, x, y, time);
    }
  }
  drawOverlays(ctx, view, time);
  const sorted = state.units.filter((u) => u.alive).sort((a, b) => a.ry - b.ry);
  for (const unit of sorted) drawUnit(ctx, unit, view, time);
  if (view.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(view.hover.x * TILE + 1.5, view.hover.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
  if (view.cursor) {
    const { x, y } = view.cursor;
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3.5;
    const px = x * TILE;
    const py = y * TILE;
    const c = 16;
    ctx.beginPath();
    ctx.moveTo(px + 2, py + c); ctx.lineTo(px + 2, py + 2); ctx.lineTo(px + c, py + 2);
    ctx.moveTo(px + TILE - c, py + 2); ctx.lineTo(px + TILE - 2, py + 2); ctx.lineTo(px + TILE - 2, py + c);
    ctx.moveTo(px + TILE - 2, py + TILE - c); ctx.lineTo(px + TILE - 2, py + TILE - 2); ctx.lineTo(px + TILE - c, py + TILE - 2);
    ctx.moveTo(px + c, py + TILE - 2); ctx.lineTo(px + 2, py + TILE - 2); ctx.lineTo(px + 2, py + TILE - c);
    ctx.stroke();
  }
  drawEffects(ctx, effects);
  ctx.restore();
}
