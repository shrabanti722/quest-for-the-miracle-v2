/**
 * The recurring warm light (the missing star): a small ivory core (#fff1cf), an
 * inner glow and a soft halo, additive, breathing slowly. The same object is used
 * in every world (well, stream, fireflies, lake, beside the shadow, inside the
 * traveller). Create it with `WorldScene.warmLight(x, y, opts)`.
 *
 *   light.intensity = 0..1   (tween it for reveals; 0 hides it)
 *   light.setPosition(x, y)
 *   light.destroy()
 *
 * Reduced motion: no breathing (steady light); everything else is unchanged.
 */
import Phaser from 'phaser';
import { settings } from './Settings';

export interface WarmLightOpts {
  /** overall size in design px (the halo diameter; default 90) */
  size?: number;
  depth?: number;
  /** breathing amplitude 0..1 (default 0.25; 0 = steady) */
  pulse?: number;
  /** start intensity (default 1) */
  intensity?: number;
  /** breathing period in seconds (default 4.6) */
  period?: number;
}

export const WARM_CORE = 0xfff1cf;
const WARM_GLOW = 0xffe2ad;
const WARM_HALO = 0xffcf8f;

export class WarmLight {
  intensity: number;
  x: number;
  y: number;
  readonly halo: Phaser.GameObjects.Image;
  readonly glow: Phaser.GameObjects.Image;
  readonly core: Phaser.GameObjects.Image;
  private scene: Phaser.Scene;
  private size: number;
  private pulse: number;
  private period: number;
  private t = Math.random() * 10;
  private Q: number;
  private onUpdate = (_t: number, dms: number) => this.update(dms / 1000);

  constructor(scene: Phaser.Scene, x: number, y: number, Q: number, opts: WarmLightOpts = {}) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.Q = Q;
    this.size = opts.size ?? 90;
    this.pulse = opts.pulse ?? 0.25;
    this.period = opts.period ?? 4.6;
    this.intensity = opts.intensity ?? 1;
    const depth = opts.depth ?? 60;
    // 'common:orb' is a 64-design-px soft radial (white core); scale = size / 64
    const mk = (tint: number, d: number) =>
      scene.add.image(x, y, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setDepth(depth + d).setAlpha(0);
    this.halo = mk(WARM_HALO, 0);
    this.glow = mk(WARM_GLOW, 0.001);
    this.core = mk(WARM_CORE, 0.002);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    this.update(0);
  }

  setPosition(x: number, y: number): this {
    this.x = x;
    this.y = y;
    return this;
  }

  setDepth(depth: number): this {
    this.halo.setDepth(depth);
    this.glow.setDepth(depth + 0.001);
    this.core.setDepth(depth + 0.002);
    return this;
  }

  private update(dt: number): void {
    if (!this.core.active) return;
    this.t += dt;
    const reduced = settings.data.reducedMotion;
    const b = reduced ? 0 : Math.sin((this.t / this.period) * Math.PI * 2) * this.pulse;
    const k = Math.max(0, this.intensity);
    const s = this.size / 64 / this.Q;
    this.halo.setPosition(this.x, this.y).setScale(s * (1 + b * 0.25)).setAlpha(Math.min(1, k * (0.32 + b * 0.12)));
    this.glow.setPosition(this.x, this.y).setScale(s * 0.42 * (1 + b * 0.15)).setAlpha(Math.min(1, k * (0.75 + b * 0.15)));
    this.core.setPosition(this.x, this.y).setScale(s * 0.13).setAlpha(Math.min(1, k));
  }

  destroy(): void {
    if (!this.core.scene) return;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate);
    this.halo.destroy();
    this.glow.destroy();
    this.core.destroy();
  }
}
