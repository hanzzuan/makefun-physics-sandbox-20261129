// Keyboard and mouse for Tumbleworks.
// The canvas reports positions in its own coordinate space; the toolbar
// buttons are plain DOM, wired up by main.js through the callbacks here.

/** Tool ids the toolbar and the number keys agree on. */
export const TOOLS = ['beam', 'block', 'ball', 'wheel', 'wrecker', 'pin', 'erase'];

export class Input {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.hooks = hooks; // { onTool, onPlayPause, onShake, onClear, onWreck, onMute, onDelete, onCycleTool }
    this.mouse = { x: 0, y: 0, down: false };
    this.dragStart = null; // beam start point, in yard coordinates
    this.dragPoint = null; // point currently being pulled by the mouse
    this.tool = 'beam';
    this.bind();
  }

  bind() {
    const canvas = this.canvas;
    canvas.addEventListener('mousemove', (e) => {
      const pos = this.toYard(e);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      if (this.hooks.onMouseMove) this.hooks.onMouseMove(pos);
    });
    canvas.addEventListener('mousedown', (e) => {
      const pos = this.toYard(e);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.down = true;
      if (this.hooks.onMouseDown) this.hooks.onMouseDown(pos, e.button);
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      const pos = this.toYard(e);
      if (this.hooks.onMouseUp) this.hooks.onMouseUp(pos);
    });
    canvas.addEventListener('mouseleave', () => {
      if (this.hooks.onMouseLeave) this.hooks.onMouseLeave();
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  /** Convert a pointer event to yard coordinates, honouring canvas scaling. */
  toYard(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  setTool(tool) {
    if (!TOOLS.includes(tool)) return;
    this.tool = tool;
    if (this.hooks.onTool) this.hooks.onTool(tool);
  }

  cycleTool() {
    const i = TOOLS.indexOf(this.tool);
    this.setTool(TOOLS[(i + 1) % TOOLS.length]);
  }

  onKey(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const key = e.key.toLowerCase();
    const toolIndex = ['1', '2', '3', '4', '5', '6', '7'].indexOf(key);
    if (toolIndex >= 0) {
      this.setTool(TOOLS[toolIndex]);
      return;
    }
    switch (key) {
      case 'b':
        this.cycleTool();
        break;
      case ' ':
        e.preventDefault();
        if (this.hooks.onPlayPause) this.hooks.onPlayPause();
        break;
      case 'r':
        if (this.hooks.onClear) this.hooks.onClear();
        break;
      case 's':
        if (this.hooks.onShake) this.hooks.onShake();
        break;
      case 'w':
        if (this.hooks.onWreck) this.hooks.onWreck();
        break;
      case 'm':
        if (this.hooks.onMute) this.hooks.onMute();
        break;
      case 'delete':
      case 'backspace':
        if (this.hooks.onDelete) this.hooks.onDelete({ x: this.mouse.x, y: this.mouse.y });
        break;
      case 'enter':
        if (this.hooks.onConfirm) this.hooks.onConfirm();
        break;
      default:
        break;
    }
  }
}
