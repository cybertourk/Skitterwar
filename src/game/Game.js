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
import { TILE, isDoorTile } from '../world/TileTypes.js';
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
    this.hud = new HUD({
      onNewRun: () => this.startNewRun(),
      onUseHpPotion: () => this.useHealthPotion(),
      onUseMpPotion: () => this.useManaPotion(),
      onCastNova: () => this.castFlameNova(),
      onInteract: () => this.interactNearby(),
    });

    this.depth = 1;
    this.map = null;
    this.player = null;
    this.enemies = [];
    this.loot = [];
    this.effects = [];
    this.floatingTexts = [];
    this.hoverTile = null;

    this._lastTime = 0;
    this._running = false;
  }

  async init() {
    await this.assets.loadAll();
    this.renderer = new Renderer(this.canvas, this.minimapCanvas, this.assets);
    this.hud.renderAssetStatus(this.assets.status);

    window.addEventListener('resize', () => this.renderer.resize());

    this.input.onCanvasClick = (sx, sy) => this.handleCanvasClick(sx, sy);
    this.input.onKeyAction = (code) => this.handleKeyAction(code);

    this.startNewRun();

    this._running = true;
    this._lastTime = performance.now();
    requestAnimationFrame((ts) => this._loop(ts));
  }

  startNewRun() {
    this.depth = 1;
    this.player = new Player(0, 0);
    this.hud.clearLog();
    this._buildFloor(1);
    this.hud.log('You descend into the Catacombs of Skitterwar.', 'system');
    this.hud.log('Press E or click doors to open passages. Press G to inspect tile art slots.', 'default');
  }

  _buildFloor(depth) {
    this.depth = depth;
    this.map = generateDungeon(depth);
    this.player.resetForFloor(this.map.spawn.x, this.map.spawn.y);

    this.enemies = this.map.enemySpawns.map(
      (s) => new Enemy(s.x, s.y, s.kind, depth)
    );
    this.loot = this.map.lootSpawns.map((l) => ({ ...l }));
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

    if (this.player.dead) {
      if (code === 'Enter' || code === 'Space') {
        this.startNewRun();
      }
      return;
    }

    if (code === 'Digit1') this.useHealthPotion();
    else if (code === 'Digit2') this.useManaPotion();
    else if (code === 'KeyQ' || code === 'Digit3') this.castFlameNova();
    else if (code === 'KeyE' || code === 'Space') this.interactNearby();
  }

  handleCanvasClick(screenX, screenY) {
    if (this.player.dead) return;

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
      return Math.hypot(e.x - clickWorldTileX, e.y - clickWorldTileY) <= 0.65;
    });

    if (clickedEnemy) {
      this.player.targetEnemy = clickedEnemy;
      this.player.path = [];
      const dist = Math.hypot(clickedEnemy.x - this.player.x, clickedEnemy.y - this.player.y);
      if (dist <= CONFIG.PLAYER_ATTACK_RANGE) {
        this._performMeleeAttack(clickedEnemy);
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

    // 2. Check if player clicked an adjacent door directly
    const clickedTile = this.map.getTile(world.tx, world.ty);
    const tileDist = Math.hypot(
      world.tx + 0.5 - this.player.x,
      world.ty + 0.5 - this.player.y
    );

    if (isDoorTile(clickedTile) && tileDist <= 1.85) {
      this._toggleDoorAt(world.tx, world.ty);
      return;
    }

    // 3. Check if player clicked the stairs right beneath/beside them
    if (clickedTile === TILE.STAIRS_DOWN && tileDist <= 1.4) {
      this._descendStairs();
      return;
    }

    // 4. Otherwise compute A* click-to-move path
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

  castFlameNova() {
    if (this.player.dead) return;
    if (this.player.novaCooldown > 0) return;
    if (this.player.mp < CONFIG.PLAYER_NOVA_COST) {
      this.hud.log('Not enough mana for Flame Nova.', 'danger');
      return;
    }

    this.player.mp -= CONFIG.PLAYER_NOVA_COST;
    this.player.novaCooldown = CONFIG.PLAYER_NOVA_COOLDOWN;

    this.effects.push({
      kind: 'nova',
      x: this.player.x,
      y: this.player.y,
      maxRadius: CONFIG.PLAYER_NOVA_RADIUS,
      life: 0.34,
      maxLife: 0.34,
    });
    this.camera.triggerShake(6, 0.16);

    let hits = 0;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const d = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (d <= CONFIG.PLAYER_NOVA_RADIUS) {
        const dmg = Math.round(this.player.maxDamage * 1.45);
        this._damageEnemy(enemy, dmg, true);
        hits++;
      }
    }

    this.hud.log(
      hits > 0
        ? `Flame Nova scorches ${hits} foe${hits === 1 ? '' : 's'}!`
        : 'Flame Nova erupts into the darkness.',
      'combat'
    );
  }

  interactNearby() {
    if (this.player.dead) return;

    // 1. Check stairs beneath or beside player
    if (
      Math.hypot(this.map.stairs.x + 0.5 - this.player.x, this.map.stairs.y + 0.5 - this.player.y) <=
      1.2
    ) {
      this._descendStairs();
      return;
    }

    // 2. Toggle nearest adjacent door
    const door = this._findNearestDoor(1.65);
    if (door) {
      this._toggleDoorAt(door.x, door.y);
      return;
    }

    // 3. Otherwise melee swing at nearest enemy in range
    const foe = this._findNearestEnemy(CONFIG.PLAYER_ATTACK_RANGE);
    if (foe) {
      this._performMeleeAttack(foe);
    }
  }

  _toggleDoorAt(tx, ty) {
    // Do not slam a door shut while the player or an enemy is standing in the frame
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
        result === 'opened' ? 'The heavy oak door creaks open.' : 'You pull the oak door shut.',
        'default'
      );
    }
  }

  _descendStairs() {
    const nextDepth = this.depth + 1;
    this._buildFloor(nextDepth);
    this.hud.log(`You descend deeper into Catacombs — Level ${nextDepth}.`, 'system');
  }

  _performMeleeAttack(enemy) {
    if (this.player.attackCooldown > 0 || enemy.dead) return;

    this.player.attackCooldown = CONFIG.PLAYER_ATTACK_COOLDOWN;
    this.player.swingAngle = Math.atan2(enemy.y - this.player.y, enemy.x - this.player.x);
    this.player.facingAngle = this.player.swingAngle;
    this.player.swingTimer = 0.16;

    const { amount, crit } = this.player.rollDamage();
    this._damageEnemy(enemy, amount, crit);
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

    if (killed) {
      if (this.player.targetEnemy === enemy) {
        this.player.targetEnemy = null;
      }
      const goldDrop = 5 + Math.floor(Math.random() * 12) * this.depth;
      this.loot.push({ x: enemy.x, y: enemy.y, kind: 'gold', amount: goldDrop });

      // Chance to drop a potion
      if (Math.random() < 0.22) {
        this.loot.push({
          x: enemy.x + 0.18,
          y: enemy.y + 0.12,
          kind: Math.random() < 0.65 ? 'hp_potion' : 'mp_potion',
          amount: 1,
        });
      }

      const leveledUp = this.player.gainXp(enemy.xpValue);
      this.hud.log(`Slain ${enemy.name} (+${enemy.xpValue} XP).`, 'combat');

      if (leveledUp) {
        this._spawnFloatingText(
          this.player.x,
          this.player.y - 0.75,
          `LEVEL ${this.player.level}!`,
          '#f5cf6e',
          true
        );
        this.hud.log(
          `Level Up! You reached Hero Level ${this.player.level}. Health & Mana restored.`,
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

  _findNearestEnemy(maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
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

    if (!this.player.dead) {
      this._updatePlayerMovement(dt);
      this._collectNearbyLoot();
    }

    // Update enemies
    for (const enemy of this.enemies) {
      enemy.update(dt, this.player, this.map, (attacker, dmg) => {
        this.player.takeDamage(dmg);
        this.camera.triggerShake(4.5, 0.12);
        this._spawnFloatingText(this.player.x, this.player.y - 0.5, `-${dmg}`, '#ee5252', true);
        this.hud.log(`${attacker.name} strikes you for ${dmg} damage.`, 'danger');
        if (this.player.dead) {
          this.hud.log('You have succumbed to the darkness.', 'danger');
        }
      });
    }

    // Recompute visibility & lighting
    computeVisibility(this.map, this.player.x, this.player.y);

    // Update spell VFX & floating combat numbers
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

    // Camera follow
    this.camera.update(
      this.player.x * CONFIG.TILE_SIZE,
      this.player.y * CONFIG.TILE_SIZE,
      dt
    );

    // Build contextual interaction prompt
    const interactPrompt = this._getInteractPrompt();
    this.hud.update(this.player, this.depth, interactPrompt);
  }

  _updatePlayerMovement(dt) {
    const move = this.input.getMovementVector();

    if (move.dx !== 0 || move.dy !== 0) {
      // Manual keyboard input cancels click-to-move path
      this.player.path = [];
      this.player.targetEnemy = null;
      this.player.moveBy(move.dx, move.dy, dt, this.map);
      return;
    }

    // Chase & auto-attack clicked target enemy
    if (this.player.targetEnemy) {
      const target = this.player.targetEnemy;
      if (target.dead) {
        this.player.targetEnemy = null;
        this.player.path = [];
      } else {
        const dist = Math.hypot(target.x - this.player.x, target.y - this.player.y);
        if (dist <= CONFIG.PLAYER_ATTACK_RANGE) {
          this.player.path = [];
          this._performMeleeAttack(target);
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

    // Follow click-to-move waypoints
    if (this.player.path.length > 0) {
      const next = this.player.path[0];
      const ntx = Math.floor(next.x);
      const nty = Math.floor(next.y);

      // Automatically swing open closed doors when walking up to them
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
