// The race itself: title, countdown, three laps against three rivals, results.
// Laps are counted from distance travelled along the road, so cutting a corner
// across the infield cannot fake a lap — the car's road position only moves as
// far as the car itself does. Nothing here touches the DOM.
import { createCar, separateCars, stepCar, totalProgress } from './car.js';
import { autopilotInput } from './autopilot.js';
import { buildTrack, TOTAL_LAPS } from './track.js';

export const RACE_CARS = [
  { name: 'KANCIL', color: '#ff7a1a', accent: '#ffffff', isPlayer: true, topSpeed: 620, skill: 1 },
  { name: 'BAYU', color: '#2f7fe0', accent: '#bfe0ff', isPlayer: false, topSpeed: 612, skill: 1 },
  { name: 'SARI', color: '#22b573', accent: '#c8f5dd', isPlayer: false, topSpeed: 600, skill: 0.99 },
  { name: 'RIMBA', color: '#c44fd6', accent: '#f3d1f8', isPlayer: false, topSpeed: 626, skill: 0.98 },
];

const COUNTDOWN_SECONDS = 3.2;

export function createRace(seed) {
  const track = buildTrack(seed);
  const race = {
    seed,
    track,
    state: 'title',
    time: 0,
    countdown: COUNTDOWN_SECONDS,
    lastBeep: 4,
    cars: [],
    player: null,
    message: '',
    messageUntil: 0,
    cameraMode: 'wide',
    paused: false,
  };
  resetRace(race);
  return race;
}

/** Put every car back on the grid and clear the clocks. */
export function resetRace(race) {
  race.cars = RACE_CARS.map((spec, i) => {
    const slot = race.track.gridSlot(i);
    return createCar({ ...spec, x: slot.x, y: slot.y, angle: slot.angle, sampleIndex: slot.sampleIndex });
  });
  race.player = race.cars[0];
  race.time = 0;
  race.countdown = COUNTDOWN_SECONDS;
  race.lastBeep = 4;
  race.message = '';
  race.messageUntil = 0;
  race.state = 'title';
  race.cameraMode = 'wide';
}

/** Leave the title screen: lights, then GO. */
export function startRace(race) {
  resetRace(race);
  race.state = 'countdown';
  race.cameraMode = 'follow';
}

/** Current running order, best progress first. */
export function raceOrder(race) {
  return [...race.cars].sort((a, b) => totalProgress(b, race.track.totalLength) - totalProgress(a, race.track.totalLength));
}

export function playerPosition(race) {
  return raceOrder(race).indexOf(race.player) + 1;
}

function noteLap(car, race, events) {
  const lapTime = race.time - car.lapStartTime;
  car.lapTimes.push(lapTime);
  car.bestLap = car.bestLap === null ? lapTime : Math.min(car.bestLap, lapTime);
  car.lapStartTime = race.time;
  if (car.isPlayer) {
    if (car.lap === TOTAL_LAPS) {
      events.push({ type: 'finish' });
    } else {
      events.push({ type: 'lap' });
      if (car.lap === TOTAL_LAPS - 1) {
        race.message = 'FINAL LAP!';
        race.messageUntil = race.time + 2.5;
      }
    }
  }
}

/** Advance one car's lap bookkeeping from how far it travelled this step. */
function advanceLap(car, race, dt, events) {
  const n = race.track.samples.length;
  let delta = (car.sampleIndex - car.prevSampleIndex + n) % n;
  if (delta > n / 2) delta -= n; // Negative: the car is driving the wrong way.
  car.lapDistance = Math.max(0, car.lapDistance + delta * race.track.spacing);
  if (car.lapDistance > car.maxLapDistance) car.maxLapDistance = car.lapDistance;
  car.wrongWay = car.maxLapDistance - car.lapDistance > 150;
  if (car.lapDistance >= race.track.totalLength) {
    car.lapDistance -= race.track.totalLength;
    car.maxLapDistance = Math.max(0, car.maxLapDistance - race.track.totalLength);
    car.lap += 1;
    noteLap(car, race, events);
    if (car.lap >= TOTAL_LAPS) {
      car.finished = true;
      car.finishTime = race.time;
    }
  }
}

/**
 * One race step. `inputs` is an array of {throttle, brake, steer}, one per car.
 * Returns the events that happened (countdown beeps, laps, the finish) so the
 * caller can play sounds and flash banners.
 */
export function updateRace(race, dt, inputs) {
  const events = [];
  if (race.paused) return events;

  if (race.state === 'countdown') {
    race.countdown -= dt;
    const shown = Math.ceil(race.countdown);
    if (shown < race.lastBeep && shown > 0) {
      race.lastBeep = shown;
      events.push({ type: 'beep', n: shown });
    }
    if (race.countdown <= 0) {
      race.state = 'racing';
      race.time = 0;
      for (const car of race.cars) car.lapStartTime = 0;
      events.push({ type: 'go' });
    }
    return events;
  }
  if (race.state !== 'racing' && race.state !== 'finished') return events;

  race.time += dt;
  const finished = race.state === 'finished';

  for (let i = 0; i < race.cars.length; i += 1) {
    const car = race.cars[i];
    car.prevSampleIndex = car.sampleIndex;
    const input = finished || (race.state === 'finished' && car.isPlayer)
      ? autopilotInput(car, race.track, race.cars)
      : inputs[i];
    if (!car.finished) stepCar(car, input, dt, race.track);
  }
  // Bumpers: rivals can trade paint, but nobody passes through anyone.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      separateCars(race.cars[i], race.cars[j]);
    }
  }
  if (!finished) {
    for (const car of race.cars) {
      if (!car.finished) advanceLap(car, race, dt, events);
    }
    if (race.player.finished) {
      race.state = 'finished';
    }
  }
  return events;
}
