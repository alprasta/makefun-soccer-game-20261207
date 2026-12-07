// Lantern Cup — the match itself. No DOM here: main.js drives this world and
// render.js paints it, so the same code can be stepped headlessly in Node.
// Two 5-a-side teams on a top-down pitch. One player per team owns the ball
// and dribbles it; a tackle steals it, a shot or a pass releases it, and the
// clock runs a 90-minute match in 180 real seconds.

import {
  BALL,
  CENTRE,
  FORMATION,
  GOAL,
  GOAL_HOLD_SECONDS,
  KICK,
  KICKOFF_HOLD_SECONDS,
  KEEPER_HOLD_SECONDS,
  MATCH_MINUTES,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  STEAL_COOLDOWN,
  STEP,
  TACKLE_SECONDS,
  TEAMS,
} from './config.js';
import { chance, pick, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_TACKLE = 8;
export const EVENT_BOUNCE = 16;
export const EVENT_KICKOFF = 32;

const SHIRT_NUMBERS = [1, 2, 3, 9, 7];
const FIRST_NAMES = ['Ash', 'Bram', 'Cato', 'Dara', 'Emil', 'Finn', 'Gus', 'Hugo', 'Ivo', 'Jules'];
const LAST_NAMES = ['Marsh', 'Quill', 'Vane', 'Locke', 'Frost', 'Hale', 'Beck', 'Slade', 'Wren', 'Pike'];

/** Game minutes shown on the clock for `time` real seconds played. */
export function gameMinutes(time) {
  return (time / MATCH_SECONDS) * MATCH_MINUTES;
}

/** "67:23" for a game-minutes value. */
export function clockText(time) {
  const minutes = gameMinutes(time);
  const whole = Math.floor(minutes);
  const seconds = Math.floor((minutes - whole) * 60);
  return `${String(whole).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formationSpot(team, index) {
  const slot = FORMATION[index];
  const fx = team === 0 ? slot.x : 1 - slot.x;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + slot.y * PITCH.height,
    role: slot.role,
  };
}

function makePlayer(team, index, random) {
  const spot = formationSpot(team, index);
  return {
    team,
    index,
    role: spot.role,
    number: SHIRT_NUMBERS[index],
    name: `${pick(random, FIRST_NAMES)} ${pick(random, LAST_NAMES)}`,
    homeX: spot.x,
    homeY: spot.y,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    face: team === 0 ? 0 : Math.PI,
    tackleTime: 0,
    stealCooldown: 0,
    keeperHold: 0,
    hasBall: false,
  };
}

export function createWorld(random) {
  const state = {
    random,
    time: 0,
    phase: 'kickoff',
    phaseTime: 0,
    score: [0, 0],
    goals: [],
    lastGoal: null,
    kickoffTeam: 0,
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, owner: null, trail: [] },
    players: [],
    controlled: 3,
    particles: [],
    lastShooter: null,
    human: { mx: 0, my: 0, sprint: false },
    stats: { shots: [0, 0], passes: [0, 0], tackles: [0, 0] },
  };
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < 5; index += 1) state.players.push(makePlayer(team, index, random));
  }
  resetKickoff(state, 0);
  return state;
}

/** Put everyone on their kick-off spots; `team` takes the ball at the centre. */
export function resetKickoff(state, team) {
  state.kickoffTeam = team;
  state.phase = 'kickoff';
  state.phaseTime = 0;
  state.ball.x = CENTRE.x;
  state.ball.y = CENTRE.y;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.trail.length = 0;
  state.ball.owner = null;
  for (const player of state.players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.face = player.team === 0 ? 0 : Math.PI;
    player.tackleTime = 0;
    player.stealCooldown = 0;
    player.keeperHold = 0;
    player.hasBall = false;
  }
  const forward = state.players[team * 5 + 3];
  forward.x = CENTRE.x - (team === 0 ? 26 : -26);
  forward.y = CENTRE.y;
  forward.hasBall = true;
  state.ball.owner = forward;
  state.controlled = team === 0 ? 3 : 3;
  state.particles.length = 0;
  state.lastShooter = null;
}

function goalMouthY() {
  return { top: CENTRE.y - GOAL.mouth / 2, bottom: CENTRE.y + GOAL.mouth / 2 };
}

function clampPlayer(state, player) {
  const mouth = goalMouthY();
  const inMouth = player.y > mouth.top && player.y < mouth.bottom;
  const minX = inMouth ? PITCH.x - GOAL.depth + PLAYER.radius : PITCH.x + PLAYER.radius;
  const maxX = inMouth ? PITCH.x + PITCH.width + GOAL.depth - PLAYER.radius : PITCH.x + PITCH.width - PLAYER.radius;
  player.x = Math.min(maxX, Math.max(minX, player.x));
  player.y = Math.min(PITCH.y + PITCH.height - PLAYER.radius, Math.max(PITCH.y + PLAYER.radius, player.y));
}

function movePlayer(state, player, mx, my, speed, dt) {
  const len = Math.hypot(mx, my);
  if (len < 0.001) {
    player.vx *= Math.pow(0.0001, dt);
    player.vy *= Math.pow(0.0001, dt);
  } else {
    const target = Math.atan2(my, mx);
    let diff = target - player.face;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.face += Math.max(-PLAYER.turnRate * dt, Math.min(PLAYER.turnRate * dt, diff));
    player.vx = (mx / len) * speed;
    player.vy = (my / len) * speed;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampPlayer(state, player);
}

function ballSpeed(state) {
  return Math.hypot(state.ball.vx, state.ball.vy);
}

function releaseBall(state, vx, vy) {
  const ball = state.ball;
  if (ball.owner) {
    // Remember who struck it: a loose ball that crosses the line still
    // credits the shooter, not the team name.
    state.lastShooter = ball.owner;
    ball.owner.hasBall = false;
    ball.owner = null;
  }
  ball.vx = vx;
  ball.vy = vy;
}

/** The ball sticks to its owner's boot; otherwise it rolls and bounces. */
function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + Math.cos(owner.face) * (PLAYER.radius + BALL.radius + 4);
    ball.y = owner.y + Math.sin(owner.face) * (PLAYER.radius + BALL.radius + 4);
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();
    return EVENT_NONE;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.pow(BALL.retainPerSecond, dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ballSpeed(state) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();

  let events = EVENT_NONE;
  const mouth = goalMouthY();
  const inMouth = ball.y > mouth.top + BALL.radius && ball.y < mouth.bottom - BALL.radius;
  // A goal is the ball crossing the line inside the mouth.
  if (ball.x <= PITCH.x && inMouth) return scoreGoal(state, 1);
  if (ball.x >= PITCH.x + PITCH.width && inMouth) return scoreGoal(state, 0);
  // The side walls bounce the ball back — except inside the mouth, where
  // the ball is free to cross the line and score.
  if (!inMouth && ball.x < PITCH.x + BALL.radius) {
    ball.x = PITCH.x + BALL.radius;
    if (ball.vx < 0) {
      ball.vx = -ball.vx * 0.55;
      events |= EVENT_BOUNCE;
    }
  }
  if (!inMouth && ball.x > PITCH.x + PITCH.width - BALL.radius) {
    ball.x = PITCH.x + PITCH.width - BALL.radius;
    if (ball.vx > 0) {
      ball.vx = -ball.vx * 0.55;
      events |= EVENT_BOUNCE;
    }
  }
  if (ball.y < PITCH.y + BALL.radius) {
    ball.y = PITCH.y + BALL.radius;
    if (ball.vy < 0) {
      ball.vy = -ball.vy * 0.55;
      events |= EVENT_BOUNCE;
    }
  }
  if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
    ball.y = PITCH.y + PITCH.height - BALL.radius;
    if (ball.vy > 0) {
      ball.vy = -ball.vy * 0.55;
      events |= EVENT_BOUNCE;
    }
  }
  events |= stepBallPlayers(state);
  return events;
}

/**
 * A loose ball that runs into a player is stopped by them: a slow ball is
 * trapped (see stepTrap), a fast one is parried away, and a keeper who
 * meets a shot below catching pace holds it. Without this a shot could fly
 * straight through the keeper standing in its path.
 */
function stepBallPlayers(state) {
  const ball = state.ball;
  if (ball.owner) return EVENT_NONE;
  let events = EVENT_NONE;
  for (const player of state.players) {
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const dist = Math.hypot(dx, dy);
    const minDist = PLAYER.radius + BALL.radius;
    if (dist >= minDist || dist < 0.001) continue;
    const speed = ballSpeed(state);
    if (speed < BALL.trapSpeed) continue; // stepTrap handles the soft ones.
    const nx = dx / dist;
    const ny = dy / dist;
    if (player.role === 'keeper' && speed < 620) {
      player.hasBall = true;
      ball.owner = player;
      ball.vx = 0;
      ball.vy = 0;
      player.keeperHold = 0;
      return EVENT_BOUNCE;
    }
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx = (ball.vx - 2 * dot * nx) * 0.5;
      ball.vy = (ball.vy - 2 * dot * ny) * 0.5;
      events |= EVENT_BOUNCE;
    }
    ball.x = player.x + nx * (minDist + 1);
    ball.y = player.y + ny * (minDist + 1);
  }
  return events;
}

function scoreGoal(state, team) {
  const scorer = state.lastShooter;
  state.score[team] += 1;
  const goal = {
    team,
    minute: Math.floor(gameMinutes(state.time)) + 1,
    scorer: scorer ? scorer.name : TEAMS[team].name,
    number: scorer ? scorer.number : 9,
  };
  state.goals.push(goal);
  state.lastGoal = goal;
  state.phase = 'goal';
  state.phaseTime = 0;
  spawnConfetti(state, team);
  return EVENT_GOAL;
}

function spawnConfetti(state, team) {
  const goalX = team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  const colours = [TEAMS[team].colour, '#ffffff', TEAMS[team].trim, '#ffd76a'];
  for (let i = 0; i < 90; i += 1) {
    state.particles.push({
      x: goalX + range(state.random, -30, 30),
      y: CENTRE.y + range(state.random, -GOAL.mouth / 2, GOAL.mouth / 2),
      vx: range(state.random, -260, 260) + (team === 0 ? -140 : 140),
      vy: range(state.random, -320, -60),
      life: range(state.random, 0.9, 1.7),
      maxLife: 1.7,
      colour: pick(state.random, colours),
      size: range(state.random, 3, 7),
    });
  }
}

function stepParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

/** A loose, slow ball at a player's feet is trapped. */
function stepTrap(state) {
  const ball = state.ball;
  if (ball.owner || ballSpeed(state) >= BALL.trapSpeed) return;
  let best = null;
  let bestDist = 30;
  for (const player of state.players) {
    if (player.stealCooldown > 0) continue;
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  if (best) {
    best.hasBall = true;
    ball.owner = best;
    ball.vx = 0;
    ball.vy = 0;
  }
}

/** An opponent glued to the dribbler wins the ball. */
function stepTackles(state, dt) {
  const ball = state.ball;
  if (!ball.owner) return EVENT_NONE;
  const owner = ball.owner;
  let events = EVENT_NONE;
  for (const player of state.players) {
    if (player.team === owner.team || player === owner) continue;
    const dist = Math.hypot(player.x - owner.x, player.y - owner.y);
    if (dist < PLAYER.radius + BALL.radius + 8 && player.stealCooldown <= 0) {
      player.tackleTime += dt;
      if (player.tackleTime >= TACKLE_SECONDS) {
        owner.hasBall = false;
        owner.stealCooldown = STEAL_COOLDOWN;
        owner.tackleTime = 0;
        player.hasBall = true;
        player.tackleTime = 0;
        ball.owner = player;
        state.stats.tackles[player.team] += 1;
        events |= EVENT_TACKLE;
      }
    } else {
      player.tackleTime = 0;
    }
  }
  return events;
}

function goalTarget(team) {
  const x = team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: CENTRE.y };
}

function ownGoalLine(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

/** Shoot at the opposing goal, aiming off-centre from where the shooter stands. */
export function shoot(state, player) {
  const target = goalTarget(player.team);
  const aimY = CENTRE.y + (player.y - CENTRE.y) * 0.22 + range(state.random, -26, 26);
  const dx = target.x - player.x;
  const dy = aimY - player.y;
  const len = Math.hypot(dx, dy) || 1;
  releaseBall(state, (dx / len) * KICK.shootPower, (dy / len) * KICK.shootPower);
  state.stats.shots[player.team] += 1;
  return EVENT_KICK;
}

/** Pass to the teammate best placed upfield. */
export function pass(state, player) {
  const attack = TEAMS[player.team].attack;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== player.team || mate === player) continue;
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > KICK.passRange || dist < 30) continue;
    const forward = dx * attack;
    const score = forward * 1.6 - Math.abs(dy) * 0.4 - dist * 0.2 + (mate.role === 'forward' ? 60 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return EVENT_NONE;
  const lead = 0.22;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const power = Math.min(KICK.passPower, 320 + len * 0.9);
  releaseBall(state, (dx / len) * power, (dy / len) * power);
  state.stats.passes[player.team] += 1;
  return EVENT_KICK;
}

/** Pass toward a clicked point on the pitch. */
export function passToPoint(state, player, x, y) {
  const dx = x - state.ball.x;
  const dy = y - state.ball.y;
  const len = Math.hypot(dx, dy);
  if (len < 20) return EVENT_NONE;
  const power = Math.min(KICK.mousePassPower, 300 + len * 0.85);
  releaseBall(state, (dx / len) * power, (dy / len) * power);
  state.stats.passes[player.team] += 1;
  return EVENT_KICK;
}

function distToBall(player, state) {
  return Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
}

/** Where a player drifts when their team has the ball and they do not. */
function supportSpot(state, player) {
  const attack = TEAMS[player.team].attack;
  const ball = state.ball;
  const shift = (ball.x - CENTRE.x) * 0.22;
  return {
    x: player.homeX + shift * attack * 0.6,
    y: player.homeY + (ball.y - CENTRE.y) * 0.28,
  };
}

function keeperSpot(state, player) {
  const line = ownGoalLine(player.team);
  const attack = TEAMS[player.team].attack;
  const ball = state.ball;
  // Stand on the line between the ball and the middle of the goal, so the
  // keeper covers the shooting angle instead of shadowing the ball's height.
  const keeperX = line + attack * 34;
  const t = (keeperX - ball.x) / (line - ball.x || 1);
  const y = ball.y + t * (CENTRE.y - ball.y);
  return {
    x: keeperX,
    y: Math.min(CENTRE.y + GOAL.mouth / 2 - 8, Math.max(CENTRE.y - GOAL.mouth / 2 + 8, y)),
  };
}

/**
 * One AI decision for a player: returns a move vector and, for the ball
 * carrier, an action ('shoot' | 'pass' | null). The human-controlled player
 * is driven by input instead and never reaches this function.
 */
function aiThink(state, player) {
  const ball = state.ball;
  const attack = TEAMS[player.team].attack;
  const target = goalTarget(player.team);
  const myGoal = ownGoalLine(player.team);
  const owner = ball.owner;
  const weHaveIt = owner && owner.team === player.team;
  const loose = !owner;

  if (player.role === 'keeper') {
    if (owner === player) {
      player.keeperHold += STEP;
      if (player.keeperHold >= KEEPER_HOLD_SECONDS) {
        player.keeperHold = 0;
        const mate = state.players[player.team * 5 + 3];
        const dx = mate.x - player.x;
        const dy = mate.y - player.y;
        const len = Math.hypot(dx, dy) || 1;
        releaseBall(state, (dx / len) * KICK.keeperClearPower, (dy / len) * KICK.keeperClearPower);
        state.stats.passes[player.team] += 1;
        return { mx: 0, my: 0, action: 'kick' };
      }
      return { mx: 0, my: 0, action: null };
    }
    // A shot in flight toward our goal: track where it crosses our line
    // and get there — a keeper who only watches the ball's height concedes
    // every shot aimed a step away from them.
    const keeperX = ownGoalLine(player.team) + attack * 34;
    const flyingAtUs = !owner && ball.vx * -attack > 100 && Math.abs(ball.x - myGoal) < 520;
    if (flyingAtUs) {
      const timeToLine = (keeperX - ball.x) / (ball.vx || 1);
      const crossY = ball.y + ball.vy * Math.max(0, timeToLine);
      const y = Math.min(
        CENTRE.y + GOAL.mouth / 2 - 8,
        Math.max(CENTRE.y - GOAL.mouth / 2 + 8, crossY),
      );
      return { mx: keeperX - player.x, my: y - player.y, action: null, rush: true };
    }
    // Rush out only when the ball is loose or theirs and close enough to
    // reach first; otherwise hold the line and cover the angle.
    const closing = ball.vx * -attack > 60;
    const nearGoal = Math.abs(ball.x - myGoal) < 320;
    if ((loose || !weHaveIt) && nearGoal && closing && distToBall(player, state) < 170) {
      const tx = ball.x + ball.vx * 0.22;
      const ty = ball.y + ball.vy * 0.22;
      return { mx: tx - player.x, my: ty - player.y, action: null };
    }
    const spot = keeperSpot(state, player);
    return { mx: spot.x - player.x, my: spot.y - player.y, action: null };
  }

  if (owner === player) {
    // Dribble at the goal; shoot from range, pass when crowded.
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const dist = Math.hypot(dx, dy);
    let pressured = false;
    for (const foe of state.players) {
      if (foe.team !== player.team && Math.hypot(foe.x - player.x, foe.y - player.y) < 64) pressured = true;
    }
    if (dist < KICK.shootRange && (chance(state.random, 0.012) || dist < 150)) {
      return { mx: dx, my: dy, action: 'shoot' };
    }
    if (pressured && chance(state.random, 0.05)) return { mx: dx, my: dy, action: 'pass' };
    // Steer around the nearest defender rather than running straight into them.
    let steerX = dx;
    let steerY = dy;
    for (const foe of state.players) {
      if (foe.team === player.team) continue;
      const fdx = foe.x - player.x;
      const fdy = foe.y - player.y;
      const fd = Math.hypot(fdx, fdy);
      if (fd < 90 && fd > 1) {
        steerX += (-fdy / fd) * 70;
        steerY += (fdx / fd) * 70;
      }
    }
    return { mx: steerX, my: steerY, action: null };
  }

  if (weHaveIt || loose) {
    // Chase the ball if we are the closest outfield player to it.
    let closest = null;
    let closestDist = Infinity;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate.role === 'keeper') continue;
      const d = distToBall(mate, state);
      if (d < closestDist) {
        closestDist = d;
        closest = mate;
      }
    }
    if (closest === player) {
      const tx = ball.x + ball.vx * 0.25;
      const ty = ball.y + ball.vy * 0.25;
      return { mx: tx - player.x, my: ty - player.y, action: null };
    }
    const spot = supportSpot(state, player);
    return { mx: spot.x - player.x, my: spot.y - player.y, action: null };
  }

  // They have it: the closest presses, the next drops goal-side, the rest hold shape.
  let closest = null;
  let closestDist = Infinity;
  let second = null;
  let secondDist = Infinity;
  for (const mate of state.players) {
    if (mate.team !== player.team || mate.role === 'keeper') continue;
    const d = distToBall(mate, state);
    if (d < closestDist) {
      second = closest;
      secondDist = closestDist;
      closestDist = d;
      closest = mate;
    } else if (d < secondDist) {
      secondDist = d;
      second = mate;
    }
  }
  if (closest === player) {
    const tx = ball.x + ball.vx * 0.25;
    const ty = ball.y + ball.vy * 0.25;
    return { mx: tx - player.x, my: ty - player.y, action: null };
  }
  if (second === player) {
    const gx = ownGoalLine(player.team);
    const mx = ball.x + (gx - ball.x) * 0.45 - player.x;
    const my = ball.y + (CENTRE.y - ball.y) * 0.3 - player.y;
    return { mx, my, action: null };
  }
  const spot = supportSpot(state, player);
  return { mx: spot.x - player.x, my: spot.y - player.y, action: null };
}

/** The home player the human drives: nearest outfield Lantern to the ball. */
export function pickControlled(state) {
  let best = null;
  let bestDist = Infinity;
  for (const player of state.players) {
    if (player.team !== 0 || player.role === 'keeper') continue;
    const d = distToBall(player, state);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (!best) return;
  const current = state.players[state.controlled];
  if (current && current.team === 0 && current.role !== 'keeper') {
    // Hysteresis: only switch when the new nearest is clearly closer, so
    // control never flickers between two players mid-run.
    if (bestDist > distToBall(current, state) - 70) return;
  }
  state.controlled = best.index;
}

/** Advance the world one fixed step. `human` drives the controlled player. */
export function stepWorld(state, human) {
  let events = EVENT_NONE;
  state.phaseTime += STEP;

  if (state.phase === 'kickoff' && state.phaseTime >= KICKOFF_HOLD_SECONDS) {
    state.phase = 'play';
    state.phaseTime = 0;
    events |= EVENT_KICKOFF;
  } else if (state.phase === 'goal' && state.phaseTime >= GOAL_HOLD_SECONDS) {
    resetKickoff(state, 1 - state.lastGoal.team);
    events |= EVENT_KICKOFF;
  } else if (state.phase === 'fulltime') {
    stepParticles(state, STEP);
    return events;
  }

  if (state.phase !== 'play') {
    stepParticles(state, STEP);
    return events;
  }

  state.time += STEP;
  if (state.time >= MATCH_SECONDS) {
    state.time = MATCH_SECONDS;
    state.phase = 'fulltime';
    state.phaseTime = 0;
    return events | EVENT_FULLTIME;
  }

  for (const player of state.players) {
    if (player.stealCooldown > 0) player.stealCooldown -= STEP;
  }

  // The human drives the controlled Lantern; everyone else thinks.
  for (const player of state.players) {
    const isControlled = player.team === 0 && player.index === state.controlled && player.role !== 'keeper';
    if (isControlled) {
      const speed = PLAYER.runSpeed * (human.sprint ? PLAYER.sprintMultiplier : 1);
      movePlayer(state, player, human.mx, human.my, speed, STEP);
    } else {
      const decision = aiThink(state, player);
      if (decision.action === 'shoot') events |= shoot(state, player);
      else if (decision.action === 'pass') events |= pass(state, player);
      else if (decision.action === 'kick') events |= EVENT_KICK;
      const speed = decision.rush ? PLAYER.keeperSpeed * 1.35 : PLAYER.aiSpeed;
      movePlayer(state, player, decision.mx, decision.my, speed, STEP);
    }
  }

  events |= stepBall(state, STEP);
  if (state.phase !== 'play') return events;
  stepTrap(state);
  events |= stepTackles(state, STEP);
  stepParticles(state, STEP);
  return events;
}

/** Drive the home team with the AI too — for screenshot scenes and self-tests. */
export function autopilotHome(state) {
  const player = state.players[state.controlled];
  if (!player || player.role === 'keeper') return { mx: 0, my: 0, sprint: false };
  const decision = aiThink(state, player);
  if (decision.action === 'shoot') shoot(state, player);
  else if (decision.action === 'pass') pass(state, player);
  return { mx: decision.mx, my: decision.my, sprint: false };
}
