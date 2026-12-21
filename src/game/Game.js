import { HERO_MANIFEST } from '../assets/tileManifest.js';
import { CONFIG } from '../config.js';
import { AssetLoader } from '../engine/AssetLoader.js';
import { Camera } from '../engine/Camera.js';
import { Input } from '../engine/Input.js';
import { Enemy } from '../entities/Enemy.js';
import { Player } from '../entities/Player.js';
import { Renderer } from '../render/Renderer.js';
import { HUD } from '../ui/HUD.js';
import { generateDungeon, getFloorDisplayName } from '../world/DungeonGenerator.js';
import { findPath } from '../world/Pathfinding.js';
import { TILE, blocksSightTile, isDoorTile } from '../world/TileTypes.js';
import { computeVisibility } from '../world/Visibility.js';

function distToTransition(player, tr) {
  if (!tr) return Infinity;
  const clampedX = Math.max(tr.x, Math.min(player.x, tr.x + tr.w));
  const clampedY = Math.max(tr.y, Math.min(player.y, tr.y + tr.h));
  return Math.hypot(player.x - clampedX, player.y - clampedY);
}

function transitionNoun(tr) {
  return tr && tr.kind === 'grate' ? 'Broken Grate' : 'Stairs';
}

/**
 * Top-level Skitterwar game coordinator & persistent multi-floor real-time loop.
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
    this.floors = new Map(); // Persisted floors by depth so player can climb UP & DOWN
    this.map = null;
    this.player = null;
    this.enemies = [];
    this.loot = [];
    this.projectiles = [];
    this.effects = [];
    this.floatingTexts = [];
    this.hoverTile = null;
    this.currentZone = null;

    this._lastVisTileX = -1;
    this._lastVisTileY = -1;
    this._visibilityVersion = 0;

    this._perfEl = document.getElementById('perf-badge');
    this._showPerf = false;
    this._perfFrames = 0;
    this._perfRenderMs = 0;
    this._perfWindowStart = 0;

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
    this.hud.toggleHeroModal(true);

    this._running = true;
    this._lastTime = performance.now();
    this._perfWindowStart = this._lastTime;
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
    this.floors.clear();
    this.usedRoomNames = new Set();
    this.player = new Player(0, 0, heroId);
    this.hud.clearLog();
    this.hud.setActiveHero(this.player.hero, this.assets);
    this._enterFloor(1, 'fromAbove');
    this.hud.log(
      `Weeks after the Barn Door incident, the Great Readers dispatch ${this.player.hero.fullName} into Candlekeep's lower levels.`,
      'system'
    );
    this.hud.log(
      `Unculled Skitterwidgets and Kiddywidgets have overrun the ${this.map.displayName}.`,
      'default'
    );
  }

  _refreshVisibility(force = false) {
    const tx = this.player.tileX;
    const ty = this.player.tileY;
    if (!force && tx === this._lastVisTileX && ty === this._lastVisTileY) {
      return;
    }
    this._lastVisTileX = tx;
    this._lastVisTileY = ty;
    computeVisibility(this.map, this.player.x, this.player.y);
    this._visibilityVersion++;
  }

  _enterFloor(targetDepth, arrivalMode = 'fromAbove') {
    // Save current floor state before transitioning
    if (this.map) {
      this.floors.set(this.depth, {
        map: this.map,
        enemies: this.enemies,
        loot: this.loot,
      });
    }

    this.depth = targetDepth;
    const saved = this.floors.get(targetDepth);

    if (saved) {
      this.map = saved.map;
      this.enemies = saved.enemies;
      this.loot = saved.loot;
    } else {
      if (!this.usedRoomNames) this.usedRoomNames = new Set();
      this.map = generateDungeon(targetDepth, { usedRoomNames: this.usedRoomNames });
      this.enemies = this.map.enemySpawns.map(
        (s) => new Enemy(s.x, s.y, s.kind, targetDepth)
      );
      this.loot = this.map.lootSpawns.map((l) => ({ ...l }));
      this.floors.set(targetDepth, {
        map: this.map,
        enemies: this.enemies,
        loot: this.loot,
      });
    }

    const spawnPoint = arrivalMode === 'fromBelow' ? this.map.returnSpawn : this.map.spawn;
    this.player.resetForFloor(spawnPoint.x, spawnPoint.y);

    this.projectiles = [];
    this.effects = [];
    this.floatingTexts = [];

    this._refreshVisibility(true);
    this.currentZone = this.map.getZoneAt(this.player.tileX, this.player.tileY);
    if (this.currentZone) {
      this.currentZone.discovered = true;
    }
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
    if (code === 'KeyF') {
      this._showPerf = !this._showPerf;
      if (this._perfEl) {
        this._perfEl.classList.toggle('hidden', !this._showPerf);
      }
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

    // 1. Clicked on a visible enemy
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

    // 3. Down transition (stairs or broken grate) click
    if (clickedTile === TILE.STAIRS_DOWN && distToTransition(this.player, this.map.downTransition) <= 1.25) {
      this._descendLevel();
      return;
    }

    // 4. Up transition (stairs or broken grate) click
    if (clickedTile === TILE.STAIRS_UP && distToTransition(this.player, this.map.upTransition) <= 1.25) {
      this._ascendLevel();
      return;
    }

    // 5. Click-to-move A* path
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

    if (distToTransition(this.player, this.map.downTransition) <= 1.15) {
      this._descendLevel();
      return;
    }

    if (distToTransition(this.player, this.map.upTransition) <= 1.15) {
      this._ascendLevel();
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
      this._refreshVisibility(true);
      this.hud.log(
        result === 'opened' ? 'The heavy slate door swings open.' : 'You pull the slate door shut.',
        'default'
      );
    }
  }

  _descendLevel() {
    const usedGrate = this.map.downTransition && this.map.downTransition.kind === 'grate';
    const nextDepth = this.depth + 1;
    this._enterFloor(nextDepth, 'fromAbove');
    this.hud.log(
      usedGrate
        ? `You squeeze through the broken grate into ${this.map.displayName}.`
        : `You descend the slate stairs into ${this.map.displayName}.`,
      'system'
    );
  }

  _ascendLevel() {
    if (this.depth <= 1) {
      this.hud.log(
        "The stairs lead back up to Candlekeep's Inner Ward—the Great Readers need the infestation culled first.",
        'system'
      );
      return;
    }
    const usedGrate = this.map.upTransition && this.map.upTransition.kind === 'grate';
    const prevDepth = this.depth - 1;
    this._enterFloor(prevDepth, 'fromBelow');
    this.hud.log(
      usedGrate
        ? `You climb back up through the broken grate into ${this.map.displayName}.`
        : `You ascend the stairs back to ${this.map.displayName}.`,
      'system'
    );
  }

  _hasClearShot(enemy) {
    const steps = Math.ceil(Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y) * 4);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = this.player.x + (enemy.x - this.player.x) * t;
      const py = this.player.y + (enemy.y - this.player.y) * t;
      if (blocksSightTile(this.map.getTile(Math.floor(px), Math.floor(py)))) {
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

    const frameStart = this._showPerf ? performance.now() : 0;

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
        visibilityVersion: this._visibilityVersion,
      },
      now / 1000
    );

    if (this._showPerf && this._perfEl) {
      this._perfRenderMs += performance.now() - frameStart;
      this._perfFrames++;
      const elapsed = now - this._perfWindowStart;
      if (elapsed >= 500) {
        const fps = Math.round((this._perfFrames * 1000) / elapsed);
        const avgMs = (this._perfRenderMs / this._perfFrames).toFixed(1);
        this._perfEl.textContent = `${fps} FPS · ${avgMs} ms`;
        this._perfFrames = 0;
        this._perfRenderMs = 0;
        this._perfWindowStart = now;
      }
    }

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

    this._refreshVisibility(false);

    // Track current named room / hallway (retains last zone while stepping through a doorway)
    const zoneUnderPlayer = this.map.getZoneAt(this.player.tileX, this.player.tileY);
    if (zoneUnderPlayer && zoneUnderPlayer !== this.currentZone) {
      this.currentZone = zoneUnderPlayer;
      if (!zoneUnderPlayer.discovered) {
        zoneUnderPlayer.discovered = true;
        if (zoneUnderPlayer.damaged) {
          this.hud.log(
            `Entered ${zoneUnderPlayer.name} — stonework cracked by Skitterwidgets.`,
            'system'
          );
        } else {
          this.hud.log(`Entered ${zoneUnderPlayer.name}.`, 'default');
        }
      }
    }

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
    this.hud.update(
      this.player,
      this.map.displayName,
      this.depth,
      interactPrompt,
      this.currentZone
    );
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || blocksSightTile(this.map.getTile(Math.floor(p.x), Math.floor(p.y)))) {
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
    if (distToTransition(this.player, this.map.downTransition) <= 1.15) {
      const noun = transitionNoun(this.map.downTransition);
      const verb = this.map.downTransition.kind === 'grate' ? 'Drop Down to' : 'Descend to';
      return `Press E or Click ${noun} — ${verb} ${getFloorDisplayName(this.depth + 1)}`;
    }

    if (distToTransition(this.player, this.map.upTransition) <= 1.15) {
      const noun = transitionNoun(this.map.upTransition);
      if (this.depth <= 1) {
        return `Press E or Click ${noun} — Way Back to Candlekeep Inner Ward`;
      }
      const verb = this.map.upTransition.kind === 'grate' ? 'Climb Up to' : 'Ascend to';
      return `Press E or Click ${noun} — ${verb} ${getFloorDisplayName(this.depth - 1)}`;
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
