// Sunset Strikers — every tuning number, colour and name in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = {
  width: 1280,
  height: 720,
  // The pitch rect, inside the crowd stands.
  pitchLeft: 96,
  pitchRight: 1184,
  pitchTop: 96,
  pitchBottom: 624,
  goalDepth: 30,
  goalHalf: 62,
};

export const MATCH = {
  // A full match lasts two minutes of play.
  lengthSeconds: 120,
  // Seconds the GOAL banner stays up before the next kickoff.
  goalPauseSeconds: 2.6,
  // Seconds the title screen waits before the whistle can start play.
  kickoffDelay: 0.4,
};

export const BALL = {
  radius: 9,
  // How much speed the ball keeps each second while rolling.
  friction: 0.62,
  // Hardest the ball can be kicked, pixels per second.
  maxSpeed: 980,
  // A player must be this close to trap the ball.
  trapRadius: 20,
  // The ball is "loose" above this speed and cannot be trapped.
  trapMaxSpeed: 420,
};

export const PLAYER = {
  radius: 14,
  // Base running speed, pixels per second.
  speed: 235,
  // Sprint multiplier while Shift is held and stamina remains.
  sprintMultiplier: 1.45,
  // Stamina drains this fast while sprinting, refills this fast otherwise.
  staminaDrain: 34,
  staminaRegen: 13,
  // The ball carrier runs a little slower than a free runner.
  carrySlowdown: 0.88,
};

export const TEAMS = [
  {
    name: 'Merapi Reds',
    short: 'MERAPI',
    kit: '#e23b3b',
    kitDark: '#8f1d1d',
    socks: '#ffffff',
    attackX: 1, // attacks the right-hand goal
  },
  {
    name: 'Samudra Blues',
    short: 'SAMUDRA',
    kit: '#2f6fe0',
    kitDark: '#173a7d',
    socks: '#ffffff',
    attackX: -1, // attacks the left-hand goal
  },
];

// Formation spots for a 5-a-side team, as fractions of the pitch.
// Each team lines up facing the goal it attacks; the away team mirrors.
export const FORMATION = [
  { role: 'keeper', x: 0.06, y: 0.5 },
  { role: 'defender', x: 0.28, y: 0.24 },
  { role: 'defender', x: 0.28, y: 0.76 },
  { role: 'midfield', x: 0.52, y: 0.5 },
  { role: 'striker', x: 0.74, y: 0.5 },
];

export const PALETTE = {
  stands: '#10151f',
  grassA: '#2fae4e',
  grassB: '#28a047',
  line: '#f4f8f4',
  board: '#0d1420',
  boardEdge: '#2b3a52',
  text: '#f2f6f2',
  muted: '#aebacb',
  gold: '#ffd23e',
  ball: '#ffffff',
  ballMark: '#1c2733',
  shadow: 'rgba(0, 0, 0, 0.28)',
  banner: '#ffd23e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
