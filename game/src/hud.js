// The heads-up display, drawn in logical 1280x800 coordinates on top of the
// track: a dark bar across the top with the lap, the speedometer, the race
// position, the running time and the best lap — everything a screenshot needs
// to read as a race at a glance. Also the countdown numerals and the small
// "off track" warning.

import { FIELD, FONT, KMH_PER_PX, PALETTE, RACE_LAPS } from './config.js';
import { formatTime } from './cars.js';

const BAR_HEIGHT = 56;

function text(ctx, value, x, y, size, color, align, weight) {
  ctx.font = `${weight || 600} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function pill(ctx, x, y, width, height, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 9);
  ctx.fill();
}

/**
 * Draw the race HUD: lap, position, speed, race time and best lap.
 * `race` carries { player, position, raceTime, bestLap, lap }.
 */
export function drawHud(ctx, race) {
  const player = race.player;
  const kmh = Math.round(Math.abs(player.speed) * KMH_PER_PX);

  ctx.save();
  ctx.fillStyle = 'rgba(13, 18, 24, 0.82)';
  ctx.fillRect(0, 0, FIELD.width, BAR_HEIGHT);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, BAR_HEIGHT, FIELD.width, 3);

  // Lap, left.
  text(ctx, 'LAP', 24, 24, 15, PALETTE.muted, 'left', 700);
  text(ctx, `${Math.min(player.lap, RACE_LAPS)}/${RACE_LAPS}`, 24, 50, 26, PALETTE.text, 'left', 800);

  // Position, next to it — big, because the fight is the point.
  text(ctx, 'POS', 150, 24, 15, PALETTE.muted, 'left', 700);
  const posText = `P${race.position}/4`;
  text(ctx, posText, 150, 50, 26, race.position === 1 ? PALETTE.gold : PALETTE.text, 'left', 800);

  // Speed, centred and largest.
  text(ctx, `${kmh}`, FIELD.width / 2 - 34, 50, 40, PALETTE.text, 'right', 800);
  text(ctx, 'km/h', FIELD.width / 2 - 22, 50, 18, PALETTE.muted, 'left', 700);
  if (player.offTrack) {
    text(ctx, 'OFF TRACK', FIELD.width / 2, 24, 14, PALETTE.red, 'center', 800);
  }

  // Race time and best lap, right.
  text(ctx, 'TIME', FIELD.width - 268, 24, 15, PALETTE.muted, 'left', 700);
  text(ctx, formatTime(race.raceTime), FIELD.width - 268, 50, 26, PALETTE.text, 'left', 800);
  text(ctx, 'BEST LAP', FIELD.width - 118, 24, 15, PALETTE.muted, 'left', 700);
  text(ctx, formatTime(race.bestLap), FIELD.width - 118, 50, 26, PALETTE.gold, 'left', 800);
  ctx.restore();
}

/** The 3-2-1-GO numerals in the middle of the screen. */
export function drawCountdown(ctx, label, sub) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 120px ${FONT}`;
  ctx.fillStyle = label === 'GO!' ? PALETTE.green : PALETTE.text;
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 18;
  ctx.fillText(label, FIELD.width / 2, FIELD.height / 2 - 20);
  ctx.shadowBlur = 0;
  ctx.font = `700 24px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(sub, FIELD.width / 2, FIELD.height / 2 + 70);
  ctx.restore();
}

/** A small "lap complete" flash under the HUD. */
export function drawLapFlash(ctx, message) {
  ctx.save();
  pill(ctx, FIELD.width / 2 - 130, 72, 260, 40, 'rgba(13, 18, 24, 0.85)');
  text(ctx, message, FIELD.width / 2, 99, 22, PALETTE.gold, 'center', 800);
  ctx.restore();
}
