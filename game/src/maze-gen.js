// Lantern Depths — maze generation and pathfinding.
//
// A maze is carved by a recursive-backtracker over the odd-cell lattice, then
// "braided": a fraction of dead walls are knocked through so loops exist and
// a wrong turn is a detour, not a death sentence. Features (locked gates with
// reachable brass keys, one-way ivy, crumbling floors, ember traps, secret
// gems in dead-end alcoves, oil, compass, hearts, teleport rune pairs and
// sentry spawns) are placed afterwards, and every placement that could break
// solvability is verified with the same pathfinder the player uses: a maze
// that cannot be finished is never handed to the player.

import { DIRS, LEVELS } from './config.js';
import { makeRng, pickRandom, shuffleInPlace } from './random.js';

export const cellKey = (x, y) => `${x},${y}`;
export const cellIndex = (maze, x, y) => y * maze.w + x;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.w && y < maze.h;
export const isWall = (maze, x, y) => !inBounds(maze, x, y) || maze.walls[cellIndex(maze, x, y)] === 1;
export const featureAt = (maze, x, y) => maze.features.get(cellKey(x, y)) || null;

function carvePerfectMaze(w, h, rng) {
  const walls = new Uint8Array(w * h).fill(1);
  const visited = new Set([cellKey(1, 1)]);
  walls[1 * w + 1] = 0;
  const stack = [{ x: 1, y: 1 }];
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: here.x + d.dx * 2, y: here.y + d.dy * 2, wx: here.x + d.dx, wy: here.y + d.dy }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < w - 1 && c.y < h - 1 && !visited.has(cellKey(c.x, c.y)));
    if (options.length === 0) { stack.pop(); continue; }
    const next = pickRandom(rng, options);
    walls[next.wy * w + next.wx] = 0;
    walls[next.y * w + next.x] = 0;
    visited.add(cellKey(next.x, next.y));
    stack.push({ x: next.x, y: next.y });
  }
  return walls;
}

/** Knock through some interior walls so the maze has loops to escape through. */
function braidMaze(maze, braidFactor, rng) {
  const candidates = [];
  for (let y = 1; y < maze.h - 1; y++) {
    for (let x = 1; x < maze.w - 1; x++) {
      if (!isWall(maze, x, y)) continue;
      const horizontal = !isWall(maze, x - 1, y) && !isWall(maze, x + 1, y);
      const vertical = !isWall(maze, x, y - 1) && !isWall(maze, x, y + 1);
      if (horizontal !== vertical) candidates.push({ x, y });
    }
  }
  shuffleInPlace(rng, candidates);
  const knock = Math.floor(candidates.length * braidFactor);
  for (let i = 0; i < knock; i++) maze.walls[cellIndex(maze, candidates[i].x, candidates[i].y)] = 0;
}

export function openNeighbours(maze, x, y) {
  return DIRS
    .map((d) => ({ x: x + d.dx, y: y + d.dy, dir: d }))
    .filter((c) => !isWall(maze, c.x, c.y));
}

export function deadEndCells(maze) {
  const ends = [];
  for (let y = 1; y < maze.h - 1; y++) {
    for (let x = 1; x < maze.w - 1; x++) {
      if (isWall(maze, x, y)) continue;
      if (openNeighbours(maze, x, y).length === 1) ends.push({ x, y });
    }
  }
  return ends;
}

/**
 * Can a walker step from (fx,fy) into (tx,ty) moving along `dir`?
 * opts: { blocked:Set of collapsed cells, openedGates:Set, allowLockedGate }
 * One-way ivy constrains both entering and leaving its cell; a locked gate
 * needs allowLockedGate (the walker holds a key) or to be already opened.
 */
export function canStep(maze, fx, fy, tx, ty, dir, opts = {}) {
  if (isWall(maze, tx, ty)) return false;
  if (opts.blocked && opts.blocked.has(cellKey(tx, ty))) return false;
  const fromFeature = featureAt(maze, fx, fy);
  if (fromFeature && fromFeature.type === 'oneway' && fromFeature.dir !== dir.name) return false;
  const toFeature = featureAt(maze, tx, ty);
  if (toFeature && toFeature.type === 'oneway' && toFeature.dir !== dir.name) return false;
  if (toFeature && toFeature.type === 'gate') {
    const opened = opts.openedGates && opts.openedGates.has(cellKey(tx, ty));
    if (!opened && !opts.allowLockedGate) return false;
  }
  return true;
}

/** Breadth-first shortest path; returns an array of cells or null. */
export function findPath(maze, from, to, opts = {}) {
  if (from.x === to.x && from.y === to.y) return [{ ...from }];
  const cameFrom = new Map([[cellKey(from.x, from.y), null]]);
  const queue = [{ ...from }];
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    for (const step of openNeighbours(maze, here.x, here.y)) {
      const k = cellKey(step.x, step.y);
      if (cameFrom.has(k)) continue;
      if (!canStep(maze, here.x, here.y, step.x, step.y, step.dir, opts)) continue;
      cameFrom.set(k, here);
      if (step.x === to.x && step.y === to.y) {
        const path = [{ x: step.x, y: step.y }];
        let cursor = here;
        while (cursor) { path.push({ ...cursor }); cursor = cameFrom.get(cellKey(cursor.x, cursor.y)); }
        return path.reverse();
      }
      queue.push({ x: step.x, y: step.y });
    }
  }
  return null;
}

/** A* route for click-to-pathfind: same rules as findPath, goal-biased. */
export function findRouteAStar(maze, from, to, opts = {}) {
  const heuristic = (c) => Math.abs(c.x - to.x) + Math.abs(c.y - to.y);
  const cameFrom = new Map([[cellKey(from.x, from.y), null]]);
  const costSoFar = new Map([[cellKey(from.x, from.y), 0]]);
  const frontier = [{ ...from, f: heuristic(from) }];
  while (frontier.length > 0) {
    let best = 0;
    for (let i = 1; i < frontier.length; i++) if (frontier[i].f < frontier[best].f) best = i;
    const here = frontier.splice(best, 1)[0];
    if (here.x === to.x && here.y === to.y) {
      const path = [];
      let cursor = here;
      while (cursor) { path.push({ x: cursor.x, y: cursor.y }); cursor = cameFrom.get(cellKey(cursor.x, cursor.y)); }
      return path.reverse();
    }
    for (const step of openNeighbours(maze, here.x, here.y)) {
      if (!canStep(maze, here.x, here.y, step.x, step.y, step.dir, opts)) continue;
      const k = cellKey(step.x, step.y);
      const cost = costSoFar.get(cellKey(here.x, here.y)) + 1;
      if (costSoFar.has(k) && costSoFar.get(k) <= cost) continue;
      costSoFar.set(k, cost);
      cameFrom.set(k, { x: here.x, y: here.y });
      frontier.push({ x: step.x, y: step.y, f: cost + heuristic(step) });
    }
  }
  return null;
}

/** Every cell reachable from `from` under the same step rules. */
export function reachableCells(maze, from, opts = {}) {
  const seen = new Set([cellKey(from.x, from.y)]);
  const queue = [{ ...from }];
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    for (const step of openNeighbours(maze, here.x, here.y)) {
      const k = cellKey(step.x, step.y);
      if (seen.has(k) || !canStep(maze, here.x, here.y, step.x, step.y, step.dir, opts)) continue;
      seen.add(k);
      queue.push({ x: step.x, y: step.y });
    }
  }
  return seen;
}

function farthestFloorCell(maze, from) {
  const dist = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [{ ...from }];
  let farthest = { ...from };
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    const d = dist.get(cellKey(here.x, here.y));
    if (d > dist.get(cellKey(farthest.x, farthest.y))) farthest = { ...here };
    for (const step of openNeighbours(maze, here.x, here.y)) {
      const k = cellKey(step.x, step.y);
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      queue.push({ x: step.x, y: step.y });
    }
  }
  return farthest;
}

/**
 * Build one complete maze for a campaign level (or a daily/endless variant
 * when `seedOverride`/`sizeBoost` are given). Deterministic in (level, seed).
 */
export function generateMaze(levelIndex, seedOverride = null, sizeBoost = 0) {
  const level = LEVELS[levelIndex];
  const seed = (seedOverride ?? level.seed) >>> 0;
  const rng = makeRng(seed ^ Math.imul(levelIndex + 1, 2654435761));
  const w = level.w + sizeBoost * 2;
  const h = level.h + sizeBoost * 2;
  const maze = {
    levelIndex, seed, w, h,
    walls: carvePerfectMaze(w, h, rng),
    features: new Map(),
    start: { x: 1, y: 1 },
    exit: null, solution: [], sentrySpawns: [],
    parSteps: 0, parSeconds: 0, gemTotal: 0,
  };
  braidMaze(maze, level.braid, rng);
  maze.exit = farthestFloorCell(maze, maze.start);
  maze.solution = findPath(maze, maze.start, maze.exit) || [];
  const onSolution = new Set(maze.solution.map((c) => cellKey(c.x, c.y)));
  const used = new Set([cellKey(maze.start.x, maze.start.y), cellKey(maze.exit.x, maze.exit.y)]);
  const deadEnds = deadEndCells(maze).filter((c) => !used.has(cellKey(c.x, c.y)));
  const floorCells = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!isWall(maze, x, y) && !used.has(cellKey(x, y))) floorCells.push({ x, y });
    }
  }
  const distFromStart = (c) => Math.abs(c.x - 1) + Math.abs(c.y - 1);
  const claim = (cell, feature) => {
    maze.features.set(cellKey(cell.x, cell.y), feature);
    used.add(cellKey(cell.x, cell.y));
  };
  const freeCells = (pool) => shuffleInPlace(rng, pool.filter((c) => !used.has(cellKey(c.x, c.y))));

  // Locked gates sit on the solution route; each brass key is placed where
  // the player can provably reach it before that gate (earlier gates open).
  const gateCells = [];
  for (let g = 0; g < level.gates; g++) {
    const at = Math.floor(maze.solution.length * (level.gates === 1 ? 0.62 : 0.42 + g * 0.34));
    const cell = maze.solution[Math.min(at, maze.solution.length - 2)];
    if (!cell || used.has(cellKey(cell.x, cell.y))) continue;
    claim(cell, { type: 'gate' });
    gateCells.push(cell);
    const openedBefore = new Set(gateCells.slice(0, -1).map((c) => cellKey(c.x, c.y)));
    const reachable = reachableCells(maze, maze.start, { openedGates: openedBefore });
    const keyPool = freeCells(floorCells).filter(
      (c) => reachable.has(cellKey(c.x, c.y)) && distFromStart(c) >= 4 && !onSolution.has(cellKey(c.x, c.y)),
    );
    const keyCell = keyPool[0] || freeCells(floorCells).find((c) => reachable.has(cellKey(c.x, c.y)));
    if (keyCell) claim(keyCell, { type: 'key' });
  }

  // One-way ivy: only kept where the maze stays solvable with it in place.
  let onewaysPlaced = 0;
  for (const cell of freeCells(floorCells)) {
    if (onewaysPlaced >= level.oneways) break;
    if (onSolution.has(cellKey(cell.x, cell.y)) || distFromStart(cell) < 5) continue;
    const exits = openNeighbours(maze, cell.x, cell.y);
    if (exits.length < 2) continue;
    const dir = pickRandom(rng, exits).dir.name;
    maze.features.set(cellKey(cell.x, cell.y), { type: 'oneway', dir });
    const stillSolvable = findPath(maze, maze.start, maze.exit, { allowLockedGate: true });
    if (stillSolvable) { used.add(cellKey(cell.x, cell.y)); onewaysPlaced++; }
    else maze.features.delete(cellKey(cell.x, cell.y));
  }

  // Secret gems hide in dead-end alcoves first, then quiet corners.
  const gemPool = [...freeCells(deadEnds), ...freeCells(floorCells).filter((c) => !onSolution.has(cellKey(c.x, c.y)))];
  for (let i = 0; i < level.gems && i < gemPool.length; i++) {
    if (used.has(cellKey(gemPool[i].x, gemPool[i].y))) continue;
    claim(gemPool[i], { type: 'gem' });
    maze.gemTotal++;
  }

  // Teleport rune pair, far apart, off the solution route.
  if (level.runes > 0) {
    const pool = freeCells(floorCells).filter((c) => !onSolution.has(cellKey(c.x, c.y)) && distFromStart(c) >= 6);
    if (pool.length >= 2) {
      const a = pool[0];
      const b = pool.reduce((best, c) => (Math.abs(c.x - a.x) + Math.abs(c.y - a.y) > Math.abs(best.x - a.x) + Math.abs(best.y - a.y) ? c : best), pool[1]);
      claim(a, { type: 'rune', pair: { x: b.x, y: b.y } });
      claim(b, { type: 'rune', pair: { x: a.x, y: a.y } });
    }
  }

  // Tools: oil widens the light, compass reveals, heart ember heals.
  const toolPool = freeCells(floorCells).filter((c) => distFromStart(c) >= 4);
  const tools = ['oil', 'compass', 'heart', 'oil'];
  tools.forEach((type, i) => { if (toolPool[i]) claim(toolPool[i], { type }); });

  // Crumbling floors only off-route, so collapse can strand a shortcut or a
  // gem detour but never the only way home.
  const crumblePool = freeCells(floorCells).filter((c) => !onSolution.has(cellKey(c.x, c.y)) && distFromStart(c) >= 4);
  for (let i = 0; i < level.crumbles && i < crumblePool.length; i++) claim(crumblePool[i], { type: 'crumble' });

  // Ember traps: mostly off-route punishment for greed, a few on-route so
  // the direct line is never free.
  const trapPool = freeCells(floorCells).filter((c) => distFromStart(c) >= 5);
  trapPool.sort((a, b) => Number(onSolution.has(cellKey(a.x, a.y))) - Number(onSolution.has(cellKey(b.x, b.y))));
  for (let i = 0; i < level.traps && i < trapPool.length; i++) claim(trapPool[i], { type: 'trap' });

  // Sentry wisps spawn far from the start and spaced from each other.
  const spawnPool = freeCells(floorCells)
    .filter((c) => distFromStart(c) >= Math.floor((w + h) / 3))
    .sort((a, b) => distFromStart(b) - distFromStart(a));
  for (const cell of spawnPool) {
    if (maze.sentrySpawns.length >= level.sentries) break;
    if (maze.sentrySpawns.some((s) => Math.abs(s.x - cell.x) + Math.abs(s.y - cell.y) < 7)) continue;
    maze.sentrySpawns.push({ x: cell.x, y: cell.y });
    used.add(cellKey(cell.x, cell.y));
  }

  const solutionSteps = Math.max(1, maze.solution.length - 1);
  maze.parSteps = Math.round(solutionSteps * 1.45);
  maze.parSeconds = Math.max(25, Math.round(solutionSteps * 0.95));
  return maze;
}
