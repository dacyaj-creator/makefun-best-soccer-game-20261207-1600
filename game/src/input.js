// Sunset Strikers — keyboard and mouse state, in one place.
// The game reads this each frame; nothing else touches DOM events.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    // Logical pitch coordinates of the mouse (set by the renderer scale).
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    // A click that happened since the last frame was read.
    this.clicked = false;
    // Any key pressed since the last frame was read, by code.
    this.pressed = new Set();
    // Scale from screen pixels to logical pitch pixels; main.js sets it.
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (event.clientX - rect.left - this.offsetX) / this.scale;
      this.mouseY = (event.clientY - rect.top - this.offsetY) / this.scale;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (event.clientX - rect.left - this.offsetX) / this.scale;
      this.mouseY = (event.clientY - rect.top - this.offsetY) / this.scale;
      this.mouseDown = true;
      this.clicked = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
  }

  down(code) {
    return this.keys.has(code);
  }

  /** True once, on the frame the key went down. */
  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** Movement vector from WASD or the arrow keys, normalized. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get sprinting() {
    return this.down('ShiftLeft') || this.down('ShiftRight');
  }

  get shootPressed() {
    return this.wasPressed('Space') || this.clicked;
  }

  get passPressed() {
    return this.wasPressed('KeyX');
  }

  get restartPressed() {
    return this.wasPressed('KeyR');
  }

  get startPressed() {
    return this.wasPressed('Enter') || this.clicked;
  }

  /** Clear the one-frame edges after the game has read them. */
  endFrame() {
    this.pressed.clear();
    this.clicked = false;
  }
}
