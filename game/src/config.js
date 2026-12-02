// Emberline GP — configuration and track data.
// One job: every tunable number and the circuit's control points live here,
// so balance and layout can change without touching physics or rendering.

export const GAME = {
  title: 'Emberline GP',
  laps: 3,
  canvasWidth: 1280,
  canvasHeight: 720,
  // World units are pixels on the circuit map; 1 unit ~ 1 m at the drawn scale.
  offTrackSlowdown: 0.55, // speed multiplier while on grass
  wallBounce: 0.35, // speed kept after a hard curb/wall scrape
  countdownMs: 3000,
};

export const CARS = [
  // Four cars that drive differently, not just four paint jobs: each one
  // has its own top speed, launch, grip and steering, and its own
  // silhouette. Ember is the balanced all-rounder; Marina grips and
  // corners flat but tops out early; Kestrel launches hardest and slides;
  // Solstice is the fastest in a straight line and the laziest out of a
  // corner. The spread is wide on purpose — swap cars and the race feels
  // different, especially through the hairpin and the S-curves.
  {
    id: 'player',
    name: 'Ember',
    color: '#ff5a3c', // ember orange-red
    accent: '#ffd23e',
    topSpeed: 348, // world units per second (~ 190 km/h shown)
    accel: 225,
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
    topSpeed: 322,
    accel: 205,
    brake: 440,
    grip: 4.1,
    steer: 2.6,
    shape: 'wedge', // flat nose, wide tail, planted in corners
  },
  {
    id: 'ai-2',
    name: 'Kestrel',
    color: '#37c978',
    accent: '#e2ffe9',
    topSpeed: 336,
    accel: 260,
    brake: 400,
    grip: 2.9,
    steer: 2.2,
    shape: 'bullet', // rounded single-seater, tail-happy
  },
  {
    id: 'ai-3',
    name: 'Solstice',
    color: '#b06bff',
    accent: '#f0dcff',
    topSpeed: 368,
    accel: 190,
    brake: 410,
    grip: 3.0,
    steer: 2.05,
    shape: 'formula', // open-wheel: narrow body, exposed wheels, tall wing
  },
];

// Two circuits. The loop runs clockwise on both; the start/finish line
// sits mid-way along the south straight. Track 1 is the fast coastal
// circuit: a banked sweep up the east side, a tight hairpin at the
// north-east, an S-curve through the middle, and a downhill run back to
// the straight. Track 2 is the harbour loop: shorter, narrower and
// technical — short straights, hard braking zones and a chicane, so the
// same cars race differently there (Marina's grip pays, Solstice's top
// speed rarely gets used).
export const TRACKS = [
  {
    id: 'coast',
    name: 'Emberline Coast Circuit',
    blurb: 'Fast coastal sweeps, a hairpin and an S-curve.',
    width: 116,
    world: { w: 2500, h: 1650 },
    points: [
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
    ],
    // Decorations placed by hand so nothing sits on the asphalt: trees,
    // stands, a lake in the infield and the pit building beside the
    // start straight.
    decor: {
      trees: [
        [520, 1120], [760, 1140], [1240, 1120], [1500, 1080], [1880, 980],
        [2050, 760], [1900, 330], [1450, 330], [1080, 330], [760, 330],
        [520, 950], [250, 800], [220, 1080], [900, 900], [1500, 850],
        [1700, 700], [700, 700], [1150, 900], [1850, 560], [420, 430],
      ],
      stands: [
        { x: 700, y: 1400, w: 420, h: 46, label: 'MAIN STAND' },
        { x: 1750, y: 1300, w: 200, h: 40, label: 'EAST STAND' },
        { x: 900, y: 300, w: 260, h: 40, label: 'NORTH STAND' },
      ],
      lake: { x: 1150, y: 950, rx: 150, ry: 70 },
      pitBuilding: { x: 560, y: 1400, w: 180, h: 54 },
    },
  },
  {
    id: 'harbour',
    name: 'Harbour Loop',
    blurb: 'Tight harbour streets — short straights, hard braking, a chicane.',
    width: 104,
    world: { w: 2300, h: 1500 },
    points: [
      [400, 1150],
      [900, 1260],
      [1400, 1240],
      [1800, 1100],
      [2020, 850],
      [2000, 580], // hairpin entry, east wall
      [1820, 400], // hairpin apex
      [1500, 340],
      [1180, 380], // north straight
      [950, 500], // chicane: left
      [800, 700], // chicane: dip
      [650, 520], // chicane: right
      [450, 420],
      [300, 650],
      [280, 900],
    ],
    decor: {
      trees: [
        [600, 1000], [1500, 950], [1750, 700], [500, 800], [2100, 1150],
        [120, 520], [1150, 150], [1850, 150], [120, 1250], [2150, 1250],
        [950, 1000], [1400, 600], [550, 250], [200, 950], [1650, 950],
        [1050, 850], [1980, 1180], [350, 1350], [1250, 1100], [700, 1450],
      ],
      stands: [
        { x: 700, y: 1380, w: 380, h: 46, label: 'HARBOUR STAND' },
        { x: 1200, y: 180, w: 300, h: 40, label: 'NORTH STAND' },
      ],
      lake: { x: 1150, y: 850, rx: 120, ry: 60 },
      pitBuilding: { x: 480, y: 1360, w: 180, h: 54 },
    },
  },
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
