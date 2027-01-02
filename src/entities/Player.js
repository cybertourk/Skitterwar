import { getHeroSpec } from '../assets/tileManifest.js';
import { CONFIG } from '../config.js';
import { getRenownRank } from '../data/LoreData.js';
import { isSolidTile } from '../world/TileTypes.js';

// Paced to ~1 full cleared floor per level so spell unlocks span the entire delve
const XP_TABLE = [420, 620, 880, 1200, 1600, 2100, 2700, 3400];

function xpRequiredForNextLevel(level) {
  const idx = Math.max(0, level - 1);
  if (idx < XP_TABLE.length) return XP_TABLE[idx];
  return XP_TABLE[XP_TABLE.length - 1] + (idx - XP_TABLE.length + 1) * 750;
}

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
    this.xpToNext = xpRequiredForNextLevel(1);
    this.gold = 0;

    // Candlekeep Avowed Renown & lost volume tracking
    this.renown = 0;
    this.booksFoundTotal = 0;
    this.recoveredTomes = [];
    this.keys = 0;

    this.maxHp = this.hero.stats.maxHp;
    this.hp = this.maxHp;
    this.maxMp = this.hero.stats.maxMp;
    this.mp = this.maxMp;

    // Font of Magic — Sorcery Points (used by Corval's Metamagic & Bloodwell Vial)
    this.maxSp = this.hero.stats.maxSp || 0;
    this.sp = this.maxSp;

    // 5e Druid Wild Shape charges per Short Rest (starts at 2 for Solana, +1 every 2 levels)
    this.maxWildShapes = this.hero.stats.maxWildShapes || 0;
    this.wildShapes = this.maxWildShapes;

    this.minDamage = this.hero.stats.minDamage;
    this.maxDamage = this.hero.stats.maxDamage;
    this.attackRange = this.hero.stats.attackRange;
    this.attackCooldownMax = this.hero.stats.attackCooldown;
    this.speed = this.hero.stats.speed;

    this.hpPotions = 2;
    this.mpPotions = 1;
    this.rations = 1;

    // Combat & ability timers (Corval & Wizbang)
    this.attackCooldown = 0;
    this.novaCooldown = 0;
    this.shoveCooldown = 0;
    this.mistyStepCooldown = 0;
    this.shieldCooldown = 0;
    this.enervationCooldown = 0;
    this.metamagicCooldown = 0;

    this.k9DeployCooldown = 0;
    this.k9MountCooldown = 0;
    this.doubleTapCooldown = 0;
    this.brandingShotCooldown = 0;
    this.fieldRepairCooldown = 0;
    this.barrageCooldown = 0;

    // Extensible cooldown & buff maps for any additional heroes (Solana & future Periodicals)
    this.cooldowns = {};
    this.buffs = {};

    // Druid Wild Shape & Firbolg Hidden Step state (used by Solana & future druids/shifters)
    this.wildShapeForm = null; // 'constrictor_snake' | 'fire_elemental' | 'earth_elemental' | 'water_elemental' | 'air_elemental' | 'spider' | 'rat' | null
    this.wildShapeTimer = 0;
    this.wildShapeMaxDuration = 0;
    this.wildShapeHp = 0;
    this.wildShapeMaxHp = 0;
    this.wildShapeAuraTimer = 0;
    this.biteLungeTimer = 0;
    this.biteLungeMax = 0.2;
    this.biteLungeAngle = 0;
    this.hiddenStepTimer = 0;
    this.hiddenStepCritReady = false;
    this.fireShieldTimer = 0;
    this.crackCrawlAnim = null;

    this.shieldTimer = 0;
    this.shieldCharges = 0;
    this.aegisTimer = 0;
    this.infusorTimer = 0;
    this.calibratedTimer = 0;
    this.calibratedMaxDuration = 0;
    this.tempHp = 0;
    this.maxTempHp = 0;
    this.wellFedTimer = 0;
    this.wellFedMaxDuration = 0;
    this.metamagicTimer = 0;
    this.mountedTimer = 0;
    this.disengageCooldown = 0;
    this.dashTimer = 0;
    this.dashVx = 0;
    this.dashVy = 0;
    this.dashSpeed = 14.5;

    this.castFlash = 0;
    this.hitFlash = 0;
    this.grappleTimer = 0;
    this.stunTimer = 0;
    this.walkCycle = 0;
    this.dying = false;
    this.deathTimer = 0;
    this.deathDuration = 1.75;
    this.invulnTimer = 0;
    this.resurrections = 0;
    this.shopUpgrades = { maxHp: 0, maxMp: 0, damage: 0 };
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

  get isIncapacitated() {
    return this.dead || this.dying;
  }

  get hasMetamagic() {
    return this.metamagicTimer > 0;
  }

  get hasShieldWard() {
    return this.shieldTimer > 0 && this.shieldCharges > 0;
  }

  get hasFireShield() {
    return this.fireShieldTimer > 0 && !this.isIncapacitated;
  }

  get hasAegisProtocol() {
    return this.aegisTimer > 0 && !this.isIncapacitated;
  }

  get hasElementalInfusor() {
    return this.infusorTimer > 0 && !this.isIncapacitated;
  }

  get isCalibrated() {
    return this.calibratedTimer > 0 && !this.isIncapacitated;
  }

  get isMounted() {
    return this.mountedTimer > 0 && !this.isIncapacitated;
  }

  get isConstrictorSnake() {
    return this.wildShapeForm === 'constrictor_snake' && this.wildShapeTimer > 0 && !this.isIncapacitated;
  }

  get isFireElemental() {
    return this.wildShapeForm === 'fire_elemental' && this.wildShapeTimer > 0 && !this.isIncapacitated;
  }

  get isEarthElemental() {
    return this.wildShapeForm === 'earth_elemental' && this.wildShapeTimer > 0 && !this.isIncapacitated;
  }

  get isWaterElemental() {
    return this.wildShapeForm === 'water_elemental' && this.wildShapeTimer > 0 && !this.isIncapacitated;
  }

  get isAirElemental() {
    return this.wildShapeForm === 'air_elemental' && this.wildShapeTimer > 0 && !this.isIncapacitated;
  }

  get isTinyRat() {
    return this.wildShapeForm === 'rat' && !this.isIncapacitated;
  }

  get isTinySpider() {
    return this.wildShapeForm === 'spider' && !this.isIncapacitated;
  }

  get isTinyWildShaped() {
    return this.isTinyRat || this.isTinySpider;
  }

  get isElementalWildShaped() {
    return (
      this.isFireElemental ||
      this.isEarthElemental ||
      this.isWaterElemental ||
      this.isAirElemental
    );
  }

  get isWildShaped() {
    return (
      this.isConstrictorSnake ||
      this.isElementalWildShaped ||
      this.isTinyWildShaped
    );
  }

  get isHiddenStep() {
    return this.hiddenStepTimer > 0 && !this.isIncapacitated;
  }

  get hasSilveryAdvantage() {
    return (this.silveryAdvTimer || 0) > 0 && !this.isIncapacitated;
  }

  get isStealthed() {
    return this.isHiddenStep;
  }

  get isDashing() {
    return this.dashTimer > 0 && !this.isIncapacitated;
  }

  get renownRank() {
    return getRenownRank(this.renown, this.heroId);
  }

  getCooldown(key) {
    if (!key) return 0;
    if (typeof this[key] === 'number') return this[key];
    return this.cooldowns[key] || 0;
  }

  setCooldown(key, value) {
    if (!key) return;
    if (typeof this[key] === 'number') {
      this[key] = value;
    } else {
      this.cooldowns[key] = value;
    }
  }

  isStateActive(activeKey, companion = null, summons = null, aberration = null) {
    if (!activeKey) return false;
    if (activeKey === 'k9Active') return Boolean(companion && !companion.dead);
    if (activeKey === 'aberrationActive') return Boolean(aberration && !aberration.dead);
    if (activeKey === 'sparkyActive') return Boolean(aberration && !aberration.dead && aberration.form === 'sparky');
    if (activeKey === 'raptorsActive') {
      return Boolean(Array.isArray(summons) && summons.some((s) => !s.dead));
    }
    if (typeof this[activeKey] === 'boolean') return this[activeKey];
    return (this.buffs[activeKey] || 0) > 0;
  }

  addRenown(amount) {
    if (amount <= 0) return { gained: 0, rankedUp: false, rankTitle: this.renownRank };
    const beforeRank = this.renownRank;
    this.renown += amount;
    const afterRank = this.renownRank;
    return {
      gained: amount,
      rankedUp: afterRank !== beforeRank,
      rankTitle: afterRank,
    };
  }

  getAbilityUnlockLevel(abilityId) {
    const ab = this.hero.abilities && this.hero.abilities[abilityId];
    return ab && ab.unlockLevel ? ab.unlockLevel : 1;
  }

  isAbilityUnlocked(abilityId) {
    if (this.devUnlockAll) return true;
    return this.level >= this.getAbilityUnlockLevel(abilityId);
  }

  resetForFloor(x, y) {
    this.x = x;
    this.y = y;
    this.path = [];
    this.targetEnemy = null;
    this.grappleTimer = 0;
    this.stunTimer = 0;
    this.mountedTimer = 0;
    this.hiddenStepTimer = 0;
    this.hiddenStepCritReady = false;
    this.fireShieldTimer = 0;
    this.aegisTimer = 0;
    this.infusorTimer = 0;
    this.crackCrawlAnim = null;
    this.dashTimer = 0;
    this.disengageCooldown = 0;
  }

  updateTimers(dt) {
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.novaCooldown > 0) this.novaCooldown = Math.max(0, this.novaCooldown - dt);
    if (this.shoveCooldown > 0) this.shoveCooldown = Math.max(0, this.shoveCooldown - dt);
    if (this.mistyStepCooldown > 0) this.mistyStepCooldown = Math.max(0, this.mistyStepCooldown - dt);
    if (this.shieldCooldown > 0) this.shieldCooldown = Math.max(0, this.shieldCooldown - dt);
    if (this.enervationCooldown > 0) this.enervationCooldown = Math.max(0, this.enervationCooldown - dt);
    if (this.metamagicCooldown > 0) this.metamagicCooldown = Math.max(0, this.metamagicCooldown - dt);

    if (this.k9DeployCooldown > 0) this.k9DeployCooldown = Math.max(0, this.k9DeployCooldown - dt);
    if (this.k9MountCooldown > 0) this.k9MountCooldown = Math.max(0, this.k9MountCooldown - dt);
    if (this.doubleTapCooldown > 0) this.doubleTapCooldown = Math.max(0, this.doubleTapCooldown - dt);
    if (this.brandingShotCooldown > 0) this.brandingShotCooldown = Math.max(0, this.brandingShotCooldown - dt);
    if (this.fieldRepairCooldown > 0) this.fieldRepairCooldown = Math.max(0, this.fieldRepairCooldown - dt);
    if (this.barrageCooldown > 0) this.barrageCooldown = Math.max(0, this.barrageCooldown - dt);
    if (this.disengageCooldown > 0) this.disengageCooldown = Math.max(0, this.disengageCooldown - dt);

    for (const k of Object.keys(this.cooldowns)) {
      if (this.cooldowns[k] > 0) {
        this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
      }
    }
    for (const k of Object.keys(this.buffs)) {
      if (this.buffs[k] > 0) {
        this.buffs[k] = Math.max(0, this.buffs[k] - dt);
      }
    }

    if (this.wildShapeTimer > 0 && !this.isTinyWildShaped) {
      const wasAir = this.wildShapeForm === 'air_elemental';
      this.wildShapeTimer = Math.max(0, this.wildShapeTimer - dt);
      if (this.wildShapeTimer === 0) {
        this.wildShapeForm = null;
        this.wildShapeMaxDuration = 0;
        this.wildShapeAuraTimer = 0;
        if (wasAir) {
          this._needsRelocateAfterHover = true;
        }
      }
    }
    if (this.fireShieldTimer > 0) {
      this.fireShieldTimer = Math.max(0, this.fireShieldTimer - dt);
    }
    if (this.aegisTimer > 0) {
      this.aegisTimer = Math.max(0, this.aegisTimer - dt);
    }
    if (this.infusorTimer > 0) {
      this.infusorTimer = Math.max(0, this.infusorTimer - dt);
    }
    if (this.calibratedTimer > 0) {
      this.calibratedTimer = Math.max(0, this.calibratedTimer - dt);
      if (this.calibratedTimer === 0) this.calibratedMaxDuration = 0;
    }
    if (this.biteLungeTimer > 0) {
      this.biteLungeTimer = Math.max(0, this.biteLungeTimer - dt);
    }
    if (this.hiddenStepTimer > 0) {
      this.hiddenStepTimer = Math.max(0, this.hiddenStepTimer - dt);
      if (this.hiddenStepTimer === 0) {
        this.hiddenStepCritReady = false;
      }
    }

    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (this.shieldTimer === 0) this.shieldCharges = 0;
    }
    if (this.wellFedTimer > 0) {
      this.wellFedTimer = Math.max(0, this.wellFedTimer - dt);
      if (this.wellFedTimer === 0) this.wellFedMaxDuration = 0;
    }
    if (this.metamagicTimer > 0) this.metamagicTimer = Math.max(0, this.metamagicTimer - dt);
    if (this.silveryAdvTimer > 0) this.silveryAdvTimer = Math.max(0, this.silveryAdvTimer - dt);
    if (this.mountedTimer > 0) this.mountedTimer = Math.max(0, this.mountedTimer - dt);
    if (this.castFlash > 0) this.castFlash = Math.max(0, this.castFlash - dt);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.grappleTimer > 0) this.grappleTimer = Math.max(0, this.grappleTimer - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);

    // Slow ambient mana trickle so Mana Vials & Resting with Rations genuinely matter
    if (!this.isIncapacitated && this.mp < this.maxMp) {
      const baseRegen = this.hero.stats.mpRegen ?? 0.34;
      const wellFedMult = this.wellFedTimer > 0 ? 1.65 : this.calibratedTimer > 0 ? 1.45 : 1.0;
      this.mp = Math.min(this.maxMp, this.mp + baseRegen * wellFedMult * dt);
    }

    // Very slow Sorcery Point trickle via Bloodwell Vial +2 (main gains come from kills & Mana Vials)
    if (!this.isIncapacitated && this.maxSp > 0 && this.sp < this.maxSp) {
      this.sp = Math.min(this.maxSp, this.sp + 0.02 * dt);
    }
  }

  startDisengage(dirX, dirY) {
    if (this.isIncapacitated || this.stunTimer > 0 || this.disengageCooldown > 0 || this.dashTimer > 0) {
      return false;
    }
    const len = Math.hypot(dirX, dirY);
    if (len < 0.001) return false;
    this.dashVx = dirX / len;
    this.dashVy = dirY / len;
    this.dashTimer = 0.16;
    this.disengageCooldown = 1.2;
    this.invulnTimer = Math.max(this.invulnTimer, 0.24);
    this.grappleTimer = 0;
    return true;
  }

  updateDash(dt, map) {
    if (this.dashTimer <= 0 || this.isIncapacitated) return false;
    const stepDt = Math.min(dt, this.dashTimer);
    this.dashTimer = Math.max(0, this.dashTimer - dt);

    const mountBonus = this.isMounted ? 1.18 : this.isAirElemental ? 1.16 : this.isTinyWildShaped ? 1.12 : 1.0;
    const totalStep = this.dashSpeed * mountBonus * stepDt;
    const subSteps = 2;
    const subX = (this.dashVx * totalStep) / subSteps;
    const subY = (this.dashVy * totalStep) / subSteps;

    for (let i = 0; i < subSteps; i++) {
      if (!this._collides(this.x + subX, this.y, map)) {
        this.x += subX;
      }
      if (!this._collides(this.x, this.y + subY, map)) {
        this.y += subY;
      }
    }
    this.walkCycle += stepDt * 18;
    return true;
  }

  moveBy(dx, dy, dt, map, preserveFacing = false) {
    if (dx === 0 && dy === 0) return false;
    if (this.stunTimer > 0 || this.isIncapacitated) return false;

    const slowFactor = this.grappleTimer > 0 && !this.isWildShaped ? 0.45 : 1;
    let speedMult = 1;
    if (this.isMounted && this.hero.abilities && this.hero.abilities.mountK9) {
      speedMult *= this.hero.abilities.mountK9.speedMult || 1.48;
    }
    if (this.isTinyWildShaped) {
      speedMult *= 1.44;
    } else if (this.isConstrictorSnake && this.hero.abilities && this.hero.abilities.wildShapeConstrictor) {
      speedMult *= this.hero.abilities.wildShapeConstrictor.speedMult || 1.14;
    } else if (this.isFireElemental && this.hero.abilities && this.hero.abilities.wildShapeFire) {
      speedMult *= this.hero.abilities.wildShapeFire.speedMult || 1.26;
    } else if (this.isEarthElemental && this.hero.abilities && this.hero.abilities.wildShapeEarth) {
      speedMult *= this.hero.abilities.wildShapeEarth.speedMult || 0.94;
    } else if (this.isWaterElemental && this.hero.abilities && this.hero.abilities.wildShapeWater) {
      speedMult *= this.hero.abilities.wildShapeWater.speedMult || 1.18;
    } else if (this.isAirElemental && this.hero.abilities && this.hero.abilities.wildShapeAir) {
      speedMult *= this.hero.abilities.wildShapeAir.speedMult || 1.38;
    }
    if (this.isHiddenStep && this.hero.abilities && this.hero.abilities.hiddenStep) {
      speedMult *= this.hero.abilities.hiddenStep.speedMult || 1.35;
    }

    const stepX = dx * this.speed * speedMult * slowFactor * dt;
    const stepY = dy * this.speed * speedMult * slowFactor * dt;

    if (!preserveFacing) {
      this.facingAngle = Math.atan2(dy, dx);
    }
    const cycleRate = this.isTinyWildShaped
      ? 20
      : this.isConstrictorSnake
        ? 11
        : this.isMounted || this.isFireElemental || this.isAirElemental
          ? 14
          : 10;
    this.walkCycle += dt * cycleRate;

    // Independent axis sliding for silky doorway, furniture, and wall-crack navigation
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
    if (this.isTinyWildShaped && map.collidesWithSolid) {
      // Tiny Rat / Spider scuttles underneath furniture and slips right through highlighted Wall Cracks!
      return map.collidesWithSolid(cx, cy, 0.2, {
        ignoreFurniture: true,
        canUseWallCracks: true,
      });
    }
    if (this.isAirElemental && map.collidesWithSolid) {
      // Air Elemental hovers cleanly over desks, tables, and chairs (still blocked by walls & closed doors)
      return map.collidesWithSolid(cx, cy, this.radius, {
        ignoreFurniture: true,
        canUseWallCracks: false,
      });
    }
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

  _collidesNormal(cx, cy, map) {
    if (map.collidesWithSolid) {
      return map.collidesWithSolid(cx, cy, this.radius);
    }
    return this._collides(cx, cy, map);
  }

  consumeSilveryAdvantage() {
    if ((this.silveryAdvTimer || 0) > 0) {
      this.silveryAdvTimer = 0;
      return true;
    }
    return false;
  }

  rollDamage() {
    const base =
      this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
    if (this.consumeSilveryAdvantage()) {
      return {
        amount: Math.round(base * 1.92),
        crit: true,
        silveryAdv: true,
      };
    }
    const baseCrit = this.hero.stats.baseCrit ?? 0.18;
    const calibBonus = this.isCalibrated ? (this.hero.utility && this.hero.utility.critBonus) || 0.16 : 0;
    const critChance = Math.min(0.62, baseCrit + calibBonus + (this.level - 1) * 0.02);
    const crit = Math.random() < critChance;
    return {
      amount: crit ? Math.round(base * 1.6) : base,
      crit,
      silveryAdv: false,
    };
  }

  heal(amount) {
    if (this.isIncapacitated || amount <= 0) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + Math.round(amount));
    return Math.round(this.hp - before);
  }

  grantTempHp(amount) {
    if (this.isIncapacitated || amount <= 0) return this.tempHp;
    const amt = Math.round(amount);
    if (amt > this.tempHp) {
      this.tempHp = amt;
      this.maxTempHp = Math.max(this.maxTempHp, amt);
    }
    return this.tempHp;
  }

  takeDamage(amount) {
    if (this.isIncapacitated) {
      return { taken: 0, tempAbsorbed: 0, evaded: false, formReverted: false, blocked: false, deflected: false, fatal: false, invulnerable: false };
    }
    if (this.invulnTimer > 0) {
      return { taken: 0, tempAbsorbed: 0, evaded: false, formReverted: false, blocked: false, deflected: false, fatal: false, invulnerable: true };
    }

    // Tiny Rat / Spider Wild Shape: very hard to hit (68% evasion) and uses separate Form HP!
    if (this.isTinyWildShaped) {
      if (Math.random() < 0.68) {
        return {
          taken: 0,
          tempAbsorbed: 0,
          evaded: true,
          formReverted: false,
          blocked: false,
          deflected: false,
          fatal: false,
          invulnerable: false,
        };
      }
      const dmg = Math.max(1, Math.round(amount));
      this.wildShapeHp = Math.max(0, this.wildShapeHp - dmg);
      this.hitFlash = 0.18;
      if (this.wildShapeHp <= 0) {
        this.wildShapeForm = null;
        this.wildShapeTimer = 0;
        this.wildShapeMaxDuration = 0;
        this.wildShapeHp = 0;
        this.wildShapeMaxHp = 0;
        this.invulnTimer = Math.max(this.invulnTimer, 0.55);
        return {
          taken: dmg,
          tempAbsorbed: 0,
          evaded: false,
          formReverted: true,
          blocked: false,
          deflected: false,
          fatal: false,
          invulnerable: false,
        };
      }
      return {
        taken: dmg,
        tempAbsorbed: 0,
        evaded: false,
        formReverted: false,
        formHit: true,
        blocked: false,
        deflected: false,
        fatal: false,
        invulnerable: false,
      };
    }

    // Shield / Barrier Tattoo deflects incoming construct strikes
    if (this.hasShieldWard) {
      this.shieldCharges -= 1;
      if (this.shieldCharges <= 0) this.shieldTimer = 0;
      const chip = Math.max(1, Math.round(amount * 0.2));
      this.hp = Math.max(1, this.hp - chip);
      return { taken: chip, tempAbsorbed: 0, evaded: false, formReverted: false, blocked: true, deflected: false, fatal: false, invulnerable: false };
    }

    // Mounted K-9 Deflect Attack, Wizbang Aegis Protocol, or Wild Shape natural resilience mitigates incoming strikes
    let finalAmount = amount;
    let deflected = false;
    let fireShielded = false;
    let aegisDeflected = false;
    if (this.hasAegisProtocol) {
      finalAmount = Math.max(1, Math.round(finalAmount * 0.55));
      aegisDeflected = true;
    }
    if (this.isMounted) {
      finalAmount = Math.max(1, Math.round(finalAmount * 0.7));
      deflected = true;
    } else if (this.isEarthElemental) {
      finalAmount = Math.max(1, Math.round(finalAmount * 0.5));
      deflected = true;
    } else if (this.isWaterElemental) {
      finalAmount = Math.max(1, Math.round(finalAmount * 0.62));
      deflected = true;
    } else if (this.isFireElemental) {
      finalAmount = Math.max(1, Math.round(finalAmount * 0.7));
      deflected = true;
    } else if (this.isAirElemental) {
      finalAmount = Math.max(1, Math.round(finalAmount * 0.72));
      deflected = true;
    } else if (this.isConstrictorSnake) {
      finalAmount = Math.max(1, Math.round(finalAmount * 0.76));
      deflected = true;
    }

    if (this.hasFireShield) {
      finalAmount = Math.max(1, Math.round(finalAmount * 0.65));
      fireShielded = true;
    }

    // Temporary HP (e.g. Solana's Chef Bolstering Treats / Wizbang's Calibration) absorbs damage first
    let tempAbsorbed = 0;
    if (this.tempHp > 0 && finalAmount > 0) {
      tempAbsorbed = Math.min(this.tempHp, finalAmount);
      this.tempHp -= tempAbsorbed;
      finalAmount -= tempAbsorbed;
      if (this.tempHp <= 0) {
        this.tempHp = 0;
        this.maxTempHp = 0;
      }
    }

    if (finalAmount > 0) {
      this.hp = Math.max(0, this.hp - finalAmount);
      this.hitFlash = 0.2;
    }
    let fatal = false;
    if (this.hp <= 0) {
      // Begin dramatic slow-death phase instead of an abrupt instant Game Over
      this.dying = true;
      this.deathTimer = this.deathDuration;
      this.mountedTimer = 0;
      this.wildShapeTimer = 0;
      this.wildShapeForm = null;
      this.wildShapeHp = 0;
      this.wildShapeMaxHp = 0;
      this.hiddenStepTimer = 0;
      this.hiddenStepCritReady = false;
      this.fireShieldTimer = 0;
      this.aegisTimer = 0;
      this.infusorTimer = 0;
      this.shieldTimer = 0;
      this.shieldCharges = 0;
      this.metamagicTimer = 0;
      this.silveryAdvTimer = 0;
      this.buffs = {};
      this.calibratedTimer = 0;
      this.calibratedMaxDuration = 0;
      this.tempHp = 0;
      this.maxTempHp = 0;
      this.wellFedTimer = 0;
      this.wellFedMaxDuration = 0;
      this.path = [];
      this.targetEnemy = null;
      this.grappleTimer = 0;
      this.stunTimer = 0;
      fatal = true;
    }
    return {
      taken: finalAmount,
      tempAbsorbed,
      evaded: false,
      formReverted: false,
      blocked: false,
      deflected,
      fireShielded,
      aegisDeflected,
      fatal,
      invulnerable: false,
    };
  }

  reviveInPlace() {
    this.dying = false;
    this.dead = false;
    this.deathTimer = 0;
    this.mountedTimer = 0;
    this.wildShapeTimer = 0;
    this.wildShapeForm = null;
    this.wildShapeHp = 0;
    this.wildShapeMaxHp = 0;
    this.hiddenStepTimer = 0;
    this.hiddenStepCritReady = false;
    this.fireShieldTimer = 0;
    this.aegisTimer = 0;
    this.infusorTimer = 0;
    this.shieldTimer = 0;
    this.shieldCharges = 0;
    this.metamagicTimer = 0;
    this.silveryAdvTimer = 0;
    this.buffs = {};
    this.calibratedTimer = 0;
    this.calibratedMaxDuration = 0;
    this.tempHp = 0;
    this.maxTempHp = 0;
    this.wellFedTimer = 0;
    this.wellFedMaxDuration = 0;
    this.crackCrawlAnim = null;
    this.hp = Math.max(1, Math.round(this.maxHp * 0.5));
    this.mp = Math.round(this.maxMp * 0.5);
    if (this.maxSp > 0) {
      this.sp = Math.max(this.sp, Math.floor(this.maxSp * 0.5));
    }
    if (this.maxWildShapes > 0) {
      this.wildShapes = Math.max(this.wildShapes, Math.ceil(this.maxWildShapes * 0.5));
    }
    this.invulnTimer = 2.6;
    this.hitFlash = 0;
    this.grappleTimer = 0;
    this.stunTimer = 0;
    this.path = [];
    this.targetEnemy = null;
    this.resurrections += 1;
  }

  drinkHealthPotion() {
    if (this.isIncapacitated || this.hpPotions <= 0 || this.hp >= this.maxHp) return false;
    this.hpPotions -= 1;
    const heal = Math.round(this.maxHp * 0.45);
    this.hp = Math.min(this.maxHp, this.hp + heal);
    return heal;
  }

  drinkManaPotion() {
    if (this.isIncapacitated || this.mpPotions <= 0) return false;
    if (this.mp >= this.maxMp && (this.maxSp === 0 || this.sp >= this.maxSp)) return false;
    this.mpPotions -= 1;
    const restore = Math.round(this.maxMp * 0.55);
    this.mp = Math.min(this.maxMp, this.mp + restore);
    if (this.maxSp > 0) {
      this.sp = Math.min(this.maxSp, this.sp + 2);
    }
    return restore;
  }

  restWithRation() {
    if (this.isIncapacitated || this.rations <= 0) return null;
    const needsHp = this.hp < this.maxHp;
    const needsMp = this.mp < this.maxMp;
    const needsSp = this.maxSp > 0 && this.sp < this.maxSp;
    const needsWs = this.maxWildShapes > 0 && this.wildShapes < this.maxWildShapes;
    const util = this.hero && this.hero.utility;
    const isChef = Boolean(util && util.kind === 'chef_treat');
    const needsChefMeal = isChef && this.tempHp <= 0;
    if (!needsHp && !needsMp && !needsSp && !needsWs && !needsChefMeal) return { alreadyFull: true };

    this.rations -= 1;
    const hpGain = Math.round(this.maxHp - this.hp);
    const mpGain = Math.round(this.maxMp - this.mp);
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    if (this.maxSp > 0) this.sp = this.maxSp;
    if (this.maxWildShapes > 0) this.wildShapes = this.maxWildShapes;

    let chefMealTempHp = 0;
    if (isChef) {
      chefMealTempHp =
        (util.restTempHpBase || 24) + (this.level - 1) * (util.restTempHpPerLevel || 5);
      this.grantTempHp(chefMealTempHp);
      const dur = util.restBuffDuration || 60;
      this.wellFedTimer = Math.max(this.wellFedTimer, dur);
      this.wellFedMaxDuration = Math.max(this.wellFedMaxDuration, dur);
    }

    this.grappleTimer = 0;
    this.stunTimer = 0;
    this.novaCooldown = 0;
    this.shoveCooldown = 0;
    this.mistyStepCooldown = 0;
    this.shieldCooldown = 0;
    this.enervationCooldown = 0;
    this.metamagicCooldown = 0;
    this.k9DeployCooldown = 0;
    this.k9MountCooldown = 0;
    this.doubleTapCooldown = 0;
    this.brandingShotCooldown = 0;
    this.fieldRepairCooldown = 0;
    this.barrageCooldown = 0;
    for (const k of Object.keys(this.cooldowns)) {
      this.cooldowns[k] = 0;
    }

    return { alreadyFull: false, hpGain, mpGain, chefMealTempHp };
  }

  gainXp(amount) {
    this.xp += amount;
    let leveledUp = false;
    const unlockedAbilities = [];

    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = xpRequiredForNextLevel(this.level);
      this.maxHp += this.hero.stats.hpPerLevel ?? 14;
      this.maxMp += this.hero.stats.mpPerLevel ?? 10;
      if (this.maxSp > 0) {
        this.maxSp = Math.min(12, this.maxSp + 1);
      }
      if (this.hero.stats.maxWildShapes > 0) {
        const nextMaxWs = Math.min(
          6,
          this.hero.stats.maxWildShapes + Math.floor((this.level - 1) / 2)
        );
        if (nextMaxWs > this.maxWildShapes) {
          const gained = nextMaxWs - this.maxWildShapes;
          this.maxWildShapes = nextMaxWs;
          this.wildShapes = Math.min(this.maxWildShapes, this.wildShapes + gained);
        }
      }
      // Leveling up raises max capacity and spell power without refilling current HP/MP
      this.minDamage += 3;
      this.maxDamage += 4;
      leveledUp = true;

      if (this.hero.abilities) {
        for (const spec of Object.values(this.hero.abilities)) {
          if (spec.unlockLevel === this.level) {
            unlockedAbilities.push(spec);
          }
        }
      }
    }
    return { leveledUp, unlockedAbilities };
  }
}
