// What the hands do. The same keys everywhere: W A S D, the arrows, Space, Shift, E, and the mouse to look around.
export class Keys {
  down = new Set<string>();
  /** pressed since the last moment */
  hit = new Set<string>();
  /** how far the mouse has moved since the last moment */
  look = { x: 0, y: 0 };
  locked = false;
  onPause?: () => void;
  constructor(private canvas: HTMLElement) {
    addEventListener('keydown', e => {
      const k = this.name(e);
      if (!k) return;
      if (['space', 'up', 'down', 'left', 'right', 'tab'].includes(k)) e.preventDefault();
      if (!e.repeat) { this.down.add(k); this.hit.add(k); }
    });
    addEventListener('keyup', e => { const k = this.name(e); if (k) this.down.delete(k); });
    addEventListener('blur', () => this.down.clear());
    addEventListener('mousemove', e => { if (this.locked || e.buttons & 1) { this.look.x += e.movementX; this.look.y += e.movementY; } });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; if (was && !this.locked) this.onPause?.(); });
  }
  /** The mouse looks around without a button held. Browsers allow that only right after a click. */
  grab() { try { const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* then one holds the button */ } }
  free() { if (document.pointerLockElement) { this.locked = false; document.exitPointerLock(); } }
  private name(e: KeyboardEvent): string | undefined {
    const c = e.code;
    return ({ KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', Space: 'space', ShiftLeft: 'shift', ShiftRight: 'shift', KeyE: 'e', Enter: 'enter', Escape: 'escape', KeyP: 'p', KeyT: 't', KeyM: 'm', KeyR: 'r' } as Record<string, string>)[c];
  }
  get ahead() { return (this.down.has('w') ? 1 : 0) - (this.down.has('s') ? 1 : 0); }
  get side() { return (this.down.has('d') ? 1 : 0) - (this.down.has('a') ? 1 : 0); }
  /** At the end of every moment. */
  rest() { this.hit.clear(); this.look.x = this.look.y = 0; }
}
