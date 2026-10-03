/**
 * The badge-like constellation that shows above the ridge at the summit: a few cyan-white
 * stars joined by fine lines, held for a moment, then gone. Restrained on purpose (GDD §4):
 * it is a glimpse, not a sky. v2.1: the sky is starry, so it must stay distinct from the
 * painted stars: brighter, cyan-white, joined by fine glowing lines, then it fades.
 *
 * The shape is exported so other chapters (the Silent Sky, the finale) can echo it.
 */
import Phaser from 'phaser';

/** Star offsets in design px around the anchor; a small figure stepping forward. */
export const BADGE_STARS: [number, number][] = [
  [0, -40], // head
  [3, -22], // heart
  [20, -12], // hand
  [-1, 0], // hip
  [-14, 24], // back foot
  [16, 22], // front foot
  [-30, -30], // the light beside it (unjoined)
];
export const BADGE_LINES: [number, number][] = [
  [0, 1],
  [1, 2],
  [1, 3],
  [3, 4],
  [3, 5],
];

export class Constellation {
  private stars: { glow: Phaser.GameObjects.Image; core: Phaser.GameObjects.Image; a: number; tw: number }[] = [];
  private lines: Phaser.GameObjects.Graphics;
  private draw = 0;
  private alpha = 0;
  private running = false;

  constructor(
    private scene: Phaser.Scene,
    private Q: number,
    depth = 12,
  ) {
    for (let i = 0; i < BADGE_STARS.length; i++) {
      const glow = scene.add.image(0, 0, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0x8fefff).setAlpha(0).setDepth(depth);
      const core = scene.add.image(0, 0, 'common:star').setBlendMode(Phaser.BlendModes.ADD).setTint(0xf4feff).setAlpha(0).setDepth(depth + 0.01);
      this.stars.push({ glow, core, a: 0, tw: i * 1.7 });
    }
    this.lines = scene.add.graphics().setDepth(depth - 0.01).setBlendMode(Phaser.BlendModes.ADD);
  }

  get busy(): boolean {
    return this.running;
  }

  /** Show it once: stars appear one by one, lines join them, it holds, then fades (≈ 8 s). */
  show(reduced: boolean): Promise<void> {
    if (this.running) return Promise.resolve();
    this.running = true;
    const tw = this.scene.tweens;
    this.stars.forEach((s, i) => {
      s.a = 0;
      tw.add({ targets: s, a: 1, delay: reduced ? 0 : i * 170, duration: reduced ? 900 : 700, ease: 'Sine.easeOut' });
    });
    this.draw = reduced ? 1 : 0;
    this.alpha = 1;
    if (!reduced) tw.add({ targets: this, draw: 1, delay: 900, duration: 1600, ease: 'Sine.easeInOut' });
    return new Promise((resolve) => {
      tw.add({
        targets: this,
        alpha: 0,
        delay: reduced ? 4200 : 5600,
        duration: reduced ? 1500 : 2600,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          this.running = false;
          resolve();
        },
      });
    });
  }

  /** Place around a world-space anchor (call every frame). `s` scales with the camera dolly. */
  update(t: number, ax: number, ay: number, s: number): void {
    const k = 1.3 * s;
    const pos = BADGE_STARS.map(([x, y]) => [ax + x * k, ay + y * k] as [number, number]);
    this.stars.forEach((st, i) => {
      const twinkle = 0.85 + 0.15 * Math.sin(t * 2.3 + st.tw);
      const a = st.a * this.alpha * twinkle;
      const big = i === 0 || i === 1 ? 1.15 : i === 6 ? 0.8 : 1;
      st.glow.setPosition(pos[i][0], pos[i][1]).setScale((0.56 * big * s) / this.Q).setAlpha(a * 0.5);
      st.core.setPosition(pos[i][0], pos[i][1]).setScale((0.27 * big * s) / this.Q).setAlpha(a);
    });
    const g = this.lines;
    g.clear();
    if (this.alpha <= 0 || this.draw <= 0) return;
    const n = BADGE_LINES.length;
    BADGE_LINES.forEach(([a, b], i) => {
      const u = Phaser.Math.Clamp(this.draw * n - i, 0, 1);
      if (u <= 0) return;
      const [x0, y0] = pos[a];
      const [x1, y1] = pos[b];
      const xe = x0 + (x1 - x0) * u;
      const ye = y0 + (y1 - y0) * u;
      g.lineStyle(3.2, 0x7fe6ff, 0.13 * this.alpha);
      g.lineBetween(x0, y0, xe, ye);
      g.lineStyle(1.1, 0xd6f9ff, 0.7 * this.alpha);
      g.lineBetween(x0, y0, xe, ye);
    });
  }
}
