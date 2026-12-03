// The Mandalika circuit: a closed loop of asphalt on the Lombok coast, through
// a palm grove with the beach along its southern edge.
// The centreline is a closed Catmull-Rom spline through twenty hand-placed
// control points, resampled to evenly spaced samples so cars, laps and the
// minimap all read the same road. Nothing here touches the DOM.
import { makeRng } from './rng.js';
import { wrapIndex } from './util.js';

export const WORLD_WIDTH = 2200;
export const WORLD_HEIGHT = 1400;
export const TRACK_HALF_WIDTH = 56;
export const SAMPLE_COUNT = 800;
export const SECTOR_COUNT = 8;
export const TOTAL_LAPS = 3;
export const CIRCUIT_NAME = 'Sirkuit Mandalika';

// Seventeen corners in the Mandalika mould: a long main straight, a tight
// Turn 1 at the south-east, S-curves (esses) up the east side, a sharp
// Turn 10-style hairpin at the north-east, a fast sweeper across the north,
// more S-curves through the north-west, a chicane in the south-west and a
// final corner back onto the straight. The cars run the loop in this order.
// Control points are kept 150–350 px apart: Catmull-Rom kinks when one
// segment is much shorter than its neighbours, so no corner is pinched.
const CONTROL_POINTS = [
  [520, 1210], // Start/finish, on the main straight
  [1100, 1220],
  [1620, 1200],
  [1900, 1080], // T1 — tight right onto the east side
  [1990, 880],
  [1890, 750], // Esses, left
  [1970, 560], // Esses, right
  [1860, 380], // Esses, left
  [1780, 230], // T10-style hairpin — tight left onto the north side
  [1560, 240],
  [1250, 210], // Fast sweeper
  [1000, 240],
  [790, 370], // S-curves, dip south
  [590, 300], // S-curves, back north
  [440, 400],
  [320, 690], // Down the west side
  [440, 860], // Chicane, right
  [350, 1010], // Chicane, left
  [330, 1180], // Final corner onto the main straight
];

/** One Catmull-Rom point between p1 and p2, with p0 and p3 as neighbours. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Dense raw points along the closed spline, starting at the first control point. */
function buildRawPoints() {
  const points = [];
  const n = CONTROL_POINTS.length;
  const SUBDIVISIONS = 40;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < SUBDIVISIONS; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SUBDIVISIONS));
    }
  }
  return points;
}

/**
 * Resample the dense points to `count` evenly spaced samples around the loop.
 * Each sample carries its position, tangent angle, arc-length distance from the
 * start line, and curvature (radians per pixel) for the AI's braking points.
 */
function resample(points, count) {
  const n = points.length;
  const cumulative = [0];
  for (let i = 1; i <= n; i += 1) {
    const a = points[i - 1];
    const b = points[i % n];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalLength = cumulative[n];
  const spacing = totalLength / count;
  const samples = [];
  let segment = 0;
  for (let i = 0; i < count; i += 1) {
    const target = i * spacing;
    while (segment < n - 1 && cumulative[segment + 1] < target) segment += 1;
    const a = points[segment % n];
    const b = points[(segment + 1) % n];
    const segLen = cumulative[segment + 1] - cumulative[segment] || 1;
    const t = (target - cumulative[segment]) / segLen;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    samples.push({ x, y, angle: Math.atan2(b[1] - a[1], b[0] - a[0]), dist: target, curvature: 0 });
  }
  // Curvature from how fast the tangent turns between neighbours.
  for (let i = 0; i < count; i += 1) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    let turn = next.angle - prev.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    samples[i].curvature = turn / (2 * spacing);
  }
  return { samples, totalLength, spacing };
}

/** Distance from a point to the centreline, brute force over every sample. */
function distanceToTrack(samples, x, y) {
  let best = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/**
 * Palm trees and sand traps, placed once per seed. Trees keep clear of the road;
 * sand sits just outside the sharpest corners, where a missed braking point ends.
 */
function buildDecorations(samples, seed) {
  const rng = makeRng(seed);
  const trees = [];
  let guard = 0;
  while (trees.length < 85 && guard < 2500) {
    guard += 1;
    const x = rng.range(50, WORLD_WIDTH - 50);
    // Palms stay off the beach strip along the southern edge.
    const y = rng.range(50, 1320);
    if (distanceToTrack(samples, x, y) < TRACK_HALF_WIDTH + 48) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < 70)) continue;
    trees.push({ x, y, size: rng.range(0.85, 1.35), lean: rng.range(-0.14, 0.14) });
  }
  // The five sharpest corners get a sand trap on their outside.
  const corners = samples
    .map((s, i) => ({ i, c: Math.abs(s.curvature) }))
    .sort((a, b) => b.c - a.c)
    .filter((entry, index, list) => list.findIndex((other) => Math.abs(other.i - entry.i) < 60) === index)
    .slice(0, 5);
  const sand = corners.map(({ i }) => {
    const s = samples[i];
    // Outside of a corner is opposite the direction the road turns toward.
    const side = s.curvature > 0 ? -1 : 1;
    const nx = Math.cos(s.angle + (Math.PI / 2) * side);
    const ny = Math.sin(s.angle + (Math.PI / 2) * side);
    return {
      x: s.x + nx * (TRACK_HALF_WIDTH + 42),
      y: s.y + ny * (TRACK_HALF_WIDTH + 42),
      angle: s.angle,
      rx: 78,
      ry: 46,
    };
  });
  return { trees, sand };
}

export function buildTrack(seed) {
  const { samples, totalLength, spacing } = resample(buildRawPoints(), SAMPLE_COUNT);
  const decorations = buildDecorations(samples, seed);
  const track = {
    samples,
    totalLength,
    spacing,
    sectorLength: totalLength / SECTOR_COUNT,
    trees: decorations.trees,
    sand: decorations.sand,
    /** Sample `i`, wrapping around the loop. */
    sampleAt(i) {
      return samples[wrapIndex(i, samples.length)];
    },
    /**
     * Nearest sample to (x, y), searched in a window around `hint` so a car
     * cannot teleport across the infield in one step.
     */
    nearest(x, y, hint) {
      const WINDOW = 40;
      let bestIndex = wrapIndex(hint, samples.length);
      let bestDist = Infinity;
      for (let d = -WINDOW; d <= WINDOW; d += 1) {
        const i = wrapIndex(hint + d, samples.length);
        const dx = samples[i].x - x;
        const dy = samples[i].y - y;
        const dist = dx * dx + dy * dy;
        if (dist < bestDist) {
          bestDist = dist;
          bestIndex = i;
        }
      }
      return { index: bestIndex, dist: Math.sqrt(bestDist) };
    },
    /** Start-grid slot for a car: two rows of two, just behind the line. */
    gridSlot(place) {
      const row = Math.floor(place / 2);
      const side = place % 2 === 0 ? -1 : 1;
      const sample = this.sampleAt(-16 - row * 16);
      const nx = Math.cos(sample.angle + Math.PI / 2);
      const ny = Math.sin(sample.angle + Math.PI / 2);
      return {
        x: sample.x + nx * side * 30,
        y: sample.y + ny * side * 30,
        angle: sample.angle,
        sampleIndex: wrapIndex(-16 - row * 16, samples.length),
      };
    },
  };
  return track;
}
