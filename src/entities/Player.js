import { getHeroSpec } from '../assets/tileManifest.js';
import { CONFIG } from '../config.js';
import { isSolidTile } from '../world/TileTypes.js';

/**
 * Playable hero state parameterized by hero spec (Corval the Kenku Sorcerer
 * or Wizbang the Autognome Artificer).
 */
export class Player {
  constructor(x, y, heroId = 'corval') {
    this.hero = getHeroSpec(heroId);
    this.heroId = this.hero.id;

    this.x = x;
    this.y = y;
    this.radius = CONFIG.PLAYER_RADIUS;
    this.facingAngle = Math.PI / 2; // face South initially to match natural token pose

    // Core Diablo-style RPG stats initialized from hero archetype
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 50;
    this.gold = 0;

    this.maxHp = this.hero.stats.maxHp;
    this.hp = this.maxHp;
    this.maxMp = this.hero.stats.maxMp;
    this.mp = this.maxMp;

    this.minDamage = this.hero.stats.minDamage;
    this.maxDamage = this.hero.stats.maxDamage;
    this.attackRange = this.hero.stats.attackRange;
    this.attackCooldownMax = this.hero.stats.attackCooldown;
    this.speed = this.hero.stats.speed;

    this.hpPotions = 3;
    this.mpPotions = 2;

    // Combat & animation timers
    this.attackCooldown = 0;
    this.novaCooldown = 0;
    this.castFlash = 0;
    this.hitFlash = 0;
    this.grappleTimer = 0;
    this.stunTimer = 0;
    this.walkCycle = 0;
    this.dead = false;

    // Click-to-move / chase state
    this.path = [];
    this.targetEnemy = null;
  }

  get tileX() {
    return Math.floor(this.x);
  }

  get tileY() {
    return Math.floor(this.y);
  }

  resetForFloor(x, y) {
    this.x = x;
    this.y = y;
    this.path = [];
    this.targetEnemy = null;
    this.grappleTimer = 0;
    this.stunTimer = 0;
  }

  updateTimers(dt) {
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.novaCooldown > 0) this.novaCooldown = Math.max(0, this.novaCooldown - dt);
    if (this.castFlash > 0) this.castFlash = Math.max(0, this.castFlash - dt);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.grappleTimer > 0) this.grappleTimer = Math.max(0, this.grappleTimer - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);

    // Gentle passive mana regeneration (slightly faster for Sorcerer)
    if (!this.dead && this.mp < this.maxMp) {
      const regen = this.heroId === 'corval' ? 3.2 : 2.3;
      this.mp = Math.min(this.maxMp, this.mp + regen * dt);
    }
  }

  moveBy(dx, dy, dt, map) {
    if (dx === 0 && dy === 0) return false;
    if (this.stunTimer > 0) return false;

    const slowFactor = this.grappleTimer > 0 ? 0.45 : 1;
    const stepX = dx * this.speed * slowFactor * dt;
    const stepY = dy * this.speed * slowFactor * dt;

    this.facingAngle = Math.atan2(dy, dx);
    this.walkCycle += dt * 10;

    // Independent axis sliding for silky doorway & wall navigation
    const nextX = this.x + stepX;
    if (!this._collides(nextX, this.y, map)) {
      this.x = nextX;
    }

    const nextY = this.y + stepY;
    if (!this._collides(this.x, nextY, map)) {
      this.y = nextY;
    }

    return true;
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

  rollDamage() {
    const base =
      this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
    const crit = Math.random() < 0.18;
    return {
      amount: crit ? Math.round(base * 1.6) : base,
      crit,
    };
  }

  takeDamage(amount) {
    if (this.dead) return 0;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.18;
    if (this.hp <= 0) {
      this.dead = true;
      this.path = [];
      this.targetEnemy = null;
    }
    return amount;
  }

  drinkHealthPotion() {
    if (this.dead || this.hpPotions <= 0 || this.hp >= this.maxHp) return false;
    this.hpPotions -= 1;
    const heal = Math.round(this.maxHp * 0.45);
    this.hp = Math.min(this.maxHp, this.hp + heal);
    return heal;
  }

  drinkManaPotion() {
    if (this.dead || this.mpPotions <= 0 || this.mp >= this.maxMp) return false;
    this.mpPotions -= 1;
    const restore = Math.round(this.maxMp * 0.55);
    this.mp = Math.min(this.maxMp, this.mp + restore);
    return restore;
  }

  gainXp(amount) {
    this.xp += amount;
    let leveledUp = false;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(this.xpToNext * 1.45);
      this.maxHp += this.heroId === 'wizbang' ? 22 : 14;
      this.maxMp += this.heroId === 'corval' ? 14 : 9;
      this.hp = this.maxHp;
      this.mp = this.maxMp;
      this.minDamage += 3;
      this.maxDamage += 4;
      leveledUp = true;
    }
    return leveledUp;
  }
}
