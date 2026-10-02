/**
 * Mountain of Effort — striving.
 *
 * The one world where walking *is* progress: the path climbs a long sunlit
 * flank toward a small warm light glowing on a far peak. Gusts come down the
 * slope (ribbons on the cairns lift first); walking into one pushes the
 * traveller back a little, standing still lets it pass. Gusts grow more
 * frequent with height. During the last stretch the far peak sinks into cloud
 * and its light quietly dims.
 *
 * The summit: the wind stops. Nothing is there. If the traveller stays, the
 * view opens (a slow dolly out: the whole journey far below, the pink forest,
 * the lake's glint), and then the light appears right beside them, circles
 * once, touches their chest, and floats ahead down the far side into the mist.
 *
 * Shared art/scene data: layout.points.path is the slope (one sample every
 * 20 px: [x, yCentre, halfDepth]); bandAt() follows it exactly.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { gustBed, lightAppears, lightTouches } from '../audio/synths/mountain';
import { BASE_ZOOM } from '../core/CameraRig';
import { tier } from '../core/GameState';
import { HintEscalation } from '../core/Interactables';
import type { Mote } from '../core/Particles';
import { save } from '../core/Save';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { loadSprite } from '../core/SvgLayerLoader';
import { WorldScene } from '../core/WorldScene';
import { MOUNTAIN_TEXT } from '../data/text/mountain';
import { assetBase, type Pt } from '../data/worlds';

// ------------------------------------------------------------------ data
interface MountainPoints {
  /** [x, yCentre, halfDepth] every 20 px */
  path: [number, number, number][];
  summit: { x: number; y: number; x0: number; x1: number };
  gateX: number;
  climb: { x0: number; x1: number };
  npc: Pt;
  /** ribbon anchors (pole tips) */
  cairns: Pt[];
  summitCairn: Pt;
  peak: { file: string; w: number; h: number; tipX: number; tipY: number; sf: number; lx: number; ly: number };
  vista: { sf: number; lake: Pt; forest: Pt };
  exitMist: Pt;
}

/** Fallback when layout.json is missing: a plain climb to a summit and down again. */
function defaultPoints(width: number): MountainPoints {
  const ctrl: [number, number][] = [
    [0, 612],
    [600, 604],
    [3600, 302],
    [3860, 302],
    [4700, 560],
    [width, 592],
  ];
  const path: [number, number, number][] = [];
  for (let x = 0; x <= width; x += 20) {
    let i = 0;
    while (i < ctrl.length - 2 && x > ctrl[i + 1][0]) i++;
    const [x0, y0] = ctrl[i];
    const [x1, y1] = ctrl[i + 1];
    const t = Phaser.Math.Clamp((x - x0) / (x1 - x0), 0, 1);
    path.push([x, y0 + (y1 - y0) * (t * t * (3 - 2 * t)), 24]);
  }
  return {
    path,
    summit: { x: 3740, y: 302, x0: 3600, x1: 3860 },
    gateX: 3905,
    climb: { x0: 1050, x1: 3560 },
    npc: { x: 780, y: 600 },
    cairns: [],
    summitCairn: { x: 3800, y: 230 },
    peak: { file: 'peak.svg', w: 700, h: 500, tipX: 350, tipY: 24, sf: 0.12, lx: 1011, ly: 118 },
    vista: { sf: 0.12, lake: { x: 1096, y: 579 }, forest: { x: 815, y: 552 } },
    exitMist: { x: 4760, y: 560 },
  };
}

// local lines (shared LINES keys are used for everything the GDD names)
const SUMMIT_ZOOM = 0.9;
const PEAK_KEY = 'mountain:peak';
const STREAK_KEY = 'mountain:streak';
const RIBBON_COLS = [0xf1e8d6, 0xa9b6cf, 0xd59f84, 0xdcc48f, 0xe9d8e2];
const PUSH_CAP = 80;

type GustPhase = 'idle' | 'rise' | 'gust' | 'fade';
type Phase = 'climb' | 'summit' | 'vista' | 'light' | 'guide' | 'done';

interface Ribbon {
  x: number;
  y: number;
  len: number;
  w: number;
  col: number;
  ph: number;
  /** current lift 0 (hanging) .. 1 (streaming hard) */
  lift: number;
  summit: boolean;
}

interface Streak {
  img: Phaser.GameObjects.Image;
  vx: number;
  life: number;
  max: number;
  a: number;
  wob: number;
  fleck: boolean;
}

export class MountainScene extends WorldScene {
  readonly world = 'mountain' as const;
  readonly soundscape = 'mountain' as const;
  override readonly stillThreshold = 3;

  private P!: MountainPoints;
  private phase: Phase = 'climb';
  private peakTex: Promise<unknown> | null = null;
  // far-plane objects
  private peak: Phaser.GameObjects.Image | null = null;
  private peakMist: Phaser.GameObjects.Image[] = [];
  private peakIn = { v: 0 };
  private goal!: Phaser.GameObjects.Image;
  private goalCore!: Phaser.GameObjects.Image;
  private goalHalo!: Phaser.GameObjects.Image;
  /** cloud lying over the lowlands far below; it thins when the view opens from the summit */
  private veil: { img: Phaser.GameObjects.Image; lx: number; ly: number; s: number; a: number }[] = [];
  private veilA = 1;
  private glint!: Phaser.GameObjects.Image;
  private glintCore!: Phaser.GameObjects.Image;
  private glintA = 0;
  private abyss!: Phaser.GameObjects.Rectangle;
  // wind
  private ribbons: Ribbon[] = [];
  private ribbonG!: Phaser.GameObjects.Graphics;
  private ribbonGlow: Phaser.GameObjects.Image[] = [];
  private streaks: Streak[] = [];
  private streakTimer = 0;
  private fleckTimer = 0;
  private bed: Bed | null = null;
  private bedTry = 0;
  private gust = { phase: 'idle' as GustPhase, t: 0, dur: 0, next: 999, pushed: 0, walked: false, force: 0 };
  private windLift = 0.3;
  private gustCount = 0;
  private pushStreak = 0;
  private pushedNow = false;
  private hints!: HintEscalation;
  private hintStage = 0;
  private summitHints!: HintEscalation;
  private summitStage = 0;
  // summit
  private vistaT = 0;
  private lightT = 0;
  private light: {
    img: Phaser.GameObjects.Image;
    core: Phaser.GameObjects.Image;
    halo: Phaser.GameObjects.Image;
    x: number;
    y: number;
    a: number;
    s: number;
  } | null = null;
  private glow = { v: 0 };
  private descentMist: Mote[] = [];
  private solved = false;

  constructor() {
    super('Mountain');
  }

  override init(data: object): void {
    super.init(data);
    this.phase = 'climb';
    this.ribbons = [];
    this.ribbonGlow = [];
    this.streaks = [];
    this.peak = null;
    this.peakMist = [];
    this.peakIn = { v: 0 };
    this.veil = [];
    this.veilA = 1;
    this.bed = null;
    this.bedTry = 0;
    this.gust = { phase: 'idle', t: 0, dur: 0, next: 999, pushed: 0, walked: false, force: 0 };
    this.windLift = 0.3;
    this.gustCount = 0;
    this.pushStreak = 0;
    this.hintStage = 0;
    this.summitStage = 0;
    this.vistaT = 0;
    this.lightT = 0;
    this.light = null;
    this.glow = { v: 0 };
    this.descentMist = [];
    this.glintA = 0;
    this.solved = save.has('mountain-summit');
  }

  override create(): void {
    // the goal peak is a separate sprite so it can sink into cloud on the last stretch
    this.peakTex = loadSprite(this.textures, PEAK_KEY, `${assetBase()}mountain/peak.svg`, 700, 500, tier().Q, (ctx) => {
      ctx.fillStyle = '#c9bfdc';
      ctx.beginPath();
      ctx.moveTo(20, 500);
      ctx.lineTo(350, 24);
      ctx.lineTo(690, 500);
      ctx.fill();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      audio.duck('ambience', 1, 1);
      audio.duck('music', 1, 1);
      if (this.textures.exists(PEAK_KEY)) this.textures.remove(PEAK_KEY);
    });
    super.create();
  }

  // ------------------------------------------------------------ the slope
  private sample(x: number): [number, number] {
    const path = this.P.path;
    const step = path.length > 1 ? path[1][0] - path[0][0] : 20;
    const fx = Phaser.Math.Clamp((x - path[0][0]) / step, 0, path.length - 1);
    const i = Math.min(path.length - 2, Math.floor(fx));
    const t = fx - i;
    const a = path[i];
    const b = path[i + 1];
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  /** Band centre (the painted path) at world x. */
  pathY(x: number): number {
    return this.sample(x)[0];
  }

  private slope(x: number): number {
    return (this.pathY(x + 15) - this.pathY(x - 15)) / 30;
  }

  /** 0 at the base .. 1 at the summit, by height. */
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
    // gusts: walking into one loses the headway and slides the traveller back a little
    const g = this.gust.force;
    this.pushedNow = false;
    if (g > 0.05 && this.inputState?.active) {
      const dt = Math.min(0.05, this.game.loop.delta / 1000);
      // (the player adopts the constrained velocity, so ignore backward drift it carries over)
      const dx = nx - px;
      if (this.inputState.move.x >= 0) nx = px + Math.max(0, dx) * (1 - 0.88 * g);
      if (this.gust.pushed < PUSH_CAP) {
        const back = Math.min(PUSH_CAP - this.gust.pushed, 46 * g * dt);
        nx -= back;
        this.gust.pushed += back;
      }
      this.pushedNow = true;
    }
    // gate: the far side stays in cloud until the summit has been understood
    if (!this.exitOpen && nx > this.P.gateX) nx = Math.max(Math.min(px, this.P.gateX), this.P.gateX);
    // feet follow the slope: keep the same place across the band while walking along it
    const [a0, b0] = this.bandAt(px);
    const [a1, b1] = this.bandAt(nx);
    const f = Phaser.Math.Clamp((py - a0) / Math.max(1, b0 - a0), 0, 1);
    const ny = a1 + f * (b1 - a1) + (y - py);
    return { x: nx, y: Phaser.Math.Clamp(ny, a1, b1) };
  }

  protected material(x: number): Material {
    const P = this.P;
    if (x >= P.summit.x0 - 40 && x <= P.summit.x1 + 40) return 'stone';
    if (Math.abs(this.slope(x)) > 0.085) return 'stone';
    return x < 900 || x > 4500 ? 'grass' : 'dirt';
  }

  // ------------------------------------------------------------ setup
  protected setup(): void {
    const pts = (this.layout.points ?? {}) as Partial<MountainPoints>;
    const def = defaultPoints(this.layout.width);
    this.P = { ...def, ...pts } as MountainPoints;
    if (!Array.isArray(this.P.path) || this.P.path.length < 2) this.P.path = def.path;
    const P = this.P;
    const Q = this.Q;
    const reduced = settings.data.reducedMotion;

    // spawn on the painted path
    this.player.y = this.pathY(this.player.x);
    this.rig.followY = 1;
    this.cameras.main.setBackgroundColor('#e6d8e8');
    this.exitOpen = this.solved;

    this.addNpc(P.npc.x, P.npc.y, MOUNTAIN_TEXT.npc);

    // far below the world's bottom edge (only seen while the view is dollied out)
    this.abyss = this.add.rectangle(-200, 690, this.layout.width + 400, 400, 0xe6d8e8).setOrigin(0, 0).setDepth(9);

    // the goal: a far peak with a small warm light on its tip
    const addPeak = () => {
      if (!this.sys.isActive() || this.peak || !this.textures.exists(PEAK_KEY)) return;
      this.peak = this.add
        .image(0, 0, PEAK_KEY)
        .setOrigin(P.peak.tipX / P.peak.w, P.peak.tipY / P.peak.h)
        .setDepth(10.5)
        .setAlpha(0);
      this.tweens.add({ targets: this.peakIn, v: 1, duration: 800 });
    };
    if (this.textures.exists(PEAK_KEY)) addPeak();
    else void this.peakTex?.then(addPeak);
    for (let i = 0; i < 4; i++) {
      this.peakMist.push(
        this.add
          .image(0, 0, 'common:mist')
          .setDepth(10.7)
          .setTint(0xe9e0f0)
          .setAlpha(0),
      );
    }
    this.goalHalo = this.add.image(0, 0, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffc890).setDepth(10.79);
    this.goal = this.add.image(0, 0, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffd9a0).setDepth(10.8);
    this.goalCore = this.add.image(0, 0, 'common:star').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff4dc).setDepth(10.81);
    // the lake's glint far below (lit only when the view opens from the summit)
    this.glint = this.add.image(0, 0, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe2a8).setDepth(10.6).setAlpha(0);
    this.glintCore = this.add.image(0, 0, 'common:star').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfffbe8).setDepth(10.61).setAlpha(0);
    const vl = P.vista;
    const spots: [number, number, number, number][] = [
      [vl.forest.x - 90, vl.forest.y - 4, 0.9, 0.9],
      [vl.forest.x + 60, vl.forest.y + 10, 1.0, 0.85],
      [(vl.forest.x + vl.lake.x) / 2, vl.lake.y - 10, 0.9, 0.8],
      [vl.lake.x - 40, vl.lake.y + 4, 1.0, 0.9],
      [vl.lake.x + 110, vl.lake.y - 8, 0.9, 0.8],
      [vl.forest.x - 10, vl.forest.y + 40, 1.1, 0.7],
    ];
    for (const [lx, ly, sc, a] of spots) {
      const img = this.add.image(0, 0, 'common:mist').setDepth(10.65).setTint(0xf3ecf6).setAlpha(0);
      this.veil.push({ img, lx, ly, s: sc, a });
    }

    // ribbons on the cairns
    this.ribbonG = this.add.graphics().setDepth(44);
    const anchors = [...P.cairns.map((c) => ({ ...c, summit: false })), { ...P.summitCairn, summit: true }];
    anchors.forEach((c, ci) => {
      const n = c.summit ? 4 : 3;
      for (let i = 0; i < n; i++) {
        this.ribbons.push({
          x: c.x + (i - (n - 1) / 2) * 0.8,
          y: c.y + 1 + i * 2.6,
          len: 28 + ((ci * 7 + i * 11) % 16),
          w: 4.4 - i * 0.4,
          col: RIBBON_COLS[(ci + i * 2) % RIBBON_COLS.length],
          ph: ci * 1.7 + i * 2.3,
          lift: 0.3,
          summit: c.summit,
        });
      }
      const glow = this.add
        .image(c.x, c.y + 8, 'common:orb')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xfff0d0)
        .setScale(0.9 / Q)
        .setAlpha(0)
        .setDepth(43);
      this.ribbonGlow.push(glow);
    });

    // gust streak texture: a soft horizontal wisp
    if (!this.textures.exists(STREAK_KEY)) {
      const cv = this.textures.createCanvas(STREAK_KEY, 192, 8);
      if (cv) {
        const ctx = cv.getContext();
        const g = ctx.createLinearGradient(0, 0, 192, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.25, 'rgba(255,255,255,0.9)');
        g.addColorStop(0.7, 'rgba(255,255,255,0.5)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(96, 4, 96, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        cv.refresh();
      }
    }

    // a few drifting motes; petals carried up from the forest
    this.particles.wind = -30;
    this.particles.setPetals(reduced ? 3 : 7);
    // the far side is in cloud until the summit is understood
    const pathPts = [3980, 4080, 4180, 4280, 4380];
    for (const x of pathPts) {
      const ms = this.particles.mist(x, this.pathY(x) - 26, 2, 110, 0.85, 0.62, 56);
      ms.forEach((m) => (m.converges = false));
      this.descentMist.push(...ms);
    }
    if (this.solved) this.partMist(true);
    // the valley's mist at the exit
    this.particles.mist(P.exitMist.x, P.exitMist.y - 40, 5, 300, 1.4, 0.55, 57).forEach((m) => (m.converges = false));

    this.hints = new HintEscalation(
      (stage) => {
        this.hintStage = stage;
        if (stage === 3) services.overlay.hint(MOUNTAIN_TEXT.hintClimb);
      },
      () => {
        this.hintStage = 0;
        services.overlay.hint(null);
      },
    );
    this.summitHints = new HintEscalation(
      (stage) => {
        this.summitStage = stage;
        if (stage === 3) services.overlay.hint(MOUNTAIN_TEXT.hintSummit);
      },
      () => {
        this.summitStage = 0;
        if (this.phase !== 'climb') services.overlay.hint(null);
      },
    );
    this.placeFarPlane(0);
  }

  protected override onEnter(): void {
    this.tryBed();
    audio.setWind(0.05);
  }

  private tryBed(): void {
    if (this.bed || this.phase === 'done') return;
    this.bed = audio.addBed('ambience', gustBed);
  }

  // ------------------------------------------------------------ far plane & dolly
  /** Per-layer scale while the view is dollied out (z < 1): far things shrink less. */
  private dollyScale(sf: number): number {
    const z = this.rig.z;
    return z < 1 ? (1 + (z - 1) * sf) / z : 1;
  }

  /** A point painted in a parallax layer (layer coords) → world coords right now. */
  private layerToWorld(lx: number, ly: number, sf: number): { x: number; y: number; s: number } {
    const s = this.dollyScale(sf);
    const D = this.rig.D;
    const cx = this.rig.cx;
    const cy = this.rig.cy;
    return { x: cx + (D * (1 - sf) + lx - cx) * s, y: cy + (ly - cy) * s, s };
  }

  private applyDolly(): void {
    const D = this.rig.D;
    const cx = this.rig.cx;
    const cy = this.rig.cy;
    for (const l of this.parallax.layers) {
      const sf = l.def.scrollFactor;
      const s = this.dollyScale(sf);
      l.container.setScale(s);
      l.container.x = cx + (D * (1 - sf) - cx) * s;
      l.container.y = cy * (1 - s);
    }
  }

  private placeFarPlane(dt: number): void {
    const P = this.P;
    const Q = this.Q;
    const px = this.player.x;
    const pk = P.peak;
    // the far peak sinks into cloud as the real summit comes into view
    const fade = Phaser.Math.Clamp((px - 2450) / 520, 0, 1);
    const tip = this.layerToWorld(pk.lx, pk.ly, pk.sf);
    if (this.peak) {
      this.peak.setPosition(tip.x, tip.y).setScale(tip.s / Q);
      this.peak.setAlpha(this.peakIn.v * (1 - fade));
    }
    this.peakMist.forEach((m, i) => {
      const p = this.layerToWorld(pk.lx - 170 + i * 120 + Math.sin(this.sceneTime * 0.05 + i) * 20, pk.ly + 150 - (i % 2) * 70, pk.sf);
      m.setPosition(p.x, p.y)
        .setScale((1.3 * p.s) / Q, (1.1 * p.s) / Q)
        .setAlpha(Math.sin(Math.PI * Math.min(1, fade * 1.15)) * (i % 2 ? 0.75 : 0.95));
    });
    // the light: bright all the way up, dimming on the last stretch; it sinks toward the real summit
    const dim = Phaser.Math.Clamp((px - 2550) / 750, 0, 1);
    const k = Phaser.Math.Clamp((px - 2600) / 900, 0, 1);
    const ly = Phaser.Math.Linear(tip.y + 4, P.summitCairn.y - 6, k * k);
    const lx = Phaser.Math.Linear(tip.x, P.summitCairn.x, k * k);
    const pulse = 0.85 + 0.15 * Math.sin(this.sceneTime * 1.6);
    const a = (1 - dim) * pulse * (this.phase === 'climb' ? 1 : 0);
    this.goal.setPosition(lx, ly).setScale((0.62 + 0.08 * Math.sin(this.sceneTime * 1.1)) / Q).setAlpha(a);
    this.goalHalo.setPosition(lx, ly).setScale(1.9 / Q).setAlpha(a * 0.35);
    this.goalCore.setPosition(lx, ly).setScale(0.75 / Q).setAlpha(a);
    // the lake glint far below
    const v = P.vista;
    const sfV = v.sf;
    const g = this.layerToWorld(v.lake.x, v.lake.y, v.sf);
    const want = this.phase === 'vista' || this.phase === 'light' ? 1 : this.summitStage >= 2 && this.phase === 'summit' ? 0.4 : 0;
    this.glintA += (want - this.glintA) * Math.min(1, dt * 0.6);
    const tw = 0.7 + 0.3 * Math.sin(this.sceneTime * 2.3) * Math.sin(this.sceneTime * 0.7);
    this.glint.setPosition(g.x, g.y).setScale((0.9 * g.s) / Q, (0.35 * g.s) / Q).setAlpha(this.glintA * 0.8 * tw);
    this.glintCore.setPosition(g.x - 6, g.y - 1).setScale((0.7 * g.s) / Q).setAlpha(this.glintA * tw);
    const veilWant = this.phase === 'vista' || this.phase === 'light' || this.phase === 'guide' || this.phase === 'done' ? 0.12 : 1;
    this.veilA += (veilWant - this.veilA) * Math.min(1, dt * (veilWant < this.veilA ? 0.45 : 0.3));
    this.veil.forEach((v, i) => {
      const p = this.layerToWorld(v.lx + Math.sin(this.sceneTime * 0.06 + i * 1.3) * 18 - (1 - this.veilA) * (i % 2 ? 60 : -40), v.ly, sfV);
      v.img.setPosition(p.x, p.y).setScale((v.s * 0.9 * p.s) / Q, (v.s * 0.5 * p.s) / Q).setAlpha(v.a * this.veilA);
    });
    // keep the abyss fill under everything at the world's bottom edge
    this.abyss.setVisible(this.rig.z < 0.999);
  }

  // ------------------------------------------------------------ wind
  private get inClimb(): boolean {
    const x = this.player.x;
    return this.phase === 'climb' && x > this.P.climb.x0 - 60 && x < this.P.climb.x1;
  }

  private updateGusts(dt: number): void {
    const G = this.gust;
    const alt = this.altitude(this.player.x);
    if (this.phase !== 'climb') {
      G.phase = 'idle';
      G.force = Math.max(0, G.force - dt * 4);
      return;
    }
    if (G.phase === 'idle') {
      if (!this.inClimb) {
        G.next = Math.min(G.next, this.gustCount === 0 ? 2.2 : 6);
        return;
      }
      G.next -= dt;
      if (G.next <= 0) {
        G.phase = 'rise';
        G.t = 0;
        G.dur = this.hintStage >= 1 ? 1.9 : 1.25;
        G.pushed = 0;
        G.walked = false;
        if (this.gustCount === 0 || this.hintStage >= 2) services.overlay.caption(MOUNTAIN_TEXT.capWindRise, 3200);
      }
    } else {
      G.t += dt;
      if (G.phase === 'rise' && G.t >= G.dur) {
        G.phase = 'gust';
        G.t = 0;
        G.dur = 2.6 + alt * 0.8;
        if (this.gustCount === 0) services.overlay.caption(MOUNTAIN_TEXT.capGust, 3500);
        this.gustCount++;
      } else if (G.phase === 'gust' && G.t >= G.dur) {
        G.phase = 'fade';
        G.t = 0;
        G.dur = 1.3;
        // pushed back, or braced?
        if (G.pushed > 18) this.pushStreak++;
        else if (!G.walked) {
          this.pushStreak = 0;
          services.overlay.hint(null);
        }
      } else if (G.phase === 'fade' && G.t >= G.dur) {
        G.phase = 'idle';
        G.next = Phaser.Math.Linear(8, 4.2, alt) + Math.random() * 2 - 0.5;
      }
    }
    // force on the traveller
    let f = 0;
    if (G.phase === 'gust') f = Math.min(1, G.t / 0.5) * (1 - 0.25 * Math.max(0, (G.t - G.dur * 0.6) / (G.dur * 0.4)));
    else if (G.phase === 'fade') f = 0.75 * (1 - G.t / G.dur);
    G.force = f;
    if (G.phase === 'gust' && f > 0.4 && this.inputState.active) G.walked = true;
  }

  /** 0..1 audible / visible wind (gust swell including the telegraph). */
  private get gustLevel(): number {
    const G = this.gust;
    if (G.phase === 'rise') return 0.3 * (G.t / G.dur) ** 2;
    if (G.phase === 'gust') return 0.3 + 0.7 * Math.min(1, G.t / 0.6);
    if (G.phase === 'fade') return 1 - G.t / G.dur;
    return 0;
  }

  private updateWind(dt: number): void {
    const G = this.gust;
    const alt = this.altitude(this.player.x);
    const quiet = this.phase !== 'climb';
    // ribbons lift before the gust arrives (the telegraph), and hang still on the quiet summit
    let target = quiet ? 0 : 0.28 + 0.2 * alt;
    if (G.phase === 'rise' || G.phase === 'gust') target = 1;
    else if (G.phase === 'fade') target = 1 - 0.6 * (G.t / G.dur);
    if (this.phase === 'light' || this.phase === 'guide') target = 0.08;
    const k = target > this.windLift ? 3.2 : quiet ? 6 : 0.9;
    this.windLift += (target - this.windLift) * Math.min(1, dt * k);

    const lvl = quiet ? 0 : this.gustLevel;
    this.bed?.setLevel?.(lvl);
    this.particles.wind = quiet ? 0 : -30 - 30 * alt - 420 * G.force;
    if (!quiet) audio.setWind(0.04 + 0.05 * alt);

    // streaks of snow and dust blow across during a gust
    const reduced = settings.data.reducedMotion;
    const density = tier().particleDensity * (reduced ? 0.3 : 1);
    const view = this.rig.view();
    const spawn = (front: boolean, fleck: boolean, speedK: number, drift = false) => {
      const y = drift
        ? this.player.y - 14 + (Math.random() - 0.5) * 70
        : fleck
          ? Phaser.Math.Linear(view.y, view.y + view.h, 0.15 + Math.random() * 0.75)
          : this.player.y - 220 + Math.random() * 320 + (front ? 60 : 0);
      const img = this.add
        .image(view.x + view.w + 40 + Math.random() * 120, y, drift ? 'common:mist' : fleck ? 'common:orb' : STREAK_KEY)
        .setDepth(front ? 92 : drift ? 52 : 47)
        .setAlpha(0);
      if (drift) img.setScale((0.5 + Math.random() * 0.4) / this.Q, (0.35 + Math.random() * 0.2) / this.Q).setTint(0xf8f2fa);
      else if (fleck) img.setScale((0.07 + Math.random() * 0.09) / this.Q).setTint(0xfffaf4);
      else img.setScale(0.6 + Math.random() * 1.0, 0.7 + Math.random() * 0.6).setTint(0xfffaf6);
      const vx = -(drift ? 520 : fleck ? 380 : 900) * speedK * (0.7 + Math.random() * 0.6);
      const a = drift ? 0.32 + Math.random() * 0.2 : fleck ? 0.95 : 0.35 + Math.random() * 0.3;
      this.streaks.push({ img, vx, life: 0, max: (view.w + 400) / -vx, a, wob: Math.random() * 6, fleck: fleck || drift });
    };
    if (!quiet && G.force > 0.1) {
      this.streakTimer -= dt * G.force * density;
      while (this.streakTimer <= 0) {
        this.streakTimer += 0.045;
        const r = Math.random();
        spawn(Math.random() < 0.25, r < 0.5, 0.8 + G.force * 0.5, r > 0.86);
      }
    }
    // a few flecks always drift on the high slopes
    if (!quiet) {
      this.fleckTimer -= dt * density * (0.4 + alt);
      if (this.fleckTimer <= 0) {
        this.fleckTimer = 0.9;
        spawn(false, true, 0.12 + 0.1 * alt);
      }
    }
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.life += dt;
      const t = s.life / s.max;
      s.img.x += s.vx * dt;
      s.img.y += Math.sin(s.life * 3 + s.wob) * (s.fleck ? 22 : 6) * dt + (s.fleck ? 6 * dt : 0);
      const env = Math.min(1, t * 6) * Math.min(1, (1 - t) * 4);
      s.img.setAlpha(s.a * env * (quiet && !s.fleck ? 0.4 : 1));
      if (t >= 1 || s.img.x < view.x - 260) {
        s.img.destroy();
        this.streaks.splice(i, 1);
      }
    }
  }

  private drawRibbons(): void {
    const g = this.ribbonG;
    g.clear();
    const view = this.rig.view();
    const t = this.sceneTime;
    const pts: Phaser.Math.Vector2[] = [];
    for (const r of this.ribbons) {
      if (r.x < view.x - 80 || r.x > view.x + view.w + 80) continue;
      const target = r.summit && this.phase !== 'climb' ? this.windLift * 0.5 : this.windLift;
      r.lift += (target - r.lift) * 0.08;
      const lift = r.lift;
      const n = 8;
      const seg = r.len / n;
      // hanging (down, a little downwind) .. streaming (left, slightly up)
      const base = Phaser.Math.Linear(Math.PI / 2 + 0.25, Math.PI - 0.1, Math.min(1, lift));
      const amp = 0.06 + 0.42 * lift;
      const freq = 1.2 + 9 * lift;
      let x = r.x;
      let y = r.y;
      const L: [number, number][] = [];
      const R: [number, number][] = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const a = base + Math.sin(t * freq - i * 0.9 + r.ph) * amp * (0.3 + u);
        const w = r.w * (1 - 0.65 * u);
        const nxv = -Math.sin(a);
        const nyv = Math.cos(a);
        L.push([x + nxv * w * 0.5, y + nyv * w * 0.5]);
        R.push([x - nxv * w * 0.5, y - nyv * w * 0.5]);
        x += Math.cos(a) * seg;
        y += Math.sin(a) * seg;
      }
      pts.length = 0;
      for (const [px, py] of L) pts.push(new Phaser.Math.Vector2(px, py));
      for (let i = R.length - 1; i >= 0; i--) pts.push(new Phaser.Math.Vector2(R[i][0], R[i][1]));
      g.fillStyle(r.col, 0.95);
      g.fillPoints(pts, true);
    }
    // stronger world cue: the ribbons nearest the traveller glow while the wind gathers
    const G = this.gust;
    const cue = this.hintStage >= 2 && (G.phase === 'rise' || G.phase === 'gust') ? 0.45 + 0.2 * Math.sin(t * 4) : 0;
    for (const glow of this.ribbonGlow) {
      const near = Math.abs(glow.x - this.player.x) < 700 ? 1 : 0;
      glow.setAlpha(glow.alpha + (cue * near - glow.alpha) * 0.1);
    }
  }

  /** The traveller's body language in the wind. */
  private poseInWind(): void {
    const pl = this.player;
    const G = this.gust;
    if (this.pushedNow && this.inputState.move.x > 0) {
      // keep facing up the slope while slipping back; lean into the wind
      pl.facing = 1;
      pl.body.setFlipX(false);
      pl.glow.setFlipX(false);
      pl.body.rotation += 0.12 * G.force;
    }
    // standing still as the gust hits: crouch low and let it pass
    if (G.phase === 'gust' && G.force > 0.3 && !this.inputState.active && pl.speed < 6) pl.sitting = true;
  }

  // ------------------------------------------------------------ summit
  private get atSummit(): boolean {
    const x = this.player.x;
    // up to the cloud gate too: a player who walks until stopped must still be "at the summit"
    return x >= this.P.summit.x0 && x <= Math.max(this.P.summit.x1 + 20, this.P.gateX + 10);
  }

  private arriveSummit(): void {
    this.phase = 'summit';
    this.vistaAllowed = false;
    this.gust.phase = 'idle';
    services.overlay.hint(null);
    this.hints.update(0, false, true);
    // the wind simply stops
    audio.duck('ambience', 0, 0.25);
    audio.duck('music', 0, 1.2);
    this.bed?.setLevel?.(0);
    services.overlay.caption(MOUNTAIN_TEXT.capSummitQuiet, 4200);
    for (const s of this.streaks) s.vx *= 0.15;
    if (this.solved) this.phase = 'done';
  }

  private startVista(): void {
    this.phase = 'vista';
    this.vistaT = 0;
    services.overlay.hint(null);
    if (!settings.data.reducedMotion) this.rig.targetZ = SUMMIT_ZOOM;
  }

  private spawnLight(): void {
    this.phase = 'light';
    this.lightT = 0;
    const pl = this.player;
    const x = pl.x + 30 * pl.facing;
    const y = pl.y - 40;
    const img = this.add.image(x, y, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xffdca4).setDepth(50.4).setAlpha(0).setScale(0.05);
    const core = this.add.image(x, y, 'common:star').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff6e0).setDepth(50.41).setAlpha(0).setScale(0.05);
    // a normal-blended warm disc keeps the light readable against pale mist and snow
    const halo = this.add.image(x, y, 'common:orb').setTint(0xffc27a).setDepth(50.39).setAlpha(0).setScale(0.05);
    this.light = { img, core, halo, x, y, a: 0, s: 0 };
    audio.play('sfx', lightAppears);
    this.time.delayedCall(500, () => services.overlay.caption(MOUNTAIN_TEXT.capLightNear, 4500));
  }

  private updateLight(dt: number): void {
    const L = this.light;
    if (!L) return;
    const pl = this.player;
    const Q = this.Q;
    this.lightT += dt;
    const t = this.lightT;
    const cx = pl.x;
    const cy = pl.y - 28;
    let tx = L.x;
    let ty = L.y;
    let depth = 50.4;
    if (this.phase === 'light') {
      if (t < 1.4) {
        // appears right beside them
        tx = cx + 30 * pl.facing;
        ty = cy - 12 + Math.sin(t * 2) * 2;
        L.a = Math.min(1, t / 1.2);
        L.s = Phaser.Math.Easing.Sine.Out(Math.min(1, t / 1.2));
      } else if (t < 7.4) {
        // drifts once around them
        const u = (t - 1.4) / 6;
        const ang = (pl.facing > 0 ? 0 : Math.PI) + u * Math.PI * 2 * pl.facing;
        tx = cx + Math.cos(ang) * 34;
        ty = cy - 10 + Math.sin(ang) * 12 - Math.sin(u * Math.PI) * 8;
        depth = Math.sin(ang) * pl.facing < 0 ? 49.5 : 50.4;
      } else if (t < 8.8) {
        // touches their chest
        const u = Phaser.Math.Easing.Sine.InOut((t - 7.4) / 1.4);
        tx = Phaser.Math.Linear(cx + 34 * pl.facing, cx + 4 * pl.facing, u);
        ty = Phaser.Math.Linear(cy - 10, pl.y - (pl.sitting ? 15 : 24), u);
        L.s = 1 - 0.4 * u;
      } else if (t < 10.8) {
        if (!this.solved) this.touchChest();
        tx = cx + 4 * pl.facing;
        ty = pl.y - (pl.sitting ? 15 : 24);
        L.a = Math.max(0.35, 1 - (t - 8.8) * 1.2);
      } else {
        // floats out ahead, showing the way
        L.a = Math.min(1, L.a + dt * 0.8);
        L.s = Math.min(1, L.s + dt * 0.5);
        this.phase = 'guide';
      }
      if (this.phase === 'light') {
        L.x = tx;
        L.y = ty;
      }
    }
    if (this.phase === 'guide') {
      const ex = this.layout.exit.x - 60;
      const want = Math.min(ex, Math.max(L.x, pl.x + 180));
      // keep a little ahead; wait (hovering) when the traveller lingers
      if (want > L.x) L.x += Math.min(want - L.x, Math.max(40, (want - L.x) * 1.4) * dt);
      const bob = Math.sin(this.sceneTime * 1.7) * 4;
      const gy = this.pathY(L.x) - 38 + bob;
      L.y += (gy - L.y) * Math.min(1, dt * 2.5);
      depth = 50.4;
      if (L.x >= ex - 2 && pl.x > ex - 260) L.a = Math.max(0, L.a - dt * 0.4); // into the mist
      else L.a = Math.min(1, L.a + dt * 0.5);
      L.s = Math.min(1, L.s + dt * 0.5);
    }
    const flick = 0.9 + 0.1 * Math.sin(this.sceneTime * 5.3) * Math.sin(this.sceneTime * 2.1);
    L.img.setPosition(L.x, L.y).setScale(((0.55 + 0.05 * Math.sin(this.sceneTime * 2)) * L.s) / Q).setAlpha(L.a * flick).setDepth(depth);
    L.core.setPosition(L.x, L.y).setScale((0.8 * L.s) / Q).setAlpha(L.a).setDepth(depth + 0.01);
    L.halo.setPosition(L.x, L.y).setScale((1.1 * L.s) / Q).setAlpha(L.a * 0.32).setDepth(depth - 0.01);
  }

  private touchChest(): void {
    this.solved = true;
    save.discover('mountain-summit'); // v2: persisted (world agent: convert to a Discovery)
    audio.play('sfx', lightTouches);
    // a brief warmth in the chest, then it settles back (the real inner glow is kept for the finale)
    this.glow.v = 0;
    this.tweens.add({
      targets: this.glow,
      v: 0.6,
      duration: 700,
      ease: 'Sine.easeOut',
      onComplete: () => this.tweens.add({ targets: this.glow, v: 0, duration: 2600, ease: 'Sine.easeInOut' }),
    });
    this.lightRing(this.player.x, this.player.y - 24, 2.2, 2200, 60, 0xffe6c0);
    this.time.delayedCall(1400, () => {
      void services.overlay.clue(MOUNTAIN_TEXT.clue);
      this.exitOpen = true;
      this.partMist(false);
      // the world breathes again, softly
      audio.duck('ambience', 0.6, 6);
      audio.duck('music', 1, 8);
      audio.setWind(0.03);
    });
  }

  private partMist(instant: boolean): void {
    for (const m of this.descentMist) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      if (instant) {
        m.ay -= 90;
        m.baseAlpha = m.alpha = 0.12;
      } else {
        this.tweens.add({
          targets: m,
          ay: m.ay - 70 - Math.random() * 60,
          ax: m.ax + dir * 80,
          baseAlpha: 0.12,
          alpha: 0.12,
          duration: 6000,
          ease: 'Sine.easeInOut',
        });
      }
    }
  }

  protected override onStillEnd(): void {
    super.onStillEnd();
    if (this.phase === 'vista') {
      // moved before anything happened: the view closes again
      this.phase = 'summit';
      this.rig.targetZ = BASE_ZOOM;
    } else if (this.phase === 'light' || this.phase === 'guide' || this.phase === 'done') {
      this.rig.targetZ = BASE_ZOOM;
    }
  }

  // ------------------------------------------------------------ loop
  protected sceneUpdate(dt: number): void {
    const pl = this.player;
    const P = this.P;
    // a tap anywhere up (or down) the slope means "walk there along the path"
    const tap = this.inputState.tapTarget;
    if (tap) {
      const [a, b] = this.bandAt(tap.x);
      tap.y = Phaser.Math.Clamp(tap.y, a, b);
    }
    if (!this.bed && this.phase === 'climb') {
      this.bedTry -= dt;
      if (this.bedTry <= 0) {
        this.bedTry = 1;
        this.tryBed();
      }
    }

    // effort: slower on the steep stretches (uphill most)
    const sl = this.slope(pl.x);
    const dir = pl.vx !== 0 ? Math.sign(pl.vx) : pl.facing;
    const uphill = sl * dir < 0;
    pl.maxSpeed = 150 * (1 - Math.min(uphill ? 0.4 : 0.22, Math.abs(sl) * (uphill ? 2.7 : 1.2)));

    // phases
    if (this.phase === 'climb' && pl.x >= P.summit.x0) this.arriveSummit();
    if (this.phase === 'summit' && this.atSummit && this.stillness.stillFor >= 3) this.startVista();
    if (this.phase === 'vista') {
      this.vistaT += dt;
      if (this.vistaT >= (settings.data.reducedMotion ? 3 : 5.2)) this.spawnLight();
    }
    this.hints.update(dt, this.inClimb && this.pushStreak >= 2, this.phase !== 'climb');
    this.summitHints.update(dt, this.phase === 'summit' && this.atSummit && !this.solved, this.phase !== 'summit');

    this.updateGusts(dt);
    this.updateWind(dt);
    this.poseInWind();
    this.updateLight(dt);
    pl.setGlow(this.glow.v);

    this.applyDolly();
    this.placeFarPlane(dt);
    this.drawRibbons();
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
    return `${super.debugText()}\nphase ${this.phase}  gust ${G.phase} ${G.force.toFixed(2)} next ${G.next.toFixed(1)}  pushed ${G.pushed.toFixed(0)}  streak ${this.pushStreak}  hint ${this.hintStage}/${this.summitStage}\nalt ${this.altitude(this.player.x).toFixed(2)}  lift ${this.windLift.toFixed(2)}  maxV ${this.player.maxSpeed.toFixed(0)}`;
  }
}
