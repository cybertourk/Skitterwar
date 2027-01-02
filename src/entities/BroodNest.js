import { TILE } from '../world/TileTypes.js';

const NEST_SPECS = {
  small: {
    name: 'Small Brood Nest',
    spriteKey: 'nest_small',
    hp: 58,
    xp: 18,
    radius: 0.56,
    drawW: 1.42,
    drawH: 1.72,
    maxSpawns: 2,
    maxLiveChildren: 2,
    spawnInterval: 9.5,
  },
  medium: {
    name: 'Skitterwidget Brood Nest',
    spriteKey: 'nest_medium',
    hp: 92,
    xp: 28,
    radius: 0.68,
    drawW: 1.74,
    drawH: 1.82,
    maxSpawns: 3,
    maxLiveChildren: 2,
    spawnInterval: 8.5,
  },
  large: {
    name: 'Sprawling Brood Nest',
    spriteKey: 'nest_large',
    hp: 130,
    xp: 40,
    radius: 0.78,
    drawW: 2.32,
    drawH: 1.65,
    maxSpawns: 4,
    maxLiveChildren: 3,
    spawnInterval: 7.5,
  },
};

let nextNestId = 1;

/**
 * Destructible slate-and-wood Skitterwidget Brood Nest.
 * Periodically hatches Kiddywidgets when the hero approaches until destroyed,
 * and can conceal hidden Third Eye tomes, gold, or rations inside its wreckage.
 */
export class BroodNest {
  constructor(x, y, size = 'medium', depth = 1, tome = null) {
    const spec = NEST_SPECS[size] || NEST_SPECS.medium;
    const scale = 1 + (depth - 1) * 0.25;

    this.id = nextNestId++;
    this.isNest = true;
    this.kind = 'brood_nest';
    this.size = size;
    this.name = spec.name;
    this.spriteKey = spec.spriteKey;

    this.x = x;
    this.y = y;
    this.radius = spec.radius;
    this.drawW = spec.drawW;
    this.drawH = spec.drawH;

    this.maxHp = Math.round(spec.hp * scale);
    this.hp = this.maxHp;
    this.xpValue = Math.round(spec.xp * scale);

    this.maxSpawns = spec.maxSpawns;
    this.maxLiveChildren = spec.maxLiveChildren;
    this.spawnInterval = spec.spawnInterval;
    this.spawnedTotal = 0;
    this.spawnTimer = 3.2 + Math.random() * 2.5;
    this.childIds = [];

    this.tome = tome; // Hidden Benign Order of the Third Eye tome buried in nest
    this.hitFlash = 0;
    this.mindSliverTimer = 0;
    this.brandedTimer = 0;
    this.heatMetalTimer = 0;
    this.faerieFireTimer = 0;
    this.pulsePhase = Math.random() * Math.PI * 2;
    this.dead = false;
  }

  get isMindSlivered() {
    return this.mindSliverTimer > 0;
  }

  get isBranded() {
    return this.brandedTimer > 0;
  }

  get isHeatMetaled() {
    return this.heatMetalTimer > 0;
  }

  get isFaerieFired() {
    return this.faerieFireTimer > 0;
  }

  applyMindSliver(duration = 4.5) {
    if (this.dead) return;
    this.mindSliverTimer = Math.max(this.mindSliverTimer, duration);
  }

  applyBrand(duration = 5.0) {
    if (this.dead) return;
    this.brandedTimer = Math.max(this.brandedTimer, duration);
  }

  applyHeatMetal(duration = 6.5) {
    if (this.dead) return;
    this.heatMetalTimer = Math.max(this.heatMetalTimer, duration);
  }

  applyFaerieFire(duration = 8.5) {
    if (this.dead) return;
    this.faerieFireTimer = Math.max(this.faerieFireTimer, duration);
  }

  applyStagger() {
    // Nests are stationary piles of slate and splintered timber
  }

  knockback() {
    // Stationary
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

  update(dt, player, map, enemies, onHatch) {
    if (this.dead) return;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.mindSliverTimer > 0) this.mindSliverTimer = Math.max(0, this.mindSliverTimer - dt);
    if (this.brandedTimer > 0) this.brandedTimer = Math.max(0, this.brandedTimer - dt);
    if (this.heatMetalTimer > 0) this.heatMetalTimer = Math.max(0, this.heatMetalTimer - dt);
    if (this.faerieFireTimer > 0) this.faerieFireTimer = Math.max(0, this.faerieFireTimer - dt);
    this.pulsePhase += dt * 3.4;

    if (this.spawnedTotal >= this.maxSpawns) return;

    const tx = Math.floor(this.x);
    const ty = Math.floor(this.y);
    const visible = map.inBounds(tx, ty) && map.visible[map.idx(tx, ty)] === 1;
    // Only awaken and hatch when the player actually has line of sight to the nest
    if (!visible) return;

    // Count currently alive Kiddywidgets hatched from this nest
    const liveChildren = this.childIds.filter((cid) =>
      enemies.some((e) => !e.dead && e.id === cid)
    );
    this.childIds = liveChildren;
    if (liveChildren.length >= this.maxLiveChildren) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.spawnInterval;
      const spot = this._findAdjacentFloor(map);
      if (spot && onHatch) {
        const hatched = onHatch(this, spot.x, spot.y);
        if (hatched) {
          this.spawnedTotal += 1;
          this.childIds.push(hatched.id);
        }
      }
    }
  }

  _findAdjacentFloor(map) {
    const cx = Math.floor(this.x);
    const cy = Math.floor(this.y);
    const offsets = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ];
    for (const [dx, dy] of offsets) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (map.getTile(nx, ny) !== TILE.FLOOR) continue;
      if (map.collidesWithSolid && map.collidesWithSolid(nx + 0.5, ny + 0.5, 0.24)) continue;
      return { x: nx + 0.5, y: ny + 0.5 };
    }
    return null;
  }
}
