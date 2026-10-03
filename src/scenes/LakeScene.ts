/**
 * Lake of Reflections (GDD §3; v2.1 cosmic day, docs/CHANGES-v2.1.md) — the first
 * unmistakable cosmic moment.
 *
 * A lit, saturated lake shore under the shared deep-blue sky (rose-lilac horizon band, a low
 * sun on the right, the Milky Way above). The water holds a deeper, brighter starfield than
 * the sky and, out on the water, the warm ivory light of the missing star (WarmLight) with no
 * star above it. The trail reaches a shore with a plain weathered standing rock (the
 * observation spot); broad stepping stones lie just under the surface. Nothing man-made.
 *
 *   Water:     the reflection render texture holds the flipped sky / far / mid / near layers,
 *              the sun glitter, the lake's own starfield (lake/lakeTextures.ts), the reflected
 *              star line that follows the stones, stone reflections and the traveller's own
 *              reflection, all under the lake's ripple shader (lake/LakeWaterPipeline.ts).
 *   Mechanic:  moving near the shore stirs the water (`disturb`); ripples obscure the star
 *              line and the submerged stones. Stopping calms it visibly within a second.
 *              Discovery 'lake-settle': 3 s still in the shoreline zone, or Sit, or Show the
 *              way → the ripples settle over ~3 s, the star line sharpens star by star, the
 *              stones clear and rise to the surface. From then on movement never hides them
 *              (ripples are capped and stones / stars stay drawn).
 *   Crossing:  walk right, or tap the far bank / its glowing flowers, or the accessible "Cross
 *              the stepping stones": the feet follow the stone line automatically (small
 *              steps, no jumping, never stopping over open water).
 *   Optional:  Touch the water (after the discovery) sends a ring across the stars; the
 *              route stays readable.
 *   Surprise:  once the water is still, the warm light comes to the first stone and then
 *              moves one stone ahead of the traveller across the lake, slipping away under
 *              the far bank; and on the stones the traveller's reflection stands among
 *              stars that are not in the sky.
 *   Reduced motion: no animated ripples (frozen shader, no ring sprites); a short dissolve
 *              to the settled state.
 *
 * Walk (v2.1, 2200 px at 150 px/s): spawn 140 → standing rock 480 (shore zone 360–690)
 * → stones 800–1500 → landing 1690 → exit 2060; no beat more than ~5 s from the next.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import { droplet, lakePad, settleSwell, starGlint } from '../audio/synths/lake';
import { VISTA_ZOOM } from '../core/CameraRig';
import { Discovery } from '../core/Discovery';
import type { Zone } from '../core/Interactables';
import { SPRITE_OVERSAMPLE, TRAVELLER_HEIGHT } from '../core/Player';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene } from '../core/WorldScene';
import { LAKE_POINTS, type LakePoints, type Pt } from '../data/worlds';
import { LINES } from '../data/lines';
import { LAKE_TEXT } from '../data/text/lake';
import { LakeWaterPipeline, MAX_RINGS } from './lake/LakeWaterPipeline';
import { makeLakeTextures, STARS_SCROLL, STONE_H, STONE_TOP, STONE_W } from './lake/lakeTextures';

interface Stone {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  key: string;
  /** 0 submerged … 1 clear at the surface */
  clear: number;
}

interface PathStar {
  x: number;
  y: number;
  scale: number;
  tw: number;
  /** 0..1 revealed by the settling (permanent once 1) */
  clear: number;
  alpha: number;
}

interface Ring {
  x: number;
  y: number;
  t: number;
  dur: number;
  amp: number;
  speed: number;
}

/** y of the warm light before the water is still (out on the lake, in view from the shore). */
const LIGHT_Y = 556;
/** the low sun in the sky layer (tools/art/lake.py L_SUN: y, r); its x is layout `sunX` */
const SUN_Y = 410;
const SUN_R = 22;

export class LakeScene extends WorldScene {
  readonly world = 'lake' as const;
  readonly soundscape = 'lake' as const;

  private P!: LakePoints;
  private waterTop = 455;
  private axis = 455;
  private landing: Pt = { x: 1690, y: 598 };
  private farStep = 1590;
  private rt!: Phaser.GameObjects.RenderTexture;
  private stamp!: Phaser.GameObjects.Image;
  private water: LakeWaterPipeline | null = null;
  private stones: Stone[] = [];
  private pathStars: PathStar[] = [];
  private rings: Ring[] = [];
  private settle!: Discovery;
  private light!: WarmLight;
  private lightStreak!: Phaser.GameObjects.Image;
  private lightStart: Pt = { x: 1170, y: LIGHT_Y };
  private lightPos = { x: 1170, y: LIGHT_Y };
  private lightHome: Pt = { x: 875, y: 650 };
  private lightLeading = false;
  private lightGone = false;
  private clueGlow!: Phaser.GameObjects.Image;
  private markerGlow: Phaser.GameObjects.Image | null = null;
  private touchZone!: Zone;
  /** water agitation 0..1 (movement near the shore) */
  private disturb = 0.35;
  /** 0..1: the settling after the discovery (caps the ripples for good) */
  private settled = 0;
  /** 0..1 stillness progress in the shoreline zone before the reveal */
  private progress = 0;
  private revealStarted = false;
  private stonesUp = false;
  private feetTimer = 0;
  private ambientTimer = 0;
  private hopAir = false;
  /** PostFX uv.y grows upward (GL); our band maths is y-down */
  private uvFlip = true;
  /** 0..1 how much of the low sun shows above the land (the glitter fades with it) */
  private sunVis = 1;
  /** the tune has played for the first glimpse of the light in the water */
  private tunedGlimpse = false;

  constructor() {
    super('Lake');
  }

  override init(data: object): void {
    super.init(data);
    this.stones = [];
    this.pathStars = [];
    this.rings = [];
    this.disturb = 0.35;
    this.settled = 0;
    this.progress = 0;
    this.revealStarted = false;
    this.stonesUp = false;
    this.lightLeading = false;
    this.lightGone = false;
    this.tunedGlimpse = false;
    this.water = null;
    this.markerGlow = null;
    this.sunVis = 1;
  }

  protected setup(): void {
    this.P = { ...LAKE_POINTS, ...(this.layout.points as Partial<LakePoints>) };
    const P = this.P;
    const Q = this.Q;
    this.waterTop = P.waterTop;
    this.axis = P.reflectionAxisY ?? P.waterTop;
    const first = P.stones[0];
    const last = P.stones[P.stones.length - 1];
    this.farStep = last.x + 90;
    this.landing = P.landing ?? { x: last.x + 190, y: 598 };
    this.lightHome = { x: first.x + 75, y: first.y + 48 };
    // out on the lake, between the middle stones, before the water is still
    this.lightStart = { x: Math.round((first.x + last.x) / 2 + 20), y: LIGHT_Y };
    this.lightPos = { ...this.lightStart };
    this.vistaAllowed = true;
    this.exitOpen = false; // opens with the crossing (restore / reveal)

    // cosmic day: the shared airglow / vignette defaults (no darkening wash)
    this.particles.wind = 10;
    this.particles.setPetals(8);

    makeLakeTextures(this.textures, Q, this.waterTop, this.layout.width, SPRITE_OVERSAMPLE);

    // ---------------- reflection render texture over the water band of the design window
    const h = Math.max(8, 720 - this.waterTop);
    this.rt = this.add
      .renderTexture(0, this.waterTop, Math.ceil(1280 * Q), Math.ceil(h * Q))
      .setOrigin(0, 0)
      .setScale(1 / Q)
      .setDepth(36);
    this.stamp = this.make.image({ x: 0, y: 0, key: '__WHITE', add: false }).setOrigin(0, 0);
    const r = this.game.renderer;
    if (r instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
      if (!r.pipelines.postPipelineClasses.has('LakeWater')) r.pipelines.addPostPipeline('LakeWater', LakeWaterPipeline);
      this.rt.setPostPipeline(LakeWaterPipeline);
      const pp = this.rt.getPostPipeline(LakeWaterPipeline);
      this.water = (Array.isArray(pp) ? pp[0] : pp) as LakeWaterPipeline;
    }

    // ---------------- the reflected star line that follows the stones
    const line: Pt[] = [{ x: P.shore.x1 + 20, y: first.y + 30 }, ...P.stones.map((s) => ({ x: s.x, y: s.y })), { x: this.farStep - 20, y: last.y + 28 }];
    const seed = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    for (let i = 0; i < line.length; i++) {
      const a = line[i];
      const isStone = i > 0 && i < line.length - 1;
      this.pathStars.push({ x: a.x + (isStone ? 10 : 0), y: a.y + (isStone ? 42 : 8), scale: isStone ? 1.5 : 1.0, tw: seed(i) * 6, clear: 0, alpha: 0 });
      const b = line[i + 1];
      if (!b) break;
      this.pathStars.push({
        x: (a.x + b.x) / 2 + (seed(i + 40) - 0.5) * 30,
        y: (a.y + b.y) / 2 + 40 + (seed(i + 80) - 0.5) * 10,
        scale: 0.8 + seed(i + 9) * 0.3,
        tw: seed(i + 3) * 6,
        clear: 0,
        alpha: 0,
      });
    }
    this.pathStars.sort((p, q) => p.x - q.x);

    // ---------------- broad stepping stones, submerged until the water settles
    const ss = 1 / (Q * SPRITE_OVERSAMPLE);
    P.stones.forEach((p, i) => {
      const key = `lake:stone${i % 3}`;
      const img = this.add
        .image(p.x, p.y, key)
        .setOrigin(0.5, STONE_TOP / STONE_H)
        .setScale(ss * (i % 2 ? 0.94 : 1.02), ss)
        .setDepth(42 + i * 0.001);
      this.stones.push({ img, x: p.x, y: p.y, key, clear: 0 });
    });

    // ---------------- the missing star, in the water only
    this.light = this.warmLight(this.lightPos.x, this.lightPos.y, { size: 96, depth: 37.5, intensity: 0.9, pulse: 0.28 });
    this.lightStreak = this.add
      .image(this.lightPos.x, this.lightPos.y + 10, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xffe2ad)
      .setDepth(37.4)
      .setAlpha(0.3);

    // ---------------- clues: a faint cyan shimmer on the water where the star line begins
    // (by the standing rock), and the far bank's glowing flowers (the crossing marker)
    const st = P.standingStone ?? { x: P.shore.x0 + 120, y: 548 };
    this.clueGlow = this.add
      .image((P.shore.x1 + first.x) / 2 + 30, first.y + 44, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0x9eeeff)
      .setScale(120 / 64 / Q, 34 / 64 / Q)
      .setDepth(41)
      .setAlpha(0);
    const marker = P.farMarker ?? null;
    if (marker) {
      this.markerGlow = this.add
        .image(marker.x, marker.y - 14, 'common:orb')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xfff0c4)
        .setScale(90 / 64 / Q, 50 / 64 / Q)
        .setDepth(41)
        .setAlpha(0);
    }

    // ---------------- the discovery
    const verbX = st.x + 70;
    this.settle = new Discovery(this, {
      id: 'lake-settle',
      zone: { x0: P.shore.x0, x1: P.shore.x1 + 10 },
      verb: LINES.verbs.sit,
      verbAt: { x: verbX, y: this.bandMid(verbX), r: 150 },
      name: LAKE_TEXT.shoreName,
      hint: LAKE_TEXT.hint,
      // the hint timer starts at the shore, not at the trailhead (spawn 140, shore 360)
      nearPad: 40,
      onProgress: (t) => (this.progress = t),
      onStart: (how) => {
        if (how !== 'still') this.player.sitting = true;
        return this.settleReveal();
      },
      restore: () => this.restoreSettled(),
    });

    // optional after the discovery: Touch the water
    const tx = P.shore.x1 - 6;
    const ty = this.bandMid(tx) + 8;
    this.touchZone = this.interact.add({
      id: 'lake-touch',
      x: tx,
      y: ty,
      r: 64,
      label: LINES.verbs.touchWater,
      promptY: ty - 70,
      enabled: false,
      onInteract: () => this.touchWater(),
    });

    // accessible route: stone → Sit → (Touch the water) → Cross → Continue
    const cont = this.continueAction();
    this.registerA11y([
      ...this.settle.a11yActions(),
      {
        label: LINES.verbs.touchWater,
        when: () => this.settle.done,
        run: async () => {
          if (Math.abs(this.player.x - tx) > 50) await this.autoWalkTo(tx, ty);
          this.touchWater();
        },
      },
      {
        label: LAKE_TEXT.cross,
        when: () => this.stonesUp && this.player.x < this.landing.x - 20,
        run: () => this.autoWalkTo(this.landing.x, this.landing.y),
      },
      ...(cont ? [cont] : []),
    ]);
  }

  protected override onEnter(): void {
    audio.addBed('music', lakePad);
  }

  // ------------------------------------------------------------------ geometry
  /** Points the feet follow over the water (shore edge → stones → first far step → landing). */
  private linePts(): Pt[] {
    const P = this.P;
    return [{ x: P.shore.x1, y: P.stones[0].y }, ...P.stones, { x: this.farStep, y: 604 }, this.landing];
  }

  private stoneY(x: number): number {
    const L = this.linePts();
    if (x <= L[0].x) return L[0].y;
    for (let i = 0; i < L.length - 1; i++) {
      if (x <= L[i + 1].x) {
        const f = (x - L[i].x) / (L[i + 1].x - L[i].x);
        return L[i].y + (L[i + 1].y - L[i].y) * f;
      }
    }
    return L[L.length - 1].y;
  }

  protected override constrain(x: number, y: number, px: number, py: number): { x: number; y: number } {
    const c = super.constrain(x, y, px, py);
    const x1 = this.P.shore.x1;
    if (!this.stonesUp) {
      if (c.x > x1) c.x = Math.max(Math.min(px, x1), Math.min(c.x, x1));
      return c;
    }
    // over the water only the stone line is walkable; the band narrows toward it
    const start = this.P.stones[0].x - 90;
    const end = this.farStep;
    if (c.x > start - 80 && c.x < end + 60) {
      const sy = this.stoneY(c.x);
      const k = c.x < start ? (c.x - (start - 80)) / 80 : c.x > end ? 1 - (c.x - end) / 60 : 1;
      const half = Phaser.Math.Linear(45, 6, Phaser.Math.Clamp(k, 0, 1));
      c.y = Phaser.Math.Clamp(c.y, sy - half, sy + half);
    }
    return c;
  }

  protected material(x: number): Material {
    const P = this.P;
    if (x < P.shore.x0 - 200) return 'dirt';
    if (x <= P.shore.x1 + 20) return x > P.shore.x1 - 60 ? 'water' : 'sand';
    if (x < this.landing.x + 40) return 'stone';
    return 'grass';
  }

  // ------------------------------------------------------------------ the reveal
  private settleReveal(): Promise<void> {
    this.revealStarted = true;
    services.overlay.hint(null);
    const reduced = settings.data.reducedMotion;
    services.overlay.caption(LAKE_TEXT.capWaterStill);
    audio.play('sfx', settleSwell());
    this.time.delayedCall(350, () => this.motif('soft', this.P.stones[0].x, { trigger: 'the water settles; the light comes to meet you (reveal)', wait: 5 }));
    if (!reduced) this.rig.targetZ = VISTA_ZOOM;
    const pan = (x: number) => Phaser.Math.Clamp((x - this.player.x) / 800, -1, 1);
    let total: number;
    if (reduced) {
      // short dissolve to the settled state
      total = 900;
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 700,
        onUpdate: (tw) => {
          const v = tw.getValue() ?? 0;
          this.settled = v;
          this.pathStars.forEach((s) => (s.clear = Math.max(s.clear, v)));
          this.stones.forEach((s) => (s.clear = Math.max(s.clear, v)));
        },
      });
      this.lightPos = { ...this.lightHome };
    } else {
      // ripples settle over ~3 s; the star line sharpens from the shore outward; the stones clear
      this.tweens.add({ targets: this, settled: 1, duration: 3000, ease: 'Sine.easeOut' });
      this.pathStars.forEach((s, i) =>
        this.time.delayedCall(250 + i * 120, () => {
          this.tweens.add({ targets: s, clear: 1, duration: 700, ease: 'Sine.easeOut' });
          if (i % 2 === 0) audio.play('sfx', starGlint(i / 2, pan(s.x)));
        }),
      );
      const t0 = 1300;
      this.stones.forEach((st, i) =>
        this.time.delayedCall(t0 + i * 240, () => {
          this.tweens.add({ targets: st, clear: 1, duration: 950, ease: 'Sine.easeOut' });
          this.addRing(st.x, st.y + 6, 0.55, 1.8, 40);
          audio.stone(i, pan(st.x));
        }),
      );
      // the light comes to meet the traveller at the first stone
      this.tweens.add({ targets: this.lightPos, x: this.lightHome.x, y: this.lightHome.y, duration: 2600, delay: 400, ease: 'Sine.easeInOut' });
      total = t0 + this.stones.length * 240 + 950;
    }
    this.time.delayedCall(total, () => this.openCrossing(true));
    return new Promise((r) => this.time.delayedCall(total + 50, r));
  }

  private openCrossing(announce: boolean): void {
    this.stonesUp = true;
    this.exitOpen = true;
    this.touchZone.enabled = true;
    if (this.markerGlow) {
      if (announce && !settings.data.reducedMotion) this.tweens.add({ targets: this.markerGlow, alpha: 0.5, duration: 1400 });
      else this.markerGlow.setAlpha(0.5);
    }
    if (announce) {
      services.overlay.caption(LAKE_TEXT.capStones);
      void services.overlay.clue(LAKE_TEXT.clue);
    }
  }

  private restoreSettled(): void {
    this.revealStarted = true;
    this.settled = 1;
    this.disturb = 0;
    this.pathStars.forEach((s) => (s.clear = s.alpha = 1));
    this.stones.forEach((s) => (s.clear = 1));
    this.lightPos = { ...this.lightHome };
    this.openCrossing(false);
  }

  /** Optional after the discovery: a ring across the stars; the route stays readable. */
  private touchWater(): void {
    if (!this.settle.done) return;
    const x = this.P.shore.x1 + 34;
    const y = this.bandMid(x) + 14;
    this.player.sitting = true;
    this.addRing(x, y, 1.0, 2.6, 46, true);
    this.time.delayedCall(260, () => this.addRing(x + 6, y + 2, 0.6, 2.2, 34, true));
    audio.play('sfx', droplet(0.2));
    services.overlay.caption(LAKE_TEXT.capTouch);
  }

  private addRing(x: number, y: number, amp: number, dur: number, speed: number, sprite = true): void {
    const reduced = settings.data.reducedMotion;
    if (!reduced) this.rings.push({ x, y, t: 0, dur, amp, speed });
    if (!sprite) return;
    const img = this.add
      .image(x, y, 'common:ripple')
      .setDepth(43)
      .setAlpha(0.42 * Math.min(1, amp + 0.3))
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xd8dcff);
    if (reduced) {
      // a static ring that fades (no animated ripple)
      img.setScale((0.8 * amp + 0.4) / this.Q);
      this.tweens.add({ targets: img, alpha: 0, duration: 1100, onComplete: () => img.destroy() });
      return;
    }
    img.setScale(0.2 / this.Q);
    this.tweens.add({
      targets: img,
      scale: ((speed * dur) / 48) / this.Q,
      alpha: 0,
      duration: dur * 1000,
      ease: 'Sine.easeOut',
      onComplete: () => img.destroy(),
    });
  }

  // ------------------------------------------------------------------ per frame
  protected sceneUpdate(dt: number): void {
    const P = this.P;
    const pl = this.player;
    const reduced = settings.data.reducedMotion;
    const moving = pl.speed > 6;
    const sp = pl.speed / pl.maxSpeed;
    const nearWater = pl.x > P.shore.x0 - 240;

    // the water: stirred by movement near the shore, calming visibly within a second of stopping
    if (moving && this.settled < 0.999 && !this.revealStarted) {
      if (nearWater) this.disturb = Math.min(1, this.disturb + dt * 2.4 * sp);
      else this.disturb += (0.35 - this.disturb) * Math.min(1, dt * 0.8);
    } else if (moving) {
      this.disturb = Math.min(1, this.disturb + dt * 1.2 * sp);
    } else {
      this.disturb *= Math.exp(-dt * (this.revealStarted ? 2.2 : 1.2));
    }
    const vis = this.disturb * (1 - 0.82 * this.settled); // what the eye sees
    const calm = 1 - Math.min(1, vis);
    audio.setWaterAgitation(Math.min(1, vis));

    // ripples: at the feet when wading / on the stones, and drifting across a stirred lake
    if (!reduced) {
      const wading = pl.x > P.shore.x1 - 40 && pl.x < this.landing.x - 40;
      if (moving && wading) {
        this.feetTimer -= dt;
        if (this.feetTimer <= 0) {
          this.feetTimer = 0.32;
          this.addRing(pl.x - pl.facing * 6, pl.y + 3, 0.45 * (1 - 0.5 * this.settled), 1.6, 34);
        }
      }
      this.ambientTimer -= dt;
      if (this.ambientTimer <= 0) {
        this.ambientTimer = 0.95 - 0.55 * Math.min(1, vis);
        if (vis > 0.22) {
          const v = this.rig.view();
          const x0 = Math.max(v.x, P.shore.x1 + 60);
          const x1 = Math.min(v.x + v.w, this.farStep - 40);
          if (x1 > x0) this.addRing(x0 + Math.random() * (x1 - x0), this.waterTop + 40 + Math.random() * (700 - this.waterTop - 40), 0.25 + vis * 0.45, 2.0, 30);
        }
      }
    }
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < r.dur);

    // the star line: hidden by ripples; shows faintly in calm water, sharpens with stillness on the
    // shore, and stays for good once revealed
    const nearShore = pl.x > P.shore.x0 - 300;
    const hintA = this.revealStarted ? 0 : Math.max(this.progress * 0.85, nearShore ? 0.2 * calm * calm : 0);
    for (const s of this.pathStars) {
      const target = Math.max(s.clear, hintA * calm);
      s.alpha += (target - s.alpha) * Math.min(1, dt * 3);
    }
    // stones: dim shapes under the surface until clear
    const t = this.sceneTime;
    this.stones.forEach((st, i) => {
      const c = st.clear;
      const under = (0.12 + 0.2 * calm + 0.25 * this.progress) * (1 - c);
      const wob = reduced ? 0 : Math.sin(t * 2.6 + i * 1.7) * 3 * vis * (1 - c);
      st.img.setPosition(st.x + wob, st.y + 6 * (1 - c));
      st.img.setAlpha(Math.min(1, under + c));
      const k = Phaser.Math.Linear(0.35, 1, c);
      const col = Phaser.Display.Color.GetColor(Math.round(92 + 163 * c), Math.round(104 + 151 * c), Math.round(184 + 71 * c));
      st.img.setTint(k >= 1 ? 0xffffff : col);
    });

    // a faint cyan clue on the water by the shore while unresolved; brighter with stillness
    const nearStone = Math.abs(pl.x - (this.P.standingStone?.x ?? P.shore.x0)) < 420;
    const clueTarget = this.revealStarted ? 0 : nearStone ? (0.3 + 0.55 * this.progress + 0.08 * Math.sin(t * 1.4)) * (0.45 + 0.55 * calm) : 0;
    this.clueGlow.setAlpha(this.clueGlow.alpha + (clueTarget - this.clueGlow.alpha) * Math.min(1, dt * 2));
    if (this.markerGlow && this.stonesUp && !reduced) this.markerGlow.setAlpha(0.45 + 0.07 * Math.sin(t * 1.3) + 0.03 * Math.sin(t * 2.9));

    this.updateLight(dt, vis);
    this.glimpse();
    this.updateHop(dt);
    this.updateSun(dt);
    this.drawReflection(vis, calm);
  }

  /** How much of the low sun shows above the land (it sinks behind the far-bank rise late in the walk). */
  private updateSun(dt: number): void {
    const cs = this.cosmicSky;
    if (!cs) return;
    const sx = this.P.sunX ?? 860;
    // full while the upper part of the disc is clear (the far shore already grazes its foot)
    let v = 0;
    for (const dx of [-SUN_R * 0.6, 0, SUN_R * 0.6]) v += Phaser.Math.Clamp((cs.landTop(sx + dx) - (SUN_Y - SUN_R)) / (1.2 * SUN_R), 0, 1);
    v /= 3;
    this.sunVis += (v - this.sunVis) * Math.min(1, dt * 2.5);
  }

  /** The warm light in the water: trembles under ripples; once the water is still it leads the way. */
  private updateLight(dt: number, vis: number): void {
    const pl = this.player;
    const L = this.light;
    if (this.stonesUp && !this.lightGone) {
      const onLake = pl.x > this.P.shore.x1 - 30;
      if (onLake) {
        if (!this.lightLeading) {
          this.lightLeading = true;
          services.overlay.caption(LAKE_TEXT.capLightAhead);
        }
        const ahead = this.P.stones.find((s) => s.x > pl.x + 50);
        const tx = ahead ? ahead.x + 70 : this.farStep + 40;
        const ty = ahead ? ahead.y + 46 : 646;
        const k = Math.min(1, dt * 1.1);
        this.lightPos.x += (tx - this.lightPos.x) * k;
        this.lightPos.y += (ty - this.lightPos.y) * k;
        // past the last stone it slips away under the far bank
        if (!ahead && pl.x > this.farStep - 30) {
          L.intensity = Math.max(0, L.intensity - dt * 0.6);
          this.lightPos.x += dt * 30;
          if (L.intensity <= 0) this.lightGone = true;
        }
      }
    }
    if (this.lightGone) {
      L.intensity = 0;
      this.lightStreak.setAlpha(0);
      return;
    }
    const reduced = settings.data.reducedMotion;
    const jx = reduced ? 0 : Math.sin(this.sceneTime * 6.3) * 5 * vis + Math.sin(this.sceneTime * 2.1) * 2 * vis;
    L.setPosition(this.lightPos.x + jx, this.lightPos.y);
    if (!(this.stonesUp && pl.x > this.farStep - 30)) L.intensity += ((0.95 - 0.4 * vis) - L.intensity) * Math.min(1, dt * 2);
    // a soft vertical streak: the light's own reflection, stretched by the ripples
    this.lightStreak
      .setPosition(this.lightPos.x + jx * 0.6, this.lightPos.y + 12 + 10 * vis)
      .setScale((0.32 + 0.15 * vis) / this.Q, (0.75 + 1.3 * vis) / this.Q)
      .setAlpha((0.18 + 0.2 * vis) * L.intensity);
  }

  /** The first glimpse of the warm light in the water (on entry, as the veil lifts): the familiar tune, faintly. */
  private glimpse(): void {
    if (this.tunedGlimpse || !this.entered || this.transitioning || this.sceneTime < 1.6) return;
    // the settle has its own tune (and a restored lake none)
    if (this.revealStarted || this.lightGone) {
      this.tunedGlimpse = true;
      return;
    }
    const L = this.light;
    if (L.intensity > 0.3 && this.inView(L.x, L.y) && audio.motifWait() === 0) {
      this.tunedGlimpse = this.motif('faint', L.x, { trigger: 'the light in the lake (first glimpse)' });
    }
  }

  /** Small steps between the stones; the traveller never comes to rest over open water. */
  private updateHop(dt: number): void {
    const pl = this.player;
    pl.hop = 0;
    if (!this.stonesUp) return;
    const P = this.P;
    const pts = [P.shore.x1 - 20, ...P.stones.map((s) => s.x), this.farStep];
    const x = pl.x;
    if (x <= pts[0] || x >= pts[pts.length - 1]) return;
    let i = 0;
    while (i < pts.length - 2 && x > pts[i + 1]) i++;
    const a = pts[i];
    const b = pts[i + 1];
    const land = 40; // half-width of a broad stone's footing
    const span = Math.max(1, b - a - land * 2);
    const f = Phaser.Math.Clamp((x - a - land) / span, 0, 1);
    pl.hop = Math.sin(f * Math.PI) * 6;
    const wasAir = this.hopAir;
    this.hopAir = f > 0 && f < 1;
    if (wasAir && !this.hopAir && !settings.data.reducedMotion) {
      const sx = f >= 1 ? b : a;
      this.addRing(sx, this.stoneY(sx) + 6, 0.35, 1.5, 34);
    }
    if (!this.inputState.active && this.hopAir) {
      const target = f < 0.5 ? a + land - 2 : b - land + 2;
      pl.x += (target - pl.x) * Math.min(1, dt * 5);
    }
  }

  // ------------------------------------------------------------------ the reflection
  private drawReflection(vis: number, calm: number): void {
    const Q = this.Q;
    const D = this.rig.D;
    const WT = this.waterTop;
    const rt = this.rt;
    const st = this.stamp;
    rt.x = D;
    rt.clear();
    rt.beginDraw();
    // 1. the sky and far shore, mirrored about the water line
    st.setFlipY(true).setFlipX(false).setAlpha(1).clearTint().setBlendMode(Phaser.BlendModes.NORMAL);
    for (const key of ['sky', 'far', 'mid', 'near']) {
      const layer = this.parallax.get(key);
      if (!layer) continue;
      const h = layer.def.height ?? 720;
      const y = (2 * this.axis - h - WT) * Q;
      for (const img of layer.images) {
        const left = layer.container.x + img.x - D;
        const w = img.displayWidth;
        if (left > 1280 || left + w < 0) continue;
        st.setTexture(img.texture.key);
        st.setScale(img.scaleX * Q, img.scaleY * Q);
        rt.batchDraw(st, left * Q, y);
      }
    }
    st.setFlipY(false).setScale(1);
    // 2. warm glitter under the low sun (screen-fixed like the sun)
    const sunX = this.P.sunX ?? 470;
    if (this.sunVis > 0.01) {
      st.setTexture('lake:glitter').setBlendMode(Phaser.BlendModes.ADD).setAlpha((0.5 + 0.35 * calm) * this.sunVis);
      rt.batchDraw(st, (sunX - 130) * Q, 0);
    }
    // 3. the deep blue starfield / galaxy in the water
    st.setTexture('lake:stars').setBlendMode(Phaser.BlendModes.NORMAL).setAlpha(1);
    rt.batchDraw(st, -STARS_SCROLL * D * Q, 0);
    // 4. reflections of the stones (once they are at the surface) and of the traveller
    st.setFlipY(true).setTint(0x8a86c8).setScale(1 / SPRITE_OVERSAMPLE);
    for (const s of this.stones) {
      if (s.clear < 0.02) continue;
      const left = s.x - D - STONE_W / 2;
      if (left > 1280 || left + STONE_W < 0) continue;
      st.setTexture(s.key).setAlpha(0.5 * s.clear);
      rt.batchDraw(st, left * Q, (s.y + 4 - WT) * Q);
    }
    const pl = this.player;
    if (pl.x > this.P.shore.x1 - 80 && pl.x < this.landing.x + 60) {
      const k = TRAVELLER_HEIGHT / (96 * SPRITE_OVERSAMPLE);
      const w = 64 * SPRITE_OVERSAMPLE * k;
      st.setTexture(pl.textureKey).setFlipX(pl.facing < 0).setScale(k).setTint(0xc8c4ee).setAlpha(0.7);
      rt.batchDraw(st, (pl.x - D - w / 2) * Q, (pl.y + 12 - WT - (4 / 96) * TRAVELLER_HEIGHT) * Q);
    }
    // 5. the reflected star line
    st.setFlipX(false).setFlipY(false).clearTint().setTexture('lake:pstar').setBlendMode(Phaser.BlendModes.ADD);
    for (const s of this.pathStars) {
      if (s.alpha < 0.01) continue;
      const tw = 0.82 + 0.18 * Math.sin(this.sceneTime * 2.1 + s.tw);
      const sc = s.scale * (0.85 + 0.15 * s.alpha);
      st.setAlpha(Math.min(1, s.alpha * tw)).setScale(sc);
      rt.batchDraw(st, (s.x - D - 20 * sc) * Q, (s.y - WT - 20 * sc) * Q);
    }
    st.setAlpha(1).setScale(1).setBlendMode(Phaser.BlendModes.NORMAL);
    rt.endDraw();

    const W = this.water;
    if (W) {
      W.frozen = settings.data.reducedMotion;
      W.strength = Math.min(1, vis);
      const z = this.rig.z;
      const sy = (wy: number) => (360 + (wy - this.rig.cy) * z) / 720;
      const sx = (wx: number) => (640 + (wx - this.rig.cx) * z) / 1280;
      const fy = (v: number) => (this.uvFlip ? 1 - v : v);
      W.top = fy(sy(WT));
      W.bottom = fy(sy(720));
      const ringScale = (this.game.renderer.height / 720) * z;
      const live = this.rings.slice(-MAX_RINGS);
      for (let i = 0; i < MAX_RINGS; i++) {
        const r = live[i];
        const o = i * 4;
        if (!r) {
          W.rings[o + 3] = 0;
          continue;
        }
        W.rings[o] = sx(r.x);
        W.rings[o + 1] = fy(sy(r.y));
        W.rings[o + 2] = r.t * r.speed * ringScale;
        W.rings[o + 3] = r.amp * (1 - r.t / r.dur) * (1 - 0.6 * this.settled * (r.amp < 0.9 ? 1 : 0.3));
      }
    }
  }

  protected override debugText(): string {
    return `${super.debugText()}\nsun ${this.sunVis.toFixed(2)} disturb ${this.disturb.toFixed(2)} settled ${this.settled.toFixed(2)} progress ${this.progress.toFixed(2)} stones ${this.stonesUp} rings ${this.rings.length}`;
  }
}
