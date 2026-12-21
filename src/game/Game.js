import { HERO_MANIFEST } from '../assets/tileManifest.js';
import { CONFIG } from '../config.js';
import { AssetLoader } from '../engine/AssetLoader.js';
import { Camera } from '../engine/Camera.js';
import { Input } from '../engine/Input.js';
import { Enemy } from '../entities/Enemy.js';
import { Player } from '../entities/Player.js';
import { Renderer } from '../render/Renderer.js';
import { HUD } from '../ui/HUD.js';
import { generateDungeon } from '../world/DungeonGenerator.js';
import { findPath } from '../world/Pathfinding.js';
import { TILE, isDoorTile, isSolidTile } from '../world/TileTypes.js';
import { computeVisibility } from '../world/Visibility.js';

/**
 * Top-level Skitterwar game coordinator & real-time loop.
 */
export class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.minimapCanvas = document.getElementById('minimap-canvas');

    this.assets = new AssetLoader(CONFIG.TILE_SIZE);
    this.camera = new Camera();
    this.input = new Input(this.canvas);
    this.renderer = null;

    this.selectedHeroId = 'corval';
    this.depth = 1;
    this.map = null;
    this.player = null;
    this.enemies = [];
    this.loot = [];
    this.projectiles = [];
    this.effects = [];
    this.floatingTexts = [];
    this.hoverTile = null;

    this.hud = new HUD({
      onNewRun: () => this.startNewRun(),
      onSelectHero: (heroId) => this.selectHero(heroId),
      onUseHpPotion: () => this.useHealthPotion(),
      onUseMpPotion: () => this.useManaPotion(),
      onCastNova: () => this.castHeroNova(),
      onInteract: () => this.interactNearby(),
    });

    this._lastTime = 0;
    this._running = false;
  }

  async init() {
    await this.assets.loadAll();
    this.renderer = new Renderer(this.canvas, this.minimapCanvas, this.assets);
    this.hud.renderAssetStatus(this.assets.status);
    this.hud.renderHeroOptions(HERO_MANIFEST, this.assets, this.selectedHeroId);

    window.addEventListener('resize', () => this.renderer.resize());

    this.input.onCanvasClick = (sx, sy) => this.handleCanvasClick(sx, sy);
    this.input.onKeyAction = (code) => this.handleKeyAction(code);

    this.startNewRun(this.selectedHeroId);

    // Show hero picker modal on first load so player can immediately pick Corval or Wizbang
    this.hud.toggleHeroModal(true);

    this._running = true;
    this._lastTime = performance.now();
    requestAnimationFrame((ts) => this._loop(ts));
  }

  selectHero(heroId) {
    this.selectedHeroId = heroId;
    this.hud.toggleHeroModal(false);
    this.startNewRun(heroId);
  }

  startNewRun(heroId = this.selectedHeroId) {
    this.selectedHeroId = heroId;
    this.depth = 1;
    this.player = new Player(0, 0, heroId);
    this.hud.clearLog();
    this.hud.setActiveHero(this.player.hero, this.assets);
    this._buildFloor(1);
    this.hud.log(
      `Weeks after the Barn Door incident, the Great Readers dispatch ${this.player.hero.fullName} into Candlekeep's lower levels.`,
      'system'
    );
    this.hud.log(
      `Unculled Skitterwidgets and Kiddywidgets have overrun the ${this.map.displayName}.`,
      'default'
    );
  }

  _buildFloor(depth) {
    this.depth = depth;
    this.map = generateDungeon(depth);
    this.player.resetForFloor(this.map.spawn.x, this.map.spawn.y);

    this.enemies = this.map.enemySpawns.map(
      (s) => new Enemy(s.x, s.y, s.kind, depth)
    );
    this.loot = this.map.lootSpawns.map((l) => ({ ...l }));
    this.projectiles = [];
    this.effects = [];
    this.floatingTexts = [];

    computeVisibility(this.map, this.player.x, this.player.y);
    this.camera.snapTo(
      this.player.x * CONFIG.TILE_SIZE,
      this.player.y * CONFIG.TILE_SIZE
    );
  }

  handleKeyAction(code) {
    if (code === 'KeyM') {
      this.hud.toggleMinimap();
      return;
    }
    if (code === 'KeyG') {
      this.hud.toggleAssetDrawer();
      return;
    }
    if (code === 'KeyH') {
      this.hud.toggleHeroModal();
      return;
    }
    if (code === 'Escape') {
      this.hud.toggleHeroModal(false);
      this.hud.toggleAssetDrawer(false);
      return;
    }

    if (this.hud.isHeroModalOpen()) return;

    if (this.player.dead) {
      if (code === 'Enter' || code === 'Space') {
        this.startNewRun();
      }
      return;
    }

    if (code === 'Digit1') this.useHealthPotion();
    else if (code === 'Digit2') this.useManaPotion();
    else if (code === 'KeyQ' || code === 'Digit3') this.castHeroNova();
    else if (code === 'KeyE' || code === 'Space') this.interactNearby();
  }

  handleCanvasClick(screenX, screenY) {
    if (this.player.dead || this.hud.isHeroModalOpen()) return;

    const world = this.camera.screenToWorldTile(
      screenX,
      screenY,
      this.renderer.width,
      this.renderer.height
    );
    const clickWorldTileX = world.worldX / CONFIG.TILE_SIZE;
    const clickWorldTileY = world.worldY / CONFIG.TILE_SIZE;

    // 1. Check if player clicked on a visible enemy
    const clickedEnemy = this.enemies.find((e) => {
      if (e.dead) return false;
      const ex = Math.floor(e.x);
      const ey = Math.floor(e.y);
      if (!this.map.inBounds(ex, ey) || !this.map.visible[this.map.idx(ex, ey)]) return false;
      return Math.hypot(e.x - clickWorldTileX, e.y - clickWorldTileY) <= 0.72;
    });

    if (clickedEnemy) {
      this.player.targetEnemy = clickedEnemy;
      this.player.path = [];
      const dist = Math.hypot(clickedEnemy.x - this.player.x, clickedEnemy.y - this.player.y);
      if (dist <= this.player.attackRange && this._hasClearShot(clickedEnemy)) {
        this._fireHeroAttack(clickedEnemy);
      } else {
        this.player.path = findPath(
          this.map,
          this.player.tileX,
          this.player.tileY,
          Math.floor(clickedEnemy.x),
          Math.floor(clickedEnemy.y),
          true
        );
      }
      return;
    }

    if (!this.map.inBounds(world.tx, world.ty)) return;

    // 2. Adjacent door click
    const clickedTile = this.map.getTile(world.tx, world.ty);
    const tileDist = Math.hypot(
      world.tx + 0.5 - this.player.x,
      world.ty + 0.5 - this.player.y
    );

    if (isDoorTile(clickedTile) && tileDist <= 1.85) {
      this._toggleDoorAt(world.tx, world.ty);
      return;
    }

    // 3. Stairs click
    if (clickedTile === TILE.STAIRS_DOWN && tileDist <= 1.4) {
      this._descendStairs();
      return;
    }

    // 4. Click-to-move A* path
    this.player.targetEnemy = null;
    this.player.path = findPath(
      this.map,
      this.player.tileX,
      this.player.tileY,
      world.tx,
      world.ty,
      true
    );
  }

  useHealthPotion() {
    const healed = this.player.drinkHealthPotion();
    if (healed) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.5, `+${healed} HP`, '#f05a5a', true);
      this.hud.log(`Drank a crimson vial (+${healed} HP).`, 'system');
    }
  }

  useManaPotion() {
    const restored = this.player.drinkManaPotion();
    if (restored) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.5, `+${restored} MP`, '#5ca2ff', true);
      this.hud.log(`Drank a sapphire vial (+${restored} MP).`, 'system');
    }
  }

  castHeroNova() {
    if (this.player.dead) return;
    if (this.player.novaCooldown > 0) return;

    const nova = this.player.hero.nova;
    if (this.player.mp < nova.cost) {
      this.hud.log(`Not enough mana for ${nova.name}.`, 'danger');
      return;
    }

    this.player.mp -= nova.cost;
    this.player.novaCooldown = CONFIG.PLAYER_NOVA_COOLDOWN;

    this.effects.push({
      kind: 'nova',
      x: this.player.x,
      y: this.player.y,
      maxRadius: nova.radius,
      strokeColor: nova.strokeColor,
      fillColor: nova.fillColor,
      life: 0.36,
      maxLife: 0.36,
    });
    this.camera.triggerShake(6, 0.16);

    let hits = 0;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const d = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (d <= nova.radius) {
        const dmg = Math.round(this.player.maxDamage * nova.multiplier);
        this._damageEnemy(enemy, dmg, true);
        hits++;
      }
    }

    this.hud.log(
      hits > 0
        ? `${nova.name} blasts ${hits} foe${hits === 1 ? '' : 's'}!`
        : `${nova.name} ripples through the stone halls.`,
      'combat'
    );
  }

  interactNearby() {
    if (this.player.dead) return;

    if (
      Math.hypot(this.map.stairs.x + 0.5 - this.player.x, this.map.stairs.y + 0.5 - this.player.y) <=
      1.2
    ) {
      this._descendStairs();
      return;
    }

    const door = this._findNearestDoor(1.65);
    if (door) {
      this._toggleDoorAt(door.x, door.y);
      return;
    }

    const foe = this._findNearestVisibleEnemy(this.player.attackRange);
    if (foe && this._hasClearShot(foe)) {
      this._fireHeroAttack(foe);
    }
  }

  _toggleDoorAt(tx, ty) {
    if (this.map.getTile(tx, ty) === TILE.DOOR_OPEN) {
      const playerInside = this.player.tileX === tx && this.player.tileY === ty;
      const enemyInside = this.enemies.some(
        (e) => !e.dead && Math.floor(e.x) === tx && Math.floor(e.y) === ty
      );
      if (playerInside || enemyInside) {
        this.hud.log('Something blocks the doorway.', 'default');
        return;
      }
    }

    const result = this.map.toggleDoor(tx, ty);
    if (result) {
      computeVisibility(this.map, this.player.x, this.player.y);
      this.hud.log(
        result === 'opened' ? 'The heavy slate door swings open.' : 'You pull the slate door shut.',
        'default'
      );
    }
  }

  _descendStairs() {
    const nextDepth = this.depth + 1;
    this._buildFloor(nextDepth);
    this.hud.log(`You descend deeper into ${this.map.displayName}.`, 'system');
  }

  _hasClearShot(enemy) {
    const steps = Math.ceil(Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y) * 4);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = this.player.x + (enemy.x - this.player.x) * t;
      const py = this.player.y + (enemy.y - this.player.y) * t;
      if (isSolidTile(this.map.getTile(Math.floor(px), Math.floor(py)))) {
        return false;
      }
    }
    return true;
  }

  _fireHeroAttack(enemy) {
    if (this.player.attackCooldown > 0 || this.player.stunTimer > 0 || enemy.dead) return;

    const dx = enemy.x - this.player.x;
    const dy = enemy.y - this.player.y;
    const dist = Math.max(0.001, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);

    this.player.attackCooldown = this.player.attackCooldownMax;
    this.player.facingAngle = angle;
    this.player.castFlash = 0.14;

    const { amount, crit } = this.player.rollDamage();
    const spec = this.player.hero.attack;

    this.projectiles.push({
      x: this.player.x + Math.cos(angle) * 0.36,
      y: this.player.y + Math.sin(angle) * 0.36,
      vx: (dx / dist) * spec.speed,
      vy: (dy / dist) * spec.speed,
      damage: amount,
      crit,
      coreColor: spec.coreColor,
      glowColor: spec.glowColor,
      trailColor: spec.trailColor,
      life: 0.75,
    });
  }

  _damageEnemy(enemy, amount, crit) {
    const killed = enemy.takeDamage(amount);
    this._spawnFloatingText(
      enemy.x,
      enemy.y - 0.45,
      crit ? `${amount}!` : `${amount}`,
      crit ? '#ffcf5c' : '#f4e6d2',
      crit
    );

    // Good Parent trait: hurting a Kiddywidget causes it to squeal, enraging nearby Skitterwidgets
    if (enemy.kind === 'kiddywidget') {
      let alertedParents = 0;
      for (const other of this.enemies) {
        if (other.dead || other.kind !== 'skitterwidget') continue;
        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 6.0) {
          if (other.triggerGoodParentEnrage()) {
            alertedParents++;
            this._spawnFloatingText(other.x, other.y - 0.6, 'PROTECTIVE!', '#f09436', true);
          }
        }
      }
      if (alertedParents > 0) {
        this.hud.log(
          'A Kiddywidget squeals! Nearby Skitterwidget rushes to protect its young!',
          'danger'
        );
      }
    }

    if (killed) {
      if (this.player.targetEnemy === enemy) {
        this.player.targetEnemy = null;
      }
      const goldDrop = 5 + Math.floor(Math.random() * 12) * this.depth;
      this.loot.push({ x: enemy.x, y: enemy.y, kind: 'gold', amount: goldDrop });

      if (Math.random() < 0.22) {
        this.loot.push({
          x: enemy.x + 0.18,
          y: enemy.y + 0.12,
          kind: Math.random() < 0.65 ? 'hp_potion' : 'mp_potion',
          amount: 1,
        });
      }

      const leveledUp = this.player.gainXp(enemy.xpValue);
      this.hud.log(`Destroyed ${enemy.name} (+${enemy.xpValue} XP).`, 'combat');

      if (leveledUp) {
        this._spawnFloatingText(
          this.player.x,
          this.player.y - 0.75,
          `LEVEL ${this.player.level}!`,
          '#f5cf6e',
          true
        );
        this.hud.log(
          `Level Up! ${this.player.hero.name} reached Level ${this.player.level}. Health & Mana restored.`,
          'loot'
        );
      }
    }
  }

  _findNearestDoor(maxDist) {
    let best = null;
    let bestDist = maxDist;
    const px = this.player.tileX;
    const py = this.player.tileY;

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = px + dx;
        const ty = py + dy;
        if (!isDoorTile(this.map.getTile(tx, ty))) continue;
        const d = Math.hypot(tx + 0.5 - this.player.x, ty + 0.5 - this.player.y);
        if (d < bestDist) {
          bestDist = d;
          best = { x: tx, y: ty, tile: this.map.getTile(tx, ty) };
        }
      }
    }
    return best;
  }

  _findNearestVisibleEnemy(maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const ex = Math.floor(enemy.x);
      const ey = Math.floor(enemy.y);
      if (!this.map.inBounds(ex, ey) || !this.map.visible[this.map.idx(ex, ey)]) continue;
      const d = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = enemy;
      }
    }
    return best;
  }

  _spawnFloatingText(x, y, text, color, bold = false) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      bold,
      life: 0.78,
      vy: -0.95,
    });
  }

  _loop(now) {
    if (!this._running) return;
    const dt = Math.min(0.05, (now - this._lastTime) / 1000);
    this._lastTime = now;

    this._update(dt);
    this.renderer.render(
      {
        map: this.map,
        player: this.player,
        enemies: this.enemies,
        loot: this.loot,
        projectiles: this.projectiles,
        effects: this.effects,
        floatingTexts: this.floatingTexts,
        camera: this.camera,
        hoverTile: this.hoverTile,
      },
      now / 1000
    );

    requestAnimationFrame((ts) => this._loop(ts));
  }

  _update(dt) {
    this.player.updateTimers(dt);

    if (this.input.mouse.inside) {
      this.hoverTile = this.camera.screenToWorldTile(
        this.input.mouse.x,
        this.input.mouse.y,
        this.renderer.width,
        this.renderer.height
      );
    } else {
      this.hoverTile = null;
    }

    if (!this.player.dead && !this.hud.isHeroModalOpen()) {
      this._updatePlayerMovement(dt);
      this._collectNearbyLoot();
    }

    this._updateProjectiles(dt);

    if (!this.hud.isHeroModalOpen()) {
      for (const enemy of this.enemies) {
        enemy.update(dt, this.player, this.map, (attacker, hit) => {
          this.player.takeDamage(hit.damage);
          this.camera.triggerShake(4.5, 0.12);
          this._spawnFloatingText(
            this.player.x,
            this.player.y - 0.5,
            `-${hit.damage}`,
            hit.attackType === 'tail' ? '#7fd6ff' : '#ee5252',
            true
          );

          if (hit.stunDuration > 0) {
            this.player.stunTimer = Math.max(this.player.stunTimer, hit.stunDuration);
            this._spawnFloatingText(this.player.x, this.player.y - 0.85, 'STUNNED!', '#8be0ff', true);
            this.hud.log(
              `${attacker.name}'s lightning tail shocks you for ${hit.damage} damage (stunned)!`,
              'danger'
            );
          } else if (hit.grappleDuration > 0) {
            this.player.grappleTimer = Math.max(this.player.grappleTimer, hit.grappleDuration);
            this.hud.log(
              `${attacker.name} clamps down with a bite for ${hit.damage} damage!`,
              'danger'
            );
          } else {
            this.hud.log(
              `${attacker.name} jolts you with its tail for ${hit.damage} damage.`,
              'danger'
            );
          }

          if (this.player.dead) {
            this.hud.log(
              `${this.player.hero.name} was overwhelmed by the Skitterwidget swarm.`,
              'danger'
            );
          }
        });
      }
    }

    computeVisibility(this.map, this.player.x, this.player.y);

    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.effects[i].life -= dt;
      if (this.effects[i].life <= 0) this.effects.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    this.camera.update(
      this.player.x * CONFIG.TILE_SIZE,
      this.player.y * CONFIG.TILE_SIZE,
      dt
    );

    const interactPrompt = this._getInteractPrompt();
    this.hud.update(this.player, this.map.displayName, this.depth, interactPrompt);
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || isSolidTile(this.map.getTile(Math.floor(p.x), Math.floor(p.y)))) {
        this.effects.push({ kind: 'impact', x: p.x, y: p.y, color: p.glowColor, life: 0.16, maxLife: 0.16 });
        this.projectiles.splice(i, 1);
        continue;
      }

      let hit = false;
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        if (Math.hypot(enemy.x - p.x, enemy.y - p.y) <= enemy.radius + 0.24) {
          this._damageEnemy(enemy, p.damage, p.crit);
          this.effects.push({ kind: 'impact', x: enemy.x, y: enemy.y, color: p.glowColor, life: 0.18, maxLife: 0.18 });
          hit = true;
          break;
        }
      }
      if (hit) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  _updatePlayerMovement(dt) {
    const move = this.input.getMovementVector();

    if (move.dx !== 0 || move.dy !== 0) {
      this.player.path = [];
      this.player.targetEnemy = null;
      this.player.moveBy(move.dx, move.dy, dt, this.map);
      return;
    }

    if (this.player.targetEnemy) {
      const target = this.player.targetEnemy;
      if (target.dead) {
        this.player.targetEnemy = null;
        this.player.path = [];
      } else {
        const dist = Math.hypot(target.x - this.player.x, target.y - this.player.y);
        if (dist <= this.player.attackRange && this._hasClearShot(target)) {
          this.player.path = [];
          this._fireHeroAttack(target);
          return;
        }
        if (this.player.path.length === 0) {
          this.player.path = findPath(
            this.map,
            this.player.tileX,
            this.player.tileY,
            Math.floor(target.x),
            Math.floor(target.y),
            true
          );
        }
      }
    }

    if (this.player.path.length > 0) {
      const next = this.player.path[0];
      const ntx = Math.floor(next.x);
      const nty = Math.floor(next.y);

      if (this.map.getTile(ntx, nty) === TILE.DOOR_CLOSED) {
        const distToDoor = Math.hypot(next.x - this.player.x, next.y - this.player.y);
        if (distToDoor <= 1.25) {
          this._toggleDoorAt(ntx, nty);
        }
      }

      const dx = next.x - this.player.x;
      const dy = next.y - this.player.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 0.14) {
        this.player.path.shift();
      } else {
        this.player.moveBy(dx / dist, dy / dist, dt, this.map);
      }
    }
  }

  _collectNearbyLoot() {
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const item = this.loot[i];
      if (Math.hypot(item.x - this.player.x, item.y - this.player.y) <= 0.65) {
        if (item.kind === 'gold') {
          this.player.gold += item.amount;
          this._spawnFloatingText(item.x, item.y - 0.3, `+${item.amount}g`, '#e8c05a', false);
          this.hud.log(`Picked up ${item.amount} gold.`, 'loot');
        } else if (item.kind === 'hp_potion') {
          this.player.hpPotions += 1;
          this._spawnFloatingText(item.x, item.y - 0.3, '+1 HP Vial', '#f26a6a', false);
          this.hud.log('Found a Health Potion.', 'loot');
        } else if (item.kind === 'mp_potion') {
          this.player.mpPotions += 1;
          this._spawnFloatingText(item.x, item.y - 0.3, '+1 MP Vial', '#6aaeff', false);
          this.hud.log('Found a Mana Potion.', 'loot');
        }
        this.loot.splice(i, 1);
      }
    }
  }

  _getInteractPrompt() {
    const stairDist = Math.hypot(
      this.map.stairs.x + 0.5 - this.player.x,
      this.map.stairs.y + 0.5 - this.player.y
    );
    if (stairDist <= 1.2) {
      return `Press E or Click Stairs — Descend to Level ${this.depth + 1}`;
    }

    const door = this._findNearestDoor(1.55);
    if (door) {
      return door.tile === TILE.DOOR_CLOSED
        ? 'Press E or Click Door — Open Door'
        : 'Press E or Click Door — Close Door';
    }
    return '';
  }
}
