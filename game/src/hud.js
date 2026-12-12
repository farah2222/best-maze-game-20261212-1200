// Lantern Depths — heads-up display: the timed-and-counted run bar on top
// (clock, steps, hearts, keys, gems, score), the side panel with the filling
// map, par targets, compass bearing and legend, plus shared button drawing
// for every screen. Text is large and high-contrast so a shrunk screenshot
// still reads at a glance.

import { FEATURE_INFO, GAME_TAGLINE, LEVELS, VIEW, rankTitleForScore, worldOf } from './config.js';
import { drawMinimap, roundRectPath } from './minimap.js';
import { elapsedSeconds, exitBearing, formatClock } from './world.js';

export function drawButton(ctx, buttons, id, x, y, w, h, label, palette, options = {}) {
  const hovered = options.hoverId === id;
  ctx.save();
  ctx.fillStyle = options.primary ? palette.accent : (hovered ? palette.panelEdge : palette.panel);
  ctx.strokeStyle = options.primary ? '#fff3d6' : palette.accent;
  ctx.lineWidth = options.primary ? 2.4 : 1.6;
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = options.primary ? '#2a1a08' : palette.text;
  ctx.font = `700 ${options.fontSize || 21}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  buttons.push({ id, x, y, w, h });
}

function statChip(ctx, x, y, label, value, colour) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 13px Verdana, sans-serif';
  ctx.fillStyle = 'rgba(255,243,214,0.72)';
  ctx.fillText(label, x, y - 11);
  ctx.font = '800 25px Verdana, sans-serif';
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y + 13);
  ctx.restore();
  return ctx.measureText(value).width;
}

export function drawTopBar(ctx, state, meta) {
  const world = worldOf(state.levelIndex);
  const palette = world.palette;
  const level = LEVELS[state.levelIndex];
  ctx.save();
  ctx.fillStyle = palette.panel;
  ctx.fillRect(0, 0, VIEW.width, VIEW.topBar);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, VIEW.topBar - 3, VIEW.width, 3);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.text;
  ctx.font = '800 24px Georgia, serif';
  const modeLabel = state.mode === 'daily' ? 'Daily maze' : state.mode === 'endless' ? `Endless depth ${meta.endlessDepth}` : `Maze ${state.levelIndex + 1}/12`;
  ctx.fillText(`${modeLabel} · ${level.name}`, 18, 24);
  ctx.font = '600 15px Verdana, sans-serif';
  ctx.fillStyle = palette.accent;
  ctx.fillText(`${world.name} — ${world.sub}`, 18, 48);

  const seconds = elapsedSeconds(state);
  const overPar = seconds > state.maze.parSeconds;
  statChip(ctx, 512, 32, '⏱ TIME', formatClock(seconds), overPar ? '#ff9d5c' : '#fff3d6');
  statChip(ctx, 620, 32, '👣 STEPS', String(state.steps), '#fff3d6');
  statChip(ctx, 716, 32, 'SCORE', String(state.score), palette.accent);
  statChip(ctx, 812, 32, 'RANK', rankTitleForScore(state.score), '#fff3d6');

  // Hearts, keys and gems as big readable glyphs on the right.
  ctx.font = '26px Verdana, sans-serif';
  ctx.textAlign = 'right';
  let hearts = '';
  for (let i = 0; i < state.maxHearts; i++) hearts += i < state.hearts ? '♥' : '♡';
  ctx.fillStyle = '#ff7d9c';
  ctx.fillText(hearts, VIEW.width - 16, 22);
  ctx.font = '700 19px Verdana, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`🔑 × ${state.keys}`, VIEW.width - 150, 48);
  ctx.fillStyle = '#7df2ff';
  ctx.fillText(`◆ ${state.gems}/${state.maze.gemTotal}`, VIEW.width - 16, 48);
  if (meta.muted) {
    ctx.fillStyle = 'rgba(255,243,214,0.75)';
    ctx.font = '700 15px Verdana, sans-serif';
    ctx.fillText('🔇 M', VIEW.width - 230, 48);
  }
  ctx.restore();
}

export function drawSidePanel(ctx, state, meta) {
  const world = worldOf(state.levelIndex);
  const palette = world.palette;
  const x = VIEW.panelX;
  const w = VIEW.width - VIEW.panelX;
  ctx.save();
  ctx.fillStyle = palette.panel;
  ctx.fillRect(x, VIEW.topBar, w, VIEW.height - VIEW.topBar);
  ctx.fillStyle = palette.panelEdge;
  ctx.fillRect(x, VIEW.topBar, 3, VIEW.height - VIEW.topBar);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.text;
  ctx.font = '800 20px Georgia, serif';
  ctx.fillText(state.compassMs > 0 ? '✜ MAP REVEALED' : 'MAP — fills as you explore', x + 18, VIEW.topBar + 26);
  drawMinimap(ctx, state, x + 22, VIEW.topBar + 48, w - 44, 252);

  let ty = VIEW.topBar + 330;
  ctx.font = '700 17px Verdana, sans-serif';
  ctx.fillStyle = palette.accent;
  ctx.fillText(`★ Par time ${formatClock(state.maze.parSeconds)} · par steps ${state.maze.parSteps}`, x + 18, ty);
  ty += 27;
  ctx.fillStyle = palette.text;
  ctx.font = '600 16px Verdana, sans-serif';
  const exploredPct = Math.round((state.explored.size / (state.maze.w * state.maze.h)) * 100);
  ctx.fillText(`Explored ${exploredPct}% · light radius ${state.lightRadius.toFixed(1)}`, x + 18, ty);
  ty += 27;
  if (state.compassMs > 0) {
    ctx.fillStyle = '#9dffd9';
    ctx.fillText(`✜ Exit lies ${exitBearing(state)} (${Math.ceil(state.compassMs / 1000)}s)`, x + 18, ty);
  } else if (state.sentries.some((s) => s.alert)) {
    ctx.fillStyle = '#ff8f8f';
    ctx.fillText('⚠ A sentry wisp has your scent!', x + 18, ty);
  } else {
    ctx.fillStyle = 'rgba(255,243,214,0.8)';
    ctx.fillText('★ marks the exit gate', x + 18, ty);
  }
  ty += 34;

  ctx.fillStyle = palette.accent;
  ctx.font = '800 16px Verdana, sans-serif';
  ctx.fillText('IN THIS MAZE', x + 18, ty);
  ty += 24;
  ctx.font = '600 15px Verdana, sans-serif';
  const counts = countFeatures(state);
  const legend = [
    ['gate', counts.gate], ['key', counts.key], ['trap', counts.trap],
    ['gem', counts.gem], ['rune', counts.rune], ['oneway', counts.oneway],
  ];
  legend.forEach(([type, n], i) => {
    const lx = x + 18 + (i % 2) * 168;
    const ly = ty + Math.floor(i / 2) * 24;
    ctx.fillStyle = palette.text;
    ctx.fillText(`${FEATURE_INFO[type].glyph} ${FEATURE_INFO[type].label} ×${n}`, lx, ly);
  });
  ty += 3 * 24 + 14;
  ctx.fillStyle = '#b78cff';
  ctx.fillText(`◉ Sentry wisps ×${state.sentries.length} — they hunt on sight`, x + 18, ty);
  ty += 34;
  ctx.fillStyle = 'rgba(255,243,214,0.82)';
  ctx.font = '600 14.5px Verdana, sans-serif';
  const controls = [
    'WASD / arrows — walk (hold to keep going)',
    'Click a corridor — pathfind there',
    'Tab map · P pause · R restart · M mute · H help',
  ];
  for (const line of controls) { ctx.fillText(line, x + 18, ty); ty += 22; }
  ctx.restore();
  return ty;
}

function countFeatures(state) {
  const counts = { gate: 0, key: 0, trap: 0, gem: 0, rune: 0, oneway: 0 };
  for (const [key, feature] of state.maze.features) {
    if (!(feature.type in counts)) continue;
    if (state.collected.has(key) || state.openedGates.has(key) || state.disarmed.has(key)) continue;
    counts[feature.type] += 1;
  }
  counts.rune = Math.ceil(counts.rune / 2);
  return counts;
}

export function drawMessageBar(ctx, state) {
  if (state.messageMs <= 0 || !state.message) return;
  const palette = worldOf(state.levelIndex).palette;
  ctx.save();
  ctx.font = '700 20px Verdana, sans-serif';
  const width = Math.min(VIEW.mazeWidth - 40, ctx.measureText(state.message).width + 44);
  const x = (VIEW.mazeWidth - width) / 2;
  const y = VIEW.height - 54;
  ctx.globalAlpha = Math.min(1, state.messageMs / 500);
  ctx.fillStyle = 'rgba(12,8,24,0.86)';
  roundRectPath(ctx, x, y, width, 40, 20);
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.message, VIEW.mazeWidth / 2, y + 21);
  ctx.restore();
}

export function drawDensityStrip(ctx, palette, cx, y) {
  ctx.save();
  ctx.font = '700 19px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(GAME_TAGLINE).width + 40;
  ctx.fillStyle = 'rgba(10,6,22,0.72)';
  roundRectPath(ctx, cx - width / 2, y - 19, width, 38, 19);
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(GAME_TAGLINE, cx, y + 1);
  ctx.restore();
}
