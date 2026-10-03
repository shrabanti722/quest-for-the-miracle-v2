/**
 * Valley of Thoughts — the emotional centre (GDD §4 "Valley of Thoughts", §5).
 *
 * A misty valley under the cosmic-day sky (v2.1): lit meadow, spruce groves, pale
 * rock pillars and a river far below, luminous mist. At its centre a split standing
 * stone (two plain weathered slabs) with one white flower; a quiet figure sits on a
 * flat rock beside it. Paths curve away into the mist and every one of them bends
 * back to the stone: two short loops
 * shaped like a figure eight, the stone at the waist (see valley/net.ts and the
 * loop note in tools/art/valley.py). Moving doubles of the traveller walk them:
 * the hurried one ahead (beckoning), the returning one back along the entry path,
 * the uncertain one switching branches. Following any of them brings the
 * traveller around and back to the stone — honestly, on foot, with no teleport,
 * no flash, no reprimand and no lost progress.
 *
 *   arrival      the stone, branching trails, moving doubles; the quiet figure faint
 *   first loop   "This stone again." and the ground around the seated figure clears
 *   second loop  the quiet figure is clearer, the chime motif sounds and visibly pulses,
 *                "Sit beside the traveller." and Show the way are offered
 *   recognition  approaching the seated figure shows Sit (no loop needed); Sit, or
 *                3 s of stillness in the seating zone, starts the reveal
 *   open path    the fog thins over ~5 s from the seat outward; the doubles keep walking;
 *                "Not every thought is a path." stays until the traveller moves on or
 *                dismisses it; the fourth path (natural rock ledges, a lower path,
 *                stepping stones across the stream) stays open
 *
 * The reveal is the Discovery 'valley-path' (save, restore, Show the way, Help).
 */
import Phaser from 'phaser';
import { audio, type Bed, type Material } from '../audio/AudioDirector';
import { beckonAir, echoStep, fogBreath, ghostStep, streamBed } from '../audio/synths/valley';
import { VISTA_ZOOM } from '../core/CameraRig';
import { tier } from '../core/GameState';
import { Discovery, type StartHow } from '../core/Discovery';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { loadSprite } from '../core/SvgLayerLoader';
import { WorldScene } from '../core/WorldScene';
import { CHAPTERS } from '../data/chapters';
import { LINES } from '../data/lines';
import { VALLEY_TEXT } from '../data/text/valley';
import { assetBase } from '../data/worlds';
import { Double, makeDoubleTextures, type DoubleEnv, type Step } from './valley/doubles';
import { ValleyFog, type FogState } from './valley/fog';
import { corridorPts, valleyPoints, type ValleyPoints } from './valley/layout';
import { depthScale, WalkNet, type NetPt } from './valley/net';

/** sprites drawn by tools/art/valley.py (w, h in design px; base point in sprite px) */
const SPRITES = {
  stone: { file: 'stone.svg', w: 220, h: 250, ox: 110, oy: 240 },
  grove: { file: 'grove.svg', w: 520, h: 300, ox: 260, oy: 290 },
  pine: { file: 'pine.svg', w: 200, h: 290, ox: 100, oy: 280 },
} as const;
type SpriteName = keyof typeof SPRITES;
const SPRITE_Q = 1.25;

/** How far the traveller's body is lifted when sitting on the flat rock. */
const SEAT_LIFT = 21;
const QUIET_LIFT = 17;

interface Route {
  pts: NetPt[];
  i: number;
  cur: NetPt;
  resolve: ((ok: boolean) => void) | null;
}

interface Speech {
  at: () => NetPt;
  until: number;
}

const metric = (a: NetPt, b: NetPt) => Math.hypot(a.x - b.x, (a.y - b.y) * 2);

export class ValleyScene extends WorldScene {
  readonly world = 'valley' as const;
  // the shared 'valley' soundscape is built from synths/valley.ts (pad in E/A under the
  // chime motif + misty wind); the scene adds the stream by the stepping stones (see onEnter())
  readonly soundscape = 'valley' as const;

  private P!: ValleyPoints;
  private net!: WalkNet;
  private fog!: ValleyFog;
  private fogState: FogState = { lift: 0, wave: -1, patch: 40, pocket: 90 };
  private trailG!: Phaser.GameObjects.Graphics;
  private movers: Double[] = [];
  private quiet!: Double;
  private discovery!: Discovery;
  private route: Route | null = null;
  /** corridor followed by forgiving steering last frame (hysteresis) */
  private steerCid: string | null = null;
  private speech: Speech | null = null;
  private sprites: Partial<Record<SpriteName, Phaser.GameObjects.Image>> = {};
  private spritesReady: Promise<unknown> = Promise.resolve();
  private flowerGlow!: Phaser.GameObjects.Image;
  private seatGlow!: Phaser.GameObjects.Image;
  private quietGround!: Phaser.GameObjects.Image;
  /** a normal-blend pale-blue pool under the additive one (additive alone vanishes on the bright rock) */
  private quietPool!: Phaser.GameObjects.Image;
  private beds: Bed[] = [];
  private stream: Bed | null = null;
  private bedsWanted = false;
  private bedRetry = 0;

  // encounter state
  private loops = 0;
  private seenStone = false;
  private turnVisited = false;
  private opened = false;
  private revealing = false;
  private framing = 0;
  private seated = false;
  private hop = 0;
  private lineShownAt = -1;
  private quietVis = 0.3;
  private stillT = 0;
  private motifTimer = 0;
  private capDoublesShown = false;
  private capMotifShown = false;
  /** seconds the loop hint ("Sit beside the traveller.") has been up while far from the seat */
  private hintAway = -1;
  private lastBeckon = new Map<Double, boolean>();

  constructor() {
    super('Valley');
  }

  override init(data: object): void {
    super.init(data);
    this.movers = [];
    this.route = null;
    this.speech = null;
    this.sprites = {};
    this.beds = [];
    this.stream = null;
    this.bedsWanted = false;
    this.loops = 0;
    this.seenStone = false;
    this.turnVisited = false;
    this.opened = false;
    this.revealing = false;
    this.framing = 0;
    this.seated = false;
    this.hop = 0;
    this.lineShownAt = -1;
    this.quietVis = 0.3;
    this.stillT = 0;
    this.motifTimer = 4;
    this.capDoublesShown = false;
    this.capMotifShown = false;
    this.hintAway = -1;
    this.lastBeckon = new Map();
    this.fogState = { lift: 0, wave: -1, patch: 40, pocket: 90 };
  }

  override create(): void {
    // the depth-sorted sprites load alongside the layers
    const Q = tier().Q;
    const base = `${assetBase()}valley/`;
    this.spritesReady = Promise.all(
      (Object.keys(SPRITES) as SpriteName[]).map((k) => {
        const s = SPRITES[k];
        return loadSprite(this.textures, `valley:${k}`, base + s.file, s.w, s.h, Q * SPRITE_Q, (ctx) => placeholderSprite(ctx, k, s.w, s.h));
      }),
    );
    super.create();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.teardown());
  }

  // ------------------------------------------------------------------ setup
  protected setup(): void {
    const P = (this.P = valleyPoints(this.layout.points));
    const Q = this.Q;
    this.net = new WalkNet(P.net);
    this.exitOpen = false;
    // the exit must lie on the fourth path (guards a stale fallback layout, e.g. `?art=0`)
    const tp = corridorPts(P, 'true');
    if (tp.length) this.layout.exit.x = Math.min(this.layout.exit.x, tp[tp.length - 1].x - 80);
    this.vistaAllowed = true;
    this.particles.wind = 4;
    // cosmic day (v2.1): the shared airglow / vignette defaults; the mist supplies the pale tones

    makeDoubleTextures(this, Q);

    // sprites (the stone, the trees that hide the loops' return legs)
    const place = () => {
      if (!this.sys.isActive() && !this.sys.isPaused()) return;
      this.addSprite('stone', P.stone);
      this.addSprite('grove', P.grove);
      this.addSprite('pine', P.pine);
    };
    if ((Object.keys(SPRITES) as SpriteName[]).every((k) => this.textures.exists(`valley:${k}`))) place();
    else void this.spritesReady.then(place);

    // the flower's faint light, and a soft light on the ground at the seat (Show the way)
    this.flowerGlow = this.add
      .image(P.flower.x, P.flower.y, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xf2f7ff)
      .setScale(0.55 / Q)
      .setDepth(50.02)
      .setAlpha(0.16);
    // (normal blend, the clue cyan: an additive light would vanish on the bright daylight ground)
    this.seatGlow = this.add
      .image(P.seat.x + 22, P.seat.y - 3, 'common:orb')
      .setTint(0x3fc4f6)
      .setScale(4.4 / Q, 1.25 / Q)
      .setDepth(46)
      .setAlpha(0);

    // the quiet figure's steady light on the ground (grows a little with each loop): a pale-blue
    // pool that reads on the daylight rock, with an additive bright core over it
    this.quietPool = this.add
      .image(P.quiet.x - 4, P.quiet.y - 3, 'common:orb')
      .setTint(0x8fc2ff)
      .setScale(2.2 / Q, 0.7 / Q)
      .setDepth(46.05)
      .setAlpha(0.1);
    this.quietGround = this.add
      .image(P.quiet.x - 4, P.quiet.y - 4, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xcfe6ff)
      .setScale(2.2 / Q, 0.7 / Q)
      .setDepth(46.1)
      .setAlpha(0.1);

    // fog over the landscape, under the characters
    this.fog = new ValleyFog(this, Q, corridorPts(P, 'true'), this.layout.width, P.crossing.x0, 45);
    this.trailG = this.add.graphics().setDepth(46.5);

    // a few drifting mist motes in front, low and slow
    const density = this.particles.density;
    for (let x = 300; x < this.layout.width; x += 900 / Math.max(0.4, density)) {
      this.particles.mist(x, 560 + Math.random() * 40, 1, 200, 1.3, 0.22, 47).forEach((m) => {
        m.converges = false;
        m.img.setTint(0xf6f4ff);
      });
    }

    this.buildDoubles();
    if (new URLSearchParams(location.search).get('debug') === '1') (window as unknown as { __valley: ValleyScene }).__valley = this;

    // the reveal
    const seat = P.seat;
    this.discovery = new Discovery(this, {
      id: 'valley-path',
      zone: { x: seat.x, y: seat.y, r: 40 },
      verb: LINES.verbs.sit,
      verbAt: { x: seat.x + 20, y: seat.y, r: 100 },
      name: VALLEY_TEXT.quietName,
      stillSeconds: 3,
      hint: VALLEY_TEXT.sitBeside,
      hintAfter: 15,
      showWayAfter: 20,
      nearPad: 300,
      assistAt: { x: seat.x, y: seat.y },
      onProgress: (t) => (this.stillT = t),
      onStart: (how) => this.openPath(how),
      onComplete: () => {
        this.revealing = false;
        this.exitOpen = true;
      },
      restore: () => this.restoreOpen(),
    });

    // after the path is open: sit again beside the quiet figure (optional, no effect on progress)
    this.interact.add({
      id: 'valley-sit-again',
      x: seat.x + 10,
      y: seat.y,
      r: 90,
      label: LINES.verbs.sit,
      promptY: seat.y - 74,
      enabled: false,
      onInteract: () => void this.sitDown(),
    });

    this.registerA11y([
      {
        label: VALLEY_TEXT.approachStone,
        run: () => this.autoWalkTo(this.P.stone.x + 30, this.P.seat.y - 8),
        when: () => metric(this.player, { x: this.P.stone.x + 30, y: this.P.seat.y - 8 }) > 140,
      },
      {
        label: VALLEY_TEXT.sitBeside.replace(/\.$/, ''),
        run: async () => {
          if (metric(this.player, seat) > 110) await this.autoWalkTo(seat.x, seat.y);
          if (this.discovery.state === 'idle') this.discovery.start('verb');
          else void this.sitDown();
        },
      },
      {
        label: LINES.continueTo(CHAPTERS.sky.to),
        when: () => this.exitOpen && !this.transitioning,
        run: () => this.autoWalkTo(this.layout.exit.x + 60),
      },
    ]);

    // the valley answers the traveller's footsteps
    this.player.on('step', (k: number) => {
      const s = depthScale(this.player.y);
      audio.play('sfx', echoStep(Phaser.Math.FloatBetween(-0.35, 0.35), 0.012 * (0.5 + 0.5 * k) * s, 0.19 + Math.random() * 0.08));
    });

    // taps: route along the paths (and a brief observation when a figure is tapped)
    this.inputState.projectTap = (p) => this.onTap(p);
  }

  private addSprite(name: SpriteName, at: NetPt): void {
    if (this.sprites[name]) return;
    const s = SPRITES[name];
    const k = name === 'stone' ? 1.14 : 1;
    const img = this.add
      .image(at.x, at.y, `valley:${name}`)
      .setOrigin(s.ox / s.w, s.oy / s.h)
      .setScale(k / (this.Q * SPRITE_Q))
      .setDepth(50 + (at.y - 540) / 1000);
    this.sprites[name] = img;
  }

  private buildDoubles(): void {
    const P = this.P;
    const eout = corridorPts(P, 'eout');
    const eback = corridorPts(P, 'eback');
    const wfront = corridorPts(P, 'wfront');
    const wbend = corridorPts(P, 'wbend');
    const wback = corridorPts(P, 'wback');
    const eturn = P.net.plazas.find((p) => p.id === 'eturn') ?? { x: 1828, y: 538 };
    // free points below are in the layout's frame (stone at x 1110); `o` keeps them beside the stone
    const o = P.stone.x - 1110;
    const pt = (x: number, y: number): NetPt => ({ x: x + o, y });
    const at = (p: NetPt): NetPt => ({ x: p.x, y: p.y });

    const hurried: Step[] = [
      { kind: 'walk', pts: [eout[0], eout[1], pt(1520, 571)], speed: 135 },
      { kind: 'pause', t: 2.2, act: 'beckon' },
      { kind: 'walk', pts: [eout[2], eout[3]], speed: 150 },
      { kind: 'pause', t: 1.6, act: 'beckon' },
      { kind: 'walk', pts: [eout[4], at(eturn), ...eback], speed: 140 },
      { kind: 'walk', pts: [pt(1240, 572), pt(1290, 582)], speed: 100 },
      { kind: 'pause', t: 1.0, act: 'face', face: 1 },
    ];
    const returning: Step[] = [
      { kind: 'walk', pts: [wfront[3], wfront[2]], speed: 58 },
      { kind: 'pause', t: 1.4, act: 'lookBack' },
      { kind: 'walk', pts: [wfront[1], wfront[0]], speed: 58 },
      { kind: 'pause', t: 1.0, act: 'face', face: 1 },
      { kind: 'walk', pts: [...wbend.slice(1), ...wback.slice(1)], speed: 56 },
      { kind: 'pause', t: 2.2, act: 'face', face: 1 },
      { kind: 'walk', pts: [pt(1045, 578), pt(1035, 590)], speed: 50 },
    ];
    const uncertain: Step[] = [
      { kind: 'walk', pts: [wback[2], pt(970, 548)], speed: 66 },
      { kind: 'pause', t: 1.0, act: 'around' },
      { kind: 'walk', pts: [pt(1026, 560)], speed: 66 },
      { kind: 'pause', t: 0.7, act: 'around' },
      { kind: 'walk', pts: [pt(1120, 567), pt(1205, 567), eback[5], eback[4]], speed: 72 },
      { kind: 'pause', t: 1.1, act: 'around' },
      { kind: 'walk', pts: [pt(1272, 546)], speed: 66 },
      { kind: 'pause', t: 0.6, act: 'around' },
      { kind: 'walk', pts: [eback[4], eback[3], pt(1480, 500)], speed: 74 },
      { kind: 'pause', t: 1.2, act: 'around' },
      { kind: 'walk', pts: [eback[3], eback[4], eback[5], pt(1205, 567), pt(1120, 567), pt(1056, 566)], speed: 70 },
      { kind: 'pause', t: 1.6, act: 'face', face: -1 },
    ];
    const Q = this.Q;
    const h = new Double(this, 'hurried', pt(1290, 582), hurried, Q);
    const r = new Double(this, 'returning', pt(1035, 590), returning, Q);
    const u = new Double(this, 'uncertain', pt(1056, 566), uncertain, Q);
    this.movers = [h, r, u];
    // spread them out along their loops
    const env = this.doubleEnv(0);
    h.skip(3, env);
    r.skip(9, env);
    u.skip(5, env);
    this.quiet = new Double(this, 'quiet', P.quiet, [], Q);
    this.quiet.lift = QUIET_LIFT;
    this.quiet.alpha = 0.3;
    this.quiet.glowLevel = 0.3;
  }

  private doubleEnv(vis: number): DoubleEnv {
    const pl = this.player;
    return {
      player: pl,
      reduced: settings.data.reducedMotion,
      time: this.sceneTime,
      vis,
      followerNear: (d) => Math.hypot(pl.x - d.x, (pl.y - d.y) * 2) < 460 && pl.x < d.x + 30 && pl.x > this.P.stone.x - 140,
      onStep: (d) => {
        const dx = d.x - pl.x;
        const far = Phaser.Math.Clamp(1 - Math.abs(dx) / 800, 0, 1);
        const gain = 0.026 * far * depthScale(d.y);
        if (gain > 0.002) audio.play('sfx', ghostStep(Phaser.Math.Clamp(dx / 500, -1, 1), gain));
        if (!this.capDoublesShown && Math.abs(dx) < 500 && this.entered) {
          this.capDoublesShown = true;
          services.overlay.caption(VALLEY_TEXT.capDoubles);
        }
      },
    };
  }

  protected override onEnter(): void {
    this.bedsWanted = true;
    this.startBeds();
  }

  private startBeds(): void {
    if (!this.bedsWanted || this.beds.length) return;
    this.stream = audio.addBed('ambience', streamBed);
    if (!this.stream) return; // audio not running yet: retried from the update loop
    this.beds.push(this.stream);
  }

  private teardown(): void {
    this.endRoute(false);
    services.overlay.clueHide(true);
    this.beds.forEach((b) => b.stop(2.5));
    this.beds = [];
    this.movers.forEach((d) => d.destroy());
    this.quiet?.destroy();
    this.fog?.destroy();
  }

  // ------------------------------------------------------------------ walking
  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    if (!this.net) return super.constrain(x, y, px, py);
    // direct steering (keys / stick) is forgiving where paths branch; routes and taps
    // follow their waypoints exactly
    if (this.route || this.inputState?.tapTarget) {
      this.steerCid = null;
      return this.net.constrain(x, y);
    }
    const s = this.net.steer(px, py, x, y, this.steerCid);
    this.steerCid = s.cid;
    return s;
  }

  protected override bandAt(x: number): [number, number] {
    return this.net ? this.net.extentAt(x) : super.bandAt(x);
  }

  protected material(x: number, y: number): Material {
    const P = this.P;
    if (!P) return 'dirt';
    if (x > P.crossing.x0 - 10 && x < P.crossing.x1 + 10 && Math.abs(y - P.crossing.y) < 24) return 'stone';
    if (this.opened && x > P.ledges.x0 && x < P.ledges.x1 && y > 612) return 'stone';
    return 'dirt';
  }

  /** Route along the network (Show the way, the accessible route, Help, tests). */
  override autoWalkTo(x: number, y?: number): Promise<boolean> {
    if (!this.ready || !this.net) return Promise.resolve(false);
    this.endRoute(false);
    const target = y === undefined ? this.net.frontAt(x) : this.net.constrain(x, y);
    const pts = this.net.route({ x: this.player.x, y: this.player.y }, target);
    return new Promise((resolve) => this.setRoute(pts, resolve));
  }

  override get autoWalking(): boolean {
    return !!this.route?.resolve;
  }

  private onTap(p: NetPt): NetPt {
    // a tapped figure gets a brief observation (never required)
    const all = [...this.movers, this.quiet];
    const hit = all.find((d) => d.contains(p.x, p.y));
    if (hit) this.observe(hit);
    const q = this.net.constrain(p.x, p.y);
    if (metric(p, q) > 48) this.tapMarker(q.x, q.y);
    this.endRoute(false);
    const pts = this.net.route({ x: this.player.x, y: this.player.y }, q);
    this.route = { pts, i: 0, cur: pts[0], resolve: null };
    return pts[0];
  }

  private setRoute(pts: NetPt[], resolve: ((ok: boolean) => void) | null): void {
    if (!pts.length || metric(this.player, pts[pts.length - 1]) < 8) {
      resolve?.(true);
      return;
    }
    this.route = { pts, i: 0, cur: pts[0], resolve };
    this.inputState.tapTarget = pts[0];
  }

  private endRoute(ok: boolean): void {
    const r = this.route;
    this.route = null;
    r?.resolve?.(ok);
  }

  /** Feed the next waypoint to the input (the same path a tap uses). */
  private followRoute(): void {
    const r = this.route;
    if (!r) return;
    const inp = this.inputState;
    const pl = this.player;
    const last = r.i >= r.pts.length - 1;
    const d = metric(pl, r.cur);
    if (inp.tapTarget !== r.cur) {
      // reached (the input clears targets it reaches) or cancelled (steering, a new tap, blocked)
      if (inp.tapTarget === null && d < 12) {
        if (last) return this.endRoute(true);
      } else return this.endRoute(false);
    } else if (!last && d < 26) {
      // round the corner early so the walk flows
    } else return;
    r.i++;
    if (r.i >= r.pts.length) return this.endRoute(true);
    r.cur = r.pts[r.i];
    inp.tapTarget = r.cur;
  }

  // ------------------------------------------------------------------ the encounter
  private onLoop(): void {
    this.loops++;
    const reduced = settings.data.reducedMotion;
    if (this.opened) return;
    if (this.loops === 1) {
      // "This stone again." — a quiet observation above the traveller
      this.say(VALLEY_TEXT.loop, () => ({ x: this.player.x, y: this.player.y - 96 * depthScale(this.player.y) }), 4200);
      services.overlay.describe(VALLEY_TEXT.srLoop);
      this.lightRing(this.P.quiet.x, this.P.quiet.y - 6, reduced ? 3 : 6, 3200, 46.2, 0xdcecff).setAlpha(0.22);
    }
    if (this.loops >= 2) {
      // the quiet figure is clearer, the chime sounds and pulses; offer Sit and Show the way
      services.overlay.hint(VALLEY_TEXT.sitBeside);
      this.hintAway = 0;
      this.discovery.noteLoop();
      this.motifTimer = Math.min(this.motifTimer, 1.2);
    }
  }

  /** A short line placed above a world point (observations, "This stone again."). */
  private say(text: string, at: () => NetPt, ms: number): void {
    this.speech = { at, until: this.sceneTime + ms / 1000 };
    const p = at();
    const s = this.rig.worldToScreen(p.x, p.y, this.game.canvas);
    services.overlay.placeLine(s.x, s.y);
    services.overlay.npcLine(text, ms);
  }

  private observe(d: Double): void {
    const text =
      d.kind === 'hurried'
        ? VALLEY_TEXT.obsHurried
        : d.kind === 'returning'
          ? VALLEY_TEXT.obsReturning
          : d.kind === 'uncertain'
            ? VALLEY_TEXT.obsUncertain
            : VALLEY_TEXT.obsQuiet;
    this.say(text, () => ({ x: d.x, y: d.y - d.lift - 92 * d.k }), 2600);
  }

  /** The reveal (Discovery onStart): visible within a second; resolves when the fog has opened. */
  private openPath(how: StartHow): Promise<void> {
    const reduced = settings.data.reducedMotion;
    this.opened = true;
    this.revealing = true;
    this.net.setGate('open', true);
    services.overlay.hint(null);
    const P = this.P;
    // 1. within a second: the quiet figure's light answers, the familiar chime
    this.tweens.add({ targets: this.quiet, glowLevel: 0.62, duration: reduced ? 300 : 900, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.quiet, glowLevel: 0.42, delay: 2600, duration: 2400, ease: 'Sine.easeInOut' });
    this.lightRing(P.quiet.x - 20, P.quiet.y - 8, reduced ? 3 : 8, 3600, 46.2, 0xe6f2ff).setAlpha(0.3);
    this.time.delayedCall(350, () => this.motif('soft', P.quiet.x));
    // 2. the traveller sits beside the quiet figure (unless they choose to walk on)
    void how;
    void this.sitDown();
    // 3. the fog thins from the seat outward; the doubles keep walking
    audio.play('ambience', fogBreath);
    services.overlay.caption(VALLEY_TEXT.capFogLifts, 5000);
    const dur = reduced ? 1200 : 5200;
    this.tweens.add({ targets: this.fogState, lift: 1, duration: dur, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.fogState, patch: 230, duration: dur, ease: 'Sine.easeOut' });
    const wave = { v: 0 };
    const total = this.fog.pathLength + 300;
    this.tweens.add({
      targets: wave,
      v: total,
      duration: reduced ? 1200 : 5600,
      ease: 'Sine.easeIn',
      onUpdate: () => (this.fogState.wave = wave.v),
      onComplete: () => (this.fogState.wave = Infinity),
    });
    this.tweens.add({ targets: this.flowerGlow, alpha: 0.32, duration: dur, ease: 'Sine.easeInOut' });
    this.framing = 1;
    // 4. the line, held until the traveller moves on or dismisses it; high in the open sky, so
    //    the opened path (the ledges and the lower path, low in the frame) stays in view
    this.time.delayedCall(reduced ? 900 : 2600, () => {
      if (this.lineShownAt >= 0) return;
      void services.overlay.clue(VALLEY_TEXT.clue, { hold: true, high: true });
      this.lineShownAt = this.sceneTime;
      services.overlay.describe(VALLEY_TEXT.srOpen);
    });
    return new Promise((resolve) => this.time.delayedCall(reduced ? 1400 : 5800, resolve));
  }

  /** Walk to the seat if needed, then sit on the flat rock beside the quiet figure. */
  private async sitDown(walk = true): Promise<void> {
    const P = this.P;
    if (walk && metric(this.player, P.seat) > 6) {
      const ok = await this.autoWalkTo(P.seat.x, P.seat.y);
      if (!ok || !this.sys.isActive()) return;
    }
    this.player.facing = 1;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.sitting = true;
    this.seated = true;
    this.stillness.reset();
    // the quiet figure glances at the traveller, then back toward the valley
    this.quiet.facing = -1;
    this.time.delayedCall(4200, () => (this.quiet.facing = 1));
  }

  private restoreOpen(): void {
    this.opened = true;
    this.net.setGate('open', true);
    this.fogState.lift = 1;
    this.fogState.wave = Infinity;
    this.fogState.patch = 230;
    this.quietVis = 0.85;
    this.flowerGlow.setAlpha(0.32);
    this.exitOpen = true;
  }

  // ------------------------------------------------------------------ update
  protected sceneUpdate(dt: number): void {
    const P = this.P;
    const pl = this.player;
    const reduced = settings.data.reducedMotion;
    if (this.bedsWanted && !this.beds.length && (this.bedRetry -= dt) <= 0) {
      this.bedRetry = 1;
      this.startBeds();
    }
    this.followRoute();

    // perspective: smaller and a little slower further up the valley
    const k = depthScale(pl.y);
    pl.root.setScale(k);
    pl.maxSpeed = 150 * (0.4 + 0.6 * k);

    // sitting on the rock: lift the body onto it; standing up lowers it again
    if (this.seated && pl.speed > 6) {
      this.seated = false;
      pl.sitting = false;
    }
    const onRock = this.seated && metric(pl, P.seat) < 14;
    this.hop += ((onRock ? SEAT_LIFT : 0) - this.hop) * Math.min(1, dt * (reduced ? 20 : 7));
    pl.hop = this.hop;
    this.interact.zones.find((z) => z.id === 'valley-sit-again')!.enabled = this.discovery.done && !this.seated;

    // loops: around one of the turns and back to the stone
    const tags = this.net.tagsAt(pl.x, pl.y);
    const atStone = tags.has('hub') && Math.abs(pl.x - P.stone.x) < 230;
    if (atStone) {
      if (!this.seenStone) this.seenStone = true;
      else if (this.turnVisited) this.onLoop();
      this.turnVisited = false;
    } else if (this.seenStone && (tags.has('e-turn') || (tags.has('w-turn') && pl.y < 574))) this.turnVisited = true;

    // the quiet figure: faint at first, clearer with each loop and as the traveller comes near
    const d = metric(pl, P.quiet);
    const near = Phaser.Math.Clamp(1 - (d - 60) / 300, 0, 1);
    const target = this.opened ? 0.88 : [0.3, 0.5, 0.74][Math.min(2, this.loops)] + 0.22 * near + 0.12 * this.stillT;
    this.quietVis += (target - this.quietVis) * Math.min(1, dt * (reduced ? 4 : 0.9));
    this.quiet.alpha = this.quietVis;
    const gsx = (1.6 + 1.6 * this.quietVis) / this.Q;
    const gsy = (0.5 + 0.45 * this.quietVis) / this.Q;
    this.quietPool.setAlpha(0.1 + 0.32 * this.quietVis).setScale(gsx * 1.08, gsy * 1.1);
    this.quietGround.setAlpha(0.12 + 0.4 * this.quietVis).setScale(gsx * 0.8, gsy * 0.8);
    if (!this.opened) {
      const patch = [44, 96, 140][Math.min(2, this.loops)] + 30 * near + 40 * this.stillT;
      this.fogState.patch += (patch - this.fogState.patch) * Math.min(1, dt * (reduced ? 4 : 0.7));
    }
    this.fogState.pocket = 70 + 40 * Math.min(1, this.stillness.stillFor / 3);

    // after the second loop the motif sounds near the stone, and visibly pulses with it
    if (!this.opened && this.loops >= 2) {
      this.motifTimer -= dt;
      if (this.motifTimer <= 0 && d < 900) {
        this.motifTimer = 12;
        this.motif(d < 400 ? 'soft' : 'faint', P.quiet.x);
        this.lightRing(P.quiet.x, P.quiet.y - 20, reduced ? 1.6 : 2.6, 2600, 50.2, 0xe8f3ff).setAlpha(0.3);
        this.tweens.add({ targets: this.quiet, glowLevel: 0.58, duration: 500, yoyo: true, hold: 600, ease: 'Sine.easeInOut' });
        if (!this.capMotifShown) {
          this.capMotifShown = true;
          services.overlay.caption(VALLEY_TEXT.capMotif);
        }
      }
    }

    // the loop hint fades if the traveller wanders far from the stone (it returns near it)
    if (this.hintAway >= 0) {
      if (this.opened) this.hintAway = -1;
      else if (d > 700) {
        this.hintAway += dt;
        if (this.hintAway > 8 && services.overlay.hintText === VALLEY_TEXT.sitBeside) {
          services.overlay.hint(null);
          this.hintAway = -1;
        }
      } else this.hintAway = 0;
    }

    // Show the way / Help gently highlights the seat
    const assisting = this.discovery.state === 'idle' && (services.overlay.wayVisible || this.discovery.assisted);
    const sg = assisting ? 0.5 + (reduced ? 0.08 : 0.12 * Math.sin(this.sceneTime * 2.2)) : this.discovery.state === 'idle' ? 0.08 * this.stillT : 0;
    this.seatGlow.setAlpha(this.seatGlow.alpha + (sg - this.seatGlow.alpha) * Math.min(1, dt * 3));

    // the doubles
    const env = this.doubleEnv(1);
    for (const m of this.movers) {
      env.vis = (this.opened ? 1 : 0.94) * (0.78 + 0.22 * Phaser.Math.Clamp((depthScale(m.y) - 0.72) / 0.28, 0, 1));
      m.update(dt, env);
      const b = m.beckoning;
      if (b && !this.lastBeckon.get(m) && Math.abs(m.x - pl.x) < 650) audio.play('sfx', beckonAir(Phaser.Math.Clamp((m.x - pl.x) / 600, -1, 1)));
      this.lastBeckon.set(m, b);
    }
    env.vis = 1;
    this.quiet.update(dt, env);
    this.trailG.clear();
    for (const m of this.movers) m.drawTrail(this.trailG, this.sceneTime, this.opened ? 0.9 : 1);

    // the stream is heard near the stepping stones
    this.stream?.setLevel?.(Phaser.Math.Clamp(1 - Math.abs(pl.x - (P.crossing.x0 + P.crossing.x1) / 2) / 1100, 0, 1) * (this.opened ? 1 : 0.55));

    // the held line: until the traveller has moved on (or it was dismissed)
    if (this.lineShownAt >= 0 && services.overlay.clueHeld && this.sceneTime - this.lineShownAt > 4 && metric(pl, P.seat) > 260) services.overlay.clueHide();

    // keep the traveller, the walking figures and the opened path in view during the reveal
    if (this.framing > 0) {
      if (this.revealing || this.seated) {
        if (!reduced) this.rig.targetZ = VISTA_ZOOM;
        this.rig.lookAhead += (240 - this.rig.lookAhead) * Math.min(1, dt * 1.2);
      } else this.framing = 0;
    }

    // speech bubbles follow their speaker
    if (this.speech) {
      if (this.sceneTime > this.speech.until) this.speech = null;
      else {
        const p = this.speech.at();
        const s = this.rig.worldToScreen(p.x, p.y, this.game.canvas);
        services.overlay.placeLine(s.x, s.y);
      }
    }

    // fog
    this.flowerGlow.setScale((0.55 + (reduced ? 0 : 0.03 * Math.sin(this.sceneTime * 0.9))) / this.Q);
    this.fog.draw(this.rig.view(), this.sceneTime, this.fogState, { player: pl, stone: P.stone, quiet: P.quiet }, reduced);
  }

  /** dev: a compact state summary (`?debug=1`: window.__valley.dbg()) */
  dbg(): unknown {
    const r = (v: number) => Math.round(v);
    return {
      p: [r(this.player.x), r(this.player.y)],
      loops: this.loops,
      opened: this.opened,
      state: this.discovery?.state,
      exit: this.exitOpen,
      movers: this.movers.map((d) => [d.kind, r(d.x), r(d.y)]),
      route: this.route?.pts.map((q) => [r(q.x), r(q.y)]),
    };
  }

  protected override debugText(): string {
    const pl = this.player;
    const tags = this.net ? [...this.net.tagsAt(pl.x, pl.y)].join(',') : '';
    return `${super.debugText()}\nloops ${this.loops} seen ${this.seenStone} turn ${this.turnVisited} opened ${this.opened} [${tags}]\nquiet ${this.quietVis.toFixed(2)} patch ${this.fogState.patch.toFixed(0)} lift ${this.fogState.lift.toFixed(2)} route ${this.route ? `${this.route.i}/${this.route.pts.length}` : '-'}`;
  }
}

/** Plain stand-ins for the sprites when the SVG art is unavailable (?art=0). */
function placeholderSprite(ctx: CanvasRenderingContext2D, name: SpriteName, w: number, h: number): void {
  if (name === 'stone') {
    ctx.fillStyle = '#5a6278';
    ctx.beginPath();
    ctx.moveTo(40, h - 10);
    ctx.lineTo(50, h - 220);
    ctx.lineTo(108, h - 200);
    ctx.lineTo(106, h - 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(116, h - 10);
    ctx.lineTo(126, h - 180);
    ctx.lineTo(178, h - 170);
    ctx.lineTo(180, h - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(111, h - 128, 5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = 'rgba(30,48,60,0.9)';
  const n = name === 'grove' ? 4 : 1;
  for (let i = 0; i < n; i++) {
    const cx = (w / (n + 1)) * (i + 1);
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.15);
    ctx.lineTo(cx + 40, h - 12);
    ctx.lineTo(cx - 40, h - 12);
    ctx.closePath();
    ctx.fill();
  }
}

