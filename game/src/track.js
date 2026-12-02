// The circuit: a closed Catmull-Rom spline through the control points, sampled
// into evenly spaced points, plus the lookups the cars need — nearest sample,
// distance from the centreline, and how sharp the road ahead is.

import { TRACK_CONTROL, TRACK_HALF_WIDTH, TRACK_SAMPLES } from './config.js';

/** One Catmull-Rom point between p1 and p2, with p0 and p3 as neighbours. */
function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Sample the closed spline into `count` points. The raw samples bunch up on
 * slow bends, so resample them by arc length for even spacing — lap progress
 * then means the same distance everywhere on the circuit.
 */
function sampleTrack(count) {
  const n = TRACK_CONTROL.length;
  const raw = [];
  const perSegment = 24;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_CONTROL[(i - 1 + n) % n];
    const p1 = TRACK_CONTROL[i];
    const p2 = TRACK_CONTROL[(i + 1) % n];
    const p3 = TRACK_CONTROL[(i + 2) % n];
    for (let k = 0; k < perSegment; k += 1) raw.push(splinePoint(p0, p1, p2, p3, k / perSegment));
  }
  // Cumulative lengths, then walk them back out at even steps.
  const lengths = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths[raw.length];
  const points = [];
  let seg = 0;
  for (let i = 0; i < count; i += 1) {
    const target = (total * i) / count;
    while (seg < raw.length - 1 && lengths[seg + 1] < target) seg += 1;
    const a = raw[seg];
    const b = raw[(seg + 1) % raw.length];
    const span = lengths[seg + 1] - lengths[seg] || 1;
    const f = (target - lengths[seg]) / span;
    points.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return { points, length: total };
}

export function createTrack() {
  const { points, length } = sampleTrack(TRACK_SAMPLES);
  const count = points.length;

  // Heading of the road at each sample, and the unit normal pointing left of it.
  const headings = new Array(count);
  const normals = new Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = points[(i - 1 + count) % count];
    const b = points[(i + 1) % count];
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    headings[i] = angle;
    normals[i] = [-Math.sin(angle), Math.cos(angle)];
  }

  /** Index of the sample nearest (x, y), searched around a previous index. */
  function nearest(x, y, hint) {
    const window = 48;
    let best = hint;
    let bestDist = Infinity;
    for (let d = -window; d <= window; d += 1) {
      const i = (hint + d + count) % count;
      const dx = points[i][0] - x;
      const dy = points[i][1] - y;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return { index: best, distance: Math.sqrt(bestDist) };
  }

  /** Signed lateral offset from the centreline at sample `index` (left is +). */
  function lateral(x, y, index) {
    const n = normals[index];
    return (x - points[index][0]) * n[0] + (y - points[index][1]) * n[1];
  }

  /**
   * How much the road turns between `ahead` and `ahead + span` samples from
   * `index`: near 0 on a straight, large before a hairpin. Used to brake early.
   */
  function bendAhead(index, ahead, span) {
    const a = headings[(index + ahead) % count];
    const b = headings[(index + ahead + span) % count];
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff);
  }

  /**
   * The total turning in the window `ahead` to `ahead + span` samples from
   * `index`, summed sample by sample: unlike bendAhead, an S-curve that
   * turns left then right still counts, so it cannot hide from the brakes.
   */
  function turnAhead(index, ahead, span) {
    let total = 0;
    for (let k = 0; k < span; k += 1) {
      const a = headings[(index + ahead + k) % count];
      const b = headings[(index + ahead + k + 1) % count];
      let diff = b - a;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      total += Math.abs(diff);
    }
    return total;
  }

  return {
    points,
    count,
    length,
    headings,
    normals,
    halfWidth: TRACK_HALF_WIDTH,
    nearest,
    lateral,
    bendAhead,
    turnAhead,
    /** The start/finish line sits at sample 0; its world position and heading. */
    startPoint: points[0],
    startHeading: headings[0],
  };
}
