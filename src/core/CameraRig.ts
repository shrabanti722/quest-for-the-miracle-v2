/**
 * Camera: smooth lerp follow with look-ahead, vista zoom-out and finale zoom-in.
 *
 * The camera zoom is Q·z (Q = raster quality, z = framing zoom ≥ 1). Parallax
 * is applied manually from the "design window" left edge D (see Parallax), so
 * zooming in about the camera centre never reveals layer edges. Keep z ≥ 1: below 1
 * the view is taller than the 720 px world and the band under the ground layer shows
 * (the mountain's dolly compensates horizontally only).
 *
 * Mobile first (5 Oct): `z` is the scene's framing zoom; the camera uses the effective zoom
 * `ze = eff(z)` = z × the phone multiplier (viewport.m), and never less than what keeps the visible
 * world inside 1280 × 720 design px on a wide screen (the design screen is SW × 720, SW = 720 × aspect).
 * Screen coordinates (worldToScreen / screenToWorld) are app-local CSS px (the turned frame when
 * the app is rotated on a portrait phone).
 */
import Phaser from 'phaser';
import { viewport } from './Viewport';

export const BASE_ZOOM = 1.06;
export const VISTA_ZOOM = 1.0;

export class CameraRig {
  cx: number;
  cy = 360;
  z = BASE_ZOOM;
  targetZ = BASE_ZOOM;
  /** 0 = frame the world, 1 = frame the player (finale) */
  focus = 0;
  targetFocus = 0;
  /** 0..1: how much the frame follows the player vertically outside the finale (sloped worlds) */
  followY = 0;
  lookAhead = 0;
  /** horizontal framing offset (design px at z = 1): frame the player off-centre (clearing ending, summit) */
  offsetX = 0;
  targetOffsetX = 0;
  reducedMotion = false;
  private cam: Phaser.Cameras.Scene2D.Camera;
  private Q: number;
  private worldW: number;

  constructor(cam: Phaser.Cameras.Scene2D.Camera, Q: number, worldW: number, startX: number) {
    this.cam = cam;
    this.Q = Q;
    this.worldW = worldW;
    this.cx = this.clampX(startX);
    cam.setRoundPixels(false);
    this.apply();
  }

  /** Left edge (design px) of the 1280-wide design window used for parallax. */
  get D(): number {
    return Phaser.Math.Clamp(this.cx - 640, 0, Math.max(0, this.worldW - 1280));
  }

  /**
   * Effective camera zoom for framing zoom z: the phone multiplier (full while walking, about half
   * of it in a vista / revelation frame at z = 1, so stillness still opens the view), and never
   * less than what keeps the visible world inside the 1280 × 720 design window.
   */
  eff(z = this.z): number {
    const k = Phaser.Math.Clamp((z - VISTA_ZOOM) / (BASE_ZOOM - VISTA_ZOOM), 0, 1);
    const m = 1 + (viewport.m - 1) * (0.45 + 0.55 * k);
    return Math.max(z * m, viewport.SW / 1280, 1);
  }

  get ze(): number {
    return this.eff(this.z);
  }

  /** half the visible width (design px) at framing zoom z */
  halfW(z = this.z): number {
    return viewport.SW / 2 / this.eff(z);
  }

  private clampX(x: number): number {
    const half = this.halfW();
    return Phaser.Math.Clamp(x, half, Math.max(half, this.worldW - half));
  }

  snapTo(x: number): void {
    this.cx = this.clampX(x);
    this.apply();
  }

  update(dt: number, pxIn: number, py: number, vx: number, facing: number): void {
    const ok = this.reducedMotion ? 1 - Math.exp(-dt * 1.2) : 1 - Math.exp(-dt * 0.55);
    this.offsetX += (this.targetOffsetX - this.offsetX) * ok;
    const px = pxIn + this.offsetX;
    const la = this.reducedMotion ? 0 : (Math.abs(vx) > 20 ? 110 : 40) * facing;
    this.lookAhead += (la - this.lookAhead) * (1 - Math.exp(-dt * 0.9));
    const zk = this.reducedMotion ? 1 : 1 - Math.exp(-dt * 0.45);
    this.z += (this.targetZ - this.z) * zk;
    this.focus += (this.targetFocus - this.focus) * (1 - Math.exp(-dt * 0.35));
    const tx = this.clampX(px + this.lookAhead * (1 - this.focus));
    this.cx += (tx - this.cx) * (1 - Math.exp(-dt * (this.reducedMotion ? 1.4 : 2.2)));
    this.cx = this.clampX(this.cx);
    const ze = this.ze;
    const halfH = 360 / ze;
    // framed closer (phones), the frame sits lower so the ground and the traveller stay in view
    const low = Math.min(1, Math.max(0, (ze - this.z) / (0.5 * this.z)));
    const base = Phaser.Math.Linear(360, py - 0.22 * (720 / ze), low);
    const ty = Phaser.Math.Linear(base, py - 70, Math.max(this.focus, this.followY));
    this.cy = Phaser.Math.Clamp(ty, halfH, 720 - halfH);
    this.apply();
  }

  private apply(): void {
    this.cam.setZoom(this.Q * this.ze);
    this.cam.centerOn(this.cx, this.cy);
  }

  /** world design px → app-local CSS px (the canvas argument is kept for callers; the layout comes from viewport) */
  worldToScreen(wx: number, wy: number, _canvas?: HTMLCanvasElement): { x: number; y: number } {
    const c = viewport.canvas;
    const SW = viewport.SW;
    const ze = this.ze;
    const dx = SW / 2 + (wx - this.cx) * ze;
    const dy = 360 + (wy - this.cy) * ze;
    return { x: c.x + (dx * c.w) / SW, y: c.y + (dy * c.h) / 720 };
  }

  /** app-local CSS px → world design px */
  screenToWorld(sx: number, sy: number, _canvas?: HTMLCanvasElement): { x: number; y: number } {
    const c = viewport.canvas;
    const SW = viewport.SW;
    const ze = this.ze;
    const dx = ((sx - c.x) * SW) / c.w;
    const dy = ((sy - c.y) * 720) / c.h;
    return { x: this.cx + (dx - SW / 2) / ze, y: this.cy + (dy - 360) / ze };
  }

  /** Visible world rect in design px. */
  view(): { x: number; y: number; w: number; h: number } {
    const ze = this.ze;
    const w = viewport.SW / ze;
    const h = 720 / ze;
    return { x: this.cx - w / 2, y: this.cy - h / 2, w, h };
  }
}
