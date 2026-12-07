// Lantern Cup — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits below the scoreboard bar, with a strip of stands around it.
export const HUD_HEIGHT = 64;
export const PITCH = { x: 48, y: 104, width: 1184, height: 576 };
export const GOAL = { depth: 30, mouth: 150 };
export const GOAL_LINE = { left: PITCH.x, right: PITCH.x + PITCH.width };
export const CENTRE = {
  x: PITCH.x + PITCH.width / 2,
  y: PITCH.y + PITCH.height / 2,
};

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A real match of 180 seconds stands for a 90-minute game: 2 real seconds per game minute. */
export const MATCH_SECONDS = 180;
export const MATCH_MINUTES = 90;

/** How long the goal celebration holds the clock before the next kick-off. */
export const GOAL_HOLD_SECONDS = 2.6;
/** How long the kick-off banner shows before play resumes. */
export const KICKOFF_HOLD_SECONDS = 1.1;

export const BALL = {
  radius: 9,
  /** Velocity kept per second while rolling: the ball dies away on its own. */
  retainPerSecond: 0.42,
  /** Below this speed the ball is loose enough to trap. */
  trapSpeed: 90,
  /** A pass or shot slower than this never leaves the foot. */
  minKick: 120,
};

export const PLAYER = {
  radius: 16,
  /** Top speed of the player on the ball, in pixels per second. */
  runSpeed: 262,
  /** Top speed of every other outfield player. */
  aiSpeed: 238,
  keeperSpeed: 252,
  sprintMultiplier: 1.32,
  /** How fast a player turns toward where they are running. */
  turnRate: 14,
};

/** Seconds an opponent must stay glued to the dribbler to win the ball. */
export const TACKLE_SECONDS = 0.38;
/** Seconds after losing the ball before the same player can win it back. */
export const STEAL_COOLDOWN = 0.9;
/** Seconds a keeper holds the ball before clearing it upfield. */
export const KEEPER_HOLD_SECONDS = 0.9;

/** Shots and passes: how hard the ball leaves the foot. */
export const KICK = {
  shootPower: 820,
  shootRange: 320,
  passPower: 560,
  passRange: 460,
  keeperClearPower: 760,
  mousePassPower: 620,
};

/** The two teams. Home attacks the right-hand goal, away the left. */
export const TEAMS = [
  {
    name: 'Lanterns',
    short: 'LAN',
    colour: '#f2b544',
    dark: '#b97f14',
    trim: '#fff3cf',
    attack: 1,
  },
  {
    name: 'Embers',
    short: 'EMB',
    colour: '#e5534b',
    dark: '#8f2a24',
    trim: '#ffd9d4',
    attack: -1,
  },
];

/**
 * Where each shirt lines up at kick-off, as fractions of the pitch from its
 * own goal line: [goalkeeper, left back, right back, left forward, right forward].
 * Away is the mirror image.
 */
export const FORMATION = [
  { x: 0.045, y: 0.5, role: 'keeper' },
  { x: 0.28, y: 0.22, role: 'defender' },
  { x: 0.28, y: 0.78, role: 'defender' },
  { x: 0.58, y: 0.28, role: 'forward' },
  { x: 0.58, y: 0.72, role: 'forward' },
];

export const PALETTE = {
  backdrop: '#0a0f1e',
  stand: '#131a2e',
  standDot: '#2b3a5e',
  grassA: '#2f8f4e',
  grassB: '#2a8246',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.75)',
  post: '#f4f6f8',
  panel: '#10182b',
  panelEdge: '#2b3a5e',
  text: '#f2f5fa',
  muted: '#9aa7c2',
  gold: '#f2b544',
  ball: '#f8fafc',
  shadow: 'rgba(0,0,0,0.28)',
  banner: 'rgba(8,12,24,0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-cup.best';
