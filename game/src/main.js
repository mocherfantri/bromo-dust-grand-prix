// Bromo Dust Grand Prix — main orchestration.
// Eight karts race a volcanic caldera circuit at dusk: drift for
// mini-boosts, grab item crates (Dust Boost, Caldera Shield, Ash Slick,
// Seeker Rocket, Starburst), ride the boost pads and cross the line first
// over 1, 3 or 5 laps against seven AI rivals who drift, shove and use
// items of their own. Static and offline: canvas + WebAudio, no network.

import { VIEW_W, VIEW_H, ITEMS, PLAYER_MAX_SPEED, makeRng, clamp, angleDiff, formatTime } from './config.js';
import { buildTrack, BOOST_PADS } from './track.js';
import { makeKarts, placeGrid, forwardSpeed, speedOf } from './karts.js';
import { stepKart, collideKarts } from './physics.js';
import { makeItemBoxes, useItem, updateItems } from './items.js';
import { buildWorld, drawScene, spawnParticle, updateParticles } from './render.js';
import { drawHUD, drawTitle, drawHelp, drawCountdown, drawPause, drawResults } from './hud.js';
import { makeInput } from './input.js';
import { audio } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;

const track = buildTrack();
const state = {
  track,
  worldCanvas: buildWorld(track),
  karts: makeKarts(track),
  boxes: makeItemBoxes(track),
  slicks: [], rockets: [], particles: [],
  rng: makeRng(seed * 7919 + 13),
  phase: 'title',           // title | countdown | racing | paused | finished
  showHelp: false,
  laps: [1, 3, 5].includes(Number(params.get('laps'))) ? Number(params.get('laps')) : 3,
  assist: true,
  time: 0, raceTime: 0, currentLapTime: 0, bestLap: null,
  countdown: 0, lastBeep: 9,
  message: null, wrongWay: false, shake: 0,
  camera: { x: 0, y: 0, angle: 0, zoom: 0.62 },
  buttons: [], mouse: { x: 0, y: 0 },
  results: [], playerLapSeen: 1,
  shotFreeze: false,
};
const player = state.karts[0];

function setMessage(text, sub = '', dur = 2.2, color = undefined) {
  state.message = { text, sub, at: state.time, until: state.time + dur, color };
}

function resetRace() {
  placeGrid(track, state.karts);
  for (const kart of state.karts) {
    kart.itemDelay = 0;
    kart.aiOffset = (kart.index - 3.5) * 9;
    kart.aiOffsetTarget = kart.aiOffset;
    kart.aiTimer = state.rng() * 2;
    kart.controls = { throttle: 0, brake: 0, steer: 0, drift: false };
  }
  state.boxes = makeItemBoxes(track);
  state.slicks = [];
  state.rockets = [];
  state.particles = [];
  state.raceTime = 0;
  state.currentLapTime = 0;
  state.bestLap = null;
  state.message = null;
  state.results = [];
  state.wrongWay = false;
  state.shake = 0;
  state.playerLapSeen = 1;
  updateRanks();
  const mid = track.posAt(-16, 0);
  state.camera = { x: mid.x, y: mid.y, angle: mid.angle, zoom: 0.62 };
}

function startRace() {
  audio.init();
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.lastBeep = 9;
  state.showHelp = false;
  if (statusEl) statusEl.textContent = 'Race starting. Countdown.';
}

function toTitle() {
  resetRace();
  state.phase = 'title';
  state.showHelp = false;
}

function updateRanks() {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.rank = i + 1; });
  return sorted;
}

function computeResults() {
  return updateRanks().map((kart) => {
    let timeText;
    if (kart.finished) timeText = formatTime(kart.finishTime);
    else {
      const gapSamples = Math.max(0, player.progress - kart.progress);
      const gapSeconds = gapSamples * track.spacing / Math.max(320, speedOf(kart));
      timeText = `+${gapSeconds.toFixed(1)}s`;
    }
    return { kart, timeText };
  });
}

function burst(x, y, colors, count, speed = 260, size = 7, shape = 'circle') {
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    const v = speed * (0.3 + state.rng() * 0.9);
    spawnParticle(state, {
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + state.rng() * 0.7, size: size * (0.6 + state.rng() * 0.8),
      color: colors[i % colors.length], shape,
      rot: state.rng() * 6.3, vr: (state.rng() - 0.5) * 10,
    });
  }
}

// ---------- controls ----------
function playerControls() {
  const throttle = input.isHeld('KeyW', 'ArrowUp') ? 1 : 0;
  const brake = input.isHeld('KeyS', 'ArrowDown') ? 1 : 0;
  let steer = 0;
  if (input.isHeld('KeyA', 'ArrowLeft')) steer -= 1;
  if (input.isHeld('KeyD', 'ArrowRight')) steer += 1;
  const drift = input.isHeld('ShiftLeft', 'ShiftRight');
  if (state.assist && throttle > 0 && player.spinT <= 0) {
    // Gentle help: aim at a point up the centre line. Manual steering
    // always wins; the assist only fills in or softens.
    const target = track.posAt(player.progress + 22 + Math.abs(forwardSpeed(player)) * 0.045, 0);
    const want = Math.atan2(target.y - player.y, target.x - player.x);
    const assistSteer = clamp(angleDiff(player.angle, want) * 1.7, -1, 1);
    steer = steer === 0 ? assistSteer * 0.92 : clamp(steer + assistSteer * 0.32, -1, 1);
  }
  player.controls = { throttle, brake, steer, drift };
}

function aiControls(kart, dt) {
  const speed = forwardSpeed(kart);
  kart.aiTimer -= dt;
  if (kart.aiTimer <= 0) {
    kart.aiTimer = 1.6 + state.rng() * 2.4;
    kart.aiOffsetTarget = (state.rng() - 0.5) * 96;
  }
  kart.aiOffset += (kart.aiOffsetTarget - kart.aiOffset) * Math.min(1, dt * 0.8);
  let offset = kart.aiOffset;

  // Swerve around ash slicks and slower karts just ahead.
  for (const slick of state.slicks) {
    const dx = slick.x - kart.x, dy = slick.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (ahead > 30 && ahead < 190 && Math.hypot(dx, dy) < 200) {
      offset += (kart.lateral > slickLateral(slick) ? 62 : -62);
    }
  }
  for (const other of state.karts) {
    if (other === kart) continue;
    const gap = other.progress - kart.progress;
    if (gap > 1 && gap < 9 && Math.abs(other.lateral - kart.lateral) < 40) {
      offset += kart.lateral >= other.lateral ? 55 : -55;
    }
  }
  offset = clamp(offset, -68, 68);

  const lookahead = 16 + Math.abs(speed) * 0.055;
  const target = track.posAt(kart.progress + lookahead, offset);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleDiff(kart.angle, want);
  const steer = clamp(diff * 2.1, -1, 1);

  const curve = track.at(kart.progress + 34).curve;
  const topSpeed = aiTopSpeed(kart);
  const cornerSpeed = topSpeed * clamp(1.08 - curve * 0.88, 0.42, 1);
  const throttle = speed < cornerSpeed ? 1 : 0;
  const brake = speed > cornerSpeed + 55 ? 0.75 : 0;
  const drift = curve > 0.52 && speed > 335 && Math.abs(diff) > 0.32;
  kart.controls = { throttle, brake, steer, drift };

  // Item use: think a moment, then fire when it makes sense.
  if (kart.item && kart.spinT <= 0) {
    kart.itemDelay -= dt;
    if (kart.itemDelay <= 0) {
      const key = kart.item;
      const someoneAhead = state.karts.some((o) => o !== kart && o.progress > kart.progress && o.progress - kart.progress < 90);
      const clearStraight = curve < 0.3;
      const use = key === 'shield' || key === 'star'
        || (key === 'rocket' && someoneAhead)
        || (key === 'boost' && clearStraight)
        || (key === 'oil' && state.rng() < 0.6);
      if (use) handleItemEvent(useItem(state, kart));
      else kart.itemDelay = 0.5;
    }
  }
}

function slickLateral(slick) {
  return track.nearest(slick.x, slick.y).lateral;
}

function aiTopSpeed(kart) {
  // Light rubber-banding keeps the pack honest without teleporting anyone.
  const gap = player.progress - kart.progress;
  const band = clamp(1 + gap * 0.00042, 0.945, 1.05);
  return Math.min(PLAYER_MAX_SPEED * 0.965 * kart.def.skill * band, 545);
}

function handleItemEvent(event) {
  if (!event) return;
  const { kart, key } = event;
  if (kart.isPlayer) {
    audio.useItem(key);
    if (key === 'rocket') setMessage('SEEKER ROCKET AWAY!', '', 1.4, '#ff8a9a');
    else if (key === 'star') setMessage('STARBURST!', 'Fast and untouchable', 1.6, '#ffd91e');
  } else if (Math.hypot(kart.x - player.x, kart.y - player.y) < 620) {
    audio.useItem(key);
  }
  if (key === 'boost' || key === 'star') {
    burst(kart.x, kart.y, ['#ffb400', '#ff7a1a', '#fff3b0'], 14, 200, 6);
  }
}

function handleWorldEvents(events) {
  for (const event of events) {
    if (event.type === 'pickup') {
      burst(event.x, event.y, ['#ffe27a', '#ffb400', '#7df0e2'], 16, 220, 6);
      if (event.kart.isPlayer) {
        audio.pickup();
        setMessage(ITEMS[event.key].label.toUpperCase() + '!', 'SPACE / E / click to use', 1.8, ITEMS[event.key].color);
      }
    } else if (event.type === 'spun') {
      burst(event.kart.x, event.kart.y, ['#ffffff', '#ffd91e', '#ff8a1e'], 18, 280, 6, 'spark');
      if (event.kart.isPlayer) {
        audio.spin();
        state.shake = Math.max(state.shake, 0.55);
        setMessage('SPUN OUT!', '', 1.4, '#ff5d47');
      } else if (event.by && event.by.isPlayer) {
        setMessage(`${event.kart.def.name} SPUN!`, '', 1.4, '#7df0e2');
        audio.spin();
      }
    } else if (event.type === 'shieldBreak') {
      burst(event.kart.x, event.kart.y, ['#2fd4ff', '#ffffff'], 20, 300, 6, 'spark');
      if (event.kart.isPlayer) { audio.shieldBreak(); setMessage('SHIELD DOWN!', '', 1.3, '#2fd4ff'); }
    } else if (event.type === 'explosion') {
      burst(event.x, event.y, ['#ff5d47', '#ffb400', '#fff3b0', '#555560'], 30, 380, 9);
      if (Math.hypot(event.x - player.x, event.y - player.y) < 700) {
        audio.explosion();
        state.shake = Math.max(state.shake, 0.4);
      }
    } else if (event.type === 'rocketTrail') {
      spawnParticle(state, {
        x: event.x, y: event.y, life: 0.55, size: 6,
        color: 'rgba(242,242,242,0.85)', grow: 14,
      });
    }
  }
}

function emitKartParticles(kart, dt) {
  const speed = speedOf(kart);
  const backX = kart.x - Math.cos(kart.angle) * 26;
  const backY = kart.y - Math.sin(kart.angle) * 26;
  if (kart.drifting && speed > 200) {
    const tierColor = kart.driftCharge > 0.85 ? '#ff5d47' : kart.driftCharge > 0.38 ? '#ffb400' : '#7df0e2';
    for (const side of [-1, 1]) {
      spawnParticle(state, {
        x: kart.x - Math.cos(kart.angle) * 18 - Math.sin(kart.angle) * side * 17,
        y: kart.y - Math.sin(kart.angle) * 18 + Math.cos(kart.angle) * side * 17,
        vx: -kart.vx * 0.25 + (state.rng() - 0.5) * 90,
        vy: -kart.vy * 0.25 + (state.rng() - 0.5) * 90,
        life: 0.55, size: 8, color: 'rgba(240,240,245,0.8)', grow: 22,
      });
      spawnParticle(state, {
        x: backX, y: backY,
        vx: -kart.vx * 0.5 + (state.rng() - 0.5) * 160,
        vy: -kart.vy * 0.5 + (state.rng() - 0.5) * 160,
        life: 0.32, size: 4, color: tierColor, shape: 'spark', drag: 0.6,
      });
    }
  }
  if (kart.offroad && speed > 130) {
    spawnParticle(state, {
      x: backX + (state.rng() - 0.5) * 26, y: backY + (state.rng() - 0.5) * 26,
      vx: -kart.vx * 0.35, vy: -kart.vy * 0.35,
      life: 0.8, size: 10 + state.rng() * 8,
      color: 'rgba(222,186,132,0.85)', grow: 20,
    });
  }
  if ((kart.boostT > 0 || kart.starT > 0) && speed > 200) {
    spawnParticle(state, {
      x: backX, y: backY,
      vx: -kart.vx * 0.45 + (state.rng() - 0.5) * 70,
      vy: -kart.vy * 0.45 + (state.rng() - 0.5) * 70,
      life: 0.4, size: 7,
      color: kart.starT > 0 ? ['#ff5d47', '#ffd91e', '#57e65c', '#2fd4ff'][Math.floor(state.time * 14 + kart.index) % 4] : '#ff9d2e',
      grow: 8,
    });
  }
  void dt;
}

function finishPlayer() {
  player.finished = true;
  player.finishTime = state.raceTime;
  updateRanks();
  state.results = computeResults();
  state.phase = 'finished';
  audio.fanfare();
  audio.engine(0, false, false);
  if (player.rank <= 3) {
    burst(player.x, player.y, ['#ff5d47', '#ffb400', '#57e65c', '#2fd4ff', '#ff8ac2'], 90, 430, 8, 'rect');
  }
  if (statusEl) statusEl.textContent = `Finished ${player.rank} of 8 in ${formatTime(state.raceTime)}.`;
}

function updateRace(dt) {
  state.raceTime += dt;
  state.currentLapTime += dt;
  playerControls();
  for (const kart of state.karts) if (!kart.isPlayer) aiControls(kart, dt);

  for (const kart of state.karts) {
    const top = kart.isPlayer ? PLAYER_MAX_SPEED : aiTopSpeed(kart);
    const events = stepKart(track, kart, dt, top);
    if (events.driftBoost && kart.isPlayer) {
      audio.driftBoost(events.driftBoost);
      setMessage(events.driftBoost === 2 ? 'DRIFT BOOST!' : 'Mini-boost!', '', 1.0, '#ffb400');
    }
    if (events.hitWall && kart.isPlayer) {
      audio.bump();
      state.shake = Math.max(state.shake, 0.45);
    }
    emitKartParticles(kart, dt);
  }

  for (const event of collideKarts(state.karts, dt)) {
    if (event.spun) handleWorldEvents([{ type: 'spun', kart: event.spun, by: event.by }]);
    else if (event.shieldBreak) handleWorldEvents([{ type: 'shieldBreak', kart: event.shieldBreak }]);
    else if (event.a && (event.a.isPlayer || event.b.isPlayer)) {
      audio.bump();
      state.shake = Math.max(state.shake, 0.3);
    }
  }

  // Boost pads.
  for (const pad of BOOST_PADS) {
    const p = track.fractionPos(pad.frac, pad.lateral);
    for (const kart of state.karts) {
      if (kart.padCooldown > 0 || kart.spinT > 0) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 60) {
        kart.boostT = Math.max(kart.boostT, 1.3);
        kart.padCooldown = 1.4;
        if (kart.isPlayer) {
          audio.driftBoost(2);
          setMessage('BOOST PAD!', '', 0.9, '#ff9d2e');
        }
        burst(kart.x, kart.y, ['#ffb400', '#fff3b0'], 10, 190, 6);
      }
    }
  }

  handleWorldEvents(updateItems(state, dt));
  updateRanks();

  // Lap + finish bookkeeping.
  for (const kart of state.karts) {
    if (!kart.finished && kart.progress >= state.laps * track.N) {
      if (kart.isPlayer) { finishPlayer(); return; }
      kart.finished = true;
      kart.finishTime = state.raceTime;
      setMessage(`${kart.def.name} finished!`, '', 1.6, '#ffd98a');
    }
  }
  if (player.lap > state.playerLapSeen && player.lap <= state.laps) {
    const lapTime = state.currentLapTime;
    if (state.bestLap == null || lapTime < state.bestLap) state.bestLap = lapTime;
    state.currentLapTime = 0;
    state.playerLapSeen = player.lap;
    if (player.lap === state.laps) {
      setMessage('FINAL LAP!', `Last lap ${formatTime(lapTime)}`, 2.4, '#ff5d47');
      audio.lap(true);
    } else {
      setMessage(`LAP ${player.lap}/${state.laps}`, `Last lap ${formatTime(lapTime)}`, 2.2);
      audio.lap(false);
    }
  }

  const tangent = track.pts[player.lastIndex];
  const headingDot = Math.cos(player.angle) * tangent.tx + Math.sin(player.angle) * tangent.ty;
  state.wrongWay = headingDot < -0.35 && forwardSpeed(player) > 90;

  // Camera: ahead of the player, heading-up, easing with speed.
  const lookX = player.x + player.vx * 0.16;
  const lookY = player.y + player.vy * 0.16;
  const ease = Math.min(1, dt * 5.5);
  state.camera.x += (lookX - state.camera.x) * ease;
  state.camera.y += (lookY - state.camera.y) * ease;
  state.camera.angle += angleDiff(state.camera.angle, player.angle) * Math.min(1, dt * 4.2);
  const targetZoom = 0.90 - clamp(speedOf(player) / 790, 0, 1) * 0.15;
  state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 2.5);

  audio.engine(clamp(speedOf(player) / 790, 0, 1), true, player.drifting);
  audio.music(dt, true);
}

function handleButton(id) {
  audio.init();
  audio.click();
  if (id === 'start' || id === 'again' || id === 'restart') startRace();
  else if (id === 'help') state.showHelp = true;
  else if (id === 'closeHelp') state.showHelp = false;
  else if (id === 'assist') state.assist = !state.assist;
  else if (id === 'resume') state.phase = 'racing';
  else if (id === 'title') toTitle();
  else if (id.startsWith('laps:')) state.laps = Number(id.slice(5));
}

function update(dt) {
  state.mouse = input.mouse;
  if (input.anyGesture) audio.init();

  // Clicks: buttons first; a bare click in a race fires the item.
  for (const click of input.clicks) {
    const hit = state.buttons.find((b) =>
      click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
    if (hit) handleButton(hit.id);
    else if (state.phase === 'racing' && !state.showHelp) handleItemEvent(useItem(state, player));
  }

  if (input.wasPressed('KeyM')) {
    const muted = audio.toggleMute();
    setMessage(muted ? 'MUTED' : 'SOUND ON', '', 1.1, '#ffd98a');
  }
  if (input.wasPressed('KeyT')) {
    state.assist = !state.assist;
    setMessage(`STEERING ASSIST ${state.assist ? 'ON' : 'OFF'}`, '', 1.2, '#7df0e2');
  }
  if (input.wasPressed('KeyH')) state.showHelp = !state.showHelp;
  if (state.showHelp) {
    if (input.wasPressed('Escape', 'Enter')) state.showHelp = false;
    input.endFrame();
    return;
  }

  if (state.phase === 'title') {
    const mid = track.posAt(-16, 0);
    state.camera.x = mid.x;
    state.camera.y = mid.y;
    state.camera.angle = mid.angle + Math.sin(state.time * 0.16) * 0.16;
    state.camera.zoom = 0.62;
    if (input.wasPressed('Enter', 'Space')) startRace();
    audio.music(dt, true);
  } else if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    if (n !== state.lastBeep && n >= 1 && n <= 3) {
      state.lastBeep = n;
      audio.countBeep(false);
    }
    playerControls();
    audio.engine(player.controls.throttle * 0.45, true, false);
    const mid = track.posAt(-10, 0);
    state.camera.x += (mid.x - state.camera.x) * Math.min(1, dt * 3);
    state.camera.y += (mid.y - state.camera.y) * Math.min(1, dt * 3);
    state.camera.angle += angleDiff(state.camera.angle, mid.angle) * Math.min(1, dt * 3);
    state.camera.zoom += (0.66 - state.camera.zoom) * Math.min(1, dt * 2);
    if (state.countdown <= 0) {
      state.phase = 'racing';
      state.raceTime = 0;
      state.currentLapTime = 0;
      setMessage('GO!', '', 1.1, '#57e65c');
      audio.countBeep(true);
      if (statusEl) statusEl.textContent = 'Go! Race in progress.';
    }
    if (input.wasPressed('KeyR')) startRace();
  } else if (state.phase === 'racing') {
    if (input.wasPressed('Space', 'KeyE')) handleItemEvent(useItem(state, player));
    if (input.wasPressed('KeyP', 'Escape')) {
      state.phase = 'paused';
      audio.engine(0, false, false);
    } else if (input.wasPressed('KeyR')) startRace();
    else updateRace(dt);
  } else if (state.phase === 'paused') {
    if (input.wasPressed('KeyP', 'Escape', 'Enter')) state.phase = 'racing';
    else if (input.wasPressed('KeyR')) startRace();
  } else if (state.phase === 'finished') {
    if (input.wasPressed('KeyR', 'Enter')) startRace();
    if (player.rank === 1 && state.rng() < dt * 2.2) {
      burst(player.x + (state.rng() - 0.5) * 500, player.y + (state.rng() - 0.5) * 320,
        ['#ff5d47', '#ffb400', '#57e65c', '#2fd4ff'], 22, 300, 7, 'rect');
    }
    state.camera.zoom += (0.72 - state.camera.zoom) * Math.min(1, dt);
  }

  updateParticles(state, dt);
  state.shake = Math.max(0, state.shake - dt * 1.8);
  input.endFrame();
}

function draw() {
  state.buttons = [];
  drawScene(ctx, state);
  if (state.phase === 'title') {
    drawTitle(ctx, state);
  } else {
    drawHUD(ctx, state);
    if (state.phase === 'countdown') drawCountdown(ctx, state);
    else if (state.phase === 'paused') drawPause(ctx, state);
    else if (state.phase === 'finished') drawResults(ctx, state);
  }
  if (state.showHelp) {
    state.buttons = state.buttons.filter((b) => b.id === 'closeHelp');
    drawHelp(ctx, state);
  }
}

// ---------- boot ----------
resetRace();
const shot = params.get('shot');
if (shot) {
  setupShot(state, shot, { resetRace, setMessage, updateRanks, computeResults });
}
if (statusEl) statusEl.textContent = 'Bromo Dust Grand Prix. Press Enter or click Start Race.';

// Read-only snapshot for automated playtests and debugging.
window.__bdgp = () => ({
  phase: state.phase,
  laps: state.laps,
  assist: state.assist,
  muted: audio.muted,
  raceTime: state.raceTime,
  countdown: state.countdown,
  player: {
    rank: player.rank, lap: player.lap, item: player.item,
    progress: player.progress, speed: speedOf(player),
    finished: player.finished, drifting: player.drifting,
    shield: player.shieldT > 0, boost: player.boostT > 0,
    offroad: player.offroad, wrongWay: state.wrongWay,
  },
  standings: updateRanks().map((k) => k.def.name),
  results: state.results.map((r) => ({ name: r.kart.def.name, timeText: r.timeText })),
  rockets: state.rockets.length,
  slicks: state.slicks.length,
  boxesActive: state.boxes.filter((b) => b.active).length,
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 30);
  last = now;
  if (!state.shotFreeze) {
    state.time += dt;
    update(dt);
  }
  draw();
  window.__gameReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
