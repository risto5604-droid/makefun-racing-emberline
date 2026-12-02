// Emberline GP — main loop and state machine.
// One job: wire config, track, physics, AI, rendering, sound, HUD and input
// together; own the race states (menu → countdown → racing → paused →
// finished) and the per-frame update. No drawing code lives here.

import { GAME, CARS, TRACKS, START } from './config.js';
import { Track } from './track.js';
import { makeCar, stepCar, resetCar } from './physics.js';
import { makeAiDriver, aiControls } from './ai.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';

const canvas = document.getElementById('game');
canvas.width = GAME.canvasWidth;
canvas.height = GAME.canvasHeight;

// The active circuit. The menu lets the player pick between the two
// tracks; switching rebuilds the track geometry, the world layer and the
// grid, so a race on either circuit starts clean.
let trackIndex = 0;
let track = new Track(TRACKS[0].points, TRACKS[0].width);
let world = TRACKS[0].world;
const renderer = createRenderer(canvas);
let worldLayer = renderer.buildWorldLayer(track, TRACKS[0].decor, world);
const sound = createSound();
const hud = createHud(document.getElementById('hud'), TRACKS);
const input = createInput(handleAction);
hud.setTrackName(TRACKS[0].name);

// Grid: the player starts LAST (4th) so every race has an overtake story.
// Spots are measured back from the start line along the track, so the grid
// follows the corner onto the asphalt instead of cutting across the grass.
const GRID_ORDER = [3, 0, 1, 2]; // car index -> START spot
function gridSpot(spot) {
  const p = track.pointAt(track.length - spot.back);
  const nx = -Math.sin(p.heading);
  const ny = Math.cos(p.heading);
  return { x: p.x + nx * spot.lateral, y: p.y + ny * spot.lateral, heading: p.heading };
}

let cars;
let player;
let drivers;
let playerDriver;

// (Re)build the grid on the current track: fresh cars, fresh AI drivers,
// each car on its staggered spot with honest negative progress behind the
// start line, so the HUD position is right from the grid.
function setupGrid() {
  cars = CARS.map((spec, i) => {
    const s = gridSpot(START.spots[GRID_ORDER[i]]);
    const car = makeCar(spec, s.x, s.y, s.heading);
    const q = track.query(s.x, s.y);
    car._lastProgress = q.progress;
    // Behind the start line counts as negative progress, so the HUD position
    // is honest from the grid: the player in 4th, the front row ahead.
    car.totalProgress = q.progress - track.length;
    return car;
  });
  player = cars[0];
  drivers = cars.slice(1).map((car, i) => makeAiDriver(car, [-34, 0, 34][i]));
  playerDriver = makeAiDriver(player, 0);
}
setupGrid();

function loadTrack(index) {
  if (index === trackIndex) return;
  trackIndex = index;
  const def = TRACKS[trackIndex];
  track = new Track(def.points, def.width);
  world = def.world;
  worldLayer = renderer.buildWorldLayer(track, def.decor, world);
  setupGrid();
  state.camera.x = player.x;
  state.camera.y = player.y;
  state.marks.length = 0;
  state.particles.length = 0;
  hud.setTrackName(def.name);
}

const state = {
  mode: 'menu', // menu | countdown | racing | paused | finished
  raceStartMs: 0,
  raceMs: 0,
  countdownLeft: 0,
  lastBeep: -1,
  camera: { x: player.x, y: player.y, zoom: 0.92 },
  marks: [], // tyre marks {x1,y1,x2,y2,life}
  particles: [], // smoke puffs {x,y,size,life,max}
  lastMark: null,
  autopilot: false, // debug/demo: the AI drives the player car
};

function resetRace(now) {
  const t = now ?? performance.now();
  for (let i = 0; i < cars.length; i++) {
    const s = gridSpot(START.spots[GRID_ORDER[i]]);
    resetCar(cars[i], s.x, s.y, s.heading, 0); // lap clock: race time, starts at 0
    const q = track.query(s.x, s.y);
    cars[i]._lastProgress = q.progress;
    cars[i].totalProgress = q.progress - track.length;
  }
  state.marks.length = 0;
  state.particles.length = 0;
  state.raceMs = 0;
  state.raceStartMs = t;
  state.camera.x = player.x;
  state.camera.y = player.y;
}

function startCountdown() {
  resetRace();
  state.mode = 'countdown';
  state.countdownLeft = GAME.countdownMs;
  state.lastBeep = -1;
  hud.hideMenu();
  hud.hideResults();
  hud.showPaused(false);
  sound.unlock();
}

function handleAction(action) {
  if (action === 'confirm' && state.mode === 'menu') startCountdown();
  if (action === 'confirm' && state.mode === 'finished') startCountdown();
  if (action === 'pause') {
    if (state.mode === 'racing') {
      state.mode = 'paused';
      hud.showPaused(true);
    } else if (state.mode === 'paused') {
      state.mode = 'racing';
      hud.showPaused(false);
    }
  }
  if (action === 'restart' && (state.mode === 'racing' || state.mode === 'paused' || state.mode === 'finished')) {
    startCountdown();
  }
  if (action === 'mute') {
    hud.setMute(sound.toggleMute());
  }
}

hud.onStart(() => {
  sound.unlock();
  startCountdown();
});
hud.onTrackSelect((i) => {
  loadTrack(i);
  hud.setTrackSelection(i);
});
hud.onAgain(() => startCountdown());
hud.onResume(() => handleAction('pause'));
hud.onRestart(() => startCountdown());
hud.onMute(() => handleAction('mute'));

function spawnSmoke(car, dt) {
  for (let i = 0; i < 2; i++) {
    state.particles.push({
      x: car.x - Math.cos(car.heading) * 20 + (Math.random() - 0.5) * 14,
      y: car.y - Math.sin(car.heading) * 20 + (Math.random() - 0.5) * 14,
      size: 5 + Math.random() * 7,
      life: 0.6,
      max: 0.6,
    });
  }
}

function addTyreMarks(car, dt) {
  const rearX = car.x - Math.cos(car.heading) * 16;
  const rearY = car.y - Math.sin(car.heading) * 16;
  const nx = -Math.sin(car.heading);
  const ny = Math.cos(car.heading);
  for (const side of [-9, 9]) {
    const x = rearX + nx * side;
    const y = rearY + ny * side;
    if (state.lastMark) {
      state.marks.push({ x1: state.lastMark.x, y1: state.lastMark.y, x2: x, y2: y, life: 4 });
      if (state.marks.length > 500) state.marks.shift();
    }
    state.lastMark = { x, y };
  }
}

function update(dt, now) {
  if (state.mode === 'countdown') {
    state.countdownLeft -= dt * 1000;
    const lights = Math.max(0, Math.min(3, 3 - Math.floor(state.countdownLeft / 1000)));
    const beepIndex = lights;
    if (beepIndex !== state.lastBeep && lights > 0) {
      sound.countBeep(false);
      state.lastBeep = beepIndex;
    }
    hud.setLights(lights, false);
    if (state.countdownLeft <= 0) {
      state.mode = 'racing';
      state.raceStartMs = now;
      for (const car of cars) {
        // Race clock starts at zero; lap times are measured in race time.
        car.lapStartTime = 0;
      }
      hud.setLights(3, true);
      sound.countBeep(true);
      setTimeout(() => hud.hideLights(), 700);
      hud.toast('GO! 3 laps — race!');
    }
    return;
  }
  if (state.mode !== 'racing') return;

  state.raceMs = now - state.raceStartMs;

  // Player: keyboard, or the autopilot (same AI as the opponents) when a
  // scripted playtest or demo asks for it.
  const controls = state.autopilot
    ? aiControls(playerDriver, track, player.totalProgress, dt)
    : input.controls();
  stepCar(player, controls, track, dt, state.raceMs);
  if (player.drift > 0.45 && Math.abs(player.speed) > 60) {
    addTyreMarks(player, dt);
    if (Math.random() < 0.6) spawnSmoke(player, dt);
  } else {
    state.lastMark = null;
  }
  if (player.scraping && Math.random() < 0.5) spawnSmoke(player, dt);

  // AI opponents.
  for (const driver of drivers) {
    const c = aiControls(driver, track, player.totalProgress, dt);
    stepCar(driver.car, c, track, dt, state.raceMs);
    if (driver.car.drift > 0.5 && Math.abs(driver.car.speed) > 60 && Math.random() < 0.4) {
      spawnSmoke(driver.car, dt);
    }
  }

  // Finish: 3 laps done.
  if (!player.finished && player.lap > GAME.laps) {
    player.finished = true;
    player.finishTime = state.raceMs;
    finishRace();
  }
  for (const car of cars) {
    if (car !== player && !car.finished && car.lap > GAME.laps) {
      car.finished = true;
      car.finishTime = state.raceMs;
    }
  }

  // Particles fade; marks fade slowly.
  for (const p of state.particles) {
    p.life -= dt;
    p.size += dt * 14;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const m of state.marks) m.life -= dt * 0.25;
  state.marks = state.marks.filter((m) => m.life > 0);

  // Lap toasts.
  if (player.lapTimes.length > 0 && player.lapTimes.length !== state._toastLap) {
    state._toastLap = player.lapTimes.length;
    const last = player.lapTimes[player.lapTimes.length - 1];
    if (player.lap <= GAME.laps) hud.toast(`Lap ${player.lap} — last ${fmtLap(last)}`);
  }

  sound.update(player.speed, player.drift, controls.handbrake);
}

function fmtLap(ms) {
  const s = ms / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
}

function finishRace() {
  state.mode = 'finished';
  sound.finishBeep();
  const sorted = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  const place = sorted.indexOf(player) + 1;
  // Only the race's own laps count: a crossing that ends the race also
  // records a lap time, which belongs to no completed lap.
  const laps = player.lapTimes.slice(0, GAME.laps);
  const best = laps.length ? Math.min(...laps) : null;
  hud.showResults(place, player.finishTime, best, laps);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame._last ?? now)) / 1000 || 0.016);
  frame._last = now;
  update(dt, now);

  // Camera: follow the player with a lookahead in the direction of travel.
  const look = 60;
  const tx = player.x + Math.cos(player.heading) * look;
  const ty = player.y + Math.sin(player.heading) * look;
  state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 4);
  state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 4);

  renderer.draw({
    track,
    decor: TRACKS[trackIndex].decor,
    world,
    worldLayer,
    cars,
    player,
    marks: state.marks,
    particles: state.particles,
    camera: state.camera,
    mode: state.mode,
  });
  hud.update({ player, cars, raceMs: state.raceMs, totalLaps: GAME.laps });
  if (state.mode === 'racing' || state.mode === 'countdown' || state.mode === 'finished') {
    hud.drawMinimap(track, cars, player);
  }
}

hud.showMenu();
requestAnimationFrame(frame);

// Read-only hook for scripted playtests and screenshots: the race state,
// the cars and the track, plus the autopilot switch (the AI drives the
// player car from the grid, in real time, like any other driver) and the
// countdown starter. There is deliberately no way to move a car here —
// positions only ever change by driving, so a screenshot's clock and
// position can never be staged.
window.__emberline = {
  state,
  get cars() {
    return cars;
  },
  get player() {
    return player;
  },
  get track() {
    return track;
  },
  get trackIndex() {
    return trackIndex;
  },
  startCountdown,
  setAutopilot(on) {
    state.autopilot = on;
  },
};
