/**
 * The Clearing — temporary finale (stop searching).
 *
 * No objective, nothing to interact with. Moving: the world simply waits.
 * Still ≥ 5 s: motifs (petals, orbs, stars, mist, a ripple, the forest tone)
 * drift inward to the traveller, a warm light grows inside them, the HUD fades
 * to "The Miracle was never somewhere else." then "Experience it." → handoff
 * stub (window event "miracle:handoff") → return in warmer light with "Return".
 */
import Phaser from 'phaser';
import { audio, type Material } from '../audio/AudioDirector';
import { BASE_ZOOM } from '../core/CameraRig';
import { gameState } from '../core/GameState';
import { HintEscalation } from '../core/Interactables';
import type { MoteKind } from '../core/Particles';
import { services } from '../core/services';
import { settings } from '../core/Settings';
import { WorldScene, type WorldSceneData } from '../core/WorldScene';
import { LINES } from '../data/lines';
import type { ClearingPoints } from '../data/worlds';

declare global {
  interface Window {
    MIRACLE_CONFIG?: { handoffUrl?: string; returnUrl?: string };
  }
}

const MOTIFS: MoteKind[] = ['petal', 'star', 'orb', 'mist', 'firefly'];

export class ClearingScene extends WorldScene {
  readonly world = 'clearing' as const;
  override readonly stillThreshold = 5;
  private P!: ClearingPoints;
  private warm = false;
  private finale = false;
  private hints!: HintEscalation;
  private motifTimer = 0;
  private motifIdx = 0;
  private conv = { v: 0 };
  private glow = { v: 0 };
  private treeGlow!: Phaser.GameObjects.Image;
  private warmWash: Phaser.GameObjects.Image | null = null;
  private sunrays: Phaser.GameObjects.Image | null = null;

  constructor() {
    super('Clearing');
  }

  get soundscape(): 'clearing' | 'clearing-warm' {
    return this.warm ? 'clearing-warm' : 'clearing';
  }

  override init(data: WorldSceneData): void {
    super.init(data);
    this.warm = !!data?.warm || gameState.warm;
    this.finale = false;
    this.conv = { v: 0 };
    this.glow = { v: 0 };
    this.motifTimer = 0;
    this.warmWash = null;
    this.sunrays = null;
  }

  protected setup(): void {
    this.P = this.layout.points as unknown as ClearingPoints;
    const P = this.P;
    this.particles.wind = this.warm ? 14 : 8;
    this.particles.setPetals(this.warm ? 26 : 8);
    this.treeGlow = this.add
      .image(P.tree.x, P.tree.y - 170, 'common:orb')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0xfff1d6)
      .setScale(6 / this.Q)
      .setAlpha(this.warm ? 0.35 : 0.18)
      .setDepth(39);
    // a few quiet lights near the tree
    for (let i = 0; i < 3; i++) this.particles.orb(P.tree.x - 120 + i * 120, P.tree.y - 90 - i * 30, 0.28, 0xfff4dc, 45).baseAlpha = 0.5;

    if (this.warm) {
      this.warmWash = this.add.image(0, 0, 'engine:wash').setOrigin(0, 0).setDepth(112).setTint(0xffc98a).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD);
      this.sunrays = this.add.image(0, 0, 'common:sunrays').setOrigin(0, 0).setDepth(106).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3);
      this.vignette.setAlpha(0.18);
      this.player.setGlow(0.4);
      this.glow.v = 0.4;
      this.player.x = P.center.x - 120;
      this.player.y = P.center.y;
      this.player.sitting = true;
    }

    this.hints = new HintEscalation(
      (stage) => {
        if (stage === 2) {
          // a stronger world cue: a few petals drift down right beside the traveller
          for (let i = 0; i < 5; i++) {
            const m = this.particles.orb(this.player.x + (Math.random() - 0.5) * 160, this.player.y - 160 - Math.random() * 60, 0.22, 0xffe4f0, 60);
            m.life = 7;
            m.converges = true;
          }
          this.tweens.add({ targets: this.treeGlow, alpha: 0.4, duration: 2000, yoyo: true });
        }
        if (stage === 3) services.overlay.hint(LINES.hintClearing);
      },
      () => services.overlay.hint(null),
    );
  }

  protected override onEnter(): void {
    services.overlay.setHudVisible(true);
    if (this.warm) {
      services.overlay.showReturn(() => this.returnToStart());
    }
  }

  protected material(): Material {
    return 'grass';
  }

  private get inClearing(): boolean {
    return this.player.x > 560;
  }

  protected override onStillProgress(t: number): void {
    // the clearing is already near-silent; stillness softens it further
    this.particles.timeScale = 1 - 0.5 * t;
    audio.setStillness(t, 0.5);
  }

  protected override onStillReached(): void {
    if (!this.warm && !this.finale && this.inClearing) this.startFinale();
  }

  protected override onStillEnd(): void {
    super.onStillEnd();
    if (this.finale) return;
    // the world waits: gathered lights ease back
    this.tweens.add({ targets: this.conv, v: 0, duration: 2500 });
    this.rig.targetFocus = 0;
    this.particles.fadeOut((m) => m.tag === 'motif');
  }

  private spawnMotif(): void {
    const v = this.rig.view();
    const kind = MOTIFS[this.motifIdx++ % MOTIFS.length];
    const edge = Math.random();
    const x = edge < 0.5 ? v.x + Math.random() * v.w : edge < 0.75 ? v.x + 10 : v.x + v.w - 10;
    const y = edge < 0.5 ? v.y + 30 + Math.random() * 120 : v.y + 120 + Math.random() * (v.h - 220);
    let m;
    switch (kind) {
      case 'star':
        m = this.particles.star(x, y, 0.8 + Math.random() * 0.6, 60);
        break;
      case 'orb':
        m = this.particles.orb(x, y, 0.3, 0xfff4dc, 60);
        break;
      case 'mist':
        m = this.particles.mist(x, Math.max(y, 480), 1, 60, 0.6, 0.35, 58)[0];
        break;
      case 'firefly':
        m = this.particles.fireflies(x, y, 1, 10, false, 60)[0];
        break;
      default:
        m = this.particles.orb(x, y, 0.2, 0xffd6ea, 60);
    }
    if (m) {
      m.tag = 'motif';
      m.converges = true;
    }
  }

  private startFinale(): void {
    this.finale = true;
    gameState.finaleReached = true;
    this.inputState.enabled = false;
    services.touch.enabled = false;
    services.touch.reset();
    this.vistaAllowed = false;
    this.player.sitting = true;
    services.overlay.hint(null);
    const reduced = settings.data.reducedMotion;

    audio.signature('full');
    audio.duck('ambience', 0.4, 5);
    services.overlay.caption(LINES.capTone, 5000);

    this.tweens.add({ targets: this.conv, v: 1, duration: 7000, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.glow, v: 1, duration: 8000, ease: 'Sine.easeInOut' });
    this.rig.targetZ = reduced ? BASE_ZOOM : 1.38;
    this.rig.targetFocus = reduced ? 0.4 : 1;
    const px = this.player.x;
    const py = this.player.y;
    // the forest tone returns as rings that close *inward* on the traveller
    for (let i = 0; i < 3; i++) {
      this.time.delayedCall(800 + i * 1600, () => {
        const ring = this.add
          .image(px, py - 22, 'engine:ring')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(60)
          .setTint(0xfff1d6)
          .setAlpha(0)
          .setScale(7 / this.Q);
        this.tweens.add({ targets: ring, scale: 0.05 / this.Q, alpha: { from: 0.0, to: 0.45 }, duration: 3800, ease: 'Sine.easeIn', onComplete: () => ring.destroy() });
      });
    }
    // the lake: one ripple at the feet
    this.time.delayedCall(2200, () => {
      const r = this.add.image(px, py + 2, 'common:ripple').setDepth(46).setAlpha(0.6).setScale(0.2 / this.Q).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: r, scale: 1.8 / this.Q, alpha: 0, duration: 3000, onComplete: () => r.destroy() });
    });
    // the mountain light: a far light travels in from the horizon
    this.time.delayedCall(1500, () => {
      const v = this.rig.view();
      const m = this.particles.orb(v.x + v.w + 20, 360, 0.5, 0xfff8e8, 60);
      m.tag = 'motif';
    });
    // valley mist from both sides
    this.time.delayedCall(1000, () => {
      const v = this.rig.view();
      this.particles.mist(v.x - 40, py - 30, 3, 40, 0.8, 0.4, 58).forEach((m) => (m.tag = 'motif'));
      this.particles.mist(v.x + v.w + 40, py - 30, 3, 40, 0.8, 0.4, 58).forEach((m) => (m.tag = 'motif'));
    });
    // stars, one by one, around the traveller
    for (let i = 0; i < 9; i++) {
      this.time.delayedCall(600 + i * 450, () => {
        const a = (i / 9) * Math.PI * 2;
        const s = this.particles.star(px + Math.cos(a) * 220, py - 60 + Math.sin(a) * 110, 0.8, 60);
        s.tag = 'motif';
      });
    }

    this.time.delayedCall(4500, () => services.overlay.setHudVisible(false));
    this.time.delayedCall(7500, () => void services.overlay.finalLineShow(LINES.finale1));
    this.time.delayedCall(14000, () => services.overlay.finalCta(() => this.handoff()));
  }

  private handoff(): void {
    window.dispatchEvent(new CustomEvent('miracle:handoff', { detail: { from: 'clearing' } }));
    const url = window.MIRACLE_CONFIG?.handoffUrl ?? gameState.params.get('handoff');
    services.overlay.hideFinal();
    void services.overlay.veilIn(3200, 'radial-gradient(90% 90% at 50% 50%, #fffaf0 0%, #fff1dc 60%, #f8e2c8 100%)').then(async () => {
      audio.setSoundscape('silence');
      if (url) {
        window.location.assign(url);
        return;
      }
      services.overlay.setVeilText(LINES.handoffStub);
      await new Promise((r) => window.setTimeout(r, 5000));
      services.overlay.setVeilText(null);
      await new Promise((r) => window.setTimeout(r, 1500));
      gameState.warm = true;
      this.scene.start('Clearing', { warm: true });
    });
  }

  private returnToStart(): void {
    const ev = new CustomEvent('miracle:return', { cancelable: true, detail: { from: 'clearing' } });
    const proceed = window.dispatchEvent(ev);
    services.overlay.hideReturn();
    if (!proceed) return;
    const url = window.MIRACLE_CONFIG?.returnUrl;
    void services.overlay.veilIn(2500).then(() => {
      window.location.assign(url ?? window.location.pathname);
    });
  }

  protected sceneUpdate(dt: number): void {
    const t = this.stillness.t;
    if (!this.warm && !this.finale) {
      this.hints.update(dt, this.inClearing, false);
      if (this.stillness.isStill && this.inClearing) {
        // motifs begin to gather, gently, before the threshold
        this.conv.v = Math.max(this.conv.v, t * 0.35);
        this.glow.v = t * 0.25;
        this.rig.targetFocus = t * 0.35;
        this.motifTimer -= dt;
        if (this.motifTimer <= 0 && t > 0.15) {
          this.motifTimer = 0.45;
          this.spawnMotif();
        }
      } else {
        this.glow.v = Math.max(0, this.glow.v - dt * 0.2);
      }
    }
    if (this.finale) {
      this.motifTimer -= dt;
      if (this.motifTimer <= 0 && this.conv.v > 0.2 && this.conv.v < 0.999) {
        this.motifTimer = 0.3;
        this.spawnMotif();
      }
    }
    this.particles.converge = this.conv.v;
    this.particles.target.x = this.player.x;
    this.particles.target.y = this.player.y;
    if (!this.warm || this.finale) this.player.setGlow(this.glow.v);
    this.treeGlow.alpha = (this.warm ? 0.35 : 0.18) + 0.05 * Math.sin(this.sceneTime * 0.7);
    const v = this.rig.view();
    if (this.warmWash) this.pin(this.warmWash, v);
    if (this.sunrays) this.pin(this.sunrays, v);
  }
}
