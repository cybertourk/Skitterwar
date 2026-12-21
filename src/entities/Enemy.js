import { isSolidTile } from '../world/TileTypes.js';

const ARCHETYPES = {
  skitterer: {
    name: 'Crypt Skitterer',
    hp: 34,
    speed: 2.85,
    damage: [6, 10],
    xp: 20,
    radius: 0.28,
    aggroRange: 6.2,
    attackRange: 0.95,
    attackCooldown: 0.95,
    color: '#7c392b',
    accent: '#e87846',
  },
  skeleton: {
    name: 'Catacomb Skeleton',
    hp: 48,
    speed: 2.15,
    damage: [9, 14],
    xp: 28,
    radius: 0.3,
    aggroRange: 5.8,
    attackRange: 1.05,
    attackCooldown: 1.15,
    color: '#c9bfa9',
    accent: '#9c2525',
  },
  cultist: {
    name: 'Ash Cultist',
    hp: 62,
    speed: 2.35,
    damage: [12, 18],
    xp: 42,
    radius: 0.31,
    aggroRange: 6.8,
    attackRange: 1.15,
    attackCooldown: 1.05,
    color: '#5a1e24',
    accent: '#e0a943',
  },
};

let nextEnemyId = 1;

/**
 * Dungeon foe with aggro detection, obstacle-sliding pursuit, and melee attacks.
 */
export class Enemy {
  constructor(x, y, kind = 'skitterer', depth = 1) {
    const spec = ARCHETYPES[kind] || ARCHETYPES.skitterer;
    const scale = 1 + (depth - 1) * 0.28;

    this.id = nextEnemyId++;
    this.kind = kind;
    this.name = spec.name;
    this.x = x;
    this.y = y;
    this.radius = spec.radius;

    this.maxHp = Math.round(spec.hp * scale);
    this.hp = this.maxHp;
    this.speed = spec.speed;
    this.minDamage = Math.round(spec.damage[0] * scale);
    this.maxDamage = Math.round(spec.damage[1] * scale);
    this.xpValue = Math.round(spec.xp * scale);

    this.aggroRange = spec.aggroRange;
    this.attackRange = spec.attackRange;
    this.attackCooldownMax = spec.attackCooldown;
    this.attackCooldown = 0.25;

    this.color = spec.color;
    this.accent = spec.accent;

    this.facingAngle = Math.random() * Math.PI * 2;
    this.hitFlash = 0;
    this.alerted = false;
    this.dead = false;
    this.animPhase = Math.random() * Math.PI * 2;
  }

  update(dt, player, map, onAttackPlayer) {
    if (this.dead) return;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.animPhase += dt * 7;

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
      this.attackCooldown = this.attackCooldownMax;
      const dmg =
        this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
      onAttackPlayer(this, dmg);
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
