// The autopilot: look ahead along the centreline, steer at a point a little way
// in front of the car, and brake for corners by the road's curvature — the same
// brain drives the three AI rivals and the player car in the screenshots.
// Nothing here touches the DOM.
import { angleDiff, clamp } from './util.js';

/** Lateral acceleration the tyres can hold, in px/s^2: v = sqrt(a / curvature). */
const CORNER_GRIP = 980;

/**
 * Drive `car` around `track`. `field` (optional) is the race's other cars, used
 * for a gentle rubber band: a car far behind gets a little faster, one far ahead
 * a little slower, so the field stays close for a whole race.
 */
export function autopilotInput(car, track, field) {
  // Aim at the road a little ahead: further ahead the faster the car goes.
  const lookahead = Math.round(12 + Math.abs(car.forwardSpeed) * 0.055);
  const target = track.sampleAt(car.sampleIndex + lookahead);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = clamp(angleDiff(desired, car.angle) * 2.4, -1, 1);

  // Slow for the sharpest corner in the next stretch of road.
  let worstCurvature = 0;
  for (let i = 0; i < 44; i += 1) {
    const c = Math.abs(track.sampleAt(car.sampleIndex + i).curvature);
    if (c > worstCurvature) worstCurvature = c;
  }
  let targetSpeed = Math.min(car.topSpeed, Math.sqrt(CORNER_GRIP / Math.max(worstCurvature, 0.0004)));
  targetSpeed = Math.max(215, targetSpeed);

  // Rubber band: keep the pack within a few seconds of each other.
  if (field) {
    const mine = car.lap * track.totalLength + car.lapDistance;
    let best = -Infinity;
    let worst = Infinity;
    for (const other of field) {
      const p = other.lap * track.totalLength + other.lapDistance;
      if (p > best) best = p;
      if (p < worst) worst = p;
    }
    if (mine < best - 260) targetSpeed *= 1.07;
    if (mine > worst + 260) targetSpeed *= 0.94;
  }

  const speed = car.forwardSpeed;
  return {
    throttle: speed < targetSpeed ? 1 : 0,
    brake: speed > targetSpeed + 45 ? 1 : 0,
    steer,
  };
}
