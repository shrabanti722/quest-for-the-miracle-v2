/**
 * Valley of Thoughts — the emotional centre (GDD §4 "Valley of Thoughts", §5), staged like
 * v1's valley (product owner, 3 October 2026) in the v2.1 cosmic-day art.
 *
 * A lit valley under the cosmic-day sky, filled with soft luminous fog (periwinkle-ivory,
 * never grey). v1's visibility pocket travels with the traveller (wider when they stand
 * still, smaller while they walk). At the centre a split standing stone (two plain
 * weathered slabs) with one white flower. Paths run on from the stone into the fog. After the
 * first loop, a quiet figure sits beside the stone on a flat rock: a steady light in the fog.
 *
 *   entrance     the older traveller (v2.2 §C) stands beside the path at the valley mouth, seen
 *                ahead from the spawn (~3 s of walking), before the fog (it lies thin up to him and
 *                thickens past him); he speaks his three lines as the traveller comes near
 *                ("Careful. The mist here has a way of bringing you back." …); Talk repeats them.
 *                Once the stone has been seen he has said his piece (no lines on his own, Talk
 *                held until the path opens; the loop's west edge whites out before he could be
 *                reached), so his lines and "This stone again." never share the line element
 *   arrival      walking on past him, pale copies peel out of the traveller's own body (a soft
 *                breath, a shimmer) and stride off on different paths: the hurried one
 *                rushes ahead and beckons, the uncertain one starts one way and switches,
 *                the returning one walks back the way the traveller came
 *   a loop       pushing on along any path into the fog while unresolved: the fog thickens,
 *                closes in to white with a soft whoosh, and the traveller is back at the
 *                stone with the white flower, facing it as when they first arrived (no lost
 *                progress, no reprimand); the copies step out of them again and go off the
 *                same ways. First loop: "This stone again.", and the quiet figure appears
 *                (owner, 4 October 2026: only once the loop is clear; before it there is no
 *                figure, no light, no Sit, no stillness trigger, no hint or Show the way and no
 *                Sit on the accessible route): one more pale copy steps out of the traveller,
 *                walks slowly to the flat rock beside the stone and sits down there, its steady
 *                light rising (reduced motion: it fades in on the rock); from then on Sit is
 *                offered. Second loop: the quiet figure is clearer and pulses, the hint and
 *                Show the way are offered. Each loop clears a little more ground around the
 *                quiet figure; further loops never get harder. (A reload before the valley is
 *                solved starts it fresh: the loop count is not saved.)
 *   realization  Sit beside the quiet figure (or 3 s of stillness in the seat zone, or Show
 *                the way): the Revelation 'valley-path' (core/Revelation.ts, docs/CHANGES-v2.2.md
 *                §A/§D), v1's drama slowed into its five phases:
 *     Hush    2.2 s  the traveller sits beside the quiet one; the copies slow and their footsteps,
 *                    the wind and the stream fall away; the fog holds its breath (its drift all
 *                    but stops) and draws back around the two of them
 *     Unfold  ~8.6 s the quiet one brightens and slowly turns to the traveller (0.5–1.7 s); it
 *                    drifts into them as the warm-ivory + cyan light gathers (1.9–4.9 s)
 *     peak    4.9 s  the merge: the bloom opens, a ring of light, the tune (r.peak(), the only
 *                    tune in the valley); the copies halt and turn toward the light as it
 *                    reaches them; from 5.3 s the fog lifts in a slow wave from the traveller
 *                    outward (a ring of light running on the ground with it), revealing the
 *                    plain path that was there all along (rock ledges down to the stepping stones)
 *     Wonder  2.6 s  nothing new: the cleared valley, the copies standing still, facing the light
 *     Words          "Not every thought is a path." fades in alone (2.5 s), held ≥ 6.5 s and
 *                    then until the traveller moves on (control returns after the hold)
 *     Release ~2 s   the copies drift on, fainter (they never vanish); their footsteps, the
 *                    wind and the stream return; the fourth path and the exit (to the mountain,
 *                    the journey's next chapter) are open
 *                Reduced motion: no camera move, turn, drift, bloom growth, rings or wave: the
 *                same beats as dissolves at the same pacing (the fog thins in place).
 *
 * Timeline (s from the Revelation's start, 60 fps): hush 0–2.2 · turn 2.7–3.9 · drift 4.1–7.1 ·
 * peak 7.1 · fog wave 7.5–12.1 · unfold ends 10.8 (the view is clear) · wonder 10.8–13.4 ·
 * words 13.4 (in by 15.9, held to ≥ 22.4, then until the traveller moves) · release (+2.2 s fade).
 *
 * The reveal is the Discovery 'valley-path' (save, restore, Show the way, Help). A reload (even
 * mid-revelation) restores the cleared valley with the copies faint on their loops, never replays,
 * and the older traveller then speaks only when asked.
 */
import Phaser from 'phaser';
import { audio, type Bed, type Material } from '../audio/AudioDirector';
import { beckonAir, echoStep, fogBreath, fogWhoosh, ghostStep, mergeAir, peelBreath, streamBed } from '../audio/synths/valley';
import { BASE_ZOOM, VISTA_ZOOM } from '../core/CameraRig';
import { tier } from '../core/GameState';
import { Discovery } from '../core/Discovery';
import type { Mote } from '../core/Particles';
import type { RevelationRun } from '../core/Revelation';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { loadSprite } from '../core/SvgLayerLoader';
import { WorldScene, type Npc } from '../core/WorldScene';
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
/** the first copies peel out on the way in, past these x (relative to the stone): past the
 *  older traveller, so he is met first */
const PEEL_HURRIED = -490;
const PEEL_UNCERTAIN = -370;

/**
 * The older traveller (v2.2 §C): beside the path at the valley mouth, just before the junction,
 * seen ahead from the spawn (70) and met ~3 s in, before the fog. Once the stone has been seen
 * (and until the path opens) he has said his piece: he no longer speaks on his own and his Talk is
 * held, so his lines never meet "This stone again." (the loop's west edge, stone + EDGE_WEST = x 600,
 * whites out before the traveller could reach him).
 */
const NPC_AT = { x: 525, y: 590 };
/** the fog lies thin at the entrance (up to the older traveller) and thickens past these x */
const ENTRY_CLEAR = { x0: 560, x1: 860, thin: 0.52 };

/** The realization's Unfold (ms from its start; Hush is 2.2 s before it). See the file header. */
const U = {
  /** the quiet one turns to the traveller (squash, flip, open) */
  turn: 500,
  turnIn: 520,
  turnOut: 680,
  /** it drifts into the traveller as the light gathers */
  drift: 1900,
  driftMs: 3000,
  /** the merge: the bloom, the ring, the tune */
  peak: 4900,
  /** the fog lifts in a slow wave from the traveller outward */
  wave: 5300,
  waveMs: 4600,
  /** the unfold ends when the view is clear (the wave's far tail finishes off-screen in Wonder) */
  end: 8600,
} as const;
/** Hush (s): the world goes quiet before the quiet one turns */
const HUSH_S = 2.2;
/** Wonder (s): the cleared valley breathes before the words (the owner: 2–3 s after the light) */
const WONDER_S = 2.6;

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
  private fogState: FogState = { lift: 0, wave: 0, waveAt: { x: 0, y: 0 }, patch: 0, pocket: 110, press: 0, cover: 0 };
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
  /** the older traveller at the entrance (v2.2 §C) */
  private npc!: Npc;

  // encounter state
  private loops = 0;
  private seenStone = false;
  private opened = false;
  /** the realization (walk to the seat + the Revelation) is running */
  private merging = false;
  /** a loop's whiteout is running */
  private looping = false;
  private seated = false;
  private hop = 0;
  private quietVis = 0;
  /** the quiet figure has sat down beside the stone (after the first loop): Sit is offered */
  private quietHere = false;
  /** it is stepping out of the traveller and walking to its rock */
  private quietComing = false;
  /** the fog's pocket around it while it walks (handed over to the patch as it sits) */
  private quietPocket = { v: 0 };
  /** its steady light (the pool, the ground glow, the light in the fog) rising as it sits */
  private quietLightK = { v: 0 };
  /** 1 = the entrance's thin fog (around the older traveller); it closes once the stone is seen */
  private entryK = 1;
  /** the copies' footsteps (the Hush lets them fall away) */
  private stepK = { v: 1 };
  /** the fog's drift rate (the Hush: it holds its breath) and its own clock */
  private fogRate = { v: 1 };
  private fogClock = 0;
  private stillT = 0;
  private pulseTimer = 0;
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
    this.merging = false;
    this.looping = false;
    this.seated = false;
    this.hop = 0;
    this.quietVis = 0;
    this.quietHere = false;
    this.quietComing = false;
    this.quietPocket = { v: 0 };
    this.quietLightK = { v: 0 };
    this.entryK = 1;
    this.stepK = { v: 1 };
    this.fogRate = { v: 1 };
    this.fogClock = 0;
    this.stillT = 0;
    this.pulseTimer = 4;
    this.peelShown = false;
    this.glowV = { v: 0 };
    this.flash = { v: 0 };
    this.hintAway = -1;
    this.lastBeckon = new Map();
    this.fogState = { lift: 0, wave: 0, waveAt: { x: 0, y: 0 }, patch: 0, pocket: 110, press: 0, cover: 0 };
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
      .setAlpha(0);
    this.quietGround = this.add
      .image(P.quiet.x - 4, P.quiet.y - 4, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xcfe6ff)
      .setScale(2.2 / Q, 0.7 / Q)
      .setDepth(46.1)
      .setAlpha(0);
    // ...and glimpsed through the fog from afar
    this.quietLight = this.add
      .image(P.quiet.x - 2, P.quiet.y - QUIET_LIFT - 22, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xdff3ff)
      .setScale(1.0 / Q)
      .setDepth(96)
      .setAlpha(0);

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

    // the older traveller at the valley mouth, before the fog (v2.2 §C); sized for the valley's
    // perspective like the traveller and the copies
    this.npc = this.addNpc(NPC_AT.x, NPC_AT.y, VALLEY_TEXT.npc, { scale: depthScale(NPC_AT.y) });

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
      // (only once the quiet figure sits beside the stone, after the first loop)
      ready: () => !this.looping && this.quietHere,
      onProgress: (t) => (this.stillT = t),
      onStart: () => this.openPath(),
      onComplete: () => {
        this.merging = false;
        this.exitOpen = true;
      },
      restore: () => this.restoreOpen(),
    });
    // until the quiet figure is there (the first loop) the realization is not offered at all: no
    // Sit, stillness, hint, Show the way, Help or anticipation (the Discovery joins the scene's
    // list in quietSits()); a solved valley keeps it, for the restore
    if (this.discovery.state === 'idle') this.discoveries = this.discoveries.filter((d) => d !== this.discovery);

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

    // route: talk to the older traveller, approach the stone, sit beside the quiet one, continue
    // (offered while he can be reached: once the stone is seen, the way back loops until the path opens)
    const talk = this.defaultA11y()
      .filter((a) => a.label === LINES.talkTo(LINES.olderTraveller))
      .map((a) => ({ ...a, when: () => !this.seenStone || this.opened }));
    this.registerA11y([
      ...talk,
      {
        label: VALLEY_TEXT.approachStone,
        run: () => this.autoWalkTo(this.P.stone.x + 30, this.P.seat.y - 8),
        when: () => metric(this.player, { x: this.P.stone.x + 30, y: this.P.seat.y - 8 }) > 140,
      },
      {
        label: VALLEY_TEXT.sitBeside.replace(/\.$/, ''),
        when: () => this.quietHere || this.discovery.state !== 'idle',
        run: async () => {
          if (metric(this.player, seat) > 110) await this.autoWalkTo(seat.x, seat.y);
          if (this.discovery.state === 'idle') this.discovery.start('verb');
          else void this.sitDown();
        },
      },
      {
        label: LINES.continueTo(CHAPTERS[this.next ?? 'mountain'].to),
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
    // the quiet one is not there until the first loop (quietAppears)
    this.quiet = new Double(this, 'quiet', P.quiet, [], Q);
    this.quiet.lift = QUIET_LIFT;
    this.quiet.alpha = 0;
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
        const gain = 0.026 * far * depthScale(d.y) * d.alpha * this.stepK.v;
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
    const all = [...this.movers, ...(this.quietHere ? [this.quiet] : [])].filter((d) => !d.inside && d.alpha > 0.05);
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
    // the copies are back inside the traveller (the quiet one, if still on its way, is on its rock)
    for (const m of this.movers) m.absorb();
    if (this.quietComing) this.quietSits(true);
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
    services.overlay.describe(this.loops === 1 ? VALLEY_TEXT.srLoopFirst : VALLEY_TEXT.srLoop);
    if (this.loops === 1) {
      // "This stone again." — a quiet observation above the traveller
      this.say(VALLEY_TEXT.loop, () => ({ x: this.player.x, y: this.player.y - 96 * depthScale(this.player.y) }), 3400);
      // ...and now that the loop is clear, the quiet one steps out and goes to sit by the stone
      this.time.delayedCall(reduced ? 900 : 500, () => this.quietAppears());
    }
    // a little more ground clears around the quiet figure with every loop (the first: as it sits)
    if (this.quietHere) this.lightRing(this.P.quiet.x, this.P.quiet.y - 6, reduced ? 3 : 6, 3200, 46.2, 0xdcecff).setAlpha(0.22);
    if (this.loops >= 2) {
      // the quiet figure is clearer and pulses; offer Sit and Show the way
      services.overlay.hint(VALLEY_TEXT.sitBeside);
      this.hintAway = 0;
      this.discovery.noteLoop();
      this.pulseTimer = Math.min(this.pulseTimer, 1.4);
    }
  }

  /**
   * After the first loop: one more pale copy steps out of the traveller (the breath, the shimmer),
   * walks slowly to the flat rock beside the stone and sits down there (quietSits). Reduced motion:
   * it simply fades in on its rock.
   */
  private quietAppears(): void {
    if (this.quietHere || this.quietComing || this.opened || !this.sys.isActive()) return;
    const P = this.P;
    const pl = this.player;
    const q = this.quiet;
    const reduced = settings.data.reducedMotion;
    services.overlay.describe(VALLEY_TEXT.srQuiet);
    if (reduced) {
      q.peel({ x: P.quiet.x, y: P.quiet.y }, 1, [], 0, true);
      q.lift = QUIET_LIFT;
      this.quietVis = 0;
      this.quietSits(false);
      return;
    }
    this.quietComing = true;
    const from = { x: pl.x, y: pl.y };
    // along the path in front of the stone, then up onto its rock (slower than the others: unhurried)
    const near = this.net.constrain(P.seat.x + 18, P.seat.y);
    q.walking = true;
    q.lift = 0;
    q.glowLevel = 0.3;
    q.peel(from, pl.facing || 1, [this.via(from, near, 74), { kind: 'walk', pts: [{ x: P.quiet.x, y: P.quiet.y }], speed: 48 }], 0, false);
    q.alpha = 0.86;
    this.quietPocket.v = 1;
    audio.play('sfx', peelBreath(0));
    this.lightRing(pl.x, pl.y - 24 * depthScale(pl.y), 1.5, 900, 60, 0xd6ecff).setAlpha(0.42);
  }

  /** The quiet one sits on its rock and stays; its steady light rises and Sit is offered. */
  private quietSits(now: boolean): void {
    const P = this.P;
    const q = this.quiet;
    const reduced = settings.data.reducedMotion;
    this.quietComing = false;
    this.quietHere = true;
    q.walking = false;
    q.x = P.quiet.x;
    q.y = P.quiet.y;
    q.facing = 1;
    if (now || reduced) {
      q.lift = QUIET_LIFT;
      q.born = 1;
      this.quietPocket.v = 0;
    } else {
      // settling onto the rock: a soft brightening as it sits, the fog's pocket handed to the patch
      q.shimmer(0.75);
      this.tweens.add({ targets: q, lift: QUIET_LIFT, duration: 520, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: this.quietPocket, v: 0, duration: 2600, ease: 'Sine.easeInOut' });
      this.fogState.patch = Math.max(this.fogState.patch, 30);
    }
    this.quietVis = now ? Math.max(this.quietVis, 0.5) : q.alpha;
    this.tweens.add({ targets: this.quietLightK, v: 1, duration: now ? 300 : 1800, ease: 'Sine.easeInOut' });
    this.lightRing(P.quiet.x, P.quiet.y - 6, reduced ? 3 : 6, 3200, 46.2, 0xdcecff).setAlpha(0.22);
    // from now on the realization is offered (Sit, stillness beside it; the hint and Show the way
    // follow their timers, or the second loop)
    if (!this.discoveries.includes(this.discovery)) this.addDiscovery(this.discovery);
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
    // never over the older traveller's line (they share the line element) or a revelation
    if (this.npcQuietFor < 0.5 || this.revelation.quiet) return;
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
  /**
   * Discovery onStart: sit beside the quiet figure, then the Revelation (Hush → Unfold → peak →
   * Wonder → Words → Release). Resolves when it has released (→ onComplete opens the exit).
   */
  private async openPath(): Promise<unknown> {
    this.opened = true;
    this.merging = true;
    this.net.setGate('open', true);
    services.overlay.hint(null);
    this.fogState.press = 0;
    // a visible answer at once: the quiet one's light brightens
    this.tweens.add({ targets: this.quiet, glowLevel: 0.5, duration: 600, ease: 'Sine.easeOut' });
    // (Show the way can be pressed during a loop's whiteout: let it settle first)
    while (this.looping && this.sys.isActive()) await new Promise((r) => this.time.delayedCall(100, r));
    if (!this.sys.isActive()) return;
    await this.sitDown();
    if (!this.sys.isActive()) return;
    this.endRoute(false);
    this.hushValley();
    const seat = this.P.seat;
    return this.revelation.run({
      id: 'valley-path',
      hush: HUSH_S,
      sit: true,
      // the traveller beside the stone at the left of the view, the fourth path running off to the right
      frame: { x: seat.x + 190, zoom: VISTA_ZOOM },
      sr: VALLEY_TEXT.srOpen,
      tune: { x: this.player.x },
      unfold: (r) => this.unfoldValley(r),
      wonder: WONDER_S,
      words: VALLEY_TEXT.words,
      // control returns once the line is in; the words stay until the traveller moves on
      holdUntilMove: true,
      release: (r) => this.releaseValley(r),
    });
  }

  /** Hush (with the Revelation's own): the copies slow and fall silent, the fog holds its breath. */
  private hushValley(): void {
    const ms = HUSH_S * 1000;
    this.tweens.add({ targets: this.stepK, v: 0, duration: ms * 0.9, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.fogRate, v: 0.08, duration: ms, ease: 'Sine.easeOut' });
    for (const m of this.movers) this.tweens.add({ targets: m, speedK: 0.45, duration: ms, ease: 'Sine.easeInOut' });
    // the fog draws back a little around the two of them, so the turn and the drift are seen
    this.tweens.add({ targets: this.fogState, patch: 140, duration: ms, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.quiet, alpha: 0.9, glowLevel: 0.52, duration: ms, ease: 'Sine.easeInOut' });
  }

  /**
   * Unfold (~8.6 s): the quiet one turns, drifts into the traveller (the light gathers) → the merge
   * (the bloom, a ring of light, the tune; the copies halt and turn to the light) → the fog lifts in
   * a slow wave from the traveller outward. Reduced motion: the same beats as dissolves.
   */
  private async unfoldValley(r: RevelationRun): Promise<void> {
    const reduced = r.reduced;
    const pl = this.player;
    const q = this.quiet;
    const toward = Math.sign(pl.x - q.x) || -1;
    // the quiet one brightens, fully there
    this.tweens.add({ targets: q, alpha: 1, glowLevel: 0.64, duration: 1600, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.quietLight, alpha: 0.42, duration: 1600, ease: 'Sine.easeInOut' });
    // it turns to the traveller, slowly (reduced motion: it simply faces them as it brightens)
    r.at(U.turn, () => {
      if (reduced) {
        q.facing = toward;
        return;
      }
      this.tweens.add({
        targets: q,
        turnK: 0.06,
        duration: U.turnIn,
        ease: 'Sine.easeIn',
        onComplete: () => {
          q.facing = toward;
          this.tweens.add({ targets: q, turnK: 1, duration: U.turnOut, ease: 'Sine.easeOut' });
        },
      });
    });

    // it drifts into the traveller and dissolves; the warm-ivory and cyan light gathers in them
    const warm = this.add.image(pl.x, pl.y - this.hop - 26, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1cf).setDepth(96.2).setAlpha(0);
    const cyan = this.add.image(pl.x, pl.y - this.hop - 26, 'common:orb').setBlendMode(Phaser.BlendModes.ADD).setTint(0x8fe4ff).setDepth(96.1).setAlpha(0);
    warm.setScale((reduced ? 2.4 : 0.5) / this.Q);
    cyan.setScale((reduced ? 3.6 : 0.8) / this.Q);
    const drop = () => {
      warm.destroy();
      cyan.destroy();
    };
    r.at(U.drift - 300, () => audio.play('sfx', mergeAir));
    r.at(U.drift, () => {
      const dur = U.driftMs;
      if (reduced) {
        this.tweens.add({ targets: q, alpha: 0, glowLevel: 0, duration: dur, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: warm, alpha: 0.42, duration: dur, ease: 'Sine.easeIn' });
        this.tweens.add({ targets: cyan, alpha: 0.24, duration: dur, ease: 'Sine.easeIn' });
      } else {
        this.tweens.add({ targets: q, x: pl.x, y: pl.y, lift: this.hop, duration: dur, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: q, alpha: 0, delay: dur * 0.15, duration: dur * 0.85, ease: 'Sine.easeIn' });
        this.tweens.add({ targets: q, glowLevel: 0, delay: dur * 0.35, duration: dur * 0.65, ease: 'Sine.easeIn' });
        this.tweens.add({ targets: warm, alpha: 0.52, scale: 2.5 / this.Q, duration: dur + 150, ease: 'Sine.easeIn' });
        this.tweens.add({ targets: cyan, alpha: 0.3, scale: 3.8 / this.Q, duration: dur + 150, ease: 'Sine.easeIn' });
      }
      this.tweens.add({ targets: [this.quietLight, this.quietPool, this.quietGround], alpha: 0, duration: dur, ease: 'Sine.easeIn' });
      this.tweens.add({ targets: this.glowV, v: 0.75, duration: dur, ease: 'Sine.easeIn', onUpdate: () => pl.setGlow(this.glowV.v) });
    });

    if (!(await r.wait(U.peak))) return drop();

    // ---- the peak: the merge. The bloom opens, a ring of light, the tune
    q.root.setVisible(false);
    q.alpha = 0;
    r.peak({ x: pl.x });
    const fy = pl.y - this.hop - 24;
    if (reduced) {
      this.tweens.add({ targets: [warm, cyan], alpha: 0, duration: 2600, ease: 'Sine.easeOut', onComplete: drop });
    } else {
      // the bloom opens out and fades (it never whites the traveller out)
      this.tweens.add({ targets: warm, alpha: 0, scale: 5.5 / this.Q, duration: 3000, ease: 'Sine.easeOut', onComplete: () => warm.destroy() });
      this.tweens.add({ targets: cyan, alpha: 0, scale: 7.5 / this.Q, duration: 3400, ease: 'Sine.easeOut', onComplete: () => cyan.destroy() });
      // a soft brightening of the whole view (slow, never a flash)
      this.tweens.add({ targets: this.flash, v: 0.1, duration: 1100, yoyo: true, hold: 200, ease: 'Sine.easeInOut' });
      this.lightRing(pl.x, fy, 2.8, 3200, 96.3, 0xfff4e6).setAlpha(0.42);
      r.at(500, () => this.lightRing(pl.x, fy, 2.0, 2800, 96.3, 0xd8f4ff).setAlpha(0.28));
    }
    this.tweens.add({ targets: this.glowV, v: 0.22, delay: 900, duration: 5600, ease: 'Sine.easeOut', onUpdate: () => pl.setGlow(this.glowV.v) });
    // the copies halt and turn toward the light as it reaches them
    for (const m of this.movers) {
      if (m.inside) continue;
      const d = metric(pl, m);
      r.at(Math.min(2200, 250 + d * 1.6), () => m.halt(pl.x));
    }

    // ---- the fog lifts in a slow wave from the traveller outward
    r.at(U.wave - U.peak, () => this.liftFog(reduced));
    if (!(await r.wait(U.end - U.peak))) return;
  }

  /** The fog's slow wave from the traveller outward (reduced motion: it thins in place, same pacing). */
  private liftFog(reduced: boolean): void {
    const pl = this.player;
    const fs = this.fogState;
    const lit = U.waveMs;
    audio.play('sfx', fogBreath);
    fs.waveAt = { x: pl.x, y: pl.y };
    this.tweens.add({ targets: fs, patch: 0, delay: 800, duration: 1800, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: this.flowerGlow, alpha: 0.32, duration: lit, ease: 'Sine.easeInOut' });
    if (reduced) {
      this.tweens.add({ targets: fs, lift: 1, duration: lit, ease: 'Sine.easeInOut', onComplete: () => (fs.wave = Infinity) });
      for (const { m } of this.motes) this.tweens.add({ targets: m, baseAlpha: 0.08, duration: lit, ease: 'Sine.easeInOut' });
      return;
    }
    // the wave: a ring of light on the ground, running outward with the clearing fog
    const ring = this.add.image(pl.x, pl.y - 30, 'engine:ring').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff6ea).setDepth(96.3).setAlpha(0);
    this.tweens.add({ targets: ring, alpha: 0.5, duration: 900, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: ring, alpha: 0, delay: lit * 0.4, duration: lit * 0.6, ease: 'Sine.easeIn', onComplete: () => ring.destroy() });
    this.tweens.add({
      targets: fs,
      wave: 1750,
      duration: lit,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        // on the ground: wide, and no taller than the land between the traveller and the horizon
        const rx = Math.max(1, fs.wave * 0.86);
        const ry = Math.min(rx * 0.42, 150);
        ring.setScale(rx / 115 / this.Q, ry / 115 / this.Q);
      },
      onComplete: () => (fs.wave = Infinity),
    });
    this.tweens.add({ targets: fs, lift: 1, duration: lit, ease: 'Sine.easeInOut' });
    // the mist motes part outward and thin
    for (const { m } of this.motes) {
      const dir = m.ax < pl.x ? -1 : 1;
      this.tweens.add({ targets: m, ax: m.ax + dir * (140 + Math.random() * 180), baseAlpha: 0.08, duration: lit, ease: 'Sine.easeInOut' });
    }
  }

  /** Release: the copies drift on, fainter; their footsteps and the fog's drift return; the way is open. */
  private releaseValley(r: RevelationRun): void {
    const reduced = r.reduced;
    const fs = this.fogState;
    // (when cut short, the cleared state at once)
    if (fs.lift < 1) this.tweens.add({ targets: fs, lift: 1, duration: 1200, ease: 'Sine.easeInOut' });
    this.time.delayedCall(1300, () => (fs.wave = Infinity));
    this.tweens.add({ targets: this.stepK, v: 1, duration: 2600, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.fogRate, v: 1, duration: 3000, ease: 'Sine.easeInOut' });
    for (const m of this.movers) {
      if (m.inside) this.letOut(m);
      m.release();
      this.tweens.killTweensOf(m);
      m.speedK = 0.45;
      this.tweens.add({ targets: m, speedK: 0.75, duration: 2400, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: m, alpha: 0.5, duration: reduced ? 1600 : 2400, ease: 'Sine.easeInOut' });
    }
    this.exitOpen = true;
    // the traveller has walked on (holdUntilMove): the frame eases back in as when they walk
    if (this.player.speed > 8) this.rig.targetZ = BASE_ZOOM;
    r.say(VALLEY_TEXT.srRelease);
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
    if (this.opened && !this.merging) {
      // sitting again later: the light within answers softly
      this.tweens.add({ targets: this.glowV, v: 0.34, duration: 900, yoyo: true, hold: 1200, ease: 'Sine.easeInOut', onUpdate: () => this.player.setGlow(this.glowV.v) });
    }
  }

  private restoreOpen(): void {
    this.opened = true;
    this.entryK = 0;
    // the mist he warns of is gone: the older traveller speaks only when asked (Talk)
    this.npc.told = true;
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
  /** fog density along the valley: thin at the entrance (until the stone is seen), thicker where
   *  the paths run on into it; as the fog lifts it evens out (nothing changes at once) */
  private densAt = (x: number): number => {
    const s = this.P.stone.x;
    let d = 0.9;
    d -= ENTRY_CLEAR.thin * this.entryK * (1 - smooth((x - ENTRY_CLEAR.x0) / (ENTRY_CLEAR.x1 - ENTRY_CLEAR.x0)));
    d += 0.12 * smooth((x - (s + PRESS_EAST - 60)) / 360);
    if (this.seenStone) d += 0.1 * smooth((s + PRESS_WEST + 40 - x) / 320);
    if (this.opened) d += (0.8 - d) * this.fogState.lift;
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
    // the older traveller's Talk is held while the loops run (see NPC_AT)
    this.npc.zone.enabled = !this.seenStone || this.opened;

    // the stone: first seen (the flower answers), and the copies on the way in
    const rel = pl.x - P.stone.x;
    if (!this.opened) {
      if (!this.seenStone && this.net.tagsAt(pl.x, pl.y).has('hub') && Math.abs(rel) < 230) {
        this.seenStone = true;
        this.flowerPulse();
        this.peel('returning', true);
        // the older traveller has said his piece: from now on he speaks only when asked
        this.npc.told = true;
        this.npc.inSequence = false;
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

    // the entrance's thin fog closes behind the traveller once the stone is seen
    const entry = this.seenStone && !this.opened ? 0 : this.opened ? this.entryK : 1;
    this.entryK += (entry - this.entryK) * Math.min(1, dt * 0.5);

    // v1's pocket: small while walking, opening up while standing still (held open through the realization)
    const moving = pl.speed > 8;
    const pTarget = this.opened ? (this.merging ? Math.max(150, fs.pocket) : 150) : moving ? 100 : 112 + 90 * this.stillness.t + Math.min(40, Math.max(0, this.stillness.stillFor - 3) * 12);
    fs.pocket += (pTarget - fs.pocket) * Math.min(1, dt * (moving ? 1.4 : 0.7));

    // the quiet figure: faint at first, clearer with each loop and as the traveller comes near
    const d = metric(pl, P.quiet);
    const near = Phaser.Math.Clamp(1 - (d - 60) / 300, 0, 1);
    // (not there at all before the first loop; walking to its rock, it is seen like the other copies)
    if (!this.opened && !this.quietComing) {
      const target = this.quietHere ? Math.min(1, [0.5, 0.66, 0.8, 0.88][Math.min(3, this.loops)] + 0.16 * near + 0.1 * this.stillT) : 0;
      this.quietVis += (target - this.quietVis) * Math.min(1, dt * (reduced ? 4 : 0.9));
      this.quiet.alpha = this.quietVis;
      const lk = this.quietLightK.v;
      const gsx = (1.6 + 1.6 * this.quietVis) / this.Q;
      const gsy = (0.5 + 0.45 * this.quietVis) / this.Q;
      this.quietPool.setAlpha((0.1 + 0.32 * this.quietVis) * lk).setScale(gsx * 1.08, gsy * 1.1);
      this.quietGround.setAlpha((0.12 + 0.4 * this.quietVis) * lk).setScale(gsx * 0.8, gsy * 0.8);
      const breathe = reduced ? 1 : 1 + 0.06 * Math.sin(this.sceneTime * 1.1);
      this.quietLight.setAlpha((0.22 - 0.15 * near) * (0.6 + 0.4 * this.quietVis) * (1 - fs.cover) * lk).setScale(((0.9 + 0.4 * this.quietVis) * breathe) / this.Q);
      // each loop clears a little more ground around it (none before it is there)
      const patch = this.quietHere ? 46 + 30 * Math.min(4, this.loops) + 26 * near + 34 * this.stillT : 0;
      fs.patch += (patch - fs.patch) * Math.min(1, dt * (reduced ? 4 : 0.7));
    }

    // the quiet one reaches its rock and sits
    if (this.quietComing && this.quiet.walked) this.quietSits(false);

    // after the second loop the quiet figure visibly pulses now and then (v2.2: no tune here)
    if (!this.opened && this.loops >= 2 && !this.looping) {
      this.pulseTimer -= dt;
      if (this.pulseTimer <= 0 && d < 900) {
        this.pulseTimer = 12;
        this.lightRing(P.quiet.x, P.quiet.y - 20, reduced ? 1.6 : 2.6, 2600, 96, 0xe8f3ff).setAlpha(0.3);
        this.tweens.add({ targets: this.quiet, glowLevel: 0.62, duration: 500, yoyo: true, hold: 600, ease: 'Sine.easeInOut' });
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
      if (b && !this.lastBeckon.get(m) && !this.revelation.active && Math.abs(m.x - pl.x) < 650) audio.play('sfx', beckonAir(Phaser.Math.Clamp((m.x - pl.x) / 600, -1, 1)));
      this.lastBeckon.set(m, b);
      if (m.inside) continue;
      const dm = metric(pl, m);
      const deep = smooth((m.x - P.stone.x - PRESS_EAST) / (EDGE_EAST - PRESS_EAST + 120)) + (this.seenStone ? smooth((P.stone.x + PRESS_WEST - m.x) / 360) : 0);
      const inFog = 0.78 * Phaser.Math.Clamp(1 - (dm - 240) / 560, 0, 1) * (1 - Math.min(1, deep)) * m.born;
      // (as the fog lifts, each copy's own pocket eases to the cleared valley's)
      const a = this.opened ? inFog + (0.45 * m.alpha - inFog) * fs.lift : inFog;
      if (a > 0.02) figures.push({ x: m.x, y: m.y, k: m.k, a });
    }
    // the quiet one walking to its rock is seen like the other copies (its pocket fades as it sits)
    if (this.quietPocket.v > 0.01) figures.push({ x: this.quiet.x, y: this.quiet.y, k: this.quiet.k, a: 0.78 * this.quietPocket.v * this.quiet.born });
    // the older traveller stands in the entrance's thin fog, clear enough to be seen
    if (this.entryK > 0.02) figures.push({ x: this.npc.x, y: this.npc.y, k: 1.15, a: 0.7 * this.entryK });
    env.vis = 1;
    this.quiet.update(dt, env);
    this.trailG.clear();
    for (const m of this.movers) if (!m.inside) m.drawTrail(this.trailG, this.sceneTime, (this.opened ? 0.9 : 1) * m.alpha * m.born);

    // the stream is heard near the stepping stones
    this.stream?.setLevel?.(Phaser.Math.Clamp(1 - Math.abs(pl.x - (P.crossing.x0 + P.crossing.x1) / 2) / 1100, 0, 1) * (this.opened ? 1 : 0.55));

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
    this.fogClock += dt * this.fogRate.v;
    this.fog.draw(view, this.fogClock, fs, { player: pl, stone: P.stone, quiet: P.quiet, figures }, reduced, this.densAt);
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
      phase: this.revelation.phase,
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
