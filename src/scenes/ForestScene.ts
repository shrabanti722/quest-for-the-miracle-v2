/**
 * Forest of Whispers (v2.1): v1's forest, compressed to 2600 px, under the cosmic-day sky.
 * GDD §3 "Forest of Whispers"; docs/CHANGES-v2.1.md rules 2, 3, 7.
 *
 * The journey begins here, at v1's trailhead (the start screen sits over it):
 *   - the older traveller (v1's lines): greets the traveller as they come near
 *     ("They say the Miracle is beyond the mountain." / "If you find it, you will know.");
 *     Talk repeats them
 *   - whispering glimmers: warm gold fireflies off the trail; a small group drifts ahead to
 *     the brook beside the path
 *   - the brook: Examine (or a short pause beside it) → the warm light flickers in the
 *     water and is gone (the first glimpse with the faint tune; later glints with its single
 *     soft tone). On the path itself: no detour.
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
 * The recurring tune (WorldScene.motif): the older traveller's first words about the Miracle
 * (soft), the first glimpse of the light in the brook (faint), the chime's reveal (soft).
 *
 * Walk (150 px/s): spawn 150 → traveller 470 (~2 s) → brook light 1150 (~4.5 s) → chime 2140
 * (~6.5 s) → exit 2510 (~2.5 s). Cyan appears only in the seven fireflies around the chime.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { brook, chimeStir, waterGlint } from '../audio/synths/forest';
import { VISTA_ZOOM } from '../core/CameraRig';
import type { CosmicOpts } from '../core/CosmicSky';
import { Discovery, type StartHow } from '../core/Discovery';
import type { Zone } from '../core/Interactables';
import type { Mote } from '../core/Particles';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene, type Npc } from '../core/WorldScene';
import { FOREST_POINTS, type ForestPoints, type Pt } from '../data/worlds';
import { LINES } from '../data/lines';
import { FOREST_TEXT } from '../data/text/forest';
import { Chime } from './forest/Chime';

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
  private linesK = 0;
  private exitMist: Mote[] = [];
  private exitLight!: WarmLight;
  private streamLight!: WarmLight;
  private lead: Mote[] = [];
  private led = false;
  private glintZone!: Zone;
  private glintStill = false;
  private npc!: Npc;
  private greeted = 0;
  private heardBell = false;
  private listening = false;
  private bellTimer = 0;
  private nearClearing = 0;
  private stirTimer = 0;
  private brookBed: Bed | null = null;
  private stirStep = 0;
  /** the tune has played for the older traveller's words / the light in the brook */
  private tunedNpc = false;
  private tunedBrook = false;

  constructor() {
    super('Forest');
  }

  override init(data: object): void {
    super.init(data);
    this.flies = [];
    this.linesK = 0;
    this.exitMist = [];
    this.lead = [];
    this.led = false;
    this.glintStill = false;
    this.greeted = 0;
    this.heardBell = false;
    this.listening = false;
    this.bellTimer = 0;
    this.nearClearing = 0;
    this.stirTimer = 0;
    this.brookBed = null;
    this.stirStep = 0;
    this.tunedNpc = false;
    this.tunedBrook = false;
  }

  protected setup(): void {
    const pts = this.layout.points as unknown as Partial<ForestPoints>;
    this.P = { ...FOREST_POINTS, ...pts } as ForestPoints;
    const P = this.P;

    // the older traveller at the trailhead (v1): greets on approach, Talk repeats
    this.npc = this.addNpc(P.npc.x, P.npc.y, FOREST_TEXT.npc, true, FOREST_TEXT.travellerName);
    // the first time the traveller hears of the Miracle: the familiar tune, softly
    this.events.on('npc:talk', (n: Npc) => {
      if (this.tunedNpc || n !== this.npc || !/Miracle/.test(n.lines[(n.idx - 1) % n.lines.length])) return;
      this.time.delayedCall(700, () => {
        if (!this.tunedNpc && this.motif('soft', n.x, { trigger: 'older traveller: the Miracle' })) this.tunedNpc = true;
      });
    });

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
      const img = this.add
        .image(ax, ay, 'common:firefly')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(CYAN)
        .setDepth(57)
        .setScale((0.9 + Math.random() * 0.4) / this.Q)
        .setAlpha(0);
      this.flies.push({ img, x: ax, y: ay, ax, ay, a: 0.35, phase: Math.random() * 10, hold: 0, fade: 1 });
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
      onStart: (how) => this.ringChime(how),
      onComplete: () => audio.duck('ambience', 1, 5),
      restore: () => this.showSolved(),
    });

    // route: talk to the older traveller, examine the stream, the chime, continue
    const def = this.defaultA11y();
    const talk = def.filter((a) => a.label === LINES.talkTo(FOREST_TEXT.travellerName));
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

  // ------------------------------------------------------------------ the trailhead
  /** The older traveller greets the traveller as they come near (once), then says the second line. */
  private updateGreeting(): void {
    if (!this.entered || this.transitioning) return;
    const d = Math.abs(this.player.x - this.npc.x);
    if (this.greeted === 0 && d < 200) {
      this.greeted = 1;
      this.talk(this.npc);
      this.time.delayedCall(5600, () => {
        // still nearby and has not asked again: the second line
        if (this.npc.idx === 1 && Math.abs(this.player.x - this.npc.x) < 320) this.talk(this.npc);
      });
    }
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
    // the first glimpse of the light: the familiar tune (faint); later glints: its single soft tone
    this.time.delayedCall(300, () => {
      if (this.tunedBrook) audio.tone(0.45, this.panTo(l.x));
      else if (this.motif('faint', l.x, { trigger: 'the light in the brook (first glimpse)', wait: 2.5 })) this.tunedBrook = true;
    });
    services.overlay.caption(FOREST_TEXT.capStream);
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
    if (!this.led && this.player.x > P.glint.x - 520) {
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
    this.time.delayedCall(900, () => this.motif('soft', c.x, { trigger: 'the chime rings (reveal)', wait: 4 }));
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
    this.chime.update(dt);
    this.updateLeads();
    this.updateGreeting();

    // a short pause beside the brook also gets its response (once per visit)
    const still = this.stillness.stillFor > 1.6;
    const byBrook = Math.abs(this.player.x - P.glint.x) < 140;
    if (byBrook && still && !this.glintStill && this.glintZone.enabled) {
      this.glintStill = true;
      this.streamGlint();
    }
    if (!byBrook) this.glintStill = false;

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
      const bank = Phaser.Math.Clamp((this.player.y - 590) / 40, 0, 1) * 0.3;
      this.brookBed.setLevel?.(Phaser.Math.Clamp(1 - d / 600, 0, 1) * (0.7 + bank));
    }
  }
}
