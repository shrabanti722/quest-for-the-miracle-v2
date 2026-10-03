/**
 * Mountain of Echoes (GDD §4, board 02 top; v2.1: docs/CHANGES-v2.1.md).
 *
 * Cosmic day: the shared deep-blue sky with the Milky Way over a peach-gold horizon band,
 * a low sun half hidden by the far range, and a lit, saturated mountainside. Nothing built:
 * a natural rocky trail climbs in rock ledges past weathered boulders, windswept pines and
 * flowering shrubs, with two small overlooks (rock shelves; stand still there and the frame
 * widens a little). The wind moves grass, pine needles, petals and cloud wisps; it never
 * touches the traveller. High in the sky ahead a faint warm light seems to wait above the
 * summit; on the last ledges it sinks into the sun's glow.
 *
 * The summit: the wind drops away at the edge of a great rock massif above the vast view.
 * Sit on the flat sun-warmed rock, Examine the view, or simply stay (3 s): the Discovery
 * 'mountain-summit'. The frame widens slightly (the traveller on the left third, the vista
 * opening to the right), the traveller's long shadow deepens, and a faint warm light appears
 * beside that shadow (close, not yet inside them). A small badge-like constellation shows
 * above the ridge (brighter than the painted stars, cyan-white, fine lines), then fades. The
 * familiar tune plays softly (it played faintly too at the first glimpse of the light above the
 * summit, on entry). Then the small blossom tree at the top of the descent lets its petals
 * swing round against the wind: warm and luminous they flow down the trail toward the valley
 * along a faint wisp of light, and keep flowing (the descent marker); the cloud on the
 * descent parts. The light keeps them company down the far side.
 *
 * Walk (150 px/s, a little slower uphill): spawn 150 → overlook 1 ~850 (~5 s) → overlook 2
 * ~1385 (~4 s) → the flat rock 1770 (~3 s) → gate 1978 → exit 2520 (~4 s).
 *
 * Layout: layout.points.path = [x, yCentre, halfDepth] every 5 px (the art paints every
 * ledge from the same samples, so the feet step up each one).
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { gustBed, lightAppears, petalsTurn } from '../audio/synths/mountain';
import { BASE_ZOOM } from '../core/CameraRig';
import type { CosmicOpts } from '../core/CosmicSky';
import { Discovery, type StartHow } from '../core/Discovery';
import type { Zone } from '../core/Interactables';
import type { Mote } from '../core/Particles';
import { SPRITE_OVERSAMPLE, TRAVELLER_HEIGHT } from '../core/Player';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene } from '../core/WorldScene';
import { LINES } from '../data/lines';
import { MOUNTAIN_TEXT } from '../data/text/mountain';
import type { Pt } from '../data/worlds';
import { Constellation } from './mountain/Constellation';
import { LongShadow, Threads, Tufts, type TuftDef } from './mountain/Foliage';
import { Petals, type PetalSource } from './mountain/Petals';
import { CloudWisps, Sprigs, type SprigDef } from './mountain/Wind';

// ------------------------------------------------------------------ data
interface MountainPoints {
  /** [x, yCentre, halfDepth] every 5 px */
  path: [number, number, number][];
  summit: { x0: number; x1: number; y: number };
  gateX: number;
  /** the flat sun-warmed rock: where the feet stand to sit (y = back edge of the band) and its height */
  seat: { x: number; y: number; seat: number };
  lookout: Pt;
  overlooks: { x0: number; x1: number; y: number }[];
  /** flowering shrubs whose petals carry the wind */
  shrubs: PetalSource[];
  /** the small blossom tree at the top of the descent (its petals turn toward the valley) */
  guide: PetalSource;
  /** the way the guiding petals flow: from the tree down the trail into the valley mist */
  descent: [number, number][];
  threads: [number, number][][];
  tufts: TuftDef[];
  sprigs: SprigDef[];
  glints: { sf: number; pts: [number, number][] };
  sun: Pt;
  exitMist: Pt;
}

/** Fallback when layout.json is missing: a plain climb to a summit and down again (2600 px). */
function defaultPoints(width: number): MountainPoints {
  const k = width / 2600;
  const ctrl: [number, number][] = [
    [0, 618],
    [400 * k, 606],
    [1690 * k, 312],
    [1975 * k, 312],
    [2200 * k, 556],
    [width, 600],
  ];
  const path: [number, number, number][] = [];
  for (let x = 0; x <= width; x += 5) {
    let i = 0;
    while (i < ctrl.length - 2 && x > ctrl[i + 1][0]) i++;
    const [x0, y0] = ctrl[i];
    const [x1, y1] = ctrl[i + 1];
    const t = Phaser.Math.Clamp((x - x0) / (x1 - x0), 0, 1);
    path.push([x, y0 + (y1 - y0) * (t * t * (3 - 2 * t)), 22]);
  }
  const descent: [number, number][] = [];
  for (let x = 2030 * k; x <= 2520 * k; x += 30) descent.push([x, 0]);
  const P: MountainPoints = {
    path,
    summit: { x0: 1690 * k, x1: 1975 * k, y: 310 },
    gateX: 1978 * k,
    seat: { x: 1770 * k, y: 289, seat: 14 },
    lookout: { x: 1901 * k, y: 350 },
    overlooks: [],
    shrubs: [],
    guide: { x: 1990 * k, y: 240, r: 30 },
    descent,
    threads: [],
    tufts: [],
    sprigs: [],
    glints: { sf: 0.12, pts: [] },
    sun: { x: 1004, y: 366 },
    exitMist: { x: 2470 * k, y: 548 },
  };
  return P;
}

/**
 * The summit reveal widens the frame (1.06 → 1.0, never below 1: the world is 720 px tall)
 * and pans so the seated traveller sits in the left third with the vista opening to the right.
 */
const SUMMIT_ZOOM = 1.0;
/** where the traveller sits on screen during the summit reveal (design px from the left) */
const SUMMIT_SCREEN_X = 400;
const OVERLOOK_ZOOM = 1.0;
/** where the badge-like constellation sits in the sky (design px of the fixed sky layer):
 * in open sky between the Milky Way and the snow peak, right of the summit view */
const BADGE_AT = { x: 1088, y: 112 };

type Phase = 'climb' | 'summit' | 'reveal' | 'done';
type GustPhase = 'idle' | 'rise' | 'hold' | 'fade';

export class MountainScene extends WorldScene {
  readonly world = 'mountain' as const;
  readonly soundscape = 'mountain' as const;
  override readonly stillThreshold = 3;
  protected override cosmic: CosmicOpts = { twinkle: 1 };

  private P!: MountainPoints;
  private phase: Phase = 'climb';
  private summitFound!: Discovery;
  private examineZone: Zone | null = null;
  private via: 'sit' | 'examine' = 'sit';
  // scenery
  private petals!: Petals;
  private wisps!: CloudWisps;
  private sprigs!: Sprigs;
  private tufts!: Tufts;
  private shadow!: LongShadow;
  private threads!: Threads;
  private constellation!: Constellation;
  private glints: { img: Phaser.GameObjects.Image; lx: number; ly: number; ph: number }[] = [];
  private glintA = 0.3;
  private seatGlow!: Phaser.GameObjects.Image;
  private seatGlowA = 0;
  private descentMist: Mote[] = [];
  // the light: far ahead during the climb, then beside the shadow
  private glimmer: WarmLight | null = null;
  /** the tune has played for the first glimpse of the light waiting above the summit */
  private tunedGlimpse = false;
  private light: WarmLight | null = null;
  private lightMode: 'none' | 'waiting' | 'follow' = 'none';
  private lightPos = { x: 0, y: 0 };
  private lightK = { v: 0 };
  // wind (cosmetic)
  private bed: Bed | null = null;
  private bedTry = 0;
  private gust = { phase: 'idle' as GustPhase, t: 0, dur: 0, next: 3 };
  private windLift = 0.3;
  private calm = 0;
  private quiet = 0;
  // places
  private overlook = -1;
  private overlookSeen: boolean[] = [];
  private nearSummitT = 0;
  private onSeat = false;
  private shadowK = { v: 0 };

  constructor() {
    super('Mountain');
  }

  override init(data: object): void {
    super.init(data);
    this.phase = 'climb';
    this.via = 'sit';
    this.examineZone = null;
    this.glints = [];
    this.glintA = 0.3;
    this.seatGlowA = 0;
    this.descentMist = [];
    this.glimmer = null;
    this.tunedGlimpse = false;
    this.light = null;
    this.lightMode = 'none';
    this.lightK = { v: 0 };
    this.bed = null;
    this.bedTry = 0;
    this.gust = { phase: 'idle', t: 0, dur: 0, next: 3 };
    this.windLift = 0.3;
    this.calm = 0;
    this.quiet = 0;
    this.overlook = -1;
    this.overlookSeen = [];
    this.nearSummitT = 0;
    this.onSeat = false;
    this.shadowK = { v: 0 };
  }

  override create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      audio.duck('ambience', 1, 1);
      audio.duck('music', 1, 1);
      this.petals?.destroy();
    });
    super.create();
  }

  // ------------------------------------------------------------ the trail
  private sample(x: number): [number, number] {
    const path = this.P.path;
    const step = path.length > 1 ? path[1][0] - path[0][0] : 5;
    const fx = Phaser.Math.Clamp((x - path[0][0]) / step, 0, path.length - 1);
    const i = Math.min(path.length - 2, Math.floor(fx));
    const t = fx - i;
    const a = path[i];
    const b = path[i + 1];
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  /** Band centre at world x. */
  pathY(x: number): number {
    return this.sample(x)[0];
  }

  /** Average grade over a stride (ignores single ledges). */
  private grade(x: number): number {
    return (this.pathY(x + 60) - this.pathY(x - 60)) / 120;
  }

  private altitude(x: number): number {
    const base = this.P.path[0][1];
    return Phaser.Math.Clamp((base - this.pathY(x)) / Math.max(1, base - this.P.summit.y), 0, 1);
  }

  protected override bandAt(x: number): [number, number] {
    if (!this.P) return super.bandAt(x);
    const [c, h] = this.sample(x);
    return [c - h, c + h];
  }

  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    let nx = Phaser.Math.Clamp(x, 30, this.layout.width - 30);
    // the descent stays in cloud until the summit has been understood
    if (!this.exitOpen && nx > this.P.gateX) nx = Math.max(Math.min(px, this.P.gateX), this.P.gateX);
    // feet follow the ledges: keep the same place across the band while walking along it
    const [a0, b0] = this.bandAt(px);
    const [a1, b1] = this.bandAt(nx);
    const f = Phaser.Math.Clamp((py - a0) / Math.max(1, b0 - a0), 0, 1);
    const ny = a1 + f * (b1 - a1) + (y - py);
    return { x: nx, y: Phaser.Math.Clamp(ny, a1, b1) };
  }

  protected material(x: number): Material {
    if (x < 400 || x > 2260) return 'grass';
    // bare rock where the trail steps (a steep stride), earth on the level stretches
    return Math.abs(this.grade(x)) > 0.12 || (x > this.P.summit.x0 && x < this.P.gateX) ? 'stone' : 'dirt';
  }

  // ------------------------------------------------------------ setup
  protected setup(): void {
    const pts = (this.layout.points ?? {}) as Partial<MountainPoints>;
    const def = defaultPoints(this.layout.width);
    this.P = { ...def, ...pts } as MountainPoints;
    if (!Array.isArray(this.P.path) || this.P.path.length < 2) this.P.path = def.path;
    const P = this.P;
    // the fallback descent has no heights yet: follow the trail
    if (P.descent.some(([, y]) => y === 0)) P.descent = P.descent.map(([x]) => [x, this.pathY(x) - 30]);
    const Q = this.Q;
    const reduced = settings.data.reducedMotion;

    this.player.y = this.pathY(this.player.x);
    this.rig.followY = 1;
    this.vistaAllowed = false;
    this.exitOpen = false;

    // the river glinting far below (far layer anchors)
    P.glints.pts.forEach(([lx, ly], i) => {
      const img = this.add.image(0, 0, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0c4).setDepth(10.6).setAlpha(0);
      this.glints.push({ img, lx, ly, ph: i * 2.1 });
    });

    // a faint warm light far ahead, as if waiting above the summit (sinks into the sun's glow)
    this.glimmer = this.warmLight(0, 0, { size: 46, depth: 12, pulse: 0.3, intensity: 0, period: 3.8 });

    // wind: petals, cloud wisps, pine needles, grass; the threads, the constellation, the long shadow
    this.petals = new Petals(this, Q, P.shrubs, P.guide, P.descent.map(([x, y]) => ({ x, y })));
    this.wisps = new CloudWisps(this, Q, reduced ? 4 : 7);
    this.sprigs = new Sprigs(this, P.sprigs);
    this.tufts = new Tufts(this, P.tufts);
    this.threads = new Threads(this, P.threads);
    this.constellation = new Constellation(this, Q, 4);
    this.shadow = new LongShadow(this, this.player, TRAVELLER_HEIGHT / (96 * Q * SPRITE_OVERSAMPLE));

    // a patch of warm sun on the flat rock (environmental hint while lingering)
    this.seatGlow = this.add
      .image(P.seat.x + 6, P.seat.y - P.seat.seat - 4, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffdcaa)
      .setScale(1.3 / Q, 0.3 / Q)
      .setAlpha(0)
      .setDepth(44.2);

    // drifting motes; a few petals carried up from the forest
    this.particles.wind = -30;
    this.particles.setPetals(reduced ? 1 : 3);
    // the descent is in cloud until the summit is understood
    for (let x = P.gateX + 30; x <= P.gateX + 390; x += 90) {
      const ms = this.particles.mist(x, this.pathY(x) - 24, 2, 100, 0.9, 0.66, 56);
      ms.forEach((m) => (m.converges = false));
      this.descentMist.push(...ms);
    }
    // the valley's mist at the exit
    this.particles.mist(P.exitMist.x, P.exitMist.y - 30, 4, 220, 1.3, 0.45, 57).forEach((m) => (m.converges = false));

    // ---- the summit discovery: Sit on the flat rock, Examine the view, or stay 3 s
    this.summitFound = new Discovery(this, {
      id: 'mountain-summit',
      zone: { x0: P.summit.x0, x1: P.gateX + 10 },
      verb: LINES.verbs.sit,
      verbAt: { x: P.seat.x, y: P.seat.y + 2, r: 84 },
      name: MOUNTAIN_TEXT.seatName,
      hint: MOUNTAIN_TEXT.hintSummit,
      assistAt: { x: P.seat.x, y: P.seat.y + 2 },
      onProgress: (t) => (this.quiet = t),
      onStart: (how) => this.summitReveal(how),
      restore: () => this.restoreSolved(),
    });
    this.examineZone = this.interact.add({
      id: 'mountain-lookout',
      x: P.lookout.x,
      y: P.lookout.y,
      r: 64,
      label: LINES.verbs.examine,
      promptY: P.lookout.y - 66,
      enabled: true,
      onInteract: () => {
        if (this.summitFound.resolved) return;
        this.via = 'examine';
        this.summitFound.start('verb');
      },
    });

    // accessible route: Climb to the summit · Sit on the flat rock · Continue to the valley
    const cont = this.continueAction();
    this.registerA11y([
      {
        label: MOUNTAIN_TEXT.a11yClimb,
        when: () => this.player.x < P.summit.x0 - 20 && !this.transitioning,
        run: () => this.autoWalkTo(P.seat.x - 110),
      },
      {
        label: MOUNTAIN_TEXT.a11ySit,
        when: () => !this.summitFound.resolved,
        run: async () => {
          if (Math.abs(this.player.x - P.seat.x) > 60) await this.autoWalkTo(P.seat.x, P.seat.y + 2);
          this.via = 'sit';
          this.summitFound.start('verb');
        },
      },
      ...(cont ? [cont] : []),
    ]);

    this.placeFar(0);
  }

  protected override onEnter(): void {
    this.tryBed();
    audio.setWind(0.05);
    // after the chapter description: what has stayed from an earlier visit
    if (this.summitFound.done) this.time.delayedCall(4500, () => services.overlay.describe(MOUNTAIN_TEXT.srRestored));
  }

  private tryBed(): void {
    if (this.bed) return;
    this.bed = audio.addBed('ambience', gustBed);
  }

  // ------------------------------------------------------------ completed state
  /** Reload / revisit after the reveal: the petals flow down, the cloud has parted, the light waits by the rock. */
  private restoreSolved(): void {
    const P = this.P;
    this.exitOpen = true;
    this.petals.turn = 1;
    this.partMist(true);
    this.light = this.warmLight(P.seat.x - 58, P.seat.y - 8, { size: 64, depth: 49.5, pulse: 0.22, intensity: 0.55 });
    this.lightPos = { x: P.seat.x - 58, y: P.seat.y - 8 };
    this.lightK.v = 0.55;
    this.lightMode = 'waiting';
    if (this.examineZone) this.examineZone.enabled = false;
  }

  // ------------------------------------------------------------ the reveal
  private wait(ms: number): Promise<void> {
    return new Promise((r) => this.time.delayedCall(ms, () => r()));
  }

  /** Walk onto the flat rock and sit (Sit / Show the way). */
  private async sitOnRock(): Promise<void> {
    const B = this.P.seat;
    if (Math.abs(this.player.x - B.x) > 6 || Math.abs(this.player.y - (B.y + 1)) > 4) {
      const ok = await this.autoWalkTo(B.x, B.y + 1);
      if (!ok || !this.sys.isActive()) return;
    }
    const pl = this.player;
    // let the last step settle before sitting (moving clears `sitting`)
    for (let i = 0; i < 12 && pl.speed > 4; i++) await this.wait(50);
    if (!this.sys.isActive() || this.inputState.active) return;
    pl.vx = pl.vy = 0;
    pl.facing = 1;
    pl.sitting = true;
    this.onSeat = true;
    const seatTop = B.y - B.seat - 3;
    const hop = Math.max(0, pl.y - seatTop);
    if (settings.data.reducedMotion) pl.hop = hop;
    else this.tweens.add({ targets: pl, hop, duration: 360, ease: 'Sine.easeOut' });
  }

  /** Discovery onStart: a response within a second; resolves when the descent is open. */
  private async summitReveal(how: StartHow): Promise<void> {
    const reduced = settings.data.reducedMotion;
    this.phase = 'reveal';
    if (this.examineZone) this.examineZone.enabled = false;
    services.overlay.hint(null);
    // within a second: the wind falls still, the shadow deepens, the frame begins to widen
    this.calm = 1;
    audio.duck('ambience', 0.3, 1.2);
    audio.duck('music', 0.7, 1.5);
    this.tweens.add({ targets: this.shadowK, v: 1, duration: reduced ? 400 : 1600, ease: 'Sine.easeInOut' });
    if (!reduced) this.rig.targetZ = SUMMIT_ZOOM;
    this.rig.targetOffsetX = (640 - SUMMIT_SCREEN_X) / SUMMIT_ZOOM;
    // keep the sky quiet for the constellation
    this.cosmicSky?.defer(40);
    // the cloud over the descent thins at once (it parts fully when the petals turn)
    for (const m of this.descentMist) {
      const a = Math.min(m.baseAlpha, 0.3);
      this.tweens.add({ targets: m, baseAlpha: a, alpha: a, duration: reduced ? 400 : 2400, ease: 'Sine.easeInOut' });
    }
    const sit = how === 'assist' || (how === 'verb' && this.via === 'sit');
    if (how === 'verb' && this.via === 'examine') services.overlay.caption(MOUNTAIN_TEXT.capExamine, 3200);
    this.via = 'sit';
    if (sit) await this.sitOnRock();
    if (!this.sys.isActive()) return;
    await this.wait(sit ? 300 : 650);

    // a faint warm light beside the traveller's shadow
    const pl = this.player;
    this.lightPos = { x: pl.x - 58, y: pl.y - 10 };
    this.light = this.warmLight(this.lightPos.x, this.lightPos.y, { size: 66, depth: 49.5, pulse: 0.22, intensity: 0 });
    this.lightMode = 'follow';
    this.lightK.v = 0;
    this.tweens.add({ targets: this.lightK, v: 0.9, duration: reduced ? 700 : 2200, ease: 'Sine.easeOut' });
    audio.play('sfx', lightAppears);
    this.motif('soft', this.lightPos.x, { trigger: 'the light beside your shadow (summit reveal)', wait: 4 });
    this.time.delayedCall(500, () => services.overlay.caption(MOUNTAIN_TEXT.capLightNear, 4800));
    this.tweens.add({ targets: this.threads, boost: 1, duration: 1400, yoyo: true, hold: 2600, ease: 'Sine.easeInOut' });
    await this.wait(2400);
    if (!this.sys.isActive()) return;

    // the familiar constellation, briefly, above the ridge
    void this.constellation.show(reduced);
    services.overlay.describe(MOUNTAIN_TEXT.srConstellation);
    await this.wait(2800);
    if (!this.sys.isActive()) return;
    void services.overlay.clue(MOUNTAIN_TEXT.clue);
    await this.wait(3200);
    if (!this.sys.isActive()) return;

    // the petals turn toward the valley; the cloud on the descent parts
    audio.play('sfx', petalsTurn);
    services.overlay.caption(MOUNTAIN_TEXT.capPetals, 4200);
    this.tweens.add({ targets: this.petals, turn: 1, duration: reduced ? 600 : 3200, ease: 'Sine.easeInOut' });
    this.partMist(reduced);
    this.exitOpen = true;
    this.calm = 0.5;
    audio.duck('ambience', 0.7, 6);
    audio.duck('music', 1, 8);
    await this.wait(reduced ? 600 : 1800);
    this.phase = 'done';
  }

  private partMist(instant: boolean): void {
    for (const m of this.descentMist) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      if (instant) {
        m.ay -= 80;
        m.baseAlpha = m.alpha = 0.1;
      } else {
        this.tweens.add({
          targets: m,
          ay: m.ay - 60 - Math.random() * 50,
          ax: m.ax + dir * 70,
          baseAlpha: 0.1,
          alpha: 0.1,
          duration: 5200,
          ease: 'Sine.easeInOut',
        });
      }
    }
  }

  // ------------------------------------------------------------ far plane
  /** A point painted in a parallax layer (layer coords) → world coords right now. */
  private layerToWorld(lx: number, ly: number, sf: number): { x: number; y: number } {
    return { x: this.rig.D * (1 - sf) + lx, y: ly };
  }

  private placeFar(dt: number): void {
    const Q = this.Q;
    const px = this.player.x;
    const t = this.sceneTime;
    const sx0 = this.P.summit.x0;
    // the glimmer: high ahead at first, sinking toward the sun, gone on the last ledges
    if (this.glimmer) {
      const u = Phaser.Math.Clamp(px / (sx0 - 100), 0, 1);
      const sx = Phaser.Math.Linear(1135, this.P.sun.x + 34, u);
      const sy = Phaser.Math.Linear(176, this.P.sun.y - 10, u ** 1.4);
      const p = this.layerToWorld(sx, sy, 0);
      const fade = 1 - Phaser.Math.Clamp((px - (sx0 - 340)) / 300, 0, 1);
      const want = this.summitFound.resolved || this.phase !== 'climb' ? 0 : 0.85 * fade;
      this.glimmer.intensity += (want - this.glimmer.intensity) * Math.min(1, dt * 1.5);
      this.glimmer.setPosition(p.x, p.y);
      // its first glimpse (as the veil lifts): the familiar tune, faintly; the summit has its own
      if (!this.tunedGlimpse && this.entered && !this.transitioning && this.sceneTime > 1.6) {
        if (this.summitFound.resolved) this.tunedGlimpse = true;
        else if (this.glimmer.intensity > 0.4 && this.inView(p.x, p.y) && audio.motifWait() === 0) {
          this.tunedGlimpse = this.motif('faint', p.x, { trigger: 'the light waiting above the summit (first glimpse)' });
        }
      }
    }
    // the river glints far below
    const atView = this.overlook >= 0 || this.phase === 'reveal' || this.phase === 'done' || (this.phase === 'summit' && px < this.P.gateX);
    const want = atView ? 0.9 : 0.4;
    this.glintA += (want - this.glintA) * Math.min(1, dt * 0.8);
    for (const g of this.glints) {
      const p = this.layerToWorld(g.lx, g.ly, this.P.glints.sf);
      const tw = 0.6 + 0.4 * Math.sin(t * 2.1 + g.ph) * Math.sin(t * 0.7 + g.ph * 2);
      g.img.setPosition(p.x, p.y).setScale(0.9 / Q, 0.24 / Q).setAlpha(this.glintA * tw * 0.8);
    }
    // the constellation lives in the fixed sky layer
    const c = this.layerToWorld(BADGE_AT.x, BADGE_AT.y, 0);
    this.constellation.update(t, c.x, c.y, 1);
  }

  // ------------------------------------------------------------ wind (cosmetic only)
  private gustLevel(): number {
    const G = this.gust;
    if (G.phase === 'rise') return Phaser.Math.Easing.Sine.InOut(G.t / G.dur);
    if (G.phase === 'hold') return 1;
    if (G.phase === 'fade') return 1 - Phaser.Math.Easing.Sine.InOut(G.t / G.dur);
    return 0;
  }

  private updateWind(dt: number): void {
    const G = this.gust;
    if (G.phase === 'idle') {
      G.next -= dt;
      if (G.next <= 0) Object.assign(G, { phase: 'rise', t: 0, dur: 1.3 });
    } else {
      G.t += dt;
      if (G.t >= G.dur) {
        if (G.phase === 'rise') Object.assign(G, { phase: 'hold', t: 0, dur: 1.6 + Math.random() * 1.4 });
        else if (G.phase === 'hold') Object.assign(G, { phase: 'fade', t: 0, dur: 1.8 });
        else Object.assign(G, { phase: 'idle', t: 0, next: 5 + Math.random() * 6 });
      }
    }
    const alt = this.altitude(this.player.x);
    // the summit is quiet until it has been understood (and stilling there quiets it further)
    let calmWant = this.calm;
    if (this.phase === 'summit' && !this.summitFound.resolved) calmWant = Math.max(0.8, this.quiet);
    if (this.phase === 'done' || this.summitFound.done) calmWant = this.player.x > this.P.summit.x0 - 80 && this.player.x < this.P.gateX + 60 ? 0.5 : 0;
    if (this.phase === 'reveal') calmWant = 1;
    this.calm += (calmWant - this.calm) * Math.min(1, dt * 1.5);
    const free = 1 - this.calm;
    const gl = this.gustLevel() * free;
    const target = (0.22 + 0.22 * alt + 0.7 * this.gustLevel()) * free + 0.02;
    this.windLift += (target - this.windLift) * Math.min(1, dt * (target > this.windLift ? 2.4 : 1.2));
    this.petals.wind = this.windLift;
    this.bed?.setLevel?.(gl * 0.8);
    this.particles.wind = -(20 + 40 * alt + 220 * gl) * free;
    audio.setWind((0.03 + 0.05 * alt) * (1 - 0.8 * this.calm));
  }

  // ------------------------------------------------------------ the light beside the shadow
  private updateLight(dt: number): void {
    const L = this.light;
    if (!L) return;
    const pl = this.player;
    const P = this.P;
    if (this.lightMode === 'waiting' && Math.abs(pl.x - P.seat.x) < 300) {
      this.lightMode = 'follow';
      this.tweens.add({ targets: this.lightK, v: 0.85, duration: 1500 });
    }
    if (this.lightMode === 'follow') {
      const bob = settings.data.reducedMotion ? 0 : Math.sin(this.sceneTime * 1.3) * 2.5;
      const tx = pl.x - 58;
      const k = Math.min(1, dt * (pl.speed > 10 ? 2.6 : 1.4));
      this.lightPos.x += (tx - this.lightPos.x) * k;
      // keep the same height above the ground as the traveller's feet, on the shadow's side
      const ty = this.pathY(this.lightPos.x) + (pl.y - this.pathY(pl.x)) - 10 + bob;
      this.lightPos.y += (ty - this.lightPos.y) * k;
    }
    // it fades into the valley mist with them
    const fadeOut = 1 - Phaser.Math.Clamp((pl.x - (this.layout.exit.x - 220)) / 200, 0, 0.6);
    L.intensity = this.lightK.v * fadeOut;
    L.setPosition(this.lightPos.x, this.lightPos.y).setDepth(pl.root.depth - 0.003);
  }

  // ------------------------------------------------------------ places
  private updatePlaces(dt: number): void {
    const pl = this.player;
    const P = this.P;
    const reduced = settings.data.reducedMotion;
    // the summit
    if (this.phase === 'climb' && pl.x >= P.summit.x0) {
      if (this.summitFound.resolved) this.phase = 'done';
      else {
        this.phase = 'summit';
        services.overlay.caption(MOUNTAIN_TEXT.capSummitQuiet, 4000);
        audio.duck('ambience', 0.45, 2.5);
        audio.duck('music', 0.6, 2.5);
      }
    }
    // overlooks: an optional pause with a view
    const still = this.stillness.stillFor;
    let at = -1;
    P.overlooks.forEach((o, i) => {
      if (pl.x >= o.x0 && pl.x <= o.x1) at = i;
    });
    if (this.overlook < 0 && at >= 0 && still >= 2 && this.phase === 'climb') {
      this.overlook = at;
      if (!reduced) this.rig.targetZ = OVERLOOK_ZOOM;
      if (!this.overlookSeen[at]) {
        this.overlookSeen[at] = true;
        services.overlay.caption(at === 0 ? MOUNTAIN_TEXT.capOverlook1 : MOUNTAIN_TEXT.capOverlook2, 4200);
      }
    } else if (this.overlook >= 0 && (at !== this.overlook || still < 0.05)) {
      this.overlook = -1;
      if (this.phase === 'climb') this.rig.targetZ = BASE_ZOOM;
    }
    // world hint while lingering at the summit: warm sun pools on the flat rock
    const lingering = this.phase === 'summit' && !this.summitFound.resolved && pl.x >= P.summit.x0;
    this.nearSummitT = lingering ? this.nearSummitT + dt : 0;
    const want = this.nearSummitT > 6 ? 0.34 + (reduced ? 0 : 0.1 * Math.sin(this.sceneTime * 1.4)) : 0;
    this.seatGlowA += (want - this.seatGlowA) * Math.min(1, dt * 1.2);
    this.seatGlow.setAlpha(this.seatGlowA);
    // examine prompt only while the summit is unresolved
    if (this.examineZone) this.examineZone.enabled = !this.summitFound.resolved;
    // off the rock as soon as they move
    if (this.onSeat && (pl.speed > 6 || !pl.sitting)) {
      this.onSeat = false;
      this.tweens.killTweensOf(pl);
      pl.hop = 0;
    }
  }

  protected override onStillEnd(): void {
    super.onStillEnd();
    if (this.phase !== 'reveal') {
      this.rig.targetZ = BASE_ZOOM;
      this.rig.targetOffsetX = 0;
    }
  }

  // ------------------------------------------------------------ loop
  protected sceneUpdate(dt: number): void {
    const pl = this.player;
    const reduced = settings.data.reducedMotion;
    // a tap anywhere up (or down) the slope means "walk there along the trail"
    const tap = this.inputState.tapTarget;
    if (tap) {
      const [a, b] = this.bandAt(tap.x);
      tap.y = Phaser.Math.Clamp(tap.y, a, b);
    }
    if (!this.bed) {
      this.bedTry -= dt;
      if (this.bedTry <= 0) {
        this.bedTry = 1;
        this.tryBed();
      }
    }
    // a little slower climbing the ledges, never stopped
    const gr = this.grade(pl.x);
    const dir = pl.vx !== 0 ? Math.sign(pl.vx) : pl.facing;
    const uphill = gr * dir < 0;
    pl.maxSpeed = 150 * (1 - Math.min(uphill ? 0.26 : 0.15, Math.abs(gr) * (uphill ? 1.5 : 0.9)));

    this.updatePlaces(dt);
    this.updateWind(dt);
    this.updateLight(dt);

    this.placeFar(dt);
    const view = this.rig.view();
    const wind01 = Phaser.Math.Clamp((this.windLift - 0.2) / 0.9, 0, 1);
    this.petals.update(dt, view, reduced);
    this.wisps.update(dt, this.sceneTime, this.rig.D, wind01, reduced);
    this.sprigs.draw(this.sceneTime, wind01, view, reduced);
    this.tufts.draw(this.sceneTime, this.windLift, view);
    this.threads.update(dt, reduced);
    this.shadow.boost = this.shadowK.v;
    this.shadow.update((this.pathY(pl.x - 34) - this.pathY(pl.x + 6)) / 40);
  }

  override goTo(next: Parameters<WorldScene['goTo']>[0], data: Parameters<WorldScene['goTo']>[1] = {}): void {
    if (this.transitioning) return;
    // hand the next world full volumes
    audio.duck('ambience', 1, 2);
    audio.duck('music', 1, 2);
    super.goTo(next, data);
  }

  protected override debugText(): string {
    const G = this.gust;
    return `${super.debugText()}\nphase ${this.phase}  gust ${G.phase} lift ${this.windLift.toFixed(2)} calm ${this.calm.toFixed(2)}  overlook ${this.overlook}\nalt ${this.altitude(this.player.x).toFixed(2)}  maxV ${this.player.maxSpeed.toFixed(0)}  light ${this.lightMode}  summit ${this.summitFound?.state}`;
  }
}
