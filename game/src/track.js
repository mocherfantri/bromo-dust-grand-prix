// The caldera circuit: a closed Catmull-Rom spline through hand-placed
// control points — a fast start straight, a sweeping east climb, a tight
// hairpin under the crater rim, an S-curve across the north shore of the
// crater lake, then a kinked descent back to the festival straight.

import { clamp } from './config.js';

const CONTROL = [
  [430, 1290], [860, 1345], [1260, 1295],           // festival start straight
  [1640, 1190], [1960, 960], [2060, 660],           // east climb
  [1990, 385], [1730, 295], [1505, 440],            // crater-rim hairpin
  [1285, 305], [1055, 445], [855, 305],             // north S-curve
  [565, 270], [350, 430],                           // west rim
  [435, 705], [305, 960], [335, 1215],              // kinked descent
];

const SAMPLES_PER_SEGMENT = 42;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) pts.push(catmull(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT));
  }
  const N = pts.length;
  let length = 0;
  for (let i = 0; i < N; i++) {
    const a = pts[i], b = pts[(i + 1) % N];
    a.tx = b.x - pts[(i - 1 + N) % N].x;
    a.ty = b.y - pts[(i - 1 + N) % N].y;
    const m = Math.hypot(a.tx, a.ty) || 1;
    a.tx /= m; a.ty /= m;
    a.nx = -a.ty; a.ny = a.tx;               // left normal
    a.angle = Math.atan2(a.ty, a.tx);
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  // Curvature ahead of each sample (heading change over the next stretch),
  // used by AI braking and by the steering assist.
  for (let i = 0; i < N; i++) {
    let d = pts[(i + 46) % N].angle - pts[i].angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    pts[i].curve = Math.abs(d);
  }
  // The start/finish line sits on the festival straight.
  let startIdx = 0, best = Infinity;
  pts.forEach((p, i) => {
    const d = (p.x - 880) ** 2 + (p.y - 1342) ** 2;
    if (d < best) { best = d; startIdx = i; }
  });

  const track = {
    pts, N, length, startIdx,
    spacing: length / N,
    bounds: { minX: 60, minY: 40, maxX: 2320, maxY: 1580 },

    // Sample at a progress measured in samples from the start line
    // (negative = before the line, wraps around the lap).
    at(progress) {
      const idx = ((Math.round(progress) + startIdx) % N + N) % N;
      return pts[idx];
    },
    indexAt(progress) {
      return ((Math.round(progress) + startIdx) % N + N) % N;
    },
    // World position at a progress + lateral offset from the centre line.
    posAt(progress, lateral = 0) {
      const p = track.at(progress);
      return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: p.angle, tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny };
    },
    fractionPos(frac, lateral = 0) { return track.posAt(frac * N, lateral); },

    // Nearest sample to (x, y), searching a window around a hint index so
    // per-frame lookups stay cheap and cannot jump across the infield.
    nearest(x, y, hint = -1) {
      let bestI = 0, bestD = Infinity;
      if (hint >= 0) {
        for (let o = -70; o <= 70; o++) {
          const i = ((hint + o) % N + N) % N;
          const d = (pts[i].x - x) ** 2 + (pts[i].y - y) ** 2;
          if (d < bestD) { bestD = d; bestI = i; }
        }
      } else {
        for (let i = 0; i < N; i++) {
          const d = (pts[i].x - x) ** 2 + (pts[i].y - y) ** 2;
          if (d < bestD) { bestD = d; bestI = i; }
        }
      }
      const p = pts[bestI];
      const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
      return { index: bestI, dist: Math.sqrt(bestD), lateral, point: p };
    },

    // Signed sample delta from index a to b, wrapped to half a lap.
    delta(a, b) {
      let d = b - a;
      if (d > N / 2) d -= N;
      if (d < -N / 2) d += N;
      return d;
    },
  };
  return track;
}

// Fixed furniture along the lap, as fractions of one lap from the start line.
export const ITEM_ROWS = [0.085, 0.30, 0.55, 0.82];
export const ITEM_LATERALS = [-64, -32, 0, 32, 64];
export const BOOST_PADS = [
  { frac: 0.335, lateral: 0 },
  { frac: 0.585, lateral: -38 },
  { frac: 0.795, lateral: 34 },
  { frac: 0.135, lateral: 0 },
];
export const GATES = [0, 0.36, 0.66];   // bamboo festival gates (0 = start gantry)

export function clampLateral(v, half) { return clamp(v, -half, half); }
