// Lantern Cup — everything the eye sees, painted on one canvas. No images:
// the pitch, the players, the ball and the stands are all drawn in code,
// so the game loads nothing but its own files.

import { CENTRE, FONT, GOAL, HUD_HEIGHT, MATCH_MINUTES, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { clockText } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hashNoise(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || VIEW.width;
    const height = canvas.clientHeight || VIEW.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
  }

  function drawStands() {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, HUD_HEIGHT, VIEW.width, PITCH.y - HUD_HEIGHT);
    ctx.fillRect(0, PITCH.y + PITCH.height, VIEW.width, VIEW.height - (PITCH.y + PITCH.height));
    // The crowd: dots placed by a fixed hash, so the stands never shimmer.
    for (let i = 0; i < 900; i += 1) {
      const top = i < 450;
      const x = hashNoise(i * 3 + 1) * VIEW.width;
      const y = top
        ? HUD_HEIGHT + 4 + hashNoise(i * 3 + 2) * (PITCH.y - HUD_HEIGHT - 8)
        : PITCH.y + PITCH.height + 4 + hashNoise(i * 3 + 2) * (VIEW.height - PITCH.y - PITCH.height - 8);
      const shade = hashNoise(i * 3 + 3);
      ctx.fillStyle = shade < 0.5 ? PALETTE.standDot : shade < 0.75 ? '#3a4a75' : '#57648f';
      ctx.fillRect(x, y, 3, 3);
    }
    // Floodlight glow over the pitch corners.
    const glow = ctx.createRadialGradient(120, 130, 10, 120, 130, 420);
    glow.addColorStop(0, 'rgba(255,244,200,0.10)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawPitch() {
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(CENTRE.x, PITCH.y);
    ctx.lineTo(CENTRE.x, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, goal areas, spots and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(x0, CENTRE.y - 168, 178 * dir, 336);
      ctx.strokeRect(x0, CENTRE.y - 100, 84 * dir, 200);
      ctx.beginPath();
      ctx.arc(x0 + 128 * dir, CENTRE.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + 178 * dir, CENTRE.y, 62, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
      [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoal(side) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? -1 : 1;
    const top = CENTRE.y - GOAL.mouth / 2;
    const bottom = CENTRE.y + GOAL.mouth / 2;
    // Net: a pale grid fading into the dark behind the line.
    ctx.fillStyle = 'rgba(10,16,32,0.55)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), top, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= GOAL.depth; gx += 10) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * gx, top);
      ctx.lineTo(x0 + dir * gx, bottom);
      ctx.stroke();
    }
    for (let gy = top; gy <= bottom; gy += 10) {
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x0 + dir * GOAL.depth, gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = PALETTE.post;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, top);
    ctx.lineTo(x0 + dir * GOAL.depth, top);
    ctx.lineTo(x0 + dir * GOAL.depth, bottom);
    ctx.lineTo(x0, bottom);
    ctx.stroke();
    ctx.fillStyle = PALETTE.post;
    ctx.beginPath();
    ctx.arc(x0, top, 5, 0, Math.PI * 2);
    ctx.arc(x0, bottom, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(player, controlled) {
    // Shadow, then the shirt, the number and the direction tick.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(player.x + 3, player.y + PLAYER.radius - 2, PLAYER.radius, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER.radius - 16);
      ctx.lineTo(player.x - 7, player.y - PLAYER.radius - 26);
      ctx.lineTo(player.x + 7, player.y - PLAYER.radius - 26);
      ctx.closePath();
      ctx.fill();
    }
    const team = TEAMS[player.team];
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(player.x + Math.cos(player.face) * (PLAYER.radius - 2), player.y + Math.sin(player.face) * (PLAYER.radius - 2));
    ctx.lineTo(player.x + Math.cos(player.face) * (PLAYER.radius + 8), player.y + Math.sin(player.face) * (PLAYER.radius + 8));
    ctx.stroke();
  }

  function drawBall(ball) {
    for (let i = 0; i < ball.trail.length; i += 1) {
      const point = ball.trail[i];
      const alpha = (i / ball.trail.length) * 0.16;
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 9 * (0.4 + (0.6 * i) / ball.trail.length), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 7, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c2438';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - 2, 2.4, 0, Math.PI * 2);
    ctx.arc(ball.x + 3.5, ball.y + 2.5, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x + 1, ball.y - 4.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(particles) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const panelW = 780;
    const panelX = (VIEW.width - panelW) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, panelX, 8, panelW, 50, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, panelX, 8, panelW, 50, 12);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Title on the left.
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('LANTERN CUP', panelX + 18, 25);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText('FIVE-A-SIDE · NIGHT MATCH', panelX + 18, 43);
    // Team chips, score, clock.
    const cy = 33;
    drawTeamChip(TEAMS[0], panelX + 218, cy);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, panelX + 390, cy + 1);
    drawTeamChip(TEAMS[1], panelX + 562, cy);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(clockText(state.time), panelX + panelW - 18, cy + 1);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `10px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(state.phase === 'fulltime' ? 'FULL TIME' : gameMinuteLabel(state.time), panelX + panelW - 18, cy - 16);
  }

  function gameMinuteLabel(time) {
    const minutes = Math.floor((time / MATCH_SECONDS) * MATCH_MINUTES);
    return minutes < 45 ? '1ST HALF' : '2ND HALF';
  }

  function drawTeamChip(team, x, y) {
    ctx.fillStyle = team.colour;
    roundRect(ctx, x - 34, y - 15, 68, 30, 8);
    ctx.fill();
    ctx.fillStyle = team.trim;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(team.short, x, y + 1);
  }

  function drawHints() {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD / arrows — move    SPACE — shoot    X — pass    Click pitch — pass there    SHIFT — sprint    P — pause    M — mute', VIEW.width / 2, VIEW.height - 14);
  }

  function drawKickoffBanner(state, screen) {
    if (state.phase !== 'kickoff' || screen !== SCREEN_PLAY) return;
    ctx.fillStyle = PALETTE.banner;
    roundRect(ctx, CENTRE.x - 130, CENTRE.y - 120, 260, 56, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KICK-OFF', CENTRE.x, CENTRE.y - 92);
  }

  function drawGoalBanner(state) {
    if (state.phase !== 'goal' || !state.lastGoal) return;
    const goal = state.lastGoal;
    ctx.fillStyle = PALETTE.banner;
    roundRect(ctx, CENTRE.x - 260, CENTRE.y - 150, 520, 120, 16);
    ctx.fill();
    ctx.strokeStyle = TEAMS[goal.team].colour;
    ctx.lineWidth = 3;
    roundRect(ctx, CENTRE.x - 260, CENTRE.y - 150, 520, 120, 16);
    ctx.stroke();
    ctx.fillStyle = TEAMS[goal.team].colour;
    ctx.font = `bold 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', CENTRE.x, CENTRE.y - 112);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(`${goal.scorer}  ·  ${goal.minute}'`, CENTRE.x, CENTRE.y - 66);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(`${TEAMS[0].short} ${state.score[0]}  –  ${state.score[1]} ${TEAMS[1].short}`, CENTRE.x, CENTRE.y - 38);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6,9,18,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('★  UNDER THE LIGHTS  ★', VIEW.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 96px ${FONT}`;
    ctx.fillText('LANTERN CUP', VIEW.width / 2, 252);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `22px ${FONT}`;
    ctx.fillText('Five-a-side soccer — first to the final whistle wins the night.', VIEW.width / 2, 312);
    // The teams.
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = TEAMS[0].colour;
    ctx.fillText('LANTERNS', VIEW.width / 2 - 190, 372);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('vs', VIEW.width / 2, 372);
    ctx.fillStyle = TEAMS[1].colour;
    ctx.fillText('EMBERS', VIEW.width / 2 + 190, 372);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    ctx.fillText('You play the Lanterns in gold. Nearest player to the ball is yours — the white ring marks them.', VIEW.width / 2, 420);
    ctx.fillText('WASD / arrows move · SPACE shoot · X pass · click the pitch to pass there · SHIFT sprint · P pause', VIEW.width / 2, 452);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 522);
    if (best) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      ctx.fillText(best, VIEW.width / 2, 566);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,9,18,0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 56px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 20);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('Press P or ENTER to resume', VIEW.width / 2, VIEW.height / 2 + 30);
  }

  function drawFullTime(state, best) {
    ctx.fillStyle = 'rgba(6,9,18,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const home = state.score[0];
    const away = state.score[1];
    const verdict = home > away ? 'THE LANTERNS TAKE THE CUP!' : away > home ? 'THE EMBERS TAKE THE CUP!' : 'HONOURS EVEN UNDER THE LIGHTS';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('FULL TIME', VIEW.width / 2, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 76px ${FONT}`;
    ctx.fillText(`${home}  –  ${away}`, VIEW.width / 2, 226);
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillStyle = home === away ? PALETTE.text : TEAMS[home > away ? 0 : 1].colour;
    ctx.fillText(verdict, VIEW.width / 2, 292);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    if (state.goals.length === 0) {
      ctx.fillText('No goals — a goalless night, settled by the crowd’s applause.', VIEW.width / 2, 348);
    } else {
      ctx.fillText('Goals', VIEW.width / 2, 344);
      state.goals.forEach((goal, i) => {
        ctx.fillStyle = TEAMS[goal.team].colour;
        ctx.font = `18px ${FONT}`;
        ctx.fillText(`${goal.minute}'  ${goal.scorer}  (${TEAMS[goal.team].short})`, VIEW.width / 2, 376 + i * 28);
      });
    }
    if (best) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      ctx.fillText(best, VIEW.width / 2, 376 + state.goals.length * 28 + 18);
    }
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText('Press ENTER to play again', VIEW.width / 2, 376 + state.goals.length * 28 + 62);
    }
  }

  return {
    resize,
    draw(state, screen, best) {
      resize();
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawStands();
      drawPitch();
      drawGoal(0);
      drawGoal(1);
      for (const player of state.players) {
        const controlled = screen === SCREEN_PLAY && player.team === 0 && player.index === state.controlled && player.role !== 'keeper';
        drawPlayer(player, controlled);
      }
      drawBall(state.ball);
      drawParticles(state.particles);
      drawScoreboard(state);
      drawHints();
      drawKickoffBanner(state, screen);
      drawGoalBanner(state);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawFullTime(state, best);
    },
  };
}
