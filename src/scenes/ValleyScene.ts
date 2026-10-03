/**
 * Valley of Thoughts — the emotional centre (GDD §4 "Valley of Thoughts", §5), staged like
 * v1's valley (product owner, 3 October 2026) in the v2.1 cosmic-day art.
 *
 * A lit valley under the cosmic-day sky, filled with soft luminous fog (periwinkle-ivory,
 * never grey). v1's visibility pocket travels with the traveller (wider when they stand
 * still, smaller while they walk). At the centre a split standing stone (two plain
 * weathered slabs) with one white flower; beside it, on a flat rock, a quiet figure: a
 * steady light glimpsed in the fog. Paths run on from the stone into the fog.
 *
 *   arrival      walking in, pale copies peel out of the traveller's own body (a soft
 *                breath, a shimmer) and stride off on different paths: the hurried one
 *                rushes ahead and beckons, the uncertain one starts one way and switches,
 *                the returning one walks back the way the traveller came
 *   a loop       pushing on along any path into the fog while unresolved: the fog thickens,
 *                closes in to white with a soft whoosh, and the traveller is back at the
 *                stone with the white flower, facing it as when they first arrived (no lost
 *                progress, no reprimand); the copies step out of them again and go off the
 *                same ways. First loop: "This stone again." Second loop: the quiet figure is
 *                clearer, the recurring tune pulses, Sit and Show the way are offered.
 *                Each loop clears a little more ground around the quiet figure; further
 *                loops never get harder
 *   realization  Sit beside the quiet figure (or 3 s of stillness in the seat zone, or Show
 *                the way): it turns to the traveller and dissolves into them in a warm-ivory
 *                and cyan light (the recurring tune), a ring of light spreads, and the fog
 *                lifts in a slow wave from the traveller outward, revealing the plain path
 *                that was there all along (rock ledges down to the stepping stones). The
 *                copies halt and turn toward the light, then drift on, fainter (they never
 *                vanish). After 2.5 s of quiet: "Not every thought is a path." (held in the
 *                upper sky until the traveller moves on or dismisses it)
 *
 * Realization timeline (s from sitting): 0 the quiet one turns · 0.4 the tune · 1.3–3.5 it
 * drifts into the traveller, the light gathers · 3.5 the light (rings, a soft chord), the
 * copies halt, the fog wave starts · 6 the traveller may rise · 7.6 the copies drift on ·
 * 9.5 the fog has lifted (exit open) · 12 the line. Reduced motion: the same beats as short
 * dissolves (no turn, drift, bloom, rings or wave); the line at the same time.
 *
 * The reveal is the Discovery 'valley-path' (save, restore, Show the way, Help).
 */
import Phaser from 'phaser';
import { audio, type Bed, type Material } from '../audio/AudioDirector';
import { beckonAir, echoStep, fogBreath, fogWhoosh, ghostStep, mergeAir, peelBreath, resolveBloom, streamBed } from '../audio/synths/valley';
import { BASE_ZOOM, VISTA_ZOOM } from '../core/CameraRig';
import { tier } from '../core/GameState';
import { Discovery, type StartHow } from '../core/Discovery';
import type { Mote } from '../core/Particles';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { loadSprite } from '../core/SvgLayerLoader';
import { WorldScene } from '../core/WorldScene';
import { CHAPTERS } from '../data/chapters';
import { LINES } from '../data/lines';
import { VALLEY_TEXT } from '../data/text/valley';
import { assetBase } from '../data/worlds';
import { Double, makeDoubleTextures, type DoubleEnv, type DoubleKind, type Step } from './valley/doubles';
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

/**
 * The loop's edges, relative to the stone (layout frame: stone at x 1110). Pushing on past
 * them while unresolved closes the fog in: east along either east path (before their turn,
 * ~4 s from the stone), west back along the way in once the stone has been seen (~3 s).
 * The fog thickens over the last stretch before each edge.
 */
const EDGE_EAST = 580;
const PRESS_EAST = 330;
const EDGE_WEST = -510;
const PRESS_WEST = -230;
/** where a loop brings the traveller back: just before the stone, facing it */
const BACK_DX = -110;
const BACK_Y = 598;
/** the first copies peel out on the way in, past these x (relative to the stone) */
const PEEL_HURRIED = -780;
const PEEL_UNCERTAIN = -470;

/** realization beats (s from sitting) */
const R = { tune: 0.4, drift: 1.3, light: 3.5, rise: 6, driftOn: 7.6, open: 9.5, line: 12 };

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
const smooth = (t: number) => {
  const u = Phaser.Math.Clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};

export class ValleyScene extends WorldScene {
  readonly world = 'valley' as const;
  // the shared 'valley' soundscape is built from synths/valley.ts (a pad in E minor / G major
  // under the recurring tune + misty wind); the scene adds the stream by the stepping stones
  readonly soundscape = 'valley' as const;

  private P!: ValleyPoints;
  private net!: WalkNet;
  private fog!: ValleyFog;
  private fogState: FogState = { lift: 0, wave: 0, waveAt: { x: 0, y: 0 }, patch: 40, pocket: 110, press: 0, cover: 0 };
  /** the whiteout of a loop (over everything but the HUD) */
  private veil!: Phaser.GameObjects.Image;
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
  /** the quiet figure's steady light, glimpsed through the fog (drawn over it) */
  private quietLight!: Phaser.GameObjects.Image;
  private motes: { img: Phaser.GameObjects.Image; m: Mote }[] = [];
  private beds: Bed[] = [];
  private stream: Bed | null = null;
  private bedsWanted = false;
  private bedRetry = 0;

  // encounter state
  private loops = 0;
  private seenStone = false;
  private opened = false;
  private revealing = false;
  /** the realization's no-input part is running */
  private merging = false;
  /** a loop's whiteout is running */
  private looping = false;
  private framing = 0;
  private seated = false;
  private hop = 0;
  private lineShownAt = -1;
  private quietVis = 0.5;
  private stillT = 0;
  private motifTimer = 0;
  private capMotifShown = false;
  private peelShown = false;
  private glowV = { v: 0 };
  /** a brief soft brightening of the whole view at the light (the veil, without the fog) */
  private flash = { v: 0 };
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
    this.motes = [];
    this.beds = [];
    this.stream = null;
    this.bedsWanted = false;
    this.loops = 0;
    this.seenStone = false;
    this.opened = false;
    this.revealing = false;
    this.merging = false;
    this.looping = false;
    this.framing = 0;
    this.seated = false;
    this.hop = 0;
    this.lineShownAt = -1;
    this.quietVis = 0.5;
    this.stillT = 0;
    this.motifTimer = 4;
    this.capMotifShown = false;
    this.peelShown = false;
    this.glowV = { v: 0 };
    this.flash = { v: 0 };
    this.hintAway = -1;
    this.lastBeckon = new Map();
    this.fogState = { lift: 0, wave: 0, waveAt: { x: 0, y: 0 }, patch: 40, pocket: 110, press: 0, cover: 0 };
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
    // cosmic day (v2.1): the shared airglow / vignette defaults; the fog supplies the pale tones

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
    // ...and glimpsed through the fog from afar
    this.quietLight = this.add
      .image(P.quiet.x - 2, P.quiet.y - QUIET_LIFT - 22, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xdff3ff)
      .setScale(1.0 / Q)
      .setDepth(96)
      .setAlpha(0.15);

    // the fog over the land and the figures, under the foreground; the loop's whiteout over all
    this.fog = new ValleyFog(this, Q, corridorPts(P, 'true'), this.layout.width, P.crossing.x0, 95);
    if (!this.textures.exists('valley:veil')) {
      // the whiteout: luminous at the centre, a little more periwinkle toward the edges (never grey)
      const t = this.textures.createCanvas('valley:veil', 64, 36);
      if (t) {
        const c = t.getContext();
        const g = c.createRadialGradient(32, 18, 2, 32, 18, 38);
        g.addColorStop(0, '#f7f6ff');
        g.addColorStop(0.6, '#efeefd');
        g.addColorStop(1, '#e2e1f8');
        c.fillStyle = g;
        c.fillRect(0, 0, 64, 36);
        t.refresh();
      }
    }
    this.veil = this.add.image(0, 0, 'valley:veil').setOrigin(0, 0).setDepth(112).setAlpha(0);
    this.trailG = this.add.graphics().setDepth(46.5);

    // a few drifting mist motes in front of the fog, low and slow
    const density = this.particles.density;
    for (let x = 260; x < this.layout.width; x += 620 / Math.max(0.4, density)) {
      this.particles.mist(x, 570 + Math.random() * 50, 1, 220, 1.4, 0.24, 97).forEach((m) => {
        m.converges = false;
        m.img.setTint(0xf6f4ff);
        this.motes.push({ img: m.img, m });
      });
    }

    this.buildDoubles();
    if (new URLSearchParams(location.search).get('debug') === '1') (window as unknown as { __valley: ValleyScene }).__valley = this;

    // the realization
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
      ready: () => !this.looping,
      onProgress: (t) => (this.stillT = t),
      onStart: (how) => this.openPath(how),
      onComplete: () => {
        this.revealing = false;
        this.exitOpen = true;
      },
      restore: () => this.restoreOpen(),
    });

    // after the path is open: sit again on the flat rock (optional, no effect on progress)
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

  /** a point in the layout's frame (stone at x 1110), kept beside the stone */
  private pt(x: number, y: number): NetPt {
    return { x: x + this.P.stone.x - 1110, y };
  }

  private buildDoubles(): void {
    const P = this.P;
    const eout = corridorPts(P, 'eout');
    const eback = corridorPts(P, 'eback');
    const wfront = corridorPts(P, 'wfront');
    const wbend = corridorPts(P, 'wbend');
    const wback = corridorPts(P, 'wback');
    const eturn = P.net.plazas.find((p) => p.id === 'eturn') ?? { x: 1828, y: 538 };
    const pt = (x: number, y: number) => this.pt(x, y);
    const at = (p: NetPt): NetPt => ({ x: p.x, y: p.y });

    // every script is a loop that starts beside the stone and comes back to it through the fog
    const hurried: Step[] = [
      { kind: 'walk', pts: [eout[0], eout[1], pt(1520, 571)], speed: 150 },
      { kind: 'pause', t: 2.2, act: 'beckon' },
      { kind: 'walk', pts: [eout[2], eout[3]], speed: 160 },
      { kind: 'pause', t: 1.6, act: 'beckon' },
      { kind: 'walk', pts: [eout[4], at(eturn), ...eback], speed: 145 },
      { kind: 'walk', pts: [pt(1240, 572), pt(1290, 582)], speed: 100 },
      { kind: 'pause', t: 1.0, act: 'face', face: 1 },
    ];
    const returning: Step[] = [
      { kind: 'walk', pts: [wfront[3], wfront[2]], speed: 70 },
      { kind: 'pause', t: 1.4, act: 'lookBack' },
      { kind: 'walk', pts: [wfront[1], wfront[0]], speed: 66 },
      { kind: 'pause', t: 1.0, act: 'face', face: 1 },
      { kind: 'walk', pts: [...wbend.slice(1), ...wback.slice(1)], speed: 60 },
      { kind: 'pause', t: 2.2, act: 'face', face: 1 },
      { kind: 'walk', pts: [pt(1045, 578), pt(1035, 590)], speed: 54 },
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
    // they begin inside the traveller (restoreOpen() lets them out, spread along their loops)
    for (const m of this.movers) m.absorb();
    this.quiet = new Double(this, 'quiet', P.quiet, [], Q);
    this.quiet.lift = QUIET_LIFT;
    this.quiet.alpha = 0.5;
    this.quiet.glowLevel = 0.26;
  }

  private mover(kind: DoubleKind): Double {
    return this.movers.find((m) => m.kind === kind)!;
  }

  /** A walk step along the paths (routed on the network). */
  private via(from: NetPt, to: NetPt, speed: number): Step {
    return { kind: 'walk', pts: this.net.route(from, to), speed };
  }

  /**
   * A copy steps out of the traveller's own body and strides off.
   *   first   on the way in (the traveller walking toward the stone)
   *   again   after a loop (the traveller standing just before the stone)
   */
  private peel(kind: DoubleKind, first: boolean): void {
    const d = this.mover(kind);
    if (!d.inside || this.opened) return;
    const P = this.P;
    const pl = this.player;
    const from = { x: pl.x, y: pl.y };
    const reduced = settings.data.reducedMotion;
    const eout = corridorPts(P, 'eout');
    const wfront = corridorPts(P, 'wfront');
    const wbend = corridorPts(P, 'wbend');
    const wback = corridorPts(P, 'wback');
    let lead: Step[] = [];
    let resume = 0;
    if (kind === 'hurried') {
      // rushes ahead (faster than the traveller), turns to beckon, hurries on into the fog
      if (first) {
        const ahead = this.net.constrain(Math.max(from.x + 300, P.stone.x - 190), 602);
        lead = [this.via(from, ahead, 225), { kind: 'pause', t: 1.8, act: 'beckon' }, this.via(ahead, eout[0], 195)];
      } else lead = [this.via(from, eout[0], 190)];
    } else if (kind === 'returning') {
      // turns round and walks back the way the traveller came
      lead = [this.via(from, wfront[2], 84)];
      resume = 1;
    } else {
      // starts one way, stops, looks about, takes another branch
      if (first) {
        const fwd = this.net.constrain(from.x + 80, from.y);
        lead = [
          this.via(from, fwd, 96),
          { kind: 'pause', t: 0.9, act: 'around' },
          this.via(fwd, wbend[3], 88),
          { kind: 'pause', t: 0.7, act: 'around' },
          this.via(wbend[3], wback[2], 84),
        ];
      } else {
        const fwd = this.net.constrain(from.x + 70, from.y - 6);
        lead = [this.via(from, fwd, 92), { kind: 'pause', t: 0.8, act: 'around' }, this.via(fwd, wback[2], 80)];
      }
    }
    d.peel(from, pl.facing, lead, resume, reduced);
    d.alpha = 1;
    d.speedK = 1;
    // the breath of a thought stepping out, and a brief shimmer
    audio.play('sfx', peelBreath(0));
    if (!reduced) this.lightRing(pl.x, pl.y - 24 * depthScale(pl.y), 1.5, 900, 60, 0xd6ecff).setAlpha(0.42);
    if (!this.peelShown) {
      this.peelShown = true;
      services.overlay.caption(VALLEY_TEXT.capDoubles);
      services.overlay.describe(VALLEY_TEXT.srPeel);
    }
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
        const gain = 0.026 * far * depthScale(d.y) * d.alpha;
        if (gain > 0.002) audio.play('sfx', ghostStep(Phaser.Math.Clamp(dx / 500, -1, 1), gain));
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

  private lockInput(locked: boolean): void {
    if (locked) {
      this.endRoute(false);
      this.inputState.enabled = false;
      services.touch.enabled = false;
      services.touch.reset();
    } else if (!this.transitioning) {
      this.inputState.enabled = true;
      services.touch.enabled = true;
    }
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
    const all = [...this.movers, this.quiet].filter((d) => !d.inside && d.alpha > 0.05);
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

  // ------------------------------------------------------------------ the loop
  /** Pushing on into the fog while unresolved: it closes in to white and brings the traveller back. */
  private startLoop(): void {
    this.looping = true;
    const reduced = settings.data.reducedMotion;
    services.overlay.hint(null);
    audio.play('ambience', fogWhoosh);
    services.overlay.caption(VALLEY_TEXT.capWhoosh, 3200);
    // the traveller is still walking into it; the input lets go once it is nearly white
    this.time.delayedCall(reduced ? 600 : 1150, () => this.lockInput(true));
    this.tweens.add({
      targets: this.fogState,
      cover: 1,
      duration: reduced ? 1000 : 1900,
      ease: 'Sine.easeIn',
      onComplete: () => this.loopBack(),
    });
  }

  private loopBack(): void {
    const P = this.P;
    const pl = this.player;
    const reduced = settings.data.reducedMotion;
    this.lockInput(true);
    // back at the stone with the white flower, facing it, as when first arriving
    pl.x = P.stone.x + BACK_DX;
    pl.y = BACK_Y;
    const c = this.net.constrain(pl.x, pl.y);
    pl.x = c.x;
    pl.y = c.y;
    pl.vx = 0;
    pl.vy = 0;
    pl.facing = 1;
    pl.sitting = false;
    this.seated = false;
    this.hop = 0;
    pl.hop = 0;
    this.rig.lookAhead = 0;
    this.rig.targetZ = BASE_ZOOM;
    this.rig.snapTo(pl.x);
    this.parallax.update(this.rig.D);
    this.stillness.reset();
    // the copies are back inside the traveller
    for (const m of this.movers) m.absorb();
    this.fogState.press = 0;
    this.fogState.pocket = 90;
    this.loops++;
    this.time.delayedCall(reduced ? 300 : 650, () => {
      this.tweens.add({ targets: this.fogState, cover: 0, duration: reduced ? 1200 : 2600, ease: 'Sine.easeOut' });
      this.time.delayedCall(reduced ? 500 : 900, () => {
        this.looping = false;
        this.lockInput(false);
      });
      this.time.delayedCall(reduced ? 400 : 700, () => this.onLoop());
      // ...and step out of them again, going off the same ways
      const kinds: DoubleKind[] = ['hurried', 'returning', 'uncertain'];
      kinds.forEach((k, i) => this.time.delayedCall((reduced ? 900 : 1500) + i * (reduced ? 500 : 650), () => this.peel(k, false)));
    });
  }

  private onLoop(): void {
    if (this.opened) return;
    const reduced = settings.data.reducedMotion;
    this.flowerPulse();
    services.overlay.describe(VALLEY_TEXT.srLoop);
    if (this.loops === 1) {
      // "This stone again." — a quiet observation above the traveller
      this.say(VALLEY_TEXT.loop, () => ({ x: this.player.x, y: this.player.y - 96 * depthScale(this.player.y) }), 4200);
    }
    // a little more ground clears around the quiet figure with every loop
    this.lightRing(this.P.quiet.x, this.P.quiet.y - 6, reduced ? 3 : 6, 3200, 46.2, 0xdcecff).setAlpha(0.22);
    if (this.loops >= 2) {
      // the quiet figure is clearer, the tune pulses; offer Sit and Show the way
      services.overlay.hint(VALLEY_TEXT.sitBeside);
      this.hintAway = 0;
      this.discovery.noteLoop();
      this.motifTimer = Math.min(this.motifTimer, 1.4);
    }
  }

  /** The white flower answers softly (first arrival and every return): the loop's landmark. */
  private flowerPulse(): void {
    const P = this.P;
    const reduced = settings.data.reducedMotion;
    this.tweens.add({ targets: this.flowerGlow, alpha: 0.62, duration: reduced ? 200 : 700, yoyo: true, hold: 500, ease: 'Sine.easeInOut' });
    if (!reduced) this.lightRing(P.flower.x, P.flower.y, 1.1, 1600, 96, 0xf4f8ff).setAlpha(0.36);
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

  // ------------------------------------------------------------------ the realization
  /** Discovery onStart: sit beside the quiet figure, then the realization. Resolves when the fog has lifted. */
  private openPath(how: StartHow): Promise<void> {
    void how;
    this.opened = true;
    this.revealing = true;
    this.net.setGate('open', true);
    services.overlay.hint(null);
    this.fogState.press = 0;
    // a visible answer at once: the quiet one's light brightens
    this.tweens.add({ targets: this.quiet, glowLevel: 0.5, duration: 600, ease: 'Sine.easeOut' });
    return new Promise((resolve) => {
      void this.sitDown().then(() => this.realize(resolve));
    });
  }

  private realize(done: () => void): void {
    if (!this.sys.isActive()) return;
    const reduced = settings.data.reducedMotion;
    const pl = this.player;
    const q = this.quiet;
    const at = (s: number, fn: () => void) => this.time.delayedCall(s * 1000, fn);
    this.lockInput(true);
    this.merging = true;
    this.framing = 1;
    const toward = Math.sign(pl.x - q.x) || -1;
    // the fog draws back around the two of them, so the turn and the drift are seen
    this.tweens.add({ targets: this.fogState, patch: 130, duration: reduced ? 400 : 1100, ease: 'Sine.easeOut' });

    // 0 s: the quiet one turns to the traveller
    if (reduced) q.facing = toward;
    else
      this.tweens.add({
        targets: q,
        turnK: 0.06,
        duration: 320,
        ease: 'Sine.easeIn',
        onComplete: () => {
          q.facing = toward;
          this.tweens.add({ targets: q, turnK: 1, duration: 380, ease: 'Sine.easeOut' });
        },
      });
    this.tweens.add({ targets: q, glowLevel: 0.6, alpha: 1, delay: 300, duration: 1000, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.quietLight, alpha: 0.5, delay: 400, duration: 1300, ease: 'Sine.easeInOut' });
    at(0.3, () => audio.play('sfx', mergeAir));
    // the recurring tune, close
    at(R.tune, () => {
      this.motif('full', q.x);
      services.overlay.caption(VALLEY_TEXT.capMerge, 4000);
    });

    // 1.3 s: it drifts into the traveller and dissolves; the light gathers in them
    const warm = this.add.image(pl.x, pl.y - 26, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1cf).setDepth(96.2).setAlpha(0);
    const cyan = this.add.image(pl.x, pl.y - 26, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0x8fe4ff).setDepth(96.1).setAlpha(0);
    at(R.drift, () => {
      const dur = (R.light - R.drift) * 1000;
      if (reduced) {
        this.tweens.add({ targets: q, alpha: 0, glowLevel: 0, duration: 1000, ease: 'Sine.easeInOut' });
      } else {
        this.tweens.add({ targets: q, x: pl.x, y: pl.y, lift: this.hop, duration: dur, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: q, alpha: 0, duration: dur, ease: 'Sine.easeIn' });
        this.tweens.add({ targets: q, glowLevel: 0, delay: dur * 0.3, duration: dur * 0.8, ease: 'Sine.easeIn' });
        warm.setScale(0.5 / this.Q);
        cyan.setScale(0.8 / this.Q);
        this.tweens.add({ targets: warm, alpha: 0.8, scale: 3.2 / this.Q, duration: dur + 200, ease: 'Sine.easeIn' });
        this.tweens.add({ targets: cyan, alpha: 0.45, scale: 5 / this.Q, duration: dur + 200, ease: 'Sine.easeIn' });
      }
      this.tweens.add({ targets: this.quietLight, alpha: 0, duration: reduced ? 1000 : dur, ease: 'Sine.easeIn' });
      this.tweens.add({ targets: [this.quietPool, this.quietGround], alpha: 0, duration: reduced ? 1000 : dur, ease: 'Sine.easeIn' });
      this.tweens.add({
        targets: this.glowV,
        v: 0.75,
        duration: reduced ? 1000 : dur,
        ease: 'Sine.easeIn',
        onUpdate: () => pl.setGlow(this.glowV.v),
      });
    });

    // 3.5 s: the light: rings spread from the traveller, the copies halt and turn to it, a soft
    // chord, and the fog lifts in a slow wave from the traveller outward
    at(R.light, () => {
      q.root.setVisible(false);
      q.alpha = 0;
      audio.play('music', resolveBloom);
      for (const m of this.movers) if (!m.inside) m.halt(pl.x);
      this.tweens.add({
        targets: this.glowV,
        v: 0.2,
        delay: 600,
        duration: 5200,
        ease: 'Sine.easeOut',
        onUpdate: () => pl.setGlow(this.glowV.v),
      });
      if (reduced) {
        warm.destroy();
        cyan.destroy();
      } else {
        // the bloom opens out and fades; a brief soft brightening of the whole view
        this.tweens.add({ targets: warm, alpha: 0, scale: 7 / this.Q, duration: 2600, ease: 'Sine.easeOut', onComplete: () => warm.destroy() });
        this.tweens.add({ targets: cyan, alpha: 0, scale: 9 / this.Q, duration: 3000, ease: 'Sine.easeOut', onComplete: () => cyan.destroy() });
        this.tweens.add({ targets: this.flash, v: 0.24, duration: 320, yoyo: true, hold: 100, ease: 'Sine.easeOut' });
      }
      audio.play('ambience', fogBreath);
      services.overlay.caption(VALLEY_TEXT.capFogLifts, 5000);
      const lit = (R.open - R.light) * 1000;
      this.fogState.waveAt = { x: pl.x, y: pl.y };
      this.tweens.add({ targets: this.fogState, patch: 0, delay: 1200, duration: 1500, ease: 'Sine.easeOut' });
      if (reduced) {
        // a short dissolve to the cleared valley
        this.tweens.add({ targets: this.fogState, lift: 1, duration: 1500, ease: 'Sine.easeInOut', onComplete: () => (this.fogState.wave = Infinity) });
      } else {
        const fy = pl.y - 24;
        this.lightRing(pl.x, fy, 2.6, 2400, 96.3, 0xfff4e6).setAlpha(0.5);
        // the wave: a ring of light on the ground, running outward with the clearing fog
        const ring = this.add.image(pl.x, pl.y - 30, 'engine:ring').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff6ea).setDepth(96.3).setAlpha(0);
        this.tweens.add({ targets: ring, alpha: 0.55, duration: 500, ease: 'Sine.easeOut' });
        this.tweens.add({ targets: ring, alpha: 0, delay: lit * 0.45, duration: lit * 0.55, ease: 'Sine.easeIn', onComplete: () => ring.destroy() });
        this.tweens.add({
          targets: this.fogState,
          wave: 1750,
          duration: lit,
          ease: 'Sine.easeIn',
          onUpdate: () => {
            // on the ground: wide, and no taller than the land between the traveller and the horizon
            const rx = Math.max(1, this.fogState.wave * 0.86);
            const ry = Math.min(rx * 0.42, 150);
            ring.setScale(rx / 115 / this.Q, ry / 115 / this.Q);
          },
          onComplete: () => (this.fogState.wave = Infinity),
        });
        this.tweens.add({ targets: this.fogState, lift: 1, duration: lit, ease: 'Sine.easeIn' });
        // the mist motes part outward and thin
        for (const { m } of this.motes) {
          const dir = m.ax < pl.x ? -1 : 1;
          this.tweens.add({ targets: m, ax: m.ax + dir * (140 + Math.random() * 180), baseAlpha: 0.08, duration: lit, ease: 'Sine.easeInOut' });
        }
      }
      this.tweens.add({ targets: this.flowerGlow, alpha: 0.32, duration: lit, ease: 'Sine.easeInOut' });
    });

    // 6 s: the traveller may rise and walk on
    at(R.rise, () => {
      this.merging = false;
      this.lockInput(false);
    });
    // 7.6 s: the copies walk on, fainter: they do not have to vanish for the traveller to continue
    at(R.driftOn, () => {
      for (const m of this.movers) {
        if (m.inside) this.letOut(m);
        m.release();
        m.speedK = 0.75;
        this.tweens.add({ targets: m, alpha: 0.5, duration: reduced ? 600 : 2200, ease: 'Sine.easeInOut' });
      }
    });
    // 9.5 s: the fog has lifted; the fourth path is open
    at(R.open, () => {
      this.revealing = false;
      if (this.fogState.lift < 1) this.fogState.lift = 1;
      this.fogState.wave = Infinity;
      done();
    });
    // 12 s, after a quiet pause: the line, held in the upper sky (the opened path stays in view)
    at(R.line, () => {
      if (this.lineShownAt >= 0 || this.transitioning) return;
      void services.overlay.clue(VALLEY_TEXT.clue, { hold: true, high: true });
      this.lineShownAt = this.sceneTime;
      services.overlay.describe(VALLEY_TEXT.srOpen);
    });
  }

  /** A copy that never stepped out (an early Sit): it is simply there, walking its loop. */
  private letOut(m: Double): void {
    m.peel({ x: m.x, y: m.y }, 1, [], 0, true);
    m.skip(4 + Math.random() * 6, this.doubleEnv(1));
  }

  /** Walk to the seat if needed, then sit on the flat rock beside the quiet figure. */
  private async sitDown(walk = true): Promise<void> {
    const P = this.P;
    if (walk && metric(this.player, P.seat) > 6) {
      await this.autoWalkTo(P.seat.x, P.seat.y);
      if (!this.sys.isActive()) return;
    }
    this.player.facing = 1;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.sitting = true;
    this.seated = true;
    this.stillness.reset();
    if (this.opened && !this.merging && !this.revealing) {
      // sitting again later: the light within answers softly
      this.tweens.add({ targets: this.glowV, v: 0.34, duration: 900, yoyo: true, hold: 1200, ease: 'Sine.easeInOut', onUpdate: () => this.player.setGlow(this.glowV.v) });
    }
  }

  private restoreOpen(): void {
    this.opened = true;
    this.net.setGate('open', true);
    this.fogState.lift = 1;
    this.fogState.wave = Infinity;
    this.fogState.patch = 0;
    this.quietVis = 0;
    this.quiet.alpha = 0;
    this.quiet.root.setVisible(false);
    this.quietLight.setAlpha(0);
    this.quietPool.setAlpha(0);
    this.quietGround.setAlpha(0);
    this.flowerGlow.setAlpha(0.32);
    this.glowV.v = 0.2;
    this.player.setGlow(0.2);
    this.motes.forEach(({ m }) => (m.baseAlpha = 0.08));
    // the copies walk their loops, fainter
    const env = this.doubleEnv(1);
    const spread: Record<string, number> = { hurried: 3, returning: 9, uncertain: 5 };
    for (const m of this.movers) {
      m.peel({ x: m.x, y: m.y }, 1, [], 0, true);
      m.born = 1;
      m.skip(spread[m.kind] ?? 4, env);
      m.alpha = 0.5;
      m.speedK = 0.75;
    }
    this.exitOpen = true;
  }

  // ------------------------------------------------------------------ update
  /** fog density along the valley (before the realization) */
  private densAt = (x: number): number => {
    const s = this.P.stone.x;
    let d = 0.9;
    d += 0.12 * smooth((x - (s + PRESS_EAST - 60)) / 360);
    if (this.seenStone) d += 0.1 * smooth((s + PRESS_WEST + 40 - x) / 320);
    return d;
  };

  protected sceneUpdate(dt: number): void {
    const P = this.P;
    const pl = this.player;
    const reduced = settings.data.reducedMotion;
    const fs = this.fogState;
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
    this.interact.zones.find((z) => z.id === 'valley-sit-again')!.enabled = this.discovery.done && !this.seated && !this.merging;

    // the stone: first seen (the flower answers), and the copies on the way in
    const rel = pl.x - P.stone.x;
    if (!this.opened) {
      if (!this.seenStone && this.net.tagsAt(pl.x, pl.y).has('hub') && Math.abs(rel) < 230) {
        this.seenStone = true;
        this.flowerPulse();
        this.peel('returning', true);
      }
      if (!this.looping && this.loops === 0 && pl.speed > 30 && pl.vx > 0) {
        if (rel > PEEL_HURRIED) this.peel('hurried', true);
        if (rel > PEEL_UNCERTAIN) this.peel('uncertain', true);
      }
    }

    // the loop: pushing on into the fog while unresolved (the fog thickens on the way)
    if (!this.opened && !this.looping && !this.merging) {
      const east = smooth((rel - PRESS_EAST) / (EDGE_EAST - PRESS_EAST));
      const west = this.seenStone ? smooth((PRESS_WEST - rel) / (PRESS_WEST - EDGE_WEST)) : 0;
      fs.press += (Math.max(east, west) - fs.press) * Math.min(1, dt * 4);
      if (rel >= EDGE_EAST || (this.seenStone && rel <= EDGE_WEST)) this.startLoop();
    } else if (!this.looping) fs.press += (0 - fs.press) * Math.min(1, dt * 3);

    // v1's pocket: small while walking, opening up while standing still
    const moving = pl.speed > 8;
    const pTarget = this.opened ? 150 : moving ? 100 : 112 + 90 * this.stillness.t + Math.min(40, Math.max(0, this.stillness.stillFor - 3) * 12);
    fs.pocket += (pTarget - fs.pocket) * Math.min(1, dt * (moving ? 1.4 : 0.7));

    // the quiet figure: faint at first, clearer with each loop and as the traveller comes near
    const d = metric(pl, P.quiet);
    const near = Phaser.Math.Clamp(1 - (d - 60) / 300, 0, 1);
    if (!this.opened) {
      const target = Math.min(1, [0.5, 0.66, 0.8, 0.88][Math.min(3, this.loops)] + 0.16 * near + 0.1 * this.stillT);
      this.quietVis += (target - this.quietVis) * Math.min(1, dt * (reduced ? 4 : 0.9));
      this.quiet.alpha = this.quietVis;
      const gsx = (1.6 + 1.6 * this.quietVis) / this.Q;
      const gsy = (0.5 + 0.45 * this.quietVis) / this.Q;
      this.quietPool.setAlpha(0.1 + 0.32 * this.quietVis).setScale(gsx * 1.08, gsy * 1.1);
      this.quietGround.setAlpha(0.12 + 0.4 * this.quietVis).setScale(gsx * 0.8, gsy * 0.8);
      const breathe = reduced ? 1 : 1 + 0.06 * Math.sin(this.sceneTime * 1.1);
      this.quietLight.setAlpha((0.22 - 0.15 * near) * (0.6 + 0.4 * this.quietVis) * (1 - fs.cover)).setScale(((0.9 + 0.4 * this.quietVis) * breathe) / this.Q);
      // each loop clears a little more ground around it
      const patch = 46 + 30 * Math.min(4, this.loops) + 26 * near + 34 * this.stillT;
      fs.patch += (patch - fs.patch) * Math.min(1, dt * (reduced ? 4 : 0.7));
    }

    // after the second loop the tune sounds near the stone, and visibly pulses with it
    if (!this.opened && this.loops >= 2 && !this.looping) {
      this.motifTimer -= dt;
      if (this.motifTimer <= 0 && d < 900) {
        this.motifTimer = 12;
        this.motif(d < 400 ? 'soft' : 'faint', P.quiet.x);
        this.lightRing(P.quiet.x, P.quiet.y - 20, reduced ? 1.6 : 2.6, 2600, 96, 0xe8f3ff).setAlpha(0.3);
        this.tweens.add({ targets: this.quiet, glowLevel: 0.62, duration: 500, yoyo: true, hold: 600, ease: 'Sine.easeInOut' });
        if (!this.capMotifShown) {
          this.capMotifShown = true;
          services.overlay.caption(VALLEY_TEXT.capMotif);
        }
      }
    }

    // the loop hint fades if the traveller wanders far from the stone (it returns near it)
    if (this.hintAway >= 0) {
      if (this.opened) this.hintAway = -1;
      else if (d > 600) {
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

    // the copies (glimpsed through the fog near the traveller; lost in it further away)
    const env = this.doubleEnv(1);
    const figures: { x: number; y: number; k: number; a: number }[] = [];
    for (const m of this.movers) {
      env.vis = 0.78 + 0.22 * Phaser.Math.Clamp((depthScale(m.y) - 0.72) / 0.28, 0, 1);
      m.update(dt, env);
      const b = m.beckoning;
      if (b && !this.lastBeckon.get(m) && Math.abs(m.x - pl.x) < 650) audio.play('sfx', beckonAir(Phaser.Math.Clamp((m.x - pl.x) / 600, -1, 1)));
      this.lastBeckon.set(m, b);
      if (m.inside) continue;
      const dm = metric(pl, m);
      const deep = smooth((m.x - P.stone.x - PRESS_EAST) / (EDGE_EAST - PRESS_EAST + 120)) + (this.seenStone ? smooth((P.stone.x + PRESS_WEST - m.x) / 360) : 0);
      const a = this.opened ? 0.45 * m.alpha : 0.78 * Phaser.Math.Clamp(1 - (dm - 240) / 560, 0, 1) * (1 - Math.min(1, deep)) * m.born;
      if (a > 0.02) figures.push({ x: m.x, y: m.y, k: m.k, a });
    }
    env.vis = 1;
    this.quiet.update(dt, env);
    this.trailG.clear();
    for (const m of this.movers) if (!m.inside) m.drawTrail(this.trailG, this.sceneTime, (this.opened ? 0.9 : 1) * m.alpha * m.born);

    // the stream is heard near the stepping stones
    this.stream?.setLevel?.(Phaser.Math.Clamp(1 - Math.abs(pl.x - (P.crossing.x0 + P.crossing.x1) / 2) / 1100, 0, 1) * (this.opened ? 1 : 0.55));

    // the held line: until the traveller has moved on (or it was dismissed)
    if (this.lineShownAt >= 0 && services.overlay.clueHeld && this.sceneTime - this.lineShownAt > 4 && metric(pl, P.seat) > 260) services.overlay.clueHide();

    // keep the traveller, the walking figures and the opened path in view during the reveal
    if (this.framing > 0) {
      if (this.revealing || this.merging || this.seated) {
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
    const view = this.rig.view();
    this.fog.draw(view, this.sceneTime, fs, { player: pl, stone: P.stone, quiet: P.quiet, figures }, reduced, this.opened ? () => 0.8 : this.densAt);
    this.pin(this.veil, view);
    this.veil.setAlpha(Math.max(fs.cover, this.flash.v));
  }

  /** dev: a compact state summary (`?debug=1`: window.__valley.dbg()) */
  dbg(): unknown {
    const r = (v: number) => Math.round(v);
    return {
      p: [r(this.player.x), r(this.player.y)],
      loops: this.loops,
      seen: this.seenStone,
      opened: this.opened,
      looping: this.looping,
      merging: this.merging,
      state: this.discovery?.state,
      exit: this.exitOpen,
      fog: { lift: +this.fogState.lift.toFixed(2), wave: this.fogState.wave, press: +this.fogState.press.toFixed(2), cover: +this.fogState.cover.toFixed(2) },
      movers: this.movers.map((d) => [d.kind, d.inside ? 'in' : r(d.x), r(d.y), +d.alpha.toFixed(2), d.halted]),
      quiet: [+this.quiet.alpha.toFixed(2), this.quiet.root.visible],
      route: this.route?.pts.map((q) => [r(q.x), r(q.y)]),
    };
  }

  protected override debugText(): string {
    const pl = this.player;
    const tags = this.net ? [...this.net.tagsAt(pl.x, pl.y)].join(',') : '';
    const f = this.fogState;
    return `${super.debugText()}\nloops ${this.loops} seen ${this.seenStone} opened ${this.opened} [${tags}]\nquiet ${this.quietVis.toFixed(2)} patch ${f.patch.toFixed(0)} pocket ${f.pocket.toFixed(0)} press ${f.press.toFixed(2)} cover ${f.cover.toFixed(2)} lift ${f.lift.toFixed(2)}`;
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
