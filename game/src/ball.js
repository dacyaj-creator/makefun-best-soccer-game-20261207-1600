// Sunset Strikers — the ball: rolling, friction, wall bounces, goals.
// The ball never leaves the pitch except through a goal mouth.

import { BALL, FIELD } from './config.js';

export function makeBall() {
  return {
    x: (FIELD.pitchLeft + FIELD.pitchRight) / 2,
    y: (FIELD.pitchTop + FIELD.pitchBottom) / 2,
    vx: 0,
    vy: 0,
    // Height above the ground while a shot rises; 0 means rolling.
    z: 0,
    vz: 0,
    // The player currently trapping it, or null while it is loose.
    carrier: null,
    // Who touched it last (team index), for the goal banner.
    lastTouch: 0,
    // Trail of recent positions, drawn as a motion blur at speed.
    trail: [],
  };
}

export function resetBall(ball) {
  ball.x = (FIELD.pitchLeft + FIELD.pitchRight) / 2;
  ball.y = (FIELD.pitchTop + FIELD.pitchBottom) / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.carrier = null;
  ball.trail.length = 0;
}

/** Kick the ball in a direction; power 0..1 scales the speed. */
export function kickBall(ball, dx, dy, power, lift = 0) {
  const len = Math.hypot(dx, dy) || 1;
  const speed = 260 + 620 * power;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift;
  ball.carrier = null;
}

/**
 * Advance the ball one step. Returns 'goal-home' when the Reds score,
 * 'goal-away' when the Blues score, or null. The caller owns the whistle.
 */
export function stepBall(ball, dt) {
  if (ball.carrier) return null;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Rolling friction: the ball keeps a fraction of its speed each second.
  const keep = Math.pow(BALL.friction, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // A lifted shot rises and falls back to the ground.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  // Remember a short trail for the motion blur.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.shift();

  const r = BALL.radius;
  const top = FIELD.pitchTop;
  const bottom = FIELD.pitchBottom;
  const left = FIELD.pitchLeft;
  const right = FIELD.pitchRight;
  const mouthTop = (FIELD.pitchTop + FIELD.pitchBottom) / 2 - FIELD.goalHalf;
  const mouthBottom = (FIELD.pitchTop + FIELD.pitchBottom) / 2 + FIELD.goalHalf;

  // Top and bottom touchlines always bounce.
  if (ball.y < top + r) {
    ball.y = top + r;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y > bottom - r) {
    ball.y = bottom - r;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }

  // Left end: the goal the Reds defend, so a ball in here is a Blues goal.
  if (ball.x < left - FIELD.goalDepth) return 'goal-away';
  if (ball.x < left + r) {
    if (ball.y > mouthTop && ball.y < mouthBottom) {
      // Inside the mouth: the ball is on its way into the net.
      if (ball.x < left - r * 0.4) return 'goal-away';
    } else {
      ball.x = left + r;
      ball.vx = Math.abs(ball.vx) * 0.72;
    }
  }
  // Right end: the goal the Blues defend, so a ball in here is a Reds goal.
  if (ball.x > right + FIELD.goalDepth) return 'goal-home';
  if (ball.x > right - r) {
    if (ball.y > mouthTop && ball.y < mouthBottom) {
      if (ball.x > right + r * 0.4) return 'goal-home';
    } else {
      ball.x = right - r;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  }
  return null;
}

/** True when the ball is slow enough for a nearby player to trap it. */
export function ballIsTrappable(ball) {
  return ball.carrier === null && Math.hypot(ball.vx, ball.vy) < BALL.trapMaxSpeed;
}
