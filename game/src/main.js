// Boot and the one loop: input is read every frame, the race advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: menu, countdown,
// race, paused and results.
//
// ?seed=N fixes the decoration and rival behaviour. ?shot=start|play|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, CAR, PLAYER_CARS, RACE_LAPS, RIVALS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createCar, formatTime, hasFinished, separateCars, stepCar } from './cars.js';
import { stepRivals } from './rivals.js';
import { ACTION_CONFIRM, ACTION_LEFT, ACTION_PAUSE, ACTION_RESTART, ACTION_RIGHT, createInput } from './input.js';
import { SCREEN_COUNTDOWN, SCREEN_MENU, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS, createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds the GO! sign stays up before the cars are released. */
const GO_HOLD = 0.6;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();
const renderer = createRenderer(canvas, track);
const audio = createAudio();
const random = createRandom(seed);

function readBestLap() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBestLap(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts this visit only.
  }
}

/**
 * The whole race: the cars, the clock, the laps and the positions. The shots
 * module drives this same object, so a staged screenshot is a real race.
 */
function createRace() {
  const race = {
    track,
    player: null,
    cars: [],
    raceTime: 0,
    lapStart: 0,
    bestLap: 0,
    bestLapEver: readBestLap(),
    position: 4,
    countdown: 0,
    countdownLabel: '3',
    lastBeep: '',
    lapFlash: 0,
    lapFlashText: '',
    skidMarks: [],
    screen: SCREEN_MENU,
    menuSelection: 1,
  };

  /** Fresh cars on the grid: rivals ahead, the player at the back. */
  function placeCars(carDef) {
    const slots = [
      { back: 8, lane: -28, number: '12' },
      { back: 8, lane: 28, number: '23' },
      { back: 20, lane: -28, number: '44' },
      { back: 20, lane: 28, number: '07' },
    ];
    const cars = [];
    for (let i = 0; i < RIVALS.length; i += 1) {
      const rival = createCar(track, RIVALS[i], slots[i].back, slots[i].lane, false);
      rival.number = slots[i].number;
      cars.push(rival);
    }
    const player = createCar(track, carDef, slots[3].back, slots[3].lane, true);
    player.number = slots[3].number;
    cars.push(player);
    return { cars, player };
  }

  race.reset = function reset() {
    const placed = placeCars(PLAYER_CARS[race.menuSelection]);
    race.cars = placed.cars;
    race.player = placed.player;
    race.raceTime = 0;
    race.lapStart = 0;
    race.bestLap = 0;
    race.position = 4;
    race.countdown = 0;
    race.countdownLabel = '3';
    race.lastBeep = '';
    race.lapFlash = 0;
    race.lapFlashText = '';
    race.skidMarks = [];
    race.screen = SCREEN_MENU;
  };

  /** The menu idles: the cars sit on the grid, nothing moves. */
  race.stepIdle = function stepIdle() {};

  /** Start the countdown with the chosen car. */
  race.beginRace = function beginRace(selection) {
    race.menuSelection = selection;
    race.reset();
    race.countdown = 3;
    race.countdownLabel = '3';
    race.lastBeep = '3';
    race.screen = SCREEN_COUNTDOWN;
    audio.beep(false);
  };

  /** The player's race position, finished cars first by time, then by progress. */
  function updatePosition() {
    const order = [...race.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    race.position = order.indexOf(race.player) + 1;
  }

  /** Leave a fading skid segment behind a drifting car's rear wheels. */
  function addSkid(car) {
    const rearX = car.x - Math.cos(car.angle) * (CAR.length / 2);
    const rearY = car.y - Math.sin(car.angle) * (CAR.length / 2);
    const prev = car.prevRear;
    // Always remember where the wheels are, or the next drift draws one long
    // line from wherever the car last slid.
    car.prevRear = { x: rearX, y: rearY };
    if (prev === undefined) return;
    if (Math.abs(car.slip) < 0.08 || Math.abs(car.speed) < 200) return;
    const step = Math.hypot(rearX - prev.x, rearY - prev.y);
    if (step > 2 && step < 30) {
      race.skidMarks.push({ x1: prev.x, y1: prev.y, x2: rearX, y2: rearY, life: 1 });
      if (race.skidMarks.length > 400) race.skidMarks.shift();
    }
  }

  /** One fixed step of a running race, with the player's control for the step. */
  race.step = function step(dt, control) {
    race.raceTime += dt;
    stepCar(race.player, control, track, dt);
    stepRivals(race.cars.slice(0, 3), track, race.player.progress, dt);
    for (let i = 0; i < race.cars.length; i += 1) {
      for (let j = i + 1; j < race.cars.length; j += 1) {
        separateCars(race.cars[i], race.cars[j]);
      }
      addSkid(race.cars[i]);
    }
    for (const mark of race.skidMarks) mark.life -= dt * 0.2;
    while (race.skidMarks.length > 0 && race.skidMarks[0].life <= 0) race.skidMarks.shift();

    // The player's lap line: record the lap, flash it, beep.
    const player = race.player;
    if (player.crossedLine) {
      player.crossedLine = false;
      const lapTime = race.raceTime - race.lapStart;
      race.lapStart = race.raceTime;
      player.lapTimes.push(lapTime);
      if (race.bestLap === 0 || lapTime < race.bestLap) race.bestLap = lapTime;
      if (player.lap <= RACE_LAPS) {
        race.lapFlash = 2.2;
        race.lapFlashText = `LAP ${player.lap} — ${formatTime(lapTime)}`;
        audio.beep(true);
      }
    }
    if (hasFinished(player) && !player.finished) {
      player.finished = true;
      player.finishTime = race.raceTime;
      race.finishRace();
    }
    for (const rival of race.cars.slice(0, 3)) {
      if (hasFinished(rival) && !rival.finished) {
        rival.finished = true;
        rival.finishTime = race.raceTime;
      }
    }
    updatePosition();
  };

  /** The player crossed the line for the last time: record the best lap. */
  race.finishRace = function finishRace() {
    race.screen = SCREEN_RESULTS;
    if (race.bestLap > 0 && (race.bestLapEver === 0 || race.bestLap < race.bestLapEver)) {
      race.bestLapEver = race.bestLap;
      saveBestLap(race.bestLap);
    }
    audio.silence();
  };

  /** Fallback for a staged end scene whose pilot never finished: close it out. */
  race.forceFinish = function forceFinish() {
    const player = race.player;
    while (player.lapTimes.length < RACE_LAPS) player.lapTimes.push(race.raceTime / RACE_LAPS);
    if (race.bestLap === 0) race.bestLap = Math.min(...player.lapTimes);
    player.finished = true;
    player.finishTime = race.raceTime;
  };

  race.reset();
  return race;
}

const race = createRace();

function runShot(name) {
  const staged = stageShot(name, race);
  race.screen = staged.screen;
  race.menuSelection = staged.menuSelection;
  let painted = 0;
  function paint() {
    renderer.draw({
      screen: race.screen,
      race,
      cars: race.cars,
      menuSelection: race.menuSelection,
      countdownLabel: race.countdownLabel,
      lapFlash: race.lapFlash,
      lapFlashText: race.lapFlashText,
      skidMarks: race.skidMarks,
      bestLapEver: race.bestLapEver,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_MENU;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startCountdown() {
    race.beginRace(race.menuSelection);
    screen = SCREEN_COUNTDOWN;
    announce(`Balapan dimulai dengan ${PLAYER_CARS[race.menuSelection].name}.`);
  }

  function backToMenu() {
    race.reset();
    screen = SCREEN_MENU;
    announce('Apex Circuit. Pilih mobil, lalu tekan Enter.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_MENU) {
      if (actions & ACTION_LEFT) race.menuSelection = (race.menuSelection + 2) % 3;
      if (actions & ACTION_RIGHT) race.menuSelection = (race.menuSelection + 1) % 3;
      if (input.takePointerDown()) {
        const point = renderer.toLogical(input.pointer().x, input.pointer().y);
        const card = renderer.carCardAt(point.x, point.y);
        if (card >= 0) {
          // First click on a card picks it; a second click on the same card starts.
          if (race.menuSelection === card) startCountdown();
          else race.menuSelection = card;
          return;
        }
      }
      if (actions & ACTION_CONFIRM) {
        audio.unlock();
        startCountdown();
      }
    } else if (screen === SCREEN_COUNTDOWN) {
      if (actions & ACTION_RESTART) backToMenu();
    } else if (screen === SCREEN_RACE) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        audio.silence();
        announce('Jeda.');
      } else if (actions & ACTION_RESTART) {
        startCountdown();
      }
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_RACE;
        announce('Lanjut balapan.');
      } else if (actions & ACTION_RESTART) {
        startCountdown();
      }
    } else if (screen === SCREEN_RESULTS) {
      if (actions & (ACTION_RESTART | ACTION_CONFIRM) || input.takePointerDown()) backToMenu();
    }
    if (actions & ACTION_CONFIRM) audio.unlock();
  }

  function countdownStep(dt) {
    race.countdown -= dt;
    const label = race.countdown > 2 ? '3' : race.countdown > 1 ? '2' : race.countdown > 0 ? '1' : 'GO!';
    if (label !== race.lastBeep) {
      race.lastBeep = label;
      audio.beep(label === 'GO!');
    }
    race.countdownLabel = label;
    if (race.countdown <= -GO_HOLD) {
      screen = SCREEN_RACE;
      race.raceTime = 0;
      race.lapStart = 0;
      announce('GO! Balapan 3 lap.');
    }
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) {
      countdownStep(STEP);
      return;
    }
    if (screen !== SCREEN_RACE) return;
    const control = {
      steer: input.steer(),
      throttle: input.throttle(),
      brake: input.brake(),
    };
    race.step(STEP, control);
    if (race.screen === SCREEN_RESULTS) screen = SCREEN_RESULTS;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE) {
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_RACE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.update(race.player.speed, race.player.def.topSpeed, race.player.slip, screen === SCREEN_RACE);
    // Keep the debug handle truthful: the live screen lives in this closure.
    race.screen = screen;
    renderer.draw({
      screen,
      race,
      cars: race.cars,
      menuSelection: race.menuSelection,
      countdownLabel: race.countdownLabel,
      lapFlash: race.lapFlash,
      lapFlashText: race.lapFlashText,
      skidMarks: race.skidMarks,
      bestLapEver: race.bestLapEver,
    });
    if (race.lapFlash > 0) race.lapFlash -= 1 / 60;
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_RACE) {
      screen = SCREEN_PAUSED;
      audio.silence();
      announce('Jeda.');
    }
  });

  announce('Apex Circuit. Pilih mobil, lalu tekan Enter untuk balapan.');
  requestAnimationFrame(frame);
}

// A small handle for headless playtests: the live race state, read-only enough.
window.__race = race;
window.__random = random;

if (shot) runShot(shot);
else runGame();
