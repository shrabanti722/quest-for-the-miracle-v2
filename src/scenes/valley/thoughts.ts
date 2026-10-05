/**
 * Thought bubbles over the copies in the Valley of Thoughts (v2.5, owner 5 October: "the thoughts
 * look like ghosts; add thought bubbles to make it clear they are thoughts").
 *
 * Every moving copy carries the classic cartoon thought cloud above and a little to one side of its
 * head, joined to it by three small trailing circles. Inside, a tiny wordless icon for its impulse:
 *
 *   hurried    an arrow pointing ahead to a small star ("it's just ahead")
 *   returning  a curved back-arrow ("something was missed")
 *   uncertain  a forked path, the branch it is taking brighter; a "?" while it stops and looks about
 *
 * Life of a bubble: a beat after a copy peels out of the traveller the circles appear one by one
 * from the head upward and the cloud pops in with a soft bounce ("a thought arises"); it bobs gently
 * and fades with its copy in the fog. When the copies halt and face the light the bubbles shrink
 * and fade (the thoughts quiet); drifting on afterwards they carry only small, faint ones. The quiet
 * figure carries at most an empty, very faint cloud while it walks to its rock, which dissolves as
 * it sits. Reduced motion: no bounce or bob, the bubbles simply fade in and out.
 *
 * Textures are drawn once on canvases (R px per design unit) and shared; each bubble is five images
 * inside the copy's container (so it follows it, scales with depth and sits under the same fog).
 */
import Phaser from 'phaser';

export type ThoughtIcon = 'ahead' | 'back' | 'fork' | 'ask' | 'none';

/** px per design unit in the bubble textures (the root is scaled by depth and the camera zooms in) */
const OVER = 3;
const tbKey = (n: string) => `valley:tb:${n}`;

/** the cloud: a ring of overlapping lobes (design units, centred on the cloud) */
const LOBES: [number, number, number][] = [
  [-10.5, 1.5, 6.6],
  [-6, -4.2, 7.2],
  [2.5, -5.6, 7.4],
  [10, -1.8, 6.6],
  [9, 4.4, 5.6],
  [1, 5.6, 6],
  [-7.5, 5, 5.4],
  [0, 0, 8.5],
];
const CLOUD_W = 40;
const CLOUD_H = 30;
/** the trailing circles' texture radius (design units) */
const DOT_R = 4;

function canvasFor(w: number, h: number, R: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * R);
  c.height = Math.ceil(h * R);
  const ctx = c.getContext('2d');
  return ctx ? [c, ctx] : null;
}

/**
 * A soft cloud-like shape (union of circles) with a deeper blue halo under a light ivory outline
 * and a translucent pale ivory-blue fill: it reads on the luminous mist and on the green meadow.
 */
function drawPuffs(ctx: CanvasRenderingContext2D, lobes: [number, number, number][], ox: number, oy: number, R: number, line = 1): void {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const union = (c: CanvasRenderingContext2D, grow: number, style: string) => {
    c.fillStyle = style;
    for (const [x, y, r] of lobes) {
      c.beginPath();
      c.arc((ox + x) * R, (oy + y) * R, Math.max(0.1, r + grow) * R, 0, Math.PI * 2);
      c.fill();
    }
  };
  const layer = (outer: number, inner: number | null, style: string, alpha: number) => {
    const made = canvasFor(W / R, H / R, R);
    if (!made) return;
    const [c, x] = made;
    union(x, outer, style);
    if (inner !== null) {
      x.globalCompositeOperation = 'destination-out';
      union(x, inner, '#000');
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(c, 0, 0);
    ctx.globalAlpha = 1;
  };
  // a soft halo and edge in the copies' own sky-blue (DBL_TINT / TRAIL family), under the ivory line
  layer(2.6 * line, 1.2 * line, 'rgb(134,194,255)', 0.3);
  layer(1.2 * line, 0.55 * line, 'rgb(120,180,248)', 0.55);
  // the translucent body
  layer(0, null, 'rgb(234,244,255)', 0.74);
  // a light inner sheen toward the top
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,255,255,0.32)');
  g.addColorStop(0.6, 'rgba(255,255,255,0)');
  const made = canvasFor(W / R, H / R, R);
  if (made) {
    const [c, x] = made;
    union(x, -1.2, '#fff');
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    ctx.drawImage(c, 0, 0);
  }
  // the ivory outline
  layer(0.55 * line, -0.15 * line, 'rgb(250,253,255)', 0.95);
}

/** stroke helper for the icons (the copies' glow blue, softened; round ends, a pale glow under it) */
function iconCanvas(R: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement | null {
  const made = canvasFor(22, 16, R);
  if (!made) return null;
  const [cv, c] = made;
  c.scale(R, R);
  c.translate(11, 8);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // pass 1: a pale halo; pass 2: the mark, in the copies' aura blue (0x5d8cf0) lifted toward their tint
  for (const pass of [0, 1]) {
    c.save();
    c.strokeStyle = pass ? 'rgb(102,158,232)' : 'rgba(222,242,255,0.9)';
    c.fillStyle = c.strokeStyle;
    c.lineWidth = pass ? 1.7 : 3.2;
    if (!pass) c.globalAlpha = 0.7;
    draw(c);
    c.restore();
  }
  return cv;
}

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.38;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
}

/** Draw the shared bubble textures once (cloud, trailing circle, the icons). */
export function makeThoughtTextures(scene: Phaser.Scene, Q: number): void {
  const tx = scene.textures;
  if (tx.exists(tbKey('cloud'))) return;
  const R = Q * OVER;
  const cloud = canvasFor(CLOUD_W, CLOUD_H, R);
  if (cloud) {
    drawPuffs(cloud[1], LOBES, CLOUD_W / 2, CLOUD_H / 2, R);
    tx.addCanvas(tbKey('cloud'), cloud[0]);
  }
  const dot = canvasFor(DOT_R * 2 + 6, DOT_R * 2 + 6, R);
  if (dot) {
    drawPuffs(dot[1], [[0, 0, DOT_R]], DOT_R + 3, DOT_R + 3, R, 1.25);
    tx.addCanvas(tbKey('dot'), dot[0]);
  }
  const icons: Record<Exclude<ThoughtIcon, 'none'>, (c: CanvasRenderingContext2D) => void> = {
    // an arrow pointing ahead (right) to a small star
    ahead: (c) => {
      c.beginPath();
      c.moveTo(-8.5, 1.2);
      c.lineTo(1.6, 1.2);
      c.moveTo(-1.6, -2.2);
      c.lineTo(1.9, 1.2);
      c.lineTo(-1.6, 4.6);
      c.stroke();
      star(c, 7.2, 0.4, 3.6);
    },
    // a curved back-arrow: up and over, and back down to the left (it faces right; flipped to face left)
    back: (c) => {
      c.beginPath();
      c.moveTo(6.5, 5);
      c.lineTo(6.5, 1);
      c.arc(1, 1, 5.5, 0, Math.PI, true);
      c.lineTo(-4.5, 3.4);
      c.stroke();
      c.beginPath();
      c.moveTo(-7.8, 0.6);
      c.lineTo(-4.5, 4.6);
      c.lineTo(-1.2, 0.6);
      c.stroke();
    },
    // a forked path: the stem and the right branch firm, the left one dotted (flipped for the other)
    fork: (c) => {
      c.beginPath();
      c.moveTo(-1, 6.2);
      c.lineTo(-1, 1.4);
      c.lineTo(6, -4.8);
      c.stroke();
      c.setLineDash([0.1, 2.4]);
      c.beginPath();
      c.moveTo(-1, 1.4);
      c.lineTo(-8, -4.8);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.arc(6, -4.8, 1.3, 0, Math.PI * 2);
      c.fill();
    },
    // a question mark
    ask: (c) => {
      c.beginPath();
      c.arc(0, -2.4, 3.4, Math.PI * 1.05, Math.PI * 0.42, false);
      c.quadraticCurveTo(0, 0.6, 0, 2.6);
      c.stroke();
      c.beginPath();
      c.arc(0, 5.6, 1.15, 0, Math.PI * 2);
      c.fill();
    },
  };
  for (const [name, draw] of Object.entries(icons)) {
    const cv = iconCanvas(R, draw);
    if (cv) tx.addCanvas(tbKey(name), cv);
  }
}

/** the three trailing circles, from the head up: offset (design units, side +1) and radius */
const DOTS: [number, number, number][] = [
  [6, -43.5, 1.5],
  [9.5, -49, 2.1],
  [13.5, -55.5, 2.9],
];
/** the cloud's centre above the feet (side +1) */
const CLOUD_AT = { x: 21, y: -70.5 };
/** seconds after a copy steps out before the first circle appears (a beat later) */
const BEAT = 0.5;

const back = (v: number, o = 1.9) => Phaser.Math.Easing.Back.Out(Phaser.Math.Clamp(v, 0, 1), o);

export interface ThoughtFrame {
  /** seconds since the copy stepped out */
  age: number;
  time: number;
  reduced: boolean;
  /** the copy's own opacity (fog, distance, fading in) */
  a: number;
  /** the body's vertical offset (walk bob, beckon lift, sitting on the rock) */
  bodyY: number;
  /** which way the icon points (the way it is going) */
  heading: number;
  icon: ThoughtIcon;
}

export class ThoughtBubble {
  readonly parts: Phaser.GameObjects.Image[];
  private cloud: Phaser.GameObjects.Image;
  private icon: Phaser.GameObjects.Image;
  private dots: Phaser.GameObjects.Image[];
  private R: number;
  /** which side of the head it floats on */
  side: number;
  private ph = Math.random() * 6;
  /** how present the thought is (1 full, 0 quieted) and its size; each eases toward its target */
  private presence = 1;
  private size = 1;
  presenceTo = 1;
  sizeTo = 1;
  /** an empty cloud (the quiet one) */
  empty = false;
  private shownIcon: ThoughtIcon = 'none';
  private iconPop = 1;
  private iconFlip = 1;
  /** the bubble's opacity last frame (the fog pocket over it) */
  shown = 0;

  constructor(scene: Phaser.Scene, Q: number, side: number) {
    this.R = Q * OVER;
    this.side = side;
    this.dots = DOTS.map(() => scene.add.image(0, 0, tbKey('dot')).setAlpha(0));
    this.cloud = scene.add.image(0, 0, tbKey('cloud')).setAlpha(0);
    this.icon = scene.add.image(0, 0, tbKey('ahead')).setAlpha(0);
    this.parts = [...this.dots, this.cloud, this.icon];
  }

  /** where the cloud's centre is relative to the copy's feet (design units, before depth scale) */
  get offset(): { x: number; y: number } {
    return { x: CLOUD_AT.x * this.side * this.size, y: CLOUD_AT.y - 6 * (1 - this.size) };
  }

  /** set the mind at once (a reload of the cleared valley) */
  snap(): void {
    this.presence = this.presenceTo;
    this.size = this.sizeTo;
  }

  update(dt: number, f: ThoughtFrame): void {
    const ease = (v: number, to: number, rate: number) => v + (to - v) * Math.min(1, dt * rate);
    // quieting is a little quicker than a thought settling back faintly
    this.presence = ease(this.presence, this.presenceTo, this.presenceTo < this.presence ? 1.5 : 1.0);
    this.size = ease(this.size, this.sizeTo, this.sizeTo < this.size ? 1.5 : 1.0);
    const t = f.age - BEAT;
    const A = f.a * this.presence;
    this.shown = 0;
    if (A < 0.004 || t <= 0) {
      for (const p of this.parts) p.setAlpha(0);
      return;
    }
    const s = this.side;
    const sz = this.size;
    const bob = f.reduced ? 0 : Math.sin(f.time * 1.7 + this.ph);
    // the head moves with the body's bob and lift (a little of it: the bubble floats)
    const hy = f.bodyY * 0.8;
    const unit = 1 / this.R;
    // the circles appear one by one from the head upward
    this.dots.forEach((d, i) => {
      const [dx, dy, r] = DOTS[i];
      const at = i * 0.13;
      const k = f.reduced ? 1 : back((t - at) / 0.24, 2.2);
      const al = f.reduced ? Phaser.Math.Clamp(t / 0.4, 0, 1) : Phaser.Math.Clamp((t - at) / 0.1, 0, 1);
      d.setPosition(dx * s * (0.6 + 0.4 * sz), dy + hy + bob * 0.45 * (i + 1) * 0.4 + (1 - sz) * 4)
        .setScale(((r / DOT_R) * Math.max(0.001, k) * (0.55 + 0.45 * sz)) * unit)
        .setAlpha(A * al);
    });
    // then the cloud, with a soft bounce
    const ct = t - 0.4;
    const ck = f.reduced ? 1 : back(ct / 0.42, 2.0);
    const ca = f.reduced ? Phaser.Math.Clamp(t / 0.4, 0, 1) : Phaser.Math.Clamp(ct / 0.14, 0, 1);
    const o = this.offset;
    // (it grows out from the side nearest the head)
    const grow = 1 - ck;
    this.cloud
      .setPosition(o.x - s * grow * 9, o.y + hy + bob * 1.3 + grow * 8)
      .setScale(Math.max(0.001, ck) * sz * unit)
      .setAlpha(A * ca * (this.empty ? 0.75 : 1));
    this.shown = A * ca * sz;
    // and the icon inside it (its own little pop; a pop again when it changes)
    if (f.icon !== this.shownIcon || (f.icon !== 'ask' && Math.sign(f.heading || 1) !== this.iconFlip)) {
      if (f.icon !== 'none') this.icon.setTexture(tbKey(f.icon));
      this.iconPop = this.shownIcon === 'none' || f.reduced ? 1 : 0;
      this.shownIcon = f.icon;
      this.iconFlip = Math.sign(f.heading || 1);
    }
    this.iconPop = Math.min(1, this.iconPop + dt / 0.3);
    const it = t - 0.62;
    const ik = f.reduced ? 1 : back(it / 0.3, 2.4) * back(this.iconPop, 2.6);
    const ia = this.empty || f.icon === 'none' ? 0 : f.reduced ? ca : Phaser.Math.Clamp(it / 0.12, 0, 1) * Math.min(1, 0.3 + this.iconPop);
    // the icon goes a beat before the cloud as the thought quiets
    const iq = Phaser.Math.Clamp((this.presence - 0.15) / 0.5, 0, 1);
    this.icon
      .setPosition(this.cloud.x + s * 0.6 * sz, this.cloud.y + 0.4 * sz)
      .setFlipX(this.iconFlip < 0)
      .setScale(Math.max(0.001, ik) * sz * unit)
      .setAlpha(A * ia * iq);
  }

  hide(): void {
    for (const p of this.parts) p.setAlpha(0);
    this.shown = 0;
  }
}
