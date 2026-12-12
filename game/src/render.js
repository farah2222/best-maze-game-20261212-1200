// Lantern Depths — rendering. All art is drawn in code on one canvas:
// procedurally textured walls per world (hedge leaves, ice crystals, grotto
// stone, vault runes), a hooded lantern-keeper, hunting sentry wisps, a
// glowing exit portal, fog-of-war darkness beyond the lantern light, and the
// title / help / complete / game-over / victory screens. No image files.

import { FEATURE_INFO, GAME_TAGLINE, GAME_TITLE, LEVELS, VIEW, WORLDS, worldOf } from './config.js';
import { drawButton, drawDensityStrip, drawMessageBar, drawSidePanel, drawTopBar } from './hud.js';
import { cellKey, featureAt, isWall } from './maze-gen.js';
import { drawMinimap, drawStar, roundRectPath } from './minimap.js';
import { cellHash } from './random.js';
import { formatClock } from './world.js';

export function mazeLayout(state) {
  const areaW = VIEW.mazeWidth;
  const areaH = VIEW.height - VIEW.topBar;
  const cell = Math.min(areaW / state.maze.w, areaH / state.maze.h);
  return {
    cell,
    ox: (areaW - cell * state.maze.w) / 2,
    oy: VIEW.topBar + (areaH - cell * state.maze.h) / 2,
  };
}

export function cellFromPoint(state, px, py) {
  const { cell, ox, oy } = mazeLayout(state);
  const x = Math.floor((px - ox) / cell);
  const y = Math.floor((py - oy) / cell);
  if (x < 0 || y < 0 || x >= state.maze.w || y >= state.maze.h) return null;
  return { x, y };
}

function cellCentre(layout, x, y) {
  return { cx: layout.ox + (x + 0.5) * layout.cell, cy: layout.oy + (y + 0.5) * layout.cell };
}

function drawFloorCell(ctx, state, x, y, layout, palette) {
  const { cell, ox, oy } = layout;
  const px = ox + x * cell;
  const py = oy + y * cell;
  ctx.fillStyle = (x + y) % 2 === 0 ? palette.floorA : palette.floorB;
  ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
  const speck = cellHash(x, y, state.maze.seed);
  ctx.fillStyle = palette.floorSpeck;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.arc(px + cell * (0.2 + speck * 0.6), py + cell * (0.25 + ((speck * 7) % 1) * 0.55), Math.max(1, cell * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (state.collapsed.has(cellKey(x, y))) {
    ctx.fillStyle = '#05050c';
    ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px + cell * 0.2, py + cell * 0.25);
    ctx.lineTo(px + cell * 0.55, py + cell * 0.6);
    ctx.lineTo(px + cell * 0.82, py + cell * 0.4);
    ctx.stroke();
  }
}

function drawWallCell(ctx, state, x, y, layout, palette, style) {
  const { cell, ox, oy } = layout;
  const px = ox + x * cell;
  const py = oy + y * cell;
  const h1 = cellHash(x, y, state.maze.seed ^ 0x51ab);
  const h2 = cellHash(x, y, state.maze.seed ^ 0x9c41);
  ctx.fillStyle = palette.wallDark;
  ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
  ctx.fillStyle = palette.wall;
  roundRectPath(ctx, px + cell * 0.04, py + cell * 0.04, cell * 0.92, cell * 0.88, cell * 0.18);
  ctx.fill();
  ctx.fillStyle = palette.wallLight;
  ctx.globalAlpha = 0.55;
  roundRectPath(ctx, px + cell * 0.08, py + cell * 0.06, cell * 0.84, cell * 0.3, cell * 0.14);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (style === 'hedge') {
    for (let i = 0; i < 4; i++) {
      const lx = px + cell * (0.2 + ((h1 * (i + 2)) % 1) * 0.62);
      const ly = py + cell * (0.22 + ((h2 * (i + 3)) % 1) * 0.58);
      ctx.fillStyle = i % 2 ? palette.wallLight : palette.wallDark;
      ctx.beginPath(); ctx.arc(lx, ly, cell * (0.11 + (i % 3) * 0.03), 0, Math.PI * 2); ctx.fill();
    }
    if (h1 > 0.86) {
      ctx.fillStyle = palette.wallAccent;
      ctx.shadowColor = palette.wallAccent; ctx.shadowBlur = cell * 0.35;
      ctx.beginPath(); ctx.arc(px + cell * 0.5, py + cell * 0.42, cell * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
  } else if (style === 'ice') {
    ctx.fillStyle = palette.wallLight;
    for (let i = 0; i < 3; i++) {
      const bx = px + cell * (0.24 + i * 0.26);
      const top = py + cell * (0.14 + ((h1 * (i + 1)) % 1) * 0.2);
      ctx.beginPath();
      ctx.moveTo(bx, top);
      ctx.lineTo(bx + cell * 0.11, py + cell * 0.78);
      ctx.lineTo(bx - cell * 0.11, py + cell * 0.78);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, cell * 0.04);
    ctx.beginPath();
    ctx.moveTo(px + cell * 0.18, py + cell * 0.3);
    ctx.lineTo(px + cell * (0.4 + h2 * 0.3), py + cell * 0.62);
    ctx.stroke();
  } else if (style === 'stone') {
    ctx.strokeStyle = palette.wallDark;
    ctx.lineWidth = Math.max(1, cell * 0.05);
    ctx.beginPath();
    ctx.moveTo(px + cell * 0.08, py + cell * 0.48); ctx.lineTo(px + cell * 0.92, py + cell * 0.48);
    ctx.moveTo(px + cell * (0.3 + h1 * 0.3), py + cell * 0.08); ctx.lineTo(px + cell * (0.3 + h1 * 0.3), py + cell * 0.48);
    ctx.moveTo(px + cell * (0.55 + h2 * 0.25), py + cell * 0.48); ctx.lineTo(px + cell * (0.55 + h2 * 0.25), py + cell * 0.9);
    ctx.stroke();
    if (h2 > 0.8) {
      ctx.fillStyle = palette.wallAccent;
      ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(px + cell * 0.72, py + cell * 0.3, cell * 0.08, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else {
    ctx.strokeStyle = palette.wallAccent;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = Math.max(1.2, cell * 0.055);
    const cx = px + cell * 0.5;
    const cy = py + cell * 0.5;
    const r = cell * 0.2;
    ctx.beginPath();
    if (h1 < 0.33) { ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.moveTo(cx - r * 0.7, cy - r * 0.4); ctx.lineTo(cx + r * 0.7, cy + r * 0.4); }
    else if (h1 < 0.66) { ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); }
    else { ctx.moveTo(cx - r, cy + r); ctx.lineTo(cx, cy - r); ctx.lineTo(cx + r, cy + r); ctx.closePath(); }
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (h2 > 0.88) drawStar(ctx, px + cell * 0.76, py + cell * 0.24, cell * 0.09, '#ffffff');
  }
}

function drawFeature(ctx, state, x, y, layout, palette, now) {
  const feature = featureAt(state.maze, x, y);
  if (!feature) return;
  const key = cellKey(x, y);
  if (state.collected.has(key)) return;
  const { cx, cy } = cellCentre(layout, x, y);
  const cell = layout.cell;
  const bob = Math.sin(now / 380 + x * 1.7 + y) * cell * 0.045;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (feature.type === 'gate') {
    const opened = state.openedGates.has(key);
    ctx.fillStyle = opened ? 'rgba(120,90,50,0.35)' : '#6b4a26';
    roundRectPath(ctx, cx - cell * 0.44, cy - cell * 0.46, cell * 0.88, cell * 0.92, cell * 0.1);
    ctx.fill();
    ctx.strokeStyle = opened ? 'rgba(255,215,106,0.4)' : '#ffd76a';
    ctx.lineWidth = Math.max(1.6, cell * 0.06);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * cell * 0.26, cy - cell * 0.42);
      ctx.lineTo(cx + i * cell * 0.26, cy + cell * 0.42);
      ctx.stroke();
    }
    if (!opened) {
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(cx, cy, cell * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a2c08';
      ctx.beginPath(); ctx.arc(cx, cy - cell * 0.04, cell * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - cell * 0.035, cy, cell * 0.07, cell * 0.13);
    }
  } else if (feature.type === 'oneway') {
    const angles = { up: -Math.PI / 2, right: 0, down: Math.PI / 2, left: Math.PI };
    ctx.translate(cx, cy);
    ctx.rotate(angles[feature.dir] || 0);
    ctx.fillStyle = 'rgba(64,160,84,0.5)';
    ctx.beginPath(); ctx.arc(0, 0, cell * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b8ffc8';
    ctx.beginPath();
    ctx.moveTo(cell * 0.34, 0); ctx.lineTo(-cell * 0.05, -cell * 0.26); ctx.lineTo(-cell * 0.05, -cell * 0.1);
    ctx.lineTo(-cell * 0.36, -cell * 0.1); ctx.lineTo(-cell * 0.36, cell * 0.1); ctx.lineTo(-cell * 0.05, cell * 0.1);
    ctx.lineTo(-cell * 0.05, cell * 0.26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f7a45';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(-cell * 0.3 + i * cell * 0.14, -cell * 0.34, cell * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (feature.type === 'crumble') {
    ctx.strokeStyle = 'rgba(255,220,170,0.75)';
    ctx.lineWidth = Math.max(1.2, cell * 0.045);
    ctx.beginPath();
    ctx.moveTo(cx - cell * 0.36, cy - cell * 0.2); ctx.lineTo(cx - cell * 0.05, cy + cell * 0.05); ctx.lineTo(cx + cell * 0.3, cy - cell * 0.28);
    ctx.moveTo(cx - cell * 0.05, cy + cell * 0.05); ctx.lineTo(cx + cell * 0.12, cy + cell * 0.38);
    ctx.moveTo(cx - cell * 0.05, cy + cell * 0.05); ctx.lineTo(cx - cell * 0.34, cy + cell * 0.34);
    ctx.stroke();
  } else if (feature.type === 'trap') {
    if (state.disarmed.has(key)) { ctx.restore(); return; }
    const flicker = 0.75 + Math.sin(now / 90 + x * 3 + y * 5) * 0.25;
    ctx.fillStyle = `rgba(255,92,40,${0.32 * flicker})`;
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff7a3c';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * cell * 0.24 - cell * 0.1, cy + cell * 0.32);
      ctx.lineTo(cx + i * cell * 0.24, cy - cell * (0.3 + flicker * 0.12));
      ctx.lineTo(cx + i * cell * 0.24 + cell * 0.1, cy + cell * 0.32);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd76a';
    ctx.font = `800 ${Math.max(11, cell * 0.34)}px Verdana, sans-serif`;
    ctx.fillText('!', cx, cy + cell * 0.05);
  } else if (feature.type === 'rune') {
    const spin = now / 900 + x;
    ctx.strokeStyle = '#c9a7ff';
    ctx.shadowColor = '#c9a7ff'; ctx.shadowBlur = cell * 0.4;
    ctx.lineWidth = Math.max(1.8, cell * 0.07);
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.36, spin, spin + Math.PI * 1.55); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.2, -spin, -spin + Math.PI * 1.3); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#efe4ff';
    ctx.font = `800 ${Math.max(12, cell * 0.4)}px Georgia, serif`;
    ctx.fillText('◎', cx, cy + 1);
  } else {
    const glyphs = { key: ['🔑', '#ffd76a'], gem: ['◆', '#7df2ff'], oil: ['✦', '#ffb347'], compass: ['✜', '#9dffd9'], heart: ['♥', '#ff7d9c'] };
    const [glyph, colour] = glyphs[feature.type] || ['?', '#ffffff'];
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + cell * 0.3, cell * 0.24, cell * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colour;
    ctx.shadowColor = colour;
    ctx.shadowBlur = cell * 0.45;
    ctx.font = `800 ${Math.max(15, cell * 0.62)}px Verdana, sans-serif`;
    ctx.fillText(glyph, cx, cy + bob);
    ctx.shadowBlur = 0;
    if (feature.type === 'gem') drawStar(ctx, cx + cell * 0.22, cy - cell * 0.24 + bob, cell * 0.1, '#ffffff');
  }
  ctx.restore();
}

function drawExitPortal(ctx, state, layout, palette, now) {
  const { cx, cy } = cellCentre(layout, state.maze.exit.x, state.maze.exit.y);
  const cell = layout.cell;
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 1.7);
  glow.addColorStop(0, 'rgba(255,232,150,0.75)');
  glow.addColorStop(1, 'rgba(255,232,150,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, cell * 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = palette.exit;
  ctx.lineWidth = Math.max(2.4, cell * 0.1);
  ctx.shadowColor = palette.exit;
  ctx.shadowBlur = cell * 0.5;
  ctx.beginPath();
  ctx.arc(cx, cy + cell * 0.34, cell * 0.4, Math.PI, 0);
  ctx.lineTo(cx + cell * 0.4, cy + cell * 0.44);
  ctx.moveTo(cx - cell * 0.4, cy + cell * 0.44);
  ctx.lineTo(cx - cell * 0.4, cy + cell * 0.34);
  ctx.stroke();
  ctx.shadowBlur = 0;
  const swirl = now / 420;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.4, cell * 0.05);
  ctx.beginPath(); ctx.arc(cx, cy + cell * 0.05, cell * 0.24, swirl, swirl + Math.PI * 1.4); ctx.stroke();
  drawStar(ctx, cx, cy - cell * 0.52 + Math.sin(now / 300) * cell * 0.06, cell * 0.2, palette.exit);
  ctx.restore();
}

function drawKeeper(ctx, state, layout, now) {
  const p = state.player;
  const { cx, cy } = cellCentre(layout, p.px, p.py);
  const cell = layout.cell;
  const blink = p.invulnerableMs > 0 && Math.floor(now / 110) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  const squash = 1 - p.squash * 0.22;
  ctx.translate(cx, cy + cell * 0.34);
  ctx.scale(2 - squash > 1.22 ? 1.22 : 1 / squash, squash);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, cell * 0.06, cell * 0.3, cell * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  ctx.fillStyle = '#7a3b8f';
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.72);
  ctx.quadraticCurveTo(cell * 0.36, -cell * 0.4, cell * 0.32, cell * 0.02);
  ctx.quadraticCurveTo(0, cell * 0.14, -cell * 0.32, cell * 0.02);
  ctx.quadraticCurveTo(-cell * 0.36, -cell * 0.4, 0, -cell * 0.72);
  ctx.fill();
  ctx.fillStyle = '#9b55b8';
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.72);
  ctx.quadraticCurveTo(cell * 0.2, -cell * 0.42, cell * 0.16, -cell * 0.05);
  ctx.quadraticCurveTo(0, cell * 0.05, -cell * 0.16, -cell * 0.05);
  ctx.quadraticCurveTo(-cell * 0.2, -cell * 0.42, 0, -cell * 0.72);
  ctx.fill();
  // Face + hood rim
  ctx.fillStyle = '#ffe0bd';
  ctx.beginPath(); ctx.arc(0, -cell * 0.52, cell * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5c2a6e';
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.beginPath(); ctx.arc(0, -cell * 0.54, cell * 0.23, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  const look = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] }[p.face] || [1, 0];
  ctx.fillStyle = '#2a1a2e';
  ctx.beginPath(); ctx.arc(-cell * 0.07 + look[0] * cell * 0.04, -cell * 0.52 + look[1] * cell * 0.04, cell * 0.032, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cell * 0.07 + look[0] * cell * 0.04, -cell * 0.52 + look[1] * cell * 0.04, cell * 0.032, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b95c6e';
  ctx.lineWidth = Math.max(1.2, cell * 0.035);
  ctx.beginPath(); ctx.arc(look[0] * cell * 0.04, -cell * 0.43, cell * 0.06, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  // Lantern on a swinging arm, toward the facing side
  const swing = Math.sin(now / 240) * cell * 0.05;
  const lx = look[0] * cell * 0.42 + (look[1] !== 0 ? cell * 0.3 : 0);
  const ly = -cell * 0.3 + swing + look[1] * cell * 0.14;
  ctx.strokeStyle = '#ffe0bd';
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.beginPath(); ctx.moveTo(look[0] * cell * 0.14, -cell * 0.34); ctx.lineTo(lx, ly - cell * 0.12); ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, cell * 0.85);
  lampGlow.addColorStop(0, 'rgba(255,205,110,0.85)');
  lampGlow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath(); ctx.arc(lx, ly, cell * 0.85, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a18';
  roundRectPath(ctx, lx - cell * 0.11, ly - cell * 0.15, cell * 0.22, cell * 0.3, cell * 0.05);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  roundRectPath(ctx, lx - cell * 0.07, ly - cell * 0.1, cell * 0.14, cell * 0.2, cell * 0.04);
  ctx.fill();
  ctx.restore();
}

function drawSentry(ctx, state, sentry, layout, now) {
  const { cx, cy } = cellCentre(layout, sentry.px, sentry.py);
  const cell = layout.cell;
  const hover = Math.sin(now / 300 + sentry.phase) * cell * 0.07;
  ctx.save();
  ctx.translate(cx, cy + hover);
  const colour = sentry.alert ? '#ff6b6b' : '#b78cff';
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, cell * 0.8);
  glow.addColorStop(0, sentry.alert ? 'rgba(255,107,107,0.7)' : 'rgba(183,140,255,0.65)');
  glow.addColorStop(1, 'rgba(120,80,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, cell * 0.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(0, -cell * 0.08, cell * 0.3, Math.PI, 0);
  ctx.quadraticCurveTo(cell * 0.3, cell * 0.3, cell * 0.14, cell * 0.18);
  ctx.quadraticCurveTo(0, cell * 0.38, -cell * 0.14, cell * 0.18);
  ctx.quadraticCurveTo(-cell * 0.3, cell * 0.3, -cell * 0.3, -cell * 0.08);
  ctx.fill();
  ctx.fillStyle = '#1c0f2e';
  const lookX = Math.sign(state.player.x - sentry.x) * cell * 0.05;
  ctx.beginPath(); ctx.arc(-cell * 0.11 + lookX, -cell * 0.12, cell * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cell * 0.11 + lookX, -cell * 0.12, cell * 0.055, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c0f2e';
  ctx.lineWidth = Math.max(1.4, cell * 0.045);
  ctx.beginPath(); ctx.arc(lookX, cell * 0.08, cell * 0.09, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  if (sentry.alert) {
    ctx.fillStyle = '#ffdf6b';
    ctx.font = `900 ${Math.max(14, cell * 0.5)}px Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -cell * 0.55);
  }
  ctx.restore();
}

function drawParticles(ctx, state, layout) {
  ctx.save();
  for (const particle of state.particles) {
    const { cx, cy } = cellCentre(layout, particle.x, particle.y);
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(cx, cy, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawConfetti(ctx, state) {
  ctx.save();
  for (const piece of state.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
  ctx.restore();
}

/** The maze itself: floors, textured walls, features, actors, fog, light. */
export function drawMazeWorld(ctx, state, layout, options = {}) {
  const world = worldOf(state.levelIndex);
  const palette = world.palette;
  const now = performance.now();
  ctx.save();
  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (state.shakeMs > 0 && !options.still) {
    const magnitude = (state.shakeMs / 380) * 7;
    ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
  }
  for (let y = 0; y < state.maze.h; y++) {
    for (let x = 0; x < state.maze.w; x++) {
      if (isWall(state.maze, x, y)) drawWallCell(ctx, state, x, y, layout, palette, world.wallStyle);
      else { drawFloorCell(ctx, state, x, y, layout, palette); drawFeature(ctx, state, x, y, layout, palette, now); }
    }
  }
  drawExitPortal(ctx, state, layout, palette, now);
  for (const sentry of state.sentries) drawSentry(ctx, state, sentry, layout, now);
  drawKeeper(ctx, state, layout, now);
  drawParticles(ctx, state, layout);

  if (!options.noFog) {
    // Fog-of-war darkness: unexplored cells sink, explored ones dim with
    // distance from the lantern, and a radial light pool follows the keeper.
    const { cell, ox, oy } = layout;
    for (let y = 0; y < state.maze.h; y++) {
      for (let x = 0; x < state.maze.w; x++) {
        const explored = state.explored.has(cellKey(x, y)) || state.compassMs > 0;
        const distance = Math.hypot(x - state.player.px, y - state.player.py);
        let alpha = 0;
        if (!explored) alpha = 0.58;
        else if (distance > state.lightRadius) alpha = Math.min(0.42, (distance - state.lightRadius) * 0.09);
        if (alpha > 0.01) {
          ctx.fillStyle = `rgba(6,4,18,${alpha})`;
          ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
        }
      }
    }
    const { cx, cy } = cellCentre(layout, state.player.px, state.player.py);
    const light = ctx.createRadialGradient(cx, cy, cell * 0.4, cx, cy, cell * (state.lightRadius + 1.6));
    light.addColorStop(0, 'rgba(255,205,110,0.20)');
    light.addColorStop(0.65, 'rgba(255,205,110,0.05)');
    light.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, VIEW.topBar, VIEW.mazeWidth, VIEW.height - VIEW.topBar);
    // The exit beacon stays findable through the dark.
    const exitCentre = cellCentre(layout, state.maze.exit.x, state.maze.exit.y);
    drawStar(ctx, exitCentre.cx, exitCentre.cy - cell * 0.52, Math.max(7, cell * 0.2), palette.exit);
    ctx.fillStyle = palette.exit;
    ctx.font = `800 ${Math.max(11, Math.min(17, cell * 0.42))}px Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', exitCentre.cx, exitCentre.cy + cell * 0.72);
  }

  // Click-to-pathfind dotted route.
  if (state.pathTrail.length > 1) {
    ctx.save();
    ctx.fillStyle = '#fff3d6';
    state.pathTrail.forEach((cellPos, i) => {
      if (i === 0) return;
      const { cx, cy } = cellCentre(layout, cellPos.x, cellPos.y);
      ctx.globalAlpha = 0.45 + 0.45 * Math.sin(now / 200 - i * 0.7);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2.4, layout.cell * 0.11), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
  ctx.restore();
}

export function drawDirectionPad(ctx, buttons, palette) {
  const cx = 96;
  const cy = VIEW.height - 100;
  const r = 27;
  const pads = [
    ['pad-up', cx, cy - 54, '▲'], ['pad-down', cx, cy + 54, '▼'],
    ['pad-left', cx - 54, cy, '◀'], ['pad-right', cx + 54, cy, '▶'],
  ];
  ctx.save();
  for (const [id, px, py, glyph] of pads) {
    ctx.fillStyle = 'rgba(14,10,28,0.5)';
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.font = '22px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, px, py + 1);
    buttons.push({ id, x: px - r, y: py - r, w: r * 2, h: r * 2 });
  }
  ctx.restore();
}

export function drawPlayScreen(ctx, state, meta, buttons) {
  const layout = mazeLayout(state);
  drawMazeWorld(ctx, state, layout);
  drawTopBar(ctx, state, meta);
  drawSidePanel(ctx, state, meta);
  drawDirectionPad(ctx, buttons, worldOf(state.levelIndex).palette);
  drawMessageBar(ctx, state);
  drawConfetti(ctx, state);
  if (state.showBigMap) drawBigMapOverlay(ctx, state);
  if (state.paused) drawPauseOverlay(ctx, state, meta, buttons);
}

function overlayPanel(ctx, palette, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,5,20,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = palette.panel;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2.4;
  roundRectPath(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBigMapOverlay(ctx, state) {
  const palette = worldOf(state.levelIndex).palette;
  overlayPanel(ctx, palette, 240, 96, 800, 608);
  ctx.save();
  ctx.fillStyle = palette.text;
  ctx.font = '800 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAP — explored corridors, breadcrumbs, ★ exit', VIEW.width / 2, 142);
  drawMinimap(ctx, state, 300, 168, 680, 452);
  ctx.font = '600 17px Verdana, sans-serif';
  ctx.fillStyle = palette.accent;
  ctx.fillText('Tab or click to close · compass relic reveals the whole map', VIEW.width / 2, 664);
  ctx.restore();
}

function drawPauseOverlay(ctx, state, meta, buttons) {
  const palette = worldOf(state.levelIndex).palette;
  overlayPanel(ctx, palette, 440, 250, 400, 300);
  ctx.save();
  ctx.fillStyle = palette.text;
  ctx.font = '800 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('⏸ PAUSED', VIEW.width / 2, 322);
  ctx.font = '600 18px Verdana, sans-serif';
  ctx.fillStyle = palette.accent;
  ctx.fillText(`Time ${formatClock(state.timeMs / 1000 + state.penaltySeconds)} · steps ${state.steps} · score ${state.score}`, VIEW.width / 2, 362);
  ctx.restore();
  drawButton(ctx, buttons, 'resume', 520, 392, 240, 52, '▶ Resume (P)', palette, { primary: true, hoverId: meta.hoverId });
  drawButton(ctx, buttons, 'restart', 520, 456, 240, 52, '↻ Restart maze (R)', palette, { hoverId: meta.hoverId });
}

export function drawTitleScreen(ctx, meta, buttons) {
  const backdrop = meta.titleState;
  const palette = WORLDS[0].palette;
  const layout = { cell: Math.min(VIEW.width / backdrop.maze.w, VIEW.height / backdrop.maze.h), ox: 0, oy: 0 };
  layout.ox = (VIEW.width - layout.cell * backdrop.maze.w) / 2;
  layout.oy = (VIEW.height - layout.cell * backdrop.maze.h) / 2;
  drawMazeWorld(ctx, backdrop, layout, { noFog: true, still: true });
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,24,0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.shadowColor = 'rgba(255,170,60,0.8)';
  ctx.shadowBlur = 26;
  ctx.font = '900 76px Georgia, serif';
  ctx.fillText(`🏮 ${GAME_TITLE}`, VIEW.width / 2, 108);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'italic 600 23px Georgia, serif';
  ctx.fillText('Guide the lantern-keeper through hedge, frost, grotto and vault — find every glowing exit.', VIEW.width / 2, 150);
  drawDensityStrip(ctx, palette, VIEW.width / 2, 192);

  // Mode buttons
  drawButton(ctx, buttons, 'campaign', 318, 232, 232, 58, '▶ Campaign · 12 mazes', palette, { primary: true, hoverId: meta.hoverId, fontSize: 19 });
  drawButton(ctx, buttons, 'daily', 566, 232, 232, 58, '☀ Daily seed maze', palette, { hoverId: meta.hoverId, fontSize: 19 });
  drawButton(ctx, buttons, 'endless', 814, 232, 232, 58, '∞ Endless depths', palette, { hoverId: meta.hoverId, fontSize: 19 });

  // Level grid: one row per world, stars earned, locks on unreached mazes.
  const gridX = 234;
  const gridY = 308;
  const cellW = 232;
  const cellH = 92;
  LEVELS.forEach((level, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = gridX + col * (cellW + 16) + 84;
    const y = gridY + row * (cellH + 10);
    const worldPalette = WORLDS[level.world].palette;
    const locked = i > meta.progress.unlocked;
    const stars = meta.progress.stars[i] || 0;
    ctx.fillStyle = locked ? 'rgba(20,16,34,0.82)' : worldPalette.panel;
    ctx.strokeStyle = meta.selectedLevel === i ? '#ffd76a' : worldPalette.panelEdge;
    ctx.lineWidth = meta.selectedLevel === i ? 3.4 : 1.8;
    roundRectPath(ctx, x, y, cellW, cellH, 14);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = locked ? 'rgba(255,243,214,0.45)' : worldPalette.text;
    ctx.font = '800 19px Georgia, serif';
    ctx.fillText(`${i + 1}. ${level.name}`, x + 14, y + 28);
    ctx.font = '600 14.5px Verdana, sans-serif';
    ctx.fillStyle = locked ? 'rgba(255,243,214,0.4)' : worldPalette.accent;
    ctx.fillText(`${WORLDS[level.world].name} · ${level.w}×${level.h}`, x + 14, y + 52);
    ctx.font = '20px Verdana, sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.font = locked ? '600 15px Verdana, sans-serif' : '20px Verdana, sans-serif';
    ctx.fillText(locked ? '🔒 finish previous maze' : '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars), x + 14, y + 74);
    if (!locked) buttons.push({ id: `level-${i}`, x, y, w: cellW, h: cellH });
    if (col === 0) {
      ctx.save();
      ctx.translate(gridX + 40, y + cellH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = worldPalette.accent;
      ctx.font = '800 17px Georgia, serif';
      ctx.fillText(WORLDS[level.world].name.split(' ')[0].toUpperCase(), 0, 0);
      ctx.restore();
    }
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,243,214,0.92)';
  ctx.font = '600 17px Verdana, sans-serif';
  const totalStars = Object.values(meta.progress.stars).reduce((a, b) => a + b, 0);
  ctx.fillText(`WASD/arrows or click-to-pathfind · Tab map · H help · P pause · M mute      ★ ${totalStars}/36 · best score ${meta.progress.bestScore}`, VIEW.width / 2, 752);
  ctx.restore();
  drawButton(ctx, buttons, 'help', VIEW.width - 176, 18, 152, 44, '? How to play', palette, { hoverId: meta.hoverId, fontSize: 18 });
}

export function drawHelpScreen(ctx, meta, buttons) {
  const palette = WORLDS[meta.helpWorld || 0].palette;
  ctx.save();
  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '900 52px Georgia, serif';
  ctx.fillText('HOW TO PLAY', VIEW.width / 2, 76);
  ctx.fillStyle = palette.text;
  ctx.font = '600 20px Verdana, sans-serif';
  ctx.fillText(GAME_TAGLINE, VIEW.width / 2, 114);
  ctx.textAlign = 'left';
  ctx.font = '600 19px Verdana, sans-serif';
  const left = [
    '🏮 You are the lantern-keeper. Reach the glowing',
    '     EXIT gate in each maze before your hearts run out.',
    '',
    '⌨  WASD / arrow keys walk — hold to keep going,',
    '     taps are buffered so turns feel instant.',
    '🖱  Click any corridor to pathfind there along a',
    '     dotted trail; click again (or walk) to cancel.',
    '👆 Swipe, or tap the direction pad, on touch screens.',
    '',
    '⏱  Every run is timed and step-counted. Beat par',
    '     time and gather secret gems to earn ★★★.',
    '🗺  The map fills in as you explore; breadcrumbs',
    '     mark your route. Tab opens the big map.',
    '◉  Sentry wisps hunt on sight — break line of',
    '     distance or they cost you a heart.',
  ];
  left.forEach((line, i) => ctx.fillText(line, 84, 176 + i * 33));
  ctx.fillStyle = palette.accent;
  ctx.font = '800 22px Georgia, serif';
  ctx.fillText('TOOLS & TROUBLE', 760, 176);
  ctx.font = '600 18.5px Verdana, sans-serif';
  Object.values(FEATURE_INFO).forEach((info, i) => {
    ctx.fillStyle = palette.text;
    ctx.fillText(`${info.glyph}  ${info.label} — ${info.blurb}`, 760, 220 + i * 40);
  });
  ctx.fillStyle = 'rgba(255,243,214,0.85)';
  ctx.font = '600 17px Verdana, sans-serif';
  ctx.fillText('P pause · R restart · M mute · H / Esc back', 84, 742);
  ctx.restore();
  drawButton(ctx, buttons, 'help-back', VIEW.width / 2 - 130, 712, 260, 54, '← Back (H)', palette, { primary: true, hoverId: meta.hoverId });
}

export function drawFinishScreen(ctx, state, meta, buttons, kind) {
  drawPlayScreen(ctx, state, meta, []);
  const palette = worldOf(state.levelIndex).palette;
  const finish = state.finished;
  overlayPanel(ctx, palette, 340, 104, 600, 592);
  ctx.save();
  ctx.textAlign = 'center';
  if (kind === 'complete' || kind === 'victory') {
    ctx.fillStyle = '#ffd76a';
    ctx.font = '900 46px Georgia, serif';
    ctx.fillText(kind === 'victory' ? '🏆 KEEPER OF STARFALL!' : '★ EXIT REACHED! ★', VIEW.width / 2, 190);
    ctx.font = '64px Verdana, sans-serif';
    for (let i = 0; i < 3; i++) {
      const earned = finish && i < finish.stars;
      ctx.fillStyle = earned ? '#ffd76a' : 'rgba(255,243,214,0.3)';
      ctx.shadowColor = earned ? '#ffb347' : 'transparent';
      ctx.shadowBlur = earned ? 22 : 0;
      ctx.fillText('★', VIEW.width / 2 + (i - 1) * 92, 268);
    }
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = '#ff8f8f';
    ctx.font = '900 46px Georgia, serif';
    ctx.fillText('🕯 THE LANTERN WENT OUT', VIEW.width / 2, 198);
    ctx.fillStyle = palette.text;
    ctx.font = '600 20px Verdana, sans-serif';
    ctx.fillText('Traps and sentry wisps cost every heart. The maze remembers — try again!', VIEW.width / 2, 244);
  }
  if (finish) {
    ctx.font = '600 21px Verdana, sans-serif';
    ctx.fillStyle = palette.text;
    const rows = [
      [`Maze`, `${state.levelIndex + 1}/12 · ${finish.levelName}`],
      [`⏱ Time`, `${formatClock(finish.seconds)}  (par ${formatClock(finish.parSeconds)}${finish.fastEnough ? ' ✓' : ''})`],
      [`👣 Steps`, `${finish.steps}  (par ${finish.parSteps})`],
      [`◆ Secret gems`, `${finish.gems}/${finish.gemTotal}${finish.thorough ? ' ✓' : ''}`],
      [`♥ Hearts left`, `${finish.heartsLeft}`],
      [`Score`, `${state.score}  ·  ${finish.rankTitle}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 330 + i * 40;
      ctx.textAlign = 'left';
      ctx.fillStyle = palette.accent;
      ctx.fillText(label, 440, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = palette.text;
      ctx.fillText(value, 840, y);
    });
  }
  ctx.restore();
  const isLast = state.levelIndex >= LEVELS.length - 1;
  if (kind === 'over') {
    drawButton(ctx, buttons, 'retry', 470, 560, 340, 56, '↻ Retry this maze (Enter)', palette, { primary: true, hoverId: meta.hoverId });
  } else if (kind === 'victory' || (isLast && state.mode === 'campaign')) {
    drawButton(ctx, buttons, 'endless-next', 470, 560, 340, 56, '∞ Continue: endless depths', palette, { primary: true, hoverId: meta.hoverId });
  } else {
    drawButton(ctx, buttons, 'next', 470, 560, 340, 56, state.mode === 'endless' ? '▶ Deeper maze (Enter)' : '▶ Next maze (Enter)', palette, { primary: true, hoverId: meta.hoverId });
  }
  drawButton(ctx, buttons, 'replay', 470, 628, 164, 48, '↻ Replay', palette, { hoverId: meta.hoverId, fontSize: 18 });
  drawButton(ctx, buttons, 'title', 646, 628, 164, 48, '⌂ Title', palette, { hoverId: meta.hoverId, fontSize: 18 });
  drawConfetti(ctx, state);
}
