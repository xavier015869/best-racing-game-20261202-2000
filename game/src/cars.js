// Cars: state for one car on the circuit, and the shared driving step.
// A car has a position, a heading, a speed along that heading, and a slip
// angle — the difference between where it points and where it actually moves,
// which is what makes a drift visible. Progress along the track is the sample
// index nearest the car, counted up lap by lap.

import { CAR, RACE_LAPS, STEP, TRACK_HALF_WIDTH } from './config.js';

/** A fresh car placed on the grid: `back` samples behind the start line, `lane` px left of centre. */
export function createCar(track, def, back, lane, isPlayer) {
  const index = (track.count - back + track.count) % track.count;
  const point = track.points[index];
  const normal = track.normals[index];
  return {
    def,
    name: def.name,
    isPlayer,
    x: point[0] + normal[0] * lane,
    y: point[1] + normal[1] * lane,
    angle: track.headings[index],
    speed: 0,
    slip: 0,
    steer: 0,
    trackIndex: index,
    offTrack: false,
    lap: 1,
    started: false,
    crossedLine: false,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    progress: 0,
    throttle: 0,
    braking: false,
  };
}

/**
 * Advance one car one fixed step. `control` is { steer (-1..1), throttle (0..1),
 * brake (0..1) }. Steering bites harder at low speed and less at full speed;
 * off the asphalt the car loses grip and top speed, and hard steering at
 * speed builds slip — a visible drift that also scrubs speed.
 */
export function stepCar(car, control, track, dt) {
  const def = car.def;
  const onTrack = !car.offTrack;
  const topSpeed = onTrack ? def.topSpeed : 235;
  const accel = onTrack ? def.accel : def.accel * 0.45;

  if (control.throttle > 0) car.speed += accel * control.throttle * dt;
  if (control.brake > 0) {
    car.speed -= (control.brake > 0.5 ? 780 : 420) * control.brake * dt;
    if (car.speed < -150) car.speed = -150;
  }
  // Rolling drag, plus extra drag in the grass and sand.
  car.speed -= car.speed * (onTrack ? 0.12 : 0.55) * dt;
  if (car.speed > topSpeed) car.speed = topSpeed;
  if (Math.abs(car.speed) < 4 && control.throttle === 0 && control.brake === 0) car.speed = 0;

  // Steering: full lock at crawling speed, about half of it at top speed.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  const steerAuthority = (1.25 - 0.6 * speedFactor) * def.grip;
  const turnRate = 3.4 * steerAuthority * control.steer * Math.min(1, Math.abs(car.speed) / 60 + 0.25);
  car.angle += turnRate * dt * Math.sign(car.speed || 1);
  car.steer = control.steer;

  // Drift: hard steering at speed swings the nose away from the travel line.
  const driftAmount = Math.abs(control.steer) * Math.min(1, Math.abs(car.speed) / 430);
  const targetSlip = driftAmount > 0.55 ? control.steer * 0.34 * driftAmount : 0;
  car.slip += (targetSlip - car.slip) * Math.min(1, dt * 7);
  if (Math.abs(car.slip) > 0.05) car.speed -= Math.abs(car.slip) * 260 * dt;

  const travel = car.angle + car.slip;
  car.x += Math.cos(travel) * car.speed * dt;
  car.y += Math.sin(travel) * car.speed * dt;

  // Where on the circuit is it now, and is it still on the asphalt?
  const near = track.nearest(car.x, car.y, car.trackIndex);
  const previous = car.trackIndex;
  car.trackIndex = near.index;
  car.offTrack = near.distance > TRACK_HALF_WIDTH;
  // Crossing the start line: the index wraps from the end of the loop to 0.
  // The first crossing is the race start (the grid sits behind the line);
  // every later crossing completes a lap, and the loop sets crossedLine so
  // the race can record the lap time.
  if (previous > track.count * 0.85 && near.index < track.count * 0.15) {
    if (!car.started) car.started = true;
    else {
      car.lap += 1;
      car.crossedLine = true;
    }
  }
  // Progress along the whole race, for positions: before the start the grid
  // counts as negative progress, so crossing the line always moves forward.
  car.progress = car.started
    ? (car.lap - 1) * track.count + near.index
    : near.index - track.count;
  return near;
}

/** Push two overlapping cars apart so they cannot drive through each other. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR.length * 0.62;
  if (dist === 0 || dist >= min) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const exchange = (a.speed + b.speed) / 2;
  a.speed = a.speed * 0.7 + exchange * 0.3;
  b.speed = b.speed * 0.7 + exchange * 0.3;
}

/** Race time formatting: m:ss.mmm, or --:--.--- when there is no time yet. */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

/** The race is over for a car once it has crossed the line after lap 3. */
export function hasFinished(car) {
  return car.lap > RACE_LAPS;
}

export { STEP };
