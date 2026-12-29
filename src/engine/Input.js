/**
 * Handles keyboard and mouse input for top-down roguelike navigation & combat.
 */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = {
      x: 0,
      y: 0,
      inside: false,
      down: false,
    };

    this.panDragging = false;
    this._panLastClientX = 0;
    this._panLastClientY = 0;

    this.onCanvasClick = null;
    this.onMouseButton = null;
    this.onKeyAction = null;
    this.onCameraPan = null;

    this._bindEvents();
  }

  isShiftHeld() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  clearMoveKeys() {
    this.keys.delete('KeyW');
    this.keys.delete('KeyA');
    this.keys.delete('KeyS');
    this.keys.delete('KeyD');
    this.keys.delete('ArrowUp');
    this.keys.delete('ArrowDown');
    this.keys.delete('ArrowLeft');
    this.keys.delete('ArrowRight');
    this.mouse.down = false;
    this.panDragging = false;
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.code === 'Escape' && this.onKeyAction) {
          this.onKeyAction(e.code);
        }
        return;
      }
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.keys.add(code);
        if (this.onKeyAction) {
          this.onKeyAction(code);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (!this.isShiftHeld()) {
        this.panDragging = false;
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
      this.panDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.panDragging) {
        if (!e.shiftKey && !this.isShiftHeld()) {
          this.panDragging = false;
        } else {
          const dx = e.clientX - this._panLastClientX;
          const dy = e.clientY - this._panLastClientY;
          this._panLastClientX = e.clientX;
          this._panLastClientY = e.clientY;
          if (this.onCameraPan && (dx !== 0 || dy !== 0)) {
            this.onCameraPan(dx, dy);
          }
          return;
        }
      }
      if (e.target !== this.canvas) {
        this.mouse.inside = false;
        this.mouse.down = false;
      }
    });

    window.addEventListener('mousedown', (e) => {
      if (e.target !== this.canvas) {
        this.mouse.inside = false;
        this.mouse.down = false;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    this.canvas.addEventListener('auxclick', (e) => {
      if (e.button === 1 || e.button === 2) {
        e.preventDefault();
      }
    });

    this.canvas.addEventListener('mousemove', (e) => {
      if (this.panDragging) return;
      if (e.target !== this.canvas) {
        this.mouse.inside = false;
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
        this.mouse.inside = false;
        this.mouse.down = false;
        return;
      }
      this.mouse.x = x;
      this.mouse.y = y;
      this.mouse.inside = true;
    });

    const leaveCanvas = () => {
      if (this.panDragging) return;
      this.mouse.inside = false;
      this.mouse.down = false;
    };
    this.canvas.addEventListener('mouseleave', leaveCanvas);
    this.canvas.addEventListener('pointerleave', leaveCanvas);

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.target !== this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;

      this.mouse.x = x;
      this.mouse.y = y;
      this.mouse.inside = true;

      if (e.button === 0) {
        if (e.shiftKey || this.isShiftHeld()) {
          e.preventDefault();
          this.panDragging = true;
          this.mouse.down = false;
          this._panLastClientX = e.clientX;
          this._panLastClientY = e.clientY;
          return;
        }
        this.mouse.down = true;
        if (this.onCanvasClick) {
          this.onCanvasClick(this.mouse.x, this.mouse.y);
        }
      } else if (e.button === 1) {
        e.preventDefault();
        if (this.onMouseButton) {
          this.onMouseButton('MouseMiddle', this.mouse.x, this.mouse.y);
        }
      } else if (e.button === 2) {
        e.preventDefault();
        if (this.onMouseButton) {
          this.onMouseButton('MouseRight', this.mouse.x, this.mouse.y);
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.mouse.down = false;
        this.panDragging = false;
      }
    });
  }

  getMovementVector() {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }
    return { dx, dy };
  }

  /**
   * Cursor-steered movement axes:
   * - W / ArrowUp: forward toward the mouse cursor (+1)
   * - S / ArrowDown: backpedal away from cursor (-1)
   * - D / ArrowRight: strafe right perpendicular to cursor (+1)
   * - A / ArrowLeft: strafe left perpendicular to cursor (-1)
   */
  getCursorMovementInput() {
    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
    return { forward, strafe };
  }
}
