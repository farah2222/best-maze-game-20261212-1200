// Lantern Depths — run state and rules. This module owns what a run *is*
// (player, hearts, keys, explored map, sentries, score) and what happens
// when the keeper steps somewhere; main.js owns time and input, render.js
// owns pixels. Events are returned as small objects so the caller can play
// the matching sound and particles without the rules knowing about either.

import { LEVELS, rankTitleForScore } from './config.js';
import { canStep, cellKey, featureAt, findPath, generateMaze, openNeighbours } from './maze-gen.js';
import { makeRng, pickRandom } from './random.js';

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createRun(levelIndex, options = {}) {
  const maze = generateMaze(levelIndex, options.seed ?? null, options.sizeBoost ?? 0);
  const state = {
    screen: 'play',
    mode: options.mode || 'campaign',
    levelIndex,
    seed: maze.seed,
    maze,
    player: {
      x: maze.start.x, y: maze.start.y, px: maze.start.x, py: maze.start.y,
      face: 'right', squash: 0, invulnerableMs: 0, moving: null,
    },
    hearts: 4, maxHearts: 5, keys: 0, gems: 0,
    steps: 0, timeMs: 0, penaltySeconds: 0, score: options.carryScore || 0,
    explored: new Set(), breadcrumbs: [cellKey(maze.start.x, maze.start.y)],
    collapsed: new Set(), openedGates: new Set(), collected: new Set(), disarmed: new Set(),
    visitedDeadEnds: new Set(),
    lightRadius: 3.4, compassMs: 0, teleportGuard: null,
    message: 'Find the glowing exit gate!', messageMs: 4200,
    sentries: maze.sentrySpawns.map((spawn) => ({
      x: spawn.x, y: spawn.y, px: spawn.x, py: spawn.y,
      spawn: { ...spawn }, alert: false, phase: (spawn.x * 7 + spawn.y * 13) % 10,
    })),
    sentryClockMs: 0,
    particles: [], confetti: [], shakeMs: 0,
    pathTrail: [], autoPath: [], autoTarget: null,
    paused: false, showBigMap: false, finished: null,
    rng: makeRng(maze.seed ^ 0x9e3779b9),
  };
  markExplored(state, maze.start.x, maze.start.y);
  return state;
}

/** Fog-of-war: cells near the lantern become explored and stay on the map. */
export function markExplored(state, cx, cy) {
  const radius = Math.ceil(state.lightRadius);
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= state.maze.w || y >= state.maze.h) continue;
      if (Math.hypot(x - cx, y - cy) <= state.lightRadius + 0.4) state.explored.add(cellKey(x, y));
    }
  }
}

export function setMessage(state, text, ms = 3200) {
  state.message = text;
  state.messageMs = ms;
}

/** Step options shared by movement, click-routing and sentry pathing. */
export function stepOptions(state, forSentry = false) {
  return {
    blocked: state.collapsed,
    openedGates: state.openedGates,
    allowLockedGate: !forSentry && state.keys > 0,
  };
}

export function canPlayerStep(state, dir) {
  const p = state.player;
  return canStep(state.maze, p.x, p.y, p.x + dir.dx, p.y + dir.dy, dir, stepOptions(state));
}

/** Why a step was refused, for the bump message. Null when the step is fine. */
export function stepRefusalReason(state, dir) {
  const p = state.player;
  const tx = p.x + dir.dx;
  const ty = p.y + dir.dy;
  const target = featureAt(state.maze, tx, ty);
  if (target && target.type === 'gate' && !state.openedGates.has(cellKey(tx, ty)) && state.keys === 0) {
    return 'Locked! Find a brass key 🔑';
  }
  if (target && target.type === 'oneway' && target.dir !== dir.name) return 'Ivy one-way — follow the arrow ➤';
  const here = featureAt(state.maze, p.x, p.y);
  if (here && here.type === 'oneway' && here.dir !== dir.name) return 'Ivy holds you — leave along the arrow ➤';
  if (state.collapsed.has(cellKey(tx, ty))) return 'That floor has crumbled away ✕';
  return null;
}

function hurtPlayer(state, events, cause, penaltySeconds) {
  if (state.player.invulnerableMs > 0) return;
  state.hearts -= 1;
  state.penaltySeconds += penaltySeconds;
  state.player.invulnerableMs = 1600;
  state.shakeMs = 380;
  events.push({ kind: 'hurt', cause });
  setMessage(state, cause === 'trap'
    ? `Ember trap! −1 ♥ and +${penaltySeconds}s`
    : 'A sentry wisp caught you! −1 ♥', 3600);
}

/**
 * Apply everything that happens on arriving in the player's current cell.
 * `leftCell` is where the keeper just came from (crumbling floors collapse
 * behind them). Returns event objects for sound/particles/screens.
 */
export function applyArrival(state, leftCell) {
  const events = [];
  const p = state.player;
  const hereKey = cellKey(p.x, p.y);
  markExplored(state, p.x, p.y);
  if (state.breadcrumbs[state.breadcrumbs.length - 1] !== hereKey) state.breadcrumbs.push(hereKey);

  if (leftCell) {
    const leftFeature = featureAt(state.maze, leftCell.x, leftCell.y);
    if (leftFeature && leftFeature.type === 'crumble' && !state.collapsed.has(cellKey(leftCell.x, leftCell.y))) {
      state.collapsed.add(cellKey(leftCell.x, leftCell.y));
      events.push({ kind: 'crumble', x: leftCell.x, y: leftCell.y });
      setMessage(state, 'The floor crumbled behind you ✕', 2600);
    }
  }
  if (state.teleportGuard && state.teleportGuard !== hereKey) state.teleportGuard = null;

  const feature = featureAt(state.maze, p.x, p.y);
  if (feature && !state.collected.has(hereKey)) {
    if (feature.type === 'key') {
      state.collected.add(hereKey); state.keys += 1; state.score += 25;
      events.push({ kind: 'key' }); setMessage(state, 'Brass key 🔑 — a locked gate will open');
    } else if (feature.type === 'gem') {
      state.collected.add(hereKey); state.gems += 1; state.score += 100;
      events.push({ kind: 'gem' }); setMessage(state, `Secret gem ◆ +100 (${state.gems}/${state.maze.gemTotal})`);
    } else if (feature.type === 'oil') {
      state.collected.add(hereKey); state.lightRadius = Math.min(5.6, state.lightRadius + 0.9);
      markExplored(state, p.x, p.y);
      events.push({ kind: 'oil' }); setMessage(state, 'Lantern oil ✦ — your light widens');
    } else if (feature.type === 'compass') {
      state.collected.add(hereKey); state.compassMs = 12000;
      events.push({ kind: 'compass' }); setMessage(state, 'Compass relic ✜ — map revealed, exit bearing shown');
    } else if (feature.type === 'heart') {
      state.collected.add(hereKey); state.hearts = Math.min(state.maxHearts, state.hearts + 1);
      events.push({ kind: 'heart' }); setMessage(state, 'Heart ember ♥ — one heart restored');
    } else if (feature.type === 'gate' && !state.openedGates.has(hereKey)) {
      state.openedGates.add(hereKey); state.keys = Math.max(0, state.keys - 1); state.score += 50;
      events.push({ kind: 'unlock' }); setMessage(state, 'Gate unlocked with the brass key ▦');
    } else if (feature.type === 'trap' && !state.disarmed.has(hereKey)) {
      state.disarmed.add(hereKey);
      hurtPlayer(state, events, 'trap', 5);
    } else if (feature.type === 'rune' && state.teleportGuard !== hereKey) {
      events.push({ kind: 'teleport', from: { x: p.x, y: p.y } });
      p.x = feature.pair.x; p.y = feature.pair.y; p.px = p.x; p.py = p.y;
      state.teleportGuard = cellKey(p.x, p.y);
      markExplored(state, p.x, p.y);
      state.breadcrumbs.push(cellKey(p.x, p.y));
      setMessage(state, 'Teleport rune ◎ — the twin rune answers');
    }
  }

  // Dead-end echo: a quiet hint that this alcove held nothing (or was looted).
  const exits = openNeighbours(state.maze, p.x, p.y).length;
  if (exits === 1 && !(p.x === state.maze.start.x && p.y === state.maze.start.y)
      && !state.visitedDeadEnds.has(hereKey)) {
    state.visitedDeadEnds.add(hereKey);
    if (!feature || feature.type !== 'gem') {
      events.push({ kind: 'echo' });
      if (state.messageMs < 1200) setMessage(state, 'Dead end… your lantern echoes. Backtrack!', 2400);
    }
  }

  if (p.x === state.maze.exit.x && p.y === state.maze.exit.y) {
    events.push({ kind: 'exit' });
  }
  if (state.hearts <= 0) events.push({ kind: 'gameover' });
  return events;
}

/**
 * Advance sentry wisps one cell each. A wisp that can see the keeper
 * (within 8 cells, path exists) hunts along the shortest path; otherwise it
 * drifts. Returns true when a wisp lands on the keeper.
 */
export function stepSentries(state) {
  const p = state.player;
  let caught = false;
  for (const sentry of state.sentries) {
    const distance = Math.abs(sentry.x - p.x) + Math.abs(sentry.y - p.y);
    sentry.alert = distance <= 8;
    let next = null;
    if (sentry.alert) {
      const path = findPath(state.maze, sentry, p, stepOptions(state, true));
      if (path && path.length > 1) next = path[1];
    }
    if (!next) {
      const options = openNeighbours(state.maze, sentry.x, sentry.y)
        .filter((c) => !state.collapsed.has(cellKey(c.x, c.y)));
      if (options.length > 0) next = pickRandom(state.rng, options);
    }
    if (next) { sentry.x = next.x; sentry.y = next.y; }
    if (sentry.x === p.x && sentry.y === p.y) caught = true;
  }
  return caught;
}

/** A catch costs a heart and knocks the keeper back toward the entrance. */
export function applySentryCatch(state) {
  const events = [];
  hurtPlayer(state, events, 'sentry', 0);
  const p = state.player;
  const pathHome = findPath(state.maze, p, state.maze.start, { ...stepOptions(state), allowLockedGate: true });
  if (pathHome && pathHome.length > 3) {
    const knocked = pathHome[Math.min(3, pathHome.length - 1)];
    p.x = knocked.x; p.y = knocked.y; p.px = p.x; p.py = p.y;
    markExplored(state, p.x, p.y);
  }
  for (const sentry of state.sentries) {
    sentry.x = sentry.spawn.x; sentry.y = sentry.spawn.y;
    sentry.px = sentry.x; sentry.py = sentry.y; sentry.alert = false;
  }
  state.autoPath = []; state.pathTrail = []; state.autoTarget = null;
  if (state.hearts <= 0) events.push({ kind: 'gameover' });
  return events;
}

export function elapsedSeconds(state) {
  return state.timeMs / 1000 + state.penaltySeconds;
}

/** Star rating: one for escaping, one for pace, one for thoroughness. */
export function computeFinish(state) {
  const seconds = elapsedSeconds(state);
  const maze = state.maze;
  const fastEnough = seconds <= maze.parSeconds;
  const thorough = state.gems >= Math.ceil(maze.gemTotal / 2) || state.steps <= maze.parSteps;
  const stars = 1 + (fastEnough ? 1 : 0) + (thorough ? 1 : 0);
  const timeBonus = Math.max(0, Math.round((maze.parSeconds - seconds) * 5));
  const exitBonus = 500 + timeBonus;
  return {
    stars, seconds, fastEnough, thorough, timeBonus, exitBonus,
    steps: state.steps, gems: state.gems, gemTotal: maze.gemTotal,
    heartsLeft: state.hearts, parSeconds: maze.parSeconds, parSteps: maze.parSteps,
    levelName: LEVELS[state.levelIndex].name,
    rankTitle: rankTitleForScore(state.score + exitBonus),
  };
}

/** Compass bearing to the exit, as one of eight compass words. */
export function exitBearing(state) {
  const dx = state.maze.exit.x - state.player.x;
  const dy = state.maze.exit.y - state.player.y;
  if (dx === 0 && dy === 0) return 'here';
  const angle = Math.atan2(dy, dx);
  const words = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  return words[Math.round(((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8];
}
