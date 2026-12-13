// Vector art drawn in code: one distinct silhouette per class (weapon, hat,
// posture) so units read at a glance, plus the terrain tiles beneath them.

export const CLASS_COLORS = {
  blade: '#e4572e', spear: '#2a9d8f', bow: '#57a773', mage: '#f2b134', healer: '#e9c46a',
  husk: '#8d7fb8', stalker: '#6c5b9e', brute: '#5b4a8a', spitter: '#7f6fb0', warden: '#4a3577',
};

function cloak(ctx, cx, cy, s, color, width = 0.34) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - s * width, cy + s * 0.42);
  ctx.quadraticCurveTo(cx - s * width * 0.8, cy - s * 0.05, cx - s * 0.13, cy - s * 0.16);
  ctx.lineTo(cx + s * 0.13, cy - s * 0.16);
  ctx.quadraticCurveTo(cx + s * width * 0.8, cy - s * 0.05, cx + s * width, cy + s * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,28,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function head(ctx, cx, cy, s, skin) {
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.26, s * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,28,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function eyes(ctx, cx, cy, s, color = '#241a2e') {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx - s * 0.055, cy - s * 0.27, s * 0.022, 0, Math.PI * 2);
  ctx.arc(cx + s * 0.055, cy - s * 0.27, s * 0.022, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

const WEAPONS = {
  blade(ctx, cx, cy, s) {
    // Wavy kris dagger held high.
    ctx.strokeStyle = '#f4e9d8';
    ctx.lineWidth = s * 0.045;
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.2, cy - s * 0.02);
    ctx.quadraticCurveTo(cx + s * 0.34, cy - s * 0.14, cx + s * 0.3, cy - s * 0.26);
    ctx.quadraticCurveTo(cx + s * 0.42, cy - s * 0.36, cx + s * 0.44, cy - s * 0.48);
    ctx.stroke();
    line(ctx, cx + s * 0.14, cy + s * 0.04, cx + s * 0.22, cy - s * 0.04, '#5b3a1e', s * 0.05);
  },
  spear(ctx, cx, cy, s) {
    line(ctx, cx + s * 0.3, cy + s * 0.42, cx + s * 0.38, cy - s * 0.44, '#8a5a2b', s * 0.045);
    ctx.fillStyle = '#e8e3d5';
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.38, cy - s * 0.58);
    ctx.lineTo(cx + s * 0.3, cy - s * 0.4);
    ctx.lineTo(cx + s * 0.46, cy - s * 0.4);
    ctx.closePath();
    ctx.fill();
    // Round rattan shield.
    ctx.fillStyle = '#c98f4e';
    ctx.beginPath();
    ctx.arc(cx - s * 0.26, cy + s * 0.08, s * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4d21';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  },
  bow(ctx, cx, cy, s) {
    ctx.strokeStyle = '#7a4d21';
    ctx.lineWidth = s * 0.04;
    ctx.beginPath();
    ctx.arc(cx + s * 0.22, cy - s * 0.05, s * 0.34, -1.15, 1.15);
    ctx.stroke();
    const topX = cx + s * 0.22 + Math.cos(-1.15) * s * 0.34;
    const topY = cy - s * 0.05 + Math.sin(-1.15) * s * 0.34;
    const botX = cx + s * 0.22 + Math.cos(1.15) * s * 0.34;
    const botY = cy - s * 0.05 + Math.sin(1.15) * s * 0.34;
    line(ctx, topX, topY, botX, botY, 'rgba(244,233,216,0.85)', 1.6);
    line(ctx, cx + s * 0.05, cy - s * 0.05, cx + s * 0.44, cy - s * 0.05, '#e8e3d5', 2.4);
  },
  mage(ctx, cx, cy, s, time) {
    line(ctx, cx + s * 0.3, cy + s * 0.42, cx + s * 0.34, cy - s * 0.3, '#5b3a1e', s * 0.045);
    const pulse = 0.09 + Math.sin(time * 4) * 0.015;
    const glow = ctx.createRadialGradient(cx + s * 0.34, cy - s * 0.38, 1, cx + s * 0.34, cy - s * 0.38, s * 0.2);
    glow.addColorStop(0, 'rgba(255,190,80,0.95)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx + s * 0.34, cy - s * 0.38, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(cx + s * 0.34, cy - s * 0.38, s * pulse, 0, Math.PI * 2);
    ctx.fill();
  },
  healer(ctx, cx, cy, s) {
    line(ctx, cx + s * 0.3, cy + s * 0.42, cx + s * 0.3, cy - s * 0.34, '#6b4a2a', s * 0.04);
    line(ctx, cx + s * 0.3, cy - s * 0.44, cx + s * 0.3, cy - s * 0.26, '#ffe9a8', s * 0.055);
    line(ctx, cx + s * 0.21, cy - s * 0.36, cx + s * 0.39, cy - s * 0.36, '#ffe9a8', s * 0.055);
  },
  husk(ctx, cx, cy, s) {
    line(ctx, cx - s * 0.3, cy + s * 0.1, cx - s * 0.44, cy + s * 0.34, '#6f619e', s * 0.06);
    line(ctx, cx + s * 0.3, cy + s * 0.1, cx + s * 0.44, cy + s * 0.3, '#6f619e', s * 0.06);
  },
  stalker(ctx, cx, cy, s) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        line(ctx, cx + side * s * 0.3, cy + s * (0.12 + i * 0.05),
          cx + side * s * 0.46, cy + s * (0.2 + i * 0.07), '#d8d2e8', 2.2);
      }
    }
  },
  brute(ctx, cx, cy, s) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#4c3d73';
      ctx.beginPath();
      ctx.arc(cx + side * s * 0.42, cy + s * 0.3, s * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,28,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Cracks of ember light across the slag body.
    line(ctx, cx - s * 0.12, cy - s * 0.02, cx + s * 0.04, cy + s * 0.16, '#ff8c42', 2.4);
    line(ctx, cx + s * 0.16, cy + s * 0.02, cx + s * 0.05, cy + s * 0.24, '#ff8c42', 2);
  },
  spitter(ctx, cx, cy, s, time) {
    const glow = 0.07 + Math.sin(time * 5) * 0.015;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(cx, cy + s * 0.08, s * glow, 0, Math.PI * 2);
    ctx.fill();
  },
  warden(ctx, cx, cy, s) {
    // Greatsword point-down, cape behind.
    line(ctx, cx + s * 0.36, cy - s * 0.3, cx + s * 0.36, cy + s * 0.4, '#cfd6e4', s * 0.06);
    line(ctx, cx + s * 0.24, cy - s * 0.2, cx + s * 0.48, cy - s * 0.2, '#2c2145', s * 0.05);
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath();
    ctx.arc(cx + s * 0.36, cy - s * 0.34, s * 0.045, 0, Math.PI * 2);
    ctx.fill();
  },
};

const HATS = {
  blade(ctx, cx, cy, s) { // red headband with tails
    ctx.fillStyle = '#b23a1d';
    ctx.fillRect(cx - s * 0.16, cy - s * 0.36, s * 0.32, s * 0.09);
    line(ctx, cx - s * 0.16, cy - s * 0.32, cx - s * 0.3, cy - s * 0.12, '#b23a1d', s * 0.05);
  },
  spear(ctx, cx, cy, s) { // woven cap
    ctx.fillStyle = '#1f6f63';
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.3, s * 0.17, Math.PI, 0);
    ctx.fill();
  },
  bow(ctx, cx, cy, s) { // leaf hood
    ctx.fillStyle = '#3d7a52';
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.24, s * 0.2, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(cx, cy - s * 0.52, cx - s * 0.2, cy - s * 0.24);
    ctx.fill();
  },
  mage(ctx, cx, cy, s) { // tall ember hat
    ctx.fillStyle = '#8a5a13';
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.2, cy - s * 0.32);
    ctx.lineTo(cx + s * 0.06, cy - s * 0.68);
    ctx.lineTo(cx + s * 0.2, cy - s * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - s * 0.24, cy - s * 0.36, s * 0.48, s * 0.07);
  },
  healer(ctx, cx, cy, s) { // pale veil
    ctx.fillStyle = 'rgba(250,240,210,0.92)';
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.22, s * 0.21, Math.PI, 0);
    ctx.lineTo(cx + s * 0.21, cy + s * 0.05);
    ctx.lineTo(cx - s * 0.21, cy + s * 0.05);
    ctx.closePath();
    ctx.fill();
  },
  warden(ctx, cx, cy, s) { // horned helm
    ctx.fillStyle = '#2c2145';
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.28, s * 0.18, Math.PI, 0);
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#d8d2e8';
      ctx.lineWidth = s * 0.05;
      ctx.beginPath();
      ctx.moveTo(cx + side * s * 0.16, cy - s * 0.36);
      ctx.quadraticCurveTo(cx + side * s * 0.34, cy - s * 0.44, cx + side * s * 0.36, cy - s * 0.6);
      ctx.stroke();
    }
  },
  stalker(ctx, cx, cy, s) { // deep hood
    ctx.fillStyle = '#463a6e';
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.24, s * 0.22, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(cx + s * 0.14, cy - s * 0.08);
    ctx.lineTo(cx - s * 0.14, cy - s * 0.08);
    ctx.closePath();
    ctx.fill();
  },
};

export function drawUnitFigure(ctx, unit, cx, cy, s, time) {
  const color = CLASS_COLORS[unit.classId];
  const bob = Math.sin(time * 2.4 + unit.id * 1.7) * s * 0.012;
  cy += bob;
  // Ground shadow.
  ctx.fillStyle = 'rgba(10,6,16,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.44, s * 0.3, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  const wide = unit.classId === 'brute' || unit.classId === 'warden' ? 0.44 : 0.34;
  cloak(ctx, cx, cy, s, color, wide);
  // Sash in team colour across the chest.
  line(ctx, cx - s * 0.16, cy - s * 0.08, cx + s * 0.16, cy + s * 0.14,
    unit.team === 'player' ? '#ffd166' : '#b8a9e0', s * 0.07);
  const skin = unit.team === 'player' ? '#e8b48c' : '#a99cc4';
  head(ctx, cx, cy, s, skin);
  if (unit.team === 'enemy') eyes(ctx, cx, cy, s, '#ffb347');
  else eyes(ctx, cx, cy, s);
  if (HATS[unit.classId]) HATS[unit.classId](ctx, cx, cy, s);
  if (WEAPONS[unit.classId]) WEAPONS[unit.classId](ctx, cx, cy, s, time);
  if (unit.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.75, unit.flash * 2)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- Terrain ---------------------------------------------------------------

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const TILE_BASE = {
  '.': ['#4a3b52', '#463850'], f: ['#2e4a3e', '#2a4438'], '^': ['#5d4a63', '#57455e'],
  '~': ['#274b63', '#23455c'], '#': ['#3a3348', '#362f44'], s: ['#5a4632', '#54402e'],
  b: ['#6b4a2a', '#64452a'],
};

export function drawTerrainTile(ctx, ch, px, py, s, gx, gy, time) {
  const [a, b] = TILE_BASE[ch] || TILE_BASE['.'];
  ctx.fillStyle = (gx + gy) % 2 === 0 ? a : b;
  ctx.fillRect(px, py, s, s);
  // Speckle so flat tiles still feel like ground.
  ctx.fillStyle = 'rgba(255,220,180,0.06)';
  for (let i = 0; i < 4; i++) {
    const hx = hash2(gx * 7 + i, gy * 13);
    const hy = hash2(gx * 11, gy * 5 + i);
    ctx.fillRect(px + hx * (s - 4), py + hy * (s - 4), 3, 3);
  }
  const cx = px + s / 2;
  const cy = py + s / 2;
  if (ch === 'f') {
    // Bamboo cluster: three stalks with leaf fans.
    for (let i = -1; i <= 1; i++) {
      const bx = cx + i * s * 0.2;
      line(ctx, bx, py + s * 0.88, bx + i * 3, py + s * 0.16, '#3f7d5a', 5);
      line(ctx, bx - 3, py + s * 0.55, bx + 3, py + s * 0.55, '#2e5c42', 3);
      ctx.fillStyle = '#57a773';
      for (let leaf = 0; leaf < 3; leaf++) {
        const ang = -0.9 + leaf * 0.7 + hash2(gx + i, gy + leaf) * 0.3;
        ctx.beginPath();
        ctx.ellipse(bx + Math.cos(ang) * s * 0.16, py + s * 0.18 + Math.sin(ang) * s * 0.1,
          s * 0.15, s * 0.05, ang, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (ch === '^') {
    ctx.fillStyle = 'rgba(255,200,150,0.16)';
    ctx.beginPath();
    ctx.moveTo(px + s * 0.12, py + s * 0.82);
    ctx.lineTo(cx, py + s * 0.2);
    ctx.lineTo(px + s * 0.88, py + s * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,170,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.14, py + s * 0.42);
    ctx.lineTo(cx, py + s * 0.2);
    ctx.lineTo(cx + s * 0.14, py + s * 0.42);
    ctx.stroke();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(150,210,235,0.55)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const wy = py + s * (0.28 + i * 0.24);
      const drift = Math.sin(time * 1.6 + gx + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(px + s * 0.14 + drift, wy);
      ctx.quadraticCurveTo(px + s * 0.36 + drift, wy - 5, px + s * 0.58 + drift, wy);
      ctx.quadraticCurveTo(px + s * 0.78 + drift, wy + 5, px + s * 0.9 + drift, wy);
      ctx.stroke();
    }
  } else if (ch === '#') {
    ctx.fillStyle = '#4d4464';
    ctx.beginPath();
    ctx.moveTo(px + s * 0.16, py + s * 0.86);
    ctx.lineTo(px + s * 0.3, py + s * 0.3);
    ctx.lineTo(px + s * 0.58, py + s * 0.14);
    ctx.lineTo(px + s * 0.84, py + s * 0.42);
    ctx.lineTo(px + s * 0.86, py + s * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,170,230,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    line(ctx, px + s * 0.58, py + s * 0.14, px + s * 0.52, py + s * 0.6, 'rgba(255,140,66,0.5)', 2);
  } else if (ch === 's') {
    const pulse = 0.5 + Math.sin(time * 3) * 0.14;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 0.52);
    glow.addColorStop(0, `rgba(255,180,80,${pulse})`);
    glow.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px, py, s, s);
    // Little stone shrine with a flame.
    ctx.fillStyle = '#7a6a52';
    ctx.fillRect(cx - s * 0.16, cy + s * 0.05, s * 0.32, s * 0.3);
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.24, cy + s * 0.06);
    ctx.lineTo(cx, cy - s * 0.2);
    ctx.lineTo(cx + s * 0.24, cy + s * 0.06);
    ctx.closePath();
    ctx.fillStyle = '#5d4a33';
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.16, s * 0.06, s * 0.1 + Math.sin(time * 7) * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (ch === 'b') {
    ctx.fillStyle = '#7d5833';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(px + 3, py + s * (0.08 + i * 0.24), s - 6, s * 0.16);
    }
    ctx.strokeStyle = 'rgba(40,24,10,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 4, s - 6, s - 8);
  }
  // Grid line.
  ctx.strokeStyle = 'rgba(16,10,24,0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
}
