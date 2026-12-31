import { findPath } from '../world/Pathfinding.js';
import { isSolidTile } from '../world/TileTypes.js';
import { hasWorldLineOfSight } from '../world/Visibility.js';

/**
 * Construct archetypes faithful to Kandlekeep Dekonstruktion:
 * - Kiddywidget: Small, fast autonomous construct (Bite + minor lightning Tail)
 * - Skitterwidget: Medium armored metal construct (Bite grapple + Tail lightning stun,
 *   Good Parent protective behavior when nearby Kiddywidgets are threatened)
 */
const ARCHETYPES = {
  kiddywidget: {
    name: 'Kiddywidget',
    hp: 22,
    speed: 3.15,
    biteDamage: [3, 6],
    tailDamage: [4, 7],
    xp: 10,
    radius: 0.23,
    aggroRange: 6.4,
    attackRange: 0.88,
    attackCooldown: 0.92,
    canStun: false,
    grappleDuration: 0.45,
  },
  skitterwidget: {
    name: 'Skitterwidget',
    hp: 62,
    speed: 2.55,
    biteDamage: [7, 12],
    tailDamage: [9, 15],
    xp: 24,
    radius: 0.33,
    aggroRange: 6.8,
    attackRange: 1.05,
    attackCooldown: 1.08,
    canStun: true,
    grappleDuration: 0.75,
  },
};

let nextEnemyId = 1;

export class Enemy {
  constructor(x, y, kind = 'kiddywidget', depth = 1) {
    const spec = ARCHETYPES[kind] || ARCHETYPES.kiddywidget;
    const scale = 1 + (depth - 1) * 0.25;

    this.id = nextEnemyId++;
    this.kind = kind;
    this.name = spec.name;
    this.x = x;
    this.y = y;
    this.radius = spec.radius;

    this.maxHp = Math.round(spec.hp * scale);
    this.hp = this.maxHp;
    this.baseSpeed = spec.speed;
    this.speed = spec.speed;

    this.biteDamage = [
      Math.round(spec.biteDamage[0] * scale),
      Math.round(spec.biteDamage[1] * scale),
    ];
    this.tailDamage = [
      Math.round(spec.tailDamage[0] * scale),
      Math.round(spec.tailDamage[1] * scale),
    ];
    this.xpValue = Math.round(spec.xp * scale);

    this.aggroRange = spec.aggroRange;
    this.attackRange = spec.attackRange;
    this.attackCooldownMax = spec.attackCooldown;
    this.attackCooldown = 0.3;
    this.canStun = spec.canStun;
    this.grappleDuration = spec.grappleDuration;

    this.facingAngle = Math.PI / 2;
    this.hitFlash = 0;
    this.enragedTimer = 0; // Triggered by Good Parent when a nearby Kiddywidget is hurt
    this.mindSliverTimer = 0; // Mind Sliver psychic debuff (-1d4 saves -> +25% spell damage taken)
    this.brandedTimer = 0; // Branding Shot fiery mark (+25% damage from Wizbang & K-9)
    this.entangleTimer = 0; // Entangle / Thorn Whip vine snare
    this.entangleSlow = 1;
    this.burnTimer = 0; // Fire Elemental scorching ignite DoT
    this.burnTickTimer = 0;
    this.burnDamage = 0;
    this.heatMetalTimer = 0; // Heat Metal molten-orange superheat glow
    this.faerieFireTimer = 0; // Faerie Fire ember-violet luminance (+25% damage taken)
    this.staggerTimer = 0; // Brief stagger from Telekinetic Shove / Protective Wings / Double Tap / Seismic Stomp
    this.fleeTimer = 0; // Forced terror flee from Corval's Dissonant Whispers
    this.silveryBarbsTimer = 0; // Fumbled curse from Silvery Barbs (-40% dmg & slower attacks)
    this.alerted = false;
    this.dead = false;
    this.animPhase = Math.random() * Math.PI * 2;
    this.nextAttackType = 'bite'; // Alternates Bite & Tail like D&D Multiattack

    // A* navigation around desks, tables, beds, pillars, and doorways
    this.path = [];
    this.pathGoalKey = '';
    this.repathTimer = Math.random() * 0.18;
    this.stuckTimer = 0;
    this.lastPosX = x;
    this.lastPosY = y;
  }

  get isEnraged() {
    return this.enragedTimer > 0;
  }

  get isMindSlivered() {
    return this.mindSliverTimer > 0;
  }

  get isBranded() {
    return this.brandedTimer > 0;
  }

  get isEntangled() {
    return this.entangleTimer > 0;
  }

  get isBurning() {
    return this.burnTimer > 0;
  }

  get isHeatMetaled() {
    return this.heatMetalTimer > 0;
  }

  get isFaerieFired() {
    return this.faerieFireTimer > 0;
  }

  get isFeared() {
    return this.fleeTimer > 0;
  }

  get isSilveryBarbed() {
    return this.silveryBarbsTimer > 0;
  }

  applyMindSliver(duration = 4.5) {
    if (this.dead) return;
    this.mindSliverTimer = Math.max(this.mindSliverTimer, duration);
  }

  applyBrand(duration = 5.0) {
    if (this.dead) return;
    this.brandedTimer = Math.max(this.brandedTimer, duration);
  }

  applyEntangle(duration = 1.6, slowFactor = 0.28) {
    if (this.dead) return;
    this.entangleTimer = Math.max(this.entangleTimer, duration);
    this.entangleSlow = Math.min(this.entangleSlow, slowFactor);
  }

  applyBurn(duration = 3.0, tickDamage = 5) {
    if (this.dead) return;
    this.burnTimer = Math.max(this.burnTimer, duration);
    this.burnDamage = Math.max(this.burnDamage, tickDamage);
    if (this.burnTickTimer <= 0) this.burnTickTimer = 0.65;
  }

  applyHeatMetal(duration = 6.5) {
    if (this.dead) return;
    this.heatMetalTimer = Math.max(this.heatMetalTimer, duration);
  }

  applyFaerieFire(duration = 8.5) {
    if (this.dead) return;
    this.faerieFireTimer = Math.max(this.faerieFireTimer, duration);
  }

  applyFear(duration = 2.6) {
    if (this.dead) return;
    this.fleeTimer = Math.max(this.fleeTimer, duration);
    this.path = [];
    this.alerted = true;
  }

  applySilveryBarbs(duration = 5.5) {
    if (this.dead) return;
    this.silveryBarbsTimer = Math.max(this.silveryBarbsTimer, duration);
  }

  applyStagger(duration = 0.55) {
    if (this.dead) return;
    this.staggerTimer = Math.max(this.staggerTimer, duration);
  }

  knockback(dirX, dirY, distance, map) {
    if (this.dead) return;
    const mag = Math.hypot(dirX, dirY);
    if (mag < 0.001) return;
    const nx = dirX / mag;
    const ny = dirY / mag;
    const steps = Math.max(4, Math.ceil(distance * 6));
    const stepLen = distance / steps;

    for (let i = 0; i < steps; i++) {
      const nextX = this.x + nx * stepLen;
      const nextY = this.y + ny * stepLen;
      let moved = false;
      if (!this._collides(nextX, this.y, map)) {
        this.x = nextX;
        moved = true;
      }
      if (!this._collides(this.x, nextY, map)) {
        this.y = nextY;
        moved = true;
      }
      if (!moved) break;
    }
    this.path = [];
    this.repathTimer = 0;
    this.alerted = true;
  }

  triggerGoodParentEnrage() {
    if (this.kind !== 'skitterwidget' || this.dead) return false;
    const wasEnraged = this.enragedTimer > 0;
    this.enragedTimer = 5.0;
    this.alerted = true;
    return !wasEnraged;
  }

  _hasClearWalkLine(x0, y0, x1, y1, map) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.1) return true;
    const steps = Math.max(4, Math.ceil(dist * 5));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = x0 + dx * t;
      const sy = y0 + dy * t;
      if (this._collides(sx, sy, map)) return false;
    }
    return true;
  }

  _findWalkableGoalTile(tx, ty, map) {
    const baseTx = Math.floor(tx);
    const baseTy = Math.floor(ty);
    if (map.inBounds(baseTx, baseTy) && !this._collides(baseTx + 0.5, baseTy + 0.5, map)) {
      return { x: baseTx, y: baseTy };
    }
    const offsets = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [-1, 1], [1, -1], [-1, -1],
    ];
    let best = null;
    let bestD = Infinity;
    for (const [ox, oy] of offsets) {
      const nx = baseTx + ox;
      const ny = baseTy + oy;
      if (!map.inBounds(nx, ny)) continue;
      if (!this._collides(nx + 0.5, ny + 0.5, map)) {
        const d = Math.hypot(nx + 0.5 - tx, ny + 0.5 - ty);
        if (d < bestD) {
          bestD = d;
          best = { x: nx, y: ny };
        }
      }
    }
    return best;
  }

  _moveToward(destX, destY, dt, map) {
    const dx = destX - this.x;
    const dy = destY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.03) return false;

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

  _navigateAroundObstacles(targetX, targetY, dt, map) {
    // Fast direct walk when no furniture, pillar, or wall lies in between
    if (this._hasClearWalkLine(this.x, this.y, targetX, targetY, map)) {
      this.path = [];
      this.pathGoalKey = '';
      this._moveToward(targetX, targetY, dt, map);
      return;
    }

    const goal = this._findWalkableGoalTile(targetX, targetY, map);
    if (!goal) {
      this._moveToward(targetX, targetY, dt, map);
      return;
    }

    const sx = Math.floor(this.x);
    const sy = Math.floor(this.y);
    const goalKey = `${goal.x},${goal.y}`;
    this.repathTimer = Math.max(0, this.repathTimer - dt);

    if (this.path.length === 0 || this.pathGoalKey !== goalKey || this.repathTimer <= 0) {
      const startTile =
        map.inBounds(sx, sy) && !this._collides(sx + 0.5, sy + 0.5, map)
          ? { x: sx, y: sy }
          : this._findWalkableGoalTile(this.x, this.y, map) || { x: sx, y: sy };
      const computed = findPath(map, startTile.x, startTile.y, goal.x, goal.y, false, false);
      this.path = computed;
      this.pathGoalKey = goalKey;
      this.repathTimer = 0.28 + Math.random() * 0.08;
    }

    // Advance along A* waypoints, skipping ahead whenever a later node has clear line-of-walk
    while (this.path.length > 0) {
      const wp = this.path[0];
      if (Math.hypot(wp.x - this.x, wp.y - this.y) <= 0.34) {
        this.path.shift();
      } else {
        break;
      }
    }
    if (this.path.length >= 2 && this._hasClearWalkLine(this.x, this.y, this.path[1].x, this.path[1].y, map)) {
      this.path.shift();
    }

    if (this.path.length > 0) {
      const wp = this.path[0];
      const moved = this._moveToward(wp.x, wp.y, dt, map);
      if (!moved) {
        // Nudge sideways around a sharp furniture corner and refresh path quickly
        const adx = wp.x - this.x;
        const ady = wp.y - this.y;
        const d = Math.hypot(adx, ady) || 1;
        const px = (-ady / d) * this.speed * dt;
        const py = (adx / d) * this.speed * dt;
        if (!this._collides(this.x + px, this.y + py, map)) {
          this.x += px;
          this.y += py;
        } else if (!this._collides(this.x - px, this.y - py, map)) {
          this.x -= px;
          this.y -= py;
        }
        this.repathTimer = 0;
      }
    } else {
      this._moveToward(targetX, targetY, dt, map);
    }

    // Detect micro-snags on furniture edges and immediately recompute a clean route
    this.stuckTimer += dt;
    if (this.stuckTimer >= 0.38) {
      const progress = Math.hypot(this.x - this.lastPosX, this.y - this.lastPosY);
      this.lastPosX = this.x;
      this.lastPosY = this.y;
      this.stuckTimer = 0;
      if (progress < 0.08) {
        this.path = [];
        this.repathTimer = 0;
      }
    }
  }

  update(dt, player, map, onAttackPlayer, companion = null, onAttackCompanion = null, summons = null) {
    if (this.dead) return;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.enragedTimer > 0) this.enragedTimer = Math.max(0, this.enragedTimer - dt);
    if (this.mindSliverTimer > 0) this.mindSliverTimer = Math.max(0, this.mindSliverTimer - dt);
    if (this.brandedTimer > 0) this.brandedTimer = Math.max(0, this.brandedTimer - dt);
    if (this.entangleTimer > 0) {
      this.entangleTimer = Math.max(0, this.entangleTimer - dt);
      if (this.entangleTimer === 0) this.entangleSlow = 1;
    }
    if (this.burnTimer > 0) {
      this.burnTimer = Math.max(0, this.burnTimer - dt);
      if (this.burnTimer === 0) this.burnDamage = 0;
    }
    if (this.heatMetalTimer > 0) this.heatMetalTimer = Math.max(0, this.heatMetalTimer - dt);
    if (this.faerieFireTimer > 0) this.faerieFireTimer = Math.max(0, this.faerieFireTimer - dt);
    if (this.fleeTimer > 0) this.fleeTimer = Math.max(0, this.fleeTimer - dt);
    if (this.silveryBarbsTimer > 0) this.silveryBarbsTimer = Math.max(0, this.silveryBarbsTimer - dt);
    if (this.staggerTimer > 0) {
      this.staggerTimer = Math.max(0, this.staggerTimer - dt);
      return;
    }

    const snareMult = this.isEntangled ? this.entangleSlow : 1;
    this.speed = (this.isEnraged ? this.baseSpeed * 1.28 : this.baseSpeed) * snareMult;
    this.animPhase += dt * (this.isEnraged ? 11 : 7.5) * Math.max(0.35, snareMult);

    if (player.dead || player.dying) return;

    // Dissonant Whispers Fear: flee away from the caster in panic
    if (this.fleeTimer > 0) {
      const fdx = this.x - player.x;
      const fdy = this.y - player.y;
      const fdist = Math.hypot(fdx, fdy) || 1;
      const awayX = fdx / fdist;
      const awayY = fdy / fdist;
      const moved = this._moveToward(this.x + awayX * 2.2, this.y + awayY * 2.2, dt * 1.08, map);
      if (!moved) {
        // Slide perpendicular along wall if cornered
        this._moveToward(this.x - awayY * 1.6, this.y + awayX * 1.6, dt, map);
      }
      return;
    }

    const tileVisible =
      map.inBounds(Math.floor(this.x), Math.floor(this.y)) &&
      map.visible[map.idx(Math.floor(this.x), Math.floor(this.y))] === 1;

    const playerStealthed = Boolean(player.isStealthed);
    const dPlayer = playerStealthed ? Infinity : Math.hypot(player.x - this.x, player.y - this.y);

    // Find closest active friendly combat ally with direct line of sight (K-9, Aberration, or Deinonychus)
    let bestAlly = null;
    let dAlly = Infinity;
    if (companion && !companion.dead && hasWorldLineOfSight(map, this.x, this.y, companion.x, companion.y)) {
      dAlly = Math.hypot(companion.x - this.x, companion.y - this.y);
      bestAlly = companion;
    }
    if (Array.isArray(summons)) {
      for (const s of summons) {
        if (!s || s.dead) continue;
        const ds = Math.hypot(s.x - this.x, s.y - this.y);
        if (ds < dAlly && hasWorldLineOfSight(map, this.x, this.y, s.x, s.y)) {
          dAlly = ds;
          bestAlly = s;
        }
      }
    }

    const focusAlly = Boolean(
      bestAlly && tileVisible && dAlly < 5.4 && (playerStealthed || dAlly <= dPlayer + 0.65)
    );
    const target = focusAlly ? bestAlly : playerStealthed ? null : player;

    if (tileVisible && (dPlayer <= this.aggroRange || dAlly <= 4.4)) {
      this.alerted = true;
    }

    if (!this.alerted || !target) return;

    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist > this.attackRange) {
      this._navigateAroundObstacles(target.x, target.y, dt, map);
    } else if (this.attackCooldown <= 0) {
      this.facingAngle = Math.atan2(dy, dx);
      const baseCd = this.isEnraged ? this.attackCooldownMax * 0.85 : this.attackCooldownMax;
      this.attackCooldown = this.isSilveryBarbed ? baseCd * 1.35 : baseCd;

      const attackType = this.nextAttackType;
      this.nextAttackType = attackType === 'bite' ? 'tail' : 'bite';

      const range = attackType === 'bite' ? this.biteDamage : this.tailDamage;
      const rawDmg = range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1));
      const dmg = this.isSilveryBarbed ? Math.max(1, Math.round(rawDmg * 0.6)) : rawDmg;

      if (focusAlly && onAttackCompanion) {
        onAttackCompanion(this, bestAlly, { damage: dmg, attackType });
      } else {
        onAttackPlayer(this, {
          damage: dmg,
          attackType,
          grappleDuration: attackType === 'bite' ? this.grappleDuration : 0,
          stunDuration: attackType === 'tail' && this.canStun && Math.random() < 0.28 ? 0.55 : 0,
        });
      }
    }
  }

  takeDamage(amount) {
    if (this.dead) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.16;
    this.alerted = true;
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
    const corners = [
      [cx - r, cy - r],
      [cx + r, cy - r],
      [cx - r, cy + r],
      [cx + r, cy + r],
    ];
    for (const [px, py] of corners) {
      if (isSolidTile(map.getTile(Math.floor(px), Math.floor(py)))) {
        return true;
      }
    }
    return false;
  }
}
