import { getEnemySpriteSpec, getNpcSpriteSpec } from '../assets/tileManifest.js';
import { CONFIG } from '../config.js';
import { TILE, isDoorTile, isTransitionTile } from '../world/TileTypes.js';

const HALF_PI = Math.PI / 2;

// 4-bit cardinal wall mask: N=1, E=2, S=4, W=8
const WALL_MASK_LUT = [
  { kind: 'pillar', rot: 0 },            // 0:  isolated
  { kind: 'end', rot: HALF_PI },         // 1:  N
  { kind: 'end', rot: Math.PI },         // 2:  E
  { kind: 'corner', rot: -HALF_PI },     // 3:  N+E
  { kind: 'end', rot: -HALF_PI },        // 4:  S
  { kind: 'straight', rot: HALF_PI },    // 5:  N+S
  { kind: 'corner', rot: 0 },            // 6:  E+S
  { kind: 'tee', rot: -HALF_PI },        // 7:  N+E+S
  { kind: 'end', rot: 0 },               // 8:  W
  { kind: 'corner', rot: Math.PI },      // 9:  N+W
  { kind: 'straight', rot: 0 },          // 10: E+W
  { kind: 'tee', rot: Math.PI },         // 11: N+E+W
  { kind: 'corner', rot: HALF_PI },      // 12: S+W
  { kind: 'tee', rot: HALF_PI },         // 13: N+S+W
  { kind: 'tee', rot: 0 },               // 14: E+S+W
  { kind: 'cross', rot: 0 },             // 15: N+E+S+W
];

// Visible pixel step crops for the 3 Slate staircases
const STAIR_CROPS = {
  stairs_a: { sx: 0, sy: 0, sw: 200, sh: 418 },
  stairs_b: { sx: 0, sy: 0, sw: 200, sh: 218 },
  stairs_c: { sx: 0, sy: 0, sw: 200, sh: 178 },
};

function isInteriorTile(tile) {
  return (
    tile === TILE.FLOOR ||
    tile === TILE.DOOR_OPEN ||
    tile === TILE.DOOR_CLOSED ||
    tile === TILE.STAIRS_DOWN ||
    tile === TILE.STAIRS_UP ||
    tile === TILE.PILLAR ||
    tile === TILE.FURNITURE
  );
}

/**
 * High-performance top-down 2D Canvas renderer.
 *
 * Pre-bakes each floor's static geometry (seamless multi-tile floors, layered
 * Grunge_A/B overlays, auto-tiled 3x1/2x1/1x1 walls with drop shadows, pillars,
 * stone door frames, and stair/grate transitions) ONCE onto an offscreen canvas,
 * blitting the entire dungeon background in a single drawImage call per frame.
 */
export class Renderer {
  constructor(canvas, minimapCanvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.assets = assets;

    this.width = 800;
    this.height = 600;
    this.dpr = 1;

    // Offscreen caches for 60 FPS laptop performance
    this._cachedMap = null;
    this._wallLayout = null;
    this._staticCanvas = document.createElement('canvas');
    this._staticCtx = this._staticCanvas.getContext('2d');
    // Transparent overlay containing furniture, pillars, walls & door frames so ground spells (Entangle) lay UNDER furniture
    this._propOverlayCanvas = document.createElement('canvas');
    this._propOverlayCtx = this._propOverlayCanvas.getContext('2d');

    this._minimapStaticCanvas = document.createElement('canvas');
    this._minimapStaticCtx = this._minimapStaticCanvas.getContext('2d');
    this._minimapCacheMap = null;
    this._minimapCacheVersion = -1;

    this._vignetteCanvas = document.createElement('canvas');

    this.resize();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);

    this._rebuildVignetteCache();
  }

  _rebuildVignetteCache() {
    this._vignetteCanvas.width = this.width;
    this._vignetteCanvas.height = this.height;
    const vctx = this._vignetteCanvas.getContext('2d');
    vctx.clearRect(0, 0, this.width, this.height);

    const vig = vctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      Math.min(this.width, this.height) * 0.34,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.56)');
    vctx.fillStyle = vig;
    vctx.fillRect(0, 0, this.width, this.height);
  }

  /**
   * Bakes the entire floor's static tiles, grunge layers, wall shadows, walls,
   * pillars, stone door frames, and up/down transition pieces once per floor.
   */
  _bakeStaticFloor(map) {
    const tileSize = CONFIG.TILE_SIZE;
    const w = map.width * tileSize;
    const h = map.height * tileSize;

    if (this._staticCanvas.width !== w || this._staticCanvas.height !== h) {
      this._staticCanvas.width = w;
      this._staticCanvas.height = h;
    }
    if (this._propOverlayCanvas.width !== w || this._propOverlayCanvas.height !== h) {
      this._propOverlayCanvas.width = w;
      this._propOverlayCanvas.height = h;
    }

    const sctx = this._staticCtx;
    const pctx = this._propOverlayCtx;
    sctx.save();
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    pctx.save();
    pctx.imageSmoothingEnabled = true;
    pctx.imageSmoothingQuality = 'high';
    pctx.clearRect(0, 0, w, h);

    sctx.fillStyle = '#070606';
    sctx.fillRect(0, 0, w, h);

    const theme = map.theme;
    const baseFloorSheet = this.assets.get(theme.floorKey) || this.assets.get('floor_stone_a');
    const damagedFloorSheet = this.assets.get(theme.damagedFloorKey) || baseFloorSheet;
    const grungeA = this.assets.get('floor_grunge_a');
    const grungeB = this.assets.get('floor_grunge_b');

    // 1. Bake floors + localized damaged zones + layered Grunge_A & Grunge_B
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const idx = map.idx(tx, ty);
        const tile = map.tiles[idx];
        if (tile === TILE.VOID) continue;

        const sx = tx * tileSize;
        const sy = ty * tileSize;
        const isDamaged = map.damagedMask[idx] === 1;
        const sheet = isDamaged ? damagedFloorSheet : baseFloorSheet;

        if (tile === TILE.WALL) {
          this._drawFloorQuadrantsUnderWall(sctx, map, tx, ty, sx, sy, tileSize, sheet);
        } else {
          const alphaA = isDamaged ? theme.damagedGrungeA : theme.grungeAAlpha;
          const alphaB = isDamaged ? theme.damagedGrungeB : theme.grungeBAlpha;
          this._drawFloorTile(sctx, sheet, grungeA, grungeB, alphaA, alphaB, tx, ty, sx, sy, tileSize);
        }
      }
    }

    // 2. Bake up/down transition pieces (Slate stairs & 2x2 Broken Grates)
    if (map.upTransition) {
      this._drawTransitionBaked(sctx, map.upTransition, 'up', tileSize);
    }
    if (map.downTransition) {
      this._drawTransitionBaked(sctx, map.downTransition, 'down', tileSize);
    }

    // 2b. Bake rugs directly on top of stone floors (Entangle vines creep over rugs, under solid furniture!)
    if (map.furniture && map.furniture.length > 0) {
      for (const item of map.furniture) {
        if (item.layer === 'rug') {
          this._drawFurniturePiece(sctx, item, tileSize, false);
        }
      }
      // 2c. Bake tucked chairs onto transparent prop overlay before desks/tables
      for (const item of map.furniture) {
        if (item.layer === 'chair') {
          this._drawFurniturePiece(pctx, item, tileSize, true);
        }
      }
      // 2d. Bake solid furniture props (beds, bookcases, desks, tables, pews, barrels, crates, rubble)
      for (const item of map.furniture) {
        if (
          item.layer !== 'rug' &&
          item.layer !== 'chair' &&
          item.layer !== 'wall_decor' &&
          item.layer !== 'tabletop'
        ) {
          this._drawFurniturePiece(pctx, item, tileSize, true);
        }
      }
      // 2e. Bake zero-collision tabletop accents (writing trays, jewel boxes, letter racks) over desks/tables
      for (const item of map.furniture) {
        if (item.layer === 'tabletop') {
          this._drawFurniturePiece(pctx, item, tileSize, false);
        }
      }
    }

    // 3. Bake modular walls, pillars & exterior void mask onto prop overlay WITH drop shadows
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const tile = map.tiles[map.idx(tx, ty)];
        const sx = tx * tileSize;
        const sy = ty * tileSize;
        if (tile === TILE.VOID) {
          pctx.fillStyle = '#070606';
          pctx.fillRect(sx, sy, tileSize, tileSize);
        } else if (tile === TILE.WALL) {
          this._drawAutoWall(pctx, map, tx, ty, sx, sy, tileSize);
        } else if (tile === TILE.PILLAR) {
          this._drawPillar(pctx, map, tx, ty, sx, sy, tileSize);
        }
      }
    }

    // 4. Bake static 2x1 stone door frames over flanking wall ends
    const frameImg = this.assets.get('door_frame_a');
    if (frameImg) {
      for (let ty = 0; ty < map.height; ty++) {
        for (let tx = 0; tx < map.width; tx++) {
          const tile = map.tiles[map.idx(tx, ty)];
          if (tile !== TILE.DOOR_CLOSED && tile !== TILE.DOOR_OPEN) continue;
          const orient = map.getDoorOrientation(tx, ty);
          const sx = tx * tileSize;
          const sy = ty * tileSize;

          pctx.save();
          pctx.translate(sx + tileSize / 2, sy + tileSize / 2);
          if (orient === 'v') pctx.rotate(HALF_PI);
          pctx.drawImage(frameImg, -tileSize, -tileSize / 2, tileSize * 2, tileSize);
          pctx.restore();
        }
      }
    }

    // 4b. Bake zero-collision wall-mounted & corner decor (mirrors, trophies, leaned paintings/ladders, brooms)
    //     after walls so mounts sit cleanly against the inner slate masonry face with no collision.
    if (map.furniture && map.furniture.length > 0) {
      for (const item of map.furniture) {
        if (item.layer === 'wall_decor') {
          this._drawFurniturePiece(pctx, item, tileSize, true);
        }
      }
    }

    // Composite prop overlay onto static canvas so normal frames stay a single drawImage blit
    sctx.drawImage(this._propOverlayCanvas, 0, 0);

    pctx.restore();
    sctx.restore();
  }

  render(state, timeSec) {
    const {
      map,
      player,
      enemies,
      nests = [],
      loot,
      projectiles,
      effects,
      floatingTexts,
      camera,
      hoverTile,
      hoveredInteractable = null,
      visibilityVersion,
      orrinNpc = null,
      companion = null,
      craftChannel = null,
    } = state;
    const ctx = this.ctx;
    const tileSize = CONFIG.TILE_SIZE;

    // Pre-bake static dungeon layer once whenever the floor changes
    if (this._cachedMap !== map) {
      this._cachedMap = map;
      this._wallLayout = this._buildWallLayout(map);
      this._bakeStaticFloor(map);
      this._minimapCacheMap = null;
    }

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';

    ctx.fillStyle = '#070606';
    ctx.fillRect(0, 0, this.width, this.height);

    const cam = camera.getOffset(this.width, this.height);

    // Pass 1: Blit the entire visible static dungeon in ONE drawImage call!
    const srcX = Math.max(0, cam.x);
    const srcY = Math.max(0, cam.y);
    const srcRight = Math.min(this._staticCanvas.width, cam.x + this.width);
    const srcBottom = Math.min(this._staticCanvas.height, cam.y + this.height);
    const srcW = srcRight - srcX;
    const srcH = srcBottom - srcY;
    if (srcW > 0 && srcH > 0) {
      ctx.drawImage(
        this._staticCanvas,
        srcX,
        srcY,
        srcW,
        srcH,
        srcX - cam.x,
        srcY - cam.y,
        srcW,
        srcH
      );

      // Pass 1b: Ground spell zones (Entangle) drawn ABOVE floors/rugs, then furniture & walls re-blitted ON TOP!
      if (state.groundZones && state.groundZones.length > 0) {
        this._drawGroundZones(ctx, state.groundZones, cam, tileSize, timeSec);
        ctx.drawImage(
          this._propOverlayCanvas,
          srcX,
          srcY,
          srcW,
          srcH,
          srcX - cam.x,
          srcY - cam.y,
          srcW,
          srcH
        );
      }
    }

    const startX = Math.max(0, Math.floor(cam.x / tileSize) - 1);
    const endX = Math.min(map.width - 1, Math.ceil((cam.x + this.width) / tileSize) + 1);
    const startY = Math.max(0, Math.floor(cam.y / tileSize) - 1);
    const endY = Math.min(map.height - 1, Math.ceil((cam.y + this.height) / tileSize) + 1);

    const flicker =
      Math.sin(timeSec * CONFIG.TORCH_FLICKER_SPEED) * CONFIG.TORCH_FLICKER_AMOUNT +
      Math.sin(timeSec * 14.3) * (CONFIG.TORCH_FLICKER_AMOUNT * 0.45);

    // Pass 2: Dynamic door leaves (closed or swung open) & collapsed rubble on crushed doorways
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const idx = map.idx(tx, ty);
        if (!map.explored[idx]) continue;
        const tile = map.tiles[idx];
        if (tile === TILE.DOOR_CLOSED || tile === TILE.DOOR_OPEN) {
          this._drawDoorLeaf(ctx, map, tx, ty, tile, tx * tileSize - cam.x, ty * tileSize - cam.y, tileSize);
          if (map.isCrushedDoor(tx, ty)) {
            this._drawCrushedDoorRubble(ctx, map, tx, ty, tx * tileSize - cam.x, ty * tileSize - cam.y, tileSize);
          }
        }
      }
    }

    // Pass 3: Batched fog-of-war & dynamic torchlight shading
    this._drawLightingAndFog(ctx, map, startX, endX, startY, endY, cam, tileSize, flicker);

    // Pass 4: Flickering wall torches, Avowed riddle wards / iron locks, wall cracks, searchable & statue glints
    this._drawTorches(ctx, map, cam, tileSize, timeSec);
    this._drawLockedDoorSeals(ctx, map, startX, endX, startY, endY, cam, tileSize, timeSec);
    this._drawWallCracks(ctx, map, player, startX, endX, startY, endY, cam, tileSize, timeSec);
    this._drawSearchableGlints(ctx, map, cam, tileSize, timeSec);
    this._drawStatueAuras(ctx, map, cam, tileSize, timeSec);
    this._drawCandleFlames(ctx, map, cam, tileSize, timeSec);
    this._drawSecretVaults(ctx, map, cam, tileSize, timeSec);

    // Pass 5: Click-to-move waypoints & hovered tile highlight
    if (player.path.length > 0) {
      ctx.fillStyle = 'rgba(223, 179, 86, 0.38)';
      for (const node of player.path) {
        const px = node.x * tileSize - cam.x;
        const py = node.y * tileSize - cam.y;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (hoveredInteractable && !player.isIncapacitated) {
      const pulse = 0.68 + Math.sin(timeSec * 6.5) * 0.16;
      ctx.save();
      ctx.strokeStyle = `rgba(246, 200, 96, ${pulse.toFixed(2)})`;
      ctx.fillStyle = 'rgba(246, 200, 96, 0.12)';
      ctx.lineWidth = 2;
      if (hoveredInteractable.circle) {
        const hx = (hoveredInteractable.x + hoveredInteractable.w * 0.5) * tileSize - cam.x;
        const hy = (hoveredInteractable.y + hoveredInteractable.h * 0.5) * tileSize - cam.y;
        ctx.beginPath();
        ctx.arc(hx, hy, tileSize * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const hx = hoveredInteractable.x * tileSize - cam.x;
        const hy = hoveredInteractable.y * tileSize - cam.y;
        const hw = hoveredInteractable.w * tileSize;
        const hh = hoveredInteractable.h * tileSize;
        ctx.fillRect(hx + 2, hy + 2, Math.max(8, hw - 4), Math.max(8, hh - 4));
        ctx.strokeRect(hx + 2, hy + 2, Math.max(8, hw - 4), Math.max(8, hh - 4));
      }
      ctx.restore();
    }

    if (hoverTile && !player.isIncapacitated) {
      const px = player.x * tileSize - cam.x;
      const py = player.y * tileSize - cam.y;
      const cx = hoverTile.worldX - cam.x;
      const cy = hoverTile.worldY - cam.y;
      const aimDistPx = Math.hypot(cx - px, cy - py);
      const reticle = (player.hero && player.hero.reticle) || {};
      const lineStroke = player.isFireElemental
        ? 'rgba(255, 142, 56, 0.3)'
        : player.isEarthElemental
          ? 'rgba(226, 182, 102, 0.3)'
          : player.isWaterElemental
            ? 'rgba(92, 224, 255, 0.32)'
            : player.isAirElemental
              ? 'rgba(214, 244, 255, 0.34)'
              : reticle.line || 'rgba(244, 188, 86, 0.24)';
      const ringStroke = player.isFireElemental
        ? 'rgba(255, 168, 72, 0.78)'
        : player.isEarthElemental
          ? 'rgba(234, 196, 114, 0.76)'
          : player.isWaterElemental
            ? 'rgba(116, 234, 255, 0.8)'
            : player.isAirElemental
              ? 'rgba(228, 248, 255, 0.82)'
              : reticle.ring || 'rgba(255, 210, 114, 0.65)';

      ctx.save();
      if (aimDistPx > tileSize * 0.45) {
        const nx = (cx - px) / aimDistPx;
        const ny = (cy - py) / aimDistPx;
        const startOff = tileSize * 0.42;
        const endOff = Math.max(startOff, aimDistPx - 12);
        ctx.strokeStyle = lineStroke;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(px + nx * startOff, py + ny * startOff);
        ctx.lineTo(px + nx * endOff, py + ny * endOff);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Crisp aiming reticle right at cursor world position
      ctx.strokeStyle = ringStroke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx - 5, cy);
      ctx.moveTo(cx + 5, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy - 5);
      ctx.moveTo(cx, cy + 5);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();
      ctx.restore();
    }

    // Pass 6: Visible destructible Brood Nests & loot pickups
    for (const nest of nests) {
      if (nest.dead) continue;
      const nx = Math.floor(nest.x);
      const ny = Math.floor(nest.y);
      if (!map.inBounds(nx, ny) || !map.visible[map.idx(nx, ny)]) continue;
      this._drawBroodNest(ctx, nest, cam, tileSize, player.targetEnemy === nest, timeSec);
    }

    for (const item of loot) {
      const ix = Math.floor(item.x);
      const iy = Math.floor(item.y);
      if (!map.inBounds(ix, iy) || !map.visible[map.idx(ix, iy)]) continue;
      this._drawLoot(ctx, item, cam, tileSize, timeSec);
    }

    // Pass 6b: Ground-level AoE spell VFX beneath tokens
    this._drawEffects(ctx, effects, player, cam, tileSize, timeSec, 'ground');

    // Pass 7: Visible enemies
    for (const enemy of enemies) {
      if (enemy.dead) continue;
      const ex = Math.floor(enemy.x);
      const ey = Math.floor(enemy.y);
      if (!map.inBounds(ex, ey) || !map.visible[map.idx(ex, ey)]) continue;
      this._drawEnemy(ctx, enemy, cam, tileSize, player.targetEnemy === enemy, timeSec);
    }

    // Pass 7b: Friendly NPCs (Modron Quartermaster, visiting Orrin Glass), Companions & Summons
    if (map.merchant) {
      const mx = Math.floor(map.merchant.x);
      const my = Math.floor(map.merchant.y);
      if (map.inBounds(mx, my) && map.visible[map.idx(mx, my)]) {
        this._drawFriendlyNpc(ctx, map.merchant, player, cam, tileSize, timeSec);
      }
    }
    if (orrinNpc && orrinNpc.life > 0) {
      const ox = Math.floor(orrinNpc.x);
      const oy = Math.floor(orrinNpc.y);
      if (map.inBounds(ox, oy) && map.visible[map.idx(ox, oy)]) {
        this._drawFriendlyNpc(ctx, orrinNpc, player, cam, tileSize, timeSec);
      }
    }
    if (companion && !companion.dead) {
      const cx = Math.floor(companion.x);
      const cy = Math.floor(companion.y);
      if (map.inBounds(cx, cy) && map.visible[map.idx(cx, cy)]) {
        this._drawCompanion(ctx, companion, cam, tileSize, timeSec);
      }
    }
    if (Array.isArray(state.summons) && state.summons.length > 0) {
      for (const summon of state.summons) {
        if (!summon || summon.dead) continue;
        const sx = Math.floor(summon.x);
        const sy = Math.floor(summon.y);
        if (map.inBounds(sx, sy) && map.visible[map.idx(sx, sy)]) {
          this._drawSummon(ctx, summon, cam, tileSize, timeSec);
        }
      }
    }
    if (state.aberration && !state.aberration.dead) {
      const ax = Math.floor(state.aberration.x);
      const ay = Math.floor(state.aberration.y);
      if (map.inBounds(ax, ay) && map.visible[map.idx(ax, ay)]) {
        this._drawAberration(ctx, state.aberration, cam, tileSize, timeSec);
      }
    }
    if (state.familiar && !state.familiar.dead) {
      const fx = Math.floor(state.familiar.x);
      const fy = Math.floor(state.familiar.y);
      if (map.inBounds(fx, fy) && map.visible[map.idx(fx, fy)]) {
        this._drawFamiliar(ctx, state.familiar, cam, tileSize, timeSec);
      }
    }

    // Pass 7c: Active Out-of-Combat Crafting Station (Solana's Campfire Pot / Wizbang's Alchemist Workbench)
    if (craftChannel) {
      this._drawCraftStation(ctx, craftChannel, player, cam, tileSize, timeSec);
    }

    // Pass 8: Playable Hero Token (Tiny Rat/Spider scuttles UNDERNEATH furniture props!)
    this._drawPlayer(ctx, player, cam, tileSize, timeSec);
    if (player.isTinyWildShaped && this._propOverlayCanvas) {
      const patchPad = tileSize * 1.3;
      const worldX = player.x * tileSize;
      const worldY = player.y * tileSize;
      const pSrcX = Math.max(0, Math.floor(worldX - patchPad));
      const pSrcY = Math.max(0, Math.floor(worldY - patchPad));
      const pSrcR = Math.min(this._propOverlayCanvas.width, Math.ceil(worldX + patchPad));
      const pSrcB = Math.min(this._propOverlayCanvas.height, Math.ceil(worldY + patchPad));
      const pW = pSrcR - pSrcX;
      const pH = pSrcB - pSrcY;
      if (pW > 0 && pH > 0) {
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.drawImage(
          this._propOverlayCanvas,
          pSrcX,
          pSrcY,
          pW,
          pH,
          pSrcX - cam.x,
          pSrcY - cam.y,
          pW,
          pH
        );
        ctx.restore();

        // Subtle emerald locator ring when tucked under a desk/bed/wall crack so player never loses sight
        const underTile = map.getTile(player.tileX, player.tileY);
        if (underTile === TILE.FURNITURE || (underTile === TILE.WALL && map.isWallCrack(player.tileX, player.tileY))) {
          ctx.save();
          ctx.strokeStyle = 'rgba(138, 244, 154, 0.58)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(worldX - cam.x, worldY - cam.y, tileSize * 0.24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }

    // Pass 9: Projectiles & overlay spell VFX (beams, bolts, Misty Step smoke, embers)
    this._drawProjectiles(ctx, projectiles, cam, tileSize);
    this._drawEffects(ctx, effects, player, cam, tileSize, timeSec, 'over');

    // Pass 10: Warm radial torchlight aura + pre-baked viewport vignette + slow-death vignette
    this._drawAtmosphere(ctx, player, cam, tileSize, flicker);

    // Pass 11: Floating combat text
    this._drawFloatingTexts(ctx, floatingTexts, map, player, cam, tileSize);

    // Pass 11b: Tactical Pause Targeting & Range Overlay (ground AoE / target lock)
    if (state.tacticalCast && state.tacticalCast.mode !== 'picker') {
      this._drawTacticalOverlay(ctx, state.tacticalCast, player, enemies, state.nests || [], map, cam, tileSize, timeSec);
    }

    // Pass 12: Play-canvas fade-to-black curtain during Short Rest
    if (state.restTransition) {
      this._drawRestFadeOverlay(ctx, state.restTransition, timeSec);
    }

    ctx.restore();

    // Cached automap (only rebuilds tile grid when visibility/doors change)
    if (this.minimapCtx) {
      this._drawMinimap(map, player, enemies, visibilityVersion, companion);
    }
  }

  _drawRestFadeOverlay(ctx, rt, timeSec = 0) {
    const fadeOut = rt.fadeOut || 0.52;
    const hold = rt.hold || 0.48;
    const fadeIn = rt.fadeIn || 0.62;
    const t = rt.elapsed || 0;
    let alpha = 0;
    if (t < fadeOut) {
      const p = Math.max(0, Math.min(1, t / fadeOut));
      alpha = p * p * (3 - 2 * p);
    } else if (t < fadeOut + hold) {
      alpha = 1;
    } else {
      const p = Math.max(0, Math.min(1, (t - fadeOut - hold) / fadeIn));
      alpha = 1 - p * p * (3 - 2 * p);
    }
    if (alpha <= 0.005) return;

    const w = this.width;
    const h = this.height;
    ctx.save();
    ctx.fillStyle = `rgba(5, 4, 6, ${(alpha * 0.96).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    // Subtle warm candlelight glow + restful caption at peak fade
    if (alpha > 0.35) {
      const textAlpha = Math.max(0, Math.min(1, (alpha - 0.35) / 0.55));
      const flicker = 0.94 + Math.sin(timeSec * 8) * 0.06;
      const rad = Math.min(w, h) * 0.32;
      const glow = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, rad);
      glow.addColorStop(0, `rgba(244, 190, 96, ${(0.12 * textAlpha * flicker).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(244, 190, 96, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = textAlpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f2dfb8';
      ctx.font = '600 20px Cinzel, Georgia, serif';
      const title = rt.chefMeal
        ? `Preparing a Replenishing Meal…`
        : `Resting in ${rt.roomName || 'Candlekeep'}…`;
      ctx.fillText(title, w / 2, h / 2 - 8);

      ctx.fillStyle = '#bda98a';
      ctx.font = 'italic 14px "Crimson Text", Georgia, serif';
      ctx.fillText(
        rt.applied ? 'Health & Mana restored' : 'Taking a brief respite in the quiet stacks',
        w / 2,
        h / 2 + 18
      );
    }
    ctx.restore();
  }

  _drawLightingAndFog(ctx, map, startX, endX, startY, endY, cam, tileSize, flicker) {
    // Batch consecutive unexplored or fogged tiles per row into single fillRect spans
    for (let ty = startY; ty <= endY; ty++) {
      const sy = ty * tileSize - cam.y;
      let tx = startX;

      while (tx <= endX) {
        const idx = map.idx(tx, ty);

        // Unexplored tiles: solid abyss black (hides baked static map cleanly)
        if (!map.explored[idx]) {
          const runStart = tx;
          while (tx <= endX && !map.explored[map.idx(tx, ty)]) {
            tx++;
          }
          ctx.fillStyle = '#070606';
          ctx.fillRect(runStart * tileSize - cam.x, sy, (tx - runStart) * tileSize, tileSize);
          continue;
        }

        // Explored but currently out of sight: dim fog-of-war
        if (!map.visible[idx]) {
          const runStart = tx;
          while (tx <= endX && map.explored[map.idx(tx, ty)] && !map.visible[map.idx(tx, ty)]) {
            tx++;
          }
          ctx.fillStyle = 'rgba(6, 5, 5, 0.72)';
          ctx.fillRect(runStart * tileSize - cam.x, sy, (tx - runStart) * tileSize, tileSize);
          continue;
        }

        // Currently visible tile: subtle torchlight distance falloff
        if (map.tiles[idx] !== TILE.VOID) {
          const light = Math.max(0.2, Math.min(1, map.lightLevel[idx] + flicker));
          const darkness = (1 - light) * 0.72;
          if (darkness > 0.015) {
            ctx.fillStyle = `rgba(9, 6, 5, ${darkness.toFixed(2)})`;
            ctx.fillRect(tx * tileSize - cam.x, sy, tileSize, tileSize);
          }
        }
        tx++;
      }
    }
  }

  _drawFloorTile(ctx, floorSheet, grungeA, grungeB, alphaA, alphaB, tx, ty, sx, sy, size) {
    if (!floorSheet) return;
    const iw = floorSheet.naturalWidth || floorSheet.width;
    const ih = floorSheet.naturalHeight || floorSheet.height;

    if (iw >= 800 && ih >= 800) {
      const cellsX = Math.max(1, Math.round(iw / 200));
      const cellsY = Math.max(1, Math.round(ih / 200));
      const cellW = iw / cellsX;
      const cellH = ih / cellsY;
      ctx.drawImage(
        floorSheet,
        (tx % cellsX) * cellW,
        (ty % cellsY) * cellH,
        cellW,
        cellH,
        sx,
        sy,
        size,
        size
      );
    } else {
      ctx.drawImage(floorSheet, sx, sy, size, size);
    }

    if (grungeB && alphaB > 0.01) {
      this._drawGrungeSlice(ctx, grungeB, alphaB, tx, ty, sx, sy, size, 0);
    }
    if (grungeA && alphaA > 0.01) {
      this._drawGrungeSlice(ctx, grungeA, alphaA, tx, ty, sx, sy, size, 3);
    }
  }

  _drawGrungeSlice(ctx, sheet, alpha, tx, ty, sx, sy, size, offset) {
    const gw = sheet.naturalWidth || sheet.width;
    const gh = sheet.naturalHeight || sheet.height;
    const gCellsX = Math.max(1, Math.round(gw / 200));
    const gCellsY = Math.max(1, Math.round(gh / 200));
    const gCellW = gw / gCellsX;
    const gCellH = gh / gCellsY;

    ctx.save();
    ctx.globalAlpha = Math.min(0.85, alpha);
    ctx.drawImage(
      sheet,
      ((tx + offset) % gCellsX) * gCellW,
      ((ty + offset) % gCellsY) * gCellH,
      gCellW,
      gCellH,
      sx,
      sy,
      size,
      size
    );
    ctx.restore();
  }

  _drawFloorQuadrantsUnderWall(ctx, map, tx, ty, sx, sy, size, floorSheet) {
    if (!floorSheet) return;
    const half = size / 2;
    const iw = floorSheet.naturalWidth || floorSheet.width;
    const ih = floorSheet.naturalHeight || floorSheet.height;
    const isMulti = iw >= 800 && ih >= 800;
    const cellsX = isMulti ? Math.max(1, Math.round(iw / 200)) : 1;
    const cellsY = isMulti ? Math.max(1, Math.round(ih / 200)) : 1;
    const cellW = iw / cellsX;
    const cellH = ih / cellsY;
    const baseSrcX = isMulti ? (tx % cellsX) * cellW : 0;
    const baseSrcY = isMulti ? (ty % cellsY) * cellH : 0;

    const quadrants = [
      { qx: 0, qy: 0, dx: -1, dy: -1 },
      { qx: 1, qy: 0, dx: 1, dy: -1 },
      { qx: 0, qy: 1, dx: -1, dy: 1 },
      { qx: 1, qy: 1, dx: 1, dy: 1 },
    ];

    for (const q of quadrants) {
      const touchesInterior =
        isInteriorTile(map.getTile(tx + q.dx, ty)) ||
        isInteriorTile(map.getTile(tx, ty + q.dy)) ||
        isInteriorTile(map.getTile(tx + q.dx, ty + q.dy));

      if (!touchesInterior) continue;

      ctx.drawImage(
        floorSheet,
        baseSrcX + q.qx * (cellW / 2),
        baseSrcY + q.qy * (cellH / 2),
        cellW / 2,
        cellH / 2,
        sx + q.qx * half,
        sy + q.qy * half,
        half,
        half
      );
    }
  }

  _drawTransitionBaked(ctx, tr, direction, tileSize) {
    const sx = tr.x * tileSize;
    const sy = tr.y * tileSize;
    const dw = tr.w * tileSize;
    const dh = tr.h * tileSize;

    ctx.save();
    if (tr.kind === 'grate') {
      const img = this.assets.get('transition_grate');
      if (img) {
        ctx.drawImage(img, sx, sy, dw, dh);
      }
      ctx.strokeStyle =
        direction === 'down'
          ? 'rgba(232, 178, 76, 0.58)'
          : 'rgba(130, 206, 232, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx + dw / 2, sy + dh / 2, dw * 0.42, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const img = this.assets.get(tr.kind) || this.assets.get('stairs_c');
      const crop = STAIR_CROPS[tr.kind];
      if (img) {
        ctx.translate(sx + dw / 2, sy + dh / 2);
        if (direction === 'up') {
          ctx.rotate(Math.PI);
        }
        if (crop && (img.naturalWidth || img.width) >= crop.sw) {
          ctx.drawImage(
            img,
            crop.sx,
            crop.sy,
            crop.sw,
            crop.sh,
            -dw / 2,
            -dh / 2,
            dw,
            dh
          );
        } else {
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        }
      }
      ctx.restore();
      ctx.save();

      // Depth-cue gradient so staircases read as physically descending into shadow or ascending toward light
      if (direction === 'down') {
        // Descending stairs: floor-level lip at top (sy) plunging into deep shadow at bottom (sy + dh)
        const descGrad = ctx.createLinearGradient(0, sy, 0, sy + dh);
        descGrad.addColorStop(0.0, 'rgba(255, 242, 210, 0.08)');
        descGrad.addColorStop(0.28, 'rgba(12, 10, 14, 0.16)');
        descGrad.addColorStop(0.68, 'rgba(5, 4, 8, 0.56)');
        descGrad.addColorStop(1.0, 'rgba(2, 2, 4, 0.86)');
        ctx.fillStyle = descGrad;
        ctx.fillRect(sx, sy, dw, dh);
      } else {
        // Ascending stairs: current-floor entry shadow at bottom (sy + dh) rising toward lit upper landing at top (sy)
        const ascGrad = ctx.createLinearGradient(0, sy + dh, 0, sy);
        ascGrad.addColorStop(0.0, 'rgba(8, 10, 14, 0.42)');
        ascGrad.addColorStop(0.38, 'rgba(18, 22, 28, 0.12)');
        ascGrad.addColorStop(0.76, 'rgba(218, 232, 248, 0.16)');
        ascGrad.addColorStop(1.0, 'rgba(244, 248, 255, 0.34)');
        ctx.fillStyle = ascGrad;
        ctx.fillRect(sx, sy, dw, dh);
      }

      // Subtle side-wall recess shadow along left & right treads for carved stone depth
      const sideGrad = ctx.createLinearGradient(sx, 0, sx + dw, 0);
      sideGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.34)');
      sideGrad.addColorStop(0.18, 'rgba(0, 0, 0, 0)');
      sideGrad.addColorStop(0.82, 'rgba(0, 0, 0, 0)');
      sideGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.34)');
      ctx.fillStyle = sideGrad;
      ctx.fillRect(sx, sy, dw, dh);

      // Frame stone staircases with full-scale Forgotten Adventures slate railings & corner newel pillars
      const railImg =
        tr.h >= 2
          ? this.assets.get('stair_railing_1x2') || this.assets.get('stair_railing_b')
          : this.assets.get('stair_railing_b') || this.assets.get('stair_railing_c');
      const shortRailImg = this.assets.get('stair_railing_b') || this.assets.get('stair_railing_c') || railImg;
      const pillarImg =
        direction === 'down'
          ? this.assets.get('stair_pillar_a1') || this.assets.get('stair_pillar_b2')
          : this.assets.get('stair_pillar_b2') || this.assets.get('stair_pillar_a1');

      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2;

      if (railImg) {
        const railW = tileSize * 1.18;
        // Left & right banister rails along the stairs
        ctx.drawImage(railImg, sx - railW * 0.5, sy, railW, dh);
        ctx.drawImage(railImg, sx + dw - railW * 0.5, sy, railW, dh);
      }
      // Back railing along the closed end (top of 'up' stairs, bottom of 'down' stairs)
      if (shortRailImg) {
        const railW = tileSize * 1.18;
        const backY = direction === 'up' ? sy : sy + dh;
        ctx.save();
        ctx.translate(sx + dw * 0.5, backY);
        ctx.rotate(HALF_PI);
        ctx.drawImage(shortRailImg, -railW * 0.5, -dw * 0.5, railW, dw);
        ctx.restore();
      }
      if (pillarImg) {
        // Forging crisp stone newel posts at all 4 stairwell corners (200px canvas has ~36px post center)
        const pSz = tileSize * 1.32;
        const halfP = pSz * 0.5;
        const corners = [
          [sx, sy],
          [sx + dw, sy],
          [sx, sy + dh],
          [sx + dw, sy + dh],
        ];
        for (const [cx, cy] of corners) {
          ctx.drawImage(pillarImg, cx - halfP, cy - halfP, pSz, pSz);
        }
      }

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.strokeStyle =
        direction === 'down'
          ? 'rgba(232, 178, 76, 0.52)'
          : 'rgba(130, 206, 232, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx + 5, sy + 4, dw - 10, dh - 8);
    }
    ctx.restore();
  }

  _connectsWall(map, tx, ty, nx, ny, dirFromWall) {
    const t = map.getTile(nx, ny);
    if (t === TILE.DOOR_CLOSED || t === TILE.DOOR_OPEN) {
      const orient = map.getDoorOrientation(nx, ny);
      if (orient === 'h' && (dirFromWall === 'E' || dirFromWall === 'W')) return true;
      if (orient === 'v' && (dirFromWall === 'N' || dirFromWall === 'S')) return true;
      return false;
    }

    if (t !== TILE.WALL) return false;

    if (dirFromWall === 'N' || dirFromWall === 'S') {
      return (
        isInteriorTile(map.getTile(tx - 1, ty)) ||
        isInteriorTile(map.getTile(tx + 1, ty)) ||
        isInteriorTile(map.getTile(nx - 1, ny)) ||
        isInteriorTile(map.getTile(nx + 1, ny))
      );
    }

    return (
      isInteriorTile(map.getTile(tx, ty - 1)) ||
      isInteriorTile(map.getTile(tx, ty + 1)) ||
      isInteriorTile(map.getTile(nx, ny - 1)) ||
      isInteriorTile(map.getTile(nx, ny + 1))
    );
  }

  _buildWallLayout(map) {
    const layout = new Array(map.width * map.height).fill(null);
    const masks = new Uint8Array(map.width * map.height);
    const theme = map.theme;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.getTile(x, y) !== TILE.WALL) continue;
        let mask = 0;
        if (this._connectsWall(map, x, y, x, y - 1, 'N')) mask |= 1;
        if (this._connectsWall(map, x, y, x + 1, y, 'E')) mask |= 2;
        if (this._connectsWall(map, x, y, x, y + 1, 'S')) mask |= 4;
        if (this._connectsWall(map, x, y, x - 1, y, 'W')) mask |= 8;
        masks[map.idx(x, y)] = mask;
      }
    }

    const packSpans = (len) => {
      const spans = [];
      let rem = len;
      while (rem > 0) {
        if (rem === 4 || rem === 2) {
          spans.push(2);
          rem -= 2;
        } else if (rem >= 3) {
          spans.push(3);
          rem -= 3;
        } else {
          spans.push(1);
          rem -= 1;
        }
      }
      return spans;
    };

    const isSpanCracked = (variantRoll, anyDamaged) => {
      const chance = anyDamaged ? theme.damagedWallCrackedChance : theme.wallCrackedChance;
      return variantRoll < chance * 100;
    };

    const pickStraightSprite = (spanLen, cracked) => {
      if (spanLen === 3) return cracked ? 'wall_straight_3x1_2' : 'wall_straight_3x1_1';
      if (spanLen === 2) return cracked ? 'wall_straight_2x1_2' : 'wall_straight_2x1_1';
      return cracked ? 'wall_straight_1x1_2' : 'wall_straight_1x1_1';
    };

    const isWallCrackTile = (tx, ty) => Boolean(map.hasWallCrack && map.hasWallCrack(tx, ty));

    // Pack horizontal straight runs (mask === 10: E + W), leaving wall crack tiles solo
    for (let y = 0; y < map.height; y++) {
      let x = 0;
      while (x < map.width) {
        if (map.getTile(x, y) === TILE.WALL && masks[map.idx(x, y)] === 10 && !isWallCrackTile(x, y)) {
          const runStart = x;
          while (
            x < map.width &&
            map.getTile(x, y) === TILE.WALL &&
            masks[map.idx(x, y)] === 10 &&
            !isWallCrackTile(x, y)
          ) {
            x++;
          }
          const spans = packSpans(x - runStart);
          let cursor = runStart;
          for (const spanLen of spans) {
            let anyDamaged = false;
            for (let s = 0; s < spanLen; s++) {
              if (map.isDamaged(cursor + s, y)) anyDamaged = true;
            }
            const cracked = isSpanCracked(map.variants[map.idx(cursor, y)], anyDamaged);
            const spriteKey = pickStraightSprite(spanLen, cracked);
            for (let s = 0; s < spanLen; s++) {
              layout[map.idx(cursor + s, y)] = {
                spriteKey,
                rot: 0,
                sliceIndex: s,
                spanLen,
              };
            }
            cursor += spanLen;
          }
        } else {
          x++;
        }
      }
    }

    // Pack vertical straight runs (mask === 5: N + S), leaving wall crack tiles solo
    for (let x = 0; x < map.width; x++) {
      let y = 0;
      while (y < map.height) {
        if (map.getTile(x, y) === TILE.WALL && masks[map.idx(x, y)] === 5 && !isWallCrackTile(x, y)) {
          const runStart = y;
          while (
            y < map.height &&
            map.getTile(x, y) === TILE.WALL &&
            masks[map.idx(x, y)] === 5 &&
            !isWallCrackTile(x, y)
          ) {
            y++;
          }
          const spans = packSpans(y - runStart);
          let cursor = runStart;
          for (const spanLen of spans) {
            let anyDamaged = false;
            for (let s = 0; s < spanLen; s++) {
              if (map.isDamaged(x, cursor + s)) anyDamaged = true;
            }
            const cracked = isSpanCracked(map.variants[map.idx(x, cursor)], anyDamaged);
            const spriteKey = pickStraightSprite(spanLen, cracked);
            for (let s = 0; s < spanLen; s++) {
              layout[map.idx(x, cursor + s)] = {
                spriteKey,
                rot: HALF_PI,
                sliceIndex: s,
                spanLen,
              };
            }
            cursor += spanLen;
          }
        } else {
          y++;
        }
      }
    }

    // Fill wall cracks, corners, T-junctions, cross joints, endcaps, and isolated pillars
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const idx = map.idx(x, y);
        if (map.getTile(x, y) !== TILE.WALL || layout[idx]) continue;

        const crackInfo = map.getWallCrack ? map.getWallCrack(x, y) : null;
        if (crackInfo) {
          layout[idx] = {
            spriteKey: 'wall_crack_1x1',
            rot: crackInfo.orient === 'v' ? HALF_PI : 0,
            sliceIndex: 0,
            spanLen: 1,
          };
          continue;
        }

        const spec = WALL_MASK_LUT[masks[idx]];
        const cracked = isSpanCracked(map.variants[idx], map.isDamaged(x, y));

        let spriteKey = 'wall_straight_1x1_1';
        if (spec.kind === 'pillar') spriteKey = cracked ? 'pillar_earthy' : 'pillar_solid';
        else if (spec.kind === 'end') spriteKey = cracked ? 'wall_end_2' : 'wall_end_1';
        else if (spec.kind === 'corner') spriteKey = cracked ? 'wall_corner_2' : 'wall_corner_1';
        else if (spec.kind === 'tee') spriteKey = cracked ? 'wall_tee_2' : 'wall_tee_1';
        else if (spec.kind === 'cross') spriteKey = cracked ? 'wall_cross_2' : 'wall_cross_1';

        layout[idx] = {
          spriteKey,
          rot: spec.rot,
          sliceIndex: 0,
          spanLen: 1,
        };
      }
    }

    return layout;
  }

  _drawAutoWall(ctx, map, tx, ty, sx, sy, size) {
    const entry = this._wallLayout ? this._wallLayout[map.idx(tx, ty)] : null;
    if (!entry) return;

    const img = this.assets.get(entry.spriteKey);
    if (!img) return;

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;

    ctx.save();
    // Baked ONCE onto _staticCanvas so drop shadows have zero per-frame cost!
    ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
    ctx.shadowBlur = 7;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3;

    ctx.translate(sx + size / 2, sy + size / 2);
    if (entry.rot !== 0) {
      ctx.rotate(entry.rot);
    }

    if (entry.spanLen > 1 && iw >= ih * entry.spanLen) {
      const sliceW = iw / entry.spanLen;
      const srcX = entry.sliceIndex * sliceW;
      ctx.drawImage(
        img,
        srcX,
        0,
        sliceW,
        ih,
        -size / 2 - 0.5,
        -size / 2 - 0.5,
        size + 1,
        size + 1
      );
    } else {
      ctx.drawImage(img, -size / 2 - 0.5, -size / 2 - 0.5, size + 1, size + 1);
    }
    ctx.restore();
  }

  _drawPillar(ctx, map, tx, ty, sx, sy, size) {
    const style = map.isDamaged(tx, ty) ? 'earthy' : map.theme.pillarStyle;
    let key = 'pillar_brick';
    if (style === 'earthy') key = 'pillar_earthy';
    else if (style === 'solid') key = 'pillar_solid';
    else if (style === 'mix') {
      key = map.variants[map.idx(tx, ty)] < 55 ? 'pillar_brick' : 'pillar_solid';
    }

    const img = this.assets.get(key) || this.assets.get('pillar_solid');
    if (!img) return;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 4;
    ctx.drawImage(img, sx, sy, size, size);
    ctx.restore();
  }

  _drawDoorLeaf(ctx, map, tx, ty, tile, sx, sy, size) {
    const orient = map.getDoorOrientation(tx, ty);
    const isVertical = orient === 'v';
    const isOpen = tile === TILE.DOOR_OPEN;

    const style = map.theme.doorStyle;
    let doorKey = 'door_slate_d';
    if (style === 'e') doorKey = 'door_slate_e';
    else if (style === 'mix') {
      doorKey = map.variants[map.idx(tx, ty)] < 50 ? 'door_slate_e' : 'door_slate_d';
    }
    const doorImg = this.assets.get(doorKey);
    if (!doorImg) return;

    ctx.save();
    ctx.translate(sx + size / 2, sy + size / 2);
    if (isVertical) {
      ctx.rotate(HALF_PI);
    }

    if (isOpen) {
      const hingeX = size * 0.42;
      ctx.translate(hingeX, 0);
      ctx.rotate(-Math.PI * 0.44);
      ctx.drawImage(doorImg, -size / 2 - hingeX, -size / 2, size, size);
    } else {
      ctx.drawImage(doorImg, -size / 2, -size / 2, size, size);
    }
    ctx.restore();
  }

  _drawFurniturePiece(ctx, item, tileSize, withShadow) {
    const cx = (item.x + item.w / 2 + (item.offsetX || 0)) * tileSize;
    const cy = (item.y + item.h / 2 + (item.offsetY || 0)) * tileSize;
    const isQuarterTurn = Math.abs(Math.abs(item.rot) - HALF_PI) < 0.05;
    const scaleX = item.drawScaleX || 1;
    const scaleY = item.drawScaleY || 1;
    const drawW = (isQuarterTurn ? item.h : item.w) * tileSize * scaleX;
    const drawH = (isQuarterTurn ? item.w : item.h) * tileSize * scaleY;

    // Carved stone floor medallion inlay for uncommon Candlekeep deity symbols
    if (item.isFloorInlay && item.deityKey) {
      const deityImg = this.assets.getFurniture(item.deityKey);
      const radius = Math.min(drawW, drawH) * 0.44;
      ctx.save();
      ctx.translate(cx, cy);

      // Subtle recessed slate & tarnished brass circular medallion ring
      ctx.fillStyle = 'rgba(14, 12, 16, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(196, 164, 108, 0.42)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(218, 188, 130, 0.24)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (deityImg) {
        const iw = deityImg.naturalWidth || deityImg.width || 1;
        const ih = deityImg.naturalHeight || deityImg.height || 1;
        const maxDim = radius * 1.32;
        const fit = maxDim / Math.max(iw, ih);
        ctx.globalAlpha = 0.78;
        ctx.drawImage(deityImg, (-iw * fit) / 2, (-ih * fit) / 2, iw * fit, ih * fit);
      }
      ctx.restore();
      return;
    }

    // Composite beds on bake with frame + white pillow + optional horizontally mirrored blanket
    if (item.bedSpec) {
      const baseImg = this.assets.getFurniture('bed_base');
      if (!baseImg) return;
      const pillowImg = item.bedSpec.pillowKey
        ? this.assets.getFurniture(item.bedSpec.pillowKey)
        : null;
      const blanketImg = item.bedSpec.blanketKey
        ? this.assets.getFurniture(item.bedSpec.blanketKey)
        : null;

      ctx.save();
      ctx.translate(cx, cy);
      if (item.rot) ctx.rotate(item.rot);

      if (withShadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 2;
      }
      ctx.drawImage(baseImg, -drawW / 2, -drawH / 2, drawW, drawH);

      // Disable outer shadow before layering pillow and blanket onto the mattress
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      if (pillowImg) {
        const pw = drawW * 0.82;
        const ph = pw;
        const py = -drawH / 2 + drawH * 0.04;
        ctx.save();
        if (item.bedSpec.flipPillow) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(pillowImg, -pw / 2, py, pw, ph);
        ctx.restore();
      }

      if (blanketImg) {
        ctx.save();
        if (item.bedSpec.flipBlanket) {
          ctx.scale(-1, 1);
        }
        ctx.drawImage(blanketImg, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }

      ctx.restore();
      return;
    }

    // Composite sacred Candlekeep altars: slate stone slab + silk runner + book cradle + religious tome + flanking candles
    if (item.altarSpec) {
      const baseImg = this.assets.getFurniture(item.key);
      if (!baseImg) return;
      const spec = item.altarSpec;

      ctx.save();
      ctx.translate(cx, cy);
      if (item.rot) ctx.rotate(item.rot);

      if (withShadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.56)';
        ctx.shadowBlur = 7;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 3;
      }
      ctx.drawImage(baseImg, -drawW / 2, -drawH / 2, drawW, drawH);

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // Silk cloth runner draped along the stone top
      if (spec.runnerKey) {
        const runnerImg = this.assets.getFurniture(spec.runnerKey);
        if (runnerImg) {
          ctx.drawImage(runnerImg, -drawW * 0.46, -drawH * 0.46, drawW * 0.92, drawH * 0.92);
        }
      }

      // Optional dark-wood tome cradle beneath the central sacred book
      if (spec.holderKey) {
        const holderImg = this.assets.getFurniture(spec.holderKey);
        if (holderImg) {
          const hs = tileSize * 0.84;
          ctx.drawImage(holderImg, -hs / 2, -hs / 2, hs, hs);
        }
      }

      // Central open religious scripture or ornate deity tome
      if (spec.bookKey) {
        const bookImg = this.assets.getFurniture(spec.bookKey);
        if (bookImg) {
          const bs = tileSize * (spec.holderKey ? 0.82 : 0.86);
          ctx.drawImage(bookImg, -bs / 2, -bs / 2, bs, bs);
        }
      }

      // Flanking metal candle holders & white wax altar candles
      const holderCandleImg = spec.candleHolderKey
        ? this.assets.getFurniture(spec.candleHolderKey)
        : null;
      const candleImg = spec.candleKey ? this.assets.getFurniture(spec.candleKey) : null;
      const candleOffsets = [-drawW * 0.33, drawW * 0.33];
      for (const ox of candleOffsets) {
        if (holderCandleImg) {
          const cs = tileSize * 0.82;
          ctx.drawImage(holderCandleImg, ox - cs / 2, -cs / 2 - drawH * 0.04, cs, cs);
        }
        if (candleImg) {
          const ws = tileSize * 0.78;
          ctx.drawImage(candleImg, ox - ws / 2, -ws / 2 - drawH * 0.04, ws, ws);
        }
      }

      ctx.restore();
      return;
    }

    const img = this.assets.getFurniture(item.key);
    if (!img) return;

    ctx.save();
    if (withShadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
      ctx.shadowBlur = item.key.startsWith('statue_') ? 7 : 5;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = item.key.startsWith('statue_') ? 3 : 2;
    }
    ctx.translate(cx, cy);
    if (item.rot) {
      ctx.rotate(item.rot);
    }
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

    // Uncommon woven deity symbol embroidered into the center of a library rug
    if (item.layer === 'rug' && item.deityKey) {
      const deityImg = this.assets.getFurniture(item.deityKey);
      if (deityImg) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        const minSide = Math.min(drawW, drawH);
        const ringR = minSide * 0.34;
        ctx.strokeStyle = 'rgba(226, 192, 118, 0.44)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();

        const iw = deityImg.naturalWidth || deityImg.width || 1;
        const ih = deityImg.naturalHeight || deityImg.height || 1;
        const maxDim = ringR * 1.52;
        const fit = maxDim / Math.max(iw, ih);
        ctx.globalAlpha = 0.84;
        ctx.drawImage(deityImg, (-iw * fit) / 2, (-ih * fit) / 2, iw * fit, ih * fit);
      }
    }
    ctx.restore();
  }

  _drawStatueAuras(ctx, map, cam, tileSize, timeSec) {
    if (!map.statues || map.statues.length === 0) return;
    for (const st of map.statues) {
      if (!map.inBounds(st.x, st.y) || map.visible[map.idx(st.x, st.y)] !== 1) continue;
      const px = st.cx * tileSize - cam.x;
      const py = st.cy * tileSize - cam.y;
      if (px < -tileSize * 2 || px > this.width + tileSize * 2 || py < -tileSize * 2 || py > this.height + tileSize * 2) {
        continue;
      }

      const pulse = 0.65 + Math.sin(timeSec * 4.1 + st.id * 1.9) * 0.35;
      ctx.save();
      if (st.kind === 'vigil_lantern') {
        // Warm flickering lantern glow around the statue's outstretched lantern hand
        const handDist = tileSize * 0.42;
        const lx = px + Math.cos(st.rot + 0.95) * handDist;
        const ly = py + Math.sin(st.rot + 0.95) * handDist;
        const r = tileSize * (st.used ? 0.95 : 1.55) * (0.94 + pulse * 0.08);
        const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
        grad.addColorStop(0, st.used ? 'rgba(255, 200, 118, 0.28)' : 'rgba(255, 224, 146, 0.52)');
        grad.addColorStop(0.45, st.used ? 'rgba(232, 142, 48, 0.10)' : 'rgba(240, 152, 54, 0.22)');
        grad.addColorStop(1, 'rgba(232, 120, 32, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (st.kind === 'shrine_offering' && !st.used) {
        // Subtle divine shimmer inside the offering bowl
        const r = tileSize * 0.62;
        const grad = ctx.createRadialGradient(px, py, 2, px, py, r);
        grad.addColorStop(0, `rgba(248, 214, 126, ${(0.36 * pulse).toFixed(2)})`);
        grad.addColorStop(0.6, `rgba(186, 134, 240, ${(0.14 * pulse).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(186, 134, 240, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (!st.used) {
        // Gentle golden sparkle on uninspected Wayfinder / Memorial plaques
        const spR = 4.2 * (0.75 + pulse * 0.35);
        ctx.fillStyle = `rgba(255, 232, 158, ${(0.72 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py - tileSize * 0.18, spR * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawCandleFlames(ctx, map, cam, tileSize, timeSec) {
    if (!map.candleLights || map.candleLights.length === 0) return;
    ctx.save();
    for (const c of map.candleLights) {
      const tx = Math.floor(c.x);
      const ty = Math.floor(c.y);
      if (!map.inBounds(tx, ty) || map.visible[map.idx(tx, ty)] !== 1) continue;
      const px = c.x * tileSize - cam.x;
      const py = c.y * tileSize - cam.y;
      if (px < -tileSize || px > this.width + tileSize || py < -tileSize || py > this.height + tileSize) {
        continue;
      }
      const flicker = 0.85 + Math.sin(timeSec * 12.5 + c.phase) * 0.15;
      const r = tileSize * 0.68 * flicker;
      const grad = ctx.createRadialGradient(px, py, 1, px, py, r);
      grad.addColorStop(0, 'rgba(255, 240, 175, 0.72)');
      grad.addColorStop(0.28, 'rgba(255, 184, 72, 0.32)');
      grad.addColorStop(1, 'rgba(240, 128, 28, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();

      // Tiny crisp Candlekeep-safe candle flame core
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.arc(px, py, 2.3 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSecretVaults(ctx, map, cam, tileSize, timeSec) {
    if (!map.secretVaults || map.secretVaults.length === 0) return;
    for (const vault of map.secretVaults) {
      // Secret caches remain completely hidden until unlocked by inspecting the Wayfinder Pointing Statue!
      if (!vault.discovered) continue;
      if (!map.inBounds(vault.x, vault.y) || map.explored[map.idx(vault.x, vault.y)] !== 1) continue;
      const isVisible = map.visible[map.idx(vault.x, vault.y)] === 1;
      const px = vault.cx * tileSize - cam.x;
      const py = vault.cy * tileSize - cam.y;
      if (px < -tileSize * 2 || px > this.width + tileSize * 2 || py < -tileSize * 2 || py > this.height + tileSize * 2) {
        continue;
      }

      const spriteKey = vault.opened ? 'treasure_chest_empty' : 'treasure_chest_gold';
      const img = this.assets.getFurniture(spriteKey) || this.assets.getFurniture('treasure_chest_closed');
      ctx.save();
      ctx.globalAlpha = isVisible ? 1 : 0.45;
      ctx.translate(px, py);

      // Subtle golden reveal aura around an unopened discovered secret vault strongbox
      if (!vault.opened && isVisible) {
        const pulse = 0.65 + Math.sin(timeSec * 5.2 + vault.id) * 0.35;
        const r = tileSize * 0.72;
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
        grad.addColorStop(0, `rgba(255, 224, 118, ${(0.45 * pulse).toFixed(2)})`);
        grad.addColorStop(0.6, `rgba(232, 168, 56, ${(0.18 * pulse).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(232, 168, 56, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (img) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;
        const sz = tileSize * 0.92;
        ctx.rotate(vault.rot || 0);
        ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      }
      ctx.restore();
    }
  }

  _drawTorches(ctx, map, cam, tileSize, timeSec) {
    const spriteKey = map.depth <= 2 ? 'wall_sconce' : 'wall_torch';
    const torchSprite = this.assets.getFurniture(spriteKey);

    for (const torch of map.torches) {
      const side = torch.side || 'N';
      const wallTx = torch.wallTx !== undefined ? torch.wallTx : Math.floor(torch.x);
      const wallTy = torch.wallTy !== undefined ? torch.wallTy : Math.floor(torch.y);
      const floorTx = wallTx + (side === 'W' ? 1 : side === 'E' ? -1 : 0);
      const floorTy = wallTy + (side === 'N' ? 1 : side === 'S' ? -1 : 0);

      const wallVis = map.inBounds(wallTx, wallTy) && map.visible[map.idx(wallTx, wallTy)];
      const floorVis = map.inBounds(floorTx, floorTy) && map.visible[map.idx(floorTx, floorTy)];
      if (!wallVis && !floorVis) continue;

      // Mount iron bracket flush on the inner masonry face (0.21 tiles from wall tile border)
      let drawTileX = wallTx + 0.5;
      let drawTileY = wallTy + 1.04;
      let rot = -HALF_PI;
      let haloOffX = 0;
      let haloOffY = tileSize * 0.14;

      if (side === 'S') {
        drawTileX = wallTx + 0.5;
        drawTileY = wallTy - 0.04;
        rot = HALF_PI;
        haloOffY = -tileSize * 0.14;
      } else if (side === 'W') {
        drawTileX = wallTx + 1.04;
        drawTileY = wallTy + 0.5;
        rot = Math.PI;
        haloOffX = tileSize * 0.14;
        haloOffY = 0;
      } else if (side === 'E') {
        drawTileX = wallTx - 0.04;
        drawTileY = wallTy + 0.5;
        rot = 0;
        haloOffX = -tileSize * 0.14;
        haloOffY = 0;
      }

      const px = drawTileX * tileSize - cam.x;
      const py = drawTileY * tileSize - cam.y;
      if (
        px < -tileSize * 2 ||
        px > this.width + tileSize * 2 ||
        py < -tileSize * 2 ||
        py > this.height + tileSize * 2
      ) {
        continue;
      }

      const pulse = 0.86 + Math.sin(timeSec * 10 + torch.phase) * 0.14;
      const haloR = tileSize * 1.55 * pulse;
      const hx = px + haloOffX;
      const hy = py + haloOffY;

      const grad = ctx.createRadialGradient(hx, hy, 2, hx, hy, haloR);
      grad.addColorStop(0, 'rgba(255, 178, 72, 0.34)');
      grad.addColorStop(0.5, 'rgba(216, 114, 34, 0.11)');
      grad.addColorStop(1, 'rgba(216, 114, 34, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(hx, hy, haloR, 0, Math.PI * 2);
      ctx.fill();

      if (torchSprite) {
        const tSize = tileSize * 0.78;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.drawImage(torchSprite, -tSize / 2, -tSize / 2, tSize, tSize);
        ctx.restore();
      } else {
        ctx.fillStyle = '#3b2e26';
        ctx.fillRect(px - 2, py, 4, 7);
        ctx.fillStyle = '#e87a24';
        ctx.beginPath();
        ctx.arc(hx, hy, 4.4 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawCrushedDoorRubble(ctx, map, tx, ty, sx, sy, tileSize) {
    const cx = sx + tileSize / 2;
    const cy = sy + tileSize / 2;
    const orient = map.getDoorOrientation(tx, ty);
    const rubbleImg = this.assets.getFurniture('rubble_1x1');
    const woodRubble = this.assets.getFurniture('nest_small');

    ctx.save();
    ctx.translate(cx, cy);
    if (orient === 'v') ctx.rotate(HALF_PI);

    // Dark collapsed debris shadow beneath the fallen masonry
    ctx.fillStyle = 'rgba(10, 8, 7, 0.56)';
    ctx.beginPath();
    ctx.ellipse(0, 2, tileSize * 0.56, tileSize * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    if (rubbleImg) {
      const sz = tileSize * 1.32;
      ctx.drawImage(rubbleImg, -sz / 2, -sz / 2, sz, sz);
    } else if (woodRubble) {
      const sz = tileSize * 1.24;
      ctx.drawImage(woodRubble, -sz / 2, -sz / 2, sz, sz);
    } else {
      ctx.fillStyle = '#5a5049';
      ctx.fillRect(-tileSize * 0.44, -tileSize * 0.34, tileSize * 0.88, tileSize * 0.68);
    }

    // Splintered timber cross-beam accent to read clearly as a caved-in doorway
    ctx.strokeStyle = 'rgba(106, 74, 46, 0.92)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-tileSize * 0.36, -tileSize * 0.2);
    ctx.lineTo(tileSize * 0.34, tileSize * 0.18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(54, 38, 26, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  _drawLockedDoorSeals(ctx, map, startX, endX, startY, endY, cam, tileSize, timeSec) {
    if (!map.lockedDoors || map.lockedDoors.size === 0) return;
    const pulse = 0.72 + Math.sin(timeSec * 4.2) * 0.28;

    for (const lock of map.lockedDoors.values()) {
      if (lock.unlocked) continue;
      if (lock.x < startX || lock.x > endX || lock.y < startY || lock.y > endY) continue;
      const idx = map.idx(lock.x, lock.y);
      if (!map.explored[idx]) continue;

      const px = (lock.x + 0.5) * tileSize - cam.x;
      const py = (lock.y + 0.5) * tileSize - cam.y;

      ctx.save();
      if (lock.kind === 'key') {
        // Physical wrought-iron & brass lock emblem (requires Avowed Iron Key)
        const grad = ctx.createRadialGradient(px, py, 2, px, py, tileSize * 0.48);
        grad.addColorStop(0, `rgba(255, 206, 92, ${(0.48 * pulse).toFixed(2)})`);
        grad.addColorStop(0.55, `rgba(196, 134, 38, ${(0.2 * pulse).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(196, 134, 38, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, tileSize * 0.48, 0, Math.PI * 2);
        ctx.fill();

        // Padlock shackle
        ctx.strokeStyle = `rgba(226, 212, 184, ${(0.92 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(px, py - 4, 4.5, Math.PI, 0);
        ctx.stroke();

        // Padlock body
        ctx.fillStyle = 'rgba(34, 24, 16, 0.94)';
        ctx.strokeStyle = `rgba(242, 194, 96, ${(0.95 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.fillRect(px - 7, py - 3, 14, 11);
        ctx.strokeRect(px - 7, py - 3, 14, 11);

        // Glowing brass keyhole
        ctx.fillStyle = '#ffe28a';
        ctx.beginPath();
        ctx.arc(px, py + 1.2, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(px - 1, py + 2.2, 2, 3.6);
      } else {
        // Ancient Avowed Riddle / Secret Passage Ward (silver-blue & candlelight gold)
        const grad = ctx.createRadialGradient(px, py, 2, px, py, tileSize * 0.56);
        grad.addColorStop(0, `rgba(148, 222, 255, ${(0.52 * pulse).toFixed(2)})`);
        grad.addColorStop(0.55, `rgba(74, 154, 218, ${(0.22 * pulse).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(74, 154, 218, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, tileSize * 0.56, 0, Math.PI * 2);
        ctx.fill();

        if (lock.secret) {
          ctx.strokeStyle = `rgba(148, 222, 255, ${(0.55 * pulse).toFixed(2)})`;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(px, py, 14, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Deneir's Avowed Scribe Glyph: open eye beneath a small lit candle flame
        ctx.strokeStyle = `rgba(176, 232, 255, ${(0.94 * pulse).toFixed(2)})`;
        ctx.fillStyle = 'rgba(14, 22, 34, 0.9)';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.ellipse(px, py + 2.5, 9.5, 5.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#9be2ff';
        ctx.beginPath();
        ctx.arc(px, py + 2.5, 2.7, 0, Math.PI * 2);
        ctx.fill();

        // Tiny golden candle flame above the eye
        ctx.fillStyle = '#ffd978';
        ctx.beginPath();
        ctx.moveTo(px, py - 9.5);
        ctx.quadraticCurveTo(px + 3.2, py - 5.2, px, py - 3.6);
        ctx.quadraticCurveTo(px - 3.2, py - 5.2, px, py - 9.5);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawWallCracks(ctx, map, player, startX, endX, startY, endY, cam, tileSize, timeSec) {
    if (!map.wallCracks || map.wallCracks.size === 0) return;
    const canBypass = Boolean(player && player.hero && player.hero.canCrackBypass);
    const isTiny = Boolean(player && player.isTinyWildShaped);
    const hasCrackArt = Boolean(this.assets.get('wall_crack_1x1'));

    for (const crack of map.wallCracks.values()) {
      if (crack.x < startX || crack.x > endX || crack.y < startY || crack.y > endY) continue;
      const idx = map.idx(crack.x, crack.y);
      if (!map.explored[idx]) continue;
      const isVis = map.visible[idx] === 1;

      const x0 = crack.x * tileSize - cam.x;
      const y0 = crack.y * tileSize - cam.y;
      const cx = x0 + tileSize * 0.5;
      const cy = y0 + tileSize * 0.5;
      const pulse = 0.55 + Math.sin(timeSec * 4.6 + crack.x * 1.3 + crack.y * 0.7) * 0.3;

      ctx.save();
      ctx.globalAlpha = isVis ? 1 : 0.45;

      // Fallback procedural crack only if the slate cracked-wall tile didn't load
      if (!hasCrackArt) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(6, 5, 6, 0.94)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        if (crack.orient === 'h') {
          ctx.moveTo(cx - 2, y0 + 4);
          ctx.lineTo(cx + 3, y0 + tileSize * 0.5);
          ctx.lineTo(cx - 1, y0 + tileSize - 4);
        } else {
          ctx.moveTo(x0 + 4, cy - 2);
          ctx.lineTo(x0 + tileSize * 0.5, cy + 3);
          ctx.lineTo(x0 + tileSize - 4, cy - 1);
        }
        ctx.stroke();
      }

      // Highlight like an interactable for Tiny Wild Shape users (Solana!) when visible
      if (isVis && canBypass) {
        const glowAlpha = isTiny ? 0.5 + pulse * 0.35 : 0.28 + pulse * 0.26;
        const grad = ctx.createRadialGradient(cx, cy, 3, cx, cy, tileSize * 0.58);
        grad.addColorStop(0, `rgba(148, 246, 158, ${(glowAlpha * 0.65).toFixed(2)})`);
        grad.addColorStop(0.6, `rgba(240, 204, 104, ${(glowAlpha * 0.28).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(110, 220, 120, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, tileSize * 0.58, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isTiny
          ? `rgba(142, 248, 154, ${(0.65 + pulse * 0.3).toFixed(2)})`
          : `rgba(244, 206, 104, ${(0.48 + pulse * 0.32).toFixed(2)})`;
        ctx.lineWidth = isTiny ? 2.2 : 1.6;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(x0 + 3, y0 + 3, tileSize - 6, tileSize - 6);
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  _drawSearchableGlints(ctx, map, cam, tileSize, timeSec) {
    if (!map.searchables || map.searchables.length === 0) return;

    for (const s of map.searchables) {
      if (s.searched) continue;
      // Only glint when the searchable furniture itself is directly in line-of-sight (never through walls)
      let vis = false;
      for (let fy = s.y; fy < s.y + s.h && !vis; fy++) {
        for (let fx = s.x; fx < s.x + s.w && !vis; fx++) {
          if (map.inBounds(fx, fy) && map.visible[map.idx(fx, fy)] === 1) {
            vis = true;
          }
        }
      }
      if (!vis) continue;

      const px = s.cx * tileSize - cam.x;
      const py = s.cy * tileSize - cam.y;
      if (px < -tileSize || px > this.width + tileSize || py < -tileSize || py > this.height + tileSize) {
        continue;
      }

      const phase = timeSec * 3.8 + s.id * 1.7;
      const pulse = 0.45 + Math.sin(phase) * 0.55;
      const isSpecial = s.rewardKind === 'tome' || s.rewardKind === 'key';
      const r = (isSpecial ? 6.5 : 4.5) * (0.75 + pulse * 0.35);

      ctx.save();
      ctx.translate(px, py - 4);
      ctx.globalAlpha = 0.45 + pulse * 0.5;
      ctx.fillStyle = isSpecial ? '#ffe27a' : '#e8d8b5';
      // Four-point star sparkle
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.28, -r * 0.28);
      ctx.lineTo(r, 0);
      ctx.lineTo(r * 0.28, r * 0.28);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.28, r * 0.28);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-r * 0.28, -r * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawBroodNest(ctx, nest, cam, tileSize, isTargeted, timeSec) {
    const px = nest.x * tileSize - cam.x;
    const py = nest.y * tileSize - cam.y;
    const dw = nest.drawW * tileSize;
    const dh = nest.drawH * tileSize;
    const r = nest.radius * tileSize;
    const pulse = 0.65 + Math.sin(nest.pulsePhase) * 0.35;

    if (isTargeted) {
      ctx.strokeStyle = 'rgba(232, 68, 60, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(px, py + r * 0.15, r + 6, r * 0.78 + 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (nest.isMindSlivered) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(timeSec * 2.2);
      ctx.strokeStyle = 'rgba(176, 98, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(px, py + dh * 0.22, dw * 0.44, dh * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slate & timber rubble pile sprite
    const sprite = this.assets.getFurniture(nest.spriteKey);
    if (sprite) {
      ctx.drawImage(sprite, px - dw / 2, py - dh / 2, dw, dh);
    } else {
      ctx.fillStyle = '#575049';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm mechanical brood glow pulsing from within the rubble cracks
    const glowGrad = ctx.createRadialGradient(px, py, 2, px, py, r * 0.95);
    glowGrad.addColorStop(0, `rgba(255, 168, 52, ${(0.42 * pulse).toFixed(2)})`);
    glowGrad.addColorStop(0.6, `rgba(210, 96, 22, ${(0.18 * pulse).toFixed(2)})`);
    glowGrad.addColorStop(1, 'rgba(180, 72, 16, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.95, 0, Math.PI * 2);
    ctx.fill();

    if (nest.isHeatMetaled) {
      const heatPulse = 0.78 + Math.sin(timeSec * 10) * 0.22;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const heatGrad = ctx.createRadialGradient(px, py, r * 0.12, px, py, r * 1.35);
      heatGrad.addColorStop(0, `rgba(255, 198, 72, ${(0.62 * heatPulse).toFixed(2)})`);
      heatGrad.addColorStop(0.5, `rgba(255, 114, 18, ${(0.46 * heatPulse).toFixed(2)})`);
      heatGrad.addColorStop(1, 'rgba(255, 68, 0, 0)');
      ctx.fillStyle = heatGrad;
      ctx.beginPath();
      ctx.arc(px, py, r * 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (nest.isFaerieFired) {
      const fPulse = 0.72 + Math.sin(timeSec * 8.5) * 0.25;
      ctx.save();
      ctx.strokeStyle = `rgba(226, 134, 255, ${(0.92 * fPulse).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(px, py, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(218, 126, 255, ${(0.18 * fPulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Faint golden glint if a hidden Third Eye Tome is buried inside this nest
    if (nest.tome) {
      const sp = 4.5 + Math.sin(timeSec * 5 + nest.id) * 1.6;
      ctx.save();
      ctx.translate(px + r * 0.28, py - r * 0.2);
      ctx.fillStyle = 'rgba(255, 226, 122, 0.88)';
      ctx.beginPath();
      ctx.arc(0, 0, sp * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (nest.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 236, 200, 0.45)';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nest HP bar (always shown once damaged or targeted)
    if (nest.hp < nest.maxHp || isTargeted) {
      const bw = 46;
      const bh = 5;
      const bx = px - bw / 2;
      const by = py - dh * 0.48 - 8;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.84)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#d98829';
      ctx.fillRect(bx, by, Math.max(0, (nest.hp / nest.maxHp) * bw), bh);
    }
  }

  _drawLoot(ctx, item, cam, tileSize, timeSec) {
    const px = item.x * tileSize - cam.x;
    const py = item.y * tileSize - cam.y + Math.sin(timeSec * 3.6 + item.x * 1.7) * 1.3;

    let spriteKey = null;
    let drawScale = 0.54;
    if (item.kind === 'tome') {
      spriteKey = (item.tome && item.tome.color) || 'book_yellow';
      drawScale = 0.62;
      // Golden Savras halo beneath hidden Third Eye tomes
      const pulse = 0.72 + Math.sin(timeSec * 4.5 + item.x) * 0.28;
      const grad = ctx.createRadialGradient(px, py, 2, px, py, tileSize * 0.48);
      grad.addColorStop(0, `rgba(255, 224, 118, ${(0.58 * pulse).toFixed(2)})`);
      grad.addColorStop(0.6, `rgba(218, 164, 48, ${(0.22 * pulse).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(218, 164, 48, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, tileSize * 0.48, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'gold') {
      const amt = item.amount || 10;
      if (amt < 15) {
        spriteKey = 'gold_small';
        drawScale = 0.48;
      } else if (amt < 30) {
        spriteKey = 'gold_med';
        drawScale = 0.52;
      } else {
        spriteKey = 'gold_large';
        drawScale = 0.58;
      }
    } else if (item.kind === 'ration') {
      spriteKey = 'ration';
      drawScale = 0.58;
    } else if (item.kind === 'hp_potion') {
      spriteKey = 'hp_potion';
      drawScale = 0.54;
    } else if (item.kind === 'mp_potion') {
      spriteKey = 'mp_potion';
      drawScale = 0.54;
    }

    const sprite = spriteKey ? this.assets.getItem(spriteKey) : null;

    ctx.fillStyle = 'rgba(0,0,0,0.46)';
    ctx.beginPath();
    ctx.ellipse(px, py + tileSize * 0.16, tileSize * 0.18, tileSize * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sprite) {
      const drawSize = tileSize * drawScale;
      ctx.drawImage(sprite, px - drawSize / 2, py - drawSize / 2, drawSize, drawSize);
      return;
    }

    if (item.kind === 'key') {
      // Gleaming Third Eye crystal-gold seal key
      ctx.save();
      ctx.translate(px, py);
      ctx.strokeStyle = '#ffe082';
      ctx.fillStyle = '#c8922c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-4, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(9, 0);
      ctx.moveTo(6, 0);
      ctx.lineTo(6, 3.5);
      ctx.moveTo(9, 0);
      ctx.lineTo(9, 3.5);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (item.kind === 'gold') {
      ctx.fillStyle = '#c28d2c';
      ctx.beginPath();
      ctx.arc(px - 3, py + 2, 4, 0, Math.PI * 2);
      ctx.arc(px + 3, py + 2, 4, 0, Math.PI * 2);
      ctx.arc(px, py - 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe58c';
      ctx.fillRect(px - 1, py - 4, 2, 2);
    } else if (item.kind === 'ration') {
      const rx = px - 7;
      const ry = py - 5;
      const rw = 14;
      const rh = 10;
      const rr = 3;
      ctx.fillStyle = '#d9cdb4';
      ctx.beginPath();
      ctx.moveTo(rx + rr, ry);
      ctx.lineTo(rx + rw - rr, ry);
      ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
      ctx.lineTo(rx + rw, ry + rh - rr);
      ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh);
      ctx.lineTo(rx + rr, ry + rh);
      ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr);
      ctx.lineTo(rx, ry + rr);
      ctx.quadraticCurveTo(rx, ry, rx + rr, ry);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#755436';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      const isHp = item.kind === 'hp_potion';
      ctx.fillStyle = isHp ? '#c9262e' : '#2665c9';
      ctx.beginPath();
      ctx.arc(px, py + 1, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#8b6f4e';
      ctx.fillRect(px - 2.5, py - 7, 5, 3);
    }
  }

  _drawEnemy(ctx, enemy, cam, tileSize, isTargeted, timeSec = 0) {
    const px = enemy.x * tileSize - cam.x;
    const py = enemy.y * tileSize - cam.y;
    const r = enemy.radius * tileSize;
    const bob = Math.sin(enemy.animPhase) * 1.1;
    const sprite = this.assets.getEnemy(enemy.kind);
    const spriteSpec = getEnemySpriteSpec(enemy.kind);

    if (isTargeted) {
      ctx.strokeStyle = 'rgba(232, 68, 60, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py + r * 0.25, r + 6, r + 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (enemy.isMindSlivered) {
      // Fractured rotating dark-purple psychic ring indicating Mind Sliver debuff
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(timeSec * 2.4);
      ctx.strokeStyle = 'rgba(176, 98, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(88, 22, 148, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (enemy.isBranded) {
      // Radiant copper-gold Branding Shot target ring (+25% damage from Wizbang & K-9)
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-timeSec * 2.2);
      ctx.strokeStyle = 'rgba(255, 178, 66, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 3]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 144, 38, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (enemy.isEntangled) {
      ctx.save();
      ctx.strokeStyle = 'rgba(102, 224, 98, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.arc(px, py, r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (enemy.isBurning) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const a = timeSec * 5.2 + i * 2.1;
        const fx = px + Math.cos(a) * (r * 0.72);
        const fy = py + Math.sin(a) * (r * 0.55) - 4 - ((timeSec * 16 + i * 5) % 8);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 138, 38, 0.85)' : 'rgba(255, 224, 118, 0.9)';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (enemy.isHeatMetaled) {
      // Molten-orange Heat Metal underglow halo beneath the superheated construct
      const heatPulse = 0.78 + Math.sin(timeSec * 10.5) * 0.22;
      ctx.save();
      const underGrad = ctx.createRadialGradient(px, py + bob, r * 0.15, px, py + bob, r * 1.65);
      underGrad.addColorStop(0, `rgba(255, 140, 24, ${(0.68 * heatPulse).toFixed(2)})`);
      underGrad.addColorStop(0.55, `rgba(255, 86, 12, ${(0.36 * heatPulse).toFixed(2)})`);
      underGrad.addColorStop(1, 'rgba(255, 52, 0, 0)');
      ctx.fillStyle = underGrad;
      ctx.beginPath();
      ctx.arc(px, py + bob, r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 162, 42, ${(0.9 * heatPulse).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py + bob, r + 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (enemy.isFaerieFired) {
      const fPulse = 0.74 + Math.sin(timeSec * 9.0) * 0.24;
      ctx.save();
      ctx.strokeStyle = `rgba(228, 136, 255, ${(0.92 * fPulse).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.arc(px, py + bob, r + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let s = 0; s < 3; s++) {
        const ang = timeSec * 4.5 + s * 2.1;
        ctx.fillStyle = s % 2 === 0 ? 'rgba(242, 174, 255, 0.92)' : 'rgba(255, 186, 108, 0.9)';
        ctx.beginPath();
        ctx.arc(px + Math.cos(ang) * (r + 5), py + bob + Math.sin(ang) * (r + 5), 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (enemy.isEnraged) {
      ctx.strokeStyle = 'rgba(235, 118, 42, 0.88)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, r + 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(px, py + r * 0.55, r * 0.95, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sprite) {
      const drawSize = tileSize * (spriteSpec.drawScale || 0.95);
      ctx.save();
      ctx.translate(px, py + bob);
      ctx.rotate(enemy.facingAngle - (spriteSpec.facingOffset || HALF_PI));
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();

      if (enemy.isHeatMetaled) {
        // Additive red-hot molten orange bloom directly over the metal construct
        const heatPulse = 0.78 + Math.sin(timeSec * 10.5) * 0.22;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bodyGrad = ctx.createRadialGradient(px, py + bob, r * 0.08, px, py + bob, r * 1.28);
        bodyGrad.addColorStop(0, `rgba(255, 210, 92, ${(0.64 * heatPulse).toFixed(2)})`);
        bodyGrad.addColorStop(0.5, `rgba(255, 116, 18, ${(0.58 * heatPulse).toFixed(2)})`);
        bodyGrad.addColorStop(1, 'rgba(255, 64, 0, 0)');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.arc(px, py + bob, r * 1.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Lightweight hit flash overlay (avoids slow ctx.filter software fallback)
      if (enemy.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255, 240, 210, 0.55)';
        ctx.beginPath();
        ctx.arc(px, py + bob, r * 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = enemy.hitFlash > 0 ? '#ffffff' : enemy.isHeatMetaled ? '#ff8c1a' : '#8c7442';
      ctx.beginPath();
      ctx.arc(px, py + bob, r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (enemy.hp < enemy.maxHp) {
      const bw = enemy.kind === 'kiddywidget' ? 26 : 36;
      const bh = 4;
      const bx = px - bw / 2;
      const by = py - r - 14;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = enemy.isEnraged ? '#f08a24' : '#c42428';
      ctx.fillRect(bx, by, Math.max(0, (enemy.hp / enemy.maxHp) * bw), bh);
    }
  }

  _drawGroundZones(ctx, groundZones, cam, tileSize, timeSec = 0) {
    const entSheet = this.assets.getVfx('entangle_vfx');
    const hadarSheet = this.assets.getVfx('hunger_hadar');
    const iceSheet = this.assets.getVfx('ice_storm_vfx');
    const moonSheet = this.assets.getVfx('moonbeam_vfx');
    const healSpiritSheet = this.assets.getVfx('healing_spirit_vfx');
    const sphereSheet = this.assets.getVfx('flaming_sphere_vfx');
    const wallFireSheet = this.assets.getVfx('wall_of_fire_vfx');
    const cauterSheet = this.assets.getVfx('cauterizing_flame_vfx');
    for (const z of groundZones) {
      if (
        z.kind !== 'entangle' &&
        z.kind !== 'hunger_hadar' &&
        z.kind !== 'moonbeam' &&
        z.kind !== 'ice_storm' &&
        z.kind !== 'healing_spirit' &&
        z.kind !== 'flaming_sphere' &&
        z.kind !== 'wall_of_fire' &&
        z.kind !== 'cauterizing_flame' &&
        z.kind !== 'flame_strike_scorch'
      ) {
        continue;
      }
      const px = z.x * tileSize - cam.x;
      const py = z.y * tileSize - cam.y;
      const rad = (z.radius || 1.5) * tileSize;
      const age = Math.max(0, (z.maxLife || 5.5) - z.life);
      const fadeIn = Math.min(1, age / 0.25);
      const fadeOut = Math.min(1, z.life / 0.8);
      const alpha = fadeIn * fadeOut;

      ctx.save();
      ctx.globalAlpha = alpha;

      if (z.kind === 'healing_spirit') {
        if (healSpiritSheet) {
          const healGrad = ctx.createRadialGradient(px, py, rad * 0.08, px, py, rad);
          healGrad.addColorStop(0, 'rgba(156, 252, 178, 0.28)');
          healGrad.addColorStop(0.7, 'rgba(54, 186, 98, 0.14)');
          healGrad.addColorStop(1, 'rgba(38, 132, 68, 0)');
          ctx.fillStyle = healGrad;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();

          const size = rad * 2.15;
          const frameIdx = Math.floor(timeSec * 12) % healSpiritSheet.frames;
          this._drawVfxFrame(ctx, healSpiritSheet, frameIdx, px - size / 2, py - size / 2, size, size);
        } else {
          const pulse = 0.78 + Math.sin(timeSec * 5.2) * 0.2;
          const healGrad = ctx.createRadialGradient(px, py, rad * 0.08, px, py, rad);
          healGrad.addColorStop(0, 'rgba(182, 255, 198, 0.45)');
          healGrad.addColorStop(0.55, 'rgba(72, 212, 114, 0.24)');
          healGrad.addColorStop(1, 'rgba(38, 132, 68, 0)');
          ctx.fillStyle = healGrad;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(146, 252, 166, ${(0.72 * pulse).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(px, py, rad * 0.94, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (z.kind === 'flaming_sphere') {
        const auraGrad = ctx.createRadialGradient(px, py, rad * 0.15, px, py, rad * 1.12);
        auraGrad.addColorStop(0, 'rgba(255, 196, 82, 0.44)');
        auraGrad.addColorStop(0.65, 'rgba(232, 82, 22, 0.22)');
        auraGrad.addColorStop(1, 'rgba(180, 32, 0, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(px, py, rad * 1.12, 0, Math.PI * 2);
        ctx.fill();

        if (sphereSheet) {
          const size = rad * 1.95;
          const frameIdx = Math.floor(timeSec * 14) % sphereSheet.frames;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate((z.spinPhase || timeSec * 5) * 0.35);
          this._drawVfxFrame(ctx, sphereSheet, frameIdx, -size / 2, -size / 2, size, size);
          ctx.restore();
        } else {
          const coreR = tileSize * 0.48;
          ctx.fillStyle = 'rgba(255, 146, 36, 0.85)';
          ctx.beginPath();
          ctx.arc(px, py, coreR, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (z.kind === 'wall_of_fire') {
        const x1 = z.x1 * tileSize - cam.x;
        const y1 = z.y1 * tileSize - cam.y;
        const x2 = z.x2 * tileSize - cam.x;
        const y2 = z.y2 * tileSize - cam.y;
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const segLen = Math.max(tileSize * 1.5, Math.hypot(x2 - x1, y2 - y1));
        const segAng = Math.atan2(y2 - y1, x2 - x1);

        // Warm fiery underglow along the floor
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(232, 72, 18, 0.34)';
        ctx.lineWidth = tileSize * 0.92;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        if (wallFireSheet) {
          const drawW = segLen * 1.12;
          const drawH = tileSize * 1.05;
          const frameIdx = Math.floor(timeSec * 14) % wallFireSheet.frames;
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(segAng);
          this._drawVfxFrame(ctx, wallFireSheet, frameIdx, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.restore();
        } else {
          ctx.strokeStyle = 'rgba(255, 152, 38, 0.85)';
          ctx.lineWidth = tileSize * 0.42;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      } else if (z.kind === 'cauterizing_flame') {
        const hoverY = py + Math.sin(timeSec * 6.0 + z.x) * 3.5;
        const pulse = 0.8 + Math.sin(timeSec * 8.5 + z.y) * 0.2;
        const g = ctx.createRadialGradient(px, hoverY, 2, px, hoverY, tileSize * 0.72);
        g.addColorStop(0, 'rgba(255, 224, 146, 0.56)');
        g.addColorStop(0.55, `rgba(136, 242, 152, ${(0.32 * pulse).toFixed(2)})`);
        g.addColorStop(1, 'rgba(255, 92, 32, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, hoverY, tileSize * 0.72, 0, Math.PI * 2);
        ctx.fill();

        if (cauterSheet) {
          const size = tileSize * 1.18;
          const frameIdx = Math.floor(timeSec * 14 + z.x * 3) % cauterSheet.frames;
          this._drawVfxFrame(ctx, cauterSheet, frameIdx, px - size / 2, hoverY - size / 2, size, size);
        } else {
          ctx.fillStyle = '#fff6c8';
          ctx.beginPath();
          ctx.moveTo(px, hoverY - 11);
          ctx.quadraticCurveTo(px + 8, hoverY + 2, px, hoverY + 7);
          ctx.quadraticCurveTo(px - 8, hoverY + 2, px, hoverY - 11);
          ctx.fill();
        }
      } else if (z.kind === 'flame_strike_scorch') {
        const pulse = 0.8 + Math.sin(timeSec * 9.5) * 0.2;
        const sg = ctx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
        sg.addColorStop(0, `rgba(255, 178, 68, ${(0.42 * pulse).toFixed(2)})`);
        sg.addColorStop(0.55, `rgba(218, 72, 18, ${(0.28 * pulse).toFixed(2)})`);
        sg.addColorStop(1, 'rgba(120, 24, 6, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      } else if (z.kind === 'hunger_hadar') {
        // Pitch-black Tenebris void pool beneath writhing dark-purple tentacles
        const voidGrad = ctx.createRadialGradient(px, py, rad * 0.08, px, py, rad * 1.06);
        voidGrad.addColorStop(0, 'rgba(6, 2, 12, 0.88)');
        voidGrad.addColorStop(0.62, 'rgba(26, 6, 46, 0.68)');
        voidGrad.addColorStop(0.88, 'rgba(84, 24, 148, 0.34)');
        voidGrad.addColorStop(1, 'rgba(40, 8, 72, 0)');
        ctx.fillStyle = voidGrad;
        ctx.beginPath();
        ctx.arc(px, py, rad * 1.06, 0, Math.PI * 2);
        ctx.fill();

        if (hadarSheet) {
          const size = rad * 2.3;
          const frameIdx = Math.floor(timeSec * 12) % hadarSheet.frames;
          this._drawVfxFrame(ctx, hadarSheet, frameIdx, px - size / 2, py - size / 2, size, size);
        }

        const pulse = 0.72 + Math.sin(timeSec * 5.2) * 0.24;
        ctx.strokeStyle = `rgba(176, 98, 255, ${(0.62 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(px, py, rad * 0.96, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (z.kind === 'moonbeam') {
        if (moonSheet) {
          const poolGrad = ctx.createRadialGradient(px, py, rad * 0.1, px, py, rad * 1.08);
          poolGrad.addColorStop(0, 'rgba(216, 244, 255, 0.32)');
          poolGrad.addColorStop(0.7, 'rgba(116, 206, 255, 0.18)');
          poolGrad.addColorStop(1, 'rgba(86, 174, 244, 0)');
          ctx.fillStyle = poolGrad;
          ctx.beginPath();
          ctx.arc(px, py, rad * 1.08, 0, Math.PI * 2);
          ctx.fill();

          const size = rad * 2.15;
          const frameIdx = Math.floor(timeSec * 12) % moonSheet.frames;
          this._drawVfxFrame(ctx, moonSheet, frameIdx, px - size / 2, py - size / 2, size, size);
        } else {
          // Fallback silvery lunar radiance pool + descending vertical shaft of moonlight
          const pulse = 0.82 + Math.sin(timeSec * 6.0) * 0.16;
          const poolGrad = ctx.createRadialGradient(px, py, rad * 0.08, px, py, rad * 1.05);
          poolGrad.addColorStop(0, 'rgba(246, 252, 255, 0.56)');
          poolGrad.addColorStop(0.5, 'rgba(190, 224, 255, 0.34)');
          poolGrad.addColorStop(0.85, 'rgba(136, 186, 248, 0.16)');
          poolGrad.addColorStop(1, 'rgba(110, 160, 238, 0)');
          ctx.fillStyle = poolGrad;
          ctx.beginPath();
          ctx.arc(px, py, rad * 1.05, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(232, 246, 255, ${(0.78 * pulse).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(px, py, rad * 0.94, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (z.kind === 'ice_storm') {
        // Frosty sleet underlay + animated 16-frame Sleet Storm vortex
        const frostGrad = ctx.createRadialGradient(px, py, rad * 0.1, px, py, rad * 1.04);
        frostGrad.addColorStop(0, 'rgba(136, 224, 255, 0.34)');
        frostGrad.addColorStop(0.65, 'rgba(62, 148, 212, 0.24)');
        frostGrad.addColorStop(1, 'rgba(32, 92, 152, 0)');
        ctx.fillStyle = frostGrad;
        ctx.beginPath();
        ctx.arc(px, py, rad * 1.04, 0, Math.PI * 2);
        ctx.fill();

        if (iceSheet) {
          const size = rad * 2.25;
          const frameIdx = Math.floor(timeSec * 14) % iceSheet.frames;
          this._drawVfxFrame(ctx, iceSheet, frameIdx, px - size / 2, py - size / 2, size, size);
        }

        const pulse = 0.76 + Math.sin(timeSec * 5.8) * 0.2;
        ctx.strokeStyle = `rgba(154, 232, 255, ${(0.68 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(px, py, rad * 0.96, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (entSheet) {
        const size = rad * 2.18;
        const frameIdx = Math.floor(timeSec * 10) % entSheet.frames;
        this._drawVfxFrame(ctx, entSheet, frameIdx, px - size / 2, py - size / 2, size, size);
      } else {
        const pulse = 0.82 + Math.sin(timeSec * 4.2) * 0.14;
        const grad = ctx.createRadialGradient(px, py, rad * 0.12, px, py, rad);
        grad.addColorStop(0, 'rgba(42, 126, 54, 0.34)');
        grad.addColorStop(0.7, 'rgba(30, 92, 42, 0.22)');
        grad.addColorStop(1, 'rgba(20, 62, 28, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(116, 224, 108, ${(0.58 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(px, py, rad * 0.94, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    }
  }

  _drawSummon(ctx, summon, cam, tileSize, timeSec = 0) {
    const px = summon.x * tileSize - cam.x;
    const py = summon.y * tileSize - cam.y;
    const bob = Math.sin(summon.animPhase || timeSec * 12) * 1.4;
    const sway = Math.sin((summon.animPhase || timeSec * 12) * 0.5) * 0.06;
    const fade = Math.min(1, summon.life / 0.8);
    const kind = summon.kind || 'deinonychus';
    const spec = getNpcSpriteSpec(kind);
    const sprite = this.assets.getNpc(kind);

    ctx.save();
    ctx.globalAlpha = fade;

    // Soft emerald-gold Pack ring beneath Deinonychus
    ctx.strokeStyle = 'rgba(136, 228, 122, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, py, tileSize * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    if (sprite) {
      const lungePx = summon.biteFlash > 0 ? tileSize * 0.14 : 0;
      const drawSize = tileSize * (spec.drawScale || 1.46);
      ctx.save();
      ctx.translate(
        px + Math.cos(summon.facingAngle) * lungePx,
        py + Math.sin(summon.facingAngle) * lungePx + bob
      );
      ctx.rotate(summon.facingAngle - (spec.facingOffset ?? HALF_PI) + sway);
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();

      if (summon.hitFlash > 0) {
        ctx.fillStyle = 'rgba(255, 240, 210, 0.5)';
        ctx.beginPath();
        ctx.arc(px, py + bob, tileSize * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Fallback circle if sprite hasn't loaded
      ctx.fillStyle = summon.hitFlash > 0 ? '#ffffff' : '#6c8e4e';
      ctx.beginPath();
      ctx.arc(px, py + bob, tileSize * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Compact HP + remaining duration bars above Deinonychus
    const bw = 28;
    const bx = px - bw / 2;
    const by = py - tileSize * 0.44;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = '#7be67a';
    ctx.fillRect(bx, by, Math.max(0, (summon.hp / summon.maxHp) * bw), 2.5);
    ctx.fillStyle = '#e8c468';
    ctx.fillRect(bx, by + 3, Math.max(0, (summon.life / summon.maxLife) * bw), 1.5);

    ctx.restore();
  }

  _drawAberration(ctx, ab, cam, tileSize, timeSec = 0) {
    const px = ab.x * tileSize - cam.x;
    const py = ab.y * tileSize - cam.y;
    const isChaos = ab.form === 'chaos';
    const isBrute = ab.form === 'brute';
    const isSadness = ab.form === 'sadness';
    const isSparky = ab.form === 'sparky';
    const isHoverer = isChaos || isSparky;
    const bob = isHoverer
      ? Math.sin(timeSec * (isSparky ? 5.6 : 4.6)) * 4.5 - 4
      : Math.sin(ab.animPhase || timeSec * 8) * 1.6;
    const fade = Math.min(1, ab.life / 1.0);
    const spec = getNpcSpriteSpec(ab.spriteKind || 'aberration_brute');
    const sprite = this.assets.getNpc(ab.spriteKind || 'aberration_brute');

    ctx.save();
    ctx.globalAlpha = fade;

    // The Sadness (Star Spawn): visible pulsing psychic Whispering Aura field
    if (isSadness && ab.auraRadius > 0) {
      const ar = ab.auraRadius * tileSize;
      const pulse = 0.72 + Math.sin(timeSec * 4.4) * 0.24;
      const auraGrad = ctx.createRadialGradient(px, py, ar * 0.14, px, py, ar);
      auraGrad.addColorStop(0, 'rgba(92, 24, 148, 0.24)');
      auraGrad.addColorStop(0.75, 'rgba(64, 14, 108, 0.12)');
      auraGrad.addColorStop(1, 'rgba(30, 6, 52, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(px, py, ar, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(186, 118, 255, ${(0.42 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(px, py, ar, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Aura beneath the summon (Wildfire flames for Sparky; smoky violet for Corval's Aberrations)
    const baseR = tileSize * (isBrute ? 0.56 : isSparky ? 0.34 : 0.44);
    const glow = ctx.createRadialGradient(px, py, 3, px, py, baseR * 1.4);
    if (isSparky) {
      glow.addColorStop(0, 'rgba(255, 210, 96, 0.54)');
      glow.addColorStop(0.5, 'rgba(255, 112, 30, 0.30)');
      glow.addColorStop(1, 'rgba(218, 48, 10, 0)');
    } else if (isBrute) {
      glow.addColorStop(0, 'rgba(220, 48, 76, 0.42)');
      glow.addColorStop(0.55, 'rgba(116, 28, 168, 0.24)');
      glow.addColorStop(1, 'rgba(28, 8, 48, 0)');
    } else if (isChaos) {
      glow.addColorStop(0, 'rgba(196, 86, 255, 0.46)');
      glow.addColorStop(0.55, 'rgba(140, 26, 98, 0.22)');
      glow.addColorStop(1, 'rgba(28, 8, 48, 0)');
    } else {
      glow.addColorStop(0, 'rgba(154, 72, 238, 0.4)');
      glow.addColorStop(0.6, 'rgba(46, 12, 74, 0.24)');
      glow.addColorStop(1, 'rgba(18, 4, 30, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, baseR * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Hover shadow for flying summons (Sparky & The Chaos)
    if (isHoverer) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      ctx.beginPath();
      ctx.ellipse(
        px,
        py + tileSize * (isSparky ? 0.16 : 0.22),
        tileSize * (isSparky ? 0.21 : 0.32),
        tileSize * (isSparky ? 0.09 : 0.14),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    if (sprite) {
      const lungePx = !isHoverer && ab.attackFlash > 0 ? tileSize * 0.16 : 0;
      const drawSize = tileSize * (spec.drawScale || 1.4);
      const wingPulse = isSparky ? 1 + Math.sin(timeSec * 11.0) * 0.045 : 1;
      const drawW = isSparky ? drawSize * 1.24 * wingPulse : drawSize;
      const drawH = isSparky ? drawSize : drawSize;
      ctx.save();
      ctx.translate(
        px + Math.cos(ab.facingAngle) * lungePx,
        py + Math.sin(ab.facingAngle) * lungePx + bob
      );
      ctx.rotate(ab.facingAngle - (spec.facingOffset ?? HALF_PI));
      ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      if (ab.hitFlash > 0) {
        ctx.fillStyle = isSparky ? 'rgba(255, 240, 192, 0.55)' : 'rgba(255, 224, 245, 0.5)';
        ctx.beginPath();
        ctx.arc(px, py + bob, tileSize * (isSparky ? 0.22 : 0.32), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = isSparky ? '#ff8826' : '#9c4dff';
      ctx.beginPath();
      ctx.arc(px, py + bob, tileSize * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    // HP & remaining duration bar above the summon
    const bw = isSparky ? 30 : 38;
    const bx = px - bw / 2;
    const by = py - tileSize * (isBrute ? 0.64 : isSparky ? 0.44 : 0.56);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = isSparky ? '#ff9432' : isBrute ? '#e25668' : isChaos ? '#c880ff' : '#a878f8';
    ctx.fillRect(bx, by, Math.max(0, (ab.hp / ab.maxHp) * bw), 3);
    ctx.fillStyle = isSparky ? '#ffe486' : '#e8c468';
    ctx.fillRect(bx, by + 3.5, Math.max(0, (ab.life / ab.maxLife) * bw), 1.5);

    ctx.restore();
  }

  _drawCompanion(ctx, companion, cam, tileSize, timeSec = 0) {
    const px = companion.x * tileSize - cam.x;
    const py = companion.y * tileSize - cam.y;
    const spec = getNpcSpriteSpec('k9');
    const sprite = this.assets.getNpc('k9');
    const bob = Math.sin(companion.animPhase || timeSec * 10) * 1.4;
    const pulse = 0.72 + Math.sin(timeSec * 4.5) * 0.25;

    ctx.save();

    // Friendly cyan-steel aura ring beneath K-9
    ctx.strokeStyle = `rgba(106, 224, 255, ${(0.68 * pulse).toFixed(2)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px, py, tileSize * 0.36, 0, Math.PI * 2);
    ctx.stroke();

    // Force-Empowered Rend cyan snout burst when biting
    if (companion.biteFlash > 0) {
      const bx = px + Math.cos(companion.facingAngle) * (tileSize * 0.44);
      const by = py + Math.sin(companion.facingAngle) * (tileSize * 0.44);
      const grad = ctx.createRadialGradient(bx, by, 2, bx, by, 18);
      grad.addColorStop(0, '#e8fcff');
      grad.addColorStop(0.5, 'rgba(72, 214, 255, 0.75)');
      grad.addColorStop(1, 'rgba(30, 140, 220, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(px, py + tileSize * 0.22, tileSize * 0.32, tileSize * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top-down K-9 Steel Defender token
    const drawSize = tileSize * (spec.drawScale || 1.48);
    if (sprite) {
      ctx.save();
      ctx.translate(px, py + bob);
      ctx.rotate(companion.facingAngle - (spec.facingOffset ?? -HALF_PI));
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.fillStyle = '#7adcf7';
      ctx.beginPath();
      ctx.arc(px, py + bob, tileSize * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }

    if (companion.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255, 240, 215, 0.48)';
      ctx.beginPath();
      ctx.arc(px, py + bob, tileSize * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    if (companion.hasAegis) {
      const aegisPulse = 0.78 + Math.sin(timeSec * 8) * 0.2;
      const rad = tileSize * 0.56;
      const grad = ctx.createRadialGradient(px, py + bob, rad * 0.25, px, py + bob, rad);
      grad.addColorStop(0, 'rgba(122, 232, 255, 0.08)');
      grad.addColorStop(0.75, `rgba(92, 216, 255, ${(0.28 * aegisPulse).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(56, 178, 240, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py + bob, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(142, 240, 255, ${(0.9 * aegisPulse).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px, py + bob, rad * 0.94, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Compact K-9 HP & remaining deploy-time bar above head
    const bw = 34;
    const bx = px - bw / 2;
    const by = py - tileSize * 0.54;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 8);
    ctx.fillStyle = '#4ad2f5';
    ctx.fillRect(bx, by, Math.max(0, (companion.hp / companion.maxHp) * bw), 4);
    ctx.fillStyle = '#f0cb72';
    ctx.fillRect(bx, by + 5, Math.max(0, (companion.life / companion.maxLife) * bw), 2);

    ctx.restore();
  }

  _drawFamiliar(ctx, familiar, cam, tileSize, timeSec = 0) {
    const px = familiar.x * tileSize - cam.x;
    const py = familiar.y * tileSize - cam.y;
    const spriteKey = familiar.isSitting ? familiar.sitKind || familiar.kind : familiar.kind;
    const spec = getNpcSpriteSpec(spriteKey);
    const sprite = this.assets.getNpc(spriteKey) || this.assets.getNpc(familiar.kind);
    const bob = familiar.isMoving
      ? Math.sin(familiar.animPhase) * 1.8
      : Math.sin(timeSec * 2.1) * 0.4;
    const sway = familiar.isMoving ? Math.sin(familiar.animPhase * 0.5) * 0.08 : 0;

    // Gentle fade-in on summon and fade-out in final 1.2s
    const fadeIn = Math.min(1, familiar.age / 0.35);
    const fadeOut = Math.min(1, familiar.life / 1.2);
    const alpha = Math.max(0, Math.min(1, Math.min(fadeIn, fadeOut)));

    ctx.save();
    ctx.globalAlpha = alpha;

    // Subtle dark-violet familiar wisp glow beneath paws (brightens softly on loot pickup)
    const pickupBoost = familiar._pickupFlash > 0 ? 0.25 : 0;
    const auraR = tileSize * 0.36;
    const aura = ctx.createRadialGradient(px, py + 2, 1, px, py + 2, auraR);
    aura.addColorStop(0, `rgba(176, 118, 245, ${(0.28 + pickupBoost).toFixed(2)})`);
    aura.addColorStop(1, 'rgba(92, 42, 152, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(px, py + 2, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(px, py + tileSize * 0.14, tileSize * 0.2, tileSize * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    const drawSize = tileSize * (spec.drawScale || 0.72);
    if (sprite) {
      ctx.save();
      ctx.translate(px, py + bob);
      ctx.rotate(familiar.facingAngle - (spec.facingOffset ?? HALF_PI) + sway);
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.fillStyle = '#7e7688';
      ctx.beginPath();
      ctx.arc(px, py + bob, tileSize * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawFriendlyNpc(ctx, npc, player, cam, tileSize, timeSec = 0) {
    const px = npc.x * tileSize - cam.x;
    const py = npc.y * tileSize - cam.y;
    const spec = getNpcSpriteSpec(npc.kind);
    const sprite = this.assets.getNpc(npc.kind);
    const isModron = npc.kind === 'modron';

    // Smooth fade-out only during the final 1.1s for temporary visiting Orrin Glass
    let alpha = 1;
    if (typeof npc.life === 'number') {
      alpha = Math.min(1, npc.life / 1.1);
    }

    const bob = isModron ? Math.sin(timeSec * 3.4) * 3.0 : Math.sin(timeSec * 2.0) * 0.7;
    const dist = Math.hypot(player.x - npc.x, player.y - npc.y);
    const angle =
      dist <= 5.5
        ? Math.atan2(player.y - npc.y, player.x - npc.x)
        : npc.facingAngle ?? HALF_PI;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Soft aura ring distinguishing friendly Candlekeep personnel
    const pulse = 0.74 + Math.sin(timeSec * 3.2) * 0.22;
    const auraR = tileSize * 0.56;
    const auraGrad = ctx.createRadialGradient(px, py, 3, px, py, auraR);
    if (isModron) {
      auraGrad.addColorStop(0, `rgba(110, 232, 212, ${(0.24 * pulse).toFixed(2)})`);
      auraGrad.addColorStop(1, 'rgba(60, 180, 165, 0)');
    } else {
      auraGrad.addColorStop(0, `rgba(248, 216, 128, ${(0.32 * pulse).toFixed(2)})`);
      auraGrad.addColorStop(1, 'rgba(216, 162, 62, 0)');
    }
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(px, py, auraR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isModron
      ? `rgba(112, 232, 210, ${(0.62 * pulse).toFixed(2)})`
      : `rgba(246, 212, 122, ${(0.72 * pulse).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(px, py, tileSize * 0.36, 0, Math.PI * 2);
    ctx.stroke();

    // Ground shadow
    const shadowW = tileSize * (isModron ? 0.28 : 0.33);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(px, py + tileSize * 0.22, shadowW, shadowW * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top-down token
    const drawSize = tileSize * (spec.drawScale || 0.9);
    if (sprite) {
      ctx.save();
      ctx.translate(px, py + bob);
      ctx.rotate(angle - (spec.facingOffset || HALF_PI));
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.fillStyle = isModron ? '#5ce0c8' : '#e6c268';
      ctx.beginPath();
      ctx.arc(px, py + bob, tileSize * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp nameplate above NPC
    const label = isModron ? 'Monodrone-417 · Shop' : 'Orrin Glass · Deneir';
    ctx.font = '600 11px "Cinzel", serif';
    ctx.textAlign = 'center';
    const textW = ctx.measureText(label).width;
    const tagX = px - textW / 2 - 6;
    const tagY = py - tileSize * 0.62 - 11;
    ctx.fillStyle = 'rgba(10, 9, 8, 0.78)';
    ctx.fillRect(tagX, tagY, textW + 12, 16);
    ctx.strokeStyle = isModron ? 'rgba(110, 224, 204, 0.65)' : 'rgba(242, 206, 114, 0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tagX, tagY, textW + 12, 16);
    ctx.fillStyle = isModron ? '#b6f8ec' : '#fbe3a4';
    ctx.fillText(label, px, tagY + 12);

    ctx.restore();
  }

  _drawPlayer(ctx, player, cam, tileSize, timeSec = 0) {
    const px = player.x * tileSize - cam.x;
    const py = player.y * tileSize - cam.y;
    const r = player.radius * tileSize;
    const deathProgress = player.dead
      ? 1
      : player.dying
        ? Math.max(0, Math.min(1, 1 - player.deathTimer / (player.deathDuration || 1.75)))
        : 0;
    const bob = deathProgress > 0 ? 0 : Math.sin(player.walkCycle) * (player.isMounted ? 1.8 : 1.1);
    const mountedToken = player.isMounted ? this.assets.getHeroMounted(player.heroId) : null;
    const heroToken = mountedToken || this.assets.getHero(player.heroId);

    // Golden Deneir grace ring immediately after Orrin Glass resurrects the hero
    if (player.invulnTimer > 0 && !player.isIncapacitated) {
      const pulse = 0.65 + Math.sin(timeSec * 12) * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(250, 220, 132, ${(0.82 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py, r + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Mounted K-9 Ride & Fire gallop / Deflect Attack aura
    if (player.isMounted) {
      const pulse = 0.7 + Math.sin(timeSec * 9) * 0.28;
      ctx.save();
      ctx.strokeStyle = `rgba(112, 228, 255, ${(0.72 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(px, py, r + 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Metamagic Surge: pulsing dark-purple Tenebris runic halo + orbiting embers
    if (player.hasMetamagic && !player.isIncapacitated) {
      const pulse = 0.72 + Math.sin(timeSec * 8) * 0.28;
      ctx.save();
      ctx.translate(px, py);
      ctx.strokeStyle = `rgba(196, 108, 255, ${(0.55 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const a = timeSec * 4.2 + (i * Math.PI * 2) / 3;
        const ox = Math.cos(a) * (r + 10);
        const oy = Math.sin(a) * (r + 10);
        ctx.fillStyle = i % 2 === 0 ? '#e6a8ff' : '#ffb876';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Arcane Shield: animated dark-purple barrier sprite sheet + ward charge pips
    if (player.hasShieldWard && !player.isIncapacitated) {
      const shieldSheet = this.assets.getVfx('shield_ward');
      if (shieldSheet) {
        const frameIdx = Math.floor(timeSec * 14) % shieldSheet.frames;
        const sSize = tileSize * 1.52;
        ctx.save();
        ctx.globalAlpha = 0.88;
        this._drawVfxFrame(ctx, shieldSheet, frameIdx, px - sSize / 2, py - sSize / 2, sSize, sSize);
        ctx.restore();
      }

      // Glowing ward charge pips
      ctx.save();
      if (!shieldSheet) {
        ctx.strokeStyle = 'rgba(182, 114, 255, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, py, r + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let c = 0; c < player.shieldCharges; c++) {
        const a = -HALF_PI + (c - (player.shieldCharges - 1) / 2) * 0.55;
        ctx.fillStyle = '#f2dcff';
        ctx.beginPath();
        ctx.arc(px + Math.cos(a) * (r + 10), py + Math.sin(a) * (r + 10), 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (player.stunTimer > 0 && !player.isIncapacitated) {
      ctx.strokeStyle = 'rgba(116, 212, 255, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px, py, r + 7, 0, Math.PI * 2);
      ctx.stroke();
    } else if (player.grappleTimer > 0 && !player.isIncapacitated) {
      ctx.strokeStyle = 'rgba(214, 152, 74, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (player.castFlash > 0 && !player.isIncapacitated) {
      const muzzleDist = player.isMounted ? tileSize * 0.56 : tileSize * 0.36;
      const fx = px + Math.cos(player.facingAngle) * muzzleDist;
      const fy = py + Math.sin(player.facingAngle) * muzzleDist;
      const alpha = Math.min(1, player.castFlash / 0.16);
      const grad = ctx.createRadialGradient(fx, fy, 2, fx, fy, 22);
      grad.addColorStop(0, player.hero.attack.coreColor);
      grad.addColorStop(0.45, player.hero.attack.glowColor);
      grad.addColorStop(1, 'rgba(30, 6, 52, 0)');
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Widening crimson pool & collapse ring during slow death
    if (deathProgress > 0) {
      const poolR = tileSize * (0.22 + deathProgress * 0.34);
      const poolGrad = ctx.createRadialGradient(px, py + 4, 2, px, py + 4, poolR);
      poolGrad.addColorStop(0, `rgba(130, 16, 22, ${(0.58 * deathProgress).toFixed(2)})`);
      poolGrad.addColorStop(0.7, `rgba(74, 8, 12, ${(0.34 * deathProgress).toFixed(2)})`);
      poolGrad.addColorStop(1, 'rgba(40, 4, 6, 0)');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.arc(px, py + 4, poolR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active Spider / Rat wall-crack bypass crawl animation
    if (player.crackCrawlAnim && !player.isIncapacitated) {
      const crawl = player.crackCrawlAnim;
      const t = Math.max(0, Math.min(1, crawl.elapsed / crawl.duration));
      // Scurry into the crack during first half, scurry back out during second half
      const moveFrac = t <= 0.5 ? t * 2 : (1 - t) * 2;
      const cx = (crawl.startX + (crawl.crackX - crawl.startX) * moveFrac) * tileSize - cam.x;
      const cy = (crawl.startY + (crawl.crackY - crawl.startY) * moveFrac) * tileSize - cam.y;
      const dir = Math.atan2(crawl.crackY - crawl.startY, crawl.crackX - crawl.startX) + (t > 0.5 ? Math.PI : 0);
      const kind = crawl.beastKind === 'rat' ? 'rat' : 'spider';
      const spec = getNpcSpriteSpec(kind);
      const sprite = this.assets.getNpc(kind);
      const scurrySway = Math.sin(timeSec * 28) * 0.14;

      ctx.save();
      ctx.translate(cx, cy);
      if (sprite) {
        const drawSize = tileSize * (spec.drawScale || 0.58);
        ctx.rotate(dir - (spec.facingOffset ?? HALF_PI) + scurrySway);
        ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      } else {
        ctx.fillStyle = crawl.beastKind === 'rat' ? '#7c6d62' : '#242b26';
        ctx.beginPath();
        ctx.arc(0, 0, tileSize * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    const stealthAlpha = player.isHiddenStep ? 0.42 : 1.0;

    // Warm golden Bolstering Treat / Temp HP hearth-ward ring beneath feet
    if (player.tempHp > 0 && deathProgress === 0) {
      const pulse = 0.55 + 0.2 * Math.sin(timeSec * 4.2);
      const wardR = tileSize * (player.isWildShaped ? 0.72 : 0.48);
      ctx.save();
      ctx.globalAlpha = stealthAlpha * pulse;
      ctx.strokeStyle = '#f6cf6e';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(px, py + 2, wardR, 0, Math.PI * 2);
      ctx.stroke();
      const glow = ctx.createRadialGradient(px, py + 2, wardR * 0.4, px, py + 2, wardR * 1.25);
      glow.addColorStop(0, 'rgba(248, 212, 112, 0.18)');
      glow.addColorStop(1, 'rgba(248, 212, 112, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py + 2, wardR * 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Wild Shape forms: Tiny Rat / Spider, Giant Constrictor Snake, Fire Elemental, or Earth Elemental!
    if (player.isWildShaped && deathProgress === 0) {
      // Persistent Tiny Beast Wild Shape (Rat / Spider) — fast, nimble, Form HP arc ring
      if (player.isTinyWildShaped) {
        const isRat = player.isTinyRat;
        const formKind = isRat ? 'rat' : 'spider';
        const spec = getNpcSpriteSpec(formKind);
        const sprite = this.assets.getNpc(formKind);
        const hpFrac =
          player.wildShapeMaxHp > 0
            ? Math.max(0, Math.min(1, player.wildShapeHp / player.wildShapeMaxHp))
            : 1;
        const scurrySway = Math.sin(player.walkCycle * 1.4) * 0.12;

        ctx.save();
        ctx.globalAlpha = stealthAlpha;

        // Soft nimble emerald aura beneath tiny paws/legs
        const auraR = tileSize * 0.42;
        const auraGrad = ctx.createRadialGradient(px, py, 2, px, py, auraR);
        auraGrad.addColorStop(0, 'rgba(130, 240, 146, 0.28)');
        auraGrad.addColorStop(1, 'rgba(60, 160, 80, 0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(px, py, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Compact Form HP ring around tiny beast
        ctx.strokeStyle = hpFrac > 0.35 ? 'rgba(138, 242, 148, 0.82)' : 'rgba(245, 134, 96, 0.88)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(px, py, tileSize * 0.3, -HALF_PI, -HALF_PI + Math.PI * 2 * hpFrac);
        ctx.stroke();

        if (sprite) {
          const drawSize = tileSize * (spec.drawScale || 0.62);
          ctx.save();
          ctx.translate(px, py + bob * 0.55);
          ctx.rotate(player.facingAngle - (spec.facingOffset ?? HALF_PI) + scurrySway);
          ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
        } else {
          ctx.fillStyle = isRat ? '#8a7a6c' : '#263029';
          ctx.beginPath();
          ctx.arc(px, py, tileSize * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      const isFire = player.isFireElemental;
      const isWater = player.isWaterElemental;
      const isAir = player.isAirElemental;
      const isSnake = player.isConstrictorSnake;
      const formKind = isSnake
        ? 'constrictor_snake'
        : isFire
          ? 'fire_elemental'
          : isWater
            ? 'water_elemental'
            : isAir
              ? 'air_elemental'
              : 'earth_elemental';
      const spec = getNpcSpriteSpec(formKind);
      const sprite = this.assets.getNpc(formKind);
      const frac =
        player.wildShapeMaxDuration > 0
          ? Math.max(0, Math.min(1, player.wildShapeTimer / player.wildShapeMaxDuration))
          : 1;

      // Forward bite lunge offset for Constrictor Snake strikes
      let lungeX = 0;
      let lungeY = 0;
      if (isSnake && player.biteLungeTimer > 0 && player.biteLungeMax > 0) {
        const p = 1 - player.biteLungeTimer / player.biteLungeMax;
        const lungePx = Math.sin(p * Math.PI) * tileSize * 0.34;
        lungeX = Math.cos(player.biteLungeAngle) * lungePx;
        lungeY = Math.sin(player.biteLungeAngle) * lungePx;
      }

      ctx.save();
      ctx.globalAlpha = stealthAlpha;

      // Ground Wild Shape aura glow
      const auraR = tileSize * (isFire ? 1.18 : isWater || isAir ? 1.12 : isSnake ? 0.96 : 1.05);
      const auraGrad = ctx.createRadialGradient(px + lungeX, py + lungeY, 6, px + lungeX, py + lungeY, auraR);
      if (isFire) {
        auraGrad.addColorStop(0, 'rgba(255, 168, 48, 0.44)');
        auraGrad.addColorStop(0.55, 'rgba(232, 74, 18, 0.22)');
        auraGrad.addColorStop(1, 'rgba(180, 32, 0, 0)');
      } else if (isWater) {
        auraGrad.addColorStop(0, 'rgba(84, 218, 255, 0.42)');
        auraGrad.addColorStop(0.58, 'rgba(28, 134, 198, 0.22)');
        auraGrad.addColorStop(1, 'rgba(14, 72, 128, 0)');
      } else if (isAir) {
        auraGrad.addColorStop(0, 'rgba(222, 246, 255, 0.4)');
        auraGrad.addColorStop(0.58, 'rgba(148, 206, 240, 0.2)');
        auraGrad.addColorStop(1, 'rgba(92, 152, 204, 0)');
      } else if (isSnake) {
        auraGrad.addColorStop(0, 'rgba(120, 224, 108, 0.26)');
        auraGrad.addColorStop(0.6, 'rgba(58, 134, 62, 0.12)');
        auraGrad.addColorStop(1, 'rgba(24, 62, 32, 0)');
      } else {
        auraGrad.addColorStop(0, 'rgba(186, 146, 82, 0.32)');
        auraGrad.addColorStop(0.6, 'rgba(98, 126, 76, 0.14)');
        auraGrad.addColorStop(1, 'rgba(40, 50, 30, 0)');
      }
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(px + lungeX, py + lungeY, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Remaining Wild Shape duration ring
      ctx.strokeStyle = isFire
        ? 'rgba(255, 178, 74, 0.78)'
        : isWater
          ? 'rgba(98, 226, 255, 0.8)'
          : isAir
            ? 'rgba(222, 246, 255, 0.82)'
            : isSnake
              ? 'rgba(136, 232, 118, 0.74)'
              : 'rgba(222, 184, 108, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px + lungeX, py + lungeY, tileSize * (isSnake ? 0.58 : 0.64), -HALF_PI, -HALF_PI + Math.PI * 2 * frac);
      ctx.stroke();

      const hoverOffset = isAir ? Math.sin(timeSec * 5.2) * 4.5 - 3.5 : isSnake ? 0 : bob;
      if (sprite) {
        const pulseScale = isFire || isWater || isAir ? 1 + Math.sin(timeSec * 9) * 0.035 : 1;
        const drawSize = tileSize * (spec.drawScale || 1.5) * pulseScale;
        // Horizontal mirror flip while moving gives the S-curve snake a snappy slither!
        const slitherFlip = isSnake && Math.sin(player.walkCycle * 1.85) < 0 ? -1 : 1;
        ctx.save();
        ctx.translate(px + lungeX, py + hoverOffset + lungeY);
        ctx.rotate(player.facingAngle - (spec.facingOffset ?? HALF_PI));
        if (isSnake) {
          ctx.scale(slitherFlip, 1);
        }
        ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        ctx.restore();

        if (player.hitFlash > 0) {
          ctx.fillStyle = 'rgba(255, 240, 210, 0.42)';
          ctx.beginPath();
          ctx.arc(px + lungeX, py + hoverOffset + lungeY, tileSize * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = isFire
          ? '#ff841f'
          : isWater
            ? '#38b8e6'
            : isAir
              ? '#cfefff'
              : isSnake
                ? '#8a3228'
                : '#7e7668';
        ctx.beginPath();
        ctx.arc(px + lungeX, py + hoverOffset + lungeY, tileSize * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }

      if (player.hasFireShield) {
        this._drawFireShieldOverlay(ctx, px + lungeX, py + hoverOffset + lungeY, tileSize, timeSec, 1.18);
      }

      ctx.restore();
      return;
    }

    const activeDrawScale = mountedToken
      ? player.hero.mountedDrawScale || 1.54
      : player.hero.drawScale || 0.9;
    const activeFacingOffset = mountedToken
      ? player.hero.mountedFacingOffset ?? -HALF_PI
      : player.hero.facingOffset || 0;

    const shadowScale = (mountedToken ? 1.12 : player.hero.drawScale || 0.9) * tileSize * 0.36;
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.52 * stealthAlpha).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(px, py + shadowScale * 0.52, shadowScale, shadowScale * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    if (player.isHiddenStep) {
      ctx.save();
      ctx.strokeStyle = 'rgba(164, 246, 212, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(px, py, r + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (heroToken) {
      const drawSize = tileSize * activeDrawScale;
      ctx.save();
      ctx.translate(px, py + bob + deathProgress * 4);
      ctx.globalAlpha = stealthAlpha * (deathProgress > 0 ? 1 - deathProgress * 0.42 : 1);
      if (deathProgress > 0) {
        ctx.scale(1 - deathProgress * 0.1, 1 - deathProgress * 0.22);
      }
      ctx.rotate(player.facingAngle - activeFacingOffset + deathProgress * 0.65);
      ctx.drawImage(heroToken, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();

      if (player.hitFlash > 0 || deathProgress > 0) {
        const redAlpha = Math.max(
          player.hitFlash > 0 ? 0.45 : 0,
          deathProgress * 0.35
        );
        ctx.fillStyle = `rgba(210, 40, 42, ${redAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py + bob + deathProgress * 4, r * 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.save();
      ctx.globalAlpha = stealthAlpha;
      ctx.translate(px, py + bob);
      ctx.rotate(player.facingAngle + deathProgress * 0.65);
      ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#6c1b1d';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (player.hasFireShield && !player.isIncapacitated) {
      this._drawFireShieldOverlay(ctx, px, py + bob, tileSize, timeSec, 1.0);
    }

    if (player.hasAegisProtocol && !player.isIncapacitated) {
      const aegisPulse = 0.78 + Math.sin(timeSec * 8) * 0.2;
      const rad = tileSize * (player.isMounted ? 0.76 : 0.62);
      ctx.save();
      const grad = ctx.createRadialGradient(px, py + bob, rad * 0.2, px, py + bob, rad);
      grad.addColorStop(0, 'rgba(130, 232, 255, 0.06)');
      grad.addColorStop(0.75, `rgba(92, 214, 255, ${(0.28 * aegisPulse).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(56, 178, 240, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py + bob, rad, 0, Math.PI * 2);
      ctx.fill();

      // Rotating hexagonal brass-and-cyan Aegis barrier
      ctx.translate(px, py + bob);
      ctx.rotate(timeSec * 1.1);
      ctx.strokeStyle = `rgba(146, 242, 255, ${(0.92 * aegisPulse).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (Math.PI * 2 * s) / 6;
        const hx = Math.cos(a) * rad * 0.94;
        const hy = Math.sin(a) * rad * 0.94;
        if (s === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    if (player.hasElementalInfusor && !player.isIncapacitated) {
      const rad = tileSize * (player.isMounted ? 0.68 : 0.54);
      ctx.save();
      ctx.strokeStyle = 'rgba(116, 216, 255, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(px, py + bob, rad, timeSec * 4.5, timeSec * 4.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let s = 0; s < 4; s++) {
        const a = timeSec * 7.5 + s * (Math.PI / 2);
        const sx = px + Math.cos(a) * rad;
        const sy = py + bob + Math.sin(a) * rad;
        ctx.fillStyle = s % 2 === 0 ? '#e4f8ff' : '#68d4ff';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawFireShieldOverlay(ctx, px, py, tileSize, timeSec = 0, scale = 1.0) {
    const sheet = this.assets.getVfx('fire_shield_vfx');
    ctx.save();
    if (sheet) {
      const size = tileSize * 2.15 * scale;
      const frameIdx = Math.floor(timeSec * 16) % sheet.frames;
      ctx.globalAlpha = 0.88;
      this._drawVfxFrame(ctx, sheet, frameIdx, px - size / 2, py - size / 2, size, size);
    } else {
      const pulse = 0.78 + Math.sin(timeSec * 11) * 0.18;
      const rad = tileSize * 0.68 * scale;
      ctx.strokeStyle = `rgba(255, 148, 42, ${(0.85 * pulse).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawProjectiles(ctx, projectiles, cam, tileSize) {
    const hasMindSliverVfx = Boolean(this.assets.getVfx('mind_sliver'));
    const hasThornWhipVfx = Boolean(this.assets.getVfx('thorn_whip_vfx'));
    const magicStoneSheet = this.assets.getVfx('magic_stone_vfx');
    for (const p of projectiles) {
      if (p.usesArcVfx && hasMindSliverVfx) continue;
      if (p.thornWhip && hasThornWhipVfx) continue;
      const px = p.x * tileSize - cam.x;
      const py = p.y * tileSize - cam.y;
      const tailX = (p.x - p.vx * 0.055) * tileSize - cam.x;
      const tailY = (p.y - p.vy * 0.055) * tileSize - cam.y;

      if (p.smoky) {
        // Dark purple smoky ribbon + vibrant psychic lance tip for Mind Sliver
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(34, 8, 58, 0.78)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(148, 66, 232, 0.82)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(px, py);
        ctx.stroke();

        const grad = ctx.createRadialGradient(px, py, 1, px, py, 14);
        grad.addColorStop(0, '#f8e9ff');
        grad.addColorStop(0.4, 'rgba(138, 48, 226, 0.85)');
        grad.addColorStop(0.75, 'rgba(42, 10, 72, 0.45)');
        grad.addColorStop(1, 'rgba(20, 4, 34, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, 14, 0, Math.PI * 2);
        ctx.fill();

        // Sharp psychic spike tip oriented along velocity
        const ang = Math.atan2(p.vy, p.vx);
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = '#f6e4ff';
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-4, -3.2);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        continue;
      }

      if (p.magicStone) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255, 168, 72, 0.42)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(px, py);
        ctx.stroke();

        const glow = ctx.createRadialGradient(px, py, 1, px, py, 9);
        glow.addColorStop(0, 'rgba(255, 236, 178, 0.72)');
        glow.addColorStop(0.55, 'rgba(255, 146, 52, 0.35)');
        glow.addColorStop(1, 'rgba(255, 112, 24, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();

        if (magicStoneSheet) {
          const size = tileSize * 0.36;
          const frameIdx = Math.floor(Math.abs(p.life) * 24) % magicStoneSheet.frames;
          ctx.translate(px, py);
          ctx.rotate(Math.atan2(p.vy, p.vx));
          this._drawVfxFrame(ctx, magicStoneSheet, frameIdx, -size / 2, -size / 2, size, size);
        } else {
          ctx.translate(px, py);
          ctx.rotate(Math.atan2(p.vy, p.vx) + p.life * 14);
          ctx.fillStyle = '#b9a68c';
          ctx.strokeStyle = '#ffdf92';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      if (p.bullet) {
        ctx.save();
        ctx.lineCap = 'round';
        const bTailX = (p.x - p.vx * 0.045) * tileSize - cam.x;
        const bTailY = (p.y - p.vy * 0.045) * tileSize - cam.y;

        ctx.strokeStyle = p.brandingBlast
          ? 'rgba(255, 118, 22, 0.92)'
          : 'rgba(255, 174, 58, 0.85)';
        ctx.lineWidth = p.brandingBlast ? 7 : 3.8;
        ctx.beginPath();
        ctx.moveTo(bTailX, bTailY);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.strokeStyle = '#fff9df';
        ctx.lineWidth = p.brandingBlast ? 2.6 : 1.6;
        ctx.beginPath();
        ctx.moveTo((bTailX + px) * 0.5, (bTailY + py) * 0.5);
        ctx.lineTo(px, py);
        ctx.stroke();

        const glowR = p.brandingBlast ? 15 : 8;
        const grad = ctx.createRadialGradient(px, py, 1, px, py, glowR);
        grad.addColorStop(0, '#fffdf0');
        grad.addColorStop(0.45, p.glowColor);
        grad.addColorStop(1, 'rgba(255, 110, 20, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      ctx.strokeStyle = p.trailColor;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(px, py);
      ctx.stroke();

      const grad = ctx.createRadialGradient(px, py, 1, px, py, 12);
      grad.addColorStop(0, p.coreColor);
      grad.addColorStop(0.45, p.glowColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.coreColor;
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawVfxFrame(ctx, sheet, frameIdx, dx, dy, dw, dh) {
    if (!sheet || !sheet.img) return false;
    const clamped = Math.max(0, Math.min(sheet.frames - 1, frameIdx));
    const col = clamped % sheet.cols;
    const row = Math.floor(clamped / sheet.cols);
    const sw = (sheet.img.naturalWidth || sheet.img.width) / sheet.cols;
    const sh = (sheet.img.naturalHeight || sheet.img.height) / sheet.rows;
    ctx.drawImage(sheet.img, col * sw, row * sh, sw, sh, dx, dy, dw, dh);
    return true;
  }

  _drawEffects(ctx, effects, player, cam, tileSize, timeSec = 0, layer = 'all') {
    for (const fx of effects) {
      const isGround =
        fx.kind === 'wither_bloom' ||
        fx.kind === 'shove_wave' ||
        fx.kind === 'nova' ||
        fx.kind === 'thunderwave';
      if (layer === 'ground' && !isGround) continue;
      if (layer === 'over' && isGround) continue;

      const px = fx.x * tileSize - cam.x;
      const py = fx.y * tileSize - cam.y;
      const t = Math.max(0, Math.min(1, 1 - fx.life / fx.maxLife));

      if (fx.kind === 'thunderwave') {
        const sheet = this.assets.getVfx('thunderwave_vfx');
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const grow = 0.78 + Math.min(1, t * 2.2) * 0.28;
          const size = (fx.maxRadius || 2.8) * 2.15 * tileSize * grow;
          const alpha = t < 0.78 ? 0.96 : Math.max(0, (1 - t) / 0.22) * 0.96;
          ctx.save();
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, px - size / 2, py - size / 2, size, size);
          ctx.restore();
        } else {
          const radius = (fx.maxRadius || 2.8) * tileSize * Math.pow(t, 0.72);
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.strokeStyle = 'rgba(116, 218, 255, 0.94)';
          ctx.lineWidth = 4.5 * (1 - t) + 1.2;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fx.kind === 'smoke') {
        const radius = fx.size * tileSize * (0.75 + t * 1.15);
        const alpha = (1 - t) * 0.62;
        const grad = ctx.createRadialGradient(px, py, 1, px, py, radius);
        if (fx.shade < 0.45) {
          grad.addColorStop(0, `rgba(48, 12, 82, ${alpha.toFixed(2)})`);
          grad.addColorStop(0.55, `rgba(26, 6, 44, ${(alpha * 0.68).toFixed(2)})`);
        } else {
          grad.addColorStop(0, `rgba(126, 48, 206, ${(alpha * 0.88).toFixed(2)})`);
          grad.addColorStop(0.55, `rgba(56, 14, 96, ${(alpha * 0.58).toFixed(2)})`);
        }
        grad.addColorStop(1, 'rgba(18, 4, 30, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'ember') {
        const alpha = 1 - t;
        ctx.fillStyle =
          (fx.maxLife * 100) % 2 > 1
            ? `rgba(228, 152, 255, ${alpha.toFixed(2)})`
            : `rgba(255, 184, 118, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.2 * (1 - t * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'fire_ember') {
        const alpha = 1 - t;
        ctx.fillStyle =
          t < 0.45
            ? `rgba(255, 224, 118, ${alpha.toFixed(2)})`
            : `rgba(255, 118, 34, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.4 * (1 - t * 0.45), 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'wither_bloom') {
        const sheet = this.assets.getVfx('wither_bloom');
        if (sheet) {
          const frameIdx = Math.floor(t * sheet.frames);
          const grow = 0.72 + Math.min(1, t * 2.4) * 0.28;
          const size = fx.maxRadius * 2.15 * tileSize * grow;
          const alpha = t < 0.75 ? 0.94 : Math.max(0, (1 - t) / 0.25) * 0.94;
          ctx.save();
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, px - size / 2, py - size / 2, size, size);
          ctx.restore();
        } else {
          const radius = fx.maxRadius * tileSize * Math.pow(t, 0.72);
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.strokeStyle = 'rgba(220, 168, 255, 0.9)';
          ctx.lineWidth = 4 * (1 - t) + 1.2;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fx.kind === 'shove_wave') {
        const sheet = this.assets.getVfx('telekinetic_shove');
        const radius = fx.maxRadius * tileSize * t;

        // Subtle 360-deg dark-violet force ripple
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.65;
        ctx.strokeStyle = 'rgba(182, 116, 255, 0.85)';
        ctx.lineWidth = 3 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (sheet) {
          const frameIdx = Math.floor(t * sheet.frames);
          const size = fx.maxRadius * 1.6 * tileSize;
          ctx.save();
          ctx.translate(px, py);
          // BMid sprite blasts upward (-Y); rotate angle + HALF_PI to aim along shoveAngle
          ctx.rotate((fx.angle || 0) + HALF_PI);
          ctx.globalAlpha = t < 0.8 ? 0.95 : ((1 - t) / 0.2) * 0.95;
          this._drawVfxFrame(ctx, sheet, frameIdx, -size / 2, -size * 0.86, size, size);
          ctx.restore();
        }
      } else if (fx.kind === 'misty_vortex') {
        const sheet = this.assets.getVfx('misty_step');
        if (sheet) {
          const frameIdx = Math.floor(t * sheet.frames);
          const size = tileSize * 2.55;
          const alpha = t < 0.75 ? 0.95 : ((1 - t) / 0.25) * 0.95;
          ctx.save();
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, px - size / 2, py - size / 2, size, size);
          ctx.restore();
        } else {
          const radius = tileSize * (0.35 + t * 0.65);
          ctx.save();
          ctx.globalAlpha = 1 - t;
          ctx.strokeStyle = 'rgba(224, 178, 255, 0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fx.kind === 'smoke_trail') {
        const ox = fx.fromX * tileSize - cam.x;
        const oy = fx.fromY * tileSize - cam.y;
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.65;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(58, 16, 98, 0.85)';
        ctx.lineWidth = 14 * (1 - t) + 3;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(196, 132, 255, 0.75)';
        ctx.lineWidth = 3.5 * (1 - t) + 1;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'shield_flare') {
        const radius = fx.maxRadius * tileSize * (0.4 + t * 0.7);
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = 'rgba(204, 140, 255, 0.9)';
        ctx.lineWidth = 4 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'mind_sliver_arc') {
        const sheet = this.assets.getVfx('mind_sliver');
        if (sheet) {
          const sx = fx.fromX * tileSize - cam.x;
          const sy = fx.fromY * tileSize - cam.y;
          const tx = (fx.target && !fx.target.dead ? fx.target.x : fx.x) * tileSize - cam.x;
          const ty = (fx.target && !fx.target.dead ? fx.target.y : fx.y) * tileSize - cam.y;
          const dx = tx - sx;
          const dy = ty - sy;
          const distPx = Math.max(tileSize * 0.6, Math.hypot(dx, dy));
          const angle = Math.atan2(dy, dx);
          // Active bolt spans 0.20..0.80 of frame width (60%)
          const drawW = distPx / 0.6;
          const drawH = Math.min(tileSize * 1.9, Math.max(tileSize * 1.05, drawW * 0.406));
          const frameIdx = Math.floor(t * sheet.frames);

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(angle);
          ctx.globalAlpha = 0.94;
          this._drawVfxFrame(ctx, sheet, frameIdx, -drawW * 0.2, -drawH / 2, drawW, drawH);
          ctx.restore();
        }
      } else if (fx.kind === 'thorn_whip_arc') {
        const sheet = this.assets.getVfx('thorn_whip_vfx');
        const sx = fx.fromX * tileSize - cam.x;
        const sy = fx.fromY * tileSize - cam.y;
        const tx = (fx.target && !fx.target.dead ? fx.target.x : fx.x) * tileSize - cam.x;
        const ty = (fx.target && !fx.target.dead ? fx.target.y : fx.y) * tileSize - cam.y;
        const dx = tx - sx;
        const dy = ty - sy;
        const distPx = Math.max(tileSize * 0.9, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx);
        const alpha = 0.96;

        if (sheet) {
          // 1600x400 (4:1) Nature Vine Whip: root sits near x=0.09, lash tip reaches x=0.89 (active span 0.80)
          const drawW = distPx / 0.8;
          const drawH = Math.max(tileSize * 0.85, drawW * 0.25);
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(angle);
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, -drawW * 0.09, -drawH / 2, drawW, drawH);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = '#6fe878';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fx.kind === 'disengage_smoke') {
        const sheet = this.assets.getVfx('disengage_smoke');
        const alpha = t < 0.7 ? 0.92 : Math.max(0, (1 - t) / 0.3) * 0.92;
        if (sheet) {
          const size = tileSize * (fx.scale || 1.65);
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(fx.angle || 0);
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, -size * 0.32, -size / 2, size, size);
          ctx.restore();
        }
      } else if (fx.kind === 'constrictor_bite') {
        const sheet = this.assets.getVfx('constrictor_bite');
        const alpha = t < 0.75 ? 0.94 : Math.max(0, (1 - t) / 0.25) * 0.94;
        if (sheet) {
          const size = tileSize * (fx.scale || 1.45);
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          ctx.save();
          ctx.translate(px, py);
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, -size / 2, -size / 2, size, size);
          ctx.restore();
        }
      } else if (fx.kind === 'dissonant_whispers') {
        const sx = (fx.fromX ?? player.x) * tileSize - cam.x;
        const sy = (fx.fromY ?? player.y) * tileSize - cam.y;
        const alpha = Math.max(0, 1 - t);
        ctx.save();
        ctx.globalAlpha = alpha;
        // Rippling psychic sound-waves from caster to terrified foe
        ctx.strokeStyle = 'rgba(210, 134, 255, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const prog = Math.min(1, t * 1.4 - rIdx * 0.22);
          if (prog <= 0) continue;
          const rad = tileSize * (0.2 + prog * 0.85);
          ctx.strokeStyle = rIdx === 0 ? 'rgba(232, 180, 255, 0.92)' : 'rgba(136, 52, 224, 0.72)';
          ctx.lineWidth = 2.4 * (1 - prog * 0.5);
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === 'silvery_barbs') {
        const sx = (fx.fromX ?? player.x) * tileSize - cam.x;
        const sy = (fx.fromY ?? player.y) * tileSize - cam.y;
        const alpha = Math.max(0, 1 - t);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#e6d4ff';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(168, 108, 255, 0.85)';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(px, py);
        ctx.stroke();
        // Glittering silver-violet barb burst on cursed foe
        const rad = tileSize * (0.25 + t * 0.75);
        ctx.strokeStyle = '#f2ebff';
        ctx.lineWidth = 2;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + t * 2.2;
          ctx.beginPath();
          ctx.moveTo(px + Math.cos(a) * rad * 0.35, py + Math.sin(a) * rad * 0.35);
          ctx.lineTo(px + Math.cos(a) * rad, py + Math.sin(a) * rad);
          ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === 'aberration_eye_ray') {
        const sx = fx.fromX * tileSize - cam.x;
        const sy = fx.fromY * tileSize - cam.y;
        const alpha = Math.max(0, 1 - t);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = 'rgba(216, 42, 92, 0.72)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.strokeStyle = '#f7c6ff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'magic_stone_arc') {
        const sheet = this.assets.getVfx('magic_stone_vfx');
        const sx = fx.fromX * tileSize - cam.x;
        const sy = fx.fromY * tileSize - cam.y;
        const tx = fx.target ? fx.target.x * tileSize - cam.x : px;
        const ty = fx.target ? fx.target.y * tileSize - cam.y : py;
        const dx = tx - sx;
        const dy = ty - sy;
        const distPx = Math.max(tileSize * 0.8, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx);
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const drawW = distPx / 0.72;
          const drawH = Math.max(tileSize * 0.95, drawW * 0.25);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(angle);
          ctx.globalAlpha = t < 0.85 ? 1 : Math.max(0, (1 - t) / 0.15);
          this._drawVfxFrame(ctx, sheet, frameIdx, -drawW * 0.14, -drawH / 2, drawW, drawH);
          ctx.restore();
        }
      } else if (fx.kind === 'flame_seed_bolt') {
        const sheet = this.assets.getVfx('flame_seed_vfx');
        const sx = fx.fromX * tileSize - cam.x;
        const sy = fx.fromY * tileSize - cam.y;
        const dx = px - sx;
        const dy = py - sy;
        const distPx = Math.max(tileSize * 0.85, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx);
        const alpha = Math.max(0, 1 - t * 0.85);
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const drawW = distPx / 0.72;
          const drawH = Math.max(tileSize * 1.05, drawW * 0.25);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(angle);
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, -drawW * 0.15, -drawH / 2, drawW, drawH);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = 'rgba(255, 112, 24, 0.8)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fx.kind === 'scorching_ray_beam') {
        const sheet = this.assets.getVfx('scorching_ray_vfx');
        const sx = fx.fromX * tileSize - cam.x;
        const sy = fx.fromY * tileSize - cam.y;
        const dx = px - sx;
        const dy = py - sy;
        const distPx = Math.max(tileSize * 0.9, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx);
        const alpha = t < 0.75 ? 1 : Math.max(0, (1 - t) / 0.25);
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const drawW = distPx / 0.74;
          const drawH = Math.max(tileSize * 1.25, drawW * 0.26);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(angle);
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, -drawW * 0.12, -drawH / 2, drawW, drawH);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = 'rgba(255, 152, 36, 0.9)';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fx.kind === 'burning_hands_cone') {
        const sheet = this.assets.getVfx('burning_hands_vfx');
        const alpha = t < 0.75 ? 0.96 : Math.max(0, (1 - t) / 0.25) * 0.96;
        const reach = (fx.range || 3.45) * tileSize;
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const size = reach * 1.38;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(fx.angle || 0);
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, -size * 0.16, -size * 0.5, size, size);
          ctx.restore();
        } else {
          const halfA = (fx.coneAngle || 1.12) * 0.5;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(px, py);
          ctx.rotate(fx.angle || 0);
          ctx.fillStyle = 'rgba(255, 132, 32, 0.65)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, reach, -halfA, halfA);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (fx.kind === 'fiery_teleport_ring') {
        const sheet = this.assets.getVfx('fireball_burst_vfx');
        const visRad = (fx.visualRadius || fx.maxRadius || 2.0) * tileSize;
        const alpha = t < 0.68 ? 0.94 : Math.max(0, (1 - t) / 0.32) * 0.94;
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const size = visRad * (1.12 + t * 0.34);
          ctx.save();
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, px - size / 2, py - size / 2, size, size);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - t);
          ctx.strokeStyle = 'rgba(255, 210, 96, 0.94)';
          ctx.lineWidth = 4 * (1 - t) + 1.5;
          ctx.beginPath();
          ctx.arc(px, py, visRad * (0.25 + t * 0.8), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fx.kind === 'faerie_fire_burst') {
        const sheet = this.assets.getVfx('faerie_fire_vfx');
        const rad = (fx.maxRadius || 2.7) * tileSize;
        const alpha = Math.max(0, 1 - t * 0.85);
        ctx.save();
        ctx.globalAlpha = alpha;
        const fg = ctx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
        fg.addColorStop(0, 'rgba(248, 198, 255, 0.36)');
        fg.addColorStop(0.65, 'rgba(208, 98, 248, 0.18)');
        fg.addColorStop(1, 'rgba(148, 42, 210, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(238, 152, 255, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(px, py, rad * (0.35 + Math.pow(t, 0.65) * 0.7), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const size = rad * 2.15;
          this._drawVfxFrame(ctx, sheet, frameIdx, px - size / 2, py - size / 2, size, size);
        }
        ctx.restore();
      } else if (fx.kind === 'flame_strike_pillar') {
        const sheet = this.assets.getVfx('fireball_burst_vfx');
        const rad = (fx.radius || 2.75) * tileSize;
        const alpha = t < 0.72 ? 1 : Math.max(0, (1 - t) / 0.28);
        const widthScale = t < 0.22 ? 0.55 + (t / 0.22) * 0.52 : 1.07 - (t - 0.22) * 0.35;
        const colW = rad * 1.12 * widthScale;
        const colH = tileSize * 7.5;
        ctx.save();
        ctx.globalAlpha = alpha;

        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const size = rad * 2.35;
          this._drawVfxFrame(ctx, sheet, frameIdx, px - size / 2, py - size / 2, size, size);
        }

        // Towering vertical Fire + Radiant column descending from above into the fireball burst
        const pGrad = ctx.createLinearGradient(px - colW * 0.5, py, px + colW * 0.5, py);
        pGrad.addColorStop(0, 'rgba(232, 62, 16, 0)');
        pGrad.addColorStop(0.22, 'rgba(255, 128, 28, 0.72)');
        pGrad.addColorStop(0.5, 'rgba(255, 252, 212, 0.94)');
        pGrad.addColorStop(0.78, 'rgba(255, 128, 28, 0.72)');
        pGrad.addColorStop(1, 'rgba(232, 62, 16, 0)');
        ctx.fillStyle = pGrad;
        ctx.fillRect(px - colW * 0.5, py - colH, colW, colH);

        ctx.strokeStyle = 'rgba(255, 232, 134, 0.92)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(px, py, rad * (0.45 + t * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'healing_pulse') {
        const sheet = this.assets.getVfx('healing_pulse_vfx');
        const size = tileSize * (fx.scale || 1.45);
        const alpha = t < 0.75 ? 0.95 : Math.max(0, (1 - t) / 0.25) * 0.95;
        ctx.save();
        ctx.globalAlpha = alpha;
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          this._drawVfxFrame(ctx, sheet, frameIdx, px - size / 2, py - size / 2, size, size);
        } else {
          ctx.strokeStyle = 'rgba(136, 248, 158, 0.85)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(px, py, size * 0.45 * t, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === 'enervation_beam') {
        const sx = player.x * tileSize - cam.x;
        const sy = player.y * tileSize - cam.y;
        const alpha = Math.min(1, (1 - t) * 1.6);
        const dx = px - sx;
        const dy = py - sy;
        const distPx = Math.max(tileSize * 0.7, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx);
        const sheet = this.assets.getVfx('enervation_beam');

        if (sheet) {
          const drawW = distPx / 0.6;
          const drawH = Math.min(tileSize * 2.1, Math.max(tileSize * 1.25, drawW * 0.4));
          const frameIdx = Math.floor(timeSec * 16) % sheet.frames;

          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(angle);
          ctx.globalAlpha = alpha;
          this._drawVfxFrame(ctx, sheet, frameIdx, -drawW * 0.2, -drawH / 2, drawW, drawH);
          ctx.restore();
        } else {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = 'rgba(164, 72, 245, 0.92)';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(px, py);
          ctx.stroke();
          ctx.restore();
        }
      } else if (fx.kind === 'skitter_lightning') {
        const sheet = this.assets.getVfx('skitter_lightning');
        const sx = fx.fromX * tileSize - cam.x;
        const sy = fx.fromY * tileSize - cam.y;
        const dx = px - sx;
        const dy = py - sy;
        const distPx = Math.max(tileSize * 0.65, Math.hypot(dx, dy));
        const angle = Math.atan2(dy, dx);

        if (sheet) {
          const frameIdx = Math.floor(t * sheet.frames);
          const drawW = distPx * 1.15;
          const drawH = tileSize * 0.72;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(angle);
          ctx.globalAlpha = 1 - t * 0.4;
          this._drawVfxFrame(ctx, sheet, frameIdx, -drawW * 0.06, -drawH / 2, drawW, drawH);
          ctx.restore();
        }
      } else if (fx.kind === 'siphon_orb') {
        const grad = ctx.createRadialGradient(px, py, 1, px, py, 9);
        grad.addColorStop(0, '#f8e6ff');
        grad.addColorStop(0.45, 'rgba(192, 108, 255, 0.85)');
        grad.addColorStop(1, 'rgba(54, 12, 96, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'nova') {
        const radius = fx.maxRadius * tileSize * t;
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = fx.strokeColor || 'rgba(255, 162, 58, 0.9)';
        ctx.lineWidth = 6 * (1 - t) + 1.5;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = fx.fillColor || 'rgba(235, 96, 30, 0.22)';
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (fx.kind === 'rest_glow') {
        const radius = fx.maxRadius * tileSize * (0.35 + t * 0.65);
        const alpha = (1 - t) * 0.85;
        ctx.save();
        const grad = ctx.createRadialGradient(px, py, 4, px, py, radius);
        grad.addColorStop(0, `rgba(255, 224, 146, ${(alpha * 0.55).toFixed(2)})`);
        grad.addColorStop(0.55, `rgba(232, 168, 72, ${(alpha * 0.28).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(200, 120, 32, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(252, 220, 134, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 3 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(px, py, radius * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'jolt_ring') {
        const radius = fx.maxRadius * tileSize * (0.3 + t * 0.72);
        const alpha = (1 - t) * 0.9;
        ctx.save();
        const grad = ctx.createRadialGradient(px, py, 3, px, py, radius);
        grad.addColorStop(0, `rgba(148, 240, 255, ${(alpha * 0.45).toFixed(2)})`);
        grad.addColorStop(0.65, `rgba(76, 206, 248, ${(alpha * 0.22).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(30, 120, 180, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(142, 236, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 3.5 * (1 - t) + 1.2;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 214, 118, ${(alpha * 0.85).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, radius * 0.72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'brand_blast') {
        const radius = fx.maxRadius * tileSize * (0.28 + t * 0.75);
        const alpha = (1 - t) * 0.92;
        ctx.save();
        const grad = ctx.createRadialGradient(px, py, 3, px, py, radius);
        grad.addColorStop(0, `rgba(255, 248, 206, ${(alpha * 0.65).toFixed(2)})`);
        grad.addColorStop(0.55, `rgba(255, 138, 36, ${(alpha * 0.36).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(180, 48, 12, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 198, 92, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 3.2 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'muzzle_flash') {
        const sheet = this.assets.getVfx('muzzle_flash_vfx');
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const w = tileSize * 1.45 * (fx.scale || 1.0);
          const h = w * 0.5;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(fx.angle || 0);
          ctx.globalAlpha = t < 0.78 ? 0.96 : ((1 - t) / 0.22) * 0.96;
          this._drawVfxFrame(ctx, sheet, frameIdx, -w * 0.08, -h / 2, w, h);
          ctx.restore();
        }
      } else if (fx.kind === 'bullet_volley') {
        const sheet = this.assets.getVfx('bullet_volley_vfx');
        const lenPx = (fx.length || 4.8) * tileSize;
        const hPx = tileSize * 1.75;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(fx.angle || 0);
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          ctx.globalAlpha = t < 0.75 ? 0.96 : ((1 - t) / 0.25) * 0.96;
          this._drawVfxFrame(ctx, sheet, frameIdx, -tileSize * 0.15, -hPx / 2, lenPx, hPx);
        }
        ctx.restore();
      } else if (fx.kind === 'rail_shot') {
        const fx0 = fx.fromX * tileSize - cam.x;
        const fy0 = fx.fromY * tileSize - cam.y;
        const dx = px - fx0;
        const dy = py - fy0;
        const distPx = Math.max(tileSize * 0.6, Math.hypot(dx, dy));
        const ang = Math.atan2(dy, dx);
        const sheet = this.assets.getVfx('rail_shot_vfx');

        ctx.save();
        ctx.translate(fx0, fy0);
        ctx.rotate(ang);
        // Core blinding brass-orange tracer line
        const alpha = Math.max(0, 1 - t);
        ctx.strokeStyle = `rgba(255, 224, 148, ${(alpha * 0.95).toFixed(2)})`;
        ctx.lineWidth = Math.max(1.5, (1 - t) * 5.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(distPx, 0);
        ctx.stroke();

        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const hPx = tileSize * 1.85;
          ctx.globalAlpha = t < 0.76 ? 0.98 : ((1 - t) / 0.24) * 0.98;
          this._drawVfxFrame(ctx, sheet, frameIdx, -tileSize * 0.15, -hPx / 2, distPx + tileSize * 0.45, hPx);
        }
        ctx.restore();
      } else if (fx.kind === 'electric_arc') {
        const fx0 = fx.fromX * tileSize - cam.x;
        const fy0 = fx.fromY * tileSize - cam.y;
        const dx = px - fx0;
        const dy = py - fy0;
        const distPx = Math.max(tileSize * 0.45, Math.hypot(dx, dy));
        const ang = Math.atan2(dy, dx);
        const sheet = this.assets.getVfx('electric_arc_vfx');

        ctx.save();
        ctx.translate(fx0, fy0);
        ctx.rotate(ang);
        if (sheet) {
          const frameIdx = Math.min(sheet.frames - 1, Math.floor(t * sheet.frames));
          const hPx = Math.max(tileSize * 0.95, Math.min(tileSize * 1.55, distPx * 0.48));
          ctx.globalAlpha = t < 0.75 ? 0.96 : ((1 - t) / 0.25) * 0.96;
          this._drawVfxFrame(ctx, sheet, frameIdx, 0, -hPx / 2, distPx, hPx);
        } else {
          ctx.strokeStyle = `rgba(116, 224, 255, ${(1 - t).toFixed(2)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(distPx, 0);
          ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === 'sunforger_hammer') {
        const sprite = this.assets.getItem('sunforger_hammer');
        const glowR = tileSize * 0.72;
        ctx.save();
        ctx.translate(px, py);
        // Blazing fiery trail halo around the spinning warhammer
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
        grad.addColorStop(0, 'rgba(255, 228, 134, 0.72)');
        grad.addColorStop(0.55, 'rgba(255, 128, 28, 0.36)');
        grad.addColorStop(1, 'rgba(220, 62, 12, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(fx.spin || 0);
        if (sprite) {
          const sz = tileSize * 1.15;
          ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
        } else {
          ctx.fillStyle = '#f2b84b';
          ctx.fillRect(-10, -14, 20, 10);
          ctx.fillStyle = '#5c4028';
          ctx.fillRect(-2.5, -4, 5, 18);
        }
        ctx.restore();
      } else if (fx.kind === 'melee_slash') {
        const r = (fx.radius || 1.45) * tileSize;
        const arc = fx.arc || 1.5;
        const startA = fx.angle - arc * 0.5;
        const endA = fx.angle + arc * 0.5;
        const alpha = Math.max(0, 1 - t);
        ctx.save();
        ctx.translate(px, py);
        ctx.strokeStyle = fx.color || '#f4dc9c';
        ctx.lineWidth = Math.max(2, (1 - t) * 10);
        ctx.lineCap = 'round';
        ctx.globalAlpha = alpha * 0.92;
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.76 + t * 0.24), startA, endA);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, (1 - t) * 3.5);
        ctx.globalAlpha = alpha * 0.78;
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.8 + t * 0.2), startA + arc * 0.1, endA - arc * 0.1);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === 'impact') {
        const radius = 0.38 * tileSize * (0.4 + t * 0.8);
        ctx.save();
        ctx.globalAlpha = 1 - t;
        if (fx.smoky) {
          ctx.fillStyle = 'rgba(72, 18, 122, 0.36)';
          ctx.beginPath();
          ctx.arc(px, py, radius * 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = fx.color || '#ffd68c';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  _drawAtmosphere(ctx, player, cam, tileSize, flicker) {
    const px = player.x * tileSize - cam.x;
    const py = player.y * tileSize - cam.y;

    const torchR = CONFIG.FOV_RADIUS * tileSize * (0.95 + flicker * 0.5);
    const warmGrad = ctx.createRadialGradient(px, py, tileSize * 0.4, px, py, torchR);
    warmGrad.addColorStop(0, 'rgba(255, 186, 98, 0.08)');
    warmGrad.addColorStop(0.55, 'rgba(205, 118, 42, 0.03)');
    warmGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warmGrad;
    ctx.beginPath();
    ctx.arc(px, py, torchR, 0, Math.PI * 2);
    ctx.fill();

    // Blit pre-baked dark cathedral vignette
    ctx.drawImage(this._vignetteCanvas, 0, 0);

    // Dramatic slow-death phase: closing crimson shadow + unmistakable "FALLEN" banner
    if (player.dying || player.dead) {
      const p = player.dead
        ? 1
        : Math.max(0, Math.min(1, 1 - player.deathTimer / (player.deathDuration || 1.75)));
      const innerR = Math.max(24, Math.min(this.width, this.height) * (0.34 - p * 0.2));
      const outerR = Math.max(this.width, this.height) * 0.76;
      const deathGrad = ctx.createRadialGradient(px, py, innerR, px, py, outerR);
      deathGrad.addColorStop(0, `rgba(92, 10, 14, ${(p * 0.22).toFixed(2)})`);
      deathGrad.addColorStop(0.58, `rgba(54, 6, 10, ${(p * 0.58).toFixed(2)})`);
      deathGrad.addColorStop(1, `rgba(8, 2, 3, ${(p * 0.88).toFixed(2)})`);
      ctx.fillStyle = deathGrad;
      ctx.fillRect(0, 0, this.width, this.height);

      if (player.dying) {
        const textAlpha = Math.min(1, p * 1.45);
        ctx.save();
        ctx.globalAlpha = textAlpha;
        ctx.textAlign = 'center';
        ctx.font = '800 34px "Cinzel", serif';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.fillText('YOU HAVE FALLEN', this.width / 2 + 2, this.height * 0.42 + 2);
        ctx.fillStyle = '#e04842';
        ctx.fillText('YOU HAVE FALLEN', this.width / 2, this.height * 0.42);

        ctx.font = 'italic 600 16px "Crimson Pro", serif';
        ctx.fillStyle = 'rgba(240, 222, 192, 0.92)';
        ctx.fillText(
          'Your vision dims as the cold stone rises to meet you…',
          this.width / 2,
          this.height * 0.42 + 30
        );
        ctx.restore();
      }
    }
  }

  _drawTacticalOverlay(ctx, tc, player, enemies, nests, map, cam, tileSize, timeSec = 0) {
    if (!tc || !player) return;
    const pulse = 0.72 + Math.sin(timeSec * 5.2) * 0.24;
    const strokeCol = tc.color || 'rgba(196, 134, 255, 0.9)';
    const fillCol = tc.fillColor || 'rgba(130, 62, 224, 0.2)';

    ctx.save();

    // Subtle dark-indigo tactical pause border vignette
    const vGrad = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      Math.min(this.width, this.height) * 0.34,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.72
    );
    vGrad.addColorStop(0, 'rgba(14, 10, 26, 0)');
    vGrad.addColorStop(1, 'rgba(16, 10, 34, 0.42)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Cast Range Circle around hero
    const px = player.x * tileSize - cam.x;
    const py = player.y * tileSize - cam.y;
    const rangePx = (tc.range || 5.5) * tileSize;
    ctx.strokeStyle = strokeCol;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(px, py, rangePx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    const allTargets = [...(enemies || []), ...(nests || [])];

    if (tc.mode === 'ground') {
      const tx = tc.previewX ?? player.x;
      const ty = tc.previewY ?? player.y;
      const sx = tx * tileSize - cam.x;
      const sy = ty * tileSize - cam.y;
      const radPx = (tc.radius || 0.75) * tileSize;
      const valid = tc.valid !== false;

      // Dashed tether line from hero to placement center
      ctx.strokeStyle = valid ? strokeCol : 'rgba(242, 86, 80, 0.75)';
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // AoE / Landing Zone Circle
      ctx.fillStyle = valid ? fillCol : 'rgba(220, 48, 48, 0.24)';
      ctx.beginPath();
      ctx.arc(sx, sy, radPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = valid ? strokeCol : 'rgba(255, 104, 96, 0.94)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sx, sy, radPx, 0, Math.PI * 2);
      ctx.stroke();

      // Center crosshair pip
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fillStyle = valid ? '#fff3d6' : '#ff8c86';
      ctx.fill();

      // Highlight every visible enemy/nest inside AoE preview!
      if (valid && tc.radius && tc.radius >= 1.2) {
        for (const foe of allTargets) {
          if (!foe || foe.dead) continue;
          const fx = Math.floor(foe.x);
          const fy = Math.floor(foe.y);
          if (!map.inBounds(fx, fy) || map.visible[map.idx(fx, fy)] !== 1) continue;
          if (Math.hypot(foe.x - tx, foe.y - ty) <= tc.radius + (foe.radius || 0.25)) {
            const ex = foe.x * tileSize - cam.x;
            const ey = foe.y * tileSize - cam.y;
            ctx.strokeStyle = `rgba(255, 224, 112, ${(0.82 * pulse).toFixed(2)})`;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(ex, ey, tileSize * ((foe.radius || 0.3) + 0.22), 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    } else if (tc.mode === 'target') {
      const hovered = tc.hoveredTarget || null;
      for (const foe of allTargets) {
        if (!foe || foe.dead) continue;
        const fx = Math.floor(foe.x);
        const fy = Math.floor(foe.y);
        if (!map.inBounds(fx, fy) || map.visible[map.idx(fx, fy)] !== 1) continue;
        if (Math.hypot(foe.x - player.x, foe.y - player.y) > (tc.range || 6.2)) continue;

        const ex = foe.x * tileSize - cam.x;
        const ey = foe.y * tileSize - cam.y;
        const isLocked = hovered === foe;
        const ringR = tileSize * ((foe.radius || 0.3) + (isLocked ? 0.28 : 0.16));

        ctx.strokeStyle = isLocked
          ? `rgba(255, 226, 124, ${(0.95 * pulse).toFixed(2)})`
          : 'rgba(196, 138, 255, 0.45)';
        ctx.lineWidth = isLocked ? 2.8 : 1.5;
        ctx.beginPath();
        ctx.arc(ex, ey, ringR, 0, Math.PI * 2);
        ctx.stroke();

        if (isLocked) {
          // Aim line from hero to locked target + corner ticks
          ctx.strokeStyle = strokeCol;
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        }
      }
    }

    ctx.restore();
  }

  _drawFloatingTexts(ctx, floatingTexts, map, player, cam, tileSize) {
    if (floatingTexts.length === 0) return;
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of floatingTexts) {
      // Never leak floating combat/nest popups through walls or unexplored rooms
      const nearPlayer = player && Math.hypot(ft.x - player.x, ft.y - player.y) <= 1.65;
      if (!nearPlayer && map) {
        const tx = Math.floor(ft.x);
        const ty = Math.floor(ft.y);
        if (!map.inBounds(tx, ty) || map.visible[map.idx(tx, ty)] !== 1) {
          continue;
        }
      }
      const px = ft.x * tileSize - cam.x;
      const py = ft.y * tileSize - cam.y;
      const alpha = Math.min(1, ft.life / 0.35);
      ctx.globalAlpha = alpha;
      ctx.font = ft.bold
        ? '700 15px "JetBrains Mono", monospace'
        : '600 13px "JetBrains Mono", monospace';
      ctx.fillStyle = '#000000';
      ctx.fillText(ft.text, px + 1, py + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, px, py);
    }
    ctx.restore();
  }

  _drawMinimap(map, player, enemies, visibilityVersion, companion = null) {
    const cw = this.minimapCanvas.width;
    const ch = this.minimapCanvas.height;
    const scale = Math.min(cw / map.width, ch / map.height);
    const offX = Math.floor((cw - map.width * scale) / 2);
    const offY = Math.floor((ch - map.height * scale) / 2);

    // Only rebuild the static explored minimap when visibility or doors actually changed
    if (this._minimapCacheMap !== map || this._minimapCacheVersion !== visibilityVersion) {
      this._minimapCacheMap = map;
      this._minimapCacheVersion = visibilityVersion;

      if (this._minimapStaticCanvas.width !== cw || this._minimapStaticCanvas.height !== ch) {
        this._minimapStaticCanvas.width = cw;
        this._minimapStaticCanvas.height = ch;
      }

      const mctx = this._minimapStaticCtx;
      mctx.fillStyle = '#080706';
      mctx.fillRect(0, 0, cw, ch);

      const cell = Math.ceil(scale);
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          const idx = map.idx(x, y);
          if (!map.explored[idx]) continue;

          const tile = map.tiles[idx];
          if (tile === TILE.VOID) continue;

          if (tile === TILE.WALL) {
            mctx.fillStyle = map.visible[idx] ? '#685f57' : '#35302c';
          } else if (tile === TILE.PILLAR) {
            mctx.fillStyle = '#8b7f72';
          } else if (tile === TILE.FURNITURE) {
            mctx.fillStyle = map.visible[idx] ? '#4c3c2e' : '#2a221b';
          } else if (tile === TILE.DOOR_CLOSED) {
            if (map.isCrushedDoor(x, y)) {
              mctx.fillStyle = '#665448';
            } else {
              const lock = map.getDoorLock(x, y);
              if (lock) {
                mctx.fillStyle = lock.kind === 'riddle' ? '#7ed6ff' : '#ffd65a';
              } else {
                mctx.fillStyle = '#c9883a';
              }
            }
          } else if (tile === TILE.DOOR_OPEN) {
            mctx.fillStyle = '#735634';
          } else if (tile === TILE.STAIRS_DOWN) {
            mctx.fillStyle = '#f2c85b';
          } else if (tile === TILE.STAIRS_UP) {
            mctx.fillStyle = '#7ec8e3';
          } else {
            mctx.fillStyle = map.visible[idx] ? '#2a2521' : '#181412';
          }

          mctx.fillRect(
            offX + Math.floor(x * scale),
            offY + Math.floor(y * scale),
            cell,
            cell
          );
        }
      }
    }

    // Blit cached minimap + draw moving entities only
    const ctx = this.minimapCtx;
    ctx.drawImage(this._minimapStaticCanvas, 0, 0);

    // Modron Quartermaster merchant beacon (bright teal) when explored
    if (map.merchant) {
      const mx = Math.floor(map.merchant.x);
      const my = Math.floor(map.merchant.y);
      if (map.inBounds(mx, my) && map.explored[map.idx(mx, my)]) {
        ctx.fillStyle = '#62edd6';
        ctx.fillRect(
          offX + Math.floor(map.merchant.x * scale) - 1.5,
          offY + Math.floor(map.merchant.y * scale) - 1.5,
          4,
          4
        );
      }
    }

    // Discovered Wayfinder Secret Vault beacon (gleaming gold diamond)
    if (map.secretVaults && map.secretVaults.length > 0) {
      for (const v of map.secretVaults) {
        if (!v.discovered || v.opened) continue;
        const vx = offX + Math.floor(v.cx * scale);
        const vy = offY + Math.floor(v.cy * scale);
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.moveTo(vx, vy - 3.5);
        ctx.lineTo(vx + 3.5, vy);
        ctx.lineTo(vx, vy + 3.5);
        ctx.lineTo(vx - 3.5, vy);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.fillStyle = '#e03c3c';
    for (const enemy of enemies) {
      if (enemy.dead) continue;
      const ex = Math.floor(enemy.x);
      const ey = Math.floor(enemy.y);
      if (map.inBounds(ex, ey) && map.visible[map.idx(ex, ey)]) {
        ctx.fillRect(
          offX + Math.floor(enemy.x * scale) - 1,
          offY + Math.floor(enemy.y * scale) - 1,
          3,
          3
        );
      }
    }

    // Deployed Steel Defender K-9 sky-blue blip
    if (companion && !companion.dead) {
      ctx.fillStyle = '#6be6ff';
      ctx.fillRect(
        offX + Math.floor(companion.x * scale) - 1.5,
        offY + Math.floor(companion.y * scale) - 1.5,
        3.5,
        3.5
      );
    }

    ctx.fillStyle = '#fff2d2';
    ctx.fillRect(
      offX + Math.floor(player.x * scale) - 1.5,
      offY + Math.floor(player.y * scale) - 1.5,
      4,
      4
    );
  }

  _drawCraftStation(ctx, craft, player, cam, tileSize, timeSec) {
    const px = craft.x * tileSize - cam.x;
    const py = craft.y * tileSize - cam.y;
    const progress = Math.max(0, Math.min(1, craft.elapsed / Math.max(0.1, craft.duration)));
    const remaining = Math.max(0, Math.ceil(craft.duration - craft.elapsed));

    ctx.save();

    if (craft.kind === 'camp_cook') {
      // 1. Warm flickering radial firelight on the stone dungeon floor
      const pulse = 1 + Math.sin(timeSec * 11.5) * 0.06 + Math.sin(timeSec * 19.3) * 0.03;
      const glowR = tileSize * 1.48 * pulse;
      const fireGrad = ctx.createRadialGradient(px, py, tileSize * 0.08, px, py, glowR);
      fireGrad.addColorStop(0, 'rgba(255, 198, 92, 0.56)');
      fireGrad.addColorStop(0.42, 'rgba(235, 118, 36, 0.28)');
      fireGrad.addColorStop(1, 'rgba(235, 92, 24, 0)');
      ctx.fillStyle = fireGrad;
      ctx.beginPath();
      ctx.arc(px, py, glowR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Charred ash ring & crossed campfire logs
      ctx.fillStyle = 'rgba(18, 12, 10, 0.65)';
      ctx.beginPath();
      ctx.ellipse(px, py + 3, tileSize * 0.48, tileSize * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      const logAngles = [0.25, 1.32, 2.38];
      for (const ang of logAngles) {
        ctx.save();
        ctx.translate(px, py + 2);
        ctx.rotate(ang);
        ctx.fillStyle = '#3b2416';
        ctx.strokeStyle = '#1c1009';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-tileSize * 0.34, -3.5, tileSize * 0.68, 7);
        ctx.strokeRect(-tileSize * 0.34, -3.5, tileSize * 0.68, 7);
        // Glowing charred tips near center
        ctx.fillStyle = 'rgba(255, 120, 32, 0.72)';
        ctx.fillRect(-tileSize * 0.12, -2, tileSize * 0.24, 4);
        ctx.restore();
      }

      // 3. Flickering campfire flames licking up beneath the stew pot
      for (let f = 0; f < 5; f++) {
        const ang = (f / 5) * Math.PI * 2 + Math.sin(timeSec * 8 + f * 1.7) * 0.35;
        const dist = tileSize * (0.14 + 0.08 * Math.sin(timeSec * 13 + f * 2.1));
        const fx = px + Math.cos(ang) * dist;
        const fy = py + Math.sin(ang) * dist * 0.72;
        const fr = tileSize * (0.16 + 0.04 * Math.sin(timeSec * 16 + f));
        const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, fr);
        fg.addColorStop(0, 'rgba(255, 248, 192, 0.92)');
        fg.addColorStop(0.45, 'rgba(255, 152, 42, 0.78)');
        fg.addColorStop(1, 'rgba(220, 62, 18, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Filled Iron Stew Pot simmering over the flames
      const potImg = this.assets.getFurniture('camp_pot');
      const potSize = tileSize * 0.92;
      const simmerBob = Math.sin(timeSec * 7.5) * 0.8;
      if (potImg) {
        ctx.drawImage(potImg, px - potSize * 0.5, py - potSize * 0.5 + simmerBob, potSize, potSize);
      }

      // 5. Ashen Wooden Tripod pitched cleanly over the pot
      const tripodImg = this.assets.getFurniture('camp_tripod');
      const tripodSize = tileSize * 1.62;
      if (tripodImg) {
        ctx.drawImage(tripodImg, px - tripodSize * 0.5, py - tripodSize * 0.5, tripodSize, tripodSize);
      }

      // 6. Soft rising savory steam curls
      for (let s = 0; s < 3; s++) {
        const cycle = (timeSec * 0.65 + s * 0.33) % 1;
        const sx = px + Math.sin(timeSec * 2.4 + s * 2.1) * (tileSize * 0.14);
        const sy = py - tileSize * (0.1 + cycle * 0.62);
        const sr = tileSize * (0.09 + cycle * 0.13);
        const alpha = Math.sin(cycle * Math.PI) * 0.34;
        ctx.fillStyle = `rgba(246, 238, 224, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (craft.kind === 'field_alchemy') {
      const isMana = craft.recipe === 'mp_potion';
      const glowRGB = isMana ? '78, 168, 255' : '236, 76, 94';
      const accentHex = isMana ? '#7cc4ff' : '#ff7b8a';
      const pulse = 1 + Math.sin(timeSec * 5.2) * 0.05;

      // 1. Soft crimson (Health) or sapphire (Mana) alchemical glow beneath workbench
      const glowR = tileSize * 1.42 * pulse;
      const alcGrad = ctx.createRadialGradient(px, py, tileSize * 0.12, px, py, glowR);
      alcGrad.addColorStop(0, `rgba(${glowRGB}, 0.32)`);
      alcGrad.addColorStop(0.55, `rgba(${glowRGB}, 0.12)`);
      alcGrad.addColorStop(1, `rgba(${glowRGB}, 0)`);
      ctx.fillStyle = alcGrad;
      ctx.beginPath();
      ctx.arc(px, py, glowR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Ground shadow beneath workbench
      const tableW = tileSize * 1.92;
      const tableH = tileSize * 1.28;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      ctx.beginPath();
      ctx.ellipse(px, py + tableH * 0.08, tableW * 0.52, tableH * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Dark-Wood Alchemist Table (horizontal 3x2)
      const tableImg = this.assets.getFurniture('alchemy_table');
      if (tableImg) {
        ctx.drawImage(tableImg, px - tableW * 0.5, py - tableH * 0.5, tableW, tableH);
      }

      // 4. Alchemy Glassware & Condenser Arrangement (vertical 1x2 rotated 90° along tabletop)
      const kitImg = this.assets.getFurniture('alchemy_kit');
      if (kitImg) {
        const kitW = tileSize * 0.82;
        const kitH = tileSize * 1.64;
        ctx.save();
        ctx.translate(px, py - tileSize * 0.02);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(kitImg, -kitW * 0.5, -kitH * 0.5, kitW, kitH);
        ctx.restore();
      }

      // 5. Bubbling crimson/sapphire vapor motes above the distillation flasks
      for (let b = 0; b < 4; b++) {
        const cycle = (timeSec * 0.85 + b * 0.25) % 1;
        const bx = px + (b - 1.5) * (tileSize * 0.24) + Math.sin(timeSec * 4 + b) * 3;
        const by = py - tileSize * (0.04 + cycle * 0.48);
        const br = 2.2 + (1 - cycle) * 2.4;
        const alpha = Math.sin(cycle * Math.PI) * 0.78;
        ctx.fillStyle = `rgba(${glowRGB}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = accentHex;
    } else if (craft.kind === 'goodberry_forage') {
      // 1. Warm emerald-gold druidic aura under the sprouting Goodberry bush
      const pulse = 1 + Math.sin(timeSec * 5.8) * 0.06;
      const glowR = tileSize * 1.25 * pulse;
      const gGrad = ctx.createRadialGradient(px, py, tileSize * 0.08, px, py, glowR);
      gGrad.addColorStop(0, 'rgba(136, 246, 152, 0.42)');
      gGrad.addColorStop(0.55, 'rgba(56, 178, 86, 0.2)');
      gGrad.addColorStop(1, 'rgba(28, 92, 48, 0)');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(px, py, glowR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Forgotten Adventures Berry Bush sprouting smoothly from seed to full bloom
      const grow = 0.58 + progress * 0.46;
      const bushImg = this.assets.getFurniture('berry_bush');
      if (bushImg) {
        const bushSize = tileSize * 1.24 * grow;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(px, py + bushSize * 0.14, bushSize * 0.42, bushSize * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(bushImg, px - bushSize * 0.5, py - bushSize * 0.5, bushSize, bushSize);
      }

      // 3. Rising emerald & berry sparkles
      for (let s = 0; s < 4; s++) {
        const cycle = (timeSec * 0.78 + s * 0.25) % 1;
        const sx = px + Math.sin(timeSec * 3.2 + s * 1.8) * (tileSize * 0.28);
        const sy = py - tileSize * (0.06 + cycle * 0.52);
        const alpha = Math.sin(cycle * Math.PI) * 0.85;
        ctx.fillStyle = s % 2 === 0 ? `rgba(148, 252, 162, ${alpha.toFixed(3)})` : `rgba(255, 136, 154, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // World-space channel progress bar & countdown floating neatly above or below the station
    const isAlchemy = craft.kind === 'field_alchemy';
    const isGoodberry = craft.kind === 'goodberry_forage';
    const isMana = craft.recipe === 'mp_potion';
    const shortLabel = isAlchemy
      ? isMana
        ? `Brewing Power Vial · ${remaining}s`
        : `Brewing Health Vial · ${remaining}s`
      : isGoodberry
        ? `Goodberry Poultice · ${remaining}s`
        : `Cooking Ration · ${remaining}s`;

    const barW = 132;
    const barH = 7;
    const pillW = Math.max(barW + 18, 158);
    const pillH = 29;
    const pillX = px - pillW * 0.5;
    const playerAbove = player && player.y < craft.y - 0.15;
    const pillY = playerAbove ? py + tileSize * 0.82 : py - tileSize * 1.02 - pillH;

    // Pill background
    ctx.fillStyle = 'rgba(12, 9, 10, 0.88)';
    ctx.strokeStyle = isAlchemy
      ? isMana
        ? 'rgba(110, 186, 255, 0.78)'
        : 'rgba(240, 102, 118, 0.78)'
      : isGoodberry
        ? 'rgba(126, 240, 148, 0.84)'
        : 'rgba(236, 178, 86, 0.82)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(pillX, pillY, pillW, pillH, 5);
    } else {
      ctx.rect(pillX, pillY, pillW, pillH);
    }
    ctx.fill();
    ctx.stroke();

    // Label text
    ctx.font = '700 10.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = isAlchemy
      ? isMana
        ? '#b8e0ff'
        : '#ffb8c0'
      : isGoodberry
        ? '#aef8b8'
        : '#f6dc9b';
    ctx.fillText(shortLabel, px, pillY + 4);

    // Progress bar track + fill
    const bx = px - barW * 0.5;
    const by = pillY + 18;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(bx, by, barW, barH);

    const fillGrad = ctx.createLinearGradient(bx, by, bx + barW, by);
    if (isAlchemy) {
      if (isMana) {
        fillGrad.addColorStop(0, '#2c74d6');
        fillGrad.addColorStop(1, '#7cd2ff');
      } else {
        fillGrad.addColorStop(0, '#a62638');
        fillGrad.addColorStop(1, '#ff7a8a');
      }
    } else if (isGoodberry) {
      fillGrad.addColorStop(0, '#2d8a46');
      fillGrad.addColorStop(1, '#8ef5a0');
    } else {
      fillGrad.addColorStop(0, '#c86a22');
      fillGrad.addColorStop(1, '#f8d26c');
    }
    ctx.fillStyle = fillGrad;
    ctx.fillRect(bx, by, Math.max(2, barW * progress), barH);

    ctx.restore();
  }
}
