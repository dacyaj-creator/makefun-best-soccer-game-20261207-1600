// Sunset Strikers — the match itself: phases, the clock, the score,
// kickoffs after goals, and the full-time whistle.

import { FIELD, MATCH } from './config.js';
import { makeBall, resetBall, stepBall } from './ball.js';
import { makeTeams, placeKickoff, pickControlled } from './players.js';

export function makeMatch() {
  const ball = makeBall();
  const players = makeTeams();
  placeKickoff(players, 0);
  pickControlled(players, ball);
  return {
    phase: 'title', // title | play | goal | fulltime
    phaseT: 0,
    clock: MATCH.lengthSeconds,
    score: [0, 0],
    ball,
    players,
    // The team kicking off next (the one that just conceded).
    kickoffTeam: 0,
    // Last goal, for the banner: { team, scorer }.
    lastGoal: null,
    // Crowd excitement 0..1, decays over time.
    crowd: 0.25,
    // Short white flash after a shot, in seconds.
    shotFlash: 0,
    time: 0,
    switchAt: 0,
    // True while staged screenshots drive the game (no human input).
    autoPilot: false,
  };
}

/** Back to the centre spot for a kickoff by the given team. */
export function kickoff(world, team) {
  world.kickoffTeam = team;
  resetBall(world.ball);
  placeKickoff(world.players, team);
  pickControlled(world.players, world.ball);
  world.phase = 'play';
  world.phaseT = 0;
}

/** A goal for `team`: score it, celebrate, then kick off again. */
export function scoreGoal(world, team) {
  world.score[team] += 1;
  world.lastGoal = { team, at: world.time };
  world.crowd = 1;
  world.phase = 'goal';
  world.phaseT = 0;
  world.sounds.cheer();
  world.sounds.whistle(1);
}

/** Blow the full-time whistle and show the result. */
export function endMatch(world) {
  world.phase = 'fulltime';
  world.phaseT = 0;
  world.sounds.whistle(3);
  world.crowd = 0.6;
}

/** Start a fresh match from the title screen. */
export function startMatch(world) {
  world.score = [0, 0];
  world.clock = MATCH.lengthSeconds;
  world.lastGoal = null;
  world.crowd = 0.4;
  world.time = 0;
  world.sounds.whistle(1);
  kickoff(world, 0);
}

/** Clock text, "02:00" style, never below zero. */
export function clockText(world) {
  const total = Math.max(0, Math.ceil(world.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** "Merapi Reds 2 - 1 Samudra Blues" for the result screen. */
export function resultText(world) {
  const [home, away] = world.score;
  if (home > away) return 'Merapi Reds win the Sunset Cup!';
  if (away > home) return 'Samudra Blues win the Sunset Cup!';
  return 'A draw under the sunset lights!';
}

/**
 * Advance the match one step. `world` also carries input and sounds.
 * Returns nothing; the phase and score on the world tell the story.
 */
export function stepMatch(world, dt) {
  world.time += dt;
  if (world.shotFlash > 0) world.shotFlash -= dt;
  world.crowd = Math.max(0.15, world.crowd - dt * 0.12);

  if (world.phase === 'title') {
    // Idle sway on the title screen: the ball sits at the centre spot.
    if (world.input.startPressed) {
      world.sounds.click();
      startMatch(world);
    }
    return;
  }

  if (world.phase === 'goal') {
    world.phaseT += dt;
    if (world.phaseT >= MATCH.goalPauseSeconds) {
      // The team that conceded kicks off.
      kickoff(world, 1 - world.lastGoal.team);
    }
    return;
  }

  if (world.phase === 'fulltime') {
    world.phaseT += dt;
    if (world.input.restartPressed || world.input.startPressed) {
      world.sounds.click();
      startMatch(world);
    }
    return;
  }

  // Phase 'play': the clock runs and the ball rolls.
  world.clock -= dt;
  const goal = stepBall(world.ball, dt);
  if (goal === 'goal-home') {
    scoreGoal(world, 0);
    return;
  }
  if (goal === 'goal-away') {
    scoreGoal(world, 1);
    return;
  }
  if (world.clock <= 0) {
    world.clock = 0;
    endMatch(world);
  }
}
