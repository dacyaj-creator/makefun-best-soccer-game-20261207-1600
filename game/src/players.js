// Sunset Strikers — the ten players: formation, stamina, tackling, and the
// simple AI that makes teammates and opponents play like a team.
// The human always controls the red outfield player nearest the ball.

import { BALL, FIELD, FORMATION, PLAYER, TEAMS } from './config.js';
import { ballIsTrappable, kickBall } from './ball.js';

/** Build both teams: five players each, in their kickoff formation. */
export function makeTeams() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < FORMATION.length; i++) {
      const spot = FORMATION[i];
      const fx = team === 0 ? spot.x : 1 - spot.x;
      players.push({
        team,
        role: spot.role,
        number: i + 1,
        name: TEAMS[team].short,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        faceX: TEAMS[team].attackX,
        faceY: 0,
        homeX: FIELD.pitchLeft + fx * (FIELD.pitchRight - FIELD.pitchLeft),
        homeY: FIELD.pitchTop + spot.y * (FIELD.pitchBottom - FIELD.pitchTop),
        stamina: 100,
        controlled: false,
        tackleAt: -10,
        thinkAt: Math.random() * 0.2,
        // Where this player is running to right now.
        targetX: 0,
        targetY: 0,
      });
    }
  }
  return players;
}

/** Line both teams up for kickoff; the kicking team's striker takes the ball. */
export function placeKickoff(players, kickingTeam) {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.stamina = 100;
    p.controlled = false;
    p.faceX = TEAMS[p.team].attackX;
    p.faceY = 0;
  }
  // The kicking striker stands beside the centre spot.
  const striker = players.find((p) => p.team === kickingTeam && p.role === 'striker');
  if (striker) {
    striker.x = (FIELD.pitchLeft + FIELD.pitchRight) / 2 - TEAMS[kickingTeam].attackX * 26;
    striker.y = (FIELD.pitchTop + FIELD.pitchBottom) / 2;
  }
}

/** The red outfield player nearest the ball becomes the controlled one. */
export function pickControlled(players, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== 0 || p.role === 'keeper') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  for (const p of players) p.controlled = p === best;
  return best;
}

function goalCenter(team) {
  // The goal the given team attacks.
  const x = TEAMS[team].attackX > 0 ? FIELD.pitchRight : FIELD.pitchLeft;
  return { x, y: (FIELD.pitchTop + FIELD.pitchBottom) / 2 };
}

function clampToPitch(p) {
  const m = PLAYER.radius + 2;
  p.x = Math.max(FIELD.pitchLeft + m, Math.min(FIELD.pitchRight - m, p.x));
  p.y = Math.max(FIELD.pitchTop + m, Math.min(FIELD.pitchBottom - m, p.y));
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const s = Math.min(speed, d / dt);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.faceX = dx / d;
  p.faceY = dy / d;
}

function shootAtGoal(world, p) {
  const goal = goalCenter(p.team);
  const spread = (Math.random() - 0.5) * 64;
  const dist = Math.hypot(goal.x - p.x, goal.y - p.y);
  const power = Math.min(1, 0.45 + dist / 700);
  kickBall(world.ball, goal.x - p.x, goal.y + spread - p.y, power, dist > 380 ? 150 : 60);
  world.ball.lastTouch = p.team;
  world.sounds.kick(power);
  world.shotFlash = 0.12;
}

function passToMate(world, p) {
  const mates = world.players.filter((m) => m.team === p.team && m !== p);
  if (mates.length === 0) return false;
  // Prefer a mate ahead of the ball, towards the goal we attack.
  const dir = TEAMS[p.team].attackX;
  mates.sort((a, b) => {
    const aheadA = (a.x - p.x) * dir;
    const aheadB = (b.x - p.x) * dir;
    const scoreA = aheadA * 2 - Math.hypot(a.x - p.x, a.y - p.y);
    const scoreB = aheadB * 2 - Math.hypot(b.x - p.x, b.y - p.y);
    return scoreB - scoreA;
  });
  const mate = mates[0];
  const dist = Math.hypot(mate.x - p.x, mate.y - p.y);
  if (dist < 30) return false;
  kickBall(world.ball, mate.x - p.x + mate.vx * 0.25, mate.y - p.y + mate.vy * 0.25, Math.min(0.8, dist / 600));
  world.ball.lastTouch = p.team;
  world.sounds.kick(0.4);
  return true;
}

/** One AI brain tick for a player who does not have the ball. */
function aiThink(world, p, dt) {
  const ball = world.ball;
  const myGoal = goalCenter(1 - p.team); // the goal I defend
  const theirGoal = goalCenter(p.team);
  const distBall = Math.hypot(p.x - ball.x, p.y - ball.y);

  if (p.role === 'keeper') {
    // The keeper guards the mouth and tracks the ball's height on the pitch.
    // Stand just inside the goal I defend: +34 for the left goal, -34 right.
    const gx = myGoal.x + (TEAMS[p.team].attackX > 0 ? 34 : -34);
    const gy = (FIELD.pitchTop + FIELD.pitchBottom) / 2 + (ball.y - (FIELD.pitchTop + FIELD.pitchBottom) / 2) * 0.65;
    const urgent = distBall < 260 && ball.carrier !== p;
    moveToward(p, gx, gy, urgent ? PLAYER.speed * 1.4 : PLAYER.speed * 0.8, dt);
    return;
  }

  const mates = world.players.filter((m) => m.team === p.team && m.role !== 'keeper');
  const closest = mates.reduce((best, m) => {
    const d = Math.hypot(m.x - ball.x, m.y - ball.y);
    const bd = Math.hypot(best.x - ball.x, best.y - ball.y);
    return d < bd ? m : best;
  }, mates[0]);

  if (p === closest && ball.carrier !== p && ball.carrier === null) {
    // Chase the loose ball, but cut off its path, not its position.
    const lead = 0.18;
    moveToward(p, ball.x + ball.vx * lead, ball.y + ball.vy * lead, PLAYER.speed, dt);
    return;
  }
  if (ball.carrier && ball.carrier.team !== p.team) {
    // Press the carrier: the nearest two close in, the rest hold shape.
    const pressers = [...mates].sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y)).slice(0, 2);
    if (pressers.includes(p)) {
      moveToward(p, ball.carrier.x, ball.carrier.y, PLAYER.speed * 1.02, dt);
      return;
    }
  }
  // Hold formation, shifted a little towards the ball.
  const shiftX = (ball.x - (FIELD.pitchLeft + FIELD.pitchRight) / 2) * 0.14;
  const shiftY = (ball.y - (FIELD.pitchTop + FIELD.pitchBottom) / 2) * 0.14;
  moveToward(p, p.homeX + shiftX, p.homeY + shiftY, PLAYER.speed * 0.75, dt);
}

/** What a carrier does with the ball: dribble, pass, or shoot. */
function aiCarrier(world, p, dt) {
  const goal = goalCenter(p.team);
  const distGoal = Math.hypot(goal.x - p.x, goal.y - p.y);
  // Shoot when close enough to threaten, but not on every touch.
  if (distGoal < 300 && Math.random() < dt * 0.9) {
    shootAtGoal(world, p);
    return;
  }
  // Slip a pass when a mate is open ahead.
  if (Math.random() < dt * 0.55) {
    if (passToMate(world, p)) return;
  }
  // Otherwise dribble at the goal, steering around the nearest defender.
  const foes = world.players.filter((f) => f.team !== p.team);
  let steerX = goal.x - p.x;
  let steerY = goal.y - p.y;
  for (const f of foes) {
    const d = Math.hypot(f.x - p.x, f.y - p.y);
    if (d < 90) {
      steerX += (p.x - f.x) * 1.4;
      steerY += (p.y - f.y) * 1.4;
    }
  }
  const len = Math.hypot(steerX, steerY) || 1;
  const speed = PLAYER.speed * PLAYER.carrySlowdown;
  p.vx = (steerX / len) * speed;
  p.vy = (steerY / len) * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.faceX = steerX / len;
  p.faceY = steerY / len;
  clampToPitch(p);
}

/**
 * Advance every player one step. `world` carries ball, players, input, sounds,
 * time and the autopilot flag used for staged screenshots.
 */
export function stepPlayers(world, dt) {
  const { ball, input } = world;
  const controlled = world.players.find((p) => p.controlled);

  for (const p of world.players) {
    // Stamina: sprinting drains it, standing off refills it.
    const sprinting = p.controlled && input.sprinting && p.stamina > 1;
    if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);

    if (p.controlled && !world.autoPilot) {
      // The human player: WASD/arrows, Shift to sprint.
      const mv = input.moveVector();
      const speed = PLAYER.speed * (sprinting ? PLAYER.sprintMultiplier : 1) * (ball.carrier === p ? PLAYER.carrySlowdown : 1);
      p.vx = mv.x * speed;
      p.vy = mv.y * speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (mv.x !== 0 || mv.y !== 0) {
        p.faceX = mv.x;
        p.faceY = mv.y;
      }
      clampToPitch(p);
      // Shoot or pass with the ball at my feet.
      if (ball.carrier === p) {
        if (input.shootPressed) {
          if (input.mouseDown || input.clicked) {
            kickBall(ball, input.mouseX - p.x, input.mouseY - p.y, 0.9, 120);
            ball.lastTouch = p.team;
            world.sounds.kick(0.9);
            world.shotFlash = 0.12;
          } else {
            shootAtGoal(world, p);
          }
        } else if (input.passPressed) {
          passToMate(world, p);
        }
      }
      continue;
    }

    // Everyone else plays with the AI brain.
    if (ball.carrier === p) {
      aiCarrier(world, p, dt);
    } else {
      p.thinkAt -= dt;
      aiThink(world, p, dt);
    }
    clampToPitch(p);

    // A nearby opponent can tackle the carrier and knock the ball loose.
    if (ball.carrier && ball.carrier.team !== p.team && world.time - p.tackleAt > 0.9) {
      const d = Math.hypot(p.x - ball.carrier.x, p.y - ball.carrier.y);
      if (d < 17) {
        p.tackleAt = world.time;
        const angle = Math.random() * Math.PI * 2;
        kickBall(ball, Math.cos(angle), Math.sin(angle), 0.25);
        ball.lastTouch = p.team;
        world.sounds.kick(0.25);
      }
    }
  }

  // Trap: a slow ball near a player sticks to their feet.
  if (ball.carrier === null && ballIsTrappable(ball)) {
    for (const p of world.players) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < BALL.trapRadius) {
        ball.carrier = p;
        ball.vx = 0;
        ball.vy = 0;
        ball.lastTouch = p.team;
        break;
      }
    }
  }

  // The ball rides with its carrier, just ahead of their feet.
  if (ball.carrier) {
    const c = ball.carrier;
    ball.x = c.x + c.faceX * 17;
    ball.y = c.y + c.faceY * 17;
    ball.trail.length = 0;
  }

  // The controlled player follows the ball: switch when another red is closer.
  if (!world.autoPilot && world.phase === 'play') {
    world.switchAt = (world.switchAt ?? 0) - dt;
    if (world.switchAt <= 0) {
      pickControlled(world.players, ball);
      world.switchAt = 0.5;
    }
  }
}
