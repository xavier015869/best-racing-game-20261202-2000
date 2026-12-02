// Drawing only: the race state and the current screen in, pixels out. The
// 1280x800 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Everything is flat canvas shapes and text:
// the grass and grandstand, the kerbed circuit, the cars, the skid marks and
// the menu and results panels.

import { CAR, FIELD, FONT, PALETTE, PLAYER_CARS, RACE_LAPS } from './config.js';
import { createRandom, range } from './random.js';
import { formatTime } from './cars.js';
import { drawCountdown, drawHud, drawLapFlash } from './hud.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

/** The three car cards on the menu, in logical coordinates. */
const CARDS = [
  { x: 170, y: 330, w: 280, h: 260 },
  { x: 500, y: 330, w: 280, h: 260 },
  { x: 830, y: 330, w: 280, h: 260 },
];

export function createRenderer(canvas, track) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const decor = buildDecor(track);

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    context.font = `${weight || 600} ${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function panel(x, y, width, height, fill) {
    context.fillStyle = fill || PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
  }

  // ---- scenery: grass stripes, a sand trap by the hairpin, trees, a stand ----

  function drawGrass() {
    context.fillStyle = PALETTE.grassDark;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.grassLight;
    for (let y = 0; y < FIELD.height; y += 80) {
      context.fillRect(0, y, FIELD.width, 40);
    }
    // Mown chevrons, faint, so the grass reads as a field from a screenshot.
    context.fillStyle = 'rgba(255,255,255,0.04)';
    for (const tuft of decor.tufts) {
      context.fillRect(tuft[0], tuft[1], 26, 5);
    }
    // Sand trap outside the hairpin (left side, samples near index 430).
    context.fillStyle = PALETTE.sand;
    context.beginPath();
    context.ellipse(268, 330, 74, 52, -0.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(0,0,0,0.08)';
    context.beginPath();
    context.ellipse(268, 330, 74, 52, -0.5, 0, Math.PI * 2);
    context.stroke();
    // Grandstand along the start straight.
    context.fillStyle = PALETTE.standRoof;
    context.fillRect(560, 716, 320, 14);
    context.fillStyle = PALETTE.stand;
    context.fillRect(568, 730, 304, 46);
    context.fillStyle = '#5d6675';
    for (let row = 0; row < 3; row += 1) {
      for (let i = 0; i < 16; i += 1) {
        context.fillRect(576 + i * 18, 736 + row * 14, 10, 8);
      }
    }
    // Trees: dark canopy circles with a trunk dot, kept clear of the asphalt.
    for (const tree of decor.trees) {
      context.fillStyle = PALETTE.treeDark;
      context.beginPath();
      context.arc(tree[0], tree[1], 17, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.tree;
      context.beginPath();
      context.arc(tree[0] - 3, tree[1] - 3, 12, 0, Math.PI * 2);
      context.fill();
    }
  }

  // ---- the circuit ----

  function tracePath(offset) {
    context.beginPath();
    for (let i = 0; i <= track.count; i += 1) {
      const index = i % track.count;
      const point = track.points[index];
      const normal = track.normals[index];
      const x = point[0] + normal[0] * offset;
      const y = point[1] + normal[1] * offset;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
  }

  function drawTrack() {
    // Asphalt.
    tracePath(0);
    context.fillStyle = PALETTE.asphalt;
    context.fill();
    context.strokeStyle = PALETTE.asphaltEdge;
    context.lineWidth = 2;
    context.stroke();
    // Red/white kerbs on both edges: two dashed strokes, offset by half a dash.
    for (const side of [-1, 1]) {
      tracePath(side * (track.halfWidth - 3));
      context.lineWidth = 7;
      context.setLineDash([18, 18]);
      context.strokeStyle = PALETTE.kerbRed;
      context.stroke();
      context.lineDashOffset = 18;
      context.strokeStyle = PALETTE.kerbWhite;
      context.stroke();
      context.setLineDash([]);
      context.lineDashOffset = 0;
    }
    // Centre dashes, faint.
    tracePath(0);
    context.setLineDash([26, 34]);
    context.strokeStyle = 'rgba(248,248,248,0.35)';
    context.lineWidth = 3;
    context.stroke();
    context.setLineDash([]);
    // Start/finish: a chequered band across the road at sample 0.
    const point = track.points[0];
    const normal = track.normals[0];
    const heading = track.headings[0];
    const across = [-normal[0], -normal[1]];
    const along = [Math.cos(heading), Math.sin(heading)];
    const cols = 8;
    const rows = 2;
    const cell = (track.halfWidth * 2) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if ((r + c) % 2 === 0) continue;
        context.fillStyle = PALETTE.kerbWhite;
        const cx = point[0] + across[0] * (-track.halfWidth + c * cell) + along[0] * (r * 11 - 11);
        const cy = point[1] + across[1] * (-track.halfWidth + c * cell) + along[1] * (r * 11 - 11);
        context.save();
        context.translate(cx, cy);
        context.rotate(heading);
        context.fillRect(0, 0, 11, cell);
        context.restore();
      }
    }
  }

  // ---- cars, skid marks, speed lines ----

  function drawCar(car, isPlayer) {
    context.save();
    context.translate(car.x, car.y);
    // Soft shadow, offset down-right.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.roundRect(-CAR.length / 2 + 3, -CAR.width / 2 + 4, CAR.length, CAR.width, 6);
    context.fill();
    context.rotate(car.angle);
    const def = car.def;
    // Wheels: four dark stubs at the corners.
    context.fillStyle = '#14181d';
    for (const [wx, wy] of [[-11, -11], [11, -11], [-11, 9], [11, 9]]) {
      context.fillRect(wx, wy, 9, 4);
    }
    // Body: a rounded nose, a cockpit, a rear wing.
    context.fillStyle = def.color;
    context.beginPath();
    context.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
    context.fill();
    context.fillStyle = def.dark;
    context.beginPath();
    context.roundRect(-CAR.length / 2 - 2, -CAR.width / 2 + 1, 5, CAR.width - 2, 2);
    context.fill();
    context.fillStyle = '#1b222c';
    context.beginPath();
    context.roundRect(-4, -CAR.width / 2 + 3, 10, CAR.width - 6, 3);
    context.fill();
    context.fillStyle = '#dfe9f2';
    context.beginPath();
    context.arc(2, 0, 3.4, 0, Math.PI * 2);
    context.fill();
    // Number on the roof, readable in a screenshot.
    context.fillStyle = '#ffffff';
    context.font = `800 11px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(car.number, -9, 0.5);
    if (isPlayer) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2.5;
      context.beginPath();
      context.roundRect(-CAR.length / 2 - 3, -CAR.width / 2 - 3, CAR.length + 6, CAR.width + 6, 8);
      context.stroke();
    }
    context.restore();
  }

  function drawSkids(marks) {
    context.save();
    context.strokeStyle = 'rgba(20,20,22,0.5)';
    context.lineWidth = 4;
    context.lineCap = 'round';
    for (const mark of marks) {
      context.globalAlpha = Math.max(0, mark.life);
      context.beginPath();
      context.moveTo(mark.x1, mark.y1);
      context.lineTo(mark.x2, mark.y2);
      context.stroke();
    }
    context.restore();
  }

  function drawSpeedLines(speed) {
    if (speed < 430) return;
    const strength = Math.min(1, (speed - 430) / 160);
    context.save();
    context.strokeStyle = `rgba(255,255,255,${0.35 * strength})`;
    context.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const edge = i % 4;
      let x;
      let y;
      if (edge === 0) {
        x = 20 + Math.random() * 180;
        y = Math.random() * FIELD.height;
      } else if (edge === 1) {
        x = FIELD.width - 20 - Math.random() * 180;
        y = Math.random() * FIELD.height;
      } else if (edge === 2) {
        x = Math.random() * FIELD.width;
        y = 70 + Math.random() * 120;
      } else {
        x = Math.random() * FIELD.width;
        y = FIELD.height - 20 - Math.random() * 120;
      }
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + 34 + Math.random() * 30, y);
      context.stroke();
    }
    context.restore();
  }

  // ---- screens ----

  function drawMenu(state) {
    text('APEX CIRCUIT', FIELD.width / 2, 108, 64, PALETTE.text, 'center', 800);
    text('Sirkuit Sinar — 3 lap, 4 mobil, 1 pemenang', FIELD.width / 2, 148, 22, PALETTE.gold, 'center', 700);
    // A dark backing so the instructions stay readable over the track.
    context.fillStyle = 'rgba(13, 18, 24, 0.72)';
    context.fillRect(240, 268, 800, 36);
    text('Pilih mobilmu — klik kartunya, atau geser dengan ← → lalu tekan Enter', FIELD.width / 2, 292, 20, PALETTE.muted, 'center', 600);
    for (let i = 0; i < PLAYER_CARS.length; i += 1) {
      const car = PLAYER_CARS[i];
      const card = CARDS[i];
      const selected = state.menuSelection === i;
      panel(card.x, card.y, card.w, card.h, selected ? '#1a2432' : PALETTE.panel);
      if (selected) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.roundRect(card.x, card.y, card.w, card.h, 14);
        context.stroke();
      }
      // A top-down preview of the car, parked on the card.
      context.save();
      context.translate(card.x + card.w / 2, card.y + 62);
      context.rotate(0);
      context.fillStyle = car.color;
      context.beginPath();
      context.roundRect(-34, -18, 68, 36, 8);
      context.fill();
      context.fillStyle = '#1b222c';
      context.beginPath();
      context.roundRect(-8, -12, 20, 24, 4);
      context.fill();
      context.fillStyle = car.dark;
      context.fillRect(-36, -17, 8, 34);
      context.restore();
      text(car.name, card.x + card.w / 2, card.y + 122, 30, car.color, 'center', 800);
      text(car.tag, card.x + card.w / 2, card.y + 150, 16, PALETTE.muted, 'center', 600);
      // Stat bars: acceleration, top speed, handling.
      const stats = [
        ['Akselerasi', car.accel / 500],
        ['Top speed', car.topSpeed / 600],
        ['Handling', car.grip / 1.2],
      ];
      for (let s = 0; s < stats.length; s += 1) {
        const y = card.y + 178 + s * 26;
        text(stats[s][0], card.x + 22, y, 14, PALETTE.muted, 'left', 600);
        context.fillStyle = '#2b3442';
        context.fillRect(card.x + 118, y - 11, 138, 9);
        context.fillStyle = car.color;
        context.fillRect(card.x + 118, y - 11, 138 * Math.min(1, stats[s][1]), 9);
      }
    }
    context.fillStyle = 'rgba(13, 18, 24, 0.72)';
    context.fillRect(200, 626, 880, 100);
    text('↑ gas · ↓ rem · ← → setir · R restart · P jeda', FIELD.width / 2, 648, 19, PALETTE.text, 'center', 600);
    text('3 lap mengelilingi Sirkuit Sinar. Potong tikungan lewat kerb, jangan keluar ke rumput.', FIELD.width / 2, 678, 17, PALETTE.muted, 'center', 600);
    if (state.bestLapEver > 0) {
      text(`Best lap kamu: ${formatTime(state.bestLapEver)}`, FIELD.width / 2, 716, 18, PALETTE.gold, 'center', 700);
    }
  }

  function drawResults(state) {
    const race = state.race;
    const player = race.player;
    context.fillStyle = 'rgba(10, 14, 19, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const panelW = 640;
    const panelH = 470;
    const x = (FIELD.width - panelW) / 2;
    const y = (FIELD.height - panelH) / 2;
    panel(x, y, panelW, panelH);
    const won = race.position === 1;
    text(won ? 'MENANG!' : 'FINISH!', FIELD.width / 2, y + 78, 52, won ? PALETTE.gold : PALETTE.text, 'center', 800);
    text(
      won ? 'Kamu juara Sirkuit Sinar!' : `Kamu finis P${race.position} dari 4 — ${race.position === 2 ? 'selisih tipis!' : 'coba lagi dengan mobil lain.'}`,
      FIELD.width / 2, y + 116, 20, PALETTE.muted, 'center', 600,
    );
    const rows = [
      ['Total waktu', formatTime(race.raceTime)],
      ['Best lap', formatTime(race.bestLap)],
      ['Lap 1', formatTime(player.lapTimes[0])],
      ['Lap 2', formatTime(player.lapTimes[1])],
      ['Lap 3', formatTime(player.lapTimes[2])],
    ];
    for (let i = 0; i < rows.length; i += 1) {
      const rowY = y + 168 + i * 40;
      text(rows[i][0], x + 90, rowY, 22, PALETTE.muted, 'left', 600);
      text(rows[i][1], x + panelW - 90, rowY, 22, i < 2 ? PALETTE.gold : PALETTE.text, 'right', 800);
    }
    text('Tekan R atau klik untuk balapan lagi', FIELD.width / 2, y + panelH - 36, 22, PALETTE.gold, 'center', 700);
  }

  /** Paint one frame: scenery, track, cars, HUD or a panel for the screen. */
  function draw(state) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGrass();
    drawTrack();
    drawSkids(state.skidMarks);
    const cars = state.cars;
    for (const car of cars) {
      if (car !== state.race.player) drawCar(car, false);
    }
    drawCar(state.race.player, true);
    if (state.screen === SCREEN_MENU) {
      drawMenu(state);
      return;
    }
    drawHud(context, state.race);
    drawSpeedLines(Math.abs(state.race.player.speed));
    if (state.lapFlash > 0) drawLapFlash(context, state.lapFlashText);
    if (state.screen === SCREEN_COUNTDOWN) {
      drawCountdown(context, state.countdownLabel, 'Siap-siap… gas saat GO!');
    } else if (state.screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(10, 14, 19, 0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      text('Jeda', FIELD.width / 2, FIELD.height / 2 - 10, 56, PALETTE.text, 'center', 800);
      text('Tekan P untuk lanjut', FIELD.width / 2, FIELD.height / 2 + 40, 22, PALETTE.muted, 'center', 600);
    } else if (state.screen === SCREEN_RESULTS) {
      drawResults(state);
    }
  }

  /** CSS pixels on the canvas -> logical playfield coordinates. */
  function toLogical(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    const px = cssX * ratio;
    const py = cssY * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  /** Which menu car card (if any) the logical point falls on. */
  function carCardAt(x, y) {
    for (let i = 0; i < CARDS.length; i += 1) {
      const card = CARDS[i];
      if (x >= card.x && x <= card.x + card.w && y >= card.y && y <= card.y + card.h) return i;
    }
    return -1;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, carCardAt };
}

/** Fixed decoration, seeded so the trees and tufts never move between runs. */
function buildDecor(track) {
  const random = createRandom(7);
  const trees = [];
  const tufts = [];
  let guard = 0;
  while (trees.length < 46 && guard < 600) {
    guard += 1;
    const x = range(random, 30, FIELD.width - 30);
    const y = range(random, 30, FIELD.height - 30);
    // Keep trees off the road and off the grandstand strip.
    const near = track.nearest(x, y, 0);
    if (near.distance < track.halfWidth + 46) continue;
    if (y > 700 && x > 540 && x < 900) continue;
    if (trees.some((t) => Math.hypot(t[0] - x, t[1] - y) < 52)) continue;
    trees.push([x, y]);
  }
  for (let i = 0; i < 90; i += 1) {
    tufts.push([range(random, 10, FIELD.width - 40), range(random, 10, FIELD.height - 20)]);
  }
  return { trees, tufts };
}
