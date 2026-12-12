// Lantern Depths — game orchestration: screens, the frame loop, tweened
// movement with input buffering, click-to-pathfind auto-walking, sentry
// timing, particles and confetti, campaign progress, and the daily /
// endless modes. Rules live in world.js, pixels in render.js, sound in
// audio.js; this file wires them together and owns time.

import { createAudio } from './audio.js';
import { DIR_BY_NAME, LEVELS, VIEW } from './config.js';
import { bindInput } from './input.js';
import { cellKey, findRouteAStar, isWall } from './maze-gen.js';
import { dailySeedFor, hashStringToSeed } from './random.js';
import {
  cellFromPoint, drawFinishScreen, drawHelpScreen, drawPlayScreen, drawTitleScreen,
} from './render.js';
import { stageShotScene } from './shots.js';
import {
  applyArrival, applySentryCatch, canPlayerStep, computeFinish, createRun,
  setMessage, stepOptions, stepRefusalReason, stepSentries,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const STEP_MS = 112;
const SENTRY_MS = 430;

const meta = {
  hoverId: null,
  muted: false,
  selectedLevel: 0,
  endlessDepth: 1,
  helpWorld: 0,
  progress: loadProgress(),
  titleState: createRun(2, {}),
};
let screen = 'title';
let helpReturn = 'title';
let state = meta.titleState;
let buttons = [];
let bufferedDirection = null;
let bufferedAt = 0;
let sentryWarned = false;

function loadProgress() {
  try {
    const raw = window.localStorage.getItem('lantern-depths-progress');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        unlocked: Math.min(LEVELS.length - 1, parsed.unlocked || 0),
        stars: parsed.stars || {},
        bestScore: parsed.bestScore || 0,
      };
    }
  } catch { /* storage unavailable: play without persistence */ }
  return { unlocked: 0, stars: {}, bestScore: 0 };
}

function saveProgress() {
  try {
    window.localStorage.setItem('lantern-depths-progress', JSON.stringify(meta.progress));
  } catch { /* storage unavailable */ }
}

function startRun(levelIndex, options = {}) {
  state = createRun(levelIndex, options);
  screen = 'play';
  bufferedDirection = null;
  sentryWarned = false;
  meta.helpWorld = LEVELS[levelIndex].world;
  audio.unlock();
  audio.click();
}

function startCampaign(levelIndex) {
  meta.selectedLevel = levelIndex;
  startRun(levelIndex, { mode: 'campaign' });
}

function startDaily() {
  const seed = dailySeedFor(new Date());
  const levelIndex = 3 + (seed % 7);
  startRun(levelIndex, { mode: 'daily', seed });
  setMessage(state, '☀ Daily seed maze — same maze for everyone today', 4200);
}

function startEndless(depth = 1, carryScore = 0) {
  meta.endlessDepth = depth;
  const levelIndex = Math.min(LEVELS.length - 1, 4 + depth);
  const seed = hashStringToSeed(`lantern-endless-${depth}-${carryScore}`);
  startRun(levelIndex, { mode: 'endless', seed, sizeBoost: Math.min(4, Math.floor(depth / 2)), carryScore });
  setMessage(state, `∞ Endless depth ${depth} — deeper, darker, more wisps`, 4200);
}

function spawnParticles(cellX, cellY, color, count, speed = 2.4, size = 3.4) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.4 + Math.random()) * speed;
    state.particles.push({
      x: cellX, y: cellY,
      vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - 0.7,
      life: 520 + Math.random() * 420, maxLife: 940,
      color, size: size * (0.55 + Math.random() * 0.8),
    });
  }
}

function burstConfetti() {
  const colors = ['#ffd76a', '#7df2ff', '#ff7d9c', '#9dffd9', '#c9a7ff'];
  for (let i = 0; i < 150; i++) {
    state.confetti.push({
      x: Math.random() * VIEW.width, y: -20 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 60, vy: 130 + Math.random() * 170,
      size: 7 + Math.random() * 8, spin: Math.random() * Math.PI,
      spinSpeed: (Math.random() - 0.5) * 7,
      color: colors[i % colors.length],
    });
  }
}

function handleEvents(events) {
  for (const event of events) {
    const p = state.player;
    if (event.kind === 'key') { audio.key(); spawnParticles(p.x, p.y, '#ffd76a', 16); }
    else if (event.kind === 'gem') { audio.gem(); spawnParticles(p.x, p.y, '#7df2ff', 20); }
    else if (event.kind === 'oil') { audio.oil(); spawnParticles(p.x, p.y, '#ffb347', 18); }
    else if (event.kind === 'compass') { audio.compass(); spawnParticles(p.x, p.y, '#9dffd9', 18); }
    else if (event.kind === 'heart') { audio.heart(); spawnParticles(p.x, p.y, '#ff7d9c', 18); }
    else if (event.kind === 'unlock') { audio.unlock(); spawnParticles(p.x, p.y, '#ffd76a', 24); }
    else if (event.kind === 'crumble') { audio.crumble(); spawnParticles(event.x, event.y, '#c9b8a3', 16, 1.6); }
    else if (event.kind === 'teleport') {
      audio.teleport();
      spawnParticles(event.from.x, event.from.y, '#c9a7ff', 22);
      spawnParticles(p.x, p.y, '#c9a7ff', 22);
    } else if (event.kind === 'echo') audio.echo();
    else if (event.kind === 'hurt') {
      if (event.cause === 'trap') { audio.trap(); spawnParticles(p.x, p.y, '#ff7a3c', 26, 3.2); }
      else { audio.hurt(); spawnParticles(p.x, p.y, '#ff6b6b', 22, 3); }
    } else if (event.kind === 'exit') finishRun();
    else if (event.kind === 'gameover') {
      screen = 'over';
      state.finished = computeFinish(state);
      audio.gameOver();
    }
  }
}

function finishRun() {
  state.finished = computeFinish(state);
  state.score += state.finished.exitBonus;
  state.finished.rankTitle = computeFinish(state).rankTitle;
  burstConfetti();
  audio.fanfare();
  if (state.mode === 'campaign') {
    const previous = meta.progress.stars[state.levelIndex] || 0;
    meta.progress.stars[state.levelIndex] = Math.max(previous, state.finished.stars);
    meta.progress.unlocked = Math.max(meta.progress.unlocked, Math.min(LEVELS.length - 1, state.levelIndex + 1));
    meta.progress.bestScore = Math.max(meta.progress.bestScore, state.score);
    saveProgress();
    screen = state.levelIndex >= LEVELS.length - 1 ? 'victory' : 'complete';
  } else {
    meta.progress.bestScore = Math.max(meta.progress.bestScore, state.score);
    saveProgress();
    screen = 'complete';
  }
}

function attemptStep(dirName) {
  const dir = DIR_BY_NAME[dirName];
  const p = state.player;
  p.face = dirName;
  if (!canPlayerStep(state, dir)) {
    p.squash = 1;
    audio.bump();
    spawnParticles(p.x + dir.dx * 0.45, p.y + dir.dy * 0.45, '#d8c9a3', 7, 1.2, 2.4);
    const reason = stepRefusalReason(state, dir);
    if (reason) setMessage(state, reason, 2800);
    state.autoPath = [];
    state.pathTrail = [];
    state.autoTarget = null;
    return false;
  }
  p.moving = {
    fromX: p.x, fromY: p.y, toX: p.x + dir.dx, toY: p.y + dir.dy, t: 0,
  };
  return true;
}

function arriveAtCell() {
  const p = state.player;
  const leftCell = { x: p.moving.fromX, y: p.moving.fromY };
  p.x = p.moving.toX;
  p.y = p.moving.toY;
  p.px = p.x;
  p.py = p.y;
  p.moving = null;
  state.steps += 1;
  audio.step();
  spawnParticles(p.x, p.y + 0.32, 'rgba(216,201,163,0.9)', 3, 0.7, 2);
  handleEvents(applyArrival(state, leftCell));
}

function queueDirection(dirName) {
  if (screen !== 'play' || state.paused || state.showBigMap) return;
  audio.unlock();
  state.autoPath = [];
  state.pathTrail = [];
  state.autoTarget = null;
  if (state.player.moving) {
    bufferedDirection = dirName;
    bufferedAt = performance.now();
  } else {
    attemptStep(dirName);
  }
}

function routeToCell(cell) {
  if (isWall(state.maze, cell.x, cell.y)) return;
  if (state.autoTarget && state.autoTarget.x === cell.x && state.autoTarget.y === cell.y) {
    state.autoPath = []; state.pathTrail = []; state.autoTarget = null;
    setMessage(state, 'Path cancelled', 1600);
    return;
  }
  const route = findRouteAStar(state.maze, state.player, cell, stepOptions(state));
  if (!route || route.length < 2) {
    setMessage(state, state.keys === 0 ? 'No route there yet — a brass key may open the way 🔑' : 'No route there', 3000);
    audio.bump();
    return;
  }
  state.autoPath = route.slice(1);
  state.pathTrail = route;
  state.autoTarget = cell;
  setMessage(state, `Pathfinding ${route.length - 1} steps — click again to cancel`, 2400);
  audio.click();
}

function directionToward(from, to) {
  if (to.x > from.x) return 'right';
  if (to.x < from.x) return 'left';
  if (to.y > from.y) return 'down';
  return 'up';
}

function updatePlay(dtMs) {
  if (state.paused || state.showBigMap) return;
  state.timeMs += dtMs;
  if (state.messageMs > 0) state.messageMs -= dtMs;
  if (state.compassMs > 0) state.compassMs -= dtMs;
  if (state.shakeMs > 0) state.shakeMs -= dtMs;
  const p = state.player;
  if (p.invulnerableMs > 0) p.invulnerableMs -= dtMs;
  if (p.squash > 0) p.squash = Math.max(0, p.squash - dtMs / 190);

  if (p.moving) {
    p.moving.t += dtMs / STEP_MS;
    const t = Math.min(1, p.moving.t);
    const eased = t * t * (3 - 2 * t);
    p.px = p.moving.fromX + (p.moving.toX - p.moving.fromX) * eased;
    p.py = p.moving.fromY + (p.moving.toY - p.moving.fromY) * eased - Math.sin(t * Math.PI) * 0.07;
    if (t >= 1) arriveAtCell();
  }
  if (screen === 'play' && !p.moving) {
    if (bufferedDirection && performance.now() - bufferedAt < 320) {
      const dir = bufferedDirection;
      bufferedDirection = null;
      attemptStep(dir);
    } else if (state.autoPath.length > 0) {
      const next = state.autoPath[0];
      if (Math.abs(next.x - p.x) + Math.abs(next.y - p.y) !== 1) {
        state.autoPath = []; state.pathTrail = []; state.autoTarget = null;
      } else if (attemptStep(directionToward(p, next))) {
        state.autoPath.shift();
        state.pathTrail = [{ x: p.x, y: p.y }, ...state.autoPath];
        if (state.autoPath.length === 0) { state.pathTrail = []; state.autoTarget = null; }
      }
    } else {
      const held = input.heldDirection();
      if (held) attemptStep(held);
    }
  }

  state.sentryClockMs += dtMs;
  while (state.sentryClockMs >= SENTRY_MS && screen === 'play') {
    state.sentryClockMs -= SENTRY_MS;
    const caught = stepSentries(state);
    const anyAlert = state.sentries.some((s) => s.alert);
    if (anyAlert && !sentryWarned) { audio.sentryWarn(); sentryWarned = true; }
    if (!anyAlert) sentryWarned = false;
    if (caught && p.invulnerableMs <= 0) handleEvents(applySentryCatch(state));
  }
  for (const sentry of state.sentries) {
    const blend = Math.min(1, dtMs / 190);
    sentry.px += (sentry.x - sentry.px) * blend;
    sentry.py += (sentry.y - sentry.py) * blend;
  }
  updateParticles(dtMs);
}

function updateParticles(dtMs) {
  const dt = dtMs / 1000;
  state.particles = state.particles.filter((particle) => {
    particle.life -= dtMs;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 2.6 * dt;
    return particle.life > 0;
  });
  state.confetti = state.confetti.filter((piece) => {
    piece.x += (piece.vx || 0) * dt;
    piece.y += (piece.vy || 0) * dt;
    piece.spin += (piece.spinSpeed || 0) * dt;
    return piece.y < VIEW.height + 40;
  });
}

function activateButton(id) {
  audio.unlock();
  audio.click();
  if (id === 'campaign') startCampaign(meta.selectedLevel);
  else if (id === 'daily') startDaily();
  else if (id === 'endless') startEndless(1, 0);
  else if (id === 'help') { helpReturn = screen; screen = 'help'; }
  else if (id === 'help-back') screen = helpReturn;
  else if (id.startsWith('level-')) startCampaign(Number(id.slice(6)));
  else if (id === 'resume') state.paused = false;
  else if (id === 'restart' || id === 'retry' || id === 'replay') {
    startRun(state.levelIndex, { mode: state.mode, seed: state.seed, carryScore: 0 });
  } else if (id === 'next') {
    if (state.mode === 'endless') startEndless(meta.endlessDepth + 1, state.score);
    else if (state.mode === 'daily') startDaily();
    else startCampaign(Math.min(LEVELS.length - 1, state.levelIndex + 1));
  } else if (id === 'endless-next') startEndless(1, state.score);
  else if (id === 'title') { screen = 'title'; meta.titleState = createRun(2, {}); }
  else if (id.startsWith('pad-')) queueDirection(id.slice(4));
}

const input = bindInput(canvas, VIEW, {
  onDirection(dirName) {
    if (screen === 'title') {
      const delta = dirName === 'right' ? 1 : dirName === 'left' ? -1 : dirName === 'down' ? 3 : -3;
      meta.selectedLevel = Math.max(0, Math.min(meta.progress.unlocked, meta.selectedLevel + delta));
      return;
    }
    queueDirection(dirName);
  },
  onSwipeDirection() { /* onDirection already queued the step */ },
  onKey(code) {
    audio.unlock();
    if (code === 'KeyM') {
      meta.muted = audio.setMuted(!audio.isMuted());
      if (screen === 'play') setMessage(state, meta.muted ? '🔇 Sound off' : '🔊 Sound on', 1600);
    } else if (code === 'KeyH') {
      if (screen === 'help') screen = helpReturn;
      else { helpReturn = screen; screen = 'help'; }
    } else if (code === 'Escape') {
      if (screen === 'help') screen = helpReturn;
      else if (screen === 'play' && state.showBigMap) state.showBigMap = false;
      else if (screen === 'play') state.paused = !state.paused;
    } else if (code === 'Tab' && screen === 'play') {
      state.showBigMap = !state.showBigMap;
    } else if (code === 'KeyP' && screen === 'play') {
      state.paused = !state.paused;
    } else if (code === 'KeyR' && (screen === 'play' || screen === 'over')) {
      startRun(state.levelIndex, { mode: state.mode, seed: state.seed });
    } else if (code === 'Enter' || code === 'Space') {
      if (screen === 'title') startCampaign(meta.selectedLevel);
      else if (screen === 'complete' || screen === 'victory') activateButton(screen === 'victory' ? 'endless-next' : 'next');
      else if (screen === 'over') activateButton('retry');
      else if (screen === 'help') screen = helpReturn;
    }
  },
  onTap(x, y) {
    audio.unlock();
    const button = [...buttons].reverse().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (button) { activateButton(button.id); return; }
    if (screen === 'play' && state.showBigMap) { state.showBigMap = false; return; }
    if (screen !== 'play' || state.paused) return;
    const cell = cellFromPoint(state, x, y);
    if (cell) routeToCell(cell);
  },
});

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
  const y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
  const button = [...buttons].reverse().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  meta.hoverId = button ? button.id : null;
  canvas.style.cursor = button ? 'pointer' : 'default';
});

let lastFrame = performance.now();
function frame(now) {
  const dtMs = Math.min(50, now - lastFrame);
  lastFrame = now;
  buttons = [];
  if (screen === 'play') updatePlay(dtMs);
  else if (screen === 'complete' || screen === 'victory' || screen === 'over') updateParticles(dtMs);

  if (screen === 'title') drawTitleScreen(ctx, meta, buttons);
  else if (screen === 'help') drawHelpScreen(ctx, meta, buttons);
  else if (screen === 'play') drawPlayScreen(ctx, state, meta, buttons);
  else drawFinishScreen(ctx, state, meta, buttons, screen === 'over' ? 'over' : screen);
  requestAnimationFrame(frame);
}

// Deterministic screenshot staging (?shot=start|play|map|end&seed=N).
const staged = stageShotScene(window.location.search);
if (staged) {
  screen = staged.screen;
  state = staged.state;
  if (staged.progress) meta.progress = staged.progress;
  meta.selectedLevel = staged.selectedLevel;
  meta.titleState = staged.state;
}

// Small handle for automated smoke tests: read state, start a maze, step.
window.__lanternDepths = {
  getScreen: () => screen,
  getState: () => state,
  startCampaign,
  press: (dirName) => queueDirection(dirName),
  cellKey,
};

requestAnimationFrame(frame);
