/**
 * Mountain of Echoes (GDD §4, board 02 top; v2.1: docs/CHANGES-v2.1.md; v2.2: docs/CHANGES-v2.2.md point 4).
 *
 * Cosmic day: the shared deep-blue sky with the Milky Way over a peach-gold horizon band,
 * a low sun half hidden by the far range, and a lit, saturated mountainside. Nothing built:
 * a natural rocky trail climbs in rock ledges past weathered boulders, windswept pines and
 * flowering shrubs, with two small overlooks (rock shelves; stand still there and the frame
 * widens a little). High in the sky ahead a faint warm light seems to wait above the summit.
 *
 * v2.2 flow:
 *   - the older traveller beside the trail as the climb begins (WorldScene.addNpc), seen ahead
 *     from the spawn; he speaks once the traveller is within 150 px (~4 s of walking): "...The
 *     wind is strong today. Let it pass."
 *   - the climb is hard, like v1: EXACTLY TWO gusts (layout.points.gusts: at x 960 and 1240),
 *     each telegraphed 1.5 s ahead (grass and pines lean, petals and dust streak, the wind
 *     sound rises; caption "a gust of wind is coming"). Walking into a gust pushes the traveller
 *     back a little (≤ 64 px); standing still, they crouch and it passes. No failure.
 *   - the summit is in cloud. The trail ends at the lip of the massif (edgeX): walking on stops
 *     there, a pebble tumbles over into the cloud and the traveller steps back a little. After
 *     ~1 s at the edge (or Sit, or 3 s still anywhere on the summit) the traveller sits.
 *   - the Revelation 'mountain-summit' (core/Revelation.ts):
 *       Hush    2 s     the wind dies away; the camera eases toward the view
 *       Unfold  ~7.9 s  the small warm light beside the traveller grows prominent (0.4 s), the
 *                       cloud around the summit clears slowly (from 1.8 s, ~6 s): the vast view
 *                       opens; the peak (the tune) at 7.4 s
 *       Wonder  2.5 s
 *       Words           "You came a long way." · "Were you ever far from it?" (shared pacing:
 *                       control returns ~0.6 s after the last beat is in; the words hold and fade)
 *       Release         0.8 s later the light lifts (1 s), circles the traveller once (3.2 s),
 *                       touches their chest (1.1 s), rests (0.6 s), then (1.6 s out over the lip)
 *                       floats ahead down the far side (the descent the cloud hid), waiting and
 *                       bobbing when they lag, leaving a faint trail; following it to the exit
 *                       changes the scene.
 *   Restore (reload after the summit): the cloud is gone, the traveller stands a few steps from
 *   the lip and the light waits at the top of the way down.
 *
 * Walk (150 px/s, a little slower uphill): spawn 90 → the older traveller 740 (he speaks from
 * ~590, ~4 s) → overlook 1 ~850 → gust 1 at 960 → gust 2 at 1240 → overlook 2 ~1385 → summit 1690 → the lip 1990
 * (the walk stops at 1982) → after the summit: the descent → exit 2330 (~3 s).
 *
 * Layout: layout.points.path = [x, yCentre, halfDepth] every 5 px (the art paints every
 * ledge from the same samples, so the feet step up each one).
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { gustBed, lightAppears, lightTouches, pebbleFall } from '../audio/synths/mountain';
import { BASE_ZOOM } from '../core/CameraRig';
import type { CosmicOpts } from '../core/CosmicSky';
import { Discovery } from '../core/Discovery';
import type { Mote } from '../core/Particles';
import { SPRITE_OVERSAMPLE, TRAVELLER_HEIGHT } from '../core/Player';
import type { RevelationRun } from '../core/Revelation';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { loadSprite } from '../core/SvgLayerLoader';
import type { WarmLight } from '../core/WarmLight';
import { currentScene, WorldScene } from '../core/WorldScene';
import { LINES } from '../data/lines';
import { MOUNTAIN_TEXT } from '../data/text/mountain';
import { assetBase, type Pt } from '../data/worlds';
import { LongShadow, Threads, Tufts, type TuftDef } from './mountain/Foliage';
import { Petals, type PetalSource } from './mountain/Petals';
import { CloudWisps, Sprigs, Streaks, type SprigDef } from './mountain/Wind';

// ------------------------------------------------------------------ data
interface MountainPoints {
  /** [x, yCentre, halfDepth] every 5 px */
  path: [number, number, number][];
  summit: { x0: number; x1: number; y: number };
  /** the lip: the walk stops here until the summit is understood */
  edgeX: number;
  /** the older traveller at the foot of the climb */
  npc: Pt;
  /** world x where each of the two gusts gathers */
  gusts: number[];
  /** the bank of cloud over the far side (mountain/cloud.svg): world top-left + size */
  cloud: { x: number; y: number; w: number; h: number };
  /** the light's way down the descent (world px, ~34 px above the feet) */
  lead: [number, number][];
  overlooks: { x0: number; x1: number; y: number }[];
  /** flowering shrubs whose petals carry the wind */
  shrubs: PetalSource[];
  /** the small blossom tree at the lip */
  guide: PetalSource;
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
    [1990 * k, 312],
    [2215 * k, 556],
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
  const yAt = (x: number) => path[Math.min(path.length - 1, Math.max(0, Math.round(x / 5)))][1];
  const lead: [number, number][] = [];
  for (let x = 1982 * k; x <= 2430 * k; x += 10) lead.push([x, yAt(x) - 34]);
  const descent: [number, number][] = [];
  for (let x = 2030 * k; x <= 2330 * k; x += 30) descent.push([x, yAt(x) - 30]);
  return {
    path,
    summit: { x0: 1690 * k, x1: 1990 * k, y: 310 },
    edgeX: 1982 * k,
    npc: { x: 740 * k, y: 506 },
    gusts: [960 * k, 1240 * k],
    cloud: { x: 1990 * k, y: 280, w: 780, h: 470 },
    lead,
    overlooks: [],
    shrubs: [],
    guide: { x: 1944 * k, y: 240, r: 30 },
    descent,
    threads: [],
    tufts: [],
    sprigs: [],
    glints: { sf: 0.12, pts: [] },
    sun: { x: 1004, y: 366 },
    exitMist: { x: 2330 * k, y: 548 },
  };
}

const OVERLOOK_ZOOM = 1.0;
/** each gust: gathering (the telegraph), blowing, easing off (s) */
const GUST_WARN = 1.5;
const GUST_BLOW = 2.8;
const GUST_FADE = 1.6;
/** a gust pushes a traveller walking into it back at most this far (design px), at this speed */
const PUSH_CAP = 64;
const PUSH_SPEED = 54;
/** seconds at the lip before the traveller sits on their own */
const EDGE_SIT_AFTER = 1.0;
/** the light: warm ivory, its halo */
const LIGHT_SIZE = 78;

type Phase = 'climb' | 'summit' | 'reveal' | 'done';
type GustPhase = 'wait' | 'warn' | 'blow' | 'fade' | 'done';
type GlowMode = 'none' | 'beside' | 'lift' | 'circle' | 'touch' | 'rest' | 'out' | 'lead' | 'fadeTo';

interface Gust {
  at: number;
  phase: GustPhase;
  t: number;
  pushed: number;
  crouched: boolean;
}

interface TrailMote {
  img: Phaser.GameObjects.Image;
  life: number;
  max: number;
  a: number;
}

export class MountainScene extends WorldScene {
  readonly world = 'mountain' as const;
  readonly soundscape = 'mountain' as const;
  override readonly stillThreshold = 3;
  protected override cosmic: CosmicOpts = { twinkle: 1 };

  private P!: MountainPoints;
  private phase: Phase = 'climb';
  private summitFound!: Discovery;
  // scenery
  private petals!: Petals;
  private wisps!: CloudWisps;
  private sprigs!: Sprigs;
  private tufts!: Tufts;
  private shadow!: LongShadow;
  private threads!: Threads;
  private streaks!: Streaks;
  private glints: { img: Phaser.GameObjects.Image; lx: number; ly: number; ph: number }[] = [];
  private glintA = 0.3;
  private descentMist: Mote[] = [];
  private summitMist: Mote[] = [];
  // the cloud around the summit: a haze veiling the view (behind the ground), a bank over the far side
  private fogVeil: Phaser.GameObjects.Image | null = null;
  private fog = { v: 1 };
  private cloudBank: Phaser.GameObjects.Image | null = null;
  private cloud = { v: 1, dy: 0 };
  // the faint light far ahead during the climb
  private glimmer: WarmLight | null = null;
  // the warm light beside the traveller (the revelation), then leading the way down
  private light: WarmLight | null = null;
  private aura: Phaser.GameObjects.Image | null = null;
  private lightK = { v: 0, aura: 0 };
  private glow = { mode: 'none' as GlowMode, t: 0, x: 0, y: 0, fx: 0, fy: 0, leadX: 0, wait: 0, trailAcc: 0 };
  private trail: TrailMote[] = [];
  private chestGlow = { v: 0 };
  // wind
  private bed: Bed | null = null;
  private bedTry = 0;
  private gusts: Gust[] = [];
  private gustGap = 0;
  private windLift = 0.3;
  private calm = 0;
  private pushedNow = false;
  // the lip
  private edgeT = 0;
  private edgeCool = 0;
  private edgeTouched = false;
  private stepBack = 0;
  private edgeSaid = false;
  // places
  private overlook = -1;
  private shadowK = { v: 0 };

  constructor() {
    super('Mountain');
  }

  override init(data: object): void {
    super.init(data);
    this.phase = 'climb';
    this.glints = [];
    this.glintA = 0.3;
    this.descentMist = [];
    this.summitMist = [];
    this.fogVeil = null;
    this.fog = { v: 1 };
    this.cloudBank = null;
    this.cloud = { v: 1, dy: 0 };
    this.glimmer = null;
    this.light = null;
    this.aura = null;
    this.lightK = { v: 0, aura: 0 };
    this.glow = { mode: 'none', t: 0, x: 0, y: 0, fx: 0, fy: 0, leadX: 0, wait: 0, trailAcc: 0 };
    this.trail = [];
    this.chestGlow = { v: 0 };
    this.bed = null;
    this.bedTry = 0;
    this.gusts = [];
    this.gustGap = 0;
    this.windLift = 0.3;
    this.calm = 0;
    this.pushedNow = false;
    this.edgeT = 0;
    this.edgeCool = 0;
    this.edgeTouched = false;
    this.stepBack = 0;
    this.edgeSaid = false;
    this.overlook = -1;
    this.shadowK = { v: 0 };
  }

  override create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      audio.duck('ambience', 1, 1);
      audio.duck('music', 1, 1);
      this.petals?.destroy();
      this.streaks?.destroy();
      this.trail.forEach((m) => m.img.destroy());
      this.trail = [];
      // the summit's cloud is this world's alone: free it once the display list is gone
      const textures = this.textures;
      window.setTimeout(() => currentScene()?.world !== 'mountain' && textures.exists('qm:mtcloud') && textures.remove('qm:mtcloud'), 0);
    });
    super.create();
  }

  private get reduced(): boolean {
    return settings.data.reducedMotion;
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

  /** The light's way down, at world x (~34 px above the feet). */
  private leadY(x: number): number {
    const L = this.P.lead;
    if (L.length < 2) return this.pathY(x) - 34;
    if (x <= L[0][0]) return L[0][1];
    for (let i = 1; i < L.length; i++) {
      if (x <= L[i][0]) {
        const u = (x - L[i - 1][0]) / Math.max(1e-3, L[i][0] - L[i - 1][0]);
        return L[i - 1][1] + (L[i][1] - L[i - 1][1]) * u;
      }
    }
    return L[L.length - 1][1];
  }

  protected override bandAt(x: number): [number, number] {
    if (!this.P) return super.bandAt(x);
    const [c, h] = this.sample(x);
    return [c - h, c + h];
  }

  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    let nx = Phaser.Math.Clamp(x, 30, this.layout.width - 30);
    // the summit ends at the lip until it has been understood
    if (!this.exitOpen && nx > this.P.edgeX) nx = Math.max(Math.min(px, this.P.edgeX), Math.min(nx, this.P.edgeX));
    // feet follow the ledges: keep the same place across the band while walking along it
    const [a0, b0] = this.bandAt(px);
    const [a1, b1] = this.bandAt(nx);
    const f = Phaser.Math.Clamp((py - a0) / Math.max(1, b0 - a0), 0, 1);
    const ny = a1 + f * (b1 - a1) + (y - py);
    return { x: nx, y: Phaser.Math.Clamp(ny, a1, b1) };
  }

  /**
   * The traveller's own movement (wraps the base constraint; taps and Show the way project through
   * `constrain` alone): a gust slows and pushes back a traveller walking into it; the step back from
   * the lip; reaching past the lip.
   */
  private moveConstrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    const dt = Math.min(0.05, this.game.loop.delta / 1000);
    let wantX = x;
    this.pushedNow = false;
    if (this.stepBack > 0) {
      // a small step back from the edge (whatever the input): toward a point ~12 px back, never further
      const back = this.P.edgeX - 12;
      wantX = px > back ? Math.max(back, px - 36 * dt) : px;
    } else {
      const g = this.gustForce();
      const G = this.activeGust();
      const into = this.inputState?.active && this.inputState.move.x > 0.1;
      if (G && g > 0.04 && x > px && (into || this.autoWalking)) {
        // walking into the gust: little headway (Show the way / the accessible route keep a slow,
        // steady pace: the auto-walk gives up below ~5 px/s, and the traveller adopts this speed)…
        wantX = px + (x - px) * (1 - (this.autoWalking ? 0.45 : 0.9) * g);
        // …and, walking on against it, a little way back (never under Show the way / the accessible route)
        if (!this.autoWalking && G.pushed < PUSH_CAP) {
          const back = Math.min(PUSH_CAP - G.pushed, PUSH_SPEED * g * dt);
          wantX -= back;
          G.pushed += back;
          this.pushedNow = true;
        }
      }
    }
    if (!this.exitOpen && wantX > this.P.edgeX + 0.5 && this.stepBack <= 0) this.reachEdge();
    return this.constrain(wantX, y, px, py);
  }

  protected material(x: number): Material {
    if (x < 400 || x > 2260) return 'grass';
    // bare rock where the trail steps (a steep stride), earth on the level stretches
    return Math.abs(this.grade(x)) > 0.12 || (x > this.P.summit.x0 && x < this.P.summit.x1) ? 'stone' : 'dirt';
  }

  // ------------------------------------------------------------ setup
  protected setup(): void {
    const pts = (this.layout.points ?? {}) as Partial<MountainPoints>;
    const def = defaultPoints(this.layout.width);
    this.P = { ...def, ...pts } as MountainPoints;
    if (!Array.isArray(this.P.path) || this.P.path.length < 2) this.P.path = def.path;
    if (!Array.isArray(this.P.lead) || this.P.lead.length < 2) this.P.lead = def.lead;
    const P = this.P;
    const Q = this.Q;
    const reduced = this.reduced;

    this.player.y = this.pathY(this.player.x);
    this.player.constrain = (x, y, px, py) => this.moveConstrain(x, y, px, py);
    this.rig.followY = 1;
    this.vistaAllowed = false;
    this.exitOpen = false;

    // the older traveller at the foot of the climb (v2.2 §C)
    // (seen ahead from the spawn; he speaks once the traveller is close, ~4 s of walking, never under the title card)
    this.addNpc(P.npc.x, P.npc.y, MOUNTAIN_TEXT.npc, { near: 150, after: 4 });

    // the river glinting far below (far layer anchors)
    P.glints.pts.forEach(([lx, ly], i) => {
      const img = this.add.image(0, 0, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff0c4).setDepth(10.6).setAlpha(0);
      this.glints.push({ img, lx, ly, ph: i * 2.1 });
    });

    // a faint warm light far ahead, as if waiting above the summit (sinks into the sun's glow)
    this.glimmer = this.warmLight(0, 0, { size: 46, depth: 12, pulse: 0.3, intensity: 0, period: 3.8 });

    // wind: petals, cloud wisps, pine needles, grass, dust; the threads, the long shadow
    this.petals = new Petals(this, Q, P.shrubs, P.guide, P.descent.map(([x, y]) => ({ x, y })));
    this.wisps = new CloudWisps(this, Q, reduced ? 4 : 7);
    this.sprigs = new Sprigs(this, P.sprigs);
    this.tufts = new Tufts(this, P.tufts);
    this.threads = new Threads(this, P.threads);
    this.streaks = new Streaks(this, Q, 1);
    this.shadow = new LongShadow(this, this.player, TRAVELLER_HEIGHT / (96 * Q * SPRITE_OVERSAMPLE));
    this.gusts = (P.gusts ?? []).slice(0, 2).map((at) => ({ at, phase: 'wait' as GustPhase, t: 0, pushed: 0, crouched: false }));

    // drifting motes; a few petals carried up from the forest
    this.particles.wind = -30;
    this.particles.setPetals(reduced ? 1 : 3);

    // the cloud around the summit: a luminous haze veiling the view (behind the summit's rock, in
    // front of the far land; the upper sky stays clear), a bank of cloud over the far side, and a
    // few wisps drifting across the summit itself
    this.makeFogTexture();
    this.fogVeil = this.add.image(0, 0, 'qm:mtfog').setOrigin(0, 0).setDepth(36).setAlpha(0);
    const C = P.cloud;
    void loadSprite(this.textures, 'qm:mtcloud', `${assetBase()}mountain/cloud.svg`, C.w, C.h, this.Q, (ctx) => {
      // fallback: a plain soft bank
      const g = ctx.createLinearGradient(0, 0, 0, C.h);
      g.addColorStop(0, 'rgba(255,240,228,0)');
      g.addColorStop(0.08, 'rgba(250,230,222,0.95)');
      g.addColorStop(1, 'rgba(232,216,234,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, C.w, C.h);
    }).then(() => {
      if (!this.sys.isActive() && !this.sys.isPaused()) return;
      this.cloudBank = this.add.image(C.x, C.y, 'qm:mtcloud').setOrigin(0, 0).setScale(1 / this.Q).setDepth(46).setAlpha(this.cloud.v);
    });
    for (let x = P.edgeX + 40; x <= P.edgeX + 400; x += 90) {
      const ms = this.particles.mist(x, this.pathY(P.edgeX) + 40, 2, 100, 1.1, 0.7, 56);
      ms.forEach((m) => (m.converges = false));
      this.descentMist.push(...ms);
    }
    for (let x = P.summit.x0 + 60; x <= P.edgeX + 60; x += 110) {
      const ms = this.particles.mist(x, this.pathY(x) - 70, 1, 80, 1.4, 0.3, 56);
      ms.forEach((m) => (m.converges = false));
      this.summitMist.push(...ms);
    }
    // the valley's mist at the exit
    this.particles.mist(P.exitMist.x + 60, P.exitMist.y - 30, 4, 200, 1.3, 0.45, 57).forEach((m) => (m.converges = false));

    // ---- the summit: sit at the edge (Sit, ~1 s at the lip, or 3 s still on the summit)
    this.summitFound = new Discovery(this, {
      id: 'mountain-summit',
      zone: { x0: P.summit.x0 + 40, x1: P.edgeX + 10 },
      verb: LINES.verbs.sit,
      verbAt: { x: P.edgeX - 30, y: this.pathY(P.edgeX - 30), r: 130 },
      name: MOUNTAIN_TEXT.edgeName,
      hint: MOUNTAIN_TEXT.hintSummit,
      assistAt: { x: P.edgeX - 16, y: this.pathY(P.edgeX - 16) },
      onStart: () => this.summitRevelation(),
      restore: () => this.restoreSolved(),
    });

    // accessible route: Talk · Climb to the summit · Sit at the edge · Follow the light
    const talk = this.defaultA11y().filter((a) => a.label === LINES.talkTo(LINES.olderTraveller));
    this.registerA11y([
      ...talk,
      {
        label: MOUNTAIN_TEXT.a11yClimb,
        when: () => this.player.x < P.summit.x0 - 20 && !this.summitFound.resolved && !this.transitioning,
        run: () => this.autoWalkTo(P.edgeX - 16),
      },
      {
        label: MOUNTAIN_TEXT.a11ySit,
        when: () => !this.summitFound.resolved,
        run: async () => {
          if (Math.abs(this.player.x - (P.edgeX - 16)) > 60) await this.autoWalkTo(P.edgeX - 16);
          this.summitFound.start('verb');
        },
      },
      {
        label: MOUNTAIN_TEXT.a11yFollow,
        when: () => this.exitOpen && this.summitFound.done && !this.transitioning,
        run: () => this.autoWalkTo(this.layout.exit.x + 40),
      },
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

  /** The haze around the summit: transparent over the upper sky and left of the summit, luminous below and beyond. */
  private makeFogTexture(): void {
    if (this.textures.exists('qm:mtfog')) return;
    const W = 256;
    const H = 256;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const vy = y / (H - 1);
      // clear over the stars (top ~20 %), full from ~45 % down
      const vk = Phaser.Math.Clamp((vy - 0.17) / 0.28, 0, 1);
      const v = vk * vk * (3 - 2 * vk);
      for (let x = 0; x < W; x++) {
        const hx = Phaser.Math.Clamp(x / (W * 0.3), 0, 1);
        const h = hx * hx * (3 - 2 * hx);
        const a = v * h;
        const i = (y * W + x) * 4;
        // peach-ivory air, a little lilac lower down
        img.data[i] = 253 - 14 * vy;
        img.data[i + 1] = 228 - 12 * vy;
        img.data[i + 2] = 214 + 14 * vy;
        img.data[i + 3] = Math.round(255 * a);
      }
    }
    ctx.putImageData(img, 0, 0);
    this.textures.addCanvas('qm:mtfog', c);
  }

  // ------------------------------------------------------------ completed state
  /** Reload / revisit after the summit: the cloud is gone, the traveller near the lip, the light waits to lead. */
  private restoreSolved(): void {
    const P = this.P;
    const pl = this.player;
    this.phase = 'done';
    this.exitOpen = true;
    this.gusts.forEach((g) => (g.phase = 'done'));
    this.clearFog(true);
    pl.x = P.edgeX - 70;
    pl.y = this.pathY(pl.x);
    pl.facing = 1;
    this.calm = 0.5;
    this.ensureLight();
    this.lightK.v = 1;
    this.lightK.aura = 0.25;
    this.glow.leadX = P.edgeX + 60;
    this.glow.x = this.glow.leadX;
    this.glow.y = this.leadY(this.glow.leadX);
    this.setGlow('lead');
  }

  // ------------------------------------------------------------ the summit
  /** Discovery onStart: the Revelation (Hush → Unfold → peak → Wonder → Words → Release). */
  private summitRevelation(): Promise<unknown> {
    const P = this.P;
    this.phase = 'reveal';
    this.stepBack = 0;
    services.overlay.hint(null);
    this.player.facing = 1;
    return this.revelation.run({
      id: 'mountain-summit',
      hush: 2,
      sit: true,
      // the traveller at the lip on the left, the view opening to the right (the art's summit frame)
      frame: { x: P.edgeX + 110, zoom: 1.0 },
      sr: MOUNTAIN_TEXT.srReveal,
      tune: { x: P.edgeX + 260 },
      unfold: (r) => this.unfoldSummit(r),
      wonder: 2.5,
      words: MOUNTAIN_TEXT.words,
      release: (r) => this.releaseSummit(r),
    });
  }

  /** Unfold (~7.9 s): the light beside the traveller grows prominent; the cloud clears slowly; the view opens. */
  private async unfoldSummit(r: RevelationRun): Promise<void> {
    const reduced = r.reduced;
    const P = this.P;
    this.ensureLight();
    if (this.glow.mode === 'none') this.setGlow('beside');
    this.tweens.add({ targets: this.shadowK, v: 1, duration: reduced ? 900 : 2600, ease: 'Sine.easeInOut' });
    // the small warm light beside the traveller grows prominent, slowly
    r.at(400, () => {
      audio.play('sfx', lightAppears);
      this.tweens.add({ targets: this.lightK, v: 1.3, aura: 1, duration: 3400, ease: 'Sine.easeInOut' });
      if (!reduced) this.lightRing(this.glow.x, this.glow.y, 1.5, 3800, 50.6, 0xffe6c0);
    });
    // the cloud around the summit clears: the vast view opens
    r.at(1800, () => this.clearFog(false));
    if (!(await r.wait(7400))) return;
    // the peak: the view is open, the light at its fullest (the tune)
    this.tweens.add({ targets: this.lightK, aura: 1.25, duration: 900, yoyo: true, ease: 'Sine.easeInOut' });
    if (!reduced) this.lightRing(this.glow.x, this.glow.y, 2.2, 4200, 50.6, 0xfff0d4);
    r.peak({ x: P.edgeX + 260 });
    await r.wait(500);
  }

  /** Release: the light lifts, circles the traveller once, touches their chest, then leads down the far side. */
  private releaseSummit(r: RevelationRun): void {
    this.exitOpen = true;
    this.phase = 'done';
    r.say(MOUNTAIN_TEXT.srRelease);
    this.tweens.add({ targets: this.shadowK, v: 0.3, duration: 4000 });
    this.tweens.add({ targets: this.lightK, v: 1, aura: 0.6, duration: 1800, ease: 'Sine.easeInOut' });
    // control is back while the last words hold; the light begins to move a moment later
    this.time.delayedCall(800, () => this.glow.mode === 'beside' && this.setGlow(r.reduced ? 'fadeTo' : 'lift'));
    // the world breathes again, softly
    audio.duck('ambience', 0.7, 6);
    audio.duck('music', 1, 8);
  }

  /** The cloud around the summit clears (slowly; at once on restore). */
  private clearFog(instant: boolean): void {
    const reduced = this.reduced;
    this.tweens.killTweensOf(this.fog);
    this.tweens.killTweensOf(this.cloud);
    if (instant) {
      this.fog.v = 0;
      this.cloud.v = 0;
      this.cloud.dy = 160;
    } else {
      this.tweens.add({ targets: this.fog, v: 0, duration: 5600, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: this.cloud, v: 0, dy: reduced ? 0 : 170, duration: 6200, ease: 'Sine.easeInOut' });
    }
    for (const m of [...this.descentMist, ...this.summitMist]) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      if (instant) {
        m.ay += 80;
        m.baseAlpha = m.alpha = 0.06;
      } else {
        this.tweens.add({
          targets: m,
          ay: m.ay + (reduced ? 0 : 60 + Math.random() * 50),
          ax: m.ax + (reduced ? 0 : dir * 60),
          baseAlpha: 0.06,
          alpha: 0.06,
          duration: 5600,
          ease: 'Sine.easeInOut',
        });
      }
    }
  }

  // ------------------------------------------------------------ the lip
  /** Walking on at the lip: a pebble tumbles over into the cloud and the traveller steps back a little. */
  private reachEdge(): void {
    if (this.edgeCool > 0 || this.summitFound?.resolved || this.revelation.active) return;
    this.edgeCool = 2.6;
    this.edgeTouched = true;
    this.stepBack = 0.42;
    const P = this.P;
    const reduced = this.reduced;
    const x0 = P.edgeX + 10;
    const y0 = this.pathY(P.edgeX) + 6;
    const pebble = this.add.graphics().setDepth(45.8).setPosition(x0, y0);
    pebble.fillStyle(0x9284c6, 1);
    pebble.fillEllipse(0, 0, 6, 4.2);
    pebble.fillStyle(0xf2c2aa, 1);
    pebble.fillEllipse(0.8, -0.6, 3.6, 2.2);
    const fall = { t: 0 };
    this.tweens.add({
      targets: fall,
      t: 1,
      duration: reduced ? 900 : 1300,
      ease: 'Quad.easeIn',
      onUpdate: () => {
        const t = fall.t;
        pebble.setPosition(x0 + 10 + 26 * t, y0 + 190 * t * t + 6 * t);
        pebble.setRotation(t * 7);
        pebble.setAlpha(1 - Phaser.Math.Clamp((t - 0.45) / 0.55, 0, 1));
      },
      onComplete: () => pebble.destroy(),
    });
    audio.play('sfx', pebbleFall(Phaser.Math.Clamp((x0 - this.player.x) / 400, 0, 0.6)));
    if (!this.edgeSaid) {
      this.edgeSaid = true;
      services.overlay.announce(MOUNTAIN_TEXT.srEdge);
    }
  }

  // ------------------------------------------------------------ the light
  private ensureLight(): void {
    if (this.light) return;
    const pl = this.player;
    this.glow.x = pl.x - 54;
    this.glow.y = pl.y - 12;
    this.light = this.warmLight(this.glow.x, this.glow.y, { size: LIGHT_SIZE, depth: 49.5, pulse: 0.22, intensity: 0 });
    this.aura = this.add.image(this.glow.x, this.glow.y, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd9a0).setDepth(49.4).setAlpha(0);
  }

  private setGlow(mode: GlowMode): void {
    const G = this.glow;
    G.mode = mode;
    G.t = 0;
    G.fx = G.x;
    G.fy = G.y;
    G.wait = 0;
  }

  /** Where the warm point within the traveller is (seated or standing). */
  private chest(): { x: number; y: number } {
    const pl = this.player;
    return { x: pl.x + 3 * pl.facing, y: pl.y - (pl.sitting ? 16 : 25) };
  }

  /** The light reaches the chest: a brief warmth, a soft ring, the low chord. */
  private touchChest(): void {
    const c = this.chest();
    audio.play('sfx', lightTouches);
    this.tweens.killTweensOf(this.chestGlow);
    this.chestGlow.v = 0;
    this.tweens.chain({
      targets: this.chestGlow,
      tweens: [
        { v: 0.6, duration: 700, ease: 'Sine.easeOut' },
        { v: 0, duration: 2600, ease: 'Sine.easeInOut' },
      ],
    });
    this.lightRing(c.x, c.y, 1.6, 2200, 50.6, 0xffe6c0);
  }

  private updateGlow(dt: number): void {
    const L = this.light;
    if (!L || !this.aura) return;
    const G = this.glow;
    const pl = this.player;
    const P = this.P;
    const reduced = this.reduced;
    G.t += dt;
    const ease = (u: number) => Phaser.Math.Easing.Sine.InOut(Phaser.Math.Clamp(u, 0, 1));
    const cx = pl.x;
    const cy = pl.y - 40;
    const RX = 56;
    const RY = 20;
    let depth = pl.root.depth - 0.003;
    let scale = 1;
    switch (G.mode) {
      case 'beside': {
        // on the shadow side, keeping company (a step behind when walking)
        const bob = reduced ? 0 : Math.sin(this.sceneTime * 1.3) * 2.5;
        const k = Math.min(1, dt * (pl.speed > 10 ? 2.6 : 1.4));
        G.x += (pl.x - 54 - G.x) * k;
        G.y += (pl.y - 12 + bob - G.y) * k;
        break;
      }
      case 'lift': {
        // it lifts to the start of the circle
        const u = ease(G.t / 1.0);
        G.x = Phaser.Math.Linear(G.fx, cx - RX, u);
        G.y = Phaser.Math.Linear(G.fy, cy, u) - Math.sin(u * Math.PI) * 14;
        if (G.t >= 1.0) this.setGlow('circle');
        break;
      }
      case 'circle': {
        // once around the traveller (behind them across the top, in front across the bottom)
        const u = Phaser.Math.Clamp(G.t / 3.2, 0, 1);
        const a = Math.PI + ease(u) * Math.PI * 2;
        G.x = cx + Math.cos(a) * RX;
        G.y = cy + Math.sin(a) * RY - Math.sin(u * Math.PI) * 6;
        depth = Math.sin(a) > 0 ? pl.root.depth + 0.003 : pl.root.depth - 0.003;
        if (G.t >= 3.2) this.setGlow('touch');
        break;
      }
      case 'touch': {
        // it comes to the chest
        const c = this.chest();
        const u = ease(G.t / 1.1);
        G.x = Phaser.Math.Linear(G.fx, c.x, u);
        G.y = Phaser.Math.Linear(G.fy, c.y, u);
        scale = 1 - 0.45 * u;
        depth = pl.root.depth + 0.003;
        if (G.t >= 1.1) {
          this.touchChest();
          this.setGlow('rest');
        }
        break;
      }
      case 'rest': {
        const c = this.chest();
        G.x = c.x;
        G.y = c.y;
        scale = 0.55;
        depth = pl.root.depth + 0.003;
        this.lightK.v = Math.max(0.45, this.lightK.v - dt * 0.8);
        if (G.t >= 0.6) {
          G.leadX = Math.max(P.edgeX + 60, pl.x + 120);
          this.setGlow('out');
        }
        break;
      }
      case 'fadeTo': {
        // reduced motion: no circling; the light fades at the traveller's side, shows at the chest,
        // then shows at the top of the way down
        const c = this.chest();
        if (G.t < 0.7) this.lightK.v = Math.max(0, 1 - G.t / 0.7);
        else if (G.t < 1.4) {
          G.x = c.x;
          G.y = c.y;
          scale = 0.55;
          this.lightK.v = ((G.t - 0.7) / 0.7) * 0.7;
          if (G.t - dt < 0.7) this.touchChest();
        } else if (G.t < 2.6) {
          G.x = c.x;
          G.y = c.y;
          scale = 0.55;
          this.lightK.v = 0.7 * (1 - Phaser.Math.Clamp((G.t - 2.0) / 0.6, 0, 1));
        } else {
          G.leadX = Math.max(P.edgeX + 60, pl.x + 120);
          G.x = G.leadX;
          G.y = this.leadY(G.leadX);
          this.lightK.v = Math.min(1, (G.t - 2.6) / 0.9);
          if (G.t >= 3.5) this.setGlow('lead');
        }
        depth = 50.6;
        break;
      }
      case 'out': {
        // from the chest it floats out ahead, over the lip, to the top of the way down
        const u = ease(G.t / 1.6);
        const tx = G.leadX;
        const ty = this.leadY(tx);
        G.x = Phaser.Math.Linear(G.fx, tx, u);
        G.y = Phaser.Math.Linear(G.fy, ty, u) - Math.sin(u * Math.PI) * 26;
        scale = 0.55 + 0.45 * u;
        this.lightK.v = Math.min(1, this.lightK.v + dt * 0.6);
        depth = 50.6;
        this.dropTrail(dt, 0.09);
        if (G.t >= 1.6) this.setGlow('lead');
        break;
      }
      case 'lead': {
        // a little ahead of the traveller; it waits (bobbing) when they lag and moves on as they come
        const exitX = this.layout.exit.x;
        const ahead = 170;
        const want = Math.min(exitX + 120, Math.max(G.leadX, pl.x + ahead));
        const lag = G.leadX - pl.x;
        let moving = false;
        if (lag < 250 && want > G.leadX + 0.5) {
          const v = Math.min(120, Math.max(34, (want - G.leadX) * 1.3));
          G.leadX = Math.min(want, G.leadX + v * dt);
          moving = true;
          G.wait = 0;
        } else G.wait += dt;
        const bob = reduced ? 0 : Math.sin(this.sceneTime * 1.8) * 4;
        // waiting a while: it drifts a little toward the traveller and back (a beckon)
        const beckon = reduced || G.wait < 3 ? 0 : -Math.max(0, Math.sin((G.wait - 3) * 1.6)) * 16;
        const tx = G.leadX + beckon;
        G.x += (tx - G.x) * Math.min(1, dt * 3);
        G.y += (this.leadY(G.x) + bob - G.y) * Math.min(1, dt * 3);
        // into the valley's mist at the end
        const into = Phaser.Math.Clamp((G.leadX - (exitX + 30)) / 90, 0, 1);
        this.lightK.v += ((1 - 0.85 * into) - this.lightK.v) * Math.min(1, dt * 1.5);
        depth = 50.6;
        this.dropTrail(dt, moving ? 0.09 : 0.32);
        break;
      }
      default:
        break;
    }
    // a step back from the screen's sides is not needed: the light is always near the traveller
    const k = Math.max(0, this.lightK.v);
    L.intensity = k;
    L.setPosition(G.x, G.y).setDepth(depth);
    const b = reduced ? 1 : 0.92 + 0.08 * Math.sin(this.sceneTime * 1.7);
    this.aura
      .setPosition(G.x, G.y)
      .setDepth(depth - 0.002)
      .setScale(((2.4 + 1.6 * this.lightK.aura) * scale * b) / this.Q)
      .setAlpha(Math.min(0.5, 0.36 * this.lightK.aura * Math.min(1, k)));
    L.halo.setScale(L.halo.scaleX * scale, L.halo.scaleY * scale);
    L.glow.setScale(L.glow.scaleX * scale, L.glow.scaleY * scale);
  }

  /** A faint trail behind the light while it leads. */
  private dropTrail(dt: number, every: number): void {
    const G = this.glow;
    G.trailAcc += dt;
    if (G.trailAcc < every) return;
    G.trailAcc = 0;
    const img = this.add
      .image(G.x + Phaser.Math.FloatBetween(-3, 3), G.y + Phaser.Math.FloatBetween(-3, 3), 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffe6b8)
      .setDepth(50.55)
      .setScale(Phaser.Math.FloatBetween(0.16, 0.24) / this.Q)
      .setAlpha(0);
    this.trail.push({ img, life: 0, max: Phaser.Math.FloatBetween(1.6, 2.2), a: Phaser.Math.FloatBetween(0.4, 0.55) * Math.min(1, this.lightK.v) });
  }

  private updateTrail(dt: number): void {
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const m = this.trail[i];
      m.life += dt;
      const u = m.life / m.max;
      m.img.y += 5 * dt;
      m.img.setAlpha(m.a * Math.min(1, u * 6) * (1 - u));
      if (u >= 1) {
        m.img.destroy();
        this.trail.splice(i, 1);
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
    }
    // the river glints far below (once the cloud has cleared from the summit)
    const atView = this.overlook >= 0 || this.phase === 'done' || (this.phase === 'reveal' && this.fog.v < 0.5);
    const want = (atView ? 0.9 : 0.4) * (this.phase === 'climb' ? 1 : 1 - this.fog.v);
    this.glintA += (want - this.glintA) * Math.min(1, dt * 0.8);
    for (const g of this.glints) {
      const p = this.layerToWorld(g.lx, g.ly, this.P.glints.sf);
      const tw = 0.6 + 0.4 * Math.sin(t * 2.1 + g.ph) * Math.sin(t * 0.7 + g.ph * 2);
      g.img.setPosition(p.x, p.y).setScale(0.9 / Q, 0.24 / Q).setAlpha(this.glintA * tw * 0.8);
    }
  }

  /** The haze and the cloud bank around the summit. */
  private placeFog(): void {
    const P = this.P;
    const view = this.rig.view();
    if (this.fogVeil) {
      // world-anchored: it thickens from ~1560 to the lip and beyond; the traveller walks up into it
      // over the last ledges (none at overlook 2, so its view of the river stays clear)
      const into = Phaser.Math.Clamp((this.player.x - (P.summit.x0 - 270)) / 260, 0, 1);
      const a = 0.86 * this.fog.v * (this.phase === 'climb' ? into * into * (3 - 2 * into) : 1);
      this.fogVeil.setPosition(P.summit.x0 - 130, -10).setDisplaySize(1500, 760).setAlpha(a);
      this.fogVeil.setVisible(a > 0.004 && view.x + view.w > P.summit.x0 - 130);
    }
    if (this.cloudBank) {
      const breathe = this.reduced ? 0 : Math.sin(this.sceneTime * 0.35) * 3;
      this.cloudBank.setPosition(P.cloud.x, P.cloud.y + this.cloud.dy + breathe).setAlpha(this.cloud.v).setVisible(this.cloud.v > 0.004);
    }
  }

  // ------------------------------------------------------------ the two gusts
  private activeGust(): Gust | null {
    return this.gusts.find((g) => g.phase === 'warn' || g.phase === 'blow' || g.phase === 'fade') ?? null;
  }

  /** 0..1 how hard the wind pushes on the traveller now. */
  private gustForce(): number {
    const G = this.activeGust();
    if (!G) return 0;
    if (G.phase === 'blow') {
      const rise = Math.min(1, G.t / 0.45);
      const ease = 1 - 0.35 * Phaser.Math.Clamp((G.t - GUST_BLOW * 0.65) / (GUST_BLOW * 0.35), 0, 1);
      return rise * ease;
    }
    if (G.phase === 'fade') return 0.65 * (1 - G.t / GUST_FADE) * (G.t < GUST_FADE * 0.5 ? 1 : 0.6);
    return 0;
  }

  /** 0..1 the audible / visible wind of a gust (including the telegraph). */
  private gustLevel(): number {
    const G = this.activeGust();
    if (!G) return 0;
    const e = (u: number) => Phaser.Math.Easing.Sine.InOut(Phaser.Math.Clamp(u, 0, 1));
    if (G.phase === 'warn') return 0.12 + 0.5 * e(G.t / GUST_WARN);
    if (G.phase === 'blow') return 0.62 + 0.38 * e(G.t / 0.5);
    return 1 - e(G.t / GUST_FADE);
  }

  private updateGusts(dt: number): void {
    const pl = this.player;
    this.gustGap = Math.max(0, this.gustGap - dt);
    const G = this.activeGust();
    if (!G) {
      // (both gusts always come before the summit: the second may follow the first after a short lull)
      if (this.phase !== 'climb' || this.summitFound.resolved || this.gustGap > 0 || pl.x > this.P.summit.x0 - 20) return;
      const next = this.gusts.find((g) => g.phase === 'wait' && pl.x >= g.at);
      if (!next) return;
      next.phase = 'warn';
      next.t = 0;
      next.pushed = 0;
      services.overlay.caption(MOUNTAIN_TEXT.capGust, 3200);
      return;
    }
    G.t += dt;
    if (G.phase === 'warn' && G.t >= GUST_WARN) {
      G.phase = 'blow';
      G.t = 0;
    } else if (G.phase === 'blow' && G.t >= GUST_BLOW) {
      G.phase = 'fade';
      G.t = 0;
    } else if (G.phase === 'fade' && G.t >= GUST_FADE) {
      G.phase = 'done';
      G.t = 0;
      this.gustGap = 2;
      // the crouch ends with the gust
      if (G.crouched && pl.sitting && pl.speed < 6 && this.stillness.stillFor < 4) pl.sitting = false;
      G.crouched = false;
    }
    // standing still as it blows: crouch low and let it pass
    if (G.phase === 'blow' && this.gustForce() > 0.3 && !this.inputState.active && pl.speed < 6 && !this.autoWalking) {
      pl.sitting = true;
      G.crouched = true;
    }
  }

  /** The traveller's body in the wind: leaning into it while pushed back, facing up the slope. */
  private poseInWind(): void {
    const pl = this.player;
    if (this.stepBack > 0 || (this.pushedNow && this.inputState.move.x > 0)) {
      pl.facing = 1;
      pl.body.setFlipX(false);
      pl.glow.setFlipX(false);
      if (this.pushedNow) pl.body.rotation += 0.12 * this.gustForce();
    }
  }

  // ------------------------------------------------------------ wind
  private updateWind(dt: number): void {
    const alt = this.altitude(this.player.x);
    // the summit is quiet; the revelation stills it entirely
    let calmWant = 0;
    if (this.phase === 'summit') calmWant = 0.8;
    if (this.phase === 'reveal') calmWant = 1;
    if (this.phase === 'done') calmWant = this.player.x < this.P.summit.x1 + 120 ? 0.6 : 0.3;
    this.calm += (calmWant - this.calm) * Math.min(1, dt * (this.phase === 'reveal' ? 0.9 : 1.5));
    const free = 1 - this.calm;
    const gl = this.gustLevel() * free;
    const target = (0.22 + 0.22 * alt) * free + 0.8 * gl + 0.02;
    this.windLift += (target - this.windLift) * Math.min(1, dt * (target > this.windLift ? 2.4 : 1.2));
    this.petals.wind = this.windLift;
    this.bed?.setLevel?.(gl * 0.9);
    this.particles.wind = -(20 + 40 * alt) * free - 320 * gl;
    audio.setWind((0.03 + 0.05 * alt) * (1 - 0.85 * this.calm) + 0.05 * gl);
  }

  // ------------------------------------------------------------ places
  private updatePlaces(dt: number): void {
    const pl = this.player;
    const P = this.P;
    const reduced = this.reduced;
    // the summit
    if (this.phase === 'climb' && pl.x >= P.summit.x0) {
      if (this.summitFound.resolved) this.phase = 'done';
      else {
        this.phase = 'summit';
        audio.duck('ambience', 0.5, 2.5);
        audio.duck('music', 0.6, 2.5);
        // the small warm light, faint, beside the traveller (it has kept them company)
        this.ensureLight();
        this.setGlow('beside');
        this.tweens.add({ targets: this.lightK, v: 0.3, aura: 0.15, duration: 3000, ease: 'Sine.easeInOut' });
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
    } else if (this.overlook >= 0 && (at !== this.overlook || still < 0.05)) {
      this.overlook = -1;
      if (this.phase === 'climb') this.rig.targetZ = BASE_ZOOM;
    }
    // the lip: the first arrival tips a pebble over; ~1 s there and the traveller sits
    this.edgeCool = Math.max(0, this.edgeCool - dt);
    this.stepBack = Math.max(0, this.stepBack - dt);
    if (!this.summitFound.resolved && !this.revelation.active) {
      const atEdge = pl.x >= P.edgeX - 36;
      if (atEdge && !this.edgeTouched && pl.x >= P.edgeX - 3) this.reachEdge();
      if (atEdge && (pl.speed < 25 || this.stepBack > 0) && !this.transitioning) {
        this.edgeT += dt;
        if (this.edgeT >= EDGE_SIT_AFTER) this.summitFound.start('still');
      } else this.edgeT = 0;
    }
  }

  protected override onStillEnd(): void {
    super.onStillEnd();
    if (this.phase !== 'reveal' && !this.revelation.active) {
      this.rig.targetZ = BASE_ZOOM;
      this.rig.targetOffsetX = 0;
    }
  }

  // ------------------------------------------------------------ loop
  protected sceneUpdate(dt: number): void {
    const pl = this.player;
    const reduced = this.reduced;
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

    this.updateGusts(dt);
    this.updatePlaces(dt);
    this.updateWind(dt);
    this.poseInWind();
    this.updateGlow(dt);
    this.updateTrail(dt);
    pl.setGlow(this.chestGlow.v);

    this.placeFar(dt);
    this.placeFog();
    const view = this.rig.view();
    const wind01 = Phaser.Math.Clamp((this.windLift - 0.2) / 0.9, 0, 1);
    this.petals.update(dt, view, reduced);
    this.wisps.update(dt, this.sceneTime, this.rig.D, wind01, reduced);
    this.sprigs.draw(this.sceneTime, wind01, view, reduced);
    this.tufts.beyond.x = this.P.edgeX + 8;
    this.tufts.beyond.a = 1 - this.cloud.v;
    this.tufts.draw(this.sceneTime, this.windLift, view);
    this.threads.update(dt, reduced);
    this.streaks.update(dt, this.gustLevel() * (1 - this.calm), view, pl.y, reduced);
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
    const G = this.activeGust();
    const gs = this.gusts.map((g) => g.phase[0]).join('');
    return `${super.debugText()}\nphase ${this.phase}  gusts ${gs} ${G ? `${G.phase} ${G.t.toFixed(1)} f ${this.gustForce().toFixed(2)} pushed ${G.pushed.toFixed(0)}` : ''}\nlift ${this.windLift.toFixed(2)} calm ${this.calm.toFixed(2)} edge ${this.edgeT.toFixed(2)} fog ${this.fog.v.toFixed(2)} glow ${this.glow.mode} ${this.glow.leadX.toFixed(0)}  summit ${this.summitFound?.state}`;
  }
}
