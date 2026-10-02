/**
 * Forest of Whispers. GDD §3 "Forest of Whispers", board-01 (top half).
 *
 * A main trail with two short optional spurs, then the chime clearing:
 *   - whispering glimmers: warm gold fireflies scattered off the trail; two small groups
 *     drift ahead of the traveller to lead into the spurs (never away from them)
 *   - spur A (upper bank): a short climb to a mossy ledge of flowers. Examine (or a short
 *     pause there) → a few fireflies rise from the flowers, then drift back toward the trail
 *   - spur B (lower bank): a pebble bank at the stream. Examine (or a pause) → the warm
 *     light flickers in the water and is gone (with the faint motif)
 *   - anywhere on the trail, stopping lets the forest quiet: the ambience softens and a
 *     faint chime is heard toward the clearing; gold glimmers trace the way (visual cue)
 *   - Discovery 'forest-chime' (3 s still in the chime clearing, Listen, or Show the way):
 *     the rustling softens, the chime moves and rings (slow light rings = muted
 *     equivalent), the motif plays, and seven cyan fireflies briefly outline a partial
 *     constellation whose bowl points east toward the exit, then drift apart. A pale ribbon
 *     streams from the chime toward the exit (stays). The exit mist thins and stays open.
 *     Clue: "Some things are heard only when everything else becomes quiet."
 * Quiet surprise: while the traveller stands in the clearing, the chime stirs before it
 * is touched, and the paper slip turns toward them.
 *
 * Cyan appears only in the seven fireflies around the chime. The spurs are optional and
 * not saved (they are small, repeatable responses, not reveals).
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { brook, chimeStir, glimmerRise, waterGlint } from '../audio/synths/forest';
import { VISTA_ZOOM } from '../core/CameraRig';
import { Discovery, type StartHow } from '../core/Discovery';
import type { Zone } from '../core/Interactables';
import type { Mote } from '../core/Particles';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene } from '../core/WorldScene';
import { LINES } from '../data/lines';
import { FOREST_TEXT } from '../data/text/forest';
import { Chime } from './forest/Chime';

interface Pt {
  x: number;
  y: number;
}
interface Span extends Pt {
  x0: number;
  x1: number;
}
interface ForestLayoutPoints {
  chime: Pt;
  tree: Pt;
  flowers: Span;
  bank: Span;
  stream: { x0: number; x1: number; y: number };
  cairns: { x: number }[];
  exitMist: Pt;
  lantern: Pt;
}

/** Used when the generated layout lacks a point (e.g. ?art=0). Mirrors tools/art/forest.py. */
const FALLBACK: ForestLayoutPoints = {
  chime: { x: 3668, y: 318 },
  tree: { x: 3470, y: 548 },
  flowers: { x: 1360, y: 486, x0: 1240, x1: 1500 },
  bank: { x: 2510, y: 680, x0: 2370, x1: 2650 },
  stream: { x0: 1860, x1: 3420, y: 662 },
  cairns: [{ x: 2900 }, { x: 3150 }, { x: 3360 }, { x: 3590 }],
  exitMist: { x: 4210, y: 560 },
  lantern: { x: 300, y: 492 },
};

const CYAN = 0x7fe6ff;
const GOLD = 0xffe7a0;

/** Seven points (relative to the chime's tubes) — a dipper whose bowl lies east, toward the exit. */
const CONSTELLATION: Pt[] = [
  { x: 34, y: 2 },
  { x: 100, y: -22 },
  { x: 166, y: -18 },
  { x: 228, y: -40 },
  { x: 300, y: -24 },
  { x: 282, y: -86 },
  { x: 352, y: -72 },
];
const LINKS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 6],
  [6, 5],
  [5, 3],
];

interface Fly {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  ax: number;
  ay: number;
  a: number;
  phase: number;
  /** 0 = wander around the anchor, 1 = held at the anchor (constellation) */
  hold: number;
  /** extra alpha multiplier (reduced-motion dissolves) */
  fade: number;
}

const ramp = (x: number, x0: number, x1: number, w: number): number => {
  const s = (a: number, b: number, v: number) => {
    const t = Phaser.Math.Clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  return s(x0, x0 + w, x) * (1 - s(x1 - w, x1, x));
};

export class ForestScene extends WorldScene {
  readonly world = 'forest' as const;
  readonly soundscape = 'forest' as const;
  override readonly stillThreshold = 2;

  private P!: ForestLayoutPoints;
  private chime!: Chime;
  private chimeFound!: Discovery;
  private flies: Fly[] = [];
  private lines!: Phaser.GameObjects.Graphics;
  private linesK = 0;
  private exitMist: Mote[] = [];
  private exitLight!: WarmLight;
  private streamLight!: WarmLight;
  private leadA: Mote[] = [];
  private leadB: Mote[] = [];
  private ledA = false;
  private ledB = false;
  private flowerZone!: Zone;
  private bankZone!: Zone;
  private flowerStill = false;
  private bankStill = false;
  private heardBell = false;
  private listening = false;
  private bellTimer = 0;
  private nearClearing = 0;
  private stirTimer = 0;
  private brookBed: Bed | null = null;
  private stirStep = 0;
  /** cool canopy shade at the trailhead (continuity with the dusk village), lifting into golden light */
  private shade!: Phaser.GameObjects.Rectangle;

  constructor() {
    super('Forest');
  }

  override init(data: object): void {
    super.init(data);
    this.flies = [];
    this.linesK = 0;
    this.exitMist = [];
    this.leadA = [];
    this.leadB = [];
    this.ledA = false;
    this.ledB = false;
    this.flowerStill = false;
    this.bankStill = false;
    this.heardBell = false;
    this.listening = false;
    this.bellTimer = 0;
    this.nearClearing = 0;
    this.stirTimer = 0;
    this.brookBed = null;
    this.stirStep = 0;
  }

  protected setup(): void {
    const pts = this.layout.points as unknown as Partial<ForestLayoutPoints>;
    this.P = { ...FALLBACK, ...pts } as ForestLayoutPoints;
    const P = this.P;
    this.wash.setAlpha(0.12);
    this.vignette.setAlpha(0.34);
    this.shade = this.add.rectangle(0, 0, 100, 100, 0x8c92c6).setOrigin(0, 0).setDepth(109).setBlendMode(Phaser.BlendModes.MULTIPLY);
    // the trailhead lantern (as in the village) keeps its warm glow above the shade
    this.add
      .image(P.lantern.x, P.lantern.y, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffc46a)
      .setAlpha(0.55)
      .setScale(90 / 64 / this.Q)
      .setDepth(109.5);

    this.particles.wind = 30;
    this.particles.setPetals(26);

    // whispering glimmers: warm gold fireflies off the trail (they compete for attention)
    for (const [x, y, n] of [
      [700, 470, 3],
      [1880, 480, 3],
      [2980, 470, 3],
      [3950, 500, 2],
    ] as const)
      this.particles.fireflies(x, y, n, 160, false, 38).forEach((m) => m.img.setTint(GOLD));
    // two small groups that lead into the spurs
    this.leadA = this.particles.fireflies(P.flowers.x0 - 140, 548, 4, 70, false, 52);
    this.leadB = this.particles.fireflies(P.bank.x0 - 120, 600, 4, 70, false, 52);
    [...this.leadA, ...this.leadB].forEach((m) => {
      m.img.setTint(GOLD);
      m.converges = false;
    });

    // the chime and its seven cyan fireflies
    this.chime = new Chime(this, P.chime.x, P.chime.y, this.Q, 47);
    this.lines = this.add.graphics().setDepth(57).setBlendMode(Phaser.BlendModes.ADD);
    const c = this.chime.centre;
    for (let i = 0; i < 7; i++) {
      const ax = c.x + Phaser.Math.Between(-70, 70);
      const ay = c.y + Phaser.Math.Between(-60, 50);
      const img = this.add
        .image(ax, ay, 'common:firefly')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(CYAN)
        .setDepth(57)
        .setScale((0.9 + Math.random() * 0.4) / this.Q)
        .setAlpha(0);
      this.flies.push({ img, x: ax, y: ay, ax, ay, a: 0.35, phase: Math.random() * 10, hold: 0, fade: 1 });
    }

    // the warm light: in the stream at spur B (hidden), and beyond the exit mist once open
    this.streamLight = this.warmLight(P.bank.x + 40, P.bank.y + 8, { size: 44, depth: 41, intensity: 0, pulse: 0.4, period: 2.4 });
    this.exitLight = this.warmLight(P.exitMist.x + 150, 500, { size: 70, depth: 55, intensity: 0, pulse: 0.3 });

    // the exit is veiled in mist until the chime is heard
    const mx = P.exitMist.x;
    this.exitMist = [
      ...this.particles.mist(mx, P.exitMist.y - 30, 7, 240, 1.2, 0.9, 56),
      ...this.particles.mist(mx + 60, P.exitMist.y - 130, 5, 300, 1.4, 0.8, 56),
      ...this.particles.mist(mx - 40, P.exitMist.y + 40, 4, 200, 1.0, 0.85, 57),
    ];
    this.exitMist.forEach((m) => {
      m.converges = false;
      m.img.setTint(0xfff6ea);
    });
    this.exitOpen = false;

    // the optional spurs (small, repeatable responses; not reveals)
    this.flowerZone = this.interact.add({
      id: 'forest-flowers',
      x: P.flowers.x,
      y: P.flowers.y + 6,
      r: 110,
      label: LINES.verbs.examine,
      promptY: P.flowers.y - 60,
      enabled: true,
      onInteract: () => this.flowersRise(),
    });
    this.bankZone = this.interact.add({
      id: 'forest-stream',
      x: P.bank.x,
      y: P.bank.y - 6,
      r: 110,
      label: LINES.verbs.examine,
      promptY: P.bank.y - 64,
      enabled: true,
      onInteract: () => this.streamGlint(),
    });

    this.chimeFound = new Discovery(this, {
      id: 'forest-chime',
      zone: { x0: P.chime.x - 240, x1: P.chime.x + 110 },
      verb: LINES.verbs.listen,
      verbAt: { x: P.chime.x - 10, y: 590, r: 130 },
      name: FOREST_TEXT.chimeName,
      hint: FOREST_TEXT.hint,
      onProgress: (t) => this.stirring(t),
      onStart: (how) => this.ringChime(how),
      onComplete: () => audio.duck('ambience', 1, 5),
      restore: () => this.showSolved(),
    });

    this.registerA11y([
      { label: FOREST_TEXT.examineFlowers, run: () => this.visit(this.flowerZone, P.flowers.x - 20, P.flowers.y + 4) },
      { label: FOREST_TEXT.examineStream, run: () => this.visit(this.bankZone, P.bank.x - 10, P.bank.y) },
      ...this.defaultA11y(),
    ]);
  }

  /** Accessible route for a spur: walk there, then examine. */
  private async visit(z: Zone, x: number, y: number): Promise<void> {
    if (await this.autoWalkTo(x, y)) z.onInteract();
  }

  // ------------------------------------------------------------------ walkable band
  /** The band widens at the two spurs: up onto the flower ledge, down onto the pebble bank. */
  protected override bandAt(x: number): [number, number] {
    const [a, b] = this.layout?.band ?? [540, 630];
    const P = this.P;
    if (!P) return [a, b];
    const up = ramp(x, P.flowers.x0, P.flowers.x1, 80);
    const dn = ramp(x, P.bank.x0, P.bank.x1, 80);
    return [a - (a - P.flowers.y) * up, b + (P.bank.y - b) * dn];
  }

  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    const c = super.constrain(x, y, px, py);
    if (!this.exitOpen) {
      const wall = this.P.exitMist.x - 130;
      if (c.x > wall) c.x = Math.max(px > wall ? wall : px, wall);
    }
    return c;
  }

  protected material(x: number, y: number): Material {
    const P = this.P;
    if (y > 640 && x > P.bank.x0 && x < P.bank.x1) return 'stone';
    return y > 566 && y < 614 ? 'dirt' : 'grass';
  }

  // ------------------------------------------------------------------ spurs
  private flowersRise(): void {
    const P = this.P;
    this.flowerZone.enabled = false;
    this.time.delayedCall(6000, () => (this.flowerZone.enabled = true));
    audio.play('sfx', glimmerRise(this.panTo(P.flowers.x)));
    services.overlay.caption(FOREST_TEXT.capRise);
    const reduced = settings.data.reducedMotion;
    for (let i = 0; i < 7; i++) {
      const sx = P.flowers.x + Phaser.Math.Between(-90, 100);
      const sy = P.flowers.y - 4 + Phaser.Math.Between(-12, 10);
      const img = this.add
        .image(sx, sy, 'common:firefly')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(GOLD)
        .setDepth(56)
        .setScale((1.3 + Math.random() * 0.6) / this.Q)
        .setAlpha(0);
      const back = i < 3; // three of them drift back down toward the main trail
      const tx = back ? P.flowers.x1 + 80 + i * 70 : sx + Phaser.Math.Between(-40, 40);
      const ty = back ? 560 : sy - Phaser.Math.Between(110, 200);
      this.tweens.add({ targets: img, alpha: 0.95, duration: 500, delay: i * 140 });
      this.tweens.add({
        targets: img,
        x: tx,
        y: back ? sy - 90 : ty,
        duration: reduced ? 1200 : 2600 + i * 200,
        delay: i * 140,
        ease: 'Sine.easeOut',
        onComplete: () => {
          if (back) this.tweens.add({ targets: img, x: tx + 60, y: ty, duration: reduced ? 900 : 2200, ease: 'Sine.easeInOut' });
          this.tweens.add({ targets: img, alpha: 0, delay: back ? 1800 : 400, duration: 1400, onComplete: () => img.destroy() });
        },
      });
    }
    // the leading glimmers settle and fade once they have been followed
    this.leadA.forEach((m) => (m.baseAlpha = 0.4));
  }

  private streamGlint(): void {
    const P = this.P;
    this.bankZone.enabled = false;
    this.time.delayedCall(6000, () => (this.bankZone.enabled = true));
    const l = this.streamLight;
    l.setPosition(P.bank.x + Phaser.Math.Between(10, 60), P.bank.y + 8);
    this.tweens.killTweensOf(l);
    l.intensity = 0;
    const reduced = settings.data.reducedMotion;
    // flicker … flicker … gone
    this.tweens.chain({
      targets: l,
      tweens: [
        { intensity: 1, duration: 350, ease: 'Sine.easeOut' },
        { intensity: 0.3, duration: reduced ? 400 : 260 },
        { intensity: 0.85, duration: reduced ? 400 : 240 },
        { intensity: 0.15, duration: reduced ? 400 : 300 },
        { intensity: 0.6, duration: reduced ? 400 : 260 },
        { intensity: 0, duration: 1400, ease: 'Sine.easeIn' },
      ],
    });
    this.ring(l.x, l.y + 2, 70, 0xfff1cf, 0.24);
    audio.play('sfx', waterGlint(this.panTo(l.x)));
    this.time.delayedCall(300, () => this.motif('faint', l.x));
    services.overlay.caption(FOREST_TEXT.capStream);
    this.leadB.forEach((m) => (m.baseAlpha = 0.4));
  }

  /** The leading glimmers drift into the spurs as the traveller approaches. */
  private updateLeads(): void {
    const P = this.P;
    const lead = (group: Mote[], to: Pt, spread: number) =>
      group.forEach((m, i) => {
        const tx = to.x + (i - 1.5) * spread + Phaser.Math.Between(-10, 10);
        const ty = to.y + Phaser.Math.Between(-16, 10);
        this.tweens.add({ targets: m, ax: tx, ay: ty, duration: 2600 + i * 500, delay: i * 350, ease: 'Sine.easeInOut' });
      });
    if (!this.ledA && this.player.x > P.flowers.x0 - 330) {
      this.ledA = true;
      lead(this.leadA, { x: P.flowers.x, y: P.flowers.y - 34 }, 40);
    }
    if (!this.ledB && this.player.x > P.bank.x0 - 320) {
      this.ledB = true;
      lead(this.leadB, { x: P.bank.x + 30, y: P.bank.y - 16 }, 36);
    }
  }

  // ------------------------------------------------------------------ listening anywhere
  protected override onStillReached(): void {
    // in the clearing itself the Discovery's own stillness response takes over
    if (this.chimeFound.resolved || this.player.x < 500 || this.chimeFound.inZone(this.player.x, this.player.y)) return;
    this.listening = true;
    audio.duck('ambience', 0.35, 1.6);
    this.bellTimer = 0.2;
    this.traceToChime(3);
    if (!this.heardBell) {
      this.heardBell = true;
      services.overlay.caption(FOREST_TEXT.capBell);
    }
  }

  protected override onStillEnd(): void {
    super.onStillEnd();
    if (this.listening) {
      this.listening = false;
      if (!this.chimeFound.resolved) audio.duck('ambience', 1, 1.2);
    }
  }

  /** Gold glimmers drift from the traveller toward the chime (visual twin of the faint bell). */
  private traceToChime(n: number): void {
    const c = this.chime.centre;
    const sx = this.player.x + Math.sign(c.x - this.player.x) * 20;
    const sy = this.player.y - 40;
    const dist = Math.abs(c.x - sx);
    if (dist < 160) return;
    const mid1 = { x: sx + (c.x - sx) * 0.33, y: sy - 50 };
    const mid2 = { x: sx + (c.x - sx) * 0.66, y: sy - 34 };
    for (let i = 0; i < n; i++) {
      this.time.delayedCall(i * 450, () => {
        if (!this.sys.isActive()) return;
        const m = this.particles.trace([{ x: sx, y: sy }, mid1, mid2, { x: c.x, y: c.y }], Math.max(60, 26000 / dist) * 1.2, 0.26);
        m.img.setTint(GOLD);
      });
    }
  }

  private panTo(x: number): number {
    return Phaser.Math.Clamp((x - this.player.x) / 700, -0.8, 0.8);
  }

  // ------------------------------------------------------------------ the chime
  /** Stillness building in the clearing: the chime stirs before it is touched (within ~1 s). */
  private stirring(t: number): void {
    if (this.chimeFound.resolved) return;
    this.chime.stir(0.4 + t);
    for (const f of this.flies) f.a = 0.35 + 0.5 * t;
    const step = Math.floor(t * 3);
    if (t > 0 && step > this.stirStep) {
      audio.play('sfx', chimeStir(this.panTo(this.P.chime.x), 0.008 + 0.006 * step));
      if (this.stirStep === 0) services.overlay.caption(FOREST_TEXT.capStir, 2500);
    }
    this.stirStep = t === 0 ? 0 : Math.max(this.stirStep, step);
    if (t > 0) audio.duck('ambience', 1 - 0.55 * t, 0.8);
  }

  /** The reveal (Discovery onStart). Visible within a second; complete after ~6.5 s. */
  private ringChime(_how: StartHow): Promise<void> {
    const reduced = settings.data.reducedMotion;
    const ov = services.overlay;
    const c = this.chime.centre;
    ov.hint(null);
    this.listening = false;
    // the rustling softens; the chime moves and rings
    audio.duck('ambience', 0.3, 1.2);
    this.chime.swing = 1;
    this.chime.setGlow(0.4);
    audio.chime(this.panTo(c.x));
    ov.caption(FOREST_TEXT.capChime);
    this.ring(c.x, c.y, 320, 0xfff4dc, 0.9, reduced ? 2600 : 4200);
    if (!reduced) this.rig.targetZ = VISTA_ZOOM;
    this.flies.forEach((f) => (f.a = 0.95));
    this.time.delayedCall(900, () => this.motif('soft', c.x));
    // seven fireflies outline a partial constellation, its bowl toward the exit
    this.time.delayedCall(1200, () => {
      ov.caption(FOREST_TEXT.capFireflies);
      this.flies.forEach((f, i) => {
        const p = CONSTELLATION[i];
        f.hold = 1;
        const tx = c.x + p.x;
        const ty = c.y + p.y - 40;
        if (reduced) {
          this.tweens.add({
            targets: f,
            fade: 0,
            duration: 200,
            onComplete: () => {
              f.x = f.ax = tx;
              f.y = f.ay = ty;
              this.tweens.add({ targets: f, fade: 1, duration: 300 });
            },
          });
        } else this.tweens.add({ targets: f, ax: tx, ay: ty, duration: 1500, delay: i * 110, ease: 'Sine.easeInOut' });
      });
    });
    this.time.delayedCall(2800, () => {
      this.tweens.add({ targets: this, linesK: 1, duration: reduced ? 300 : 900 });
      this.ring(c.x, c.y, 240, 0xfff4dc, 0.7, reduced ? 2400 : 3800);
    });
    // a ribbon streams toward the exit; the mist thins
    this.time.delayedCall(3400, () => {
      this.chime.ribbon(true, reduced);
      this.partMist(false);
      this.exitOpen = true;
      this.tweens.add({ targets: this.exitLight, intensity: 0.55, duration: 3000 });
      ov.caption(FOREST_TEXT.capMist);
    });
    // … then they drift apart
    this.time.delayedCall(5700, () => {
      this.tweens.add({ targets: this, linesK: 0, duration: reduced ? 300 : 1400 });
      this.flies.forEach((f, i) => {
        f.hold = 0;
        f.a = 0.45;
        const ax = c.x + Phaser.Math.Between(-120, 320);
        const ay = c.y + Phaser.Math.Between(-90, 60);
        this.tweens.add({ targets: f, ax, ay, duration: reduced ? 600 : 3000 + i * 200, ease: 'Sine.easeInOut' });
      });
    });
    this.time.delayedCall(6000, () => void ov.clue(FOREST_TEXT.clue));
    return new Promise((r) => this.time.delayedCall(6500, r));
  }

  /** Completed state, instantly (reload / revisit). */
  private showSolved(): void {
    this.heardBell = true;
    this.chime.ribbon(true, true);
    this.chime.setGlow(0.3);
    this.partMist(true);
    this.exitOpen = true;
    this.exitLight.intensity = 0.55;
    this.flies.forEach((f) => (f.a = 0.45));
  }

  private partMist(instant: boolean): void {
    const cx = this.P.exitMist.x;
    for (const m of this.exitMist) {
      const dir = m.ax < cx ? -1 : 1;
      if (instant) {
        m.ax += dir * 300;
        m.baseAlpha = 0.12;
        m.alpha = 0.12;
      } else {
        const reduced = settings.data.reducedMotion;
        this.tweens.add({
          targets: m,
          ax: m.ax + (reduced ? dir * 300 : dir * (220 + Math.random() * 160)),
          ay: m.ay - 40 * Math.random(),
          baseAlpha: 0.14,
          alpha: 0.14,
          duration: reduced ? 600 : 5000,
          ease: 'Sine.easeInOut',
        });
      }
    }
  }

  /** A slow ring of light (the chime's tone made visible; also the muted equivalent). */
  private ring(x: number, y: number, diameter: number, tint: number, alpha: number, duration = 2200): void {
    const img = this.add.image(x, y, 'engine:ring').setBlendMode(Phaser.BlendModes.ADD).setTint(tint).setDepth(58);
    const k = { t: 0 };
    const apply = () => img.setScale(((0.1 + 0.9 * k.t) * diameter) / 256 / this.Q).setAlpha(alpha * (1 - k.t));
    apply();
    this.tweens.add({ targets: k, t: 1, duration, ease: 'Sine.easeOut', onUpdate: apply, onComplete: () => img.destroy() });
  }

  // ------------------------------------------------------------------ loop
  protected sceneUpdate(dt: number): void {
    const P = this.P;
    const reduced = settings.data.reducedMotion;
    const v = this.rig.view();
    const sh = 1 - Phaser.Math.Clamp((this.rig.cx - 700) / 900, 0, 1);
    this.shade.setPosition(v.x - 2, v.y - 2).setScale((v.w + 4) / 100, (v.h + 4) / 100).setAlpha(0.42 * sh * sh * (3 - 2 * sh)).setVisible(sh > 0.001);
    this.chime.update(dt);
    this.updateLeads();

    // a short pause in a spur also gets its response (once per visit)
    const still = this.stillness.stillFor > 1.6;
    const onLedge = this.player.y < P.flowers.y + 22 && Math.abs(this.player.x - P.flowers.x) < 140;
    if (onLedge && still && !this.flowerStill && this.flowerZone.enabled) {
      this.flowerStill = true;
      this.flowersRise();
    }
    if (!onLedge) this.flowerStill = false;
    const onBank = this.player.y > P.bank.y - 48 && Math.abs(this.player.x - P.bank.x) < 140;
    if (onBank && still && !this.bankStill && this.bankZone.enabled) {
      this.bankStill = true;
      this.streamGlint();
    }
    if (!onBank) this.bankStill = false;

    // cyan fireflies around the chime: wander, or hold their place in the constellation
    for (const f of this.flies) {
      f.phase += dt;
      const wob = reduced ? 0 : 1;
      const tx = f.ax + (1 - f.hold) * wob * Math.sin(f.phase * 0.9 + f.a * 3) * 18;
      const ty = f.ay + (1 - f.hold) * wob * Math.sin(f.phase * 1.3) * 10;
      const k = Math.min(1, dt * (f.hold ? 3 : 1.5));
      f.x += (tx - f.x) * k;
      f.y += (ty - f.y) * k;
      const tw = f.hold ? 0.85 + 0.15 * Math.sin(f.phase * 2) : 0.45 + 0.55 * Math.max(0, Math.sin(f.phase * 2.2 + f.a * 4));
      f.img.setPosition(f.x, f.y);
      f.img.setAlpha(f.a * tw * f.fade);
    }
    // constellation lines
    this.lines.clear();
    if (this.linesK > 0.01) {
      this.lines.lineStyle(1.3, CYAN, 0.42 * this.linesK);
      for (const [a, b] of LINKS) {
        const A = this.flies[a];
        const B = this.flies[b];
        this.lines.lineBetween(A.x, A.y, B.x, B.y);
      }
    }

    // the faint bell while the traveller listens (and its visual ring at the chime)
    if (this.listening && !this.chimeFound.resolved) {
      this.bellTimer -= dt;
      if (this.bellTimer <= 0) {
        this.bellTimer = 2.6;
        const d = Math.abs(P.chime.x - this.player.x);
        const gain = 0.03 + 0.05 * Phaser.Math.Clamp(1 - d / 2500, 0, 1);
        audio.trailBell(this.panTo(P.chime.x), gain);
        const c = this.chime.centre;
        this.ring(c.x, c.y, 90, 0xfff4dc, 0.5);
        this.chime.stir(0.5);
      }
      if (this.stillness.stillFor > 9 && Math.floor(this.stillness.stillFor) % 7 === 0 && this.bellTimer > 2.5) this.traceToChime(2);
    }

    // environment first: near the clearing and still unresolved, the chime stirs now and then
    if (!this.chimeFound.resolved && Math.abs(this.player.x - P.chime.x) < 700) {
      this.nearClearing += dt;
      this.stirTimer -= dt;
      if (this.nearClearing > 6 && this.stirTimer <= 0) {
        this.stirTimer = 6;
        this.chime.stir(0.8);
        const c = this.chime.centre;
        this.ring(c.x, c.y, 70, 0xfff4dc, 0.4);
        audio.play('sfx', chimeStir(this.panTo(P.chime.x), 0.006));
      }
    } else this.nearClearing = 0;

    // the brook: louder near the stream
    if (!this.brookBed && this.entered && !this.transitioning && audio.ready) this.brookBed = audio.addBed('ambience', brook(0.06));
    if (this.brookBed) {
      const x = this.player.x;
      const d = x < P.stream.x0 ? P.stream.x0 - x : x > P.stream.x1 ? x - P.stream.x1 : 0;
      const bank = Phaser.Math.Clamp((this.player.y - 600) / 80, 0, 1) * 0.3;
      this.brookBed.setLevel?.(Phaser.Math.Clamp(1 - d / 700, 0, 1) * (0.7 + bank));
    }
  }
}
