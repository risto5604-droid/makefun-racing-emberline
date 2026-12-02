// Emberline GP — car physics.
// Pure logic, no DOM: a velocity-vector arcade model. The car has a heading
// and a velocity; grip pulls the velocity toward the heading, so a handbrake
// (low grip + locked rear) slides the tail out and leaves tyre marks.
// Off-track grass drags hard and caps speed; scraping a wall bleeds speed.

export function makeCar(spec, x, y, heading) {
  return {
    spec,
    x,
    y,
    heading,
    vx: 0,
    vy: 0,
    speed: 0, // forward speed along heading, world units / s
    drift: 0, // 0..1, how sideways the car is travelling
    offTrack: false,
    scraping: false,
    progress: 0, // arc-length progress this lap
    totalProgress: 0, // progress across all laps (for position + lap count)
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    finished: false,
    finishTime: 0,
    _lastProgress: 0,
  };
}

// controls: { throttle: 0..1, brake: 0..1, steer: -1..1, handbrake: bool }
// track: a Track instance. dt in seconds. now in ms (race clock).
export function stepCar(car, controls, track, dt, now) {
  const s = car.spec;
  const q = track.query(car.x, car.y);
  car.offTrack = !q.onTrack;

  // --- longitudinal forces ---
  let accel = 0;
  if (controls.throttle > 0) accel += s.accel * controls.throttle;
  if (controls.brake > 0) accel -= s.brake * controls.brake;
  // Drag grows with speed; grass drags much harder and caps top speed.
  const topSpeed = car.offTrack ? s.topSpeed * 0.55 : s.topSpeed;
  const drag = 0.00045 * car.speed * Math.abs(car.speed);
  const grassDrag = car.offTrack ? 90 : 0;
  car.speed += (accel - drag - grassDrag * Math.sign(car.speed)) * dt;
  if (car.speed > topSpeed) car.speed = topSpeed;
  if (car.speed < -s.topSpeed * 0.22) car.speed = -s.topSpeed * 0.22;
  if (Math.abs(car.speed) < 2 && controls.throttle <= 0) car.speed = 0;

  // --- steering: only bites while moving; sharper at low speed ---
  const speedFactor = Math.min(1, Math.abs(car.speed) / 120);
  const steerRate = s.steer * (1.15 - 0.55 * speedFactor);
  const steerSign = car.speed >= 0 ? 1 : -1;
  car.heading += controls.steer * steerRate * speedFactor * steerSign * dt;

  // --- velocity: grip blends velocity toward the heading ---
  const grip = controls.handbrake ? s.grip * 0.28 : s.grip;
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const forwardSpeed = car.vx * fx + car.vy * fy;
  const latX = car.vx - forwardSpeed * fx;
  const latY = car.vy - forwardSpeed * fy;
  const blend = Math.min(1, grip * dt);
  car.vx = forwardSpeed * fx + latX * (1 - blend);
  car.vy = forwardSpeed * fy + latY * (1 - blend);
  // Re-apply the longitudinal speed along the heading.
  const along = car.vx * fx + car.vy * fy;
  const correction = car.speed - along;
  car.vx += fx * correction;
  car.vy += fy * correction;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // How sideways we travel: 1 = fully sideways, 0 = straight.
  const vMag = Math.hypot(car.vx, car.vy);
  car.drift = vMag > 30 ? Math.abs((car.vx * -fy + car.vy * fx) / vMag) : 0;

  // --- walls: the track edge is a soft wall; scraping bleeds speed ---
  const q2 = track.query(car.x, car.y);
  const over = q2.distance - track.halfWidth;
  car.scraping = false;
  if (over > 26) {
    // Push back inside and bleed speed, like brushing the barrier.
    const nx = -q2.lateral >= 0 ? 1 : -1;
    const push = over - 26;
    const px = -Math.sin(q2.heading) * nx;
    const py = Math.cos(q2.heading) * nx;
    car.x += px * push;
    car.y += py * push;
    car.speed *= 1 - 0.35 * Math.min(1, dt * 8);
    car.vx *= 0.92;
    car.vy *= 0.92;
    car.scraping = true;
  }

  // --- lap / progress bookkeeping ---
  // Progress advances monotonically; a jump across the start line is caught
  // by wrapping the delta into (-length/2, length/2].
  let delta = q2.progress - car._lastProgress;
  const half = track.length / 2;
  if (delta > half) delta -= track.length;
  if (delta < -half) delta += track.length;
  // Ignore wild jumps (e.g. right after a reset) so laps stay honest.
  if (Math.abs(delta) < track.length / 4) car.totalProgress += delta;
  car._lastProgress = q2.progress;
  car.progress = q2.progress;
  const lap = Math.floor(car.totalProgress / track.length) + 1;
  if (lap > car.lap) {
    car.lapTimes.push(now - car.lapStartTime);
    car.lapStartTime = now;
    car.lap = lap;
  }
  return car;
}

export function resetCar(car, x, y, heading, now) {
  car.x = x;
  car.y = y;
  car.heading = heading;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.drift = 0;
  car.totalProgress = 0;
  car._lastProgress = 0;
  car.lap = 1;
  car.lapStartTime = now;
  car.lapTimes = [];
  car.finished = false;
  car.finishTime = 0;
  return car;
}

// km/h shown on the HUD: the display scale treats one world unit as
// ~0.15 m, so the top speed reads like a real race car (~190 km/h).
export function kmh(car) {
  return Math.round(Math.abs(car.speed) * 0.55);
}
