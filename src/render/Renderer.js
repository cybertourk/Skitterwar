import { CONFIG } from '../config.js';
import { TILE, isDoorTile } from '../world/TileTypes.js';

/**
 * Top-down 2D Canvas renderer for dungeon tiles, walls, doors, entities,
 * torchlight atmosphere, combat VFX, and corner automap.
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
    const { map, player, enemies, loot, effects, floatingTexts, camera, hoverTile } = state;
    const ctx = this.ctx;
    const tileSize = CONFIG.TILE_SIZE;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = false;

    // Abyssal dungeon void clear
    ctx.fillStyle = '#070606';
    ctx.fillRect(0, 0, this.width, this.height);

    const cam = camera.getOffset(this.width, this.height);

    // Determine visible tile bounds for culling
    const startX = Math.max(0, Math.floor(cam.x / tileSize) - 1);
    const endX = Math.min(map.width - 1, Math.ceil((cam.x + this.width) / tileSize) + 1);
    const startY = Math.max(0, Math.floor(cam.y / tileSize) - 1);
    const endY = Math.min(map.height - 1, Math.ceil((cam.y + this.height) / tileSize) + 1);

    const flicker =
      Math.sin(timeSec * CONFIG.TORCH_FLICKER_SPEED) * CONFIG.TORCH_FLICKER_AMOUNT +
      Math.sin(timeSec * 14.3) * (CONFIG.TORCH_FLICKER_AMOUNT * 0.45);

    // 1. Draw visible & explored dungeon grid tiles
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const idx = map.idx(tx, ty);
        if (!map.explored[idx]) continue;

        const tile = map.tiles[idx];
        if (tile === TILE.VOID) continue;

        const sx = tx * tileSize - cam.x;
        const sy = ty * tileSize - cam.y;

        this._drawTile(ctx, map, tx, ty, tile, sx, sy, tileSize);

        // Subtle south-edge drop shadow cast by walls onto floor tiles
        if (
          (tile === TILE.FLOOR || tile === TILE.DOOR_OPEN || tile === TILE.STAIRS_DOWN) &&
          map.getTile(tx, ty - 1) === TILE.WALL
        ) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
          ctx.fillRect(sx, sy, tileSize, Math.round(tileSize * 0.22));
        }

        // Fog of war / torchlight darkness tint
        if (!map.visible[idx]) {
          ctx.fillStyle = 'rgba(6, 5, 5, 0.72)';
          ctx.fillRect(sx, sy, tileSize, tileSize);
        } else {
          const light = Math.max(0.16, Math.min(1, map.lightLevel[idx] + flicker));
          const darkness = (1 - light) * 0.74;
          if (darkness > 0.01) {
            ctx.fillStyle = `rgba(9, 6, 5, ${darkness.toFixed(3)})`;
            ctx.fillRect(sx, sy, tileSize, tileSize);
          }
        }
      }
    }

    // 2. Draw wall torches
    this._drawTorches(ctx, map, cam, tileSize, timeSec);

    // 3. Draw click-to-move path breadcrumbs
    if (player.path.length > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(223, 179, 86, 0.35)';
      for (const node of player.path) {
        const px = node.x * tileSize - cam.x;
        const py = node.y * tileSize - cam.y;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Draw hovered tile highlight (especially useful for doors & stairs)
    if (hoverTile && map.inBounds(hoverTile.tx, hoverTile.ty)) {
      const hIdx = map.idx(hoverTile.tx, hoverTile.ty);
      const hTile = map.tiles[hIdx];
      if (map.explored[hIdx] && hTile !== TILE.VOID && hTile !== TILE.WALL) {
        const hx = hoverTile.tx * tileSize - cam.x;
        const hy = hoverTile.ty * tileSize - cam.y;
        const isSpecial = isDoorTile(hTile) || hTile === TILE.STAIRS_DOWN;
        ctx.strokeStyle = isSpecial
          ? 'rgba(235, 185, 86, 0.78)'
          : 'rgba(231, 220, 200, 0.28)';
        ctx.lineWidth = isSpecial ? 2 : 1;
        ctx.strokeRect(hx + 1, hy + 1, tileSize - 2, tileSize - 2);
      }
    }

    // 5. Draw loot pickups in visible tiles
    for (const item of loot) {
      const ix = Math.floor(item.x);
      const iy = Math.floor(item.y);
      if (!map.inBounds(ix, iy) || !map.visible[map.idx(ix, iy)]) continue;
      this._drawLoot(ctx, item, cam, tileSize, timeSec);
    }

    // 6. Draw enemies in visible tiles
    for (const enemy of enemies) {
      if (enemy.dead) continue;
      const ex = Math.floor(enemy.x);
      const ey = Math.floor(enemy.y);
      if (!map.inBounds(ex, ey) || !map.visible[map.idx(ex, ey)]) continue;
      this._drawEnemy(ctx, enemy, cam, tileSize, player.targetEnemy === enemy);
    }

    // 7. Draw player hero
    this._drawPlayer(ctx, player, cam, tileSize);

    // 8. Draw active spell / shockwave VFX
    this._drawEffects(ctx, effects, cam, tileSize);

    // 9. Warm radial torch glow centered on player + subtle gothic vignette
    this._drawAtmosphere(ctx, player, cam, tileSize, flicker);

    // 10. Floating combat numbers
    this._drawFloatingTexts(ctx, floatingTexts, cam, tileSize);

    ctx.restore();

    // 11. Automap minimap
    if (this.minimapCtx) {
      this._drawMinimap(map, player, enemies);
    }
  }

  _drawTile(ctx, map, tx, ty, tile, sx, sy, size) {
    const floorKey = this._getFloorKey(map, tx, ty);

    if (tile === TILE.FLOOR) {
      ctx.drawImage(this.assets.get(floorKey), sx, sy, size, size);
      return;
    }

    if (tile === TILE.WALL) {
      const southTile = map.getTile(tx, ty + 1);
      const isSouthOpen = southTile !== TILE.WALL && southTile !== TILE.VOID;
      const wallSprite = this.assets.get(isSouthOpen ? 'wall_front' : 'wall');
      ctx.drawImage(wallSprite, sx, sy, size, size);
      return;
    }

    if (tile === TILE.DOOR_CLOSED || tile === TILE.DOOR_OPEN) {
      // Draw floor underneath so transparent custom door PNGs blend seamlessly
      ctx.drawImage(this.assets.get(floorKey), sx, sy, size, size);
      const orient = map.getDoorOrientation(tx, ty);
      const key =
        tile === TILE.DOOR_CLOSED
          ? orient === 'v'
            ? 'door_closed_v'
            : 'door_closed_h'
          : orient === 'v'
            ? 'door_open_v'
            : 'door_open_h';
      ctx.drawImage(this.assets.get(key), sx, sy, size, size);
      return;
    }

    if (tile === TILE.STAIRS_DOWN) {
      ctx.drawImage(this.assets.get(floorKey), sx, sy, size, size);
      ctx.drawImage(this.assets.get('stairs_down'), sx, sy, size, size);
    }
  }

  _getFloorKey(map, tx, ty) {
    const variant = map.variants[map.idx(tx, ty)];
    if (variant === 1) return 'floor_alt_1';
    if (variant === 2) return 'floor_alt_2';
    return 'floor';
  }

  _drawTorches(ctx, map, cam, tileSize, timeSec) {
    for (const torch of map.torches) {
      const tx = Math.floor(torch.x);
      const ty = Math.floor(torch.y);
      if (!map.inBounds(tx, ty) || !map.visible[map.idx(tx, ty)]) continue;

      const px = torch.x * tileSize - cam.x;
      const py = torch.y * tileSize - cam.y;
      const pulse = 0.85 + Math.sin(timeSec * 10 + torch.phase) * 0.15;

      // Soft warm glow halo
      const grad = ctx.createRadialGradient(px, py, 2, px, py, tileSize * 1.45 * pulse);
      grad.addColorStop(0, 'rgba(255, 178, 72, 0.34)');
      grad.addColorStop(0.5, 'rgba(216, 114, 34, 0.12)');
      grad.addColorStop(1, 'rgba(216, 114, 34, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, tileSize * 1.45 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Iron sconce + flickering flame core
      ctx.fillStyle = '#3b2e26';
      ctx.fillRect(px - 2, py, 4, 7);

      ctx.fillStyle = '#e87a24';
      ctx.beginPath();
      ctx.arc(px, py - 2, 4.2 * pulse, 0, Math.PI * 2);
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
    // Ground shadow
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
    const bob = Math.sin(enemy.animPhase) * 1.4;

    ctx.save();

    // Target ring
    if (isTargeted) {
      ctx.strokeStyle = 'rgba(232, 68, 60, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(px, py + r * 0.45, r + 5, r * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(px, py + r * 0.55, r * 0.95, r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    const bodyColor = enemy.hitFlash > 0 ? '#fff2dc' : enemy.color;

    if (enemy.kind === 'skitterer') {
      // Top-down chitinous dungeon skitterer with animated legs
      ctx.strokeStyle = enemy.hitFlash > 0 ? '#ffffff' : '#3a1a14';
      ctx.lineWidth = 2;
      for (let side = -1; side <= 1; side += 2) {
        for (let leg = -1; leg <= 1; leg++) {
          const swing = Math.sin(enemy.animPhase * 1.8 + leg * 1.4) * 3;
          ctx.beginPath();
          ctx.moveTo(px + side * 4, py + leg * 4);
          ctx.lineTo(px + side * (r + 5), py + leg * 7 + swing);
          ctx.stroke();
        }
      }

      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.ellipse(px, py + bob * 0.4, r * 0.92, r * 0.72, enemy.facingAngle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b0c09';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Glowing ember eyes
      const ex = Math.cos(enemy.facingAngle) * (r * 0.45);
      const ey = Math.sin(enemy.facingAngle) * (r * 0.45);
      ctx.fillStyle = enemy.accent;
      ctx.beginPath();
      ctx.arc(px + ex - 2, py + ey - 1, 2, 0, Math.PI * 2);
      ctx.arc(px + ex + 2, py + ey + 1, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (enemy.kind === 'skeleton') {
      // Top-down bony shoulders, skull, and rusted blade
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.ellipse(px, py + bob, r * 0.85, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      // Skull crown
      ctx.fillStyle = enemy.hitFlash > 0 ? '#ffffff' : '#e6decb';
      ctx.beginPath();
      ctx.arc(px, py - 3 + bob, r * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2d2620';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Eye sockets
      ctx.fillStyle = enemy.accent;
      ctx.fillRect(px - 4, py - 4 + bob, 2.5, 2.5);
      ctx.fillRect(px + 1.5, py - 4 + bob, 2.5, 2.5);
    } else {
      // Ash Cultist in crimson hooded mantle
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(px, py + bob, r * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = enemy.accent;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Deep cowl hood
      ctx.fillStyle = enemy.hitFlash > 0 ? '#ffffff' : '#2a0c10';
      ctx.beginPath();
      ctx.arc(px, py - 2 + bob, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Compact health bar when injured
    if (enemy.hp < enemy.maxHp) {
      const bw = 30;
      const bh = 4;
      const bx = px - bw / 2;
      const by = py - r - 12;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#c42428';
      ctx.fillRect(bx, by, Math.max(0, (enemy.hp / enemy.maxHp) * bw), bh);
    }

    ctx.restore();
  }

  _drawPlayer(ctx, player, cam, tileSize) {
    const px = player.x * tileSize - cam.x;
    const py = player.y * tileSize - cam.y;
    const r = player.radius * tileSize;
    const bob = Math.sin(player.walkCycle) * 1.2;

    ctx.save();

    // Melee slash arc VFX
    if (player.swingTimer > 0) {
      const progress = 1 - player.swingTimer / 0.16;
      const arcRadius = CONFIG.PLAYER_ATTACK_RANGE * tileSize * 0.72;
      const startA = player.swingAngle - 0.85;
      const endA = player.swingAngle + 0.85;

      ctx.strokeStyle = `rgba(244, 214, 152, ${(1 - progress) * 0.85})`;
      ctx.lineWidth = 7 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.arc(px, py, arcRadius, startA, endA);
      ctx.stroke();
    }

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(px, py + r * 0.62, r * 1.05, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cloak & armored shoulders rotated gently toward facing direction
    ctx.translate(px, py + bob);
    ctx.rotate(player.facingAngle);

    // Dark crimson adventurer cloak
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#6c1b1d';
    ctx.beginPath();
    ctx.ellipse(-3, 0, r * 0.9, r * 0.98, 0, 0, Math.PI * 2);
    ctx.fill();

    // Steel breastplate / pauldrons
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#6e737b';
    ctx.beginPath();
    ctx.ellipse(1, 0, r * 0.68, r * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b1d20';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Buckler shield on left hand
    ctx.fillStyle = '#8b683b';
    ctx.beginPath();
    ctx.ellipse(r * 0.45, -r * 0.68, 4.5, 7, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2c2015';
    ctx.stroke();

    // Steel sword on right hand
    ctx.strokeStyle = '#d7dde4';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(r * 0.3, r * 0.55);
    ctx.lineTo(r * 1.45, r * 0.42);
    ctx.stroke();

    // Steel helm
    ctx.fillStyle = player.hitFlash > 0 ? '#ffffff' : '#a9afb8';
    ctx.beginPath();
    ctx.arc(2, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#25272b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Helm crest gleam
    ctx.fillStyle = '#e5ebf2';
    ctx.fillRect(0, -2, 5, 2);

    ctx.restore();
  }

  _drawEffects(ctx, effects, cam, tileSize) {
    for (const fx of effects) {
      const px = fx.x * tileSize - cam.x;
      const py = fx.y * tileSize - cam.y;
      const t = 1 - fx.life / fx.maxLife;

      if (fx.kind === 'nova') {
        const radius = fx.maxRadius * tileSize * t;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 162, 58, ${(1 - t) * 0.9})`;
        ctx.lineWidth = 6 * (1 - t) + 1.5;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(235, 96, 30, ${(1 - t) * 0.22})`;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  _drawAtmosphere(ctx, player, cam, tileSize, flicker) {
    const px = player.x * tileSize - cam.x;
    const py = player.y * tileSize - cam.y;

    // Warm subtle torchlight aura around the player
    const torchR = CONFIG.FOV_RADIUS * tileSize * (0.95 + flicker * 0.5);
    const warmGrad = ctx.createRadialGradient(px, py, tileSize * 0.4, px, py, torchR);
    warmGrad.addColorStop(0, 'rgba(255, 186, 98, 0.08)');
    warmGrad.addColorStop(0.55, 'rgba(205, 118, 42, 0.03)');
    warmGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = warmGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Classic dark cathedral viewport vignette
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
          ctx.fillStyle = map.visible[idx] ? '#5b5046' : '#312b26';
        } else if (tile === TILE.DOOR_CLOSED) {
          ctx.fillStyle = '#c9883a';
        } else if (tile === TILE.DOOR_OPEN) {
          ctx.fillStyle = '#735634';
        } else if (tile === TILE.STAIRS_DOWN) {
          ctx.fillStyle = '#f2c85b';
        } else {
          ctx.fillStyle = map.visible[idx] ? '#2a241f' : '#181412';
        }

        ctx.fillRect(
          offX + Math.floor(x * scale),
          offY + Math.floor(y * scale),
          Math.ceil(scale),
          Math.ceil(scale)
        );
      }
    }

    // Visible enemies on automap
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

    // Player dot
    ctx.fillStyle = '#fff2d2';
    ctx.fillRect(
      offX + Math.floor(player.x * scale) - 1.5,
      offY + Math.floor(player.y * scale) - 1.5,
      4,
      4
    );
  }
}
