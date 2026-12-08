// Sunset Strikers — the loop: fixed-step simulation, canvas scaling, and the
// screenshot staging hook (?shot=kickoff|play|goal|fulltime) that sets the
// match up through its own functions so every shot is a real render.

import { FIELD } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { makeMatch, startMatch, scoreGoal, endMatch, stepMatch } from './match.js';
import { stepPlayers } from './players.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
if (!ctx) {
  document.title = 'ERR: canvas 2d context unavailable';
  throw new Error('canvas 2d context unavailable');
}
const input = new Input(canvas);
const sounds = new SoundBank();
const world = makeMatch();
world.input = input;
world.sounds = sounds;

// Surface load errors where a headless run can read them.
window.addEventListener('error', (event) => {
  window.__errors = window.__errors || [];
  window.__errors.push(String(event.message));
  document.title = `ERR: ${event.message}`;
});
window.__world = world;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  input.scale = scale / dpr;
  input.offsetX = (canvas.width - FIELD.width * scale) / 2 / dpr;
  input.offsetY = (canvas.height - FIELD.height * scale) / 2 / dpr;
  world.view = { scale, dpr };
}
window.addEventListener('resize', resize);
resize();

// First gesture unlocks sound and resumes the context.
const unlock = () => {
  sounds.unlock();
  sounds.resume();
};
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);

/** Run the simulation forward without rendering (used for staged shots). */
function fastForward(seconds) {
  const step = 1 / 60;
  const count = Math.round(seconds / step);
  for (let i = 0; i < count; i++) {
    stepPlayers(world, step);
    stepMatch(world, step);
    // Goals pause play briefly, then kick off again; the loop keeps going
    // so a staged mid-play shot shows a real rally, not the first goal.
  }
  world.time += seconds;
}

/**
 * Stage a screenshot through the game's own match functions.
 * kickoff: teams lined up, clock 02:00. play: eight seconds of auto-play.
 * goal: a Reds goal with the banner up. fulltime: 2-1, whistle blown.
 */
function stageShot(kind) {
  world.autoPilot = true;
  if (kind === 'kickoff') {
    startMatch(world);
  } else if (kind === 'play') {
    startMatch(world);
    // Rally in short chunks and stop once the ball has been in open play
    // for a couple of seconds after the last goal, so the shot is a rally.
    let sim = 0;
    let sinceGoal = 99;
    while (sim < 20) {
      fastForward(0.25);
      sim += 0.25;
      if (world.phase === 'goal') sinceGoal = 0;
      else sinceGoal += 0.25;
      if (sim >= 5 && world.phase === 'play' && sinceGoal > 2) break;
    }
  } else if (kind === 'goal') {
    startMatch(world);
    world.score = [0, 0];
    // A Reds goal goes in the right-hand net, the one the Blues defend.
    world.ball.x = FIELD.pitchRight + 12;
    world.ball.y = (FIELD.pitchTop + FIELD.pitchBottom) / 2;
    scoreGoal(world, 0);
    world.phaseT = 0.8;
  } else if (kind === 'fulltime') {
    startMatch(world);
    world.score = [2, 1];
    world.clock = 0;
    endMatch(world);
    world.phaseT = 1.2;
  }
  // Freeze the staged frame so the screenshot is deterministic.
  world.staged = true;
  world.time = Math.max(world.time, 1);
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!world.staged) {
    // Fixed steps keep the physics identical at any display rate.
    const step = 1 / 60;
    let acc = dt;
    let guard = 0;
    while (acc >= step && guard < 5) {
      stepPlayers(world, step);
      stepMatch(world, step);
      acc -= step;
      guard++;
    }
  }
  const { scale, dpr } = world.view;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0a0e16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const ox = (canvas.width - FIELD.width * scale) / 2;
  const oy = (canvas.height - FIELD.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  render(ctx, world);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
