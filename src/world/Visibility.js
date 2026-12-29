import { CONFIG } from '../config.js';
import { blocksSightTile } from './TileTypes.js';

/**
 * Computes line-of-sight visibility, fog-of-war exploration memory, and
 * warm distance-based Diablo-style torchlight falloff on the top-down grid.
 */
export function computeVisibility(map, originX, originY, radius = CONFIG.FOV_RADIUS) {
  map.visible.fill(0);
  map.lightLevel.fill(0);

  const ox = Math.floor(originX);
  const oy = Math.floor(originY);

  const minX = Math.max(0, ox - radius);
  const maxX = Math.min(map.width - 1, ox + radius);
  const minY = Math.max(0, oy - radius);
  const maxY = Math.min(map.height - 1, oy + radius);

  // Mark player's own tile visible
  if (map.inBounds(ox, oy)) {
    const selfIdx = map.idx(ox, oy);
    map.visible[selfIdx] = 1;
    map.explored[selfIdx] = 1;
    map.lightLevel[selfIdx] = 1;
  }

  for (let ty = minY; ty <= maxY; ty++) {
    for (let tx = minX; tx <= maxX; tx++) {
      const dist = Math.hypot(tx + 0.5 - originX, ty + 0.5 - originY);
      if (dist > radius + 0.4) continue;

      if (hasLineOfSight(map, ox, oy, tx, ty)) {
        const index = map.idx(tx, ty);
        map.visible[index] = 1;
        map.explored[index] = 1;
        const falloff = Math.max(0.18, 1 - dist / (radius + 0.5));
        map.lightLevel[index] = Math.min(1, Math.pow(falloff, 0.85));
      }
    }
  }

  // Add soft warm illumination around visible wall torches
  for (const torch of map.torches) {
    const tx = Math.floor(torch.x);
    const ty = Math.floor(torch.y);
    if (!map.inBounds(tx, ty) || !map.visible[map.idx(tx, ty)]) continue;

    const tRadius = 3.5;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (!map.inBounds(nx, ny)) continue;
        const idx = map.idx(nx, ny);
        if (!map.visible[idx]) continue;
        const d = Math.hypot(dx, dy);
        if (d < tRadius) {
          const boost = (1 - d / tRadius) * 0.45;
          map.lightLevel[idx] = Math.min(1, map.lightLevel[idx] + boost);
        }
      }
    }
  }
}

function hasLineOfSight(map, x0, y0, x1, y1) {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (x !== x1 || y !== y1) {
    // Intermediate blockers occlude anything strictly behind them,
    // while the blocking wall/closed door tile itself remains visible.
    if ((x !== x0 || y !== y0) && blocksSightTile(map.getTile(x, y))) {
      return false;
    }
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
  return true;
}

/**
 * Continuous world-space line-of-sight check between two entity positions.
 * Blocked by walls, void, pillars, and CLOSED doors (but NOT open doors or low furniture).
 * Also blocks diagonal peeking between two orthogonal sight-blocking tiles.
 */
export function hasWorldLineOfSight(map, x0, y0, x1, y1) {
  if (!map) return false;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return true;

  const steps = Math.max(4, Math.ceil(dist * 8));
  let prevTx = Math.floor(x0);
  let prevTy = Math.floor(y0);

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = x0 + dx * t;
    const sy = y0 + dy * t;
    const tx = Math.floor(sx);
    const ty = Math.floor(sy);

    if (!map.inBounds(tx, ty)) return false;
    if (blocksSightTile(map.getTile(tx, ty))) return false;

    // Block diagonal corner-cutting between two orthogonal walls / closed doors
    if (tx !== prevTx && ty !== prevTy) {
      if (
        blocksSightTile(map.getTile(tx, prevTy)) &&
        blocksSightTile(map.getTile(prevTx, ty))
      ) {
        return false;
      }
    }

    prevTx = tx;
    prevTy = ty;
  }
  return true;
}

