/**
 * Forest of Whispers (v2.1): v1's forest, compressed to 2600 px, under the cosmic-day sky.
 * GDD §3 "Forest of Whispers"; docs/CHANGES-v2.1.md rules 2, 3, 7; v2.2: the reference Revelation.
 *
 * The journey begins here, at v1's trailhead (the start screen sits over it):
 *   - the older traveller (WorldScene.addNpc, v2.2 §C), a little way along the trail and seen ahead
 *     from the spawn: speaks his three lines as the traveller comes near ("They say the Miracle is
 *     beyond the mountain." / "If you find it, you will know." / "The forest speaks softly. You
 *     have to stop to hear it."); Talk repeats them
 *   - whispering glimmers: warm gold fireflies off the trail; a small group drifts ahead to
 *     the brook beside the path
 *   - the brook: Examine (or a short pause beside it) → the warm light flickers in the water and
 *     is gone (no tune: v2.2 plays it only at a revelation's peak)
 *   - anywhere on the trail, stopping lets the forest quiet: the ambience softens and a
 *     faint chime is heard toward the clearing (captioned: it says where); gold glimmers trace the way
 *   - the way on is veiled in luminous mist until the chime is heard
 *   - Discovery 'forest-chime' (3 s still in the chime clearing, Listen, or Show the way). While
 *     the traveller stands there the world quiets (the shared anticipation) and the chime stirs
 *     before it is touched. Then the Revelation (core/Revelation.ts, docs/CHANGES-v2.2.md §D):
 *       Hush    1.5 s   the HUD, beds and particles go quiet; the camera frames the chime and the
 *                       exit mist beyond it (the world's right end)
 *       Unfold  ~4.4 s  (owner, 4 October 2026: the chiming a third shorter, not too short) the
 *                       chime swings (~0.6 Hz, a wider arc) and rings: three strikes (a rod or two, a
 *                       pulse of light), each sending a golden ring of light east (they overlap); the
 *                       large soft sphere of golden light swells around the chime AS the rings roll
 *                       the exit mist back (each ring that reaches it makes it billow and roll back a
 *                       third, a soft whoosh) until the way is open and the ribbon streams along it
 *                       (~3.5 s); from 0.9 s the seven cyan fireflies gather one by one into the
 *                       constellation (0.3 s apart, 1 s glides; a faint gold edge inside the sphere)
 *       peak    ~3.9 s  the constellation glows, the sphere opens fullest, one more golden ring, the
 *                       tune (r.peak())
 *       Wonder  2 s     it holds and breathes
 *       Words           "Some things are heard only" · "when everything else becomes quiet."
 *       Release         the fireflies drift apart, the golden sphere settles into a warm glow that
 *                       lingers around the chime; the way is open
 *     Reduced motion: no moving rings (a static pulse per strike), the sphere fades in, the mist
 *     thins in place step by step, the fireflies dissolve into place.
 *
 * Walk (150 px/s): spawn 150 → the older traveller 780 (~4 s; he speaks from ~630) → brook light
 * 1150 (~2.5 s) → chime 2140 (~6.5 s) → exit 2510 (~2.5 s). Cyan appears only in the seven
 * fireflies around the chime.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { brook, chimeStir, chimeStrike, mistRoll, waterGlint } from '../audio/synths/forest';
import type { CosmicOpts } from '../core/CosmicSky';
import { Discovery } from '../core/Discovery';
import type { Zone } from '../core/Interactables';
import type { Mote } from '../core/Particles';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import type { RevelationRun } from '../core/Revelation';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene } from '../core/WorldScene';
import { FOREST_POINTS, type ForestPoints, type Pt } from '../data/worlds';
import { LINES } from '../data/lines';
import { FOREST_TEXT } from '../data/text/forest';
import { Chime } from './forest/Chime';

const CYAN = 0x7fe6ff;
const GOLD = 0xffe7a0;
/** the golden sphere's rings, and the warm glow it settles into after the release */
const GOLDEN = 0xffd27a;
const SPHERE_REST = 0.3;
/** golden rings sent out by the chime's strikes, and how many reaching the mist roll it fully back */
const STRIKE_RINGS = 3;
const MIST_STEPS = 3;
/** the unfold's beats (ms from its start): the fireflies begin to gather, 0.3 s apart, 1 s glides */
const GATHER_AT = 900;
const GATHER_STEP = 300;
const GATHER_GLIDE = 1000;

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
/** the order the fireflies gather in (each one links to one already there) */
const GATHER = [0, 1, 2, 3, 4, 6, 5];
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
  /** has taken its place in the constellation (the revelation) */
  arrived: boolean;
}

export class ForestScene extends WorldScene {
  readonly world = 'forest' as const;
  readonly soundscape = 'forest' as const;
  override readonly stillThreshold = 2;
  /** the reference cosmic sky: default twinkle and shooting stars */
  protected override cosmic: CosmicOpts = { twinkle: 1 };

  private P!: ForestPoints;
  private chime!: Chime;
  private chimeFound!: Discovery;
  private flies: Fly[] = [];
  private lines!: Phaser.GameObjects.Graphics;
  /** 0..1 per link (drawn in as both its stars arrive) */
  private linkK: { v: number }[] = [];
  /** per link: the star it is drawn from (the one that arrived first) */
  private linkFrom: number[] = [];
  /** 0..1 the constellation's glow at the peak */
  private glowK = { v: 0 };
  private exitMist: Mote[] = [];
  private mistBase: { m: Mote; x: number; y: number; a: number; push: number; lift: number }[] = [];
  /** 0..1 how far the chime's rings have rolled the exit mist back */
  private mistK = 0;
  private exitLight!: WarmLight;
  private streamLight!: WarmLight;
  private lead: Mote[] = [];
  private led = false;
  private glintZone!: Zone;
  private glintStill = false;
  private heardBell = false;
  private listening = false;
  private bellTimer = 0;
  private nearClearing = 0;
  private stirTimer = 0;
  private brookBed: Bed | null = null;
  private stirStep = 0;

  constructor() {
    super('Forest');
  }

  override init(data: object): void {
    super.init(data);
    this.flies = [];
    this.linkK = LINKS.map(() => ({ v: 0 }));
    this.linkFrom = LINKS.map(([a]) => a);
    this.glowK = { v: 0 };
    this.exitMist = [];
    this.mistBase = [];
    this.mistK = 0;
    this.lead = [];
    this.led = false;
    this.glintStill = false;
    this.heardBell = false;
    this.listening = false;
    this.bellTimer = 0;
    this.nearClearing = 0;
    this.stirTimer = 0;
    this.brookBed = null;
    this.stirStep = 0;
  }

  protected setup(): void {
    const pts = this.layout.points as unknown as Partial<ForestPoints>;
    this.P = { ...FOREST_POINTS, ...pts } as ForestPoints;
    const P = this.P;

    // the older traveller a little way along the trail (v2.2 §C), seen ahead from the spawn, facing the
    // way the traveller comes; he speaks as they come near; Talk repeats
    this.addNpc(P.npc.x, P.npc.y, FOREST_TEXT.npc);

    this.particles.wind = 30;
    this.particles.setPetals(30);

    // whispering glimmers: warm gold fireflies off the trail (they compete for attention)
    P.glimmers.forEach((g, i) => this.particles.fireflies(g.x, g.y, i % 2 ? 2 : 3, 150, false, 38).forEach((m) => m.img.setTint(GOLD)));
    // a small group that drifts ahead to the brook beside the path
    this.lead = this.particles.fireflies(P.glint.x - 420, 560, 4, 70, false, 52);
    this.lead.forEach((m) => {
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
      const s0 = 0.9 + Math.random() * 0.4;
      const img = this.add
        .image(ax, ay, 'common:firefly')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(CYAN)
        .setDepth(57)
        .setScale(s0 / this.Q)
        .setData('s', s0)
        .setAlpha(0);
      this.flies.push({ img, x: ax, y: ay, ax, ay, a: 0.35, phase: Math.random() * 10, hold: 0, fade: 1, arrived: false });
    }

    // the warm light: in the brook beside the path (hidden), and beyond the exit mist once open
    this.streamLight = this.warmLight(P.glint.x + 20, P.glint.y + 4, { size: 48, depth: 41, intensity: 0, pulse: 0.35, period: 3.2 });
    this.exitLight = this.warmLight(P.exitMist.x + 90, 500, { size: 70, depth: 55, intensity: 0, pulse: 0.3 });

    // the exit is veiled in luminous mist until the chime is heard (see-through, not a wall)
    const mx = P.exitMist.x;
    this.exitMist = [
      ...this.particles.mist(mx, P.exitMist.y - 30, 7, 240, 1.2, 0.62, 56),
      ...this.particles.mist(mx + 60, P.exitMist.y - 130, 5, 300, 1.4, 0.5, 56),
      ...this.particles.mist(mx - 40, P.exitMist.y + 40, 4, 200, 1.0, 0.6, 57),
    ];
    this.exitMist.forEach((m) => {
      m.converges = false;
      m.img.setTint(0xfff0e2);
    });
    // where each mote rests, and how far it rolls back (east, a little up) when the chime clears it
    this.mistBase = this.exitMist.map((m) => ({ m, x: m.ax, y: m.ay, a: m.baseAlpha, push: 360 + Math.random() * 220, lift: -(8 + Math.random() * 36) }));
    this.mistK = 0;
    this.exitOpen = false;

    // the brook beside the path (a small, repeatable response; not a reveal)
    this.glintZone = this.interact.add({
      id: 'forest-stream',
      x: P.glint.x,
      y: 612,
      r: 120,
      label: LINES.verbs.examine,
      promptY: P.glint.y + 10,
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
      onStart: () => this.ringChime(),
      onComplete: () => audio.duck('ambience', 1, 5),
      restore: () => this.showSolved(),
    });

    // route: talk to the older traveller, examine the stream, the chime, continue
    const def = this.defaultA11y();
    const talk = def.filter((a) => a.label === LINES.talkTo(LINES.olderTraveller));
    this.registerA11y([
      ...talk,
      { label: FOREST_TEXT.examineStream, run: () => this.visit(this.glintZone, P.glint.x - 10, 616) },
      ...def.filter((a) => !talk.includes(a)),
    ]);
  }

  /** Accessible route for the brook: walk there, then examine. */
  private async visit(z: Zone, x: number, y: number): Promise<void> {
    if (await this.autoWalkTo(x, y)) z.onInteract();
  }

  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    const c = super.constrain(x, y, px, py);
    if (!this.exitOpen) {
      const wall = this.P.exitMist.x - 130;
      if (c.x > wall) c.x = Math.max(px > wall ? wall : px, wall);
    }
    return c;
  }

  protected material(_x: number, y: number): Material {
    return y > 566 && y < 614 ? 'dirt' : 'grass';
  }

  // ------------------------------------------------------------------ the brook
  private streamGlint(): void {
    const P = this.P;
    this.glintZone.enabled = false;
    this.time.delayedCall(6000, () => (this.glintZone.enabled = true));
    const l = this.streamLight;
    l.setPosition(P.glint.x + Phaser.Math.Between(-10, 50), P.glint.y + 4);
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
    // v2.2: no tune and no caption here (the tune belongs to the revelation's peak)
    services.overlay.announce(FOREST_TEXT.srStream);
    this.lead.forEach((m) => (m.baseAlpha = 0.4));
  }

  /** The leading glimmers drift to the brook as the traveller approaches. */
  private updateLeads(): void {
    const P = this.P;
    const lead = (group: Mote[], to: Pt, spread: number) =>
      group.forEach((m, i) => {
        const tx = to.x + (i - 1.5) * spread + Phaser.Math.Between(-10, 10);
        const ty = to.y + Phaser.Math.Between(-16, 10);
        this.tweens.add({ targets: m, ax: tx, ay: ty, duration: 2600 + i * 500, delay: i * 350, ease: 'Sine.easeInOut' });
      });
    if (!this.led && this.player.x > Math.max(P.glint.x - 520, P.npc.x + 60)) {
      this.led = true;
      lead(this.lead, { x: P.glint.x + 30, y: P.glint.y - 22 }, 36);
    }
  }

  // ------------------------------------------------------------------ listening anywhere
  protected override onStillReached(): void {
    // in the clearing itself the Discovery's own stillness response takes over; beside the
    // brook its own small response does; at the trailhead the older traveller speaks
    const P = this.P;
    if (this.chimeFound.resolved || this.player.x < P.npc.x + 160 || this.chimeFound.inZone(this.player.x, this.player.y)) return;
    if (Math.abs(this.player.x - P.glint.x) < 150) return;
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
    if (t > 0 && step > this.stirStep) audio.play('sfx', chimeStir(this.panTo(this.P.chime.x), 0.008 + 0.006 * step));
    this.stirStep = t === 0 ? 0 : Math.max(this.stirStep, step);
  }

  /** The chime's revelation (Discovery onStart): Hush → Unfold → peak → Wonder → Words → Release. */
  private ringChime(): Promise<unknown> {
    services.overlay.hint(null);
    this.listening = false;
    const c = this.chime.centre;
    return this.revelation.run({
      id: 'forest-chime',
      hush: 1.5,
      // the chime and the sky east of it, where the constellation forms
      frame: { x: this.chime.x + 170 },
      sr: FOREST_TEXT.srChime,
      tune: { x: c.x },
      unfold: (r) => this.unfoldChime(r),
      wonder: 2,
      words: FOREST_TEXT.words,
      release: (r) => this.releaseChime(r),
    });
  }

  /**
   * Unfold (~3.9 s to the peak): the chime swings and rings; each of its first three strikes sends a
   * golden ring of light out toward the exit mist while the large soft sphere of golden light swells
   * around the chime, together; each ring that reaches the mist makes it billow and roll back a third
   * (a soft whoosh), until the way is open and the ribbon streams along it; meanwhile the fireflies
   * gather one by one into the constellation (the peak: the tune). Reduced motion: no moving rings;
   * the sphere fades in, the mist thins in place step by step, the fireflies dissolve into place.
   */
  private async unfoldChime(r: RevelationRun): Promise<void> {
    const reduced = r.reduced;
    const c = this.chime.centre;
    const pan = this.panTo(c.x);
    // the chime begins to swing and ring; its soft glow rises
    this.chime.ringing = true;
    this.tweens.add({ targets: this.chime, swing: 1, duration: reduced ? 500 : 700, ease: 'Sine.easeInOut' });
    this.chime.glowTo(0.5, 1400);
    this.flies.forEach((f) => (f.a = Math.max(f.a, 0.7)));
    // the golden sphere swells with the first strikes, as their rings roll the mist back (reduced
    // motion: a static fade-in)
    this.chime.sphereTo(0.62, reduced ? 1500 : 1400, 'Sine.easeOut');
    // every strike: a rod or two, the chime pulses, a golden ring travels toward the mist
    let rings = 0;
    this.chime.onStrike = (n) => {
      if (!r.alive) return;
      audio.play('sfx', chimeStrike(pan, n));
      if (rings < STRIKE_RINGS) this.strikeRing(rings++, reduced);
    };
    // the fireflies gather one by one into the constellation (its bowl toward the exit), while the
    // rings roll the mist away
    const g0 = GATHER_AT;
    const step = GATHER_STEP;
    const glide = GATHER_GLIDE;
    GATHER.forEach((idx, k) => r.at(g0 + k * step, () => this.gather(idx, glide, reduced)));
    // (the sphere eases a little as they gather, so the stars read against it)
    r.at(g0 + 900, () => this.chime.sphereTo(0.5, 1200));
    const ok = await r.wait(g0 + (GATHER.length - 1) * step + glide + 150);
    this.chime.ringing = false;
    this.chime.onStrike = null;
    if (!ok) return;
    // the peak: the whole shape glows, the golden sphere opens to its fullest and spreads one more
    // slow golden ring, the tune
    this.tweens.add({ targets: this.glowK, v: 1, duration: 1400, ease: 'Sine.easeInOut' });
    const mid = this.constellationAt(3);
    this.chime.sphereTo(0.9, 1200);
    this.ring(mid.x, mid.y, 520, 0xe6fbff, 0.45, 5000);
    if (!reduced) {
      const g = this.chime.centre;
      this.ring(g.x, g.y, 640, GOLDEN, 0.4, 5600);
    }
    // (the mist is surely open by now)
    if (this.mistK < 1) this.rollMist(1, 1600, false);
    r.peak({ x: mid.x });
    await r.wait(500);
  }

  /**
   * One strike's golden ring: it opens from the chime and travels east; as it reaches the exit mist
   * the mist billows and rolls back a step (a soft whoosh). Reduced motion: a static pulse at the
   * chime, and the mist thins in place a step a moment later.
   */
  private strikeRing(i: number, reduced: boolean): void {
    const c = this.chime.centre;
    const mx = this.P.exitMist.x;
    const push = () => {
      if (this.mistK >= 1) return;
      const k = this.mistK + 1 / MIST_STEPS;
      this.rollMist(k > 0.99 ? 1 : k, reduced ? 900 : 1300, true);
      audio.play('sfx', mistRoll(this.panTo(mx), 0.028));
      if (!reduced) this.mistPuff(mx - 90 + this.mistK * 140, this.P.exitMist.y - 40);
    };
    if (reduced) {
      this.ring(c.x, c.y, 200, GOLDEN, 0.35, 1);
      this.time.delayedCall(650, push);
      return;
    }
    const img = this.add.image(c.x, c.y, 'engine:ring').setBlendMode(Phaser.BlendModes.ADD).setTint(GOLDEN).setDepth(58);
    const k = { t: 0 };
    let arrived = false;
    const travel = mx - c.x;
    const apply = () => {
      const d = 70 + 600 * k.t;
      const x = c.x + travel * 0.5 * k.t;
      img.setPosition(x, c.y + 40 * k.t).setScale(d / 256 / this.Q, (d * 0.86) / 256 / this.Q).setAlpha((0.62 - 0.04 * i) * (1 - k.t) ** 1.3);
      // its leading edge reaches the heart of the mist bank
      if (!arrived && x + d * 0.45 >= mx - 30) {
        arrived = true;
        push();
      }
    };
    apply();
    this.tweens.add({ targets: k, t: 1, duration: 1700, ease: 'Sine.easeOut', onUpdate: apply, onComplete: () => img.destroy() });
  }

  /** The exit mist rolls back to `k` (0 veiled … 1 open): east and thinner; a billow on each step. */
  private rollMist(k: number, ms: number, billow: boolean): void {
    const reduced = settings.data.reducedMotion;
    this.mistK = k;
    for (const b of this.mistBase) {
      const a = Phaser.Math.Linear(b.a, 0.12, k);
      this.tweens.add({
        targets: b.m,
        ax: b.x + (reduced ? 0 : b.push * k),
        ay: b.y + (reduced ? 0 : b.lift * k),
        baseAlpha: a,
        alpha: a,
        duration: ms,
        ease: 'Sine.easeOut',
      });
      if (billow && !reduced) {
        const sx = b.m.img.scaleX;
        const sy = b.m.img.scaleY;
        this.tweens.add({ targets: b.m.img, scaleX: sx * 1.14, scaleY: sy * 1.1, duration: ms * 0.38, yoyo: true, ease: 'Sine.easeOut' });
      }
    }
    if (k >= 1) {
      // the way is open: the ribbon streams from the chime along the cleared path, the light beyond
      this.chime.ribbon(true, false);
      this.tweens.add({ targets: this.exitLight, intensity: 0.55, duration: 3000 });
    }
  }

  /** A soft parting wave in the mist where a ring arrives (no edge: a gaussian disc). */
  private mistPuff(x: number, y: number): void {
    const img = this.add.image(x, y, 'engine:softdisc').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1dc).setDepth(57.5);
    const k = { t: 0 };
    const apply = () => img.setScale(((120 + 260 * k.t) / 128) / this.Q, ((90 + 150 * k.t) / 128) / this.Q).setAlpha(0.32 * Math.sin(Math.PI * Math.min(1, k.t * 1.4)) * (1 - k.t));
    apply();
    this.tweens.add({ targets: k, t: 1, duration: 1400, ease: 'Sine.easeOut', onUpdate: apply, onComplete: () => img.destroy() });
  }

  /** One firefly glides (or, with reduced motion, dissolves) to its place; its links draw in on arrival. */
  private gather(idx: number, glide: number, reduced: boolean): void {
    const f = this.flies[idx];
    const p = this.constellationAt(idx);
    f.hold = 1;
    f.a = 1;
    const arrive = () => {
      f.arrived = true;
      LINKS.forEach(([a, b], i) => {
        if ((a === idx || b === idx) && this.flies[a].arrived && this.flies[b].arrived) {
          // draw from the star that was there first
          this.linkFrom[i] = a === idx ? b : a;
          this.tweens.add({ targets: this.linkK[i], v: 1, duration: reduced ? 700 : 1100, ease: 'Sine.easeOut' });
        }
      });
    };
    if (reduced) {
      this.tweens.add({
        targets: f,
        fade: 0,
        duration: 400,
        onComplete: () => {
          f.x = f.ax = p.x;
          f.y = f.ay = p.y;
          this.tweens.add({ targets: f, fade: 1, duration: 900, onComplete: arrive });
        },
      });
    } else this.tweens.add({ targets: f, ax: p.x, ay: p.y, duration: glide, ease: 'Sine.easeInOut', onComplete: arrive });
  }

  /** The chime's tubes at rest (the constellation hangs from here, whatever the sway). */
  private get chimeRest(): { x: number; y: number } {
    return this.chime.rest;
  }

  /** World position of constellation star i (around the chime at rest). */
  private constellationAt(i: number): { x: number; y: number } {
    const p = CONSTELLATION[i];
    return { x: this.chimeRest.x + p.x, y: this.chimeRest.y + p.y - 40 };
  }

  /** Release: the fireflies drift apart; the ribbon streams toward the exit; the exit mist thins. */
  private releaseChime(r: RevelationRun): void {
    const reduced = r.reduced;
    const c = this.chimeRest;
    r.say(FOREST_TEXT.srRelease);
    this.tweens.add({ targets: this.glowK, v: 0, duration: 1600, ease: 'Sine.easeInOut' });
    this.linkK.forEach((k) => this.tweens.add({ targets: k, v: 0, duration: reduced ? 900 : 1800, ease: 'Sine.easeInOut' }));
    this.flies.forEach((f, i) => {
      f.hold = 0;
      f.arrived = false;
      f.a = 0.45;
      const ax = c.x + Phaser.Math.Between(-120, 320);
      const ay = c.y + Phaser.Math.Between(-90, 60);
      this.tweens.add({ targets: f, ax, ay, duration: reduced ? 1200 : 3200 + i * 200, ease: 'Sine.easeInOut' });
    });
    this.chime.glowTo(0.3, 2400);
    // the golden sphere settles into a warm glow that lingers around the chime
    this.chime.sphereTo(SPHERE_REST, 4200);
    this.chime.ringing = false;
    this.chime.onStrike = null;
    // (the rings rolled the mist back during the unfold; finish it if the moment was cut short)
    if (this.mistK < 1) this.rollMist(1, 1600, false);
    this.exitOpen = true;
  }

  /** Completed state, instantly (reload / revisit). */
  private showSolved(): void {
    this.heardBell = true;
    this.chime.ribbon(true, true);
    this.chime.setGlow(0.3);
    this.chime.setSphere(SPHERE_REST);
    this.rollMist(1, 1, false);
    this.exitOpen = true;
    this.exitLight.intensity = 0.55;
    this.flies.forEach((f) => (f.a = 0.45));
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
    this.chime.update(dt);
    this.updateLeads();

    // a short pause beside the brook also gets its response (once per visit)
    const still = this.stillness.stillFor > 1.6;
    const byBrook = Math.abs(this.player.x - P.glint.x) < 140;
    if (byBrook && still && !this.glintStill && this.glintZone.enabled) {
      this.glintStill = true;
      this.streamGlint();
    }
    if (!byBrook) this.glintStill = false;

    // cyan fireflies around the chime: wander, or hold their place in the constellation; inside the
    // golden sphere they take a faint gold edge
    const glow = this.glowK.v;
    const sph = this.chime.sphereLevel;
    const sc = this.chime.centre;
    for (const f of this.flies) {
      if (sph > 0.01) {
        const k = sph * Phaser.Math.Clamp(1 - Math.hypot(f.x - sc.x, f.y - sc.y) / 210, 0, 1) * 0.35;
        f.img.setTint(Phaser.Display.Color.GetColor(Math.round(0x7f + (0xff - 0x7f) * k), Math.round(0xe6 + (0xdc - 0xe6) * k), Math.round(0xff + (0x9a - 0xff) * k)));
      } else f.img.setTint(CYAN);
      f.phase += dt;
      const wob = reduced ? 0 : 1;
      const tx = f.ax + (1 - f.hold) * wob * Math.sin(f.phase * 0.9 + f.a * 3) * 18;
      const ty = f.ay + (1 - f.hold) * wob * Math.sin(f.phase * 1.3) * 10;
      const k = Math.min(1, dt * (f.hold ? 3 : 1.5));
      f.x += (tx - f.x) * k;
      f.y += (ty - f.y) * k;
      const tw = f.hold ? 0.85 + 0.15 * Math.sin(f.phase * 2) : 0.45 + 0.55 * Math.max(0, Math.sin(f.phase * 2.2 + f.a * 4));
      f.img.setPosition(f.x, f.y);
      f.img.setAlpha(Math.min(1, f.a * tw * f.fade * (1 + 0.25 * glow)));
      f.img.setScale(((f.arrived ? 1.1 : 1) * (1 + 0.35 * glow * (0.8 + 0.2 * Math.sin(f.phase * 1.6)))) * (f.img.getData('s') ?? 1) / this.Q);
    }
    // constellation lines (each drawn in as its two stars arrive; brighter at the peak, breathing)
    this.lines.clear();
    const breathe = reduced ? 1 : 0.9 + 0.1 * Math.sin(this.sceneTime * 1.3);
    LINKS.forEach(([a, b], i) => {
      const v = this.linkK[i]?.v ?? 0;
      if (v < 0.01) return;
      const from = this.linkFrom[i] ?? a;
      const A = this.flies[from];
      const B = this.flies[from === a ? b : a];
      // drawn from the earlier star toward the later one
      const ex = A.x + (B.x - A.x) * Math.min(1, v * 1.25);
      const ey = A.y + (B.y - A.y) * Math.min(1, v * 1.25);
      this.lines.lineStyle(1.3 + 0.6 * glow, CYAN, Math.min(1, v) * (0.42 + 0.3 * glow) * breathe);
      this.lines.lineBetween(A.x, A.y, ex, ey);
    });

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
      const bank = Phaser.Math.Clamp((this.player.y - 590) / 40, 0, 1) * 0.3;
      this.brookBed.setLevel?.(Phaser.Math.Clamp(1 - d / 600, 0, 1) * (0.7 + bank));
    }
  }
}
