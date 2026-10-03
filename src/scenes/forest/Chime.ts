/**
 * The bamboo wind chime of the Forest of Whispers (board-01): a cord from the giant
 * tree's low branch, the chime (forest/chime.svg: wooden top, five bamboo tubes,
 * striker, paper slip) and, once the chime has been heard, a long pale ribbon that
 * streams east toward the exit (the muted / visual direction cue; it stays).
 *
 *   swing        0..1 extra sway (decays; tween it up so the chime begins to sway slowly)
 *   glowTo(a, ms) / setGlow(a)  its soft glow
 *   stir(k)      a small nudge (stillness building)
 *   ribbon(on, instant)  show / hide the streaming ribbon
 *   tipX/tipY    world position of the paper slip's lower end (for rings)
 */
import Phaser from 'phaser';
import { SPRITE_OVERSAMPLE } from '../../core/Player';
import { settings } from '../../core/Settings';
import { loadSprite } from '../../core/SvgLayerLoader';
import { assetBase } from '../../data/worlds';

const CORD = 108; // design px from the branch to the chime top
const CHIME_H = 92; // displayed height of the chime sprite (design px)
const SEGS = 22;

export class Chime {
  readonly root: Phaser.GameObjects.Container;
  swing = 0;
  private img: Phaser.GameObjects.Image | null = null;
  private cord: Phaser.GameObjects.Rectangle;
  private glow: Phaser.GameObjects.Image;
  private ribbonG: Phaser.GameObjects.Graphics;
  private ribbonK = 0;
  private t = Math.random() * 10;
  private stirK = 0;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number,
    readonly y: number,
    private Q: number,
    depth = 47,
  ) {
    this.root = scene.add.container(x, y).setDepth(depth);
    this.cord = scene.add.rectangle(0, 0, 1.1, CORD, 0xe8d6b0).setOrigin(0.5, 0).setAlpha(0.9);
    this.glow = scene.add
      .image(0, CORD + CHIME_H * 0.4, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xfff1c8)
      .setAlpha(0.18)
      .setScale(150 / 64 / Q);
    this.root.add([this.glow, this.cord]);
    this.ribbonG = scene.add.graphics().setDepth(depth - 0.01);
    void this.load();
  }

  private async load(): Promise<void> {
    const key = 'world:forest:chime';
    await loadSprite(this.scene.textures, key, `${assetBase()}forest/chime.svg`, 64, 160, this.Q * SPRITE_OVERSAMPLE, (ctx) => {
      // placeholder: five tubes and a slip
      ctx.fillStyle = '#7a5432';
      ctx.fillRect(14, 18, 36, 10);
      ctx.fillStyle = '#c8a058';
      [18, 25, 32, 39, 46].forEach((x, i) => ctx.fillRect(x - 2, 30, 4, 40 + (i % 3) * 8));
      ctx.fillStyle = '#fbf5e8';
      ctx.fillRect(27, 104, 10, 52);
    });
    if (!this.root.scene) return;
    // the sprite's own cord (top 22 units) overlaps ours; anchor its top at the cord end
    const s = CHIME_H / (160 * this.Q * SPRITE_OVERSAMPLE);
    this.img = this.scene.add.image(0, CORD - 22 * (CHIME_H / 160), key).setOrigin(0.5, 0).setScale(s);
    this.root.add(this.img);
  }

  /** World position of the slip's lower end. */
  get tip(): { x: number; y: number } {
    const L = CORD + CHIME_H * 0.85;
    return { x: this.x - Math.sin(this.root.rotation) * L, y: this.y + Math.cos(this.root.rotation) * L };
  }

  /** Centre of the tubes at rest (no sway). */
  get rest(): { x: number; y: number } {
    return { x: this.x, y: this.y + CORD + CHIME_H * 0.35 };
  }

  /** Centre of the tubes (rings, fireflies). */
  get centre(): { x: number; y: number } {
    const L = CORD + CHIME_H * 0.35;
    return { x: this.x - Math.sin(this.root.rotation) * L, y: this.y + Math.cos(this.root.rotation) * L };
  }

  stir(k: number): void {
    this.stirK = Math.max(this.stirK, k);
  }

  setGlow(a: number): void {
    this.scene.tweens.killTweensOf(this.glow);
    this.glow.setAlpha(a);
  }

  /** Ease the chime's soft glow to `a` over `ms`. */
  glowTo(a: number, ms: number): void {
    this.scene.tweens.killTweensOf(this.glow);
    this.scene.tweens.add({ targets: this.glow, alpha: a, duration: ms, ease: 'Sine.easeInOut' });
  }

  ribbon(on: boolean, instant = false): void {
    if (instant) this.ribbonK = on ? 1 : 0;
    else this.scene.tweens.add({ targets: this, ribbonK: on ? 1 : 0, duration: 2600, ease: 'Sine.easeOut' });
  }

  update(dt: number): void {
    const reduced = settings.data.reducedMotion;
    this.t += dt;
    this.swing = Math.max(0, this.swing - dt * 0.22);
    this.stirK = Math.max(0, this.stirK - dt * 0.5);
    const amp = reduced ? 0.01 + this.swing * 0.04 : 0.018 + this.swing * 0.12 + this.stirK * 0.05;
    this.root.rotation = Math.sin(this.t * (1.1 + this.swing * 3.5)) * amp;
    this.drawRibbon(reduced);
  }

  /** A long pale ribbon tied under the chime, streaming east in the breeze. */
  private drawRibbon(reduced: boolean): void {
    const g = this.ribbonG;
    g.clear();
    const k = this.ribbonK;
    if (k <= 0.001) return;
    const tip = this.tip;
    const len = 175 * k;
    const top: { x: number; y: number }[] = [];
    const bot: { x: number; y: number }[] = [];
    for (let i = 0; i <= SEGS; i++) {
      const u = i / SEGS;
      const wave = reduced ? Math.sin(u * 5) * 4 * u : Math.sin(u * 6.5 - this.t * 3.2) * (3 + 12 * u) + Math.sin(u * 13 - this.t * 5) * 2 * u;
      const x = tip.x + u * len;
      const y = tip.y - 4 - u * 8 + wave;
      const w = 7 * (1 - u * 0.6);
      top.push({ x, y: y - w / 2 });
      bot.push({ x, y: y + w / 2 });
    }
    g.fillStyle(0xfdf6e6, 0.85 * Math.min(1, k * 1.4));
    g.beginPath();
    g.moveTo(top[0].x, top[0].y);
    for (const p of top) g.lineTo(p.x, p.y);
    for (let i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i].x, bot[i].y);
    g.closePath();
    g.fillPath();
    // a faint warm glow along it, so it reads against the leaves
    g.lineStyle(6, 0xfff1c8, 0.12 * k);
    g.beginPath();
    g.moveTo(top[0].x, top[0].y + 2);
    for (const p of top) g.lineTo(p.x, p.y + 2);
    g.strokePath();
  }

  destroy(): void {
    this.root.destroy();
    this.ribbonG.destroy();
  }
}
