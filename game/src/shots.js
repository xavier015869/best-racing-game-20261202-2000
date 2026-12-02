// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh race for a fixed amount of simulated time,
// steered by a simple autopilot (aim at a point ahead on the centreline,
// brake when the road ahead bends hard while fast), so the frame is what a
// real game looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_COUNTDOWN, SCREEN_MENU, SCREEN_RACE, SCREEN_RESULTS } from './render.js';

/** Seconds the menu scene idles before its picture is taken. */
const START_SECONDS = 2;
/** How far into the race the play scene is: lap 2, on the top straight at speed. */
const PLAY_TARGET_PROGRESS = 1.55;
/** The end scene simulates at most this long looking for the finish line. */
const END_LIMIT_SECONDS = 180;

const LOOKAHEAD = 20;
const BRAKE_BEND = 0.12;

/** The autopilot's control for the player car this step. */
export function autopilot(car, track, others = []) {
  // Overtaking: when a rival sits just ahead on the racing line, aim at a
  // point offset to the clear side instead of straight at its bumper.
  let laneOffset = 0;
  for (const other of others) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const forward = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = -dx * Math.sin(car.angle) + dy * Math.cos(car.angle);
    if (forward > 0 && forward < 110 && Math.abs(side) < 42) {
      laneOffset = side > 0 ? -44 : 44;
      break;
    }
  }
  // Off the asphalt, the only job is getting back on it: aim at the nearest
  // centreline point instead of the lookahead point.
  const targetIndex = car.offTrack
    ? car.trackIndex
    : (car.trackIndex + LOOKAHEAD) % track.count;
  const point = track.points[targetIndex];
  const normal = track.normals[targetIndex];
  const aimX = point[0] + normal[0] * laneOffset;
  const aimY = point[1] + normal[1] * laneOffset;
  const wanted = Math.atan2(aimY - car.y, aimX - car.x);
  let diff = wanted - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));
  // Brake toward the speed the road ahead allows: a hairpin needs ~195,
  // a sharp bend ~260, a kink ~370. The window starts 20 samples ahead
  // (about 75 px), so the car is already slow when the corner arrives.
  // These targets are the autopilot's only; a human driver brakes by feel.
  const turn = track.turnAhead(car.trackIndex, 20, 45);
  const target = turn > 0.9 ? 195 : turn > 0.55 ? 260 : turn > 0.3 ? 370 : turn > 0.15 ? 460 : car.def.topSpeed;
  let throttle = 1;
  let brake = 0;
  if (car.speed > target + 15) {
    brake = 1;
    throttle = 0;
  }
  if (car.offTrack) {
    throttle = 0.55;
    brake = 0;
  }
  return { steer, throttle, brake };
}

/**
 * Set `race` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw and the menu selection to show.
 */
export function stageShot(name, race) {
  if (name !== 'play' && name !== 'end') {
    race.reset();
    for (let index = 0; index < START_SECONDS / STEP; index += 1) race.stepIdle(STEP);
    return { screen: SCREEN_MENU, menuSelection: 1 };
  }
  race.reset();
  race.beginRace(1);
  // Skip the countdown: the staged race is already running.
  race.countdown = 0;
  race.screen = SCREEN_RACE;
  const target = name === 'end' ? Infinity : PLAY_TARGET_PROGRESS * race.track.count;
  const limit = name === 'end' ? END_LIMIT_SECONDS / STEP : 150 / STEP;
  const others = race.cars.filter((c) => c !== race.player);
  for (let index = 0; index < limit; index += 1) {
    race.step(STEP, autopilot(race.player, race.track, others));
    if (name === 'play' && race.player.progress >= target) break;
    if (name === 'end' && race.player.finished) break;
  }
  if (name === 'end' && !race.player.finished) {
    // The pilot never made it: force the results screen with what it has.
    race.forceFinish();
  }
  race.finishRace();
  return { screen: race.player.finished ? SCREEN_RESULTS : SCREEN_RACE, menuSelection: 1 };
}

export { SCREEN_COUNTDOWN };
