import { findPath } from '../world/Pathfinding.js';
import { isSolidTile, TILE } from '../world/TileTypes.js';

const COLLECTIBLE_LOOT_KINDS = new Set(['gold', 'hp_potion', 'mp_potion', 'ration']);

/**
 * Non-combat Familiar companion (e.g., Corval's Find Familiar cat, Ash).
 *
 * - Completely immune to attacks and ignored by Skitterwidgets & Kiddywidgets.
 * - Glides freely across furniture (beds, desks, tables, bookcases, crates)
 *   while respecting walls, pillars, and closed doors.
 * - Automatically trots out to gather nearby gold, potions, and rations
 *   (strictly leaving lost books/tomes untouched for the hero).
 * - Follows the hero while moving, and playfully explores nearby spots
 *   (even hopping onto furniture) when the hero is idle.
 */
export class Familiar {
  constructor(x, y, spec) {
    this.kind = spec.kind || 'ash';
    this.sitKind = spec.sitKind || this.kind;
    this.name = spec.name || 'Ash';
    this.x = x;
    this.y = y;
    this.radius = 0.16;
    this.facingAngle = Math.PI / 2;

    this.fetchSpeed = spec.fetchSpeed || 5.25;
    this.followSpeed = spec.followSpeed || 4.6;
    this.wanderSpeed = spec.wanderSpeed || 2.25;

    this.life = spec.duration || 120;
    this.maxLife = this.life;
    this.age = 0;
    this.dead = false;
    this.expired = false;

    this.animPhase = 0;
    this.isMoving = false;
    this.isSitting = false;
    this.onFurniture = false;
    this._stillTimer = 0;

    // Player idle tracking
    this._lastPlayerX = x;
    this._lastPlayerY = y;
    this._playerIdleTime = 0;

    // Navigation & playful idle-wander state
    this.path = [];
    this.pathGoalKey = '';
    this.repathTimer = 0;
    this._wanderTarget = null;
    this._wanderPauseTimer = 0.8 + Math.random() * 1.1;
    this._pickupFlash = 0;
  }

  _collides(cx, cy, map) {
    if (map.collidesWithStructure) {
      return map.collidesWithStructure(cx, cy, this.radius);
    }
    const r = this.radius;
    const corners = [
      [cx - r, cy - r],
      [cx + r, cy - r],
      [cx - r, cy + r],
      [cx + r, cy + r],
    ];
    for (const [px, py] of corners) {
      const tile = map.getTile(Math.floor(px), Math.floor(py));
      if (tile !== TILE.FURNITURE && isSolidTile(tile)) {
        return true;
      }
    }
    return false;
  }

  _isStructureWalkableTile(tx, ty, map) {
    if (!map.inBounds(tx, ty)) return false;
    const tile = map.getTile(tx, ty);
    return (
      tile !== TILE.VOID &&
      tile !== TILE.WALL &&
      tile !== TILE.PILLAR &&
      tile !== TILE.DOOR_CLOSED
    );
  }

  _hasClearStructureLine(x0, y0, x1, y1, map) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) return true;
    const steps = Math.max(4, Math.ceil(dist * 5));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (this._collides(x0 + dx * t, y0 + dy * t, map)) {
        return false;
      }
    }
    return true;
  }

  _moveDirect(destX, destY, speed, dt, map) {
    const dx = destX - this.x;
    const dy = destY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.04) return false;

    const nx = dx / dist;
    const ny = dy / dist;
    this.facingAngle = Math.atan2(ny, nx);

    const step = Math.min(dist, speed * dt);
    const stepX = nx * step;
    const stepY = ny * step;
    let moved = false;

    if (!this._collides(this.x + stepX, this.y, map)) {
      this.x += stepX;
      moved = true;
    }
    if (!this._collides(this.x, this.y + stepY, map)) {
      this.y += stepY;
      moved = true;
    }
    return moved;
  }

  _navigateTo(destX, destY, speed, dt, map) {
    if (this._hasClearStructureLine(this.x, this.y, destX, destY, map)) {
      this.path = [];
      this.pathGoalKey = '';
      return this._moveDirect(destX, destY, speed, dt, map);
    }

    const sx = Math.floor(this.x);
    const sy = Math.floor(this.y);
    const gx = Math.floor(destX);
    const gy = Math.floor(destY);
    if (!this._isStructureWalkableTile(gx, gy, map)) {
      return false;
    }

    const goalKey = `${gx},${gy}`;
    this.repathTimer = Math.max(0, this.repathTimer - dt);
    if (this.path.length === 0 || this.pathGoalKey !== goalKey || this.repathTimer <= 0) {
      this.path = findPath(map, sx, sy, gx, gy, false, true);
      this.pathGoalKey = goalKey;
      this.repathTimer = 0.3;
    }

    while (this.path.length > 0) {
      const wp = this.path[0];
      if (Math.hypot(wp.x - this.x, wp.y - this.y) <= 0.34) {
        this.path.shift();
      } else {
        break;
      }
    }
    if (
      this.path.length >= 2 &&
      this._hasClearStructureLine(this.x, this.y, this.path[1].x, this.path[1].y, map)
    ) {
      this.path.shift();
    }

    if (this.path.length > 0) {
      const wp = this.path[0];
      return this._moveDirect(wp.x, wp.y, speed, dt, map);
    }
    return false;
  }

  repositionNear(player, map) {
    const ptx = Math.floor(player.x);
    const pty = Math.floor(player.y);
    const offsets = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 0],
    ];
    for (const [ox, oy] of offsets) {
      const nx = ptx + ox;
      const ny = pty + oy;
      if (this._isStructureWalkableTile(nx, ny, map)) {
        this.x = nx + 0.5;
        this.y = ny + 0.5;
        this.path = [];
        this.pathGoalKey = '';
        this._wanderTarget = null;
        this.isSitting = false;
        this._stillTimer = 0;
        this._lastPlayerX = player.x;
        this._lastPlayerY = player.y;
        return;
      }
    }
    this.x = player.x;
    this.y = player.y;
    this.path = [];
  }

  _findBestCollectible(player, map, loot) {
    if (!loot || loot.length === 0) return null;
    const sx = Math.floor(this.x);
    const sy = Math.floor(this.y);
    let best = null;
    let bestScore = Infinity;

    for (let i = 0; i < loot.length; i++) {
      const item = loot[i];
      if (!item || !COLLECTIBLE_LOOT_KINDS.has(item.kind)) continue;
      const ix = Math.floor(item.x);
      const iy = Math.floor(item.y);
      if (!this._isStructureWalkableTile(ix, iy, map)) continue;
      if (!map.explored[map.idx(ix, iy)]) continue;

      const distFromPlayer = Math.hypot(item.x - player.x, item.y - player.y);
      const distFromAsh = Math.hypot(item.x - this.x, item.y - this.y);
      if (distFromPlayer > 11.5 && distFromAsh > 9.0) continue;

      const score = distFromAsh + distFromPlayer * 0.25;
      if (score >= bestScore) continue;

      // Ensure Ash can actually reach it without passing through a closed door or wall
      const reachable =
        this._hasClearStructureLine(this.x, this.y, item.x, item.y, map) ||
        findPath(map, sx, sy, ix, iy, false, true).length > 0;
      if (!reachable) continue;

      bestScore = score;
      best = { index: i, item };
    }
    return best;
  }

  _pickNearbyWanderSpot(player, map) {
    const sx = Math.floor(this.x);
    const sy = Math.floor(this.y);

    // Cats love claiming a nearby bed, desk, or table (~40% chance when nearby furniture exists)
    if (map.furniture && map.furniture.length > 0 && Math.random() < 0.42) {
      const perches = [];
      for (const f of map.furniture) {
        if (!f.solid || !f.hitbox) continue;
        const cx = (f.hitbox.minX + f.hitbox.maxX) * 0.5;
        const cy = (f.hitbox.minY + f.hitbox.maxY) * 0.5;
        const d = Math.hypot(cx - player.x, cy - player.y);
        if (d < 0.7 || d > 3.2) continue;
        const tx = Math.floor(cx);
        const ty = Math.floor(cy);
        if (!this._isStructureWalkableTile(tx, ty, map)) continue;
        if (!map.explored[map.idx(tx, ty)]) continue;
        if (this._collides(cx, cy, map)) continue;
        perches.push({ x: cx, y: cy, tx, ty, isFurniture: true });
      }
      if (perches.length > 0) {
        const pick = perches[Math.floor(Math.random() * perches.length)];
        const reachable =
          this._hasClearStructureLine(this.x, this.y, pick.x, pick.y, map) ||
          findPath(map, sx, sy, pick.tx, pick.ty, false, true).length > 0;
        if (reachable) {
          return { x: pick.x, y: pick.y, isFurniture: true };
        }
      }
    }

    for (let attempt = 0; attempt < 16; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 0.85 + Math.random() * 2.05;
      const wx = player.x + Math.cos(angle) * dist;
      const wy = player.y + Math.sin(angle) * dist;
      const tx = Math.floor(wx);
      const ty = Math.floor(wy);
      if (!this._isStructureWalkableTile(tx, ty, map)) continue;
      if (!map.explored[map.idx(tx, ty)]) continue;
      if (this._collides(wx, wy, map)) continue;

      const reachable =
        this._hasClearStructureLine(this.x, this.y, wx, wy, map) ||
        findPath(map, sx, sy, tx, ty, false, true).length > 0;
      if (reachable) {
        return { x: wx, y: wy, isFurniture: map.getTile(tx, ty) === TILE.FURNITURE };
      }
    }
    return null;
  }

  update(dt, player, map, loot, onCollectLoot, onTeleportRejoin = null) {
    if (this.dead) return;

    this.age += dt;
    this.life -= dt;
    if (this._pickupFlash > 0) this._pickupFlash = Math.max(0, this._pickupFlash - dt);

    if (this.life <= 0) {
      this.life = 0;
      this.dead = true;
      this.expired = true;
      return;
    }

    // Track whether the hero is moving or idling
    const playerMoved = Math.hypot(player.x - this._lastPlayerX, player.y - this._lastPlayerY);
    this._lastPlayerX = player.x;
    this._lastPlayerY = player.y;
    if (playerMoved > 0.025) {
      this._playerIdleTime = 0;
      this._wanderTarget = null;
    } else {
      this._playerIdleTime += dt;
    }

    const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);
    if (distToPlayer > 12.5) {
      const oldX = this.x;
      const oldY = this.y;
      this.repositionNear(player, map);
      if (onTeleportRejoin) onTeleportRejoin(oldX, oldY, this.x, this.y);
      return;
    }

    let moved = false;

    // Priority 1: Fetch nearby collectible gold, potions, and rations (never books!)
    const targetLoot = this._findBestCollectible(player, map, loot);
    if (targetLoot) {
      this._wanderTarget = null;
      const { item } = targetLoot;
      const distLoot = Math.hypot(item.x - this.x, item.y - this.y);
      if (distLoot <= 0.56) {
        this._pickupFlash = 0.35;
        if (onCollectLoot) {
          onCollectLoot(targetLoot.index, item, this);
        }
      } else {
        moved = this._navigateTo(item.x, item.y, this.fetchSpeed, dt, map);
      }
    } else if (this._playerIdleTime < 0.65 || distToPlayer > 3.1) {
      // Priority 2: Follow closely beside/behind the hero
      this._wanderTarget = null;
      if (distToPlayer > 1.35) {
        const speed = distToPlayer > 3.5 ? this.fetchSpeed : this.followSpeed;
        moved = this._navigateTo(player.x, player.y, speed, dt, map);
        if (!moved && distToPlayer > 5.5) {
          // Closed door separated hero and familiar — misty-hop back to hero
          const oldX = this.x;
          const oldY = this.y;
          this.repositionNear(player, map);
          if (onTeleportRejoin) onTeleportRejoin(oldX, oldY, this.x, this.y);
          return;
        }
      }
    } else {
      // Priority 3: Hero is idle — playfully wander around nearby (and lounge on furniture!)
      if (!this._wanderTarget) {
        this._wanderPauseTimer -= dt;
        if (this._wanderPauseTimer <= 0) {
          this._wanderTarget = this._pickNearbyWanderSpot(player, map);
          this._wanderPauseTimer = 1.6 + Math.random() * 1.8;
        }
      } else {
        const dWander = Math.hypot(this._wanderTarget.x - this.x, this._wanderTarget.y - this.y);
        if (dWander <= 0.25) {
          const loungedOnFurniture = Boolean(this._wanderTarget.isFurniture);
          this._wanderTarget = null;
          // Lounge a bit longer when perched cozily on a bed, desk, or table
          this._wanderPauseTimer = loungedOnFurniture
            ? 2.6 + Math.random() * 2.2
            : 1.6 + Math.random() * 1.9;
        } else {
          moved = this._navigateTo(this._wanderTarget.x, this._wanderTarget.y, this.wanderSpeed, dt, map);
          if (!moved) {
            this._wanderTarget = null;
            this._wanderPauseTimer = 0.9;
          }
        }
      }
    }

    const curTx = Math.floor(this.x);
    const curTy = Math.floor(this.y);
    this.onFurniture = map.inBounds(curTx, curTy) && map.getTile(curTx, curTy) === TILE.FURNITURE;
    this.isMoving = moved;

    if (moved) {
      this._stillTimer = 0;
      this.isSitting = false;
    } else {
      this._stillTimer += dt;
      const sitDelay = this.onFurniture ? 0.14 : 0.34;
      if (this._stillTimer >= sitDelay) {
        this.isSitting = true;
      }
    }

    this.animPhase += dt * (moved ? 11.5 : 2.4);
  }
}
