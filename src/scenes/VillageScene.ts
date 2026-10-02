/**
 * The Village (prologue). GDD §1 "The missing star", §3 "Village prologue".
 *
 * Dusk. The traveller begins beside the well; a faint warm light glints in its
 * water every few seconds (the reflection draws the player toward Examine).
 *
 * Discovery 'village-well' (Examine at the well, 3 s still beside it, or Show the way):
 *   0.0 s  the light in the water brightens, a ring spreads on the water, faint motif
 *   1.1 s  the cloud bank overhead parts: a few faint stars, and nothing at all in the
 *          place the reflection points to
 *   2.0 s  quiet surprise: every window in the village dims for a moment, as if the
 *          village were looking up too, then warms again
 *   3.4 s  "A star in the water. None in the sky." (the premise, even if the
 *          conversation is skipped)
 *   5.2 s  petals start to drift east along the road (the exit path)
 *   ~8.6 s the older traveller, if the traveller is near, offers the rumour
 *          ("They say it belongs to the Miracle." / "You may see it from the other side
 *          of the mountain."); Talk replays it. Before the reveal he only nods toward the well.
 * Near the end of the road a tiny warm light appears in the brook and drifts east
 * ahead of the traveller, into the forest. If the well was never examined, the
 * same reveal plays there (the brook's light stands in for the well's).
 *
 * Reduced motion: no zoom, the clouds dissolve to their parted state, no window flicker,
 * fewer petals. Restore (reload after the reveal): clouds parted, stars out, petals on.
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import type { Bed } from '../audio/synths/beds';
import { brook } from '../audio/synths/forest';
import { skySwell } from '../audio/synths/village';
import { VISTA_ZOOM } from '../core/CameraRig';
import { Discovery, type StartHow } from '../core/Discovery';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { loadSprite } from '../core/SvgLayerLoader';
import type { WarmLight } from '../core/WarmLight';
import { WorldScene, type Npc } from '../core/WorldScene';
import { LINES } from '../data/lines';
import { VILLAGE_TEXT } from '../data/text/village';
import { assetBase } from '../data/worlds';

interface Pt {
  x: number;
  y: number;
}
interface VillageLayoutPoints {
  well: Pt;
  wellWater: Pt;
  npc: Pt;
  stream: { x0: number; x1: number; y: number };
  streamLight: Pt;
  /** the empty place in the sky (sky-layer coords) */
  gap: Pt;
  clouds: { key: string; x: number; y: number; w: number; h: number }[];
  stars: { x: number; y: number; s: number }[];
  /** window panes in layer coords of layer `l` */
  windows: { l: string; x: number; y: number; w: number; h: number }[];
}

/** Used when the generated layout lacks a point (e.g. ?art=0). Mirrors tools/art/village.py. */
const FALLBACK: VillageLayoutPoints = {
  well: { x: 470, y: 552 },
  wellWater: { x: 470, y: 516 },
  npc: { x: 790, y: 566 },
  stream: { x0: 1640, x1: 2600, y: 640 },
  streamLight: { x: 1980, y: 660 },
  gap: { x: 560, y: 150 },
  clouds: [
    { key: 'cloud-l', x: 420, y: 140, w: 600, h: 280 },
    { key: 'cloud-r', x: 710, y: 126, w: 600, h: 280 },
  ],
  stars: [
    { x: 290, y: 80, s: 0.7 },
    { x: 800, y: 54, s: 0.55 },
    { x: 890, y: 180, s: 0.6 },
  ],
  windows: [],
};

interface WindowLight {
  panes: Phaser.GameObjects.Rectangle[];
  glow: Phaser.GameObjects.Image;
  base: number;
  phase: number;
  speed: number;
}

interface RoadPetal {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  life: number;
  age: number;
  phase: number;
}

const WINDOW_LIT = 0xffc677;
const WINDOW_CORE = 0xffe3a6;

export class VillageScene extends WorldScene {
  readonly world = 'village' as const;
  readonly soundscape = 'village' as const;

  private P!: VillageLayoutPoints;
  private wellLight!: WarmLight;
  private streamLight!: WarmLight;
  private wellFound!: Discovery;
  private windows: WindowLight[] = [];
  /** 0 = windows lit, 1 = dimmed (the village looks up) */
  dim = 0;
  private clouds: { img: Phaser.GameObjects.Image; x: number; y: number; dir: number }[] = [];
  private stars: { img: Phaser.GameObjects.Image; a: number; phase: number }[] = [];
  private starsShown = 0;
  private parted = false;
  private rumourReady = false;
  private streamShown = false;
  private remoteReveal = false;
  private glintTimer = 2.5;
  private roadPetals: RoadPetal[] = [];
  private petalsOn = false;
  private petalTimer = 0;
  private brookBed: Bed | null = null;

  constructor() {
    super('Village');
  }

  override init(data: object): void {
    super.init(data);
    this.windows = [];
    this.clouds = [];
    this.stars = [];
    this.starsShown = 0;
    this.dim = 0;
    this.parted = false;
    this.rumourReady = false;
    this.streamShown = false;
    this.remoteReveal = false;
    this.glintTimer = 2.5;
    this.roadPetals = [];
    this.petalsOn = false;
    this.brookBed = null;
  }

  protected setup(): void {
    const pts = this.layout.points as unknown as Partial<VillageLayoutPoints>;
    this.P = { ...FALLBACK, ...pts } as VillageLayoutPoints;
    const P = this.P;
    // dusk: less of the pale ambient wash, a deeper vignette
    this.wash.setAlpha(0.12);
    this.vignette.setAlpha(0.4);

    this.particles.wind = 10;
    this.particles.setPetals(3);
    // a few fireflies where the road meets the forest
    this.particles.fireflies(this.layout.exit.x - 120, 560, 5, 220, false, 52);

    this.buildWindows();
    void this.buildSky();

    // the faint light in the well water (the missing star)
    this.wellLight = this.warmLight(P.wellWater.x + 4, P.wellWater.y, { size: 62, depth: 41, intensity: 0.42, pulse: 0.3 });
    // the light that reappears in the brook (hidden until the road reaches it)
    this.streamLight = this.warmLight(P.streamLight.x, P.streamLight.y, { size: 56, depth: 41, intensity: 0, pulse: 0.35, period: 3.2 });

    this.addNpc(P.npc.x, P.npc.y, VILLAGE_TEXT.npc, true, VILLAGE_TEXT.travellerName);
    this.exitOpen = true;

    this.wellFound = new Discovery(this, {
      id: 'village-well',
      zone: { x0: P.well.x - 120, x1: P.well.x + 110 },
      verb: LINES.verbs.examine,
      verbAt: { x: P.well.x, y: P.well.y + 34, r: 130 },
      name: VILLAGE_TEXT.wellName,
      hint: VILLAGE_TEXT.hintWell,
      hintAfter: 12,
      onProgress: (t) => {
        if (!this.wellFound?.resolved) this.wellLight.intensity = 0.42 + 0.4 * t;
      },
      onStart: (how) => this.lookUp(how),
      onComplete: () => (this.exitOpen = true),
      restore: () => this.showRevealed(),
    });
  }

  // ------------------------------------------------------------------ windows
  /** Light every window pane the art recorded; the panes can dim together. */
  private buildWindows(): void {
    const Q = this.Q;
    for (const w of this.P.windows) {
      const layer = this.parallax.get(w.l);
      if (!layer) continue;
      const half = w.w / 2;
      const mk = (x: number, ww: number) => this.add.rectangle(x, w.y + w.h / 2, ww, w.h, WINDOW_LIT).setOrigin(0.5, 0.5);
      const panes = [mk(w.x - half / 2 - 0.4, half - 0.8), mk(w.x + half / 2 + 0.4, half - 0.8)];
      const core = this.add.rectangle(w.x, w.y + w.h * 0.62, w.w * 0.5, w.h * 0.45, WINDOW_CORE).setOrigin(0.5, 0.5);
      panes.push(core);
      const glow = this.add
        .image(w.x, w.y + w.h / 2, 'common:orb')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xffa24a)
        .setScale((w.w * 4.2) / 64 / Q);
      const base = w.l === 'mid' ? 0.72 : w.l === 'near' ? 0.9 : 1;
      layer.container.add([...panes, glow]);
      this.windows.push({ panes, glow, base, phase: Math.random() * 10, speed: 2 + Math.random() * 3 });
    }
  }

  private updateWindows(): void {
    const reduced = settings.data.reducedMotion;
    for (const w of this.windows) {
      const flick = reduced ? 1 : 0.93 + 0.05 * Math.sin(this.sceneTime * w.speed + w.phase) + 0.02 * Math.sin(this.sceneTime * 7.3 + w.phase * 3);
      const a = (1 - 0.8 * this.dim) * flick * w.base;
      for (const p of w.panes) p.setAlpha(a);
      w.glow.setAlpha(a * 0.42);
    }
  }

  // ------------------------------------------------------------------ sky
  /** The cloud bank overhead and the faint stars under it (sky layer, screen-fixed). */
  private async buildSky(): Promise<void> {
    const sky = this.parallax.get('sky')?.container;
    const base = `${assetBase()}village/`;
    await Promise.all(
      this.P.clouds.map((c) =>
        loadSprite(this.textures, `world:village:${c.key}`, `${base}${c.key}.svg`, c.w, c.h, this.Q, (ctx) => {
          // placeholder: soft slate puffs
          ctx.fillStyle = 'rgba(80,79,128,0.55)';
          for (let i = 0; i < 6; i++) {
            ctx.beginPath();
            ctx.ellipse(c.w * (0.2 + i * 0.12), c.h * 0.6, c.w * 0.14, c.h * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }),
      ),
    );
    if (!this.sys.isActive() || !this.ready) return;
    for (const s of this.P.stars) {
      const img = this.add
        .image(s.x, s.y, 'common:star')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xdfe4ff)
        .setScale((s.s * 0.9) / this.Q)
        .setAlpha(0);
      sky ? sky.add(img) : img.setDepth(4);
      this.stars.push({ img, a: 0.35 + s.s * 0.5, phase: Math.random() * 10 });
    }
    const gx = this.P.gap.x;
    for (const c of this.P.clouds) {
      const img = this.add.image(c.x, c.y, `world:village:${c.key}`).setScale(1 / this.Q).setAlpha(0);
      sky ? sky.add(img) : img.setDepth(5);
      this.clouds.push({ img, x: c.x, y: c.y, dir: c.x < gx ? -1 : 1 });
    }
    if (this.parted) this.partClouds(true);
    else this.tweens.add({ targets: this.clouds.map((c) => c.img), alpha: 1, duration: 700 });
  }

  /** Part the cloud bank (instant for restore). */
  private partClouds(instant: boolean): void {
    this.parted = true;
    const reduced = settings.data.reducedMotion;
    for (const c of this.clouds) {
      const tx = c.x + c.dir * 270;
      const ty = c.y - 18;
      if (instant) {
        c.img.setPosition(tx, ty).setAlpha(0.8);
      } else if (reduced) {
        this.tweens.add({
          targets: c.img,
          alpha: 0,
          duration: 300,
          onComplete: () => {
            c.img.setPosition(tx, ty);
            this.tweens.add({ targets: c.img, alpha: 0.8, duration: 400 });
          },
        });
      } else {
        this.tweens.add({ targets: c.img, x: tx, y: ty, alpha: 0.8, duration: 3400, ease: 'Sine.easeInOut' });
      }
    }
    if (instant) this.starsShown = 1;
    else this.tweens.add({ targets: this, starsShown: 1, delay: reduced ? 300 : 1300, duration: reduced ? 500 : 2200 });
  }

  // ------------------------------------------------------------------ the reveal
  /** Discovery onStart: the light answers within a second; clouds part; the premise. */
  private lookUp(_how: StartHow): Promise<void> {
    const reduced = settings.data.reducedMotion;
    const remote = this.remoteReveal;
    const light = remote ? this.streamLight : this.wellLight;
    const ov = services.overlay;
    this.exitOpen = false; // hold the road for the few seconds the reveal takes
    ov.hint(null);
    this.tweens.killTweensOf(light);
    this.tweens.add({ targets: light, intensity: 1.25, duration: reduced ? 300 : 900, ease: 'Sine.easeOut' });
    this.waterRing(light.x, light.y, 1.6);
    this.motif('faint', light.x);
    ov.caption(remote ? VILLAGE_TEXT.capStream : VILLAGE_TEXT.capWellLight);
    if (!reduced) this.rig.targetZ = VISTA_ZOOM;

    this.time.delayedCall(1100, () => {
      this.partClouds(false);
      audio.play('ambience', skySwell);
      ov.caption(VILLAGE_TEXT.capClouds);
    });
    // the quiet surprise: the whole village dims, as if it were looking up too
    this.time.delayedCall(2000, () => {
      this.tweens.add({ targets: this, dim: 1, duration: reduced ? 300 : 900, ease: 'Sine.easeInOut', hold: 1900, yoyo: true });
    });
    this.time.delayedCall(3400, () => void ov.clue(VILLAGE_TEXT.wellObservation, 5000));
    this.time.delayedCall(5200, () => {
      this.tweens.add({ targets: light, intensity: remote ? 0.85 : 0.8, duration: 2400 });
      this.rumourReady = true;
      this.startPetals(!remote);
    });
    // the older traveller offers the rumour if the traveller is still nearby
    this.time.delayedCall(8800, () => {
      const npc = this.npcs[0];
      if (!npc || remote || Math.abs(this.player.x - npc.x) > 520 || this.transitioning) return;
      this.talk(npc);
      this.time.delayedCall(5400, () => {
        if (!this.transitioning && npc.idx === 1 && Math.abs(this.player.x - npc.x) < 700) this.talk(npc);
      });
    });
    return new Promise((r) => this.time.delayedCall(6000, r));
  }

  /** Completed state, instantly (reload / revisit). */
  private showRevealed(): void {
    this.parted = true;
    if (this.clouds.length) this.partClouds(true);
    this.starsShown = 1;
    this.wellLight.intensity = 0.8;
    this.rumourReady = true;
    this.startPetals(false);
  }

  private startPetals(caption: boolean): void {
    if (this.petalsOn) return;
    this.petalsOn = true;
    this.particles.wind = 40;
    this.particles.setPetals(14);
    if (caption) services.overlay.caption(VILLAGE_TEXT.capPetals);
  }

  /** Before the reveal the older traveller only nods toward the well. */
  override talk(npc: Npc): void {
    if (!this.rumourReady) {
      services.overlay.caption(VILLAGE_TEXT.capNods);
      this.glint();
      return;
    }
    super.talk(npc);
  }

  /** A small flattened ring spreading on water. */
  private waterRing(x: number, y: number, size = 1): void {
    const img = this.add.image(x, y + 2, 'engine:ring').setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff1cf).setDepth(41.5);
    const k = { t: 0 };
    const D = 84 * size;
    const apply = () => {
      const s = ((0.15 + 0.85 * k.t) * D) / 256 / this.Q;
      img.setScale(s, s * 0.24).setAlpha(0.75 * (1 - k.t));
    };
    apply();
    this.tweens.add({ targets: k, t: 1, duration: 1800, ease: 'Sine.easeOut', onUpdate: apply, onComplete: () => img.destroy() });
  }

  /** The well's reflection catches the eye: a small brightening and a ring. */
  private glint(): void {
    if (this.wellFound.resolved) return;
    const l = this.wellLight;
    this.tweens.add({ targets: l, intensity: 0.85, duration: 500, yoyo: true, hold: 300, ease: 'Sine.easeInOut' });
    this.waterRing(l.x, l.y, 0.9);
  }

  // ------------------------------------------------------------------ the brook
  private showStreamLight(): void {
    this.streamShown = true;
    if (!this.wellFound.resolved) {
      // the well was passed by: the brook's light carries the same premise
      this.remoteReveal = true;
      this.streamLight.intensity = 0.2;
      this.wellFound.start('still');
      return;
    }
    this.tweens.add({ targets: this.streamLight, intensity: 0.85, duration: 1400, ease: 'Sine.easeOut' });
    this.waterRing(this.streamLight.x, this.streamLight.y, 0.8);
    this.motif('faint', this.streamLight.x);
    services.overlay.caption(VILLAGE_TEXT.capStream);
  }

  private updateStreamLight(dt: number): void {
    const P = this.P;
    if (!this.streamShown) {
      if (this.player.x > P.streamLight.x - 340) this.showStreamLight();
      return;
    }
    // it keeps a little ahead of the traveller, on the water, drifting east toward the forest
    const l = this.streamLight;
    const target = Phaser.Math.Clamp(this.player.x + 230, P.streamLight.x, this.layout.exit.x + 140);
    const step = Phaser.Math.Clamp((target - l.x) * dt * 0.9, -60 * dt, 110 * dt);
    const bob = settings.data.reducedMotion ? 0 : Math.sin(this.sceneTime * 1.3) * 1.5;
    l.setPosition(l.x + step, P.streamLight.y + bob);
  }

  // ------------------------------------------------------------------ petals along the road
  private updateRoadPetals(dt: number): void {
    const reduced = settings.data.reducedMotion;
    if (this.petalsOn && !this.transitioning) {
      this.petalTimer -= dt;
      if (this.petalTimer <= 0) {
        this.petalTimer = reduced ? 1.6 : 0.42 + Math.random() * 0.3;
        const x = this.player.x + Phaser.Math.Between(-260, 380);
        if (x < this.layout.width - 40) {
          const y = Phaser.Math.Between(562, 626);
          const img = this.add
            .image(x, y - 26, 'common:petal')
            .setDepth(49.9 + (y - 540) / 1000)
            .setScale((0.7 + Math.random() * 0.5) / this.Q)
            .setAlpha(0)
            .setTint(Phaser.Utils.Array.GetRandom([0xffffff, 0xffe6f2, 0xffd6ea]));
          this.roadPetals.push({ img, x, y: y - 26, vx: 46 + Math.random() * 34, life: 5 + Math.random() * 2.5, age: 0, phase: Math.random() * 6 });
        }
      }
    }
    for (let i = this.roadPetals.length - 1; i >= 0; i--) {
      const p = this.roadPetals[i];
      p.age += dt;
      const k = reduced ? 0.5 : 1;
      p.x += p.vx * dt * k;
      p.y += (Math.sin(p.phase + p.age * 2.2) * 10 + 4) * dt * k;
      const fade = Math.min(1, p.age / 0.6, (p.life - p.age) / 1.4);
      p.img.setPosition(p.x, p.y).setAlpha(Math.max(0, fade) * 0.9);
      p.img.rotation += dt * 2.4 * k;
      p.img.scaleY = p.img.scaleX * (0.5 + 0.5 * Math.abs(Math.sin(p.age * 3 + p.phase)));
      if (p.age >= p.life) {
        p.img.destroy();
        this.roadPetals.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------------ loop
  protected material(_x: number, y: number): Material {
    return y > 566 && y < 616 ? 'dirt' : 'grass';
  }

  protected sceneUpdate(dt: number): void {
    const reduced = settings.data.reducedMotion;
    this.updateWindows();
    // the well light sways very slightly with the water
    if (!reduced) this.wellLight.x = this.P.wellWater.x + 4 + Math.sin(this.sceneTime * 0.6) * 1.5;
    // the reflection catches the eye every few seconds until it is examined
    if (!this.wellFound.resolved && this.entered) {
      this.glintTimer -= dt;
      if (this.glintTimer <= 0) {
        this.glintTimer = 4.4;
        this.glint();
      }
    }
    for (const s of this.stars) {
      const tw = reduced ? 1 : 0.75 + 0.25 * Math.sin(this.sceneTime * 1.1 + s.phase);
      s.img.setAlpha(s.a * this.starsShown * tw);
    }
    this.updateStreamLight(dt);
    this.updateRoadPetals(dt);
    // the brook: louder as the traveller nears it
    if (!this.brookBed && this.entered && !this.transitioning && audio.ready) this.brookBed = audio.addBed('ambience', brook(0.05));
    if (this.brookBed) {
      const d = Math.max(0, this.P.stream.x0 - this.player.x);
      this.brookBed.setLevel?.(Phaser.Math.Clamp(1 - d / 800, 0, 1));
    }
  }
}
