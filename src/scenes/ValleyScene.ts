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
 *   the forks    (v2.4, owner 4 October) eight copies in all, never all at once: at each fork
 *                (the valley mouth, east and west of the stone; see FORKS) two or three step out
 *                together and split onto the different branches (hurried ahead on the
 *                traveller's branch, uncertain onto the other into the fog, returning turns back);
 *                the extra ones go back in once lost in the fog, so one or two are about at a time
 *   a loop       pushing on along any path into the fog while unresolved: the fog thickens,
 *                closes in to white with a soft whoosh, and the traveller is back at the
 *                stone with the white flower, facing it as when they first arrived (no lost
 *                progress, no reprimand); two copies step out of them again and go off the
 *                same ways (the rest at the forks). First loop: "This stone again.", and the quiet figure appears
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
 *                    drifts into them as the warm-ivory + cyan light gathers (1.9–4.9 s); v1's
 *                    merge shimmer from 1.4 s
 *     peak    4.9 s  the merge: the bloom opens, a ring of light; v1's music (v2.4, owner: no
 *                    tune here, `music: false`): the G major music and misty wind let go, v1's
 *                    F major add9 bloom swells in with its softer wind, and 5 s later v1's
 *                    resolved pad (F add9 ↔ B♭ maj9) for the cleared valley (resolveMusic); every
 *                    copy halts and turns toward the light as it
 *                    reaches them; from 5.3 s the fog lifts in a slow wave from the traveller
 *                    outward (a ring of light running on the ground with it), revealing the
 *                    plain path that was there all along (rock ledges down to the stepping stones)
 *     Wonder  2.6 s  nothing new: the cleared valley, the copies standing still, facing the light
 *     Words          "Not every thought is a path." fades in alone (2.5 s), held ≥ 6.5 s and
 *                    then until the traveller moves on (control returns after the hold)
 *     Release ~2 s   the copies drift on, fainter (they never vanish); their footsteps and the
 *                    stream return (under v1's resolved wind and pad, no G major music again); the fourth path and the exit (to the mountain,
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
import { beckonAir, echoStep, fogBreath, fogWhoosh, ghostStep, mergeAir, mergeShimmer, peelBreath, resolveBloom, resolvedPad, resolvedWind, streamBed } from '../audio/synths/valley';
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
/**
 * The forks of the walk network (v2.4, owner 4 October: "where there are two paths, different
 * copies going in different directions"). Reaching one, walking the way it divides, two or three
 * copies step out of the traveller together and split: one hurries ahead on the traveller's
 * branch (and beckons), one takes the other branch into the fog (hesitating, short arcs), one
 * hesitates and turns back the way the traveller came (its long trail).
 *   mouth  the valley mouth (x 470): the front path and the bend; first arrival only, past the
 *          older traveller so he is met first (two copies: the turning-back one comes at the stone)
 *   east   east of the stone: the lower path out and the upper one
 *   west   west of the stone: the front path and the back path
 * `x0..x1` (relative to the stone) is where the split happens, walking in `dir`.
 */
type ForkId = 'mouth' | 'east' | 'west';
const FORKS: Record<ForkId, { x0: number; x1: number; dir: 1 | -1 }> = {
  mouth: { x0: -550, x1: -380, dir: 1 },
  east: { x0: 140, x1: 300, dir: 1 },
  west: { x0: -250, x1: -80, dir: -1 },
};
/** a fork splits again only after this long, once the traveller has left it */
const FORK_REARM = 14;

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
  /** the merge: the bloom, the ring, v1's F major bloom */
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
  // the shared 'valley' soundscape (the G major music layer + misty wind, synths/valley.ts); the scene
  // adds the stream by the stepping stones. Once resolved (v2.4, owner): silence under v1's own
  // resolved wind and F major pad, so the valley's G major music never comes back (restore too)
  get soundscape(): 'valley' | 'silence' {
    return this.resolved ? 'silence' : 'valley';
  }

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
  /** the three original copies (the others are let go once lost in the fog, until the path opens) */
  private core = new Set<Double>();
  /** seconds along its loop where each copy stands when it is simply there (restore, an early Sit) */
  private spread = new Map<Double, number>();
  /** when each fork last split (scene time; -1: armed). Re-armed by a loop, or later once left */
  private forkAt: Record<ForkId, number> = { mouth: -1, east: -1, west: -1 };
  private lastSplitAt = -99;
  /** the copies' faint footsteps never pile up (one at a time, however many walk) */
  private ghostAt = 0;
  /** v1's resolution has sounded (or the valley was restored solved): its wind and pad, no G major music */
  private resolved = false;
  /** the resolved beds go past the Revelation's hush (live); a restore uses the plain buses */
  private resolvedOpen = false;
  /** scene time from which the resolved pad is wanted (v1: 5 s after the bloom) */
  private padAt = 0;
  private windBed: Bed | null = null;
  private padBed: Bed | null = null;
  /** how much of each copy shows through the fog this frame */
  private seen = new Map<Double, number>();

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
    this.core = new Set();
    this.spread = new Map();
    this.forkAt = { mouth: -1, east: -1, west: -1 };
    this.lastSplitAt = -99;
    this.ghostAt = 0;
    this.resolved = false;
    this.resolvedOpen = false;
    this.padAt = 0;
    this.windBed = null;
    this.padBed = null;
    this.seen = new Map();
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
    const eturnP = at(eturn);
    // v2.4 (owner, 4 October): more copies, each on its own loop. They wait inside the traveller and
    // step out one or two at a time, and two or three together at each fork (forkSplit)
    // hurried, east the other way round: out along the upper path, back along the lower one
    const hurried2: Step[] = [
      { kind: 'walk', pts: [eback[6], eback[5], eback[4]], speed: 150 },
      { kind: 'pause', t: 2.0, act: 'beckon' },
      { kind: 'walk', pts: [eback[3], eback[2]], speed: 160 },
      { kind: 'pause', t: 1.4, act: 'beckon' },
      { kind: 'walk', pts: [eback[1], eback[0], eturnP, eout[4], eout[3], eout[2], eout[1], eout[0]], speed: 145 },
      { kind: 'walk', pts: [pt(1262, 576)], speed: 100 },
      { kind: 'pause', t: 1.0, act: 'face', face: 1 },
    ];
    // hurried, west: up the back path, round the bend to the valley mouth, back along the front
    const hurried3: Step[] = [
      { kind: 'walk', pts: [wback[2], wback[1]], speed: 150 },
      { kind: 'pause', t: 1.8, act: 'beckon' },
      { kind: 'walk', pts: [wback[0], wbend[3], wbend[2]], speed: 160 },
      { kind: 'pause', t: 1.2, act: 'beckon' },
      { kind: 'walk', pts: [wbend[1], wbend[0], wfront[1], wfront[2], wfront[3]], speed: 145 },
      { kind: 'walk', pts: [pt(1000, 582)], speed: 100 },
      { kind: 'pause', t: 1.0, act: 'face', face: -1 },
    ];
    // uncertain, west of the stone: a little way along each west path, and back
    const uncertain2: Step[] = [
      { kind: 'walk', pts: [wfront[3], pt(900, 601)], speed: 66 },
      { kind: 'pause', t: 1.0, act: 'around' },
      { kind: 'walk', pts: [wfront[3], pt(1000, 578)], speed: 64 },
      { kind: 'pause', t: 0.7, act: 'around' },
      { kind: 'walk', pts: [wback[2], wback[1]], speed: 70 },
      { kind: 'pause', t: 1.1, act: 'around' },
      { kind: 'walk', pts: [wback[0], pt(790, 544)], speed: 70 },
      { kind: 'pause', t: 0.8, act: 'around' },
      { kind: 'walk', pts: [wback[0], wback[1], wback[2], pt(985, 592)], speed: 68 },
      { kind: 'pause', t: 1.4, act: 'face', face: 1 },
    ];
    // uncertain, east: out along the lower path and back, then up the upper one and back
    const uncertain3: Step[] = [
      { kind: 'walk', pts: [eout[0], eout[1]], speed: 66 },
      { kind: 'pause', t: 1.0, act: 'around' },
      { kind: 'walk', pts: [pt(1380, 578)], speed: 62 },
      { kind: 'pause', t: 0.8, act: 'around' },
      { kind: 'walk', pts: [eout[1], eout[2]], speed: 70 },
      { kind: 'pause', t: 1.2, act: 'around' },
      { kind: 'walk', pts: [eout[1], eout[0], pt(1300, 590)], speed: 68 },
      { kind: 'pause', t: 0.7, act: 'around' },
      { kind: 'walk', pts: [eback[6], eback[5], eback[4]], speed: 70 },
      { kind: 'pause', t: 1.0, act: 'around' },
      { kind: 'walk', pts: [eback[5], eback[6], pt(1300, 590)], speed: 70 },
      { kind: 'pause', t: 1.4, act: 'face', face: 1 },
    ];
    // returning, east: slowly out along the lower path, looking back, and home along the upper one
    const returning2: Step[] = [
      { kind: 'walk', pts: [eout[0], eout[1]], speed: 70 },
      { kind: 'pause', t: 1.4, act: 'lookBack' },
      { kind: 'walk', pts: [eout[2], eout[3], eout[4]], speed: 66 },
      { kind: 'pause', t: 1.0, act: 'face', face: -1 },
      { kind: 'walk', pts: [eturnP, eback[0], eback[1], eback[2], eback[3], eback[4], eback[5], eback[6]], speed: 60 },
      { kind: 'pause', t: 2.0, act: 'face', face: 1 },
      { kind: 'walk', pts: [pt(1312, 588)], speed: 54 },
    ];
    const Q = this.Q;
    // (the first three are the original copies: the way in, the stone, after a loop; spread = seconds
    //  along its loop where a copy stands when it is simply there: a reload of the cleared valley)
    const roster: [DoubleKind, NetPt, Step[], number][] = [
      ['hurried', pt(1290, 582), hurried, 3],
      ['returning', pt(1035, 590), returning, 9],
      ['uncertain', pt(1056, 566), uncertain, 5],
      ['hurried', pt(1262, 576), hurried2, 14],
      ['uncertain', pt(985, 592), uncertain2, 11],
      ['returning', pt(1312, 588), returning2, 24],
      ['hurried', pt(1000, 582), hurried3, 8],
      ['uncertain', pt(1300, 590), uncertain3, 18],
    ];
    this.spread = new Map();
    this.movers = roster.map(([kind, start, script, spread], i) => {
      const d = new Double(this, kind, start, script, Q);
      this.spread.set(d, spread);
      if (i < 3) this.core.add(d);
      return d;
    });
    // they begin inside the traveller (restoreOpen() lets them out, spread along their loops)
    for (const m of this.movers) m.absorb();
    // the quiet one is not there until the first loop (quietAppears)
    this.quiet = new Double(this, 'quiet', P.quiet, [], Q);
    this.quiet.lift = QUIET_LIFT;
    this.quiet.alpha = 0;
    this.quiet.glowLevel = 0.26;
  }

  /** the original copy of a kind (the way in, the stone, after a loop) */
  private mover(kind: DoubleKind): Double {
    return this.movers.find((m) => m.kind === kind && this.core.has(m))!;
  }

  /** A walk step along the paths (routed on the network). */
  private via(from: NetPt, to: NetPt, speed: number): Step {
    return { kind: 'walk', pts: this.net.route(from, to), speed };
  }

  /**
   * An original copy steps out of the traveller's own body and strides off: the returning one as
   * the stone is first seen; after a loop (the traveller standing just before the stone) the
   * hurried one and the returning one. (On the way in, the first two split at the valley mouth.)
   */
  private peel(kind: DoubleKind): void {
    const d = this.mover(kind);
    if (!d.inside || this.opened) return;
    const P = this.P;
    const pl = this.player;
    const from = { x: pl.x, y: pl.y };
    const reduced = settings.data.reducedMotion;
    let lead: Step[] = [];
    let resume = 0;
    if (kind === 'hurried') {
      // rushes ahead (faster than the traveller) into the fog
      lead = [this.via(from, corridorPts(P, 'eout')[0], 190)];
    } else if (kind === 'returning') {
      // turns round and walks back the way the traveller came
      lead = [this.via(from, corridorPts(P, 'wfront')[2], 84)];
      resume = 1;
    } else {
      // starts one way, stops, looks about, takes another branch
      const fwd = this.net.constrain(from.x + 70, from.y - 6);
      lead = [this.via(from, fwd, 92), { kind: 'pause', t: 0.8, act: 'around' }, this.via(fwd, corridorPts(P, 'wback')[2], 80)];
    }
    d.peel(from, pl.facing, lead, resume, reduced);
    d.alpha = 1;
    d.speedK = 1;
    this.peelFx(true);
  }

  /** the breath of a thought stepping out, and a brief shimmer */
  private peelFx(sound: boolean): void {
    const pl = this.player;
    if (sound) audio.play('sfx', peelBreath(0));
    if (!settings.data.reducedMotion) this.lightRing(pl.x, pl.y - 24 * depthScale(pl.y), 1.5, 900, 60, 0xd6ecff).setAlpha(sound ? 0.42 : 0.26);
    if (!this.peelShown) {
      this.peelShown = true;
      services.overlay.describe(VALLEY_TEXT.srPeel);
    }
  }

  // ------------------------------------------------------------------ the forks
  /** The two branches of a fork, each running away from it (walking in the fork's direction). */
  private forkBranches(id: ForkId): [NetPt[], NetPt[]] {
    const c = (n: string) => corridorPts(this.P, n);
    const t = this.P.net.plazas.find((p) => p.id === 'eturn') ?? { x: 1828, y: 538 };
    const eturn = { x: t.x, y: t.y };
    const bend = [...c('wbend'), ...c('wback').slice(1)];
    if (id === 'mouth') return [c('wfront'), bend];
    if (id === 'east') return [[...c('eout'), eturn], [...c('eback')].reverse().concat(eturn)];
    return [[...c('wfront')].reverse(), bend.reverse()];
  }

  /** A branch's points from x on (walking in dir), starting at the point on it at x. */
  private beyond(br: NetPt[], x: number, dir: number): NetPt[] {
    for (let i = 0; i < br.length - 1; i++) {
      const a = br[i];
      const b = br[i + 1];
      if ((x - a.x) * dir >= 0 && (b.x - x) * dir > 0) {
        const t = (x - a.x) / (b.x - a.x || 1);
        return [{ x, y: a.y + (b.y - a.y) * t }, ...br.slice(i + 1)];
      }
    }
    return (br[0].x - x) * dir >= 0 ? br.slice() : [br[br.length - 1]];
  }

  /** Split a polyline at arc length L: [up to the split point, from it on]. */
  private splitAt(pts: NetPt[], L: number): [NetPt[], NetPt[]] {
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + l >= L) {
        const t = (L - acc) / (l || 1);
        const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        return [[...pts.slice(0, i + 1), q], [q, ...pts.slice(i + 1)]];
      }
      acc += l;
    }
    return [pts.slice(), [pts[pts.length - 1]]];
  }

  /** A copy free to step out: one still inside (the originals first at the valley mouth, the others
   *  elsewhere), else one of that kind long lost in the fog (it is not seen going). */
  private freeCopy(kind: DoubleKind, preferCore: boolean, taken: Set<Double>): Double | null {
    const ofKind = this.movers.filter((m) => m.kind === kind && !taken.has(m));
    const inside = ofKind.filter((m) => m.inside);
    const pick = inside.find((m) => this.core.has(m) === preferCore) ?? inside[0];
    if (pick) return pick;
    const lost = ofKind.find((m) => this.lostInFog(m));
    lost?.absorb();
    return lost ?? null;
  }

  /** out, but far off in the fog where it cannot be seen */
  private lostInFog(m: Double): boolean {
    return !m.inside && !m.halted && m.age > 3 && (this.seen.get(m) ?? 0) < 0.02 && metric(this.player, m) > 480;
  }

  /** Arm / trigger the forks as the traveller walks (the split happens walking the way it divides). */
  private checkForks(rel: number): void {
    const pl = this.player;
    for (const id of Object.keys(FORKS) as ForkId[]) {
      const F = FORKS[id];
      const inWin = rel >= F.x0 && rel <= F.x1;
      const at = this.forkAt[id];
      if (at >= 0) {
        if (!inWin && this.sceneTime - at > FORK_REARM && Math.abs(rel - (F.x0 + F.x1) / 2) > 260) this.forkAt[id] = -1;
        continue;
      }
      if (!inWin || pl.vx * F.dir < 20 || pl.speed < 30) continue;
      if (id === 'mouth' ? this.loops > 0 || this.seenStone : !this.seenStone) continue;
      // (never right on top of another split or the copies stepping out after a loop)
      if (this.sceneTime - this.lastSplitAt < 3) continue;
      this.forkAt[id] = this.sceneTime;
      this.forkSplit(id);
    }
  }

  /**
   * At a fork, two or three copies step out of the traveller together and split: the hurried one
   * ahead on the traveller's own branch (it beckons), the uncertain one onto the other branch (it
   * hesitates, then goes on into the fog), the returning one hesitates and turns back.
   */
  private forkSplit(id: ForkId): void {
    const F = FORKS[id];
    const pl = this.player;
    const reduced = settings.data.reducedMotion;
    const [b1, b2] = this.forkBranches(id);
    const yAt = (br: NetPt[]) => this.beyond(br, pl.x, F.dir)[0].y;
    const own = Math.abs(pl.y - yAt(b1)) <= Math.abs(pl.y - yAt(b2));
    const A = own ? b1 : b2;
    const B = own ? b2 : b1;
    // a copy already out ahead on the traveller's branch (the hurried one waiting to beckon) keeps
    // it: then the hurried one of the split takes the other branch and none goes onto it twice
    const yA = (x: number) => this.beyond(A, x, F.dir)[0].y;
    const ahead = this.movers.some((m) => {
      const dx = (m.x - pl.x) * F.dir;
      return !m.inside && (this.seen.get(m) ?? 0) > 0.1 && dx > 20 && dx < 520 && Math.abs(m.y - yA(m.x)) < 16;
    });
    type Role = [DoubleKind, 'own' | 'other' | 'back'];
    let roles: Role[] = ahead
      ? [['hurried', 'other'], ['returning', 'back']]
      : [['hurried', 'own'], ['uncertain', 'other'], ['returning', 'back']];
    // the valley mouth: two (the turning-back one comes at the stone); fewer when several are about
    const about = this.movers.filter((m) => !m.inside && (this.seen.get(m) ?? 0) > 0.2).length;
    if (id === 'mouth') roles = roles.filter(([, w]) => w !== 'back');
    else if (about >= 3 && roles.length > 2) roles = roles.slice(0, 2);
    const taken = new Set<Double>();
    this.lastSplitAt = this.sceneTime;
    let n = 0;
    for (const [kind, way] of roles) {
      const d = this.freeCopy(kind, id === 'mouth', taken);
      if (!d) continue;
      taken.add(d);
      const i = n++;
      // together, a breath apart (each steps out of the traveller where they are by then)
      this.time.delayedCall(i * (reduced ? 320 : 230), () => {
        if (!d.inside || this.opened || this.looping || !this.sys.isActive()) return;
        const from = { x: pl.x, y: pl.y };
        // (the beckon on the other branch comes sooner: the upper paths run behind the trees)
        const lead = this.forkLead(kind, id, from, way === 'own' ? A : way === 'other' ? B : null, id === 'mouth' ? 240 : way === 'own' ? 190 : 120);
        const resume = this.joinLoop(d, from, lead);
        d.peel(from, pl.facing, lead, resume, reduced);
        d.alpha = 1;
        d.speedK = 1;
        this.peelFx(i === 0);
      });
    }
  }

  /**
   * The lead-in of a copy splitting at a fork (from the traveller's feet) onto `br`, or (null)
   * turning back the way the traveller came.
   */
  private forkLead(kind: DoubleKind, id: ForkId, from: NetPt, br: NetPt[] | null, dashL: number): Step[] {
    const dir = FORKS[id].dir;
    if (br) {
      const pts = this.beyond(br, from.x + dir * (kind === 'hurried' ? 30 : 40), dir);
      // (straight across where the two paths lie side by side, else round by the paths)
      const mid = { x: (from.x + pts[0].x) / 2, y: (from.y + pts[0].y) / 2 };
      const onto = this.net.distanceOut(mid.x, mid.y) < 14 ? [] : this.net.route(from, pts[0]);
      if (kind === 'hurried') {
        // a dash ahead, a beckon, and on into the fog
        const [dash, rest] = this.splitAt(pts, dashL);
        return [
          { kind: 'walk', pts: [...onto, ...dash], speed: 220 },
          { kind: 'pause', t: 1.5, act: 'beckon' },
          { kind: 'walk', pts: rest, speed: 175 },
        ];
      }
      // uncertain: a few steps, a look about, a few more, another look, then on into the fog
      const [l1, r1] = this.splitAt(pts, 70);
      const [l2, rest] = this.splitAt(r1, 100);
      return [
        { kind: 'walk', pts: [...onto, ...l1], speed: 92 },
        { kind: 'pause', t: 1.0, act: 'around' },
        { kind: 'walk', pts: l2, speed: 84 },
        { kind: 'pause', t: 0.6, act: 'around' },
        { kind: 'walk', pts: rest, speed: 78 },
      ];
    }
    // a step on with the traveller, a look ahead, then it turns and walks back the way they came
    const fwd = this.net.constrain(from.x + dir * 28, from.y);
    const back = id === 'east' ? corridorPts(this.P, 'wfront')[1] : corridorPts(this.P, 'eout')[2];
    return [
      { kind: 'walk', pts: [fwd], speed: 70 },
      { kind: 'pause', t: 0.8, act: 'face', face: dir },
      { kind: 'pause', t: 0.6, act: 'face', face: -dir },
      this.via(fwd, back, 64),
    ];
  }

  /** After its lead-in a copy walks on into its own loop, from the loop's nearest step. */
  private joinLoop(d: Double, from: NetPt, lead: Step[]): number {
    let end = from;
    for (const s of lead) if (s.kind === 'walk' && s.pts.length) end = s.pts[s.pts.length - 1];
    let best = 0;
    let bd = Infinity;
    d.steps.forEach((s, i) => {
      if (s.kind !== 'walk' || !s.pts.length) return;
      const m = metric(end, s.pts[0]);
      if (m < bd) (bd = m), (best = i);
    });
    const s = d.steps[best];
    if (s?.kind === 'walk') lead.push(this.via(end, s.pts[0], s.speed));
    return best;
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
        // (however many copies walk, their footsteps never pile up: one at a time)
        if (gain > 0.002 && this.sceneTime - this.ghostAt > 0.16) {
          this.ghostAt = this.sceneTime;
          audio.play('sfx', ghostStep(Phaser.Math.Clamp(dx / 500, -1, 1), gain));
        }
      },
    };
  }

  protected override onEnter(): void {
    this.bedsWanted = true;
    this.startBeds();
  }

  /** The scene's beds (audio not running yet: retried from the update loop). */
  private startBeds(): void {
    if (!this.bedsWanted) return;
    const add = (b: Bed | null): Bed | null => {
      if (b) this.beds.push(b);
      return b;
    };
    if (!this.stream) this.stream = add(audio.addBed('ambience', streamBed));
    if (this.resolved && !this.windBed) this.windBed = add(audio.addBed('ambience', resolvedWind, this.resolvedOpen));
    if (this.resolved && !this.padBed && this.sceneTime >= this.padAt) this.padBed = add(audio.addBed('music', resolvedPad, this.resolvedOpen));
  }

  private get bedsMissing(): boolean {
    return !this.stream || (this.resolved && (!this.windBed || (!this.padBed && this.sceneTime >= this.padAt)));
  }

  /**
   * v1's resolution, exactly (v2.4, owner 4 October: "take the music used in v1 and put exactly that in
   * the final revelation"): at the merge the valley's G major music and misty wind let go (v1: the
   * soundscape to silence), the F major add9 bloom swells in with a softer wind, and 5 s later the
   * consonant pad of the cleared valley. Played open (past the Revelation's hush) at v1's levels.
   */
  private resolveMusic(): void {
    if (this.resolved) return;
    this.resolved = true;
    this.resolvedOpen = true;
    this.padAt = this.sceneTime + 5;
    audio.setSoundscape('silence');
    // (that stops every bed: the stream by the stepping stones starts again under the hush)
    this.beds = [];
    this.stream = null;
    audio.play('music', resolveBloom, true);
    this.startBeds();
    this.time.delayedCall(5000, () => this.sys.isActive() && this.startBeds());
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
    this.forkAt = { mouth: -1, east: -1, west: -1 };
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
      // ...and two step out of them again, going off the same ways (the others wait for the forks)
      const kinds: DoubleKind[] = ['hurried', 'returning'];
      kinds.forEach((k, i) =>
        this.time.delayedCall((reduced ? 900 : 1500) + i * (reduced ? 500 : 650), () => {
          if (this.sceneTime - this.lastSplitAt > 2.5) this.peel(k);
        }),
      );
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
      // v1's music is the scene's own (resolveMusic): none of the revelation's (no pad, lead-in, tune)
      music: false,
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
   * (the bloom, a ring of light, v1's bloom; the copies halt and turn to the light) → the fog lifts in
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
    // v1's shimmer as the quiet one turns and drifts in (3.5 s before the bloom, as in v1)
    r.at(U.peak - 3500, () => audio.play('music', mergeShimmer, true));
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

    // ---- the peak: the merge. The bloom opens, a ring of light, v1's F major bloom (no tune)
    q.root.setVisible(false);
    q.alpha = 0;
    r.peak({ x: pl.x });
    this.resolveMusic();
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
    // the copies halt and turn toward the light as it reaches them (those still inside the traveller
    // are simply there on their loops, hidden in the fog until it lifts: every copy stands still)
    for (const m of this.movers) {
      if (m.inside) {
        // (away from the two of them, and seen only as the lifting fog reaches it: nothing pops)
        this.letOut(m, pl);
        m.alpha = 0;
        const dm = metric(pl, m);
        this.tweens.add({ targets: m, alpha: 1, delay: U.wave - U.peak + Math.min(3800, dm * 2.2), duration: 1600, ease: 'Sine.easeInOut' });
      }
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
  private letOut(m: Double, awayFrom?: NetPt): void {
    const env = this.doubleEnv(1);
    for (let k = 0; k < 6; k++) {
      m.peel(m.home, 1, [], 0, true);
      m.skip((this.spread.get(m) ?? 5) + k * 5, env);
      if (!awayFrom || metric(awayFrom, m) > 380) break;
    }
    m.alpha = 1;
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
    // the cleared valley sounds as v1's: its resolved wind and pad at once, no G major music
    this.resolved = true;
    this.resolvedOpen = false;
    this.padAt = 0;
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
    for (const m of this.movers) {
      m.peel(m.home, 1, [], 0, true);
      m.born = 1;
      m.skip(this.spread.get(m) ?? 5, env);
      m.alpha = 0.5;
      m.speedK = 0.75;
      m.calm();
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
    if (this.bedsWanted && this.bedsMissing && (this.bedRetry -= dt) <= 0) {
      this.bedRetry = 0.5;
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
        this.peel('returning');
        // the older traveller has said his piece: from now on he speaks only when asked
        this.npc.told = true;
        this.npc.inSequence = false;
      }
      // the forks: copies split onto the different branches as the traveller reaches each one
      if (!this.looping && !this.merging) this.checkForks(rel);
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
    const figures: { x: number; y: number; k: number; a: number; bubble?: { x: number; y: number; a: number } }[] = [];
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
      this.seen.set(m, a);
      // a copy that is not one of the originals goes back in once lost in the fog (unseen), so only
      // one or two more are about at a time; a fork lets it out again
      if (!this.opened && !this.core.has(m) && this.lostInFog(m)) {
        m.absorb();
        continue;
      }
      if (a > 0.02) figures.push({ x: m.x, y: m.y, k: m.k, a, bubble: { ...m.thought.offset, a: Math.min(1, m.thought.shown * 1.3) } });
    }
    // the quiet one walking to its rock is seen like the other copies (its pocket fades as it sits)
    if (this.quietPocket.v > 0.01) figures.push({ x: this.quiet.x, y: this.quiet.y, k: this.quiet.k, a: 0.78 * this.quietPocket.v * this.quiet.born, bubble: { ...this.quiet.thought.offset, a: Math.min(1, this.quiet.thought.shown * 1.3) } });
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
      forks: { ...this.forkAt },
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
