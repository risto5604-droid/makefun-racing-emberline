// Emberline GP — configuration and track data.
// One job: every tunable number and the circuit's control points live here,
// so balance and layout can change without touching physics or rendering.

export const GAME = {
  title: 'Emberline GP',
  circuitName: 'Emberline Coast Circuit',
  laps: 3,
  canvasWidth: 1280,
  canvasHeight: 720,
  // World units are pixels on the circuit map; 1 unit ~ 1 m at the drawn scale.
  trackWidth: 116,
  offTrackSlowdown: 0.55, // speed multiplier while on grass
  wallBounce: 0.35, // speed kept after a hard curb/wall scrape
  countdownMs: 3000,
};

export const CARS = [
  {
    id: 'player',
    name: 'Ember',
    color: '#ff5a3c', // ember orange-red
    accent: '#ffd23e',
    topSpeed: 342, // world units per second (~ 190 km/h shown)
    accel: 210,
    brake: 420,
    grip: 3.4, // how fast velocity aligns to heading
    steer: 2.35, // radians per second at full lock
    shape: 'dart', // pointed nose, wide rear wing
  },
  {
    id: 'ai-1',
    name: 'Marina',
    color: '#2e9bff',
    accent: '#bfe6ff',
    topSpeed: 336,
    accel: 205,
    brake: 410,
    grip: 3.3,
    steer: 2.3,
    shape: 'wedge',
  },
  {
    id: 'ai-2',
    name: 'Kestrel',
    color: '#37c978',
    accent: '#e2ffe9',
    topSpeed: 330,
    accel: 215,
    brake: 430,
    grip: 3.6,
    steer: 2.45,
    shape: 'bullet',
  },
  {
    id: 'ai-3',
    name: 'Solstice',
    color: '#b06bff',
    accent: '#f0dcff',
    topSpeed: 348,
    accel: 195,
    brake: 400,
    grip: 3.1,
    steer: 2.2,
    shape: 'dart',
  },
];

// Circuit control points (x, y) in world units. The loop runs clockwise:
// the start/finish line sits mid-way along the long south straight, then
// a fast banked sweep up the east side, a tight hairpin at the north-east,
// an S-curve through the middle, and a downhill run back to the straight.
export const TRACK_POINTS = [
  [1020, 1290],
  [1620, 1270],
  [2040, 1150],
  [2210, 900],
  [2180, 640],
  [1980, 470], // hairpin entry
  [1720, 430],
  [1520, 560], // S-curve: left
  [1330, 720], // S-curve: right
  [1150, 560],
  [920, 440],
  [660, 480],
  [470, 680],
  [360, 940],
  [330, 1150],
  [420, 1290],
];

export const START = {
  // Staggered grid: each spot is a distance back from the start line
  // (measured along the track, so the grid follows the corner) plus a
  // lateral offset. The player takes the last spot — every race starts
  // with an overtake story. Order: AI front row, AI back row, player last.
  spots: [
    { back: 60, lateral: -30 },
    { back: 95, lateral: 30 },
    { back: 130, lateral: -30 },
    { back: 165, lateral: 30 },
  ],
};

// Decorations placed by hand so nothing sits on the asphalt: trees, stands,
// a lake in the infield and the pit building beside the start straight.
export const DECOR = {
  trees: [
    [520, 1120], [760, 1140], [1240, 1120], [1500, 1080], [1880, 980],
    [2050, 760], [1900, 330], [1450, 330], [1080, 330], [760, 330],
    [540, 560], [250, 800], [260, 1080], [900, 900], [1500, 850],
    [1700, 700], [700, 700], [1150, 900], [1850, 560], [420, 430],
  ],
  stands: [
    { x: 700, y: 1400, w: 420, h: 46, label: 'MAIN STAND' },
    { x: 1750, y: 1300, w: 200, h: 40, label: 'EAST STAND' },
    { x: 900, y: 300, w: 260, h: 40, label: 'NORTH STAND' },
  ],
  lake: { x: 1150, y: 950, rx: 150, ry: 70 },
  pitBuilding: { x: 560, y: 1400, w: 180, h: 54 },
};
