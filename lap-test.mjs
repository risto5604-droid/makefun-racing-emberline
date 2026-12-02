// Emberline GP — Node lap test (no DOM needed: track, physics, AI are pure).
// For EACH track: all 4 cars drive 3 laps on autopilot AI, stay on asphalt,
// finish with sane lap times, and no position ever goes NaN. Also checks
// every decor item sits off the asphalt and the two tracks differ in
// length and character. Run: node lap-test.mjs (from the repo root).
import { TRACKS, CARS, START } from './game/src/config.js';
import { Track } from './game/src/track.js';
import { makeCar, stepCar } from './game/src/physics.js';
import { makeAiDriver, aiControls } from './game/src/ai.js';

const DT = 1 / 60;
const MAX_SIM_S = 300;
let failures = 0;
function check(ok, msg) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!ok) failures++;
}

for (const def of TRACKS) {
  const track = new Track(def.points, def.width);
  console.log(`\n== ${def.name} (${def.id}) ==`);
  console.log(`  length ${Math.round(track.length)} units, width ${def.width}`);
  check(track.length > 3000, `track length sane (${Math.round(track.length)})`);

  // Decor must sit off the asphalt.
  const margin = def.width / 2 + 25;
  for (const [x, y] of def.decor.trees) {
    const q = track.query(x, y);
    check(q.distance > margin, `tree [${x},${y}] off asphalt (dist ${Math.round(q.distance)})`);
  }
  for (const st of def.decor.stands) {
    const cx = st.x + st.w / 2;
    const cy = st.y + st.h / 2;
    const q = track.query(cx, cy);
    check(q.distance > margin, `stand '${st.label}' off asphalt (dist ${Math.round(q.distance)})`);
  }
  const lakeQ = track.query(def.decor.lake.x, def.decor.lake.y);
  check(
    lakeQ.distance > def.width / 2 + Math.max(def.decor.lake.rx, def.decor.lake.ry),
    `lake off asphalt (dist ${Math.round(lakeQ.distance)})`,
  );
  const pitQ = track.query(
    def.decor.pitBuilding.x + def.decor.pitBuilding.w / 2,
    def.decor.pitBuilding.y + def.decor.pitBuilding.h / 2,
  );
  check(pitQ.distance > margin, `pit building off asphalt (dist ${Math.round(pitQ.distance)})`);

  // Grid: same staggered spots as the game.
  const GRID_ORDER = [3, 0, 1, 2];
  function gridSpot(spot) {
    const p = track.pointAt(track.length - spot.back);
    const nx = -Math.sin(p.heading);
    const ny = Math.cos(p.heading);
    return { x: p.x + nx * spot.lateral, y: p.y + ny * spot.lateral, heading: p.heading };
  }
  const cars = CARS.map((spec, i) => {
    const s = gridSpot(START.spots[GRID_ORDER[i]]);
    const car = makeCar(spec, s.x, s.y, s.heading);
    const q = track.query(s.x, s.y);
    car._lastProgress = q.progress;
    car.totalProgress = q.progress - track.length;
    return car;
  });
  const drivers = cars.map((car, i) => makeAiDriver(car, [-34, 0, 34, 0][i]));

  // Race: 3 laps, every car on AI (the player car runs the same AI as the
  // in-game autopilot). Race clock starts at 0 like the real countdown.
  let simMs = 0;
  const offTrackFrames = cars.map(() => 0);
  const frames = Math.round(MAX_SIM_S / DT);
  let finishedAt = null;
  for (let f = 0; f < frames; f++) {
    simMs = f * DT * 1000;
    for (let i = 0; i < cars.length; i++) {
      const c = aiControls(drivers[i], track, cars[0].totalProgress, DT);
      stepCar(cars[i], c, track, DT, simMs);
      if (cars[i].offTrack) offTrackFrames[i]++;
      if (!Number.isFinite(cars[i].x) || !Number.isFinite(cars[i].y) || !Number.isFinite(cars[i].speed)) {
        throw new Error(`${def.id}: car ${i} went NaN at ${simMs}ms`);
      }
    }
    if (cars.every((c) => c.lap > 3)) {
      finishedAt = simMs;
      break;
    }
  }
  check(finishedAt !== null, `all 4 cars finished 3 laps (took ${(finishedAt / 1000).toFixed(1)}s sim)`);
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i];
    check(car.lap > 3, `${car.spec.name} completed 3 laps (lap ${car.lap})`);
    check(car.lapTimes.length === 3, `${car.spec.name} recorded 3 lap times`);
    const lapStr = car.lapTimes.map((t) => (t / 1000).toFixed(1) + 's').join(', ');
    console.log(`  ${car.spec.name}: laps ${lapStr}, finish ${(car.finishTime / 1000).toFixed(1)}s`);
    const offPct = ((offTrackFrames[i] / frames) * 100).toFixed(1);
    check(offTrackFrames[i] / frames < 0.05, `${car.spec.name} on asphalt (off-track ${offPct}% of frames)`);
  }
  // The cars must actually drive differently: lap times must spread.
  const bests = cars.map((c) => Math.min(...c.lapTimes));
  const spread = Math.max(...bests) - Math.min(...bests);
  console.log(`  best-lap spread across cars: ${(spread / 1000).toFixed(2)}s`);
  check(spread > 500, `cars drive differently (best-lap spread ${(spread / 1000).toFixed(2)}s > 0.5s)`);
}

// The two tracks must be genuinely different circuits.
check(
  Math.abs(TRACKS[0].points.length - TRACKS[1].points.length) >= 0 &&
    new Track(TRACKS[0].points, TRACKS[0].width).length !==
      new Track(TRACKS[1].points, TRACKS[1].width).length,
  'tracks differ in length',
);
const len0 = new Track(TRACKS[0].points, TRACKS[0].width).length;
const len1 = new Track(TRACKS[1].points, TRACKS[1].width).length;
console.log(`\nTrack lengths: coast ${Math.round(len0)}, harbour ${Math.round(len1)}`);
check(len1 < len0, 'harbour loop is the shorter, tighter circuit');

console.log(failures === 0 ? '\nALL LAP TESTS PASSED' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
