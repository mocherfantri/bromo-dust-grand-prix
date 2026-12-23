// Kart physics: a bicycle-flavoured arcade model. Velocity is split into
// forward and lateral parts; lateral grip is strong normally and weak while
// drifting, which is what makes a drift slide and then bite. Also owns lap
// progress tracking (nearest spline sample, unwrapped) and the soft tyre
// wall at the edge of the ash runoff.

import { TRACK_HALF_WIDTH, RUNOFF, BOOST_MAX_SPEED, clamp } from './config.js';
import { forwardSpeed } from './karts.js';

export function stepKart(track, kart, dt, baseMaxSpeed) {
  const events = { driftBoost: 0, hitWall: false };
  const c = kart.controls;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;

  kart.boostT = Math.max(0, kart.boostT - dt);
  kart.shieldT = Math.max(0, kart.shieldT - dt);
  kart.starT = Math.max(0, kart.starT - dt);
  kart.padCooldown = Math.max(0, kart.padCooldown - dt);
  kart.bumpCooldown = Math.max(0, kart.bumpCooldown - dt);

  const boosting = kart.boostT > 0 || kart.starT > 0;
  let maxSpeed = boosting ? BOOST_MAX_SPEED : baseMaxSpeed;
  if (kart.offroad && !boosting) maxSpeed *= 0.55;

  if (kart.spinT > 0) {
    // Spun out by a rocket or a slick: rotate, bleed speed, no control.
    kart.spinT -= dt;
    kart.angle += kart.spinDir * 9.5 * dt;
    const damp = Math.exp(-2.6 * dt);
    kart.vx *= damp; kart.vy *= damp;
    kart.drifting = false; kart.driftCharge = 0;
  } else {
    // --- drift state ---
    const wantDrift = c.drift && Math.abs(c.steer) > 0.25 && fwd > 235 && !kart.offroad;
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDir = Math.sign(c.steer);
      kart.driftCharge = 0;
      // A little hop-kick sideways sells the initiation.
      kart.vx += -fy * kart.driftDir * 46;
      kart.vy += fx * kart.driftDir * 46;
    }
    if (kart.drifting) {
      if (!c.drift || fwd < 150) {
        // Release: a held drift pays out a mini-boost, longer = stronger.
        if (kart.driftCharge > 0.85) { kart.boostT = Math.max(kart.boostT, 1.15); events.driftBoost = 2; }
        else if (kart.driftCharge > 0.38) { kart.boostT = Math.max(kart.boostT, 0.55); events.driftBoost = 1; }
        kart.drifting = false; kart.driftCharge = 0;
      } else {
        kart.driftCharge += dt;
        if (Math.sign(c.steer) !== 0 && Math.sign(c.steer) !== kart.driftDir && Math.abs(c.steer) > 0.7) {
          kart.driftDir = Math.sign(c.steer);   // flick to the other lock
          kart.driftCharge *= 0.5;
        }
      }
    }

    // --- steering ---
    const speedFactor = clamp(Math.abs(fwd) / 230, 0, 1) * (1 - 0.28 * clamp(Math.abs(fwd) / BOOST_MAX_SPEED, 0, 1));
    let steerInput = c.steer;
    if (kart.drifting) steerInput = kart.driftDir * (0.72 + 0.38 * Math.abs(c.steer));
    const turnRate = kart.drifting ? 2.05 : 2.7;
    kart.angle += steerInput * turnRate * speedFactor * dt * (fwd < -8 ? -1 : 1);
    if (kart.drifting && Math.abs(fwd) > 60) {
      // Cap how far the nose can swing away from the velocity vector, so a
      // held drift carves an arc instead of spinning the kart around.
      const velAngle = Math.atan2(kart.vy, kart.vx);
      let dev = kart.angle - velAngle;
      while (dev > Math.PI) dev -= Math.PI * 2;
      while (dev < -Math.PI) dev += Math.PI * 2;
      const cap = 0.62;
      if (Math.abs(dev) > cap) kart.angle = velAngle + Math.sign(dev) * cap;
    }
    kart.steerVis += (clamp(c.steer, -1, 1) * 0.5 - kart.steerVis) * Math.min(1, dt * 14);

    // Recompute axes after turning.
    const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
    fwd = kart.vx * nfx + kart.vy * nfy;
    lat = -kart.vx * nfy + kart.vy * nfx;

    // --- engine / brake / reverse ---
    if (c.throttle > 0) {
      const accel = boosting ? 1020 : 565;
      fwd += accel * c.throttle * dt * clamp(1 - fwd / (maxSpeed * 1.22), 0.12, 1);
    }
    if (c.brake > 0) {
      if (fwd > 14) fwd -= 760 * c.brake * dt;
      else fwd = Math.max(fwd - 330 * c.brake * dt, -175);
    }
    // Rolling drag, stronger in the ash, and a soft cap above top speed.
    const drag = kart.offroad && !boosting ? 0.85 : 0.22;
    fwd -= fwd * drag * dt * 0.55;
    if (fwd > maxSpeed) fwd -= (fwd - maxSpeed) * 2.4 * dt;
    if (c.throttle === 0 && c.brake === 0) fwd -= fwd * 0.5 * dt;

    // --- lateral grip ---
    const grip = kart.drifting ? 2.1 : 9.5;
    lat *= Math.exp(-grip * dt);
    if (kart.drifting) lat += kart.driftDir * 150 * dt;   // the slide itself

    kart.vx = nfx * fwd - nfy * lat;
    kart.vy = nfy * fwd + nfx * lat;
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += forwardSpeed(kart) * dt * 0.09;

  // --- progress along the spline + offroad / wall ---
  const near = track.nearest(kart.x, kart.y, kart.lastIndex);
  kart.progress += track.delta(kart.lastIndex, near.index);
  kart.lastIndex = near.index;
  kart.lateral = near.lateral;
  kart.offroad = Math.abs(near.lateral) > TRACK_HALF_WIDTH;
  kart.lap = Math.max(1, Math.floor(kart.progress / track.N) + 1);

  const wall = TRACK_HALF_WIDTH + RUNOFF;
  if (Math.abs(near.lateral) > wall) {
    const p = near.point;
    const side = Math.sign(near.lateral);
    kart.x = p.x + p.nx * wall * side;
    kart.y = p.y + p.ny * wall * side;
    const outward = (kart.vx * p.nx + kart.vy * p.ny) * side;
    if (outward > 0) {
      kart.vx -= p.nx * outward * 1.35 * side;
      kart.vy -= p.ny * outward * 1.35 * side;
      if (outward > 120) events.hitWall = true;
    }
    kart.drifting = false; kart.driftCharge = 0;
  }
  return events;
}

// Kart-to-kart contact: push apart, swap a little momentum, and let a
// Starburst kart spin anyone it touches. Returns contact events for sound.
export function collideKarts(karts, dt) {
  const events = [];
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 44;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.62;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
        if (Math.abs(rel) > 130) events.push({ a, b, strength: Math.abs(rel) });
      }
      // Starburst contact spins the other kart (shield still protects).
      for (const [star, victim] of [[a, b], [b, a]]) {
        if (star.starT > 0 && victim.starT <= 0 && victim.spinT <= 0) {
          if (victim.shieldT > 0) { victim.shieldT = 0; events.push({ shieldBreak: victim }); }
          else { victim.spinT = 1.15; victim.spinDir = nx > 0 ? 1 : -1; events.push({ spun: victim, by: star }); }
        }
      }
    }
  }
  return events;
}
