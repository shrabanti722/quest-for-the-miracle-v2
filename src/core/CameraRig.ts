/**
 * Camera: smooth lerp follow with look-ahead, vista zoom-out and finale zoom-in.
 *
 * The camera zoom is Q·z (Q = raster quality, z = framing zoom ≥ 1). Parallax
 * is applied manually from the "design window" left edge D (see Parallax), so
 * zooming about the camera centre never reveals layer edges.
 */
import Phaser from 'phaser';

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

  private clampX(x: number): number {
    const half = 640 / this.z;
    return Phaser.Math.Clamp(x, half, Math.max(half, this.worldW - half));
  }

  snapTo(x: number): void {
    this.cx = this.clampX(x);
    this.apply();
  }

  update(dt: number, px: number, py: number, vx: number, facing: number): void {
    const la = this.reducedMotion ? 0 : (Math.abs(vx) > 20 ? 110 : 40) * facing;
    this.lookAhead += (la - this.lookAhead) * (1 - Math.exp(-dt * 0.9));
    const zk = this.reducedMotion ? 1 : 1 - Math.exp(-dt * 0.45);
    this.z += (this.targetZ - this.z) * zk;
    this.focus += (this.targetFocus - this.focus) * (1 - Math.exp(-dt * 0.35));
    const tx = this.clampX(px + this.lookAhead * (1 - this.focus));
    this.cx += (tx - this.cx) * (1 - Math.exp(-dt * (this.reducedMotion ? 1.4 : 2.2)));
    this.cx = this.clampX(this.cx);
    const halfH = 360 / this.z;
    const ty = Phaser.Math.Linear(360, py - 70, Math.max(this.focus, this.followY));
    this.cy = Phaser.Math.Clamp(ty, halfH, 720 - halfH);
    this.apply();
  }

  private apply(): void {
    this.cam.setZoom(this.Q * this.z);
    this.cam.centerOn(this.cx, this.cy);
  }

  /** world design px → CSS px on the page */
  worldToScreen(wx: number, wy: number, canvas: HTMLCanvasElement): { x: number; y: number } {
    const r = canvas.getBoundingClientRect();
    const dx = 640 + (wx - this.cx) * this.z;
    const dy = 360 + (wy - this.cy) * this.z;
    return { x: r.left + (dx * r.width) / 1280, y: r.top + (dy * r.height) / 720 };
  }

  screenToWorld(sx: number, sy: number, canvas: HTMLCanvasElement): { x: number; y: number } {
    const r = canvas.getBoundingClientRect();
    const dx = ((sx - r.left) * 1280) / r.width;
    const dy = ((sy - r.top) * 720) / r.height;
    return { x: this.cx + (dx - 640) / this.z, y: this.cy + (dy - 360) / this.z };
  }

  /** Visible world rect in design px. */
  view(): { x: number; y: number; w: number; h: number } {
    const w = 1280 / this.z;
    const h = 720 / this.z;
    return { x: this.cx - w / 2, y: this.cy - h / 2, w, h };
  }
}
