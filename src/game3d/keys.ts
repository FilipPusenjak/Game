// Which keys are held down, and what the mouse does.
export class Hands {
  private down = new Set<string>();
  /** where the mouse is, in points of the screen */
  mouse = { x: -1, y: -1, inside: false };
  onPress: (code: string) => void = () => {};
  onClick: (x: number, y: number) => void = () => {};
  onDrag: (dx: number, dy: number) => void = () => {};
  onWheel: (dy: number) => void = () => {};
  /** the mouse button is held on the picture */
  held = false;
  private from = { x: 0, y: 0, moved: 0 };

  constructor(canvas: HTMLElement) {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement;
    window.addEventListener('keydown', e => {
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.onPress(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', e => this.down.delete(e.code));
    window.addEventListener('blur', () => { this.down.clear(); this.held = false; });
    canvas.addEventListener('pointerdown', e => {
      this.held = true;
      this.from = { x: e.clientX, y: e.clientY, moved: 0 };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (this.held) {
        const dx = e.clientX - this.mouse.x;
        const dy = e.clientY - this.mouse.y;
        this.from.moved += Math.abs(dx) + Math.abs(dy);
        if (this.from.moved > 6) this.onDrag(dx, dy);
      }
      this.mouse = { x: e.clientX, y: e.clientY, inside: true };
    });
    const up = (e: PointerEvent) => {
      if (this.held && this.from.moved <= 6 && e.type === 'pointerup') this.onClick(e.clientX, e.clientY);
      this.held = false;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.onWheel(e.deltaY); }, { passive: false });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }
  get dragging() { return this.held && this.from.moved > 6; }
  is(...codes: string[]) { return codes.some(c => this.down.has(c)); }
  /** a button on the screen that stands for a key */
  hold(code: string, on: boolean) { if (on) this.down.add(code); else this.down.delete(code); }
  /** -1, 0 or 1 */
  get right() { return (this.is('KeyD', 'ArrowRight') ? 1 : 0) - (this.is('KeyA', 'ArrowLeft') ? 1 : 0); }
  get ahead() { return (this.is('KeyW', 'ArrowUp') ? 1 : 0) - (this.is('KeyS', 'ArrowDown') ? 1 : 0); }
  clear() { this.down.clear(); }
}
