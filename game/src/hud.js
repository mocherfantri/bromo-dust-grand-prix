// HUD and screens: race instruments (position, lap, timers, item slot,
// speedometer, minimap), centre messages, and the title / help / pause /
// results overlays. Buttons are registered into state.buttons each frame
// so the mouse handler in main.js can hit-test clicks.

import { VIEW_W, VIEW_H, ITEMS, clamp, formatTime, ordinal } from './config.js';
import { forwardSpeed } from './karts.js';

const INK = '#fff7e8';
const PANEL = 'rgba(22,18,38,0.78)';
const GOLD = '#ffb400';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,180,0,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(20,12,30,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawItemIcon(ctx, key, x, y, s) {
  const item = ITEMS[key];
  ctx.save();
  ctx.translate(x, y);
  if (key === 'boost') {
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.moveTo(-s * 0.32, -s * 0.42); ctx.lineTo(s * 0.18, 0); ctx.lineTo(-s * 0.32, s * 0.42);
    ctx.lineTo(-s * 0.1, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd91e';
    ctx.beginPath();
    ctx.moveTo(s * 0.02, -s * 0.42); ctx.lineTo(s * 0.5, 0); ctx.lineTo(s * 0.02, s * 0.42);
    ctx.lineTo(s * 0.24, 0); ctx.closePath(); ctx.fill();
  } else if (key === 'shield') {
    ctx.fillStyle = 'rgba(70,210,255,0.35)';
    ctx.strokeStyle = item.color;
    ctx.lineWidth = s * 0.09;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.3, -2.4, -1.2); ctx.stroke();
  } else if (key === 'oil') {
    ctx.fillStyle = '#26262e';
    ctx.beginPath(); ctx.ellipse(0, s * 0.08, s * 0.46, s * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(90,200,255,0.65)';
    ctx.beginPath(); ctx.ellipse(-s * 0.16, -s * 0.02, s * 0.18, s * 0.09, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,200,0.55)';
    ctx.beginPath(); ctx.ellipse(s * 0.18, s * 0.16, s * 0.14, s * 0.07, -0.4, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'rocket') {
    ctx.rotate(-0.5);
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.16); ctx.lineTo(-s * 0.52, -s * 0.4); ctx.lineTo(-s * 0.42, -s * 0.05); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.16); ctx.lineTo(-s * 0.52, s * 0.4); ctx.lineTo(-s * 0.42, s * 0.05); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath(); ctx.roundRect(-s * 0.42, -s * 0.2, s * 0.72, s * 0.4, s * 0.18); ctx.fill();
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath(); ctx.ellipse(s * 0.32, 0, s * 0.22, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2fd4ff';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.11, 0, Math.PI * 2); ctx.fill();
  } else if (key === 'star') {
    ctx.fillStyle = item.color;
    ctx.strokeStyle = '#ff8a1e';
    ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.22 : s * 0.48;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawMinimap(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h, 14);
  const { bounds, pts } = state.track;
  const sx = (w - 24) / (bounds.maxX - bounds.minX);
  const sy = (h - 24) / (bounds.maxY - bounds.minY);
  const s = Math.min(sx, sy);
  const ox = x + (w - (bounds.maxX - bounds.minX) * s) / 2;
  const oy = y + (h - (bounds.maxY - bounds.minY) * s) / 2;
  const map = (p) => [ox + (p.x - bounds.minX) * s, oy + (p.y - bounds.minY) * s];
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { const [mx, my] = map(p); if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my); });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,247,232,0.9)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#3d4149';
  ctx.lineWidth = 4;
  ctx.stroke();
  const start = map(state.track.at(0));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(start[0] - 2, start[1] - 6, 4, 12);
  for (const kart of state.karts) {
    const [mx, my] = map(kart);
    ctx.fillStyle = kart.def.body;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.6)';
    ctx.lineWidth = kart.isPlayer ? 2.4 : 1.2;
    ctx.beginPath(); ctx.arc(mx, my, kart.isPlayer ? 6 : 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

export function drawHUD(ctx, state) {
  const player = state.karts[0];
  // Position + lap, top-left.
  panel(ctx, 22, 20, 196, 108);
  text(ctx, 'POS', 48, 46, 19, '#ffd98a', 'left');
  text(ctx, `${player.rank}`, 96, 78, 62, GOLD, 'center');
  text(ctx, '/ 8', 158, 92, 30, INK, 'left');
  text(ctx, `LAP ${Math.min(player.lap, state.laps)}/${state.laps}`, 120, 116, 21, '#7df0e2', 'center');

  drawMinimap(ctx, state, 22, 140, 196, 140);

  // Timers, top-right.
  panel(ctx, VIEW_W - 252, 20, 230, 108);
  text(ctx, 'TIME', VIEW_W - 228, 44, 16, '#ffd98a', 'left');
  text(ctx, formatTime(state.raceTime), VIEW_W - 46, 46, 30, INK, 'right');
  text(ctx, 'LAP', VIEW_W - 228, 78, 16, '#ffd98a', 'left');
  text(ctx, formatTime(state.currentLapTime), VIEW_W - 46, 80, 24, INK, 'right');
  text(ctx, 'BEST', VIEW_W - 228, 106, 16, '#ffd98a', 'left');
  text(ctx, formatTime(state.bestLap), VIEW_W - 46, 108, 24, '#7df0e2', 'right');

  // Item slot, bottom-left.
  const slotX = 22, slotY = VIEW_H - 158;
  panel(ctx, slotX, slotY, 138, 138, 18);
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.roundRect(slotX + 10, slotY + 10, 118, 84, 12); ctx.fill();
    drawItemIcon(ctx, player.item, slotX + 69, slotY + 52, 74);
    text(ctx, item.label.toUpperCase(), slotX + 69, slotY + 112, 15, item.color);
    text(ctx, 'SPACE', slotX + 69, slotY + 130, 12, 'rgba(255,247,232,0.75)');
  } else {
    ctx.strokeStyle = 'rgba(255,247,232,0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.roundRect(slotX + 14, slotY + 14, 110, 80, 12); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '?', slotX + 69, slotY + 55, 44, 'rgba(255,247,232,0.4)');
    text(ctx, 'ITEM', slotX + 69, slotY + 116, 15, 'rgba(255,247,232,0.65)');
  }
  if (player.shieldT > 0) text(ctx, 'SHIELD UP', slotX + 69, slotY - 16, 16, '#2fd4ff');
  if (player.starT > 0) text(ctx, 'STARBURST!', slotX + 69, slotY - 16, 17, '#ffd91e');

  // Speedometer, bottom-right.
  const gx = VIEW_W - 118, gy = VIEW_H - 104, gr = 82;
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,180,0,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const speed = Math.abs(forwardSpeed(player));
  const ratio = clamp(speed / 790, 0, 1);
  ctx.strokeStyle = 'rgba(255,247,232,0.25)';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.arc(gx, gy, gr - 16, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  ctx.strokeStyle = player.boostT > 0 || player.starT > 0 ? '#ff5d47' : GOLD;
  ctx.beginPath(); ctx.arc(gx, gy, gr - 16, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * ratio)); ctx.stroke();
  text(ctx, String(Math.round(speed * 0.36)), gx, gy - 6, 44, INK);
  text(ctx, 'km/h', gx, gy + 30, 16, '#ffd98a');
  if (player.drifting) {
    const tier = player.driftCharge > 0.85 ? '#ff5d47' : player.driftCharge > 0.38 ? '#ffb400' : '#7df0e2';
    text(ctx, 'DRIFT!', gx, gy - gr - 18, 20, tier);
    ctx.fillStyle = 'rgba(22,18,38,0.8)';
    ctx.beginPath(); ctx.roundRect(gx - 62, gy - gr - 8, 124, 12, 6); ctx.fill();
    ctx.fillStyle = tier;
    ctx.beginPath(); ctx.roundRect(gx - 62, gy - gr - 8, 124 * clamp(player.driftCharge / 0.9, 0, 1), 12, 6); ctx.fill();
  }

  // Centre message + wrong way.
  if (state.message && state.time < state.message.until) {
    const age = state.time - state.message.at;
    const pop = 1 + Math.max(0, 0.35 - age) * 0.9;
    ctx.save();
    ctx.translate(VIEW_W / 2, 168);
    ctx.scale(pop, pop);
    text(ctx, state.message.text, 0, 0, 54, state.message.color || GOLD);
    if (state.message.sub) text(ctx, state.message.sub, 0, 46, 23, INK);
    ctx.restore();
  }
  if (state.wrongWay && Math.floor(state.time * 3) % 2 === 0) {
    text(ctx, 'WRONG WAY!', VIEW_W / 2, 250, 40, '#ff5d47');
  }
  if (state.assist && state.phase === 'racing') {
    text(ctx, 'STEERING ASSIST ON (T)', VIEW_W / 2, VIEW_H - 22, 14, 'rgba(255,247,232,0.55)');
  }
}

function button(ctx, state, id, x, y, w, h, label, { primary = false, size = 25 } = {}) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.fillStyle = primary ? (hover ? '#ffc933' : GOLD) : (hover ? 'rgba(70,58,110,0.95)' : 'rgba(34,28,58,0.92)');
  ctx.strokeStyle = primary ? '#fff3d6' : 'rgba(255,180,0,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, primary ? '#2a1a05' : INK);
  state.buttons.push({ id, x, y, w, h });
}

export function drawTitle(ctx, state) {
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  shade.addColorStop(0, 'rgba(26,16,48,0.72)');
  shade.addColorStop(0.45, 'rgba(26,16,48,0.18)');
  shade.addColorStop(1, 'rgba(26,16,48,0.66)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  text(ctx, 'BROMO DUST', VIEW_W / 2, 104, 92, GOLD);
  text(ctx, 'GRAND PRIX', VIEW_W / 2, 182, 92, '#7df0e2');
  text(ctx, 'Eight karts. One volcanic caldera. Drift the dust, grab the crates, cross first.',
    VIEW_W / 2, 242, 22, INK, 'center', 700);

  button(ctx, state, 'start', VIEW_W / 2 - 170, 452, 340, 68, 'START RACE', { primary: true, size: 32 });
  button(ctx, state, 'help', VIEW_W / 2 - 170, 534, 164, 50, 'HOW TO PLAY', { size: 18 });
  button(ctx, state, 'assist', VIEW_W / 2 + 6, 534, 164, 50, `ASSIST: ${state.assist ? 'ON' : 'OFF'}`, { size: 18 });

  text(ctx, 'LAPS', VIEW_W / 2 - 150, 622, 18, '#ffd98a', 'right');
  [1, 3, 5].forEach((laps, i) => {
    const x = VIEW_W / 2 - 128 + i * 92;
    const selected = state.laps === laps;
    ctx.fillStyle = selected ? GOLD : 'rgba(34,28,58,0.92)';
    ctx.strokeStyle = 'rgba(255,180,0,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x, 598, 78, 48, 12); ctx.fill(); ctx.stroke();
    text(ctx, String(laps), x + 39, 623, 26, selected ? '#2a1a05' : INK);
    state.buttons.push({ id: `laps:${laps}`, x, y: 598, w: 78, h: 48 });
  });

  text(ctx, 'W / ↑ drive · A D steer · SHIFT drift · SPACE item · Enter to start',
    VIEW_W / 2, 684, 19, 'rgba(255,247,232,0.9)', 'center', 700);
}

export function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(14,10,28,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 420, 66, 840, 588, 22);
  ctx.fillStyle = 'rgba(24,19,42,0.96)';
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 420, 66, 840, 588, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,0,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 420, 66, 840, 588, 22); ctx.stroke();
  text(ctx, 'HOW TO PLAY', VIEW_W / 2, 112, 40, GOLD);
  const lines = [
    ['Drive', 'W / ↑  gas · S / ↓  brake & reverse · A D / ← →  steer'],
    ['Drift', 'Hold SHIFT while steering. Hold the slide, release for a mini-boost.'],
    ['Items', 'Drive through a gold crate, then SPACE / E / click to use it.'],
    ['Race', 'Finish the laps first. Boost pads, kerbs and ash all matter:'],
    ['', 'the ash runoff is slow, the tyre wall is hard, rivals shove back.'],
    ['Assist', 'Steering assist (T) gently aims you along the track while you'],
    ['', 'hold the gas. Manual steering always overrides it.'],
    ['Keys', 'P / Esc pause · R restart · M mute · H this help'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 166 + i * 34;
    if (head) text(ctx, head, VIEW_W / 2 - 372, y, 21, '#7df0e2', 'left');
    text(ctx, body, VIEW_W / 2 - 252, y, 20, INK, 'left', 600);
  });
  const itemKeys = Object.keys(ITEMS);
  itemKeys.forEach((key, i) => {
    const x = VIEW_W / 2 - 330 + i * 168;
    drawItemIcon(ctx, key, x, 486, 56);
    text(ctx, ITEMS[key].label, x, 532, 16, ITEMS[key].color);
    text(ctx, ITEMS[key].hint, x, 556, 13, 'rgba(255,247,232,0.8)', 'center', 600);
  });
  button(ctx, state, 'closeHelp', VIEW_W / 2 - 110, 586, 220, 50, 'BACK', { primary: true, size: 22 });
}

export function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  // Start lights.
  for (let i = 0; i < 3; i++) {
    const x = VIEW_W / 2 - 74 + i * 74;
    const lit = state.countdown <= 3 - i;
    ctx.fillStyle = 'rgba(22,18,38,0.85)';
    ctx.beginPath(); ctx.arc(x, 116, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(x, 116, 22, 0, Math.PI * 2); ctx.fill();
  }
  if (n >= 1 && n <= 3) {
    const frac = state.countdown - Math.floor(state.countdown);
    const scale = 1 + (1 - frac) * 0.25;
    ctx.save();
    ctx.translate(VIEW_W / 2, 258);
    ctx.scale(scale, scale);
    text(ctx, String(n), 0, 0, 132, GOLD);
    ctx.restore();
  }
  text(ctx, 'Hold W to rev — release on GO!', VIEW_W / 2, 688, 22, INK, 'center', 700);
}

export function drawPause(ctx, state) {
  ctx.fillStyle = 'rgba(14,10,28,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, 238, 72, GOLD);
  button(ctx, state, 'resume', VIEW_W / 2 - 150, 316, 300, 58, 'RESUME', { primary: true, size: 26 });
  button(ctx, state, 'restart', VIEW_W / 2 - 150, 390, 300, 58, 'RESTART RACE', { size: 24 });
  button(ctx, state, 'title', VIEW_W / 2 - 150, 464, 300, 58, 'TITLE SCREEN', { size: 24 });
  text(ctx, 'P / Esc resume · R restart · M mute', VIEW_W / 2, 574, 19, 'rgba(255,247,232,0.85)', 'center', 600);
}

export function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(14,10,28,0.30)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = state.karts[0];
  const won = player.rank === 1;
  panel(ctx, VIEW_W / 2 - 330, 52, 660, 616, 24);
  text(ctx, won ? '1ST PLACE!' : `FINISH — ${ordinal(player.rank).toUpperCase()}`,
    VIEW_W / 2, 104, 56, won ? GOLD : '#7df0e2');
  text(ctx, won ? 'Champion of the caldera dust!' : 'The dust settles… run it back?',
    VIEW_W / 2, 148, 21, INK, 'center', 700);

  state.results.forEach((row, i) => {
    const y = 196 + i * 44;
    const isPlayer = row.kart.isPlayer;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255,180,0,0.2)';
      ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 296, y - 20, 592, 40, 10); ctx.fill();
    }
    text(ctx, ordinal(i + 1), VIEW_W / 2 - 252, y, 24, i === 0 ? GOLD : INK, 'left');
    ctx.fillStyle = row.kart.def.body;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 178, y - 13, 40, 26, 7); ctx.fill(); ctx.stroke();
    text(ctx, String(row.kart.def.number), VIEW_W / 2 - 158, y + 1, 16, '#1c1f26');
    text(ctx, isPlayer ? `${row.kart.def.name} (YOU)` : row.kart.def.name,
      VIEW_W / 2 - 122, y, 24, isPlayer ? GOLD : INK, 'left');
    text(ctx, row.timeText, VIEW_W / 2 + 282, y, 23, INK, 'right');
  });

  text(ctx, `Your best lap: ${formatTime(state.bestLap)}`, VIEW_W / 2, 566, 21, '#7df0e2', 'center', 700);
  button(ctx, state, 'again', VIEW_W / 2 - 262, 592, 252, 56, 'RACE AGAIN (R)', { primary: true, size: 22 });
  button(ctx, state, 'title', VIEW_W / 2 + 10, 592, 252, 56, 'TITLE SCREEN', { size: 22 });
}
