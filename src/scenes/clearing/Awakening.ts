/**
 * The light of awakening: the clearing's Recognize → Meaning beats (v2.1, owner: "add some
 * light effect to demonstrate the enlightening").
 *
 *   converge  small ivory motes from all around the clearing (and a few cyan ones from the
 *             tree's veins) drift inward to the seated traveller's chest (as v1's finale did)
 *   bloom     the warm point swells into a radiant glow: a large soft halo, slow god-rays
 *             (additive, warm ivory → gold, two sets turning gently in opposite directions),
 *             three expanding light rings, gold light flowing up the trunk into the crown, the
 *             crown and the pool lighting, the sky's stars twinkling up and a brief warm wash
 *             over the whole scene (peak alpha 0.3)
 *   settle    over ~3 s into a lasting gentle glow around the traveller and the tree
 *
 * Grounded: every glow sits behind the traveller (only the small warm core is in front, see
 * ClearingScene), the world stays intact, nothing flies off. Reduced motion: no motes, no rings,
 * no rotation: a short dissolve to the bright moment, then to the settled glow.
 *
 * Everything is driven by a few tweened levels (`L`), so Skip, restore and Stay can jump to or
 * ease into any state. The scene calls update() every frame with the chest point and the view.
 */
import Phaser from 'phaser';

export interface Levels {
  /** the halo around the traveller */
  halo: number;
  /** the god-rays */
  rays: number;
  /** the warm wash over the whole scene (1 = alpha 0.3) */
  flash: number;
  /** the crown's light */
  crown: number;
  /** the tree's veins: 0 = cyan … 1 = warm gold (read by the scene) */
  gold: number;
  /** the pool's and the sky's stars (read by the scene) */
  stars: number;
}

export const PEAK: Levels = { halo: 1, rays: 1, flash: 1, crown: 1, gold: 1, stars: 1 };
/** the lasting glow under the Meaning line and the invitation */
export const SETTLED: Levels = { halo: 0.5, rays: 0.32, flash: 0, crown: 0.5, gold: 0.8, stars: 0.4 };
/** after the ending (Stay, back from meditation, reload): a little softer, still warm */
export const AFTER: Levels = { halo: 0.4, rays: 0.24, flash: 0, crown: 0.4, gold: 0.7, stars: 0.3 };
const DARK: Levels = { halo: 0, rays: 0, flash: 0, crown: 0, gold: 0, stars: 0 };

export interface AwakeningPlace {
  tree: { x: number; y: number };
  /** the veins sprite's box (world px) */
  veins: { x: number; y: number; w: number; h: number };
  pool: { x: number; y: number; rx: number; ry: number };
  /** the visible part of the crown (world px) */
  crown: { x: number; y: number; rx: number; ry: number };
}

type Pt = { x: number; y: number };

interface Mote {
  img: Phaser.GameObjects.Image;
  a: Pt;
  c: Pt;
  /** null = the chest point (it follows the traveller) */
  b: Pt | null;
  delay: number;
  t: number;
  dur: number;
  size: number;
  alpha: number;
  kind: 'gather' | 'flow';
}

const IVORY = 0xfff1cf;
const GOLD = 0xffcf8f;
const CYAN = 0x9feeff;
const FLOW = 0xffd27a;

/** Shared textures: soft god-rays (warm ivory → gold) and a broad radial wash. */
function ensureTextures(textures: Phaser.Textures.TextureManager): void {
  if (!textures.exists('qm:rays')) {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    ctx.translate(S / 2, S / 2);
    ctx.globalCompositeOperation = 'lighter';
    // deterministic, uneven rays (a few long and bright, most shorter and fainter)
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const N = 22;
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.18;
      const len = (0.55 + 0.45 * rnd()) * (S / 2 - 2);
      const bright = 0.45 + 0.55 * rnd();
      const half = 0.03 + 0.05 * rnd();
      // three stacked wedges (wide + faint → narrow + bright) give a soft edge without a blur filter
      for (const [wk, ak] of [
        [1, 0.22],
        [0.55, 0.32],
        [0.22, 0.42],
      ] as const) {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
        g.addColorStop(0, 'rgba(255,248,228,0)');
        g.addColorStop(0.08, `rgba(255,246,222,${(bright * ak).toFixed(3)})`);
        g.addColorStop(0.4, `rgba(255,226,166,${(bright * ak * 0.7).toFixed(3)})`);
        g.addColorStop(0.75, `rgba(255,200,118,${(bright * ak * 0.28).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,190,100,0)');
        ctx.fillStyle = g;
        const h = half * wk;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang - h) * len, Math.sin(ang - h) * len);
        ctx.quadraticCurveTo(Math.cos(ang) * len * 1.02, Math.sin(ang) * len * 1.02, Math.cos(ang + h) * len, Math.sin(ang + h) * len);
        ctx.closePath();
        ctx.fill();
      }
    }
    textures.addCanvas('qm:rays', c);
  }
  if (!textures.exists('qm:awash')) {
    const S = 128;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    textures.addCanvas('qm:awash', c);
  }
}

export class Awakening {
  /** the levels (tween targets) */
  readonly L: Levels = { ...DARK };
  /** motes that reached the chest so far / spawned (the scene can let the warm point grow) */
  arrived = 0;
  spawned = 0;
  private scene: Phaser.Scene;
  private place: AwakeningPlace;
  private haloOuter: Phaser.GameObjects.Image;
  private haloInner: Phaser.GameObjects.Image;
  private raysA: Phaser.GameObjects.Image;
  private raysB: Phaser.GameObjects.Image;
  private crownGlow: Phaser.GameObjects.Image;
  private trunkGlow: Phaser.GameObjects.Image;
  private poolGlow: Phaser.GameObjects.Image;
  private wash: Phaser.GameObjects.Image;
  private motes: Mote[] = [];
  private rings: Phaser.GameObjects.Image[] = [];
  private chest: Pt = { x: 0, y: 0 };
  private t = 0;

  constructor(scene: Phaser.Scene, place: AwakeningPlace) {
    this.scene = scene;
    this.place = place;
    ensureTextures(scene.textures);
    const add = (key: string, depth: number, tint: number) =>
      scene.add.image(0, 0, key).setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setDepth(depth).setAlpha(0).setVisible(false);
    // behind the traveller (player root depth 50): the rays, then the halo
    this.raysA = add('qm:rays', 48.6, 0xffffff);
    this.raysB = add('qm:rays', 48.65, 0xfff4e0);
    this.haloOuter = add('common:orb', 48.8, GOLD);
    this.haloInner = add('common:orb', 48.9, 0xffe9bf);
    // the tree: gold light up the trunk and in the crown (over the painted tree, under the traveller)
    this.trunkGlow = add('common:orb', 40.6, FLOW);
    this.crownGlow = add('common:orb', 40.62, 0xffd690);
    // the pool's light (under its reflected stars, depth 41)
    this.poolGlow = add('common:orb', 40.95, 0xfff0d0);
    // the whole scene's brief warm wash (over the land and the sky; the HTML text stays above)
    this.wash = add('qm:awash', 112.5, 0xffdcaa);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  // ------------------------------------------------------------ states
  /** Jump to a state (Skip, restore): no tweens, no motes. */
  set(to: Levels): void {
    this.scene.tweens.killTweensOf(this.L);
    Object.assign(this.L, to);
    this.clearMotes();
  }

  /** Ease all levels to a state. */
  to(to: Levels, ms: number, ease = 'Sine.easeInOut'): void {
    this.scene.tweens.killTweensOf(this.L);
    this.scene.tweens.add({ targets: this.L, ...to, duration: Math.max(1, ms), ease });
  }

  // ------------------------------------------------------------ converge
  /**
   * Small lights drift inward to the chest from all around the view (ivory) and from the tree's
   * veins (cyan). Returns the ms until the last one arrives. Not used with reduced motion.
   */
  converge(view: { x: number; y: number; w: number; h: number }, ivory = 26, cyan = 7): number {
    const c = this.chest;
    let last = 0;
    const inset = 24;
    for (let i = 0; i < ivory; i++) {
      // spread around the traveller, inside the view: sky beside the canopy, meadow, pool
      const ang = (i / ivory) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.2, 0.2);
      const r = Phaser.Math.FloatBetween(0.75, 1.05);
      const a = {
        x: Phaser.Math.Clamp(c.x + Math.cos(ang) * view.w * 0.62 * r, view.x + inset, view.x + view.w - inset),
        y: Phaser.Math.Clamp(c.y + Math.sin(ang) * view.h * 0.55 * r, view.y + inset, view.y + view.h - inset),
      };
      const delay = Phaser.Math.FloatBetween(0, 0.9);
      const dur = Phaser.Math.FloatBetween(1.8, 2.5);
      last = Math.max(last, delay + dur);
      this.spawn('gather', a, null, IVORY, Phaser.Math.FloatBetween(18, 28), 0.95, delay, dur, 0.32);
    }
    const V = this.place.veins;
    for (let i = 0; i < cyan; i++) {
      const a = { x: V.x + V.w * Phaser.Math.FloatBetween(0.25, 0.75), y: V.y + V.h * Phaser.Math.FloatBetween(0.15, 0.9) };
      const delay = Phaser.Math.FloatBetween(0.2, 0.9);
      const dur = Phaser.Math.FloatBetween(1.6, 2.2);
      last = Math.max(last, delay + dur);
      this.spawn('gather', a, null, CYAN, Phaser.Math.FloatBetween(15, 22), 0.95, delay, dur, -0.25);
    }
    return last * 1000;
  }

  // ------------------------------------------------------------ bloom
  /** The bright moment. With reduced motion: a short dissolve (no rings, no motes, no rotation). */
  bloom(reduced: boolean): void {
    const tw = this.scene.tweens;
    tw.killTweensOf(this.L);
    if (reduced) {
      tw.add({ targets: this.L, ...PEAK, flash: 0.85, duration: 700, ease: 'Sine.easeInOut' });
      return;
    }
    tw.add({ targets: this.L, halo: 1, duration: 1100, ease: 'Sine.easeOut' });
    tw.add({ targets: this.L, rays: 1, duration: 1600, ease: 'Sine.easeOut' });
    tw.add({ targets: this.L, flash: 1, duration: 900, ease: 'Sine.easeOut' });
    tw.add({ targets: this.L, gold: 1, duration: 1400, ease: 'Sine.easeInOut' });
    tw.add({ targets: this.L, stars: 1, duration: 1800, delay: 300, ease: 'Sine.easeOut' });
    tw.add({ targets: this.L, crown: 1, duration: 1600, delay: 900, ease: 'Sine.easeInOut' });
    // three expanding rings of light
    [0, 550, 1100].forEach((d, i) => this.scene.time.delayedCall(d, () => this.ring(560 + i * 300, 2600 + i * 400, i ? 0.5 : 0.7)));
    // gold light flowing up the trunk into the crown
    const T = this.place.tree;
    const C = this.place.crown;
    for (let i = 0; i < 16; i++) {
      const a = { x: T.x + Phaser.Math.FloatBetween(-34, 34), y: T.y - Phaser.Math.FloatBetween(0, 40) };
      const c = { x: T.x + Phaser.Math.FloatBetween(-24, 24), y: this.place.veins.y + Phaser.Math.FloatBetween(10, 60) };
      const b = { x: C.x + Phaser.Math.FloatBetween(-C.rx, C.rx), y: C.y + Phaser.Math.FloatBetween(-C.ry, C.ry * 0.6) };
      this.spawn('flow', a, b, FLOW, Phaser.Math.FloatBetween(12, 18), 0.8, 0.25 + i * 0.1 + Phaser.Math.FloatBetween(0, 0.15), Phaser.Math.FloatBetween(1.7, 2.4), 0, c);
    }
  }

  private ring(size: number, ms: number, alpha: number): void {
    if (!this.scene.sys.isActive()) return;
    const img = this.scene.add.image(this.chest.x, this.chest.y, 'engine:ring').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe6b8).setDepth(48.7);
    this.rings.push(img);
    // the ring texture's bright edge sits at ~0.45 of its 256 px: display size = 2.2 × radius
    const k = { t: 0 };
    const apply = () => {
      const s = (0.08 + 0.92 * k.t) * size;
      img.setPosition(this.chest.x, this.chest.y).setDisplaySize(s, s * 0.92).setAlpha(alpha * (1 - k.t) * Math.min(1, k.t * 8));
    };
    apply();
    this.scene.tweens.add({
      targets: k,
      t: 1,
      duration: ms,
      ease: 'Sine.easeOut',
      onUpdate: apply,
      onComplete: () => {
        img.destroy();
        this.rings = this.rings.filter((r) => r !== img);
      },
    });
  }

  private spawn(kind: Mote['kind'], a: Pt, b: Pt | null, tint: number, size: number, alpha: number, delay: number, dur: number, swirl: number, ctrl?: Pt): void {
    const img = this.scene.add
      .image(a.x, a.y, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(tint)
      .setDepth(kind === 'flow' ? 40.7 : 52)
      .setAlpha(0);
    // a gentle swirl: the control point sits off the straight line (all turn the same way)
    let c = ctrl;
    if (!c) {
      const end = b ?? this.chest;
      const mx = (a.x + end.x) / 2;
      const my = (a.y + end.y) / 2;
      c = { x: mx - (end.y - a.y) * swirl, y: my + (end.x - a.x) * swirl };
    }
    this.motes.push({ img, a, b, c, delay, t: 0, dur, size, alpha, kind });
    this.spawned++;
  }

  private clearMotes(): void {
    this.motes.forEach((m) => m.img.destroy());
    this.motes = [];
    this.rings.forEach((r) => {
      this.scene.tweens.killTweensOf(r);
      r.destroy();
    });
    this.rings = [];
  }

  // ------------------------------------------------------------ frame
  /**
   * @param chest   the warm point within the traveller (world px)
   * @param view    the camera's view (world px)
   * @param breath  0..1, the slow breath the tree, the sky and the traveller share
   */
  update(dt: number, chest: Pt, view: { x: number; y: number; w: number; h: number }, reduced: boolean, breath: number): void {
    this.t += dt;
    this.chest = chest;
    const L = this.L;
    const b = 0.92 + 0.08 * breath;
    const show = (img: Phaser.GameObjects.Image, a: number) => img.setVisible(a > 0.003).setAlpha(Math.min(1, Math.max(0, a)));

    // the halo: a large soft gold glow and a brighter ivory heart (both behind the traveller)
    show(this.haloOuter.setPosition(chest.x, chest.y).setDisplaySize(660 * b, 620 * b), 0.36 * L.halo);
    show(this.haloInner.setPosition(chest.x, chest.y).setDisplaySize(230 * b, 220 * b), 0.4 * L.halo);
    // the god-rays: two uneven sets turning slowly in opposite directions (static with reduced motion)
    if (!reduced) {
      this.raysA.rotation += dt * 0.035;
      this.raysB.rotation -= dt * 0.022;
    }
    show(this.raysA.setPosition(chest.x, chest.y).setDisplaySize(1020 * (0.97 + 0.03 * breath), 1020 * (0.97 + 0.03 * breath)), 0.44 * L.rays);
    show(this.raysB.setPosition(chest.x, chest.y).setDisplaySize(760, 760), 0.32 * L.rays * (0.85 + 0.15 * breath));
    // the tree: the trunk and the crown take the light
    const T = this.place.tree;
    const V = this.place.veins;
    show(this.trunkGlow.setPosition(T.x, V.y + V.h * 0.55).setDisplaySize(V.w * 1.1, V.h * 1.5), 0.26 * L.crown * b);
    const C = this.place.crown;
    show(this.crownGlow.setPosition(C.x, C.y).setDisplaySize(C.rx * 2.8, C.ry * 3.4), 0.42 * L.crown * b);
    // the pool's surface brightens with its stars
    const P = this.place.pool;
    show(this.poolGlow.setPosition(P.x, P.y).setDisplaySize(P.rx * 2.1, P.ry * 3.2), 0.2 * L.stars * b);
    // the brief warm wash over everything (centred on the traveller, reaching every edge of the view)
    const ws = 2.3 * Math.max(view.w, view.h);
    show(this.wash.setPosition(chest.x, chest.y).setDisplaySize(ws, ws), 0.3 * L.flash);

    // motes
    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i];
      if (m.delay > 0) {
        m.delay -= dt;
        continue;
      }
      m.t += dt / m.dur;
      const u = Math.min(1, m.t);
      // gathering lights accelerate inward; the flowing ones ease along the trunk
      const e = m.kind === 'gather' ? u * u * (3 - 2 * u) * 0.35 + u * u * 0.65 : u * u * (3 - 2 * u);
      const end = m.b ?? chest;
      const q = 1 - e;
      const x = q * q * m.a.x + 2 * q * e * m.c.x + e * e * end.x;
      const y = q * q * m.a.y + 2 * q * e * m.c.y + e * e * end.y;
      const fadeIn = Math.min(1, u * 5);
      const fadeOut = u > 0.82 ? (1 - u) / 0.18 : 1;
      const tw = 0.8 + 0.2 * Math.sin(this.t * 7 + i);
      const s = m.size * (m.kind === 'gather' ? 1 - 0.45 * u : 1 + 0.4 * u);
      m.img.setPosition(x, y).setDisplaySize(s, s).setAlpha(m.alpha * fadeIn * fadeOut * tw);
      if (m.t >= 1) {
        if (m.kind === 'gather') this.arrived++;
        m.img.destroy();
        this.motes.splice(i, 1);
      }
    }
  }

  destroy(): void {
    this.clearMotes();
  }
}
