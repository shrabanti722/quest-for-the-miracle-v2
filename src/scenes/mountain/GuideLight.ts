/**
 * The warm light that guides the traveller from the summit along the ridge to the cliff
 * (owner, 4 October 2026: "The light will guide the character to the next scene. The light's pace
 * will be matched with the character's walking speed. It doesn't need to merge with the character.").
 * Used by MountainScene (the ridge) and SkyScene (the last steps to the cliff edge), so it moves the
 * same way in both.
 *
 *   const g = new GuideLight(scene, Q);
 *   g.x / g.y           where it is now (world px); g.k.v intensity, g.k.aura its warm aura
 *   g.startLead(px)     from here on it leads (its lead point starts where it is, never behind the traveller)
 *   g.lead(dt, ctx)     every frame while leading: keeps ~150 px ahead (120–180) at the traveller's pace
 *   g.render(dt, t)     every frame: places the light, its aura and the faint trail
 *
 * Pace matching (`lead`): the light's speed follows the traveller's own forward speed (their actual
 * velocity, not the input), nudged by the gap so it settles ~150 px ahead: walking, it moves exactly
 * as fast as they do (a little slower if the gap opens past ~150, a little faster if they close in
 * under ~120; never more than 1.3 × walking speed, so it never races off); stopping, it eases to a
 * halt a few px later and waits, breathing softly, and after a moment beckons (a small "this way"
 * drift forward and back, and a slow brightening); walking back, it waits. It never moves backward.
 * It stops at `ctx.maxX` (the cliff edge). Reduced motion: no bob, no beckon drift; it simply glides
 * at the walking pace.
 */
import Phaser from 'phaser';
import { settings } from '../../core/Settings';
import { WarmLight } from '../../core/WarmLight';

/** design px ahead of the traveller it settles at, and the band it keeps to while they walk */
export const LEAD_AHEAD = 150;
const LEAD_MIN = 120;
/** the traveller's top walking speed (core/Player maxSpeed) */
const WALK = 150;

export interface LeadCtx {
  /** the traveller's x and forward velocity (design px, px/s) */
  px: number;
  pvx: number;
  /** the light's height at world x (about chest height above the path) */
  yAt: (x: number) => number;
  /** it stops here (the cliff edge); Infinity on the ridge */
  maxX: number;
}

interface TrailMote {
  img: Phaser.GameObjects.Image;
  life: number;
  max: number;
  a: number;
}

export class GuideLight {
  readonly light: WarmLight;
  readonly aura: Phaser.GameObjects.Image;
  x: number;
  y: number;
  /** intensity (0 hides it) and the warm aura around it */
  k = { v: 0, aura: 0 };
  /** size multiplier (it shrinks a little as it rises far into the sky) */
  scale = 1;
  depth = 50.6;
  /** the lead point (it never moves backward), its speed (px/s), seconds waiting */
  readonly L = { x: 0, v: 0, wait: 0 };
  /** the beckon offset (display only) */
  private bk = 0;
  private trailAcc = 0;
  private trail: TrailMote[] = [];
  private Q: number;

  constructor(
    private scene: Phaser.Scene,
    Q: number,
    x: number,
    y: number,
    size = 78,
  ) {
    this.Q = Q;
    this.x = x;
    this.y = y;
    this.light = new WarmLight(scene, x, y, Q, { size, depth: this.depth, pulse: 0.22, intensity: 0 });
    this.aura = scene.add.image(x, y, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd9a0).setDepth(this.depth - 0.002).setAlpha(0);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  private get reduced(): boolean {
    return settings.data.reducedMotion;
  }

  /** Leading from where it is now (and at least `minAhead` ahead of the traveller at `px`). */
  startLead(px: number, minAhead = 0): void {
    this.L.x = Math.max(this.x, px + minAhead);
    this.L.v = 0;
    this.L.wait = 0;
    this.bk = 0;
  }

  /** Is it moving along now (not waiting)? */
  get moving(): boolean {
    return this.L.v > 6;
  }

  /**
   * One frame of leading at the traveller's pace (see the header). Sets x / y; returns true while
   * it moves.
   */
  lead(dt: number, c: LeadCtx, t: number): boolean {
    const L = this.L;
    const reduced = this.reduced;
    const gap = L.x - c.px;
    const fwd = Math.max(0, c.pvx);
    let want = 0;
    if (fwd > 8) {
      // their own pace, nudged toward ~150 px ahead
      want = fwd * Phaser.Math.Clamp(1 + (LEAD_AHEAD - gap) / 110, 0.5, 1.3);
    }
    // never let them walk into it
    if (gap < LEAD_MIN && fwd > 8) want = Math.max(want, fwd + (LEAD_MIN - gap) * 1.5);
    want = Math.min(want, WALK * 1.3);
    // smooth: it picks up their pace gently and settles a few px after they stop
    const rate = want > L.v ? 4.2 : 6.5;
    L.v += (want - L.v) * (1 - Math.exp(-dt * rate));
    if (L.v < 0.5 && want === 0) L.v = 0;
    if (L.x >= c.maxX) {
      L.x = c.maxX;
      L.v = 0;
    } else L.x = Math.min(c.maxX, L.x + L.v * dt);
    const moving = L.v > 6;
    L.wait = moving ? 0 : L.wait + dt;
    // waiting: a soft "this way" (a small drift forward and back) after a moment; none with reduced motion
    let bkWant = 0;
    if (!reduced && L.wait > 2.2 && L.x < c.maxX - 1) {
      const u = (L.wait - 2.2) % 3.4;
      bkWant = u < 1.7 ? Math.sin((u / 1.7) * Math.PI) * 12 : 0;
    }
    this.bk += (bkWant - this.bk) * Math.min(1, dt * 4);
    const bob = reduced ? 0 : Math.sin(t * 1.8) * (moving ? 2.5 : 4);
    this.x = L.x + this.bk;
    this.y = c.yAt(this.x) + bob;
    // waiting a while: it brightens a little, slowly breathing (the beckon); none with reduced motion
    const breathe = reduced || L.wait < 1.2 ? 0 : 0.12 * (0.5 - 0.5 * Math.cos((L.wait - 1.2) * 1.9));
    this.k.aura += (0.45 + breathe * 1.5 - this.k.aura) * Math.min(1, dt * 2);
    this.dropTrail(dt, moving ? 0.09 : 0.34);
    return moving;
  }

  /** A faint trail behind it (call while it moves on its own too). */
  dropTrail(dt: number, every: number): void {
    this.trailAcc += dt;
    if (this.trailAcc < every || this.k.v < 0.05) return;
    this.trailAcc = 0;
    const img = this.scene.add
      .image(this.x + Phaser.Math.FloatBetween(-4, 4), this.y + Phaser.Math.FloatBetween(-5, 5), 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffe6b8)
      .setDepth(this.depth - 0.05)
      .setScale((Phaser.Math.FloatBetween(0.16, 0.24) * this.scale) / this.Q)
      .setAlpha(0);
    this.trail.push({ img, life: 0, max: Phaser.Math.FloatBetween(1.4, 2.1), a: Phaser.Math.FloatBetween(0.26, 0.42) * Math.min(1, this.k.v) });
  }

  /** Place the light, its aura and the trail (every frame). */
  render(dt: number, t: number): void {
    const reduced = this.reduced;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const m = this.trail[i];
      m.life += dt;
      const u = m.life / m.max;
      m.img.y += 5 * dt;
      m.img.setAlpha(m.a * Math.min(1, u * 6) * (1 - u));
      if (u >= 1) {
        m.img.destroy();
        this.trail.splice(i, 1);
      }
    }
    const L = this.light;
    const k = Math.max(0, this.k.v);
    L.intensity = k;
    L.setPosition(this.x, this.y).setDepth(this.depth);
    // (WarmLight places its images on the scene's UPDATE, before this; keep them exactly here this frame)
    L.halo.setPosition(this.x, this.y);
    L.glow.setPosition(this.x, this.y);
    L.core.setPosition(this.x, this.y);
    const b = reduced ? 1 : 0.92 + 0.08 * Math.sin(t * 1.7);
    this.aura
      .setPosition(this.x, this.y)
      .setDepth(this.depth - 0.002)
      .setScale(((2.4 + 1.6 * this.k.aura) * this.scale * b) / this.Q)
      .setAlpha(Math.min(0.5, 0.36 * this.k.aura * Math.min(1, k)));
    if (this.scale !== 1) {
      L.halo.setScale(L.halo.scaleX * this.scale, L.halo.scaleY * this.scale);
      L.glow.setScale(L.glow.scaleX * this.scale, L.glow.scaleY * this.scale);
      L.core.setScale(L.core.scaleX * Math.max(0.6, this.scale), L.core.scaleY * Math.max(0.6, this.scale));
    }
  }

  destroy(): void {
    this.trail.forEach((m) => m.img.destroy());
    this.trail = [];
    this.light.destroy();
    if (this.aura.scene) this.aura.destroy();
  }
}
