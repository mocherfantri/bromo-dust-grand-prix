// Kart state: one object per racer, placed on the start grid two-by-two
// behind the line, plus helpers to drop a kart at any point of the lap
// (used by the grid, by respawns and by the screenshot scenes).

import { RACERS } from './config.js';

// Grid slots: row 0 is the front. The player starts 4th, mid-pack, so the
// first lap is a fight through traffic rather than a solo time trial.
// Order here is grid order, not roster order.
const GRID_ORDER = [1, 2, 3, 0, 4, 5, 6, 7];   // Bima, Laras, Raka, YOU, ...

export function makeKarts(track) {
  const karts = RACERS.map((def, i) => ({
    def, index: i, isPlayer: !!def.player,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    steerVis: 0,               // visual front-wheel angle
    progress: 0,               // total samples from the start line (can be < 0)
    lastIndex: track.startIdx,
    lateral: 0, offroad: false,
    lap: 1, rank: i + 1,
    finished: false, finishTime: null,
    item: null, itemDelay: 0,  // held item key + AI think timer
    boostT: 0, shieldT: 0, starT: 0, spinT: 0, spinDir: 1,
    drifting: false, driftDir: 0, driftCharge: 0,
    padCooldown: 0, bumpCooldown: 0,
    aiOffset: 0, aiOffsetTarget: 0, aiTimer: 0,
    wheelSpin: 0, bobPhase: i * 1.37,
    controls: { throttle: 0, brake: 0, steer: 0, drift: false },
  }));
  placeGrid(track, karts);
  return karts;
}

export function placeGrid(track, karts) {
  GRID_ORDER.forEach((rosterIdx, slot) => {
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -44 : 44;
    const back = 64 + row * 86;                    // world units behind the line
    const progress = -back / track.spacing;
    placeAt(track, karts[rosterIdx], progress, side, 0);
    karts[rosterIdx].rank = slot + 1;
  });
}

// Put a kart at a lap progress (samples from the line, may exceed one lap)
// with a lateral offset and an initial forward speed.
export function placeAt(track, kart, progress, lateral, speed = 0) {
  const p = track.posAt(progress, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = p.tx * speed; kart.vy = p.ty * speed;
  kart.progress = progress;
  kart.lastIndex = track.indexAt(progress);
  kart.lateral = lateral;
  kart.offroad = false;
  kart.lap = Math.max(1, Math.floor(progress / track.N) + 1);
  kart.finished = false; kart.finishTime = null;
  kart.item = null; kart.boostT = 0; kart.shieldT = 0; kart.starT = 0;
  kart.spinT = 0; kart.drifting = false; kart.driftCharge = 0;
  kart.padCooldown = 0;
  return kart;
}

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
}

export function speedOf(kart) {
  return Math.hypot(kart.vx, kart.vy);
}
