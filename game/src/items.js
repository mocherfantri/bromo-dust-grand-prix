// Items: floating crates in rows across the track, a position-weighted
// draw (leaders get defensive gear, the back of the pack gets the big
// toys), and the five effects — Dust Boost, Caldera Shield, Ash Slick,
// Seeker Rocket and Starburst. AI racers pick up and use items too.

import { ITEM_ROWS, ITEM_LATERALS } from './track.js';
import { angleDiff, clamp } from './config.js';

export function makeItemBoxes(track) {
  const boxes = [];
  for (const frac of ITEM_ROWS) {
    for (const lateral of ITEM_LATERALS) {
      const p = track.fractionPos(frac, lateral);
      boxes.push({ x: p.x, y: p.y, frac, lateral, active: true, respawn: 0, phase: frac * 40 + lateral });
    }
  }
  return boxes;
}

// Weighted by race position: 1st mostly shield/slick/boost, 8th sees
// rockets and starbursts. Nobody at the front rolls a rocket.
export function rollItem(rank, rng) {
  const back = (rank - 1) / 7;               // 0 = leading, 1 = last
  const weights = [
    ['boost', 30],
    ['shield', 26 - back * 12],
    ['oil', 24 - back * 10],
    ['rocket', back * 34],
    ['star', Math.max(0, back - 0.35) * 26],
  ];
  let total = 0;
  for (const [, w] of weights) total += w;
  let roll = rng() * total;
  for (const [key, w] of weights) {
    roll -= w;
    if (roll <= 0) return key;
  }
  return 'boost';
}

// Fire the held item. Returns an event for sound/message, or null.
export function useItem(state, kart) {
  if (!kart.item || kart.spinT > 0) return null;
  const key = kart.item;
  kart.item = null;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  if (key === 'boost') {
    kart.boostT = Math.max(kart.boostT, 1.7);
  } else if (key === 'shield') {
    kart.shieldT = 9;
  } else if (key === 'star') {
    kart.starT = 4.2;
    kart.boostT = Math.max(kart.boostT, 4.2);
  } else if (key === 'oil') {
    state.slicks.push({
      x: kart.x - fx * 52, y: kart.y - fy * 52,
      owner: kart, age: 0, life: 26, r: 30,
    });
  } else if (key === 'rocket') {
    // Target: the nearest rival ahead in race order within range.
    let target = null, bestGap = Infinity;
    for (const other of state.karts) {
      if (other === kart || other.finished) continue;
      const gap = other.progress - kart.progress;
      if (gap > 2 && gap < bestGap) { bestGap = gap; target = other; }
    }
    state.rockets.push({
      x: kart.x + fx * 44, y: kart.y + fy * 44,
      angle: kart.angle, speed: 640, owner: kart, target,
      life: 6, trailT: 0,
    });
  }
  return { type: 'use', key, kart };
}

function hitKart(state, victim, by, events) {
  if (victim.starT > 0) return;
  if (victim.shieldT > 0) {
    victim.shieldT = 0;
    events.push({ type: 'shieldBreak', kart: victim });
    return;
  }
  if (victim.spinT <= 0) {
    victim.spinT = 1.2;
    victim.spinDir = state.rng() < 0.5 ? -1 : 1;
    victim.drifting = false; victim.driftCharge = 0;
    events.push({ type: 'spun', kart: victim, by });
  }
}

// Pickups, respawns, slicks and homing rockets. Returns events.
export function updateItems(state, dt) {
  const events = [];

  for (const box of state.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of state.karts) {
      if (kart.item || kart.spinT > 0 || kart.finished) continue;
      const d2 = (kart.x - box.x) ** 2 + (kart.y - box.y) ** 2;
      if (d2 < 50 * 50) {
        box.active = false;
        box.respawn = 1.2;
        kart.item = rollItem(kart.rank, state.rng);
        kart.itemDelay = 0.7 + state.rng() * 1.8;
        events.push({ type: 'pickup', kart, key: kart.item, x: box.x, y: box.y });
        break;
      }
    }
  }

  for (let i = state.slicks.length - 1; i >= 0; i--) {
    const slick = state.slicks[i];
    slick.age += dt;
    slick.life -= dt;
    if (slick.life <= 0) { state.slicks.splice(i, 1); continue; }
    for (const kart of state.karts) {
      if (kart.spinT > 0 || kart.finished) continue;
      if (kart === slick.owner && slick.age < 2.2) continue;
      const d2 = (kart.x - slick.x) ** 2 + (kart.y - slick.y) ** 2;
      if (d2 < (slick.r + 14) ** 2) {
        hitKart(state, kart, slick.owner, events);
        state.slicks.splice(i, 1);
        break;
      }
    }
  }

  for (let i = state.rockets.length - 1; i >= 0; i--) {
    const rocket = state.rockets[i];
    rocket.life -= dt;
    rocket.speed = Math.min(rocket.speed + 900 * dt, 1010);
    if (rocket.target && !rocket.target.finished) {
      const want = Math.atan2(rocket.target.y - rocket.y, rocket.target.x - rocket.x);
      rocket.angle += clamp(angleDiff(rocket.angle, want), -3.4 * dt, 3.4 * dt);
    }
    rocket.x += Math.cos(rocket.angle) * rocket.speed * dt;
    rocket.y += Math.sin(rocket.angle) * rocket.speed * dt;
    rocket.trailT -= dt;
    if (rocket.trailT <= 0) {
      rocket.trailT = 0.016;
      events.push({ type: 'rocketTrail', x: rocket.x, y: rocket.y });
    }
    let dead = rocket.life <= 0;
    for (const kart of state.karts) {
      if (kart === rocket.owner || kart.finished) continue;
      const d2 = (kart.x - rocket.x) ** 2 + (kart.y - rocket.y) ** 2;
      if (d2 < 42 * 42) {
        hitKart(state, kart, rocket.owner, events);
        events.push({ type: 'explosion', x: rocket.x, y: rocket.y });
        dead = true;
        break;
      }
    }
    if (dead) state.rockets.splice(i, 1);
  }
  return events;
}
