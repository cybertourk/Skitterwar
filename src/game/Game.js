import { HERO_MANIFEST } from '../assets/tileManifest.js';
import { CONFIG } from '../config.js';
import {
  CUTSCENES,
  getResurrectionCost,
  getShopItemPrice,
  K9_BRITISH_BARKS,
  MODRON_SHOP_ITEMS,
} from '../data/LoreData.js';
import { AssetLoader } from '../engine/AssetLoader.js';
import { Camera } from '../engine/Camera.js';
import { Input } from '../engine/Input.js';
import { AberrationSummon } from '../entities/AberrationSummon.js';
import { BroodNest } from '../entities/BroodNest.js';
import { Enemy } from '../entities/Enemy.js';
import { Familiar } from '../entities/Familiar.js';
import { Player } from '../entities/Player.js';
import { SteelDefender } from '../entities/SteelDefender.js';
import { SummonedBeast } from '../entities/SummonedBeast.js';
import { Renderer } from '../render/Renderer.js';
import {
  DEFAULT_HOTBAR_BINDS,
  HARD_MAPPED_CODES,
  HOTBAR_SLOT_IDS,
  HUD,
} from '../ui/HUD.js';
import { generateDungeon, getFloorDisplayName } from '../world/DungeonGenerator.js';
import { TILE, blocksSightTile, isDoorTile, isSolidTile } from '../world/TileTypes.js';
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
    this.companion = null; // Active combat companion (Steel Defender K-9 for Wizbang)
    this.aberration = null; // Active Summon Aberration manifestation (The Brute / Chaos / Sadness for Corval)
    this.summons = []; // Multi-unit conjured allies (e.g., Solana's Conjure Animals Deinonychus pack)
    this.groundZones = []; // Persistent ground spells (Entangle vines, Hunger of Hadar void spheres, Wildfire zones)
    this.pendingRays = []; // Queued rapid-fire Scorching Ray beams
    this.familiar = null; // Active non-combat familiar (e.g., Corval's cat Ash)
    this.familiarCooldown = 0; // Shared cooldown for Q non-combat familiar / hero utility
    this.craftChannel = null; // Active out-of-combat cooking / alchemy station channel
    this.tacticalCast = null; // Active Tactical Pause state ({ mode: 'ground'|'target'|'picker', ... })
    this.enemies = [];
    this.nests = [];
    this.loot = [];
    this.projectiles = [];
    this.effects = [];
    this.floatingTexts = [];
    this.orrinNpc = null;
    this.hoverTile = null;
    this.hoveredInteractable = null;
    this.currentZone = null;
    this.usedTomeIds = new Set();
    this.usedRiddleIds = new Set();
    this.playedCutscenes = new Set();
    this._lastKillerName = '';

    this._lastVisTileX = -1;
    this._lastVisTileY = -1;
    this._visibilityVersion = 0;

    this._perfEl = document.getElementById('perf-badge');
    this._showPerf = false;
    this._perfFrames = 0;
    this._perfRenderMs = 0;
    this._perfWindowStart = 0;

    this.hotbarBinds = this._loadHotbarBinds();

    this.restTransition = null;
    this.devUnlockAll = false;

    this.hud = new HUD({
      onNewRun: () => this.startNewRun(this.selectedHeroId, false),
      onResurrect: () => this.resurrectWithOrrin(),
      onSelectHero: (heroId) => this.selectHero(heroId),
      onToggleSheet: () => this.toggleCharacterSheet(),
      onOpenBooks: (tomeId = null) => this.openBookReader(tomeId),
      onOpenKeybinds: () => this.openKeybindsModal(),
      onOpenDev: () => this.openDevModal(),
      onDevToggleUnlockAll: () => this.devToggleUnlockAll(),
      onDevRefill: () => this.devRefillAll(),
      onDevLevelUp: () => this.devLevelUp(),
      onDevGrantSupplies: () => this.devGrantSupplies(),
      onToggleFamiliar: () => this.toggleFamiliar(),
      onShiftTiny: (beastKind) => this.castTinyWildShape(beastKind),
      onRevertTiny: () => this._revertWildShape('REVERTED'),
      onCancelTactical: () => this.cancelTacticalCast(),
      onRest: () => this.restAtCamp(),
      onConfirmRest: () => this.confirmRest(),
      onUseHpPotion: () => this.useHealthPotion(),
      onUseMpPotion: () => this.useManaPotion(),
      onCastSlot3: () => this.castSlot3(),
      onCastSlot4: () => this.castSlot4(),
      onCastSlot5: () => this.castSlot5(),
      onCastSlot6: () => this.castSlot6(),
      onCastSlot7: () => this.castSlot7(),
      onCastSlot8: () => this.castSlot8(),
      onCastSlot9: () => this.castSlot9(),
      onCastSlot10: () => this.castSlot10(),
      onCastSlot11: () => this.castSlot11(),
      onCastSlot12: () => this.castSlot12(),
      onInteract: () => this.interactNearby(true),
    });
    this.hud.updateHotbarBindings(this.hotbarBinds);

    this._lastTime = 0;
    this._running = false;
    this._killsForSp = 0;
  }

  async init(onProgress = null) {
    await this.assets.loadAll(onProgress);
    this.renderer = new Renderer(this.canvas, this.minimapCanvas, this.assets);
    this.hud.renderAssetStatus(this.assets.status);
    this.hud.renderHeroOptions(HERO_MANIFEST, this.assets, this.selectedHeroId);

    window.addEventListener('resize', () => this.renderer.resize());

    this.input.onCanvasClick = (sx, sy) => this.handleCanvasClick(sx, sy);
    this.input.onMouseButton = (buttonCode, sx, sy) => this.handleMouseBind(buttonCode, sx, sy);
    this.input.onKeyAction = (code) => this.handleKeyAction(code);
    this.input.onCameraPan = (dx, dy) => this.handleCameraPan(dx, dy);

    this.startNewRun(this.selectedHeroId, false);
    this.hud.toggleHeroModal(true);

    const loadingOverlay = document.getElementById('loading-overlay');
    if (loadingOverlay) loadingOverlay.classList.add('hidden');

    this._running = true;
    this._lastTime = performance.now();
    this._perfWindowStart = this._lastTime;
    requestAnimationFrame((ts) => this._loop(ts));
  }

  selectHero(heroId) {
    this.selectedHeroId = heroId;
    this.hud.toggleHeroModal(false);
    this.startNewRun(heroId, true);
  }

  _playCutsceneOnce(baseKey, onComplete = null) {
    const heroKey = `${baseKey}_${this.player.heroId}`;
    if (this.playedCutscenes.has(baseKey)) {
      if (onComplete) onComplete();
      return;
    }
    let script = CUTSCENES[heroKey] || CUTSCENES[baseKey];
    if (!script && baseKey === 'intro') {
      const hero = this.player.hero;
      script = [
        {
          speaker: 'npc',
          portraitKey: 'aivenmore',
          name: 'Great Reader A’lai Aivenmore',
          role: 'Great Reader of Candlekeep',
          text: `Step forward, ${hero.name}. The council has tasked the Peculiar Periodicals with clearing the Skitterwidget brood nests infesting the vaults beneath the Inner Ward.`,
        },
        {
          speaker: 'player',
          portraitKey: hero.id,
          name: hero.fullName,
          role: hero.classTitle,
          text: `Understood, Great Reader. I’ll clear the nests and keep an eye out for anything the Avowed want recovered.`,
        },
      ];
    }
    if (!script) {
      if (onComplete) onComplete();
      return;
    }
    this.playedCutscenes.add(baseKey);
    this.hud.playCutscene(script, this.player.hero, this.assets, onComplete);
  }

  startNewRun(heroId = this.selectedHeroId, playIntro = false) {
    this.selectedHeroId = heroId;
    this.depth = 1;
    this.floors.clear();
    // Clear active floor reference so _enterFloor(1) generates a brand-new dungeon
    // instead of saving and immediately reloading the previous run's map.
    this.map = null;
    this.companion = null;
    this.aberration = null;
    this.summons = [];
    this.groundZones = [];
    this.pendingRays = [];
    this.familiar = null;
    this.familiarCooldown = 0;
    this.craftChannel = null;
    this.cancelTacticalCast();
    this.enemies = [];
    this.nests = [];
    this.loot = [];
    this.orrinNpc = null;
    this.restTransition = null;
    this._lastKillerName = '';
    this.usedRoomNames = new Set();
    this.usedTomeIds = new Set();
    this.usedRiddleIds = new Set();
    this.playedCutscenes = new Set();
    this.player = new Player(0, 0, heroId);
    this.player.devUnlockAll = this.devUnlockAll;
    this.hud.closeBookModal();
    this.hud.closeRiddleModal();
    this.hud.closeShopModal();
    this.hud.closeRestModal();
    this.hud.closeDevModal();
    this.hud.toggleSheetModal(false);
    this.hud.clearLog();
    this.hud.setActiveHero(this.player.hero, this.assets);
    this._enterFloor(1, 'fromAbove');
    this.hud.log(
      `Great Reader A’lai Aivenmore dispatches ${this.player.hero.fullName} of the Peculiar Periodicals into Candlekeep’s lower levels.`,
      'system'
    );
    this.hud.log(
      'Destroy the Skitterwidget Brood Nests undermining this tier and search desks, chests, and hidden chambers along the way.',
      'default'
    );

    if (playIntro) {
      this._playCutsceneOnce('intro');
    }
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
    this.cancelTacticalCast();
    // Save current floor state before transitioning
    if (this.map) {
      this.floors.set(this.depth, {
        map: this.map,
        enemies: this.enemies,
        nests: this.nests,
        loot: this.loot,
      });
    }

    this.depth = targetDepth;
    const saved = this.floors.get(targetDepth);

    if (saved) {
      this.map = saved.map;
      this.enemies = saved.enemies;
      this.nests = saved.nests || [];
      this.loot = saved.loot;
    } else {
      if (!this.usedRoomNames) this.usedRoomNames = new Set();
      this.map = generateDungeon(targetDepth, {
        usedRoomNames: this.usedRoomNames,
        usedTomeIds: this.usedTomeIds,
        usedRiddleIds: this.usedRiddleIds,
      });
      this.enemies = this.map.enemySpawns.map(
        (s) => new Enemy(s.x, s.y, s.kind, targetDepth)
      );
      this.nests = this.map.nestSpawns.map(
        (n) => new BroodNest(n.x, n.y, n.size, targetDepth, n.tome)
      );
      this.loot = this.map.lootSpawns.map((l) => ({ ...l }));
      this.floors.set(targetDepth, {
        map: this.map,
        enemies: this.enemies,
        nests: this.nests,
        loot: this.loot,
      });
    }

    const spawnPoint = arrivalMode === 'fromBelow' ? this.map.returnSpawn : this.map.spawn;
    this.player.resetForFloor(spawnPoint.x, spawnPoint.y);

    this.projectiles = [];
    this.effects = [];
    this.groundZones = [];
    this.pendingRays = [];
    this.floatingTexts = [];
    this.orrinNpc = null;
    this.companion = null;
    this.aberration = null;
    this.summons = [];
    this.craftChannel = null;
    if (this.familiar && !this.familiar.dead) {
      this.familiar.repositionNear(this.player, this.map);
    }

    this._refreshVisibility(true);
    this.currentZone = this.map.getZoneAt(this.player.tileX, this.player.tileY);
    if (this.currentZone) {
      this.currentZone.discovered = true;
    }
    this.camera.snapTo(
      this.player.x * CONFIG.TILE_SIZE,
      this.player.y * CONFIG.TILE_SIZE
    );

    if (this.map.merchant && arrivalMode === 'fromAbove') {
      this.hud.log(
        'Monodrone-417 maintains a Candlekeep Quartermaster Depot in this stairwell — press E beside the Modron to spend gold.',
        'loot'
      );
    }
  }

  _getCombatTargets() {
    return this.nests.length > 0 ? [...this.enemies, ...this.nests] : this.enemies;
  }

  toggleCharacterSheet(force) {
    const willOpen =
      typeof force === 'boolean' ? force : !this.hud.isSheetModalOpen();
    if (willOpen && this.player) {
      this.hud.renderCharacterSheet(this.player, this.assets);
    }
    this.hud.toggleSheetModal(willOpen);
  }

  openBookReader(selectedTomeId = null) {
    if (!this.player) return;
    if (this.hud.isBookModalOpen() && !selectedTomeId) {
      this.hud.closeBookModal();
      return;
    }
    this.hud.openBookModal(this.player, selectedTomeId);
  }

  handleKeyAction(code) {
    if (this.hud.isCutsceneOpen()) {
      if (code === 'Space' || code === 'Enter') {
        this.hud.advanceCutscene();
      } else if (code === 'Escape') {
        this.hud.skipCutscene();
      }
      return;
    }

    if (this.hud.isShopModalOpen()) {
      if (code === 'Escape' || code === 'KeyE') {
        this.hud.closeShopModal();
      }
      return;
    }

    if (this.hud.isBookModalOpen()) {
      if (code === 'Escape' || code === 'KeyB') {
        this.hud.closeBookModal();
      }
      return;
    }

    if (this.hud.isKeybindsModalOpen()) {
      if (this.hud.isListeningForBind()) return;
      if (code === 'Escape') {
        this.hud.closeKeybindsModal();
      }
      return;
    }

    if (this.hud.isRiddleModalOpen()) {
      if (code === 'KeyB') {
        this.openBookReader();
      } else if (code === 'Escape') {
        this.hud.closeRiddleModal();
      }
      return;
    }

    if (this.restTransition) {
      return;
    }

    if (this.hud.isDevModalOpen()) {
      if (code === 'Escape') {
        this.hud.closeDevModal();
      }
      return;
    }

    if (this.hud.isRestModalOpen()) {
      if (code === 'Enter' || code === 'NumpadEnter') {
        this.confirmRest();
      } else if (code === 'Escape' || code === 'KeyR') {
        this.hud.closeRestModal();
      }
      return;
    }

    if (this.hud.isTacticalPickerOpen()) {
      if (code === 'Escape') {
        this.cancelTacticalCast();
      } else if (code.startsWith('Digit')) {
        const digit = Number(code.slice(5));
        if (digit >= 1 && digit <= 9) {
          this.hud.selectTacticalPickerIndex(digit - 1);
        }
      }
      return;
    }

    if (this.tacticalCast) {
      if (code === 'Escape') {
        this.cancelTacticalCast();
        return;
      }
      // Pressing the same tactical slot hotkey cancels, or another slot switches cleanly
      const boundSlot = this._findHotbarSlotByCode(code);
      if (boundSlot) {
        const prevAbility = this.tacticalCast.abilityId;
        this.cancelTacticalCast();
        const slotNum = boundSlot.replace('slot', '');
        const cfg = (this.player.hero.hotbarSlots || []).find((s) => s.slotNum === slotNum);
        if (!cfg || cfg.abilityId !== prevAbility) {
          this.triggerHotbarSlot(boundSlot);
        }
        return;
      }
      return;
    }

    if (code === 'Escape') {
      this.cancelTacticalCast();
      if (this.craftChannel) this._cancelCraftChannel('CANCELLED');
      this.hud.toggleHeroModal(false);
      this.hud.toggleSheetModal(false);
      this.hud.toggleAssetDrawer(false);
      this.hud.closeBookModal();
      this.hud.closeRiddleModal();
      this.hud.closeShopModal();
      this.hud.closeKeybindsModal();
      this.hud.closeRestModal();
      this.hud.closeDevModal();
      return;
    }

    const modalOpen = this.hud.isAnyModalOpen();

    // During live gameplay, hard-mapped E, A/S/D Disengage, and custom hotbar bindings take priority
    if (!modalOpen && !this.player.isIncapacitated) {
      if (code === 'KeyE') {
        this.interactNearby(false);
        return;
      }
      if (code === 'KeyA' || code === 'ArrowLeft') {
        this.triggerDisengage('left');
        return;
      }
      if (code === 'KeyS' || code === 'ArrowDown') {
        this.triggerDisengage('back');
        return;
      }
      if (code === 'KeyD' || code === 'ArrowRight') {
        this.triggerDisengage('right');
        return;
      }

      const boundSlot = this._findHotbarSlotByCode(code);
      if (boundSlot) {
        this.triggerHotbarSlot(boundSlot);
        return;
      }
    }

    if (code === 'KeyM') {
      this.hud.toggleMinimap();
      return;
    }
    if (code === 'KeyG') {
      this.hud.toggleAssetDrawer();
      return;
    }
    if (code === 'KeyB') {
      this.openBookReader();
      return;
    }
    if (code === 'KeyC') {
      this.toggleCharacterSheet();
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

    if (modalOpen || this.player.isIncapacitated) return;

    if (code === 'KeyR') this.restAtCamp();
    else if (code === 'KeyQ') this.toggleFamiliar();
    else if (code === 'KeyT') this.toggleTinyWildShape();
    else if (code === 'Space') this.interactNearby(false);
  }

  _loadHotbarBinds() {
    const binds = { ...DEFAULT_HOTBAR_BINDS };
    try {
      const raw = window.localStorage.getItem('skitterwar_hotbar_binds_v2');
      if (!raw) return binds;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const slotId of HOTBAR_SLOT_IDS) {
          const val = parsed[slotId];
          if (typeof val === 'string' && val.length > 0 && !HARD_MAPPED_CODES.has(val)) {
            binds[slotId] = val;
          }
        }
      }
    } catch {
      // Private browsing / restricted storage fallback
    }
    return binds;
  }

  _saveHotbarBinds() {
    try {
      window.localStorage.setItem('skitterwar_hotbar_binds_v2', JSON.stringify(this.hotbarBinds));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  setHotbarBind(slotId, code) {
    if (!HOTBAR_SLOT_IDS.includes(slotId) || HARD_MAPPED_CODES.has(code)) {
      return { ...this.hotbarBinds };
    }
    const prevCode = this.hotbarBinds[slotId];
    // Swap cleanly if another slot already held this input
    for (const otherId of HOTBAR_SLOT_IDS) {
      if (otherId !== slotId && this.hotbarBinds[otherId] === code) {
        this.hotbarBinds[otherId] = prevCode;
      }
    }
    this.hotbarBinds[slotId] = code;
    this._saveHotbarBinds();
    this.hud.updateHotbarBindings(this.hotbarBinds);
    return { ...this.hotbarBinds };
  }

  resetHotbarBinds() {
    this.hotbarBinds = { ...DEFAULT_HOTBAR_BINDS };
    this._saveHotbarBinds();
    this.hud.updateHotbarBindings(this.hotbarBinds);
    return { ...this.hotbarBinds };
  }

  openKeybindsModal() {
    if (this.hud.isKeybindsModalOpen()) {
      this.hud.closeKeybindsModal();
      return;
    }
    this.hud.openKeybindsModal(this.hotbarBinds, this.player ? this.player.hero : null, {
      onBind: (slotId, code) => this.setHotbarBind(slotId, code),
      onReset: () => this.resetHotbarBinds(),
    });
  }

  openDevModal() {
    this.cancelTacticalCast();
    if (this.input) this.input.clearMoveKeys();
    this.hud.syncDevState(this.devUnlockAll);
    this.hud.openDevModal();
  }

  devToggleUnlockAll() {
    this.devUnlockAll = !this.devUnlockAll;
    if (this.player) {
      this.player.devUnlockAll = this.devUnlockAll;
    }
    this.hud.syncDevState(this.devUnlockAll);
    if (this.devUnlockAll) {
      this.hud.setDevStatus('All abilities unlocked across every hero!');
      this.hud.log(
        '[DEV] All abilities unlocked immediately for playtesting (ignores level requirements across all heroes).',
        'loot'
      );
      if (this.player) {
        this._spawnFloatingText(this.player.x, this.player.y - 0.78, 'ALL ABILITIES UNLOCKED', '#d6a4ff', true);
      }
    } else {
      this.hud.setDevStatus('Normal level-gated ability progression restored.');
      this.hud.log('[DEV] Restored normal level-gated ability unlocks.', 'system');
    }
  }

  devRefillAll() {
    if (!this.player) return;
    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    if (this.player.maxSp > 0) this.player.sp = this.player.maxSp;
    if (this.player.maxWildShapes > 0) this.player.wildShapes = this.player.maxWildShapes;
    this.player.grappleTimer = 0;
    this.player.stunTimer = 0;
    this.player.novaCooldown = 0;
    this.player.shoveCooldown = 0;
    this.player.mistyStepCooldown = 0;
    this.player.shieldCooldown = 0;
    this.player.enervationCooldown = 0;
    this.player.metamagicCooldown = 0;
    this.player.k9DeployCooldown = 0;
    this.player.k9MountCooldown = 0;
    this.player.doubleTapCooldown = 0;
    this.player.brandingShotCooldown = 0;
    this.player.fieldRepairCooldown = 0;
    this.player.barrageCooldown = 0;
    for (const k of Object.keys(this.player.cooldowns)) {
      this.player.cooldowns[k] = 0;
    }
    this.familiarCooldown = 0;
    this.hud.setDevStatus('Vitals, resources, and all ability cooldowns refilled.');
    this.hud.log('[DEV] Refilled HP, MP, SP/Wild Shapes, and reset all cooldowns.', 'system');
    this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'FULL REFILL', '#9ef5a8', true);
  }

  devLevelUp() {
    if (!this.player) return;
    const needed = Math.max(1, this.player.xpToNext - this.player.xp);
    this._awardXp(needed);
    this.hud.setDevStatus(`Hero raised to Level ${this.player.level}.`);
  }

  devGrantSupplies() {
    if (!this.player) return;
    this.player.gold += 250;
    this.player.rations += 3;
    this.player.hpPotions = Math.min(9, this.player.hpPotions + 2);
    this.player.mpPotions = Math.min(9, this.player.mpPotions + 2);
    this.hud.setDevStatus(`Granted +250 Gold, +3 Rations, and +2 Potions each.`);
    this.hud.log('[DEV] Granted +250 Gold, +3 Travel Rations, +2 Health & Mana Vials.', 'loot');
    this._spawnFloatingText(this.player.x, this.player.y - 0.72, '+250G · +3 RATIONS', '#f6d474', true);
  }

  _findHotbarSlotByCode(code) {
    if (!code) return null;
    for (const slotId of HOTBAR_SLOT_IDS) {
      if (this.hotbarBinds[slotId] === code) return slotId;
    }
    return null;
  }

  triggerHotbarSlot(slotId) {
    if (this.player.isIncapacitated || this.hud.isAnyModalOpen()) return;
    if (slotId === 'slot1') this.useHealthPotion();
    else if (slotId === 'slot2') this.useManaPotion();
    else if (slotId === 'slot3') this.castSlot3();
    else if (slotId === 'slot4') this.castSlot4();
    else if (slotId === 'slot5') this.castSlot5();
    else if (slotId === 'slot6') this.castSlot6();
    else if (slotId === 'slot7') this.castSlot7();
    else if (slotId === 'slot8') this.castSlot8();
    else if (slotId === 'slot9') this.castSlot9();
    else if (slotId === 'slot10') this.castSlot10();
    else if (slotId === 'slot11') this.castSlot11();
    else if (slotId === 'slot12') this.castSlot12();
  }

  handleMouseBind(buttonCode, screenX, screenY) {
    if (this.tacticalCast) {
      if (buttonCode === 'MouseRight') {
        this.cancelTacticalCast();
      }
      return;
    }
    if (this.player.isIncapacitated || this.hud.isAnyModalOpen()) return;
    const slotId = this._findHotbarSlotByCode(buttonCode);
    if (!slotId) return;

    const world = this.camera.screenToWorldTile(
      screenX,
      screenY,
      this.renderer.width,
      this.renderer.height
    );
    this.hoverTile = world;
    this.input.mouse.inside = true;
    const aim = this._getCursorAim();
    if (aim.dist > 0.08 && this.player.stunTimer <= 0) {
      this.player.facingAngle = aim.angle;
    }

    this.triggerHotbarSlot(slotId);
  }

  _getCursorAim() {
    if (this.hoverTile && this.input.mouse.inside) {
      const worldX = this.hoverTile.worldX / CONFIG.TILE_SIZE;
      const worldY = this.hoverTile.worldY / CONFIG.TILE_SIZE;
      const dx = worldX - this.player.x;
      const dy = worldY - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.08) {
        return {
          angle: Math.atan2(dy, dx),
          dist,
          worldX,
          worldY,
          hasCursor: true,
        };
      }
      return {
        angle: this.player.facingAngle,
        dist,
        worldX,
        worldY,
        hasCursor: true,
      };
    }
    return {
      angle: this.player.facingAngle,
      dist: 0,
      worldX: this.player.x + Math.cos(this.player.facingAngle),
      worldY: this.player.y + Math.sin(this.player.facingAngle),
      hasCursor: false,
    };
  }

  handleCameraPan(dx, dy) {
    if (!this.map || !this.player || this.hud.isAnyModalOpen()) return;
    const anchorX = this.player.x * CONFIG.TILE_SIZE;
    const anchorY = this.player.y * CONFIG.TILE_SIZE;
    const maxWorldX = this.map.width * CONFIG.TILE_SIZE;
    const maxWorldY = this.map.height * CONFIG.TILE_SIZE;
    this.camera.panBy(dx, dy, anchorX, anchorY, maxWorldX, maxWorldY);
  }

  handleCanvasClick(screenX, screenY) {
    if (this.player.isIncapacitated || this.hud.isAnyModalOpen() || this.input.isShiftHeld()) return;

    const world = this.camera.screenToWorldTile(
      screenX,
      screenY,
      this.renderer.width,
      this.renderer.height
    );
    this.hoverTile = world;
    this.input.mouse.inside = true;

    // Confirm paused Tactical Cast on Left-Click instead of firing primary attack
    if (this.tacticalCast && this.tacticalCast.mode !== 'picker') {
      this._updateTacticalPreview();
      this._confirmTacticalCast();
      return;
    }

    const aim = this._getCursorAim();
    if (aim.dist > 0.08 && this.player.stunTimer <= 0) {
      this.player.facingAngle = aim.angle;
    }

    // Free-aim primary attack straight toward the cursor (moving or standing still)
    this._fireHeroAttackAtAngle(aim.angle);
  }

  // -------------------------------------------------------------------------
  // Tactical Pause & Targeting Engine (Ground AoE, Target Lock, Form Picker)
  // -------------------------------------------------------------------------

  cancelTacticalCast() {
    this.tacticalCast = null;
    if (this.input && this.input.mouse) {
      this.input.mouse.down = false;
    }
    if (this.hud) {
      this.hud.hideTacticalBanner();
      this.hud.closeTacticalPicker();
    }
  }

  beginTacticalGroundCast(cfg) {
    if (!this.player || this.player.isIncapacitated) return;
    this.cancelTacticalCast();
    this.input.clearMoveKeys();
    this.tacticalCast = {
      mode: 'ground',
      abilityId: cfg.abilityId || '',
      title: cfg.title || 'Tactical Cast',
      subtitle: cfg.subtitle || 'Left-Click to Cast · Right-Click / Esc to Cancel',
      range: cfg.range || 5.4,
      radius: cfg.radius || 2.4,
      color: cfg.color || 'rgba(196, 134, 255, 0.92)',
      fillColor: cfg.fillColor || 'rgba(128, 56, 224, 0.22)',
      requireOpenFloor: Boolean(cfg.requireOpenFloor),
      requireLineOfSight: cfg.requireLineOfSight !== false,
      allowOverFurniture: Boolean(cfg.allowOverFurniture),
      previewX: this.player.x,
      previewY: this.player.y,
      valid: true,
      onConfirm: cfg.onConfirm,
    };
    this._updateTacticalPreview();
    this.hud.showTacticalBanner(this.tacticalCast.title, this.tacticalCast.subtitle);
  }

  beginTacticalTargetCast(cfg) {
    if (!this.player || this.player.isIncapacitated) return;
    this.cancelTacticalCast();
    this.input.clearMoveKeys();
    this.tacticalCast = {
      mode: 'target',
      abilityId: cfg.abilityId || '',
      title: cfg.title || 'Select Target',
      subtitle: cfg.subtitle || 'Left-Click a Construct to Cast · Right-Click / Esc to Cancel',
      range: cfg.range || 6.2,
      color: cfg.color || 'rgba(208, 146, 255, 0.94)',
      hoveredTarget: null,
      onConfirm: cfg.onConfirm,
    };
    this._updateTacticalPreview();
    this.hud.showTacticalBanner(this.tacticalCast.title, this.tacticalCast.subtitle);
  }

  beginTacticalPicker(cfg) {
    if (!this.player || this.player.isIncapacitated) return;
    this.cancelTacticalCast();
    this.input.clearMoveKeys();
    this.tacticalCast = {
      mode: 'picker',
      abilityId: cfg.abilityId || '',
      title: cfg.title || 'Choose Form',
    };
    this.hud.openTacticalPicker({
      kicker: cfg.kicker,
      title: cfg.title,
      subtitle: cfg.subtitle,
      options: cfg.options || [],
      onSelect: (optionId) => {
        // Clear picker state before running callback (which may immediately transition to ground placement!)
        this.tacticalCast = null;
        this.hud.hideTacticalBanner();
        if (cfg.onSelect) cfg.onSelect(optionId);
      },
      onCancel: () => {
        this.cancelTacticalCast();
      },
    });
  }

  _updateTacticalPreview() {
    const tc = this.tacticalCast;
    if (!tc || tc.mode === 'picker' || !this.player || !this.map) return;

    const aim = this._getCursorAim();
    if (tc.mode === 'ground') {
      const clampedDist = Math.min(tc.range, aim.dist);
      const tx = this.player.x + Math.cos(aim.angle) * clampedDist;
      const ty = this.player.y + Math.sin(aim.angle) * clampedDist;
      tc.previewX = tx;
      tc.previewY = ty;

      const tileX = Math.floor(tx);
      const tileY = Math.floor(ty);
      let valid =
        this.map.inBounds(tileX, tileY) &&
        this.map.visible[this.map.idx(tileX, tileY)] === 1 &&
        !blocksSightTile(this.map.getTile(tileX, tileY));
      if (valid && tc.requireLineOfSight) {
        valid = this._hasClearLine(this.player.x, this.player.y, tx, ty);
      }
      if (valid && tc.requireOpenFloor) {
        if (tc.allowOverFurniture) {
          valid = !this.map.collidesWithStructure(tx, ty, 0.24);
        } else {
          valid = !this.map.collidesWithSolid(tx, ty, 0.24);
        }
      }
      tc.valid = valid;
    } else if (tc.mode === 'target') {
      let best = null;
      let bestDist = Infinity;
      for (const foe of this._getCombatTargets()) {
        if (!foe || foe.dead) continue;
        const fx = Math.floor(foe.x);
        const fy = Math.floor(foe.y);
        if (!this.map.inBounds(fx, fy) || this.map.visible[this.map.idx(fx, fy)] !== 1) continue;
        const dPlayer = Math.hypot(foe.x - this.player.x, foe.y - this.player.y);
        if (dPlayer > tc.range) continue;
        if (!this._hasClearShot(foe)) continue;
        const dCursor = Math.hypot(foe.x - aim.worldX, foe.y - aim.worldY);
        if (dCursor < bestDist) {
          bestDist = dCursor;
          best = foe;
        }
      }
      tc.hoveredTarget = best && bestDist <= 2.4 ? best : null;
    }
  }

  _confirmTacticalCast() {
    const tc = this.tacticalCast;
    if (!tc || tc.mode === 'picker') return;

    if (tc.mode === 'ground') {
      if (!tc.valid) {
        this._spawnFloatingText(tc.previewX, tc.previewY - 0.35, 'BLOCKED', '#f07870', false);
        return;
      }
      const { previewX, previewY, onConfirm } = tc;
      this.cancelTacticalCast();
      if (onConfirm) onConfirm(previewX, previewY);
    } else if (tc.mode === 'target') {
      if (!tc.hoveredTarget) {
        this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'SELECT A CONSTRUCT', '#f4d37c', false);
        return;
      }
      const { hoveredTarget, onConfirm } = tc;
      this.cancelTacticalCast();
      if (onConfirm) onConfirm(hoveredTarget);
    }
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
      const spBonus = this.player.maxSp > 0 ? ' +2 SP' : '';
      this._spawnFloatingText(
        this.player.x,
        this.player.y - 0.5,
        `+${restored} MP${spBonus}`,
        '#72aef8',
        true
      );
      this.hud.log(
        this.player.maxSp > 0
          ? `Drank a sapphire vial (+${restored} MP) — Bloodwell Vial restores +2 Sorcery Points.`
          : `Drank a sapphire vial (+${restored} MP).`,
        'system'
      );
    }
  }

  toggleFamiliar() {
    if (!this.player || this.player.isIncapacitated || this.hud.isAnyModalOpen()) return;
    const spec = this.player.hero && this.player.hero.familiar;
    if (!spec) {
      const utilSpec = this.player.hero && this.player.hero.utility;
      if (utilSpec) {
        this._useHeroUtility(utilSpec);
      }
      return;
    }

    // Clicking or pressing Q while active gently dismisses the familiar to its pocket dimension
    if (this.familiar && !this.familiar.dead) {
      const fx = this.familiar.x;
      const fy = this.familiar.y;
      const name = this.familiar.name;
      this.familiar = null;
      this.familiarCooldown = Math.max(this.familiarCooldown, 2.0);
      this._spawnTenebrisSmoke(fx, fy, 8, {
        speedMin: 0.4,
        speedMax: 1.5,
        sizeMin: 0.14,
        sizeMax: 0.26,
        lifeMin: 0.26,
        lifeMax: 0.48,
        embers: 2,
      });
      this._spawnFloatingText(fx, fy - 0.45, `${name} Dismissed`, '#cbb0e8', false);
      this.hud.log(`${name} slips back into a pocket of shadow until called again.`, 'system');
      return;
    }

    if (this.familiarCooldown > 0.05) {
      this._spawnFloatingText(
        this.player.x,
        this.player.y - 0.55,
        `${spec.name} (${this.familiarCooldown.toFixed(1)}s)`,
        '#cbb0e8',
        false
      );
      return;
    }

    const fam = new Familiar(this.player.x, this.player.y, spec);
    fam.repositionNear(this.player, this.map);
    this.familiar = fam;
    this._spawnTenebrisSmoke(fam.x, fam.y, 10, {
      speedMin: 0.4,
      speedMax: 1.7,
      sizeMin: 0.14,
      sizeMax: 0.28,
      lifeMin: 0.3,
      lifeMax: 0.55,
      embers: 3,
    });
    this._spawnFloatingText(fam.x, fam.y - 0.5, `${fam.name} Summoned!`, '#e0b8ff', true);
    this.hud.log(
      `${spec.spellName}: ${fam.name} pads out of the shadows for 2 minutes — collecting nearby gold, potions, and rations (leaving books untouched).`,
      'system'
    );
  }

  _formatCooldown(sec) {
    const s = Math.max(0, Math.ceil(sec));
    if (s >= 60) {
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }
    return `${s}s`;
  }

  _findCraftStationSpot() {
    const px = this.player.x;
    const py = this.player.y;
    const baseAng = this.player.facingAngle ?? Math.PI / 2;
    const dists = [1.05, 0.85, 1.25];
    const offsets = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI, (3 * Math.PI) / 4, -(3 * Math.PI) / 4];

    for (const d of dists) {
      for (const off of offsets) {
        const cx = px + Math.cos(baseAng + off) * d;
        const cy = py + Math.sin(baseAng + off) * d;
        const tx = Math.floor(cx);
        const ty = Math.floor(cy);
        if (!this.map.inBounds(tx, ty)) continue;
        if (!this.map.collidesWithSolid(cx, cy, 0.32)) {
          return { x: cx, y: cy };
        }
      }
    }
    return { x: px + Math.cos(baseAng) * 0.72, y: py + Math.sin(baseAng) * 0.72 };
  }

  _startCraftChannel(spec, recipe) {
    if (!this.player || this.player.isIncapacitated) return;
    if (this._hasReachableThreat(8)) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'IN COMBAT!', '#eb6660', true);
      this.hud.log(
        'Cannot set up your field station while constructs can reach you! Clear the room or shut the door first.',
        'danger'
      );
      return;
    }

    const spot = this._findCraftStationSpot();
    this.player.facingAngle = Math.atan2(spot.y - this.player.y, spot.x - this.player.x);
    this.player.path = [];

    const isAlchemy = spec.kind === 'field_alchemy';
    const isGoodberry = spec.kind === 'goodberry_forage';
    const label =
      recipe === 'hp_potion'
        ? 'Brewing Crimson Health Vial'
        : recipe === 'mp_potion'
          ? 'Brewing Sapphire Power Vial'
          : recipe === 'goodberry'
            ? 'Cultivating Goodberries'
            : 'Cooking Travel Ration';

    const duration = spec.channelDuration || (isGoodberry ? 15.0 : 20.0);
    const cooldown = spec.cooldown || (isGoodberry ? 180.0 : isAlchemy ? 210.0 : 240.0);

    this.craftChannel = {
      kind: spec.kind,
      recipe,
      label,
      x: spot.x,
      y: spot.y,
      elapsed: 0,
      duration,
      cooldown,
      healPct: spec.healPct || 0.4,
      particleTimer: 0,
    };

    this.effects.push({
      kind: isAlchemy ? 'jolt_ring' : 'rest_glow',
      x: spot.x,
      y: spot.y,
      maxRadius: 1.4,
      life: 0.45,
      maxLife: 0.45,
    });
    this._spawnFloatingText(
      spot.x,
      spot.y - 0.72,
      isAlchemy ? 'WORKBENCH SET!' : isGoodberry ? 'HERBS SPROUTING!' : 'CAMPFIRE LIT!',
      isAlchemy ? '#8be8ff' : isGoodberry ? '#94f29e' : '#ffd078',
      true
    );
    this.hud.log(
      isAlchemy
        ? `Field Alchemy: Wizbang unfolds his portable Alchemist Workbench — ${label.toLowerCase()} (${Math.round(duration)}s). Stand still until finished (moving or pressing Q cancels with no cooldown).`
        : isGoodberry
          ? `Goodberry Poultice: Crimson Rose kneels to cultivate fresh Goodberries (${Math.round(duration)}s — restores 40% HP out of combat). Stand still until finished (moving or pressing Q cancels with no cooldown).`
          : `Campfire Cooking: Solana pitches her wooden tripod and stew pot — ${label.toLowerCase()} (${Math.round(duration)}s). Stand still until finished (moving or pressing Q cancels with no cooldown).`,
      'system'
    );
  }

  _cancelCraftChannel(reason = '') {
    if (!this.craftChannel) return;
    const wasAlchemy = this.craftChannel.kind === 'field_alchemy';
    const wasGoodberry = this.craftChannel.kind === 'goodberry_forage';
    const sx = this.craftChannel.x;
    const sy = this.craftChannel.y;
    this.craftChannel = null;
    this.effects.push({
      kind: 'disengage_smoke',
      x: sx,
      y: sy,
      angle: 0,
      scale: 1.1,
      life: 0.28,
      maxLife: 0.28,
    });
    if (reason) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.68, reason, '#e8c488', false);
      this.hud.log(
        wasAlchemy
          ? `Wizbang quickly packs away his Alchemist Workbench (${reason.toLowerCase()} — cooldown refunded).`
          : wasGoodberry
            ? `Crimson Rose tucks away their Herbalism Kit (${reason.toLowerCase()} — cooldown refunded).`
            : `Solana douses the campfire and packs her stew pot (${reason.toLowerCase()} — cooldown refunded).`,
        'default'
      );
    }
  }

  _updateCraftChannel(dt) {
    const craft = this.craftChannel;
    if (!craft || !this.player || this.player.isIncapacitated) {
      this.craftChannel = null;
      return;
    }

    if (this._hasReachableThreat(7)) {
      this._cancelCraftChannel('INTERRUPTED!');
      return;
    }

    craft.elapsed += dt;
    craft.particleTimer -= dt;
    if (craft.particleTimer <= 0 && this.effects.length < 180) {
      craft.particleTimer = 0.22;
      if (craft.kind === 'camp_cook') {
        // Warm rising campfire sparks & savory steam wisps
        this.effects.push({
          kind: 'fire_ember',
          x: craft.x + (Math.random() - 0.5) * 0.35,
          y: craft.y + (Math.random() - 0.5) * 0.25,
          vx: (Math.random() - 0.5) * 0.4,
          vy: -0.75 - Math.random() * 0.6,
          life: 0.55,
          maxLife: 0.55,
        });
      } else if (craft.kind === 'goodberry_forage') {
        // Rising emerald-and-crimson herbalism motes
        this.effects.push({
          kind: 'impact',
          x: craft.x + (Math.random() - 0.5) * 0.65,
          y: craft.y + (Math.random() - 0.5) * 0.4,
          color: Math.random() < 0.5 ? '#7ef28e' : '#ff687c',
          smoky: false,
          life: 0.32,
          maxLife: 0.32,
        });
      } else {
        // Bubbling crimson or sapphire alchemical motes above the glassware
        this.effects.push({
          kind: 'impact',
          x: craft.x + (Math.random() - 0.5) * 0.85,
          y: craft.y + (Math.random() - 0.5) * 0.32,
          color: craft.recipe === 'hp_potion' ? '#ff6468' : '#58c8ff',
          smoky: false,
          life: 0.28,
          maxLife: 0.28,
        });
      }
    }

    if (craft.elapsed >= craft.duration) {
      const { kind, recipe, x, y, cooldown, healPct } = craft;
      this.craftChannel = null;
      this.familiarCooldown = cooldown;

      this.effects.push({
        kind: kind === 'field_alchemy' ? 'jolt_ring' : 'rest_glow',
        x,
        y,
        maxRadius: 1.85,
        life: 0.6,
        maxLife: 0.6,
      });

      if (recipe === 'ration') {
        this.player.rations += 1;
        this._spawnFloatingText(this.player.x, this.player.y - 0.78, '+1 TRAVEL RATION!', '#f8d878', true);
        this.hud.log(
          `Campfire Cooking complete! Solana packs a fresh Travel Ration (+1 Ration · ${this.player.rations} total).`,
          'loot'
        );
      } else if (recipe === 'goodberry') {
        const healAmt = Math.max(12, Math.round(this.player.maxHp * (healPct || 0.4)));
        const beforeHp = this.player.hp;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        const restored = Math.round(this.player.hp - beforeHp);
        if (this.aberration && !this.aberration.dead && this.aberration.form === 'sparky') {
          this.aberration.heal(Math.round(this.aberration.maxHp * 0.4));
        }
        this._spawnFloatingText(
          this.player.x,
          this.player.y - 0.78,
          restored > 0 ? `+${restored} HP (GOODBERRY)` : 'GOODBERRY FULL!',
          '#8cf59a',
          true
        );
        this.effects.push({
          kind: 'healing_pulse',
          x: this.player.x,
          y: this.player.y,
          scale: 1.55,
          life: 0.52,
          maxLife: 0.52,
        });
        this.hud.log(
          restored > 0
            ? `Goodberry Poultice complete! Crimson Rose eats the fresh berries, restoring +${restored} HP without spending a Health Vial or Ration.`
            : 'Goodberry Poultice complete! Crimson Rose was already at full health.',
          'loot'
        );
      } else if (recipe === 'hp_potion') {
        this.player.hpPotions += 1;
        this._spawnFloatingText(this.player.x, this.player.y - 0.78, '+1 HEALTH VIAL!', '#ff7a7a', true);
        this.hud.log(
          `Field Alchemy complete! Wizbang corks a fresh Crimson Health Vial (+1 HP Vial · ${this.player.hpPotions} total).`,
          'loot'
        );
      } else if (recipe === 'mp_potion') {
        this.player.mpPotions += 1;
        this._spawnFloatingText(this.player.x, this.player.y - 0.78, '+1 POWER VIAL!', '#72d4ff', true);
        this.hud.log(
          `Field Alchemy complete! Wizbang corks a fresh Sapphire Power Vial (+1 MP Vial · ${this.player.mpPotions} total).`,
          'loot'
        );
      }
    }
  }

  _useHeroUtility(spec) {
    if (!spec || !this.player || this.player.isIncapacitated) return;

    // Pressing Q again while channeling cleanly packs up the station with no cooldown lost
    if (this.craftChannel) {
      this._cancelCraftChannel('CANCELLED');
      return;
    }

    if (this.familiarCooldown > 0.05) {
      this._spawnFloatingText(
        this.player.x,
        this.player.y - 0.58,
        `${spec.name} (${this._formatCooldown(this.familiarCooldown)})`,
        spec.kind === 'field_alchemy' ? '#8be6ff' : spec.kind === 'goodberry_forage' ? '#8cf59a' : '#f2c978',
        false
      );
      return;
    }

    if (this._hasReachableThreat(8)) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'IN COMBAT!', '#eb6660', true);
      this.hud.log(
        `Cannot use ${spec.name} while constructs can reach you! Clear the room or shut the door first.`,
        'danger'
      );
      return;
    }

    if (spec.kind === 'camp_cook') {
      this._startCraftChannel(spec, 'ration');
      return;
    }

    if (spec.kind === 'goodberry_forage') {
      if (this.player.hp >= this.player.maxHp - 0.5) {
        this._spawnFloatingText(this.player.x, this.player.y - 0.62, 'FULL HEALTH', '#8cf59a', false);
        this.hud.log('Crimson Rose is already at full health — save Goodberry Poultice for after a scrap!', 'default');
        return;
      }
      this._startCraftChannel(spec, 'goodberry');
      return;
    }

    if (spec.kind === 'field_alchemy') {
      const durSec = Math.round(spec.channelDuration || 20);
      this.beginTacticalPicker({
        abilityId: 'fieldAlchemy',
        kicker: 'NON-COMBAT ARTIFICER UTILITY · FIELD ALCHEMY',
        title: 'Choose Potion to Brew',
        subtitle: `Pick a recipe (1–2) · Sets up Wizbang’s Alchemist Workbench for ${durSec}s · Right-Click / Esc to cancel.`,
        options: [
          {
            id: 'hp_potion',
            tone: 'crimson',
            hotkey: '1',
            title: 'Crimson Health Vial',
            tag: `${durSec}s Brew · Out of Combat`,
            cost: '+1 HP Vial',
            iconPath: './assets/items/Glassware_Red_Potion_Bottle_D_1x1.png',
            desc: 'Distills restorative alchemical reagents into a Crimson Health Vial (restores 45% Max HP when drunk).',
            disabled: false,
          },
          {
            id: 'mp_potion',
            tone: 'arcane',
            hotkey: '2',
            title: 'Sapphire Power Vial',
            tag: `${durSec}s Brew · Out of Combat`,
            cost: '+1 MP Vial',
            iconPath: './assets/items/Glassware_Blue_Potion_Bottle_D_1x1.png',
            desc: 'Refines glowing arcane condensate into a Sapphire Power Vial (restores 55% Max MP when drunk).',
            disabled: false,
          },
        ],
        onSelect: (choice) => {
          if (choice === 'hp_potion' || choice === 'mp_potion') {
            this._startCraftChannel(spec, choice);
          }
        },
      });
    }
  }

  /**
   * Checks whether any living construct is reachable from the player without
   * passing through solid walls or CLOSED doors (so shutting a door immediately
   * seals the chamber for safe resting or cooking).
   */
  _hasReachableThreat(maxAlertSteps = 10) {
    if (!this.map || !this.player) return false;
    const living = this.enemies.filter((e) => !e.dead);
    if (living.length === 0) return false;

    const sx = this.player.tileX;
    const sy = this.player.tileY;
    if (!this.map.inBounds(sx, sy)) return false;

    const maxScan = Math.max(maxAlertSteps, 13);
    const distMap = new Int16Array(this.map.width * this.map.height);
    distMap.fill(-1);
    const startIdx = this.map.idx(sx, sy);
    distMap[startIdx] = 0;

    const queue = [sx, sy];
    let head = 0;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    while (head < queue.length) {
      const cx = queue[head++];
      const cy = queue[head++];
      const cd = distMap[this.map.idx(cx, cy)];
      if (cd >= maxScan) continue;

      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (!this.map.inBounds(nx, ny)) continue;
        const nIdx = this.map.idx(nx, ny);
        if (distMap[nIdx] !== -1) continue;
        const t = this.map.tiles[nIdx];
        if (t === TILE.VOID || t === TILE.WALL || t === TILE.DOOR_CLOSED) continue;
        distMap[nIdx] = cd + 1;
        queue.push(nx, ny);
      }
    }

    for (const e of living) {
      const ex = Math.floor(e.x);
      const ey = Math.floor(e.y);
      if (!this.map.inBounds(ex, ey)) continue;
      const idx = this.map.idx(ex, ey);
      const steps = distMap[idx];
      if (steps === -1) continue; // Sealed behind closed door or wall!
      if (this.map.visible[idx]) return true;
      if (e.alerted && steps <= maxAlertSteps) return true;
    }
    return false;
  }

  _hasNearbyRestThreat() {
    return this._hasReachableThreat(10);
  }

  _needsShortRest() {
    if (!this.player) return false;
    const needsHp = this.player.hp < this.player.maxHp;
    const needsMp = this.player.mp < this.player.maxMp;
    const needsSp = this.player.maxSp > 0 && this.player.sp < this.player.maxSp;
    const needsWs = this.player.maxWildShapes > 0 && this.player.wildShapes < this.player.maxWildShapes;
    const util = this.player.hero && this.player.hero.utility;
    const isChef = Boolean(util && util.kind === 'chef_treat');
    const needsChefMeal = isChef && this.player.tempHp <= 0;
    return needsHp || needsMp || needsSp || needsWs || needsChefMeal;
  }

  restAtCamp() {
    if (this.player.isIncapacitated || this.restTransition || this.hud.isAnyModalOpen()) return;
    if (this.player.rations <= 0) {
      this.hud.log(
        'No rations left! Search provision rooms or defeat constructs to find Travel Rations.',
        'danger'
      );
      this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'NO RATIONS', '#eb6660', false);
      return;
    }

    if (this._hasNearbyRestThreat()) {
      this.hud.log(
        'Cannot rest while constructs are nearby! Clear the room or shut a door first.',
        'danger'
      );
      this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'NOT SAFE!', '#eb6660', true);
      return;
    }

    if (!this._needsShortRest()) {
      this.hud.log('You are already fully rested.', 'default');
      this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'FULLY RESTED', '#d8cba8', false);
      return;
    }

    const zone =
      (this.map && this.map.getZoneAt(this.player.tileX, this.player.tileY)) || this.currentZone;
    const roomName = (zone && zone.name) || 'this chamber';
    this.hud.openRestModal(roomName, this.player);
  }

  confirmRest() {
    this.hud.closeRestModal();
    if (!this.player || this.player.isIncapacitated || this.restTransition) return;
    if (this.player.rations <= 0 || this._hasNearbyRestThreat() || !this._needsShortRest()) return;

    const zone =
      (this.map && this.map.getZoneAt(this.player.tileX, this.player.tileY)) || this.currentZone;
    const roomName = (zone && zone.name) || 'Candlekeep';
    const util = this.player.hero && this.player.hero.utility;
    this.input.mouse.down = false;
    this.player.path = [];
    this.restTransition = {
      elapsed: 0,
      fadeOut: 0.52,
      hold: 0.48,
      fadeIn: 0.62,
      applied: false,
      result: null,
      roomName,
      chefMeal: Boolean(util && util.kind === 'chef_treat'),
    };
  }

  _finishRestTransition(rt) {
    const res = rt && rt.result;
    this.restTransition = null;
    if (!res || res.alreadyFull) return;

    this.effects.push({
      kind: 'rest_glow',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 1.85,
      life: 0.72,
      maxLife: 0.72,
    });
    if (res.chefMealTempHp > 0) {
      this._spawnFloatingText(
        this.player.x,
        this.player.y - 0.74,
        `REPLENISHING MEAL! +${res.chefMealTempHp} TEMP`,
        '#f8d878',
        true
      );
      this.hud.log(
        `Chef Feat — Replenishing Meal: ${this.player.hero.name} cooks 1 Travel Ration in ${rt.roomName} — HP & MP restored, plus +${res.chefMealTempHp} Temp HP and Well-Fed (60s)!`,
        'system'
      );
    } else {
      const extraRes =
        this.player.maxSp > 0
          ? ', and Sorcery Points'
          : this.player.maxWildShapes > 0
            ? `, and ${this.player.hero.wildShapeLabel || 'Wild Shape'} charges`
            : '';
      this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'RESTED!', '#f4d37c', true);
      this.hud.log(
        `You eat 1 Travel Ration and rest briefly in ${rt.roomName} — Health, Mana${extraRes} fully restored!`,
        'system'
      );
    }
  }

  _castHotbarSlot(slotNum) {
    if (!this.player || this.player.isIncapacitated) return;
    const slots = (this.player.hero && this.player.hero.hotbarSlots) || [];
    const slotCfg = slots.find((s) => s.slotNum === String(slotNum));
    if (!slotCfg) return;
    this._castAbilityById(slotCfg.abilityId);
  }

  _castAbilityById(abilityId) {
    const handlers = {
      telekineticShove: () => this.castTelekineticShove(),
      protectiveWings: () => this.castProtectiveWings(),
      dissonantWhispers: () => this.castDissonantWhispers(),
      witherBloom: () => this.castHeroNova(),
      silveryBarbs: () => this.castSilveryBarbs(),
      mistyStep: () => this.castMistyStep(),
      hungerOfHadar: () => this.castHungerOfHadar(),
      metamagic: () => this.castMetamagic(),
      summonAberration: () => this.castSummonAberration(),
      enervation: () => this.castEnervation(),
      deployK9: () => this.castDeployK9(),
      mountK9: () => this.castMountK9(),
      doubleTap: () => this.castDoubleTap(),
      brandingShot: () => this.castBrandingShot(),
      fieldRepair: () => this.castFieldRepair(),
      conjureBarrage: () => this.castConjureBarrage(),
      defendWhistle: () => this.castDefendWhistle(),
      railShot: () => this.castRailShot(),
      sunforgerHurl: () => this.castSunforgerHurl(),
      elementalInfusor: () => this.castElementalInfusor(),
      wildShape: () => this.castWildShapePicker(),
      wildShapeConstrictor: () => this.castWildShapeConstrictor(),
      wildShapeFire: () => this.castWildShapeFire(),
      entangle: () => this.castEntangle(),
      conjureRaptors: () => this.castConjureRaptors(),
      hiddenStep: () => this.castHiddenStep(),
      wildMend: () => this.castWildMend(),
      wildShapeEarth: () => this.castWildShapeEarth(),
      wildShapeWater: () => this.castWildShapeWater(),
      wildShapeAir: () => this.castWildShapeAir(),
      thunderwave: () => this.castThunderwave(),
      heatMetal: () => this.castHeatMetal(),
      moonbeam: () => this.castMoonbeam(),
      fireShield: () => this.castFireShield(),
      iceStorm: () => this.castIceStorm(),
      summonSparky: () => this.castSummonSparky(),
      burningHands: () => this.castBurningHands(),
      scorchingRay: () => this.castScorchingRay(),
      fieryTeleport: () => this.castFieryTeleport(),
      healingSpirit: () => this.castHealingSpirit(),
      flamingSphere: () => this.castFlamingSphere(),
      wallOfFire: () => this.castWallOfFire(),
      faerieFire: () => this.castFaerieFire(),
      cauterizingFlames: () => this.castCauterizingFlames(),
      flameStrike: () => this.castFlameStrike(),
    };
    const fn = handlers[abilityId];
    if (fn) {
      if (this.craftChannel) this._cancelCraftChannel('CANCELLED');
      fn();
    }
  }

  castSlot3() {
    this._castHotbarSlot('3');
  }

  castSlot4() {
    this._castHotbarSlot('4');
  }

  castSlot5() {
    this._castHotbarSlot('5');
  }

  castSlot6() {
    this._castHotbarSlot('6');
  }

  castSlot7() {
    this._castHotbarSlot('7');
  }

  castSlot8() {
    this._castHotbarSlot('8');
  }

  castSlot9() {
    this._castHotbarSlot('9');
  }

  castSlot10() {
    this._castHotbarSlot('10');
  }

  castSlot11() {
    this._castHotbarSlot('11');
  }

  castSlot12() {
    this._castHotbarSlot('12');
  }

  _getWizbangAimAngle() {
    return this._getCursorAim().angle;
  }

  _spawnGunshotRound(angle, opts = {}) {
    const spec = this.player.hero.attack;
    const speed = opts.speed ?? spec.speed;
    const dmg = opts.damage ?? this.player.rollDamage().amount;
    const crit = opts.crit ?? false;
    const sx = this.player.x + Math.cos(angle) * 0.42;
    const sy = this.player.y + Math.sin(angle) * 0.42;
    this.projectiles.push({
      x: sx,
      y: sy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage: dmg,
      crit,
      coreColor: opts.coreColor || spec.coreColor,
      glowColor: opts.glowColor || spec.glowColor,
      trailColor: opts.trailColor || spec.trailColor,
      bullet: true,
      brandingBlast: Boolean(opts.brandingBlast),
      splashRadius: opts.splashRadius || 0,
      staggerDuration: opts.staggerDuration || 0,
      lockTarget: opts.lockTarget || null,
      life: opts.life ?? 0.56,
    });
    if (!opts.noMuzzleFlash) {
      this.effects.push({
        kind: 'muzzle_flash',
        x: sx,
        y: sy,
        angle,
        scale: opts.muzzleScale || 1.0,
        life: 0.2,
        maxLife: 0.2,
      });
    }
  }

  castDeployK9() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (this.player.k9DeployCooldown > 0) return;

    const spec = this.player.hero.abilities.deployK9;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'deployK9',
      title: 'Deploy K-9',
      subtitle: 'Left-Click an open floor tile to deploy K-9 · Right-Click / Esc to Cancel',
      range: 4.5,
      radius: 0.72,
      color: 'rgba(126, 232, 255, 0.94)',
      fillColor: 'rgba(72, 194, 240, 0.22)',
      requireOpenFloor: true,
      onConfirm: (wx, wy) => this._executeDeployK9At(wx, wy),
    });
  }

  _executeDeployK9At(wx, wy) {
    const spec = this.player.hero.abilities.deployK9;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.k9DeployCooldown = spec.cooldown;
    if (this.player.mountedTimer > 0) {
      this.player.mountedTimer = 0;
    }

    this.companion = new SteelDefender(wx, wy, this.player.level, spec.duration);
    this.companion.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);

    this.effects.push({
      kind: 'jolt_ring',
      x: wx,
      y: wy,
      maxRadius: 1.45,
      life: 0.45,
      maxLife: 0.45,
    });
    this._spawnFloatingText(wx, wy - 0.68, 'K-9 DEPLOYED!', '#7ee8ff', true);
    this.hud.log(
      'Wizbang blows his brass Attack Whistle — K-9 bounds into battle: “Right away, Master Wizbang!”',
      'system'
    );
    this._playCutsceneOnce('k9_first_deploy');
  }

  castMountK9() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (this.player.k9MountCooldown > 0) return;

    const spec = this.player.hero.abilities.mountK9;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    this.player.mp -= spec.cost;
    this.player.k9MountCooldown = spec.cooldown;
    this.player.mountedTimer = spec.duration;
    this.player.grappleTimer = 0;
    // Merge stand-alone K-9 cleanly underneath Wizbang as his mount
    this.companion = null;

    this.effects.push({
      kind: 'jolt_ring',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 1.55,
      life: 0.46,
      maxLife: 0.46,
    });
    this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'RIDE & FIRE!', '#ffd778', true);
    this.hud.log(
      'Wizbang mounts K-9 at full gallop (+48% Speed, +20% Fire Rate, Deflect Attack active)!',
      'system'
    );
    this._playCutsceneOnce('k9_first_mount');
  }

  castDoubleTap() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (!this._checkSpellUnlocked('doubleTap')) return;
    if (this.player.doubleTapCooldown > 0) return;

    const spec = this.player.hero.abilities.doubleTap;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    this.player.mp -= spec.cost;
    this.player.doubleTapCooldown = spec.cooldown;
    const angle = this._getWizbangAimAngle(spec.range);
    this.player.facingAngle = angle;
    this.player.castFlash = 0.24;

    const spread = [-0.075, 0, 0.075];
    for (const off of spread) {
      const roll = this.player.rollDamage();
      const boostedCrit = roll.crit || Math.random() < 0.25;
      const dmg = boostedCrit && !roll.crit ? Math.round(roll.amount * 1.45) : roll.amount;
      this._spawnGunshotRound(angle + off, {
        damage: dmg,
        crit: boostedCrit,
        speed: 17.5,
        staggerDuration: 0.3,
        life: 0.54,
      });
    }

    this.camera.triggerShake(4.2, 0.12);
    this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'DOUBLE TAP!', '#ffcf6e', true);
    this.hud.log('Wizbang fans the Repeating Shot Revolver — 3-round burst!', 'combat');
  }

  castBrandingShot() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (!this._checkSpellUnlocked('brandingShot')) return;
    if (this.player.brandingShotCooldown > 0) return;

    const spec = this.player.hero.abilities.brandingShot;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    this.beginTacticalTargetCast({
      abilityId: 'brandingShot',
      title: 'Branding Shot',
      subtitle: 'Left-Click a Construct or Nest to blast & Brand (+25% dmg taken for 5s) · Right-Click / Esc to Cancel',
      range: spec.range || 6.4,
      color: 'rgba(255, 168, 66, 0.96)',
      onConfirm: (target) => this._executeBrandingShot(target),
    });
  }

  _executeBrandingShot(target) {
    if (!target || target.dead) return;
    const spec = this.player.hero.abilities.brandingShot;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.brandingShotCooldown = spec.cooldown;
    const angle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    this.player.facingAngle = angle;
    this.player.castFlash = 0.28;

    this._spawnGunshotRound(angle, {
      damage: Math.round(this.player.maxDamage * 1.48),
      crit: true,
      speed: 15.8,
      coreColor: '#fffbe0',
      glowColor: '#ff7a1c',
      trailColor: 'rgba(255, 134, 34, 0.85)',
      brandingBlast: true,
      splashRadius: spec.splashRadius,
      lockTarget: target,
      life: 0.72,
    });

    this.camera.triggerShake(4.8, 0.14);
    this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'BRANDING SHOT!', '#ffae42', true);
    this.hud.log(`Wizbang locks onto ${target.name} and fires a radiant copper-gold Branding Shot!`, 'combat');
  }

  castFieldRepair() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (!this._checkSpellUnlocked('fieldRepair')) return;
    if (this.player.fieldRepairCooldown > 0) return;

    const spec = this.player.hero.abilities.fieldRepair;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    this.player.mp -= spec.cost;
    this.player.fieldRepairCooldown = spec.cooldown;
    this.player.castFlash = 0.24;

    const healed = this.player.heal(Math.round(this.player.maxHp * spec.healPct));
    if (this.companion && !this.companion.dead) {
      this.companion.heal(this.companion.maxHp);
      this.companion.life = Math.min(this.companion.maxLife, this.companion.life + 8.0);
    }

    this.effects.push({
      kind: 'jolt_ring',
      x: this.player.x,
      y: this.player.y,
      maxRadius: spec.radius,
      life: 0.56,
      maxLife: 0.56,
    });
    this.camera.triggerShake(5.0, 0.14);

    let hits = 0;
    for (const enemy of this._getCombatTargets()) {
      if (enemy.dead) continue;
      const dx = enemy.x - this.player.x;
      const dy = enemy.y - this.player.y;
      if (Math.hypot(dx, dy) <= spec.radius) {
        const mult = enemy.isBranded ? 1.45 : 1.15;
        const dmg = Math.round(this.player.maxDamage * mult);
        this._damageEnemy(enemy, dmg, true, 'force');
        enemy.knockback(dx || Math.cos(this.player.facingAngle), dy || Math.sin(this.player.facingAngle), 1.5, this.map);
        enemy.applyStagger(0.45);
        hits++;
      }
    }

    if (healed > 0) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.65, `+${healed} HP`, '#7cf2b8', true);
    }
    this._spawnFloatingText(this.player.x, this.player.y - 0.96, 'ARCANE JOLT!', '#84e4ff', true);
    this.hud.log(
      `K-9 triggers Repair & Arcane Jolt${healed > 0 ? ` (+${healed} HP)` : ''}${hits > 0 ? ` — jolted ${hits} construct${hits === 1 ? '' : 's'}!` : '!'}`,
      'system'
    );
  }

  castConjureBarrage() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (!this._checkSpellUnlocked('conjureBarrage')) return;
    if (this.player.barrageCooldown > 0) return;

    const spec = this.player.hero.abilities.conjureBarrage;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    this.player.mp -= spec.cost;
    this.player.barrageCooldown = spec.cooldown;
    const baseAngle = this._getWizbangAimAngle(spec.range);
    this.player.facingAngle = baseAngle;
    this.player.castFlash = 0.32;

    const pellets = spec.pellets || 7;
    const coneRad = 1.08; // ~62-degree scattergun volley
    for (let i = 0; i < pellets; i++) {
      const frac = pellets > 1 ? i / (pellets - 1) - 0.5 : 0;
      const a = baseAngle + frac * coneRad;
      const roll = this.player.rollDamage();
      this._spawnGunshotRound(a, {
        damage: Math.round(roll.amount * 0.98),
        crit: roll.crit,
        speed: 16.0 + (i % 2) * 1.4,
        staggerDuration: 0.25,
        life: 0.44,
        noMuzzleFlash: true,
      });
    }

    const bx = this.player.x + Math.cos(baseAngle) * 0.45;
    const by = this.player.y + Math.sin(baseAngle) * 0.45;
    this.effects.push({
      kind: 'muzzle_flash',
      x: bx,
      y: by,
      angle: baseAngle,
      scale: 1.45,
      life: 0.22,
      maxLife: 0.22,
    });
    // Animated orange-gold bullet volley fans across the scattergun cone
    for (const spreadOff of [-0.26, 0, 0.26]) {
      this.effects.push({
        kind: 'bullet_volley',
        x: bx,
        y: by,
        angle: baseAngle + spreadOff,
        length: 4.8,
        life: 0.38,
        maxLife: 0.38,
      });
    }

    this.camera.triggerShake(6.5, 0.18);
    this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'CONJURE BARRAGE!', '#ffb84d', true);
    this.hud.log('Conjure Barrage! Wizbang unleashes a thunderous 7-slug scattergun cone!', 'combat');
  }

  castDefendWhistle() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (!this._checkSpellUnlocked('defendWhistle')) return;
    if (this.player.getCooldown('defendWhistleCooldown') > 0) return;

    const spec = this.player.hero.abilities.defendWhistle;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    const dur = spec.duration || 5.5;
    this.player.mp -= spec.cost;
    this.player.setCooldown('defendWhistleCooldown', spec.cooldown);
    this.player.aegisTimer = dur;
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.24;

    this.effects.push({
      kind: 'jolt_ring',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 2.1,
      life: 0.48,
      maxLife: 0.48,
    });

    let k9Guarded = false;
    if (this.companion && !this.companion.dead) {
      this.companion.recallToPlayer(this.player, this.map, dur);
      k9Guarded = true;
      this.effects.push({
        kind: 'jolt_ring',
        x: this.companion.x,
        y: this.companion.y,
        maxRadius: 1.4,
        life: 0.42,
        maxLife: 0.42,
      });
      this._spawnFloatingText(this.companion.x, this.companion.y - 0.74, '“Right beside you, sir!”', '#8ceeff', false);
    }

    // Brief defensive shock-pulse + taunt nearby constructs onto K-9 / Wizbang's shield
    const tauntR = spec.tauntRadius || 3.6;
    for (const foe of this.enemies) {
      if (foe.dead) continue;
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= tauntR) {
        foe.alerted = true;
        if (dist <= 1.75) {
          foe.knockback(dx || Math.cos(this.player.facingAngle), dy || Math.sin(this.player.facingAngle), 0.9, this.map);
          foe.applyStagger(0.35);
        }
      }
    }

    this.camera.triggerShake(3.8, 0.12);
    this._spawnFloatingText(this.player.x, this.player.y - 0.76, 'AEGIS PROTOCOL!', '#7ee8ff', true);
    this.hud.log(
      k9Guarded
        ? `Defend Whistle! Wizbang raises his +1 Shield Aegis (-45% dmg, ${dur}s) and K-9 snaps to his side in defensive formation!`
        : `Defend Whistle! Wizbang snaps up his infused +1 Shield Aegis (-45% dmg taken & deflects melee for ${dur}s)!`,
      'combat'
    );
  }

  castRailShot() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (!this._checkSpellUnlocked('railShot')) return;
    if (this.player.getCooldown('railShotCooldown') > 0) return;

    const spec = this.player.hero.abilities.railShot;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'railShot',
      title: 'Piercing Rail-Shot',
      subtitle: 'Left-Click to fire a hyper-velocity piercing Revolver line (7.5 tiles) · Right-Click / Esc to Cancel',
      range: spec.range || 7.5,
      radius: spec.width || 0.65,
      color: 'rgba(255, 168, 66, 0.96)',
      fillColor: 'rgba(255, 124, 28, 0.24)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeRailShotAt(wx, wy),
    });
  }

  _executeRailShotAt(wx, wy) {
    const spec = this.player.hero.abilities.railShot;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('railShotCooldown', spec.cooldown);

    const maxRange = spec.range || 7.5;
    const angle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.facingAngle = angle;
    this.player.castFlash = 0.28;

    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const startX = this.player.x + dx * 0.42;
    const startY = this.player.y + dy * 0.42;

    // Trace piercing beam until wall/closed door or maxRange
    let beamLen = maxRange;
    const step = 0.14;
    for (let d = 0.3; d <= maxRange; d += step) {
      const tx = Math.floor(this.player.x + dx * d);
      const ty = Math.floor(this.player.y + dy * d);
      if (!this.map.inBounds(tx, ty) || blocksSightTile(this.map.getTile(tx, ty))) {
        beamLen = d;
        break;
      }
    }
    const endX = this.player.x + dx * beamLen;
    const endY = this.player.y + dy * beamLen;

    // Pierce every construct & Brood Nest along the ray!
    const halfWidth = (spec.width || 0.65) + 0.12;
    let hits = 0;
    const hitTargets = [];
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const rx = foe.x - this.player.x;
      const ry = foe.y - this.player.y;
      const proj = rx * dx + ry * dy;
      if (proj < 0.15 || proj > beamLen + (foe.radius || 0.25)) continue;
      const perp = Math.abs(rx * -dy + ry * dx);
      if (perp <= halfWidth + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const baseAmt = roll.crit ? roll.amount : Math.round(roll.amount * 1.6);
        const brandMult = foe.isBranded ? 1.35 : 1.0;
        const dmg = Math.round((baseAmt * 1.18 + this.player.level * 2.2) * brandMult);
        this._damageEnemy(foe, dmg, true, 'fire');
        if (!foe.dead) {
          if (foe.applyStagger) foe.applyStagger(0.45);
          if (foe.knockback) foe.knockback(dx, dy, 0.9, this.map);
        }
        this.effects.push({
          kind: 'impact',
          x: foe.x,
          y: foe.y,
          color: '#ffb448',
          smoky: false,
          life: 0.24,
          maxLife: 0.24,
        });
        hitTargets.push(foe);
        hits += 1;
      }
    }

    if (this.player.hasElementalInfusor && hitTargets.length > 0) {
      this._triggerElectricArc(hitTargets[0], Math.round(this.player.maxDamage * 0.9), new Set(hitTargets));
    }

    this.effects.push({
      kind: 'muzzle_flash',
      x: startX,
      y: startY,
      angle,
      scale: 1.5,
      life: 0.22,
      maxLife: 0.22,
    });
    this.effects.push({
      kind: 'rail_shot',
      fromX: startX,
      fromY: startY,
      x: endX,
      y: endY,
      angle,
      life: 0.36,
      maxLife: 0.36,
    });

    this.camera.triggerShake(6.2, 0.16);
    this._spawnFloatingText(this.player.x, this.player.y - 0.76, 'RAIL-SHOT!', '#ffb84d', true);
    this.hud.log(
      hits > 0
        ? `Flash of Genius: Piercing Rail-Shot punches cleanly through ${hits} target(s) with a guaranteed Crit!`
        : 'Flash of Genius: Piercing Rail-Shot streaks across the chamber!',
      'combat'
    );
  }

  castSunforgerHurl() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (!this._checkSpellUnlocked('sunforgerHurl')) return;
    if (this.player.getCooldown('sunforgerCooldown') > 0) return;

    const spec = this.player.hero.abilities.sunforgerHurl;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'sunforgerHurl',
      title: 'Sunforger Hurl',
      subtitle: 'Left-Click to hurl Sunforger for a 2.75-tile fiery detonation · Right-Click / Esc to Cancel',
      range: spec.range || 6.0,
      radius: spec.radius || 2.75,
      color: 'rgba(255, 146, 52, 0.96)',
      fillColor: 'rgba(232, 92, 24, 0.24)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeSunforgerAt(wx, wy),
    });
  }

  _executeSunforgerAt(wx, wy) {
    const spec = this.player.hero.abilities.sunforgerHurl;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('sunforgerCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.28;

    const dist = Math.hypot(wx - this.player.x, wy - this.player.y);
    const flightDur = Math.max(0.18, Math.min(0.32, dist * 0.052));
    this.effects.push({
      kind: 'sunforger_hammer',
      phase: 'outbound',
      fromX: this.player.x,
      fromY: this.player.y,
      targetX: wx,
      targetY: wy,
      x: this.player.x,
      y: this.player.y,
      blastRadius: spec.radius || 2.75,
      spin: 0,
      life: flightDur,
      maxLife: flightDur,
    });

    this._spawnFloatingText(this.player.x, this.player.y - 0.74, 'SUNFORGER!', '#ff9d3b', true);
    this.hud.log('Wizbang hurls his attuned warhammer Sunforger spinning through the air!', 'combat');
  }

  _detonateSunforger(x, y, radius = 2.75) {
    this.effects.push({
      kind: 'brand_blast',
      x,
      y,
      maxRadius: radius,
      life: 0.52,
      maxLife: 0.52,
    });
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.25;
      const spd = 1.2 + Math.random() * 2.2;
      this.effects.push({
        kind: 'fire_ember',
        x: x + Math.cos(ang) * 0.3,
        y: y + Math.sin(ang) * 0.3,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.6,
        life: 0.42 + Math.random() * 0.3,
        maxLife: 0.72,
      });
    }

    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const dx = foe.x - x;
      const dy = foe.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const brandMult = foe.isBranded ? 1.25 : 1.0;
        const dmg = Math.round((roll.amount * 1.75 + this.player.level * 2.6) * brandMult);
        this._damageEnemy(foe, dmg, true, 'fire');
        if (!foe.dead) {
          if (foe.applyBurn) foe.applyBurn(4.0, Math.max(6, Math.round(5 + this.player.level * 1.5)));
          if (foe.applyStagger) foe.applyStagger(0.65);
          if (foe.knockback) foe.knockback(dx || 0.1, dy || 0.1, 1.35, this.map);
        }
        hits += 1;
      }
    }

    this.camera.triggerShake(8.0, 0.22);
    this._spawnFloatingText(x, y - 0.68, 'SUNFORGER BLAST!', '#ffae42', true);
    this.hud.log(
      hits > 0
        ? `Sunforger detonates in a roaring fiery blast — scorching ${hits} construct(s) before snapping back to Wizbang!`
        : 'Sunforger detonates in a fiery shockwave and snaps cleanly back to Wizbang’s belt!',
      'combat'
    );
  }

  castElementalInfusor() {
    if (this.player.isIncapacitated || this.player.heroId !== 'wizbang') return;
    if (!this._checkSpellUnlocked('elementalInfusor')) return;
    if (this.player.getCooldown('infusorCooldown') > 0) return;

    const spec = this.player.hero.abilities.elementalInfusor;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough power for ${spec.name}.`, 'danger');
      return;
    }

    const dur = spec.duration || 8.5;
    this.player.mp -= spec.cost;
    this.player.setCooldown('infusorCooldown', spec.cooldown);
    this.player.infusorTimer = dur;
    this.player.castFlash = 0.28;

    this.effects.push({
      kind: 'jolt_ring',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 2.2,
      life: 0.48,
      maxLife: 0.48,
    });
    if (this.companion && !this.companion.dead) {
      this.effects.push({
        kind: 'electric_arc',
        fromX: this.player.x,
        fromY: this.player.y,
        x: this.companion.x,
        y: this.companion.y,
        life: 0.34,
        maxLife: 0.34,
      });
    }

    this.camera.triggerShake(4.2, 0.12);
    this._spawnFloatingText(this.player.x, this.player.y - 0.78, 'ELEMENTAL INFUSOR!', '#78dcff', true);
    this.hud.log(
      `Elemental Infusor Overdrive (${dur}s): Revolver fires +35% faster and every shot (plus K-9’s bites) chains crackling blue Arc Lightning!`,
      'combat'
    );
  }

  _triggerElectricArc(originTarget, baseDamage, alreadyHit = new Set()) {
    if (!originTarget || !this.player || !this.player.hasElementalInfusor) return;
    const spec = (this.player.hero.abilities && this.player.hero.abilities.elementalInfusor) || {};
    const chainRange = spec.chainRange || 3.1;
    const maxChains = spec.maxChains || 2;
    alreadyHit.add(originTarget);

    let prev = originTarget;
    for (let step = 0; step < maxChains; step++) {
      let best = null;
      let bestD = Infinity;
      for (const foe of this._getCombatTargets()) {
        if (foe.dead || alreadyHit.has(foe)) continue;
        const d = Math.hypot(foe.x - prev.x, foe.y - prev.y);
        if (d <= chainRange && d < bestD) {
          bestD = d;
          best = foe;
        }
      }
      if (!best) break;
      alreadyHit.add(best);
      const chainDmg = Math.max(5, Math.round(baseDamage * (step === 0 ? 0.58 : 0.44)));
      this._damageEnemy(best, chainDmg, false, 'thunder');
      if (!best.dead && best.applyStagger) {
        best.applyStagger(0.22);
      }
      this.effects.push({
        kind: 'electric_arc',
        fromX: prev.x,
        fromY: prev.y,
        x: best.x,
        y: best.y,
        life: 0.34,
        maxLife: 0.34,
      });
      prev = best;
    }
  }

  _relocateOutOfObstacle() {
    if (!this.player || !this.map) return;
    if (!this.player._collidesNormal(this.player.x, this.player.y, this.map)) return;

    const baseX = this.player.x;
    const baseY = this.player.y;
    const rings = [0.35, 0.55, 0.8, 1.05, 1.35, 1.65, 2.0, 2.4];
    const angleSteps = 16;
    for (const r of rings) {
      for (let i = 0; i < angleSteps; i++) {
        const a = (i / angleSteps) * Math.PI * 2;
        const cx = baseX + Math.cos(a) * r;
        const cy = baseY + Math.sin(a) * r;
        if (!this.player._collidesNormal(cx, cy, this.map)) {
          this.player.x = cx;
          this.player.y = cy;
          this._refreshVisibility(true);
          return;
        }
      }
    }
  }

  _revertWildShape(label = 'REVERTED') {
    if (!this.player || !this.player.isWildShaped) return;
    const needsRelocate = this.player.isTinyWildShaped || this.player.isAirElemental;
    this.player.wildShapeForm = null;
    this.player.wildShapeTimer = 0;
    this.player.wildShapeMaxDuration = 0;
    this.player.wildShapeAuraTimer = 0;
    this.player.wildShapeHp = 0;
    this.player.wildShapeMaxHp = 0;
    if (needsRelocate) {
      this._relocateOutOfObstacle();
    }
    this.effects.push({
      kind: 'disengage_smoke',
      x: this.player.x,
      y: this.player.y,
      angle: this.player.facingAngle + Math.PI,
      scale: 1.5,
      life: 0.34,
      maxLife: 0.34,
    });
    this._spawnFloatingText(this.player.x, this.player.y - 0.7, label, '#c8f0c0', false);
    this.hud.log(`${this.player.hero.name} reverts back to her natural Firbolg form.`, 'system');
  }

  castTinyWildShape(beastKind = 'spider') {
    if (!this.player || this.player.isIncapacitated) return;
    if (!this.player.hero.canCrackBypass) return;
    const form = beastKind === 'rat' ? 'rat' : 'spider';

    // Clicking the same active Tiny Beast reverts cleanly for free
    if (this.player.wildShapeForm === form) {
      this._revertWildShape('REVERTED');
      return;
    }

    const wsCost = 1;
    if (this.player.maxWildShapes > 0 && this.player.wildShapes < wsCost) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.7, 'NO WILD SHAPES!', '#eb6660', true);
      this.hud.log(
        'Out of Wild Shape charges! Take a Short Rest (R) with a Travel Ration to recharge.',
        'danger'
      );
      return;
    }

    if (this.player.maxWildShapes > 0) {
      this.player.wildShapes = Math.max(0, this.player.wildShapes - wsCost);
    }
    const formHp = 7 + this.player.level;
    this.player.wildShapeForm = form;
    this.player.wildShapeTimer = 0;
    this.player.wildShapeMaxDuration = 0;
    this.player.wildShapeAuraTimer = 0;
    this.player.wildShapeHp = formHp;
    this.player.wildShapeMaxHp = formHp;
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.2;

    this.effects.push({
      kind: 'disengage_smoke',
      x: this.player.x,
      y: this.player.y,
      angle: this.player.facingAngle + Math.PI,
      scale: 1.25,
      life: 0.3,
      maxLife: 0.3,
    });
    const label = form === 'rat' ? 'Tiny Rat' : 'Tiny Spider';
    this._spawnFloatingText(this.player.x, this.player.y - 0.68, `${label.toUpperCase()}!`, '#9bf5a8', true);
    this.hud.log(
      `Wild Shape (-1 WS · ${this.player.wildShapes}/${this.player.maxWildShapes} left): ${this.player.hero.name} shrinks into a nimble ${label} (${formHp} Form HP, +44% speed, 68% evasion — scuttle under furniture & walk through highlighted Wall Cracks; press T to revert).`,
      'combat'
    );
  }

  toggleTinyWildShape() {
    if (!this.player || this.player.isIncapacitated) return;
    if (this.player.isTinyWildShaped) {
      this._revertWildShape('REVERTED');
      return;
    }
    if (this.player.hero.canCrackBypass) {
      this.castTinyWildShape('spider');
    }
  }

  castWildShapeConstrictor() {
    if (this.player.isIncapacitated) return;
    if (!this._checkSpellUnlocked('wildShapeConstrictor')) return;

    // 5e Bonus-action revert if already in Constrictor Snake form
    if (this.player.isConstrictorSnake) {
      this._revertWildShape('REVERTED');
      return;
    }
    if (this.player.getCooldown('wildShapeConstrictorCooldown') > 0) return;

    const spec = this.player.hero.abilities.wildShapeConstrictor;
    const wsCost = spec.wsCost ?? 1;
    if (this.player.maxWildShapes > 0 && this.player.wildShapes < wsCost) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.7, 'NO WILD SHAPES!', '#eb6660', true);
      this.hud.log(
        'Out of Wild Shape charges! Take a Short Rest (R) with a Travel Ration to recharge.',
        'danger'
      );
      return;
    }
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to Wild Shape into Giant Constrictor Snake.', 'danger');
      return;
    }

    const needsRelocate = this.player.isTinyWildShaped || this.player.isAirElemental;
    this.player.mp -= spec.cost;
    if (this.player.maxWildShapes > 0) {
      this.player.wildShapes = Math.max(0, this.player.wildShapes - wsCost);
    }
    this.player.setCooldown('wildShapeConstrictorCooldown', spec.cooldown);
    this.player.wildShapeForm = 'constrictor_snake';
    this.player.wildShapeTimer = spec.duration;
    this.player.wildShapeMaxDuration = spec.duration;
    this.player.wildShapeAuraTimer = 0;
    this.player.wildShapeHp = 0;
    this.player.wildShapeMaxHp = 0;
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.24;
    if (needsRelocate) this._relocateOutOfObstacle();

    this.effects.push({
      kind: 'nova',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 1.85,
      strokeColor: 'rgba(130, 232, 114, 0.92)',
      fillColor: 'rgba(54, 132, 58, 0.22)',
      life: 0.42,
      maxLife: 0.42,
    });
    this.camera.triggerShake(4.2, 0.12);
    this._spawnFloatingText(this.player.x, this.player.y - 0.76, 'GIANT CONSTRICTOR!', '#9af28c', true);
    this.hud.log(
      `Wild Shape (-${wsCost} WS · ${this.player.wildShapes}/${this.player.maxWildShapes} left): Solana coils into a Huge Giant Constrictor Snake (${spec.duration}s) — venomous Bite & Constrict strikes!`,
      'combat'
    );
  }

  castWildShapeFire() {
    if (this.player.isIncapacitated) return;
    if (!this._checkSpellUnlocked('wildShapeFire')) return;

    // 5e Bonus-action revert if already in Fire Elemental form
    if (this.player.isFireElemental) {
      this._revertWildShape('REVERTED');
      return;
    }
    if (this.player.getCooldown('wildShapeFireCooldown') > 0) return;

    const spec = this.player.hero.abilities.wildShapeFire;
    const wsCost = spec.wsCost ?? 2;
    if (this.player.maxWildShapes > 0 && this.player.wildShapes < wsCost) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.72, `NEED ${wsCost} WILD SHAPES!`, '#eb6660', true);
      this.hud.log(
        `Elemental Wild Shape requires ${wsCost} Wild Shape charges at once (${this.player.wildShapes}/${this.player.maxWildShapes} left). Use Giant Constrictor Snake (1 WS) or Short Rest (R) to recharge.`,
        'danger'
      );
      return;
    }
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to channel Fire Elemental Wild Shape.', 'danger');
      return;
    }

    const needsRelocate = this.player.isTinyWildShaped || this.player.isAirElemental;
    this.player.mp -= spec.cost;
    if (this.player.maxWildShapes > 0) {
      this.player.wildShapes = Math.max(0, this.player.wildShapes - wsCost);
    }
    this.player.setCooldown('wildShapeFireCooldown', spec.cooldown);
    this.player.wildShapeForm = 'fire_elemental';
    this.player.wildShapeTimer = spec.duration;
    this.player.wildShapeMaxDuration = spec.duration;
    this.player.wildShapeAuraTimer = 0.25;
    this.player.wildShapeHp = 0;
    this.player.wildShapeMaxHp = 0;
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.24;
    if (needsRelocate) this._relocateOutOfObstacle();

    this.effects.push({
      kind: 'brand_blast',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 2.1,
      life: 0.48,
      maxLife: 0.48,
    });
    this.camera.triggerShake(5.0, 0.14);
    this._spawnFloatingText(this.player.x, this.player.y - 0.75, 'FIRE ELEMENTAL!', '#ff9b3d', true);
    this.hud.log(
      `Elemental Wild Shape (-${wsCost} WS · ${this.player.wildShapes}/${this.player.maxWildShapes} left): Solana erupts into a blazing Fire Elemental (${spec.duration}s) — fiery melee cleaves, scorching aura & +26% speed!`,
      'combat'
    );
  }

  castWildShapePicker() {
    if (!this.player || this.player.isIncapacitated || this.player.heroId !== 'solana') return;
    const wsLeft = Math.floor(this.player.wildShapes || 0);
    const mp = Math.floor(this.player.mp || 0);
    const lvl = this.player.level || 1;
    const ab = this.player.hero.abilities;

    const options = [];
    if (this.player.isWildShaped) {
      options.push({
        id: 'revert',
        kind: 'revert',
        hotkey: 'R',
        title: 'Revert to Firbolg Form',
        desc: 'Drop your current Wild Shape immediately (bonus action, no charges spent).',
        cost: 'Free',
        disabled: false,
      });
    }

    const tinyHp = 7 + lvl;
    const earthUnlocked = this.player.isAbilityUnlocked('wildShapeEarth');
    const waterUnlocked = this.player.isAbilityUnlocked('wildShapeWater');
    const airUnlocked = this.player.isAbilityUnlocked('wildShapeAir');
    options.push(
      {
        id: 'spider',
        tone: 'nature',
        hotkey: '1',
        title: 'Tiny Spider',
        tag: 'Stealth & Crack Crawler',
        cost: '1 WS · 0 MP',
        spriteKey: 'spider',
        iconPath: './assets/sprites/Spider-Token.png',
        desc: `${tinyHp} Form HP, +44% speed, 68% evasion, 1–3 dmg nibble. Scuttles under furniture & through Wall Cracks until broken or reverted.`,
        disabled: wsLeft < 1 && !this.player.isTinySpider,
      },
      {
        id: 'rat',
        tone: 'nature',
        hotkey: '2',
        title: 'Tiny Rat',
        tag: 'Stealth & Crack Crawler',
        cost: '1 WS · 0 MP',
        spriteKey: 'rat',
        iconPath: './assets/sprites/Rat-Token.png',
        desc: `${tinyHp} Form HP, +44% speed, 68% evasion, 1–3 dmg nibble. Scuttles under furniture & through Wall Cracks until broken or reverted.`,
        disabled: wsLeft < 1 && !this.player.isTinyRat,
      },
      {
        id: 'constrictor_snake',
        tone: 'nature',
        hotkey: '3',
        title: 'Giant Constrictor Snake',
        tag: 'CR 2 Beast · 50s',
        cost: `1 WS · ${ab.wildShapeConstrictor.cost} MP`,
        spriteKey: 'constrictor_snake',
        iconPath: './assets/sprites/Giant_Constrictor_Snake-Token.png',
        desc: 'Slithering venomous mouth-bite (1.32x dmg + 0.55s stagger), +14% speed, 24% damage reduction & Grapple immunity.',
        disabled: (wsLeft < 1 || mp < ab.wildShapeConstrictor.cost) && !this.player.isConstrictorSnake,
      },
      {
        id: 'fire_elemental',
        tone: 'nature',
        hotkey: '4',
        title: 'Fire Elemental',
        tag: 'Elemental Wild Shape · 55s',
        cost: `2 WS · ${ab.wildShapeFire.cost} MP`,
        spriteKey: 'fire_elemental',
        iconPath: './assets/sprites/Fire_Elemental-Token.png',
        desc: 'Blazing melee cleaves (1.38x dmg + Burn DoT), passive Scorching Aura, +26% speed & 30% damage reduction.',
        disabled: (wsLeft < 2 || mp < ab.wildShapeFire.cost) && !this.player.isFireElemental,
      },
      {
        id: 'earth_elemental',
        tone: 'nature',
        hotkey: '5',
        title: 'Earth Elemental',
        tag: !earthUnlocked ? 'Unlocks at Level 4' : 'Elemental Wild Shape · 52s',
        cost: !earthUnlocked ? 'Locked (Lvl 4)' : `2 WS · ${ab.wildShapeEarth.cost} MP`,
        spriteKey: 'earth_elemental',
        iconPath: './assets/sprites/Earth_Elemental-Token.png',
        desc: 'Immediate Seismic Stomp shockwave, crushing Stone Slams (1.55x dmg, +50% vs Brood Nests) & 50% damage reduction.',
        disabled:
          !earthUnlocked ||
          ((wsLeft < 2 || mp < ab.wildShapeEarth.cost) && !this.player.isEarthElemental),
      },
      {
        id: 'water_elemental',
        tone: 'nature',
        hotkey: '6',
        title: 'Water Elemental',
        tag: !waterUnlocked ? 'Unlocks at Level 6' : 'Elemental Wild Shape · 54s',
        cost: !waterUnlocked ? 'Locked (Lvl 6)' : `2 WS · ${ab.wildShapeWater.cost} MP`,
        spriteKey: 'water_elemental',
        iconPath: './assets/sprites/Water_Elemental-Token.png',
        desc: 'Immediate Whelm tidal splash (chills & slows -45%), sweeping hydro-cleaves (1.40x dmg + Chill), +18% speed & 38% DR.',
        disabled:
          !waterUnlocked ||
          ((wsLeft < 2 || mp < ab.wildShapeWater.cost) && !this.player.isWaterElemental),
      },
      {
        id: 'air_elemental',
        tone: 'nature',
        hotkey: '7',
        title: 'Air Elemental',
        tag: !airUnlocked ? 'Unlocks at Level 7' : 'Elemental Wild Shape · 50s',
        cost: !airUnlocked ? 'Locked (Lvl 7)' : `2 WS · ${ab.wildShapeAir.cost} MP`,
        spriteKey: 'air_elemental',
        iconPath: './assets/sprites/Air_Elemental-Token.png',
        desc: 'Immediate Whirlwind gale blast, hovers freely over furniture, +38% speed, sweeping knockback gales (1.32x dmg) & 28% DR.',
        disabled:
          !airUnlocked ||
          ((wsLeft < 2 || mp < ab.wildShapeAir.cost) && !this.player.isAirElemental),
      }
    );

    this.beginTacticalPicker({
      abilityId: 'wildShape',
      kicker: `TACTICAL PAUSE · WILD SHAPE (${wsLeft}/${this.player.maxWildShapes} CHARGES)`,
      title: 'Choose Wild Shape Form',
      subtitle: 'Pick a form (1–7) · Short Rest (R) recharges Wild Shapes · Right-Click / Esc to cancel.',
      options,
      onSelect: (choice) => {
        if (choice === 'revert') this._revertWildShape('REVERTED');
        else if (choice === 'spider') this.castTinyWildShape('spider');
        else if (choice === 'rat') this.castTinyWildShape('rat');
        else if (choice === 'constrictor_snake') this.castWildShapeConstrictor();
        else if (choice === 'fire_elemental') this.castWildShapeFire();
        else if (choice === 'earth_elemental') this.castWildShapeEarth();
        else if (choice === 'water_elemental') this.castWildShapeWater();
        else if (choice === 'air_elemental') this.castWildShapeAir();
      },
    });
  }

  castEntangle() {
    if (this.player.isIncapacitated) return;
    if (!this._checkSpellUnlocked('entangle')) return;
    if (this.player.getCooldown('entangleCooldown') > 0) return;

    const spec = this.player.hero.abilities.entangle;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to cast Entangle.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'entangle',
      title: 'Entangle',
      subtitle: 'Left-Click to unleash Cloakwood vines · Right-Click / Esc to Cancel',
      range: spec.range || 5.8,
      radius: spec.radius || 2.45,
      color: 'rgba(126, 232, 118, 0.94)',
      fillColor: 'rgba(54, 152, 64, 0.24)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeEntangleAt(wx, wy),
    });
  }

  _executeEntangleAt(tx, ty) {
    const spec = this.player.hero.abilities.entangle;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('entangleCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(ty - this.player.y, tx - this.player.x);
    this.player.castFlash = 0.2;

    this.groundZones.push({
      kind: 'entangle',
      x: tx,
      y: ty,
      radius: spec.radius,
      life: spec.duration,
      maxLife: spec.duration,
      slowFactor: spec.slowFactor || 0.28,
      tickTimer: 0.05,
      tickDamage: 4 + Math.floor(this.player.level * 1.4),
    });

    this.effects.push({
      kind: 'nova',
      x: tx,
      y: ty,
      maxRadius: spec.radius,
      strokeColor: 'rgba(116, 224, 108, 0.9)',
      fillColor: 'rgba(54, 148, 62, 0.22)',
      life: 0.42,
      maxLife: 0.42,
    });

    this._spawnFloatingText(tx, ty - 0.5, 'ENTANGLE!', '#84e87e', true);
    this.hud.log('Entangle! Writhing Cloakwood vines erupt from the stone, snaring nearby constructs.', 'combat');
  }

  castConjureRaptors() {
    if (this.player.isIncapacitated) return;
    if (!this._checkSpellUnlocked('conjureRaptors')) return;
    if (this.player.getCooldown('conjureRaptorsCooldown') > 0) return;

    const spec = this.player.hero.abilities.conjureRaptors;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana for Conjure Animals (Deinonychus).', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'conjureRaptors',
      title: 'Conjure Animals (Deinonychus)',
      subtitle: 'Left-Click where to summon 3 Deinonychus · Right-Click / Esc to Cancel',
      range: spec.range || 4.8,
      radius: 1.05,
      color: 'rgba(146, 236, 126, 0.94)',
      fillColor: 'rgba(72, 168, 68, 0.22)',
      requireOpenFloor: true,
      onConfirm: (wx, wy) => this._executeConjureRaptorsAt(wx, wy),
    });
  }

  _executeConjureRaptorsAt(wx, wy) {
    const spec = this.player.hero.abilities.conjureRaptors;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('conjureRaptorsCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.22;

    // Replace any lingering pack with a fresh coordinated pack of 3 Deinonychus
    this.summons = [];
    const count = spec.count || 3;
    const offsets = [
      [0, 0], [0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75],
      [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7],
    ];
    let spawned = 0;
    for (let i = 0; i < count; i++) {
      let sx = wx;
      let sy = wy;
      for (let attempt = 0; attempt < offsets.length; attempt++) {
        const [ox, oy] = offsets[(i * 2 + attempt) % offsets.length];
        const cx = wx + ox;
        const cy = wy + oy;
        if (!this.map.collidesWithSolid(cx, cy, 0.22)) {
          sx = cx;
          sy = cy;
          break;
        }
      }
      const dino = new SummonedBeast(sx, sy, this.player.level, spec.duration, i);
      dino.facingAngle = this.player.facingAngle;
      this.summons.push(dino);
      spawned += 1;

      this.effects.push({
        kind: 'impact',
        x: sx,
        y: sy,
        color: '#88e878',
        smoky: false,
        life: 0.28,
        maxLife: 0.28,
      });
    }

    this.camera.triggerShake(3.8, 0.12);
    this._spawnFloatingText(wx, wy - 0.75, `${spawned} DEINONYCHUS!`, '#9ef084', true);
    this.hud.log(
      `Conjure Animals! Solana summons a pack of ${spawned} fierce Deinonychus (${spec.duration}s)!`,
      'combat'
    );
  }

  castHiddenStep() {
    if (this.player.isIncapacitated) return;
    if (!this._checkSpellUnlocked('hiddenStep')) return;
    if (this.player.getCooldown('hiddenStepCooldown') > 0) return;

    const spec = this.player.hero.abilities.hiddenStep;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana for Hidden Step.', 'danger');
      return;
    }

    this.player.mp -= spec.cost;
    this.player.setCooldown('hiddenStepCooldown', spec.cooldown);
    this.player.hiddenStepTimer = spec.duration;
    this.player.hiddenStepCritReady = true;
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.16;

    this.effects.push({
      kind: 'nova',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 1.5,
      strokeColor: 'rgba(176, 244, 212, 0.85)',
      fillColor: 'rgba(110, 210, 175, 0.18)',
      life: 0.34,
      maxLife: 0.34,
    });
    this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'HIDDEN STEP!', '#b8f7dc', true);
    this.hud.log(
      `Hidden Step! Solana vanishes into fey mist (${spec.duration}s) — constructs lose track, and your next attack is a Primal Crit!`,
      'system'
    );
  }

  castWildMend() {
    if (this.player.isIncapacitated) return;
    if (!this._checkSpellUnlocked('wildMend')) return;
    if (this.player.getCooldown('wildMendCooldown') > 0) return;

    const spec = this.player.hero.abilities.wildMend;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana for Combat Wild Mend.', 'danger');
      return;
    }

    this.player.mp -= spec.cost;
    this.player.setCooldown('wildMendCooldown', spec.cooldown);
    this.player.castFlash = 0.2;

    const healed = this.player.heal(Math.round(this.player.maxHp * (spec.healPct || 0.36)));
    this.player.shieldTimer = Math.max(this.player.shieldTimer, 8.0);
    this.player.shieldCharges = Math.max(this.player.shieldCharges, 1);

    let extendedMsg = '';
    if (this.player.isTinyWildShaped) {
      this.player.wildShapeHp = this.player.wildShapeMaxHp;
      extendedMsg = ' & restored Tiny Form HP to full';
    } else if (this.player.isWildShaped) {
      const bonus = spec.extendSec || 16.0;
      this.player.wildShapeTimer = Math.min(70, this.player.wildShapeTimer + bonus);
      this.player.wildShapeMaxDuration = Math.max(this.player.wildShapeMaxDuration, this.player.wildShapeTimer);
      extendedMsg = ` & extended Wild Shape (+${bonus}s)`;
    }

    let healedDinos = 0;
    for (const s of this.summons) {
      if (!s.dead) {
        s.heal(Math.round(s.maxHp * 0.45));
        healedDinos += 1;
      }
    }

    this.effects.push({
      kind: 'rest_glow',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 2.1,
      life: 0.55,
      maxLife: 0.55,
    });
    this._spawnFloatingText(
      this.player.x,
      this.player.y - 0.72,
      healed > 0 ? `+${healed} HP · WARD!` : 'BARRIER WARD!',
      '#8ef0a8',
      true
    );
    const dinoNote = healedDinos > 0 ? ` + healed ${healedDinos} Deinonychus` : '';
    this.hud.log(
      `Combat Wild Mend! Restored ${healed} HP, raised a 1-hit Barrier Tattoo ward${extendedMsg}${dinoNote}.`,
      'loot'
    );
  }

  castWildShapeEarth() {
    if (this.player.isIncapacitated) return;
    if (!this._checkSpellUnlocked('wildShapeEarth')) return;

    // 5e Bonus-action revert if already in Earth Elemental form
    if (this.player.isEarthElemental) {
      this._revertWildShape('REVERTED');
      return;
    }
    if (this.player.getCooldown('wildShapeEarthCooldown') > 0) return;

    const spec = this.player.hero.abilities.wildShapeEarth;
    const wsCost = spec.wsCost ?? 2;
    if (this.player.maxWildShapes > 0 && this.player.wildShapes < wsCost) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.72, `NEED ${wsCost} WILD SHAPES!`, '#eb6660', true);
      this.hud.log(
        `Elemental Wild Shape requires ${wsCost} Wild Shape charges at once (${this.player.wildShapes}/${this.player.maxWildShapes} left). Use Giant Constrictor Snake (1 WS) or Short Rest (R) to recharge.`,
        'danger'
      );
      return;
    }
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana for Earth Elemental Wild Shape.', 'danger');
      return;
    }

    const needsRelocate = this.player.isTinyWildShaped || this.player.isAirElemental;
    this.player.mp -= spec.cost;
    if (this.player.maxWildShapes > 0) {
      this.player.wildShapes = Math.max(0, this.player.wildShapes - wsCost);
    }
    this.player.setCooldown('wildShapeEarthCooldown', spec.cooldown);
    this.player.wildShapeForm = 'earth_elemental';
    this.player.wildShapeTimer = spec.duration;
    this.player.wildShapeMaxDuration = spec.duration;
    this.player.wildShapeHp = 0;
    this.player.wildShapeMaxHp = 0;
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.25;
    if (needsRelocate) this._relocateOutOfObstacle();

    // Immediate Seismic Stomp shockwave around Solana
    const stompRadius = spec.stompRadius || 2.75;
    this.effects.push({
      kind: 'nova',
      x: this.player.x,
      y: this.player.y,
      maxRadius: stompRadius,
      strokeColor: 'rgba(228, 178, 98, 0.94)',
      fillColor: 'rgba(154, 108, 54, 0.26)',
      life: 0.48,
      maxLife: 0.48,
    });

    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= stompRadius + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const isNest = foe.kind && foe.kind.startsWith('nest');
        const dmg = Math.round(roll.amount * (isNest ? 1.85 : 1.3));
        this._damageEnemy(foe, dmg, roll.crit, 'earth');
        if (!foe.dead && foe.knockback) {
          foe.knockback(dx, dy, 1.0, this.map);
          foe.applyStagger(1.1);
        }
        hits += 1;
      }
    }

    this.camera.triggerShake(7.0, 0.2);
    this._spawnFloatingText(this.player.x, this.player.y - 0.78, 'EARTH ELEMENTAL!', '#e6b86a', true);
    this.hud.log(
      `Elemental Wild Shape (-${wsCost} WS · ${this.player.wildShapes}/${this.player.maxWildShapes} left): Solana becomes a towering Earth Elemental (${spec.duration}s, 50% DR) — Seismic Stomp rocks ${hits} target(s)!`,
      'combat'
    );
  }

  castWildShapeWater() {
    if (this.player.isIncapacitated) return;
    if (!this._checkSpellUnlocked('wildShapeWater')) return;

    if (this.player.isWaterElemental) {
      this._revertWildShape('REVERTED');
      return;
    }
    if (this.player.getCooldown('wildShapeWaterCooldown') > 0) return;

    const spec = this.player.hero.abilities.wildShapeWater;
    const wsCost = spec.wsCost ?? 2;
    if (this.player.maxWildShapes > 0 && this.player.wildShapes < wsCost) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.72, `NEED ${wsCost} WILD SHAPES!`, '#eb6660', true);
      this.hud.log(
        `Elemental Wild Shape requires ${wsCost} Wild Shape charges at once (${this.player.wildShapes}/${this.player.maxWildShapes} left). Short Rest (R) to recharge.`,
        'danger'
      );
      return;
    }
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana for Water Elemental Wild Shape.', 'danger');
      return;
    }

    const needsRelocate = this.player.isTinyWildShaped || this.player.isAirElemental;
    this.player.mp -= spec.cost;
    if (this.player.maxWildShapes > 0) {
      this.player.wildShapes = Math.max(0, this.player.wildShapes - wsCost);
    }
    this.player.setCooldown('wildShapeWaterCooldown', spec.cooldown);
    this.player.wildShapeForm = 'water_elemental';
    this.player.wildShapeTimer = spec.duration;
    this.player.wildShapeMaxDuration = spec.duration;
    this.player.wildShapeAuraTimer = 0;
    this.player.wildShapeHp = 0;
    this.player.wildShapeMaxHp = 0;
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.25;
    if (needsRelocate) this._relocateOutOfObstacle();

    // Immediate Whelm tidal surge — damages, chills & slows nearby constructs
    const whelmRadius = spec.whelmRadius || 2.5;
    this.effects.push({
      kind: 'nova',
      x: this.player.x,
      y: this.player.y,
      maxRadius: whelmRadius,
      strokeColor: 'rgba(84, 214, 248, 0.94)',
      fillColor: 'rgba(30, 128, 176, 0.26)',
      life: 0.48,
      maxLife: 0.48,
    });

    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= whelmRadius + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const dmg = Math.round(roll.amount * 1.25);
        this._damageEnemy(foe, dmg, roll.crit, 'cold');
        if (!foe.dead) {
          if (foe.applyEntangle) foe.applyEntangle(3.4, 0.55);
          if (foe.knockback) foe.knockback(dx, dy, 0.75, this.map);
        }
        hits += 1;
      }
    }

    this.camera.triggerShake(5.5, 0.16);
    this._spawnFloatingText(this.player.x, this.player.y - 0.78, 'WATER ELEMENTAL!', '#6ee4ff', true);
    this.hud.log(
      `Elemental Wild Shape (-${wsCost} WS · ${this.player.wildShapes}/${this.player.maxWildShapes} left): Solana surges into a cresting Water Elemental (${spec.duration}s, 38% DR) — Whelm drenches & chills ${hits} construct(s)!`,
      'combat'
    );
  }

  castWildShapeAir() {
    if (this.player.isIncapacitated) return;
    if (!this._checkSpellUnlocked('wildShapeAir')) return;

    if (this.player.isAirElemental) {
      this._revertWildShape('REVERTED');
      return;
    }
    if (this.player.getCooldown('wildShapeAirCooldown') > 0) return;

    const spec = this.player.hero.abilities.wildShapeAir;
    const wsCost = spec.wsCost ?? 2;
    if (this.player.maxWildShapes > 0 && this.player.wildShapes < wsCost) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.72, `NEED ${wsCost} WILD SHAPES!`, '#eb6660', true);
      this.hud.log(
        `Elemental Wild Shape requires ${wsCost} Wild Shape charges at once (${this.player.wildShapes}/${this.player.maxWildShapes} left). Short Rest (R) to recharge.`,
        'danger'
      );
      return;
    }
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana for Air Elemental Wild Shape.', 'danger');
      return;
    }

    this.player.mp -= spec.cost;
    if (this.player.maxWildShapes > 0) {
      this.player.wildShapes = Math.max(0, this.player.wildShapes - wsCost);
    }
    this.player.setCooldown('wildShapeAirCooldown', spec.cooldown);
    this.player.wildShapeForm = 'air_elemental';
    this.player.wildShapeTimer = spec.duration;
    this.player.wildShapeMaxDuration = spec.duration;
    this.player.wildShapeAuraTimer = 0;
    this.player.wildShapeHp = 0;
    this.player.wildShapeMaxHp = 0;
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.25;

    // Immediate Whirlwind gale blast hurling nearby constructs away
    const windRadius = spec.whirlwindRadius || 2.65;
    this.effects.push({
      kind: 'thunderwave',
      x: this.player.x,
      y: this.player.y,
      maxRadius: windRadius,
      life: 0.52,
      maxLife: 0.52,
    });

    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= windRadius + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const dmg = Math.round(roll.amount * 1.18);
        this._damageEnemy(foe, dmg, roll.crit, 'thunder');
        if (!foe.dead) {
          if (foe.knockback) foe.knockback(dx, dy, 1.85, this.map);
          if (foe.applyStagger) foe.applyStagger(0.6);
        }
        hits += 1;
      }
    }

    this.camera.triggerShake(5.8, 0.16);
    this._spawnFloatingText(this.player.x, this.player.y - 0.78, 'AIR ELEMENTAL!', '#d2f0ff', true);
    this.hud.log(
      `Elemental Wild Shape (-${wsCost} WS · ${this.player.wildShapes}/${this.player.maxWildShapes} left): Solana dissolves into a roaring Air Elemental (${spec.duration}s, +38% speed, hovers over furniture) — Whirlwind hurls ${hits} construct(s) back!`,
      'combat'
    );
  }

  castThunderwave() {
    if (this.player.isIncapacitated || this.player.heroId !== 'solana') return;
    if (!this._checkSpellUnlocked('thunderwave')) return;
    if (this.player.getCooldown('thunderwaveCooldown') > 0) return;

    const spec = this.player.hero.abilities.thunderwave;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to cast Thunderwave.', 'danger');
      return;
    }

    this.player.mp -= spec.cost;
    this.player.setCooldown('thunderwaveCooldown', spec.cooldown);
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.26;

    const radius = spec.radius || 2.8;
    const pushDist = spec.pushDist || 2.2;
    this.effects.push({
      kind: 'thunderwave',
      x: this.player.x,
      y: this.player.y,
      maxRadius: radius,
      life: 0.56,
      maxLife: 0.56,
    });

    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const dmg = Math.round(roll.amount * 1.38 + this.player.level * 1.8);
        this._damageEnemy(foe, dmg, roll.crit, 'thunder');
        if (!foe.dead) {
          if (foe.knockback) foe.knockback(dx, dy, pushDist, this.map);
          if (foe.applyStagger) foe.applyStagger(0.55);
        }
        hits += 1;
      }
    }

    this.camera.triggerShake(7.2, 0.2);
    this._spawnFloatingText(this.player.x, this.player.y - 0.78, 'THUNDERWAVE!', '#72d8ff', true);
    this.hud.log(
      hits > 0
        ? `Thunderwave booms across the archive — blasting ${hits} construct(s) backward!`
        : 'Thunderwave booms through the hall, rattling the shelves!',
      'combat'
    );
  }

  castHeatMetal() {
    if (this.player.isIncapacitated || this.player.heroId !== 'solana') return;
    if (!this._checkSpellUnlocked('heatMetal')) return;
    if (this.player.getCooldown('heatMetalCooldown') > 0) return;

    const spec = this.player.hero.abilities.heatMetal;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to cast Heat Metal.', 'danger');
      return;
    }

    this.beginTacticalTargetCast({
      abilityId: 'heatMetal',
      title: 'Heat Metal',
      subtitle: 'Left-Click a Metal Construct to superheat it red-hot (heavy fire DoT & -40% dmg) · Right-Click / Esc to Cancel',
      range: spec.range || 6.2,
      color: 'rgba(255, 136, 56, 0.96)',
      onConfirm: (target) => this._executeHeatMetal(target),
    });
  }

  _executeHeatMetal(target) {
    if (!target || target.dead) return;
    const spec = this.player.hero.abilities.heatMetal;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('heatMetalCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    this.player.castFlash = 0.24;

    const roll = this.player.rollDamage();
    const initialDmg = Math.round(roll.amount * 1.15 + this.player.level * 1.5);
    const burnTick = Math.max(7, Math.round(7 + this.player.level * 2.1));
    const dur = spec.duration || 6.5;

    this._damageEnemy(target, initialDmg, roll.crit, 'fire');
    if (!target.dead) {
      if (target.applyHeatMetal) target.applyHeatMetal(dur);
      if (target.applyBurn) target.applyBurn(dur, burnTick);
      if (target.applySilveryBarbs) target.applySilveryBarbs(dur);
      if (target.applyStagger) target.applyStagger(0.45);
    }

    this.effects.push({
      kind: 'brand_blast',
      x: target.x,
      y: target.y,
      maxRadius: 1.35,
      life: 0.42,
      maxLife: 0.42,
    });
    for (let i = 0; i < 10; i++) {
      const ang = Math.random() * Math.PI * 2;
      this.effects.push({
        kind: 'fire_ember',
        x: target.x + (Math.random() - 0.5) * 0.3,
        y: target.y + (Math.random() - 0.5) * 0.3,
        vx: Math.cos(ang) * (0.6 + Math.random() * 1.4),
        vy: -0.9 - Math.random() * 1.1,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }

    this.camera.triggerShake(4.2, 0.12);
    this._spawnFloatingText(target.x, target.y - 0.78, 'RED-HOT METAL!', '#ff8b38', true);
    this.hud.log(
      `Heat Metal turns ${target.name}’s bronze chassis glowing red-hot — searing it for ${dur}s and crippling its strikes (-40% dmg)!`,
      'combat'
    );
  }

  castMoonbeam() {
    if (this.player.isIncapacitated || this.player.heroId !== 'solana') return;
    if (!this._checkSpellUnlocked('moonbeam')) return;
    if (this.player.getCooldown('moonbeamCooldown') > 0) return;

    const spec = this.player.hero.abilities.moonbeam;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to cast Moonbeam.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'moonbeam',
      title: 'Moonbeam',
      subtitle: 'Left-Click to call down a silvery pillar of moonlight · Right-Click / Esc to Cancel',
      range: spec.range || 6.0,
      radius: spec.radius || 2.15,
      color: 'rgba(218, 236, 255, 0.96)',
      fillColor: 'rgba(182, 214, 255, 0.22)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeMoonbeamAt(wx, wy),
    });
  }

  _executeMoonbeamAt(wx, wy) {
    const spec = this.player.hero.abilities.moonbeam;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('moonbeamCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.26;

    const radius = spec.radius || 2.15;
    const dur = spec.duration || 6.5;
    const tickDamage = Math.round(9 + this.player.level * 2.3);
    this.groundZones.push({
      kind: 'moonbeam',
      x: wx,
      y: wy,
      radius,
      life: dur,
      maxLife: dur,
      tickTimer: 0.05,
      tickInterval: 0.55,
      tickDamage,
    });

    this.effects.push({
      kind: 'nova',
      x: wx,
      y: wy,
      maxRadius: radius,
      strokeColor: 'rgba(232, 244, 255, 0.94)',
      fillColor: 'rgba(188, 222, 255, 0.24)',
      life: 0.44,
      maxLife: 0.44,
    });
    this.camera.triggerShake(3.8, 0.12);
    this._spawnFloatingText(wx, wy - 0.65, 'MOONBEAM!', '#e6f4ff', true);
    this.hud.log(
      `Moonbeam descends in a blazing pillar of silver light (${dur}s) — searing constructs caught inside with radiant fire!`,
      'combat'
    );
  }

  castFireShield() {
    if (this.player.isIncapacitated || this.player.heroId !== 'solana') return;
    if (!this._checkSpellUnlocked('fireShield')) return;
    if (this.player.getCooldown('fireShieldCooldown') > 0) return;

    const spec = this.player.hero.abilities.fireShield;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to conjure Fire Shield.', 'danger');
      return;
    }

    const dur = spec.duration || 8.5;
    this.player.mp -= spec.cost;
    this.player.setCooldown('fireShieldCooldown', spec.cooldown);
    this.player.fireShieldTimer = dur;
    this.player.castFlash = 0.26;

    this.effects.push({
      kind: 'brand_blast',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 1.7,
      life: 0.4,
      maxLife: 0.4,
    });
    this.camera.triggerShake(3.6, 0.1);
    this._spawnFloatingText(this.player.x, this.player.y - 0.78, 'FIRE SHIELD!', '#ff9b3d', true);
    this.hud.log(
      `Fire Shield wreathes Solana in roaring amber flames (${dur}s): -35% damage taken & melee attackers are scorched with fire!`,
      'combat'
    );
  }

  castIceStorm() {
    if (this.player.isIncapacitated || this.player.heroId !== 'solana') return;
    if (!this._checkSpellUnlocked('iceStorm')) return;
    if (this.player.getCooldown('iceStormCooldown') > 0) return;

    const spec = this.player.hero.abilities.iceStorm;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to unleash Ice Storm.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'iceStorm',
      title: 'Ice Storm',
      subtitle: 'Left-Click to pelt the area with crushing hail & freezing sleet · Right-Click / Esc to Cancel',
      range: spec.range || 6.2,
      radius: spec.radius || 3.0,
      color: 'rgba(136, 224, 255, 0.96)',
      fillColor: 'rgba(66, 152, 212, 0.26)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeIceStormAt(wx, wy),
    });
  }

  _executeIceStormAt(wx, wy) {
    const spec = this.player.hero.abilities.iceStorm;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('iceStormCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.3;

    const radius = spec.radius || 3.0;
    const dur = spec.duration || 6.0;

    // Immediate rock-hard hailstone impact across the entire zone
    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      if (Math.hypot(foe.x - wx, foe.y - wy) <= radius + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const burstDmg = Math.round(roll.amount * 1.65 + this.player.level * 2.4);
        this._damageEnemy(foe, burstDmg, roll.crit, 'cold');
        if (!foe.dead) {
          if (foe.applyStagger) foe.applyStagger(0.5);
          if (foe.applyEntangle) foe.applyEntangle(1.5, spec.slowFactor || 0.42);
        }
        hits += 1;
      }
    }

    // Persistent swirling sleet vortex
    const tickDamage = Math.round(6 + this.player.level * 1.6);
    this.groundZones.push({
      kind: 'ice_storm',
      x: wx,
      y: wy,
      radius,
      life: dur,
      maxLife: dur,
      slowFactor: spec.slowFactor || 0.42,
      tickTimer: 0.45,
      tickInterval: 0.6,
      tickDamage,
    });

    this.effects.push({
      kind: 'nova',
      x: wx,
      y: wy,
      maxRadius: radius,
      strokeColor: 'rgba(154, 232, 255, 0.96)',
      fillColor: 'rgba(72, 162, 224, 0.28)',
      life: 0.5,
      maxLife: 0.5,
    });
    this.camera.triggerShake(7.8, 0.22);
    this._spawnFloatingText(wx, wy - 0.65, 'ICE STORM!', '#8ce8ff', true);
    this.hud.log(
      `Ice Storm pounds the chamber with rock-hard hail (${hits} struck) and leaves a freezing sleet vortex (${dur}s, -58% speed)!`,
      'combat'
    );
  }

  // ===== Crimson Rose (Circle of Wildfire Druid) Helpers & 10-Slot Kit =====

  _isSparkyActive() {
    return Boolean(this.aberration && !this.aberration.dead && this.aberration.form === 'sparky');
  }

  _getCrimsonFireMult() {
    // Elemental Adept (Fire) raised floor (+12%) + Enhanced Bond (+20% while Sparky is active)
    return 1.12 * (this._isSparkyActive() ? 1.2 : 1.0);
  }

  _getCrimsonHealMult() {
    // Moon Sickle (+1) healing boost (+15%) + Enhanced Bond (+20% while Sparky is active)
    return 1.15 * (this._isSparkyActive() ? 1.2 : 1.0);
  }

  _spawnWildfireEmbers(x, y, count = 8, speedMax = 2.2) {
    for (let i = 0; i < count; i++) {
      if (this.effects.length >= 210) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.45 + Math.random() * speedMax;
      this.effects.push({
        kind: 'fire_ember',
        x: x + (Math.random() - 0.5) * 0.25,
        y: y + (Math.random() - 0.5) * 0.25,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.35,
        life: 0.36 + Math.random() * 0.26,
        maxLife: 0.62,
      });
    }
  }

  castSummonSparky() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('summonSparky')) return;
    if (this.player.getCooldown('summonSparkyCooldown') > 0) return;

    const spec = this.player.hero.abilities.summonSparky;
    const wsCost = spec.wsCost || 1;
    if (this.player.maxWildShapes > 0 && this.player.wildShapes < wsCost) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.68, 'NO SPARKY CHARGES!', '#ff9852', true);
      this.hud.log(
        `No Sparky charges remaining (${this.player.wildShapes}/${this.player.maxWildShapes}). Take a Short Rest (R) with a Travel Ration to recharge.`,
        'danger'
      );
      return;
    }
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to summon Sparky.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'summonSparky',
      title: `Summon Sparky (${this.player.wildShapes}/${this.player.maxWildShapes} Charges)`,
      subtitle: 'Left-Click to call Sparky in a fiery 10-ft burst (1 Charge · +Enhanced Bond) · Right-Click / Esc to Cancel',
      range: spec.range || 5.5,
      radius: spec.burstRadius || 2.0,
      color: 'rgba(255, 148, 56, 0.96)',
      fillColor: 'rgba(240, 88, 28, 0.26)',
      requireOpenFloor: true,
      onConfirm: (wx, wy) => this._executeSummonSparkyAt(wx, wy),
    });
  }

  _executeSummonSparkyAt(wx, wy) {
    const spec = this.player.hero.abilities.summonSparky;
    const wsCost = spec.wsCost || 1;
    if (this.player.maxWildShapes > 0 && this.player.wildShapes < wsCost) return;
    if (this.player.mp < spec.cost) return;

    if (this.player.maxWildShapes > 0) {
      this.player.wildShapes = Math.max(0, this.player.wildShapes - wsCost);
    }
    this.player.mp -= spec.cost;
    this.player.setCooldown('summonSparkyCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.28;

    const dur = spec.duration || 45.0;
    const radius = spec.burstRadius || 2.0;

    this.aberration = new AberrationSummon(wx, wy, 'sparky', this.player.level, dur);
    this.aberration.facingAngle = this.player.facingAngle;

    // Exact 10-ft (2.0-tile) fiery eruption when Sparky manifests
    const fireMult = this._getCrimsonFireMult();
    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const dx = foe.x - wx;
      const dy = foe.y - wy;
      if (Math.hypot(dx, dy) <= radius + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const dmg = Math.round((roll.amount * 1.1 + this.player.level * 2.0) * fireMult);
        this._damageEnemy(foe, dmg, roll.crit, 'fire');
        if (!foe.dead) {
          if (foe.knockback) foe.knockback(dx, dy, 0.9, this.map);
          if (foe.applyBurn) foe.applyBurn(3.0, Math.max(4, Math.round(3 + this.player.level * 0.9)));
        }
        hits += 1;
      }
    }

    this.effects.push({
      kind: 'fiery_teleport_ring',
      x: wx,
      y: wy,
      maxRadius: radius,
      visualRadius: 1.25,
      life: 0.42,
      maxLife: 0.42,
    });
    this._spawnWildfireEmbers(wx, wy, 10, 1.8);
    this.camera.triggerShake(4.2, 0.14);
    this._spawnFloatingText(wx, wy - 0.78, 'SPARKY!', '#ffb048', true);
    this.hud.log(
      `Summon Wildfire Spirit (-1 Sparky · ${this.player.wildShapes}/${this.player.maxWildShapes} left): Sparky erupts in a 10-ft burst of flame (${hits} scorched) and hovers into battle (${dur}s — Enhanced Bond active: +20% fire & healing)!`,
      'combat'
    );
  }

  castBurningHands() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('burningHands')) return;
    if (this.player.getCooldown('burningHandsCooldown') > 0) return;

    const spec = this.player.hero.abilities.burningHands;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to cast Burning Hands.', 'danger');
      return;
    }

    const aim = this._getCursorAim();
    const angle = aim.angle;
    this.player.mp -= spec.cost;
    this.player.setCooldown('burningHandsCooldown', spec.cooldown);
    this.player.facingAngle = angle;
    this.player.castFlash = 0.24;

    const range = spec.range || 3.45;
    const coneAngle = spec.coneAngle || 1.12;
    const halfCone = coneAngle * 0.5;
    const fireMult = this._getCrimsonFireMult();

    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + (foe.radius || 0.25)) continue;
      const toFoe = Math.atan2(dy, dx);
      let diff = toFoe - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > halfCone) continue;
      if (!hasWorldLineOfSight(this.map, this.player.x, this.player.y, foe.x, foe.y)) continue;

      const roll = this.player.rollDamage();
      const dmg = Math.round((roll.amount * 1.28 + this.player.level * 1.8) * fireMult);
      this._damageEnemy(foe, dmg, roll.crit, 'fire');
      if (!foe.dead && foe.applyBurn) {
        foe.applyBurn(3.2, Math.max(4, Math.round(3 + this.player.level * 0.9)));
      }
      hits += 1;
    }

    this.effects.push({
      kind: 'burning_hands_cone',
      x: this.player.x + Math.cos(angle) * 0.35,
      y: this.player.y + Math.sin(angle) * 0.35,
      angle,
      range,
      coneAngle,
      life: 0.38,
      maxLife: 0.38,
    });
    this._spawnWildfireEmbers(
      this.player.x + Math.cos(angle) * 1.2,
      this.player.y + Math.sin(angle) * 1.2,
      9,
      2.2
    );
    this.camera.triggerShake(4.2, 0.12);
    this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'BURNING HANDS!', '#ff9238', true);
    this.hud.log(
      hits > 0
        ? `Burning Hands sweeps a roaring fan of flame across ${hits} target${hits > 1 ? 's' : ''}!`
        : 'Burning Hands erupts in a scorching fan of flame!',
      'combat'
    );
  }

  castScorchingRay() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('scorchingRay')) return;
    if (this.player.getCooldown('scorchingRayCooldown') > 0) return;

    const spec = this.player.hero.abilities.scorchingRay;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to cast Scorching Ray.', 'danger');
      return;
    }

    const rayCount = (spec.baseRays || 3) + (this.player.level >= 5 ? 1 : 0) + (this.player.level >= 8 ? 1 : 0);
    this.beginTacticalTargetCast({
      abilityId: 'scorchingRay',
      title: `Scorching Ray (${rayCount} Beams)`,
      subtitle: `Left-Click a Construct or Nest to blast with ${rayCount} rapid fire rays · Right-Click / Esc to Cancel`,
      range: spec.range || 7.4,
      color: 'rgba(255, 134, 48, 0.96)',
      fillColor: 'rgba(242, 86, 28, 0.24)',
      onConfirm: (target) => this._executeScorchingRay(target, rayCount),
    });
  }

  _executeScorchingRay(target, rayCount = 3) {
    const spec = this.player.hero.abilities.scorchingRay;
    if (!target || target.dead || this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('scorchingRayCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    this.player.castFlash = 0.28;

    // Fire the first ray immediately and queue the rest at crisp 0.11s intervals
    this._fireSingleScorchingRay(target, 0);
    for (let r = 1; r < rayCount; r++) {
      this.pendingRays.push({
        delay: r * 0.11,
        target,
        rayIndex: r,
        range: spec.range || 7.4,
      });
    }

    this._spawnFloatingText(this.player.x, this.player.y - 0.78, `SCORCHING RAY ×${rayCount}!`, '#ff9c3b', true);
    this.hud.log(
      `Scorching Ray unleashes ${rayCount} searing beams of wildfire at ${target.name}!`,
      'combat'
    );
  }

  _fireSingleScorchingRay(preferredTarget, rayIndex = 0, maxRange = 7.4) {
    let target = preferredTarget;
    if (!target || target.dead || !hasWorldLineOfSight(this.map, this.player.x, this.player.y, target.x, target.y)) {
      // Auto-redirect remaining rays to the closest visible construct or nest
      let best = null;
      let bestDist = maxRange + 1.2;
      for (const foe of this._getCombatTargets()) {
        if (foe.dead) continue;
        const d = Math.hypot(foe.x - this.player.x, foe.y - this.player.y);
        if (d < bestDist && hasWorldLineOfSight(this.map, this.player.x, this.player.y, foe.x, foe.y)) {
          bestDist = d;
          best = foe;
        }
      }
      target = best;
    }
    if (!target || target.dead) return;

    this.player.facingAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    this.player.castFlash = 0.16;

    const fireMult = this._getCrimsonFireMult();
    const roll = this.player.rollDamage();
    const dmg = Math.round((roll.amount * 0.88 + this.player.level * 1.15) * fireMult);
    this._damageEnemy(target, dmg, roll.crit, 'fire');
    if (!target.dead && target.applyBurn) {
      target.applyBurn(3.5, Math.max(4, Math.round(3 + this.player.level * 0.85)));
    }

    // Slight hand-offset alternation so rapid beams look lively and distinct
    const ang = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    const side = rayIndex % 2 === 0 ? 1 : -1;
    const fromX = this.player.x + Math.cos(ang) * 0.35 - Math.sin(ang) * 0.16 * side;
    const fromY = this.player.y + Math.sin(ang) * 0.35 + Math.cos(ang) * 0.16 * side;

    this.effects.push({
      kind: 'scorching_ray_beam',
      fromX,
      fromY,
      x: target.x,
      y: target.y,
      life: 0.28,
      maxLife: 0.28,
    });
    this._spawnWildfireEmbers(target.x, target.y, 4, 1.8);
    this.camera.triggerShake(2.4, 0.06);
  }

  castFieryTeleport() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('fieryTeleport')) return;
    if (this.player.getCooldown('fieryTeleportCooldown') > 0) return;

    const spec = this.player.hero.abilities.fieryTeleport;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana for Fiery Teleportation.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'fieryTeleport',
      title: 'Fiery Teleportation',
      subtitle: 'Left-Click a visible floor tile to blink there & blast foes left behind · Right-Click / Esc to Cancel',
      range: spec.range || 5.2,
      radius: 0.65,
      color: 'rgba(255, 162, 68, 0.96)',
      fillColor: 'rgba(246, 98, 34, 0.24)',
      requireOpenFloor: true,
      onConfirm: (wx, wy) => this._executeFieryTeleportAt(wx, wy),
    });
  }

  _executeFieryTeleportAt(wx, wy) {
    const spec = this.player.hero.abilities.fieryTeleport;
    if (this.player.mp < spec.cost) return;

    const originX = this.player.x;
    const originY = this.player.y;
    const radius = spec.burstRadius || 2.35;

    this.player.mp -= spec.cost;
    this.player.setCooldown('fieryTeleportCooldown', spec.cooldown);
    this.player.grappleTimer = 0;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.3);
    this.player.path = [];

    // Detonate wildfire ring at departure point
    const fireMult = this._getCrimsonFireMult();
    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const dx = foe.x - originX;
      const dy = foe.y - originY;
      if (Math.hypot(dx, dy) <= radius + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const dmg = Math.round((roll.amount * 1.15 + this.player.level * 1.9) * fireMult);
        this._damageEnemy(foe, dmg, roll.crit, 'fire');
        if (!foe.dead) {
          if (foe.knockback) foe.knockback(dx, dy, 1.0, this.map);
          if (foe.applyBurn) foe.applyBurn(3.2, Math.max(4, Math.round(3 + this.player.level * 0.9)));
        }
        hits += 1;
      }
    }

    this.player.x = wx;
    this.player.y = wy;
    this.player.facingAngle = Math.atan2(wy - originY, wx - originX);
    this.player.castFlash = 0.24;

    // Bring Sparky along in the fiery blink!
    if (this._isSparkyActive()) {
      const ang = this.player.facingAngle + Math.PI * 0.75;
      const sx = wx + Math.cos(ang) * 0.75;
      const sy = wy + Math.sin(ang) * 0.75;
      this.aberration.x = this.map.collidesWithStructure && this.map.collidesWithStructure(sx, sy, 0.25) ? wx : sx;
      this.aberration.y = this.map.collidesWithStructure && this.map.collidesWithStructure(sx, sy, 0.25) ? wy : sy;
      this.aberration.path = [];
    }

    this.effects.push({
      kind: 'fiery_teleport_ring',
      x: originX,
      y: originY,
      maxRadius: radius,
      life: 0.45,
      maxLife: 0.45,
    });
    this.effects.push({
      kind: 'fiery_teleport_ring',
      x: wx,
      y: wy,
      maxRadius: 1.25,
      life: 0.34,
      maxLife: 0.34,
    });
    this._spawnWildfireEmbers(originX, originY, 12, 2.5);
    this._spawnWildfireEmbers(wx, wy, 8, 1.8);
    this.camera.triggerShake(4.8, 0.14);
    this._spawnFloatingText(wx, wy - 0.75, 'FIERY TELEPORT!', '#ffb24c', true);
    this.hud.log(
      `Fiery Teleportation blinks Crimson Rose across the chamber in a burst of flame (${hits} scorched behind them)!`,
      'combat'
    );
    this._refreshVisibility(true);
  }

  castHealingSpirit() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('healingSpirit')) return;
    if (this.player.getCooldown('healingSpiritCooldown') > 0) return;

    const spec = this.player.hero.abilities.healingSpirit;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to conjure Healing Spirit.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'healingSpirit',
      title: 'Healing Spirit',
      subtitle: 'Left-Click to conjure a restorative spirit zone (8.5s) · Right-Click / Esc to Cancel',
      range: spec.range || 5.4,
      radius: spec.radius || 2.15,
      color: 'rgba(128, 244, 152, 0.96)',
      fillColor: 'rgba(54, 178, 96, 0.24)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeHealingSpiritAt(wx, wy),
    });
  }

  _executeHealingSpiritAt(wx, wy) {
    const spec = this.player.hero.abilities.healingSpirit;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('healingSpiritCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.24;

    const dur = spec.duration || 8.5;
    const radius = spec.radius || 2.15;
    const healBase = Math.round((8 + this.player.level * 2.2) * this._getCrimsonHealMult());

    this.groundZones.push({
      kind: 'healing_spirit',
      x: wx,
      y: wy,
      radius,
      life: dur,
      maxLife: dur,
      tickTimer: 0.15,
      tickInterval: spec.tickInterval || 1.1,
      healAmount: healBase,
      tickDamage: 0,
    });

    this.effects.push({
      kind: 'rest_glow',
      x: wx,
      y: wy,
      maxRadius: radius,
      life: 0.5,
      maxLife: 0.5,
    });
    this._spawnFloatingText(wx, wy - 0.72, 'HEALING SPIRIT!', '#92f8a4', true);
    this.hud.log(
      `Healing Spirit shimmers into view (${dur}s) — stand near it to restore +${healBase} HP per pulse to Crimson Rose and Sparky!`,
      'system'
    );
  }

  castFlamingSphere() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('flamingSphere')) return;
    if (this.player.getCooldown('flamingSphereCooldown') > 0) return;

    const spec = this.player.hero.abilities.flamingSphere;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to conjure Flaming Sphere.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'flamingSphere',
      title: 'Flaming Sphere',
      subtitle: 'Left-Click to conjure a rolling orb of fire (10s) that hunts foes · Right-Click / Esc to Cancel',
      range: spec.range || 6.0,
      radius: spec.radius || 1.18,
      color: 'rgba(255, 134, 42, 0.96)',
      fillColor: 'rgba(236, 78, 20, 0.28)',
      requireOpenFloor: true,
      onConfirm: (wx, wy) => this._executeFlamingSphereAt(wx, wy),
    });
  }

  _executeFlamingSphereAt(wx, wy) {
    const spec = this.player.hero.abilities.flamingSphere;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('flamingSphereCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.26;

    const dur = spec.duration || 10.0;
    const radius = spec.radius || 1.18;
    const fireMult = this._getCrimsonFireMult();
    const tickDamage = Math.round((10 + this.player.level * 2.2) * fireMult);

    this.groundZones.push({
      kind: 'flaming_sphere',
      x: wx,
      y: wy,
      radius,
      life: dur,
      maxLife: dur,
      speed: spec.speed || 3.65,
      tickTimer: 0.12,
      tickInterval: spec.tickInterval || 0.72,
      tickDamage,
      spinPhase: 0,
    });

    this._spawnWildfireEmbers(wx, wy, 10, 2.0);
    this.camera.triggerShake(3.6, 0.1);
    this._spawnFloatingText(wx, wy - 0.7, 'FLAMING SPHERE!', '#ff9632', true);
    this.hud.log(
      `Flaming Sphere ignites on the flagstones (${dur}s) and rolls eagerly toward nearby constructs!`,
      'combat'
    );
  }

  castWallOfFire() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('wallOfFire')) return;
    if (this.player.getCooldown('wallOfFireCooldown') > 0) return;

    const spec = this.player.hero.abilities.wallOfFire;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to raise Wall of Fire.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'wallOfFire',
      title: 'Wall of Fire',
      subtitle: 'Left-Click to raise a blazing curtain perpendicular to your aim (9s) · Right-Click / Esc to Cancel',
      range: spec.range || 6.2,
      radius: spec.halfLen || 1.9,
      color: 'rgba(255, 114, 36, 0.96)',
      fillColor: 'rgba(232, 68, 18, 0.22)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeWallOfFireAt(wx, wy),
    });
  }

  _executeWallOfFireAt(wx, wy) {
    const spec = this.player.hero.abilities.wallOfFire;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('wallOfFireCooldown', spec.cooldown);
    const aimAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.facingAngle = aimAngle;
    this.player.castFlash = 0.28;

    const halfLen = spec.halfLen || 1.9;
    const perp = aimAngle + Math.PI / 2;
    const x1 = wx - Math.cos(perp) * halfLen;
    const y1 = wy - Math.sin(perp) * halfLen;
    const x2 = wx + Math.cos(perp) * halfLen;
    const y2 = wy + Math.sin(perp) * halfLen;

    const dur = spec.duration || 9.0;
    const fireMult = this._getCrimsonFireMult();
    const tickDamage = Math.round((11 + this.player.level * 2.1) * fireMult);

    this.groundZones.push({
      kind: 'wall_of_fire',
      x: wx,
      y: wy,
      x1,
      y1,
      x2,
      y2,
      angle: perp,
      halfLen,
      thickness: spec.thickness || 0.78,
      radius: halfLen + 0.5,
      life: dur,
      maxLife: dur,
      tickTimer: 0.08,
      tickInterval: spec.tickInterval || 0.55,
      tickDamage,
    });

    this._spawnWildfireEmbers(wx, wy, 14, 2.4);
    this.camera.triggerShake(5.0, 0.14);
    this._spawnFloatingText(wx, wy - 0.72, 'WALL OF FIRE!', '#ff7d28', true);
    this.hud.log(
      `Wall of Fire roars upward across the passage (${dur}s), scorching every construct that dares cross!`,
      'combat'
    );
  }

  castFaerieFire() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('faerieFire')) return;
    if (this.player.getCooldown('faerieFireCooldown') > 0) return;

    const spec = this.player.hero.abilities.faerieFire;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to cast Faerie Fire.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'faerieFire',
      title: 'Faerie Fire',
      subtitle: 'Left-Click to illuminate constructs (+25% damage taken for 8.5s) · Right-Click / Esc to Cancel',
      range: spec.range || 6.4,
      radius: spec.radius || 2.7,
      color: 'rgba(222, 134, 255, 0.96)',
      fillColor: 'rgba(196, 86, 232, 0.24)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeFaerieFireAt(wx, wy),
    });
  }

  _executeFaerieFireAt(wx, wy) {
    const spec = this.player.hero.abilities.faerieFire;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('faerieFireCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.24;

    const radius = spec.radius || 2.7;
    const dur = spec.duration || 8.5;
    let marked = 0;

    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      if (Math.hypot(foe.x - wx, foe.y - wy) <= radius + (foe.radius || 0.25)) {
        if (foe.applyFaerieFire) {
          foe.applyFaerieFire(dur);
          this._spawnFloatingText(foe.x, foe.y - 0.72, 'FAERIE FIRE!', '#e89eff', false);
          marked += 1;
        }
      }
    }

    this.effects.push({
      kind: 'faerie_fire_burst',
      x: wx,
      y: wy,
      maxRadius: radius,
      life: 0.52,
      maxLife: 0.52,
    });
    this._spawnFloatingText(wx, wy - 0.65, marked > 0 ? `ILLUMINATED ×${marked}` : 'FAERIE FIRE!', '#e69cff', true);
    this.hud.log(
      marked > 0
        ? `Faerie Fire outlines ${marked} target${marked > 1 ? 's' : ''} in shimmering ember-violet light (+25% damage taken for ${dur}s)!`
        : 'Faerie Fire showers the chamber in shimmering ember-violet motes.',
      'combat'
    );
  }

  castCauterizingFlames() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('cauterizingFlames')) return;
    if (this.player.getCooldown('cauterizingFlamesCooldown') > 0) return;

    const spec = this.player.hero.abilities.cauterizingFlames;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to awaken Cauterizing Flames.', 'danger');
      return;
    }

    const dur = spec.duration || 15.0;
    this.player.mp -= spec.cost;
    this.player.setCooldown('cauterizingFlamesCooldown', spec.cooldown);
    this.player.buffs.cauterizingFlames = dur;
    this.player.castFlash = 0.28;

    this.effects.push({
      kind: 'fiery_teleport_ring',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 1.7,
      life: 0.44,
      maxLife: 0.44,
    });
    this._spawnWildfireEmbers(this.player.x, this.player.y, 10, 2.0);
    this._spawnFloatingText(this.player.x, this.player.y - 0.8, 'CAUTERIZING FLAMES!', '#ffbb66', true);
    this.hud.log(
      `Cauterizing Flames active (${dur}s): Slain foes leave spectral embers — step through them to heal Crimson Rose, or let constructs walk into them to detonate!`,
      'combat'
    );
  }

  castFlameStrike() {
    if (this.player.isIncapacitated || this.player.heroId !== 'crimson') return;
    if (!this._checkSpellUnlocked('flameStrike')) return;
    if (this.player.getCooldown('flameStrikeCooldown') > 0) return;

    const spec = this.player.hero.abilities.flameStrike;
    if (this.player.mp < spec.cost) {
      this.hud.log('Not enough mana to call down Flame Strike.', 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'flameStrike',
      title: 'Flame Strike',
      subtitle: 'Left-Click to call down a towering pillar of divine & wildfire flame · Right-Click / Esc to Cancel',
      range: spec.range || 6.6,
      radius: spec.radius || 2.75,
      color: 'rgba(255, 198, 92, 0.98)',
      fillColor: 'rgba(255, 102, 28, 0.30)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeFlameStrikeAt(wx, wy),
    });
  }

  _executeFlameStrikeAt(wx, wy) {
    const spec = this.player.hero.abilities.flameStrike;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('flameStrikeCooldown', spec.cooldown);
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.34;

    const radius = spec.radius || 2.75;
    const fireMult = this._getCrimsonFireMult();

    let hits = 0;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      if (Math.hypot(foe.x - wx, foe.y - wy) <= radius + (foe.radius || 0.25)) {
        const roll = this.player.rollDamage();
        const totalDmg = Math.round((roll.amount * 2.15 + this.player.level * 3.4) * fireMult);
        this._damageEnemy(foe, totalDmg, true, 'fire');
        if (!foe.dead) {
          if (foe.applyBurn) foe.applyBurn(4.0, Math.max(5, Math.round(4 + this.player.level * 1.1)));
          if (foe.applyStagger) foe.applyStagger(0.45);
        }
        hits += 1;
      }
    }

    // Leave smoldering crater embers for a few seconds
    const scorchDur = spec.scorchDuration || 3.8;
    this.groundZones.push({
      kind: 'flame_strike_scorch',
      x: wx,
      y: wy,
      radius: radius * 0.85,
      life: scorchDur,
      maxLife: scorchDur,
      tickTimer: 0.55,
      tickInterval: 0.65,
      tickDamage: Math.round((6 + this.player.level * 1.4) * fireMult),
    });

    this.effects.push({
      kind: 'flame_strike_pillar',
      x: wx,
      y: wy,
      radius,
      life: 0.72,
      maxLife: 0.72,
    });
    this._spawnWildfireEmbers(wx, wy, 20, 3.2);
    this.camera.triggerShake(9.2, 0.26);
    this._spawnFloatingText(wx, wy - 0.82, 'FLAME STRIKE!', '#ffe078', true);
    this.hud.log(
      `Flame Strike roars down from above in a pillar of wildfire and golden radiance (${hits} devastated)!`,
      'combat'
    );
  }

  _checkSpellUnlocked(abilityId) {
    if (this.player.isAbilityUnlocked(abilityId)) return true;
    const spec = this.player.hero.abilities && this.player.hero.abilities[abilityId];
    const reqLvl = this.player.getAbilityUnlockLevel(abilityId);
    const label = spec ? spec.name : 'That ability';
    this.hud.log(`${label} unlocks at Level ${reqLvl}.`, 'default');
    this._spawnFloatingText(this.player.x, this.player.y - 0.65, `LVL ${reqLvl}`, '#bfa5d8', false);
    return false;
  }

  _spawnTenebrisSmoke(x, y, count = 8, opts = {}) {
    const speedMin = opts.speedMin ?? 0.4;
    const speedMax = opts.speedMax ?? 1.8;
    const sizeMin = opts.sizeMin ?? 0.16;
    const sizeMax = opts.sizeMax ?? 0.36;
    const lifeMin = opts.lifeMin ?? 0.35;
    const lifeMax = opts.lifeMax ?? 0.68;
    const baseAngle = opts.angle ?? null;
    const spread = opts.spread ?? Math.PI * 2;

    for (let i = 0; i < count; i++) {
      if (this.effects.length > 180) this.effects.shift();
      const ang =
        baseAngle !== null
          ? baseAngle + (Math.random() - 0.5) * spread
          : Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      this.effects.push({
        kind: 'smoke',
        x: x + (Math.random() - 0.5) * (opts.jitter ?? 0.24),
        y: y + (Math.random() - 0.5) * (opts.jitter ?? 0.24),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.22,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        shade: Math.random(),
        life,
        maxLife: life,
      });
    }

    const embers = opts.embers ?? Math.ceil(count * 0.45);
    for (let i = 0; i < embers; i++) {
      if (this.effects.length > 180) this.effects.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * 1.9;
      const life = 0.3 + Math.random() * 0.45;
      this.effects.push({
        kind: 'ember',
        x: x + (Math.random() - 0.5) * 0.22,
        y: y + (Math.random() - 0.5) * 0.22,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.45,
        life,
        maxLife: life,
      });
    }
  }

  _consumeCooldownScale() {
    return this.player.hasMetamagic ? 0.55 : 1.0;
  }

  castHeroNova() {
    if (this.player.isIncapacitated) return;
    if (this.player.heroId === 'corval' && !this._checkSpellUnlocked('witherBloom')) return;
    if (this.player.novaCooldown > 0) return;

    const nova = this.player.hero.nova;
    if (this.player.mp < nova.cost) {
      this.hud.log(`Not enough mana for ${nova.name}.`, 'danger');
      return;
    }

    if (this.player.heroId === 'corval') {
      const spec = this.player.hero.abilities.witherBloom;
      this.beginTacticalGroundCast({
        abilityId: 'witherBloom',
        title: 'Wither and Bloom',
        subtitle: 'Left-Click to erupt necrotic tendrils & siphon HP · Right-Click / Esc to Cancel',
        range: spec.range || 5.4,
        radius: spec.radius || 2.9,
        color: 'rgba(186, 112, 255, 0.94)',
        fillColor: 'rgba(92, 28, 156, 0.28)',
        requireOpenFloor: false,
        onConfirm: (wx, wy) => this._executeWitherBloomAt(wx, wy),
      });
      return;
    }

    this.player.mp -= nova.cost;

    // Wizbang's existing Clockwork Blast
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
    for (const enemy of this._getCombatTargets()) {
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
        ? `${nova.name} blasts ${hits} target${hits === 1 ? '' : 's'}!`
        : `${nova.name} ripples through the stone halls.`,
      'combat'
    );
  }

  castTelekineticShove() {
    if (this.player.isIncapacitated || this.player.heroId !== 'corval') return;
    if (this.player.shoveCooldown > 0) return;

    const spec = this.player.hero.abilities.telekineticShove;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough mana for ${spec.name}.`, 'danger');
      return;
    }

    const meta = this.player.hasMetamagic;
    this.player.mp -= spec.cost;
    this.player.shoveCooldown = spec.cooldown * this._consumeCooldownScale();
    this.player.castFlash = 0.18;

    const brokeGrapple = this.player.grappleTimer > 0;
    this.player.grappleTimer = 0;

    // Aim the directional purple Thunderwave shockwave toward the nearest construct in range (or facing dir)
    let shoveAngle = this.player.facingAngle;
    let nearestDist = spec.radius + 1;
    for (const enemy of this._getCombatTargets()) {
      if (enemy.dead) continue;
      const d = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (d <= spec.radius && d < nearestDist) {
        nearestDist = d;
        shoveAngle = Math.atan2(enemy.y - this.player.y, enemy.x - this.player.x);
      }
    }
    this.player.facingAngle = shoveAngle;

    this.effects.push({
      kind: 'shove_wave',
      x: this.player.x,
      y: this.player.y,
      angle: shoveAngle,
      maxRadius: spec.radius,
      life: 0.52,
      maxLife: 0.52,
    });
    this._spawnTenebrisSmoke(this.player.x, this.player.y, 12, {
      speedMin: 1.6,
      speedMax: 3.6,
      sizeMin: 0.16,
      sizeMax: 0.32,
      embers: 4,
    });
    this.camera.triggerShake(4, 0.12);

    const pushDist = spec.pushDist + (meta ? 0.85 : 0);
    let pushed = 0;
    for (const enemy of this._getCombatTargets()) {
      if (enemy.dead) continue;
      const dx = enemy.x - this.player.x;
      const dy = enemy.y - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d <= spec.radius) {
        enemy.knockback(dx || Math.cos(this.player.facingAngle), dy || Math.sin(this.player.facingAngle), pushDist, this.map);
        enemy.applyStagger(meta ? 0.85 : 0.6);
        const forceDmg = Math.round(this.player.minDamage * (enemy.isMindSlivered ? 0.85 : 0.65));
        this._damageEnemy(enemy, forceDmg, false, 'force');
        if (!enemy.isNest) {
          this._spawnFloatingText(enemy.x, enemy.y - 0.72, 'SHOVED!', '#caa6ff', false);
        }
        pushed++;
      }
    }

    if (brokeGrapple) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'FREED!', '#dfc0ff', true);
    }

    this.hud.log(
      pushed > 0
        ? `Telekinetic Shove blasts ${pushed} construct${pushed === 1 ? '' : 's'} back in a wave of dark smoke!`
        : 'A rippling pulse of dark violet smoke surges outward from Corval.',
      'combat'
    );
  }

  _executeWitherBloomAt(wx, wy) {
    const nova = this.player.hero.nova;
    const spec = this.player.hero.abilities.witherBloom;
    if (this.player.mp < nova.cost) return;

    const meta = this.player.hasMetamagic;
    const advBoost = this.player.consumeSilveryAdvantage() ? 1.2 : 1.0;
    this.player.mp -= nova.cost;
    this.player.novaCooldown = spec.cooldown * this._consumeCooldownScale();
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.22;

    this.effects.push({
      kind: 'wither_bloom',
      x: wx,
      y: wy,
      maxRadius: spec.radius,
      life: 0.9,
      maxLife: 0.9,
    });
    this._spawnTenebrisSmoke(wx, wy, 16, {
      speedMin: 1.0,
      speedMax: 3.1,
      sizeMin: 0.22,
      sizeMax: 0.46,
      embers: 8,
    });
    this.camera.triggerShake(5.5, 0.16);

    let hits = 0;
    for (const enemy of this._getCombatTargets()) {
      if (enemy.dead) continue;
      const d = Math.hypot(enemy.x - wx, enemy.y - wy);
      if (d <= spec.radius + (enemy.radius || 0.25)) {
        let mult = nova.multiplier * advBoost;
        if (enemy.isMindSlivered) mult *= 1.25;
        if (meta) mult *= 1.25;
        const dmg = Math.round(this.player.maxDamage * mult);
        this._damageEnemy(enemy, dmg, true, 'necrotic');
        this._spawnTenebrisSmoke(enemy.x, enemy.y, 5, { speedMax: 1.2, embers: 2 });
        this.effects.push({
          kind: 'siphon_orb',
          x: enemy.x,
          y: enemy.y,
          fromX: enemy.x,
          fromY: enemy.y,
          life: 0.44,
          maxLife: 0.44,
        });
        hits++;
      }
    }

    const healed =
      hits > 0
        ? this.player.heal(Math.min(18, 4 + hits * 4 + (meta ? 3 : 0)))
        : 0;
    if (healed > 0) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.6, `+${healed} HP`, '#d59bff', true);
    }

    this.hud.log(
      hits > 0
        ? `Wither and Bloom erupts from The Tenebris Devoratem — ${hits} target${hits === 1 ? '' : 's'} withered${healed > 0 ? ` (+${healed} HP)` : ''}!`
        : 'Dark purple smoke of Wither and Bloom unfurls — no foes caught in the blast.',
      'combat'
    );
  }

  castDissonantWhispers() {
    if (this.player.isIncapacitated || this.player.heroId !== 'corval') return;
    if (!this._checkSpellUnlocked('dissonantWhispers')) return;
    if (this.player.getCooldown('whispersCooldown') > 0) return;

    const spec = this.player.hero.abilities.dissonantWhispers;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough mana for ${spec.name}.`, 'danger');
      return;
    }

    this.beginTacticalTargetCast({
      abilityId: 'dissonantWhispers',
      title: 'Dissonant Whispers',
      subtitle: 'Left-Click a Construct to blast & force it to flee · Right-Click / Esc to Cancel',
      range: spec.range || 6.2,
      color: 'rgba(210, 134, 255, 0.94)',
      onConfirm: (target) => this._executeDissonantWhispers(target),
    });
  }

  _executeDissonantWhispers(primary) {
    if (!primary || primary.dead) return;
    const spec = this.player.hero.abilities.dissonantWhispers;
    if (this.player.mp < spec.cost) return;

    const meta = this.player.hasMetamagic;
    const advBoost = this.player.consumeSilveryAdvantage() ? 1.2 : 1.0;
    this.player.mp -= spec.cost;
    this.player.setCooldown('whispersCooldown', spec.cooldown * this._consumeCooldownScale());
    this.player.facingAngle = Math.atan2(primary.y - this.player.y, primary.x - this.player.x);
    this.player.castFlash = 0.24;

    const targets = [primary];
    if (meta) {
      const second = this._findSecondVisibleEnemy(primary, spec.range || 6.2);
      if (second) targets.push(second);
    }

    for (const foe of targets) {
      let mult = 1.28 * advBoost;
      if (foe.isMindSlivered) mult *= 1.25;
      if (meta) mult *= 1.15;
      const dmg = Math.round(this.player.maxDamage * mult);
      this._damageEnemy(foe, dmg, advBoost > 1 || meta, 'psychic');
      if (!foe.dead && foe.applyFear) {
        foe.applyFear(spec.fearDuration || 2.6);
        this._spawnFloatingText(foe.x, foe.y - 0.82, 'FRIGHTENED!', '#dfb0ff', true);
      }
      this.effects.push({
        kind: 'dissonant_whispers',
        fromX: this.player.x,
        fromY: this.player.y,
        x: foe.x,
        y: foe.y,
        life: 0.45,
        maxLife: 0.45,
      });
      this._spawnTenebrisSmoke(foe.x, foe.y, 7, { speedMax: 1.5, embers: 3 });
    }

    this.camera.triggerShake(3.2, 0.1);
    this.hud.log(
      targets.length > 1
        ? 'Twinned Dissonant Whispers! Discordant Tenebris voices send two constructs fleeing in panic!'
        : `Dissonant Whispers pierces ${primary.name}’s mind — sending it fleeing in terror!`,
      'combat'
    );
  }

  castSilveryBarbs() {
    if (this.player.isIncapacitated || this.player.heroId !== 'corval') return;
    if (!this._checkSpellUnlocked('silveryBarbs')) return;
    if (this.player.getCooldown('barbsCooldown') > 0) return;

    const spec = this.player.hero.abilities.silveryBarbs;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough mana for ${spec.name}.`, 'danger');
      return;
    }

    this.beginTacticalTargetCast({
      abilityId: 'silveryBarbs',
      title: 'Silvery Barbs',
      subtitle: 'Left-Click a Construct to curse (-40% dmg) & gain Advantage · Right-Click / Esc to Cancel',
      range: spec.range || 6.4,
      color: 'rgba(228, 212, 255, 0.96)',
      onConfirm: (target) => this._executeSilveryBarbs(target),
    });
  }

  _executeSilveryBarbs(target) {
    if (!target || target.dead) return;
    const spec = this.player.hero.abilities.silveryBarbs;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('barbsCooldown', spec.cooldown * this._consumeCooldownScale());
    this.player.facingAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    this.player.castFlash = 0.22;
    this.player.silveryAdvTimer = spec.advDuration || 8.0;

    if (target.applySilveryBarbs) {
      target.applySilveryBarbs(spec.debuffDuration || 5.5);
    }
    if (target.applyStagger) {
      target.applyStagger(0.35);
    }

    this.effects.push({
      kind: 'silvery_barbs',
      fromX: this.player.x,
      fromY: this.player.y,
      x: target.x,
      y: target.y,
      life: 0.42,
      maxLife: 0.42,
    });
    this._spawnFloatingText(target.x, target.y - 0.78, 'FUMBLED (-40% DMG)!', '#e6d8ff', true);
    this._spawnFloatingText(this.player.x, this.player.y - 0.76, 'ADVANTAGE (CRIT)!', '#ffe596', true);
    this.hud.log(
      `Silvery Barbs distracts ${target.name} (-40% dmg & slower strikes for 5.5s) and grants Corval Advantage (guaranteed next Crit)!`,
      'combat'
    );
  }

  castHungerOfHadar() {
    if (this.player.isIncapacitated || this.player.heroId !== 'corval') return;
    if (!this._checkSpellUnlocked('hungerOfHadar')) return;
    if (this.player.getCooldown('hadarCooldown') > 0) return;

    const spec = this.player.hero.abilities.hungerOfHadar;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough mana for ${spec.name}.`, 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'hungerOfHadar',
      title: 'Hunger of Hadar',
      subtitle: 'Left-Click to tear open a pitch-black void sphere · Right-Click / Esc to Cancel',
      range: spec.range || 5.8,
      radius: spec.radius || 2.6,
      color: 'rgba(176, 94, 255, 0.94)',
      fillColor: 'rgba(26, 6, 48, 0.44)',
      requireOpenFloor: false,
      onConfirm: (wx, wy) => this._executeHungerOfHadarAt(wx, wy),
    });
  }

  _executeHungerOfHadarAt(wx, wy) {
    const spec = this.player.hero.abilities.hungerOfHadar;
    if (this.player.mp < spec.cost) return;

    const meta = this.player.hasMetamagic;
    const advBoost = this.player.consumeSilveryAdvantage() ? 1.2 : 1.0;
    this.player.mp -= spec.cost;
    this.player.setCooldown('hadarCooldown', spec.cooldown * this._consumeCooldownScale());
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.28;

    const baseTick = Math.round((7 + Math.floor(this.player.level * 1.9)) * (meta ? 1.2 : 1.0) * advBoost);
    this.groundZones.push({
      kind: 'hunger_hadar',
      x: wx,
      y: wy,
      radius: spec.radius || 2.6,
      life: spec.duration || 7.5,
      maxLife: spec.duration || 7.5,
      slowFactor: spec.slowFactor || 0.42,
      tickTimer: 0.05,
      tickInterval: 0.6,
      tickDamage: baseTick,
    });

    this._spawnTenebrisSmoke(wx, wy, 18, {
      speedMin: 0.8,
      speedMax: 2.8,
      sizeMin: 0.22,
      sizeMax: 0.46,
      embers: 8,
    });
    this.camera.triggerShake(4.8, 0.14);
    this._spawnFloatingText(wx, wy - 0.55, 'HUNGER OF HADAR!', '#c87eff', true);
    this.hud.log(
      'Hunger of Hadar! A pitch-black sphere of writhing Tenebris tentacles opens — blinding, slowing, and searing constructs inside!',
      'combat'
    );
  }

  castSummonAberration() {
    if (this.player.isIncapacitated || this.player.heroId !== 'corval') return;
    if (!this._checkSpellUnlocked('summonAberration')) return;
    if (this.player.getCooldown('aberrationCooldown') > 0) return;

    const spec = this.player.hero.abilities.summonAberration;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough mana for ${spec.name}.`, 'danger');
      return;
    }

    const lvl = this.player.level || 1;
    this.beginTacticalPicker({
      abilityId: 'summonAberration',
      kicker: 'TACTICAL PAUSE · THE TENEBRIS DEVORATEM',
      title: 'Summon Aberration — Choose Manifestation',
      subtitle: 'Pick an inner fear (1–3), then Left-Click where it tears into Candlekeep · Right-Click / Esc to cancel.',
      options: [
        {
          id: 'brute',
          hotkey: '1',
          title: 'The Brute (Slaad)',
          tag: 'Regenerating Frontline Bruiser',
          cost: `${spec.cost} MP · ${76 + (lvl - 1) * 16} HP`,
          spriteKey: 'aberration_brute',
          iconPath: './assets/sprites/Aberration_Brute-Token.png',
          desc: `Manifestation of physical insecurity. High HP, pulls Skitterwidget aggro, regenerates ${5 + lvl} HP every 2s from its crimson heart, and delivers heavy staggering claw strikes.`,
        },
        {
          id: 'chaos',
          hotkey: '2',
          title: 'The Chaos (Beholderkin)',
          tag: 'Hovering Ranged Artillery',
          cost: `${spec.cost} MP · ${52 + (lvl - 1) * 11} HP`,
          spriteKey: 'aberration_chaos',
          iconPath: './assets/sprites/Aberration_Chaos-Token.png',
          desc: 'Manifestation of volatile arcane turmoil. Floats freely over furniture and fires rapid crimson-violet Eye Rays from 6.2 tiles away.',
        },
        {
          id: 'sadness',
          hotkey: '3',
          title: 'The Sadness (Star Spawn)',
          tag: 'Whispering Aura Stalker',
          cost: `${spec.cost} MP · ${62 + (lvl - 1) * 13} HP`,
          spriteKey: 'aberration_sadness',
          iconPath: './assets/sprites/Aberration_Sadness-Token.png',
          desc: `Manifestation of lifelong loneliness. Emits a 2.25-tile Whispering Aura dealing ${6 + Math.floor(lvl * 1.6)} psychic AoE dmg + dread slow every 0.75s, plus heavy Psychic Slams.`,
        },
      ],
      onSelect: (form) => {
        const names = { brute: 'The Brute (Slaad)', chaos: 'The Chaos (Beholderkin)', sadness: 'The Sadness (Star Spawn)' };
        this.beginTacticalGroundCast({
          abilityId: 'summonAberration',
          title: `Manifest ${names[form] || 'Aberration'}`,
          subtitle: 'Left-Click an open spot in range to summon · Right-Click / Esc to Cancel',
          range: spec.range || 5.2,
          radius: 0.9,
          color: 'rgba(208, 126, 255, 0.95)',
          fillColor: 'rgba(116, 36, 178, 0.28)',
          requireOpenFloor: true,
          allowOverFurniture: form === 'chaos',
          onConfirm: (wx, wy) => this._executeSummonAberrationAt(form, wx, wy),
        });
      },
    });
  }

  _executeSummonAberrationAt(form, wx, wy) {
    const spec = this.player.hero.abilities.summonAberration;
    if (this.player.mp < spec.cost) return;

    this.player.mp -= spec.cost;
    this.player.setCooldown('aberrationCooldown', spec.cooldown * this._consumeCooldownScale());
    this.player.facingAngle = Math.atan2(wy - this.player.y, wx - this.player.x);
    this.player.castFlash = 0.28;

    this.aberration = new AberrationSummon(wx, wy, form, this.player.level, spec.duration || 42.0);
    this.aberration.facingAngle = this.player.facingAngle;

    this.effects.push({
      kind: 'misty_vortex',
      x: wx,
      y: wy,
      life: 0.85,
      maxLife: 0.85,
    });
    this._spawnTenebrisSmoke(wx, wy, 18, {
      speedMin: 1.0,
      speedMax: 3.0,
      sizeMin: 0.2,
      sizeMax: 0.42,
      embers: 8,
    });
    this.camera.triggerShake(4.8, 0.14);
    this._spawnFloatingText(wx, wy - 0.78, `${this.aberration.name.toUpperCase()}!`, '#e09eff', true);
    this.hud.log(
      `Summon Aberration! Dark smoke pours from The Tenebris Devoratem — manifesting ${this.aberration.name} (${this.aberration.subtitle}, ${spec.duration || 42}s)!`,
      'combat'
    );
  }

  castMistyStep() {
    if (this.player.isIncapacitated || this.player.heroId !== 'corval') return;
    if (!this._checkSpellUnlocked('mistyStep')) return;
    if (this.player.mistyStepCooldown > 0) return;

    const spec = this.player.hero.abilities.mistyStep;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough mana for ${spec.name}.`, 'danger');
      return;
    }

    this.beginTacticalGroundCast({
      abilityId: 'mistyStep',
      title: 'Misty Step',
      subtitle: 'Left-Click any open floor tile in range to blink · Right-Click / Esc to Cancel',
      range: spec.range || 4.6,
      radius: 0.48,
      color: 'rgba(186, 134, 255, 0.94)',
      fillColor: 'rgba(104, 46, 188, 0.26)',
      requireOpenFloor: true,
      onConfirm: (wx, wy) => this._executeMistyStepAt(wx, wy),
    });
  }

  _executeMistyStepAt(destX, destY) {
    const spec = this.player.hero.abilities.mistyStep;
    if (this.player.mp < spec.cost) return;

    const originX = this.player.x;
    const originY = this.player.y;
    const angle = Math.atan2(destY - originY, destX - originX);

    this.player.mp -= spec.cost;
    this.player.mistyStepCooldown = spec.cooldown * this._consumeCooldownScale();
    this.player.facingAngle = angle;
    this.player.x = destX;
    this.player.y = destY;
    this.player.path = [];
    this.player.grappleTimer = 0;
    this.player.castFlash = 0.2;

    this.effects.push(
      { kind: 'misty_vortex', x: originX, y: originY, life: 0.78, maxLife: 0.78 },
      { kind: 'misty_vortex', x: destX, y: destY, life: 0.78, maxLife: 0.78 },
      { kind: 'smoke_trail', fromX: originX, fromY: originY, x: destX, y: destY, life: 0.4, maxLife: 0.4 }
    );
    this._spawnTenebrisSmoke(originX, originY, 10, { speedMax: 1.9, embers: 5 });
    this._spawnTenebrisSmoke(destX, destY, 10, { speedMax: 2.1, embers: 5 });

    this._refreshVisibility(true);
    this.hud.log('Corval dissolves into charred violet smoke and blinks via Misty Step!', 'system');
  }

  castProtectiveWings() {
    if (this.player.isIncapacitated || this.player.heroId !== 'corval') return;
    if (this.player.shieldCooldown > 0) return;

    const spec = this.player.hero.abilities.protectiveWings;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough mana for ${spec.name}.`, 'danger');
      return;
    }

    const meta = this.player.hasMetamagic;
    this.player.mp -= spec.cost;
    this.player.shieldCooldown = spec.cooldown * this._consumeCooldownScale();
    this.player.shieldTimer = spec.duration + (meta ? 1.5 : 0);
    this.player.shieldCharges = spec.charges + (meta ? 1 : 0);
    this.player.castFlash = 0.2;

    this.effects.push({
      kind: 'shield_flare',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 1.25,
      life: 0.36,
      maxLife: 0.36,
    });
    this._spawnTenebrisSmoke(this.player.x, this.player.y, 10, { speedMax: 1.5, embers: 6 });
    this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'SHIELD WARD', '#d5a8ff', true);
    this.hud.log(
      `A shimmering dark-purple arcane Shield flares around Corval (${this.player.shieldCharges} ward charges)!`,
      'system'
    );
  }

  castEnervation() {
    if (this.player.isIncapacitated || this.player.heroId !== 'corval') return;
    if (!this._checkSpellUnlocked('enervation')) return;
    if (this.player.enervationCooldown > 0) return;

    const spec = this.player.hero.abilities.enervation;
    if (this.player.mp < spec.cost) {
      this.hud.log(`Not enough mana for ${spec.name}.`, 'danger');
      return;
    }

    this.beginTacticalTargetCast({
      abilityId: 'enervation',
      title: 'Enervation',
      subtitle: 'Left-Click a Construct to tether & siphon HP · Right-Click / Esc to Cancel',
      range: spec.range || 6.2,
      color: 'rgba(192, 92, 255, 0.96)',
      onConfirm: (target) => this._executeEnervationOn(target),
    });
  }

  _executeEnervationOn(primary) {
    if (!primary || primary.dead) return;
    const spec = this.player.hero.abilities.enervation;
    if (this.player.mp < spec.cost) return;

    const meta = this.player.hasMetamagic;
    const advBoost = this.player.consumeSilveryAdvantage() ? 1.2 : 1.0;
    this.player.mp -= spec.cost;
    this.player.enervationCooldown = spec.cooldown * this._consumeCooldownScale();
    this.player.facingAngle = Math.atan2(primary.y - this.player.y, primary.x - this.player.x);
    this.player.castFlash = 0.28;

    const targets = [primary];
    if (meta) {
      const second = this._findSecondVisibleEnemy(primary, spec.range || 6.2);
      if (second) targets.push(second);
    }

    let totalDamage = 0;
    for (const foe of targets) {
      let mult = 1.95 * advBoost;
      if (foe.isMindSlivered) mult *= 1.25;
      if (meta) mult *= 1.2;
      const dmg = Math.round(this.player.maxDamage * mult);
      totalDamage += dmg;

      this.effects.push({
        kind: 'enervation_beam',
        x: foe.x,
        y: foe.y,
        target: foe,
        life: 0.85,
        maxLife: 0.85,
      });
      this.effects.push({
        kind: 'siphon_orb',
        x: foe.x,
        y: foe.y,
        fromX: foe.x,
        fromY: foe.y,
        life: 0.5,
        maxLife: 0.5,
      });
      this._spawnTenebrisSmoke(foe.x, foe.y, 10, { speedMax: 1.8, embers: 5 });
      this._damageEnemy(foe, dmg, true, 'necrotic');
    }

    const healed = this.player.heal(Math.min(22, Math.round(totalDamage * 0.35)));
    if (healed > 0) {
      this._spawnFloatingText(this.player.x, this.player.y - 0.65, `+${healed} HP`, '#df9eff', true);
    }
    this.camera.triggerShake(4.5, 0.14);

    this.hud.log(
      targets.length > 1
        ? `Twinned Enervation tethers ${targets.length} constructs in dark smoke (drained +${healed} HP)!`
        : `Enervation lashes ${primary.name} with inky purple smoke${healed > 0 ? ` (+${healed} HP)` : ''}!`,
      'combat'
    );
  }

  castMetamagic() {
    if (this.player.isIncapacitated || this.player.heroId !== 'corval') return;
    if (!this._checkSpellUnlocked('metamagic')) return;
    if (this.player.metamagicCooldown > 0) return;

    const spec = this.player.hero.abilities.metamagic;
    if (this.player.sp < spec.spCost) {
      this.hud.log(`Need ${spec.spCost} Sorcery Points for Metamagic (drink a Mana Vial or cull constructs).`, 'danger');
      return;
    }

    this.player.sp -= spec.spCost;
    this.player.metamagicTimer = spec.duration;
    this.player.metamagicCooldown = spec.cooldown;
    // Quickened Spell immediately shaves 45% off any active spell cooldowns
    this.player.novaCooldown *= 0.55;
    this.player.shoveCooldown *= 0.55;
    this.player.mistyStepCooldown *= 0.55;
    this.player.shieldCooldown *= 0.55;
    this.player.enervationCooldown *= 0.55;

    this._spawnTenebrisSmoke(this.player.x, this.player.y, 14, {
      speedMin: 0.8,
      speedMax: 2.4,
      embers: 10,
    });
    this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'METAMAGIC!', '#e396ff', true);
    this.hud.log(
      'The Tenebris Devoratem blazes with dark smoke — Twinned & Quickened Metamagic active (6s)!',
      'loot'
    );
  }

  interactNearby(allowProximityFallback = false) {
    if (this.player.isIncapacitated || this.hud.isAnyModalOpen()) return;

    const hovered = this._getHoveredInteractable();
    if (hovered) {
      if (hovered.kind === 'merchant') {
        this._openMerchantShop();
      } else if (hovered.kind === 'searchable') {
        this._searchContainer(hovered.searchable);
      } else if (hovered.kind === 'door') {
        this._toggleDoorAt(hovered.x, hovered.y);
      } else if (hovered.kind === 'wall_crack') {
        if (this.player.isTinyWildShaped) {
          this._spawnFloatingText(hovered.x + 0.5, hovered.y + 0.1, 'WALK STRAIGHT THROUGH!', '#9bf5a8', false);
        } else if (this.player.hero.canCrackBypass) {
          this.castTinyWildShape('spider');
        } else {
          this._spawnFloatingText(hovered.x + 0.5, hovered.y + 0.1, 'TOO NARROW', '#d4c8aa', false);
          this.hud.log('This narrow crack in the masonry is far too small for a full-sized adventurer.', 'system');
        }
      } else if (hovered.kind === 'statue') {
        this._interactStatue(hovered.statue);
      } else if (hovered.kind === 'secret_vault') {
        this._interactSecretVault(hovered.vault);
      } else if (hovered.kind === 'stairs_down') {
        this._descendLevel();
      } else if (hovered.kind === 'stairs_up') {
        this._ascendLevel();
      }
      return;
    }

    // Keyboard E requires cursor to be on the interactable; only the HUD E button uses proximity fallback
    if (!allowProximityFallback) return;

    if (this._isNearMerchant(2.15)) {
      this._openMerchantShop();
      return;
    }

    const nearbyVault = this._findNearestSecretVault(2.1);
    if (nearbyVault) {
      this._interactSecretVault(nearbyVault);
      return;
    }

    const nearbyStatue = this._findNearestStatue(2.1);
    if (nearbyStatue) {
      this._interactStatue(nearbyStatue);
      return;
    }

    const searchable = this._findNearestSearchable(1.85);
    if (searchable) {
      this._searchContainer(searchable);
      return;
    }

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
    }
  }

  _findNearestStatue(maxDist = 2.1) {
    if (!this.map || !this.map.statues || this.map.statues.length === 0) return null;
    let best = null;
    let bestDist = Infinity;
    for (const st of this.map.statues) {
      if (!this.map.inBounds(st.x, st.y) || this.map.visible[this.map.idx(st.x, st.y)] !== 1) continue;
      const d = Math.hypot(st.cx - this.player.x, st.cy - this.player.y);
      if (d <= maxDist && d < bestDist) {
        bestDist = d;
        best = st;
      }
    }
    return best;
  }

  _revealAreaOnAutomap(cx, cy, radius = 4) {
    if (!this.map) return;
    const minX = Math.max(0, Math.floor(cx - radius));
    const maxX = Math.min(this.map.width - 1, Math.ceil(cx + radius));
    const minY = Math.max(0, Math.floor(cy - radius));
    const maxY = Math.min(this.map.height - 1, Math.ceil(cy + radius));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= radius + 0.4) {
          this.map.explored[this.map.idx(x, y)] = 1;
        }
      }
    }
    this._visibilityVersion++;
  }

  _interactStatue(st) {
    if (!st || this.player.isIncapacitated) return;
    this.player.path = [];

    if (st.kind === 'shrine_offering') {
      const d = st.deity;
      if (st.used) {
        this.hud.log(`The Shrine of ${d.name} (${d.title}) rests peacefully — your offering has already been honored.`, 'default');
        return;
      }
      if (this.player.gold < st.cost) {
        this._spawnFloatingText(st.cx, st.cy - 0.55, `NEED ${st.cost}G`, '#f4c86a', false);
        this.hud.log(
          `Shrine of ${d.name} (${d.title}): Place ${st.cost} Gold in the stone bowl for a blessing (${d.blessingDesc}).`,
          'system'
        );
        return;
      }

      this.player.gold -= st.cost;
      st.used = true;
      this.effects.push({
        kind: 'rest_glow',
        x: st.cx,
        y: st.cy,
        maxRadius: 2.1,
        life: 0.78,
        maxLife: 0.78,
      });

      if (d.id === 'oghma') {
        this._awardXp(45);
        for (const r of this.map.rooms) {
          if (Math.hypot(r.cx - st.cx, r.cy - st.cy) <= 18) {
            this._revealAreaOnAutomap(r.cx, r.cy, Math.max(r.w, r.h) * 0.65);
          }
        }
        this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'OGHMA’S INSIGHT! +45 XP', d.accent, true);
        this.hud.log('Blessing of Oghma: +45 XP and nearby chambers are charted onto your automap!', 'loot');
      } else if (d.id === 'deneir') {
        const mpGain = Math.round(this.player.maxMp * 0.35);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + mpGain);
        const renownRes = this.player.addRenown(15);
        this._spawnFloatingText(this.player.x, this.player.y - 0.72, `DENEIR’S GRACE! +${mpGain} MP`, d.accent, true);
        this.hud.log(
          `Blessing of Deneir: Restored +${mpGain} MP and earned +15 Avowed Renown${renownRes.rankedUp ? ` (Rank: ${renownRes.rankTitle}!)` : ''}.`,
          'loot'
        );
      } else if (d.id === 'gond') {
        this.player.novaCooldown = 0;
        this.player.shoveCooldown = 0;
        this.player.mistyStepCooldown = 0;
        this.player.shieldCooldown = 0;
        this.player.enervationCooldown = 0;
        this.player.metamagicCooldown = 0;
        this.player.k9DeployCooldown = 0;
        this.player.k9MountCooldown = 0;
        this.player.doubleTapCooldown = 0;
        this.player.brandingShotCooldown = 0;
        this.player.fieldRepairCooldown = 0;
        this.player.barrageCooldown = 0;
        for (const k of Object.keys(this.player.cooldowns)) this.player.cooldowns[k] = 0;
        this.player.grantTempHp(24);
        this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'GOND’S TEMPER! +24 TEMP', d.accent, true);
        this.hud.log('Blessing of Gond: All ability cooldowns reset and +24 Temp HP forged!', 'loot');
      } else if (d.id === 'milil') {
        const hpGain = Math.round(this.player.maxHp * 0.3);
        const mpGain = Math.round(this.player.maxMp * 0.3);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + hpGain);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + mpGain);
        this._spawnFloatingText(this.player.x, this.player.y - 0.72, `MILIL’S CHORD! +${hpGain} HP`, d.accent, true);
        this.hud.log(`Blessing of Milil: A soft harp chord restores +${hpGain} HP and +${mpGain} MP!`, 'loot');
      } else if (d.id === 'mystra') {
        const mpGain = Math.round(this.player.maxMp * 0.5);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + mpGain);
        let extra = '';
        if (this.player.maxSp > 0) {
          this.player.sp = Math.min(this.player.maxSp, this.player.sp + 2);
          extra = ' & +2 Sorcery Points';
        } else if (this.player.maxWildShapes > 0) {
          this.player.wildShapes = Math.min(this.player.maxWildShapes, this.player.wildShapes + 1);
          const wsName = this.player.hero.wildShapeLabel || 'Wild Shape';
          extra = ` & +1 ${wsName}`;
        }
        this._spawnFloatingText(this.player.x, this.player.y - 0.72, `MYSTRA’S WEAVE! +${mpGain} MP`, d.accent, true);
        this.hud.log(`Blessing of Mystra: Restored +${mpGain} MP${extra}!`, 'loot');
      } else if (d.id === 'waukeen') {
        const goldReturn = 45;
        this.player.gold += goldReturn;
        let gift = '1 Health Potion';
        if (Math.random() < 0.45) {
          this.player.rations += 1;
          gift = '1 Travel Ration';
        } else {
          this.player.hpPotions = Math.min(9, this.player.hpPotions + 1);
        }
        this._spawnFloatingText(this.player.x, this.player.y - 0.72, `WAUKEEN’S BOON! +${goldReturn}G`, d.accent, true);
        this.hud.log(`Blessing of Waukeen: Golden coins multiply (+${goldReturn} Gold & ${gift})!`, 'loot');
      } else if (d.id === 'savras') {
        this.player.grantTempHp(20);
        for (const s of this.map.searchables || []) {
          if (s.rewardKind === 'tome' || s.rewardKind === 'key') {
            this._revealAreaOnAutomap(s.cx, s.cy, 4.2);
          }
        }
        for (const lock of this.map.lockedDoors ? this.map.lockedDoors.values() : []) {
          this._revealAreaOnAutomap(lock.x + 0.5, lock.y + 0.5, 4.2);
        }
        this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'SAVRAS’S SIGHT! +20 TEMP', d.accent, true);
        this.hud.log(
          'Blessing of Savras: A crystalline vision reveals hidden Lost Volumes and locked vaults on your automap (+20 Temp HP)!',
          'loot'
        );
      }
      return;
    }

    if (st.kind === 'wayfinder') {
      const vault = (this.map.secretVaults || []).find((v) => v.id === st.secretVaultId) || null;
      if (vault) {
        this._revealAreaOnAutomap(vault.cx, vault.cy, 3.6);
        if (!vault.discovered) {
          vault.discovered = true;
          st.used = true;
          this._awardXp(20);
          this._spawnFloatingText(st.cx, st.cy - 0.65, `SECRET CACHE ${st.dirLabel.toUpperCase()}!`, '#ffe066', true);
          this.effects.push({
            kind: 'rest_glow',
            x: st.cx,
            y: st.cy,
            maxRadius: 1.9,
            life: 0.7,
            maxLife: 0.7,
          });
          this.hud.log(
            `Wayfinder Sage Statue: The hooded sage’s gesture breaks a hidden illusion ${st.dirLabel} in ${vault.roomName}! A concealed Avowed strongbox has been revealed and marked on your automap.`,
            'loot'
          );
        } else if (vault.opened) {
          this.hud.log(
            `Wayfinder Sage Statue: Points ${st.dirLabel} toward ${vault.roomName}, where you already claimed the hidden Avowed strongbox.`,
            'default'
          );
        } else {
          this.hud.log(
            `Wayfinder Sage Statue: Points ${st.dirLabel} toward the revealed Avowed strongbox in ${vault.roomName} (marked in gold on your automap).`,
            'system'
          );
        }
      } else {
        this._revealAreaOnAutomap(st.targetX, st.targetY, 4.5);
        st.used = true;
        this.hud.log(
          `Wayfinder Sage Statue: The hooded sage’s outstretched hand points ${st.dirLabel}.`,
          'system'
        );
      }
      return;
    }

    if (st.kind === 'vigil_lantern') {
      if (st.used) {
        this.hud.log('The Vigil Lantern’s flame burns low; its restorative warmth has already been spent.', 'default');
        return;
      }
      st.used = true;
      const hpGain = Math.min(20, Math.round(this.player.maxHp - this.player.hp));
      const mpGain = Math.min(20, Math.round(this.player.maxMp - this.player.mp));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      this.player.mp = Math.min(this.player.maxMp, this.player.mp + 20);
      this.player.grappleTimer = 0;
      this.player.stunTimer = 0;
      this.effects.push({
        kind: 'rest_glow',
        x: st.cx,
        y: st.cy,
        maxRadius: 1.8,
        life: 0.65,
        maxLife: 0.65,
      });
      this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'VIGIL WARMTH! +20 HP/MP', '#ffcf76', true);
      this.hud.log(
        `Vigil Lantern Statue: You steady your breath beside the hooded lantern (+${hpGain} HP, +${mpGain} MP restored).`,
        'system'
      );
      return;
    }

    // Memorial Avowed statue plaque
    if (!st.used) {
      st.used = true;
      this._awardXp(10);
      this._spawnFloatingText(st.cx, st.cy - 0.6, '+10 XP', '#e6d4a8', false);
    }
    this.hud.log(`Avowed Statue Plaque: ${st.plaque}`, 'system');
  }

  _findNearestSecretVault(maxDist = 2.15) {
    if (!this.map || !this.map.secretVaults || this.map.secretVaults.length === 0) return null;
    let best = null;
    let bestDist = maxDist;
    for (const v of this.map.secretVaults) {
      if (!v.discovered || v.opened) continue;
      const d = Math.hypot(v.cx - this.player.x, v.cy - this.player.y);
      if (d < bestDist && this._hasClearLine(this.player.x, this.player.y, v.cx, v.cy)) {
        bestDist = d;
        best = v;
      }
    }
    return best;
  }

  _interactSecretVault(vault) {
    if (!vault || !vault.discovered) return;
    if (vault.opened) {
      this.hud.log('This hidden Avowed strongbox has already been emptied.', 'default');
      return;
    }
    vault.opened = true;
    const gold = vault.gold || 60;
    this.player.gold += gold;
    const renownRes = this.player.addRenown(15);
    this._awardXp(25);

    let bonusLabel = '1 Health Potion';
    if (vault.bonusKind === 'mp_potion') {
      this.player.mpPotions = Math.min(9, this.player.mpPotions + 1);
      bonusLabel = '1 Mana Potion';
    } else if (vault.bonusKind === 'ration') {
      this.player.rations += 1;
      bonusLabel = '1 Travel Ration';
    } else {
      this.player.hpPotions = Math.min(9, this.player.hpPotions + 1);
    }

    this.effects.push({
      kind: 'rest_glow',
      x: vault.cx,
      y: vault.cy,
      maxRadius: 2.0,
      life: 0.72,
      maxLife: 0.72,
    });
    this._spawnFloatingText(vault.cx, vault.cy - 0.55, `SECRET VAULT! +${gold}G`, '#ffe066', true);
    this.hud.log(
      `Hidden Avowed Strongbox (${vault.roomName}): Unsealed a secret cache containing ${gold} Gold, ${bonusLabel}, +15 Avowed Renown & +25 XP${renownRes.rankedUp ? ` (Rank: ${renownRes.rankTitle}!)` : ''}!`,
      'loot'
    );
    if (renownRes.rankedUp) {
      this._spawnFloatingText(
        this.player.x,
        this.player.y - 0.9,
        `AVOWED RANK: ${renownRes.rankTitle.toUpperCase()}!`,
        '#ffe596',
        true
      );
    }
  }

  _isNearMerchant(maxDist = 2.15) {
    if (!this.map || !this.map.merchant) return false;
    const m = this.map.merchant;
    const dist = Math.hypot(m.x - this.player.x, m.y - this.player.y);
    if (dist > maxDist) return false;
    return this._hasClearLine(this.player.x, this.player.y, m.x, m.y);
  }

  _openMerchantShop() {
    if (!this.map || !this.map.merchant || this.player.isIncapacitated) return;
    this.player.path = [];
    this.player.targetEnemy = null;

    const openNow = () => {
      this.hud.openShopModal(this.player, this.map.merchant, (itemId) => this.buyShopItem(itemId));
    };

    if (!this.playedCutscenes.has('meet_modron')) {
      this._playCutsceneOnce('meet_modron', openNow);
    } else {
      openNow();
    }
  }

  buyShopItem(itemId) {
    const merchant = this.map && this.map.merchant;
    if (!merchant || !this.player || this.player.isIncapacitated) return false;

    const item = MODRON_SHOP_ITEMS.find((entry) => entry.id === itemId);
    if (!item) return false;

    const price = getShopItemPrice(item, this.player.shopUpgrades);
    if (this.player.gold < price) {
      this.hud.renderShopItems(
        this.player,
        merchant,
        (id) => this.buyShopItem(id),
        `“INSUFFICIENT COINAGE. ${price} GOLD REQUIRED FOR ${item.name.toUpperCase()}.”`
      );
      return false;
    }

    if (item.kind === 'upgrade') {
      const tier = (this.player.shopUpgrades && this.player.shopUpgrades[item.upgradeKey]) || 0;
      if (tier >= item.maxLevel) return false;

      this.player.gold -= price;
      this.player.shopUpgrades[item.upgradeKey] = tier + 1;

      if (item.upgradeKey === 'maxHp') {
        this.player.maxHp += 12;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12);
        this._spawnFloatingText(this.player.x, this.player.y - 0.65, '+12 MAX HP', '#f07474', true);
      } else if (item.upgradeKey === 'maxMp') {
        this.player.maxMp += 15;
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + 15);
        this._spawnFloatingText(this.player.x, this.player.y - 0.65, '+15 MAX MP', '#7ab8ff', true);
      } else if (item.upgradeKey === 'damage') {
        this.player.minDamage += 2;
        this.player.maxDamage += 2;
        this._spawnFloatingText(this.player.x, this.player.y - 0.65, '+2 DAMAGE', '#f4d37c', true);
      }
      this.hud.log(`Purchased ${item.name} from Monodrone-417 (-${price}g).`, 'loot');
    } else {
      const remaining = (merchant.stock && merchant.stock[item.id]) || 0;
      if (remaining <= 0) return false;

      this.player.gold -= price;
      merchant.stock[item.id] = remaining - 1;

      if (item.id === 'hp_potion') {
        this.player.hpPotions += 1;
        this._spawnFloatingText(this.player.x, this.player.y - 0.55, '+1 HP Vial', '#f26a6a', false);
      } else if (item.id === 'mp_potion') {
        this.player.mpPotions += 1;
        this._spawnFloatingText(this.player.x, this.player.y - 0.55, '+1 MP Vial', '#6aaeff', false);
      } else if (item.id === 'ration') {
        this.player.rations += 1;
        this._spawnFloatingText(this.player.x, this.player.y - 0.55, '+1 Ration', '#f2d59b', false);
      } else if (item.id === 'key') {
        this.player.keys += 1;
        this._spawnFloatingText(this.player.x, this.player.y - 0.55, '+1 IRON KEY', '#ffe488', true);
      }
      this.hud.log(`Purchased ${item.name} from Monodrone-417 (-${price}g).`, 'loot');
    }

    this.hud.renderShopItems(
      this.player,
      merchant,
      (id) => this.buyShopItem(id),
      `“TRANSACTION LOGGED: ${item.name.toUpperCase()} TRANSFERRED (-${price}G). ORDER MAINTAINED.”`
    );
    return true;
  }

  _findOrrinStandSpot() {
    const px = this.player.tileX;
    const py = this.player.tileY;
    const offsets = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [dx, dy] of offsets) {
      const tx = px + dx;
      const ty = py + dy;
      if (!this.map.inBounds(tx, ty)) continue;
      if (this.map.getTile(tx, ty) === TILE.FLOOR) {
        return { x: tx + 0.5, y: ty + 0.5 };
      }
    }
    return { x: this.player.x, y: this.player.y };
  }

  _advanceTimeForResurrection() {
    // While Orrin slowly shuffles down from the Inner Ward, nearby constructs wander off
    // (preventing instant spawn-kills) and any surviving Brood Nest may hatch a hatchling.
    const farFloorSpots = [];
    for (let y = 1; y < this.map.height - 1; y++) {
      for (let x = 1; x < this.map.width - 1; x++) {
        if (this.map.getTile(x, y) !== TILE.FLOOR) continue;
        const zone = this.map.getZoneAt(x, y);
        if (zone && (zone.lockedVault || zone.keyVault)) continue;
        if (this.map.collidesWithSolid(x + 0.5, y + 0.5, 0.35)) continue;
        const d = Math.hypot(x + 0.5 - this.player.x, y + 0.5 - this.player.y);
        if (d >= 5.0 && d <= 16.0) {
          farFloorSpots.push({ x: x + 0.5, y: y + 0.5 });
        }
      }
    }

    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      enemy.alerted = false;
      enemy.enragedTimer = 0;
      enemy.attackCooldown = 1.6;
      enemy.path = [];
      enemy.repathTimer = 0;
      const dist = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (dist < 4.2 && farFloorSpots.length > 0) {
        const dest = farFloorSpots[Math.floor(Math.random() * farFloorSpots.length)];
        enemy.x = dest.x;
        enemy.y = dest.y;
      }
    }

    // Passage of time: 1 surviving distant Brood Nest hatches a Kiddywidget if under cap
    const activeNest = this.nests.find(
      (n) =>
        !n.dead &&
        n.spawnedTotal < n.maxSpawns &&
        Math.hypot(n.x - this.player.x, n.y - this.player.y) >= 4.5
    );
    if (activeNest) {
      const nx = Math.floor(activeNest.x);
      const ny = Math.floor(activeNest.y);
      for (let dy = -1; dy <= 1; dy++) {
        let hatched = false;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const tx = nx + dx;
          const ty = ny + dy;
          if (
            this.map.inBounds(tx, ty) &&
            this.map.getTile(tx, ty) === TILE.FLOOR &&
            !this.map.collidesWithSolid(tx + 0.5, ty + 0.5, 0.24)
          ) {
            const hatchling = new Enemy(tx + 0.5, ty + 0.5, 'kiddywidget', this.depth);
            hatchling.xpValue = Math.max(4, Math.round(hatchling.xpValue * 0.5));
            this.enemies.push(hatchling);
            activeNest.spawnedTotal += 1;
            hatched = true;
            break;
          }
        }
        if (hatched) break;
      }
    }
  }

  resurrectWithOrrin() {
    if (!this.player || !this.player.dead) return false;
    const cost = getResurrectionCost(this.depth, this.player.resurrections || 0);
    if (this.player.gold < cost) return false;

    this.player.gold -= cost;
    this.player.reviveInPlace();
    this._relocateOutOfObstacle();
    this._lastKillerName = '';
    this.projectiles = [];
    this.pendingRays = [];

    this._advanceTimeForResurrection();

    const orrinSpot = this._findOrrinStandSpot();
    this.orrinNpc = {
      kind: 'orrin',
      name: 'Avowed Adjutant Orrin Glass',
      x: orrinSpot.x,
      y: orrinSpot.y,
      facingAngle: Math.atan2(this.player.y - orrinSpot.y, this.player.x - orrinSpot.x),
      life: 7.5,
      maxLife: 7.5,
    };

    this.effects.push({
      kind: 'rest_glow',
      x: this.player.x,
      y: this.player.y,
      maxRadius: 2.1,
      life: 0.95,
      maxLife: 0.95,
    });
    this._spawnFloatingText(
      this.player.x,
      this.player.y - 0.72,
      'RESURRECTED! (50% HP/MP)',
      '#f8dc8c',
      true
    );
    this.hud.log(
      `Time passes as Avowed Adjutant Orrin Glass slowly shuffles down from the Inner Ward and resurrects ${this.player.hero.name} in Deneir’s name (-${cost}g; revived at 50% HP & 50% MP).`,
      'loot'
    );

    if (this.player.resurrections === 1) {
      this._playCutsceneOnce('orrin_resurrect');
    } else {
      this.hud.log(
        'Orrin Glass adjusts his spectacles: “Eh? Fell again? Speak up next time—my knees aren’t getting any younger!”',
        'system'
      );
    }

    this._refreshVisibility(true);
    return true;
  }

  _toggleDoorAt(tx, ty) {
    if (this.map.isCrushedDoor(tx, ty)) {
      this.player.path = [];
      this._spawnFloatingText(tx + 0.5, ty + 0.2, 'BLOCKED BY RUBBLE', '#d9b58c', true);
      this.hud.log(
        'Collapsed slate and splintered timber crush this doorway shut. Check adjoining rooms for an ancient Avowed secret passage!',
        'system'
      );
      return;
    }

    const lock = this.map.getDoorLock(tx, ty);
    if (lock) {
      this.player.path = [];
      if (lock.kind === 'key') {
        if (this.player.keys > 0) {
          this.player.keys -= 1;
          this.map.unlockDoor(tx, ty);
          this._refreshVisibility(true);
          this.effects.push({
            kind: 'rest_glow',
            x: tx + 0.5,
            y: ty + 0.5,
            maxRadius: 1.5,
            life: 0.55,
            maxLife: 0.55,
          });
          this._spawnFloatingText(tx + 0.5, ty + 0.2, 'UNLOCKED WITH KEY!', '#ffe488', true);
          this.hud.log(`Unlocked ${lock.roomName} with an Avowed Iron Key!`, 'loot');
        } else {
          this._spawnFloatingText(tx + 0.5, ty + 0.2, 'LOCKED (IRON KEY)', '#f4d37c', true);
          this.hud.log(
            `The heavy iron door to ${lock.roomName} is locked. Search chests, desks, or bookcases on this level for an Avowed Iron Key.`,
            'system'
          );
        }
        return;
      }
      if (lock.kind === 'riddle' && this.currentZone && this.currentZone.name === lock.roomName) {
        this.map.unlockDoor(tx, ty);
        this._refreshVisibility(true);
        this.effects.push({
          kind: 'rest_glow',
          x: tx + 0.5,
          y: ty + 0.5,
          maxRadius: 1.5,
          life: 0.5,
          maxLife: 0.5,
        });
        this._spawnFloatingText(tx + 0.5, ty + 0.2, 'UNLATCHED FROM INSIDE!', '#9bf5a8', true);
        this.hud.log(`Unlatched the warded door to ${lock.roomName} from the inside!`, 'loot');
        return;
      }
      this._openLockedDoor(lock);
      return;
    }

    if (this.map.getTile(tx, ty) === TILE.DOOR_OPEN) {
      const playerCenterInside = this.player.tileX === tx && this.player.tileY === ty;
      const enemyBlocks = this.enemies.some((e) => {
        if (e.dead) return false;
        const r = e.radius || 0.25;
        return e.x + r > tx && e.x - r < tx + 1 && e.y + r > ty && e.y - r < ty + 1;
      });
      if (playerCenterInside) {
        this.hud.log('Step out of the doorway to close the door.', 'default');
        return;
      }
      if (enemyBlocks) {
        this.hud.log('Something blocks the doorway.', 'default');
        return;
      }
    }

    const result = this.map.toggleDoor(tx, ty);
    if (result) {
      if (result === 'closed') {
        // Gently slide the player's collision edge just clear of the closed door frame
        if (this.player._collides(this.player.x, this.player.y, this.map)) {
          const cleared = this._nudgeEntityClearOfDoor(this.player, tx, ty);
          if (!cleared) {
            // Defensive fallback: never allow closing a door to trap the player
            this.map.setTile(tx, ty, TILE.DOOR_OPEN);
            this.hud.log('Step back slightly to close the door.', 'default');
            return;
          }
        }
        if (this.companion && !this.companion.dead && this.companion._collides(this.companion.x, this.companion.y, this.map)) {
          this._nudgeEntityClearOfDoor(this.companion, tx, ty);
        }
      }
      this._refreshVisibility(true);
      this.hud.log(
        result === 'opened' ? 'The heavy slate door swings open.' : 'You pull the slate door shut.',
        'default'
      );
    }
  }

  _nudgeEntityClearOfDoor(entity, tx, ty) {
    const pad = (entity.radius || 0.23) + 0.04;
    const candidates = [];
    // Push out along whichever side of the door tile the entity is already standing on
    if (entity.x < tx) {
      candidates.push([tx - pad, entity.y]);
    } else if (entity.x >= tx + 1) {
      candidates.push([tx + 1 + pad, entity.y]);
    }
    if (entity.y < ty) {
      candidates.push([entity.x, ty - pad]);
    } else if (entity.y >= ty + 1) {
      candidates.push([entity.x, ty + 1 + pad]);
    }
    // Diagonal corner clearance fallback
    const pushX = entity.x < tx + 0.5 ? tx - pad : tx + 1 + pad;
    const pushY = entity.y < ty + 0.5 ? ty - pad : ty + 1 + pad;
    candidates.push([pushX, entity.y], [entity.x, pushY], [pushX, pushY]);

    for (const [nx, ny] of candidates) {
      if (!entity._collides(nx, ny, this.map)) {
        entity.x = nx;
        entity.y = ny;
        return true;
      }
    }
    return false;
  }

  _openLockedDoor(lock) {
    this.hud.openRiddleModal(lock, this.player, {
      onConsultBooks: () => {
        this.openBookReader();
      },
      onCrackBypass: (beastKind = 'spider') => {
        this._startCrackBypass(lock, beastKind);
      },
      onAnswer: (choiceIdx) => {
        if (choiceIdx === lock.riddle.answerIndex) {
          this.map.unlockDoor(lock.x, lock.y);
          this.hud.closeBookModal();
          this.hud.closeRiddleModal();
          this._refreshVisibility(true);
          this.effects.push({
            kind: 'rest_glow',
            x: lock.x + 0.5,
            y: lock.y + 0.5,
            maxRadius: 1.7,
            life: 0.65,
            maxLife: 0.65,
          });
          this._spawnFloatingText(
            lock.x + 0.5,
            lock.y + 0.2,
            lock.secret ? 'PASSAGE UNSEALED!' : 'WARD UNSEALED!',
            '#9be2ff',
            true
          );
          this.hud.log(lock.riddle.successText, 'loot');
          const renownRes = this.player.addRenown(10);
          this._awardXp(15);
          if (renownRes.rankedUp) {
            this._spawnFloatingText(
              this.player.x,
              this.player.y - 0.9,
              `RANK: ${renownRes.rankTitle.toUpperCase()}`,
              '#ffe28a',
              true
            );
            this.hud.log(`Avowed Standing Raised: ${renownRes.rankTitle}!`, 'loot');
          }
        } else {
          // Non-lethal ancient Avowed ward spark for a wrong guess
          const shock = Math.min(6, Math.max(0, Math.floor(this.player.hp) - 1));
          if (shock > 0) {
            this.player.hp -= shock;
            this.player.hitFlash = 0.16;
          }
          this.camera.triggerShake(3.5, 0.12);
          this.hud.showRiddleFeedback(
            this.player.hero.illiterate
              ? `Wrong guess! The ward zaps Solana (-${shock} HP). Shift into Tiny Spider or Rat above and walk straight through the highlighted wall crack beside this door!`
              : shock > 0
                ? `Incorrect! The ancient Avowed ward jolts you (-${shock} HP). Press B or click "Consult Recovered Books" to review Candlekeep lore you have found.`
                : 'Incorrect! Press B or click "Consult Recovered Books" to check recovered Candlekeep volumes for clues.'
          );
          this.hud.log('The ancient Avowed ward rejects the false answer with a sharp arcane spark.', 'danger');
        }
      },
    });
  }

  _startCrackBypass(lock, beastKind = 'spider') {
    if (!lock || !this.player || this.player.isIncapacitated) return;
    if (this.player.isTinyWildShaped) {
      this.hud.closeBookModal();
      this.hud.closeRiddleModal();
      this._spawnFloatingText(this.player.x, this.player.y - 0.65, 'WALK THROUGH THE WALL CRACK!', '#9bf5a8', true);
      this.hud.log('Already in Tiny Beast form — scuttle straight through the highlighted Wall Crack beside the door!', 'system');
      return;
    }
    if (this.player.maxWildShapes > 0 && this.player.wildShapes < 1) {
      this.hud.showRiddleFeedback(
        'No Wild Shape charges left! Take a Short Rest (R) with a Travel Ration to recharge, or guess the ward below.'
      );
      return;
    }
    this.hud.closeBookModal();
    this.hud.closeRiddleModal();
    this.castTinyWildShape(beastKind);
  }

  _hasClearLine(x0, y0, x1, y1) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(4, Math.ceil(dist * 8));
    let prevTx = Math.floor(x0);
    let prevTy = Math.floor(y0);

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      const tx = Math.floor(sx);
      const ty = Math.floor(sy);
      if (tx === prevTx && ty === prevTy) continue;

      if (blocksSightTile(this.map.getTile(tx, ty))) return false;
      // Prevent reaching diagonally through a solid wall corner
      if (tx !== prevTx && ty !== prevTy) {
        if (
          blocksSightTile(this.map.getTile(tx, prevTy)) &&
          blocksSightTile(this.map.getTile(prevTx, ty))
        ) {
          return false;
        }
      }
      prevTx = tx;
      prevTy = ty;
    }
    return true;
  }

  _canReachSearchable(s, maxDist) {
    if (!s || s.searched) return null;
    // Closest point on the searchable furniture's actual tight visual hitbox
    const minX = s.hitbox ? s.hitbox.minX : s.x + (s.offsetX || 0);
    const maxX = s.hitbox ? s.hitbox.maxX : s.x + s.w + (s.offsetX || 0);
    const minY = s.hitbox ? s.hitbox.minY : s.y + (s.offsetY || 0);
    const maxY = s.hitbox ? s.hitbox.maxY : s.y + s.h + (s.offsetY || 0);
    const clampedX = Math.max(minX, Math.min(this.player.x, maxX));
    const clampedY = Math.max(minY, Math.min(this.player.y, maxY));
    const d = Math.hypot(this.player.x - clampedX, this.player.y - clampedY);
    if (d > maxDist) return null;

    // Furniture footprint must itself be visible in current FOV (never through walls)
    let visible = false;
    for (let fy = s.y; fy < s.y + s.h && !visible; fy++) {
      for (let fx = s.x; fx < s.x + s.w && !visible; fx++) {
        if (this.map.inBounds(fx, fy) && this.map.visible[this.map.idx(fx, fy)] === 1) {
          visible = true;
        }
      }
    }
    if (!visible) return null;

    // Pull target point 0.05 tiles back toward player so ray stops cleanly on the floor edge
    const pull = d > 0.06 ? (d - 0.05) / d : 0;
    const edgeX = this.player.x + (clampedX - this.player.x) * pull;
    const edgeY = this.player.y + (clampedY - this.player.y) * pull;
    if (blocksSightTile(this.map.getTile(Math.floor(edgeX), Math.floor(edgeY)))) {
      return null;
    }
    if (!this._hasClearLine(this.player.x, this.player.y, edgeX, edgeY)) {
      return null;
    }
    return d;
  }

  _findNearestSearchable(maxDist) {
    if (!this.map || !this.map.searchables) return null;
    let best = null;
    let bestDist = maxDist;
    for (const s of this.map.searchables) {
      const d = this._canReachSearchable(s, bestDist);
      if (d !== null && d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  _findAmbushSpawnPoint(s) {
    const candidates = [];
    for (let ty = s.y - 1; ty <= s.y + s.h; ty++) {
      for (let tx = s.x - 1; tx <= s.x + s.w; tx++) {
        // Skip interior tiles occupied by the furniture itself
        if (tx >= s.x && tx < s.x + s.w && ty >= s.y && ty < s.y + s.h) continue;
        if (!this.map.inBounds(tx, ty)) continue;
        if (this.map.getTile(tx, ty) !== TILE.FLOOR) continue;
        const cx = tx + 0.5;
        const cy = ty + 0.5;
        if (!this._hasClearLine(this.player.x, this.player.y, cx, cy)) continue;
        const dPlayer = Math.hypot(cx - this.player.x, cy - this.player.y);
        candidates.push({ x: cx, y: cy, dPlayer });
      }
    }
    if (candidates.length > 0) {
      // Prefer a clear adjacent floor tile close to the player without stacking directly on top
      candidates.sort((a, b) => Math.abs(a.dPlayer - 0.95) - Math.abs(b.dPlayer - 0.95));
      return candidates[0];
    }
    return { x: this.player.tileX + 0.5, y: this.player.tileY + 0.5 };
  }

  _searchContainer(s) {
    if (!s || s.searched) return;
    s.searched = true;

    if (s.rewardKind === 'tome' && s.tome) {
      this.hud.log(`You uncover a false compartment inside the ${s.label}!`, 'system');
      this._collectTome(s.tome, s.cx, s.cy);
      return;
    }

    if (s.rewardKind === 'key') {
      this.player.keys += 1;
      this._spawnFloatingText(s.cx, s.cy - 0.35, '+1 IRON KEY', '#ffe488', true);
      this.hud.log(
        `Searched the ${s.label} — found an Avowed Iron Key (unlocks a locked iron door on this level)!`,
        'loot'
      );
      return;
    }

    if (s.rewardKind === 'ration') {
      this.player.rations += 1;
      this._spawnFloatingText(s.cx, s.cy - 0.35, '+1 Ration', '#f2d59b', false);
      this.hud.log(`Searched the ${s.label} — recovered Travel Rations.`, 'loot');
      return;
    }

    if (s.rewardKind === 'hp_potion') {
      this.player.hpPotions += 1;
      this._spawnFloatingText(s.cx, s.cy - 0.35, '+1 HP Vial', '#f26a6a', false);
      this.hud.log(`Searched the ${s.label} — found a Health Potion.`, 'loot');
      return;
    }

    if (s.rewardKind === 'mp_potion') {
      this.player.mpPotions += 1;
      this._spawnFloatingText(s.cx, s.cy - 0.35, '+1 MP Vial', '#6aaeff', false);
      this.hud.log(`Searched the ${s.label} — found a Mana Potion.`, 'loot');
      return;
    }

    if (s.rewardKind === 'ambush') {
      const spawnPt = this._findAmbushSpawnPoint(s);
      const kiddy = new Enemy(spawnPt.x, spawnPt.y, 'kiddywidget', this.depth);
      kiddy.alerted = true;
      this.enemies.push(kiddy);
      const coins = 4 * this.depth;
      this.player.gold += coins;
      this._spawnFloatingText(spawnPt.x, spawnPt.y - 0.4, 'AMBUSH!', '#f09436', true);
      this.hud.log(
        `A Kiddywidget leaps out of the ${s.label}! (+${coins}g scattered in the dust.)`,
        'danger'
      );
      return;
    }

    if (s.rewardKind === 'lore') {
      const renownRes = this.player.addRenown(5);
      this._spawnFloatingText(s.cx, s.cy - 0.35, '+5 Renown', '#f4d68c', false);
      this.hud.log(
        `Inside the ${s.label}, you find faded 1371 DR archivist notes stamped with an unfamiliar yellow eye (+5 Avowed Renown).`,
        'system'
      );
      if (renownRes.rankedUp) {
        this.hud.log(`Avowed Standing Raised: ${renownRes.rankTitle}!`, 'loot');
      }
      return;
    }

    const amt = s.amount || 8;
    this.player.gold += amt;
    this._spawnFloatingText(s.cx, s.cy - 0.35, `+${amt}g`, '#e8c05a', false);
    this.hud.log(`Searched the ${s.label} — found ${amt} gold.`, 'loot');
  }

  _collectTome(tome, x, y) {
    if (!tome) return;
    this.map.tomesFound = Math.min(this.map.tomesTotal, (this.map.tomesFound || 0) + 1);
    this.player.booksFoundTotal += 1;
    this.player.recoveredTomes.push(tome);

    const renownGain = tome.renown || 15;
    const renownRes = this.player.addRenown(renownGain);
    this._spawnFloatingText(x, y - 0.45, `+${renownGain} RENOWN`, '#ffe27a', true);
    if (this.player.hero.illiterate) {
      this.hud.log(
        `Recovered Lost Volume (${this.map.tomesFound}/${this.map.tomesTotal}): ${this.player.hero.name} has no use for written ink, yet sets the weathered volume carefully in her pack for Aivenmore (+${renownGain} Renown).`,
        'loot'
      );
    } else {
      this.hud.log(
        `Recovered Lost Volume (${this.map.tomesFound}/${this.map.tomesTotal}): “${tome.title}” (+${renownGain} Avowed Renown — press B to read).`,
        'loot'
      );
      this.hud.log(tome.note, 'system');
    }
    this._awardXp(15);

    if (renownRes.rankedUp) {
      this._spawnFloatingText(
        this.player.x,
        this.player.y - 0.92,
        `RANK: ${renownRes.rankTitle.toUpperCase()}`,
        '#ffe28a',
        true
      );
      this.hud.log(`Avowed Standing Raised: ${renownRes.rankTitle}!`, 'loot');
    }

    if (this.player.booksFoundTotal === 1) {
      this._playCutsceneOnce('first_tome');
    } else if (this.map.tomesFound >= this.map.tomesTotal) {
      const bonus = this.player.addRenown(25);
      this._awardXp(25);
      this.hud.log(
        `All ${this.map.tomesTotal} lost volumes on ${this.map.displayName} have been recovered! (+25 Bonus Avowed Renown, +25 XP)`,
        'loot'
      );
      if (bonus.rankedUp) {
        this.hud.log(`Avowed Standing Raised: ${bonus.rankTitle}!`, 'loot');
      }
      this._playCutsceneOnce('floor_tomes_complete');
    }
  }

  _awardXp(xpAmount) {
    if (!xpAmount || xpAmount <= 0) return;
    const { leveledUp, unlockedAbilities } = this.player.gainXp(xpAmount);
    if (leveledUp) {
      this._spawnFloatingText(
        this.player.x,
        this.player.y - 0.78,
        `LEVEL ${this.player.level}!`,
        '#f5cf6e',
        true
      );
      this.hud.log(
        `Level Up! ${this.player.hero.name} reached Level ${this.player.level} — Max HP, MP & spell power increased (Rest with a ration to recover).`,
        'loot'
      );
      for (let idx = 0; idx < unlockedAbilities.length; idx++) {
        const ab = unlockedAbilities[idx];
        this._spawnFloatingText(
          this.player.x,
          this.player.y - 1.15 - idx * 0.34,
          `UNLOCKED: ${ab.name.toUpperCase()}!`,
          '#e4a8ff',
          true
        );
        this.hud.log(`New Spell Unlocked: [${ab.key}] ${ab.name}!`, 'loot');
      }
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
    if (nextDepth === 2) {
      this._playCutsceneOnce('floor_2');
    }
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

  _traceRayEndpoint(angle, maxRange) {
    const steps = Math.max(8, Math.ceil(maxRange * 6));
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const targets = this._getCombatTargets();
    let endX = this.player.x + cos * maxRange;
    let endY = this.player.y + sin * maxRange;
    let hitTarget = null;

    for (let i = 1; i <= steps; i++) {
      const d = (i / steps) * maxRange;
      const rx = this.player.x + cos * d;
      const ry = this.player.y + sin * d;
      if (blocksSightTile(this.map.getTile(Math.floor(rx), Math.floor(ry)))) {
        endX = rx;
        endY = ry;
        break;
      }
      for (const foe of targets) {
        if (foe.dead) continue;
        if (Math.hypot(foe.x - rx, foe.y - ry) <= foe.radius + 0.24) {
          endX = foe.x;
          endY = foe.y;
          hitTarget = foe;
          break;
        }
      }
      if (hitTarget) break;
    }

    return { x: endX, y: endY, target: hitTarget };
  }

  _spawnHeroProjectileAtAngle(baseAngle, angleOffset = 0, ambushCrit = false) {
    const angle = baseAngle + angleOffset;
    const roll = this.player.rollDamage();
    const crit = ambushCrit || roll.crit;
    const amount = ambushCrit ? Math.round(roll.amount * (roll.crit ? 1.15 : 1.6)) : roll.amount;
    const spec = this.player.hero.attack;
    const isCorval = this.player.heroId === 'corval';
    const metaMult = isCorval && this.player.hasMetamagic ? 1.18 : 1.0;
    const maxRange = this.player.attackRange + 0.6;
    const life = Math.max(0.42, maxRange / spec.speed);

    const startX = this.player.x + Math.cos(angle) * 0.4;
    const startY = this.player.y + Math.sin(angle) * 0.4;

    this.projectiles.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * spec.speed,
      vy: Math.sin(angle) * spec.speed,
      damage: Math.round(amount * metaMult),
      crit,
      coreColor: spec.coreColor,
      glowColor: spec.glowColor,
      trailColor: spec.trailColor,
      smoky: Boolean(spec.smoky),
      usesArcVfx: isCorval,
      bullet: Boolean(spec.bullet),
      thornWhip: Boolean(spec.thornWhip),
      magicStone: Boolean(spec.magicStone),
      staggerDuration: spec.magicStone && crit ? 0.28 : 0,
      appliesMindSliver: isCorval,
      smokeTimer: 0,
      life,
    });

    if (isCorval) {
      const ray = this._traceRayEndpoint(angle, this.player.attackRange);
      this.effects.push({
        kind: 'mind_sliver_arc',
        fromX: this.player.x,
        fromY: this.player.y,
        x: ray.x,
        y: ray.y,
        target: ray.target,
        life: 0.36,
        maxLife: 0.36,
      });
    } else if (spec.bullet) {
      // Animated yellow muzzle flash & gunsmoke at Repeating Shot Revolver barrel
      this.effects.push({
        kind: 'muzzle_flash',
        x: startX,
        y: startY,
        angle,
        scale: this.player.hasElementalInfusor ? 1.25 : 1.0,
        life: 0.2,
        maxLife: 0.2,
      });
    } else if (spec.thornWhip) {
      // Animated green Vine Whip lash stretching toward cursor / target
      const ray = this._traceRayEndpoint(angle, this.player.attackRange);
      this.effects.push({
        kind: 'thorn_whip_arc',
        fromX: this.player.x,
        fromY: this.player.y,
        x: ray.x,
        y: ray.y,
        target: ray.target,
        life: 0.42,
        maxLife: 0.42,
      });
    }
  }

  _performMeleeAttackAtAngle(angle, overrideSpec = null, ambushCrit = false) {
    const spec = overrideSpec || this.player.hero.attack || {};
    const reach = spec.reach || this.player.attackRange || 1.75;
    const arc = spec.arc || 1.55;
    const halfArc = arc * 0.5;
    const knockDist = spec.knockback ?? 0.35;
    const dmgMult = spec.damageMult || 1.0;

    if (!spec.noWave) {
      this.effects.push({
        kind: 'melee_slash',
        x: this.player.x,
        y: this.player.y,
        angle,
        radius: reach,
        arc,
        color: spec.glowColor || spec.coreColor || '#f4dc9c',
        life: 0.2,
        maxLife: 0.2,
      });
    }

    if (spec.constrictorBite) {
      this.player.biteLungeTimer = 0.2;
      this.player.biteLungeMax = 0.2;
      this.player.biteLungeAngle = angle;
      // Green venom splatter bursting right at the striking snake's jaws
      const mouthX = this.player.x + Math.cos(angle) * 0.78;
      const mouthY = this.player.y + Math.sin(angle) * 0.78;
      this.effects.push({
        kind: 'constrictor_bite',
        x: mouthX,
        y: mouthY,
        scale: 0.96,
        life: 0.28,
        maxLife: 0.28,
      });
    }

    let struckAny = false;
    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const dx = foe.x - this.player.x;
      const dy = foe.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > reach + (foe.radius || 0.25)) continue;

      let diff = Math.atan2(dy, dx) - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > halfArc && dist > 0.65) continue;

      let finalDmg;
      let crit = ambushCrit;
      if (spec.fixedMinDamage !== undefined && spec.fixedMaxDamage !== undefined) {
        const span = Math.max(0, spec.fixedMaxDamage - spec.fixedMinDamage);
        const base = spec.fixedMinDamage + Math.floor(Math.random() * (span + 1));
        const rolledCrit = ambushCrit || Math.random() < 0.08;
        crit = rolledCrit;
        finalDmg = rolledCrit ? Math.min(4, base + 1) : base;
      } else {
        const roll = this.player.rollDamage();
        crit = ambushCrit || roll.crit;
        const isNest = Boolean(foe.kind && foe.kind.startsWith('nest'));
        const siegeMult = spec.siegeBonus && isNest ? spec.siegeBonus : 1.0;
        const ambushMult = ambushCrit && !roll.crit ? 1.6 : 1.0;
        finalDmg = Math.round(roll.amount * dmgMult * siegeMult * ambushMult);
      }
      this._damageEnemy(foe, finalDmg, crit, spec.damageType || 'default');

      if (!foe.dead && spec.ignite && foe.applyBurn) {
        const burnTick = 4 + Math.floor(this.player.level * 1.3);
        foe.applyBurn(3.2, burnTick);
      }
      if (!foe.dead && spec.chill && foe.applyEntangle) {
        foe.applyEntangle(spec.chillDuration || 1.8, spec.chillFactor || 0.65);
      }
      if (!foe.dead && spec.stagger && foe.applyStagger) {
        foe.applyStagger(spec.stagger);
      }
      if (!foe.dead && knockDist > 0 && foe.knockback) {
        foe.knockback(dx, dy, knockDist, this.map);
      }
      this.effects.push({
        kind: 'impact',
        x: foe.x,
        y: foe.y,
        color: spec.constrictorBite ? '#72f078' : spec.glowColor || '#ffe29c',
        smoky: false,
        life: 0.18,
        maxLife: 0.18,
      });
      struckAny = true;
    }

    if (struckAny) {
      this.camera.triggerShake(spec.shake || 3.4, 0.09);
    }
  }

  _fireHeroAttackAtAngle(angle) {
    if (this.player.attackCooldown > 0 || this.player.stunTimer > 0 || this.player.isIncapacitated) {
      return;
    }
    if (this.craftChannel) {
      this._cancelCraftChannel('CANCELLED');
    }

    // Consume Firbolg Hidden Step stealth on attack for a guaranteed Primal Crit!
    let ambushCrit = false;
    if (this.player.isHiddenStep) {
      ambushCrit = Boolean(this.player.hiddenStepCritReady);
      this.player.hiddenStepTimer = 0;
      this.player.hiddenStepCritReady = false;
      if (ambushCrit) {
        this._spawnFloatingText(this.player.x, this.player.y - 0.78, 'PRIMAL CRIT!', '#9ef8c8', true);
      }
    }

    const cdScale = this.player.hasElementalInfusor
      ? this.player.isMounted
        ? 0.58
        : 0.65
      : this.player.hasMetamagic
        ? 0.75
        : this.player.isTinyWildShaped
          ? 0.72
          : this.player.isMounted || this.player.isFireElemental || this.player.isAirElemental
            ? 0.8
            : this.player.isWaterElemental
              ? 0.9
              : this.player.isConstrictorSnake
                ? 0.94
                : this.player.isEarthElemental
                  ? 1.08
                  : 1.0;
    this.player.attackCooldown = this.player.attackCooldownMax * cdScale;
    this.player.facingAngle = angle;
    this.player.castFlash = 0.16;

    // Wild Shape transforms primary LMB into Beast or Elemental melee strikes!
    if (this.player.isTinyWildShaped) {
      this._performMeleeAttackAtAngle(
        angle,
        {
          reach: 1.1,
          arc: 1.05,
          knockback: 0.04,
          fixedMinDamage: 1,
          fixedMaxDamage: 3,
          damageType: 'poison',
          glowColor: '#9bf5a8',
          noWave: true,
          shake: 1.0,
        },
        ambushCrit
      );
      return;
    }
    if (this.player.isConstrictorSnake) {
      this._performMeleeAttackAtAngle(
        angle,
        {
          reach: 2.05,
          arc: 1.08,
          knockback: 0.2,
          stagger: 0.55,
          damageMult: 1.32,
          damageType: 'poison',
          glowColor: '#7be878',
          constrictorBite: true,
          noWave: true,
          shake: 3.8,
        },
        ambushCrit
      );
      return;
    }
    if (this.player.isFireElemental) {
      this._performMeleeAttackAtAngle(
        angle,
        {
          reach: 1.85,
          arc: 2.05,
          knockback: 0.4,
          damageMult: 1.38,
          damageType: 'fire',
          glowColor: '#ff9638',
          ignite: true,
          shake: 4.0,
        },
        ambushCrit
      );
      return;
    }
    if (this.player.isEarthElemental) {
      this._performMeleeAttackAtAngle(
        angle,
        {
          reach: 1.95,
          arc: 2.25,
          knockback: 0.85,
          stagger: 0.42,
          damageMult: 1.55,
          siegeBonus: 1.5,
          damageType: 'earth',
          glowColor: '#e6b868',
          shake: 5.5,
        },
        ambushCrit
      );
      return;
    }
    if (this.player.isWaterElemental) {
      this._performMeleeAttackAtAngle(
        angle,
        {
          reach: 1.95,
          arc: 2.15,
          knockback: 0.65,
          damageMult: 1.4,
          damageType: 'cold',
          glowColor: '#66e0ff',
          chill: true,
          chillDuration: 1.8,
          chillFactor: 0.65,
          shake: 4.2,
        },
        ambushCrit
      );
      return;
    }
    if (this.player.isAirElemental) {
      this._performMeleeAttackAtAngle(
        angle,
        {
          reach: 1.95,
          arc: 2.3,
          knockback: 1.25,
          damageMult: 1.32,
          damageType: 'thunder',
          glowColor: '#d4f2ff',
          shake: 3.8,
        },
        ambushCrit
      );
      return;
    }

    const spec = this.player.hero.attack || {};
    if (spec.kind === 'melee') {
      this._performMeleeAttackAtAngle(angle, null, ambushCrit);
      return;
    }

    if (this.player.heroId === 'corval') {
      if (this.player.hasMetamagic) {
        // Twinned Spell: twin dark-purple Mind Sliver bolts along the aim direction
        this._spawnHeroProjectileAtAngle(angle, -0.055, ambushCrit);
        this._spawnHeroProjectileAtAngle(angle, 0.055, ambushCrit);
      } else {
        this._spawnHeroProjectileAtAngle(angle, 0, ambushCrit);
      }

      this._spawnTenebrisSmoke(
        this.player.x + Math.cos(angle) * 0.34,
        this.player.y + Math.sin(angle) * 0.34,
        3,
        { angle, spread: 0.9, speedMin: 0.5, speedMax: 1.4, sizeMin: 0.12, sizeMax: 0.22, lifeMin: 0.2, lifeMax: 0.38, embers: 1 }
      );
    } else {
      this._spawnHeroProjectileAtAngle(angle, 0, ambushCrit);
    }
  }

  _damageEnemy(enemy, amount, crit, damageType = 'default') {
    const finalAmount = enemy.isFaerieFired ? Math.round(amount * 1.25) : amount;
    const killed = enemy.takeDamage(finalAmount);
    const dmgColor = crit
      ? '#ffcf5c'
      : damageType === 'fire'
        ? '#ff9b42'
        : damageType === 'nature'
          ? '#86e87e'
          : damageType === 'earth'
            ? '#e8c076'
            : damageType === 'cold'
              ? '#8ae4ff'
              : damageType === 'thunder'
                ? '#72d6ff'
                : damageType === 'radiant'
                  ? '#eef6ff'
                  : damageType === 'necrotic'
                    ? '#d98eff'
                    : damageType === 'psychic'
                      ? '#e8c4ff'
                      : damageType === 'force'
                        ? '#cbb5ff'
                        : '#f4e6d2';
    this._spawnFloatingText(
      enemy.x,
      enemy.y - 0.45,
      crit ? `${finalAmount}!` : `${finalAmount}`,
      dmgColor,
      crit
    );

    // Circle of Wildfire Lv 10: Cauterizing Flames leaves a spectral ember where a foe falls
    if (
      killed &&
      this.player.heroId === 'crimson' &&
      (this.player.buffs.cauterizingFlames || 0) > 0
    ) {
      const nearHero = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y) <= 8.5;
      const nearSparky =
        this._isSparkyActive() &&
        Math.hypot(enemy.x - this.aberration.x, enemy.y - this.aberration.y) <= 8.5;
      if (nearHero || nearSparky) {
        const wispDur = (this.player.hero.abilities.cauterizingFlames && this.player.hero.abilities.cauterizingFlames.wispDuration) || 20.0;
        const healAmt = Math.round((14 + this.player.level * 2.6) * this._getCrimsonHealMult());
        const blastDmg = Math.round((16 + this.player.level * 3.0) * this._getCrimsonFireMult());
        this.groundZones.push({
          kind: 'cauterizing_flame',
          x: enemy.x,
          y: enemy.y,
          radius: 0.92,
          life: wispDur,
          maxLife: wispDur,
          tickTimer: 0.15,
          tickInterval: 0.12,
          healAmount: healAmt,
          detonateDamage: blastDmg,
          tickDamage: 0,
        });
        this._spawnFloatingText(enemy.x, enemy.y - 0.78, 'SPECTRAL EMBER', '#ffcb74', false);
      }
    }

    if (enemy.isNest) {
      if (killed) {
        if (this.player.targetEnemy === enemy) {
          this.player.targetEnemy = null;
        }
        this._spawnTenebrisSmoke(enemy.x, enemy.y, 12, { speedMax: 2.2, embers: 8 });
        this.camera.triggerShake(5, 0.16);
        this.loot.push({
          x: enemy.x - 0.2,
          y: enemy.y + 0.1,
          kind: 'gold',
          amount: (6 + Math.floor(Math.random() * 7)) * this.depth,
        });
        if (Math.random() < 0.12) {
          this.loot.push({ x: enemy.x + 0.22, y: enemy.y + 0.12, kind: 'ration', amount: 1 });
        }
        if (enemy.tome) {
          this.loot.push({
            x: enemy.x,
            y: enemy.y - 0.08,
            kind: 'tome',
            tome: enemy.tome,
            amount: 1,
          });
          this._spawnFloatingText(enemy.x, enemy.y - 0.72, 'LOST VOLUME!', '#ffe27a', true);
          this.hud.log(
            `Shattered the ${enemy.name} (+${enemy.xpValue} XP) — a hidden volume tumbles out of the rubble!`,
            'loot'
          );
        } else {
          this.hud.log(`Shattered the ${enemy.name} (+${enemy.xpValue} XP)!`, 'combat');
        }
        this._awardXp(enemy.xpValue);
      }
      return;
    }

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
      if (this.player.maxSp > 0) {
        this._killsForSp += 1;
        if (this._killsForSp >= 3) {
          this._killsForSp = 0;
          if (this.player.sp < this.player.maxSp) {
            this.player.sp = Math.min(this.player.maxSp, this.player.sp + 1);
            this._spawnFloatingText(this.player.x, this.player.y - 0.85, '+1 SP', '#d98eff', false);
          }
        }
      }

      const isAdult = enemy.kind === 'skitterwidget';
      if (Math.random() < (isAdult ? 0.62 : 0.32)) {
        const goldDrop = isAdult
          ? (5 + Math.floor(Math.random() * 6)) * this.depth
          : (2 + Math.floor(Math.random() * 4)) * this.depth;
        this.loot.push({ x: enemy.x, y: enemy.y, kind: 'gold', amount: goldDrop });
      }

      if (Math.random() < 0.06) {
        this.loot.push({
          x: enemy.x + 0.18,
          y: enemy.y + 0.12,
          kind: Math.random() < 0.6 ? 'hp_potion' : 'mp_potion',
          amount: 1,
        });
      }

      if (isAdult && Math.random() < 0.03) {
        this.loot.push({
          x: enemy.x - 0.18,
          y: enemy.y + 0.15,
          kind: 'ration',
          amount: 1,
        });
      }

      this.hud.log(`Destroyed ${enemy.name} (+${enemy.xpValue} XP).`, 'combat');
      this._awardXp(enemy.xpValue);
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

  _findNearestVisibleEnemy(maxDist, requireClearShot = false) {
    let best = null;
    let bestDist = maxDist;
    for (const enemy of this._getCombatTargets()) {
      if (enemy.dead) continue;
      const ex = Math.floor(enemy.x);
      const ey = Math.floor(enemy.y);
      if (!this.map.inBounds(ex, ey) || !this.map.visible[this.map.idx(ex, ey)]) continue;
      const d = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (d < bestDist && (!requireClearShot || this._hasClearShot(enemy))) {
        bestDist = d;
        best = enemy;
      }
    }
    return best;
  }

  _findSecondVisibleEnemy(excludeEnemy, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const enemy of this._getCombatTargets()) {
      if (enemy.dead || enemy === excludeEnemy) continue;
      const ex = Math.floor(enemy.x);
      const ey = Math.floor(enemy.y);
      if (!this.map.inBounds(ex, ey) || !this.map.visible[this.map.idx(ex, ey)]) continue;
      const d = Math.hypot(enemy.x - this.player.x, enemy.y - this.player.y);
      if (d < bestDist && this._hasClearShot(enemy)) {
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
        nests: this.nests,
        loot: this.loot,
        projectiles: this.projectiles,
        effects: this.effects,
        floatingTexts: this.floatingTexts,
        camera: this.camera,
        hoverTile: this.hoverTile,
        hoveredInteractable: this.hoveredInteractable,
        visibilityVersion: this._visibilityVersion,
        orrinNpc: this.orrinNpc,
        companion: this.companion,
        summons: this.summons,
        aberration: this.aberration,
        groundZones: this.groundZones,
        familiar: this.familiar,
        craftChannel: this.craftChannel,
        restTransition: this.restTransition,
        tacticalCast: this.tacticalCast,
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
    // Play-canvas fade-to-black Short Rest transition (pauses world simulation while resting)
    if (this.restTransition) {
      const rt = this.restTransition;
      rt.elapsed += dt;
      if (!rt.applied && rt.elapsed >= rt.fadeOut) {
        rt.applied = true;
        rt.result = this.player.restWithRation();
      }
      if (rt.elapsed >= rt.fadeOut + rt.hold + rt.fadeIn) {
        this._finishRestTransition(rt);
      }
      const curZone =
        (this.map && this.map.getZoneAt(this.player.tileX, this.player.tileY)) || this.currentZone;
      this.hud.update(
        this.player,
        this.map.displayName,
        this.depth,
        '',
        curZone,
        this.map,
        this._lastKillerName,
        this.companion,
        this.familiar,
        this.familiarCooldown,
        this.summons,
        this.aberration,
        this.craftChannel
      );
      return;
    }

    // Tactical Pause Mode: freeze combat & timers while player chooses a form, target, or ground AoE placement
    if (this.tacticalCast) {
      if (this.input.mouse.inside && this.renderer) {
        this.hoverTile = this.camera.screenToWorldTile(
          this.input.mouse.x,
          this.input.mouse.y,
          this.renderer.width,
          this.renderer.height
        );
      }
      this._updateTacticalPreview();
      const curZone =
        (this.map && this.map.getZoneAt(this.player.tileX, this.player.tileY)) || this.currentZone;
      this.hud.update(
        this.player,
        this.map.displayName,
        this.depth,
        '',
        curZone,
        this.map,
        this._lastKillerName,
        this.companion,
        this.familiar,
        this.familiarCooldown,
        this.summons,
        this.aberration,
        this.craftChannel
      );
      return;
    }

    // Slow-death phase: play out a dramatic slow-motion collapse before presenting the Fallen/Resurrect screen
    if (this.player.dying) {
      this.player.deathTimer = Math.max(0, this.player.deathTimer - dt);
      if (this.player.deathTimer <= 0) {
        this.player.dying = false;
        this.player.dead = true;
      }
    }

    const simDt = this.player.dying ? dt * 0.22 : dt;
    this.player.updateTimers(simDt);
    if (this.player._needsRelocateAfterHover) {
      this.player._needsRelocateAfterHover = false;
      this._relocateOutOfObstacle();
    }
    if (this.familiarCooldown > 0) {
      this.familiarCooldown = Math.max(0, this.familiarCooldown - simDt);
    }

    // Count down temporary visiting Orrin Glass NPC after resurrection (paused during cutscenes/modals)
    if (this.orrinNpc && !this.hud.isAnyModalOpen()) {
      this.orrinNpc.life -= dt;
      if (this.orrinNpc.life <= 0) {
        this.orrinNpc = null;
      }
    }

    // Subtle ambient smoky embers around Corval when Metamagic or Shield are active
    if (
      this.player.heroId === 'corval' &&
      !this.player.isIncapacitated &&
      (this.player.hasMetamagic || this.player.hasShieldWard) &&
      Math.random() < simDt * 9
    ) {
      this._spawnTenebrisSmoke(this.player.x, this.player.y, 1, {
        speedMin: 0.25,
        speedMax: 0.75,
        sizeMin: 0.12,
        sizeMax: 0.24,
        lifeMin: 0.28,
        lifeMax: 0.48,
        embers: this.player.hasMetamagic ? 1 : 0,
      });
    }

    const modalOpen = this.hud.isAnyModalOpen();
    const shiftPanActive = !modalOpen && this.input.isShiftHeld();
    if (this.canvas) {
      this.canvas.classList.toggle('canvas--panning', shiftPanActive && this.input.panDragging);
      this.canvas.classList.toggle('canvas--pan-ready', shiftPanActive && !this.input.panDragging);
    }

    if (this.input.mouse.inside && !modalOpen && !shiftPanActive) {
      this.hoverTile = this.camera.screenToWorldTile(
        this.input.mouse.x,
        this.input.mouse.y,
        this.renderer.width,
        this.renderer.height
      );
    } else {
      this.hoverTile = null;
      this.input.mouse.down = false;
    }

    if (!this.player.isIncapacitated && !modalOpen) {
      this._updatePlayerMovement(dt);
      if (this.input.mouse.down && this.input.mouse.inside && !shiftPanActive) {
        const aim = this._getCursorAim();
        this._fireHeroAttackAtAngle(aim.angle);
      }
      this._collectNearbyLoot();
    }

    this._updateProjectiles(simDt);

    if (!this.hud.isAnyModalOpen()) {
      // Tick active out-of-combat Campfire Cooking (Solana) or Field Alchemy (Wizbang)
      if (this.craftChannel) {
        this._updateCraftChannel(simDt);
      }

      // Update active non-combat familiar (e.g., Ash): immune, glides over furniture, collects gold/potions/rations
      if (this.familiar && !this.familiar.dead && !this.player.isIncapacitated) {
        this.familiar.update(
          simDt,
          this.player,
          this.map,
          this.loot,
          (lootIdx, item, fam) => {
            if (this.loot[lootIdx] !== item) {
              lootIdx = this.loot.indexOf(item);
            }
            if (lootIdx < 0) return;
            this._grantLootItem(item, fam.name);
            this.loot.splice(lootIdx, 1);
          },
          (oldX, oldY, newX, newY) => {
            this._spawnTenebrisSmoke(oldX, oldY, 5, { speedMax: 1.0, sizeMax: 0.2, embers: 1 });
            this._spawnTenebrisSmoke(newX, newY, 6, { speedMax: 1.2, sizeMax: 0.22, embers: 1 });
          }
        );

        if (this.familiar.dead) {
          const famName = this.familiar.name;
          const famSpec = this.player.hero && this.player.hero.familiar;
          this._spawnTenebrisSmoke(this.familiar.x, this.familiar.y, 8, {
            speedMin: 0.35,
            speedMax: 1.3,
            sizeMin: 0.14,
            sizeMax: 0.24,
            lifeMin: 0.25,
            lifeMax: 0.45,
            embers: 2,
          });
          this.familiarCooldown = (famSpec && famSpec.cooldown) || 5;
          this.hud.log(`${famName} stretches lazily and vanishes back into shadow.`, 'system');
          this.familiar = null;
        }
      }

      // Update deployed Steel Defender K-9 (Force-Empowered Rend + British combat barks)
      if (this.companion && !this.companion.dead && !this.player.isIncapacitated) {
        this.companion.update(
          simDt,
          this.player,
          this._getCombatTargets(),
          this.map,
          (k9, target, baseDmg, crit) => {
            const infusorMult = this.player.hasElementalInfusor ? 1.2 : 1.0;
            const dmg = Math.round((target.isBranded ? baseDmg * 1.25 : baseDmg) * infusorMult);
            this._damageEnemy(target, dmg, crit, this.player.hasElementalInfusor ? 'thunder' : 'force');
            if (this.player.hasElementalInfusor) {
              this._triggerElectricArc(target, dmg);
            }
            this.effects.push({
              kind: 'impact',
              x: target.x,
              y: target.y,
              color: '#6ce2ff',
              smoky: false,
              life: 0.24,
              maxLife: 0.24,
            });
            if (k9.barkTimer <= 0) {
              k9.barkTimer = 3.8 + Math.random() * 2.2;
              const bark = K9_BRITISH_BARKS[Math.floor(Math.random() * K9_BRITISH_BARKS.length)];
              this._spawnFloatingText(k9.x, k9.y - 0.78, `“${bark}”`, '#8eeeff', false);
            }
          }
        );

        if (this.companion.dead) {
          if (this.companion.expired) {
            this.hud.log(
              'K-9 trots back to Wizbang’s satchel: “Standing by whenever you need me, Master Wizbang.”',
              'system'
            );
          }
          this.companion = null;
        }
      }

      // Spider/Rat Wild Shape wall-crack bypass animation
      if (this.player.crackCrawlAnim && !this.player.isIncapacitated) {
        const crawl = this.player.crackCrawlAnim;
        crawl.elapsed += simDt;
        const t = Math.min(1, crawl.elapsed / crawl.duration);
        if (!crawl.unlocked && t >= 0.58) {
          crawl.unlocked = true;
          this.map.unlockDoor(crawl.doorX, crawl.doorY);
          this._refreshVisibility(true);
          this.effects.push({
            kind: 'rest_glow',
            x: crawl.doorX + 0.5,
            y: crawl.doorY + 0.5,
            maxRadius: 1.7,
            life: 0.6,
            maxLife: 0.6,
          });
          const beastWord = crawl.beastKind === 'rat' ? 'RAT' : 'SPIDER';
          this._spawnFloatingText(
            crawl.doorX + 0.5,
            crawl.doorY + 0.15,
            `${beastWord} BYPASS!`,
            '#96f08c',
            true
          );
          this.hud.log(
            `${this.player.hero.name} squeezes through the mortar crack as a tiny ${crawl.beastKind}, pops the inner latch, and unseals the warded door without reading a single rune!`,
            'loot'
          );
          const renownRes = this.player.addRenown(10);
          this._awardXp(15);
          if (renownRes.rankedUp) {
            this._spawnFloatingText(
              this.player.x,
              this.player.y - 0.9,
              `RANK: ${renownRes.rankTitle.toUpperCase()}`,
              '#ffe28a',
              true
            );
            this.hud.log(`Avowed Standing Raised: ${renownRes.rankTitle}!`, 'loot');
          }
        }
        if (crawl.elapsed >= crawl.duration) {
          this.player.crackCrawlAnim = null;
        }
      }

      // Fire Elemental passive Fire Form Aura — scorches nearby constructs & Brood Nests
      if (this.player.isFireElemental && !this.player.isIncapacitated) {
        const fireSpec = this.player.hero.abilities.wildShapeFire;
        this.player.wildShapeAuraTimer -= simDt;
        if (Math.random() < simDt * 18 && this.effects.length < 180) {
          const ang = Math.random() * Math.PI * 2;
          this.effects.push({
            kind: 'fire_ember',
            x: this.player.x + (Math.random() - 0.5) * 0.45,
            y: this.player.y + (Math.random() - 0.5) * 0.45,
            vx: Math.cos(ang) * (0.4 + Math.random() * 0.9),
            vy: -0.6 - Math.random() * 0.9,
            life: 0.35 + Math.random() * 0.25,
            maxLife: 0.6,
          });
        }
        if (this.player.wildShapeAuraTimer <= 0) {
          this.player.wildShapeAuraTimer = fireSpec.auraTick || 0.65;
          const auraR = fireSpec.auraRadius || 1.25;
          const auraDmg = 5 + Math.floor(this.player.level * 1.6);
          for (const foe of this._getCombatTargets()) {
            if (foe.dead) continue;
            if (Math.hypot(foe.x - this.player.x, foe.y - this.player.y) <= auraR + (foe.radius || 0.25)) {
              this._damageEnemy(foe, auraDmg, false, 'fire');
              if (!foe.dead && foe.applyBurn) {
                foe.applyBurn(2.6, Math.max(4, Math.floor(auraDmg * 0.75)));
              }
            }
          }
        }
      }

      // Queued rapid-fire Scorching Ray beams
      if (this.pendingRays.length > 0 && !this.player.isIncapacitated) {
        for (let i = this.pendingRays.length - 1; i >= 0; i--) {
          const ray = this.pendingRays[i];
          ray.delay -= simDt;
          if (ray.delay <= 0) {
            this.pendingRays.splice(i, 1);
            this._fireSingleScorchingRay(ray.target, ray.rayIndex, ray.range);
          }
        }
      }

      // Persistent ground spell zones (Entangle, Hunger of Hadar, Moonbeam, Ice Storm, Wildfire zones)
      for (let i = this.groundZones.length - 1; i >= 0; i--) {
        const z = this.groundZones[i];
        z.life -= simDt;

        // Autonomous Flaming Sphere movement: rolls toward the closest visible construct
        if (z.kind === 'flaming_sphere') {
          z.spinPhase = (z.spinPhase || 0) + simDt * 7.5;
          let chaseTarget = null;
          let bestDist = 7.5;
          for (const foe of this._getCombatTargets()) {
            if (foe.dead) continue;
            const d = Math.hypot(foe.x - z.x, foe.y - z.y);
            if (d < bestDist && hasWorldLineOfSight(this.map, z.x, z.y, foe.x, foe.y)) {
              bestDist = d;
              chaseTarget = foe;
            }
          }
          if (chaseTarget && bestDist > 0.42) {
            const dx = chaseTarget.x - z.x;
            const dy = chaseTarget.y - z.y;
            const step = Math.min(bestDist - 0.35, (z.speed || 3.65) * simDt);
            const nx = z.x + (dx / bestDist) * step;
            const ny = z.y + (dy / bestDist) * step;
            if (!this.map.collidesWithStructure || !this.map.collidesWithStructure(nx, z.y, 0.24)) {
              z.x = nx;
            }
            if (!this.map.collidesWithStructure || !this.map.collidesWithStructure(z.x, ny, 0.24)) {
              z.y = ny;
            }
          }
          if (Math.random() < simDt * 9 && this.effects.length < 200) {
            this.effects.push({
              kind: 'fire_ember',
              x: z.x + (Math.random() - 0.5) * 0.35,
              y: z.y + (Math.random() - 0.5) * 0.35,
              vx: (Math.random() - 0.5) * 0.5,
              vy: -0.6 - Math.random() * 0.5,
              life: 0.32,
              maxLife: 0.32,
            });
          }
        }

        z.tickTimer -= simDt;
        if (z.tickTimer <= 0) {
          z.tickTimer = z.tickInterval || 0.55;

          if (z.kind === 'healing_spirit') {
            if (!this.player.isIncapacitated && Math.hypot(this.player.x - z.x, this.player.y - z.y) <= z.radius) {
              const before = this.player.hp;
              this.player.hp = Math.min(this.player.maxHp, this.player.hp + (z.healAmount || 10));
              const gained = Math.round(this.player.hp - before);
              if (gained > 0) {
                this._spawnFloatingText(this.player.x, this.player.y - 0.62, `+${gained} HP`, '#8cf8a0', false);
                this.effects.push({
                  kind: 'healing_pulse',
                  x: this.player.x,
                  y: this.player.y,
                  scale: 1.35,
                  life: 0.45,
                  maxLife: 0.45,
                });
              }
            }
            if (this._isSparkyActive() && Math.hypot(this.aberration.x - z.x, this.aberration.y - z.y) <= z.radius + 0.3) {
              const spGained = this.aberration.heal(z.healAmount || 10);
              if (spGained > 0) {
                this._spawnFloatingText(this.aberration.x, this.aberration.y - 0.6, `+${spGained}`, '#8cf8a0', false);
              }
            }
          } else if (z.kind === 'cauterizing_flame') {
            // Check Crimson Rose step-in heal first, then enemy detonation
            let consumed = false;
            if (
              !this.player.isIncapacitated &&
              this.player.hp < this.player.maxHp - 0.5 &&
              Math.hypot(this.player.x - z.x, this.player.y - z.y) <= 0.98
            ) {
              const before = this.player.hp;
              this.player.hp = Math.min(this.player.maxHp, this.player.hp + (z.healAmount || 18));
              const gained = Math.round(this.player.hp - before);
              this._spawnFloatingText(this.player.x, this.player.y - 0.72, `+${gained} CAUTERIZE!`, '#98ffad', true);
              this.effects.push({ kind: 'healing_pulse', x: this.player.x, y: this.player.y, scale: 1.45, life: 0.48, maxLife: 0.48 });
              consumed = true;
            }
            if (!consumed) {
              for (const foe of this._getCombatTargets()) {
                if (foe.dead) continue;
                if (Math.hypot(foe.x - z.x, foe.y - z.y) <= 0.92 + (foe.radius || 0.22)) {
                  this._damageEnemy(foe, z.detonateDamage || 22, true, 'fire');
                  if (!foe.dead && foe.applyBurn) {
                    foe.applyBurn(3.0, Math.max(4, Math.round(3 + this.player.level * 0.9)));
                  }
                  this.effects.push({
                    kind: 'fiery_teleport_ring',
                    x: z.x,
                    y: z.y,
                    maxRadius: 1.45,
                    life: 0.36,
                    maxLife: 0.36,
                  });
                  this._spawnWildfireEmbers(z.x, z.y, 8, 2.0);
                  consumed = true;
                  break;
                }
              }
            }
            if (consumed) {
              this.groundZones.splice(i, 1);
              continue;
            }
          } else if (z.kind === 'wall_of_fire') {
            const dxSeg = z.x2 - z.x1;
            const dySeg = z.y2 - z.y1;
            const segLenSq = dxSeg * dxSeg + dySeg * dySeg || 1;
            for (const foe of this._getCombatTargets()) {
              if (foe.dead) continue;
              const t = Math.max(0, Math.min(1, ((foe.x - z.x1) * dxSeg + (foe.y - z.y1) * dySeg) / segLenSq));
              const cx = z.x1 + dxSeg * t;
              const cy = z.y1 + dySeg * t;
              const dist = Math.hypot(foe.x - cx, foe.y - cy);
              if (dist <= (z.thickness || 0.78) + (foe.radius || 0.22)) {
                this._damageEnemy(foe, z.tickDamage || 14, false, 'fire');
                if (!foe.dead && foe.applyBurn) {
                  foe.applyBurn(2.8, Math.max(4, Math.round(3 + this.player.level * 0.85)));
                }
                this.effects.push({ kind: 'impact', x: foe.x, y: foe.y, color: '#ff8a32', smoky: false, life: 0.18, maxLife: 0.18 });
              }
            }
          } else if (z.kind === 'flaming_sphere' || z.kind === 'flame_strike_scorch') {
            for (const foe of this._getCombatTargets()) {
              if (foe.dead) continue;
              if (Math.hypot(foe.x - z.x, foe.y - z.y) <= z.radius + (foe.radius || 0.22)) {
                this._damageEnemy(foe, z.tickDamage || 12, false, 'fire');
                if (!foe.dead && foe.applyBurn) {
                  foe.applyBurn(2.8, Math.max(4, Math.round(3 + this.player.level * 0.85)));
                }
                this.effects.push({ kind: 'impact', x: foe.x, y: foe.y, color: '#ff9438', smoky: false, life: 0.18, maxLife: 0.18 });
              }
            }
          } else {
            const isHadar = z.kind === 'hunger_hadar';
            const isMoonbeam = z.kind === 'moonbeam';
            const isIceStorm = z.kind === 'ice_storm';
            const dmgType = isHadar
              ? 'necrotic'
              : isMoonbeam
                ? 'radiant'
                : isIceStorm
                  ? 'cold'
                  : 'nature';
            for (const foe of this._getCombatTargets()) {
              if (foe.dead) continue;
              if (Math.hypot(foe.x - z.x, foe.y - z.y) <= z.radius + (foe.radius || 0.2)) {
                if (!isMoonbeam && foe.applyEntangle) {
                  foe.applyEntangle(0.95, z.slowFactor || (isHadar || isIceStorm ? 0.42 : 0.28));
                }
                if (z.tickDamage > 0) {
                  const dmg =
                    isHadar && foe.isMindSlivered
                      ? Math.round(z.tickDamage * 1.25)
                      : z.tickDamage;
                  this._damageEnemy(foe, dmg, false, dmgType);
                  if (isHadar) {
                    this._spawnTenebrisSmoke(foe.x, foe.y, 2, {
                      speedMin: 0.2,
                      speedMax: 0.8,
                      sizeMin: 0.14,
                      sizeMax: 0.26,
                      embers: 1,
                    });
                  } else if (isMoonbeam) {
                    this.effects.push({
                      kind: 'impact',
                      x: foe.x,
                      y: foe.y,
                      color: '#e8f4ff',
                      smoky: false,
                      life: 0.2,
                      maxLife: 0.2,
                    });
                  } else if (isIceStorm) {
                    this.effects.push({
                      kind: 'impact',
                      x: foe.x,
                      y: foe.y,
                      color: '#8ce6ff',
                      smoky: false,
                      life: 0.18,
                      maxLife: 0.18,
                    });
                  }
                }
              }
            }
          }
        }
        if (z.life <= 0) {
          this.groundZones.splice(i, 1);
        }
      }

      // Multi-unit conjured summons (e.g., Solana's Deinonychus Pack)
      if (this.summons.length > 0 && !this.player.isIncapacitated) {
        const targets = this._getCombatTargets();
        for (let i = this.summons.length - 1; i >= 0; i--) {
          const raptor = this.summons[i];
          raptor.update(
            simDt,
            this.player,
            targets,
            this.map,
            this.summons,
            (attacker, target, dmg, crit, packTactics) => {
              this._damageEnemy(target, dmg, crit, 'default');
              this.effects.push({
                kind: 'impact',
                x: target.x,
                y: target.y,
                color: packTactics ? '#a6f480' : '#f2d479',
                smoky: false,
                life: 0.18,
                maxLife: 0.18,
              });
            }
          );
          if (raptor.dead) {
            this.summons.splice(i, 1);
          }
        }
      }

      // Active Summon: Corval's Aberration (Brute / Chaos / Sadness) OR Crimson Rose's Wildfire Spirit (Sparky)
      if (this.aberration && !this.aberration.dead && !this.player.isIncapacitated) {
        this.aberration.update(simDt, this.player, this._getCombatTargets(), this.map, {
          onRegen: (ab, gained) => {
            this._spawnFloatingText(ab.x, ab.y - 0.65, `+${gained} HP`, '#f28898', false);
          },
          onWhisperAura: (ab, victims, dmg) => {
            for (const foe of victims) {
              if (foe.dead) continue;
              const finalDmg = foe.isMindSlivered ? Math.round(dmg * 1.25) : dmg;
              this._damageEnemy(foe, finalDmg, false, 'psychic');
              if (!foe.dead && foe.applyEntangle) {
                foe.applyEntangle(0.95, 0.62);
              }
            }
          },
          onAttack: (ab, target, dmg, crit, attackKind) => {
            if (attackKind === 'flame_seed' || ab.form === 'sparky') {
              this._damageEnemy(target, dmg, crit, 'fire');
              if (!target.dead && crit && target.applyBurn) {
                target.applyBurn(2.5, Math.max(4, Math.round(3 + this.player.level * 0.75)));
              }
              this.effects.push({
                kind: 'flame_seed_bolt',
                fromX: ab.x,
                fromY: ab.y,
                x: target.x,
                y: target.y,
                life: 0.22,
                maxLife: 0.22,
              });
              this._spawnWildfireEmbers(target.x, target.y, 4, 1.5);
              return;
            }
            const finalDmg = target.isMindSlivered ? Math.round(dmg * 1.25) : dmg;
            this._damageEnemy(target, finalDmg, crit, attackKind === 'psychic_slam' ? 'psychic' : 'necrotic');
            if (!target.dead && ab.staggerDuration > 0 && target.applyStagger) {
              target.applyStagger(ab.staggerDuration);
            }
            if (attackKind === 'eye_ray') {
              this.effects.push({
                kind: 'aberration_eye_ray',
                fromX: ab.x,
                fromY: ab.y,
                x: target.x,
                y: target.y,
                life: 0.24,
                maxLife: 0.24,
              });
            } else {
              this.effects.push({
                kind: 'impact',
                x: target.x,
                y: target.y,
                color: ab.form === 'brute' ? '#e65a78' : '#c892ff',
                smoky: true,
                life: 0.22,
                maxLife: 0.22,
              });
              this._spawnTenebrisSmoke(target.x, target.y, 4, {
                speedMax: 1.4,
                sizeMax: 0.24,
                embers: 2,
              });
            }
          },
        });

        if (this.aberration.dead) {
          const abName = this.aberration.name;
          const wasSparky = this.aberration.form === 'sparky';
          if (wasSparky) {
            this._spawnWildfireEmbers(this.aberration.x, this.aberration.y, 12, 2.2);
            if (this.aberration.expired) {
              this.hud.log('Sparky flares warmly and drifts back into Crimson Rose’s hearth-embers.', 'system');
            }
          } else {
            this._spawnTenebrisSmoke(this.aberration.x, this.aberration.y, 12, {
              speedMin: 0.4,
              speedMax: 1.8,
              sizeMin: 0.16,
              sizeMax: 0.34,
              embers: 4,
            });
            if (this.aberration.expired) {
              this.hud.log(`${abName} dissolves back into the smoky pages of The Tenebris Devoratem.`, 'system');
            }
          }
          this.aberration = null;
        }
      }

      for (const nest of this.nests) {
        if (nest.dead) continue;
        if (this.player.isIncapacitated) continue;
        nest.update(simDt, this.player, this.map, this.enemies, (parentNest, hx, hy) => {
          const hatchling = new Enemy(hx, hy, 'kiddywidget', this.depth);
          hatchling.xpValue = Math.max(4, Math.round(hatchling.xpValue * 0.5));
          hatchling.alerted = true;
          this.enemies.push(hatchling);
          this._spawnFloatingText(parentNest.x, parentNest.y - 0.65, 'HATCHED!', '#f0a642', false);
          this.hud.log(`A ${parentNest.name} hatches a Kiddywidget!`, 'danger');
          return hatchling;
        });
      }

      for (const enemy of this.enemies) {
        // Tick active burning DoT from Fire Elemental attacks
        if (!enemy.dead && enemy.isBurning) {
          enemy.burnTickTimer -= simDt;
          if (enemy.burnTickTimer <= 0) {
            enemy.burnTickTimer = 0.65;
            this._damageEnemy(enemy, enemy.burnDamage || 4, false, 'fire');
            if (enemy.dead) continue;
          }
        }

        enemy.update(
          simDt,
          this.player,
          this.map,
          (attacker, hit) => {
            if (hit.attackType === 'tail') {
              this.effects.push({
                kind: 'skitter_lightning',
                fromX: attacker.x,
                fromY: attacker.y,
                x: this.player.x,
                y: this.player.y,
                life: 0.36,
                maxLife: 0.36,
              });
            }

            if (this.craftChannel) {
              this._cancelCraftChannel('INTERRUPTED!');
            }
            const result = this.player.takeDamage(hit.damage);
            if (result.invulnerable) {
              this._spawnFloatingText(this.player.x, this.player.y - 0.62, 'WARDED', '#f6dc92', false);
              return;
            }
            if (result.evaded) {
              this._spawnFloatingText(this.player.x, this.player.y - 0.62, 'EVADED!', '#9ef8d2', false);
              return;
            }
            if (result.formReverted) {
              this._relocateOutOfObstacle();
              this.camera.triggerShake(3.2, 0.12);
              this.effects.push({
                kind: 'disengage_smoke',
                x: this.player.x,
                y: this.player.y,
                angle: this.player.facingAngle + Math.PI,
                scale: 1.45,
                life: 0.34,
                maxLife: 0.34,
              });
              this._spawnFloatingText(this.player.x, this.player.y - 0.72, 'FORM BROKEN!', '#f8d878', true);
              this.hud.log(
                `${this.player.hero.name}’s Tiny Beast form is overwhelmed and she shifts safely back to Firbolg form!`,
                'danger'
              );
              return;
            }
            if (result.formHit) {
              this.camera.triggerShake(2.0, 0.07);
              this._spawnFloatingText(
                this.player.x,
                this.player.y - 0.56,
                `-${result.taken} FORM HP`,
                '#9ef5a8',
                false
              );
              return;
            }

            if (result.blocked) {
              this.camera.triggerShake(2.5, 0.08);
              if (this.player.heroId === 'corval') {
                this._spawnTenebrisSmoke(this.player.x, this.player.y, 8, { speedMax: 2.0, embers: 4 });
              }
              attacker.knockback(attacker.x - this.player.x, attacker.y - this.player.y, 0.9, this.map);
              attacker.applyStagger(0.35);
              this._spawnFloatingText(
                this.player.x,
                this.player.y - 0.65,
                this.player.heroId === 'solana' ? 'BARRIER WARD!' : 'SHIELDED!',
                this.player.heroId === 'solana' ? '#92f0a8' : '#d7a8ff',
                true
              );
              this.hud.log(
                this.player.heroId === 'solana'
                  ? `Barrier Tattoo deflects ${attacker.name}’s strike (-${result.taken} HP)!`
                  : `Arcane Shield deflects ${attacker.name}’s strike in a burst of purple smoke (-${result.taken} HP)!`,
                'system'
              );
              return;
            }

            if (result.deflected) {
              if (this.player.isWildShaped) {
                const isFire = this.player.isFireElemental;
                const isWater = this.player.isWaterElemental;
                const isAir = this.player.isAirElemental;
                const isSnake = this.player.isConstrictorSnake;
                if (isFire && attacker.applyBurn) {
                  attacker.applyBurn(2.5, 5);
                } else if (isWater && attacker.applyEntangle) {
                  attacker.applyEntangle(1.5, 0.7);
                }
                this._spawnFloatingText(
                  this.player.x,
                  this.player.y - 0.85,
                  isFire
                    ? 'FLAME RESIST!'
                    : isWater
                      ? 'TIDAL RESIST!'
                      : isAir
                        ? 'GALE DODGE!'
                        : isSnake
                          ? 'THICK SCALES!'
                          : 'STONE SKIN!',
                  isFire
                    ? '#ffaa52'
                    : isWater
                      ? '#76e4ff'
                      : isAir
                        ? '#dcf4ff'
                        : isSnake
                          ? '#90ee8a'
                          : '#e6c27a',
                  false
                );
              } else {
                attacker.knockback(attacker.x - this.player.x, attacker.y - this.player.y, 0.65, this.map);
                this.effects.push({
                  kind: 'impact',
                  x: attacker.x,
                  y: attacker.y,
                  color: '#72e6ff',
                  smoky: false,
                  life: 0.22,
                  maxLife: 0.22,
                });
                this._spawnFloatingText(this.player.x, this.player.y - 0.85, 'K-9 DEFLECT!', '#82eaff', false);
              }
            }

            if (result.fireShielded && attacker && !attacker.dead) {
              const retalDmg = Math.round(10 + this.player.level * 2.5);
              this._damageEnemy(attacker, retalDmg, false, 'fire');
              if (!attacker.dead && attacker.applyBurn) {
                attacker.applyBurn(3.0, Math.max(5, Math.floor(retalDmg * 0.45)));
              }
              for (let eIdx = 0; eIdx < 5; eIdx++) {
                const ang = Math.random() * Math.PI * 2;
                this.effects.push({
                  kind: 'fire_ember',
                  x: attacker.x + (Math.random() - 0.5) * 0.25,
                  y: attacker.y + (Math.random() - 0.5) * 0.25,
                  vx: Math.cos(ang) * (0.6 + Math.random() * 1.1),
                  vy: -0.7 - Math.random() * 0.9,
                  life: 0.32 + Math.random() * 0.2,
                  maxLife: 0.52,
                });
              }
              this._spawnFloatingText(this.player.x, this.player.y - 1.08, 'FIRE SHIELD!', '#ff9638', false);
            }

            if (result.aegisDeflected && attacker && !attacker.dead) {
              attacker.knockback(attacker.x - this.player.x, attacker.y - this.player.y, 0.9, this.map);
              if (attacker.applyStagger) attacker.applyStagger(0.3);
              this.effects.push({
                kind: 'impact',
                x: attacker.x,
                y: attacker.y,
                color: '#72e6ff',
                smoky: false,
                life: 0.24,
                maxLife: 0.24,
              });
              this._spawnFloatingText(this.player.x, this.player.y - 1.04, 'AEGIS SHIELD!', '#84ecff', false);
            }

            if (result.tempAbsorbed > 0 && result.taken === 0) {
              this.camera.triggerShake(2.2, 0.08);
              this._spawnFloatingText(
                this.player.x,
                this.player.y - 0.56,
                `-${result.tempAbsorbed} TEMP HP`,
                '#f8d878',
                true
              );
              return;
            }

            this.camera.triggerShake(result.fatal ? 9.5 : 4.5, result.fatal ? 0.34 : 0.12);
            if (result.tempAbsorbed > 0) {
              this._spawnFloatingText(
                this.player.x,
                this.player.y - 0.82,
                `-${result.tempAbsorbed} TEMP`,
                '#f8d878',
                false
              );
            }
            this._spawnFloatingText(
              this.player.x,
              this.player.y - 0.5,
              `-${result.taken}`,
              hit.attackType === 'tail' ? '#7fd6ff' : '#ee5252',
              true
            );

            if (result.fatal) {
              this.companion = null;
              this.summons = [];
              this.aberration = null;
              this.pendingRays = [];
              this.craftChannel = null;
              this.cancelTacticalCast();
              this._lastKillerName = attacker.name;
              this._spawnFloatingText(this.player.x, this.player.y - 0.9, 'FALLEN!', '#f04a44', true);
              this.hud.log(
                `${this.player.hero.name} collapses under ${attacker.name}’s assault…`,
                'danger'
              );
              return;
            }

            if (hit.stunDuration > 0 && !this.player.isEarthElemental) {
              this.player.stunTimer = Math.max(this.player.stunTimer, hit.stunDuration);
              this._spawnFloatingText(this.player.x, this.player.y - 0.85, 'STUNNED!', '#8be0ff', true);
              this.hud.log(
                `${attacker.name}'s lightning tail shocks you for ${result.taken} damage (stunned)!`,
                'danger'
              );
            } else if (hit.grappleDuration > 0 && !this.player.isWildShaped) {
              this.player.grappleTimer = Math.max(this.player.grappleTimer, hit.grappleDuration);
              this.hud.log(
                `${attacker.name} clamps down with a bite for ${result.taken} damage!`,
                'danger'
              );
            } else {
              this.hud.log(
                `${attacker.name} strikes you for ${result.taken} damage.`,
                'danger'
              );
            }
          },
          this.companion,
          (attacker, ally, hit) => {
            const defeated = ally.takeDamage(hit.damage);
            const txtColor =
              ally.kind === 'k9'
                ? '#7ed6ff'
                : ally === this.aberration
                  ? ally.form === 'sparky'
                    ? '#ffb24c'
                    : '#d09eff'
                  : '#a8ee82';
            this._spawnFloatingText(ally.x, ally.y - 0.5, `-${hit.damage}`, txtColor, false);
            if (defeated) {
              if (ally === this.companion) {
                this._spawnFloatingText(ally.x, ally.y - 0.82, 'RECALLING!', '#f4c86a', true);
                this.hud.log(
                  'K-9 withdraws to Wizbang’s satchel for repairs: “Dreadfully sorry, sir—minor chassis dent!”',
                  'system'
                );
                this.companion = null;
              } else if (ally === this.aberration) {
                if (ally.form === 'sparky') {
                  this._spawnWildfireEmbers(ally.x, ally.y, 12, 2.2);
                  this._spawnFloatingText(ally.x, ally.y - 0.78, 'EXTINGUISHED!', '#ffb048', true);
                  this.hud.log(
                    'Sparky pops into a swirl of warm cinders and retreats to Crimson Rose’s hearth-spirit!',
                    'system'
                  );
                } else {
                  this._spawnTenebrisSmoke(ally.x, ally.y, 12, { speedMax: 1.8, embers: 4 });
                  this._spawnFloatingText(ally.x, ally.y - 0.78, 'BANISHED!', '#d09eff', true);
                  this.hud.log(
                    `${ally.name} is torn apart and dissolves back into smoky pages.`,
                    'system'
                  );
                }
                this.aberration = null;
              } else {
                this._spawnFloatingText(ally.x, ally.y - 0.72, 'DISPERSED', '#a4e898', false);
              }
            }
          },
          this.aberration && !this.aberration.dead
            ? [...this.summons, this.aberration]
            : this.summons
        );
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
      const fx = this.effects[i];
      fx.life -= simDt;
      if (fx.kind === 'smoke' || fx.kind === 'ember' || fx.kind === 'fire_ember') {
        fx.x += fx.vx * simDt;
        fx.y += fx.vy * simDt;
        fx.vx *= 0.94;
        fx.vy *= 0.94;
      } else if (fx.kind === 'siphon_orb') {
        const p = 1 - Math.max(0, fx.life) / fx.maxLife;
        fx.x = fx.fromX + (this.player.x - fx.fromX) * p;
        fx.y = fx.fromY + (this.player.y - fx.fromY) * p;
      } else if (fx.kind === 'enervation_beam' && fx.target && !fx.target.dead) {
        fx.x = fx.target.x;
        fx.y = fx.target.y;
      } else if (fx.kind === 'sunforger_hammer') {
        fx.spin = (fx.spin || 0) + simDt * 24;
        const p = 1 - Math.max(0, fx.life) / Math.max(0.01, fx.maxLife);
        if (fx.phase === 'outbound') {
          fx.x = fx.fromX + (fx.targetX - fx.fromX) * p;
          fx.y = fx.fromY + (fx.targetY - fx.fromY) * p;
          if (fx.life <= 0) {
            this._detonateSunforger(fx.targetX, fx.targetY, fx.blastRadius || 2.75);
            fx.phase = 'return';
            fx.fromX = fx.targetX;
            fx.fromY = fx.targetY;
            fx.maxLife = 0.24;
            fx.life = 0.24;
            continue;
          }
        } else {
          fx.x = fx.fromX + (this.player.x - fx.fromX) * p;
          fx.y = fx.fromY + (this.player.y - fx.fromY) * p;
        }
      }
      if (fx.life <= 0) this.effects.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * simDt;
      ft.life -= simDt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    if (!shiftPanActive && this.camera.isPanned()) {
      this.camera.resetPan();
    }
    const camTargetX = this.player.x * CONFIG.TILE_SIZE + (shiftPanActive ? this.camera.panOffsetX : 0);
    const camTargetY = this.player.y * CONFIG.TILE_SIZE + (shiftPanActive ? this.camera.panOffsetY : 0);
    this.camera.update(camTargetX, camTargetY, dt);

    this.hoveredInteractable =
      !this.player.isIncapacitated && !modalOpen ? this._getHoveredInteractable() : null;
    const interactPrompt = this.hoveredInteractable ? this.hoveredInteractable.prompt : '';
    this.hud.update(
      this.player,
      this.map.displayName,
      this.depth,
      interactPrompt,
      this.currentZone,
      this.map,
      this._lastKillerName,
      this.companion,
      this.familiar,
      this.familiarCooldown,
      this.summons,
      this.aberration,
      this.craftChannel
    );
  }

  _detonateBrandingShot(x, y, damage, radius, directTarget = null) {
    this.effects.push({
      kind: 'brand_blast',
      x,
      y,
      maxRadius: radius,
      life: 0.44,
      maxLife: 0.44,
    });
    this.camera.triggerShake(4.2, 0.12);

    for (const foe of this._getCombatTargets()) {
      if (foe.dead) continue;
      const d = Math.hypot(foe.x - x, foe.y - y);
      if (foe === directTarget || d <= radius) {
        const splashDmg = foe === directTarget ? damage : Math.round(damage * 0.65);
        this._damageEnemy(foe, splashDmg, foe === directTarget, 'fire');
        if (!foe.dead) {
          const wasBranded = foe.isBranded;
          foe.applyBrand(5.0);
          if (!wasBranded) {
            this._spawnFloatingText(foe.x, foe.y - 0.72, 'BRANDED!', '#ffbe52', false);
          }
        }
      }
    }
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      // Gently home tactical target-locked rounds (e.g. Tactical Branding Shot) onto their chosen foe
      if (p.lockTarget && !p.lockTarget.dead) {
        const spd = Math.hypot(p.vx, p.vy) || 16;
        const tx = p.lockTarget.x - p.x;
        const ty = p.lockTarget.y - p.y;
        const td = Math.hypot(tx, ty);
        if (td > 0.05) {
          p.vx = (tx / td) * spd;
          p.vy = (ty / td) * spd;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      // Leave drifting dark purple smoky wisps behind non-arc smoky projectiles
      if (p.smoky && !p.usesArcVfx) {
        p.smokeTimer += dt;
        if (p.smokeTimer >= 0.032) {
          p.smokeTimer = 0;
          if (this.effects.length < 180) {
            this.effects.push({
              kind: 'smoke',
              x: p.x + (Math.random() - 0.5) * 0.1,
              y: p.y + (Math.random() - 0.5) * 0.1,
              vx: -p.vx * 0.08 + (Math.random() - 0.5) * 0.35,
              vy: -p.vy * 0.08 - 0.25,
              size: 0.12 + Math.random() * 0.12,
              shade: Math.random(),
              life: 0.28,
              maxLife: 0.28,
            });
          }
        }
      }

      if (p.life <= 0 || blocksSightTile(this.map.getTile(Math.floor(p.x), Math.floor(p.y)))) {
        if (p.brandingBlast) {
          this._detonateBrandingShot(p.x, p.y, p.damage, p.splashRadius || 1.85, null);
        } else {
          this.effects.push({ kind: 'impact', x: p.x, y: p.y, color: p.glowColor, smoky: p.smoky, life: 0.2, maxLife: 0.2 });
          if (p.smoky) this._spawnTenebrisSmoke(p.x, p.y, 4, { speedMax: 1.1, sizeMax: 0.22, embers: 1 });
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      let hit = false;
      for (const enemy of this._getCombatTargets()) {
        if (enemy.dead) continue;
        if (Math.hypot(enemy.x - p.x, enemy.y - p.y) <= enemy.radius + 0.24) {
          if (p.brandingBlast) {
            this._detonateBrandingShot(enemy.x, enemy.y, p.damage, p.splashRadius || 1.85, enemy);
            if (this.player.hasElementalInfusor) {
              this._triggerElectricArc(enemy, p.damage);
            }
          } else {
            const finalDmg =
              p.bullet && enemy.isBranded ? Math.round(p.damage * 1.25) : p.damage;
            const infusedBullet = p.bullet && this.player.hasElementalInfusor;
            const dmgType = p.appliesMindSliver
              ? 'psychic'
              : p.thornWhip
                ? 'nature'
                : infusedBullet
                  ? 'thunder'
                  : 'default';
            this._damageEnemy(enemy, finalDmg, p.crit, dmgType);
            if (infusedBullet) {
              this._triggerElectricArc(enemy, finalDmg);
            }
            if (p.thornWhip && !enemy.dead && enemy.applyEntangle) {
              enemy.applyEntangle(1.05, 0.55);
            }
            if (p.staggerDuration && !enemy.dead) {
              enemy.applyStagger(p.staggerDuration);
            }
            if (p.appliesMindSliver && !enemy.dead) {
              const wasSlivered = enemy.isMindSlivered;
              enemy.applyMindSliver(4.5);
              if (!wasSlivered) {
                this._spawnFloatingText(enemy.x, enemy.y - 0.72, 'MIND SLIVER', '#d2a2ff', false);
              }
            }
            this.effects.push({ kind: 'impact', x: enemy.x, y: enemy.y, color: p.glowColor, smoky: p.smoky, life: 0.22, maxLife: 0.22 });
            if (p.smoky) this._spawnTenebrisSmoke(enemy.x, enemy.y, 5, { speedMax: 1.35, sizeMax: 0.26, embers: 2 });
          }
          hit = true;
          break;
        }
      }
      if (hit) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  triggerDisengage(direction) {
    if (this.player.isIncapacitated || this.hud.isAnyModalOpen()) return;
    if (this.craftChannel) this._cancelCraftChannel('MOVED');
    const aim = this._getCursorAim();
    const angle = aim.angle;
    const fx = Math.cos(angle);
    const fy = Math.sin(angle);
    const rx = -fy;
    const ry = fx;

    let dx = 0;
    let dy = 0;
    if (direction === 'back') {
      dx = -fx;
      dy = -fy;
    } else if (direction === 'left') {
      dx = -rx;
      dy = -ry;
    } else if (direction === 'right') {
      dx = rx;
      dy = ry;
    } else {
      return;
    }

    const originX = this.player.x;
    const originY = this.player.y;
    if (!this.player.startDisengage(dx, dy)) return;

    this.effects.push({
      kind: 'disengage_smoke',
      x: originX,
      y: originY,
      angle: Math.atan2(-dy, -dx),
      scale: 1.68,
      life: 0.36,
      maxLife: 0.36,
    });
    this._spawnFloatingText(originX, originY - 0.62, 'DISENGAGE', '#e8d9bd', false);
  }

  _updatePlayerMovement(dt) {
    this.player.path = [];
    this.player.targetEnemy = null;

    const aim = this._getCursorAim();
    if (aim.hasCursor && aim.dist > 0.12 && this.player.stunTimer <= 0) {
      this.player.facingAngle = aim.angle;
    }

    // Active Disengage dash (A / S / D) glides swiftly in the dash direction while preserving cursor aim
    if (this.player.isDashing) {
      const prevX = this.player.x;
      const prevY = this.player.y;
      this.player.updateDash(dt, this.map);
      if (this.player.heroId === 'corval' && Math.random() < dt * 28) {
        this._spawnTenebrisSmoke(prevX, prevY, 1, {
          speedMin: 0.2,
          speedMax: 0.7,
          sizeMin: 0.12,
          sizeMax: 0.22,
          lifeMin: 0.18,
          lifeMax: 0.3,
          embers: 0,
        });
      }
      return;
    }

    // W (or ArrowUp) moves forward toward the mouse cursor
    const { forward } = this.input.getCursorMovementInput();
    if (forward <= 0) return;

    // Walking cancels an active Campfire Cooking or Field Alchemy channel (refunding cooldown)
    if (this.craftChannel) this._cancelCraftChannel('MOVED');

    // Avoid jittering/spinning directly under the cursor when walking straight forward into it
    if (aim.hasCursor && aim.dist <= 0.18) return;

    const fx = Math.cos(aim.angle);
    const fy = Math.sin(aim.angle);
    this.player.moveBy(fx, fy, dt, this.map, true);
  }

  _grantLootItem(item, collectorName = null) {
    const suffix = collectorName ? ` (${collectorName})` : '';
    if (item.kind === 'tome' && item.tome) {
      this._collectTome(item.tome, item.x, item.y);
    } else if (item.kind === 'key') {
      this.player.keys += 1;
      this._spawnFloatingText(item.x, item.y - 0.3, `+1 IRON KEY${suffix}`, '#ffe488', true);
      this.hud.log('Picked up an Avowed Iron Key (unlocks a locked iron door on this level).', 'loot');
    } else if (item.kind === 'gold') {
      this.player.gold += item.amount;
      this._spawnFloatingText(item.x, item.y - 0.3, `+${item.amount}g${suffix}`, '#e8c05a', false);
      this.hud.log(
        collectorName
          ? `${collectorName} gathered ${item.amount} gold.`
          : `Picked up ${item.amount} gold.`,
        'loot'
      );
    } else if (item.kind === 'ration') {
      const amt = item.amount || 1;
      this.player.rations += amt;
      this._spawnFloatingText(item.x, item.y - 0.3, `+${amt} Ration${suffix}`, '#f2d59b', false);
      this.hud.log(
        collectorName
          ? `${collectorName} retrieved Travel Rations (+${amt}).`
          : 'Picked up Travel Rations (press R when safe to Rest).',
        'loot'
      );
    } else if (item.kind === 'hp_potion') {
      this.player.hpPotions += 1;
      this._spawnFloatingText(item.x, item.y - 0.3, `+1 HP Vial${suffix}`, '#f26a6a', false);
      this.hud.log(
        collectorName ? `${collectorName} brought back a Health Potion.` : 'Found a Health Potion.',
        'loot'
      );
    } else if (item.kind === 'mp_potion') {
      this.player.mpPotions += 1;
      this._spawnFloatingText(item.x, item.y - 0.3, `+1 MP Vial${suffix}`, '#6aaeff', false);
      this.hud.log(
        collectorName ? `${collectorName} brought back a Mana Potion.` : 'Found a Mana Potion.',
        'loot'
      );
    }
  }

  _collectNearbyLoot() {
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const item = this.loot[i];
      if (Math.hypot(item.x - this.player.x, item.y - this.player.y) <= 0.68) {
        this._grantLootItem(item, null);
        this.loot.splice(i, 1);
      }
    }
  }

  _getHoveredInteractable() {
    if (!this.input.mouse.inside || !this.hoverTile || !this.map) return null;

    const wx = this.hoverTile.worldX / CONFIG.TILE_SIZE;
    const wy = this.hoverTile.worldY / CONFIG.TILE_SIZE;
    const tx = this.hoverTile.tx;
    const ty = this.hoverTile.ty;

    // 1. Modron Quartermaster NPC under cursor (must be standing nearby)
    if (this.map.merchant) {
      const m = this.map.merchant;
      const mx = Math.floor(m.x);
      const my = Math.floor(m.y);
      if (
        this.map.inBounds(mx, my) &&
        this.map.visible[this.map.idx(mx, my)] === 1 &&
        Math.hypot(m.x - wx, m.y - wy) <= 0.8 &&
        this._isNearMerchant(1.55)
      ) {
        return {
          kind: 'merchant',
          merchant: m,
          x: m.x - 0.5,
          y: m.y - 0.5,
          w: 1,
          h: 1,
          circle: true,
          prompt: 'Press E — Trade with Monodrone-417 (Quartermaster Shop)',
        };
      }
    }

    // 2. Searchable chest/desk/crate/rubble under cursor (must be right beside it)
    for (const s of this.map.searchables) {
      if (s.searched) continue;
      const ox = s.offsetX || 0;
      const oy = s.offsetY || 0;
      const minX = s.x + ox - 0.1;
      const maxX = s.x + s.w + ox + 0.1;
      const minY = s.y + oy - 0.1;
      const maxY = s.y + s.h + oy + 0.1;
      if (wx >= minX && wx <= maxX && wy >= minY && wy <= maxY) {
        if (this._canReachSearchable(s, 1.05) !== null) {
          return {
            kind: 'searchable',
            searchable: s,
            x: s.hitbox ? s.hitbox.minX : s.x + ox,
            y: s.hitbox ? s.hitbox.minY : s.y + oy,
            w: s.hitbox ? s.hitbox.maxX - s.hitbox.minX : s.w,
            h: s.hitbox ? s.hitbox.maxY - s.hitbox.minY : s.h,
            prompt: `Press E — Search ${s.label}`,
          };
        }
      }
    }

    if (!this.map.inBounds(tx, ty)) return null;

    // 3. Door under cursor (normal, locked, riddle, secret, or crushed)
    const tile = this.map.getTile(tx, ty);
    if (isDoorTile(tile)) {
      const doorDist = Math.hypot(tx + 0.5 - this.player.x, ty + 0.5 - this.player.y);
      if (doorDist <= 1.25) {
        let prompt = tile === TILE.DOOR_CLOSED ? 'Press E — Open Door' : 'Press E — Close Door';
        if (this.map.isCrushedDoor(tx, ty)) {
          prompt = 'Crushed Doorway — Blocked by Rubble (Find a Secret Avowed Bypass)';
        } else {
          const lock = this.map.getDoorLock(tx, ty);
          if (lock) {
            if (lock.kind === 'key') {
              prompt =
                this.player.keys > 0
                  ? 'Press E — Locked Iron Door (Use Avowed Iron Key)'
                  : 'Locked Iron Door — Requires an Avowed Iron Key';
            } else if (this.currentZone && this.currentZone.name === lock.roomName) {
              prompt = 'Press E — Unlatch Warded Door from Inside';
            } else {
              prompt = lock.secret
                ? 'Press E — Ancient Avowed Secret Passage (Inspect Riddle)'
                : 'Press E — Ancient Avowed Ward (Inspect Riddle)';
            }
          }
        }
        return { kind: 'door', x: tx, y: ty, w: 1, h: 1, tile, prompt };
      }
    }

    // 3b. Masonry Wall Crack beside a warded riddle door (walkable in Tiny Rat/Spider form)
    if (tile === TILE.WALL) {
      const crack = this.map.getWallCrack(tx, ty);
      if (crack && this.map.visible[this.map.idx(tx, ty)] === 1) {
        const crackDist = Math.hypot(tx + 0.5 - this.player.x, ty + 0.5 - this.player.y);
        if (crackDist <= 1.85) {
          let prompt = 'Narrow Wall Crack — Too small for a full-sized adventurer';
          if (this.player.isTinyWildShaped) {
            prompt = 'Wall Crack — Walk straight through in Tiny Form!';
          } else if (this.player.hero.canCrackBypass) {
            prompt = 'Press E — Wall Crack (Shift into Tiny Spider · 1 WS to crawl through)';
          }
          return { kind: 'wall_crack', crack, x: tx, y: ty, w: 1, h: 1, prompt };
        }
      }
    }

    // 3c. Interactive Hooded Slate Statues (Shrine Offerings, Wayfinders, Vigil Lanterns, Memorials)
    if (this.map.statues && this.map.statues.length > 0) {
      for (const st of this.map.statues) {
        if (!this.map.inBounds(st.x, st.y) || this.map.visible[this.map.idx(st.x, st.y)] !== 1) {
          continue;
        }
        if (Math.hypot(st.cx - wx, st.cy - wy) <= 0.92) {
          const dPlayer = Math.hypot(st.cx - this.player.x, st.cy - this.player.y);
          if (dPlayer <= 2.15) {
            let prompt = 'Press E — Inspect Avowed Statue';
            if (st.kind === 'shrine_offering') {
              prompt = st.used
                ? `Shrine of ${st.deity.name} — Offering Accepted`
                : `Press E — Offer ${st.cost} Gold at Shrine of ${st.deity.name} (${st.deity.title})`;
            } else if (st.kind === 'wayfinder') {
              prompt = st.used
                ? `Press E — Wayfinder Statue (Points ${st.dirLabel} to ${st.targetRoomName || 'hidden cache'})`
                : 'Press E — Inspect Wayfinder Sage Statue (Reveals Hidden Cache)';
            } else if (st.kind === 'vigil_lantern') {
              prompt = st.used
                ? 'Vigil Lantern Statue — Warmth Spent'
                : 'Press E — Draw Warmth from Vigil Lantern (+20 HP / +20 MP)';
            } else {
              prompt = st.used
                ? 'Press E — Read Avowed Statue Plaque'
                : 'Press E — Read Avowed Memorial Plaque (+10 XP)';
            }
            return {
              kind: 'statue',
              statue: st,
              x: st.x,
              y: st.y,
              w: 1,
              h: 1,
              circle: true,
              prompt,
            };
          }
        }
      }
    }

    // 3d. Revealed Secret Avowed Strongboxes (ONLY interactable after inspecting a Wayfinder Statue!)
    if (this.map.secretVaults && this.map.secretVaults.length > 0) {
      for (const v of this.map.secretVaults) {
        if (!v.discovered || v.opened) continue;
        if (!this.map.inBounds(v.x, v.y) || this.map.visible[this.map.idx(v.x, v.y)] !== 1) {
          continue;
        }
        if (Math.hypot(v.cx - wx, v.cy - wy) <= 0.85) {
          const dPlayer = Math.hypot(v.cx - this.player.x, v.cy - this.player.y);
          if (dPlayer <= 2.15) {
            return {
              kind: 'secret_vault',
              vault: v,
              x: v.x,
              y: v.y,
              w: 1,
              h: 1,
              circle: true,
              prompt: `Press E — Unseal Secret Avowed Strongbox (${v.roomName})`,
            };
          }
        }
      }
    }

    // 4. Down transition (stairs or broken grate) under cursor
    const down = this.map.downTransition;
    if (
      down &&
      tx >= down.x &&
      tx < down.x + down.w &&
      ty >= down.y &&
      ty < down.y + down.h &&
      distToTransition(this.player, down) <= 1.1
    ) {
      const verb = down.kind === 'grate' ? 'Drop Down to' : 'Descend to';
      return {
        kind: 'stairs_down',
        tr: down,
        x: down.x,
        y: down.y,
        w: down.w,
        h: down.h,
        prompt: `Press E — ${verb} ${getFloorDisplayName(this.depth + 1)}`,
      };
    }

    // 5. Up transition (stairs or broken grate) under cursor
    const up = this.map.upTransition;
    if (
      up &&
      tx >= up.x &&
      tx < up.x + up.w &&
      ty >= up.y &&
      ty < up.y + up.h &&
      distToTransition(this.player, up) <= 1.1
    ) {
      const prompt =
        this.depth <= 1
          ? 'Press E — Way Back to Candlekeep Inner Ward'
          : `Press E — ${up.kind === 'grate' ? 'Climb Up to' : 'Ascend to'} ${getFloorDisplayName(this.depth - 1)}`;
      return {
        kind: 'stairs_up',
        tr: up,
        x: up.x,
        y: up.y,
        w: up.w,
        h: up.h,
        prompt,
      };
    }

    return null;
  }

  _getInteractPrompt() {
    const hovered = this._getHoveredInteractable();
    return hovered ? hovered.prompt : '';
  }
}
