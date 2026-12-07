// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_BOUNCE, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_KICKOFF, EVENT_TACKLE, autopilotHome, clockText, pass, passToPoint, pickControlled, shoot, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_SWITCH, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function bestLine() {
  const best = readBest();
  return best ? `Best result: ${best}` : '';
}

function resultLine() {
  const home = world.score[0];
  const away = world.score[1];
  const outcome = home > away ? 'Lanterns win' : away > home ? 'Embers win' : 'Draw';
  return `${outcome} ${home}-${away}`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, bestLine());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    // A fresh match on a fresh seed, so a rematch never replays the last one.
    world = createWorld(createRandom(seed + Math.floor(Math.random() * 100000)));
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.startCheer();
    audio.whistle(1);
    announce('Playing. Lanterns kick off.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.stopCheer();
    audio.whistle(3);
    saveBest(resultLine());
    announce(`Full time. ${resultLine()}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      audio.goalCheer();
      const goal = world.lastGoal;
      announce(`Goal! ${goal.scorer} scores for ${goal.team === 0 ? 'the Lanterns' : 'the Embers'}. ${world.score[0]} ${world.score[1]}.`);
    }
    if (events & EVENT_FULLTIME) endGame();
    if (events & EVENT_KICK) audio.kick(1);
    if (events & EVENT_TACKLE) audio.tackle();
    if (events & EVENT_BOUNCE) audio.bounce();
    if (events & EVENT_KICKOFF) audio.whistle(1);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const controlled = world.players[world.controlled];
    const ball = world.ball;
    if (actions & ACTION_SWITCH) {
      pickControlled(world);
      return;
    }
    if (ball.owner === controlled) {
      if (actions & ACTION_SHOOT) handleEvents(shoot(world, controlled));
      else if (actions & ACTION_PASS) handleEvents(pass(world, controlled));
    }
    const click = input.takeClick();
    if (click && ball.owner === controlled) {
      handleEvents(passToPoint(world, controlled, click.x, click.y));
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    pickControlled(world);
    const move = input.direction();
    const events = stepWorld(world, { mx: move.mx, my: move.my, sprint: input.sprint });
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, bestLine());
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern Cup. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// A handle for play-testing: the score, the clock and the phase, live.
window.__game = {
  get state() {
    return world;
  },
  get score() {
    return [...world.score];
  },
  get clock() {
    return clockText(world.time);
  },
  get phase() {
    return world.phase;
  },
};
