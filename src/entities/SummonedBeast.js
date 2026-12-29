import { findPath } from '../world/Pathfinding.js';
import { isSolidTile } from '../world/TileTypes.js';
import { hasWorldLineOfSight } from '../world/Visibility.js';

/**
 * Solana's Conjure Animals summon — Medium Feathered Deinonychus (CR 1).
 * Hunts in coordinated packs using Pounce (brief stagger on lunge) and Pack
 * Fury (+25% damage & bonus crit when an ally threatens the same prey) with
 * smart A* navigation that respects walls, closed doors, and solid furniture.
 */
export class SummonedBeast {
  constructor(x, y, playerLevel = 1, duration = 34.0, packIndex = 0) {
    this.kind = 'deinonychus';
    this.name = 'Deinonychus';
    this.packIndex = packIndex;
    this.x = x;
    this.y = y;
    this.radius = 0.22;
    this.facingAngle = (packIndex * Math.PI * 2) / 3;

    this.maxHp = 36 + (playerLevel - 1) * 9;
    this.hp = this.maxHp;
    this.speed = 6.2 + (packIndex % 2) * 0.25;
    this.minDamage = 9 + (playerLevel - 1) * 2;
    this.maxDamage = 15 + (playerLevel - 1) * 3;
    this.attackRange = 0.96;
    this.attackCooldownMax = 0.72;
    this.attackCooldown = 0.1 + packIndex * 0.06;

    this.life = duration;
    this.maxLife = duration;
    this.hitFlash = 0;
    this.biteFlash = 0;
    this.animPhase = packIndex * 1.4;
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

  heal(amount) {
    if (this.dead || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + Math.round(amount));
    return Math.round(this.hp - before);
  }

  takeDamage(amount) {
    if (this.dead) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.15;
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

  _hasClearWalkLine(x0, y0, x1, y1, map) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) return true;
    const steps = Math.max(4, Math.ceil(dist * 6));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (this._collides(x0 + dx * t, y0 + dy * t, map)) {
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
      if (!map.inBounds(nx, ny) || isSolidTile(map.getTile(nx, ny))) continue;
      if (!this._collides(nx + 0.5, ny + 0.5, map)) {
        this.x = nx + 0.5;
        this.y = ny + 0.5;
        this.path = [];
        this.pathGoalKey = '';
        this.stuckChecks = 0;
        return;
      }
    }
  }

  _computePathTo(destX, destY, map) {
    const startTx = Math.floor(this.x);
    const startTy = Math.floor(this.y);
    const goalTile = this._findNearbyWalkableTile(destX, destY, map);
    if (!goalTile) return null;
    if (startTx === goalTile.x && startTy === goalTile.y) return [];
    // Never route through closed doors (allowClosedDoors = false, ignoreFurniture = false)
    const route = findPath(map, startTx, startTy, goalTile.x, goalTile.y, false, false);
    if (!route || route.length === 0) return null;
    return route.map((node) => ({ x: node.x + 0.5, y: node.y + 0.5 }));
  }

  _followPathOrDirect(destX, destY, dt, map) {
    if (this._hasClearWalkLine(this.x, this.y, destX, destY, map)) {
      this.path = [];
      this.pathGoalKey = '';
      return this._moveDirect(destX, destY, dt, map);
    }

    const goalKey = `${Math.floor(destX)},${Math.floor(destY)}`;
    if (this.path.length === 0 || this.pathGoalKey !== goalKey || this.repathTimer <= 0) {
      const computed = this._computePathTo(destX, destY, map);
      this.repathTimer = 0.35;
      if (computed && computed.length > 0) {
        this.path = computed;
        this.pathGoalKey = goalKey;
      } else {
        this.path = [];
        this.pathGoalKey = '';
        return false;
      }
    }

    while (this.path.length > 0) {
      const wp = this.path[0];
      if (Math.hypot(wp.x - this.x, wp.y - this.y) < 0.24) {
        this.path.shift();
      } else {
        break;
      }
    }

    if (this.path.length > 0) {
      const wp = this.path[0];
      return this._moveDirect(wp.x, wp.y, dt, map);
    }
    return this._moveDirect(destX, destY, dt, map);
  }

  _canSeeTarget(enemy, map) {
    if (!enemy || enemy.dead) return false;
    const etx = Math.floor(enemy.x);
    const ety = Math.floor(enemy.y);
    if (!map.inBounds(etx, ety) || map.visible[map.idx(etx, ety)] !== 1) return false;
    return hasWorldLineOfSight(map, this.x, this.y, enemy.x, enemy.y);
  }

  _findBestReachableTarget(player, enemies, map) {
    const candidates = [];
    for (const enemy of enemies) {
      if (!this._canSeeTarget(enemy, map)) continue;
      const distPlayer = Math.hypot(enemy.x - player.x, enemy.y - player.y);
      if (distPlayer > 9.5) continue;

      const distMe = Math.hypot(enemy.x - this.x, enemy.y - this.y);
      candidates.push({ enemy, distMe, distPlayer });
    }
    if (candidates.length === 0) return null;

    candidates.sort((a, b) => a.distMe - b.distMe);
    const maxToCheck = Math.min(candidates.length, 4);
    for (let i = 0; i < maxToCheck; i++) {
      const { enemy, distMe } = candidates[i];
      if (
        distMe <= this.attackRange + enemy.radius + 0.15 &&
        this._hasClearWalkLine(this.x, this.y, enemy.x, enemy.y, map)
      ) {
        return { enemy, route: [] };
      }
      if (this._hasClearWalkLine(this.x, this.y, enemy.x, enemy.y, map)) {
        return { enemy, route: [] };
      }
      const route = this._computePathTo(enemy.x, enemy.y, map);
      if (route && route.length <= 16) {
        return { enemy, route };
      }
    }
    return null;
  }

  update(dt, player, enemies, map, packmates = [], onBite = null) {
    if (this.dead) return;

    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      this.expired = true;
      return;
    }

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.biteFlash > 0) this.biteFlash = Math.max(0, this.biteFlash - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.targetScanTimer > 0) this.targetScanTimer = Math.max(0, this.targetScanTimer - dt);
    if (this.repathTimer > 0) this.repathTimer = Math.max(0, this.repathTimer - dt);
    this.animPhase += dt * 12;

    // Subtle separation from packmates so 4 raptors fan out instead of stacking
    for (const mate of packmates) {
      if (mate === this || mate.dead) continue;
      const sx = this.x - mate.x;
      const sy = this.y - mate.y;
      const sd = Math.hypot(sx, sy);
      if (sd > 0.001 && sd < 0.42) {
        const push = (0.42 - sd) * 2.2 * dt;
        const nx = (sx / sd) * push;
        const ny = (sy / sd) * push;
        if (!this._collides(this.x + nx, this.y, map)) this.x += nx;
        if (!this._collides(this.x, this.y + ny, map)) this.y += ny;
      }
    }

    const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);
    if (distToPlayer > 11.5) {
      this._rejoinPlayer(player, map);
      this.currentTarget = null;
      return;
    }

    if (this.currentTarget) {
      const targetDistPlayer = Math.hypot(this.currentTarget.x - player.x, this.currentTarget.y - player.y);
      if (
        this.currentTarget.dead ||
        targetDistPlayer > 10.5 ||
        !this._canSeeTarget(this.currentTarget, map)
      ) {
        this.currentTarget = null;
        this.path = [];
      }
    }

    if (!this.currentTarget || this.targetScanTimer <= 0) {
      const found = this._findBestReachableTarget(player, enemies, map);
      this.targetScanTimer = 0.42;
      if (found) {
        this.currentTarget = found.enemy;
        if (found.route.length > 0) {
          this.path = found.route;
          this.pathGoalKey = `${Math.floor(found.enemy.x)},${Math.floor(found.enemy.y)}`;
          this.repathTimer = 0.35;
        }
      } else {
        this.currentTarget = null;
      }
    }

    let wantsToMove = false;
    if (this.currentTarget) {
      const target = this.currentTarget;
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);
      const reach = this.attackRange + target.radius;
      const clearHit = this._hasClearWalkLine(this.x, this.y, target.x, target.y, map);

      if (dist <= reach && clearHit) {
        this.facingAngle = Math.atan2(dy, dx);
        this.path = [];
        if (this.attackCooldown <= 0) {
          this.attackCooldown = this.attackCooldownMax;
          this.biteFlash = 0.2;

          // Pack Tactics: bonus damage & crit when another raptor or Solana is within 1.8 tiles of prey
          let packAllies = 0;
          for (const mate of packmates) {
            if (mate !== this && !mate.dead && Math.hypot(mate.x - target.x, mate.y - target.y) <= 1.9) {
              packAllies += 1;
            }
          }
          if (Math.hypot(player.x - target.x, player.y - target.y) <= 2.0) {
            packAllies += 1;
          }
          const hasPackTactics = packAllies > 0;
          const baseDmg =
            this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
          const crit = Math.random() < (hasPackTactics ? 0.3 : 0.12);
          const packMult = hasPackTactics ? 1.25 : 1.0;
          const amount = Math.round(baseDmg * packMult * (crit ? 1.55 : 1.0));
          if (onBite) {
            onBite(this, target, amount, crit, hasPackTactics);
          }
        }
      } else {
        wantsToMove = true;
        const moved = this._followPathOrDirect(target.x, target.y, dt, map);
        if (!moved) {
          this.currentTarget = null;
          this.path = [];
        }
      }
    } else if (distToPlayer > 1.75) {
      wantsToMove = true;
      // Orbit slots around Solana
      const orbitAngle = (this.packIndex * Math.PI) / 2 + 0.5;
      const desiredX = player.x + Math.cos(orbitAngle) * 1.1;
      const desiredY = player.y + Math.sin(orbitAngle) * 1.1;
      const moved = this._followPathOrDirect(desiredX, desiredY, dt, map);
      if (!moved) {
        this._followPathOrDirect(player.x, player.y, dt, map);
      }
    } else {
      this.path = [];
    }

    // Anti-stuck watchdog
    this.stuckTimer += dt;
    if (this.stuckTimer >= 0.45) {
      const movedDist = Math.hypot(this.x - this.lastCheckX, this.y - this.lastCheckY);
      this.lastCheckX = this.x;
      this.lastCheckY = this.y;
      this.stuckTimer = 0;

      if (wantsToMove && movedDist < 0.08) {
        this.stuckChecks += 1;
        this.path = [];
        this.repathTimer = 0;
        if (this.stuckChecks >= 2) {
          this.currentTarget = null;
        }
        if (this.stuckChecks >= 3 && distToPlayer > 2.2) {
          this._rejoinPlayer(player, map);
        }
      } else {
        this.stuckChecks = 0;
      }
    }
  }
}
