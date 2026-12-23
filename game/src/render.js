// Rendering: the whole caldera is painted once into an offscreen canvas
// (ash plain, crater lake, pine forest, the ribbon of track with red-white
// kerbs, boost pads, tyre walls, lanterns and bamboo gates), then each
// frame draws that world through a heading-up camera with the dynamic
// layer on top — item crates, slicks, rockets, karts and particles.

import { VIEW_W, VIEW_H, TRACK_HALF_WIDTH, RUNOFF, makeRng, clamp } from './config.js';
import { BOOST_PADS, GATES, ITEM_ROWS, ITEM_LATERALS } from './track.js';
import { forwardSpeed } from './karts.js';

const WORLD_W = 3420, WORLD_H = 2680, WORLD_OFF = 500;

function trackPath(ctx, track, lateral = 0) {
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const x = p.x + p.nx * lateral, y = p.y + p.ny * lateral;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function pine(ctx, x, y, s, rng) {
  ctx.fillStyle = 'rgba(40,26,14,0.35)';
  ctx.beginPath(); ctx.ellipse(x + s * 0.22, y + s * 0.3, s * 0.62, s * 0.3, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(x - s * 0.07, y, s * 0.14, s * 0.34);
  const greens = ['#1d5c38', '#257347', '#2f8a52'];
  for (let i = 0; i < 3; i++) {
    const w = s * (1.05 - i * 0.26), top = y - s * (0.25 + i * 0.42);
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top + s * 0.55);
    ctx.lineTo(x, top - s * 0.28);
    ctx.lineTo(x + w / 2, top + s * 0.55);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,190,90,0.5)';
  ctx.beginPath(); ctx.arc(x, y - s * 1.12, s * 0.07, 0, Math.PI * 2); ctx.fill();
  void rng;
}

function mountain(ctx, x, y, w, h, tone) {
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y); ctx.lineTo(x, y - h); ctx.lineTo(x + w / 2, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,150,80,0.35)';
  ctx.beginPath();
  ctx.moveTo(x, y - h); ctx.lineTo(x + w / 2, y); ctx.lineTo(x + w * 0.08, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,244,230,0.9)';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.13, y - h * 0.78); ctx.lineTo(x, y - h); ctx.lineTo(x + w * 0.13, y - h * 0.78);
  ctx.lineTo(x + w * 0.05, y - h * 0.84); ctx.lineTo(x, y - h * 0.76); ctx.lineTo(x - w * 0.05, y - h * 0.84);
  ctx.closePath(); ctx.fill();
}

export function buildWorld(track) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W; canvas.height = WORLD_H;
  const ctx = canvas.getContext('2d');
  ctx.translate(WORLD_OFF, WORLD_OFF);   // margin so the camera never sees past the world
  const rng = makeRng(20261222);

  // Ash plain at dusk.
  const ground = ctx.createLinearGradient(-WORLD_OFF, -WORLD_OFF, WORLD_W - WORLD_OFF, WORLD_H - WORLD_OFF);
  ground.addColorStop(0, '#7d9b5e');
  ground.addColorStop(0.38, '#b3925c');
  ground.addColorStop(0.72, '#c49a63');
  ground.addColorStop(1, '#8a6a48');
  ctx.fillStyle = ground;
  ctx.fillRect(-WORLD_OFF, -WORLD_OFF, WORLD_W, WORLD_H);
  for (let i = 0; i < 90; i++) {
    const x = -WORLD_OFF + rng() * WORLD_W, y = -WORLD_OFF + rng() * WORLD_H, r = 60 + rng() * 230;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(90,125,66,0.20)' : 'rgba(214,170,105,0.20)';
    ctx.beginPath(); ctx.ellipse(x, y, r, r * (0.4 + rng() * 0.4), rng() * 3, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(70,50,30,0.18)' : 'rgba(255,225,170,0.16)';
    ctx.fillRect(-WORLD_OFF + rng() * WORLD_W, -WORLD_OFF + rng() * WORLD_H, 2.4, 2.4);
  }

  // Rim mountains along the north and corners.
  mountain(ctx, 240, 210, 520, 300, '#5d4a63');
  mountain(ctx, 760, 150, 460, 240, '#6b5570');
  mountain(ctx, 1330, 140, 520, 260, '#5d4a63');
  mountain(ctx, 1900, 170, 560, 300, '#6b5570');
  mountain(ctx, 2300, 420, 480, 320, '#5d4a63');
  mountain(ctx, 90, 760, 380, 280, '#65506a');
  mountain(ctx, 2260, 1420, 560, 330, '#5d4a63');
  mountain(ctx, 150, 1560, 520, 300, '#65506a');
  mountain(ctx, 2620, 260, 620, 340, '#5d4a63');
  mountain(ctx, 2700, 1150, 560, 330, '#65506a');
  mountain(ctx, -220, 320, 520, 300, '#5d4a63');
  mountain(ctx, 900, 2050, 680, 340, '#65506a');
  mountain(ctx, 2100, 1980, 600, 320, '#5d4a63');

  // Crater lake in the infield.
  const lake = { x: 1170, y: 825, rx: 555, ry: 318 };
  ctx.fillStyle = '#d9bd8a';
  ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx + 26, lake.ry + 22, 0, 0, Math.PI * 2); ctx.fill();
  const water = ctx.createRadialGradient(lake.x - 160, lake.y - 110, 60, lake.x, lake.y, lake.rx);
  water.addColorStop(0, '#57d8d2');
  water.addColorStop(0.55, '#1d9db4');
  water.addColorStop(1, '#116b8a');
  ctx.fillStyle = water;
  ctx.beginPath(); ctx.ellipse(lake.x, lake.y, lake.rx, lake.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const x = lake.x + (rng() - 0.5) * lake.rx * 1.5;
    const y = lake.y + (rng() - 0.5) * lake.ry * 1.4;
    ctx.beginPath(); ctx.arc(x, y, 14 + rng() * 30, rng() * 3, rng() * 2 + 0.6); ctx.stroke();
  }
  // Little island with a shrine pine.
  ctx.fillStyle = '#c9a86f';
  ctx.beginPath(); ctx.ellipse(1010, 760, 95, 58, 0.3, 0, Math.PI * 2); ctx.fill();
  pine(ctx, 1010, 745, 62, rng);
  pine(ctx, 955, 775, 40, rng);
  pine(ctx, 1065, 782, 44, rng);

  const inLake = (x, y, pad = 0) =>
    ((x - lake.x) / (lake.rx + pad)) ** 2 + ((y - lake.y) / (lake.ry + pad)) ** 2 < 1;
  const nearTrack = (x, y, dist) => track.nearest(x, y).dist < dist;

  // Pine forest, rocks and grass, kept clear of the ribbon and the lake.
  for (let i = 0; i < 760; i++) {
    const x = -WORLD_OFF + 40 + rng() * (WORLD_W - 80), y = -WORLD_OFF + 40 + rng() * (WORLD_H - 80);
    if (inLake(x, y, 26) || nearTrack(x, y, TRACK_HALF_WIDTH + RUNOFF + 44)) continue;
    pine(ctx, x, y, 30 + rng() * 34, rng);
  }
  for (let i = 0; i < 130; i++) {
    const x = -WORLD_OFF + rng() * WORLD_W, y = -WORLD_OFF + rng() * WORLD_H;
    if (inLake(x, y, 8) || nearTrack(x, y, TRACK_HALF_WIDTH + RUNOFF + 16)) continue;
    const s = 8 + rng() * 20;
    ctx.fillStyle = rng() < 0.5 ? '#7d7a74' : '#948d80';
    ctx.beginPath();
    ctx.moveTo(x - s, y + s * 0.5); ctx.lineTo(x - s * 0.3, y - s * 0.7);
    ctx.lineTo(x + s * 0.6, y - s * 0.4); ctx.lineTo(x + s, y + s * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,200,130,0.35)';
    ctx.beginPath(); ctx.moveTo(x - s * 0.3, y - s * 0.7); ctx.lineTo(x + s * 0.6, y - s * 0.4); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 700; i++) {
    const x = -WORLD_OFF + rng() * WORLD_W, y = -WORLD_OFF + rng() * WORLD_H;
    if (inLake(x, y) || nearTrack(x, y, TRACK_HALF_WIDTH + 8)) continue;
    ctx.strokeStyle = rng() < 0.75 ? 'rgba(70,120,60,0.55)' : 'rgba(255,170,200,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 8 - rng() * 6);
    ctx.moveTo(x, y); ctx.lineTo(x + 3, y - 7 - rng() * 6);
    ctx.stroke();
  }

  // --- the ribbon ---
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(46,32,20,0.45)';
  ctx.lineWidth = (TRACK_HALF_WIDTH + RUNOFF) * 2 + 26;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = '#bb905f';                       // ash runoff
  ctx.lineWidth = (TRACK_HALF_WIDTH + RUNOFF) * 2;
  ctx.stroke();
  for (let i = 0; i < 900; i++) {                    // runoff speckle
    const p = track.pts[Math.floor(rng() * track.N)];
    const lat = (rng() < 0.5 ? -1 : 1) * (TRACK_HALF_WIDTH + rng() * RUNOFF);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(90,64,38,0.3)' : 'rgba(255,230,180,0.28)';
    ctx.fillRect(p.x + p.nx * lat, p.y + p.ny * lat, 3.4, 3.4);
  }
  // Kerbs: white band, red dashes, asphalt over the middle.
  trackPath(ctx, track);
  ctx.strokeStyle = '#f4f1e8';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 30;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = '#d8342a';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 30;
  ctx.setLineDash([52, 52]);
  ctx.stroke();
  ctx.setLineDash([]);
  trackPath(ctx, track);
  ctx.strokeStyle = '#3d4149';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(255,178,92,0.07)';
  ctx.lineWidth = TRACK_HALF_WIDTH * 1.45;
  ctx.stroke();
  // Rubbered-in lines and centre dashes.
  for (const lat of [-40, 40]) {
    trackPath(ctx, track, lat);
    ctx.strokeStyle = 'rgba(18,18,22,0.20)';
    ctx.lineWidth = 17;
    ctx.stroke();
  }
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(255,244,214,0.55)';
  ctx.lineWidth = 5;
  ctx.setLineDash([36, 46]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const lat of [-TRACK_HALF_WIDTH + 5, TRACK_HALF_WIDTH - 5]) {
    trackPath(ctx, track, lat);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  for (let i = 0; i < 1100; i++) {
    const p = track.pts[Math.floor(rng() * track.N)];
    const lat = (rng() - 0.5) * TRACK_HALF_WIDTH * 1.9;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(p.x + p.nx * lat, p.y + p.ny * lat, 3, 3);
  }

  // Start/finish checkerboard + grid slots.
  const start = track.posAt(0, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const cols = 12, cell = (TRACK_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < 2; r++) for (let cIdx = 0; cIdx < cols; cIdx++) {
    ctx.fillStyle = (r + cIdx) % 2 ? '#14161a' : '#f6f3ea';
    ctx.fillRect(-cell / 2 + r * cell - cell / 2, -TRACK_HALF_WIDTH + cIdx * cell, cell, cell);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), side = slot % 2 === 0 ? -44 : 44;
    ctx.strokeRect(-64 - row * 86 - 30, side - 24, 60, 48);
  }
  ctx.restore();

  // Boost pads (base; the pulse is drawn live).
  for (const pad of BOOST_PADS) drawPad(ctx, track.fractionPos(pad.frac, pad.lateral), 1);

  // Item-row ground rings.
  for (const frac of ITEM_ROWS) {
    for (const lateral of ITEM_LATERALS) {
      const p = track.fractionPos(frac, lateral);
      ctx.strokeStyle = 'rgba(64,224,208,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 30, 20, p.angle, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Tyre wall at the runoff edge.
  for (let i = 0; i < track.N; i += 17) {
    const p = track.pts[i];
    for (const side of [-1, 1]) {
      const x = p.x + p.nx * side * (TRACK_HALF_WIDTH + RUNOFF + 6);
      const y = p.y + p.ny * side * (TRACK_HALF_WIDTH + RUNOFF + 6);
      ctx.fillStyle = 'rgba(40,26,14,0.35)';
      ctx.beginPath(); ctx.ellipse(x + 3, y + 5, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = (i / 17) % 2 ? '#e8e2d4' : '#c93327';
      ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c2f36';
      ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Festival lanterns along the edges.
  for (let i = 8; i < track.N; i += 34) {
    const p = track.pts[i];
    const side = (i / 34) % 2 ? 1 : -1;
    const x = p.x + p.nx * side * (TRACK_HALF_WIDTH + 52);
    const y = p.y + p.ny * side * (TRACK_HALF_WIDTH + 52);
    ctx.strokeStyle = '#4a3421';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x, y - 14); ctx.stroke();
    const glow = ctx.createRadialGradient(x, y - 20, 2, x, y - 20, 30);
    glow.addColorStop(0, 'rgba(255,190,80,0.85)');
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y - 20, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = (i / 34) % 3 ? '#ff9d2e' : '#ff5d47';
    ctx.beginPath(); ctx.ellipse(x, y - 20, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe6b0';
    ctx.beginPath(); ctx.ellipse(x, y - 20, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Bamboo gate posts (beams are drawn live, over the karts).
  for (const frac of GATES) {
    for (const side of [-1, 1]) {
      const p = track.fractionPos(frac, side * (TRACK_HALF_WIDTH + 26));
      ctx.fillStyle = 'rgba(40,26,14,0.4)';
      ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 6, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7fa653';
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a8c97a';
      ctx.beginPath(); ctx.arc(p.x - 3, p.y - 3, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#55703a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.stroke();
    }
  }
  return canvas;
}

function drawPad(ctx, p, alpha) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath(); ctx.roundRect(-46, -34, 92, 68, 12); ctx.fill();
  ctx.fillStyle = '#ffb400';
  ctx.beginPath(); ctx.roundRect(-40, -28, 80, 56, 9); ctx.fill();
  ctx.strokeStyle = '#fff7e0';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (const ox of [-24, 2, 28]) {
    ctx.beginPath();
    ctx.moveTo(ox - 12, -18); ctx.lineTo(ox + 8, 0); ctx.lineTo(ox - 12, 18);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- particles ----------
export function spawnParticle(state, opts) {
  state.particles.push({
    x: opts.x, y: opts.y,
    vx: opts.vx || 0, vy: opts.vy || 0,
    life: opts.life || 0.6, maxLife: opts.life || 0.6,
    size: opts.size || 6, color: opts.color || '#ffffff',
    shape: opts.shape || 'circle', rot: opts.rot || 0,
    vr: opts.vr || 0, drag: opts.drag ?? 1.6, grow: opts.grow || 0,
  });
  if (state.particles.length > 700) state.particles.splice(0, state.particles.length - 700);
}

export function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) { state.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    const d = Math.exp(-p.drag * dt);
    p.vx *= d; p.vy *= d;
    p.rot += p.vr * dt;
    p.size += p.grow * dt;
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const t = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = t * 0.9;
    ctx.fillStyle = p.color;
    if (p.shape === 'rect') {
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else if (p.shape === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.6, p.size * (0.5 + t * 0.5)), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- karts ----------
function drawKart(ctx, state, kart) {
  const { def } = kart;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow.
  ctx.fillStyle = 'rgba(30,20,12,0.4)';
  ctx.beginPath(); ctx.ellipse(4, 7, 30, 20, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);

  // Boost flames.
  if (kart.boostT > 0 || kart.starT > 0) {
    const flick = 26 + Math.sin(state.time * 46 + kart.index * 3) * 9;
    for (const oy of [-9, 9]) {
      const flame = ctx.createLinearGradient(-24, oy, -24 - flick - 16, oy);
      flame.addColorStop(0, '#fff3b0');
      flame.addColorStop(0.4, '#ff9d2e');
      flame.addColorStop(1, 'rgba(255,60,30,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-23, oy - 5); ctx.lineTo(-24 - flick - 16, oy); ctx.lineTo(-23, oy + 5);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wheels (front pair steers).
  ctx.fillStyle = '#17191e';
  for (const [wx, wy, front] of [[16, -18, 1], [16, 18, 1], [-17, -18, 0], [-17, 18, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis);
    ctx.beginPath(); ctx.roundRect(-8, -5, 16, 10, 4); ctx.fill();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17191e';
    ctx.restore();
  }

  // Body: nose, side pods, main shell, stripe.
  ctx.fillStyle = def.body;
  ctx.beginPath(); ctx.roundRect(-23, -16, 47, 32, 11); ctx.fill();
  ctx.beginPath(); ctx.ellipse(23, 0, 12, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.beginPath(); ctx.roundRect(-14, -19, 26, 7, 3); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-14, 12, 26, 7, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-20, -3, 40, 6);
  // Spoiler.
  ctx.fillStyle = def.trim;
  ctx.beginPath(); ctx.roundRect(-29, -19, 8, 38, 3); ctx.fill();
  ctx.fillStyle = def.body;
  ctx.fillRect(-29, -19, 8, 6); ctx.fillRect(-29, 13, 8, 6);
  // Cockpit + driver.
  ctx.fillStyle = '#22252c';
  ctx.beginPath(); ctx.ellipse(-5, 0, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.beginPath(); ctx.ellipse(-9, 0, 8, 9, 0, 0, Math.PI * 2); ctx.fill();   // torso
  ctx.fillStyle = def.helmet;
  ctx.beginPath(); ctx.arc(-1, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.body;
  ctx.beginPath(); ctx.arc(-1, 0, 9, -0.7, 0.7); ctx.fill();                  // helmet stripe
  ctx.fillStyle = '#1b2a3a';
  ctx.beginPath(); ctx.ellipse(4, 0, 4.5, 6.5, 0, 0, Math.PI * 2); ctx.fill(); // visor
  // Steering wheel.
  ctx.strokeStyle = '#14161a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(9, 0, 5.5, 0, Math.PI * 2); ctx.stroke();
  // Number roundel on the nose.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(17, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c1f26';
  ctx.font = '900 11px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(def.number), 17, 0.5);
  ctx.restore();

  // Shield bubble / starburst aura, in world space.
  if (kart.shieldT > 0) {
    const pulse = 40 + Math.sin(state.time * 6 + kart.index) * 3;
    ctx.fillStyle = 'rgba(70,210,255,0.16)';
    ctx.strokeStyle = 'rgba(120,230,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(kart.x, kart.y, pulse - 6, state.time * 2, state.time * 2 + 1.6); ctx.stroke();
  }
  if (kart.starT > 0) {
    const hues = ['#ff5d47', '#ffb400', '#57e65c', '#2fd4ff', '#b46bff'];
    hues.forEach((color, i) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.75;
      const a0 = state.time * 7 + i * (Math.PI * 2 / hues.length);
      ctx.beginPath(); ctx.arc(kart.x, kart.y, 38, a0, a0 + 0.85); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
}

function drawItemBox(ctx, state, box) {
  if (!box.active) return;
  const bob = Math.sin(state.time * 3.2 + box.phase) * 5;
  ctx.fillStyle = 'rgba(30,20,12,0.35)';
  ctx.beginPath(); ctx.ellipse(box.x + 3, box.y + 16, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(box.x, box.y + bob - 8);
  ctx.rotate(Math.sin(state.time * 2.2 + box.phase) * 0.22);
  const grad = ctx.createLinearGradient(-20, -20, 20, 20);
  grad.addColorStop(0, '#ffe27a');
  grad.addColorStop(0.5, '#ffb400');
  grad.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-20, -20, 40, 40, 9); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,168,168,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-14, -14, 28, 28, 6); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1);
  ctx.restore();
}

function drawRocket(ctx, state, rocket) {
  ctx.save();
  ctx.translate(rocket.x, rocket.y);
  ctx.rotate(rocket.angle);
  const flick = 18 + Math.sin(state.time * 52) * 7;
  const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
  flame.addColorStop(0, '#fff3b0');
  flame.addColorStop(1, 'rgba(255,70,30,0)');
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.moveTo(-13, -5); ctx.lineTo(-14 - flick, 0); ctx.lineTo(-13, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e63b2e';
  ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(-20, -15); ctx.lineTo(-17, -4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-20, 15); ctx.lineTo(-17, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2f2f2';
  ctx.beginPath(); ctx.roundRect(-15, -8, 30, 16, 8); ctx.fill();
  ctx.fillStyle = '#e63b2e';
  ctx.beginPath(); ctx.ellipse(14, 0, 9, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2fd4ff';
  ctx.beginPath(); ctx.arc(3, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawGateBeam(ctx, state, frac, isStart) {
  const a = state.track.fractionPos(frac, -(TRACK_HALF_WIDTH + 26));
  const b = state.track.fractionPos(frac, TRACK_HALF_WIDTH + 26);
  const mid = state.track.fractionPos(frac, 0);
  if (Math.hypot(mid.x - state.camera.x, mid.y - state.camera.y) > 1050) return;
  ctx.strokeStyle = '#6d9a4a';
  ctx.lineWidth = isStart ? 15 : 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mid.x, mid.y, b.x, b.y); ctx.stroke();
  // Hanging lanterns + pennants along the beam.
  const colors = ['#ff5d47', '#ffb400', '#2fd4c8', '#ff8ac2', '#ffe27a'];
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath(); ctx.ellipse(x, y, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    ctx.beginPath(); ctx.ellipse(x, y, 3.4, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (isStart) {
    ctx.save();
    ctx.translate(mid.x, mid.y);
    ctx.rotate(mid.angle);
    ctx.fillStyle = '#221a33';
    ctx.strokeStyle = '#ffb400';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-24, -118, 48, 236, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd91e';
    ctx.font = '900 25px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save();
    ctx.rotate(Math.PI / 2);
    ctx.fillText('BROMO DUST GP', 0, 1);
    ctx.restore();
    ctx.restore();
  }
}

// Full frame: world through the heading-up camera, then screen-space light.
export function drawScene(ctx, state) {
  const cam = state.camera;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#3a2b52');
  sky.addColorStop(0.55, '#7a4a4a');
  sky.addColorStop(1, '#4a3428');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
  ctx.translate(VIEW_W / 2 + shakeX, VIEW_H / 2 + 46 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.rotate(-cam.angle - Math.PI / 2);
  ctx.translate(-cam.x, -cam.y);

  ctx.drawImage(state.worldCanvas, -WORLD_OFF, -WORLD_OFF);

  // Boost pad pulse.
  for (const pad of BOOST_PADS) {
    const p = state.track.fractionPos(pad.frac, pad.lateral);
    if (Math.hypot(p.x - cam.x, p.y - cam.y) < 900) {
      drawPad(ctx, p, 0.35 + 0.3 * Math.sin(state.time * 7));
    }
  }

  // Ash slicks.
  for (const slick of state.slicks) {
    ctx.fillStyle = 'rgba(24,24,32,0.88)';
    ctx.beginPath(); ctx.ellipse(slick.x, slick.y, slick.r + 8, slick.r - 2, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(90,200,255,0.28)';
    ctx.beginPath(); ctx.ellipse(slick.x - 8, slick.y - 7, 15, 7, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,200,0.22)';
    ctx.beginPath(); ctx.ellipse(slick.x + 10, slick.y + 8, 12, 6, 0.6, 0, Math.PI * 2); ctx.fill();
  }

  for (const box of state.boxes) drawItemBox(ctx, state, box);
  drawParticles(ctx, state);
  for (const rocket of state.rockets) drawRocket(ctx, state, rocket);

  const sorted = [...state.karts].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const kart of sorted) drawKart(ctx, state, kart);

  GATES.forEach((frac, i) => drawGateBeam(ctx, state, frac, i === 0));

  // Name labels, counter-rotated so they always read upright.
  const camRot = -cam.angle - Math.PI / 2;
  ctx.font = '800 15px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const kart of state.karts) {
    if (Math.hypot(kart.x - cam.x, kart.y - cam.y) > 760) continue;
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.rotate(-camRot);
    const label = kart.isPlayer ? 'YOU' : kart.def.name;
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = kart.isPlayer ? 'rgba(255,180,0,0.92)' : 'rgba(20,18,34,0.72)';
    ctx.beginPath(); ctx.roundRect(-w / 2, -58, w, 21, 10); ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#2a1a05' : '#ffffff';
    ctx.fillText(label, 0, -47);
    if (kart.isPlayer) {
      const bounce = Math.sin(state.time * 6) * 3;
      ctx.fillStyle = '#ffb400';
      ctx.beginPath();
      ctx.moveTo(-8, -36 + bounce); ctx.lineTo(8, -36 + bounce); ctx.lineTo(0, -27 + bounce);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();

  // Dusk light + vignette + boost speed streaks (screen space).
  const warm = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  warm.addColorStop(0, 'rgba(255,140,60,0.10)');
  warm.addColorStop(0.6, 'rgba(255,140,60,0)');
  warm.addColorStop(1, 'rgba(40,20,70,0.14)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(16,8,24,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const player = state.karts[0];
  if ((player.boostT > 0 || player.starT > 0) && state.phase === 'racing') {
    ctx.strokeStyle = 'rgba(255,240,200,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const y = ((i * 173 + state.time * 900) % VIEW_H);
      const side = i % 2 ? VIEW_W - 30 - (i * 37) % 90 : 30 + (i * 53) % 90;
      ctx.beginPath();
      ctx.moveTo(side, y);
      ctx.lineTo(side + (i % 2 ? 26 : -26), y + 64);
      ctx.stroke();
    }
  }
  void forwardSpeed;
}
