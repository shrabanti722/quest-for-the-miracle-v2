/**
 * The doubles of the Valley of Thoughts: figures shaped like the traveller but
 * plainly not the solid player. Translucent pale-blue bodies, dotted contours,
 * faint stardust inside, a restrained glow, and a pale blue trail. They are
 * never enemies, never destroyed, and they keep walking after the path opens.
 *
 *   hurried    moves ahead, pauses to beckon, hurries again (a quick, gentle particle stream)
 *   returning  walks back along the entry path; its trail bends back toward the stone
 *   uncertain  starts along a branch, stops, chooses another (short overlapping arcs)
 *   (v2.4: eight moving copies, several of each kind, each on its own loop; at every fork of the
 *    walk network two or three step out together and split onto different branches)
 *   quiet      sits beside the stone and does not beckon (steady light, clear ground). It is not
 *              there at first (v2.3): after the first loop it steps out of the traveller like the
 *              others (`walking` + `peel()` with a lead-in to its rock), walks there and sits
 *
 * The moving ones come out of the traveller (v1): a double starts `inside` (invisible),
 * and `peel()` lets it step out of the traveller's own body (fading in with a brief
 * shimmer) and stride off along a lead-in route before its looping script. Every script
 * is a loop on the walk network that ends at the stone. At the realization they `halt()`
 * and turn toward the light, then `release()` and drift on, fainter (`speedK`, `alpha`).
 */
import Phaser from 'phaser';
import { SPRITE_OVERSAMPLE, TRAVELLER_HEIGHT, travellerKey } from '../../core/Player';
import { depthScale, type NetPt } from './net';
import { makeThoughtTextures, ThoughtBubble, type ThoughtIcon } from './thoughts';

export type DoubleKind = 'hurried' | 'returning' | 'uncertain' | 'quiet';

export type Step =
  | { kind: 'walk'; pts: NetPt[]; speed: number }
  | { kind: 'pause'; t: number; act?: 'beckon' | 'lookBack' | 'around' | 'face'; face?: number };

const FRAMES = ['idle', 'walk-1', 'walk-2', 'walk-3', 'walk-4', 'sit'] as const;
export const dblKey = (f: string) => `valley:dbl:${f}`;
/** pale blue of the doubles' light (cyan family, restrained) */
export const DBL_TINT = 0xa9d6ff;
const TRAIL = 0x86c2ff;
/** a soft, normal-blend blue aura behind each double: keeps the pale figure readable on the
 *  bright daylight ground and the luminous mist (an additive glow alone washes out to white there) */
const AURA = 0x5d8cf0;

/** Mulberry32: deterministic stardust so it stays in place across the walk frames. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Build the double textures from the traveller frames: a translucent pale-blue
 * body (a little detail kept from the frame's light and dark), a dotted ivory-blue
 * contour and a few motes of stardust. Falls back to a tinted silhouette when the
 * pixels cannot be read.
 */
export function makeDoubleTextures(scene: Phaser.Scene, Q: number): void {
  const tx = scene.textures;
  for (const f of FRAMES) {
    const key = dblKey(f);
    if (tx.exists(key)) continue;
    const src = tx.get(travellerKey(f)).getSourceImage() as HTMLCanvasElement | HTMLImageElement;
    const w = src.width;
    const h = src.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || !w || !h) continue;
    ctx.drawImage(src, 0, 0);
    let img: ImageData;
    try {
      img = ctx.getImageData(0, 0, w, h);
    } catch {
      // unreadable pixels: a plain tinted silhouette
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = 'rgba(190,225,255,0.45)';
      ctx.fillRect(0, 0, w, h);
      tx.addCanvas(key, canvas);
      continue;
    }
    const d = img.data;
    const A = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) A[i] = d[i * 4 + 3] / 255;
    const out = ctx.createImageData(w, h);
    const o = out.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const a = A[i];
        if (a <= 0.01) continue;
        const L = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255;
        const v = y / h; // lighter toward the head
        o[i * 4] = 112 + 96 * L;
        o[i * 4 + 1] = 176 + 64 * L;
        o[i * 4 + 2] = 255;
        o[i * 4 + 3] = 255 * a * (0.68 + 0.22 * L + 0.1 * (1 - v));
      }
    }
    ctx.clearRect(0, 0, w, h);
    ctx.putImageData(out, 0, 0);
    // dotted contour
    const s = (Q * SPRITE_OVERSAMPLE) / 1.5; // px per traveller unit (frames are 64 x 96 units)
    const gap = 2.7 * s;
    const dots: number[] = [];
    const isIn = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && A[y * w + x] > 0.5;
    const grid = new Map<number, number[]>();
    const cell = Math.max(1, Math.ceil(gap));
    const near = (x: number, y: number) => {
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++) {
          const list = grid.get((cy + j) * 10000 + cx + k);
          if (!list) continue;
          for (let n = 0; n < list.length; n += 2) if (Math.hypot(list[n] - x, list[n + 1] - y) < gap) return true;
        }
      return false;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!isIn(x, y)) continue;
        if (isIn(x - 1, y) && isIn(x + 1, y) && isIn(x, y - 1) && isIn(x, y + 1)) continue;
        if (near(x, y)) continue;
        dots.push(x, y);
        const key2 = Math.floor(y / cell) * 10000 + Math.floor(x / cell);
        const list = grid.get(key2) ?? [];
        list.push(x, y);
        grid.set(key2, list);
      }
    }
    // (a deeper blue halo under the ivory dots: the outline reads on the bright daylight meadow)
    const r = Math.max(0.85, 0.95 * s);
    ctx.fillStyle = 'rgba(64,128,250,0.55)';
    for (let n = 0; n < dots.length; n += 2) {
      ctx.beginPath();
      ctx.arc(dots[n] + 0.5, dots[n + 1] + 0.5, r * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(242,251,255,1)';
    ctx.shadowColor = 'rgba(60,130,255,1)';
    ctx.shadowBlur = 3.2 * s;
    for (let n = 0; n < dots.length; n += 2) {
      ctx.beginPath();
      ctx.arc(dots[n] + 0.5, dots[n + 1] + 0.5, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // stardust inside (same places on every frame)
    const rand = rng(7331);
    for (let n = 0; n < 60; n++) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const big = rand();
      const al = 0.45 + rand() * 0.5;
      if (A[y * w + x] < 0.9) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, (1.2 + big * 1.6) * s);
      g.addColorStop(0, `rgba(245,252,255,${al})`);
      g.addColorStop(1, 'rgba(200,235,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, (1.2 + big * 1.6) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    tx.addCanvas(key, canvas);
  }
  makeThoughtTextures(scene, Q);
}

/** the copies' thought bubbles float on alternate sides of their heads */
let bubbleSide = 1;

interface Spark {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
}

interface TrailDot {
  x: number;
  y: number;
  t: number;
}

interface Arc {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  side: number;
  t: number;
  pts: NetPt[];
}

export interface DoubleEnv {
  player: { x: number; y: number };
  reduced: boolean;
  time: number;
  /** extra visibility multiplier (fog, distance) */
  vis: number;
  /** the hurried one may wait for a follower at its beckoning stops */
  followerNear: (d: Double) => boolean;
  onStep?: (d: Double) => void;
}

export class Double {
  readonly kind: DoubleKind;
  /** where it stands on its loop when it is let out without a peel (a reload, an early Sit) */
  readonly home: NetPt;
  x: number;
  y: number;
  facing = 1;
  /** extra opacity factor set by the scene (quiet one: grows with loops) */
  alpha = 1;
  /** visual lift (the quiet one sits on the rock) */
  lift = 0;
  /** brightness of the glow (0..1) */
  glowLevel = 0.42;
  /** still inside the traveller (not peeled out yet): invisible and not walking */
  inside = false;
  /** 0..1 fade-in while peeling out of the traveller */
  born = 1;
  /** walking speed factor (drifting on, slower, after the realization) */
  speedK = 1;
  /** horizontal squash for a turn (the quiet one turning toward the traveller) */
  turnK = 1;
  /** stopped by the realization: stands and faces `haltX` */
  halted = false;
  /** the quiet one walking its lead-in to the rock (it sits once `walked`; v2.3) */
  walking = false;
  private haltX = 0;
  /** a brief brightening of the outline as it steps out of the traveller */
  private flash = 0;
  /** seconds since it stepped out (it pulls away from the traveller gradually, v1) */
  private peelT = 9;
  /** lead-in steps walked before the looping script (after a peel) */
  private lead: Step[] = [];
  private resumeAt = 0;
  readonly root: Phaser.GameObjects.Container;
  readonly body: Phaser.GameObjects.Image;
  /** the same figure drawn additively: makes the body read as light, not paint */
  readonly shine: Phaser.GameObjects.Image;
  readonly glow: Phaser.GameObjects.Image;
  readonly aura: Phaser.GameObjects.Image;
  private Q: number;
  private baseScale: number;
  private script: Step[];
  private si = 0;
  private wi = 0;
  private stepT = 0;
  private phase = 0;
  private lastStep = 0;
  private moving = false;
  private beckonT = 0;
  private tilt = 0;
  private sparks: Spark[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
  private sparkTimer = 0;
  private trail: TrailDot[] = [];
  private arcs: Arc[] = [];
  private arcStart: NetPt | null = null;
  /** the leg being walked now (uncertain one) */
  private leg: NetPt[] = [];
  private arcSide = 1;
  private lastTrail: NetPt;
  private twinkles: { img: Phaser.GameObjects.Image; ox: number; oy: number; ph: number }[] = [];
  /** its thought bubble (v2.5): what pulls it, in a tiny wordless icon */
  readonly thought: ThoughtBubble;
  /** the way it last walked (the bubble's arrow points along it) */
  private heading = 1;
  /** how present its thought is: full; quieted (halted before the light); faint (drifting on after) */
  private mind: 'full' | 'hushed' | 'faint' = 'full';

  constructor(scene: Phaser.Scene, kind: DoubleKind, start: NetPt, script: Step[], Q: number) {
    this.kind = kind;
    this.home = { ...start };
    this.x = start.x;
    this.y = start.y;
    this.lastTrail = { ...start };
    this.Q = Q;
    this.script = script;
    this.baseScale = TRAVELLER_HEIGHT / (96 * Q * SPRITE_OVERSAMPLE);
    this.aura = scene.add
      .image(0, -22, 'common:orb')
      .setTint(AURA)
      .setScale(0.95 / Q, 1.15 / Q)
      .setAlpha(0);
    this.glow = scene.add
      .image(0, -22, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(DBL_TINT)
      .setScale(1.15 / Q)
      .setAlpha(0);
    this.body = scene.add
      .image(0, 0, dblKey(kind === 'quiet' ? 'sit' : 'idle'))
      .setOrigin(0.5, 92 / 96)
      .setScale(this.baseScale)
      .setAlpha(0);
    this.shine = scene.add
      .image(0, 0, dblKey(kind === 'quiet' ? 'sit' : 'idle'))
      .setOrigin(0.5, 92 / 96)
      .setScale(this.baseScale)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    const parts: Phaser.GameObjects.GameObject[] = [this.aura, this.glow, this.body, this.shine];
    // a few twinkling motes of stardust around the figure
    for (let i = 0; i < (kind === 'quiet' ? 3 : 4); i++) {
      const img = scene.add
        .image(0, 0, 'common:star')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xe6f4ff)
        .setScale((0.32 + Math.random() * 0.25) / Q)
        .setAlpha(0);
      this.twinkles.push({ img, ox: (Math.random() - 0.5) * 30, oy: -6 - Math.random() * 40, ph: Math.random() * 6 });
      parts.push(img);
    }
    this.thought = new ThoughtBubble(scene, Q, (bubbleSide = -bubbleSide));
    if (kind === 'quiet') {
      // the still one is not thinking: at most an empty, very faint cloud while it walks to its rock
      this.thought.empty = true;
      this.thought.presenceTo = 0.42;
      this.thought.sizeTo = 0.82;
      this.thought.snap();
    }
    parts.push(...this.thought.parts);
    this.root = scene.add.container(this.x, this.y, parts);
    if (kind === 'hurried') {
      for (let i = 0; i < 26; i++) {
        this.pool.push(scene.add.image(0, 0, 'common:orb').setTint(TRAIL).setVisible(false));
      }
    }
  }

  get k(): number {
    return depthScale(this.y);
  }

  /** the step being played: the lead-in first, then the looping script */
  private get step(): Step | undefined {
    return this.lead[0] ?? this.script[this.si];
  }

  /** its looping script (the scene joins a fork's lead-in onto it) */
  get steps(): readonly Step[] {
    return this.script;
  }

  /** seconds since it stepped out */
  get age(): number {
    return this.peelT;
  }

  /** the lead-in has been walked (the quiet one has reached its rock) */
  get walked(): boolean {
    return this.lead.length === 0;
  }

  /** a brief brightening of the outline (the quiet one settling onto its rock) */
  shimmer(k = 0.7): void {
    this.flash = Math.max(this.flash, k);
  }

  get beckoning(): boolean {
    const s = this.step;
    return !this.inside && !this.halted && !!s && s.kind === 'pause' && s.act === 'beckon';
  }

  /**
   * Step out of the traveller at `from` (their feet, facing `facing`), walk the lead-in
   * steps, then the looping script from step `resumeAt`.
   */
  peel(from: NetPt, facing: number, lead: Step[], resumeAt = 0, reduced = false): void {
    this.inside = false;
    this.halted = false;
    this.x = from.x;
    this.y = from.y;
    this.facing = facing || 1;
    this.lastTrail = { ...from };
    this.lead = lead.slice();
    this.resumeAt = resumeAt % Math.max(1, this.script.length);
    this.si = this.resumeAt;
    this.wi = 0;
    this.stepT = 0;
    this.beckonT = 0;
    this.born = 0;
    this.peelT = 0;
    this.flash = reduced ? 0 : 1;
    this.heading = this.facing;
    // (a thought arises again on every peel; after the realization it stays faint)
    if (this.mind === 'hushed') this.setMind('full');
    if (this.kind === 'quiet') {
      // (an empty, faint cloud only while it walks to its rock: none when it is simply there)
      this.thought.presenceTo = this.walking ? 0.42 : 0;
      this.thought.sizeTo = 0.82;
      this.thought.snap();
    }
    this.trail = [];
    this.arcs = [];
    this.leg = [];
  }

  /** Back inside the traveller (a loop): invisible until the next peel. */
  absorb(): void {
    this.inside = true;
    this.born = 0;
    this.moving = false;
    this.lead = [];
    this.trail = [];
    this.arcs = [];
    this.leg = [];
    for (const s of this.sparks) {
      s.img.setVisible(false);
      this.pool.push(s.img);
    }
    this.sparks = [];
    this.thought.hide();
    this.root.setVisible(false);
  }

  /** Stop and turn toward world x (the light of the realization): its thought quiets. */
  halt(towardX: number): void {
    this.halted = true;
    this.haltX = towardX;
    this.moving = false;
    this.setMind('hushed');
  }

  /** Walk on after a halt: the thought remains, small and faint (it no longer pulls). */
  release(): void {
    this.halted = false;
    this.setMind('faint');
  }

  /** The cleared valley at once (a reload): small, faint thoughts. */
  calm(): void {
    this.setMind('faint');
    this.thought.snap();
  }

  private setMind(m: 'full' | 'hushed' | 'faint'): void {
    this.mind = m;
    if (this.kind === 'quiet') return;
    const b = this.thought;
    b.presenceTo = m === 'full' ? 1 : m === 'hushed' ? 0 : 0.92;
    b.sizeTo = m === 'full' ? 1 : m === 'hushed' ? 0.35 : 0.64;
  }

  /** the icon in its bubble now */
  private get thoughtIcon(): ThoughtIcon {
    if (this.kind === 'hurried') return 'ahead';
    if (this.kind === 'returning') return 'back';
    if (this.kind === 'uncertain') {
      const s = this.halted ? undefined : this.step;
      return s?.kind === 'pause' && s.act === 'around' ? 'ask' : 'fork';
    }
    return 'none';
  }

  get paused(): boolean {
    return !this.moving;
  }

  /** world-space box around the figure (for taps) */
  contains(wx: number, wy: number): boolean {
    const k = this.k;
    return Math.abs(wx - this.x) < 18 * k + 10 && wy < this.y + 8 && wy > this.y - this.lift - 50 * k - 8;
  }

  update(dt: number, env: DoubleEnv): void {
    if (this.inside) return;
    if (this.born < 1) this.born = Math.min(1, this.born + dt / (env.reduced ? 0.4 : 0.75));
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt / 0.9);
    this.peelT += dt;
    if (this.halted) {
      this.moving = false;
      if (Math.abs(this.haltX - this.x) > 4) this.facing = Math.sign(this.haltX - this.x);
    } else if (this.kind !== 'quiet' || this.walking) this.advance(dt, env);
    this.draw(dt, env);
    this.updateSparks(dt, env);
  }

  private advance(dt: number, env: DoubleEnv): void {
    const step = this.step;
    if (!step) {
      // (the quiet one: its lead-in is walked and it has no script)
      this.moving = false;
      return;
    }
    if (step.kind === 'pause') {
      this.moving = false;
      this.stepT += dt;
      const p = env.player;
      if (step.act === 'beckon') {
        // look back at the traveller and lean toward the way ahead
        if (Math.abs(p.x - this.x) > 20) this.facing = Math.sign(p.x - this.x);
        this.beckonT += dt;
        // wait (a little) for a follower, never forever; once caught up with, hurry on ahead
        const dist = Math.hypot(p.x - this.x, (p.y - this.y) * 2);
        const waiting = env.followerNear(this) && this.stepT < step.t + 2.5 && dist > 190;
        if ((this.stepT >= step.t && !waiting) || (this.stepT > 0.6 && dist < 120)) this.next();
        return;
      }
      if (step.act === 'lookBack' && this.stepT < 0.15) this.facing = -this.facing;
      if (step.act === 'face' && step.face) this.facing = step.face;
      if (step.act === 'around') {
        const f = Math.floor(this.stepT / 0.55) % 2 === 0 ? -1 : 1;
        if (this.stepT > 0.3) this.facing = f * (this.arcSide || 1);
      }
      if (this.stepT >= step.t) this.next();
      return;
    }
    // walk
    if (this.wi === 0 && this.stepT === 0) {
      this.arcStart = { x: this.x, y: this.y };
      this.leg = [{ x: this.x, y: this.y }];
      this.stepT = 0.0001;
    }
    const t = step.pts[this.wi];
    const dx = t.x - this.x;
    const dy = t.y - this.y;
    const dist = Math.hypot(dx, dy);
    // stepping out: it keeps pace with the traveller for a moment, then pulls away
    const out = this.peelT < 1 ? 0.55 + 0.45 * Phaser.Math.Clamp((this.peelT - 0.15) / 0.85, 0, 1) : 1;
    const v = step.speed * this.k * this.speedK * out * (env.reduced ? 0.9 : 1);
    if (dist < 1) {
      this.wi++;
      if (this.wi >= step.pts.length) {
        this.finishArc(env);
        this.next();
      }
      return;
    }
    const mv = Math.min(dist, v * dt);
    this.x += (dx / dist) * mv;
    this.y += (dy / dist) * mv;
    if (Math.abs(dx) > 1.5) this.facing = this.heading = Math.sign(dx);
    this.moving = true;
    this.phase += (mv / this.k) / 44;
    const sIdx = Math.floor(this.phase * 2);
    if (sIdx !== this.lastStep) {
      this.lastStep = sIdx;
      env.onStep?.(this);
    }
    // ground trail
    if (Math.hypot(this.x - this.lastTrail.x, this.y - this.lastTrail.y) > 7) {
      this.lastTrail = { x: this.x, y: this.y };
      if (this.kind === 'returning') this.trail.push({ x: this.x, y: this.y, t: env.time });
      if (this.kind === 'uncertain') this.leg.push({ x: this.x, y: this.y });
    }
  }

  private finishArc(env: DoubleEnv): void {
    if (this.kind !== 'uncertain' || !this.arcStart) return;
    const a = this.arcStart;
    if (Math.hypot(this.x - a.x, this.y - a.y) < 20) return;
    this.arcSide = -this.arcSide;
    this.arcs.push({ ax: a.x, ay: a.y, bx: this.x, by: this.y, side: this.arcSide, t: env.time, pts: [...this.leg, { x: this.x, y: this.y }] });
    if (this.arcs.length > 9) this.arcs.shift();
  }

  private next(): void {
    if (this.lead.length) {
      this.lead.shift();
      if (!this.lead.length) this.si = this.resumeAt;
    } else this.si = (this.si + 1) % this.script.length;
    this.wi = 0;
    this.stepT = 0;
    this.beckonT = 0;
  }

  private draw(dt: number, env: DoubleEnv): void {
    const k = this.k;
    let frame = 'idle';
    let bob = 0;
    if (this.kind === 'quiet' && !this.walking) frame = 'sit';
    else if (this.moving) {
      frame = `walk-${(Math.floor(this.phase * 4) % 4) + 1}`;
      if (!env.reduced) bob = -Math.abs(Math.sin(this.phase * Math.PI * 2)) * 1.4;
    }
    // beckon: a small lean toward the way ahead and back, twice
    const step = this.halted ? undefined : this.step;
    let lean = 0;
    let lift = 0;
    if (step?.kind === 'pause' && step.act === 'beckon') {
      const b = this.beckonT;
      const wave = b < 1.6 ? Math.sin((b / 0.8) * Math.PI) : 0;
      lean = env.reduced ? 0 : -this.facing * 0.1 * Math.max(0, wave);
      lift = env.reduced ? 0 : 2.4 * Math.max(0, wave);
    }
    this.tilt += (lean - this.tilt) * Math.min(1, dt * 8);
    const breathe = this.kind === 'quiet' ? 1 + Math.sin(env.time * 1.1) * 0.012 : 1;
    this.body
      .setTexture(dblKey(frame))
      .setFlipX(this.facing < 0)
      .setScale(this.baseScale * this.turnK, this.baseScale * breathe)
      .setY(bob - lift - this.lift)
      .setRotation(this.tilt);
    const a = Phaser.Math.Clamp(this.alpha * env.vis * this.born, 0, 1);
    this.root.setVisible(a > 0.004);
    this.body.setAlpha(0.9 * a);
    this.shine
      .setTexture(this.body.texture.key)
      .setFlipX(this.facing < 0)
      .setScale(this.body.scaleX, this.body.scaleY)
      .setY(this.body.y)
      .setRotation(this.tilt)
      .setAlpha(Math.min(1, (0.36 + 0.9 * this.flash) * a));
    const beck = step?.kind === 'pause' && step.act === 'beckon' ? 0.12 * Math.max(0, Math.sin(this.beckonT * 3)) : 0;
    this.aura.setY(-24 - this.lift).setAlpha(0.46 * a);
    this.glow
      .setY(-22 - this.lift)
      .setAlpha(Math.min(1, (this.glowLevel + beck + 0.5 * this.flash) * a))
      .setScale((1.15 + beck * 2 + 0.8 * this.flash) / this.Q);
    for (const tw of this.twinkles) {
      const s = env.reduced ? 0.6 : 0.5 + 0.5 * Math.sin(env.time * 2.1 + tw.ph);
      // stepping out: the stardust starts scattered wide and gathers into the figure
      const spread = 1 + 2.2 * this.flash;
      tw.img.setPosition(tw.ox * 0.6 * spread, (tw.oy * 0.9 - this.lift) * (1 + 0.4 * this.flash)).setAlpha(Math.min(1, (0.55 + 0.45 * this.flash) * s * a));
    }
    // its thought bubble (the quiet one's empty cloud dissolves as it sits)
    if (this.kind === 'quiet' && !this.walking) {
      this.thought.presenceTo = 0;
      this.thought.sizeTo = 0.5;
    }
    this.thought.update(dt, { age: this.peelT, time: env.time, reduced: env.reduced, a, bodyY: this.body.y, heading: this.heading, icon: this.thoughtIcon });
    this.root.setPosition(this.x, this.y).setScale(k).setDepth(50 + (this.y - 540) / 1000 - 0.0003);
  }

  private updateSparks(dt: number, env: DoubleEnv): void {
    if (this.kind !== 'hurried') return;
    const k = this.k;
    // a quick but gentle stream of particles while it hurries (and a puff when it beckons)
    const step = this.halted ? undefined : this.step;
    const beckoning = step?.kind === 'pause' && step.act === 'beckon' && this.beckonT < 1.6;
    if (!this.inside && (this.moving || beckoning)) {
      this.sparkTimer -= dt;
      const every = this.moving ? 0.045 : 0.12;
      while (this.sparkTimer <= 0) {
        this.sparkTimer += every;
        const img = this.pool.pop();
        if (!img) break;
        const back = this.moving ? -this.facing : (Math.random() - 0.5) * 2;
        img.setVisible(true).setScale((0.05 + Math.random() * 0.05) / this.Q);
        this.sparks.push({
          img,
          x: this.x - this.facing * 6 * k + (Math.random() - 0.5) * 8,
          y: this.y - (10 + Math.random() * 26) * k - this.lift,
          vx: env.reduced ? 0 : back * (18 + Math.random() * 20),
          vy: env.reduced ? 0 : -(4 + Math.random() * 10),
          life: 0,
          max: 0.7 + Math.random() * 0.5,
        });
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - dt * 1.5;
      const f = s.life / s.max;
      s.img.setPosition(s.x, s.y).setAlpha(0.6 * (1 - f) * Math.min(1, s.life * 8) * env.vis * this.alpha).setDepth(50 + (this.y - 540) / 1000 - 0.0004);
      if (f >= 1) {
        s.img.setVisible(false);
        this.pool.push(s.img);
        this.sparks.splice(i, 1);
      }
    }
  }

  /** Ground trails (returning: a long dotted line; uncertain: short overlapping arcs). */
  drawTrail(g: Phaser.GameObjects.Graphics, time: number, vis: number): void {
    if (this.kind === 'returning') {
      const life = 16;
      while (this.trail.length && time - this.trail[0].t > life) this.trail.shift();
      // a soft ribbon along the ground that fades behind it (it bends back toward the stone)
      for (let i = 1; i < this.trail.length; i++) {
        const a = this.trail[i - 1];
        const p = this.trail[i];
        const age = (time - p.t) / life;
        const k = depthScale(p.y);
        g.lineStyle(3.2 * k, TRAIL, 0.22 * (1 - age) * vis);
        g.lineBetween(a.x, a.y + 1, p.x, p.y + 1);
        g.lineStyle(1.2 * k, 0xd8eeff, 0.5 * (1 - age) * vis);
        g.lineBetween(a.x, a.y + 1, p.x, p.y + 1);
      }
    }
    if (this.kind === 'uncertain') {
      const life = 12;
      while (this.arcs.length && time - this.arcs[0].t > life) this.arcs.shift();
      // each leg is drawn along the ground it covered, bowed out to one side: short overlapping arcs
      const drawLeg = (pts: NetPt[], side: number, a: number) => {
        if (pts.length < 2 || a < 0.01) return;
        let L = 0;
        const acc = [0];
        for (let i = 1; i < pts.length; i++) acc.push((L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)));
        const bow = Math.min(18, L * 0.18) * side;
        const at = (i: number) => {
          const t = acc[i] / (L || 1);
          const p = pts[i];
          const q = pts[Math.min(pts.length - 1, i + 1)];
          const o = pts[Math.max(0, i - 1)];
          const dx = q.x - o.x;
          const dy = q.y - o.y;
          const n = Math.hypot(dx, dy) || 1;
          const off = Math.sin(Math.PI * t) * bow;
          return { x: p.x - (dy / n) * off, y: p.y + (dx / n) * off * 0.5 };
        };
        let prev = at(0);
        for (let i = 1; i < pts.length; i++) {
          const cur = at(i);
          const k = depthScale(cur.y);
          g.lineStyle(1.5 * k, TRAIL, a);
          g.lineBetween(prev.x, prev.y, cur.x, cur.y);
          prev = cur;
        }
      };
      for (const a of this.arcs) drawLeg(a.pts, a.side, 0.45 * (1 - (time - a.t) / life) * vis);
      // the leg it is walking now
      if (this.moving && this.leg.length > 1) drawLeg([...this.leg, { x: this.x, y: this.y }], -this.arcSide, 0.45 * vis);
    }
  }

  /** Jump to an arbitrary point of the script (scene start: spread the doubles out). */
  skip(seconds: number, env: DoubleEnv): void {
    this.peelT = 9;
    this.flash = 0;
    const step = 1 / 30;
    for (let t = 0; t < seconds; t += step) this.advance(step, env);
    this.trail = [];
    this.arcs = [];
  }

  destroy(): void {
    this.root.destroy();
    this.sparks.forEach((s) => s.img.destroy());
    this.pool.forEach((p) => p.destroy());
  }
}
