// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by the same AI that plays the away team (and the home team too, while a
// scene is staged), so the frame is what a real match looks like and the
// same seed always gives the same frame.

import { CENTRE, GOAL, PITCH, STEP } from './config.js';
import { autopilotHome, createWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 55;
const GOAL_LIMIT_SECONDS = 150;
// A full match is 180 s of play plus a kick-off hold and a goal hold after
// every goal, so the end scene allows generous room past 180.
const END_LIMIT_SECONDS = 260;
const GOAL_CELEBRATION_SECONDS = 0.7;

/** Step the world with both teams on autopilot. */
function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const human = autopilotHome(world);
    const events = stepWorld(world, human);
    if (world.phase === 'fulltime') return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    simulate(world, END_LIMIT_SECONDS);
    return { screen: SCREEN_OVER };
  }
  // Goal: play until a real goal happens, then hold the celebration frame —
  // stop the moment the ball crosses the line, while the banner is up and
  // the confetti is still in the air.
  const before = world.goals.length;
  let scored = false;
  for (let index = 0; index < Math.floor(GOAL_LIMIT_SECONDS / STEP); index += 1) {
    const human = autopilotHome(world);
    stepWorld(world, human);
    if (world.goals.length > before) {
      scored = true;
      break;
    }
  }
  if (!scored) {
    // No goal fell in the time allowed: stage one by hand — put the loose
    // ball in front of the Embers' goal and let the real rules score it.
    const ball = world.ball;
    if (ball.owner) {
      ball.owner.hasBall = false;
      ball.owner = null;
    }
    ball.x = PITCH.x + PITCH.width - 170;
    ball.y = CENTRE.y + 12;
    ball.vx = 720;
    ball.vy = -30;
    world.phase = 'play';
    world.phaseTime = 0;
    for (let index = 0; index < Math.floor(2 / STEP); index += 1) {
      const human = autopilotHome(world);
      stepWorld(world, human);
      if (world.phase === 'goal') break;
    }
  }
  if (world.phase === 'goal') {
    for (let index = 0; index < Math.floor(GOAL_CELEBRATION_SECONDS / STEP); index += 1) {
      stepWorld(world, { mx: 0, my: 0, sprint: false });
    }
  }
  return { screen: SCREEN_PLAY };
}
