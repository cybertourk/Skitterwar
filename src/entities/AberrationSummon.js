import { findPath } from '../world/Pathfinding.js';
import { isSolidTile } from '../world/TileTypes.js';
import { hasWorldLineOfSight } from '../world/Visibility.js';

/**
 * Corval Shaedmokker's custom Summon Aberration manifestations (5e mechanics):
 * - 'brute'   (Slaad):       Tanky frontline melee bruiser with Crimson Heart Regeneration & heavy staggering Claws.
 * - 'chaos'   (Beholderkin): Hovering ranged artillery (floats over furniture) firing twin violet-crimson Eye Rays.
 * - 'sadness' (Star Spawn):  Emaciated psychic stalker with continuous Whispering Aura AoE + dread slow & Psychic Slam.
 */
const MANIFESTATION_SPECS = {
  brute: {
    name: 'The Brute',
    subtitle: 'Slaad Manifestation',
    spriteKind: 'aberration_brute',
    hpBase: 76,
    hpPerLevel: 16,
    speed: 4.55,
    radius: 0.3,
    minDamage: 14,
    maxDamage: 22,
    dmgMinPerLevel: 3,
    dmgMaxPerLevel: 4,
    attackRange: 1.08,
    attackCooldown: 0.88,
    ranged: false,
    fliesOverFurniture: false,
    regenInterval: 2.0,
    regenBase: 5,
    staggerDuration: 0.38,
    auraRadius: 0,
  },
  chaos: {
    name: 'The Chaos',
    subtitle: 'Beholderkin Manifestation',
    spriteKind: 'aberration_chaos',
    hpBase: 52,
    hpPerLevel: 11,
    speed: 5.15,
    radius: 0.24,
    minDamage: 11,
    maxDamage: 17,
    dmgMinPerLevel: 2,
    dmgMaxPerLevel: 3,
    attackRange: 6.2,
    preferredRange: 4.2,
    attackCooldown: 0.92,
    ranged: true,
    fliesOverFurniture: true,
    regenInterval: 0,
    regenBase: 0,
    staggerDuration: 0,
    auraRadius: 0,
  },
  sadness: {
    name: 'The Sadness',
    subtitle: 'Star Spawn Manifestation',
    spriteKind: 'aberration_sadness',
    hpBase: 62,
    hpPerLevel: 13,
    speed: 4.95,
    radius: 0.26,
    minDamage: 12,
    maxDamage: 19,
    dmgMinPerLevel: 3,
    dmgMaxPerLevel: 4,
    attackRange: 1.05,
    attackCooldown: 0.84,
    ranged: false,
    fliesOverFurniture: false,
    regenInterval: 0,
    regenBase: 0,
    staggerDuration: 0.22,
    auraRadius: 2.25,
    auraTick: 0.75,
  },
  sparky: {
    name: 'Sparky',
    subtitle: 'Wildfire Spirit',
    spriteKind: 'sparky',
    hpBase: 58,
    hpPerLevel: 12,
    speed: 5.35,
    radius: 0.18,
    minDamage: 10,
    maxDamage: 16,
    dmgMinPerLevel: 2,
    dmgMaxPerLevel: 3,
    attackRange: 6.4,
    preferredRange: 4.1,
    attackCooldown: 0.86,
    ranged: true,
    fliesOverFurniture: true,
    regenInterval: 0,
    regenBase: 0,
    staggerDuration: 0,
    auraRadius: 0,
  },
};

export function getAberrationSpec(form = 'brute') {
  return MANIFESTATION_SPECS[form] || MANIFESTATION_SPECS.brute;
}

export class AberrationSummon {
  constructor(x, y, form = 'brute', playerLevel = 1, duration = 42.0) {
    const spec = getAberrationSpec(form);
    const lvlBonus = Math.max(0, playerLevel - 1);

    this.kind = 'aberration';
    this.form = MANIFESTATION_SPECS[form] ? form : 'brute';
    this.spriteKind = spec.spriteKind;
    this.name = spec.name;
    this.subtitle = spec.subtitle;
    this.x = x;
    this.y = y;
    this.radius = spec.radius;
    this.facingAngle = Math.PI / 2;

    this.maxHp = spec.hpBase + lvlBonus * spec.hpPerLevel;
    this.hp = this.maxHp;
    this.speed = spec.speed;
    this.minDamage = spec.minDamage + lvlBonus * spec.dmgMinPerLevel;
    this.maxDamage = spec.maxDamage + lvlBonus * spec.dmgMaxPerLevel;
    this.attackRange = spec.attackRange;
    this.preferredRange = spec.preferredRange || 1.0;
    this.attackCooldownMax = spec.attackCooldown;
    this.attackCooldown = 0.2;
    this.ranged = spec.ranged;
    this.fliesOverFurniture = spec.fliesOverFurniture;
    this.staggerDuration = spec.staggerDuration || 0;

    this.regenInterval = spec.regenInterval || 0;
    this.regenAmount = spec.regenBase ? spec.regenBase + playerLevel : 0;
    this.regenTimer = this.regenInterval || 0;

    this.auraRadius = spec.auraRadius || 0;
    this.auraTickInterval = spec.auraTick || 0.75;
    this.auraTimer = 0.35;
    this.auraDamage = 6 + Math.floor(playerLevel * 1.6);

    this.life = duration;
    this.maxLife = duration;
    this.hitFlash = 0;
    this.attackFlash = 0;
    this.animPhase = Math.random() * Math.PI * 2;
    this.dead = false;
    this.expired = false;

    this.path = [];
    this.pathGoalKey = '';
    this.currentTarget = null;
    this.targetScanTimer = 0;
    this.repathTimer = 0;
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
    this.hitFlash = 0.16;
    if (this.hp <= 0) {
      this.dead = true;
      return true;
    }
    return false;
  }

  _collides(cx, cy, map) {
    if (this.fliesOverFurniture && map.collidesWithStructure) {
      return map.collidesWithStructure(cx, cy, this.radius);
    }
    if (map.collidesWithSolid) {
      return map.collidesWithSolid(cx, cy, this.radius);
    }
    return isSolidTile(map.getTile(Math.floor(cx), Math.floor(cy)));
  }

  _hasClearLine(x0, y0, x1, y1, map, checkFurniture = true) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) return true;
    const steps = Math.max(3, Math.ceil(dist * 6));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + dx * t;
      const sy = y0 + dy * t;
      if (checkFurniture && !this.fliesOverFurniture) {
        if (this._collides(sx, sy, map)) return false;
      } else if (map.collidesWithStructure) {
        if (map.collidesWithStructure(sx, sy, 0.14)) return false;
      } else if (isSolidTile(map.getTile(Math.floor(sx), Math.floor(sy)))) {
        return false;
      }
    }
    return true;
  }

  _moveToward(destX, destY, dt, map) {
    const dx = destX - this.x;
    const dy = destY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.04) return false;

    const nx = dx / dist;
    const ny = dy / dist;
    this.facingAngle = Math.atan2(ny, nx);
    const step = Math.min(dist, this.speed * dt);
    let moved = false;

    if (!this._collides(this.x + nx * step, this.y, map)) {
      this.x += nx * step;
      moved = true;
    }
    if (!this._collides(this.x, this.y + ny * step, map)) {
      this.y += ny * step;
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

  _followPathOrDirect(destX, destY, dt, map) {
    if (this._hasClearLine(this.x, this.y, destX, destY, map, true)) {
      this.path = [];
      this.pathGoalKey = '';
      return this._moveToward(destX, destY, dt, map);
    }

    const goalTile = this._findNearbyWalkableTile(destX, destY, map);
    if (!goalTile) {
      this.path = [];
      this.pathGoalKey = '';
      return false;
    }

    const goalKey = `${goalTile.x},${goalTile.y}`;
    if (this.path.length === 0 || this.pathGoalKey !== goalKey || this.repathTimer <= 0) {
      const sx = Math.floor(this.x);
      const sy = Math.floor(this.y);
      // findPath already returns centered world coordinates ({ x: tx + 0.5, y: ty + 0.5 })
      this.path = findPath(map, sx, sy, goalTile.x, goalTile.y, false, this.fliesOverFurniture) || [];
      this.pathGoalKey = goalKey;
      this.repathTimer = 0.24;
    }

    while (this.path.length > 0 && Math.hypot(this.path[0].x - this.x, this.path[0].y - this.y) <= 0.3) {
      this.path.shift();
    }
    if (
      this.path.length >= 2 &&
      this._hasClearLine(this.x, this.y, this.path[1].x, this.path[1].y, map, true)
    ) {
      this.path.shift();
    }
    if (this.path.length > 0) {
      const wp = this.path[0];
      const moved = this._moveToward(wp.x, wp.y, dt, map);
      if (!moved) {
        // Nudge toward current tile center so flying/ground summons slip smoothly around sharp doorway corners
        const cx = Math.floor(this.x) + 0.5;
        const cy = Math.floor(this.y) + 0.5;
        this._moveToward(cx, cy, dt, map);
        this.repathTimer = 0;
      }
      return true;
    }
    // No open path (separated by closed door or wall) — never walk blindly into walls
    return false;
  }

  _canSeeTarget(foe, map) {
    if (!foe || foe.dead) return false;
    const fx = Math.floor(foe.x);
    const fy = Math.floor(foe.y);
    if (!map.inBounds(fx, fy) || map.visible[map.idx(fx, fy)] !== 1) return false;
    return hasWorldLineOfSight(map, this.x, this.y, foe.x, foe.y);
  }

  _findTarget(player, targets, map) {
    const sx = Math.floor(this.x);
    const sy = Math.floor(this.y);
    let best = null;
    let bestScore = Infinity;
    for (const foe of targets) {
      if (!this._canSeeTarget(foe, map)) continue;

      const dPlayer = Math.hypot(foe.x - player.x, foe.y - player.y);
      if (dPlayer > 11.5) continue;

      const dMe = Math.hypot(foe.x - this.x, foe.y - this.y);
      if (this.ranged) {
        if (dMe > this.attackRange + 3.0) continue;
      } else if (!this._hasClearLine(this.x, this.y, foe.x, foe.y, map, true)) {
        // Melee manifestations must also have an open walkable path (never routing through closed doors)
        const goalTile = this._findNearbyWalkableTile(foe.x, foe.y, map);
        if (!goalTile) continue;
        if (sx !== goalTile.x || sy !== goalTile.y) {
          const route = findPath(map, sx, sy, goalTile.x, goalTile.y, false, false);
          if (!route || route.length === 0 || route.length > 14) continue;
        }
      }

      if (dMe < bestScore) {
        bestScore = dMe;
        best = foe;
      }
    }
    return best;
  }

  update(dt, player, targets, map, callbacks = {}) {
    if (this.dead) return;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.attackFlash > 0) this.attackFlash = Math.max(0, this.attackFlash - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.targetScanTimer > 0) this.targetScanTimer = Math.max(0, this.targetScanTimer - dt);
    if (this.repathTimer > 0) this.repathTimer = Math.max(0, this.repathTimer - dt);

    this.animPhase += dt * (this.fliesOverFurniture ? 6.5 : 9.5);
    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      this.expired = true;
      return;
    }

    // The Brute (Slaad): Crimson Heart Regeneration
    if (this.regenInterval > 0 && this.hp < this.maxHp) {
      this.regenTimer -= dt;
      if (this.regenTimer <= 0) {
        this.regenTimer = this.regenInterval;
        const gained = this.heal(this.regenAmount);
        if (gained > 0 && callbacks.onRegen) {
          callbacks.onRegen(this, gained);
        }
      }
    }

    // The Sadness (Star Spawn): Whispering Aura continuous psychic AoE + dread slow (requires LOS!)
    if (this.auraRadius > 0) {
      this.auraTimer -= dt;
      if (this.auraTimer <= 0) {
        this.auraTimer = this.auraTickInterval;
        const victims = [];
        for (const foe of targets) {
          if (!foe || foe.dead) continue;
          if (
            Math.hypot(foe.x - this.x, foe.y - this.y) <= this.auraRadius + (foe.radius || 0.25) &&
            hasWorldLineOfSight(map, this.x, this.y, foe.x, foe.y)
          ) {
            victims.push(foe);
          }
        }
        if (victims.length > 0 && callbacks.onWhisperAura) {
          callbacks.onWhisperAura(this, victims, this.auraDamage);
        }
      }
    }

    // Recall smoothly if Corval moved very far away
    const distHero = Math.hypot(player.x - this.x, player.y - this.y);
    if (distHero > 12.5) {
      const ang = player.facingAngle + Math.PI;
      const rx = player.x + Math.cos(ang) * 0.9;
      const ry = player.y + Math.sin(ang) * 0.9;
      if (!this._collides(rx, ry, map)) {
        this.x = rx;
        this.y = ry;
      } else {
        this.x = player.x;
        this.y = player.y;
      }
      this.path = [];
      this.currentTarget = null;
      return;
    }

    // Immediately drop cached target if it died or moved behind a wall / closed door
    if (this.currentTarget && !this._canSeeTarget(this.currentTarget, map)) {
      this.currentTarget = null;
      this.path = [];
    }

    if (!this.currentTarget || this.currentTarget.dead || this.targetScanTimer <= 0) {
      this.currentTarget = this._findTarget(player, targets, map);
      this.targetScanTimer = 0.25;
    }

    const target = this.currentTarget;
    if (target) {
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);

      if (this.ranged) {
        // The Chaos (Beholderkin): hover into line-of-sight and fire twin Eye Rays
        const clearShot =
          hasWorldLineOfSight(map, this.x, this.y, target.x, target.y) &&
          this._hasClearLine(this.x, this.y, target.x, target.y, map, false);
        if (dist > this.attackRange || !clearShot) {
          const moved = this._followPathOrDirect(target.x, target.y, dt, map);
          if (!moved) {
            this.currentTarget = null;
            this.path = [];
          }
        } else {
          this.facingAngle = Math.atan2(dy, dx);
          // Gently kite back if an enemy crowds too close
          if (dist < 2.2) {
            const awayX = this.x - (dx / (dist || 1)) * 1.4;
            const awayY = this.y - (dy / (dist || 1)) * 1.4;
            this._moveToward(awayX, awayY, dt * 0.65, map);
          }
          if (this.attackCooldown <= 0) {
            this.attackCooldown = this.attackCooldownMax;
            this.attackFlash = 0.26;
            const base =
              this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
            const crit = Math.random() < 0.22;
            const dmg = crit ? Math.round(base * 1.55) : base;
            if (callbacks.onAttack) {
              callbacks.onAttack(this, target, dmg, crit, this.form === 'sparky' ? 'flame_seed' : 'eye_ray');
            }
          }
        }
      } else {
        // The Brute (Slaad) & The Sadness (Star Spawn): relentless melee pursuit
        const reach = this.attackRange + (target.radius || 0.28);
        if (dist > reach || !this._hasClearLine(this.x, this.y, target.x, target.y, map, true)) {
          const moved = this._followPathOrDirect(target.x, target.y, dt, map);
          if (!moved) {
            this.currentTarget = null;
            this.path = [];
          }
        } else {
          this.facingAngle = Math.atan2(dy, dx);
          this.path = [];
          if (this.attackCooldown <= 0) {
            this.attackCooldown = this.attackCooldownMax;
            this.attackFlash = 0.24;
            const base =
              this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
            const crit = Math.random() < 0.18;
            const dmg = crit ? Math.round(base * 1.55) : base;
            if (callbacks.onAttack) {
              callbacks.onAttack(this, target, dmg, crit, this.form === 'brute' ? 'claws' : 'psychic_slam');
            }
          }
        }
      }
      return;
    }

    // Idle escort near Corval
    if (distHero > 1.85) {
      this._followPathOrDirect(player.x, player.y, dt, map);
    } else {
      this.path = [];
    }
  }
}
