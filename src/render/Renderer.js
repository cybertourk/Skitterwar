import { getEnemySpriteSpec } from '../assets/tileManifest.js';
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
    tile === TILE.PILLAR
  );
}

/**
 * High-resolution top-down 2D Canvas renderer for Skitterwar's progressive-decay
 * Candlekeep floors, layered Grunge_A/B overlays, multi-tile J1/J2 slate walls,
 * stair & broken-grate transitions, hero tokens, construct sprites, and automap.
 */
export class Renderer {
  constructor(canvas, minimapCanvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.assets = assets;

    this.width = 800;
    this.height = 600;
    this.dpr = 1;
    this._cachedWallMap = null;
    this._wallLayout = null;
    this.resize();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, Math.floor(rect.width));
    this.height = Math.max(1, Math.floor(rect.height));

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  }

  render(state, timeSec) {
    const {
      map,
      player,
      enemies,
      loot,
      projectiles,
      effects,
      floatingTexts,
      camera,
      hoverTile,
    } = state;
    const ctx = this.ctx;
    const tileSize = CONFIG.TILE_SIZE;

    if (this._cachedWallMap !== map) {
      this._cachedWallMap = map;
      this._wallLayout = this._buildWallLayout(map);
    }

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.fillStyle = '#070606';
    ctx.fillRect(0, 0, this.width, this.height);

    const cam = camera.getOffset(this.width, this.height);

    const startX = Math.max(0, Math.floor(cam.x / tileSize) - 1);
    const endX = Math.min(map.width - 1, Math.ceil((cam.x + this.width) / tileSize) + 1);
    const startY = Math.max(0, Math.floor(cam.y / tileSize) - 1);
    const endY = Math.min(map.height - 1, Math.ceil((cam.y + this.height) / tileSize) + 1);

    const flicker =
      Math.sin(timeSec * CONFIG.TORCH_FLICKER_SPEED) * CONFIG.TORCH_FLICKER_AMOUNT +
      Math.sin(timeSec * 14.3) * (CONFIG.TORCH_FLICKER_AMOUNT * 0.45);

    const theme = map.theme;
    const baseFloorSheet = this.assets.get(theme.floorKey) || this.assets.get('floor_stone_a');
    const damagedFloorSheet = this.assets.get(theme.damagedFloorKey) || baseFloorSheet;
    const grungeA = this.assets.get('floor_grunge_a');
    const grungeB = this.assets.get('floor_grunge_b');

    // Pass 1: Floor tiles, localized damaged floor areas, and depth-scaled Grunge A/B overlays
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const idx = map.idx(tx, ty);
        if (!map.explored[idx]) continue;

        const tile = map.tiles[idx];
        if (tile === TILE.VOID) continue;

        const sx = tx * tileSize - cam.x;
        const sy = ty * tileSize - cam.y;
        const isDamaged = map.damagedMask[idx] === 1;
        const sheet = isDamaged ? damagedFloorSheet : baseFloorSheet;

        if (tile === TILE.WALL) {
          this._drawFloorQuadrantsUnderWall(ctx, map, tx, ty, sx, sy, tileSize, sheet);
        } else {
          const alphaA = isDamaged ? theme.damagedGrungeA : theme.grungeAAlpha;
          const alphaB = isDamaged ? theme.damagedGrungeB : theme.grungeBAlpha;
          this._drawFloorTile(ctx, sheet, grungeA, grungeB, alphaA, alphaB, tx, ty, sx, sy, tileSize);
        }
      }
    }

    // Pass 2: Level Transition Pieces (Slate Stairs & 2x2 Broken Floor Grates)
    if (map.upTransition) {
      this._drawTransition(ctx, map, map.upTransition, 'up', cam, tileSize);
    }
    if (map.downTransition) {
      this._drawTransition(ctx, map, map.downTransition, 'down', cam, tileSize);
    }

    // Pass 3: Modular Auto-Tiled Slate Walls (3x1 / 2x1 / 1x1) & Pillars
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const idx = map.idx(tx, ty);
        if (!map.explored[idx]) continue;

        const tile = map.tiles[idx];
        const sx = tx * tileSize - cam.x;
        const sy = ty * tileSize - cam.y;

        if (tile === TILE.WALL) {
          this._drawAutoWall(ctx, map, tx, ty, sx, sy, tileSize);
        } else if (tile === TILE.PILLAR) {
          this._drawPillar(ctx, map, tx, ty, sx, sy, tileSize);
        }
      }
    }

    // Doors drawn after walls so 2x1 stone door frames sit over flanking wall ends
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const idx = map.idx(tx, ty);
        if (!map.explored[idx]) continue;
        const tile = map.tiles[idx];
        if (tile === TILE.DOOR_CLOSED || tile === TILE.DOOR_OPEN) {
          const sx = tx * tileSize - cam.x;
          const sy = ty * tileSize - cam.y;
          this._drawDoor(ctx, map, tx, ty, tile, sx, sy, tileSize);
        }
      }
    }

    // Pass 4: Fog-of-war & dynamic torchlight darkness per tile
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const idx = map.idx(tx, ty);
        if (!map.explored[idx]) continue;
        if (map.tiles[idx] === TILE.VOID) continue;

        const sx = tx * tileSize - cam.x;
        const sy = ty * tileSize - cam.y;

        if (!map.visible[idx]) {
          ctx.fillStyle = 'rgba(6, 5, 5, 0.72)';
          ctx.fillRect(sx, sy, tileSize, tileSize);
        } else {
          const light = Math.max(0.2, Math.min(1, map.lightLevel[idx] + flicker));
          const darkness = (1 - light) * 0.72;
          if (darkness > 0.01) {
            ctx.fillStyle = `rgba(9, 6, 5, ${darkness.toFixed(3)})`;
            ctx.fillRect(sx, sy, tileSize, tileSize);
          }
        }
      }
    }

    // Pass 5: Flickering wall torches
    this._drawTorches(ctx, map, cam, tileSize, timeSec);

    // Pass 6: Click-to-move waypoints & hovered tile highlight
    if (player.path.length > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(223, 179, 86, 0.38)';
      for (const node of player.path) {
        const px = node.x * tileSize - cam.x;
        const py = node.y * tileSize - cam.y;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (hoverTile && map.inBounds(hoverTile.tx, hoverTile.ty)) {
      const hIdx = map.idx(hoverTile.tx, hoverTile.ty);
      const hTile = map.tiles[hIdx];
      if (
        map.explored[hIdx] &&
        hTile !== TILE.VOID &&
        hTile !== TILE.WALL &&
        hTile !== TILE.PILLAR
      ) {
        const hx = hoverTile.tx * tileSize - cam.x;
        const hy = hoverTile.ty * tileSize - cam.y;
        const isSpecial = isDoorTile(hTile) || isTransitionTile(hTile);
        ctx.strokeStyle = isSpecial
          ? 'rgba(235, 185, 86, 0.82)'
          : 'rgba(231, 220, 200, 0.28)';
        ctx.lineWidth = isSpecial ? 2 : 1;
        ctx.strokeRect(hx + 1, hy + 1, tileSize - 2, tileSize - 2);
      }
    }

    // Pass 7: Visible loot pickups
    for (const item of loot) {
      const ix = Math.floor(item.x);
      const iy = Math.floor(item.y);
      if (!map.inBounds(ix, iy) || !map.visible[map.idx(ix, iy)]) continue;
      this._drawLoot(ctx, item, cam, tileSize, timeSec);
    }

    // Pass 8: Visible enemies
    for (const enemy of enemies) {
      if (enemy.dead) continue;
      const ex = Math.floor(enemy.x);
      const ey = Math.floor(enemy.y);
      if (!map.inBounds(ex, ey) || !map.visible[map.idx(ex, ey)]) continue;
      this._drawEnemy(ctx, enemy, cam, tileSize, player.targetEnemy === enemy);
    }

    // Pass 9: Playable Hero Token
    this._drawPlayer(ctx, player, cam, tileSize);

    // Pass 10: Projectiles & spell VFX
    this._drawProjectiles(ctx, projectiles, cam, tileSize);
    this._drawEffects(ctx, effects, cam, tileSize);

    // Pass 11: Warm radial torchlight aura & vignette
    this._drawAtmosphere(ctx, player, cam, tileSize, flicker);

    // Pass 12: Floating combat text
    this._drawFloatingTexts(ctx, floatingTexts, cam, tileSize);

    ctx.restore();

    if (this.minimapCtx) {
      this._drawMinimap(map, player, enemies);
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

    // Layered Grunge_B (damp water stains) and Grunge_A (scuffed soot/grime)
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

  _drawTransition(ctx, map, tr, direction, cam, tileSize) {
    let anyExplored = false;
    for (let dy = 0; dy < tr.h; dy++) {
      for (let dx = 0; dx < tr.w; dx++) {
        const tx = tr.x + dx;
        const ty = tr.y + dy;
        if (map.inBounds(tx, ty) && map.explored[map.idx(tx, ty)]) {
          anyExplored = true;
        }
      }
    }
    if (!anyExplored) return;

    const sx = tr.x * tileSize - cam.x;
    const sy = tr.y * tileSize - cam.y;
    const dw = tr.w * tileSize;
    const dh = tr.h * tileSize;

    ctx.save();
    if (tr.kind === 'grate') {
      const img = this.assets.get('transition_grate');
      if (img) {
        ctx.drawImage(img, sx, sy, dw, dh);
      }
      // Subtle directional ring glow (gold = down into abyss, silver-cyan = climb up)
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
        // Flip ascending stairs 180 deg so steps visually rise toward the upper level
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
      // Subtle directional rim framing the stairs
      ctx.strokeStyle =
        direction === 'down'
          ? 'rgba(232, 178, 76, 0.62)'
          : 'rgba(130, 206, 232, 0.58)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(sx + 2, sy + 2, dw - 4, dh - 4);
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

  /**
   * Precomputes modular wall placements for every TILE.WALL cell on the floor.
   * Clean vs. cracked (J1 vs. J2) selection is governed by the level's decay
   * theme and localized damaged rooms (`map.damagedMask`).
   */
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

    // Pack horizontal straight runs (mask === 10: E + W)
    for (let y = 0; y < map.height; y++) {
      let x = 0;
      while (x < map.width) {
        if (map.getTile(x, y) === TILE.WALL && masks[map.idx(x, y)] === 10) {
          const runStart = x;
          while (x < map.width && map.getTile(x, y) === TILE.WALL && masks[map.idx(x, y)] === 10) {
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

    // Pack vertical straight runs (mask === 5: N + S)
    for (let x = 0; x < map.width; x++) {
      let y = 0;
      while (y < map.height) {
        if (map.getTile(x, y) === TILE.WALL && masks[map.idx(x, y)] === 5) {
          const runStart = y;
          while (y < map.height && map.getTile(x, y) === TILE.WALL && masks[map.idx(x, y)] === 5) {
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

    // Fill corners, T-junctions, cross joints, endcaps, and isolated pillars
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const idx = map.idx(x, y);
        if (map.getTile(x, y) !== TILE.WALL || layout[idx]) continue;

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

  _drawDoor(ctx, map, tx, ty, tile, sx, sy, size) {
    const orient = map.getDoorOrientation(tx, ty);
    const isVertical = orient === 'v';
    const isOpen = tile === TILE.DOOR_OPEN;

    const frameImg = this.assets.get('door_frame_a');
    const style = map.theme.doorStyle;
    let doorKey = 'door_slate_d';
    if (style === 'e') doorKey = 'door_slate_e';
    else if (style === 'mix') {
      doorKey = map.variants[map.idx(tx, ty)] < 50 ? 'door_slate_e' : 'door_slate_d';
    }
    const doorImg = this.assets.get(doorKey);

    ctx.save();
    ctx.translate(sx + size / 2, sy + size / 2);
    if (isVertical) {
      ctx.rotate(HALF_PI);
    }

    if (frameImg) {
      ctx.drawImage(frameImg, -size, -size / 2, size * 2, size);
    }

    if (doorImg) {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;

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

    ctx.restore();
  }

  _drawTorches(ctx, map, cam, tileSize, timeSec) {
    for (const torch of map.torches) {
      const tx = Math.floor(torch.x);
      const ty = Math.floor(torch.y);
      if (!map.inBounds(tx, ty) || !map.visible[map.idx(tx, ty)]) continue;

      const px = torch.x * tileSize - cam.x;
      const py = torch.y * tileSize - cam.y;
      const pulse = 0.86 + Math.sin(timeSec * 10 + torch.phase) * 0.14;

      const grad = ctx.createRadialGradient(px, py, 2, px, py, tileSize * 1.55 * pulse);
      grad.addColorStop(0, 'rgba(255, 178, 72, 0.36)');
      grad.addColorStop(0.5, 'rgba(216, 114, 34, 0.12)');
      grad.addColorStop(1, 'rgba(216, 114, 34, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, tileSize * 1.55 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3b2e26';
      ctx.fillRect(px - 2, py, 4, 7);

      ctx.fillStyle = '#e87a24';
      ctx.beginPath();
      ctx.arc(px, py - 2, 4.4 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffe59c';
      ctx.beginPath();
      ctx.arc(px, py - 3, 2.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawLoot(ctx, item, cam, tileSize, timeSec) {
    const px = item.x * tileSize - cam.x;
    const py = item.y * tileSize - cam.y + Math.sin(timeSec * 4 + item.x) * 1.6;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(px, py + 7, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (item.kind === 'gold') {
      ctx.fillStyle = '#c28d2c';
      ctx.beginPath();
      ctx.arc(px - 3, py + 2, 4, 0, Math.PI * 2);
      ctx.arc(px + 3, py + 2, 4, 0, Math.PI * 2);
      ctx.arc(px, py - 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe58c';
      ctx.fillRect(px - 1, py - 4, 2, 2);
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
    ctx.restore();
  }

  _drawEnemy(ctx, enemy, cam, tileSize, isTargeted) {
    const px = enemy.x * tileSize - cam.x;
    const py = enemy.y * tileSize - cam.y;
    const r = enemy.radius * tileSize;
    const bob = Math.sin(enemy.animPhase) * 1.1;
    const sprite = this.assets.getEnemy(enemy.kind);
    const spriteSpec = getEnemySpriteSpec(enemy.kind);

    ctx.save();

    if (isTargeted) {
      ctx.strokeStyle = 'rgba(232, 68, 60, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py + r * 0.25, r + 6, r + 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (enemy.isEnraged) {
      ctx.strokeStyle = 'rgba(235, 118, 42, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, r + 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(px, py + r * 0.45, r * 0.95, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sprite) {
      const drawSize = tileSize * (spriteSpec.drawScale || 0.95);
      ctx.save();
      ctx.translate(px, py + bob);
      ctx.rotate(enemy.facingAngle - (spriteSpec.facingOffset || HALF_PI));
      if (enemy.hitFlash > 0) {
        ctx.filter = 'brightness(2.0) saturate(1.2)';
      } else if (enemy.isEnraged) {
        ctx.filter = 'brightness(1.15) saturate(1.25)';
      }
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.filter = 'none';
      ctx.restore();
    } else {
      ctx.fillStyle = enemy.hitFlash > 0 ? '#ffffff' : '#8c7442';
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

    ctx.restore();
  }

  _drawPlayer(ctx, player, cam, tileSize) {
    const px = player.x * tileSize - cam.x;
    const py = player.y * tileSize - cam.y;
    const r = player.radius * tileSize;
    const bob = Math.sin(player.walkCycle) * 1.1;
    const heroToken = this.assets.getHero(player.heroId);

    ctx.save();

    if (player.stunTimer > 0) {
      ctx.strokeStyle = 'rgba(116, 212, 255, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px, py, r + 7, 0, Math.PI * 2);
      ctx.stroke();
    } else if (player.grappleTimer > 0) {
      ctx.strokeStyle = 'rgba(214, 152, 74, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (player.castFlash > 0) {
      const fx = px + Math.cos(player.facingAngle) * (tileSize * 0.36);
      const fy = py + Math.sin(player.facingAngle) * (tileSize * 0.36);
      const alpha = player.castFlash / 0.14;
      const grad = ctx.createRadialGradient(fx, fy, 2, fx, fy, 20);
      grad.addColorStop(0, player.hero.attack.coreColor);
      grad.addColorStop(0.5, player.hero.attack.glowColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    const shadowScale = (player.hero.drawScale || 0.9) * tileSize * 0.36;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(px, py + shadowScale * 0.52, shadowScale, shadowScale * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    if (heroToken) {
      const drawSize = tileSize * (player.hero.drawScale || 0.9);
      ctx.translate(px, py + bob);
      ctx.rotate(player.facingAngle - (player.hero.facingOffset || 0));

      if (player.hitFlash > 0) {
        ctx.filter = 'brightness(1.85) saturate(1.4)';
      }
      ctx.drawImage(heroToken, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.filter = 'none';
    } else {
      ctx.translate(px, py + bob);
      ctx.rotate(player.facingAngle);
      ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#6c1b1d';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawProjectiles(ctx, projectiles, cam, tileSize) {
    for (const p of projectiles) {
      const px = p.x * tileSize - cam.x;
      const py = p.y * tileSize - cam.y;
      const tailX = (p.x - p.vx * 0.045) * tileSize - cam.x;
      const tailY = (p.y - p.vy * 0.045) * tileSize - cam.y;

      ctx.save();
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
      ctx.restore();
    }
  }

  _drawEffects(ctx, effects, cam, tileSize) {
    for (const fx of effects) {
      const px = fx.x * tileSize - cam.x;
      const py = fx.y * tileSize - cam.y;
      const t = 1 - fx.life / fx.maxLife;

      if (fx.kind === 'nova') {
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
      } else if (fx.kind === 'impact') {
        const radius = 0.38 * tileSize * (0.4 + t * 0.8);
        ctx.save();
        ctx.globalAlpha = 1 - t;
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
    ctx.fillRect(0, 0, this.width, this.height);

    const vig = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      Math.min(this.width, this.height) * 0.34,
      this.width / 2,
      this.height / 2,
      Math.max(this.width, this.height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawFloatingTexts(ctx, floatingTexts, cam, tileSize) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of floatingTexts) {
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

  _drawMinimap(map, player, enemies) {
    const ctx = this.minimapCtx;
    const cw = this.minimapCanvas.width;
    const ch = this.minimapCanvas.height;

    ctx.fillStyle = '#080706';
    ctx.fillRect(0, 0, cw, ch);

    const scale = Math.min(cw / map.width, ch / map.height);
    const offX = Math.floor((cw - map.width * scale) / 2);
    const offY = Math.floor((ch - map.height * scale) / 2);

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const idx = map.idx(x, y);
        if (!map.explored[idx]) continue;

        const tile = map.tiles[idx];
        if (tile === TILE.VOID) continue;

        if (tile === TILE.WALL) {
          ctx.fillStyle = map.visible[idx] ? '#685f57' : '#35302c';
        } else if (tile === TILE.PILLAR) {
          ctx.fillStyle = '#8b7f72';
        } else if (tile === TILE.DOOR_CLOSED) {
          ctx.fillStyle = '#c9883a';
        } else if (tile === TILE.DOOR_OPEN) {
          ctx.fillStyle = '#735634';
        } else if (tile === TILE.STAIRS_DOWN) {
          ctx.fillStyle = '#f2c85b';
        } else if (tile === TILE.STAIRS_UP) {
          ctx.fillStyle = '#7ec8e3';
        } else {
          ctx.fillStyle = map.visible[idx] ? '#2a2521' : '#181412';
        }

        ctx.fillRect(
          offX + Math.floor(x * scale),
          offY + Math.floor(y * scale),
          Math.ceil(scale),
          Math.ceil(scale)
        );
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

    ctx.fillStyle = '#fff2d2';
    ctx.fillRect(
      offX + Math.floor(player.x * scale) - 1.5,
      offY + Math.floor(player.y * scale) - 1.5,
      4,
      4
    );
  }
}
