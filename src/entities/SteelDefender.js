import { findPath } from '../world/Pathfinding.js';
import { isSolidTile } from '../world/TileTypes.js';
import { hasWorldLineOfSight } from '../world/Visibility.js';

/**
 * Wizbang Coppertop-Bronzebeard's Steel Defender: K-9.
 * Armed with Force-Empowered Rend, fast 40-ft gallop speed, smart A* open-path
 * navigation (never chasing through walls or closed doors), and an impeccably
 * polite British voice module.
 */
export class SteelDefender {
  constructor(x, y, playerLevel = 1, duration = 28.0) {
    this.kind = 'k9';
    this.name = 'K-9';
    this.x = x;
    this.y = y;
    this.radius = 0.22;
    this.facingAngle = -Math.PI / 2;

    this.maxHp = 50 + (playerLevel - 1) * 14;
    this.hp = this.maxHp;
    this.speed = 5.55;
    this.minDamage = 11 + (playerLevel - 1) * 3;
    this.maxDamage = 17 + (playerLevel - 1) * 4;
    this.attackRange = 0.95;
    this.attackCooldownMax = 0.78;
    this.attackCooldown = 0.15;

    this.life = duration;
    this.maxLife = duration;
    this.aegisTimer = 0;
    this.hitFlash = 0;
    this.biteFlash = 0;
    this.animPhase = 0;
    this.barkTimer = 2.6;
    this.dead = false;
    this.expired = false;

    // Navigation & anti-stuck state
    this.path = [];
    this.pathGoalKey = '';
    this.currentTarget = null;
    this.targetScanTimer = 0;
    this.repathTimer = 0;
    this.stuckTimer = 0;
    this.stuckChecks = 0;
    this.lastCheckX = x;
    this.lastCheckY = y;
  }

  get hasAegis() {
    return this.aegisTimer > 0 && !this.dead;
  }

  recallToPlayer(player, map, aegisDuration = 5.5) {
    if (this.dead) return;
    this._rejoinPlayer(player, map);
    this.aegisTimer = Math.max(this.aegisTimer, aegisDuration);
    this.life = Math.min(this.maxLife, this.life + 4.0);
  }

  heal(amount) {
    if (this.dead || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + Math.round(amount));
    return Math.round(this.hp - before);
  }

  takeDamage(amount) {
    if (this.dead) return false;
    const finalDmg = this.hasAegis ? Math.max(1, Math.round(amount * 0.5)) : amount;
    this.hp = Math.max(0, this.hp - finalDmg);
    this.hitFlash = 0.16;
    if (this.hp <= 0) {
      this.dead = true;
      return true;
    }
    return false;
  }

  _collides(cx, cy, map) {
    if (map.collidesWithSolid) {
      return map.collidesWithSolid(cx, cy, this.radius);
    }
    const r = this.radius;
    const checks = [
      [cx - r, cy - r],
      [cx + r, cy - r],
      [cx - r, cy + r],
      [cx + r, cy + r],
    ];
    for (const [px, py] of checks) {
      if (isSolidTile(map.getTile(Math.floor(px), Math.floor(py)))) {
        return true;
      }
    }
    return false;
  }

  /**
   * Checks whether K-9's full body width can walk in a straight line from
   * (x0, y0) to (x1, y1) without hitting walls, pillars, furniture, or closed doors.
   */
  _hasClearWalkLine(x0, y0, x1, y1, map) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) return true;

    const steps = Math.max(4, Math.ceil(dist * 6));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = x0 + dx * t;
      const sy = y0 + dy * t;
      if (this._collides(sx, sy, map)) {
        return false;
      }
    }
    return true;
  }

  _moveDirect(tx, ty, dt, map) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.04) return false;
    const nx = dx / dist;
    const ny = dy / dist;
    this.facingAngle = Math.atan2(ny, nx);
    const step = Math.min(dist, this.speed * dt);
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

  _findNearbyWalkableTile(tx, ty, map) {
    const baseTx = Math.floor(tx);
    const baseTy = Math.floor(ty);
    if (map.inBounds(baseTx, baseTy) && !isSolidTile(map.getTile(baseTx, baseTy))) {
      return { x: baseTx, y: baseTy };
    }
    const offsets = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [-1, 1], [1, -1], [-1, -1],
    ];
    for (const [ox, oy] of offsets) {
      const nx = baseTx + ox;
      const ny = baseTy + oy;
      if (map.inBounds(nx, ny) && !isSolidTile(map.getTile(nx, ny))) {
        return { x: nx, y: ny };
      }
    }
    return null;
  }

  _rejoinPlayer(player, map) {
    const ptx = Math.floor(player.x);
    const pty = Math.floor(player.y);
    const offsets = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 0],
    ];
    for (const [ox, oy] of offsets) {
      const nx = ptx + ox;
      const ny = pty + oy;
      if (map.inBounds(nx, ny) && !isSolidTile(map.getTile(nx, ny))) {
        this.x = nx + 0.5;
        this.y = ny + 0.5;
        this.path = [];
        this.pathGoalKey = '';
        this.currentTarget = null;
        this.targetScanTimer = 0;
        this.stuckTimer = 0;
        this.stuckChecks = 0;
        this.lastCheckX = this.x;
        this.lastCheckY = this.y;
        return;
      }
    }
  }

  _navigateTo(destX, destY, dt, map, player, precomputedPath = null) {
    // Straight unobstructed shot? Move directly without tile-center zigzag.
    if (this._hasClearWalkLine(this.x, this.y, destX, destY, map)) {
      this.path = [];
      this.pathGoalKey = '';
      this._moveDirect(destX, destY, dt, map);
      return true;
    }

    const goalTile = this._findNearbyWalkableTile(destX, destY, map);
    if (!goalTile) return false;

    const sx = Math.floor(this.x);
    const sy = Math.floor(this.y);
    const goalKey = `${goalTile.x},${goalTile.y}`;

    if (precomputedPath && precomputedPath.length > 0) {
      this.path = precomputedPath.slice();
      this.pathGoalKey = goalKey;
      this.repathTimer = 0.24;
    } else if (this.repathTimer <= 0 || this.pathGoalKey !== goalKey || this.path.length === 0) {
      this.path = findPath(map, sx, sy, goalTile.x, goalTile.y, false);
      this.pathGoalKey = goalKey;
      this.repathTimer = 0.24;
    }

    if (this.path.length === 0) {
      // No open path (e.g., closed door or solid wall separating K-9)
      if (player && Math.hypot(player.x - this.x, player.y - this.y) > 5.5) {
        this._rejoinPlayer(player, map);
      }
      return false;
    }

    // Pop any waypoint K-9 has already reached (findPath already returns centered world coords)
    while (this.path.length > 0) {
      const wp = this.path[0];
      if (Math.hypot(wp.x - this.x, wp.y - this.y) <= 0.28) {
        this.path.shift();
      } else {
        break;
      }
    }
    if (
      this.path.length >= 2 &&
      this._hasClearWalkLine(this.x, this.y, this.path[1].x, this.path[1].y, map)
    ) {
      this.path.shift();
    }

    if (this.path.length === 0) {
      this._moveDirect(destX, destY, dt, map);
      return true;
    }

    const next = this.path[0];
    const moved = this._moveDirect(next.x, next.y, dt, map);
    if (!moved) {
      const cx = Math.floor(this.x) + 0.5;
      const cy = Math.floor(this.y) + 0.5;
      this._moveDirect(cx, cy, dt, map);
      this.repathTimer = 0;
    }
    return true;
  }

  _selectReachableTarget(player, targets, map) {
    const sx = Math.floor(this.x);
    const sy = Math.floor(this.y);
    let bestTarget = null;
    let bestPath = null;
    let bestScore = Infinity;

    for (const foe of targets) {
      if (foe.dead) continue;
      const fx = Math.floor(foe.x);
      const fy = Math.floor(foe.y);
      if (!map.inBounds(fx, fy)) continue;

      // Never target enemies hidden in unopened or adjacent rooms behind walls / closed doors
      const visible = map.visible[map.idx(fx, fy)] === 1;
      if (!visible || !hasWorldLineOfSight(map, this.x, this.y, foe.x, foe.y)) continue;

      const dK9 = Math.hypot(foe.x - this.x, foe.y - this.y);
      const dHero = Math.hypot(foe.x - player.x, foe.y - player.y);
      if (dK9 > 9.0 && dHero > 9.0) continue;

      let pathDist = dK9;
      let path = null;

      if (!this._hasClearWalkLine(this.x, this.y, foe.x, foe.y, map)) {
        const goalTile = this._findNearbyWalkableTile(foe.x, foe.y, map);
        if (!goalTile) continue;
        if (sx === goalTile.x && sy === goalTile.y) {
          pathDist = dK9;
        } else {
          // Only chase targets reachable through OPEN doorways/hallways
          path = findPath(map, sx, sy, goalTile.x, goalTile.y, false);
          if (path.length === 0 || path.length > 13) continue;
          pathDist = path.length;
        }
      }

      const score = pathDist + (foe.isNest ? 1.2 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestTarget = foe;
        bestPath = path;
      }
    }

    return { target: bestTarget, path: bestPath };
  }

  _updateStuckRecovery(dt, isTryingToMove, player, map) {
    if (!isTryingToMove) {
      this.stuckTimer = 0;
      this.stuckChecks = 0;
      this.lastCheckX = this.x;
      this.lastCheckY = this.y;
      return;
    }

    this.stuckTimer += dt;
    if (this.stuckTimer < 0.45) return;

    const moved = Math.hypot(this.x - this.lastCheckX, this.y - this.lastCheckY);
    this.lastCheckX = this.x;
    this.lastCheckY = this.y;
    this.stuckTimer = 0;

    if (moved < 0.12) {
      this.stuckChecks++;
      this.path = [];
      this.pathGoalKey = '';
      this.currentTarget = null;
      this.targetScanTimer = 0;
      this.repathTimer = 0;
      if (this.stuckChecks >= 2) {
        this._rejoinPlayer(player, map);
      }
    } else {
      this.stuckChecks = 0;
    }
  }

  update(dt, player, targets, map, onAttackTarget) {
    if (this.dead) return;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.biteFlash > 0) this.biteFlash = Math.max(0, this.biteFlash - dt);
    if (this.aegisTimer > 0) this.aegisTimer = Math.max(0, this.aegisTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.barkTimer > 0) this.barkTimer = Math.max(0, this.barkTimer - dt);
    if (this.repathTimer > 0) this.repathTimer = Math.max(0, this.repathTimer - dt);
    if (this.targetScanTimer > 0) this.targetScanTimer = Math.max(0, this.targetScanTimer - dt);

    this.animPhase += dt * 11;
    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      this.expired = true;
      return;
    }

    // Keep cached target if still alive, visible, and in line of sight; rescan periodically
    let target = this.currentTarget;
    let precomputedPath = null;
    if (target) {
      const fx = Math.floor(target.x);
      const fy = Math.floor(target.y);
      const stillVisible =
        map.inBounds(fx, fy) &&
        map.visible[map.idx(fx, fy)] === 1 &&
        hasWorldLineOfSight(map, this.x, this.y, target.x, target.y);
      if (target.dead || !stillVisible) {
        target = null;
        this.currentTarget = null;
        this.path = [];
      }
    }

    if (!target || this.targetScanTimer <= 0) {
      const pick = this._selectReachableTarget(player, targets, map);
      target = pick.target;
      precomputedPath = pick.path;
      this.currentTarget = target;
      this.targetScanTimer = 0.22;
    }

    if (target) {
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);
      const reach = this.attackRange + (target.radius || 0.3);

      // Require clear line to bite so K-9 never bites through a wall corner
      if (dist > reach || !this._hasClearWalkLine(this.x, this.y, target.x, target.y, map)) {
        const moved = this._navigateTo(target.x, target.y, dt, map, player, precomputedPath);
        if (!moved) {
          this.currentTarget = null;
          this.targetScanTimer = 0;
        }
        this._updateStuckRecovery(dt, moved, player, map);
      } else {
        this._updateStuckRecovery(dt, false, player, map);
        if (this.attackCooldown <= 0) {
          this.facingAngle = Math.atan2(dy, dx);
          this.attackCooldown = this.attackCooldownMax;
          this.biteFlash = 0.26;
          const base =
            this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
          const crit = Math.random() < 0.2;
          const dmg = crit ? Math.round(base * 1.55) : base;
          onAttackTarget(this, target, dmg, crit);
        }
      }
      return;
    }

    // No reachable threats — trot faithfully back to heel beside Wizbang via A*
    const distHero = Math.hypot(player.x - this.x, player.y - this.y);
    if (distHero > 1.45) {
      const moved = this._navigateTo(player.x, player.y, dt, map, player);
      this._updateStuckRecovery(dt, moved, player, map);
    } else {
      this.path = [];
      this._updateStuckRecovery(dt, false, player, map);
    }
  }
}
