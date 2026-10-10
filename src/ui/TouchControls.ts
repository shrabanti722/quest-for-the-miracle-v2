/**
 * Pointer controls over the canvas: drag anywhere = floating joystick,
 * quick tap/click = tap-to-move. Plus a large labelled action button on touch
 * ("Listen", "Examine", "Sit", ...) whenever a verb zone is in reach.
 * Positions are app-local CSS px (viewport.toApp), so drag and tap work in the rotated view too.
 */
import { viewport } from '../core/Viewport';

export class TouchControls {
  /** joystick vector, each axis −1..1 */
  vec = { x: 0, y: 0 };
  dragging = false;
  /** a pending tap in app-local CSS px (consumed by Input) */
  tap: { x: number; y: number } | null = null;
  interactQueued = false;
  enabled = false;
  private stick: HTMLElement;
  private knob: HTMLElement;
  private act: HTMLButtonElement;
  private actOn = false;
  private actLabel = '';
  private pid: number | null = null;
  private sx = 0;
  private sy = 0;
  private t0 = 0;
  private radius = 52;

  constructor(target: HTMLElement, ui: HTMLElement, isTouch: boolean) {
    this.stick = document.createElement('div');
    this.stick.id = 'touch-stick';
    this.knob = document.createElement('div');
    this.knob.id = 'touch-knob';
    this.stick.appendChild(this.knob);
    ui.appendChild(this.stick);
    this.act = document.createElement('button');
    this.act.id = 'touch-act';
    this.act.type = 'button';
    this.act.className = 'pill interactive';
    this.act.textContent = '';
    this.act.style.display = isTouch ? '' : 'none';
    this.act.style.pointerEvents = 'none';
    ui.appendChild(this.act);
    this.act.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.interactQueued = true;
    });

    target.addEventListener('pointerdown', (e) => this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('pointercancel', (e) => this.up(e));
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Called every frame: touches the DOM only when the button's state or label changes. */
  showAction(label: string | null): void {
    const on = !!label && this.enabled;
    if (on !== this.actOn) {
      this.actOn = on;
      this.act.classList.toggle('show', on);
      this.act.style.pointerEvents = on ? 'auto' : 'none';
    }
    if (label && label !== this.actLabel) {
      this.actLabel = label;
      this.act.textContent = label;
    }
  }

  private down(e: PointerEvent): void {
    if (!this.enabled || this.pid !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    this.pid = e.pointerId;
    const p = viewport.toApp(e.clientX, e.clientY);
    this.sx = p.x;
    this.sy = p.y;
    this.t0 = performance.now();
    this.dragging = false;
  }

  private move(e: PointerEvent): void {
    if (e.pointerId !== this.pid) return;
    const p = viewport.toApp(e.clientX, e.clientY);
    const dx = p.x - this.sx;
    const dy = p.y - this.sy;
    if (!this.dragging && Math.hypot(dx, dy) > 14) {
      this.dragging = true;
      this.tap = null;
      this.stick.style.left = `${this.sx}px`;
      this.stick.style.top = `${this.sy}px`;
      this.stick.classList.add('show');
    }
    if (this.dragging) {
      const len = Math.hypot(dx, dy);
      const k = len > this.radius ? this.radius / len : 1;
      this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      this.vec.x = Math.max(-1, Math.min(1, dx / this.radius));
      this.vec.y = Math.max(-1, Math.min(1, dy / this.radius));
      // small dead zone
      if (Math.abs(this.vec.x) < 0.12) this.vec.x = 0;
      if (Math.abs(this.vec.y) < 0.2) this.vec.y = 0;
    }
  }

  private up(e: PointerEvent): void {
    if (e.pointerId !== this.pid) return;
    if (!this.dragging && performance.now() - this.t0 < 450) this.tap = viewport.toApp(e.clientX, e.clientY);
    this.pid = null;
    this.dragging = false;
    this.vec.x = 0;
    this.vec.y = 0;
    this.knob.style.transform = '';
    this.stick.classList.remove('show');
  }

  reset(): void {
    this.pid = null;
    this.dragging = false;
    this.vec.x = this.vec.y = 0;
    this.tap = null;
    this.interactQueued = false;
    this.stick.classList.remove('show');
  }
}
