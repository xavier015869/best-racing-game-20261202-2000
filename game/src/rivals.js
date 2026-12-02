// The AI rivals: each one steers toward a point a little way ahead on its own
// racing lane, brakes before sharp bends, and rubber-bands — a rival falling
// behind the player gains a little pace, one pulling away loses a little —
// so the pack stays close for the whole race instead of spreading out.

import { stepCar } from './cars.js';

/** How far ahead, in track samples, a rival aims at. */
const LOOKAHEAD = 16;
/** How sharply a rival brakes: bend (radians) above this at speed means brake. */
const BRAKE_BEND = 0.16;

/**
 * One rival's control for this step: steer toward the lookahead point on its
 * lane, full throttle unless the road ahead bends hard while it is fast.
 */
export function rivalControl(car, track, playerProgress) {
  const targetIndex = (car.trackIndex + LOOKAHEAD) % track.count;
  const point = track.points[targetIndex];
  const normal = track.normals[targetIndex];
  const aimX = point[0] + normal[0] * car.def.lane;
  const aimY = point[1] + normal[1] * car.def.lane;
  const wanted = Math.atan2(aimY - car.y, aimX - car.x);
  let diff = wanted - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Rubber-banding: the gap to the player, in track samples, nudges pace.
  const gap = playerProgress - car.progress;
  const pace = Math.max(-0.1, Math.min(0.09, gap / 700));
  const cruise = car.def.baseSpeed * (1 + pace);
  // Brake toward the speed the road ahead allows (see shots.js).
  const turn = track.turnAhead(car.trackIndex, 25, 45);
  const corner = turn > 0.9 ? 170 : turn > 0.55 ? 230 : turn > 0.3 ? 330 : turn > 0.15 ? 420 : cruise;
  const target = Math.min(cruise, corner);

  let throttle = 1;
  let brake = 0;
  if (car.speed > target + 15) {
    brake = 1;
    throttle = 0;
  }
  // A rival that has spun onto the grass steers back gently instead of flooring it.
  if (car.offTrack) {
    throttle = 0.6;
    brake = 0;
  }
  return { steer, throttle, brake };
}

/** Advance every rival one fixed step. */
export function stepRivals(rivals, track, playerProgress, dt) {
  for (const rival of rivals) {
    if (rival.finished) continue;
    stepCar(rival, rivalControl(rival, track, playerProgress), track, dt);
  }
}
