// Screenshot scenes (?shot=cover|grid|items|finish). Each one stages a real
// moment with the game's own state and renderer — same track, karts, items
// and HUD as play — then freezes it for the camera.

import { placeAt } from './karts.js';
import { spawnParticle } from './render.js';

function dustTrail(state, kart, count, color = 'rgba(232,196,140,0.9)') {
  for (let i = 0; i < count; i++) {
    const back = 30 + state.rng() * 90;
    spawnParticle(state, {
      x: kart.x - Math.cos(kart.angle) * back + (state.rng() - 0.5) * 30,
      y: kart.y - Math.sin(kart.angle) * back + (state.rng() - 0.5) * 30,
      vx: -Math.cos(kart.angle) * 60, vy: -Math.sin(kart.angle) * 60,
      life: 0.9, size: 9 + state.rng() * 12, color, grow: 16,
    });
  }
}

export function setupShot(state, name, helpers) {
  const { track, karts } = state;
  const N = track.N;
  const player = karts[0];
  helpers.resetRace();
  state.shotFreeze = true;
  state.time = 12.4;

  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.55;
    const mid = track.posAt(-28, 150);
    state.camera = { x: mid.x, y: mid.y, angle: mid.angle, zoom: 0.70 };
    return;
  }

  if (name === 'cover') {
    state.phase = 'racing';
    state.raceTime = 21.4; state.currentLapTime = 7.2; state.bestLap = 13.8;
    const base = (1 + 0.262) * N;                    // lap 2, item row ahead
    placeAt(track, karts[1], base + 27, -34, 535);   // Bima leads
    placeAt(track, player, base, 26, 560);
    placeAt(track, karts[2], base - 20, -44, 540);
    placeAt(track, karts[3], base - 38, 48, 528);
    placeAt(track, karts[4], base - 58, -8, 520);
    placeAt(track, karts[5], base - 82, 40, 512);
    placeAt(track, karts[6], base - 104, -42, 505);
    placeAt(track, karts[7], base - 128, 12, 498);
    player.item = 'rocket';
    player.boostT = 1.4;
    karts[2].shieldT = 5;
    dustTrail(state, player, 16);
    dustTrail(state, karts[1], 10);
    dustTrail(state, karts[2], 10);
    helpers.setMessage('LAP 2/3', 'Seeker Rocket ready — SPACE to fire!', 99);
    helpers.updateRanks();
    state.camera = { x: player.x, y: player.y, angle: player.angle, zoom: 0.82 };
    return;
  }

  if (name === 'items') {
    state.phase = 'racing';
    state.raceTime = 29.6; state.currentLapTime = 6.1; state.bestLap = 13.9;
    const base = (1 + 0.512) * N;                    // item row at 0.55 ahead
    placeAt(track, karts[1], base + 24, -20, 530);   // Bima, the target
    placeAt(track, karts[2], base + 9, 52, 538);     // Laras alongside
    placeAt(track, player, base, -6, 548);
    placeAt(track, karts[3], base - 26, -50, 526);
    placeAt(track, karts[4], base - 48, 34, 518);
    placeAt(track, karts[5], base - 74, -16, 510);
    placeAt(track, karts[6], base - 98, 44, 502);
    placeAt(track, karts[7], base - 122, -38, 495);
    player.item = 'boost';
    player.shieldT = 6;
    // A rocket already away, halfway to Bima, plus a slick dropped behind.
    state.rockets.push({
      x: player.x + Math.cos(player.angle) * 105,
      y: player.y + Math.sin(player.angle) * 105,
      angle: player.angle, speed: 920, owner: player, target: karts[1],
      life: 5, trailT: 0,
    });
    for (let i = 0; i < 14; i++) {
      spawnParticle(state, {
        x: player.x + Math.cos(player.angle) * (40 + i * 5),
        y: player.y + Math.sin(player.angle) * (40 + i * 5) + (state.rng() - 0.5) * 12,
        life: 0.8, size: 6 + i * 0.5, color: 'rgba(240,240,240,0.9)', grow: 10,
      });
    }
    state.slicks.push({
      x: player.x - Math.cos(player.angle) * 95,
      y: player.y - Math.sin(player.angle) * 95,
      owner: player, age: 3, life: 20, r: 30,
    });
    dustTrail(state, player, 12);
    helpers.setMessage('SEEKER ROCKET AWAY!', 'Caldera Shield up — Dust Boost in the slot', 99);
    helpers.updateRanks();
    state.camera = { x: player.x, y: player.y, angle: player.angle, zoom: 0.84 };
    return;
  }

  if (name === 'finish') {
    state.phase = 'finished';
    state.raceTime = 42.8; state.currentLapTime = 14.2; state.bestLap = 13.6;
    const line = state.laps * N;
    placeAt(track, player, line + 9, 10, 500);
    player.finished = true;
    player.finishTime = state.raceTime;
    const gaps = [16, 34, 55, 80, 108, 140, 176];
    gaps.forEach((gap, i) => {
      placeAt(track, karts[i + 1], line - gap, [-38, 42, -12, 50, -48, 18, -30][i], 505 - i * 7);
    });
    helpers.updateRanks();
    state.results = helpers.computeResults();
    const colors = ['#ff5d47', '#ffb400', '#57e65c', '#2fd4ff', '#ff8ac2', '#ffd91e'];
    for (let i = 0; i < 130; i++) {
      spawnParticle(state, {
        x: player.x + (state.rng() - 0.5) * 1080,
        y: player.y + (state.rng() - 0.5) * 640,
        vx: (state.rng() - 0.5) * 130, vy: (state.rng() - 0.5) * 130,
        life: 2.4, size: 7 + state.rng() * 7,
        color: colors[i % colors.length], shape: 'rect',
        rot: state.rng() * 6.3, vr: (state.rng() - 0.5) * 9, drag: 0.4,
      });
    }
    dustTrail(state, player, 14);
    state.camera = { x: player.x, y: player.y, angle: player.angle, zoom: 0.80 };
    return;
  }
}
