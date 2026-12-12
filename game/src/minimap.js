// Lantern Depths — the map that fills as you go. Unexplored cells stay dark,
// explored corridors and walls appear, the breadcrumb trail shows where the
// keeper has walked, and the exit star, key, gems and sentries mark what is
// worth finding. A compass relic reveals the whole map for a few seconds.

import { worldOf } from './config.js';
import { cellKey, featureAt, isWall } from './maze-gen.js';

export function drawMinimap(ctx, state, x, y, width, height, options = {}) {
  const { maze } = state;
  const palette = worldOf(state.levelIndex).palette;
  const revealAll = state.compassMs > 0 || options.revealAll;
  const cell = Math.min(width / maze.w, height / maze.h);
  const mapW = cell * maze.w;
  const mapH = cell * maze.h;
  const ox = x + (width - mapW) / 2;
  const oy = y + (height - mapH) / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  roundRectPath(ctx, x - 6, y - 6, width + 12, height + 12, 10);
  ctx.fill();
  ctx.strokeStyle = palette.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      const explored = revealAll || state.explored.has(cellKey(cx, cy));
      const px = ox + cx * cell;
      const py = oy + cy * cell;
      if (!explored) {
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(px, py, cell, cell);
        continue;
      }
      if (isWall(maze, cx, cy)) {
        ctx.fillStyle = palette.wall;
        ctx.fillRect(px, py, cell, cell);
      } else if (state.collapsed.has(cellKey(cx, cy))) {
        ctx.fillStyle = '#0a0a12';
        ctx.fillRect(px, py, cell, cell);
      } else {
        ctx.fillStyle = palette.floorSpeck;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(px, py, cell, cell);
        ctx.globalAlpha = 1;
      }
      const feature = featureAt(maze, cx, cy);
      if (feature && !state.collected.has(cellKey(cx, cy))) {
        const marks = { key: '#ffd76a', gem: '#7df2ff', gate: '#ff9d5c', rune: '#c9a7ff', compass: '#9dffd9', oil: '#ffb347', heart: '#ff7d9c', trap: '#ff5c5c' };
        if (marks[feature.type] && (revealAll || feature.type === 'key' || feature.type === 'gate')) {
          ctx.fillStyle = marks[feature.type];
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, Math.max(1.6, cell * 0.24), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Breadcrumb trail: the route walked so far, fading with age.
  ctx.lineCap = 'round';
  state.breadcrumbs.forEach((key, i) => {
    const [bx, by] = key.split(',').map(Number);
    const age = state.breadcrumbs.length - i;
    ctx.fillStyle = `rgba(255,214,120,${Math.max(0.14, 0.85 - age * 0.012)})`;
    ctx.beginPath();
    ctx.arc(ox + (bx + 0.5) * cell, oy + (by + 0.5) * cell, Math.max(1.3, cell * 0.16), 0, Math.PI * 2);
    ctx.fill();
  });

  // Exit star: always marked, pulsing, so the way out is worth finding.
  const pulse = 1 + Math.sin(performance.now() / 260) * 0.22;
  drawStar(ctx, ox + (maze.exit.x + 0.5) * cell, oy + (maze.exit.y + 0.5) * cell,
    Math.max(4, cell * 0.52) * pulse, palette.exit);

  for (const sentry of state.sentries) {
    if (!revealAll && !state.explored.has(cellKey(sentry.x, sentry.y))) continue;
    ctx.fillStyle = sentry.alert ? '#ff5c5c' : '#b78cff';
    ctx.beginPath();
    ctx.arc(ox + (sentry.x + 0.5) * cell, oy + (sentry.y + 0.5) * cell, Math.max(2, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Keeper marker with a soft halo.
  const kx = ox + (state.player.px + 0.5) * cell;
  const ky = oy + (state.player.py + 0.5) * cell;
  ctx.fillStyle = 'rgba(255,214,120,0.3)';
  ctx.beginPath(); ctx.arc(kx, ky, Math.max(5, cell * 0.8), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.strokeStyle = '#b97a1e';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(kx, ky, Math.max(2.6, cell * 0.36), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  return { ox, oy, cell };
}

export function drawStar(ctx, cx, cy, radius, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.shadowColor = colour;
  ctx.shadowBlur = radius * 1.4;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.46;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
