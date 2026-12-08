// Sunset Strikers — everything the eye sees: the stands and crowd, the
// striped pitch, goals, players, the ball, the scoreboard and the overlays.

import { FIELD, FONT, PALETTE, TEAMS } from './config.js';
import { clockText, resultText } from './match.js';

// A fixed crowd: the same faces every frame, so the stands feel alive.
const CROWD_COLOURS = ['#e8b4b8', '#b8c8e8', '#f2e3a1', '#b8e8c8', '#e8c8f2', '#f2d8b8', '#a8d8e8'];
const crowdDots = [];
{
  // A tiny seeded random, so the crowd never reshuffles.
  let seed = 20261208;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const rows = (x0, x1, y0, y1, step) => {
    for (let y = y0; y < y1; y += step) {
      for (let x = x0; x < x1; x += step) {
        crowdDots.push({
          x: x + rnd() * 6 - 3,
          y: y + rnd() * 4 - 2,
          r: 3.4 + rnd() * 2.2,
          colour: CROWD_COLOURS[Math.floor(rnd() * CROWD_COLOURS.length)],
          phase: rnd() * Math.PI * 2,
          speed: 5 + rnd() * 5,
        });
      }
    }
  };
  rows(20, 1260, 14, 82, 15); // north stand
  rows(20, 1260, 648, 706, 15); // south stand
  rows(12, 78, 100, 620, 15); // west stand
  rows(1202, 1268, 100, 620, 15); // east stand
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, world) {
  const bounce = world.crowd;
  for (const dot of crowdDots) {
    const lift = Math.abs(Math.sin(world.time * dot.speed + dot.phase)) * bounce * 7;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - lift, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { pitchLeft: L, pitchRight: R, pitchTop: T, pitchBottom: B } = FIELD;
  const W = R - L;
  const H = B - T;
  // Mowing stripes: six alternating bands of green.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(L + (W / 6) * i, T, W / 6 + 1, H);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(L, T, W, H);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo((L + R) / 2, T);
  ctx.lineTo((L + R) / 2, B);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc((L + R) / 2, (T + B) / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc((L + R) / 2, (T + B) / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? L : R;
    const dir = side < 0 ? 1 : -1;
    ctx.strokeRect(x0, (T + B) / 2 - 108, dir * 128, 216);
    ctx.strokeRect(x0, (T + B) / 2 - 62, dir * 58, 124);
    ctx.beginPath();
    ctx.arc(x0 + dir * 96, (T + B) / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs: a quarter circle tucked into each corner.
  const corners = [
    [L, T, 0, Math.PI / 2],
    [R, T, Math.PI / 2, Math.PI],
    [L, B, -Math.PI / 2, 0],
    [R, B, Math.PI, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0, a1] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a1);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  // side -1: the left goal (Blues defend it); +1: the right goal.
  const cy = (FIELD.pitchTop + FIELD.pitchBottom) / 2;
  const top = cy - FIELD.goalHalf;
  const bottom = cy + FIELD.goalHalf;
  const xEdge = side < 0 ? FIELD.pitchLeft : FIELD.pitchRight;
  const xOut = xEdge + side * -FIELD.goalDepth;
  // Net: pale mesh inside a shallow box behind the line.
  ctx.fillStyle = 'rgba(244, 248, 244, 0.16)';
  ctx.fillRect(Math.min(xEdge, xOut), top, FIELD.goalDepth, bottom - top);
  ctx.strokeStyle = 'rgba(244, 248, 244, 0.5)';
  ctx.lineWidth = 1;
  for (let gx = Math.min(xEdge, xOut); gx <= Math.max(xEdge, xOut); gx += 8) {
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, bottom);
    ctx.stroke();
  }
  for (let gy = top; gy <= bottom; gy += 8) {
    ctx.beginPath();
    ctx.moveTo(Math.min(xEdge, xOut), gy);
    ctx.lineTo(Math.max(xEdge, xOut), gy);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(xOut, top);
  ctx.lineTo(xEdge, top);
  ctx.lineTo(xEdge, bottom);
  ctx.lineTo(xOut, bottom);
  ctx.stroke();
}

function drawPlayer(ctx, p, world) {
  // Ground shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled player: a gold ring and a marker above the head.
  if (p.controlled && world.phase === 'play') {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30);
    ctx.lineTo(p.x - 7, p.y - 40);
    ctx.lineTo(p.x + 7, p.y - 40);
    ctx.closePath();
    ctx.fill();
  }
  // Kit: a bold circle with a dark rim and a white number.
  ctx.fillStyle = TEAMS[p.team].kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = TEAMS[p.team].kitDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
}

function drawBall(ctx, ball) {
  // Motion trail, fading behind the ball.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 240) {
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + (i / ball.trail.length) * 0.16})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - ball.z, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ground shadow follows the ground position, even while the ball flies.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(ball.x, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8d2dc';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon marks, so the ball reads at speed.
  ctx.fillStyle = PALETTE.ballMark;
  ctx.beginPath();
  ctx.arc(ball.x - 2.5, by - 2, 2.4, 0, Math.PI * 2);
  ctx.arc(ball.x + 3.5, by + 2.5, 2, 0, Math.PI * 2);
  ctx.arc(ball.x + 1, by - 4.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const w = 470;
  const h = 50;
  const x = (FIELD.width - w) / 2;
  const y = 10;
  ctx.fillStyle = PALETTE.board;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.boardEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home side, left.
  ctx.fillStyle = TEAMS[0].kit;
  ctx.beginPath();
  ctx.arc(x + 26, y + h / 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].short, x + 42, y + h / 2 + 1);
  // Away side, right.
  ctx.fillStyle = TEAMS[1].kit;
  ctx.beginPath();
  ctx.arc(x + w - 26, y + h / 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].short, x + w - 42, y + h / 2 + 1);
  // Score, big in the middle.
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score[0]}  –  ${world.score[1]}`, x + w / 2, y + h / 2 - 7);
  // Clock under the score, in gold.
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(clockText(world), x + w / 2, y + h - 12);

  // Sprint stamina of the controlled player, under the board.
  const controlled = world.players.find((p) => p.controlled);
  if (controlled && world.phase === 'play') {
    const bw = 150;
    const bx = (FIELD.width - bw) / 2;
    const by = y + h + 8;
    ctx.fillStyle = 'rgba(13, 20, 32, 0.85)';
    roundRect(ctx, bx - 8, by - 4, bw + 16, 20, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SPRINT', bx - 4, by + 6);
    ctx.fillStyle = '#233248';
    roundRect(ctx, bx + 48, by, bw - 52, 8, 4);
    ctx.fill();
    ctx.fillStyle = controlled.stamina > 25 ? PALETTE.gold : '#ff5a4e';
    const sw = Math.max(0, (bw - 52) * (controlled.stamina / 100));
    if (sw > 0) {
      roundRect(ctx, bx + 48, by, sw, 8, 4);
      ctx.fill();
    }
  }
}

function drawHelp(ctx) {
  const text = 'WASD / Arrows move   ·   SHIFT sprint   ·   SPACE shoot   ·   X pass   ·   CLICK aim & shoot   ·   R restart';
  ctx.font = `12px ${FONT}`;
  const w = ctx.measureText(text).width + 28;
  const x = (FIELD.width - w) / 2;
  const y = FIELD.height - 34;
  ctx.fillStyle = 'rgba(13, 20, 32, 0.8)';
  roundRect(ctx, x, y, w, 26, 13);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, FIELD.width / 2, y + 14);
}

function drawGoalBanner(ctx, world) {
  const pop = Math.min(1, world.phaseT * 4);
  const scale = 0.7 + 0.3 * pop;
  ctx.save();
  ctx.translate(FIELD.width / 2, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, world.phaseT * 3);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 92px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.fillText('GOAL!', 0, 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(TEAMS[world.lastGoal.team].name, 0, 62);
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 74px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET STRIKERS', FIELD.width / 2, 238);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Merapi Reds  vs  Samudra Blues', FIELD.width / 2, 306);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `19px ${FONT}`;
  ctx.fillText('A two-minute five-a-side match under the floodlights.', FIELD.width / 2, 348);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press ENTER or click to kick off', FIELD.width / 2, 408);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('WASD / Arrows move  ·  SHIFT sprint  ·  SPACE shoot  ·  X pass  ·  CLICK aim & shoot', FIELD.width / 2, 452);
  ctx.fillText('Pass, press and shoot — the cup goes to the team ahead at full time.', FIELD.width / 2, 480);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.68)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 64px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('FULL TIME', FIELD.width / 2, 232);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`${TEAMS[0].short}  ${world.score[0]}  –  ${world.score[1]}  ${TEAMS[1].short}`, FIELD.width / 2, 312);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `24px ${FONT}`;
  ctx.fillText(resultText(world), FIELD.width / 2, 372);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Press R or click to play again', FIELD.width / 2, 424);
}

/** Draw one frame of the match onto the canvas context. */
export function render(ctx, world) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  // Stands and crowd.
  ctx.fillStyle = PALETTE.stands;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawCrowd(ctx, world);
  drawPitch(ctx);
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
  // Players, furthest first so the lower ones overlap naturally.
  const ordered = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, p, world);
  drawBall(ctx, world.ball);
  drawScoreboard(ctx, world);
  if (world.phase === 'play' || world.phase === 'goal') drawHelp(ctx);
  if (world.phase === 'goal' && world.lastGoal) drawGoalBanner(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
  // A short white flash right after a shot, for the feel of a strike.
  if (world.shotFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.16, world.shotFlash)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
}
