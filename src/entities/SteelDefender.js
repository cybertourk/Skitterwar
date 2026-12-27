import { isSolidTile } from '../world/TileTypes.js';

/**
 * Wizbang Coppertop-Bronzebeard's Steel Defender: K-9.
 * Armed with Force-Empowered Rend, fast 40-ft gallop speed, loyal heel AI,
 * and an impeccably polite British voice module.
 */
export class SteelDefender {
  constructor(x, y, playerLevel = 1, duration = 14.0) {
    this.kind = 'k9';
    this.name = 'K-9';
    this.x = x;
    this.y = y;
    this.radius = 0.28;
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
    this.hitFlash = 0;
    this.biteFlash = 0;
    this.animPhase = 0;
    this.barkTimer = 2.6;
    this.dead = false;
    this.expired = false;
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

  _moveToward(tx, ty, dt, map) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.05) return;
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
  }

  update(dt, player, targets, map, onAttackTarget) {
    if (this.dead) return;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.biteFlash > 0) this.biteFlash = Math.max(0, this.biteFlash - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.barkTimer > 0) this.barkTimer = Math.max(0, this.barkTimer - dt);

    this.animPhase += dt * 11;
    this.life -= dt;
    if (this.life <= 0) {
      this.dead = true;
      this.expired = true;
      return;
    }

    // Pick nearest visible/alerted enemy or Brood Nest within 8.5 tiles of K-9 or Wizbang
    let target = null;
    let bestScore = Infinity;
    for (const foe of targets) {
      if (foe.dead) continue;
      const fx = Math.floor(foe.x);
      const fy = Math.floor(foe.y);
      const visible = map.inBounds(fx, fy) && map.visible[map.idx(fx, fy)] === 1;
      const dK9 = Math.hypot(foe.x - this.x, foe.y - this.y);
      const dHero = Math.hypot(foe.x - player.x, foe.y - player.y);
      if (!visible && !foe.alerted && dK9 > 3.5) continue;
      if (dK9 > 8.5 && dHero > 8.5) continue;
      const score = dK9 + (foe.isNest ? 1.2 : 0);
      if (score < bestScore) {
        bestScore = score;
        target = foe;
      }
    }

    if (target) {
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);
      const reach = this.attackRange + (target.radius || 0.3);

      if (dist > reach) {
        this._moveToward(target.x, target.y, dt, map);
      } else if (this.attackCooldown <= 0) {
        this.facingAngle = Math.atan2(dy, dx);
        this.attackCooldown = this.attackCooldownMax;
        this.biteFlash = 0.26;
        const base =
          this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
        const crit = Math.random() < 0.2;
        const dmg = crit ? Math.round(base * 1.55) : base;
        onAttackTarget(this, target, dmg, crit);
      }
      return;
    }

    // No threats nearby — trot faithfully back to heel beside Wizbang
    const distHero = Math.hypot(player.x - this.x, player.y - this.y);
    if (distHero > 1.35) {
      this._moveToward(player.x, player.y, dt, map);
    }
  }
}
