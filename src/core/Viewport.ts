/**
 * Screen layout, mobile first (owner feedback 5 Oct 2026).
 *
 * - The game always fills the whole visible viewport, edge to edge. The design screen is 720 px
 *   tall and its width follows the screen's aspect: SW = 720·A (A clamped to [MIN_A, MAX_A]; only
 *   outside that range is the canvas letterboxed, on the deep-blue page). The camera rig keeps the
 *   visible world ≤ 1280 × 720 design px, so no layer edge is ever revealed.
 * - On a touch device held in portrait, #app (canvas + DOM HUD together) is turned 90° with CSS,
 *   so the game renders in landscape across the portrait screen: the player simply turns the
 *   phone sideways (works with rotation lock on). All app-local coordinates (HUD positions, the
 *   camera's screen ↔ world mapping) are in the turned frame; pointer events are mapped with toApp().
 * - On phones the camera frames the world closer (multiplier m, up to 1.5) so the characters read.
 */
type Listener = () => void;

const MIN_A = 4 / 3;
const MAX_A = 2.4;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

class Viewport {
  /** the app frame in CSS px, in the game's own orientation (landscape when rotated) */
  w = 1280;
  h = 720;
  /** #app is turned 90° clockwise (a touch device held in portrait) */
  rotated = false;
  /** the design screen's width (it is always 720 design px tall) */
  SW = 1280;
  /** camera framing multiplier (> 1 on phones: the world framed closer) */
  m = 1;
  /** a phone-sized touch screen (short side < 560 CSS px) */
  phone = false;
  touch = false;
  /** where the canvas sits in the app frame (CSS px) */
  canvas: Rect = { x: 0, y: 0, w: 1280, h: 720 };
  /** the client (unrotated) viewport size */
  private VW = 1280;
  private VH = 720;
  private app: HTMLElement | null = null;
  private listeners: Listener[] = [];
  private forceRotate: boolean | null = null;
  private forceM: number | null = null;
  private raf = 0;

  init(app: HTMLElement, touch: boolean, params: URLSearchParams): void {
    this.app = app;
    this.touch = touch;
    const r = params.get('rotate');
    if (r === '0' || r === '1') this.forceRotate = r === '1';
    const mz = Number(params.get('mz'));
    if (mz >= 1 && mz <= 2) this.forceM = mz;
    this.measure();
    const later = (): void => {
      this.measure();
      // iOS reports the new size a little after orientationchange / toolbar changes
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(() => this.measure());
      window.setTimeout(() => this.measure(), 350);
    };
    window.addEventListener('resize', later);
    window.addEventListener('orientationchange', later);
    window.visualViewport?.addEventListener('resize', later);
    document.addEventListener('fullscreenchange', later);
    screen.orientation?.addEventListener?.('change', later);
  }

  onChange(cb: Listener): void {
    this.listeners.push(cb);
  }

  /** client (page) CSS px → app-local CSS px */
  toApp(cx: number, cy: number): { x: number; y: number } {
    return this.rotated ? { x: cy, y: this.VW - cx } : { x: cx, y: cy };
  }

  /** app-local CSS px → client (page) CSS px */
  toClient(ax: number, ay: number): { x: number; y: number } {
    return this.rotated ? { x: this.VW - ay, y: ax } : { x: ax, y: ay };
  }

  measure(): void {
    const vv = window.visualViewport;
    // the visible area (the visual viewport, unless the page is pinch-zoomed)
    const useVV = !!vv && Math.abs(vv.scale - 1) < 0.01;
    const VW = Math.max(1, Math.round(useVV ? vv!.width : window.innerWidth));
    const VH = Math.max(1, Math.round(useVV ? vv!.height : window.innerHeight));
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const canRotate = this.forceRotate ?? (this.touch && coarse);
    const rotated = canRotate && VH > VW * 1.05;
    const w = rotated ? VH : VW;
    const h = rotated ? VW : VH;

    const a = w / h;
    const A = Math.min(MAX_A, Math.max(MIN_A, a));
    const SW = Math.round(720 * A);
    let canvas: Rect;
    if (a > MAX_A) {
      const cw = h * A;
      canvas = { x: (w - cw) / 2, y: 0, w: cw, h };
    } else if (a < MIN_A) {
      const ch = w / A;
      canvas = { x: 0, y: (h - ch) / 2, w, h: ch };
    } else canvas = { x: 0, y: 0, w, h };

    // closer framing on phones: ×1.5 at a 390 px tall screen, easing to ×1 at 640 px (tablets)
    const short = Math.min(w, h);
    const m = this.forceM ?? (this.touch ? Math.min(1.5, Math.max(1, 1 + (0.5 * (640 - short)) / 250)) : 1);
    const phone = this.touch && short < 560;

    const changed =
      w !== this.w || h !== this.h || rotated !== this.rotated || SW !== this.SW || m !== this.m || VW !== this.VW || VH !== this.VH;
    Object.assign(this, { w, h, rotated, SW, m, phone, canvas, VW, VH });

    const app = this.app;
    if (app) {
      app.style.width = `${w}px`;
      app.style.height = `${h}px`;
      app.style.transform = rotated ? `translate(${VW}px, 0) rotate(90deg)` : '';
    }
    const root = document.documentElement;
    root.classList.toggle('rotated', rotated);
    root.classList.toggle('phone', phone);
    root.classList.toggle('touch', this.touch);
    root.classList.toggle('short', h < 520);
    root.style.setProperty('--vw', `${w / 100}px`);
    root.style.setProperty('--vh', `${h / 100}px`);
    if (changed) for (const cb of this.listeners) cb();
  }
}

export const viewport = new Viewport();
