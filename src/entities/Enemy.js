import { isSolidTile } from '../world/TileTypes.js';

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
    xp: 18,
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
    xp: 45,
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
    this.alerted = false;
    this.dead = false;
    this.animPhase = Math.random() * Math.PI * 2;
    this.nextAttackType = 'bite'; // Alternates Bite & Tail like D&D Multiattack
  }

  get isEnraged() {
    return this.enragedTimer > 0;
  }

  triggerGoodParentEnrage() {
    if (this.kind !== 'skitterwidget' || this.dead) return false;
    const wasEnraged = this.enragedTimer > 0;
    this.enragedTimer = 5.0;
    this.alerted = true;
    return !wasEnraged;
  }

  update(dt, player, map, onAttackPlayer) {
    if (this.dead) return;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.enragedTimer > 0) this.enragedTimer = Math.max(0, this.enragedTimer - dt);

    this.speed = this.isEnraged ? this.baseSpeed * 1.28 : this.baseSpeed;
    this.animPhase += dt * (this.isEnraged ? 11 : 7.5);

    if (player.dead) return;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    const tileVisible =
      map.inBounds(Math.floor(this.x), Math.floor(this.y)) &&
      map.visible[map.idx(Math.floor(this.x), Math.floor(this.y))] === 1;

    if (dist <= this.aggroRange && tileVisible) {
      this.alerted = true;
    }

    if (!this.alerted) return;

    if (dist > this.attackRange) {
      const nx = dx / dist;
      const ny = dy / dist;
      this.facingAngle = Math.atan2(ny, nx);

      const stepX = nx * this.speed * dt;
      const stepY = ny * this.speed * dt;

      if (!this._collides(this.x + stepX, this.y, map)) {
        this.x += stepX;
      }
      if (!this._collides(this.x, this.y + stepY, map)) {
        this.y += stepY;
      }
    } else if (this.attackCooldown <= 0) {
      this.facingAngle = Math.atan2(dy, dx);
      this.attackCooldown = this.isEnraged
        ? this.attackCooldownMax * 0.85
        : this.attackCooldownMax;

      const attackType = this.nextAttackType;
      this.nextAttackType = attackType === 'bite' ? 'tail' : 'bite';

      const range = attackType === 'bite' ? this.biteDamage : this.tailDamage;
      const dmg = range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1));

      onAttackPlayer(this, {
        damage: dmg,
        attackType,
        grappleDuration: attackType === 'bite' ? this.grappleDuration : 0,
        stunDuration: attackType === 'tail' && this.canStun && Math.random() < 0.28 ? 0.55 : 0,
      });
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
