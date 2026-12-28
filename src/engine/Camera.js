import { CONFIG } from '../config.js';

/**
 * Smooth top-down 2D camera with subtle combat hit screen-shake.
 */
export class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.panOffsetX = 0;
    this.panOffsetY = 0;
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
  }

  snapTo(worldX, worldY) {
    this.panOffsetX = 0;
    this.panOffsetY = 0;
    this.x = worldX;
    this.y = worldY;
  }

  panBy(screenDx, screenDy, anchorX, anchorY, maxWorldX, maxWorldY) {
    const desiredX = Math.max(0, Math.min(maxWorldX, anchorX + this.panOffsetX - screenDx));
    const desiredY = Math.max(0, Math.min(maxWorldY, anchorY + this.panOffsetY - screenDy));
    this.panOffsetX = desiredX - anchorX;
    this.panOffsetY = desiredY - anchorY;
    this.x = desiredX;
    this.y = desiredY;
  }

  resetPan() {
    this.panOffsetX = 0;
    this.panOffsetY = 0;
  }

  isPanned() {
    return Math.abs(this.panOffsetX) > 0.5 || Math.abs(this.panOffsetY) > 0.5;
  }

  triggerShake(magnitude = 5, duration = 0.14) {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  update(targetX, targetY, dt) {
    const t = 1 - Math.exp(-CONFIG.CAMERA_LERP * dt);
    this.x += (targetX - this.x) * t;
    this.y += (targetY - this.y) * t;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) {
        this.shakeMagnitude = 0;
      }
    }
  }

  getOffset(viewportWidth, viewportHeight) {
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeMagnitude;
    }
    return {
      x: Math.round(this.x - viewportWidth / 2 + shakeX),
      y: Math.round(this.y - viewportHeight / 2 + shakeY),
    };
  }

  screenToWorldTile(screenX, screenY, viewportWidth, viewportHeight) {
    const offset = this.getOffset(viewportWidth, viewportHeight);
    const worldX = screenX + offset.x;
    const worldY = screenY + offset.y;
    return {
      tx: Math.floor(worldX / CONFIG.TILE_SIZE),
      ty: Math.floor(worldY / CONFIG.TILE_SIZE),
      worldX,
      worldY,
    };
  }
}
