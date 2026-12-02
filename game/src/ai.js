// Emberline GP — opponent AI.
// Pure logic, no DOM: each AI chases a lookahead point on the centreline,
// brakes early for corners (the fast line rewards early braking), and
// rubber-bands to the player so the field stays close for a whole race.
// Small per-car racing-line offsets keep the three AI cars from stacking.

export function makeAiDriver(car, lineOffset) {
  return {
    car,
    lineOffset, // lateral offset from centreline, world units
    targetSpeed: 0,
    steer: 0,
    // Per-driver temperament: reaction and cornering courage vary.
    lookaheadBase: 150,
    aggression: 0.9 + Math.random() * 0.25,
  };
}

// Returns controls { throttle, brake, steer, handbrake } for this frame.
export function aiControls(driver, track, playerTotalProgress, dt) {
  const car = driver.car;
  const speed = Math.abs(car.speed);

  // Rubber-banding: the field closes up. Ahead of the player, ease off;
  // behind, push a little harder. Capped so it never looks rigged.
  const gap = playerTotalProgress - car.totalProgress;
  let band = 1;
  if (gap > 250) band = 1.09; // far behind: catch up
  else if (gap > 120) band = 1.05;
  else if (gap < -250) band = 0.93; // far ahead: let the player close in
  else if (gap < -120) band = 0.97;

  // Corner speed: look ahead, brake early where the track bends.
  const ahead = 40 + speed * 0.9;
  const bend = track.curvatureAhead(car.progress, ahead);
  const bendFar = track.curvatureAhead(car.progress, ahead + 160);
  const worst = Math.max(bend, bendFar * 0.85);
  // Straight: full speed. Hairpin (bend ~1.6+ rad): roughly half speed.
  let cornerSpeed = car.spec.topSpeed / (1 + worst * 1.15);
  cornerSpeed = Math.min(cornerSpeed, car.spec.topSpeed);
  driver.targetSpeed = cornerSpeed * band * driver.aggression;

  // Steering: aim at a point ahead on the racing line, offset laterally.
  const look = driver.lookaheadBase + speed * 0.55;
  const target = track.pointAt(car.progress + look);
  const nx = -Math.sin(target.heading);
  const ny = Math.cos(target.heading);
  const tx = target.x + nx * driver.lineOffset;
  const ty = target.y + ny * driver.lineOffset;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  let diff = desired - car.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  driver.steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Throttle / brake: full throttle unless we are over target speed.
  let throttle = 0;
  let brake = 0;
  if (speed < driver.targetSpeed) throttle = 1;
  else if (speed > driver.targetSpeed + 12) brake = 1;
  else throttle = 0.35; // hold speed through the corner

  // Handbrake only for the tightest hairpin, briefly, to rotate the car.
  const handbrake = worst > 1.35 && speed > 170 && Math.abs(driver.steer) > 0.6;

  return { throttle, brake, steer: driver.steer, handbrake };
}
