/**
 * The Silent Sky (GDD §6; v2.1 cosmic day; v2.2 docs/CHANGES-v2.2.md point 4: the cliff).
 *
 * v1 had a cliff: the traveller arrives a few steps from it, on a short high grassy plateau with
 * white flowers that simply ends at a broken rocky lip above a sea of luminous cloud. Past the lip
 * there is only air and the deepest sky of the journey (the Milky Way kept to the upper left, so
 * the sky past the cliff is dark and clear). Nothing built (rule 4). 1500 px:
 *   spawn 560 → the older traveller 800 (sitting at the back of the trail, gazing up, visible on
 *   arrival; he speaks once the traveller is within 150 px, after the title card: "I have walked
 *   every road there is." / "This is where they all end.") → the edge ~925 (~2.5 s).
 *
 * At the edge the path ends: walking on stops the traveller a step before the lip, a pebble falls
 * away and they step back a little. Once the older traveller's last line ("This is where they all
 * end.") has been up ~2.2 s (or he has finished) and they have stood ~1.2 s at the edge (or Look up,
 * or Show the way), the traveller looks up:
 *
 * The Revelation 'sky-constellation' (core/Revelation.ts):
 *   Hush    2 s     the camera eases up toward the sky past the cliff (none with reduced motion);
 *                   the traveller leans back a little, looking up
 *   Unfold  ~7.9 s  past where the cliff ends, a little way out into the sky, stars appear one by
 *                   one and the journey constellation draws itself (a forest form, the lake's
 *                   curve, a peak, the valley's loop), rising toward the upper right and ending in
 *                   the warm ivory star; the peak (the tune) as the warm star opens
 *   Wonder  2.5 s
 *   Words           "You have looked everywhere." · "Now it's time to look within." (centred: the
 *                   constellation holds the upper right)
 *   Release         no walking: 2.6 s later (the words begin to fade) the scene slowly fades (a long,
 *                   gentle veil, 3.6 s) into the clearing.
 * Restore (reload after it began): the constellation and the warm star are there; after a moment
 * the same slow fade carries on into the clearing.
 * Reduced motion: no camera move or lean; the constellation fades in shape by shape; same pacing.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { pebbleFall } from '../audio/synths/mountain';
import { skyDrone, skyPad, starGlint } from '../audio/synths/sky';
import { Discovery } from '../core/Discovery';
import { SCENE_FOR_WORLD, type WorldKey } from '../core/GameState';
import type { Npc } from '../core/WorldScene';
import type { RevelationRun } from '../core/Revelation';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene, type WorldSceneData } from '../core/WorldScene';
import { CHAPTERS } from '../data/chapters';
import { LINES } from '../data/lines';
import { SKY_TEXT } from '../data/text/sky';
import type { Pt } from '../data/worlds';
import { Constellation, ensureStarTextures, JOURNEY_STARS, WARM_INDEX } from './sky/constellation';

interface CliffPoints {
  /** the plateau's lip, from its back (far) end to its front (near) end, world px */
  lip: { xb: number; yb: number; xf: number; yf: number };
  /** the walk stops this far before the lip */
  edgePad: number;
  /** the older traveller, sitting a little way back from the edge */
  npc: Pt;
  horizonY: number;
}

/** Mirrors tools/art/sky.py (used when layout.json is missing, e.g. ?art=0). */
const CLIFF_DEFAULTS: CliffPoints = {
  lip: { xb: 984, yb: 520, xf: 896, yf: 720 },
  edgePad: 24,
  npc: { x: 800, y: 566 },
  horizonY: 452,
};

/**
 * Where the journey constellation sits (sky-layer px, the fixed sky layer): JOURNEY_STARS scaled,
 * turned to rise from just past the lip toward the upper right, ending in the warm star.
 */
const PLACE = { cx: 960, cy: 168, scale: 0.52, angle: -0.38 };
/** The constellation reads clearly against the deep sky: fine cyan-white lines, bright stars. */
const LINE_COLOR = 0xd2f2ff;
const STAR_TINT = 0xeefcff;
/** the camera during the revelation (the Revelation's frame) and the tilt up toward the sky */
const LOOK_ZOOM = 1.12;
/** the long, gentle veil into the clearing (ms) */
const SLOW_VEIL = 3600;

function placeStars(): Pt[] {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of JOURNEY_STARS) {
    x0 = Math.min(x0, p.x);
    x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y);
    y1 = Math.max(y1, p.y);
  }
  const ax = (x0 + x1) / 2;
  const ay = (y0 + y1) / 2;
  const c = Math.cos(PLACE.angle);
  const s = Math.sin(PLACE.angle);
  return JOURNEY_STARS.map((p) => {
    const dx = (p.x - ax) * PLACE.scale;
    const dy = (p.y - ay) * PLACE.scale;
    return { x: PLACE.cx + dx * c - dy * s, y: PLACE.cy + dx * s + dy * c };
  });
}

export class SkyScene extends WorldScene {
  readonly world = 'sky' as const;
  readonly soundscape = 'sky' as const;

  private P!: CliffPoints;
  private found!: Discovery;
  private npc: Npc | null = null;
  private stars: Pt[] = [];
  private full!: Constellation;
  private warmStar!: WarmLight;
  private drone: Bed | null = null;
  private padOn = false;
  private lureT = 0;
  /** 0..1 the camera tilting up toward the sky (and the traveller leaning back to look) */
  private tilt = { v: 0 };
  /** the traveller was standing when they looked up: they stay standing (the base would seat them) */
  private standing = false;
  // the edge
  private edgeT = 0;
  private edgeCool = 0;
  private edgeTouched = false;
  private stepBack = 0;
  private edgeSaid = false;

  constructor() {
    super('Sky');
  }

  override init(data: WorldSceneData): void {
    super.init(data);
    this.npc = null;
    this.stars = [];
    this.drone = null;
    this.padOn = false;
    this.lureT = 0;
    this.tilt = { v: 0 };
    this.standing = false;
    this.edgeT = 0;
    this.edgeCool = 0;
    this.edgeTouched = false;
    this.stepBack = 0;
    this.edgeSaid = false;
  }

  private get reduced(): boolean {
    return settings.data.reducedMotion;
  }

  // ---------------------------------------------------------------- the cliff
  /** The lip's x at band depth y. */
  private lipX(y: number): number {
    const L = this.P.lip;
    return L.xb + ((L.xf - L.xb) * (y - L.yb)) / (L.yf - L.yb);
  }

  /** Where the walk stops at band depth y. */
  private edgeX(y: number): number {
    return this.lipX(y) - this.P.edgePad;
  }

  private get edgeMidX(): number {
    return this.edgeX(this.bandMid(0));
  }

  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    const c = super.constrain(x, y, px, py);
    const e = this.edgeX(c.y);
    if (c.x > e) c.x = Math.max(Math.min(px, e), Math.min(c.x, e));
    return c;
  }

  /** The traveller's own movement: the step back from the edge; reaching past it. */
  private moveConstrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    const dt = Math.min(0.05, this.game.loop.delta / 1000);
    let wantX = x;
    if (this.stepBack > 0) {
      // a small step back from the edge (whatever the input): toward a point ~12 px back, never further
      const back = this.edgeX(y) - 12;
      wantX = px > back ? Math.max(back, px - 36 * dt) : px;
    } else if (wantX > this.edgeX(y) + 0.5) this.reachEdge(y);
    return this.constrain(wantX, y, px, py);
  }

  /** Walking on at the edge: a pebble falls away down the cliff and the traveller steps back a little. */
  private reachEdge(y: number): void {
    if (this.edgeCool > 0 || this.found?.resolved || this.revelation.active) return;
    this.edgeCool = 2.6;
    this.edgeTouched = true;
    this.stepBack = 0.42;
    const reduced = this.reduced;
    const x0 = this.lipX(y) + 4;
    const y0 = y + 2;
    const pebble = this.add.graphics().setDepth(45.8).setPosition(x0, y0);
    pebble.fillStyle(0x8a80c4, 1);
    pebble.fillEllipse(0, 0, 6, 4.2);
    pebble.fillStyle(0xecc6d0, 1);
    pebble.fillEllipse(0.8, -0.6, 3.6, 2.2);
    const fall = { t: 0 };
    this.tweens.add({
      targets: fall,
      t: 1,
      duration: reduced ? 900 : 1300,
      ease: 'Quad.easeIn',
      onUpdate: () => {
        const t = fall.t;
        pebble.setPosition(x0 + 8 + 30 * t, y0 + 170 * t * t + 6 * t);
        pebble.setRotation(t * 7);
        pebble.setAlpha(1 - Phaser.Math.Clamp((t - 0.45) / 0.55, 0, 1));
      },
      onComplete: () => pebble.destroy(),
    });
    audio.play('sfx', pebbleFall(Phaser.Math.Clamp((x0 - this.player.x) / 400, 0, 0.6)));
    if (!this.edgeSaid) {
      this.edgeSaid = true;
      services.overlay.announce(SKY_TEXT.srEdge);
    }
  }

  // ---------------------------------------------------------------- setup
  protected setup(): void {
    const raw = (this.layout.points ?? {}) as Partial<CliffPoints>;
    this.P = { ...CLIFF_DEFAULTS, ...raw } as CliffPoints;
    const P = this.P;
    ensureStarTextures(this, this.Q);
    this.player.constrain = (x, y, px, py) => this.moveConstrain(x, y, px, py);
    this.exitOpen = false;

    // cosmic day: the default airglow and light violet vignette (core/WorldScene)
    this.particles.wind = 6;
    // the last of the valley's mist (luminous), thinning around the arrival point
    for (const m of this.particles.mist(this.layout.spawn.x - 60, 572, 4, 360, 1.2, 0.2, 56)) {
      m.img.setTint(0xf4e8f4);
      m.converges = false;
      m.life = 14;
    }

    // the older traveller, sitting a little way back from the edge, gazing up (v2.2 §C); he faces the way
    // the traveller comes and never turns (a flipped sprite reads as a flip, owner 3 October 2026)
    // (visible on arrival; he speaks once the traveller has walked a few steps toward him, never under the title card)
    this.npc = this.addNpc(P.npc.x, P.npc.y, SKY_TEXT.npc, { pose: 'sit', near: 150, after: 4 });

    // the journey constellation past the cliff (sky-layer coords; the warm star is a WarmLight)
    this.stars = placeStars();
    this.full = new Constellation(this, this.Q, {
      points: this.stars,
      depth: 3,
      skip: [WARM_INDEX],
      starScale: 1.12,
      lineWidth: 1.2,
      lineColor: LINE_COLOR,
      lineAlpha: 0.66,
      starTint: STAR_TINT,
    });
    const w = this.stars[WARM_INDEX];
    this.warmStar = this.warmLight(w.x, w.y, { size: 70, depth: 3.5, intensity: 0, pulse: 0.18 });

    const ex = this.edgeMidX;
    this.found = new Discovery(this, {
      id: 'sky-constellation',
      zone: { x0: ex - 70, x1: ex + 10 },
      verb: LINES.verbs.lookUp,
      verbAt: { x: ex - 20, y: this.bandMid(ex), r: 120 },
      name: SKY_TEXT.edgeName,
      hint: SKY_TEXT.hint,
      nearPad: 300,
      assistAt: { x: ex - 12, y: this.bandMid(ex) },
      onProgress: (t) => this.full.lure(0, 0.3 + 0.6 * t),
      onStart: () => this.lookUp(),
      restore: () => this.showSettled(),
    });

    // accessible route: Talk · Move to the edge · Look up · Continue to the clearing
    const next = this.next;
    this.registerA11y([
      ...this.defaultA11y().filter((a) => a.label === LINES.talkTo(LINES.olderTraveller)),
      ...this.found.a11yActions(),
      ...(next
        ? [
            {
              label: LINES.continueTo(CHAPTERS[next].to),
              when: () => this.found.done && !this.transitioning,
              run: () => this.goTo(next),
            },
          ]
        : []),
    ]);
  }

  protected override onEnter(): void {
    services.overlay.setHudVisible(true);
    // restored after the constellation: a moment under the sky, then on into the clearing
    if (this.found.done) {
      this.time.delayedCall(2000, () => services.overlay.describe(SKY_TEXT.srRestored));
      this.time.delayedCall(4200, () => this.next && this.goTo(this.next));
    }
  }

  protected material(): Material {
    return 'grass';
  }

  // ---------------------------------------------------------------- the revelation
  /** Discovery onStart: Hush → Unfold (the constellation past the cliff) → peak → Wonder → Words → the slow fade. */
  private lookUp(): Promise<unknown> {
    services.overlay.hint(null);
    this.stepBack = 0;
    this.player.facing = 1;
    this.standing = !this.player.sitting && !this.reduced;
    const w = this.stars[WARM_INDEX];
    return this.revelation.run({
      id: 'sky-constellation',
      hush: 2,
      // the camera eases right, over the cliff, toward the open sky (and up: the tilt below)
      frame: { x: this.P.lip.xb + 180, zoom: LOOK_ZOOM },
      sr: SKY_TEXT.srReveal,
      tune: { x: this.rig.D + w.x },
      unfold: (r) => this.unfoldSky(r),
      wonder: 2.5,
      words: SKY_TEXT.words,
      wordsAt: 'centre',
      release: (r) => this.releaseSky(r),
    });
  }

  /** Unfold (~7.9 s): stars appear one by one past the cliff and draw the way you came; the warm star opens. */
  private async unfoldSky(r: RevelationRun): Promise<void> {
    const reduced = r.reduced;
    // the hush has already eased the camera up toward the sky (see hushTilt); the drone breathes in
    this.drone = audio.addBed('music', skyDrone);
    this.drone?.setLevel?.(0.02);
    this.full.lure(0, 1);
    if (!(await r.wait(500))) return;
    let n = 0;
    const onStar = (i: number) => {
      if (i === WARM_INDEX) return;
      const p = this.stars[i];
      audio.play('sfx', starGlint((this.rig.D + p.x - this.player.x) / 700, 0.006, n++));
    };
    await this.full.play({ segDur: 0.3, reduced, onStar });
    if (!r.alive) return;
    // the warm star, where the lines end
    const w = this.stars[WARM_INDEX];
    this.tweens.add({ targets: this.warmStar, intensity: 1, duration: reduced ? 900 : 1800, ease: 'Sine.easeOut' });
    if (!reduced) this.lightRing(this.rig.D + w.x, w.y, 1.6, 2800, 3.6, 0xfff1cf);
    if (!(await r.wait(1100))) return;
    // the peak: the whole shape glows a little brighter, the tune
    this.tweens.add({ targets: this.full, level: 1.25, duration: 1400, yoyo: true, hold: 800, ease: 'Sine.easeInOut' });
    r.peak({ x: this.rig.D + w.x });
    await r.wait(500);
  }

  /** Release: no walking. Once the last words have held a moment, the sky slowly fades (a long, gentle veil) into the clearing. */
  private releaseSky(r: RevelationRun): void {
    r.say(SKY_TEXT.srRelease);
    // nothing to walk to: the traveller stays at the edge
    this.inputState.enabled = false;
    services.touch.enabled = false;
    // hold the frame on the sky while it fades (the Revelation hands the camera back here)
    this.rig.targetOffsetX = this.rig.offsetX;
    this.drone?.setLevel?.(0);
    this.tweens.add({ targets: this.full, level: 0.85, duration: 2000 });
    // the words hold ~3.5 s after control returns, then fade: the veil rises as they begin to go
    this.time.delayedCall(2600, () => this.next && this.goTo(this.next));
  }

  /** Restore: the constellation and the warm star are already in the sky; the traveller is at the edge. */
  private showSettled(): void {
    const pl = this.player;
    this.full.showAll(0.85);
    this.warmStar.intensity = 1;
    pl.x = this.edgeMidX - 30;
    pl.y = this.bandMid(pl.x);
    pl.facing = 1;
    if (this.npc) this.npc.told = true;
  }

  /** The long, gentle veil into the next world (v2.2: no walking after the words). */
  override goTo(next: WorldKey, data: WorldSceneData = {}): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.inputState.enabled = false;
    services.touch.enabled = false;
    services.touch.reset();
    services.overlay.prompt(null);
    services.overlay.hint(null);
    services.overlay.showWay(null);
    services.overlay.clueClear();
    audio.setSoundscape('silence');
    void services.overlay.veilIn(SLOW_VEIL).then(() => {
      this.scene.start(SCENE_FOR_WORLD[next], data);
    });
  }

  // ---------------------------------------------------------------- loop
  protected sceneUpdate(dt: number): void {
    const D = this.rig.D;
    const pl = this.player;
    const reduced = this.reduced;

    if (!this.padOn && audio.ready && this.entered) this.padOn = !!audio.addBed('music', skyPad);

    // sky objects live in the fixed sky layer: follow the design window
    this.full.setOffset(D, 0);
    this.full.update(dt);
    const w = this.stars[WARM_INDEX];
    this.warmStar.setPosition(D + w.x, w.y);

    // a faint first star past the cliff while nothing has happened yet
    if (!this.found.resolved && !this.full.playing) {
      this.lureT += dt;
      const near = Math.abs(pl.x - this.edgeMidX) < 360;
      this.full.lure(0, near ? 0.26 + (reduced ? 0 : 0.1 * Math.sin(this.lureT * 1.6)) : 0.12);
    }

    // the edge: the first arrival tips a pebble over; once the older traveller has finished and the
    // traveller has stood there ~1.2 s, they look up
    this.edgeCool = Math.max(0, this.edgeCool - dt);
    this.stepBack = Math.max(0, this.stepBack - dt);
    if (this.stepBack > 0) {
      pl.facing = 1;
      pl.body.setFlipX(false);
      pl.glow.setFlipX(false);
    }
    if (!this.found.resolved && !this.revelation.active && !this.transitioning) {
      const e = this.edgeX(pl.y);
      const atEdge = pl.x >= e - 32;
      if (atEdge && !this.edgeTouched && pl.x >= e - 3) this.reachEdge(pl.y);
      // the older traveller has had his say: his last line has been up a while (the hush fades it as
      // the traveller looks up), or he has finished, or the traveller is out of his range
      const n = this.npc;
      const lastShown = !!n && n.next >= n.lines.length && n.speaking > 0 && n.opts.lineSeconds - n.speaking >= 2.2;
      const npcDone = !n || lastShown || ((n.told || !n.inSequence) && this.npcQuietFor > 0.8);
      if (atEdge && (pl.speed < 25 || this.stepBack > 0) && npcDone) {
        this.edgeT += dt;
        if (this.edgeT >= 1.2) this.found.start('still');
      } else this.edgeT = 0;
    }

    // the look up: during the revelation the camera tilts up toward the sky and the traveller leans back
    const want = this.revelation.active && this.revelation.phase !== 'release' && !reduced ? 1 : this.transitioning && this.found.resolved && !reduced ? 1 : 0;
    this.tilt.v += (want - this.tilt.v) * Math.min(1, dt * (want > this.tilt.v ? 0.75 : 1.2));
    const tk = Phaser.Math.Easing.Sine.InOut(this.tilt.v);
    if (tk > 0.001) {
      const rig = this.rig;
      const top = 360 / rig.z;
      rig.cy = Phaser.Math.Linear(rig.cy, top, tk);
      this.cameras.main.centerOn(rig.cx, rig.cy);
      // the light overlays follow the tilted view (the base pinned them to the untilted one)
      const view = rig.view();
      this.pin(this.wash, view);
      this.pin(this.vignette, view);
      // standing, the traveller leans back a little to look up (a seated traveller simply gazes)
      if (this.standing && pl.speed < 6) {
        pl.sitting = false;
        pl.body.rotation -= 0.07 * tk;
      }
    }
  }

  protected override debugText(): string {
    return `${super.debugText()}\nconstellation ${this.found?.state}  edge ${this.edgeT.toFixed(2)} (x ≥ ${this.edgeMidX.toFixed(0)})  tilt ${this.tilt.v.toFixed(2)}  npc ${this.npc?.told ? 'told' : this.npc?.next}`;
  }
}
