// Lantern Depths — deterministic screenshot scenes. ?shot=start|play|map|end
// &seed=N stages a real run mid-action (explored map, breadcrumbs, a sentry
// in sight, keys and gems in hand, a dotted click-path) so each screenshot
// shows the complete game at a glance. The same seed always stages the same
// scene, on any machine, with no saved progress involved.

import { cellKey, findPath } from './maze-gen.js';
import { applyArrival, computeFinish, createRun, markExplored, setMessage } from './world.js';

/** Walk the keeper along the solution route to a fraction of its length. */
function walkSolution(state, fraction) {
  const route = findPath(state.maze, state.maze.start, state.maze.exit, { allowLockedGate: true }) || [];
  const target = Math.max(1, Math.floor(route.length * fraction));
  let previous = null;
  for (let i = 1; i <= target && i < route.length; i++) {
    previous = { x: state.player.x, y: state.player.y };
    state.player.x = route[i].x;
    state.player.y = route[i].y;
    state.player.px = state.player.x;
    state.player.py = state.player.y;
    state.steps += 1;
    applyArrival(state, previous);
    state.hearts = Math.max(state.hearts, 3);
  }
  state.player.face = 'right';
  return route;
}

/** Mark one brass key as picked up, so HUD keys and the legend agree. */
function claimOneKey(state) {
  for (const [key, feature] of state.maze.features) {
    if (feature.type === 'key' && !state.collected.has(key)) {
      state.collected.add(key);
      state.keys = Math.max(state.keys, 1);
      return;
    }
  }
}

function stagePlay(seed) {
  const state = createRun(5, { seed, carryScore: 2350 });
  const route = walkSolution(state, 0.46);
  claimOneKey(state);
  state.timeMs = 34000;
  state.penaltySeconds = 0;
  state.hearts = 3;
  state.keys = Math.max(state.keys, 1);
  state.gems = Math.max(state.gems, 2);
  state.score = 2350 + state.gems * 100;
  state.lightRadius = 4.3;
  markExplored(state, state.player.x, state.player.y);
  // A sentry wisp in plain sight, hunting: place it a few cells ahead.
  if (state.sentries.length > 0 && route.length > 10) {
    const ahead = route[Math.min(route.length - 2, Math.floor(route.length * 0.46) + 5)];
    state.sentries[0].x = ahead.x; state.sentries[0].y = ahead.y;
    state.sentries[0].px = ahead.x; state.sentries[0].py = ahead.y;
    state.sentries[0].alert = true;
    markExplored(state, ahead.x, ahead.y);
  }
  // Dotted click-to-pathfind trail toward the exit.
  const trail = findPath(state.maze, state.player, state.maze.exit, { allowLockedGate: true }) || [];
  state.pathTrail = trail.slice(0, 16);
  state.autoTarget = trail.length > 15 ? trail[15] : null;
  setMessage(state, '⚠ Sentry wisp ahead! Click a corridor to pathfind around it', 60000);
  return state;
}

function stageMap(seed) {
  const state = createRun(9, { seed, carryScore: 5125 });
  walkSolution(state, 0.68);
  claimOneKey(state);
  state.timeMs = 68000;
  state.hearts = 4;
  state.keys = Math.max(state.keys, 1);
  state.gems = Math.max(state.gems, 4);
  state.score = 5125 + state.gems * 100;
  state.compassMs = 9000;
  state.showBigMap = true;
  setMessage(state, '✜ Compass relic — whole map revealed, exit bearing shown', 60000);
  return state;
}

function stageEnd(seed) {
  const state = createRun(2, { seed, carryScore: 1425 });
  const route = walkSolution(state, 1);
  for (const [key, feature] of state.maze.features) {
    if (feature.type === 'key') state.collected.add(key);
  }
  state.player.x = state.maze.exit.x;
  state.player.y = state.maze.exit.y;
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  state.steps = Math.max(state.steps, route.length + 6);
  state.timeMs = Math.min(state.maze.parSeconds - 9, 74) * 1000;
  state.hearts = 4;
  state.gems = Math.max(state.gems, Math.ceil(state.maze.gemTotal / 2));
  state.score = 1425 + state.gems * 100;
  state.finished = computeFinish(state);
  state.score += state.finished.exitBonus;
  state.finished.rankTitle = 'Hedge Walker';
  state.screen = 'complete';
  for (let i = 0; i < 130; i++) {
    state.confetti.push({
      x: (i * 97) % 1280, y: (i * 61) % 560, size: 7 + (i % 5) * 2,
      spin: i * 0.7, vy: 0, vx: 0,
      color: ['#ffd76a', '#7df2ff', '#ff7d9c', '#9dffd9', '#c9a7ff'][i % 5],
    });
  }
  setMessage(state, '★ Exit reached!', 60000);
  return state;
}

/**
 * Parse the screenshot query. Returns { screen, state, progress } or null
 * for a normal visit. Title staging shows earned stars so the cover shot
 * advertises the campaign structure.
 */
export function stageShotScene(search) {
  const params = new URLSearchParams(search || '');
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || 7) >>> 0;
  if (shot === 'start') {
    return {
      screen: 'title',
      state: createRun(2, { seed }),
      progress: { unlocked: 5, stars: { 0: 3, 1: 3, 2: 2, 3: 2, 4: 1 }, bestScore: 4825 },
      selectedLevel: 5,
    };
  }
  if (shot === 'play') return { screen: 'play', state: stagePlay(seed), progress: null, selectedLevel: 5 };
  if (shot === 'map') return { screen: 'play', state: stageMap(seed), progress: null, selectedLevel: 9 };
  if (shot === 'end') return { screen: 'complete', state: stageEnd(seed), progress: null, selectedLevel: 2 };
  return null;
}

export { cellKey };
