// The screenshot scenes behind ?shot=start|race|duel|finish. Each one plays the
// real race forward from a fresh grid for a fixed time, steered by the same
// autopilot the AI rivals use, so the frame is what a real race looks like and
// the same seed always gives the same frame.
import { autopilotInput } from './autopilot.js';
import { resetRace, updateRace } from './race.js';

const DT = 1 / 60;

function simulate(race, seconds) {
  let ran = 0;
  while (ran < seconds) {
    const inputs = race.cars.map((car) => autopilotInput(car, race.track, race.cars));
    updateRace(race, DT, inputs);
    ran += DT;
    if (race.state === 'finished') break;
  }
}

/**
 * Set `race` to the named scene and return nothing. `start` shows the grid under
 * the countdown lights; `race` is a mid-pack fight; `duel` is a late-race
 * side-by-side; `finish` is the results screen after the player takes the flag.
 */
export function stageShot(name, race) {
  resetRace(race);
  if (name === 'finish') {
    race.state = 'racing';
    race.cameraMode = 'wide';
    simulate(race, 400);
    return;
  }
  if (name === 'race' || name === 'duel') {
    race.state = 'racing';
    race.cameraMode = 'follow';
    // A lap is about 17 seconds (20 for the first, from the grid), so 28s is
    // mid-race and 46s is the last lap.
    simulate(race, name === 'duel' ? 46 : 28);
    // The frozen frame never steps the camera, so park it on the player now.
    race.camera = {
      x: race.player.x + Math.cos(race.player.angle) * 70,
      y: race.player.y + Math.sin(race.player.angle) * 70,
      scale: 0.8,
    };
    return;
  }
  // Anything else is the start: cars on the grid, lights about to go out.
  race.state = 'countdown';
  race.countdown = 2.6;
  race.lastBeep = 3;
  race.cameraMode = 'wide';
}
