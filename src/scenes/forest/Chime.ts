/**
 * The bamboo wind chime of the Forest of Whispers (board-01): a cord from the giant
 * tree's low branch, the chime (forest/chime.svg: wooden top, five bamboo tubes,
 * striker, paper slip) and, once the chime has been heard, a long pale ribbon that
 * streams east toward the exit (the muted / visual direction cue; it stays).
 *
 *   swing        0..1 extra sway (decays; tween it up so the chime begins to sway)
 *   ringing      while true the swing holds (no decay) and each turn of the swing strikes the
 *                tubes: `onStrike(n)` is called and the chime pulses with light. The pendulum is a
 *                gentle ~0.2 Hz sway at rest and ~0.6 Hz with a wider arc while ringing (its phase
 *                is integrated, so a change of speed never makes it jump or shiver)
 *   glowTo(a, ms) / setGlow(a)  its soft glow
 *   sphereTo(v, ms) / setSphere(v)  the golden sphere of light around it (the revelation's heart):
 *                a large soft warm-gold halo with an ivory core, golden glints on the tubes;
 *                0 none, 1 the peak; it breathes gently (static with reduced motion)
 *   sphereLevel  0..1 its current strength (the fireflies take a faint gold edge inside it)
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
/** the golden sphere: its halo's diameter (design px; the gaussian disc reads ~0.6 of it) and core */
const SPHERE_D = 560;
const CORE_D = 150;
const GOLD = 0xffb648;
const IVORY = 0xffe2a8;
/** the bamboo tubes in the sprite (64 x 160 units): x and length (tools/art/forest.py chime_sprite) */
const TUBES: [number, number][] = [
  [18.5, 44],
  [25, 56],
  [32, 64],
  [39, 52],
  [45.5, 40],
];

export class Chime {
  readonly root: Phaser.GameObjects.Container;
  swing = 0;
  private img: Phaser.GameObjects.Image | null = null;
  private cord: Phaser.GameObjects.Rectangle;
  private glow: Phaser.GameObjects.Image;
  private ribbonG: Phaser.GameObjects.Graphics;
  private ribbonK = 0;
  private t = Math.random() * 10;
  /** pendulum phase, integrated so a change of speed never makes the chime jump or shiver */
  private ph = Math.random() * 10;
  private stirK = 0;
  /** ringing: the swing holds and every turn strikes the tubes */
  ringing = false;
  /** called on each strike while ringing (n = 0, 1, …) */
  onStrike: ((n: number) => void) | null = null;
  private strikes = 0;
  private half = 0;
  /** 0..1 the light pulse of a strike (decays) */
  private pulse = 0;
  /** the golden sphere (0..1) */
  sphere = { v: 0 };
  private halo: Phaser.GameObjects.Image;
  private core: Phaser.GameObjects.Image;
  private glints: Phaser.GameObjects.Image[] = [];
  private sphereTw: Phaser.Tweens.Tween | null = null;
  /** the soft glow's level (a strike's pulse adds to it) */
  glowBase = 0.18;
  private glowTw: Phaser.Tweens.Tween | null = null;
  private sx: number;
  private sy: number;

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
    // the golden sphere of light: behind the chime (it backlights the tubes and gilds the old pine)
    const c = this.rest;
    this.sx = c.x;
    this.sy = c.y;
    this.halo = scene.add.image(c.x, c.y, 'engine:softdisc').setBlendMode(Phaser.BlendModes.ADD).setTint(GOLD).setDepth(depth - 0.1).setAlpha(0).setVisible(false);
    this.core = scene.add.image(c.x, c.y, 'engine:softdisc').setBlendMode(Phaser.BlendModes.ADD).setTint(IVORY).setDepth(depth - 0.09).setAlpha(0).setVisible(false);
    void this.load();
  }

  /** the golden sphere's strength (0..1) */
  get sphereLevel(): number {
    return this.sphere.v;
  }

  /** Ease the golden sphere to `v` (0..1) over `ms`. */
  sphereTo(v: number, ms: number, ease = 'Sine.easeInOut'): void {
    this.sphereTw?.stop();
    this.sphereTw = this.scene.tweens.add({ targets: this.sphere, v, duration: ms, ease });
  }

  setSphere(v: number): void {
    this.sphereTw?.stop();
    this.sphereTw = null;
    this.sphere.v = v;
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
    const top = CORD - 22 * (CHIME_H / 160);
    this.img = this.scene.add.image(0, top, key).setOrigin(0.5, 0).setScale(s);
    this.root.add(this.img);
    // golden glints on the bamboo tubes (they swing with the chime)
    const u = CHIME_H / 160;
    this.glints = TUBES.map(([tx, len], i) =>
      this.scene.add
        .image((tx - 32) * u + 0.6, top + (33 + len * (0.3 + 0.12 * (i % 3))) * u, 'common:star')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xffe6a0)
        .setScale((0.5 + 0.12 * (i % 2)) / this.Q)
        .setAlpha(0),
    );
    this.root.add(this.glints);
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
    this.glowTw?.stop();
    this.glowTw = null;
    this.glowBase = a;
  }

  /** Ease the chime's soft glow to `a` over `ms`. */
  glowTo(a: number, ms: number): void {
    this.glowTw?.stop();
    this.glowTw = this.scene.tweens.add({ targets: this, glowBase: a, duration: ms, ease: 'Sine.easeInOut' });
  }

  ribbon(on: boolean, instant = false): void {
    if (instant) this.ribbonK = on ? 1 : 0;
    else this.scene.tweens.add({ targets: this, ribbonK: on ? 1 : 0, duration: 2600, ease: 'Sine.easeOut' });
  }

  update(dt: number): void {
    const reduced = settings.data.reducedMotion;
    this.t += dt;
    if (!this.ringing) this.swing = Math.max(0, this.swing - dt * 0.2);
    this.stirK = Math.max(0, this.stirK - dt * 0.5);
    this.pulse = Math.max(0, this.pulse - dt * 1.8);
    const amp = reduced ? 0.01 + this.swing * 0.04 : 0.018 + this.swing * 0.15 + this.stirK * 0.04;
    // the pendulum: a gentle ~0.2 Hz sway at rest, ~0.6 Hz while ringing (integrated phase: smooth)
    this.ph += dt * (1.2 + this.swing * (reduced ? 0.8 : 2.6));
    this.root.rotation = Math.sin(this.ph) * amp;
    // each turn of the swing strikes the tubes
    const half = Math.floor((this.ph - Math.PI / 2) / Math.PI);
    if (half !== this.half) {
      this.half = half;
      if (this.ringing && this.swing > 0.35) {
        this.pulse = 1;
        this.onStrike?.(this.strikes++);
      }
    }
    this.glow.setAlpha(Math.min(1, this.glowBase + 0.32 * this.pulse));
    this.drawSphere(dt, reduced);
    this.drawRibbon(reduced);
  }

  /** The golden sphere: a soft warm-gold halo with an ivory core, breathing gently, and the glints. */
  private drawSphere(dt: number, reduced: boolean): void {
    const v = this.sphere.v;
    const on = v > 0.002;
    this.halo.setVisible(on);
    this.core.setVisible(on);
    if (!on) {
      for (const g of this.glints) g.setAlpha(0);
      return;
    }
    // it follows the tubes softly as they swing
    const c = this.centre;
    const k = Math.min(1, dt * 3);
    this.sx += (c.x - this.sx) * k;
    this.sy += (c.y - this.sy) * k;
    const b = reduced ? 0 : Math.sin(this.t * 1.15);
    const b2 = reduced ? 0 : Math.sin(this.t * 0.7 + 1.3);
    // it opens out as it swells (no edge ever shows: a gaussian disc)
    const grow = reduced ? 1 : 0.72 + 0.28 * Math.min(1, v * 1.4);
    const p = this.pulse * this.pulse;
    const hs = ((SPHERE_D * grow * (1 + 0.035 * b + (reduced ? 0 : 0.05 * p))) / 128 / this.Q);
    this.halo.setPosition(this.sx, this.sy + 6).setScale(hs, hs * 0.96).setAlpha(0.44 * v * (1 + 0.06 * b2 + 0.22 * p));
    const cs = ((CORE_D * (0.8 + 0.2 * v) * (1 + 0.05 * b2 + (reduced ? 0 : 0.12 * p))) / 128 / this.Q);
    this.core.setPosition(this.sx, this.sy).setScale(cs).setAlpha(0.4 * v * (1 + 0.05 * b + 0.35 * p));
    this.glints.forEach((g, i) => {
      const tw = reduced ? 0.8 : 0.45 + 0.55 * Math.max(0, Math.sin(this.t * (2.1 + i * 0.37) + i * 1.9));
      g.setAlpha(Math.min(1, v * 1.15) * tw);
    });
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
    this.halo.destroy();
    this.core.destroy();
  }
}
