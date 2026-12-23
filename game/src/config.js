// Bromo Dust Grand Prix — shared constants, racer roster and item catalogue.
// Original game: a kart race around a volcanic caldera at dusk.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const TRACK_HALF_WIDTH = 96;      // half the drivable ribbon, world units
export const RUNOFF = 104;               // ash runoff before the tyre wall
export const KART_RADIUS = 24;

export const PLAYER_MAX_SPEED = 565;
export const BOOST_MAX_SPEED = 775;

// The eight racers. The player is Aruna; the other seven are AI rivals with
// their own colours, numbers and driving temperaments (skill 0..1).
export const RACERS = [
  { name: 'Aruna',  number: 7,  body: '#ffb400', trim: '#7a2d12', helmet: '#fff3d6', skill: 1.00, player: true },
  { name: 'Bima',   number: 3,  body: '#e63b2e', trim: '#5c130d', helmet: '#ffe9e4', skill: 0.985 },
  { name: 'Laras',  number: 11, body: '#00a8a8', trim: '#064e4e', helmet: '#e2fffc', skill: 0.972 },
  { name: 'Raka',   number: 5,  body: '#3b6fe6', trim: '#16295c', helmet: '#e6efff', skill: 0.960 },
  { name: 'Sinta',  number: 9,  body: '#e653a8', trim: '#5e1740', helmet: '#ffe6f4', skill: 0.948 },
  { name: 'Damar',  number: 21, body: '#57b53b', trim: '#214d14', helmet: '#ecffe2', skill: 0.936 },
  { name: 'Ayu',    number: 14, body: '#8b4fe8', trim: '#341260', helmet: '#f1e6ff', skill: 0.924 },
  { name: 'Galih',  number: 2,  body: '#f2f2f2', trim: '#333a44', helmet: '#ffb400', skill: 0.912 },
];

// Item catalogue. Names and effects are this game's own.
export const ITEMS = {
  boost:  { label: 'Dust Boost',     short: 'BOOST',  color: '#ff8a1e', hint: 'surge of speed' },
  shield: { label: 'Caldera Shield', short: 'SHIELD', color: '#2fd4ff', hint: 'blocks one hit' },
  oil:    { label: 'Ash Slick',      short: 'SLICK',  color: '#4a4a55', hint: 'dropped behind you' },
  rocket: { label: 'Seeker Rocket',  short: 'ROCKET', color: '#ff3b57', hint: 'hunts the kart ahead' },
  star:   { label: 'Starburst',      short: 'STAR',   color: '#ffd91e', hint: 'fast and untouchable' },
};

// Deterministic RNG so screenshot scenes and playtests are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

// Shortest signed angle from a to b, in (-PI, PI].
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds == null) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
