// Sawit Ridge GP — boot, keyboard input and the game loop. With ?shot=start,
// ?shot=race, ?shot=duel or ?shot=finish the page stages one frozen frame for
// a screenshot instead of starting the loop.
import { createRace, startRace, updateRace } from './race.js';
import { autopilotInput } from './autopilot.js';
import { render } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const race = createRace(seed);
const audio = createAudio();
const keys = new Set();

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

/** The player's hands: arrows or WASD, one input object per frame. */
function playerInput() {
  const up = keys.has('ArrowUp') || keys.has('KeyW');
  const down = keys.has('ArrowDown') || keys.has('KeyS');
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
  };
}

function handleEvents(events) {
  for (const event of events) {
    if (event.type === 'beep') audio.beep(440, 0.12);
    if (event.type === 'go') audio.beep(880, 0.25);
    if (event.type === 'lap') audio.lapChime();
    if (event.type === 'finish') audio.fanfare();
  }
}

window.addEventListener('keydown', (event) => {
  audio.unlock();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'Enter' && (race.state === 'title' || race.state === 'finished')) startRace(race);
  if (event.code === 'KeyR') startRace(race);
  if (event.code === 'KeyM') audio.toggleMute();
  if (event.code === 'KeyC') race.cameraMode = race.cameraMode === 'wide' ? 'follow' : 'wide';
  if (event.code === 'KeyP' && race.state === 'racing') race.paused = !race.paused;
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
canvas.addEventListener('pointerdown', () => {
  audio.unlock();
  if (race.state === 'title' || race.state === 'finished') startRace(race);
});

if (shot) {
  // Screenshot mode: stage the scene and paint one frozen frame.
  stageShot(shot, race);
  requestAnimationFrame(() => {
    render(race, ctx, canvas.width, canvas.height, 0);
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    if (race.state === 'racing' || race.state === 'countdown' || race.state === 'finished') {
      const inputs = race.cars.map((car) => (car.isPlayer ? playerInput() : autopilotInput(car, race.track, race.cars)));
      handleEvents(updateRace(race, dt, inputs));
    }
    const racing = race.state === 'racing' || race.state === 'countdown';
    audio.setEngine(Math.abs(race.player.forwardSpeed) / race.player.topSpeed, race.player.drifting, racing);
    render(race, ctx, canvas.width, canvas.height, dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
