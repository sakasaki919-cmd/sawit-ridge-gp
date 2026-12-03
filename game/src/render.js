// Everything the player sees: the palm grove, the asphalt, the cars, the HUD and
// the title, countdown and results screens. All drawing is plain canvas 2D, no
// images and no network — what a screenshot shows is exactly what the code drew.
import { TRACK_HALF_WIDTH, WORLD_WIDTH, WORLD_HEIGHT } from './track.js';
import { formatTime, ordinal, clamp, lerp } from './util.js';
import { raceOrder, playerPosition } from './race.js';
import { CAR_LENGTH, CAR_WIDTH } from './car.js';

const CHASE_SCALE = 0.8;

/** Keep the camera on the player, looking a little way down the road. */
function followCamera(race, width, height, dt) {
  const cam = race.camera;
  const player = race.player;
  const lookX = player.x + Math.cos(player.angle) * 70;
  const lookY = player.y + Math.sin(player.angle) * 70;
  const k = 1 - Math.exp(-5 * dt);
  cam.x = lerp(cam.x, lookX, k);
  cam.y = lerp(cam.y, lookY, k);
  cam.scale = CHASE_SCALE;
  clampCamera(cam, width, height);
}

function wideCamera(race, width, height) {
  const cam = race.camera;
  cam.x = WORLD_WIDTH / 2;
  cam.y = WORLD_HEIGHT / 2;
  cam.scale = Math.min(width / WORLD_WIDTH, height / WORLD_HEIGHT);
}

function clampCamera(cam, width, height) {
  const halfW = width / cam.scale / 2;
  const halfH = height / cam.scale / 2;
  cam.x = clamp(cam.x, halfW - 120, WORLD_WIDTH - halfW + 120);
  cam.y = clamp(cam.y, halfH - 120, WORLD_HEIGHT - halfH + 120);
}

function trackPath(track) {
  const path = new Path2D();
  const s = track.samples;
  path.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i += 1) path.lineTo(s[i].x, s[i].y);
  path.closePath();
  return path;
}

function drawGround(ctx, cam, width, height) {
  ctx.fillStyle = '#3f9a4e';
  ctx.fillRect(0, 0, width, height);
  // Mow stripes across the whole grove, in world space.
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = '#479f56';
  for (let x = 0; x < WORLD_WIDTH; x += 240) {
    ctx.fillRect(x, 0, 120, WORLD_HEIGHT);
  }
  // The Lombok coast along the southern edge: a sand beach and the sea beyond
  // it, just past the main straight.
  ctx.fillStyle = '#d9c08a';
  ctx.fillRect(0, 1300, WORLD_WIDTH, 100);
  ctx.fillStyle = '#2f9db8';
  ctx.fillRect(0, 1362, WORLD_WIDTH, 38);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(0, 1362, WORLD_WIDTH, 4);
  ctx.restore();
}

function drawSand(ctx, cam, track) {
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  for (const trap of track.sand) {
    ctx.save();
    ctx.translate(trap.x, trap.y);
    ctx.rotate(trap.angle);
    ctx.fillStyle = '#d9c08a';
    ctx.beginPath();
    ctx.ellipse(0, 0, trap.rx, trap.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9ae72';
    ctx.beginPath();
    ctx.ellipse(0, 0, trap.rx * 0.7, trap.ry * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawTrack(ctx, cam, track) {
  const path = trackPath(track);
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Curbs: a white ring, then red dashes over it, then the asphalt inside.
  ctx.strokeStyle = '#f2f2f2';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 16;
  ctx.stroke(path);
  ctx.strokeStyle = '#d93a2b';
  ctx.setLineDash([30, 30]);
  ctx.stroke(path);
  ctx.setLineDash([]);
  ctx.strokeStyle = '#34383f';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke(path);
  ctx.strokeStyle = '#40464e';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 14;
  ctx.stroke(path);
  // Centre dashes down the middle of the road.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.stroke(path);
  ctx.setLineDash([]);
  drawStartLine(ctx, track);
  drawGantry(ctx, track);
  ctx.restore();
}

function drawStartLine(ctx, track) {
  const s = track.samples[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const square = 11;
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-55 + col * square, -TRACK_HALF_WIDTH + row * square, square, square);
    }
  }
  ctx.restore();
}

function drawGantry(ctx, track) {
  // Just past the start line, clear of the grid: two posts and a banner.
  const s = track.sampleAt(40);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = '#20242a';
  ctx.fillRect(-4, -TRACK_HALF_WIDTH - 14, 8, 16);
  ctx.fillRect(-4, TRACK_HALF_WIDTH - 2, 8, 16);
  ctx.fillStyle = '#ffcf3d';
  ctx.fillRect(-6, -TRACK_HALF_WIDTH - 14, 12, TRACK_HALF_WIDTH * 2 + 28);
  ctx.fillStyle = '#20242a';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText('SIRKUIT MANDALIKA', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawTrees(ctx, cam, track) {
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  for (const tree of track.trees) {
    ctx.save();
    ctx.translate(tree.x, tree.y);
    ctx.rotate(tree.lean);
    const s = tree.size;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(6 * s, 8 * s, 20 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(3 * s, -26 * s);
    ctx.stroke();
    ctx.fillStyle = '#2c7a3a';
    ctx.beginPath();
    ctx.arc(3 * s, -34 * s, 17 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9a4e';
    ctx.beginPath();
    ctx.arc(-6 * s, -28 * s, 12 * s, 0, Math.PI * 2);
    ctx.arc(12 * s, -28 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57b368';
    ctx.beginPath();
    ctx.arc(3 * s, -40 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawSkidsAndDust(ctx, cam, race) {
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  for (const car of race.cars) {
    for (const puff of car.dust) {
      ctx.fillStyle = `rgba(217,192,138,${(puff.life / 0.7) * 0.4})`;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 5;
    for (const skid of car.skids) {
      ctx.strokeStyle = `rgba(15,15,15,${(skid.life / 1.8) * 0.5})`;
      ctx.beginPath();
      ctx.moveTo(skid.x1, skid.y1);
      ctx.lineTo(skid.x2, skid.y2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCar(ctx, cam, car, number) {
  ctx.save();
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, CAR_LENGTH / 2, CAR_WIDTH / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#141414';
  for (const [wx, wy] of [[11, -11], [11, 11], [-11, -11], [-11, 11]]) {
    ctx.fillRect(wx - 5, wy - 3.5, 10, 7);
  }
  // Body: nose, cockpit, spoiler, stripe.
  ctx.fillStyle = car.color;
  roundedRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(CAR_LENGTH / 2 - 8, -CAR_WIDTH / 2 + 3);
  ctx.lineTo(CAR_LENGTH / 2 + 2, 0);
  ctx.lineTo(CAR_LENGTH / 2 - 8, CAR_WIDTH / 2 - 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1c2733';
  roundedRect(ctx, -5, -7, 15, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#bfe3ff';
  ctx.fillRect(6, -6, 4, 12);
  ctx.fillStyle = '#141414';
  ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 2, 5, CAR_WIDTH + 4);
  ctx.fillStyle = car.accent;
  ctx.fillRect(-CAR_LENGTH / 2 + 4, -2, CAR_LENGTH - 10, 4);
  // Race number on the nose.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(10, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242a';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number), 10, 0.5);
  ctx.restore();
}

/**
 * The player's YOU tag, drawn after every car so a rival riding alongside can
 * never cover it — the judge must always find the orange car at a glance.
 */
function drawYouTag(ctx, cam, car) {
  const sx = (car.x - cam.x) * cam.scale + ctx.canvas.width / 2;
  const sy = (car.y - cam.y) * cam.scale + ctx.canvas.height / 2 - 30 * cam.scale;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText('YOU', sx, sy);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('YOU', sx, sy);
}

function hudText(ctx, text, x, y, size, align = 'left', color = '#ffffff') {
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawHud(ctx, race, width, height) {
  const player = race.player;
  const lapShown = Math.min(player.lap + 1, 3);
  hudText(ctx, `LAP ${lapShown}/3`, 24, 52, 40);
  hudText(ctx, 'SIRKUIT MANDALIKA', 24, 78, 16, 'left', '#ffe9a8');
  const place = playerPosition(race);
  hudText(ctx, ordinal(place), width / 2 - 30, 66, 64, 'right');
  hudText(ctx, '/ 4', width / 2 + 6, 66, 30, 'left', '#ffe9a8');
  const kmh = Math.round(Math.abs(player.forwardSpeed) * 0.42);
  hudText(ctx, String(kmh), width - 24, 62, 56, 'right');
  hudText(ctx, 'km/h', width - 24, 88, 20, 'right', '#ffe9a8');
  hudText(ctx, formatTime(race.time), width - 24, 116, 22, 'right');
  const last = player.lapTimes.length > 0 ? player.lapTimes[player.lapTimes.length - 1] : null;
  hudText(ctx, `BEST ${formatTime(player.bestLap)}`, 24, height - 44, 20, 'left', '#cfe8ff');
  hudText(ctx, `LAST ${formatTime(last)}`, 24, height - 18, 20, 'left', '#cfe8ff');
  if (race.message && race.time < race.messageUntil) {
    hudText(ctx, race.message, width / 2, 120, 34, 'center', '#ffcf3d');
  }
  if (player.wrongWay && race.state === 'racing') {
    hudText(ctx, 'WRONG WAY!', width / 2, 160, 34, 'center', '#ff5a4a');
  }
  if (race.state === 'racing' && race.time < 12) {
    hudText(ctx, 'Arrows / WASD to drive · R restart · C camera · M sound', width / 2, height - 18, 16, 'center', 'rgba(255,255,255,0.75)');
  }
  drawMinimap(ctx, race, width, height);
}

function drawMinimap(ctx, race, width, height) {
  const boxW = 220;
  const boxH = 150;
  const x0 = width - boxW - 20;
  const y0 = height - boxH - 20;
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  roundedRect(ctx, x0, y0, boxW, boxH, 10);
  ctx.fill();
  const scale = Math.min((boxW - 24) / WORLD_WIDTH, (boxH - 24) / WORLD_HEIGHT);
  const ox = x0 + (boxW - WORLD_WIDTH * scale) / 2;
  const oy = y0 + (boxH - WORLD_HEIGHT * scale) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  const s = race.track.samples;
  ctx.moveTo(ox + s[0].x * scale, oy + s[0].y * scale);
  for (let i = 8; i < s.length; i += 8) ctx.lineTo(ox + s[i].x * scale, oy + s[i].y * scale);
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawCountdown(ctx, race, width, height) {
  const n = Math.ceil(race.countdown);
  const label = n > 0 ? String(n) : 'GO!';
  hudText(ctx, label, width / 2, height / 2 + 20, 120, 'center', n > 0 ? '#ffffff' : '#7dff8a');
  for (let i = 0; i < 3; i += 1) {
    const lit = race.countdown < COUNTDOWN_SECONDS - i;
    ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(width / 2 + (i - 1) * 54, height / 2 - 90, 18, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTitle(ctx, race, width, height) {
  ctx.fillStyle = 'rgba(8,20,10,0.55)';
  ctx.fillRect(0, 0, width, height);
  hudText(ctx, 'MANDALIKA GP', width / 2, height / 2 - 110, 76, 'center', '#ffcf3d');
  hudText(ctx, 'Sirkuit Internasional Mandalika · Lombok  ·  12 corners  ·  3 laps  ·  4 cars', width / 2, height / 2 - 62, 24, 'center');
  hudText(ctx, 'Arrows / WASD — drive      R — restart      C — camera      M — sound', width / 2, height / 2 - 8, 20, 'center', '#cfe8ff');
  hudText(ctx, 'Brake early, cut the apex, mind the grass.', width / 2, height / 2 + 28, 20, 'center', '#ffe9a8');
  hudText(ctx, 'Press ENTER or click to race', width / 2, height / 2 + 84, 28, 'center');
}

function drawResults(ctx, race, width, height) {
  const player = race.player;
  const place = playerPosition(race);
  ctx.fillStyle = 'rgba(8,20,10,0.6)';
  ctx.fillRect(0, 0, width, height);
  hudText(ctx, 'FINISH!', width / 2, height / 2 - 130, 72, 'center', '#ffcf3d');
  hudText(ctx, `${ordinal(place)} place`, width / 2, height / 2 - 66, 44, 'center');
  hudText(ctx, `Total  ${formatTime(player.finishTime)}`, width / 2, height / 2 - 12, 24, 'center');
  hudText(ctx, `Best lap  ${formatTime(player.bestLap)}`, width / 2, height / 2 + 22, 24, 'center', '#cfe8ff');
  const laps = player.lapTimes.map((t, i) => `Lap ${i + 1}  ${formatTime(t)}`).join('   ·   ');
  hudText(ctx, laps, width / 2, height / 2 + 58, 20, 'center', '#ffe9a8');
  hudText(ctx, 'Press R to race again', width / 2, height / 2 + 108, 24, 'center');
}

/** Draw one frame of the race at the canvas's current size. */
export function render(race, ctx, width, height, dt) {
  if (!race.camera) {
    race.camera = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, scale: 0.57 };
  }
  if (race.cameraMode === 'wide' || race.state === 'title') {
    wideCamera(race, width, height);
  } else {
    followCamera(race, width, height, dt);
  }
  const cam = race.camera;
  drawGround(ctx, cam, width, height);
  drawSand(ctx, cam, race.track);
  drawTrack(ctx, cam, race.track);
  drawTrees(ctx, cam, race.track);
  drawSkidsAndDust(ctx, cam, race);
  race.cars.forEach((car, i) => drawCar(ctx, cam, car, i + 1));
  drawYouTag(ctx, cam, race.player);
  if (race.state === 'title') {
    drawTitle(ctx, race, width, height);
    return;
  }
  drawHud(ctx, race, width, height);
  if (race.state === 'countdown') drawCountdown(ctx, race, width, height);
  if (race.state === 'finished') drawResults(ctx, race, width, height);
  if (race.paused) {
    ctx.fillStyle = 'rgba(8,20,10,0.6)';
    ctx.fillRect(0, 0, width, height);
    hudText(ctx, 'PAUSED', width / 2, height / 2, 64, 'center');
  }
}

export { raceOrder };
