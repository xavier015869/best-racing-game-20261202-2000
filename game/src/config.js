// Apex Circuit — every tuning number, colour and car definition in one place.
// The playfield is a fixed 1280x800 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Laps that make up one race. */
export const RACE_LAPS = 3;

/** Half the drivable width of the asphalt, in pixels. */
export const TRACK_HALF_WIDTH = 56;

/** How many points the closed centreline is sampled into. */
export const TRACK_SAMPLES = 720;

/**
 * The circuit's shape, as control points for a closed Catmull-Rom spline.
 * Read clockwise from the start/finish straight along the bottom: a fast
 * sweep into turn 1, an S-curve on the right, a climb to the top straight,
 * a tight hairpin on the left, and a downhill run back to the start.
 * The first point is the start/finish line.
 */
export const TRACK_CONTROL = [
  [230, 662],
  [560, 662],
  [900, 662],
  [1080, 622],
  [1162, 500],
  [1132, 382],
  [1012, 300],
  [882, 352],
  [800, 282],
  [700, 172],
  [520, 132],
  [360, 152],
  [250, 232],
  [170, 332],
  [140, 482],
  [170, 602],
];

/** The three cars the player can pick on the menu. */
export const PLAYER_CARS = [
  {
    id: 'comet',
    name: 'KOMET',
    tag: 'Lincah di tikungan',
    color: '#ffd23e',
    dark: '#c79a12',
    accel: 475,
    topSpeed: 505,
    grip: 1.18,
    desc: 'Akselerasi tercepat, handling terbaik, top speed paling rendah.',
  },
  {
    id: 'falcon',
    name: 'FALCON',
    tag: 'Seimbang di semua sisi',
    color: '#37b6ff',
    dark: '#1478b8',
    accel: 432,
    topSpeed: 545,
    grip: 1.0,
    desc: 'Paket tengah yang aman: cepat di lurus, nurut di tikungan.',
  },
  {
    id: 'titan',
    name: 'TITAN',
    tag: 'Raja trek lurus',
    color: '#ff5a5a',
    dark: '#b81f1f',
    accel: 388,
    topSpeed: 585,
    grip: 0.88,
    desc: 'Top speed tertinggi, tapi butuh rem lebih awal sebelum tikungan.',
  },
];

/** The three AI rivals: fixed colours, silhouettes and base pace. */
export const RIVALS = [
  { name: 'VEX', color: '#37d67a', dark: '#14854a', accel: 442, topSpeed: 522, grip: 1.0, baseSpeed: 492, lane: -26 },
  { name: 'NOVA', color: '#b678f0', dark: '#7a3fc0', accel: 430, topSpeed: 508, grip: 1.0, baseSpeed: 478, lane: 24 },
  { name: 'ORION', color: '#ff9a3d', dark: '#c96a10', accel: 418, topSpeed: 496, grip: 1.0, baseSpeed: 466, lane: 0 },
];

/** Car body size, in pixels (top-down view, nose pointing along +x before rotation). */
export const CAR = { length: 34, width: 18, radius: 15 };

/** Pixels per second shown as one km/h on the speedometer. */
export const KMH_PER_PX = 0.55;

export const PALETTE = {
  backdrop: '#0d1f14',
  grassLight: '#3f9e4d',
  grassDark: '#378a44',
  sand: '#d9c27a',
  asphalt: '#3a3f47',
  asphaltEdge: '#2c3038',
  kerbRed: '#e23b3b',
  kerbWhite: '#f4f4f4',
  lineWhite: '#f8f8f8',
  lineYellow: '#ffd23e',
  tree: '#1e6b2e',
  treeDark: '#155022',
  stand: '#8a93a6',
  standRoof: '#e23b3b',
  panel: '#10151d',
  panelEdge: '#2b3442',
  text: '#f2f5f7',
  muted: '#9aa7b5',
  gold: '#ffd23e',
  red: '#ff5a5a',
  green: '#37d67a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best lap is kept between visits (this browser only). */
export const BEST_KEY = 'apex-circuit.best-lap';
