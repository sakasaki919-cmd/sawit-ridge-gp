// One racing car: arcade physics with a velocity that lags the heading, so hard
// steering at speed slides the tail out and leaves skid marks. Grass slows the
// car and loosens its grip; the road rewards braking before a corner.
// Nothing here touches the DOM.
import { clamp, lerp } from './util.js';
import { TRACK_HALF_WIDTH } from './track.js';

export const CAR_LENGTH = 40;
export const CAR_WIDTH = 22;
const CAR_RADIUS = 17;

const ACCEL = 400;
const BRAKE = 760;
const REVERSE_MAX = 170;
const ROLLING_DRAG = 0.1;
const GRASS_DRAG = 0.6;
const GRASS_TOP_SPEED = 255;

export function createCar(spec) {
  return {
    name: spec.name,
    color: spec.color,
    accent: spec.accent,
    isPlayer: Boolean(spec.isPlayer),
    x: spec.x,
    y: spec.y,
    angle: spec.angle,
    vx: 0,
    vy: 0,
    forwardSpeed: 0,
    offTrack: false,
    drifting: false,
    sampleIndex: spec.sampleIndex ?? 0,
    prevSampleIndex: spec.sampleIndex ?? 0,
    // Lap bookkeeping lives here so race.js can rank cars by one number.
    lap: 0,
    lapDistance: 0,
    maxLapDistance: 0,
    sector: 0,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    wrongWay: false,
    topSpeed: spec.topSpeed ?? 620,
    skill: spec.skill ?? 1,
    // Fading skid segments, each {x1, y1, x2, y2, life}.
    skids: [],
    // Fading dust puffs, each {x, y, r, life}.
    dust: [],
  };
}

/** A car's total race progress: laps plus distance along this lap. */
export function totalProgress(car, trackLength) {
  return car.lap * trackLength + car.lapDistance;
}

/** Push two overlapping cars apart and trade a little of their speed. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.01;
  const overlap = CAR_RADIUS * 2 - dist;
  if (overlap <= 0) return;
  const pushX = (dx / dist) * (overlap / 2);
  const pushY = (dy / dist) * (overlap / 2);
  a.x -= pushX;
  a.y -= pushY;
  b.x += pushX;
  b.y += pushY;
  a.forwardSpeed *= 0.94;
  b.forwardSpeed *= 0.94;
}

/**
 * One physics step. `input` is {throttle 0..1, brake 0..1, steer -1..1}.
 * Returns nothing; the car is mutated in place.
 */
export function stepCar(car, input, dt, track) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const along = car.vx * fx + car.vy * fy;
  car.forwardSpeed = along;

  const topSpeed = car.offTrack ? Math.min(car.topSpeed, GRASS_TOP_SPEED) : car.topSpeed;
  const speedRatio = clamp(Math.abs(along) / car.topSpeed, 0, 1);

  // Throttle fades as the car nears its top speed; braking can reverse a little.
  if (input.throttle > 0) {
    const pull = ACCEL * (1 - speedRatio * 0.55) * (car.offTrack ? 0.55 : 1);
    car.forwardSpeed += pull * input.throttle * dt;
  }
  if (input.brake > 0) {
    car.forwardSpeed -= BRAKE * input.brake * dt;
  }
  // Drag: gentle on the road, heavy in the grass.
  const drag = ROLLING_DRAG + (car.offTrack ? GRASS_DRAG : 0);
  car.forwardSpeed -= car.forwardSpeed * drag * dt;
  car.forwardSpeed = clamp(car.forwardSpeed, -REVERSE_MAX, topSpeed);

  // Steering bites only while moving, and less at high speed.
  const moving = clamp(Math.abs(car.forwardSpeed) / 150, 0, 1);
  const turnRate = input.steer * 2.35 * (1 - 0.5 * speedRatio) * moving;
  car.angle += turnRate * dt * (car.forwardSpeed >= 0 ? 1 : -1);

  // The velocity chases the heading: tight on the road, loose when sliding.
  car.drifting = Math.abs(input.steer) > 0.68 && Math.abs(car.forwardSpeed) > 330 && !car.offTrack;
  const grip = car.offTrack ? 5 : car.drifting ? 4.1 : 9;
  const k = 1 - Math.exp(-grip * dt);
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  car.vx = lerp(car.vx, nx * car.forwardSpeed, k);
  car.vy = lerp(car.vy, ny * car.forwardSpeed, k);
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where the car is on the road, and whether it has left it.
  const near = track.nearest(car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.offTrack = near.dist > TRACK_HALF_WIDTH - 6;

  // Skid marks from the rear wheels while sliding; dust while in the grass.
  if (car.drifting) {
    const rx = car.x - nx * 14;
    const ry = car.y - ny * 14;
    const px = -ny;
    const py = nx;
    for (const side of [-1, 1]) {
      car.skids.push({
        x1: rx + px * side * 8,
        y1: ry + py * side * 8,
        x2: rx + px * side * 8 - car.vx * dt,
        y2: ry + py * side * 8 - car.vy * dt,
        life: 1.8,
      });
    }
    if (car.skids.length > 90) car.skids.splice(0, car.skids.length - 90);
  }
  if (car.offTrack && Math.abs(car.forwardSpeed) > 120 && Math.random() < 0.5) {
    car.dust.push({ x: car.x - nx * 16, y: car.y - ny * 16, r: 5 + Math.random() * 6, life: 0.7 });
    if (car.dust.length > 40) car.dust.splice(0, car.dust.length - 40);
  }
  for (const skid of car.skids) skid.life -= dt;
  for (const puff of car.dust) {
    puff.life -= dt;
    puff.r += 14 * dt;
  }
  car.skids = car.skids.filter((s) => s.life > 0);
  car.dust = car.dust.filter((p) => p.life > 0);
}
