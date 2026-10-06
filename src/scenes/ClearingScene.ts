/**
 * The Clearing (v2, GDD §6 + §11, board 03 bottom) — the ending. v2.2: docs/CHANGES-v2.2.md point 4.
 *
 * A great old tree with fine veins in its bark, a flower meadow, a flat sitting stone
 * at the roots and a small pool in front that mirrors the sky; far away a lake among soft
 * hills, hazy rock pillars and groves. Nothing built (docs/CHANGES-v2.1.md rule 4), and
 * nothing suggests a prize or an objective. Under the shared cosmic sky (violet-peach band,
 * the Milky Way, a low sun on the right), the meadow is lit: cosmic day, not night. No older
 * traveller: the traveller is alone at the end.
 *
 * v2.2: the traveller arrives directly under the tree, beside the sitting stone (spawn 768, the
 * stone 822): the stone glows softly and Sit is offered at once; 3 s of stillness (counted once
 * the veil has lifted) also works, as do Show the way and the accessible Continue.
 *
 * The Revelation 'clearing-light' (core/Revelation.ts; Skip reveal offered). v2.3 (owner, 4 October
 * 2026: "the final revelation lacked sound … it needs to be more prominent"): the whole ending is one
 * piece of music (audio/synths/finale.ts), from the sit to the invitation, the fullest moment of the
 * journey; the tune returns here once, slowly, as the finale's own statement ('finale' variant):
 *   Sit               the finale's E minor pad breathes in
 *   Hush     2 s      the traveller sits on the stone; the frame closes in (END_ZOOM)
 *   Unfold   ~8 s     leaves settle (0 s); the pool reflects a few stars and the veins glow faint
 *                     cyan (1.2 s); for a moment the reflected stars trace the way you came (2.6 s);
 *                     a warm point within the traveller and small lights gathering to it (4.0 s);
 *                     the light of awakening blooms (clearing/Awakening.ts: halo, rays, rings, veins
 *                     to gold, the crown) = the peak. Music: harp arpeggios from the Unfold's start
 *                     (E minor → C), quickening and climbing with the converging lights (D sus2, an
 *                     in-breath, a shimmer); at the bloom a full G chord (pad, sub, choir "aah", low
 *                     bells) and the tune, slowly, on the low bell over it
 *   Wonder   5 s      a clear pause: the glow settles into a lasting gentle light, the chord into a
 *                     quiet glowing tail
 *   Words            "The Miracle was never somewhere else." fades in slowly (3 s) with its own
 *                    soft cue (an open "ooh", four harp notes rising), and stays
 *   Release          ~3 s after the line is fully in, the invitation fades in below it: Begin
 *                    meditation / Stay in the clearing; the line holds until a choice is made
 * Skip reveal: the settled image at once, a short release, the invitation (no tune).
 * Reduced motion: settled images through short fades (no zoom, no drifting leaves, no gathering
 * lights, rings or turning rays), same pacing. The traveller never disappears and the world stays
 * intact (every glow is behind the traveller except the small warm core).
 *
 * Begin meditation: services/meditation.ts saves the clearing checkpoint and stops game
 * audio; failure → "The meditation couldn't open." (Try again / Stay in the clearing);
 * no URL → the labelled placeholder, then back here. Stay: movement returns, sitting is
 * optional and Begin meditation waits near the tree. A return (`?return=clearing`,
 * `miracle:return`, or a reload after the reveal began) restores this after-state
 * without replaying the reveal.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import { leafSettle, poolGlint } from '../audio/synths/clearing';
import type { Finale } from '../audio/AudioDirector';
import { BASE_ZOOM, CameraRig } from '../core/CameraRig';
import type { CosmicOpts } from '../core/CosmicSky';
import { Discovery } from '../core/Discovery';
import { CHAR_SCALE } from '../core/Player';
import type { RevelationRun } from '../core/Revelation';
import { gameState } from '../core/GameState';
import type { Zone } from '../core/Interactables';
import { save } from '../core/Save';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { loadSprite } from '../core/SvgLayerLoader';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene, type WorldSceneData } from '../core/WorldScene';
import { LINES } from '../data/lines';
import { CLEARING_TEXT } from '../data/text/clearing';
import { assetBase, CLEARING_POINTS, type ClearingPoints } from '../data/worlds';
import { openMeditation } from '../services/meditation';
import { AFTER, Awakening, SETTLED } from './clearing/Awakening';
import { Constellation, ensureStarTextures, JOURNEY_STARS, transform, type Pt } from './sky/constellation';
import { viewport } from '../core/Viewport';

const ID = 'clearing-light';
/** Framing zoom during the ending (none with reduced motion). */
const END_ZOOM = 1.12;
/** Where the reflected stars sit in the pool (relative to its centre, in rx/ry units). */
const POOL_STARS: [number, number][] = [
  [-0.62, -0.1], [-0.3, 0.32], [-0.05, -0.38], [0.22, 0.12], [0.48, -0.22], [0.7, 0.3], [0.05, 0.55],
];
/** A few stars high on the right, in the open sky beyond the crown, that share the light (sky-layer coords). */
const SKY_STARS: Pt[] = [
  { x: 1060, y: 168 }, { x: 1150, y: 206 }, { x: 990, y: 222 }, { x: 1214, y: 150 }, { x: 900, y: 190 },
  { x: 1120, y: 244 }, { x: 1236, y: 232 },
];

interface Leaf {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vy: number;
  sway: number;
  ph: number;
  groundY: number;
  landed: boolean;
  life: number;
}

export class ClearingScene extends WorldScene {
  readonly world = 'clearing' as const;
  /**
   * The great tree's canopy fills the default upper-sky area (no shooting star in a 3-minute
   * idle run): let them use the open sky beside it (left of the canopy from the trailhead,
   * right of it at the tree), below the chapter title and the pause button (screen y < 80
   * even at the ending's 1.12 zoom) and above the bright band (top ~222).
   */
  protected override cosmic: CosmicOpts = { twinkle: 1, area: { x0: 60, x1: 1200, y0: 110, y1: 222 } };
  private P!: ClearingPoints;
  /** after the ending (stay, back from meditation, or a reload after the reveal began) */
  private after = false;
  private found!: Discovery;
  private crig!: CameraRig;
  /** the ending's pending steps (the invitation after the release) */
  private token = 0;
  /** the ending's music (from the sit to the invitation) */
  private fin: Finale | null = null;
  /** a choice was made at the invitation (the final line may go) */
  private chosen = false;

  // pictures
  private veins: Phaser.GameObjects.Image | null = null;
  private vein = { v: 0 };
  private share = { v: 0 };
  private poolStars: Phaser.GameObjects.Image[] = [];
  private pool = { v: 0 };
  private echo: Constellation | null = null;
  private inner!: WarmLight;
  private skyStars: Phaser.GameObjects.Image[] = [];
  private warmWash!: Phaser.GameObjects.Image;
  private seatGlow!: Phaser.GameObjects.Image;
  private leaves: Leaf[] = [];
  private zones: Zone[] = [];
  /** the light of awakening (halo, rays, rings, gathering lights, crown, wash) */
  private awake!: Awakening;

  constructor() {
    super('Clearing');
  }

  get soundscape(): 'clearing' | 'clearing-warm' {
    return this.after ? 'clearing-warm' : 'clearing';
  }

  override init(data: WorldSceneData): void {
    super.init(data);
    this.after = !!data?.warm || gameState.warm;
    this.token = 0;
    this.fin = null;
    this.chosen = false;
    this.veins = null;
    this.vein = { v: 0 };
    this.share = { v: 0 };
    this.pool = { v: 0 };
    this.poolStars = [];
    this.echo = null;
    this.skyStars = [];
    this.leaves = [];
    this.zones = [];
  }

  private get reduced(): boolean {
    return settings.data.reducedMotion;
  }

  // ---------------------------------------------------------------- setup
  protected setup(): void {
    const raw = (this.layout.points ?? {}) as Partial<ClearingPoints>;
    this.P = { ...CLEARING_POINTS, ...raw };
    const P = this.P;
    ensureStarTextures(this, this.Q);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => services.overlay.hideSkip());

    // the camera can frame the traveller beside the centred invitation
    this.crig = new CameraRig(this.cameras.main, this.Q, this.layout.width, this.player.x);
    this.crig.reducedMotion = this.reduced;
    this.rig = this.crig;

    this.particles.wind = 10;
    this.particles.setPetals(0);
    // cosmic day: the default airglow and light violet vignette (core/WorldScene)

    // a warm wash the tree, the sky and the traveller share for a moment
    this.warmWash = this.add
      .image(0, 0, 'engine:wash')
      .setOrigin(0, 0)
      .setDepth(112)
      .setTint(0xffcf9c)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    // a soft light on the sitting stone while nothing has happened (sit here)
    this.seatGlow = this.add
      .image(P.seat.x, P.seat.y - 6, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffe2b0)
      .setScale(1.6 / this.Q, 0.7 / this.Q)
      .setDepth(41)
      .setAlpha(0);

    // the veins' glow (their own sprite, aligned with the trunk)
    void loadSprite(this.textures, 'qm:veins', `${assetBase()}clearing/veins.svg`, P.veins.w, P.veins.h, this.Q * 1.5, () => {}).then(() => {
      if (!this.sys.isActive() && !this.sys.isPaused()) return;
      this.veins = this.add
        .image(P.veins.x, P.veins.y, 'qm:veins')
        .setOrigin(0, 0)
        .setScale(1 / (this.Q * 1.5))
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(40.5)
        .setAlpha(0);
    });

    // the pool's reflected stars (hidden until Remember)
    for (const [u, v] of POOL_STARS) {
      this.poolStars.push(
        this.add
          .image(P.pool.x + u * P.pool.rx, P.pool.y + v * P.pool.ry, 'qm:dot')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xeaf2ff)
          .setScale(0.55 / this.Q, 0.42 / this.Q)
          .setDepth(41)
          .setAlpha(0),
      );
    }
    // stars high in the sky that share the light (fixed sky layer: placed every frame)
    for (const s of SKY_STARS) {
      this.skyStars.push(
        this.add.image(s.x, s.y, 'qm:dot').setBlendMode(Phaser.BlendModes.ADD).setTint(0xdff6ff).setScale(0.7 / this.Q).setDepth(2).setAlpha(0),
      );
    }

    // the warm point within the traveller
    this.inner = this.warmLight(this.player.x, this.player.y - 15 * CHAR_SCALE, { size: 34, depth: 50.4, intensity: 0, pulse: 0.2, period: 5.2 });
    // the light of awakening around it (and in the tree, the pool, the sky)
    this.awake = new Awakening(this, {
      tree: P.tree,
      veins: P.veins,
      pool: P.pool,
      crown: { x: P.tree.x + 160, y: P.veins.y - 130, rx: 330, ry: 70 },
    });

    if (this.after && !save.has(ID)) save.discover(ID);
    this.found = new Discovery(this, {
      id: ID,
      zone: { x: P.seat.x, y: P.seat.y + 12, r: 80 },
      verb: LINES.verbs.sit,
      verbAt: { x: P.seat.x, y: P.seat.y + 10, r: 90 },
      name: CLEARING_TEXT.seatName,
      hint: CLEARING_TEXT.hint,
      nearPad: 340,
      assistAt: { x: P.seat.x, y: P.seat.y },
      onProgress: (t) => this.seatGlow.setAlpha(0.18 + 0.3 * t),
      onStart: () => this.beginEnding(),
      restore: () => this.restoreAfter(),
    });
    if (!this.found.done) {
      this.registerA11y([
        ...this.found.a11yActions(),
        { label: CLEARING_TEXT.continue, when: () => !this.found.resolved, run: () => this.found.assist() },
      ]);
    }
  }

  protected override onEnter(): void {
    services.overlay.setHudVisible(true);
    // the reveal began before a reload, but the invitation was never answered: offer it again
    if (this.found.done && !this.after) {
      this.lockInput(true);
      this.time.delayedCall(1600, () => this.invite());
      return;
    }
    // arriving under the tree: the stillness that starts the ending counts once the veil has lifted
    if (!this.found.done) this.time.delayedCall(2400, () => this.stillness.reset());
  }

  protected material(): Material {
    return 'grass';
  }

  protected override onStillProgress(t: number): void {
    // the clearing is already near-silent; stillness softens it further
    this.particles.timeScale = 1 - 0.5 * t;
    audio.setStillness(t, 0.5);
  }

  // ---------------------------------------------------------------- the ending
  private tw(target: object, props: Record<string, number>, ms: number, ease = 'Sine.easeInOut'): void {
    this.tweens.add({ targets: target, ...props, duration: this.reduced ? Math.min(ms, 700) : ms, ease });
  }

  /** Where the traveller should sit on screen so the centred invitation never covers them. */
  private framingOffset(z: number): number {
    const vw = viewport.w;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const pill = Math.min(17 * rem, 0.8 * vw);
    const box = Math.min(760, 0.94 * vw);
    const row = 2 * pill + 1.4 * rem <= box ? 2 * pill + 1.4 * rem : pill;
    const font = Math.min(32, Math.max(1.35 * rem, 0.03 * vw));
    const text = Math.min(box, font * 17.5);
    const wCss = Math.max(row, text);
    const SW = viewport.SW;
    const wGame = (wCss * SW) / Math.max(1, viewport.canvas.w);
    // (on a phone the invitation spans most of the screen: keep the traveller and the tree in view)
    const target = Math.max(0.2 * SW, SW / 2 - wGame / 2 - 70);
    return (SW / 2 - target) / this.crig.eff(z);
  }

  private frameEnding(): void {
    const z = this.reduced ? BASE_ZOOM : END_ZOOM;
    this.vistaAllowed = false;
    this.crig.targetZ = z;
    this.crig.targetFocus = 1;
    this.crig.targetOffsetX = this.framingOffset(z);
  }

  /** Discovery onStart: come to the stone and sit, then the Revelation. */
  private async beginEnding(): Promise<unknown> {
    const P = this.P;
    const pl = this.player;
    services.overlay.hint(null);
    // come to the stone (Show the way, or Sit from a step away), then sit
    if (Math.hypot(pl.x - P.seat.x, (pl.y - P.seat.y) * 2) > 12) await this.autoWalkTo(P.seat.x, P.seat.y);
    if (!this.sys.isActive()) return 'aborted';
    pl.vx = 0;
    pl.vy = 0;
    pl.facing = 1;
    pl.sitting = true;
    // the frame closes in before the revelation begins (it keeps this framing through its release)
    this.frameEnding();
    this.tw(this.seatGlow, { alpha: 0 }, 2000);
    // the finale's music begins as the traveller sits
    this.fin = audio.finale();
    this.chosen = false;
    return this.revelation.run({
      id: ID,
      hush: 2,
      sit: true,
      sr: CLEARING_TEXT.srReveal,
      // the finale is its own build-up (no shared lead-in); the tune returns once, slowly, as its climax
      leadIn: false,
      tune: { level: 'full', variant: 'finale' },
      unfold: (r) => this.unfoldAwakening(r),
      // a clear pause after the bloom before the last line
      wonder: 5,
      words: CLEARING_TEXT.words,
      // the last line arrives more slowly than the others, with its own cue, and stays until a choice
      fadeIn: 3,
      hold: 4,
      holdUntil: () => this.chosen,
      fadeOut: 2.6,
      onWords: () => this.fin?.line(),
      // the finale's glowing tail carries the line and the invitation (the clearing's music waits)
      musicAfter: 'rest',
      skip: {
        label: CLEARING_TEXT.skipReveal,
        onSkip: () => {
          this.settled(false);
          this.fin?.skipToTail();
        },
      },
      release: (r) => this.releaseAwakening(r),
    });
  }

  /** Unfold (~8 s): leaves settle; stars in the pool, the veins; the light within; the awakening blooms (the peak). */
  private async unfoldAwakening(r: RevelationRun): Promise<void> {
    const reduced = r.reduced;
    // the music: harp arpeggios begin, rising toward the bloom (~6.7 s)
    this.fin?.gather(6.7);
    // Settle: a few leaves drift down
    audio.duck('ambience', 0.55, 4);
    this.dropLeaves();
    audio.play('sfx', leafSettle(-0.2, 0.008));
    // Remember: the pool reflects a few stars; the veins glow faint cyan
    r.at(1200, () => {
      this.poolStars.forEach((st, i) =>
        r.at(i * 260, () => {
          this.tweens.add({ targets: st, alpha: 0.85, duration: reduced ? 500 : 900 });
          audio.play('sfx', poolGlint((st.x - this.player.x) / 600, 0.004, i));
        }),
      );
      this.tw(this.vein, { v: 0.55 }, 2600);
    });
    // the quiet surprise: for a moment the reflected stars trace the way you came
    r.at(2600, () => void this.poolEcho(r));
    if (!(await r.wait(4000))) return;

    // Recognize: a warm point within the traveller; small lights gather to it
    this.tw(this.inner, { intensity: 0.8 }, reduced ? 700 : 2600, 'Sine.easeOut');
    this.tw(this.share, { v: 0.6 }, 2600);
    let bloomAt = 1400;
    if (!reduced) {
      const ms = this.awake.converge(this.rig.view());
      bloomAt = Math.max(2400, Math.min(3000, ms - 250));
    }
    // the music draws its breath in with the converging lights
    this.fin?.converge(bloomAt / 1000);
    if (!(await r.wait(bloomAt))) return;

    // the light of awakening: the warm point blooms (the peak: the tune in full, closing on a held G4)
    this.awake.bloom(reduced);
    this.tw(this.inner, { intensity: 1.25 }, 1200, 'Sine.easeOut');
    this.tw(this.share, { v: 1 }, 1600);
    this.tw(this.vein, { v: 1 }, 1400);
    // home: the full chord, the choir, the low bells; the tune slowly over it (r.peak)
    this.fin?.bloom();
    r.peak({ level: 'full', variant: 'finale' });
    if (!(await r.wait(reduced ? 1200 : 1400))) return;
    // nothing left to skip: the words arrive alone
    services.overlay.hideSkip();
    // the glow begins to settle (through Wonder) into a lasting gentle light
    this.awake.to(SETTLED, reduced ? 1200 : 3200);
    this.tw(this.share, { v: 0.55 }, 3200);
    this.tw(this.vein, { v: 0.6 }, 3200);
    this.tw(this.inner, { intensity: 1 }, 3200);
  }

  /** Release: after a beat, the invitation (the traveller stays seated; the choice waits). */
  private releaseAwakening(r: RevelationRun): void {
    const token = ++this.token;
    this.lockInput(true);
    this.player.sitting = true;
    save.setFinaleSeen();
    if (this.echo) this.echo.level = 0;
    // the invitation follows gently, ~3 s after the line is fully in (control returns 0.6 s after it is
    // in); the line stays above it until a choice is made
    this.time.delayedCall(r.alive ? 2400 : 600, () => token === this.token && this.sys.isActive() && this.invite());
  }

  /** The pool's stars glide into the journey constellation (mirrored, small), then relax. */
  private async poolEcho(r: RevelationRun): Promise<void> {
    const P = this.P;
    const about = { x: 556, y: 249 };
    this.echo = new Constellation(this, this.Q, {
      points: transform(JOURNEY_STARS, about, { x: P.pool.x + 6, y: P.pool.y + 2 }, 0.36, -0.14),
      depth: 41.2,
      starScale: 0.55,
      lineWidth: 0.9,
      lineAlpha: 0.5,
      starTint: 0xf2f6ff,
    });
    this.tw(this.pool, { v: 1 }, 900);
    await this.echo.play({ segDur: 0.08, reduced: this.reduced });
    if (!(await r.wait(1600))) return;
    const e = this.echo;
    this.tweens.add({ targets: e, level: 0, duration: this.reduced ? 700 : 2200, ease: 'Sine.easeInOut' });
    this.tw(this.pool, { v: 0 }, 2200);
  }

  /** The settled key image of the ending (also the after-state's look). */
  private settled(after: boolean): void {
    for (const t of [this.vein, this.share, this.pool, this.inner]) this.tweens.killTweensOf(t);
    this.vein.v = after ? 0.45 : 0.6;
    this.share.v = after ? 0.35 : 0.55;
    this.pool.v = 0;
    this.inner.intensity = after ? 0.75 : 1;
    this.awake.set(after ? AFTER : SETTLED);
    if (this.echo) this.echo.level = 0;
    for (const s of this.poolStars) {
      this.tweens.killTweensOf(s);
      s.setAlpha(0.85);
    }
    for (const l of this.leaves) if (!l.landed) l.img.setAlpha(0);
    this.tweens.killTweensOf(this.seatGlow);
    this.seatGlow.setAlpha(0);
    this.player.sitting = true;
  }

  /** Invitation: Begin meditation / Stay in the clearing. */
  private invite(): void {
    services.overlay.hint(null);
    services.overlay.choice(LINES.invitation, [
      { label: LINES.beginMeditation, icon: 'lotus', onClick: () => void this.beginMeditation() },
      { label: LINES.stayInClearing, icon: 'leaf', onClick: () => this.stay() },
    ]);
  }

  private async beginMeditation(): Promise<void> {
    this.chosen = true;
    services.overlay.finalLineHide();
    const r = await openMeditation();
    if (r === 'opened') return;
    if (r === 'placeholder') {
      // back from the (placeholder) meditation: the same peaceful clearing, no replay
      gameState.warm = true;
      this.scene.start('Clearing', { warm: true });
      return;
    }
    audio.setSoundscape(this.soundscape);
    services.overlay.choice(LINES.meditationFailed, [
      { label: LINES.tryAgain, icon: 'retry', onClick: () => void this.beginMeditation() },
      { label: LINES.stayInClearing, icon: 'leaf', onClick: () => this.stay() },
    ]);
  }

  /** Stay in the clearing: movement returns; sitting is optional; the invitation waits near the tree. */
  private stay(): void {
    this.chosen = true;
    services.overlay.finalLineHide();
    save.setAfter(true);
    gameState.warm = true;
    this.after = true;
    audio.setSoundscape('clearing-warm');
    audio.duck('ambience', 1, 3);
    this.lockInput(false);
    this.crig.targetFocus = 0;
    this.crig.targetZ = BASE_ZOOM;
    this.crig.targetOffsetX = 0;
    this.vistaAllowed = true;
    this.tw(this.vein, { v: 0.45 }, 3000);
    this.tw(this.share, { v: 0.35 }, 3000);
    this.tw(this.inner, { intensity: 0.75 }, 3000);
    // the lasting soft glow stays (and follows the traveller)
    this.awake.to(AFTER, 3000);
    this.addAfterZones();
  }

  /** Restore (reload after the reveal began, return from meditation): no replay. */
  private restoreAfter(): void {
    const P = this.P;
    this.player.x = P.seat.x;
    this.player.y = P.seat.y;
    this.player.facing = 1;
    this.player.sitting = true;
    this.settled(true);
    this.inner.setPosition(P.seat.x + 3, P.seat.y - 15);
    if (save.data.after || this.after) {
      this.after = true;
      gameState.warm = true;
      this.addAfterZones();
    } else {
      // the reveal began but was never answered: the invitation is offered again on entry (onEnter)
      this.frameEnding();
    }
  }

  /** After the ending: Sit at the stone (optional) and Begin meditation near the tree. */
  private addAfterZones(): void {
    const P = this.P;
    if (!this.zones.length) {
      this.zones.push(
        this.interact.add({
          id: 'clearing-meditate',
          x: P.tree.x - 30,
          y: P.seat.y + 14,
          r: 100,
          label: LINES.beginMeditation,
          promptY: P.seat.y - 70,
          enabled: true,
          onInteract: () => this.invite(),
        }),
        this.interact.add({
          id: 'clearing-sit',
          x: P.seat.x,
          y: P.seat.y + 8,
          r: 60,
          label: LINES.verbs.sit,
          enabled: true,
          onInteract: () => this.sitAgain(),
        }),
      );
    }
    this.registerA11y([
      { label: LINES.beginMeditation, run: () => this.invite() },
      { label: LINES.verbs.sit, run: () => this.sitAgain() },
    ]);
  }

  private async sitAgain(): Promise<void> {
    const P = this.P;
    if (Math.hypot(this.player.x - P.seat.x, (this.player.y - P.seat.y) * 2) > 12) await this.autoWalkTo(P.seat.x, P.seat.y);
    this.player.facing = 1;
    this.player.sitting = true;
  }

  private lockInput(lock: boolean): void {
    this.inputState.enabled = !lock;
    services.touch.enabled = !lock;
    if (lock) {
      services.touch.reset();
      services.overlay.prompt(null);
    }
  }

  // ---------------------------------------------------------------- leaves
  private dropLeaves(): void {
    const P = this.P;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const x = P.seat.x - 260 + Math.random() * 560;
      const groundY = 560 + Math.random() * 70;
      const img = this.add
        .image(x, this.reduced ? groundY : 180 + Math.random() * 140, 'common:petal')
        .setTint(i % 3 === 0 ? 0xd8b866 : 0x8fa458)
        .setScale((0.5 + Math.random() * 0.3) / this.Q)
        .setDepth(groundY < P.seat.y ? 45 : 52)
        .setAlpha(this.reduced ? 0 : 0.95);
      const leaf: Leaf = { img, x, y: img.y, vy: 30 + Math.random() * 20, sway: 18 + Math.random() * 20, ph: Math.random() * 6, groundY, landed: this.reduced, life: 14 };
      if (this.reduced) this.tweens.add({ targets: img, alpha: 0.9, duration: 700 });
      this.leaves.push(leaf);
    }
  }

  private updateLeaves(dt: number): void {
    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const l = this.leaves[i];
      if (!l.landed) {
        l.ph += dt * 1.6;
        l.y += l.vy * dt;
        const x = l.x + Math.sin(l.ph) * l.sway;
        l.img.setPosition(x, l.y).setRotation(Math.sin(l.ph * 0.8) * 0.9);
        if (l.y >= l.groundY) {
          l.landed = true;
          l.img.setRotation(0.3).setScale(l.img.scaleX, l.img.scaleY * 0.55);
        }
      } else {
        l.life -= dt;
        if (l.life < 4) l.img.setAlpha(Math.max(0, (l.img.alpha * l.life) / 4));
        if (l.life <= 0) {
          l.img.destroy();
          this.leaves.splice(i, 1);
        }
      }
    }
  }

  // ---------------------------------------------------------------- loop
  protected sceneUpdate(dt: number): void {
    const P = this.P;
    const reduced = this.reduced;
    const t = this.sceneTime;
    const D = this.rig.D;
    // the breath the tree, the sky and the traveller share
    const breath = reduced ? 0.5 : 0.5 + 0.5 * Math.sin((t / 5.2) * Math.PI * 2);
    const share = this.share.v;

    // the light within follows the traveller; the awakening's glow is centred on it
    this.inner.setPosition(this.player.x + 3 * CHAR_SCALE * this.player.facing, this.player.y - (this.player.sitting ? 15 : 22) * CHAR_SCALE);
    const A = this.awake.L;
    this.player.setGlow(Math.min(0.5, 0.22 * this.inner.intensity * (0.85 + 0.15 * breath) + 0.12 * A.halo));
    this.awake.update(dt, { x: this.inner.x, y: this.inner.y }, this.rig.view(), reduced, breath);
    if (this.cosmicSky) this.cosmicSky.boost = A.stars * (A.flash > 0.01 ? 1 : 0.6);

    // veins: faint cyan, warming toward ivory as the light is shared, flaring gold in the awakening
    if (this.veins) {
      const v = this.vein.v * (0.8 + 0.2 * breath * Math.min(1, share * 2));
      this.veins.setAlpha(Math.min(1, v));
      const lerp = (a: number, b: number, k: number) => Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(a), Phaser.Display.Color.ValueToColor(b), 1000, Math.round(k * 1000));
      const c = lerp(0x7fe6ff, 0xd8f2e8, share * 0.45);
      const g = lerp(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 0xffc865, A.gold);
      this.veins.setTint(Phaser.Display.Color.GetColor(g.r, g.g, g.b));
    }
    this.warmWash.setAlpha(0.1 * share * (0.85 + 0.15 * breath));
    this.pin(this.warmWash, this.rig.view());
    this.skyStars.forEach((s, i) => {
      const p = SKY_STARS[i];
      const tw = reduced ? 1 : 0.8 + 0.2 * Math.sin(t * (0.9 + i * 0.13 * (1 + A.stars)) + i);
      const lit = Math.max(share, A.stars);
      s.setPosition(D + p.x, p.y)
        .setScale((0.7 * (1 + 0.5 * A.stars)) / this.Q)
        .setAlpha(Math.min(1, (0.85 * lit + 0.3 * A.stars) * (0.7 + 0.3 * breath) * tw));
    });
    // the pool's stars: they shimmer, step aside while the echo shows, and brighten in the awakening
    this.poolStars.forEach((s, i) => {
      const sh = reduced ? 0 : Math.sin(t * 1.3 + i * 1.7) * 1.5;
      const [u, v] = POOL_STARS[i];
      s.setPosition(P.pool.x + u * P.pool.rx + sh, P.pool.y + v * P.pool.ry).setScale((0.55 * (1 + 0.7 * A.stars)) / this.Q, (0.42 * (1 + 0.7 * A.stars)) / this.Q);
      if (!this.tweens.isTweening(s)) s.setAlpha(s.alpha > 0 ? Math.max(0.05, Math.min(1, 0.85 + 0.15 * A.stars) * (1 - 0.8 * this.pool.v)) : 0);
    });
    this.echo?.update(dt);
    this.updateLeaves(dt);

    // a soft light on the stone while the ending waits (sit here)
    if (!this.found.resolved) {
      const near = Math.abs(this.player.x - P.seat.x) < 500;
      const target = near ? 0.24 + (reduced ? 0 : 0.08 * Math.sin(t * 1.2)) : 0.08;
      if (this.stillness.stillFor < 0.2) this.seatGlow.setAlpha(this.seatGlow.alpha + (target - this.seatGlow.alpha) * Math.min(1, dt * 2));
    }

    // after the ending: Sit only when standing
    const sit = this.zones[1];
    if (sit) sit.enabled = !this.player.sitting;
  }

  protected override debugText(): string {
    const A = this.awake?.L;
    const a = A ? ` halo ${A.halo.toFixed(2)} rays ${A.rays.toFixed(2)} flash ${A.flash.toFixed(2)}` : '';
    return `${super.debugText()}\nending ${this.found?.state} ${this.revelation.phase} after ${this.after} vein ${this.vein.v.toFixed(2)} share ${this.share.v.toFixed(2)}${a}`;
  }
}
